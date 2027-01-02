# A fixture poem (TST-120)

A folder laid out like the repository, holding one made-up poem `fx` of 5 abyat in 2 chapters. It proves that a second
poem is data (MAT-08, DATA-67, MTN-10): the tests copy it to a temporary folder, run `tools/import-poem.mjs fx --root`
and `tools/import-poem-sharh.mjs fx --root` on it, and serve the files they write to the pages. It is never shipped:
nothing under `tests/` is copied into a build. Its lines are test text written for this purpose, not a real poem.
