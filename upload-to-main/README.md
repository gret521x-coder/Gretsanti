# Make the old `pindutan-run` show the new games

`pindutan-run.html` — the file you shared, unchanged — holds **one** address:

```
https://raw.githubusercontent.com/gret521x-coder/Gretsanti/main/labs/pindutan-build.json
```

That is the whole switch. It has no override and no second address, so whatever `main`'s
`labs/pindutan-build.json` says is what you see. Right now `main`'s feed says `main/pindutan.html`,
which is the m16 hub with five chairs — that is your screenshot, and no push to a branch can
change it. **Only an upload to `main` changes it.**

Two ways. Start with the first; it is one file.

---

## A. One file, one minute (temporary — depends on this branch)

Upload **`upload-to-main/temp/labs/pindutan-build.json`** to **`labs/pindutan-build.json` on
`main`**. That single file opens the six-chair hub on the work branch, so your runner shows the
new Armstrong and 8 Ballers right away, with nothing else uploaded.

1. Download: https://raw.githubusercontent.com/gret521x-coder/Gretsanti/arena/893d9bb9-gretsanti/upload-to-main/temp/labs/pindutan-build.json
2. https://github.com/gret521x-coder/Gretsanti/tree/main/labs → **Add file ▸ Upload files**
   → drag that JSON → **Commit changes** (it replaces `main`'s old feed).
3. Open `pindutan-run.html`, password `kupal`.

`.arena-tests/oneshot.js` mocks exactly this and runs your shared runner with nothing beside it:
`main` feed → six chairs → `hub m17` → `Pindutan / Chess / Zumang / Fortress / Armstrong / 8 Ballers`
→ 8 Ballers opens from the branch file → Armstrong opens → 0 errors. **11/11.**

Catch: `main` is now pointing at this branch. Delete or merge away the branch and the feed points
at nothing (the runner then falls back to `main/labs/pindutan-v21.html`, so it still plays).
Use B when you want it permanent.

---

## B. Permanent (four files, all on `main`)

Download from the branch (right-click → Save link as…):

| File | Link |
| --- | --- |
| `pindutan.html` — m17 hub, 41 KB | https://raw.githubusercontent.com/gret521x-coder/Gretsanti/arena/893d9bb9-gretsanti/pindutan.html |
| `armstrong.html` — 12 MB | https://raw.githubusercontent.com/gret521x-coder/Gretsanti/arena/893d9bb9-gretsanti/armstrong.html |
| `8-ballers.html` — 53 KB | https://raw.githubusercontent.com/gret521x-coder/Gretsanti/arena/893d9bb9-gretsanti/8-ballers.html |
| `labs/pindutan-build.json` — the **main** feed | https://raw.githubusercontent.com/gret521x-coder/Gretsanti/arena/893d9bb9-gretsanti/upload-to-main/labs/pindutan-build.json |

Then, on GitHub, using the folder each file lives in:

1. https://github.com/gret521x-coder/Gretsanti/tree/main → **Add file ▸ Upload files**
   → drag `pindutan.html`, `armstrong.html`, `8-ballers.html` → **Commit changes**.
2. https://github.com/gret521x-coder/Gretsanti/tree/main/labs → **Add file ▸ Upload files**
   → drag `pindutan-build.json` → **Commit changes**.
3. The JSON goes **last**, so the feed never points at a file that is not there yet.

The main feed points at `main` for the hub, Armstrong and 8 Ballers (`menuBuild m17`,
`armstrongBuild a3`, `ballersBuild b1`). Do **not** upload the branch's `labs/pindutan-build.json`
to `main` — that one points back at the branch (that is the file A uses, on purpose).

`.arena-tests/maincase.js` mocks this set on `main` and runs your shared runner: six chairs,
`hub m17`, 8 Ballers under Armstrong opening **from main**, Armstrong opening from main, 0 errors.
**11/11.**

---

## Checking which one you are seeing

View source on the loaded page → search `deckBuild`.

- `hub m16` — `main` still has the old feed. Nothing was uploaded, or it went to a different path.
- `hub m17` — you are on the new hub; the six chairs are there.

---

## Not uploading at all

- **Hosted hub:** FTP `pindutan.html` + `8-ballers.html` + `armstrong.html` to the **host root**
  and open `pindutan.html` there. The hub opens the files beside it first, so six chairs appear.
- **Local folder:** serve the repo and open `pindutan-run-local.html`
  (`python3 -m http.server 8000` → http://localhost:8000/pindutan-run-local.html). It reads
  `./labs/pindutan-build.json` and `./pindutan.html` from the folder, so it never asks `main`.
