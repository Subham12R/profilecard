const $ = (selector) => document.querySelector(selector);
const form = $("#editor"),
  slot = $(".editor-slot"),
  edit = $("#edit");
const file = $("[type=file]"),
  portrait = $("#portrait"),
  original = portrait.src;
const mobile = matchMedia("(max-width: 860px)");
const card = $("main");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const ease = [0.22, 1, 0.36, 1];
const read = () =>
  Object.fromEntries(
    [...new FormData(form)].map(([key, val]) => [key, val.trim()]),
  );
const { networks, limit } = profileRules;
const published = $("#published");
for (const [name, max] of Object.entries(profileRules.limits))
  form.elements.namedItem(name).maxLength = max;
const picker = $("#add-link");
const linkFields = $("#link-fields");
const networkKeys = Object.keys(networks);
const activeLinks = (data) =>
  networkKeys.filter((key) => Object.hasOwn(data, key)).slice(0, limit);

function refreshPicker() {
  const count = linkFields.childElementCount;
  $("#count").textContent = count + " of " + limit;
  picker.disabled = count >= limit;
  picker.querySelector("span").textContent = picker.disabled
    ? "Remove a link to add another" : "Add social link";
  menu.replaceChildren();
  for (const key of networkKeys) {
    if (form.elements.namedItem(key)) continue;
    const link = $("#" + key);
    const option = document.createElement("button");
    option.type = "button";
    option.append(link.querySelector("svg").cloneNode(true), link.ariaLabel);
    option.onclick = () => {
      menu.hidePopover();
      const input = addLink(key, key === "portfolio" ? networks[key] : "");
      refreshPicker();
      update();
      input?.focus();
    };
    menu.append(option);
  }
}
const menu = $("#link-menu");
function placeMenu() {
  const rect = picker.getBoundingClientRect();
  const above = rect.top > innerHeight - rect.bottom;
  Object.assign(menu.style, {
    left: rect.left + "px",
    width: rect.width + "px",
    top: above ? "auto" : rect.bottom + 6 + "px",
    bottom: above ? innerHeight - rect.top + 6 + "px" : "auto",
    maxHeight: Math.min(264, (above ? rect.top : innerHeight - rect.bottom) - 16) + "px",
  });
}
menu.ontoggle = () => {
  if (!menu.matches(":popover-open")) return;
  placeMenu();
  menu.firstElementChild?.focus({preventScroll:true});
};
menu.onkeydown = (event) => {
  const options = [...menu.children];
  const index = options.indexOf(document.activeElement);
  const next = {
    ArrowDown: (index + 1) % options.length,
    ArrowUp: (index + options.length - 1) % options.length,
    Home: 0, End: options.length - 1,
  }[event.key];
  if (next !== undefined) {
    event.preventDefault();
    options[next].focus();
  }
};
window.addEventListener("resize", placeMenu);
document.addEventListener("scroll", event => {
  if (event.target !== menu && menu.matches(":popover-open")) placeMenu();
}, true);

function addLink(key, value) {
  if (
    !networkKeys.includes(key) ||
    linkFields.childElementCount >= limit ||
    form.elements.namedItem(key)
  )
    return;
  const link = $("#" + key);
  const row = document.createElement("div");
  const input = document.createElement("input");
  Object.assign(input, {
    type: "url",
    name: key,
    required: true,
    maxLength: 2048,
    value,
    placeholder: networks[key],
  });
  input.setAttribute("aria-label", link.ariaLabel + " URL");
  const remove = document.createElement("button");
  remove.type = "button";
  remove.ariaLabel = "Remove " + link.ariaLabel;
  remove.append($("header button svg").cloneNode(true));
  remove.onclick = () => {
    row.remove();
    refreshPicker();
    update();
    picker.focus();
  };
  const icon = link.querySelector("svg").cloneNode(true);
  icon.dataset.tip = link.ariaLabel;
  row.append(icon, input, remove);
  linkFields.append(row);
  return input;
}
const account = JSON.parse($("#account")?.textContent || "null");
const draftKey = account && "card-profile:" + account.cardId;
let profile = { ...read(), photo:null }, photo = "", dark = false;
if (published) {
  profile = JSON.parse(published.textContent);
  $("#return").hidden = $("#share-status").hidden = true;
} else if (account) {
  profile = account.profile || {...read(),...account.starter,name:account.name,email:account.email,photo:null};
  try {
    const draft = JSON.parse(localStorage.getItem(draftKey));
    if (draft) profile = draft;
  } catch {}
}
try { dark = localStorage.getItem("card-theme") === "dark"; } catch {}
edit.hidden = !account;
$("#register").hidden = $("#sign-in").hidden = !!(account || published);
$("#logout").hidden = !account;
$(".credit").hidden = !account;
function updateCredit() {
  if (!account) return;
  const name = $(".credit strong");
  name.textContent = profile.name;
  if (/^https:\/\//i.test(profile.portfolio || "")) {
    const link = document.createElement("a");
    link.href = profile.portfolio;
    link.target = "_blank";
    link.rel = "noopener";
    link.title = "Portfolio";
    link.textContent = profile.name;
    name.replaceChildren(link);
  }
  const letters = $("#avatar-letters");
  $(".credit img")?.remove();
  letters.hidden = profile.photo !== null;
  if (letters.hidden) {
    const image = new Image(36,36);
    image.alt = "";
    image.src = profile.photo || original;
    letters.before(image);
  }
  letters.textContent = profile.name.split(/\s+/).slice(0,2).map(w=>w[0]).join("").toUpperCase();
  $("#account-email").textContent = account.email;
  $("#account-email").href = "mailto:" + account.email;
}
updateCredit();
$("#logout").onclick = async () => {
  try {
    const result = await fetch("/api/logout",{method:"POST",headers:{"Content-Type":"application/json"},body:"{}"});
    if (!result.ok) throw new Error();
    location.replace("/");
  } catch { alert("Sign out failed. Please retry."); }
};
window.addEventListener("pageshow",e => { if (e.persisted && !published) location.reload(); });
function applyTheme() {
  document.documentElement.classList.toggle("dark", dark);
  $("#theme").setAttribute("aria-pressed", dark);
}
applyTheme();
$("#theme").onclick = ({ currentTarget }) => {
  dark = !dark;
  const root = document.documentElement;
  if (reducedMotion.matches || !document.startViewTransition) {
    applyTheme();
  } else {
    const { left, top, width, height } = currentTarget.getBoundingClientRect();
    const x = left + width / 2;
    const y = top + height / 2;
    const radius = Math.hypot(
      Math.max(x, innerWidth - x),
      Math.max(y, innerHeight - y),
    );
    root.style.setProperty("--origin", `${x}px ${y}px`);
    root.style.setProperty("--radius", `${Math.ceil(radius)}px`);
    document.startViewTransition(applyTheme);
  }
  if (!reducedMotion.matches) {
    currentTarget.animate(
      [
        { rotate: dark ? "-40deg" : "40deg", scale: 0.85 },
        { rotate: "0deg", scale: 1 },
      ],
      { duration: 240, easing: "cubic-bezier(.22,1,.36,1)" },
    );
  }
  try {
    localStorage.setItem("card-theme", dark ? "dark" : "light");
  } catch {}
};
function skills(value) {
  return value
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);
}
const brands = new Map(
  [...$("#icons").content.children].map((icon) => [icon.dataset.brand, icon]),
);
const aliases = new Map(
  Object.entries({
    js: "javascript",
    ts: "typescript",
    css: "css3",
    html: "html5",
    nodejs: "nodedotjs",
    nextjs: "nextdotjs",
    reactjs: "react",
  }),
);
function updateFavicon() {
  const icon = $("#favicon");
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext("2d");
  const initials = $("#initials");
  if (!initials.hidden) {
    ctx.fillStyle = "#101010";
    ctx.fillRect(0, 0, 64, 64);
    ctx.fillStyle = "white";
    ctx.font = "bold 32px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(initials.textContent, 32, 33, 60);
  } else {
    const {naturalWidth: w, naturalHeight: h} = portrait;
    if (!portrait.complete || !w) return;
    const size = Math.min(w, h);
    ctx.drawImage(portrait, (w-size)/2, (h-size)/2, size, size, 0, 0, 64, 64);
  }
  try {
    icon.href = canvas.toDataURL();
  } catch {
    // Local file previews can restrict canvas export.
    icon.href = portrait.src;
  }
}
portrait.addEventListener("load", updateFavicon);

function display(data = profile, changed) {
  const moving =
    changed && !mobile.matches && !reducedMotion.matches && window.Motion
      ? [
          ...document.querySelectorAll(
            "main .hero, main .details > *, .profile-bar",
          ),
        ]
      : [];
  const before = moving.map((el) => el.getBoundingClientRect().top);
  const guest = !account && !published;
  const removed = data.photo === null;
  $(".lucide-badge-check").toggleAttribute("hidden", guest);
  $("#email").hidden = !data.email;
  $(".actions").hidden = guest;
  $(".hero").classList.toggle("guest", guest);
  const wasRemoved = !$("#initials").hidden;
  $("#remove-photo").hidden = removed;
  $("#initials").hidden = !removed;
  $("#initials").textContent = guest ? "Your photo" : data.name.split(/\s+/).slice(0,2).map(word => word[0]).join("").toUpperCase();
  portrait.style.visibility = removed ? "hidden" : "";
  const src = data.photo || original;
  if (portrait.src !== src) {
    portrait.src = src;
    reveal(portrait, 4);
  }
  if (removed || wasRemoved || !changed) updateFavicon();
  for (const el of card.querySelectorAll("[data-field]")) {
    const value = data[el.dataset.field] || form.elements.namedItem(el.dataset.field).placeholder;
    if (el.textContent !== value) el.textContent = value;
  }
  if (!changed || changed === "skills") {
    const list = $(".skills");
    const previous = [...list.children];
    list.replaceChildren(
      ...skills(data.skills || "Your skills").map((skill, index) => {
        if (previous[index]?.textContent === skill) return previous[index];
        const chip = document.createElement("span");
        const key = skill.toLowerCase().replace(/[. ]/g, "");
        const icon = brands.get(aliases.get(key) || key);
        if (icon) chip.append(icon.cloneNode(true));
        chip.append(skill);
        return chip;
      }),
    );

    if (changed)
      for (const chip of list.children)
        if (!previous.includes(chip)) pulse(chip);
  }
  if (data.email) $("#email").href = "mailto:" + data.email;
  const active = activeLinks(data);
  $(".actions").classList.toggle("full", active.length === limit);
  for (const key of networkKeys) {
    const link = $("#" + key);
    link.hidden = !active.includes(key);
    if (/^https:\/\//i.test(data[key])) link.href = data[key];
    else link.removeAttribute("href");
  }
  const offsets = moving.map(
    (el, i) => before[i] - el.getBoundingClientRect().top,
  );
  moving.forEach((el, i) => {
    if (Math.abs(offsets[i]) > 3)
      Motion.animate(el, { y: [offsets[i], 0] }, { duration: 0.28, ease });
  });
  if (changed && changed !== "skills") {
    const target = card.querySelector('[data-field="' + changed + '"]');
    pulse(
      target?.parentElement.matches("h1, .location")
        ? target.parentElement
        : target || $("#" + changed),
    );
  }
}

function pulse(el) {
  if (!el || reducedMotion.matches || !window.Motion) return;
  Motion.animate(
    el,
    { opacity: [0.78, 1], y: [2, 0] },
    { duration: 0.24, ease },
  );
}
display();
document.title = profile.name ? profile.name + " · Profile" : "Create your profile";
function reveal(element, distance) {
  if (reducedMotion.matches || !window.Motion) return;
  Motion.animate(
    element,
    {
      opacity: [0, 1],
      transform: [`translateY(${distance}px)`, "none"],
    },
    { duration: 0.38, ease },
  );
}

reveal(card, 16);
if (!reducedMotion.matches && window.Motion) {
  Motion.animate(
    "main .details > *",
    {
      opacity: [0, 1],
      transform: ["translateY(8px)", "none"],
    },
    { duration: 0.32, delay: Motion.stagger(0.04), ease },
  );
}

function update(event) {
  if (event && !event.target.name) return;
  const data = read();
  const about = form.elements.namedItem("about");
  $("#about-count").textContent = about.value.length + " / " + about.maxLength;
  for (const [key, val] of Object.entries(data)) {
    form.elements.namedItem(key).setCustomValidity(profileRules.error(key,val));
  }
  display({ ...data, photo }, event?.target.name);
  $("small").textContent = "Unsaved changes";
}
function scrollToItem(item) {
  item.scrollIntoView({
    block: "center",
    behavior: reducedMotion.matches ? "instant" : "smooth",
  });
}
const guide = $("#guide"), help = $("#help");
function showGuide(open) {
  guide.hidden = !open;
  help.setAttribute("aria-expanded",String(open));
  if (!open && account) {
    try {localStorage.setItem("guide:"+account.cardId,"seen");} catch {}
  }
}
help.onclick = () => showGuide(guide.hidden);
$("#guide button").onclick = () => { showGuide(false); help.focus(); };
form.addEventListener("pointerdown",e => {
  if (!guide.hidden && !e.target.closest("header")) showGuide(false);
});
form.addEventListener("input", () => { if (!guide.hidden) showGuide(false); });
edit.onclick = () => {
  if (!account) return;
  if (location.pathname !== "/edit") history.pushState(null,"","/edit");
  flipCard(false);
  if (!slot.inert) return scrollToItem(form);
  form.reset();
  linkFields.replaceChildren();
  for (const key of activeLinks(profile)) addLink(key, profile[key]);
  refreshPicker();
  for (const [key, value] of Object.entries(profile))
    if (form.elements.namedItem(key))
      form.elements.namedItem(key).value = value;
  photo = profile.photo === undefined ? "" : profile.photo;
  update();
  $("small").textContent = "Changes save on this device";
  slot.inert = false;
  $(".workspace").classList.add("editing");
  edit.setAttribute("aria-expanded", "true");
  $(".panel").scrollTop = 0;
  try { showGuide(!localStorage.getItem("guide:"+account.cardId)); } catch { showGuide(true); }
  (guide.hidden ? form.elements.namedItem("name") : $("#guide button")).focus({ preventScroll: true });
  if (mobile.matches) {
    reveal($(".fields"), 14);
    scrollToItem(form);
  }
};
function closeEditor() {
  showGuide(false);
  if (location.pathname === "/edit") history.replaceState(null,"","/");
  menu.hidePopover();
  resetCrop();
  slot.inert = true;
  $(".workspace").classList.remove("editing");
  edit.setAttribute("aria-expanded", "false");
  display();
  edit.focus({ preventScroll: true });
  if (mobile.matches) scrollToItem(card);
}
$("header button").onclick = $("footer button").onclick = closeEditor;
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !slot.inert && !menu.matches(":popover-open"))
    !guide.hidden ? showGuide(false) : crop.hidden ? closeEditor() : resetCrop();
});
$("#preview").onclick = () => scrollToItem(card);
form.oninput = update;
$(".photo-row button").onclick = () => file.click();

const crop = $("#crop"),
  canvas = $("#crop canvas"),
  zoom = $("#zoom");
const progress = $("progress"),
  apply = $("#apply"),
  save = $("footer .primary");
let reader, bitmap, drag;
let offsetX = 0,
  offsetY = 0;
function resetCrop() {
  reader?.abort();
  reader = null;
  bitmap?.close();
  bitmap = drag = null;
  file.value = "";
  crop.hidden = true;
  save.disabled = false;
}
$("#discard").onclick = resetCrop;
$("#remove-photo").onclick = () => {
  resetCrop();
  photo = null;
  update();
};

function drawCrop() {
  if (!bitmap) return;
  const scale =
    Math.max(canvas.width / bitmap.width, canvas.height / bitmap.height) *
    Number(zoom.value);
  const width = bitmap.width * scale,
    height = bitmap.height * scale;
  const clamp = (n, max) => Math.min(max, Math.max(-max, n));
  offsetX = clamp(offsetX, (width - canvas.width) / 2);
  offsetY = clamp(offsetY, (height - canvas.height) / 2);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(
    bitmap,
    (canvas.width - width) / 2 + offsetX,
    (canvas.height - height) / 2 + offsetY,
    width,
    height,
  );
}
canvas.onpointerdown = (e) => {
  canvas.setPointerCapture(e.pointerId);
  drag = { x: e.clientX, y: e.clientY };
};
canvas.onlostpointercapture = () => (drag = null);
canvas.onpointermove = (e) => {
  if (!drag || !canvas.hasPointerCapture(e.pointerId)) return;
  const ratio = canvas.width / canvas.clientWidth;
  offsetX += (e.clientX - drag.x) * ratio;
  offsetY += (e.clientY - drag.y) * ratio;
  drag = { x: e.clientX, y: e.clientY };
  drawCrop();
};
canvas.onkeydown = (e) => {
  const delta = {
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
  }[e.key];
  if (!delta) return;
  e.preventDefault();
  offsetX += delta[0] * 12;
  offsetY += delta[1] * 12;
  drawCrop();
};
function updateZoom() {
  const value = zoom.valueAsNumber;
  zoom.parentElement.style.setProperty(
    "--level",
    (value - zoom.min) / (zoom.max - zoom.min),
  );
  const label = value + "×";
  $("#adjust output").value = label;
  zoom.setAttribute("aria-valuetext", label);
  drawCrop();
}
zoom.oninput = updateZoom;
apply.onclick = () => {
  const cropped = canvas.toDataURL("image/jpeg", 0.92);
  if (cropped.length > profileRules.maxPhoto * 4 / 3 + 23) {
    $("small").textContent = "Cropped image exceeds 1.5 MB.";
    return;
  }
  photo = cropped;
  resetCrop();
  update();
};
file.onchange = () => {
  const selected = file.files[0];
  if (!selected) return;
  resetCrop();
  if (!["image/jpeg","image/png","image/webp"].includes(selected.type) || selected.size > 10 * 1024 * 1024) {
    $("small").textContent = "Choose a JPEG, PNG or WebP up to 10 MB.";
    return;
  }
  const task = (reader = new FileReader());
  crop.hidden = $("#loading").hidden = false;
  $("#adjust").hidden = save.disabled = apply.disabled = true;
  progress.value = 0;
  $(".panel").scrollTop = 0;
  const fail = () => {
    if (reader !== task) return;
    resetCrop();
    $("small").textContent = "Please choose a valid photo.";
  };
  task.onerror = fail;
  task.onprogress = (e) => {
    if (e.lengthComputable) progress.value = (85 * e.loaded) / e.total;
  };
  task.onload = async () => {
    progress.value = 85;
    try {
      const image = await createImageBitmap(
        new Blob([task.result], { type: selected.type }),
      );
      if (reader !== task) return image.close();
      if (image.width * image.height > 32000000) {
        image.close();
        fail();
        $("small").textContent = "Choose a photo under 32 megapixels.";
        return;
      }
      bitmap = image;
      canvas.width = 1080;
      canvas.height = Math.round(
        (canvas.width * portrait.clientHeight) / portrait.clientWidth,
      );
      offsetX = offsetY = 0;
      zoom.value = "1";
      updateZoom();
      progress.value = 100;
      requestAnimationFrame(() => {
        if (reader !== task) return;
        $("#loading").hidden = true;
        $("#adjust").hidden = apply.disabled = false;
        canvas.focus({ preventScroll: true });
      });
    } catch {
      fail();
    }
  };
  task.readAsArrayBuffer(selected);
};
form.onsubmit = (event) => {
  event.preventDefault();
  if (!account || !crop.hidden) return;
  const next = { ...read(), photo };
  try {
    localStorage.setItem(draftKey, JSON.stringify(next));
  } catch {
    $("small").textContent = "Unable to save. Check browser storage.";
    return;
  }
  profile = next;
  updateCredit();
  document.title = profile.name ? profile.name + " · Profile" : "Create your profile";
  closeEditor();
};

const tip = document.createElement("div");
tip.id = "icon-tip";
tip.popover = "manual";
tip.setAttribute("role", "tooltip");
document.body.append(tip);
for (const control of document.querySelectorAll("button[title], a[title]")) {
  control.dataset.tip = control.title;
  control.removeAttribute("title");
}
const tipTargets = "[data-tip], #link-fields button, header [aria-label=Close], .actions a";
function showTip(event) {
  const target = event.target.closest(tipTargets);
  if (!target || target.contains(event.relatedTarget) || event.pointerType === "touch") return;
  tip.textContent = target.dataset.tip || target.ariaLabel;
  tip.showPopover();
  const rect = target.getBoundingClientRect();
  const x = rect.left + (rect.width - tip.offsetWidth) / 2;
  tip.style.left = Math.max(6, Math.min(x, innerWidth - tip.offsetWidth - 6)) + "px";
  tip.style.top = (rect.top > tip.offsetHeight + 10 ? rect.top - tip.offsetHeight - 8 : rect.bottom + 8) + "px";
}
document.addEventListener("pointerover", showTip);
document.addEventListener("focusin", showTip);
document.addEventListener("pointerout", event => {
  const target = event.target.closest(tipTargets);
  if (target && !target.contains(event.relatedTarget)) tip.hidePopover();
});
for (const name of ["focusout", "pointerdown", "scroll", "keydown"])
  document.addEventListener(name, () => tip.hidePopover(), true);

const publish = $("#publish");
const statusLine = $("#share-status");
const qr = $("#qr");
let publicURL = published ? location.origin + location.pathname :
  account?.profile ? location.origin + "/p/" + account.cardId : "";

function renderPass() {
  $("#pass-name").textContent = profile.name || "Your name";
  $("#pass-role").textContent = profile.role;
  const avatar = $("#pass-avatar");
  avatar.hidden = !account && !published;
  if (profile.photo === null) {
    avatar.textContent = $("#initials").textContent;
  } else {
    const photo = new Image();
    photo.alt = "";
    photo.src = profile.photo || original;
    avatar.replaceChildren(photo);
  }
  publish.hidden = !!published;
  publish.textContent = !account ? "Sign in to publish" : publicURL ? "Update published card" : "Publish card";
  qr.hidden = !publicURL;
  $("#share-actions").hidden = !!published || !publicURL;
  $("#share-help").textContent = publicURL
    ? "Scan to open this profile"
    : "Publish your profile and photo to create a QR code and NFC link. Your email and selected links will be public.";
  if (!publicURL) return;
  const code = qrcode(0,"M");
  code.addData(publicURL);
  code.make();
  const count = code.getModuleCount();
  const size = 14;
  qr.width = qr.height = (count + 8) * size;
  const ctx = qr.getContext("2d");
  ctx.fillStyle = "white";
  ctx.fillRect(0,0,qr.width,qr.height);
  ctx.fillStyle = "#111";
  for (let y=0; y<count; y++)
    for (let x=0; x<count; x++)
      if (code.isDark(y,x)) ctx.fillRect((x+4)*size,(y+4)*size,size,size);
  if (published) return;
  $("#download").href = qr.toDataURL();
  if (/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname))
    statusLine.textContent = "Local preview only. Use a public host for phone scans.";
}

function flipCard(back) {
  if (!slot.inert) return;
  statusLine.textContent = "";
  if (back) renderPass();
  const restore = card.contains(document.activeElement);
  card.classList.toggle("flipped",back);
  $("#flip").setAttribute("aria-pressed", String(back));
  $("#flip").dataset.tip = back ? "Back to profile" : "QR & NFC";
  $("#front").inert = back;
  $("#back").inert = !back;
  if (restore || (back && document.activeElement !== $("#flip")))
    $(back && !published ? "#return" : "#flip").focus({preventScroll:true});
}
card.addEventListener("click", event => {
  if (event.target.closest("a,button") || window.getSelection().toString()) return;
  flipCard(!card.classList.contains("flipped"));
});
$("#flip").onclick = () => flipCard(!card.classList.contains("flipped"));
$("#return").onclick = () => flipCard(false);
document.addEventListener("keydown", e => {
  if (e.key === "Escape" && card.classList.contains("flipped")) flipCard(false);
});
publish.onclick = async () => {
  if (published || publish.disabled) return;
  if (!account) return location.assign("/login");
  if (location.protocol === "file:") {
    statusLine.textContent = "Run npm start and open the site through the server.";
    return;
  }
  for (const [field, value] of Object.entries(profile)) {
    if (field === "photo") continue;
    const issue = profileRules.error(field, value);
    if (issue) {
      statusLine.textContent = "Check " + (document.getElementById(field)?.ariaLabel || field) + ". " + issue;
      return;
    }
  }
  publish.disabled = edit.disabled = true;
  statusLine.textContent = "Publishing…";
  try {
    const response = await fetch("/api/publish", {
      method:"POST", headers:{"Content-Type":"application/json", "X-Card-Id":account.cardId},
      body:JSON.stringify(profile),
    });
    if (!response.ok) {
      if (response.status === 401) return location.assign("/login");
      const messages = {
        400: "Check your profile fields and cropped photo.",
        403: "Account changed. Reload the page.",
        404: "Publish endpoint missing. Open the Node server started with npm start.",
        405: "This host cannot publish. Open the Node server started with npm start.",
        413: "The photo is too large. Choose a smaller one.",
        503: "Profile storage unavailable. Check the server’s MongoDB connection.",
      };
      statusLine.textContent = messages[response.status] || "Publish failed (HTTP " + response.status + ").";
      return;
    }
    if (!response.headers.get("content-type")?.includes("application/json")) {
      statusLine.textContent = "Open the Node server started with npm start to publish.";
      return;
    }
    const {id} = await response.json();
    try { localStorage.removeItem(draftKey); } catch {}
    publicURL = location.origin + "/p/" + id;
    statusLine.textContent = "Published. Sign in to update your card.";
    renderPass();
  } catch {
    statusLine.textContent = "Could not publish. Check your connection and browser storage.";
  } finally {
    publish.disabled = edit.disabled = false;
  }
};
$("#copy-link").onclick = async () => {
  try {
    await navigator.clipboard.writeText(publicURL);
    statusLine.textContent = "Link copied";
  } catch { statusLine.textContent = publicURL; }
};
$("#write-tag").onclick = async () => {
  if (/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) {
    statusLine.textContent = "Open the public site before writing a tag.";
    return;
  }
  if (!window.NDEFReader) {
    statusLine.textContent = "Copy the link and write it as a URL with an NFC app.";
    return;
  }
  try {
    statusLine.textContent = "Hold a writable NFC tag near your phone.";
    await new NDEFReader().write({records:[{recordType:"url",data:publicURL}]},
      {overwrite:false,signal:AbortSignal.timeout(30000)});
    statusLine.textContent = "NFC card ready";
  } catch { statusLine.textContent = "Write failed. Try a blank, writable NFC tag."; }
};

const printButton = $("#print-card");
printButton.onclick = async () => {
  if (!publicURL || printButton.disabled) return;
  printButton.disabled = true;
  statusLine.textContent = "Preparing both sides…";
  try {
    const { downloadCard } = await import("./print-card.js");
    await downloadCard(profile, original, publicURL);
    statusLine.textContent = "Print A4 at 100%, double-sided, flip on the long edge.";
  } catch (error) {
    console.error(error);
    statusLine.textContent = "Could not create the PDF. Reload and try again.";
  } finally {
    printButton.disabled = false;
  }
};

if (account && location.pathname === "/edit") edit.click();
window.addEventListener("popstate", () => {
  if (!account) return;
  if (location.pathname === "/edit") edit.click();
  else if (!slot.inert) closeEditor();
});
