// Pitchside Notes regression test. build.js runs it automatically after seo-check.js.
// It protects things that must never break: old (indexed) addresses, translation pairs (hreflang), canonicals, pictures,
// the homepage order, the sitemap and the links to KickPulse Live. Errors count as "SEO ERRORS" (and stop the build when SEO_STRICT=1).
// Add an address to tests/legacy-urls.txt (one per line) to protect it. Run alone after a build:  node regression-test.js
const fs = require("fs"), path = require("path");
module.exports = function regression(OUT, SITE, ROOT, opt) {
  opt = opt || {}; const errors = [], warn = [], stats = {};
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
  const files = walk(OUT), pages = {};
  files.filter((f) => f.endsWith("index.html")).forEach((f) => { let u = "/" + path.relative(OUT, path.dirname(f)).split(path.sep).join("/") + "/"; if (u === "//") u = "/"; pages[u] = fs.readFileSync(f, "utf8"); });
  const fileSet = new Set(files.map((f) => "/" + path.relative(OUT, f).split(path.sep).join("/")));
  let redirects = []; try { redirects = (JSON.parse(fs.readFileSync(path.join(ROOT, "vercel.json"), "utf8")).redirects || []).map((r) => r.source); } catch (e) { warn.push("vercel.json could not be read."); }
  const redirected = (u) => redirects.some((s) => { try { return new RegExp("^" + s.replace(/\{\/\}\?/g, "/?").replace(/:[a-z]+\(([^)]+)\)/gi, "($1)").replace(/:[a-z]+/gi, "[^/]+") + "$").test(u) || new RegExp("^" + s.replace(/\{\/\}\?/g, "/?").replace(/:[a-z]+\(([^)]+)\)/gi, "($1)").replace(/:[a-z]+/gi, "[^/]+") + "$").test(u.replace(/\/$/, "")); } catch (e) { return false; } });
  // 1. legacy addresses
  let legacy = []; try { legacy = fs.readFileSync(path.join(ROOT, "tests", "legacy-urls.txt"), "utf8").split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith("#")); } catch (e) { warn.push("tests/legacy-urls.txt is missing, so old addresses were not checked."); }
  const lost = legacy.filter((u) => !pages[u] && !redirected(u)); lost.forEach((u) => errors.push(`old address ${u} no longer exists and has no redirect.`));
  stats.legacyChecked = legacy.length; stats.legacyPreserved = legacy.length - lost.length; stats.legacyViaRedirect = legacy.filter((u) => !pages[u] && redirected(u)).length;
  // 1b. (SEO 2026-12) sitemap must not list redirected URLs, and every redirect destination must exist
  let rdefs = []; try { rdefs = JSON.parse(fs.readFileSync(path.join(ROOT, "vercel.json"), "utf8")).redirects || []; } catch (e) {}
  try { const sm = fs.readFileSync(path.join(OUT, "sitemap.xml"), "utf8"); [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].replace(SITE, "")).filter(redirected).forEach((u) => errors.push(`sitemap lists ${u}, which vercel.json redirects.`)); } catch (e) { warn.push("sitemap.xml could not be read."); }
  rdefs.forEach((r) => { const d = r.destination || ""; if (d.startsWith("/") && !/[:$]/.test(d) && !pages[d] && !redirected(d)) errors.push(`redirect ${r.source} points to ${d}, which does not exist.`); });
  // FIX (Dec 2026): the homepage redesign (v5) replaced <article class="c"> cards with hp-feature/hp-gcard/
  // hp-newsitem markup (see build.js). The old pattern matched 0 on the real homepage, so this check always
  // failed after the redesign even on a perfectly good build. It now counts any of the homepage's real article
  // containers (feature story, grid cards, or the "Latest news" list rows).
  if (pages["/"]) { const nc = (pages["/"].match(/class="hp-feature"|class="hp-gcard"|class="hp-newsitem"/g) || []).length; stats.homepageCards = nc; if (!nc) errors.push("homepage has no article cards."); }
  // 1c. (V3 Stage 01) every English article ABOUT a player/manager (name in its URL) needs a full hub section whose first card is a dedicated article.
  const P = (opt && opt.primary) || [];
  for (const [h, f] of [["/topics/players/", "players"], ["/topics/managers/", "managers"]]) { const pg = pages[h]; if (!pg || !P.length) continue;
    P.filter((a) => a.lang === "en").forEach((a) => (a.primary[f] || []).forEach((n) => { const i = pg.indexOf(`<section class="kp-person-card" id="${opt.slug(n)}">`);
      if (i < 0) { errors.push(`${h}: ${n} has a dedicated article (${a.slug}) but no section.`); return; }
      const first = (pg.slice(i).match(/href="\/articles\/([^/"]+)\//) || [])[1]; if (first && !P.some((x) => x.slug === first && (x.primary[f] || []).includes(n))) errors.push(`${h}: first card for ${n} is not a dedicated article.`); })); }
  // 2. canonical, hreflang, lang, dir
  const can = {}, hl = {}; let hlPairs = 0, consolidated = [];
  for (const [u, h] of Object.entries(pages)) {
    const c = (h.match(/<link rel="canonical" href="([^"]+)"/) || [])[1]; can[u] = c;
    if (c && c !== SITE + u) { const t = c.replace(SITE, ""); if (!pages[t]) errors.push(`${u}: canonical points to ${t}, which does not exist.`); else consolidated.push(u); }
    const lang = (h.match(/<html lang="([^"]+)"/) || [])[1];
    hl[u] = [...h.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)">/g)].map((m) => [m[1], m[2].replace(SITE, "")]);
    const self = hl[u].find((x) => x[1] === u); if (hl[u].length && (!self || self[0] !== lang)) errors.push(`${u}: hreflang does not include itself with its own language (${lang}).`);
    if (lang === "ur" && !/<html lang="ur" dir="rtl"/.test(h)) errors.push(`${u}: Urdu page without dir="rtl".`);
  }
  for (const [u, l] of Object.entries(hl)) for (const [lg, t] of l) { if (lg === "x-default" || t === u) continue; hlPairs++; if (!pages[t]) errors.push(`${u}: hreflang ${lg} points to ${t}, which does not exist.`); else if (!hl[t].some((x) => x[1] === u)) errors.push(`${u}: hreflang ${lg} -> ${t} is not returned (the other page does not link back).`); else if (can[t] !== SITE + t) errors.push(`${u}: hreflang target ${t} is not self-canonical.`); }
  stats.hreflangLinks = hlPairs; stats.consolidatedPages = consolidated;
  // 3. pictures and internal links
  let imgs = 0, badImg = 0, links = 0, badLinks = 0, kpLinks = 0, badKp = 0; const inbound = {};
  for (const [u, h] of Object.entries(pages)) {
    for (const m of h.matchAll(/<img\b[^>]*\bsrc="([^"]+)"/g)) { const s = m[1]; if (/^https?:/.test(s)) continue; imgs++; if (!fileSet.has(decodeURI(s))) { badImg++; errors.push(`${u}: picture ${s} is missing.`); } }
    const body = h.split("<main>")[1] || "";
    for (const m of h.matchAll(/href="([^"#?]*)(?:[#?][^"]*)?"/g)) { const raw = m[1]; const l = raw.startsWith(SITE + "/") ? raw.slice(SITE.length) : raw === SITE ? "/" : raw;
      if (l.startsWith("/") && !l.startsWith("//") && !l.startsWith("/_vercel/")) { links++; const ok = /\.[a-z0-9]{2,5}$/i.test(l) ? fileSet.has(decodeURI(l)) : !!pages[l] || redirected(l); if (!ok) { badLinks++; errors.push(`${u}: internal link ${l} is broken.`); } }
      if (opt.KP && l.startsWith(opt.KP)) { kpLinks++; const p = l.slice(opt.KP.length) || "/"; if (opt.allowedKP && !opt.allowedKP.has(p)) { badKp++; errors.push(`${u}: KickPulse link ${p} is not in the checked list.`); } } }
    for (const m of body.matchAll(/href="(\/articles\/[^"#?]+\/)"/g)) if (m[1] !== u) (inbound[m[1]] = inbound[m[1]] || new Set()).add(u);
  }
  stats.images = imgs; stats.missingImages = badImg; stats.internalLinks = links; stats.brokenInternalLinks = badLinks; stats.kickpulseLinks = kpLinks; stats.unverifiedKickpulseLinks = badKp;
  const artPages = Object.keys(pages).filter((u) => u.startsWith("/articles/") && u !== "/articles/");
  const orphans = artPages.filter((u) => !(inbound[u] && inbound[u].size)); orphans.forEach((u) => warn.push(`${u}: no other page links to it.`));
  stats.articlePages = artPages.length; stats.orphans = orphans.length;
  const inb = artPages.map((u) => (inbound[u] ? inbound[u].size : 0)).sort((a, b) => a - b); stats.inboundMin = inb[0]; stats.inboundMedian = inb[Math.floor(inb.length / 2)];
  // 4. homepage: English only, newest first.
  // FIX (Dec 2026): the homepage redesign (v5) renamed this section from "Latest articles" (<article class="c">
  // cards) to "Latest news" (<li class="hp-newsitem"> rows, see hpNewsListItem in build.js). The old selector
  // below matched nothing on the real homepage, so this check silently passed on an empty list every build.
  // It now reads the actual "Latest news" sidebar list that exists today.
  const home = pages["/"] || "", latest = (home.split('class="sh">Latest news</h2>')[1] || "");
  const cards = [...latest.matchAll(/<li class="hp-newsitem"([^>]*)>[\s\S]*?<time datetime="([^"]+)"/g)];
  if (cards.some((m) => /lang="(fr|es|ur)"/.test(m[1]))) errors.push("the homepage 'Latest news' list shows a translated article.");
  const ts = cards.map((m) => Date.parse(/T/.test(m[2]) ? m[2] : m[2] + "T00:00:00+05:00")); for (let i = 1; i < ts.length; i++) if (ts[i] > ts[i - 1]) { errors.push("the homepage 'Latest news' list is not newest first."); break; }
  stats.homepageCards = cards.length;
  // 5. sitemap
  const sm = fs.existsSync(path.join(OUT, "sitemap.xml")) ? fs.readFileSync(path.join(OUT, "sitemap.xml"), "utf8") : ""; const locs = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].replace(SITE, ""));
  locs.forEach((u) => { if (!pages[u]) errors.push(`sitemap lists ${u}, which does not exist.`); else if (can[u] !== SITE + u) errors.push(`sitemap lists ${u}, but its canonical points elsewhere.`); });
  Object.keys(pages).filter((u) => can[u] === SITE + u && !locs.includes(u)).forEach((u) => warn.push(`${u}: indexable page missing from the sitemap.`));
  stats.sitemapUrls = locs.length; stats.pages = Object.keys(pages).length;
  // 6. structured data parses
  let ld = 0; for (const [u, h] of Object.entries(pages)) for (const m of h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) { ld++; try { JSON.parse(m[1]); } catch (e) { errors.push(`${u}: JSON-LD does not parse.`); } }
  stats.jsonLdBlocks = ld;
  return { errors, warn, stats, summary: `Regression test: ${stats.pages} pages, ${stats.legacyPreserved}/${stats.legacyChecked} old addresses kept, ${hlPairs} hreflang links checked, ${badLinks} broken internal links, ${badImg} missing pictures, ${badKp} unchecked KickPulse links, ${stats.orphans} orphan articles, ${errors.length} errors.` };
};
if (require.main === module) { const r = module.exports(path.join(__dirname, "dist"), "https://kickpulse-final.vercel.app", __dirname, {}); console.log(r.summary); r.errors.forEach((e) => console.log(" ! " + e)); r.warn.forEach((w) => console.log(" - " + w)); process.exitCode = r.errors.length ? 1 : 0; }
