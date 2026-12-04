#!/usr/bin/env python3
"""Assemble labs/counter.html from the four source chunks.

The game ships as one file: the shell (markup, CSS, the #hubLink/#pad/#build
bits) plus everything inside the single <script> tag. This script keeps that
script honest while it is being written: p1..p4 are concatenated in order and
the four painted plates in labs/art/ are inlined as data URIs, so the finished
page has no network dependency at all.

    python3 labs/counter-src/build.py      # rewrites labs/counter.html in place

Nothing else in the repo needs python. The output is deterministic: same
chunks and same PNGs give byte-identical HTML.
"""
import base64
import os
import re

HERE = os.path.dirname(os.path.abspath(__file__))
LABS = os.path.dirname(HERE)
PAGE = os.path.join(LABS, "counter.html")
PLATES = [("shore", "beachhead"), ("foundry", "foundry"), ("ruins", "ruins"), ("citadel", "citadel")]

html = open(PAGE, encoding="utf-8").read()

plates = {}
for key, name in PLATES:
    raw = open(os.path.join(LABS, "art", name + ".png"), "rb").read()
    plates[key] = "data:image/png;base64," + base64.b64encode(raw).decode()

script = "\n".join(open(os.path.join(HERE, "p%d.js" % i), encoding="utf-8").read() for i in (1, 2, 3, 4))

art_block = "  const ART = {\n" + ",\n".join('    %s: "%s"' % (k, v) for k, v in plates.items()) + "\n  };"
old = re.search(r"  const ART = \{.*?\n  \};", script, re.S)
if not old:
    raise SystemExit("no ART block in the chunks")
script = script.replace(old.group(0), art_block)

# ---- the page has moved on: never downgrade what ships ----
# labs/counter.html now carries the KONTRA engine (ten stages, the co-op lobby).
# These chunks are the older build; splicing them in would quietly replace the
# game with it, so refuse before touching the file.
current = re.search(r"<script>\n(.*?)\n</script>", html, re.S)
if current and "window.Kontra" in current.group(1) and "window.Kontra" not in script:
    raise SystemExit(
        "refusing to build: labs/counter.html ships the KONTRA engine and these chunks "
        "are the older build. Splicing them in would replace the shipped game with it. "
        "Edit the page (or port the change into the chunks and the page together)."
    )

html, n = re.subn(r"<script>\n.*?\n</script>", lambda m: "<script>\n" + script + "\n</script>", html, flags=re.S)
if n != 1:
    raise SystemExit("expected exactly one <script> block, found %d" % n)
open(PAGE, "w", encoding="utf-8").write(html)
print("wrote %s — %d bytes" % (PAGE, len(html.encode())))
