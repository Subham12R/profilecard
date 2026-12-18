const jwt = require("jsonwebtoken");
const { randomBytes, createHash, scrypt, timingSafeEqual } = require("node:crypto");
const derive = require("node:util").promisify(scrypt);
const rules = require("./rules");
const hash = value => createHash("sha256").update(value).digest("hex");
const secret = process.env.JWT_SECRET || randomBytes(48);
if (secret.length < 32) throw new Error("JWT_SECRET must be at least 32 characters");
const ttl = 8 * 3600;
const attempts = new Map();
const options = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };

module.exports = function auth(db) {
  const users = db.collection("users");
  let index;
  async function current(req) {
    const token = req.headers.cookie?.match(/(?:^|;\s*)card_session=([^;]+)/)?.[1];
    if (!token) return null;
    let claims;
    try {
      claims = jwt.verify(token,secret,{algorithms:["HS256"],issuer:"profilecard",audience:"editor"});
    } catch { return null; }
    return users.findOne({_id:claims.sub,session:hash(claims.jti)},
      {projection:{name:1,cardId:1,session:1,starter:1}});
  }

  async function handle(path, data, req, res, send) {
    const secure = req.socket.encrypted || !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(req.headers.host);
    const cookie = (value,age) => res.setHeader("Set-Cookie",
      "card_session="+value+"; Path=/; HttpOnly; SameSite=Strict; Max-Age="+age+(secure?"; Secure":""));
    if (path === "/api/logout") {
      const user = await current(req);
      if (user) await users.updateOne({_id:user._id,session:user.session},{$unset:{session:1}});
      cookie("",0);
      return send(200,"Signed out");
    }
    const ip = req.socket.remoteAddress;
    const now = Date.now();
    for (const [key,item] of attempts) if (item.until < now) attempts.delete(key);
    if (!attempts.has(ip)) attempts.set(ip,{count:0,until:now+60000});
    if (++attempts.get(ip).count > 12) return send(429,"Too many attempts. Try again in a minute.");
    const email = typeof data?.email === "string" ? data.email.trim().toLowerCase() : "";
    const password = data?.password;
    if (rules.error("email",email) || typeof password !== "string" || password.length < 12 || password.length > 128)
      return send(400,"Enter a valid email and a password of 12–128 characters.");
    const jti = randomBytes(32).toString("hex");
    const session = hash(jti);
    if (path === "/api/register") {
      if (rules.error("name",data.name)) return send(400,"Enter your name (up to 50 characters).");
      const starter = {};
      if (!data.legacyKey) {
        for (const field of ["role","location","about","skills"]) {
          const issue = rules.error(field,data[field]);
          if (issue) return send(400, "Check " + field + ". " + issue);
          starter[field] = data[field].trim();
        }
      }
      let cardId = randomBytes(12).toString("hex");
      if (data.legacyKey) {
        if (typeof data.legacyKey !== "string" || !/^[a-f0-9]{64}$/.test(data.legacyKey))
          return send(400,"Invalid original edit key.");
        cardId = hash(data.legacyKey).slice(0,24);
        if (!await db.collection("profiles").findOne({_id:cardId},{projection:{_id:1}}))
          return send(404,"Previous card unavailable. Check the database or uncheck import.");
      }
      index ??= users.createIndex({cardId:1},{unique:true}).catch(error => {index=null;throw error;});
      await index;
      const salt = randomBytes(16).toString("hex");
      const digest = (await derive(password,salt,64,options)).toString("hex");
      try {
        await users.insertOne({_id:email,name:data.name.trim(),cardId,starter,salt,digest,session});
      } catch(error) {
        if (error.code === 11000) return send(409,"Email or card already registered. Sign in instead.");
        throw error;
      }
    } else {
      const user = await users.findOne({_id:email});
      const digest = await derive(password,user?.salt || "unknown",64,options);
      if (!user || !timingSafeEqual(digest,Buffer.from(user.digest,"hex")))
        return send(401,"Incorrect email or password.");
      await users.updateOne({_id:email},{$set:{session}});
    }
    const token = jwt.sign({},secret,{algorithm:"HS256",subject:email,jwtid:jti,
      issuer:"profilecard",audience:"editor",expiresIn:ttl});
    cookie(token,ttl);
    send(200,"Signed in");
  }
  return {current,handle};
};
