# KickPulse publishing contract

Upload Markdown to `content/` (flat directory, not content/articles) and JPGs to `static/images/`. Keep existing filenames and URLs.

For new profiles use `primary_subject`, `players` or `managers`, `competition`, `content_type`, `lang`, `date`, `time` (actual PKT), `title`, `seo_title`, `description`, `featured_image`, `imageAlt`. Translations use `translation: english-slug` or `translation_of: english-slug`. Use comma-separated or inline bracket lists, not multiline YAML. For weekly reports use `series: weekly-football`.

Optional English cards: `card_type` (stats, career, tactical, injury, timeline, comparison), `card_metrics` (label=value separated by |), `card_events` (| separated), `card_source`, `card_asof`, `card_status`, `card_color` (#RRGGBB). Only verified facts.

Use real existing contextual links; related cards and hub links are generated automatically. No guarantee of Google indexing. Vercel strict build blocks detected technical errors. Preview before production.

Run `node --check build.js`, `SEO_STRICT=1 node build.js`, `node regression-test.js`, `node seo-check.js`, `SEO_STRICT=1 node tests/stage01-classification.js`.

For historical articles with unknown publication time, retain the original date only. Never use build time or invent a historical timestamp. Weekly editions automatically appear in the roundup hub. Keep live-score intent on KickPulse Live and editorial intent on KickPulse Final.
