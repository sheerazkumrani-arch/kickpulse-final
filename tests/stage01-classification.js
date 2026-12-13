// V3 Stage 01 executable check: node tests/stage01-classification.js
// Adds temporary fixture articles, builds with PN_REPORT=1, checks classification + hub HTML, then removes fixtures and rebuilds.
const fs = require("fs"), path = require("path"), { execSync } = require("child_process");
const ROOT = path.join(__dirname, ".."), C = path.join(ROOT, "content"), D = path.join(ROOT, "dist");
const fx = {
  "zz-test-manager-alpha-bravo-profile.md": "---\ntitle: Alpha Bravo profile\ndescription: Temporary manager classification fixture for automated regression testing.\ndate: 2026-12-13\ntime: \"12:00\"\nlang: en\ncontent_type: profile\nmanagers: [\"Alpha Bravo\", \"Mauricio Pochettino\"]\n---\nTest fixture.\n",
  "zz-test-explicit-subject-report.md": "---\ntitle: Test match report\ndescription: Temporary explicit subject fixture for automated regression testing.\ndate: 2026-12-13\ntime: \"12:01\"\nlang: en\nprimary_subject: Zéta Ñoño\nplayers: [\"Zéta Ñoño\", \"Lamine Yamal\"]\n---\nTest fixture.\n",
  "zz-test-samu-word-in-url.md": "---\ntitle: Samu word only\ndescription: Temporary incidental subject fixture for automated regression testing.\ndate: 2026-12-13\ntime: \"12:02\"\nlang: en\nplayers: [\"Lamine Yamal\"]\n---\nTest fixture.\n",
};
const run = () => execSync("node build.js", { cwd: ROOT, env: { ...process.env, PN_REPORT: "1" }, stdio: "pipe" });
const fail = []; const ok = (c, m) => { if (!c) fail.push(m); };
try {
  for (const [f, t] of Object.entries(fx)) fs.writeFileSync(path.join(C, f), t);
  run(); const R = JSON.parse(fs.readFileSync(path.join(ROOT, "build-report.json"), "utf8")).articles, get = (s) => R.find((a) => a.slug === s) || {};
  const P = fs.readFileSync(path.join(D, "topics/players/index.html"), "utf8"), M = fs.readFileSync(path.join(D, "topics/managers/index.html"), "utf8");
  ok((get("zz-test-manager-alpha-bravo-profile").primary || {}).managers?.join() === "Alpha Bravo", "URL fallback: Alpha Bravo should be the only primary manager (Pochettino is a mention).");
  ok((get("zz-test-explicit-subject-report").primary || {}).players?.join() === "Zéta Ñoño", "explicit primary_subject with accents not honoured.");
  ok(!((get("zz-test-samu-word-in-url").primary || {}).players || []).length, "single-word URL match created a false primary.");
  ok(M.includes('id="alpha-bravo"') && P.includes('id="zeta-nono"'), "new fixture profiles were not discovered on hub pages.");
  const pid = (h, id) => (h.slice(h.indexOf(`<section class="sec" id="${id}">`)).match(/href="\/articles\/([^/"]+)\//) || [])[1];
  ok(pid(M, "francesco-farioli") === "francesco-farioli-porto-tactics-2026", "Farioli section is not led by his dedicated article.");
  ok(pid(M, "cesc-fabregas") === "cesc-fabregas-como-tactics-2026", "Fàbregas section is not led by his dedicated article.");
  ok(/lamine-yamal-hamstring-injury|lamine-yamal/.test(pid(P, "lamine-yamal") || ""), "Yamal section is not led by a dedicated injury article.");
  // V3: the 7 dedicated profiles must each lead their own hub section (independent of fixtures)
  for (const [h, id, s] of [[P, "brian-white", "brian-white-whitecaps-2026-playoffs-goals"], [P, "jack-harrison", "jack-harrison-mls-playoff-revival-2026"], [P, "david-jurasek", "david-jurasek-bayern-munich-performance-analysis"], [P, "raphinha", "raphinha-2026-27-season-stats-barcelona"],
    [M, "jesper-sorensen", "jesper-sorensen-vancouver-tactics-2026"], [M, "marko-mitrovic", "marko-mitrovic-coaching-journey-2026"], [M, "ruben-amorim", "ruben-amorim-ac-milan-tactics-record-2026"]])
    if (fs.existsSync(path.join(C, s + ".md"))) ok(pid(h, id) === s, `${id} section is missing or not led by ${s}.`);
  for (const l of ["", "-fr", "-es"]) { const f = path.join(D, "articles", "jack-harrison-mls-playoff-revival-2026" + l, "index.html"); if (fs.existsSync(f)) ok((fs.readFileSync(f, "utf8").match(/\/images\/jack-harrison-mls-playoff-revival-2026-/g) || []).length >= 4, `Harrison${l}: fewer than 4 graphics rendered.`); }
  // V3 Stage 02: hub SEO + editorial text
  ok(/<title>Football Manager Profiles, Records &amp; Coaching Analysis/.test(M) && /<h1[^>]*>Football Managers: The Minds Behind the Game</.test(M), "managers hub title/H1.");
  ok(/<title>Football Player Profiles, Stats &amp; Performance Analysis/.test(P) && /<h1[^>]*>Football Players: Beyond Goals and Assists</.test(P), "players hub title/H1.");
  ok(M.includes("Managerial records and historical comparisons") && P.includes("Football injury updates and recovery"), "hub editorial sections missing.");
  // V3 Stage 03: intelligence cards
  const art = (s) => { const f = path.join(D, "articles", s, "index.html"); return fs.existsSync(f) ? fs.readFileSync(f, "utf8") : ""; };
  ok(/class="kpi"[\s\S]*?21<\/b><span>La Liga goals/.test(art("raphinha-2026-27-season-stats-barcelona")), "Raphinha stats card missing.");
  ok(/Match timeline[\s\S]*?<ol class="kpi-e">/.test(art("david-jurasek-bayern-munich-performance-analysis")), "Jurásek timeline card missing.");
  ok(/Career journey/.test(art("jack-harrison-mls-playoff-revival-2026")), "Harrison career card missing.");
  ok(!/class="kpi"/.test(art("jack-harrison-mls-playoff-revival-2026-fr")), "FR page must not show an English card.");
  ok(/Tactical analysis[\s\S]*?Illustrative diagram/.test(M), "tactical card (illustrative label) missing on managers hub.");
  ok(/Injury &amp; availability[\s\S]*?kpi-st/.test(P), "Yamal injury card/status missing.");
  ok(/Comparison/.test(P), "comparison card (Gil vs Biel / Turner vs Kahlina) missing.");
  ok(!/kpi-m[\s\S]{0,400}undefined|NaN/.test(P + M), "card rendered undefined/NaN.");
  const home = fs.readFileSync(path.join(D, "index.html"), "utf8"), hrefs = [...home.matchAll(/<article class="c[" ][\s\S]*?href="(\/articles\/[^"]+)"/g)].map((m) => m[1]);
  ok(hrefs.length === new Set(hrefs).size, "duplicate homepage cards.");
} finally { for (const f of Object.keys(fx)) try { fs.unlinkSync(path.join(C, f)); } catch (e) {} run(); }
console.log(fail.length ? "STAGE 01 CLASSIFICATION: FAIL\n - " + fail.join("\n - ") : "STAGE 01 CLASSIFICATION: PASS (fixtures removed, clean rebuild done)");
process.exitCode = fail.length ? 1 : 0;
