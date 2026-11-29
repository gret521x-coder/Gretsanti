#!/usr/bin/env python3
"""Build a single-file standalone Armstrong (labs/armstrong-standalone.html)
with all images embedded as base64 data URIs + codex JSON embedded,
so it works online via the Pindutan hub (document.write) with no external files.
Source (multi-file dev version) stays at labs/armstrong.html + armstrong/.
"""
import base64, json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC = os.path.join(ROOT, "labs", "armstrong.html")
DST = os.path.join(ROOT, "labs", "armstrong-standalone.html")
IMG_DIR = os.path.join(ROOT, "armstrong", "images")
JSON_PATH = os.path.join(ROOT, "armstrong", "resources", "kingdom-rush-towers.json")

def main():
    html = open(SRC, encoding="utf-8").read()
    embedded = {}
    count = 0
    for dirpath, dirnames, files in os.walk(IMG_DIR):
        dirnames[:] = [d for d in dirnames if d != "raw"]  # skip generation masters
        for f in sorted(files):
            if not f.lower().endswith(".png"):
                continue
            full = os.path.join(dirpath, f)
            rel = os.path.relpath(full, os.path.join(ROOT, "armstrong")).replace(os.sep, "/")
            # rel is like images/maps/world_map.png
            with open(full, "rb") as fh:
                b64 = base64.b64encode(fh.read()).decode("ascii")
            embedded[rel] = f"data:image/png;base64,{b64}"
            count += 1
    print(f"Embedded {count} images")

    kr = json.load(open(JSON_PATH, encoding="utf-8"))

    # Replace static <img src="../armstrong/..."> with data URIs
    def repl_src(m):
        full = m.group(1)  # ../armstrong/images/...
        key = full.split("armstrong/")[1] if "armstrong/" in full else full
        if key in embedded:
            return f'src="{embedded[key]}"'
        return m.group(0)
    html, n = re.subn(r'src="(\.\./armstrong/[^"]+)"', repl_src, html)
    print(f"Replaced {n} static img src attributes")

    # Inject embedded data before the main script (the one containing ARMSTRONG build marker is in head comment;
    # main script starts with "use strict" after <script>)
    inject = "<script>\nwindow.__EMBEDDED__ = " + json.dumps(embedded, separators=(",", ":")) + ";\nwindow.__KR_TOWERS__ = " + json.dumps(kr, separators=(",", ":")) + ";\n</script>\n"
    # Insert before the LAST <script> that has "use strict" (main game script)
    # Find all <script> positions; main is the one with ARMSTRONG-APP build comment nearby? Simpler: insert before '<script>\n"use strict";'
    target = '<script>\n"use strict";'
    if target in html:
        html = html.replace(target, inject + target, 1)
    else:
        # fallback: before first <script>
        html = html.replace("<script>", inject + "<script>", 1)

    open(DST, "w", encoding="utf-8").write(html)
    size = os.path.getsize(DST)
    print(f"Wrote {DST} ({size/1024/1024:.2f} MB)")
    # sanity: marker must survive for hub check
    assert "ARMSTRONG-APP" in html, "marker lost!"
    assert "__EMBEDDED__" in html and "__KR_TOWERS__" in html
    print("OK — ARMSTRONG-APP marker present, embedded data present.")

if __name__ == "__main__":
    main()
