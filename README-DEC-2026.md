# Pitchside Notes - December 2026 update: how the new system works

Nothing you already do changes: write a .md file in content/, upload, and Vercel builds the site.
These are the NEW optional lines for the top block of an article. Old articles without them still work.

| Line | Example | What it does |
|---|---|---|
| competition: | competition: Champions League | Puts the article on that competition hub and in the breadcrumb, and picks the matching KickPulse Live links. ALWAYS write it. Two competitions: `competition: "Premier League, La Liga"` (the first is the main one). |
| content_type: | preview, report, analysis, guide or news | Puts the article on the Match previews / Match reports / Analysis / Guides pages and improves "Keep reading". |
| teams: | teams: Arsenal, Real Madrid | Used for related articles and for KickPulse club pages (only clubs in the checked list in build.js). |
| players: | players: Lamine Yamal | Adds the article to /topics/players/ (section #lamine-yamal) and links "More about Lamine Yamal". |
| managers: | managers: Tite | Same for /topics/managers/. |
| season: | season: 2026-27 | Stored for future season pages. |
| updated: | updated: 2026-12-09 | Shows "Updated" on the page and in Google. ONLY when you really changed facts or added information. Never only to look fresh. |
| correction: | correction: what was wrong and what you changed | Shows a visible correction note (needs updated:). |

Translations (lang: fr / es / ur) take competition, type, teams, players and managers from their English version automatically.

## How the site decides the competition (if you forget the line)
1. competition: line  2. a competition name in the title, file name, tags or description  3. a competition name in the first part of the text  4. only then the club's league (from entities.json) - and the build log asks you to add competition:.
A club name never overrides a competition name, so "Arsenal vs Real Madrid ... Champions League" is always Champions League.

## entities.json
List of clubs, players and managers the site recognises. Add a new player or manager there (name, aliases, a short factual "about" line). Keep "about" neutral and true.

## Hubs (no thin pages)
- /competition/<name>/ is built only when it has 2 or more English articles (older hubs are always kept so no address disappears).
- /topics/players/ and /topics/managers/ have one section per person with 2+ English articles; people with one article are listed under "Also covered".
- /category/champions-league/, /category/mls/, /category/la-liga/ and /category/copa-del-rey/ still open, but their canonical now points to the competition hub and they are not in the sitemap (they showed the same articles twice).

## KickPulse Live links
Only addresses in KP_COMP, KP_CLUB and KP_OTHER at the top of build.js are linked. All were opened and checked on 9 December 2026. Add a new one only after you have opened it in a browser.

## Checks that run on every build
- seo-check.js: titles, descriptions, canonicals, sitemap, schema.
- regression-test.js: every address in tests/legacy-urls.txt must still exist (or redirect), hreflang pairs must point back to each other, pictures must exist, internal links must work, the homepage must be English-only and newest first, KickPulse links must be in the checked list.
Set SEO_STRICT = 1 in Vercel (Settings > Environment Variables) to stop a deploy when any of these finds an error.
