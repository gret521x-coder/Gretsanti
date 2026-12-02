# The four uploads that switch your runner on

`pindutan-run.html` (the file you shared) holds one address — `main/labs/pindutan-build.json`.
It cannot be pointed anywhere else, so the **feed on `main`** is the switch. Put these four
files on `main` and your runner opens the six-chair hub with no edit to the runner.

`.arena-tests/maincase.js` proves it: with this set mocked onto `main`, your untouched runner
shows `hub m17`, six chairs, 8 Ballers under Armstrong, and both new games load **from main**
(11/11, 0 errors).

## 1. Download the four files from the branch

Right-click → Save link as… (they arrive named `.html` / `.json`):

| File | Link |
| --- | --- |
| `pindutan.html` (m17 hub, 41 KB) | https://raw.githubusercontent.com/gret521x-coder/Gretsanti/arena/893d9bb9-gretsanti/pindutan.html |
| `armstrong.html` (12 MB) | https://raw.githubusercontent.com/gret521x-coder/Gretsanti/arena/893d9bb9-gretsanti/armstrong.html |
| `8-ballers.html` (53 KB) | https://raw.githubusercontent.com/gret521x-coder/Gretsanti/arena/893d9bb9-gretsanti/8-ballers.html |
| `pindutan-build.json` (main feed, 1.5 KB) | https://raw.githubusercontent.com/gret521x-coder/Gretsanti/arena/893d9bb9-gretsanti/upload-to-main/labs/pindutan-build.json |

The last one is the **main feed**: it points at `main` for the hub, Armstrong and 8 Ballers.
Do not upload the branch's `labs/pindutan-build.json` to `main` — that one points at the branch.

## 2. Put them on `main`

Use the folders the files live in — an upload lands in the folder you are viewing.

1. https://github.com/gret521x-coder/Gretsanti/tree/main → **Add file ▸ Upload files**
   → drag `pindutan.html`, `armstrong.html`, `8-ballers.html` → **Commit changes**.
   (`pindutan.html` already exists on `main`; the upload replaces it.)
2. https://github.com/gret521x-coder/Gretsanti/tree/main/labs → **Add file ▸ Upload files**
   → drag `pindutan-build.json` → **Commit changes**. `labs/pindutan-build.json` replaces
   `main`'s old feed.
3. Upload the JSON **last**, so the feed never points at a file that is not there yet.

GitHub's web uploader takes files up to 25 MB, so the 12 MB `armstrong.html` is fine.

## 3. Check it

Open `pindutan-run.html` (your copy, unchanged), password `kupal`. You should see:

```
HUB M17 · NEWEST · ARENA V32
Pindutan · Chess · Zumang · Fortress · Armstrong · 8 Ballers
```

If it still says `HUB M16`, the old feed is still on `main`: view source on the page that
loaded, search `deckBuild` — `hub m16` means `main`'s feed was not replaced, `hub m17` means
it was and you are seeing a cached page (hard-reload).

## Not uploading? Two ways to see the chairs right now

- **Hosted hub:** upload `pindutan.html` + `8-ballers.html` + `armstrong.html` to the **host
  root** (FTP), and open `pindutan.html` there — the hub opens the files beside it first.
- **Local folder:** serve the repo and open `pindutan-run-local.html`
  (`python3 -m http.server 8000` → http://localhost:8000/pindutan-run-local.html). It reads
  `./labs/pindutan-build.json` and `./pindutan.html` from the folder, so it never asks `main`.
