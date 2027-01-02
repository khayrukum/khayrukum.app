The licence text of each font that ships is here (LIC-30).

- `OFL-*.txt`: the SIL Open Font License of «IBM Plex Sans Arabic», «Amiri» and «Amiri Quran», exactly as distributed
  with the font.
- `KFGQPC-Hafs.txt`: the licence of «KFGQPC HAFS Uthmanic Script» (King Fahd Glorious Quran Printing Complex). It is
  **not** OFL. The text is name record 13 of the font file itself, byte for byte (LIC-36).

`../kfgqpc-hafs-22.woff2` (107,084 bytes, «Version 2.2»; shipped only in a build whose `quranFont` is «hafs»):

- Source: `UthmanicHafs_V22.ttf` (297,700 bytes, signed), `demo/public/fonts/` of github.com/spa5k/tawqit at commit
  `eaf21f8`, sha256 `aa68bffce289b4c0ebac68e90502eb69e42356abcd1603cb2b8e99c2c723f145`. The Complex's new site does not
  list this font, so there is no official hash to compare with.
- Made with fontTools (`flavor='woff2'`), nothing else; only the signature table `DSIG` is gone. sha256
  `01dd316fa9d838128c021833cb964d6d2d3a4f712fcac8dc88b0055116623d8e` (pinned in `tests/unit/hafs-font.test.mjs`).
- Never subset or edit it. The app is free; neither the font nor anything that holds it may be sold (LIC-27).
