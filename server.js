const { createServer } = require("node:http");
const { MongoClient } = require("mongodb");

const { readFileSync } = require("node:fs");
const { extname, join } = require("node:path");
const rules = require("./rules");
try {
  process.loadEnvFile(join(__dirname, ".env"));
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}
if (process.env.NODE_ENV === "production") {
  const missing = ["MONGODB_URI", "JWT_SECRET"].filter(key => !process.env[key]?.trim());
  if (missing.length) throw new Error("Missing required environment variables: " + missing.join(", "));
}
const client = new MongoClient(process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/profilecard",
  {serverSelectionTimeoutMS: 4000, promoteBuffers: true});
const auth = require("./auth")(client.db());
const profiles = client.db().collection("profiles");
const assets = { ".js":"text/javascript", ".css":"text/css", ".jpg":"image/jpeg", ".woff2":"font/woff2" };

function parseProfile(data) {
  if (!data || typeof data !== "object" || Array.isArray(data)) return;
  const keys = Object.keys(data).filter(k => !Object.hasOwn(rules.limits,k) && k !== "photo");
  if (keys.length > rules.limit || keys.some(k => !Object.hasOwn(rules.networks,k))) return;
  const profile = {};
  for (const key of [...Object.keys(rules.limits), ...keys]) {
    if (rules.error(key,data[key])) return;
    profile[key] = data[key].trim();
  }
  if (data.photo === null) profile.photo = null;
  else if (data.photo !== undefined && data.photo !== "") {
    if (typeof data.photo !== "string" || !/^data:image\/jpeg;base64,[a-zA-Z0-9+/]+=*$/.test(data.photo)) return;
    const photo = Buffer.from(data.photo.split(",")[1],"base64");
    if (photo.length < 32 || photo.length > rules.maxPhoto ||
        photo.readUInt16BE(0) !== 0xffd8 || photo.readUInt16BE(photo.length-2) !== 0xffd9) return;
    profile.photo = photo;
  }
  return profile;
}

createServer(async (req,res) => {
  const send = (status, content, type = "text/plain") => {
    res.writeHead(status, {"Content-Type":type, "Cache-Control":"no-store", "X-Content-Type-Options":"nosniff"});
    res.end(content);
  };
  try {
    const path = req.url.split("?")[0];
    if (req.method === "POST") {
      if (req.headers["sec-fetch-site"] === "cross-site" ||
          (req.headers.origin && new URL(req.headers.origin).host !== req.headers.host))
        return send(403,"Origin rejected");
      const publishing = path === "/api/publish";
      const user = publishing && await auth.current(req);
      if (publishing && !user) return send(401,"Sign in to publish.");
      if (req.headers["content-type"] !== "application/json") return send(415,"JSON required");
      const chunks = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > (publishing ? 2200000 : 4096)) return send(413,"Request too large");
        chunks.push(chunk);
      }
      const data = JSON.parse(Buffer.concat(chunks).toString());
      if (["/api/register","/api/login","/api/logout"].includes(path))
        return await auth.handle(path,data,req,res,send);
      if (!publishing) return send(404,"Not found");
      if (req.headers["x-card-id"] !== user.cardId) return send(403,"Account changed. Reload this page.");
      const profile = parseProfile(data);
      if (!profile) return send(400,"Check your profile, links and photo.");
      await profiles.replaceOne({_id:user.cardId},profile,{upsert:true});
      return send(200,JSON.stringify({id:user.cardId}),"application/json");
    }
    if (req.method !== "GET" && req.method !== "HEAD") return send(405,"Method not allowed");
    if (path === "/login" || path === "/register") return send(200,readFileSync(join(__dirname,"login.html")),"text/html; charset=utf-8");
    const id = path.match(/^\/p\/([a-f0-9]{24})$/)?.[1];
    if (id || ["/","/index.html","/edit"].includes(path)) {
      const user = !id && await auth.current(req);
      if (!user && path === "/edit") {
        res.setHeader("Location","/login");
        return send(303,"Sign in");
      }
      let html = readFileSync(join(__dirname,"index.html"),"utf8");
      if (id || user) {
        const profile = await profiles.findOne({_id:id || user.cardId},{projection:{_id:0}});
        if (id && !profile) return send(404,"Profile not found");
        if (profile?.photo) profile.photo = "data:image/jpeg;base64," + profile.photo.toString("base64");
        const data = id ? profile : {email:user._id,name:user.name,cardId:user.cardId,starter:profile ? undefined : user.starter,profile};
        const json = JSON.stringify(data).replaceAll("<","\\u003c");
        html = html.replace("<head>", () => '<head><base href="/"><script id="'+(id?"published":"account")+'" type="application/json">'+json+'</script>');
      }
      return send(200,html,"text/html; charset=utf-8");
    }
    if (path === "/pdf-lib.js")
      return send(200,readFileSync(join(__dirname,"node_modules/pdf-lib/dist/pdf-lib.esm.min.js")),"text/javascript");
    if (/^\/(?:print-card.js|script\.js|rules\.js|styles\.css|(?:images|vendor|fonts)\/[\w.-]+)$/.test(path) && assets[extname(path)])
      return send(200,readFileSync(join(__dirname,path)),assets[extname(path)]);
    send(404,"Not found");
  } catch (error) {
    if (error.code === "ENOENT") return send(404,"Not found");
    if (error instanceof SyntaxError) return send(400,"Invalid profile");
    console.error(error.name, error.codeName || error.code || error.cause?.code || "");
    send(503,"Profile storage unavailable. Check MongoDB.");
  }
}).listen(Number(process.env.PORT || 3000));
