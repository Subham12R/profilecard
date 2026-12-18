import { PDFDocument, rgb } from "./pdf-lib.js";

// 20 pixels per millimetre at the final trim size.
const width = 1080, height = 1712, inset = 80;
const mm = 72 / 25.4;

function face(color) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, width, height);
  return ctx;
}

function text(ctx, value, top, size, weight, color, maxLines = 1) {
  const space = width - inset * 2;
  ctx.fillStyle = color;
  ctx.textBaseline = "top";
  ctx.font = weight + " " + size + "px Inter, sans-serif";
  const lines = [""];
  for (const word of value.split(/\s+/)) {
    let i = lines.length - 1;
    const next = (lines[i] + " " + word).trim();
    if (ctx.measureText(next).width <= space) lines[i] = next;
    else {
      if (lines[i]) lines.push("");
      for (const ch of word) {
        i = lines.length - 1;
        if (ctx.measureText(lines[i] + ch).width > space) lines.push(ch);
        else lines[i] += ch;
      }
    }
  }
  if (lines.length > maxLines && size > 36)
    return text(ctx, value, top, size - 2, weight, color, maxLines);
  if (lines.length > maxLines) {
    lines.length = maxLines;
    let last = Array.from(lines.at(-1));
    while (ctx.measureText(last.join("") + "…").width > space) last.pop();
    lines[maxLines-1] = last.join("") + "…";
  }
  for (const line of lines) {
    ctx.fillText(line, ctx.textAlign === "center" ? width / 2 : inset, top);
    top += size * 1.24;
  }
  return top;
}

async function front(profile, original) {
  const ctx = face("#ffffff");
  const ink = "#19191c", sub = "#525259";
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(42, 42, 996, 650, 70);
  ctx.clip();
  if (profile.photo === null) {
    ctx.fillStyle = ink;
    ctx.fillRect(0,0,width,700);
    ctx.textAlign = "center";
    text(ctx, profile.name.split(/\s+/).slice(0,2).map(w => w[0]).join("").toUpperCase(), 270, 165, 650, "white");
  } else {
    const image = new Image();
    image.src = profile.photo || original;
    await image.decode();
    const scale = Math.max(996/image.width, 650/image.height);
    const w = image.width * scale, h = image.height * scale;
    ctx.drawImage(image, 42 + (996-w)/2, 42 + (650-h)/2, w, h);
  }
  ctx.restore();
  let y = text(ctx, profile.name, 750, 76, 700, ink, 2);
  y = text(ctx, profile.role + "  |  " + profile.location, y+12, 43, 500, sub, 2);
  const skills = profile.skills.split(",").map(s => s.trim()).join("  ·  ");
  y = text(ctx, profile.about, y+44, 42, 400, sub, Math.max(2,Math.floor((1310-y)/52)));
  if (y <= 1290) {
    text(ctx, "Technical skills", y+52, 38, 650, ink);
    text(ctx, skills, y+108, 39, 500, sub, 2);
  } else {
    text(ctx, skills, y+28, 38, 600, ink, 2);
  }
  ctx.fillStyle = "#d5d5da";
  ctx.fillRect(inset, 1490, width-2*inset, 3);
  text(ctx, profile.email || location.host, 1540, 43, 600, ink, 2);
  return ctx.canvas;
}

function back(profile, url) {
  const ctx = face("#19191c");
  ctx.textAlign = "center";
  text(ctx, profile.name, 135, 68, 700, "white", 2);
  text(ctx, profile.role, 320, 43, 500, "#d2d2d8", 2);
  text(ctx, "Scan to open my profile", 1270, 51, 600, "white");
  text(ctx, new URL(url).host, 1430, 42, 500, "#d2d2d8", 2);
  return ctx.canvas;
}

export async function downloadCard(profile, original, url) {
  await document.fonts.ready;
  const pdf = await PDFDocument.create();
  pdf.setTitle(profile.name + " · Double-sided profile card");
  const w = 54*mm, h = 85.6*mm;
  const x = (210*mm-w)/2, y = (297*mm-h)/2;
  for (const canvas of [await front(profile,original), back(profile,url)]) {
    const page = pdf.addPage([210*mm,297*mm]);
    const image = await pdf.embedPng(canvas.toDataURL());
    page.drawImage(image, {x, y, width:w, height:h});
    for (const sx of [-1,1]) for (const sy of [-1,1]) {
      const cx = sx < 0 ? x : x+w, cy = sy < 0 ? y : y+h;
      for (const [dx,dy] of [[sx*mm,0],[0,sy*mm]]) {
        page.drawLine({start:{x:cx+dx,y:cy+dy},end:{x:cx+5*dx,y:cy+5*dy},thickness:0.35});
      }
    }
    page.drawText("A4   /   Actual size (100%)   /   Duplex, flip on long edge   /   Trim to 54 x 85.6 mm",
      {x:40,y:35,size:9,color:rgb(.35,.35,.38)});
  }
  // Draw each QR row as vector runs to keep module edges sharp at any resolution.
  const page = pdf.getPages()[1];
  const code = window.qrcode(0,"M");
  code.addData(url);
  code.make();
  const count = code.getModuleCount(), side = 36*mm, unit = side/(count+8);
  const left = x+(w-side)/2, bottom = y+(h-side)/2;
  page.drawRectangle({x:left,y:bottom,width:side,height:side,color:rgb(1,1,1)});
  for (let row=0;row<count;row++) {
    for (let col=0;col<count;) {
      if (!code.isDark(row,col)) { col++; continue; }
      const start = col;
      while (col<count && code.isDark(row,col)) col++;
      page.drawRectangle({x:left+(start+4)*unit,y:bottom+(count-row+3)*unit,
        width:(col-start)*unit,height:unit,color:rgb(0,0,0)});
    }
  }
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([await pdf.save()], {type:"application/pdf"}));
  link.download = "profile-card-duplex.pdf";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
}
