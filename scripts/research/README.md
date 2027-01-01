# Shahnameh verse verification

Every bayt quoted in the game (`game/src/ui/codex-content.js`, `game/src/ui/content.js`) must match the Ganjoor text
character for character. These two scripts prove it:

```
python3 -I scripts/research/fetch_ganjoor.py /tmp/ganjoor kkavoos/sh5 kkavoos/sh6 kkavoos/sh7 kkavoos/sh8 kkavoos/sh9 kkavoos/sh10 kkavoos/sh11 manoochehr/sh2
node scripts/research/verify_verses.mjs game/src/ui/codex-content.js /tmp/ganjoor /tmp/verse-report.json
```

`fetch_ganjoor.py` downloads the section pages and stores their bayts as `bnNN<TAB>m1 | m2`; `verify_verses.mjs` imports the
content module, compares every bayt and checks every source anchor against the bayt range of its section. Exit code 1 on any
mismatch. The anchors and the uncertainty table are documented in `docs/research/shahnameh-codex-sources.md`.
