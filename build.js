// Pitchside Notes site builder.
// Reads content/*.md and writes the finished website into dist/. Vercel runs this automatically (see vercel.json).
// You normally never edit this file. Site name and address are the three lines under "SETTINGS".
const fs = require("fs"), path = require("path");
const missingAssets = [];
const ROOT = __dirname, OUT = path.join(ROOT, "dist"), STATIC = path.join(ROOT, "static"), warn = [];

// ---------- SETTINGS ----------
const SITE = "https://kickpulse-final.vercel.app";          // your site address (no slash at the end)
const NAME = "Pitchside Notes by KickPulse";
const AUTHOR = "Sheeraz Khan"; // shown on every article as the author (the page shows it in capitals). Empty "" = use each article's own author line.
const KP = "https://kickpulse-football.vercel.app";          // your KickPulse scores site
// Phase 1 (SEO 2026-12): URLs that vercel.json redirects must never appear in sitemap.xml or as hreflang targets.
const REDIRECT_RES = (() => { try { return (JSON.parse(fs.readFileSync(path.join(__dirname, "vercel.json"), "utf8")).redirects || []).map((r) => new RegExp("^" + r.source.replace(/\{\/\}\?$/, "").replace(/\/$/, "").replace(/:[A-Za-z_]+\(([^)]*)\)/g, "($1)").replace(/:[A-Za-z_]+/g, "[^/]+") + "/?$")); } catch (e) { return []; } })();
const isRedirected = (u) => REDIRECT_RES.some((re) => re.test(u));
const KPL = [["/mls-live-scores/", "MLS live scores today"], ["/mls-schedule/", "MLS schedule"], ["/mls-on-tv/", "MLS on TV"], ["/mls-playoffs/", "MLS playoffs matches today"], ["/inter-miami-live-score/", "Inter Miami live score"]];
// KickPulse Live pages that were OPENED AND CHECKED on 9 December 2026 (they exist and show the right competition or club).
// Only addresses in these two lists are ever linked. Before you add one, open it in a browser and make sure it works.
// Competitions without a KickPulse page (for example Copa del Rey, Brasileirao) get the general "football matches today" page.
const KP_COMP = {
  "mls": { name: "MLS", live: "/mls-live-scores/", schedule: "/mls-schedule/", table: "/mls-standings/", more: [["/mls-playoffs/", "MLS playoffs"], ["/mls-results/", "MLS results"]] },
  "champions-league": { name: "Champions League", live: "/champions-league-live-scores/", schedule: "/champions-league-schedule/", table: "/champions-league-standings/" },
  "europa-league": { name: "Europa League", live: "/europa-league-live-scores/", schedule: "/europa-league-schedule/", table: "/europa-league-standings/" },
  "conference-league": { name: "Conference League", live: "/conference-league-live-scores/", schedule: "/conference-league-schedule/", table: "/conference-league-standings/" },
  "nations-league": { name: "Nations League", live: "/nations-league-live-scores/", schedule: "/nations-league-schedule/", table: "/nations-league-standings/" },
  "premier-league": { name: "Premier League", live: "/premier-league-live-scores/", schedule: "/premier-league-schedule/", table: "/premier-league-standings/" },
  "la-liga": { name: "La Liga", live: "/la-liga-live-scores/", schedule: "/la-liga-schedule/", table: "/la-liga-standings/" },
  "serie-a": { name: "Serie A", live: "/serie-a-live-scores/", schedule: "/serie-a-schedule/", table: "/serie-a-standings/" },
  "bundesliga": { name: "Bundesliga", live: "/bundesliga-live-scores/", schedule: "/bundesliga-schedule/", table: "/bundesliga-standings/" },
  "ligue-1": { name: "Ligue 1", live: "/ligue-1-live-scores/", schedule: "/ligue-1-schedule/", table: "/ligue-1-standings/" },
  "saudi-pro-league": { name: "Saudi Pro League", live: "/saudi-pro-league-live-scores/", schedule: "/saudi-pro-league-schedule/", table: "/saudi-pro-league-standings/" },
  "fa-cup": { name: "FA Cup", live: "/fa-cup-live-scores/", schedule: "/fa-cup-schedule/" },
  "international-friendlies": { name: "International football", live: "/football-matches-today/" },
};
const KP_CLUB = { "Real Madrid": "/real-madrid-live-score/", "Barcelona": "/barcelona-live-score/", "Arsenal": "/arsenal-live-score/", "Manchester City": "/manchester-city-live-score/", "Manchester United": "/manchester-united-live-score/", "Liverpool": "/liverpool-live-score/", "Chelsea": "/chelsea-live-score/", "Atlético Madrid": "/atletico-madrid-live-score/", "AC Milan": "/ac-milan-live-score/", "Inter Miami": "/inter-miami-live-score/", "Columbus Crew": "/columbus-crew-live-score/", "LAFC": "/lafc-live-score/", "Seattle Sounders": "/seattle-sounders-live-score/" };
const KP_GENERAL = "/football-matches-today/";
// Other KickPulse pages that were checked and may be linked from inside an article's own text.
const KP_OTHER = ["/", "/soccer-live-scores/", "/mls-on-tv/", "/mls-playoffs/", "/mls-results/", "/world-cup-2026-live-scores/", "/mls-matches-today/"];
const kpLinks = () => [["/", "KickPulse Live"], [KP_GENERAL, "Football matches today"], ["/champions-league-live-scores/", "Champions League live scores"], ["/premier-league-live-scores/", "Premier League live scores"], ["/la-liga-live-scores/", "La Liga live scores"], ["/mls-live-scores/", "MLS live scores"], ["/mls-standings/", "MLS standings"]].map((l) => `<a href="${KP}${l[0]}" rel="noopener">${l[1]}</a>`).join("");
// Search Console "HTML tag" code: put ONLY the content value in the file verify.txt (see README). Nothing to edit here.
const readTxt = (f) => { try { return fs.readFileSync(path.join(ROOT, f), "utf8").trim(); } catch (e) { return ""; } };
const VERIFY = readTxt("verify.txt");

// ---------- helpers ----------
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const slug = (s) => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
// Words used on pages, per language. "en" is the default.
const UI = {
  en: { toc: "In this article", min: "min read", loc: "en-GB", more: "Keep reading", name: "English", sw: "Read this article in English", by: "By", pub: "Published", upd: "Updated", home: "Home", back: "Back to all articles", backUrl: "/articles/", share: "Share this article", copy: "Copy link", copied: "Link copied", faq: "Frequently asked questions", next: "What this means next", notes: { takeaways: "Key takeaways", stats: "Key stats", analysis: "Our analysis", players: "Key players to watch", timeline: "Timeline", next: "What this means next" }, author: "Author" },
  fr: { toc: "Dans cet article", min: "min de lecture", loc: "fr-FR", ctaT: "Suivre le match en direct", cta: (a, b) => `Ouvrez <a href="${a}" rel="noopener">KickPulse</a> pour les scores en direct, ou consultez le <a href="${b}" rel="noopener">programme MLS</a>.`, more: "À lire aussi", name: "Français", sw: "Lire cet article en français", by: "Par", pub: "Publié le", upd: "Mis à jour", home: "Accueil", back: "Retour aux articles en français", backUrl: "/fr/", share: "Partager cet article", copy: "Copier le lien", copied: "Lien copié", faq: "Questions fréquentes", next: "Et maintenant ?", notes: { takeaways: "Points clés", stats: "Les chiffres", analysis: "Notre analyse", players: "Joueurs à suivre", timeline: "Chronologie", next: "Et maintenant ?" }, author: "Auteur" },
  es: { toc: "En este artículo", min: "min de lectura", loc: "es-ES", ctaT: "Sigue el partido en directo", cta: (a, b) => `Abre <a href="${a}" rel="noopener">KickPulse</a> para ver los resultados en directo, o consulta el <a href="${b}" rel="noopener">calendario de la MLS</a>.`, more: "Sigue leyendo", name: "Español", sw: "Leer este artículo en español", by: "Por", pub: "Publicado el", upd: "Actualizado", home: "Inicio", back: "Volver a los artículos en español", backUrl: "/es/", share: "Compartir este artículo", copy: "Copiar enlace", copied: "Enlace copiado", faq: "Preguntas frecuentes", next: "Qué significa esto a continuación", notes: { takeaways: "Puntos clave", stats: "Estadísticas clave", analysis: "Nuestro análisis", players: "Jugadores a seguir", timeline: "Cronología", next: "Qué significa esto a continuación" }, author: "Autor" },
  ur: { toc: "اس مضمون میں", min: "منٹ کا مطالعہ", loc: "ur-PK", ctaT: "میچ لائیو دیکھیں", cta: (a, b) => `لائیو اسکور کے لیے <a href="${a}" rel="noopener">KickPulse</a> کھولیں، یا <a href="${b}" rel="noopener">MLS شیڈول</a> دیکھیں۔`, more: "مزید پڑھیں", name: "اردو", sw: "یہ مضمون اردو میں پڑھیں", by: "تحریر:", pub: "شائع شدہ", upd: "اپ ڈیٹ", home: "ہوم", back: "تمام اردو مضامین", backUrl: "/ur/", share: "یہ مضمون شیئر کریں", copy: "لنک کاپی کریں", copied: "لنک کاپی ہو گیا", faq: "اکثر پوچھے گئے سوالات", next: "آگے کیا ہوگا", notes: { takeaways: "اہم نکات", stats: "اہم اعداد و شمار", analysis: "ہمارا تجزیہ", players: "اہم کھلاڑی", timeline: "واقعات کی ترتیب", next: "آگے کیا ہوگا" }, author: "مصنف" },
};
const LANGS = ["en", "fr", "es", "ur"], RTL = { ur: true };
const T = (lang) => UI[lang] || UI.en;
// Time zone used when an article gives a date/time WITHOUT a zone (you write in Pakistan time).
const TZ_OFFSET = "+05:00", TZ_NAME = "Asia/Karachi", TZ_LABEL = "PKT";
const fmt = (d, loc) => { const dm = String(d).match(/^(\d{4}-\d{2}-\d{2})/), x = new Date((dm ? dm[1] : d) + "T00:00:00Z"); return isNaN(x) ? d : x.toLocaleDateString(loc || "en-GB", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" }); };
// Turns "date:" (+ optional "time:") from the top block into one exact moment.
// 2026-11-21 + time: 18:00  -> 2026-11-21T18:00:00+05:00 (time known)
// 2026-11-19T12:00:00+05:00 -> used as written            (time known)
// 2026-11-21 alone          -> that day, no time is shown on the page (never a fake time)
function parseWhen(dateStr, timeStr) {
  const d = String(dateStr || "").trim(); if (!d) return null;
  let m = d.match(/^(\d{4}-\d{2}-\d{2})(?:[T ](\d{2}:\d{2})(:\d{2})?(\.\d+)?(Z|[+-]\d{2}:?\d{2})?)?$/); if (!m) return null;
  let day = m[1], hm = m[2], sec = m[3] || ":00", zone = m[5] || "";
  const t = String(timeStr || "").trim().match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if (!hm && t) { hm = t[1].padStart(2, "0") + ":" + t[2]; sec = ":" + (t[3] || "00"); }
  if (zone && !zone.includes(":") && zone !== "Z") zone = zone.slice(0, 3) + ":" + zone.slice(3);
  const iso = hm ? `${day}T${hm}${sec}${zone || TZ_OFFSET}` : `${day}T00:00:00${TZ_OFFSET}`, ts = Date.parse(iso);
  return isNaN(ts) ? null : { day, iso, ts, hasTime: !!hm, out: hm ? iso : day };
}
// "22 November 2026, 18:00 PKT" (time only when the article gives one). Month names are written here, so the
// result is the same on every computer (some Node.js versions do not include French/Urdu month names).
const MONTHS = {
  en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
  fr: ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"],
  es: ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"],
  ur: ["جنوری", "فروری", "مارچ", "اپریل", "مئی", "جون", "جولائی", "اگست", "ستمبر", "اکتوبر", "نومبر", "دسمبر"],
};
const TZ_MIN = (() => { const m = TZ_OFFSET.match(/([+-])(\d{2}):(\d{2})/); return (m[1] === "-" ? -1 : 1) * (+m[2] * 60 + +m[3]); })();
function fmtWhen(w, lang) {
  if (!w) return "";
  const x = new Date(w.ts + TZ_MIN * 60000), M = MONTHS[lang] || MONTHS.en; // shown in Pakistan time
  const day = w.hasTime ? x.getUTCDate() : +w.day.slice(8, 10), mon = M[(w.hasTime ? x.getUTCMonth() : +w.day.slice(5, 7) - 1)], yr = w.hasTime ? x.getUTCFullYear() : +w.day.slice(0, 4);
  const d = lang === "fr" && day === 1 ? "1er" : String(day), txt = `${d} ${mon} ${yr}`;
  if (!w.hasTime) return txt;
  const hm = String(x.getUTCHours()).padStart(2, "0") + ":" + String(x.getUTCMinutes()).padStart(2, "0");
  return lang === "fr" ? `${txt} à ${hm.replace(":", "h")} ${TZ_LABEL}` : `${txt}${lang === "ur" ? "،" : ","} ${hm} ${TZ_LABEL}`;
}
const isUrl = (u) => /^https?:\/\//.test(u);
const normImg0 = (u) => (isUrl(u) || u.startsWith("/") ? u : "/" + u);
// FIX (Dec 2026): a legitimate "?v=2" cache-busting suffix or a "#fragment" on an image path used to make
// imgState()/imgSize() report a real, existing file as "missing", because the filesystem check compared the
// FULL string (including "?v=2") against the real file name on disk. cleanPath() strips the query/fragment and
// decodes each URL-encoded path segment ONLY for the existence check. The original string you wrote (including
// any "?v=2") is still what gets written into the final <img src="...">, so cache-busting still works.
const cleanPath = (u) => { let s = String(u).split(/[?#]/)[0]; try { s = s.split("/").map((seg) => decodeURIComponent(seg)).join("/"); } catch (e) {} return s; };
// SEO UPDATE: if a picture path is wrong (for example /images/some-folder/pic.jpg) but a file with the same name
// is in static/images/, that file is used, so the picture is not lost. The build log tells you to correct the path.
const normImg = (u) => { const s = normImg0(u); if (isUrl(s) || imgState(s) === "ok") return s; const b = cleanPath(s).split("/").pop(); if (b && imgState("/images/" + b) === "ok") { warn.push(`image "${s}" was not found, so "/images/${b}" was used instead. Please correct the path in the article.`); return "/images/" + b; } return s; };
// SEO UPDATE: real picture sizes (width/height) are read from the files, so the page does not "jump" while loading (better Core Web Vitals).
const SIZES = {};
function imgSize(src) {
  if (!src || isUrl(src)) return null; if (SIZES[src] !== undefined) return SIZES[src];
  let r = null;
  try {
    const b = fs.readFileSync(path.join(STATIC, cleanPath(src)));
    if (b[0] === 0x89 && b[1] === 0x50) r = [b.readUInt32BE(16), b.readUInt32BE(20)];
    else if (b[0] === 0xff && b[1] === 0xd8) { let i = 2; while (i + 9 < b.length) { if (b[i] !== 0xff) { i++; continue; } const mk = b[i + 1]; if (mk >= 0xc0 && mk <= 0xcf && mk !== 0xc4 && mk !== 0xc8 && mk !== 0xcc) { r = [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)]; break; } if (mk === 0xd8 || mk === 0x01 || (mk >= 0xd0 && mk <= 0xd7)) { i += 2; continue; } i += 2 + b.readUInt16BE(i + 2); } }
    else if (b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 12, 16) === "VP8X") r = [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
    else if (/\.svg$/i.test(src)) { const m = b.toString("utf8", 0, 3000).match(/viewBox="\s*[\d.-]+[\s,]+[\d.-]+[\s,]+([\d.]+)[\s,]+([\d.]+)\s*"/); if (m) r = [Math.round(+m[1]), Math.round(+m[2])]; }
  } catch (e) {}
  return (SIZES[src] = r && r[0] > 0 && r[1] > 0 ? r : null);
}
const dims = (src, def) => { const d = imgSize(src); return d ? ` width="${d[0]}" height="${d[1]}"` : def || ""; };
function imgState(src) { // "ok" | "missing" | "case"
  if (isUrl(src)) return "ok";
  const parts = cleanPath(src).split("/").filter(Boolean); let dir = STATIC;
  for (const p of parts) {
    let names = []; try { names = fs.readdirSync(dir); } catch (e) { return "missing"; }
    if (names.includes(p)) { dir = path.join(dir, p); continue; }
    return names.some((n) => n.toLowerCase() === p.toLowerCase()) ? "case" : "missing";
  }
  return "ok";
}
function checkImg(src, file, alt) {
  const s = imgState(src);
  if (s !== "ok") missingAssets.push(`${file}: ${src} (${s})`);
  if (s === "missing") warn.push(`${file}: image "${src}" not found. Put the file in static/images/ and check the name.`);
  if (s === "case") warn.push(`${file}: image "${src}" has different capital/small letters than the real file. It works on Windows but BREAKS on Vercel. Make the names identical.`);
  if (alt !== undefined && !String(alt).trim()) warn.push(`${file}: image "${src}" has no description (alt text). Write one inside the [ ].`);
  return s === "ok";
}
const inl = (s) => esc(s)
  .replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (m, a, u) => (imgState(normImg(u)) === "ok" ? `<img src="${normImg(u)}" alt="${a}" loading="lazy" decoding="async"${dims(normImg(u))}>` : ""))
  .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, t, u) => `<a href="${u}"${isUrl(u) && !u.startsWith(SITE) ? ' rel="noopener"' : ""}>${t}</a>`)
  .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
  .replace(/(^|[\s(])\*([^*\s][^*]*?)\*(?=[\s).,;:!?]|$)/g, "$1<em>$2</em>");

function md(t, file, title, lang) {
  // Old articles had a pasted <script type="application/ld+json"> block. It showed as plain text on the page.
  // The builder now makes correct schema by itself, so these blocks are removed here (the .md file is not changed).
  t = t.replace(/<script[\s\S]*?<\/script>/gi, () => { warn.push(`${file}: a <script> block inside the article was ignored (schema is now added automatically).`); return ""; });
  const L = t.split(/\r?\n/), toc = [], used = {}; let o = "", i = 0, p = [], first = null, open = 0;
  const flush = () => { if (p.length) { o += "<p>" + inl(p.join(" ")) + "</p>"; p = []; } };
  const take = (re) => { const r = []; while (i < L.length && re.test(L[i])) r.push(L[i++]); return r; };
  while (i < L.length) {
    const l = L[i]; let m;
    if (!l.trim()) { flush(); i++; continue; }
    if ((m = l.match(/^!\[([^\]]*)\]\(\s*([^)\s]+)(?:\s+"([^"]*)")?\s*\)\s*$/))) {
      flush(); const src = normImg(m[2]), good = checkImg(src, file, m[1]); i++;
      if (!good) continue; // a missing picture is left out, so no broken-image box appears on the page
      const fig = `<figure><img src="${esc(src)}" alt="${esc(m[1])}" loading="lazy" decoding="async"${dims(src)}>${m[3] ? "<figcaption>" + inl(m[3]) + "</figcaption>" : ""}</figure>`;
      if (!first) first = { html: fig, src, alt: m[1] };
      o += fig; continue;
    }
    // SEO UPDATE: optional boxes. A line ":::takeaways" (or stats, analysis, players, timeline, next) opens a box, a line ":::" closes it.
    if ((m = l.match(/^:::\s*([a-z-]+)\s*(.*)$/i))) { flush(); const k = m[1].toLowerCase(), tt = m[2].trim() || (T(lang).notes || UI.en.notes)[k] || ""; o += `<section class="note note-${k}">${tt ? `<p class="note-t">${inl(tt)}</p>` : ""}`; open++; i++; continue; }
    if (/^:::\s*$/.test(l)) { flush(); if (open) { o += "</section>"; open--; } i++; continue; }
    if (/^# /.test(l)) { flush(); i++; continue; } // a "# Title" line is skipped: the page already shows "title:" as its only H1 (two H1s are bad for SEO)
    if ((m = l.match(/^-{3,}(!\[.*)$/))) { flush(); o += "<hr>"; L[i] = m[1]; continue; }
    if ((m = l.match(/^(##|###|####) (.+)$/))) {
      flush(); const n = Math.min(m[1].length, 4), base = slug(m[2]) || "section"; let id = base, k = 2; while (used[id]) id = base + "-" + k++; used[id] = 1;
      if (n === 2) toc.push({ id, text: m[2] });
      o += `<h${n} id="${id}">${inl(m[2])}</h${n}>`; i++; continue;
    }
    if (/^(-{3,}|\*{3,})\s*$/.test(l)) { flush(); o += "<hr>"; i++; continue; }
    if (/^[-*] /.test(l)) { flush(); o += "<ul>" + take(/^[-*] /).map((x) => "<li>" + inl(x.slice(2)) + "</li>").join("") + "</ul>"; continue; }
    if (/^\d+\. /.test(l)) { flush(); o += "<ol>" + take(/^\d+\. /).map((x) => "<li>" + inl(x.replace(/^\d+\. /, "")) + "</li>").join("") + "</ol>"; continue; }
    if (/^>/.test(l)) { flush(); o += "<blockquote><p>" + inl(take(/^>/).map((x) => x.replace(/^>\s?/, "")).join(" ").trim()) + "</p></blockquote>"; continue; }
    if (/^\|.*\|\s*$/.test(l)) {
      flush(); const rows = take(/^\|.*\|\s*$/).map((r) => r.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim()));
      const sep = rows.length > 1 && rows[1].every((c) => /^:?-+:?$/.test(c)), body = sep ? rows.slice(2) : rows;
      o += `<div class="tw"><table>${sep ? "<thead><tr>" + rows[0].map((c) => "<th>" + inl(c) + "</th>").join("") + "</tr></thead>" : ""}<tbody>${body.map((r) => "<tr>" + r.map((c) => "<td>" + inl(c) + "</td>").join("") + "</tr>").join("")}</tbody></table></div>`; continue;
    }
    if (/^[*_\s]*By\s.+\bLast updated\b/i.test(l)) { flush(); i++; continue; } // extra byline line from older MD files: the real author and date are shown by the page itself
    p.push(l.trim()); i++;
  }
  flush(); while (open-- > 0) o += "</section>"; return { html: o, toc, first };
}

function placeImgs(html, imgs, meta) {
  if (!imgs.length) return html;
  const parts = html.split(/(?=<h2 )/), n = parts.length - 1, used = new Set();
  imgs.forEach((src, i) => {
    let pos = n > 0 ? Math.max(1, Math.round((n * (i + 1)) / (imgs.length + 1))) : 0;
    while (used.has(pos) && pos < n) pos++;
    used.add(pos);
    const alt = meta["image" + (i + 2) + "Alt"] || (meta.title + " (picture " + (i + 2) + ")");
    const fig = `<figure><img src="${esc(src)}" alt="${esc(alt)}" loading="lazy" decoding="async"${dims(src, ' width="1600" height="900"')}></figure>`;
    if (n === 0) parts[0] += fig; else parts[pos] = fig + parts[pos];
  });
  return parts.join("");
}

// ---------- FAQ: finds the "## FAQ" / "Frequently asked questions" / "Questions fréquentes" section ----------
// Questions can be written as "### Question?" or "**Question?**" with the answer below (or on the same line).
const FAQ_RE = /faq|frequently asked|questions fr[ée]quentes|اکثر پوچھے|سوالات/i;
const strip = (h) => h.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/\s+/g, " ").trim();
function takeFaq(html) {
  const parts = html.split(/(?=<h2 )/); const qa = [];
  for (let k = 0; k < parts.length; k++) {
    const h = parts[k].match(/^<h2 id="[^"]*">([\s\S]*?)<\/h2>/); if (!h || !FAQ_RE.test(strip(h[1]))) continue;
    const rest = parts[k].slice(h[0].length); let cur = null;
    rest.replace(/<h3 id="[^"]*">([\s\S]*?)<\/h3>|<p>([\s\S]*?)<\/p>|<(ul|ol)>[\s\S]*?<\/\3>/g, (all, h3, p) => {
      if (h3) { cur = { q: strip(h3), a: [] }; qa.push(cur); return all; }
      const sq = p !== undefined && p.match(/^<strong>([\s\S]+?)<\/strong>\s*([\s\S]*)$/);
      if (sq && /[?؟]\s*$/.test(strip(sq[1]))) { cur = { q: strip(sq[1]), a: sq[2] ? [strip(sq[2])] : [] }; qa.push(cur); return all; }
      if (cur) cur.a.push(strip(all)); return all;
    });
    parts[k] = `<section class="faq">${parts[k]}</section>`; // styled box on the page
  }
  return { html: parts.join(""), faq: qa.filter((x) => x.q && x.a.join(" ").trim()).map((x) => ({ q: x.q, a: x.a.join(" ").trim() })) };
}

// ---------- SEO UPDATE: categories and competitions ----------
// Category names that mean the same thing are merged, so one topic has one page (not two half-empty pages).
const CAT_ALIAS = { "mls match preview": "Match previews", "match preview": "Match previews", "preview": "Match previews", "match report": "Match reports", "report": "Match reports", "transfer": "Transfer News", "transfers": "Transfer News", "transfer news": "Transfer News" };
function normCat(c, title, s, lang, f) {
  c = String(c || "").trim();
  if (c && CAT_ALIAS[c.toLowerCase()]) c = CAT_ALIAS[c.toLowerCase()];
  if (c && c.toLowerCase() !== "articles") return c;
  if (lang !== "en") return c || "Articles";
  const t = String(title).toLowerCase();
  const g = /\b\d{1,2}\s?[-–]\s?\d{1,2}\b|\bbeat\b|report|highlights|result/.test(t) ? "Match reports" : /\bvs?\b|preview|prediction/.test(t) ? "Match previews" : "Analysis";
  warn.push(`${f}: no "category:" line, so "${g}" was used. Add  category: ${g}  to the top block to choose it yourself.`);
  return g;
}
// ---------- COMPETITION + ENTITY METADATA (December 2026 audit) ----------
// Order of trust, strongest first:
//   1. "competition:" in the top block (you can list two: competition: "Premier League, La Liga" - the first is the main one)
//   2. a competition NAME written in the category, title, file name, tags, keywords or description
//   3. a competition NAME in the first part of the article text
//   4. LAST resort only: the league of a club named in the title (from entities.json). A warning asks you to add "competition:".
// A club's league is never used when any competition name is found, so "Arsenal vs Real Madrid ... Champions League" stays Champions League.
const COMP_NAMES = [
  ["Champions League", /champions league|ligue des champions|liga de campeones|چیمپئنز لیگ/i],
  ["Europa League", /europa league|ligue europa|liga europa/i],
  ["Conference League", /conference league/i],
  ["Nations League", /nations league|ligue des nations|liga de naciones|نیشنز لیگ/i],
  ["Copa del Rey", /copa del rey|coupe du roi|کوپا ڈیل ری/i],
  ["FA Cup", /\bfa cup\b/i],
  ["MLS", /\bmls\b|major league soccer|ایم ایل ایس/i],
  ["La Liga", /\bla ?liga\b/i],
  ["Premier League", /premier league|پریمیئر لیگ/i],
  ["Serie A", /\bserie a\b/i],
  ["Bundesliga", /bundesliga/i],
  ["Ligue 1", /\bligue 1\b/i],
  ["Saudi Pro League", /saudi pro league/i],
  ["Brasileirão", /brasileir[aã]o|s[ée]rie b\b/i],
  ["International friendlies", /international friendly|friendlies|\bfriendly\b|match amical|amistoso/i],
];
const ENT = (() => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, "entities.json"), "utf8")); } catch (e) { warn.push("entities.json is missing or not valid JSON, so players, managers and clubs are only taken from each article's own top block."); return { teams: {}, players: {}, managers: {} }; } })();
const esc_re = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const ENT_RE = {}; for (const k of ["teams", "players", "managers"]) ENT_RE[k] = Object.entries(ENT[k] || {}).map(([n, v]) => [n, new RegExp("(^|[^\\p{L}\\p{N}])(" + [n, ...(v.aliases || [])].map((x) => esc_re(x.toLowerCase())).join("|") + ")(?=$|[^\\p{L}\\p{N}])", "iu")]);
const listField = (v) => { v = String(v || "").trim(); if (!v) return []; let l; try { l = JSON.parse(v); } catch (e) { l = v.replace(/^\[|\]$/g, "").split(","); } if (!Array.isArray(l)) l = [l]; return l.map((x) => String(x).trim().replace(/^["']|["']$/g, "")).filter(Boolean); };
const canonName = (k, n) => { const hit = ENT_RE[k].find((e) => e[1].test(" " + n + " ")); return hit ? hit[0] : n; };
function findComp(meta, s, body, f, lang, ents) {
  if (meta.competition) { const l = listField(meta.competition).map((x) => (COMP_NAMES.find((c) => c[0].toLowerCase() === x.toLowerCase()) || [x])[0]); return { comp: l[0], comps: l, src: "explicit" }; }
  const strong = [meta.category, meta.title, s.replace(/-/g, " "), meta.tags, meta.keywords, meta.description].join(" ");
  let hits = COMP_NAMES.filter((c) => c[1].test(strong)); if (hits.length) {
    // The label shows the article's MAIN league: category first, then title, then file name (earliest mention wins).
    let main = hits[0][0];
    for (const t of [meta.category, meta.title, s.replace(/-/g, " ")]) {
      const found = hits.map((h) => [h[0], String(t || "").search(h[1])]).filter((x) => x[1] >= 0).sort((a, b) => a[1] - b[1]);
      if (found.length) { main = found[0][0]; break; }
    }
    // No competition in the category, title or file name: if the clubs in the title all play in one league, use that league.
    const head = [meta.category, meta.title, s.replace(/-/g, " ")].join(" ");
    if (!COMP_NAMES.some((c) => c[1].test(head))) {
      const lg = ENT_RE.teams.filter(([, re]) => re.test(String(meta.title || ""))).map(([n]) => (ENT.teams[n] || {}).league).filter(Boolean);
      if (lg.length && lg.every((x) => x === lg[0])) { main = lg[0]; return { comp: main, comps: [...new Set([main, ...hits.map((h) => h[0])])], src: "club" }; }
    }
    return { comp: main, comps: hits.map((h) => h[0]), src: "name" };
  }
  hits = COMP_NAMES.filter((c) => c[1].test(String(body || "").slice(0, 1500))); if (hits.length) return { comp: hits[0][0], comps: [hits[0][0]], src: "body" };
  const lg = ents.teams.map((t) => (ENT.teams[t] || {}).league).filter(Boolean);
  if (lg.length && lg.every((x) => x === lg[0])) { if (lang === "en") warn.push(`${f}: no competition is named, so "${lg[0]}" was guessed from the club. Add  competition: ${lg[0]}  to the top block to be sure.`); return { comp: lg[0], comps: [lg[0]], src: "club" }; }
  return { comp: "", comps: [], src: "none" };
}
// Players, managers and teams: the article's own lines first (teams: / players: / managers:), then names from entities.json
// found in the title, file name, tags, keywords and description (NOT the whole text, so a passing mention does not count).
function entityList(meta, s, lang) {
  const out = {}; const hay = " " + [meta.title, s.replace(/-/g, " "), meta.tags, meta.keywords, meta.description].join(" ") + " ";
  for (const k of ["teams", "players", "managers"]) {
    const own = listField(meta[k]).map((n) => canonName(k, n)), auto = lang === "en" ? ENT_RE[k].filter((e) => e[1].test(hay)).map((e) => e[0]) : [];
    out[k] = [...new Set([...own, ...(meta[k] ? [] : auto)])];
  }
  return out;
}
// Content type: preview | report | analysis | guide | news. Write  content_type: report  to choose it. Otherwise it follows the category, then the title.
const TYPE_OF_CAT = { "match previews": "preview", "match preview": "preview", "match reports": "report", "match report": "report", "analysis": "analysis", "guides": "guide", "guide": "guide", "avant-match": "preview", "avant-matchs": "preview", "compte rendu": "report", "previas de partidos": "preview", "میچ پریویو": "preview" };
const TYPES = ["preview", "report", "analysis", "guide", "news"];
function contentType(meta, title) {
  const t = String(meta.content_type || "").trim().toLowerCase(); if (TYPES.includes(t)) return t;
  const c = TYPE_OF_CAT[String(meta.category || "").trim().toLowerCase()]; if (c) return c;
  const x = String(title || "").toLowerCase();
  return /\b\d{1,2}\s?[-–]\s?\d{1,2}\b|\bbeat\b|report|highlights|result|eliminated|recap/.test(x) ? "report" : /schedule|format|draw|fixtures|guide|how to|calendar|kickoff times/.test(x) ? "guide" : /\bvs?\b|preview|prediction/.test(x) ? "preview" : "analysis";
}
// An article joins the Weekly Football Roundup if ANY of these is true:
//   series: weekly-football (or any "series" with the word weekly)  |  weekly: true  |  category contains "weekly"
//   the title or file name says "weekly ... roundup/review" or "week 51 ... roundup/review"
// Write  weekly: false  to keep an article out.
function isWeekly(meta, s) {
  const off = String(meta.weekly || "").trim().toLowerCase(); if (off === "false" || off === "no") return false;
  if (off === "true" || off === "yes" || /weekly/i.test((meta.series || "") + " " + (meta.category || ""))) return true;
  return [meta.title || "", s.replace(/-/g, " ")].some((t) => /\b(weekly|week[ -]?\d{1,2})\b/i.test(t) && /round[ -]?up|review|recap/i.test(t));
}
// ---------- read articles ----------
const dir = path.join(ROOT, "content");
const allArts = fs.readdirSync(dir).filter((f) => f.endsWith(".md") && !f.startsWith("_")).map((f) => {
  const raw = fs.readFileSync(path.join(dir, f), "utf8").replace(/^\uFEFF/, "");
  const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/), meta = {};
  if (!m) warn.push(`${f}: the top block between the two --- lines is missing or broken. The article is built without title/description.`);
  (m ? m[1] : "").split(/\r?\n/).forEach((l) => { const i = l.indexOf(":"); if (i > 0) meta[l.slice(0, i).trim()] = l.slice(i + 1).trim().replace(/^["']|["']$/g, ""); });
  if (/^(true|yes)$/i.test(meta.draft || "")) { console.log("Skipped draft: " + f); return null; }
  let s = f.replace(/\.md$/, "").trim(); // web address = file name (a "slug:" line in the article is ignored on purpose, so live addresses never change)
  if (!/^[a-z0-9-]+$/.test(s)) { const fixed = slug(s) || "article"; warn.push(`${f}: the web address used "${fixed}" instead, because the name had capitals, spaces or symbols. Rename the file to ${fixed}.md to keep things tidy.`); s = fixed; }
  // Older files use other names for the same fields. They are all understood now:
  meta.description = meta.description || meta.meta_description || meta.og_description || "";
  meta.image = meta.image || meta.featured_image || meta.og_image || "";
  meta.imageAlt = meta.imageAlt || meta.image_alt || "";
  meta.updated = meta.updated || meta.lastmod || meta.modified || "";
  if (!meta.title) warn.push(`${f}: "title:" is missing.`);
  if (!meta.description) warn.push(`${f}: "description:" is missing. Google shows it under your title.`);
  else if (meta.description.length > 160) warn.push(`${f}: description is ${meta.description.length} characters. Keep it under 155 so Google does not cut it.`);
  else if (meta.description.length < 70) warn.push(`${f}: description is short (${meta.description.length} characters). Aim for 120 to 155.`);
  const when = parseWhen(meta.date, meta.time), upd = parseWhen(meta.updated, meta.updated_time);
  if (!when) warn.push(`${f}: date is missing or wrong. Write it like  date: 2026-11-17  and  time: 18:30  (the page shows no date until this is fixed).`);
  else if (when.ts > Date.now() + 36e5) warn.push(`${f}: date ${meta.date} is in the future. It is still published now. Check the date.`);
  if (meta.updated && !upd) warn.push(`${f}: "updated:" must look like 2026-11-17 or 2026-11-17T18:30.`);
  const lang = LANGS.includes(String(meta.lang || "").trim().toLowerCase()) ? String(meta.lang).trim().toLowerCase() : "en";
  if (meta.lang && lang === "en" && !/^en$/i.test(meta.lang)) warn.push(`${f}: lang "${meta.lang}" is not known. Use en, fr or ur.`);
  // SEO UPDATE: optional top-block fields (see SEO-ARTICLE-CHECKLIST.md):
  //   key_takeaways: point one | point two | point three      -> "Key takeaways" box at the top
  //   what_next: one or two sentences                          -> "What this means next" section (before the FAQ)
  //   faq: Question one? :: Answer one || Question two? :: Answer two   -> visible FAQ section + FAQ schema (only if the article has no FAQ section yet)
  const L0 = T(lang), FAQH = /^##\s+.*(faq|frequently asked|questions fr|اکثر پوچھے|سوالات)/im; let src = m ? m[2] : raw;
  // SEO UPDATE: correction note. Write  correction: what was wrong and what you changed  together with  updated: 2026-11-25
  if (meta.correction) { const cw = parseWhen(meta.updated, meta.updated_time); if (!cw) warn.push(`${f}: "correction:" needs an "updated:" date.`); src = `:::next ${lang === "ur" ? "درستی" : "Correction"}\n${cw ? (lang === "ur" ? fmtWhen(cw, "ur") + " کو اپ ڈیٹ کیا گیا: " : "Updated on " + fmtWhen(cw, "en") + " to correct: ") : ""}${meta.correction}\n:::\n\n` + src; }
  if (meta.key_takeaways) src = ":::takeaways\n" + meta.key_takeaways.split("|").map((x) => x.trim()).filter(Boolean).map((x) => "- " + x).join("\n") + "\n:::\n\n" + src;
  if (meta.what_next) { const nx = `## ${L0.next}\n\n${meta.what_next}\n\n`, mm = src.match(FAQH); src = mm ? src.slice(0, mm.index) + nx + src.slice(mm.index) : src + "\n\n" + nx; }
  if (meta.faq && !FAQH.test(src)) src += `\n\n## ${L0.faq}\n\n` + meta.faq.split("||").map((x) => x.split("::")).filter((x) => x.length === 2 && x[0].trim() && x[1].trim()).map((x) => `### ${x[0].trim()}\n\n${x[1].trim()}`).join("\n\n") + "\n";
  if (!meta.author && !AUTHOR) warn.push(`${f}: "author:" is missing.`);
  const body = md(src, f, meta.title, lang);
  // AUTO PICTURES: put pictures in static/images/ named like the article file: <name>.jpg = top picture, <name>-2.jpg / -3.jpg / -4.jpg = placed inside the article.
  let imgNames = []; try { imgNames = fs.readdirSync(path.join(STATIC, "images")); } catch (e) {}
  const findImg = (n) => { const x = imgNames.find((y) => /\.(jpe?g|png|webp)$/i.test(y) && y.replace(/\.[^.]+$/, "") === n); return x ? "/images/" + x : ""; };
  const extraImgs = [2, 3, 4].map((k) => findImg(s + "-" + k)).filter(Boolean);
  let image = meta.image ? normImg(meta.image) : findImg(s), imageAlt = meta.imageAlt || "";
  if (image && !checkImg(image, f)) image = "";
  if (!image && body.first) { image = body.first.src; imageAlt = imageAlt || body.first.alt; body.html = body.html.replace(body.first.html, ""); } // first picture in the article becomes the top banner
  else if (image && body.first && body.first.src === image) { imageAlt = imageAlt || body.first.alt; body.html = body.html.replace(body.first.html, ""); } // same picture as the top banner: do not show it twice
  if (image && !imageAlt) warn.push(`${f}: "imageAlt:" is missing. Describe the main picture in one short line.`);
  const words = body.html.replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length;
  if (words < 300) warn.push(`${f}: only about ${words} words. Match previews usually need 500 or more to be useful.`);
  const fq = takeFaq(placeImgs(body.html, extraImgs, meta));
  const isDaily = /^(true|yes|1)$/i.test(String(meta.daily_preview || "").trim());
  // matches: Home vs Away @ 2026-12-22T22:00+05:00 @ Stadium || next match ...
  const matches = !isDaily ? [] : String(meta.matches || "").split("||").map((x) => x.trim()).filter(Boolean).map((x) => { const [teams, start = "", venue = ""] = x.split("@").map((y) => y.trim()), [home, away] = teams.split(/\s+vs?\.?\s+/i); if (home && away && /T\d\d:\d\d(:\d\d)?(Z|[+-]\d\d:\d\d)$/.test(start) && !isNaN(new Date(start))) return { home, away, start, venue }; warn.push(`${f}: match skipped, check this line: ${x}`); return null; }).filter(Boolean);
  if (isDaily) {
    if (!matches.length) warn.push(`${f}: daily preview has no "matches:" line, so no fixture table or match schema.`);
    if (!image) warn.push(`${f}: daily preview needs an image at least 1200px wide.`);
    const dl = String(meta.description || "").length; if (dl < 110 || dl > 160) warn.push(`${f}: description is ${dl} characters; aim for 110-160.`);
  }
  const noindex = /^(true|yes|1)$/i.test(String(meta.noindex || "").trim());
  return { matches, slug: s, title: meta.title || s, desc: meta.description || "", when, upd: upd && when && upd.ts > when.ts ? upd : null, date: when ? when.day : "", dt: when ? when.out : "", ts: when ? when.ts : 0, lang, canonical: /^\/articles\/[a-z0-9-]+\/$/.test(String(meta.canonical || "").trim()) ? String(meta.canonical).trim() : "", noindex, tr: String(meta.translation || meta.translation_of || "").trim(), cat: normCat(meta.category, meta.title || s, s, lang, f), ...(() => { const ents = entityList(meta, s, lang), fc = findComp(meta, s, src, f, lang, ents); return { entities: ents, comp: fc.comp, comps: fc.comps, compSrc: fc.src }; })(), weekly: isWeekly(meta, s), dailyPreview: /^(true|yes|1)$/i.test(String(meta.daily_preview || "").trim()), type: contentType(meta, meta.title || s), prof: Object.fromEntries(Object.entries(meta).filter(([k, v]) => /^(profile|kit)_/.test(k) && String(v).trim())), card: { type: String(meta.card_type || "").toLowerCase().trim(), metrics: String(meta.card_metrics || "").split("|").map((x) => x.split("=").map((y) => y.trim())).filter((x) => x.length === 2 && x[0] && x[1]), source: String(meta.card_source || "").trim(), color: /^#[0-9a-f]{6}$/i.test(String(meta.card_color || "").trim()) ? String(meta.card_color).trim() : "", asof: String(meta.card_asof || "").trim(), status: String(meta.card_status || "").trim(), events: String(meta.card_events || "").split("|").map((x) => x.trim()).filter(Boolean) }, primSubj: listField(meta.primary_subject || meta.primary_subjects || meta.subject || ""), ctype: String(meta.content_type || "").toLowerCase(), season: String(meta.season || "").trim(), seoTitle: meta.seo_title || "", time: !!(when && when.hasTime), image, imageAlt: imageAlt || meta.title || "", author: AUTHOR || meta.author || NAME, html: fq.html, faq: fq.faq, ev: { home: String(meta.home_team || "").trim(), away: String(meta.away_team || "").trim(), venue: String(meta.venue || "").trim(), start: String(meta.kickoff || "").trim() }, toc: body.toc, words, min: Math.max(1, Math.round(words / (lang === "ur" ? 150 : 200))) };
}).filter(Boolean).sort((a, b) => b.ts - a.ts || a.slug.localeCompare(b.slug)); // newest first by date AND time, everywhere
// English articles drive the home page, topics, slider and search. Articles with "lang: fr" live on their own French page (/fr/), reached by the "Français" button in the menu.
// Phase C (SEO 2026-12): two published articles must never share a web address or a declared "slug:" line.
{ const seen = {}, dupes = []; allArts.forEach((x) => { (seen[x.slug] = seen[x.slug] || []).push(x.file || x.slug); });
  try { fs.readdirSync(dir).filter((f) => f.endsWith(".md") && !f.startsWith("_")).forEach((f) => { const r = fs.readFileSync(path.join(dir, f), "utf8"); const fm = (r.match(/^\uFEFF?---\r?\n([\s\S]*?)\r?\n---/) || [])[1] || ""; if (/^draft:\s*["']?(true|yes)/im.test(fm)) return; const d = (fm.match(/^slug:\s*["']?\/?([^"'\r\n]*?)\/?["']?\s*$/m) || [])[1]; if (d) { const k = "declared:" + d; (seen[k] = seen[k] || []).push(f); } }); } catch (e) {}
  Object.entries(seen).forEach(([k, l]) => { if (l.length > 1) dupes.push(`duplicate slug ${k.replace("declared:", "")} in: ${l.join(", ")}`); });
  if (dupes.length) { dupes.forEach((d) => console.log(" ! " + d)); warn.push(...dupes); if (process.env.SEO_STRICT === "1") { console.log("SEO_STRICT=1 is set, so the build stops on duplicate slugs."); process.exit(1); } } }
const arts = allArts.filter((a) => a.lang === "en"), frArts = allArts.filter((a) => a.lang === "fr"), esArts = allArts.filter((a) => a.lang === "es"), urArts = allArts.filter((a) => a.lang === "ur");
const weeklyArts = arts.filter((a) => (a.weekly || a.slug === "premier-league-la-liga-week-49-chelsea-palace-atletico-betis-2026") && !isRedirected(`/articles/${a.slug}/`));
const poolOf = (lang) => (lang === "fr" ? frArts : lang === "es" ? esArts : lang === "ur" ? urArts : arts);
// Translations: write "translation: <slug of the other language version>" in one of the two files. Both pages then get hreflang tags and a language link.
// You can list several, separated by commas (for example in the English file:  translation: my-article-fr, my-article-ur).
allArts.forEach((a) => { a.alts = []; });
const link2 = (a, b) => { if (!a.alts.includes(b)) a.alts.push(b); if (!b.alts.includes(a)) b.alts.push(a); };
allArts.forEach((a) => { if (!a.tr) return; a.tr.split(",").map((x) => x.trim()).filter(Boolean).forEach((t) => { const b = allArts.find((x) => x.slug === t); if (!b) { warn.push(`${a.slug}.md: translation "${t}" was not found yet, so no language link was added.`); return; } if (b === a || b.lang === a.lang) { warn.push(`${a.slug}.md: translation "${t}" is in the same language, so it was ignored.`); return; } link2(a, b); }); });
allArts.forEach((a) => { a.alts.slice().forEach((b) => b.alts.forEach((c) => { if (c !== a && c.lang !== a.lang) link2(a, c); })); a.alts = a.alts.filter((b, i, l) => l.findIndex((x) => x.lang === b.lang) === i); a.alt = a.alts[0]; }); // one version per language

// Translations share the competition, type and entities of their English version (one story, several languages).
// V3 Stage 01: PRIMARY subjects. A player/manager is a primary subject when their name (accents folded) is in the
// article's FILE NAME (= URL). Names are discovered automatically from every article's players:/managers: lines and
// entities.json, so future profile articles are picked up without code changes. Mentions stay secondary.
const fold = (x) => String(x).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ø/gi, "o").replace(/ł/gi, "l").replace(/ß/g, "ss").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
for (const k of ["players", "managers"]) {
  const pool = [...new Set([...Object.keys(ENT[k] || {}), ...allArts.flatMap((a) => a.entities[k])])], last = {};
  pool.forEach((n) => { const t = fold(n).split("-").pop(); (last[t] = last[t] || []).push(n); });
  allArts.forEach((a) => { const s = "-" + a.slug + "-"; a.primary = a.primary || { players: [], managers: [] };
    // 1. explicit "primary_subject:" line wins (names resolved through entities.json aliases; field from pool, content_type or default players)
    if (a.primSubj.length) { a.primary[k] = a.primSubj.map((n) => canonName(k, n)).filter((n) => pool.includes(n) || a.entities[k].includes(n) || (!allArts.some((x) => x.entities[k === "players" ? "managers" : "players"].includes(n)) && (k === "managers") === /manager|coach/.test(a.ctype)));
      a.primary[k].forEach((n) => { if (!a.entities[k].includes(n)) a.entities[k].unshift(n); }); return; }
    // 2. fallback: full name in the URL, or a unique surname of 4+ letters. Single-word names (Raphinha, Tite, Samu)
    //    only count when the article itself lists them (players:/managers: line or its title), so passing URL words never match.
    a.primary[k] = pool.filter((n) => { const f = fold(n), t = f.split("-").pop(), one = !f.includes("-");
      if (!f) return false; if (one) return s.includes("-" + f + "-") && a.entities[k].includes(n);
      return s.includes("-" + f + "-") || (t.length >= 4 && last[t].length === 1 && s.includes("-" + t + "-")); });
    a.primary[k].forEach((n) => { if (!a.entities[k].includes(n)) a.entities[k].unshift(n); }); });
}
allArts.filter((a) => a.lang !== "en").forEach((a) => { const en = a.alts.find((b) => b.lang === "en"); if (!en) return; if (a.compSrc !== "explicit") { a.comp = en.comp; a.comps = en.comps.slice(); a.compSrc = "from-english"; } a.type = en.type; for (const k of Object.keys(a.entities)) if (!a.entities[k].length) a.entities[k] = en.entities[k].slice(); for (const k of ["players", "managers"]) if (!a.primary[k].length) a.primary[k] = en.primary[k].slice(); });
{ const seen = {}; allArts.forEach((a) => { if (seen[a.slug]) warn.push(`Two articles use the same web address "${a.slug}". One will overwrite the other.`); seen[a.slug] = 1; }); }
// Editorial organization: one primary subject lane, distinct from club/league relationships.
const primaryLane = (a) => {
  if (weeklyArts.includes(a)) return "weekly";
  if (["report","preview","guide"].includes(a.type)) return a.type;
  if (a.primary.managers.length && !a.primary.players.length) return "managers";
  if (a.primary.players.length && !a.primary.managers.length) return "players";
  return a.type === "news" ? "news" : "analysis";
};
// Club archive: use titles and slugs, not loose passing mentions or current employment.
const clubMatches = (a) => {
  const en = a.lang === "en" ? a : a.alts.find(b => b.lang === "en") || a;
  const strong = " " + en.title + " " + en.slug.replace(/-/g," ") + " ";
  return ENT_RE.teams.filter(([n,re]) => ENT.teams[n]?.kind === "club" && re.test(strong)).map(([n]) => n);
};
const teamHubs = Object.keys(ENT.teams || {}).map(name => ({name, slug:slug(name), list:arts.filter(a => clubMatches(a).includes(name))})).filter(t => t.list.length >= 3 && t.slug && !isRedirected("/teams/"+t.slug+"/")).sort((a,b)=>b.list.length-a.list.length || a.name.localeCompare(b.name));
const teamByName = new Map(teamHubs.map(t=>[t.name,t]));
const teamLinks = a => clubMatches(a).filter(n=>teamByName.has(n)).map(n=>'<a href="/teams/'+teamByName.get(n).slug+'/">'+esc(n)+'</a>').join("");
const catMap = {}; arts.forEach((a) => { const k = slug(a.cat) || "articles"; (catMap[k] = catMap[k] || { name: a.cat, slug: k, list: [] }).list.push(a); });
const cats = Object.values(catMap).sort((a, b) => b.list.length - a.list.length);
// Competition hubs (/competition/<name>/). A hub is only built when it has at least MIN_HUB English articles, so no thin pages.
// Hubs that were already live before December 2026 (LEGACY_HUBS) are always kept, so no indexed address disappears.
const MIN_HUB = 2, LEGACY_HUBS = new Set(["mls", "premier-league", "nations-league", "copa-del-rey", "la-liga", "champions-league", "international-friendlies"]);
const compAll = {}; arts.forEach((a) => a.comps.forEach((c) => { const k = slug(c); (compAll[k] = compAll[k] || { name: c, slug: k, list: [] }).list.push(a); }));
const compMap = {}; Object.values(compAll).forEach((c) => { if (c.list.length >= MIN_HUB || LEGACY_HUBS.has(c.slug)) compMap[c.slug] = c; });
const comps = Object.values(compMap).sort((a, b) => b.list.length - a.list.length);
const hubOf = (name) => compMap[slug(name || "")];
const DOMESTIC = new Set(["mls", "premier-league", "la-liga", "serie-a", "bundesliga", "ligue-1", "saudi-pro-league", "brasileirao"]);
// Category pages: the four "type" categories collect every English article of that type (not only those with that exact category line).
// A category whose name is also a competition hub (for example /category/champions-league/ and /competition/champions-league/) showed the
// same articles twice. It is no longer built; vercel.json redirects its address (301) to the competition hub.
const TYPE_CATS = { "match-previews": "preview", "match-reports": "report", "analysis": "analysis", "guides": "guide" };
cats.forEach((c) => { const t = TYPE_CATS[c.slug]; if (t) { const set = new Set(c.list); arts.forEach((a) => { if (a.type === t) set.add(a); }); c.list = [...set].sort((x, y) => y.ts - x.ts || x.slug.localeCompare(y.slug)); } c.dupOf = compMap[c.slug] && !t ? `/competition/${c.slug}/` : ""; });
const NOSITEMAP = new Set([...cats.filter((c) => c.dupOf).map((c) => `/category/${c.slug}/`), ...allArts.filter((a) => a.canonical && a.canonical !== `/articles/${a.slug}/`).map((a) => `/articles/${a.slug}/`), ...allArts.filter((a) => a.noindex).map((a) => `/articles/${a.slug}/`)]);
const topCats = () => cats.filter((c) => !c.dupOf);
const catHref = (a) => { const c = catMap[slug(a.cat)]; return c && c.dupOf ? c.dupOf : `/category/${slug(a.cat)}/`; };
// Same day, no time: the order on the page may be wrong. Ask for a "time:" line.
{ const byDay = {}; allArts.forEach((a) => { if (a.date) (byDay[a.lang + a.date] = byDay[a.lang + a.date] || []).push(a); }); const nt = []; Object.values(byDay).forEach((l) => { if (l.length > 1) l.filter((a) => !a.time).forEach((a) => nt.push(a.slug)); }); if (nt.length) warn.push(`${nt.length} articles share a date with another article but have no "time:" line, so their exact order is unknown. Date-only entries sort after timed entries, with slug as a stable tie-breaker. Add only verified publication times (Pakistan time) to: ${nt.join(", ")}`); }
// SEO UPDATE: page titles. "Title | Pitchside Notes" when short enough, otherwise only the title (Google cuts titles longer than about 60-65 characters).
// You can write your own with  seo_title:  in the top block.
const pageTitle = (a) => a.seoTitle || (a.title.length + NAME.length + 3 <= 65 ? `${a.title} | ${NAME}` : a.title);
allArts.forEach((a) => { if (pageTitle(a).length > 70) warn.push(`${a.slug}.md: title is ${pageTitle(a).length} characters. Google shows about 60. Add a shorter  seo_title:  line.`); });

// ---------- SEO UPDATE: extra pages (About, Contact, Privacy, Editorial policy ...) from the pages/ folder ----------
// Each .md file in pages/ becomes a page. Top block: title, description, url (for example /contact/), optional lang (en, fr, ur),
// optional translation (url of the same page in another language, for example /fr/contact/), optional footer: no.
const PAGES = (() => { const d = path.join(ROOT, "pages"); let fl = []; try { fl = fs.readdirSync(d).filter((x) => x.endsWith(".md") && !x.startsWith("_")); } catch (e) {} return fl.map((x) => {
  const raw = fs.readFileSync(path.join(d, x), "utf8").replace(/^\uFEFF/, ""), mm = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/), mt = {};
  (mm ? mm[1] : "").split(/\r?\n/).forEach((l) => { const i = l.indexOf(":"); if (i > 0) mt[l.slice(0, i).trim()] = l.slice(i + 1).trim().replace(/^["']|["']$/g, ""); });
  if (/^(true|yes)$/i.test(mt.draft || "")) return null;
  let url = (mt.url || "/" + x.replace(/\.md$/, "") + "/").trim(); if (!url.startsWith("/")) url = "/" + url; if (!url.endsWith("/")) url += "/";
  const lang = LANGS.includes(mt.lang) ? mt.lang : "en";
  if (!mt.title || !mt.description) warn.push(`pages/${x}: "title:" and "description:" are needed.`);
  return { file: x, url, lang, title: mt.title || x, seoTitle: mt.seo_title || "", desc: mt.description || "", tr: mt.translation || "", footer: !/^no$/i.test(mt.footer || ""), sameAs: mt.sameAs || "", updated: mt.updated || "", html: md(mm ? mm[2] : raw, "pages/" + x, mt.title, lang).html };
}).filter(Boolean); })();
const pageAt = (u) => PAGES.find((p) => p.url === u);
const AUTHOR_NAME = AUTHOR || NAME, AUTHOR_URL = `/author/${slug(AUTHOR_NAME)}/`;
const AUTHOR_IMAGE = "/images/sheeraz-khan-author.jpg";
const authorInfo = pageAt(AUTHOR_URL); // optional pages/author.md with  url: /author/sheeraz-khan/  (bio + sameAs social links)

// ---------- covers: every article gets a picture card automatically ----------
// If an article has its own image (image: in the top block) that is used. Otherwise a branded card is drawn at build time (a small SVG file).
const THEMES = [
  { bg: "#021f15", bg2: "#05563a", acc: "#3ce3a2", panel: "#0a6b48" },
  { bg: "#02281b", bg2: "#06402d", acc: "#d9f99d", panel: "#0b7a52" },
  { bg: "#032a1c", bg2: "#07a468", acc: "#ffffff", panel: "#06402d" },
  { bg: "#021f15", bg2: "#0a6b48", acc: "#10c37e", panel: "#05563a" },
];
const hash = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const wrapWords = (t, max) => { const out = []; let line = ""; for (const w of t.split(/\s+/)) { const n = (line + " " + w).trim(); if (n.length <= max) line = n; else { if (line) out.push(line); line = w; } } if (line) out.push(line); return out; };
function coverSvg(a) {
  const th = THEMES[hash(a.slug) % THEMES.length]; let size = 100, lines = [];
  for (; size >= 50; size -= 6) { lines = wrapWords(a.title, Math.floor(780 / (size * 0.6))); if (lines.length <= (size >= 76 ? 4 : 5)) break; }
  if (lines.length > 5) { lines = lines.slice(0, 5); lines[4] = lines[4].replace(/\s*\S*$/, "") + "..."; }
  const lh = size * 1.14, top = 450 - ((lines.length - 1) * lh) / 2 + size * 0.35;
  const pent = (cx, cy, r, rot) => Array.from({ length: 5 }, (_, k) => (cx + r * Math.cos(rot + (k * 2 * Math.PI) / 5)).toFixed(1) + "," + (cy + r * Math.sin(rot + (k * 2 * Math.PI) / 5)).toFixed(1)).join(" ");
  const bx = 1290, by = 450, br = 150;
  let patches = `<polygon points="${pent(bx, by, br * 0.34, -Math.PI / 2)}" fill="#141a22"/>`;
  for (let k = 0; k < 5; k++) { const ang = -Math.PI / 2 + (k * 2 * Math.PI) / 5, px = bx + br * 0.8 * Math.cos(ang), py = by + br * 0.8 * Math.sin(ang); patches += `<line x1="${(bx + br * 0.34 * Math.cos(ang)).toFixed(1)}" y1="${(by + br * 0.34 * Math.sin(ang)).toFixed(1)}" x2="${px.toFixed(1)}" y2="${py.toFixed(1)}" stroke="#aab3bf" stroke-width="5"/><polygon points="${pent(px, py, br * 0.22, ang + Math.PI / 2)}" fill="#141a22"/>`; }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" width="1600" height="900" font-family="Arial, Helvetica, sans-serif"><title>${esc(a.title)}</title><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${th.bg2}"/><stop offset="1" stop-color="${th.bg}"/></linearGradient></defs><rect width="1600" height="900" fill="url(#g)"/><polygon points="1120,0 1600,0 1600,900 880,900" fill="${th.panel}"/><polygon points="1120,0 1190,0 950,900 880,900" fill="${th.acc}" opacity="0.9"/><circle cx="${bx}" cy="${by}" r="330" fill="none" stroke="#fff" stroke-opacity="0.12" stroke-width="10"/><circle cx="${bx}" cy="${by}" r="250" fill="none" stroke="#fff" stroke-opacity="0.2" stroke-width="10"/><circle cx="${bx}" cy="${by + 8}" r="${br}" fill="#000" opacity="0.25"/><circle cx="${bx}" cy="${by}" r="${br}" fill="#f6f8fa"/>${patches}<text x="100" y="170" font-size="34" font-weight="700" letter-spacing="4" fill="${th.acc}">${esc(a.cat.toUpperCase())}</text><rect x="100" y="196" width="120" height="8" fill="${th.acc}"/>${lines.map((l, k) => `<text x="100" y="${(top + k * lh).toFixed(0)}" font-size="${size}" font-weight="800" fill="#fff">${esc(l)}</text>`).join("")}<text x="100" y="810" font-size="34" font-weight="700" fill="#fff">Pitchside<tspan fill="${th.acc}">Notes</tspan></text><text x="100" y="852" font-size="28" fill="#fff" fill-opacity="0.7">${esc(fmtWhen(a.when, "en"))}</text></svg>`;
}
allArts.forEach((a) => { a.cover = a.image ? { src: a.image, alt: a.imageAlt } : { src: `/covers/${a.slug}.svg`, alt: a.title, gen: true }; });

// ---------- page pieces ----------
const catMap2 = () => cats;
const SEARCH = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/></svg>`;
// ---------- top menu ----------
// Menu: Home (mobile only, the logo is Home on desktop), the 4 biggest English topics, All articles, Live scores, About, اردو.
// The old "Français" button is replaced by the small "FR" box (latest French articles) next to the search icon.
// Cross-site links to KickPulse Live: chosen by the article's competition and clubs, only from the checked lists at the top.
const kpFor = (a) => { const c = a && KP_COMP[slug(a.comp || "")]; const out = []; if (c) { out.push([c.live, c.name + " live scores", "live"]); if (c.schedule) out.push([c.schedule, c.name + " schedule", "schedule"]); if (c.table) out.push([c.table, c.name + " standings", "table"]); }
  ((a && a.entities && a.entities.teams) || []).forEach((t) => { if (KP_CLUB[t] && out.length < 6) out.push([KP_CLUB[t], t + " live score", "club"]); });
  if (!out.length) out.push([KP_GENERAL, "Football matches today", "general"]); return out; };
const liveHref = (a) => KP + kpFor(a)[0][0];
// Player and manager hubs: one page each, with a section per person. No separate thin page per person.
const hubDefs = [
  { slug: "players", field: "players", name: "Player analysis", title: "Football Player Profiles, Stats & Performance Analysis", h1: "Football Player Analysis, Career Profiles and Season Stats", desc: "Explore football player statistics, career journeys, injury updates, emerging talents and match-winning performances across Europe and MLS.", intro: "Player profiles, season statistics, injury updates and career stories from Europe and Major League Soccer." },
  { slug: "managers", field: "managers", name: "Manager analysis", title: "Football Manager Profiles, Records & Coaching Analysis", h1: "Football Manager Analysis: Careers, Records and Tactics", desc: "Explore football managers, coaching careers, tactical systems, managerial records and club transformations across Europe and MLS.", intro: "Manager profiles, coaching careers, tactical systems and managerial records from Europe and Major League Soccer." },
];
// V3 Stage 03: Football Intelligence Cards. Server-rendered HTML + inline SVG, no photos, no JS. Six types, chosen per article:
// explicit card_type, else comparison (2+ primary subjects) > injury > timeline (match report) > tactical > career > stats.
// Numbers appear ONLY from the article's card_metrics line (verified by the editor, with card_source + card_asof); otherwise text-only.
const CARD_TYPES = { stats: "Performance & statistics", career: "Career journey", tactical: "Tactical analysis", injury: "Injury & availability", timeline: "Match timeline", comparison: "Comparison" };
const cardType = (a) => { if (CARD_TYPES[a.card.type]) return a.card.type; const s = (a.slug + " " + a.title).toLowerCase(), pr = [...a.primary.players, ...a.primary.managers];
  if (pr.length >= 2 || /-vs-/.test(a.slug) && pr.length) return "comparison"; if (/injur|blessure|lesion|lesión|hamstring|ischio/.test(s)) return "injury";
  if (a.type === "report" || /match-report|timeline|-\d-\d-/.test(a.slug)) return "timeline"; if (/tactic|tactique|tactica|system|blueprint/.test(s)) return "tactical";
  if (/journey|career|revival|rise|history|road-to/.test(s)) return "career"; return "stats"; };
const CARD_ICON = { stats: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>', career: '<circle cx="4" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="20" cy="12" r="2"/><path d="M6 12h4M14 12h4"/>', tactical: '<rect x="2" y="4" width="20" height="16" rx="1"/><path d="M12 4v16"/><circle cx="12" cy="12" r="3"/>', injury: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M12 13v5M9.5 15.5h5"/>', timeline: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', comparison: '<path d="M12 3v18M5 8l-3 4 3 4M19 8l3 4-3 4"/>' };
const CARD_CSS = `<style>.kpi{border:1px solid #d6e0f0;border-radius:12px;background:#fff;padding:14px 16px;margin:12px 0;max-width:720px;color:#0b2447;border-top:4px solid var(--kpc,#1565c0)}.kpi-h{display:flex;gap:10px;align-items:center}.kpi-h svg{flex:0 0 28px;width:28px;height:28px;fill:none;stroke:#0e8a4f;stroke-width:2}.kpi-t{font-size:.78rem;text-transform:uppercase;letter-spacing:.04em;color:#0e8a4f;font-weight:700;margin:0}.kpi-n{font-size:1.1rem;font-weight:800;margin:0}.kpi-m{display:grid;grid-template-columns:repeat(auto-fit,minmax(88px,1fr));gap:8px;margin:12px 0 4px;padding:0;list-style:none}.kpi-m li{background:#f1f6fd;border-radius:8px;padding:8px;text-align:center}.kpi-m b{display:block;font-size:1.5rem;color:#1565c0;line-height:1.1}.kpi-m span{font-size:.78rem;color:#33476b}.kpi-e{margin:10px 0 0;padding-left:18px;font-size:.92rem}.kpi-s{font-size:.95rem;margin:8px 0}.kpi-f{font-size:.75rem;color:#55678a;margin:6px 0 0}.kpi-st{display:inline-block;background:#fff4e5;color:#7a4a00;border-radius:6px;padding:2px 8px;font-size:.85rem;font-weight:700}.kpi a{color:#1565c0;font-weight:700}.kpi a:focus-visible{outline:3px solid #0e8a4f;outline-offset:2px}.kpi-pitch{width:100%;max-width:300px;height:auto;display:block;margin:8px 0}@media(max-width:480px){.kpi{padding:12px}.kpi-m b{font-size:1.25rem}}</style>`;
const pitchSvg = (n) => `<figure><svg class="kpi-pitch" viewBox="0 0 300 190" role="img" aria-label="Illustrative pitch diagram for ${esc(n)}, not tracking data"><rect width="300" height="190" fill="#0e8a4f"/><g fill="none" stroke="#fff" stroke-width="2"><rect x="6" y="6" width="288" height="178"/><path d="M150 6v178"/><circle cx="150" cy="95" r="26"/><rect x="6" y="55" width="40" height="80"/><rect x="254" y="55" width="40" height="80"/></g></svg><figcaption class="kpi-f">Illustrative diagram, not tracking data. See the article for the tactical explanation.</figcaption></figure>`;
const intelCard = (a, subject, color) => { const t = cardType(a), c = a.card, url = `/articles/${a.slug}/`, nm = subject || [...a.primary.players, ...a.primary.managers].join(" vs ") || a.title;
  const metrics = c.metrics.length ? `<ul class="kpi-m">${c.metrics.map(([k, v]) => `<li><b>${esc(v)}</b><span>${esc(k)}</span></li>`).join("")}</ul>` : "";
  const events = c.events.length ? `<ol class="kpi-e">${c.events.map((e) => `<li>${esc(e)}</li>`).join("")}</ol>` : "";
  const status = t === "injury" ? `<p class="kpi-s"><span class="kpi-st">${esc(c.status || "Return date not confirmed")}</span></p>` : "";
  const foot = c.metrics.length || c.events.length ? `<p class="kpi-f">${c.source ? "Source: " + esc(c.source) + ". " : ""}${c.asof ? "As of " + esc(c.asof) + "." : a.date ? "As reported " + esc(a.date) + "." : ""} Figures are not live.</p>` : `<p class="kpi-f">Published ${esc(a.date || "")}.</p>`;
  return `<aside class="kpi" style="--kpc:${esc(color || "#1565c0")}" aria-label="${esc(CARD_TYPES[t])}: ${esc(nm)}"><div class="kpi-h"><svg viewBox="0 0 24 24" aria-hidden="true">${CARD_ICON[t]}</svg><div><p class="kpi-t">${esc(CARD_TYPES[t])}</p><p class="kpi-n">${esc(nm)}</p></div></div>${status}${metrics}${events}${t === "tactical" ? pitchSvg(nm) : ""}<p class="kpi-s">${esc(a.desc)}</p>${foot}<p class="kpi-s"><a href="${url}">Read the full analysis</a></p></aside>`; };
const cardColor = (a) => String((a.card.color || (ENT.teams[a.entities.teams[0]] || {}).color) || "#1565c0");
// V3 Stage 02: editorial hub text in topic-intros/<slug>.md. Blank line = new paragraph, "## " = H2, links allowed.
const topicIntro = (s) => { const f = path.join(__dirname, "topic-intros", s + ".md"); if (!fs.existsSync(f)) return ""; return `<div class="w"><div class="body hub-intro">${fs.readFileSync(f, "utf8").split(/\r?\n\s*\r?\n/).map((x) => x.trim()).filter(Boolean).map((x) => (x.startsWith("## ") ? `<h2>${inl(x.slice(3))}</h2>` : `<p>${inl(x)}</p>`)).join("")}</div></div>`; };
const entCount = (field, n) => arts.filter((a) => a.entities[field].includes(n)).length;
const navGroup = (label, items) => items.length ? `<details class="topicnav"><summary>${label}</summary><div class="topicnav-pop">${items.map((c) => `<a href="${c[0]}"${/^https?:/.test(c[0]) ? ' rel="noopener"' : ""}>${esc(c[1])}</a>`).join("")}</div></details>` : "";
const frList = (n) => frArts.slice(0, n).map((a) => `<li><a href="/articles/${a.slug}/" lang="fr">${esc(a.title)}</a><small>${esc(fmtWhen(a.when, "fr"))}</small></li>`).join("");
const LANGINFO = { en: { name: "English", url: "/", pool: arts }, fr: { name: "Français", url: "/fr/", pool: frArts }, es: { name: "Español", url: "/es/", pool: esArts }, ur: { name: "اردو", url: "/ur/", pool: urArts } };
// Header language selector: same pill-button shape as the site's other nav controls (46px tall rounded box),
// opens a drop-down panel below it using the SAME list styling as the sidebar boxes (.list), so it matches
// the existing design instead of introducing a new widget style. Lists English plus every language that has
// at least one article. On an article page that has a real translation (ctx.alts, from that article's own
// "translation:" field) each language link goes straight to THAT article's translated version — English
// points back to the English original the same way; otherwise it falls back to that language's main section
// page (/, /fr/, /es/, /ur/). The current page's own language is skipped (no point linking to itself).
const langDrop = (ctx) => {
  ctx = ctx || {};
  const cur = ctx.lang || "en";
  const avail = Object.keys(LANGINFO).filter((k) => k !== cur && (k === "en" || LANGINFO[k].pool.length));
  if (!avail.length) return "";
  const items = avail.map((k) => {
    const info = LANGINFO[k], alt = (ctx.alts || []).find((a) => a.lang === k), url = alt ? alt.url : info.url;
    return `<li><a href="${url}" lang="${k}"${RTL[k] ? ' dir="rtl"' : ""}>${esc(info.name)}</a></li>`;
  }).join("");
  return `<details class="langbox"><summary aria-label="Choose language"><span>Language</span></summary><div class="lang-pop"><b>Choose your language</b><ul class="list">${items}</ul></div></details>`;
};
const BURGER = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>`;
// Menu order: the most important competitions first (any other hub is added at the end automatically).
const NAV_ORDER = ["mls", "premier-league", "la-liga", "serie-a", "bundesliga", "ligue-1", "saudi-pro-league", "brasileirao", "champions-league", "europa-league", "conference-league", "copa-del-rey", "fa-cup", "nations-league", "world-cup", "international-friendlies"];
const navSort = (l) => l.slice().sort((a, b) => ((NAV_ORDER.indexOf(a.slug) + 1) || 99) - ((NAV_ORDER.indexOf(b.slug) + 1) || 99));
const head = (ctx) => { const L = navSort(comps.filter((c) => DOMESTIC.has(c.slug))).map((c) => [`/competition/${c.slug}/`, c.name]), C = navSort(comps.filter((c) => !DOMESTIC.has(c.slug))).map((c) => [`/competition/${c.slug}/`, c.name === "International friendlies" ? "International football" : c.name]);
  const liveItems = [[KP + "/", "KickPulse Live"], [KP + KP_GENERAL, "Football matches today"], ...["champions-league", "premier-league", "la-liga", "mls", "nations-league"].map((k) => [KP + KP_COMP[k].live, KP_COMP[k].name])];
  return `<header class="top"><div class="w top-in"><a class="logo" href="/" aria-label="${NAME} home"><span class="brand-stack"><span>Pitchside<b>Notes</b></span><small>by KickPulse</small></span></a><nav class="nav" id="nav" aria-label="Main"><a class="nv-home" href="/">Home</a><a href="/articles/">Articles</a>${navGroup("Leagues", L)}${navGroup("Competitions", C)}<a href="/topics/players/">Players</a><a href="/topics/managers/">Managers</a><a href="/teams/">Teams</a><a href="/category/analysis/">Analysis</a><a href="/category/match-reports/">Match reports</a>${catMap["transfer-news"] ? '<a href="/category/transfer-news/">Transfers</a>' : ""}${weeklyArts.length ? '<a class="weekly-nav" href="/weekly-football/">Weekly Roundup</a>' : ""}${navGroup("Live scores", liveItems)}<a href="/about/">About</a></nav><div class="tools">${langDrop(ctx)}<a class="srch" href="/articles/#q" aria-label="Search articles">${SEARCH}</a><button class="burger" type="button" aria-label="Open menu" aria-controls="nav" aria-expanded="false">${BURGER}</button></div></div></header><script>(function(){var links=document.querySelectorAll(".nav a");links.forEach(function(a){if(a.origin===location.origin&&a.pathname===location.pathname){a.setAttribute("aria-current","page");var d=a.closest("details");if(d)d.classList.add("current-section")}});var b=document.querySelector(".burger"),t=document.querySelector(".top");if(b)b.onclick=function(){var o=t.classList.toggle("open");b.setAttribute("aria-expanded",o?"true":"false");b.setAttribute("aria-label",o?"Close menu":"Open menu")};var ds=[].slice.call(document.querySelectorAll(".topicnav,.langbox"));ds.forEach(function(d){d.addEventListener("toggle",function(){if(d.open)ds.forEach(function(o){if(o!==d)o.removeAttribute("open")})})});document.addEventListener("click",function(e){ds.forEach(function(d){if(d.open&&!d.contains(e.target))d.removeAttribute("open")})});document.addEventListener("keydown",function(e){if(e.key==="Escape")ds.forEach(function(d){if(d.open){d.removeAttribute("open");var s=d.querySelector("summary");if(s)s.focus()}})})})()</script>`; };
const foot = () => `<footer><div class="w"><p>${NAME} is an independent football site. It is not affiliated with Major League Soccer, UEFA, FIFA, any club or any broadcaster. Predictions are opinions for entertainment, not betting advice.</p><p>${footLinks().map((l) => `<a href="${l[0]}">${esc(l[1])}</a>`).join(" ")}</p>${comps.length ? `<p class="kpfoot"><b>Competitions:</b> ${comps.map((c) => `<a href="/competition/${c.slug}/">${esc(c.name)}</a>`).join(" ")}</p>` : ""}<p class="kpfoot"><b>Topics:</b> <a href="/topics/players/">Players</a> <a href="/topics/managers/">Managers</a> ${topCats().filter(c => !["players", "managers"].includes(c.slug)).map((c) => `<a href="/category/${c.slug}/">${esc(c.name)}</a>`).join(" ")} <a href="/articles/">All articles</a></p><p class="kpfoot"><b>Other languages:</b> <a href="/fr/" lang="fr">Français</a> <a href="/es/" lang="es">Español</a> <a href="/ur/" lang="ur" dir="rtl">اردو</a></p><p class="kpfoot"><b>Live scores on KickPulse:</b> ${kpLinks()}</p></div></footer>`;
// SEO UPDATE: footer links to the trust pages. A link only appears when the page really exists.
const footLinks = () => [...(weeklyArts.length ? [["/weekly-football/", "Weekly Football Roundup"]] : []), ["/about/", "About"], ["/contact/", "Contact"], ["/editorial-policy/", "Editorial policy"], ["/corrections/", "Corrections"], ["/privacy-policy/", "Privacy policy"], [AUTHOR_URL, AUTHOR_NAME], ["/archive/", "Archive"]].filter((l) => ["/about/", "/privacy-policy/", AUTHOR_URL, "/archive/", "/weekly-football/"].includes(l[0]) || (pageAt(l[0]) && pageAt(l[0]).footer));
const meta2 = (a) => `<div class="by"><span>${esc(a.author)}</span>${a.when ? `<time datetime="${a.dt}">${esc(fmtWhen(a.when, a.lang))}</time>` : ""}<span>${a.min} ${T(a.lang).min}</span></div>`;
// Full byline on the article page: By Sheeraz Khan · Published ... · Updated ... · 6 min read
const byline = (a) => { const L = T(a.lang); return `<div class="by byline"><span class="au"><img class="author-avatar" src="${AUTHOR_IMAGE}" width="32" height="40" alt="${esc(a.author)}" loading="lazy">${L.by} <a href="${AUTHOR_URL}" rel="author">${esc(a.author)}</a></span>${a.when ? `<span>${L.pub} <time datetime="${a.dt}">${esc(fmtWhen(a.when, a.lang))}</time></span>` : ""}${a.upd ? `<span class="upd">${L.upd} <time datetime="${a.upd.out}">${esc(fmtWhen(a.upd, a.lang))}</time></span>` : ""}<span>${a.min} ${L.min}</span></div>`; };
const kick = (a) => (a.lang !== "en" ? `<a class="kick" href="/${a.lang}/">${T(a.lang).name}</a>` : `<a class="kick" href="${catHref(a)}">${esc(a.cat)}</a>`);
const card = (a) => `<article class="c"${a.lang !== "en" ? ` lang="${a.lang}"${RTL[a.lang] ? ' dir="rtl"' : ""}` : ""} data-t="${esc((a.title + " " + a.cat + " " + a.desc).toLowerCase())}"><a class="img" href="/articles/${a.slug}/" tabindex="-1" aria-hidden="true"><img src="${esc(a.cover.src)}" alt="${esc(a.cover.alt)}" loading="lazy" width="1600" height="900"></a>${kick(a)}<h3><a href="/articles/${a.slug}/">${esc(a.title)}</a></h3>${meta2(a)}</article>`;
const feature = (a) => `<article class="feature"><a class="img" href="/articles/${a.slug}/" tabindex="-1" aria-hidden="true"><img src="${esc(a.cover.src)}" alt="${esc(a.cover.alt)}" fetchpriority="high" width="1600" height="900"></a><div class="tx">${kick(a)}<h2><a href="/articles/${a.slug}/">${esc(a.title)}</a></h2><p>${esc(a.desc)}</p>${meta2(a)}</div></article>`;
// SEO UPDATE 4 (Phase 3, P3): YouTube Shorts groundwork. static/shorts.json starts empty (schema-only, see its _README).
// This renders NOTHING and changes no existing page until real entries (real YouTube video IDs, supplied by the site owner)
// are added to that file. Never invent a video ID here. Articles, hubs, sitemap and redirects are untouched either way.
const SHORTS = (() => { try { const j = JSON.parse(fs.readFileSync(path.join(STATIC, "shorts.json"), "utf8")); return Array.isArray(j.shorts) ? j.shorts.filter((s) => s && /^[A-Za-z0-9_-]{6,20}$/.test(s.id || "")) : []; } catch (e) { return []; } })();
const shortsHtml = () => { if (!SHORTS.length) return "";
  const items = SHORTS.slice(0, 6).map((s) => { const art = s.articleSlug && allArts.find((a) => a.slug === s.articleSlug);
    return `<li><a href="https://www.youtube.com/shorts/${encodeURIComponent(s.id)}" rel="noopener" target="_blank"><span>${esc(s.title || "Watch on YouTube")}</span></a>${art ? `<small><a href="/articles/${art.slug}/">${esc(art.title)}</a></small>` : ""}</li>`; }).join("");
  return `<section class="sec kp-shorts"><h2 class="sh">YouTube Shorts</h2><ul class="list">${items}</ul></section>`;
};
const liveBox = (a) => { const k = kpFor(a); return `<section class="box live"><h2>Live scores</h2><p>Live scores, fixtures and league tables are on our sister site KickPulse Live.</p><a class="btn" href="${KP}${k[0][0]}" rel="noopener">${esc(k[0][1])}</a>${k.length > 1 ? `<p class="kpmore">${k.slice(1, 4).map((l) => `<a href="${KP}${l[0]}" rel="noopener">${esc(l[1])}</a>`).join("")}</p>` : ""}</section>`; };
// French box for empty side space: always shows the newest French articles (up to 4). With 0 articles it says "coming soon".
const frBox = () => !frArts.length ? "" : `<section class="box frside" lang="fr"><h2>Articles en français</h2>${frArts.length ? `<ul class="list">${frList(4)}</ul>` : `<p>Bientôt disponible.</p>`}<a class="fr-all" href="/fr/">Voir tous les articles en français &rarr;</a></section>`;
const esBox = () => !esArts.length ? "" : `<section class="box esside" lang="es"><h2>Artículos en español</h2><ul class="list">${esArts.slice(0, 4).map((a) => `<li><a href="/articles/${a.slug}/" lang="es">${esc(a.title)}</a><small>${esc(fmtWhen(a.when, "es"))}</small></li>`).join("")}</ul><a class="fr-all" href="/es/">Ver todos los artículos en español &rarr;</a></section>`;
// Today's Biggest Matches: one manually researched preview per match day.
// Only articles explicitly marked daily_preview: true are eligible; no fabricated fixtures.
const pkt = (d) => new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Karachi", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(d));
const fixtureTable = (a) => (a.matches || []).length ? `<h2>Fixtures and kick-off times (PKT)</h2><div style="overflow-x:auto"><table><thead><tr><th>Match</th><th>Kick-off (PKT)</th><th>Venue</th></tr></thead><tbody>${a.matches.map((m) => `<tr><td>${esc(m.home)} vs ${esc(m.away)}</td><td>${esc(pkt(m.start))}</td><td>${esc(m.venue || "—")}</td></tr>`).join("")}</tbody></table></div>` : "";
const dailyPreviewHub = () => {
  const editions = allArts.filter(a => a.dailyPreview && a.when && a.lang === "en" && !isRedirected(`/articles/${a.slug}/`))
    .sort((a,b) => b.when.ts-a.when.ts);
  const cards = editions.filter(a => a.when.ts <= Date.now() + 864e5).slice(0, 1).map(a => `<article class="kp-daily-card" data-match-day="${esc(a.when.day)}"><a class="kp-daily-cover" href="/articles/${a.slug}/"><img src="${esc(a.cover.src)}" alt="${esc(a.cover.alt||a.title)}" loading="lazy" width="640" height="360"></a><div class="kp-daily-body"><span class="kp-daily-kicker">MATCHDAY PREVIEW · ${esc(a.when.day)}</span><h3><a href="/articles/${a.slug}/">${esc(a.title)}</a></h3><p>${esc(a.desc)}</p><a class="kp-daily-read" href="/articles/${a.slug}/">Read today's match guide →</a></div></article>`).join("");
  return `<section class="sec hp-more kp-daily" aria-labelledby="kp-daily-title"><div class="kp-daily-heading"><div><span class="kp-daily-eyebrow">PITCHSIDE NOTES · DAILY EDITION</span><h2 class="sh" id="kp-daily-title">Today's Biggest Matches</h2><p>One daily preview: key fixtures, kick-off times, team news and the stories to watch.</p></div>${editions.length ? `<a href="/todays-matches/">All daily previews →</a>` : `<a href="/articles/">All football articles →</a>`}</div><div class="kp-daily-grid">${cards}</div><div class="kp-daily-empty" hidden><strong>Today's preview is being prepared.</strong><p>Today's edition is not out yet. The latest dated preview, if any, is shown here.</p><a href="/articles/">Latest football articles</a> · <a href="${KP}${KP_GENERAL}" rel="noopener">Fixtures and live scores</a></div></section><script>(function(){var root=document.querySelector('.kp-daily');if(!root)return;var parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Karachi',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());var v=function(t){return parts.find(function(p){return p.type===t}).value};var today=v('year')+'-'+v('month')+'-'+v('day');var cards=[].slice.call(root.querySelectorAll('.kp-daily-card'));var shown=false;cards.forEach(function(c){var ok=c.getAttribute('data-match-day')===today&&!shown;if(ok)shown=true});root.querySelector('.kp-daily-empty').hidden=shown})()</script>`;
};
const side = (ex) => allArts.some(a => a.slug === ex) ? `<aside class="side">${liveBox(allArts.find(a=>a.slug===ex))}</aside>` : `<aside class="side">${ex === "/about/" ? "" : liveBox(allArts.find(a=>a.slug===ex))}${frBox()}${esBox()}${arts.filter((a) => a.slug !== ex).length ? `<section class="box"><h2>Latest articles</h2><ul class="list">${arts.filter((a) => a.slug !== ex).slice(0, 5).map((a) => `<li><a href="/articles/${a.slug}/">${esc(a.title)}</a><small>${esc(fmtWhen(a.when, "en"))}</small></li>`).join("")}</ul></section>` : ""}${comps.length ? `<section class="box"><h2>Competitions</h2><ul class="list">${comps.map((c) => `<li><a href="/competition/${c.slug}/">${esc(c.name)}</a><small>${c.list.length} ${c.list.length === 1 ? "article" : "articles"}</small></li>`).join("")}</ul></section>` : ""}<section class="box"><h2>Topics</h2><ul class="list"><li><a href="/topics/players/">Player analysis</a></li><li><a href="/topics/managers/">Manager analysis</a></li>${topCats().filter(c => !["players", "managers"].includes(c.slug)).map((c) => `<li><a href="/category/${c.slug}/">${esc(c.name)}</a><small>${c.list.length} ${c.list.length === 1 ? "article" : "articles"}</small></li>`).join("")}</ul></section></aside>`;
const lay = (main, o = {}) => `<div class="w lay"><div class="main">${main}</div>${side(o.ex)}</div>`;
const pagehead = (h, sub) => `<div class="w"><h1 class="pagehead">${esc(h)}</h1>${sub ? `<p class="psub">${esc(sub)}</p>` : ""}</div>`;
const listPage = (h, list, extra = "") => pagehead(h) + `<div class="w editorial-inner">${extra}<div class="cards">${list.map(card).join("")}</div></div>`;

// Vercel Web Analytics (official plain-HTML snippet). It only counts visits after Analytics is switched ON in the Vercel dashboard (project > Analytics tab > Enable).
const ANALYTICS = '<script>window.va=window.va||function(){(window.vaq=window.vaq||[]).push(arguments)};</script><script defer src="/_vercel/insights/script.js"></script>';
function page(o) { return page0(o).replace("</head>", '<link rel="stylesheet" href="/slider.css">' + ANALYTICS + "</head>"); }
const LOC = { en: "en_GB", fr: "fr_FR", es: "es_ES", ur: "ur_PK" };
// SEO UPDATE: one Organization block used by every page (social links come from  sameAs:  in pages/about.md, comma separated).
const ORG_LD = (() => { const ab = PAGES.find((p) => p.url === "/about/"), sa = ((ab && ab.sameAs) || "").split(",").map((x) => x.trim()).filter((x) => /^https:\/\//.test(x)); return { "@type": "Organization", "@id": SITE + "/#organization", name: NAME, url: SITE + "/", logo: { "@type": "ImageObject", url: SITE + "/og-default.jpg" }, ...(sa.length ? { sameAs: sa } : {}) }; })();
const crumbLd = (list) => ({ "@type": "BreadcrumbList", itemListElement: list.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c[0], item: SITE + c[1] })) });
const collLd = (name, url, list) => ({ "@context": "https://schema.org", "@graph": [{ "@type": "CollectionPage", "@id": SITE + url, name, url: SITE + url, isPartOf: { "@id": SITE + "/#website" }, mainEntity: { "@type": "ItemList", itemListElement: list.slice(0, 50).map((a, i) => ({ "@type": "ListItem", position: i + 1, url: `${SITE}/articles/${a.slug}/` })) } }, crumbLd([["Home", "/"], [name, url]]), ORG_LD] });
const hreflang = (o) => { const alts = (o.alts || []).filter((x) => !isRedirected(x.url)); if (!alts.length) return ""; const me = { lang: o.lang || "en", url: o.url }, all = [me, ...alts], en = all.find((x) => x.lang === "en") || me; return all.map((x) => `<link rel="alternate" hreflang="${x.lang}" href="${SITE}${x.url}">`).join("") + `<link rel="alternate" hreflang="x-default" href="${SITE}${en.url}">` + (LOC[me.lang] ? `<meta property="og:locale" content="${LOC[me.lang]}">` : "") + o.alts.filter((x) => LOC[x.lang]).map((x) => `<meta property="og:locale:alternate" content="${LOC[x.lang]}">`).join(""); };
function page0(o) {
  const t = esc(o.title), im = o.image ? (isUrl(o.image) ? o.image : SITE + o.image) : SITE + "/og-default.jpg";
  // Homepage fix (Homepage redesign v5, Dec 2026): og:image/twitter:image must always be the fixed /og-default.jpg on the
  // homepage, never the newest article's picture, even if a future call accidentally passes an image on url "/".
  const ogIm = o.url === "/" ? SITE + "/og-default.jpg" : (/\.svg$/.test(im) ? SITE + "/og-default.jpg" : im);
  const lg = o.lang || "en";
  // Urdu font: on Urdu pages the full Noto Nastaliq Urdu font; on other pages only the 4 letters of "اردو" in the menu (tiny file).
  const urFont = lg === "ur" ? '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Nastaliq+Urdu:wght@400;600;700&family=Noto+Naskh+Arabic:wght@400;600;700&display=swap">' : '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Nastaliq+Urdu:wght@600&text=%D8%A7%D8%B1%D8%AF%D9%88&display=swap">';
  const art = o.art ? `<meta property="article:published_time" content="${o.art.pub}">${o.art.mod ? `<meta property="article:modified_time" content="${o.art.mod}">` : ""}<meta property="article:author" content="${esc(o.art.author)}">${o.art.section ? `<meta property="article:section" content="${esc(o.art.section)}">` : ""}` : "";
  return `<!DOCTYPE html><html lang="${lg}"${RTL[lg] ? ' dir="rtl"' : ""}><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><meta name="theme-color" content="#ffffff"><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Newsreader:opsz,wght@6..72,500;6..72,600&family=Source+Sans+3:wght@400;600;700&display=swap"><title>${t}</title><meta name="description" content="${esc(o.desc)}">${VERIFY ? `<meta name="google-site-verification" content="${esc(VERIFY)}">` : ""}<link rel="canonical" href="${SITE}${o.canonical || o.url}">${hreflang(o)}<meta property="og:type" content="${o.type || "website"}"><meta property="og:site_name" content="${NAME}"><meta property="og:title" content="${t}"><meta property="og:description" content="${esc(o.desc)}"><meta property="og:url" content="${SITE}${o.url}"><meta property="og:image" content="${esc(ogIm)}">${o.imageAlt ? `<meta property="og:image:alt" content="${esc(o.imageAlt)}"><meta name="twitter:image:alt" content="${esc(o.imageAlt)}">` : ""}<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${t}"><meta name="twitter:description" content="${esc(o.desc)}"><meta name="twitter:image" content="${esc(ogIm)}">${art}<meta name="robots" content="${o.noindex ? "noindex,nofollow" : "index,follow,max-image-preview:large"}"><link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png"><link rel="manifest" href="/manifest.json"><link rel="alternate" type="application/rss+xml" title="${esc(NAME)}" href="${SITE}/rss.xml"><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>${urFont}<link rel="stylesheet" href="/style.css"><script>document.documentElement.classList.add("js");document.addEventListener("error",function(e){var i=e.target;if(i&&i.tagName==="IMG"&&i.closest(".hp-card-img,.hp-newsitem-img,.hp-feat-img,.hp-short-th,.c .img")&&!i.dataset.fallback){i.dataset.fallback="1";i.src="/og-default.jpg";}},true)</script>${o.ld ? '<script type="application/ld+json">' + JSON.stringify(o.ld) + "</script>" : ""}</head><body>${head({ alts: o.alts, lang: lg, url: o.url })}<main>${o.body}</main>${foot()}</body></html>`;
}
function write(p, html) { const f = path.join(OUT, p, "index.html"); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, html); }

// ---------- build ----------
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
fs.cpSync(STATIC, OUT, { recursive: true, filter: (s) => { const b = path.basename(s); return !b.startsWith("_") && !b.startsWith("."); } });
fs.mkdirSync(path.join(OUT, "covers"), { recursive: true });
allArts.filter((a) => a.cover.gen).forEach((a) => fs.writeFileSync(path.join(OUT, "covers", a.slug + ".svg"), coverSvg(a)));

const widget = `<section class="today panel"><h2>MLS matches today</h2><div id="mls"><p>Loading today's matches…</p></div><p class="src">Scores from ESPN's public feed; times in your time zone.</p></section><script>fetch("https://site.api.espn.com/apis/site/v2/sports/soccer/usa.1/scoreboard").then(r=>r.json()).then(d=>{var e=d.events||[],h="";e.slice(0,12).forEach(function(v){var c=(v.competitions||[{}])[0].competitors||[],a=c[0],b=c[1],s=v.status.type;if(!a||!b)return;h+='<div class="g"><span>'+(s.state==="pre"?new Date(v.date).toLocaleString([],{weekday:"short",hour:"2-digit",minute:"2-digit"}):s.shortDetail)+'</span><b>'+a.team.displayName+'</b><i>'+(s.state==="pre"?"vs":a.score+" - "+b.score)+'</i><b>'+b.team.displayName+'</b></div>'});document.getElementById("mls").innerHTML=h||"<p>No MLS matches on the schedule right now. Check the articles below for previews.</p>"}).catch(function(){document.getElementById("mls").innerHTML="<p>Live scores are unavailable right now.</p>"})</script>`;


// ---------- HOME SLIDER ----------
// The NEWEST article (newest "date:") is always the first slide, automatically.
// After it, the slides follow the file slider.txt (top of the project). One line = one slide.
//   article:file-name-of-article            (takes picture, title and link from that article)
//   /images/pic.jpg | Title | Short text | /articles/some-article/ | Button text     (your own banner)
// If slider.txt is missing or empty, the 5 newest articles are shown.
function buildSlides() {
  const out = []; let raw = readTxt("slider.txt");
  const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith("#"));
  if (arts[0]) out.push({ img: arts[0].cover.src, alt: arts[0].cover.alt, tag: arts[0].cat, title: arts[0].title, text: arts[0].desc, href: `/articles/${arts[0].slug}/`, btn: "Read now" }); // newest article = first slide
  for (const l of lines) {
    if (/^latest(:\d+)?$/i.test(l)) { // latest:6 = add the 6 newest articles that are not already in the slider
      const n = parseInt(l.split(":")[1] || "5", 10);
      arts.filter((a) => !out.some((o) => o.href === `/articles/${a.slug}/`) && !lines.some((x) => x.toLowerCase().startsWith("article:" + a.slug))).slice(0, n).forEach((a) => out.push({ img: a.cover.src, alt: a.cover.alt, tag: a.cat, title: a.title, text: a.desc, href: `/articles/${a.slug}/`, btn: "Read now" }));
      continue;
    }
    if (/^article:/i.test(l)) {
      const parts = l.slice(8).split("|").map((x) => x.trim()), a = arts.find((x) => x.slug === parts[0]);
      if (!a) { warn.push(`slider.txt: article "${parts[0]}" was not found. Use the exact file name without .md.`); continue; }
      if (out.some((o) => o.href === `/articles/${a.slug}/`)) continue; // already in the slider (for example the newest article)
      out.push({ img: a.cover.src, alt: a.cover.alt, tag: a.cat, title: parts[1] || a.title, text: a.desc, href: `/articles/${a.slug}/`, btn: "Read now" });
    } else {
      const p = l.split("|").map((x) => x.trim()), src = normImg(p[0] || "");
      if (!p[0] || imgState(src) !== "ok") { warn.push(`slider.txt: picture "${p[0]}" not found in static/images/. That slide was skipped.`); continue; }
      out.push({ img: src, alt: p[1] || "", tag: "", title: p[1] || "", text: p[2] || "", href: p[3] || "/articles/", btn: p[4] || "Read now" });
    }
  }
  if (out.length < 2) arts.slice(0, 5).forEach((a) => { if (!out.some((o) => o.href === `/articles/${a.slug}/`)) out.push({ img: a.cover.src, alt: a.cover.alt, tag: a.cat, title: a.title, text: a.desc, href: `/articles/${a.slug}/`, btn: "Read now" }); });
  return out.slice(0, 20);
}

// Home page allocation: slider (newest HOME_SLIDES slides), then secondary, Latest News and Latest articles each take the next
// articles not used above (by URL, and by cover picture where possible). Nothing is removed from archives, categories, search or sitemap.
const HOME_SLIDES = 4;
let HA = null;
// ---------- Homepage redesign v5 (Dec 2026): featured story + related links, and new card renderers ----------
// Homepage-only. Does not touch article pages, categories, hubs, sitemap or any other output.
const HP_TYPE_LABEL = { preview: "Preview", report: "Match report", analysis: "Analysis", guide: "Guide", news: "News" };
// Related links for the featured story: ALWAYS automatic, ALWAYS up to date with whatever is newest at build time.
// Slot 1: the latest Weekly Football Roundup edition (weeklyArts[0], already sorted newest-first).
// Slot 2: the latest match report or match timeline (type "report", or a slug/category match for "timeline").
// Slot 3: one other strong recent article about any coach/manager (a.primary.managers.length, i.e. a dedicated
//         manager profile/analysis piece) -- the newest one that is not already used in slot 1 or 2.
// Every slot is picked fresh from `arts` on every build, so as soon as a newer roundup, report or coach piece is
// published it automatically takes that slot on the next build -- nothing here is hardcoded to one article.
// Never repeats the featured article itself, and never lists the same article twice across the three slots.
// If a slot's preferred type has no candidate, it is backfilled with the next-best, most relevant recent article
// (old hpRelated scoring: shared competition/team/manager/player) so the box still shows 3 real, related links.
function hpRelated(a, n) {
  const used = new Set([a.slug]);
  const take = (x) => { if (!x || used.has(x.slug)) return null; used.add(x.slug); return x; };
  const isTimelineOrReport = (x) => x.type === "report" || /timeline/i.test(x.slug + " " + x.cat);
  const isCoachPiece = (x) => (x.primary.managers || []).length > 0;

  const slots = [];
  slots.push(take(weeklyArts.find((x) => x.slug !== a.slug)));
  slots.push(take(arts.find((x) => x !== a && isTimelineOrReport(x))));
  slots.push(take(arts.find((x) => x !== a && isCoachPiece(x))));

  // Fill any empty slot (missing type, or it collided with an earlier slot) with the next-best related article.
  const score = (x) => { let sc = 0;
    if (a.comp && x.comp === a.comp) sc += 2;
    if (a.entities.teams.some((t) => x.entities.teams.includes(t))) sc += 3;
    if (a.entities.managers.some((t) => x.entities.managers.includes(t))) sc += 3;
    if (a.entities.players.some((t) => x.entities.players.includes(t))) sc += 1;
    return sc; };
  const backfillPool = arts.filter((x) => x.slug !== a.slug && !used.has(x.slug))
    .map((x) => [x, score(x)]).sort((p, q) => q[1] - p[1] || q[0].ts - p[0].ts).map(([x]) => x);
  for (let k = 0; k < slots.length; k++) {
    if (slots[k]) continue;
    const next = backfillPool.find((x) => !used.has(x.slug));
    if (next) { used.add(next.slug); slots[k] = next; }
  }
  return slots.filter(Boolean).slice(0, n);
}
// Mustard title band + its own navigation row (existing destinations only; same targets as the main site nav).
const hpNav = () => {
  const L = navSort(comps.filter((c) => DOMESTIC.has(c.slug))).map((c) => [`/competition/${c.slug}/`, c.name]);
  const C = navSort(comps.filter((c) => !DOMESTIC.has(c.slug))).map((c) => [`/competition/${c.slug}/`, c.name === "International friendlies" ? "International football" : c.name]);
  const liveItems = [[KP + "/", "KickPulse Live"], [KP + KP_GENERAL, "Football matches today"], ...["champions-league", "premier-league", "la-liga", "mls", "nations-league"].map((k) => [KP + KP_COMP[k].live, KP_COMP[k].name])];
  return `<nav class="hp-nav" aria-label="Pitchside Notes sections"><a href="/" class="on" aria-current="page">Home</a><a href="/articles/">Articles</a>${navGroup("Leagues", L)}${navGroup("Competitions", C)}<a href="/topics/players/">Players</a><a href="/topics/managers/">Managers</a><a href="/category/analysis/">Analysis</a><a href="/category/match-reports/">Match reports</a>${catMap["transfer-news"] ? '<a href="/category/transfer-news/">Transfers</a>' : ""}${weeklyArts.length ? '<a href="/weekly-football/">Weekly Roundup</a>' : ""}${navGroup("Live scores", liveItems)}<a href="/about/" class="hp-about">About</a></nav>`;
};
// Emerald context strip. Existing, already-checked URLs only (same KP_COMP entries used elsewhere in this file).
const hpCtx = () => { const c = KP_COMP["premier-league"];
  return `<div class="hp-ctx"><a href="/competition/premier-league/">Premier League</a><a href="${KP}${c.schedule}" rel="noopener">Scores &amp; fixtures</a><a href="${KP}${c.table}" rel="noopener">Table</a><a href="${KP}${c.live}" rel="noopener">Live scores</a></div>`; };
const hpFeatured = (a, rel) => { const tag = `${esc(a.comp || "Football")} &middot; ${esc(HP_TYPE_LABEL[a.type] || "Analysis")}`;
  return `<section class="hp-feature" aria-labelledby="hp-feat-h"><span class="hp-tag"><span class="hp-dot" aria-hidden="true"></span>${tag}</span><h2 id="hp-feat-h" class="hp-feat-h"><a href="/articles/${a.slug}/">${esc(a.title)}</a></h2><p class="hp-stand">${esc(a.desc)}</p>${meta2(a)}<a class="hp-feat-img" href="/articles/${a.slug}/" tabindex="-1" aria-hidden="true"><img src="${esc(a.cover.src)}" alt="${esc(a.cover.alt)}" width="1600" height="900" fetchpriority="high"></a>${rel.length ? `<ul class="hp-rel">${rel.map((r) => `<li><a href="/articles/${r.slug}/"><b>${esc(r.cat)}</b>${esc(r.title)}</a></li>`).join("")}</ul>` : ""}</section>`; };
// "Latest news" / "Top stories" card: thumbnail + serif headline + date only (meta2 is not used here so the date
// format stays identical everywhere on the homepage: always fmtWhen(a.when, "en"), the same helper every other
// homepage section uses).
const hpNewsCard = (a) => `<article class="hp-card"${a.lang !== "en" ? ` lang="${a.lang}"${RTL[a.lang] ? ' dir="rtl"' : ""}` : ""}><a class="hp-card-img" href="/articles/${a.slug}/" tabindex="-1" aria-hidden="true"><img src="${esc(a.cover.src)}" alt="${esc(a.cover.alt)}" loading="lazy" width="320" height="180"></a><div class="hp-card-body"><h3><a href="/articles/${a.slug}/">${esc(a.title)}</a></h3>${a.when ? `<time datetime="${a.dt}">${esc(fmtWhen(a.when, "en"))}</time>` : ""}</div></article>`;
// "Latest news" sidebar list row: small thumbnail + headline + date, stacked vertically (compact two-column
// editorial layout fix, Dec 2026). Not the crowded 4-col grid card -- a distinct, narrower component.
const hpNewsListItem = (a) => `<li class="hp-newsitem"${a.lang !== "en" ? ` lang="${a.lang}"${RTL[a.lang] ? ' dir="rtl"' : ""}` : ""}><a class="hp-newsitem-img" href="/articles/${a.slug}/" tabindex="-1" aria-hidden="true"><img src="${esc(a.cover.src)}" alt="${esc(a.cover.alt)}" loading="lazy" width="160" height="120"></a><div class="hp-newsitem-body">${a === weeklyArts[0] ? '<span class="hp-wk">Weekly Roundup</span>' : ""}<h3><a href="/articles/${a.slug}/">${esc(a.title)}</a></h3>${a.when ? `<time datetime="${a.dt}">${esc(fmtWhen(a.when, "en"))}</time>` : ""}</div></li>`;
// "Pitchside Notes" grid card: image, category label, headline, date.
const hpGridCard = (a) => `<article class="hp-gcard"${a.lang !== "en" ? ` lang="${a.lang}"${RTL[a.lang] ? ' dir="rtl"' : ""}` : ""}><a class="hp-card-img" href="/articles/${a.slug}/" tabindex="-1" aria-hidden="true"><img src="${esc(a.cover.src)}" alt="${esc(a.cover.alt)}" loading="lazy" width="320" height="180"></a><span class="hp-lb">${esc(a.comp || a.cat)}</span><h3><a href="/articles/${a.slug}/">${esc(a.title)}</a></h3>${a.when ? `<time datetime="${a.dt}">${esc(fmtWhen(a.when, "en"))}</time>` : ""}</article>`;
// Shorts: vertical 9:16 cards. shorts.json has no "duration" field yet, so no duration chip is invented; the play
// icon alone marks it as a video. Renders only when SHORTS (declared below) is non-empty.
const shortSlugs = (s) => [].concat(s.articles || s.articleSlug || []);
const hpShortCard = (s, own) => { const art = !own && shortSlugs(s).map((x) => allArts.find((a) => a.slug === x)).find(Boolean);
  return `<li class="hp-short"><a href="https://www.youtube.com/shorts/${encodeURIComponent(s.id)}" rel="noopener" target="_blank" aria-label="${esc(s.title || "Watch on YouTube")}"><span class="hp-short-th"><img src="https://i.ytimg.com/vi/${encodeURIComponent(s.id)}/hqdefault.jpg" alt="${esc(s.title || "YouTube Short")}" loading="lazy" width="112" height="199"><i aria-hidden="true">&#9654;</i></span><b>${esc(s.title || "Watch on YouTube")}</b></a>${art ? `<small><a href="/articles/${art.slug}/">${esc(art.title)}</a></small>` : ""}</li>`; };
const hpShorts = () => { if (!SHORTS.length) return "";
  return `<section class="sec hp-shorts"><h2 class="sh">Shorts</h2><ul class="hp-shorts-row">${SHORTS.slice(0, 8).map((s) => hpShortCard(s)).join("")}</ul></section>`; };
// Homepage redesign v5 (corrected, Dec 2026): featured story (newest article) + up to 3 real related links, then
// Latest news (8, compact sidebar list, strict reverse-chronological order -- same already-sorted `arts` order
// used everywhere else), Top stories (8) and the Pitchside Notes grid (8), each drawing only articles not already
// used above it, so nothing repeats between adjacent homepage sections. buildSlides()/sliderHtml() stay in the
// codebase (still used by the Players/Managers hub pages) but the homepage itself no longer calls them: a single
// dominant featured story replaces the slider's role on the homepage, per the homepage redesign brief.
const fixturePanel = () => `<section class="kp-fixtures" aria-label="Scores and fixtures"><div><h2>Football fixtures</h2><p>Today's and upcoming games</p></div><div class="kp-fixture-links"><a href="${KP}${KP_GENERAL}">Today’s matches</a><a href="${KP}${KP_COMP["premier-league"].schedule}">Premier League</a><a href="${KP}${KP_COMP["la-liga"].schedule}">La Liga</a><a href="${KP}${KP_COMP.mls.schedule}">MLS</a><a href="${KP}/">All live scores</a></div></section>`;
const homeAlloc = () => {
  const feat = arts.find(a=>a!==weeklyArts[0]) || arts[0];
  // hpRelated already guarantees the weekly roundup / report-or-timeline / coach-piece slots and de-dupes
  // against the featured article itself, so its 3 results are used as-is (the old filter here used to strip
  // out the weekly roundup, which is now one of the three required slots -- that filter is removed).
  const rel = feat ? hpRelated(feat, 3) : [];
  const used = new Set([feat && feat.slug, ...rel.map((r) => r.slug)].filter(Boolean));
  const take = (n) => { const out = []; for (const a of arts) { if (out.length >= n) break; if (used.has(a.slug)) continue; out.push(a); used.add(a.slug); } return out; };
  const news = take(7);
  if (weeklyArts[0]) used.add(weeklyArts[0].slug);
  const top = take(6), grid = take(4);
  return { feat, rel, news, top, grid };
};
function sliderHtml(max, custom, label) {
  const S = custom || buildSlides().slice(0, max || 20); if (!S.length) return "";
  const ext = (h) => (isUrl(h) ? ' rel="noopener"' : "");
  return `<section class="pn-slider" aria-roledescription="carousel" aria-label="${esc(label || "Top stories")}"><div class="pn-stage">${S.map((x, i) => `<a class="pn-slide${i === 0 ? " on" : ""}" href="${esc(x.href)}"${ext(x.href)} aria-label="${esc(x.title)}"><span class="pn-img"><img src="${esc(x.img)}" alt="${esc(x.alt || x.title)}" width="1600" height="900"${i === 0 ? ' fetchpriority="high"' : ' loading="lazy"'}></span><span class="pn-cap">${x.tag ? `<small>${esc(x.tag)}</small>` : ""}<b>${esc(x.title)}</b>${x.text ? `<em>${esc(x.text)}</em>` : ""}<i>${esc(x.btn)} &rarr;</i></span></a>`).join("")}</div>${S.length > 1 ? `<button class="pn-nav pn-prev" type="button" aria-label="Previous slide">&#8249;</button><button class="pn-nav pn-next" type="button" aria-label="Next slide">&#8250;</button><div class="pn-dots">${S.map((_, i) => `<button type="button" aria-label="Slide ${i + 1}"${i === 0 ? ' class="on"' : ""}></button>`).join("")}</div>` : ""}</section><script>(function(){var r=document.querySelector(".pn-slider");if(!r)return;var s=[].slice.call(r.querySelectorAll(".pn-slide")),d=[].slice.call(r.querySelectorAll(".pn-dots button")),n=0,t;function go(i){n=(i+s.length)%s.length;s.forEach(function(e,k){e.classList.toggle("on",k===n)});d.forEach(function(e,k){e.classList.toggle("on",k===n)});s[n].querySelectorAll("img").forEach(function(m){m.loading="eager"})}function play(){stop();if(s.length>1&&!matchMedia("(prefers-reduced-motion: reduce)").matches)t=setInterval(function(){go(n+1)},5000)}function stop(){clearInterval(t)}var p=r.querySelector(".pn-prev"),x=r.querySelector(".pn-next");if(p)p.onclick=function(){go(n-1);play()};if(x)x.onclick=function(){go(n+1);play()};d.forEach(function(e,k){e.onclick=function(){go(k);play()}});r.addEventListener("mouseenter",stop);r.addEventListener("mouseleave",play);r.addEventListener("focusin",stop);r.addEventListener("focusout",play);var x0=null;r.addEventListener("touchstart",function(e){x0=e.touches[0].clientX},{passive:true});r.addEventListener("touchend",function(e){if(x0===null)return;var dx=e.changedTouches[0].clientX-x0;if(Math.abs(dx)>40){go(n+(dx<0?1:-1));play()}x0=null});play()})()</script>`;
}


// Home
const f0 = arts[0];
const weeklyFeature = (archive = false) => { const a = weeklyArts[0]; if (!a) return ""; return `<section class="weekly-feature sec" aria-labelledby="weekly-heading"><div class="weekly-bar"><h2 id="weekly-heading">Weekly Football Roundup</h2><span class="weekly-label"><i aria-hidden="true"></i>Latest edition</span></div><div class="weekly-body"><a class="weekly-photo" href="/articles/${a.slug}/"><img src="${esc(a.cover.src)}" alt="${esc(a.cover.alt)}" width="1600" height="900" loading="lazy"></a><div class="weekly-copy"><h3><a href="/articles/${a.slug}/">${esc(a.title)}</a></h3><p>${esc(a.desc)}</p>${meta2(a)}<div class="weekly-actions"><a class="btn" href="/articles/${a.slug}/">Read the roundup</a>${archive ? "" : '<a href="/weekly-football/">All weekly editions &rarr;</a>'}</div></div></div></section>`; };
if (weeklyArts.length) write("weekly-football", page({title: `Weekly Football Roundup & Matches to Watch`, desc: "Catch up on weekly football results, match timelines, tactical analysis and upcoming fixtures across MLS, the Champions League and European football.", url: "/weekly-football/", image: weeklyArts[0].cover.src, ld: collLd("Weekly Football Roundup", "/weekly-football/", weeklyArts), body: pagehead("Weekly Football Roundup", "The biggest results, turning points and matches to watch in the week ahead.") + `<div class="w"><section class="post panel"><div class="body"><h2>What happened in football this week?</h2><p>Our weekly football roundup brings together the results that mattered, the turning points behind them and the fixtures worth watching next. Rather than simply listing scores, we explain how matches changed, which players made the difference and what the results mean for the teams involved.</p><p>Explore <a href="/competition/mls/">MLS coverage</a>, <a href="/competition/champions-league/">Champions League fixtures and analysis</a> and <a href="/competition/la-liga/">La Liga</a> alongside our <a href="/category/match-reports/">match reports and timelines</a>. For the latest MLS scores, scoreboard and standings, use <a href="${KP}/mls-live-scores/">KickPulse Live</a>. This archive is an editorial review, not a live scoreboard.</p><p>Each edition links to the detailed reporting behind the roundup, with more context in our <a href="/topics/players/">player profiles</a> and <a href="/topics/managers/">manager profiles</a>.</p></div></section>${weeklyFeature(true)}${weeklyArts.length > 1 ? `<section class="sec"><h2 class="sh">Previous editions</h2><div class="cards">${weeklyArts.slice(1).map(card).join("")}</div></section>` : ""}<section class="sec"><h2 class="sh">Explore football by competition</h2><p class="kpmore">${comps.map(c => `<a href="/competition/${c.slug}/">${esc(c.name)}</a>`).join(" ")} <a href="/articles/">All articles</a> <a href="/category/match-reports/">Match reports</a> <a href="/category/analysis/">Tactical analysis</a></p></section>${liveBox(weeklyArts[0])}<section class="sec"><h2 class="sh">Football matches to watch this week</h2><p>Read the upcoming-match selections in the latest edition. For current fixtures and live results, visit KickPulse Live.</p><p class="kpmore">${kpLinks()}</p></section></div>`}));
write("", page({
  // HOME TEXT (Step 4). Chosen from your Search Console queries: "mls matches today", "mls scores", "major league soccer results", previews, predictions, lineups.
  // Homepage redesign v5 (Dec 2026): title/description/canonical left exactly as before. A new title/description was
  // discussed based on Search Console data, but that change needs separate approval and is NOT made here (see report).
  title: `Football Reports & Analysis | ${NAME}`, desc: "Football previews, match reports and analysis: MLS, Champions League, La Liga, Copa del Rey and more, in English, French, Spanish and Urdu.", url: "/",
  body: (HA = homeAlloc(), `<div class="w editorial-home hp-v5"><h1 class="sr-only">Football previews, match reports and analysis</h1><div class="hp-page">${fixturePanel()}<div class="hp-two-col kp-front"><div class="hp-main">${HA.feat ? hpFeatured(HA.feat, HA.rel) : ""}${weeklyFeature()}<section class="sec hp-section"><h2 class="sh">Top stories</h2><div class="hp-cardgrid">${HA.top.map(hpGridCard).join("")}</div></section><section class="sec hp-section"><h2 class="sh">More football stories</h2><div class="hp-cardgrid">${HA.grid.map(hpGridCard).join("")}</div></section>${hpShorts()}</div><aside class="hp-aside" aria-label="Latest news"><section class="sec hp-section hp-latest"><h2 class="sh">Latest news</h2><ul class="hp-newslist">${HA.news.map(hpNewsListItem).join("")}</ul><p><a href="/articles/">All articles</a></p></section><section class="sec hp-section"><h2 class="sh">Explore teams</h2><ul class="kp-compact-links">${teamHubs.slice(0,8).map(t=>`<li><a href="/teams/${t.slug}/">${esc(t.name)}</a></li>`).join("")}</ul><a href="/teams/">All teams</a></section></aside></div>${dailyPreviewHub()}</div></div>`),ld: { "@context": "https://schema.org", "@graph": [{ "@type": "WebSite", "@id": SITE + "/#website", name: NAME, alternateName: "Pitchside Notes", url: SITE + "/", inLanguage: "en", publisher: { "@id": SITE + "/#organization" } }, ORG_LD] }
}));
// All articles (with search) + categories
const dailyList = allArts.filter((a) => a.dailyPreview && a.when && a.lang === "en" && !isRedirected(`/articles/${a.slug}/`)).sort((a, b) => b.ts - a.ts);
if (dailyList.length) write("todays-matches", page({ title: `Today's Biggest Football Matches: Daily Preview | ${NAME}`, desc: "Today's biggest football matches with kick-off times in Pakistan time, team news and why each game is worth watching. Updated with each daily preview.", url: "/todays-matches/", ld: collLd("Today's Biggest Matches", "/todays-matches/", dailyList.slice(0, 30)), body: pagehead("Today's Biggest Football Matches", `Latest edition: ${fmtWhen(dailyList[0].when, "en")}. Key fixtures, kick-off times and why they matter.`) + `<div class="w editorial-inner"><div class="cards">${dailyList.map(card).join("")}</div></div>` }));
write("articles", page({ title: `All articles | ${NAME}`, desc: "Every football preview, match report and analysis piece published on " + NAME + ", newest first: MLS, Premier League, Nations League and more.", url: "/articles/", ld: collLd("All articles", "/articles/", arts), body: listPage("All articles", arts, `<input id="q" class="sbox" type="search" placeholder="Search articles" aria-label="Search articles"><script>var q=document.getElementById("q"),cs=[].slice.call(document.querySelectorAll(".c"));q.addEventListener("input",function(){var v=q.value.toLowerCase();cs.forEach(function(c){c.style.display=c.getAttribute("data-t").indexOf(v)>-1?"":"none"})});if(location.hash==="#search")q.focus()</script>`) }));
const cut = (s, n) => { s = String(s); if (s.length <= n) return s; const t = s.slice(0, n - 1); return t.slice(0, Math.max(t.lastIndexOf(" "), n - 20)).replace(/[\s,;:–-]+$/, "") + "…"; };
const CAT_H1 = { "match-previews": "Football match previews", "match-reports": "Football match reports", "analysis": "Football analysis", "guides": "Football guides: schedules, formats and draws", "transfer-news": "Football transfer news" };
const CAT_SUB = { "match-previews": "Previews with team news, predicted lineups, form and kick-off times, newest first.", "match-reports": "Reports with the final score, goals, key moments and what the result means, newest first.", "analysis": "Editorial analysis of clubs, tactics, title races and turning points, newest first. Individual profiles are in Players and Managers.", "guides": "Schedules, formats, draws and how-to guides, newest first.", "transfer-news": "Confirmed transfers, reported moves and contract news, newest first." };
// Short original intro paragraph(s) for a named category hub (currently only Transfer News). Kept separate from
// CAT_SUB (the one-line subheading) so the hub has real original text, not just a repeated subheading.
const CAT_INTRO = { "transfer-news": "Our transfer hub tracks confirmed moves, official announcements and reliably reported transfer stories across the leagues we cover. Every article here is dated and sourced, and separates what a club has confirmed from what is still being reported elsewhere -- we do not publish speculation as fact." };
// A category that duplicates a competition hub is NOT built: vercel.json sends its old address to the hub with a 301 redirect
// (approved 9 December 2026: /category/champions-league/, /category/mls/, /category/la-liga/, /category/copa-del-rey/).
// If you start a NEW category with the same name as a competition, add the same kind of redirect to vercel.json.
for (const c of cats) if (!c.dupOf) write("category/" + c.slug, page({ title: c.slug === "guides" ? `Football Guides | ${NAME}` : `${CAT_H1[c.slug] || c.name} | ${NAME}`, desc: cut(`${CAT_H1[c.slug] || c.name} on ${NAME}: ${c.list.length} ${c.list.length === 1 ? "article" : "articles"}. Latest: ${c.list.slice(0, 2).map((a) => a.title).join("; ")}`, 155), url: `/category/${c.slug}/`, canonical: c.dupOf || "", ld: collLd(c.name, `/category/${c.slug}/`, c.slug === "analysis" ? c.list.filter(a=>primaryLane(a)==="analysis") : c.list),
  // CAT_INTRO adds a short original paragraph for a named hub (currently Transfer News); other categories are unaffected (CAT_INTRO[c.slug] is undefined for them).
  body: pagehead(CAT_H1[c.slug] || c.name, CAT_SUB[c.slug] || "") + `<div class="w">${c.dupOf ? `<p class="topic-links">The complete ${esc(c.name)} coverage, with fixtures and tables, is on the <a href="${c.dupOf}">${esc(c.name)} hub</a>.</p>` : ""}${CAT_INTRO[c.slug] ? `<div class="body hub-intro"><p>${esc(CAT_INTRO[c.slug])}</p></div>` : ""}<div class="cards">${(c.slug === "analysis" ? c.list.filter(a=>primaryLane(a)==="analysis") : c.list).map(card).join("")}</div></div>` }));
// SEO UPDATE: competition pages (/competition/mls/, /competition/premier-league/ ...): plain links to every article of that competition.
// SEO UPDATE 3: optional intro text for competition pages. Put plain text in competition-intros/<slug>.md (blank line = new paragraph).
const compIntro = (slug) => { const f = path.join(__dirname, "competition-intros", slug + ".md"); if (!fs.existsSync(f)) return ""; return `<div class="body hub-intro">${fs.readFileSync(f, "utf8").split(/\r?\n\s*\r?\n/).map((p) => p.trim()).filter(Boolean).map((p) => `<p>${inl(p)}</p>`).join("")}</div>`; };
const TYPE_LABEL = { preview: "Match previews", report: "Match reports", analysis: "Analysis", guide: "Guides, schedules and draws", news: "News and injury updates" };
const kpBox = (a, title) => { const k = kpFor(a); return `<section class="box kpbox"><h2>${esc(title)}</h2><p>Live scores, fixtures and tables are on our sister site KickPulse (a separate website).</p><p class="kpmore">${k.map((l) => `<a href="${KP}${l[0]}" rel="noopener">${esc(l[1])}</a>`).join("")}</p></section>`; };
const entChips = (list) => { const out = []; for (const h of hubDefs) { const names = [...new Set(list.flatMap((a) => a.entities[h.field]))].filter((n) => entCount(h.field, n) >= 1).slice(0, 12); names.forEach((n) => out.push(`<a href="/topics/${h.slug}/#${fold(n)}">${esc(n)}</a>`)); } return out.length ? `<section class="sec"><h2 class="sh">Players and managers in this coverage</h2><p class="kpmore">${out.join("")}</p></section>` : ""; };
const COMP_TITLE = (n) => [`${n} Previews, Match Reports and Analysis | ${NAME}`, `${n} Previews, Reports and Analysis | ${NAME}`, `${n} Previews and Match Reports | ${NAME}`, `${n} Previews and Reports | ${NAME}`, `${n} | ${NAME}`].find((t) => t.length <= 65) || `${n} | ${NAME}`;
for (const c of comps) {
  const url = `/competition/${c.slug}/`, groups = TYPES.map((t) => [t, c.list.filter((a) => a.type === t)]).filter((g) => g[1].length);
  const lists = c.list.length >= 6 && groups.length > 1 ? groups.map((g) => `<section class="sec"><h2 class="sh">${TYPE_LABEL[g[0]]}</h2><div class="cards">${g[1].map(card).join("")}</div></section>`).join("") : `<section class="sec"><h2 class="sh">Latest ${esc(c.name)} articles</h2><div class="cards">${c.list.map(card).join("")}</div></section>`;
  write("competition/" + c.slug, page({ title: COMP_TITLE(c.name), desc: cut(`${c.name} previews, match reports and analysis on ${NAME}. Latest: ${c.list.slice(0, 2).map((a) => a.title).join("; ")}`, 155), url, ld: collLd(c.name, url, c.list),
    body: pagehead(`${c.name}: previews, reports and analysis`, "Match reports, previews and football analysis.") + `<div class="w"><div class="editorial-hub-grid"><div>${lists}</div><aside>${kpBox({ comp: c.name, entities: { teams: [] } }, `${c.name} scores, fixtures and table`)}${compIntro(c.slug)}</aside></div></div>` }));
}
// Player and manager hubs: a section (with an anchor such as #lamine-yamal) for every person with 2+ English articles; people with one article are listed below.
// V2: person cards for the player/manager hubs. All data comes from entities.json "profile" blocks (see _README);
// nothing is shown unless it is in that file, so missing facts are simply left out. Flag = emoji from ISO code + text name.
const FLAGS = { DK: '<rect width="28" height="20" fill="#C8102E"/><path d="M9 0h3v20H9zM0 8.5h28v3H0z" fill="#fff"/>', ENG: '<rect width="28" height="20" fill="#fff"/><path d="M12 0h4v20h-4zM0 8h28v4H0z" fill="#CE1124"/>', SC: '<rect width="28" height="20" fill="#005EB8"/><path d="M0 0l28 20M28 0L0 20" stroke="#fff" stroke-width="3"/>', CZ: '<rect width="28" height="20" fill="#fff"/><rect y="10" width="28" height="10" fill="#D7141A"/><path d="M0 0l14 10L0 20z" fill="#11457E"/>', IT: '<rect width="28" height="20" fill="#fff"/><rect width="9.33" height="20" fill="#009246"/><rect x="18.67" width="9.33" height="20" fill="#CE2B37"/>', DE: '<rect width="28" height="20" fill="#FFCE00"/><rect width="28" height="13.3" fill="#DD0000"/><rect width="28" height="6.67" fill="#000"/>', ES: '<rect width="28" height="20" fill="#AA151B"/><rect y="5" width="28" height="10" fill="#F1BF00"/>', RS: '<rect width="28" height="20" fill="#fff"/><rect width="28" height="13.3" fill="#0C4076"/><rect width="28" height="6.67" fill="#C6363C"/>', PT: '<rect width="28" height="20" fill="#FF0000"/><rect width="11.2" height="20" fill="#046A38"/><circle cx="11.2" cy="10" r="3.6" fill="#FFE900"/>', US: '<rect width="28" height="20" fill="#fff"/><path d="M0 0h28v1.54H0zM0 3.08h28v1.54H0zM0 6.15h28v1.54H0zM0 9.23h28v1.54H0zM0 12.3h28v1.54H0zM0 15.4h28v1.54H0zM0 18.46h28V20H0z" fill="#B22234"/><rect width="11.2" height="10.77" fill="#3C3B6E"/>', BR: '<rect width="28" height="20" fill="#009C3B"/><path d="M14 2l12 8-12 8-12-8z" fill="#FFDF00"/><circle cx="14" cy="10" r="4" fill="#002776"/>', AR: '<rect width="28" height="20" fill="#74ACDF"/><rect y="6.67" width="28" height="6.67" fill="#fff"/><circle cx="14" cy="10" r="2" fill="#F6B40E"/>' };
const flagOf = (iso) => { const k = String(iso || "").toUpperCase(); return FLAGS[k] ? `<svg class="pc-flagsvg" viewBox="0 0 28 20" aria-hidden="true">${FLAGS[k]}</svg>` : ""; };
const kitSvg = (k) => { if (!k || !k.note || !/^#[0-9a-f]{6}$/i.test(k.primary || "")) return ""; const p = esc(k.primary), s = /^#[0-9a-f]{6}$/i.test(k.secondary || "") ? esc(k.secondary) : p, pat = k.pattern || "plain";
  const fill = pat === "stripes" ? `<path d="M22 10h6v44h-6zM34 10h6v44h-6zM46 10h6v44h-6z" fill="${s}"/>` : pat === "halves" ? `<path d="M37 8h20l7 12-8 5v29H37z" fill="${s}"/>` : pat === "hoop" ? `<path d="M18 28h38v8H18z" fill="${s}"/>` : pat === "sash" ? `<path d="M18 14l38 34v6h-6L18 22z" fill="${s}"/>` : "";
  return `<svg class="pc-kit" viewBox="0 0 74 60" aria-hidden="true"><path d="M26 6l-16 8-8 14 10 5 6-8v29h38V25l6 8 10-5-8-14-16-8c-2 5-6 7-11 7s-9-2-11-7z" fill="${p}" stroke="#0b2447" stroke-width="1.5"/>${fill}</svg>`; };
const PC_CSS = `<style>.pc{display:grid;grid-template-columns:76px minmax(0,1fr);overflow-wrap:anywhere;gap:14px;border:1px solid #d6e0f0;border-left:5px solid var(--pc,#1565c0);border-radius:12px;background:#fff;padding:14px 16px;margin:10px 0 14px;max-width:760px;color:#0b2447}.pc-kit{width:74px;height:60px}.pc h3{margin:0;font-size:1.15rem}.pc-sub{margin:2px 0 8px;color:#33476b;font-size:.92rem}.pc-flag{display:inline-block;margin-right:6px;vertical-align:-3px}.pc-flagsvg{width:22px;height:16px;border:1px solid #d6e0f0;display:block}.pc dl{display:grid;grid-template-columns:max-content 1fr;gap:3px 12px;margin:0;font-size:.9rem}.pc dt{color:#0e8a4f;font-weight:700}.pc dd{margin:0}.pc ol{margin:6px 0 0;padding-left:18px;font-size:.88rem}.pc-f{font-size:.75rem;color:#55678a;margin:8px 0 0}.pc a{color:#1565c0;font-weight:700}.pc a:focus-visible{outline:3px solid #0e8a4f;outline-offset:2px}.kp-links{margin:4px 0 12px;padding-left:18px}.kp-links li{margin:3px 0}.kp-dir{columns:3 200px;padding:0;list-style:none;font-size:.92rem}.kp-dir li{break-inside:avoid;margin:2px 0}.kp-dir b.lt{display:block;color:#0e8a4f;margin-top:6px}@media(max-width:560px){.pc{grid-template-columns:1fr}.pc-kit{width:56px;height:46px}}</style>`;
const tenure = (d) => { const m = String(d || "").match(/^(\d{4})-(\d{2})/); if (!m) return ""; const now = new Date(), mo = (now.getFullYear() - +m[1]) * 12 + now.getMonth() + 1 - +m[2]; return mo < 1 ? "" : mo < 12 ? `${mo} month${mo > 1 ? "s" : ""}` : `${Math.floor(mo / 12)} yr ${mo % 12} mo`; };
const fmProfile = (d) => { const m = (d && d.prof) || {}, L = (k) => String(m[k] || "").split("|").map((x) => x.trim()).filter(Boolean), out = {};
  for (const k of ["nat", "nationality", "club", "role", "position", "since", "born", "start", "stats", "sources", "asof"]) if (m["profile_" + k]) out[k] = m["profile_" + k];
  for (const k of ["career", "honours", "highlights"]) if (m["profile_" + k]) out[k] = L("profile_" + k);
  if (m.kit_primary && m.kit_source) out.kit = { primary: m.kit_primary, secondary: m.kit_secondary || "", pattern: m.kit_pattern || "plain", note: "Kit colours: " + m.kit_source };
  return Object.keys(out).length ? out : null; };
const personCard = (n, field, d, l) => {
  const E = ((ENT[field] || {})[n] || {}).profile || {}, P = { ...E, ...(fmProfile(d) || {}) };
  const facts = [["Nationality", P.nationality], [field === "managers" ? "Role in archived profile" : "Club in archived profile", field === "managers" ? [P.role, P.club].filter(Boolean).join(", ") : P.club], ["Position", field === "managers" ? "" : P.position]].filter((x) => x[1]);
  const nums = [...new Set([...(P.honours || []), ...(P.highlights || [])])].slice(0, 3), career = P.career || [];
  const tac = field === "managers" ? (l || []).find((a) => /tactic|philosophy|record/i.test(a.slug)) : null;
  return `<div class="bts"><p class="bts-k">Beyond the Score</p>${nums.length || P.stats || facts.length ? `<h3>${field === "managers" ? "Managerial Record" : "Performance in Numbers"}</h3>${facts.length ? `<table class="bts-t">${facts.map(([k, v]) => `<tr><th scope="row">${esc(k)}</th><td>${esc(v)}</td></tr>`).join("")}${P.stats ? `<tr><th scope="row">Season</th><td>${esc(P.stats)}</td></tr>` : ""}</table>` : ""}${nums.length ? `<ul class="bts-n">${nums.map((v) => `<li>${esc(v)}</li>`).join("")}</ul>` : ""}` : ""}${career.length ? `<h3>${field === "managers" ? "Coaching Career Timeline" : "Career Timeline"}</h3><ol class="bts-tl">${career.map((v) => `<li>${esc(v)}</li>`).join("")}</ol>` : ""}${tac ? `<h3>Tactical Identity</h3><p>${esc(tac.desc)}</p>` : ""}${P.asof ? `<small>Profile information as of ${esc(P.asof)}</small>` : ""}</div>`;
};
// Individual profile identity. Club colours are common club identity colours and must be checked by the editor; front matter kit_primary/kit_secondary overrides them.
// Club colours: general knowledge of club identity colours, NOT independently verified and NOT current-season kit colours. Editors can override per article with kit_primary/kit_secondary (hex) or card_color. Unknown clubs get the site green.
const CLUB_COL = { "new england revolution": ["#0a2240", "#c8102e"], "vancouver whitecaps": ["#00245d", "#9dc2ea"], "barcelona": ["#a50044", "#004d98"], "ac milan": ["#c8102e", "#111111"], "slavia prague": ["#c8102e", "#6b7a72"], "como": ["#1d4a9b", "#6b7a72"], "fc porto": ["#0b3a8f", "#6b7a72"] };
const PEOPLE_HEAD = { "Marko Mitrović": "How Did Marko Mitrović End New England's 12-Year Wait?", "Jack Harrison": "Jack Harrison's Two Assists That Sent New England to the MLS Cup Final", "Raphinha": "Raphinha's 21 La Liga Goals in 15 Games: How Important Is He to Barcelona?", "Brian White": "Brian White's Playoff Run: A West Final Brace and Vancouver in MLS Cup", "David Jurásek": "David Jurásek's Two Goals and an Assist in Slavia's 5-3 Win at Bayern", "Jesper Sørensen": "Jesper Sørensen's Record-Breaking Vancouver Rise", "Rúben Amorim": "What Defines Rúben Amorim's Tactics at AC Milan?", "Cesc Fàbregas": "Cesc Fàbregas at Como: From Serie B to the Champions League", "Francesco Farioli": "Francesco Farioli's Porto: From Ajax Collapse to a First Win Over Liverpool" };
const personCol = (n, field, d) => { const E = ((ENT[field] || {})[n] || {}).profile || {}, P = { ...E, ...(fmProfile(d) || {}) }, m = (d && d.prof) || {};
  if (/^#[0-9a-f]{6}$/i.test(m.kit_primary || "")) return [m.kit_primary, /^#[0-9a-f]{6}$/i.test(m.kit_secondary || "") ? m.kit_secondary : m.kit_primary];
  if (/^#[0-9a-f]{6}$/i.test(m.card_color || "")) return [m.card_color, CLUB_COL[String(P.club || "").toLowerCase()] ? CLUB_COL[String(P.club || "").toLowerCase()][1] : "#f5d34e"];
  return CLUB_COL[String(P.club || "").toLowerCase()] || ["#0b6b3f", "#f5d34e"]; };
const EDIT_COVER = { "Raphinha": ["/images/raphinha-editorial-cover-v2.jpg", "AI-generated illustration of a match ball in a floodlit stadium, not a match photograph"], "Jack Harrison": ["/images/jack-harrison-editorial-cover.jpg", "AI-generated illustration of a ball at a corner arc on navy and green turf, not a match photograph"], "Cesc Fàbregas": ["/images/cesc-fabregas-editorial-cover-v2.jpg", "AI-generated illustration of a lakeside stadium at dusk, not a match photograph"], "Marko Mitrović": ["/images/marko-mitrovic-editorial-cover-v2.jpg", "AI-generated illustration of a coach's bench and clipboard at night, not a match photograph"] };
const coverFor = (n, d) => { const e = EDIT_COVER[n]; if (!e) return d.cover; if (imgState(e[0]) !== "ok") { warn.push(`Editorial cover for ${n}: ${e[0]} was not found in static/images/ (${imgState(e[0])}). The article picture is used instead.`); return d.cover; } return { src: e[0], alt: e[1] }; };
const peopleSlides = (names, field, cardsFor) => [...names.filter((n) => PEOPLE_HEAD[n]), ...names.filter((n) => !PEOPLE_HEAD[n])].slice(0, 5).map((n) => { const d = cardsFor(n)[0], about = ((ENT[field] || {})[n] || {}).about || d.desc; return { img: coverFor(n, d).src, alt: coverFor(n, d).alt, tag: field === "managers" ? "Manager" : "Player", title: PEOPLE_HEAD[n] || n + ": " + d.title, text: about, href: "#" + fold(n), btn: "Read profile" }; });
for (const h of hubDefs) {
  const url = "/topics/" + h.slug + "/", list = arts.filter(a=>a.primary[h.field].length);
  const names = [...new Set(list.flatMap(a=>a.primary[h.field]))];
  const cardsFor = n=>list.filter(a=>a.primary[h.field].includes(n)).sort((a,b)=>b.ts-a.ts);
  names.sort((a,b)=>cardsFor(b)[0].ts-cardsFor(a)[0].ts);
  const story = (a, lead, pre = "") => `<li class="kp-story${lead ? " lead" : ""}"><a href="/articles/${a.slug}/"><img src="${esc(a.cover.src)}" alt="" width="320" height="180" loading="lazy"><span>${pre}${esc(a.title)}</span></a></li>`;
  const directory = names.map(n => {
    const l=cardsFor(n), d=l[0], focused=l.filter(a=>primaryLane(a)===h.field);
    const clubs=[...new Set(l.flatMap(clubMatches))].filter(t=>teamByName.has(t));
    const P={...(((ENT[h.field]||{})[n]||{}).profile||{}),...(fmProfile(d)||{})};
    const label=(clubs.length ? clubs.map(t=>'<a href="/teams/'+teamByName.get(t).slug+'/">'+esc(t)+'</a>').join(" · ") : "");
    return `<section class="kp-person-card" id="${fold(n)}">${slug(n)!==fold(n)?`<span id="${slug(n)}"></span>`:""}<h2>${esc(n)}</h2>${label?`<p class="kp-person-team">${label}</p>`:""}<ul class="kp-compact-links">${focused.slice(0,3).map((a,k)=>story(a,k===0)).join("")}${!focused.length?story(d,true,"Related match coverage: "):""}</ul>${P.asof?`<details class="kp-profile"><summary>Archived profile · ${esc(P.asof)}</summary>${personCard(n,h.field,d,l)}</details>`:""}${focused.length > 3?`<details><summary>More stories (${focused.length-3})</summary><ul class="kp-compact-links">${focused.slice(3).map(a=>story(a)).join("")}</ul></details>`:""}</section>`;
  }).join("");
  write("topics/"+h.slug,page({title:h.title,desc:h.desc,url,ld:collLd(h.name,url,list),body:`<div class="w people-editorial"><header class="people-intro"><h1>${esc(h.h1)}</h1><p>${esc(h.intro)}</p><p><a href="/teams/">Browse by team</a></p></header><div class="kp-people-grid">${directory}</div></div>`}));

}
// Team directory and curated club hubs. Existing articles retain one canonical URL.
write("teams", page({title:"Football teams | "+NAME, desc:"Browse team match reports, previews and football analysis.", url:"/teams/", ld:collLd("Football teams","/teams/",[]), body:pagehead("Football teams","Browse coverage by club.")+`<div class="w kp-team-grid">${teamHubs.map(t=>`<article class="kp-person-card"><h2><a href="/teams/${t.slug}/">${esc(t.name)}</a></h2><p>${esc(ENT.teams[t.name].league||"Football")} · ${t.list.length} stories</p><a href="/articles/${t.list[0].slug}/">${esc(t.list[0].title)}</a></article>`).join("")}</div>`}));
for (const t of teamHubs) {
  const url="/teams/"+t.slug+"/", comp=KP_COMP[slug(ENT.teams[t.name].league||"")], club=KP_CLUB[t.name];
  const groups=[["Latest analysis","analysis"],["Match reports","report"],["Match previews","preview"],["Managers","managers"],["Players","players"],["Guides","guide"],["News","news"],["Weekly roundups","weekly"]];
  const sections=groups.map(([label,k])=>{const l=t.list.filter(a=>primaryLane(a)===k);return l.length?`<section class="sec"><h2 class="sh">${label}</h2><div class="cards">${l.map(card).join("")}</div></section>`:""}).join("");
  write("teams/"+t.slug,page({title:t.name+" Football News | Pitchside Notes",desc:"Explore "+t.name+" match reports, previews and analysis from Pitchside Notes.",url,ld:collLd(t.name,url,t.list),body:pagehead(t.name,"Team coverage and related stories")+ `<div class="w"><section class="kp-fixtures"><div><h2>Scores & fixtures</h2><p>On KickPulse Live</p></div><div class="kp-fixture-links">${club?`<a href="${KP}${club}">${esc(t.name)} live scores</a>`:""}${comp&&comp.schedule?`<a href="${KP}${comp.schedule}">${esc(comp.name)} fixtures</a>`:""}<a href="${KP}${KP_GENERAL}">Today's matches</a></div></section>${sections}</div>`}));
}
// SEO UPDATE: archive with pages (50 links per page). Every article in every language, newest first, grouped by month.
{ const PER = 50, all = allArts.slice(), n = Math.max(1, Math.ceil(all.length / PER));
  for (let p = 1; p <= n; p++) {
    const part = all.slice((p - 1) * PER, p * PER), groups = []; part.forEach((a) => { const k = a.date ? a.date.slice(0, 7) : "-"; const g = groups[groups.length - 1]; if (g && g.k === k) g.l.push(a); else groups.push({ k, l: [a] }); });
    const ml = (k) => (k === "-" ? "No date" : MONTHS.en[+k.slice(5, 7) - 1] + " " + k.slice(0, 4)), url = p === 1 ? "/archive/" : `/archive/page/${p}/`;
    const pager = n > 1 ? `<nav class="pager" aria-label="Archive pages">${p > 1 ? `<a href="${p === 2 ? "/archive/" : `/archive/page/${p - 1}/`}">&larr; Newer</a>` : "<span></span>"}<span>Page ${p} of ${n}</span>${p < n ? `<a href="/archive/page/${p + 1}/">Older &rarr;</a>` : "<span></span>"}</nav>` : "";
    write(url.slice(1, -1), page({ title: `Archive${p > 1 ? " (page " + p + ")" : ""} | ${NAME}`, desc: `Every ${NAME} article by month, in English, French and Urdu${p > 1 ? ", page " + p : ""}.`, url, ld: collLd("Archive", url, part), body: lay(`<article class="post panel"><h1>Archive${p > 1 ? " – page " + p : ""}</h1><div class="body">${groups.map((g) => `<h2>${ml(g.k)}</h2><ul>${g.l.map((a) => `<li><a href="/articles/${a.slug}/"${a.lang !== "en" ? ` lang="${a.lang}"${RTL[a.lang] ? ' dir="rtl"' : ""}` : ""}>${esc(a.title)}</a> <small>${a.lang !== "en" ? T(a.lang).name + " · " : ""}${esc(fmtWhen(a.when, "en"))}</small></li>`).join("")}</ul>`).join("")}${pager}</div></article>`) }));
  } }
// Articles
// French section (/fr/): always built, newest first. Urdu section (/ur/): same idea, right-to-left.
if (frArts.length) write("fr", page({ lang: "fr", title: `Articles en français | ${NAME}`, desc: `Les articles de ${NAME} en français : aperçus de matchs, compositions probables, actualité MLS et analyses.`, url: "/fr/", ld: collLd("Articles en français", "/fr/", frArts), body: frArts.length ? listPage("Articles en français", frArts) : pagehead("Articles en français", "Bientôt disponible.") }));
write("es", page({ lang: "es", title: `Artículos en español | ${NAME}`, desc: "Pitchside Notes en español: previas de partidos de la MLS, noticias de equipo, alineaciones probables y análisis de fútbol.", url: "/es/", ld: esArts.length ? collLd("Artículos en español", "/es/", esArts) : undefined,
  body: pagehead("Artículos en español", "Previas de la MLS y noticias de fútbol, en español") + `<div class="w">${esArts.length ? `<div class="cards">${esArts.map(card).join("")}</div>` : `<section class="box soon"><h2>Muy pronto</h2><p>Nuestros artículos en español se publicarán aquí muy pronto. Mientras tanto, puedes leer nuestros <a href="/articles/" lang="en">English articles</a> o consultar los <a href="${KP}/mls-live-scores/" rel="noopener">resultados en directo de la MLS</a>.</p></section>`}</div>` }));
write("ur", page({ lang: "ur", title: `اردو مضامین | ${NAME}`, desc: "Pitchside Notes اردو میں: MLS میچ پریویوز، ٹیم نیوز، متوقع لائن اپس اور فٹ بال کی خبریں، آسان اردو میں۔", url: "/ur/", ld: urArts.length ? collLd("اردو مضامین", "/ur/", urArts) : undefined,
  body: pagehead("اردو مضامین", "MLS اور فٹ بال کی خبریں، آسان اردو میں") + `<div class="w">${urArts.length ? `<div class="cards">${urArts.map(card).join("")}</div>` : `<section class="box soon"><h2>جلد آ رہا ہے</h2><p>ہمارے اردو مضامین بہت جلد یہاں شائع ہوں گے۔ تب تک آپ ہمارے <a href="/articles/" lang="en" dir="ltr">English articles</a> پڑھ سکتے ہیں یا <a href="${KP}/mls-live-scores/" rel="noopener">MLS لائیو اسکور</a> دیکھ سکتے ہیں۔</p><p lang="en" dir="ltr" class="soon-en">Urdu articles are coming soon.</p></section>`}</div>` }));
const SH = { x: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M17.8 3h3.1l-6.8 7.8 8 10.2h-6.3l-4.9-6.4L5.3 21H2.2l7.3-8.3L1.8 3h6.4l4.4 5.9L17.8 3zm-1.1 16.2h1.7L7.4 4.7H5.6l11.1 14.5z"/></svg>', fb: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M13.5 21v-7.5H16l.4-3h-2.9V8.6c0-.9.3-1.5 1.5-1.5h1.6V4.4c-.3 0-1.2-.1-2.3-.1-2.3 0-3.8 1.4-3.8 3.9v2.3H8v3h2.5V21h3z"/></svg>', wa: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2c-1.5 0-3-.4-4.3-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.3-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2c0 1.3.9 2.5 1 2.7.1.2 1.8 2.8 4.4 3.9 1.6.7 2.3.8 3.1.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.7-.4z"/></svg>', li: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M6.9 8.7H3.6V20h3.3V8.7zM5.2 3.5a1.9 1.9 0 1 0 0 3.8 1.9 1.9 0 0 0 0-3.8zM20.4 13.5c0-3-1.6-4.9-4.2-4.9-1.4 0-2.4.8-2.8 1.5V8.7h-3.2V20h3.3v-5.6c0-1.5.3-2.9 2.1-2.9s1.8 1.7 1.8 3V20h3.3v-6.5h-.3z"/></svg>', ln: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1"/></svg>' };
const articleShorts = (a) => { const l = SHORTS.filter((s) => shortSlugs(s).includes(a.slug)); return l.length ? `<section class="art-shorts" aria-label="Shorts"><h2>Watch the Shorts</h2><ul>${l.map((s) => hpShortCard(s, true)).join("")}</ul></section>` : ""; };
const shareHtml = (a) => { const L = T(a.lang), u = encodeURIComponent(`${SITE}/articles/${a.slug}/`), t = encodeURIComponent(a.title);
  return `<div class="share"><b>${L.share}</b><div class="share-b"><a class="sh-x" href="https://twitter.com/intent/tweet?url=${u}&amp;text=${t}" rel="noopener nofollow" target="_blank" aria-label="Share on X">${SH.x}<span>X</span></a><a class="sh-fb" href="https://www.facebook.com/sharer/sharer.php?u=${u}" rel="noopener nofollow" target="_blank" aria-label="Share on Facebook">${SH.fb}<span>Facebook</span></a><a class="sh-wa" href="https://wa.me/?text=${t}%20${u}" rel="noopener nofollow" target="_blank" aria-label="Share on WhatsApp">${SH.wa}<span>WhatsApp</span></a><a class="sh-li" href="https://www.linkedin.com/sharing/share-offsite/?url=${u}" rel="noopener nofollow" target="_blank" aria-label="Share on LinkedIn">${SH.li}<span>LinkedIn</span></a><button class="sh-cp" type="button" data-u="${SITE}/articles/${a.slug}/" data-ok="${esc(L.copied)}">${SH.ln}<span>${L.copy}</span></button></div></div><script>(function(){var b=document.querySelector(".sh-cp");if(!b)return;b.onclick=function(){var u=b.getAttribute("data-u"),s=b.querySelector("span"),o=s.textContent;(navigator.clipboard?navigator.clipboard.writeText(u):Promise.reject()).then(function(){s.textContent=b.getAttribute("data-ok");setTimeout(function(){s.textContent=o},2000)}).catch(function(){prompt("",u)})}})()</script>`; };
const RSTOP = new Set(["preview", "prediction", "match", "report", "guide", "today", "2026", "2027", "live", "score", "scores", "time", "with", "from", "after", "what", "lineups", "team", "news", "urdu", "conference", "semifinal", "playoff", "playoffs"]);
// Labels for the extra boxes on article pages, per language.
const XL = {
  en: { live: "Scores, fixtures and tables", liveP: "Follow it on our sister site KickPulse:", moreComp: (c) => `More ${c} coverage`, allComp: (c) => `All ${c} articles`, about: "More about", latestRep: "Latest match reports" },
  fr: { live: "Scores, calendrier et classement", liveP: "À suivre sur notre site partenaire KickPulse (en anglais) :", moreComp: (c) => `Plus sur ${c}`, allComp: (c) => `Tous les articles ${c} (en anglais)`, about: "En savoir plus :", latestRep: "Derniers comptes rendus" },
  es: { live: "Resultados, calendario y clasificación", liveP: "Síguelo en nuestra web hermana KickPulse (en inglés):", moreComp: (c) => `Más sobre ${c}`, allComp: (c) => `Todos los artículos de ${c} (en inglés)`, about: "Más sobre", latestRep: "Últimas crónicas" },
  ur: { live: "لائیو اسکور، شیڈول اور ٹیبل", liveP: "ہماری ساتھی ویب سائٹ KickPulse پر دیکھیں (انگریزی):", moreComp: (c) => `${c} پر مزید`, allComp: (c) => `${c} کے تمام مضامین (انگریزی)`, about: "مزید:", latestRep: "تازہ میچ رپورٹس" },
};
const shared = (a, x, k) => a.entities[k].filter((v) => x.entities[k].includes(v)).length;
// Related articles: shared players/managers count most, then shared clubs, then the same competition, same content type, a few
// shared words in the address, and closeness in time. An article must share at least a competition, a club or a person to be shown.
const relScore = (a, x) => { const p = shared(a, x, "players") + shared(a, x, "managers"), t = shared(a, x, "teams"), c = a.comp && x.comp === a.comp ? 1 : a.comps.some((y) => x.comps.includes(y)) ? 0.6 : 0;
  // Transfer News boost: two transfer articles should be able to relate to each other even with no shared
  // competition/team/player tag (a transfer story is often about a move BETWEEN two clubs/competitions, so a
  // shared-entity match is not reliable). This never changes scoring for any other category.
  const sameCat = a.cat === "Transfer News" && x.cat === "Transfer News";
  if (!p && !t && !c && !sameCat) return 0; const kw = (y) => new Set(y.slug.split("-").filter((w) => w.length > 3 && !RSTOP.has(w))), mine = kw(a), words = Math.min(3, [...kw(x)].filter((w) => mine.has(w)).length);
  const days = Math.abs(a.ts - x.ts) / 864e5; return 40 * p + 25 * Math.min(t, 3) + 20 * c + (sameCat ? 22 : 0) + (x.type === a.type ? 4 : 0) + (a.type === "preview" && x.type === "report" ? 6 : 0) + 3 * words + Math.max(0, 8 - days / 4); };
for (const a of allArts) {
  const pool = poolOf(a.lang), L = T(a.lang), X = XL[a.lang] || XL.en, url = `/articles/${a.slug}/`;
  const linked = new Set([...a.html.matchAll(/href="(?:https:\/\/kickpulse-final\.vercel\.app)?\/articles\/([^"/#?]+)\/?(?:[?#][^"]*)?"/g)].map(m => m[1]));
  let rel = pool.filter((x) => x !== a && !a.alts.includes(x) && !linked.has(x.slug)).map((x) => [relScore(a, x), x]).filter((p) => p[0] >= 20).sort((p, q) => q[0] - p[0] || q[1].ts - p[1].ts).slice(0, 3).map((p) => p[1]);

  const hub = hubOf(a.comp);
  // breadcrumb: Home > Competition hub (or topic) > this article. Translations: Home > language section > this article.
  const crumbs = a.lang === "en" ? [[L.home, "/"], hub ? [hub.name, `/competition/${hub.slug}/`] : [a.cat, catHref(a)], [a.title, url]] : [[L.home, "/"], [L.name, `/${a.lang}/`], [a.title, url]];
  const bc = `<nav class="crumbs" aria-label="Breadcrumb"><ol>${crumbs.map((c, i) => i < crumbs.length - 1 ? `<li><a href="${c[1]}">${esc(c[0])}</a></li>` : `<li aria-current="page">${esc(c[0])}</li>`).join("")}</ol></nav>`;
  const toc = a.toc.length >= 3 ? `<nav class="toc" aria-label="${L.toc}"><b>${L.toc}</b><ol>${a.toc.map((x) => `<li><a href="#${x.id}">${esc(x.text)}</a></li>`).join("")}</ol></nav>` : "";
  const swAlts = a.alts.filter((b) => !isRedirected(`/articles/${b.slug}/`));
  const sw = swAlts.length ? `<p class="langsw">${swAlts.map((b) => `<a href="/articles/${b.slug}/" hreflang="${b.lang}" lang="${b.lang}"${RTL[b.lang] ? ' dir="rtl"' : ""}>${T(b.lang).sw}</a>`).join("")}</p>` : "";
  const k = kpFor(a), dirA = (l) => (a.lang === "ur" ? ' dir="ltr"' : "");
  const cta = `<b>${X.live}</b><p>${X.liveP}</p><p class="kpmore">${k.slice(0,1).map((l) => `<a href="${KP}${l[0]}" rel="noopener" lang="en"${dirA(l)}>${esc(l[1])}</a>`).join("")}</p>`;
  // Contextual links under the article: the competition hub, and the player/manager sections this article belongs to.
  const people = ["players", "managers"].flatMap((f) => a.entities[f].filter((n) => entCount(f, n) >= 1).map((n) => [f, n]));
  const topicLinks = [teamLinks(a), hub ? `<a href="/competition/${hub.slug}/">${esc(X.allComp(hub.name))}</a>` : "", (a.cat === "Transfer News" && a.lang === "en") ? `<a href="/category/transfer-news/">All transfer news</a>` : "", ...people.filter(([f,n]) => a.primary[f].includes(n)).slice(0, 1).map(([f, n]) => `<a href="/topics/${f}/#${fold(n)}">${esc(X.about)} ${esc(n)}</a>`)].filter(Boolean).join("");
  const moreComp = [];
  const moreHtml = moreComp.length ? `<section class="sec morecomp"><h2 class="sh">${esc(X.moreComp(hub.name))}</h2><ul class="also">${moreComp.map((x) => `<li><a href="/articles/${x.slug}/">${esc(x.title)}</a> <small>${esc(TYPE_LABEL[x.type] || "")} · ${esc(fmtWhen(x.when, "en"))}</small></li>`).join("")}</ul><p><a href="/competition/${hub.slug}/">${esc(X.allComp(hub.name))} &rarr;</a></p></section>` : "";
  const body = lay(`<article class="post panel">${bc}${kick(a)}<h1>${esc(a.title)}</h1>${a.desc ? `<p class="dek">${esc(a.desc)}</p>` : ""}${byline(a)}${sw}${a.image ? `<figure class="cover"><img src="${esc(a.image)}" alt="${esc(a.imageAlt)}" fetchpriority="high"${dims(a.image, ' width="1600" height="900"')}></figure>` : ""}${toc}${""}<div class="body">${fixtureTable(a)}${a.html}</div>${weeklyArts.includes(a) ? `<p class="topic-links kpmore"><a href="/weekly-football/">All weekly football roundups</a>${weeklyArts.filter(x => x !== a).slice(0,2).map(x => `<a href="/articles/${x.slug}/">${esc(x.title)}</a>`).join("")}</p>` : ""}${topicLinks ? `<p class="topic-links kpmore">${topicLinks}</p>` : ""}<aside class="cta">${cta}</aside>${articleShorts(a)}${shareHtml(a)}<p class="back"><a href="${L.backUrl}">${RTL[a.lang] ? "&rarr;" : "&larr;"} ${L.back}</a></p></article>${rel.length ? `<section class="sec"><h2 class="sh">${L.more}</h2><div class="cards">${rel.map(card).join("")}</div></section>` : ""}${moreHtml}`, { ex: a.slug });
  a.relCount = rel.length; a.relSlugs = rel.map((x) => x.slug);
  // Schema: NewsArticle + BreadcrumbList (+ FAQPage when the article has a FAQ section)
  const imgs = [a.image, ...[...a.html.matchAll(/<img src="([^"]+)"/g)].map((m) => m[1])].filter(Boolean).filter((x, i, l) => l.indexOf(x) === i).slice(0, 6).map((x) => (isUrl(x) ? x : SITE + x));
  const graph = [
    { "@type": "NewsArticle", "@id": SITE + url + "#article", inLanguage: a.lang, headline: a.title.slice(0, 110), description: a.desc, ...(a.when ? { datePublished: a.when.iso, dateModified: (a.upd || a.when).iso } : {}), ...(imgs.length ? { image: imgs } : {}), author: { "@type": "Person", "@id": SITE + AUTHOR_URL + "#person", name: a.author, url: SITE + AUTHOR_URL, image: SITE + AUTHOR_IMAGE }, publisher: { "@id": SITE + "/#organization" }, mainEntityOfPage: { "@type": "WebPage", "@id": SITE + url }, articleSection: a.comp || a.cat, ...((a.entities.players.length + a.entities.managers.length + a.entities.teams.length) ? { about: [...a.entities.players.map((n) => ({ "@type": "Person", name: n })), ...a.entities.managers.map((n) => ({ "@type": "Person", name: n })), ...a.entities.teams.slice(0, 6).map((n) => ({ "@type": "SportsTeam", name: n }))] } : {}), isAccessibleForFree: true, wordCount: a.words },
    ORG_LD,
    { "@type": "BreadcrumbList", itemListElement: crumbs.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c[0], item: SITE + c[1] })) },
  ];
  // Daily preview: one SportsEvent per listed match that has a venue (Google requires a location).
  (a.matches || []).filter((m) => m.venue).forEach((m, i) => graph.push({ "@type": "SportsEvent", "@id": SITE + url + "#match-" + (i + 1), name: `${m.home} vs ${m.away}`, startDate: m.start, sport: "Soccer", eventStatus: "https://schema.org/EventScheduled", location: { "@type": "Place", name: m.venue }, homeTeam: { "@type": "SportsTeam", name: m.home }, awayTeam: { "@type": "SportsTeam", name: m.away } }));
  // SEO UPDATE 2: SportsEvent schema, ONLY when the top block has home_team, away_team and kickoff (for example kickoff: 2026-11-22T05:30+05:00).
  if (a.ev.home && a.ev.away && a.ev.start) { const ks = new Date(a.ev.start); if (isNaN(ks)) warn.push(`${a.slug}: "kickoff:" must look like 2026-11-22T05:30+05:00, so no match schema was added.`); else graph.push({ "@type": "SportsEvent", "@id": SITE + url + "#match", name: `${a.ev.home} vs ${a.ev.away}`, startDate: a.ev.start, sport: "Soccer", eventStatus: "https://schema.org/EventScheduled", homeTeam: { "@type": "SportsTeam", name: a.ev.home }, awayTeam: { "@type": "SportsTeam", name: a.ev.away }, competitor: [{ "@type": "SportsTeam", name: a.ev.home }, { "@type": "SportsTeam", name: a.ev.away }], ...(a.ev.venue ? { location: { "@type": "Place", name: a.ev.venue } } : {}), ...(a.desc ? { description: a.desc } : {}), ...(imgs.length ? { image: imgs } : {}) }); }
  else if (a.ev.home || a.ev.away || a.ev.start) warn.push(`${a.slug}: for match schema add all three lines: home_team:, away_team: and kickoff:.`);
  if (a.faq.length) graph.push({ "@type": "FAQPage", mainEntity: a.faq.map((x) => ({ "@type": "Question", name: x.q, acceptedAnswer: { "@type": "Answer", text: x.a } })) });
  write("articles/" + a.slug, page({ lang: a.lang, alts: a.alts.map((b) => ({ lang: b.lang, url: `/articles/${b.slug}/` })), title: pageTitle(a), desc: a.desc, url, canonical: a.canonical || "", noindex: a.noindex, image: a.image, imageAlt: a.image ? a.imageAlt : "", type: "article", art: a.when ? { pub: a.when.iso, mod: (a.upd || a.when).iso, author: a.author, section: a.cat } : null, body,
    ld: { "@context": "https://schema.org", "@graph": graph } }));
}
// About, privacy
const plain = (h, inner) => lay(`<article class="post panel"><h1>${h}</h1><div class="body">${inner}</div></article>`);
const BUILT_PAGES = new Set();
if (!pageAt("/about/")) write("about", page({ title: `About ${NAME}`, desc: "Who writes " + NAME + " and how we cover Major League Soccer.", url: "/about/", body: plain(`About ${NAME}`, `<p>${NAME} publishes match previews, predicted lineups, team news and analysis for Major League Soccer and big international fixtures. Every article is written by us. Where we use facts from official club, league or federation announcements, we put them in our own words.</p><p>We are an independent fan site and are not affiliated with Major League Soccer, UEFA, any club, or any broadcaster. Predictions are opinions for entertainment only, and nothing here is betting advice.</p><p>Looking for scores instead of articles? Our sister site <a href="${KP}/" rel="noopener">KickPulse</a> has live football scores, including <a href="${KP}/mls-live-scores/" rel="noopener">MLS live scores today</a>.</p><p>Spotted a mistake? Tell us and we will correct it.</p>`) }));
if (!pageAt("/privacy-policy/")) write("privacy-policy", page({ title: `Privacy policy | ${NAME}`, desc: "How " + NAME + " handles visitor data.", url: "/privacy-policy/", body: plain("Privacy policy", `<p>${NAME} does not ask visitors for personal information. The site may use privacy-friendly analytics to count visits, and, if advertising is added later, Google AdSense may use cookies. Fonts are loaded from Google Fonts. We will update this page if any of this changes.</p><p>The live match box loads scores from ESPN's public feed in your browser.</p>`) }));
// SEO UPDATE: pages from the pages/ folder (About, Contact, Privacy policy, Editorial policy, Corrections ...)
for (const p of PAGES) {
  if (p.url === AUTHOR_URL) continue; // the author page is built below
  const alts = p.tr.split(",").map((x) => x.trim()).filter(Boolean).map((u) => pageAt(u.endsWith("/") ? u : u + "/")).filter(Boolean).map((q) => ({ lang: q.lang, url: q.url }));
  const upd = parseWhen(p.updated);
  write(p.url.slice(1, -1), page({ lang: p.lang, alts, title: p.seoTitle || `${p.title} | ${NAME}`, desc: p.desc, url: p.url, ld: { "@context": "https://schema.org", "@graph": [{ "@type": p.url === "/about/" ? "AboutPage" : p.url === "/contact/" ? "ContactPage" : "WebPage", "@id": SITE + p.url, name: p.title, url: SITE + p.url, inLanguage: p.lang, isPartOf: { "@id": SITE + "/#website" }, ...(upd ? { dateModified: upd.iso } : {}) }, ORG_LD] },
    body: lay(`<article class="post panel"${p.lang !== "en" ? ` lang="${p.lang}"` : ""}><h1>${esc(p.title)}</h1>${upd ? `<p class="dek"><small>${T(p.lang).upd} <time datetime="${upd.out}">${esc(fmtWhen(upd, p.lang))}</time></small></p>` : ""}<div class="body">${p.html}</div></article>`, { ex: p.url }) }));
}
// SEO UPDATE: author page, linked from every byline. The bio comes from pages/author.md (url: /author/sheeraz-khan/) when you add it.
{ const mine = allArts.filter((a) => a.author === AUTHOR_NAME), sa = ((authorInfo && authorInfo.sameAs) || "").split(",").map((x) => x.trim()).filter((x) => /^https:\/\//.test(x));
  const bio = authorInfo ? authorInfo.html : `<p>${esc(AUTHOR_NAME)} writes the articles on ${NAME}.</p>`;
  write(AUTHOR_URL.slice(1, -1), page({ title: `${AUTHOR_NAME}, author at ${NAME}`, desc: (authorInfo && authorInfo.desc) || `Articles by ${AUTHOR_NAME} on ${NAME}: football previews, match reports and analysis in English, French and Urdu.`, url: AUTHOR_URL,
    ld: { "@context": "https://schema.org", "@graph": [{ "@type": "ProfilePage", "@id": SITE + AUTHOR_URL, url: SITE + AUTHOR_URL, name: AUTHOR_NAME, mainEntity: { "@id": SITE + AUTHOR_URL + "#person" } }, { "@type": "Person", "@id": SITE + AUTHOR_URL + "#person", name: AUTHOR_NAME, url: SITE + AUTHOR_URL, image: SITE + AUTHOR_IMAGE, worksFor: { "@id": SITE + "/#organization" }, ...(sa.length ? { sameAs: sa } : {}) }, crumbLd([["Home", "/"], [AUTHOR_NAME, AUTHOR_URL]]), ORG_LD] },
    body: pagehead(AUTHOR_NAME, "Author") + `<div class="w"><section class="post panel"><div class="author-profile"><img src="${AUTHOR_IMAGE}" width="600" height="750" alt="${esc(AUTHOR_NAME)}, independent football writer and publisher" fetchpriority="high"><div><strong>${esc(AUTHOR_NAME)}</strong><p>Independent football writer and publisher</p><p>Pitchside Notes by KickPulse</p></div></div><div class="body">${bio}</div></section><section class="sec"><h2 class="sh">Articles by ${esc(AUTHOR_NAME)} (${mine.length})</h2><div class="cards">${mine.map(card).join("")}</div></section></div>` }));
}
// SEO UPDATE: 404 page (Vercel shows dist/404.html for any address that does not exist)
fs.writeFileSync(path.join(OUT, "404.html"), page({ title: `Page not found | ${NAME}`, desc: "This page does not exist. Find the latest football previews and reports on " + NAME + ".", url: "/404/", body: lay(`<article class="post panel"><h1>Page not found</h1><div class="body"><p>Sorry, this page does not exist or has moved.</p><p><a href="/">Go to the home page</a>, see <a href="/articles/">all articles</a> or the <a href="/archive/">archive</a>.</p><h2>Latest articles</h2><ul>${arts.slice(0, 6).map((a) => `<li><a href="/articles/${a.slug}/">${esc(a.title)}</a></li>`).join("")}</ul></div></article>`) }).replace('<link rel="canonical" href="' + SITE + '/404/">', '<meta name="robots" content="noindex">'));

// sitemap + robots
// SEO UPDATE: the sitemap is made from every page the build wrote, so no page is ever forgotten.
// Articles also list their other-language versions (hreflang), and <lastmod> is the real updated/published date.
const lm = (a) => { const w = a && (a.upd || a.when); return w ? (w.hasTime ? w.iso : w.day) : ""; };
const LASTMOD = { "/": lm(arts[0]), "/articles/": lm(arts[0]), "/archive/": lm(allArts[0]), "/fr/": lm(frArts[0]), "/es/": lm(esArts[0]), "/ur/": lm(urArts[0]), [AUTHOR_URL]: lm(allArts[0]) };
const newest = (list) => list.slice().sort((x, y) => ((y.upd || y.when || {}).ts || 0) - ((x.upd || x.when || {}).ts || 0))[0];
cats.forEach((c) => (LASTMOD[`/category/${c.slug}/`] = lm(newest(c.list)))); comps.forEach((c) => (LASTMOD[`/competition/${c.slug}/`] = lm(newest(c.list))));
hubDefs.forEach((h) => (LASTMOD[`/topics/${h.slug}/`] = lm(newest(arts.filter((a) => a.entities[h.field].length)))));
PAGES.forEach((p) => { const u = parseWhen(p.updated); if (u) LASTMOD[p.url] = u.hasTime ? u.iso : u.day; });
if (weeklyArts.length) LASTMOD["/weekly-football/"] = [lm(newest(weeklyArts)), "2026-12-13"].sort().pop();
if (dailyList.length) LASTMOD["/todays-matches/"] = lm(newest(dailyList));
const ALTS = {}; allArts.forEach((a) => { LASTMOD[`/articles/${a.slug}/`] = lm(a); if (a.alts.length) ALTS[`/articles/${a.slug}/`] = [{ lang: a.lang, url: `/articles/${a.slug}/` }, ...a.alts.map((b) => ({ lang: b.lang, url: `/articles/${b.slug}/` }))]; });
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name === "index.html" ? [path.join(d, e.name)] : []));
const urls = walk(OUT).map((f) => "/" + path.relative(OUT, path.dirname(f)).split(path.sep).join("/") + "/").map((u) => (u === "//" ? "/" : u)).filter((u) => !NOSITEMAP.has(u) && !isRedirected(u)).sort((a, b) => (a === "/" ? -1 : b === "/" ? 1 : a.localeCompare(b)));
const smAlt = (u) => { const l = (ALTS[u] || []).filter((x) => !isRedirected(x.url)); if (l.length < 2) return ""; const en = l.find((x) => x.lang === "en") || l[0]; return l.map((x) => `<xhtml:link rel="alternate" hreflang="${x.lang}" href="${SITE}${x.url}"/>`).join("") + `<xhtml:link rel="alternate" hreflang="x-default" href="${SITE}${en.url}"/>`; };
fs.writeFileSync(path.join(OUT, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.map((u) => `<url><loc>${SITE}${u}</loc>${LASTMOD[u] ? `<lastmod>${LASTMOD[u]}</lastmod>` : ""}${smAlt(u)}</url>`).join("\n")}\n</urlset>\n`);
if (!fs.existsSync(path.join(STATIC, "og-default.jpg"))) warn.push("static/og-default.jpg is missing: pages without their own picture have no share image.");
// robots.txt must point to the sitemap, whether it is the generated default or a custom static/robots.txt the
// site owner supplied. If a custom file exists but has no "Sitemap:" line (any case) for this sitemap, the line
// is appended rather than silently leaving the file incomplete -- "robots.txt must point to the sitemap" is a
// hard requirement, not something that can be skipped just because a custom file happens to already exist.
{ const robotsPath = path.join(OUT, "robots.txt"), sitemapUrl = `${SITE}/sitemap.xml`;
  if (!fs.existsSync(robotsPath)) fs.writeFileSync(robotsPath, `User-agent: *\nAllow: /\n\nSitemap: ${sitemapUrl}\n`);
  else { const cur = fs.readFileSync(robotsPath, "utf8"); if (!new RegExp("^Sitemap:\\s*" + esc_re(sitemapUrl) + "\\s*$", "im").test(cur)) fs.writeFileSync(robotsPath, cur.replace(/\s*$/, "") + `\n\nSitemap: ${sitemapUrl}\n`); } }
// SEO UPDATE 3 (Phase 3, P1): rss.xml / feed.xml, built from the SAME English article list and dates already used for sitemap.xml above
// (the "arts" array, newest first). No separate data source, so the feed can never drift from the sitemap or invent a date.
{ const rfc822 = (w) => w ? new Date(w.ts).toUTCString() : "";
  const feedItems = arts.filter((a) => !isRedirected(`/articles/${a.slug}/`)).slice(0, 40);
  const rss = `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>${esc(NAME)}</title><link>${SITE}/</link><atom:link href="${SITE}/rss.xml" rel="self" type="application/rss+xml"/><description>${esc("Football match previews, match reports and analysis from " + NAME + ".")}</description><language>en-gb</language>${feedItems[0] ? `<lastBuildDate>${rfc822(feedItems[0].upd || feedItems[0].when)}</lastBuildDate>` : ""}\n${feedItems.map((a) => `<item><title>${esc(a.title)}</title><link>${SITE}/articles/${a.slug}/</link><guid isPermaLink="true">${SITE}/articles/${a.slug}/</guid>${a.when ? `<pubDate>${rfc822(a.when)}</pubDate>` : ""}<description>${esc(a.desc || "")}</description></item>`).join("\n")}\n</channel></rss>\n`;
  fs.writeFileSync(path.join(OUT, "rss.xml"), rss);
  fs.writeFileSync(path.join(OUT, "feed.xml"), rss); // same content under both common names; feed readers may probe either
}

// ---------- DISCOVERY GATE (Dec 2026): every published, indexable English article must be genuinely
// discoverable, not just technically buildable. Checked here, against the REAL generated dist/ output and the
// REAL sitemap.xml/robots.txt just written above -- not re-derived from article metadata, so this cannot pass
// while the actual output is wrong. Runs for every build; failures are collected with the exact article slug(s)
// named, then reported as hard build-stopping errors further down (independent of SEO_STRICT: a page Google
// cannot discover is not a "warning", so this gate cannot be silenced by that flag).
const discoveryErrors = [];
{
  const liveArts = arts.filter((a) => !isRedirected(`/articles/${a.slug}/`) && !a.noindex && !(a.canonical && a.canonical !== `/articles/${a.slug}/`));
  const smText = fs.readFileSync(path.join(OUT, "sitemap.xml"), "utf8");
  const smLocs = new Set([...smText.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].replace(SITE, "")));
  const robotsText = fs.readFileSync(path.join(OUT, "robots.txt"), "utf8");
  if (!new RegExp("^Sitemap:\\s*" + esc_re(SITE + "/sitemap.xml") + "\\s*$", "im").test(robotsText)) discoveryErrors.push("robots.txt does not point to " + SITE + "/sitemap.xml.");
  const rssText = fs.existsSync(path.join(OUT, "rss.xml")) ? fs.readFileSync(path.join(OUT, "rss.xml"), "utf8") : "";

  // Read the real generated homepage and category pages once, so "appears in the latest list / category page"
  // is checked against actual written HTML, the same way regression-test.js checks the rest of the site.
  const homeHtml = fs.existsSync(path.join(OUT, "index.html")) ? fs.readFileSync(path.join(OUT, "index.html"), "utf8") : "";
  const catHtmlCache = {};
  const catHtml = (slugName) => { if (catHtmlCache[slugName] !== undefined) return catHtmlCache[slugName]; const f = path.join(OUT, "category", slugName, "index.html"); return (catHtmlCache[slugName] = fs.existsSync(f) ? fs.readFileSync(f, "utf8") : ""); };
  const compHtmlCache = {};
  const compHtml = (slugName) => { if (compHtmlCache[slugName] !== undefined) return compHtmlCache[slugName]; const f = path.join(OUT, "competition", slugName, "index.html"); return (compHtmlCache[slugName] = fs.existsSync(f) ? fs.readFileSync(f, "utf8") : ""); };
  const artHtmlCache = {};
  const artHtml = (s) => { if (artHtmlCache[s] !== undefined) return artHtmlCache[s]; const f = path.join(OUT, "articles", s, "index.html"); return (artHtmlCache[s] = fs.existsSync(f) ? fs.readFileSync(f, "utf8") : ""); };
  const linksTo = (html, targetSlug) => html.includes(`/articles/${targetSlug}/`);

  for (const a of liveArts) {
    const url = `/articles/${a.slug}/`, problems = [];

    // 1) SITEMAP: must be present with the exact canonical URL used by the page itself.
    if (!smLocs.has(url)) problems.push("missing from sitemap.xml");

    // 2) NOT ORPHANED, part A: homepage latest-news list OR its category page (static HTML link), whichever the
    //    build actually used to surface it -- a brand-new article is on the homepage "Latest news" list for a
    //    while, then ages off it onto its category page; either counts as "appears in the latest list".
    const onHome = linksTo(homeHtml, a.slug);
    const onCat = linksTo(catHtml(slug(a.cat)), a.slug) || (hubOf(a.comp) && linksTo(compHtml(hubOf(a.comp).slug), a.slug));
    if (!onHome && !onCat) problems.push(`not linked from the homepage latest list or its category/competition page (/category/${slug(a.cat)}/)`);

    // 2) NOT ORPHANED, part B: at least 2 DIFFERENT existing articles link to it (checked on the real rendered
    //    article pages, not just the homepage/category grids -- a genuine content link from other stories).
    const inboundFrom = liveArts.filter((x) => x.slug !== a.slug && linksTo(artHtml(x.slug), a.slug));
    if (inboundFrom.length < 2) problems.push(`only ${inboundFrom.length} existing article(s) link to it (needs at least 2): ${inboundFrom.map((x) => x.slug).join(", ") || "none"}`);

    // 3) CONSISTENCY: self-canonical, no accidental noindex, present in rss.xml.
    const html = artHtml(a.slug);
    if (html) {
      const canonMatch = html.match(/<link rel="canonical" href="([^"]+)">/);
      if (!canonMatch || canonMatch[1] !== SITE + url) problems.push(`canonical is "${canonMatch ? canonMatch[1] : "missing"}", expected "${SITE + url}"`);
      if (/<meta name="robots" content="noindex/.test(html)) problems.push("page has an accidental noindex robots meta tag");
    } else problems.push("article HTML page was not found in dist/ (build did not write it)");
    if (!rssText.includes(SITE + url)) problems.push("missing from rss.xml");

    if (problems.length) discoveryErrors.push(`${a.slug}: ${problems.join("; ")}`);
  }
}

// articles.json: the KickPulse site reads this file to show the latest Pitchside Notes articles in its blue box.
fs.writeFileSync(path.join(OUT, "articles.json"), JSON.stringify({ updated: new Date().toISOString(), articles: arts.slice(0, 12).map((a) => ({ title: a.title, description: a.desc, date: a.date, category: a.cat, url: `${SITE}/articles/${a.slug}/`, image: a.image ? SITE + a.image : "" })) }));
// SEO UPDATE 2: llms.txt = a short plain-text guide for AI tools (ChatGPT, Gemini, Perplexity). Made automatically from your pages.
{ const pl = PAGES.filter((p) => p.url && !/^\/404/.test(p.url));
  fs.writeFileSync(path.join(OUT, "llms.txt"), `# ${NAME}\n\n> Football match previews, match reports and analysis written by ${AUTHOR || NAME}. Independent fan site, not connected to any league, club or broadcaster. Predictions are opinions, not betting advice.\n\n## About the site\n${pl.map((p) => `- [${p.title}](${SITE}${p.url}): ${p.desc || ""}`).join("\n")}\n- [All articles](${SITE}/archive/)\n- [Live scores (sister site KickPulse)](${KP}/)\n\n## Latest articles\n${allArts.slice(0, 40).map((a) => `- [${a.title}](${SITE}/articles/${a.slug}/) (${a.date}${a.lang !== "en" ? ", " + a.lang : ""}): ${a.desc}`).join("\n")}\n`); }
// SEO UPDATE: IndexNow key file (for Bing, Yandex and other IndexNow search engines). The key is in indexnow-key.txt. See README-SEO.md.
const INDEXNOW_KEY = readTxt("indexnow-key.txt");
if (/^[a-zA-Z0-9-]{8,128}$/.test(INDEXNOW_KEY)) fs.writeFileSync(path.join(OUT, INDEXNOW_KEY + ".txt"), INDEXNOW_KEY); else warn.push("indexnow-key.txt is missing or not valid, so the IndexNow key file was not created.");
// SEO UPDATE: final check of the finished pages (titles, descriptions, canonical, broken links, sitemap). See seo-check.js.
const seo = require("./seo-check.js")(OUT, SITE);
missingAssets.forEach((e) => seo.errors.push("Missing or mis-cased source image: " + e));
seo.warn.forEach((w) => warn.push("SEO check: " + w));
// REGRESSION TEST (December 2026): old addresses, hreflang pairs, canonicals, images, homepage order, KickPulse links. See regression-test.js.
try { const rt = require("./regression-test.js")(OUT, SITE, ROOT, { primary: allArts.map((a) => ({ slug: a.slug, lang: a.lang, primary: a.primary })), slug: fold, KP, allowedKP: new Set([KP_GENERAL, ...Object.values(KP_COMP).flatMap((c) => [c.live, c.schedule, c.table, ...(c.more || []).map((m) => m[0])]).filter(Boolean), ...Object.values(KP_CLUB), ...KP_OTHER]) });
  rt.errors.forEach((e) => seo.errors.push("REGRESSION: " + e)); rt.warn.forEach((w) => warn.push("Regression check: " + w)); console.log(rt.summary);
  if (process.env.PN_REPORT === "1") fs.writeFileSync(path.join(ROOT, "build-report.json"), JSON.stringify({ built: new Date().toISOString(), summary: rt.stats, articles: allArts.map((a) => ({ slug: a.slug, lang: a.lang, comp: a.comp, comps: a.comps, compSrc: a.compSrc, type: a.type, cat: a.cat, teams: a.entities.teams, players: a.entities.players, managers: a.entities.managers, primary: a.primary, related: a.relSlugs, alts: a.alts.map((b) => b.slug), date: a.dt })) }, null, 1));
} catch (e) { seo.errors.push("regression-test.js could not run: " + e.message); }
console.log("Built " + allArts.length + " articles (" + frArts.length + " in French, " + urArts.length + " in Urdu)");
{ const u = [...new Set(warn)]; warn.length = 0; warn.push(...u); }
if (seo.errors.length) { console.log("\n=== SEO ERRORS (" + seo.errors.length + ") ==="); seo.errors.forEach((e) => console.log(" ! " + e)); if (process.env.SEO_STRICT === "1") { console.log("SEO_STRICT=1 is set, so the build stops here."); process.exit(1); } }
if (warn.length) { console.log("\n=== CHECK THESE " + warn.length + " THINGS (the site still built) ==="); warn.forEach((w) => console.log(" - " + w)); }
else console.log("No problems found.");
// DISCOVERY GATE: this always stops the build (not just under SEO_STRICT=1). An article Google cannot discover
// -- missing from the sitemap, orphaned, wrong canonical, missing from the feed -- is a hard publishing defect,
// not a style warning, so it is never silently allowed through. Every failing article is named individually.
if (discoveryErrors.length) {
  console.log("\n=== DISCOVERY ERRORS (" + discoveryErrors.length + ") -- build failed ===");
  discoveryErrors.forEach((e) => console.log(" ! " + e));
  console.log("\nFix the article(s) named above (or their links/sitemap/robots.txt causes) and build again.");
  process.exit(1);
}
