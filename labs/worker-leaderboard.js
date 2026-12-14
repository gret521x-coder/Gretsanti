/**
 * ============================================================================
 *  Pindutan leaderboard — Cloudflare Worker version
 *  ---------------------------------------------------------------------------
 *  The same board as api-leaderboard.php, but it runs on Cloudflare instead of
 *  a free PHP host: no 503s, no folder permissions, and nothing to keep alive.
 *
 *  What you need (the steps are in labs/LEADERBOARD-SETUP.md):
 *    - a free Cloudflare account
 *    - one KV namespace, bound to this Worker as   LADDER
 *
 *  Endpoints — identical to the PHP one, so the game needs no change, plus the
 *  public match history the PHP file does not have yet:
 *    GET  ?action=top&mode=all|duel|group|solo&limit=25
 *    POST ?action=report   {name, mode, win, score, lines, ts, sig, id}
 *    POST ?action=reset    {key}
 *    GET  ?action=history&limit=100        the newest battles, for anyone
 *    POST ?action=history   {rows, ts, sig}  append battles, signed
 *    GET  ?action=decisions                  the newest decision packet, for anyone
 *    POST ?action=decisions {packet,ts,sig}  store a new packet (DISPATCH_KEY)
 *    GET  ?action=logins&key=…              the maker's login log (shared key)
 *    POST ?action=logins   {rows, ts, sig}   append visits, signed (any phone)
 *    POST ?action=logins   {key, clear:true} the maker's Clear, empties it
 *
 *  Storage: one KV key, "table", holding the whole board as JSON, one key
 *  "history" holding the public match window ({updated, rows}), and one key
 *  "logins" holding the maker's login log — the same visit rows the game
 *  keeps on the phone, newest 4,000, readable only with the shared key.
 *  KV allows about one write per second to the same key, so a write that is
 *  refused is retried once after a short wait — plenty for a board for friends.
 *
 *  Honest security note: the signature keeps honest players honest and stops
 *  dumb spam, but the shared secret ships inside the game, so a determined
 *  person can forge a result. This is a scoreboard, not a ranked ladder.
 * ============================================================================
 */

const LB_SECRET = "kdl-pindutan-lb-2026-7f3a";
const MIN_NAME = 2;
const MAX_NAME = 14;
const MAX_SCORE = 5000000;
const MAX_PLAYERS = 900;
const MAX_LIMIT = 100;
const RATE_WINDOW = 60;          // seconds
const RATE_REPORTS = 30;         // reports per window per IP
const RATE_READS = 120;          // reads per window per IP
const TS_SKEW = 900;             // seconds a report may be off before it is stale
const MAX_HIST_ROWS = 4000;      // battles kept in the public window
const MAX_HIST_POST = 40;        // rows one POST may carry
const MAX_HIST_LIMIT = 100;      // rows one GET returns
const MAX_LOGINS = 4000;         // visits kept in the maker's online log
const MAX_LOGIN_POST = 40;       // visits one POST may carry
const MAX_LOGIN_LIMIT = 1000;    // visits one GET returns
const LOGIN_GAP = 120000;        // two quiet minutes start a new visit (the game's rule)

/* Names that get the crown next to them on the board, for everyone to see.
   Lowercase, exactly as it is typed in the game. Decoration, not permission. */
const CREATOR_NAMES = ["ace"];

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Max-Age": "86400",
  "X-Content-Type-Options": "nosniff",
  "Cache-Control": "no-store, max-age=0",
  "Content-Type": "application/json; charset=utf-8"
};

/* ---------------------------------------------------------------- helpers */

function out(payload, code = 200) {
  return new Response(JSON.stringify(payload), { status: code, headers: CORS });
}

function fail(message, code = 400) {
  return out({ ok: false, error: message }, code);
}

function cleanName(raw) {
  let s = String(raw == null ? "" : raw);
  s = s.replace(/[\u0000-\u001F\u007F]/gu, "");
  s = s.replace(/[^\p{L}0-9 ._-]/gu, "");
  s = s.replace(/\s+/gu, " ").trim();
  return Array.from(s).slice(0, MAX_NAME).join("");
}

function nameKey(name) {
  return String(name).toLowerCase();
}

function nameLength(name) {
  return Array.from(String(name)).length;
}

/* A Royale row names the room — "Bea, Kiko, Rey" — so commas survive here,
   one cleaned name at a time. A single foe is one cleaned name. */
function cleanFoe(raw) {
  const parts = String(raw == null ? "" : raw).split(",");
  const kept = parts.map(p => cleanName(p)).filter(Boolean);
  if (!kept.length) return "";
  if (parts.length === 1) return kept[0];
  return kept.join(", ").slice(0, 60);
}

/* One match row as the host stores it, or null if it is not a row at all.
   Checked only after the signature has covered the rows as sent. */
function histRow(raw, now) {
  if (!raw || typeof raw !== "object") return null;
  const k = String(raw.k == null ? "" : raw.k);
  if (k.length < 4 || k.length > 160) return null;
  if (!/^m>/.test(k) || !/^[A-Za-z0-9_>+., -]+$/.test(k)) return null;
  const who = cleanName(raw.who);
  const foe = cleanFoe(raw.foe);
  if (!who || !foe) return null;
  const mode = String(raw.mode == null ? "" : raw.mode).toLowerCase();
  if (mode !== "duel" && mode !== "group") return null;
  const at = Number(raw.at);
  if (!isFinite(at) || at <= 0 || at > now * 1000 + TS_SKEW * 1000) return null;
  return { k: k, who: who, foe: foe, won: raw.won ? 1 : 0, mode: mode, at: Math.round(at) };
}

/* The signature over a batch of rows: the same string the game builds in
   mhSign, so both ends hash byte for byte the same way. */
function histSig(rows, ts) {
  const canon = (rows || []).map(r => {
    const o = r && typeof r === "object" ? r : {};
    return [String(o.k == null ? "" : o.k), String(o.who == null ? "" : o.who),
            String(o.foe == null ? "" : o.foe), o.won ? 1 : 0,
            String(o.mode == null ? "" : o.mode), String(o.at == null ? "" : o.at)].join("~");
  }).join(";");
  return lbHash(canon + "|" + ts + "|" + LB_SECRET);
}

/** The same 64-bit digest the game computes (lbDigest) and api-leaderboard.php
 *  computes: FNV-1a 32-bit for the first half, a plain rolling hash for the
 *  second, printed as 16 hex characters. Not SHA-256 on purpose — the game has
 *  to be able to compute it everywhere, including over plain http. */
function lbHash(str) {
  let h1 = 0x811c9dc5;
  let h2 = 0;
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i) & 0xff;
    h1 = Math.imul(h1 ^ c, 16777619) >>> 0;
    h2 = (Math.imul(h2, 131) + c) >>> 0;
  }
  const hex = n => ("0000000" + (n >>> 0).toString(16)).slice(-8);
  return hex(h1) + hex(h2);
}

function signature(r) {
  return lbHash(r.name + "|" + r.mode + "|" + r.win + "|" + r.score + "|" + r.lines + "|" + r.ts + "|" + LB_SECRET);
}

/* The signature over a decision packet. The deck computes the same digest
   over the same string, so a packet written in a browser can be stored here
   without the key ever leaving the machine that typed it. */
function dispSig(packet, ts, key) {
  const canon = typeof packet === "string" ? packet : JSON.stringify(packet || {});
  return lbHash(canon + "|" + ts + "|" + key);
}

/* One visit as the host stores it, or null. Checked only after the signature
   has covered the rows exactly as they were sent. Folded rows are a local
   storage trick on the phone — they never travel. */
function loginRow(raw, now) {
  if (!raw || typeof raw !== "object" || raw.folded) return null;
  const id = String(raw.id == null ? "" : raw.id);
  if (!/^[A-Za-z0-9_-]{1,40}$/.test(id)) return null;
  const name = cleanName(raw.name);
  if (!name) return null;
  const at = Number(raw.at);
  if (!isFinite(at) || at <= 0 || at > now * 1000 + TS_SKEW * 1000) return null;
  let last = Number(raw.last);
  if (!isFinite(last) || last <= 0) last = at;
  last = Math.round(Math.min(last, now * 1000 + TS_SKEW * 1000));
  if (last < at) last = Math.round(at);
  const was = Array.isArray(raw.was) ? raw.was.map(cleanName).filter(Boolean).slice(0, 8) : [];
  const row = { id: id, name: name, at: Math.round(at), last: last };
  if (was.length) row.was = was;
  if (raw.self) row.self = true;
  return row;
}

/* The signature over a batch of visits: the same string the game builds in
   godLogSign — id, name, at, last, the former names, self, joined with ~. */
function loginSig(rows, ts) {
  const canon = (rows || []).map(r => {
    const o = r && typeof r === "object" ? r : {};
    const was = Array.isArray(o.was) ? o.was : [];
    return [String(o.id == null ? "" : o.id), String(o.name == null ? "" : o.name),
            String(o.at == null ? "" : o.at), String(o.last == null ? "" : o.last),
            was.join(","), o.self ? 1 : 0].join("~");
  }).join(";");
  return lbHash(canon + "|" + ts + "|" + LB_SECRET);
}

/* The union of two visit lists, the same rule the phone merges by: two rows
   are the same visit when they are the same phone and start less than the
   two-minute gap apart. Fresher time and fresher name win; every former name
   is kept. Nothing is folded here — the window keeps raw visits. */
function loginMerge(a, b) {
  const byId = new Map();
  [a, b].forEach(list => (list || []).forEach(row => {
    const id = String(row.id || "");
    if (!byId.has(id)) byId.set(id, []);
    byId.get(id).push(row);
  }));
  const out = [];
  byId.forEach(list => {
    list.sort((x, y) => (x.at || 0) - (y.at || 0));
    const kept = [];
    list.forEach(row => {
      const last = kept[kept.length - 1];
      const near = last && Math.abs((row.at || 0) - (last.at || 0)) < LOGIN_GAP;
      const sameKey = last && Math.round(last.at || 0) === Math.round(row.at || 0);
      if (!last || (!near && !sameKey)) { kept.push(row); return; }
      const curSeen = last.last || last.at || 0;
      const rowSeen = row.last || row.at || 0;
      const newer = rowSeen > curSeen ? row : last;
      const older = newer === row ? last : row;
      const was = (last.was || []).slice();
      (row.was || []).forEach(n => { if (n && was.indexOf(n) < 0) was.push(n); });
      if (older.name && newer.name && nameKey(older.name) !== nameKey(newer.name) && was.indexOf(older.name) < 0) {
        was.push(older.name);
      }
      const merged = Object.assign({}, newer);
      merged.at = Math.min(last.at || 0, row.at || 0);
      merged.last = Math.max(curSeen, rowSeen);
      if (last.self || row.self) merged.self = true; else delete merged.self;
      if (was.length) merged.was = was; else delete merged.was;
      kept[kept.length - 1] = merged;
    });
    kept.forEach(r => out.push(r));
  });
  return out.sort((x, y) => (x.at || 0) - (y.at || 0));
}

function blankPlayer(name) {
  return {
    name: name,
    wins: 0, losses: 0, best: 0,
    streak: 0, bestStreak: 0, last: 0, ids: [],
    duel: { wins: 0, losses: 0, best: 0 },
    group: { wins: 0, losses: 0, best: 0 },
    solo: { wins: 0, losses: 0, best: 0 }
  };
}

function viewRow(p, mode, rank) {
  const slice = mode === "all"
    ? { wins: Number(p.wins) || 0, losses: Number(p.losses) || 0, best: Number(p.best) || 0 }
    : {
        wins: Number(p[mode] && p[mode].wins) || 0,
        losses: Number(p[mode] && p[mode].losses) || 0,
        best: Number(p[mode] && p[mode].best) || 0
      };
  const played = slice.wins + slice.losses;
  return {
    rank: rank,
    name: String(p.name),
    crown: CREATOR_NAMES.indexOf(nameKey(p.name)) >= 0,
    wins: slice.wins,
    losses: slice.losses,
    best: slice.best,
    played: played,
    rate: played > 0 ? Math.round(slice.wins * 100 / played) : 0,
    streak: Number(p.streak) || 0,
    bestStreak: Number(p.bestStreak) || 0,
    last: Number(p.last) || 0
  };
}

function sortedRows(players, mode, limit) {
  const rows = [];
  Object.keys(players).forEach(key => {
    const p = players[key];
    if (!p || typeof p !== "object" || p.name === undefined) return;
    const wins = mode === "all" ? Number(p.wins) || 0 : Number(p[mode] && p[mode].wins) || 0;
    if (wins <= 0) return;                 /* nobody with zero wins is ranked */
    rows.push([p, wins]);
  });
  rows.sort((a, b) => {
    if (a[1] !== b[1]) return b[1] - a[1];                                   /* most wins first */
    const ab = mode === "all" ? Number(a[0].best) || 0 : Number(a[0][mode] && a[0][mode].best) || 0;
    const bb = mode === "all" ? Number(b[0].best) || 0 : Number(b[0][mode] && b[0][mode].best) || 0;
    if (ab !== bb) return bb - ab;                                           /* then the higher best */
    return String(a[0].name).localeCompare(String(b[0].name));
  });
  return rows.slice(0, limit).map((entry, i) => viewRow(entry[0], mode, i + 1));
}

function rankOf(players, mode, key) {
  const rows = sortedRows(players, mode, MAX_PLAYERS);
  for (let i = 0; i < rows.length; i++) {
    if (nameKey(rows[i].name) === key) return [rows[i].rank, rows.length];
  }
  return [0, rows.length];
}

/* --------------------------------------------------------------- storage */

async function readTable(env) {
  let raw = null;
  try { raw = await env.LADDER.get("table"); } catch (e) { raw = null; }
  if (!raw) return { updated: 0, players: {} };
  let data = null;
  try { data = JSON.parse(raw); } catch (e) { data = null; }
  if (!data || typeof data !== "object" || !data.players || typeof data.players !== "object") {
    return { updated: 0, players: {} };
  }
  return data;
}

async function writeTable(env, table) {
  const raw = JSON.stringify(table);
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      await env.LADDER.put("table", raw);
      return true;
    } catch (e) {
      /* KV takes about one write a second per key; wait it out once */
      if (attempt === 0) await new Promise(r => setTimeout(r, 1200));
    }
  }
  return false;
}

async function readHist(env) {
  let raw = null;
  try { raw = await env.LADDER.get("history"); } catch (e) { raw = null; }
  if (!raw) return { updated: 0, rows: [] };
  let data = null;
  try { data = JSON.parse(raw); } catch (e) { data = null; }
  if (!data || typeof data !== "object" || !Array.isArray(data.rows)) return { updated: 0, rows: [] };
  data.rows = data.rows.filter(r => r && typeof r === "object" && typeof r.k === "string");
  return data;
}

async function writeHist(env, hist) {
  const raw = JSON.stringify(hist);
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      await env.LADDER.put("history", raw);
      return true;
    } catch (e) {
      if (attempt === 0) await new Promise(r => setTimeout(r, 1200));
    }
  }
  return false;
}

async function readLogins(env) {
  let raw = null;
  try { raw = await env.LADDER.get("logins"); } catch (e) { raw = null; }
  if (!raw) return { updated: 0, rows: [] };
  let data = null;
  try { data = JSON.parse(raw); } catch (e) { data = null; }
  if (!data || typeof data !== "object" || !Array.isArray(data.rows)) return { updated: 0, rows: [] };
  data.rows = data.rows.filter(r => r && typeof r === "object" && typeof r.id === "string");
  return data;
}

async function writeLogins(env, log) {
  const raw = JSON.stringify(log);
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      await env.LADDER.put("logins", raw);
      return true;
    } catch (e) {
      if (attempt === 0) await new Promise(r => setTimeout(r, 1200));
    }
  }
  return false;
}

/* best effort only: a KV write that is refused must never block a result */
async function rateLimit(env, ip, max, label) {
  const key = "rate:" + label + ":" + ip;
  const now = Math.floor(Date.now() / 1000);
  let rec = null;
  try { rec = await env.LADDER.get(key, "json"); } catch (e) { rec = null; }
  let entry = rec && typeof rec === "object" && now - Number(rec.since || 0) <= RATE_WINDOW
    ? { since: Number(rec.since) || now, count: Number(rec.count) || 0 }
    : { since: now, count: 0 };
  entry.count += 1;
  try {
    await env.LADDER.put(key, JSON.stringify(entry), { expirationTtl: RATE_WINDOW * 2 });
  } catch (e) { /* ignore: the counter is a courtesy, not a gate */ }
  return entry.count <= max;
}

/* --------------------------------------------------------------- routing */

async function handle(request, env) {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS });
  }
  if (!env || !env.LADDER) {
    return fail("the KV namespace LADDER is not bound to this worker", 500);
  }

  const url = new URL(request.url);
  const action = String(url.searchParams.get("action") || "top").toLowerCase();
  const mode = String(url.searchParams.get("mode") || "all").toLowerCase();
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";

  if (["all", "duel", "group", "solo"].indexOf(mode) < 0) return fail("unknown mode");

  const table = await readTable(env);

  /* ---------------------------------------------------------------- read */
  if (action === "top") {
    await rateLimit(env, ip, RATE_READS, "top");
    const limit = Math.max(1, Math.min(MAX_LIMIT, parseInt(url.searchParams.get("limit") || "25", 10) || 25));
    return out({
      ok: true,
      mode: mode,
      updated: Number(table.updated) || 0,
      players: Object.keys(table.players).length,
      rows: sortedRows(table.players, mode, limit)
    });
  }

  /* ------------------------------------------------------------ one result */
  if (action === "report") {
    if (request.method !== "POST") return fail("report must be POST", 405);
    await rateLimit(env, ip, RATE_REPORTS, "report");

    let input = null;
    try { input = await request.json(); } catch (e) { input = null; }
    if (!input || typeof input !== "object") return fail("bad body");

    const reportId = String(input.id == null ? "" : input.id).replace(/[^A-Za-z0-9]/g, "").slice(0, 24);
    const name = cleanName(input.name);
    const modeIn = String(input.mode || "").toLowerCase();
    const win = Number(input.win) === 1 ? 1 : 0;
    const score = parseInt(input.score, 10) || 0;
    const lines = parseInt(input.lines, 10) || 0;
    const ts = parseInt(input.ts, 10) || 0;
    const sig = String(input.sig || "").slice(0, 16).toLowerCase();

    const len = nameLength(name);
    if (len < MIN_NAME || len > MAX_NAME) return fail("name must be " + MIN_NAME + "–" + MAX_NAME + " characters");
    if (["duel", "group", "solo"].indexOf(modeIn) < 0) return fail("mode must be duel, group or solo");
    if (score < 0 || score > MAX_SCORE) return fail("score out of range");
    if (lines < 0 || lines > 100000) return fail("lines out of range");

    const now = Math.floor(Date.now() / 1000);
    if (ts < now - TS_SKEW || ts > now + TS_SKEW) return fail("stale report");

    const check = { name: name, mode: modeIn, win: win, score: score, lines: lines, ts: ts };
    if (signature(check) !== sig) return fail("bad signature", 403);

    const key = nameKey(name);
    const player = table.players[key] && typeof table.players[key] === "object"
      ? table.players[key]
      : blankPlayer(name);

    /* one report per battle, twice over: same id = same battle, and a
       timestamp that is not newer than the last one is a replay */
    const seenIds = Array.isArray(player.ids) ? player.ids : [];
    if (reportId !== "" && seenIds.indexOf(reportId) >= 0) {
      const [rank, of] = rankOf(table.players, modeIn, key);
      return out({ ok: true, duplicate: true, rank: rank, of: of, name: player.name });
    }
    if ((Number(player.last) || 0) >= ts) {
      const [rank, of] = rankOf(table.players, modeIn, key);
      return out({ ok: true, duplicate: true, rank: rank, of: of, name: player.name });
    }
    if (reportId !== "") player.ids = seenIds.concat([reportId]).slice(-20);

    player.name = name;
    player.last = ts;
    if (!player.duel) player.duel = { wins: 0, losses: 0, best: 0 };
    if (!player.group) player.group = { wins: 0, losses: 0, best: 0 };
    if (!player.solo) player.solo = { wins: 0, losses: 0, best: 0 };

    /* a solo run is a score, not a battle: it never counts as a win, and it
       never touches the duel/group tally, so the board's win column stays true */
    if (modeIn === "solo") {
      player.solo.wins = (Number(player.solo.wins) || 0) + 1;
      if (score > (Number(player.solo.best) || 0)) player.solo.best = score;
      table.players[key] = player;
      table.updated = now;
      if (!await writeTable(env, table)) return fail("could not save the table", 500);
      const [srank, sof] = rankOf(table.players, "solo", key);
      return out({
        ok: true,
        duplicate: false,
        rank: srank,
        of: sof,
        you: viewRow(player, "solo", srank),
        rows: sortedRows(table.players, "solo", 10)
      });
    }

    if (win === 1) {
      player.wins = (Number(player.wins) || 0) + 1;
      player[modeIn].wins = (Number(player[modeIn].wins) || 0) + 1;
      player.streak = (Number(player.streak) || 0) + 1;
      if (player.streak > (Number(player.bestStreak) || 0)) player.bestStreak = player.streak;
    } else {
      player.losses = (Number(player.losses) || 0) + 1;
      player[modeIn].losses = (Number(player[modeIn].losses) || 0) + 1;
      player.streak = 0;
    }
    if (score > (Number(player.best) || 0)) player.best = score;
    if (score > (Number(player[modeIn].best) || 0)) player[modeIn].best = score;

    table.players[key] = player;
    table.updated = now;

    /* keep the value bounded — drop the weakest players when it overflows */
    const keys = Object.keys(table.players);
    if (keys.length > MAX_PLAYERS) {
      keys.sort((a, b) => {
        const wa = Number(table.players[a].wins) || 0, wb = Number(table.players[b].wins) || 0;
        if (wa !== wb) return wb - wa;
        return (Number(table.players[b].best) || 0) - (Number(table.players[a].best) || 0);
      });
      const kept = {};
      keys.slice(0, MAX_PLAYERS).forEach(k => { kept[k] = table.players[k]; });
      table.players = kept;
    }

    if (!await writeTable(env, table)) return fail("could not save the table", 500);

    const [rank, of] = rankOf(table.players, modeIn, key);
    return out({
      ok: true,
      duplicate: false,
      rank: rank,
      of: of,
      you: viewRow(player, modeIn, rank),
      rows: sortedRows(table.players, modeIn, 10)
    });
  }

  /* ------------------------------------------------------------- wipe it */
  if (action === "reset") {
    /* POST {key} from a script, or ?action=reset&key=… from a browser tab.
       The body may narrow it down instead of clearing the season:
         {key, mode}         one board, every player      (God mode · all)
         {key, mode, name}   one board, one player        (God mode · a row)
       A win is the only thing that ever moves a rank, so this is the one place
       a rank can come down: zero the wins and the tier follows them. Losses go
       with them, and the totals are added up again from the two battle boards
       so ?mode=all keeps saying the truth. A best score is a score, not a
       rank, and it stays. */
    if (request.method !== "POST" && request.method !== "GET") return fail("reset must be POST or GET", 405);
    let body = null;
    try { body = await request.json(); } catch (e) { body = null; }
    const key = String((body && body.key) || url.searchParams.get("key") || "");
    if (key !== LB_SECRET) return fail("nope", 403);

    const boardIn = String((body && body.mode) || url.searchParams.get("mode") || "").toLowerCase();
    if (boardIn === "") {
      await writeTable(env, { updated: Math.floor(Date.now() / 1000), players: {} });
      return out({ ok: true, cleared: true, mode: "all" });
    }
    if (["duel", "group", "solo"].indexOf(boardIn) < 0) return fail("unknown mode");

    const nameIn = cleanName((body && body.name) || url.searchParams.get("name") || "");
    const target = nameIn === "" ? "" : nameKey(nameIn);
    let cleared = 0;
    Object.keys(table.players).forEach(k => {
      if (target !== "" && k !== target) return;
      const p = table.players[k];
      if (!p || typeof p !== "object" || !p[boardIn]) return;
      const slot = p[boardIn];
      if (!(Number(slot.wins) || 0) && !(Number(slot.losses) || 0)) return;
      slot.wins = 0;
      slot.losses = 0;
      cleared += 1;
      p.duel = p.duel || { wins: 0, losses: 0, best: 0 };
      p.group = p.group || { wins: 0, losses: 0, best: 0 };
      p.wins = (Number(p.duel.wins) || 0) + (Number(p.group.wins) || 0);
      p.losses = (Number(p.duel.losses) || 0) + (Number(p.group.losses) || 0);
      p.best = Math.max(Number(p.duel.best) || 0, Number(p.group.best) || 0);
      p.streak = 0;
    });
    table.updated = Math.floor(Date.now() / 1000);
    if (!await writeTable(env, table)) return fail("could not save the table", 500);
    return out({
      ok: true,
      cleared: true,
      mode: boardIn,
      name: nameIn,
      reset: cleared,
      players: Object.keys(table.players).length,
      rows: sortedRows(table.players, boardIn, 10)
    });
  }

  /* --------------------------------------------------- match history */
  /* The public copy of the match window: who fought whom, and who won.
     GET is open to anyone — no signature, no name, no login. POST appends
     signed rows; one bad row refuses the whole post. The window holds the
     newest MAX_HIST_ROWS battles: a phone's own list is the full record,
     this is the copy everyone can read. */
  if (action === "history") {
    const hist = await readHist(env);

    if (request.method === "GET" || request.method === "HEAD") {
      await rateLimit(env, ip, RATE_READS, "hist");
      const limit = Math.max(1, Math.min(MAX_HIST_LIMIT,
        parseInt(url.searchParams.get("limit") || String(MAX_HIST_LIMIT), 10) || MAX_HIST_LIMIT));
      return out({
        ok: true,
        updated: Number(hist.updated) || 0,
        total: hist.rows.length,
        rows: hist.rows.slice(-limit)
      });
    }
    if (request.method !== "POST") return fail("history must be GET or POST", 405);
    await rateLimit(env, ip, RATE_REPORTS, "hist");

    let input = null;
    try { input = await request.json(); } catch (e) { input = null; }
    if (!input || typeof input !== "object") return fail("bad body");
    const rowsIn = Array.isArray(input.rows) ? input.rows : null;
    if (!rowsIn || !rowsIn.length) return fail("no rows");
    if (rowsIn.length > MAX_HIST_POST) return fail("too many rows");

    const now = Math.floor(Date.now() / 1000);
    const ts = parseInt(input.ts, 10) || 0;
    if (ts < now - TS_SKEW || ts > now + TS_SKEW) return fail("stale post");
    const sig = String(input.sig || "").slice(0, 16).toLowerCase();
    if (histSig(rowsIn, ts) !== sig) return fail("bad signature", 403);

    /* the signature covered the rows exactly as sent; only now are they
       cleaned and judged, and one bad row refuses the whole post */
    const clean = [];
    for (const raw of rowsIn) {
      const row = histRow(raw, now);
      if (!row) return fail("bad row");
      clean.push(row);
    }

    const seen = new Set(hist.rows.map(r => r.k));
    let added = 0;
    clean.forEach(row => {
      if (seen.has(row.k)) return;
      seen.add(row.k);
      hist.rows.push(row);
      added += 1;
    });
    if (added) {
      hist.rows.sort((a, b) => (a.at || 0) - (b.at || 0));
      if (hist.rows.length > MAX_HIST_ROWS) hist.rows = hist.rows.slice(-MAX_HIST_ROWS);
      hist.updated = now;
      if (!await writeHist(env, hist)) return fail("could not save the history", 500);
    }
    return out({ ok: true, added: added, total: hist.rows.length, rows: hist.rows.slice(-MAX_HIST_LIMIT) });
  }

  /* ------------------------------------------------- the maker's logins */
  /* Every phone posts its own visits, signed. Reading needs the shared key —
     the game only asks from God mode, so the log is for the maker. The window
     keeps the newest MAX_LOGINS visits; the phones keep their own full lists. */
  if (action === "logins") {
    const log = await readLogins(env);

    if (request.method === "GET" || request.method === "HEAD") {
      const key = String(url.searchParams.get("key") || "");
      if (key !== LB_SECRET) return fail("nope", 403);
      await rateLimit(env, ip, RATE_READS, "logins");
      const limit = Math.max(1, Math.min(MAX_LOGIN_LIMIT,
        parseInt(url.searchParams.get("limit") || String(MAX_LOGIN_LIMIT), 10) || MAX_LOGIN_LIMIT));
      return out({
        ok: true,
        updated: Number(log.updated) || 0,
        total: log.rows.length,
        rows: log.rows.slice(-limit)
      });
    }
    if (request.method !== "POST") return fail("logins must be GET or POST", 405);
    await rateLimit(env, ip, RATE_REPORTS, "logins");

    let input = null;
    try { input = await request.json(); } catch (e) { input = null; }
    if (!input || typeof input !== "object") return fail("bad body");

    /* the maker's Clear: same shared key as a reset, empties this box too */
    if (input.clear === true || input.clear === 1 || input.clear === "1") {
      if (String(input.key || "") !== LB_SECRET) return fail("nope", 403);
      if (!await writeLogins(env, { updated: Math.floor(Date.now() / 1000), rows: [] })) {
        return fail("could not save the log", 500);
      }
      return out({ ok: true, cleared: true });
    }

    const rowsIn = Array.isArray(input.rows) ? input.rows : null;
    if (!rowsIn || !rowsIn.length) return fail("no rows");
    if (rowsIn.length > MAX_LOGIN_POST) return fail("too many rows");

    const now = Math.floor(Date.now() / 1000);
    const ts = parseInt(input.ts, 10) || 0;
    if (ts < now - TS_SKEW || ts > now + TS_SKEW) return fail("stale post");
    const sig = String(input.sig || "").slice(0, 16).toLowerCase();
    if (loginSig(rowsIn, ts) !== sig) return fail("bad signature", 403);

    const clean = [];
    for (const raw of rowsIn) {
      const row = loginRow(raw, now);
      if (!row) return fail("bad row");
      clean.push(row);
    }

    const before = log.rows.length;
    const merged = loginMerge(log.rows, clean);
    let added = merged.length - before;
    /* merging can replace rows without growing the list: count the keys that
       are actually new, so a fresher time alone still reads as progress */
    if (added <= 0) {
      const keys = new Set(log.rows.map(r => r.id + "|" + Math.round(r.at || 0)));
      added = clean.filter(r => !keys.has(r.id + "|" + Math.round(r.at || 0))).length;
    }
    if (merged.length) {
      if (merged.length > MAX_LOGINS) merged.splice(0, merged.length - MAX_LOGINS);
      const changed = JSON.stringify(merged) !== JSON.stringify(log.rows);
      if (changed) {
        log.rows = merged;
        log.updated = now;
        if (!await writeLogins(env, log)) return fail("could not save the log", 500);
      }
    }
    return out({ ok: true, added: added, total: log.rows.length, rows: log.rows.slice(-MAX_LOGIN_LIMIT) });
  }

  /* --------------------------------------------------- decision packet */
  /* The newest decision packet for the Dispatch Deck: the master prompt, the
     rules file and the decision ledger, in one file. GET is open to anyone,
     the same posture as the match history — a decision packet is not a
     secret and every copy of the desk needs it. POST stores a new packet and
     it needs the key that lives in the Worker settings as DISPATCH_KEY, never
     the public ladder secret, because this one changes how calls are routed. */
  if (action === "decisions") {
    if (request.method === "GET" || request.method === "HEAD") {
      await rateLimit(env, ip, RATE_READS, "dec");
      let packet = null;
      try { packet = await env.LADDER.get("decisions", "json"); } catch (e) { packet = null; }
      return out({ ok: true, packet: packet });
    }
    if (request.method !== "POST") return fail("GET or POST here", 405);

    const key = (env && env.DISPATCH_KEY) || "";
    if (!key) return fail("set DISPATCH_KEY in the Worker settings before a packet can be stored", 500);

    let body = null;
    try { body = await request.json(); } catch (e) { return fail("the body was not JSON", 400); }
    if (!body || !body.packet) return fail("no packet in the body", 400);
    const ts = String(body.ts == null ? "" : body.ts);
    if (dispSig(body.packet, ts, key) !== String(body.sig || "")) return fail("bad signature", 403);

    const packet = body.packet;
    if (!packet || typeof packet !== "object") return fail("the packet is not an object", 400);
    if (!Array.isArray(packet.decisions)) return fail("the packet has no decisions", 400);
    if (packet.decisions.length > 200) return fail("too many decisions", 400);

    await env.LADDER.put("decisions", JSON.stringify(packet));
    return out({ ok: true, build: packet.build || "?", updated: packet.updated || "?", decisions: packet.decisions.length });
  }

  return fail("unknown action", 404);
}

export default { fetch: handle };
export { lbHash, dispSig };
