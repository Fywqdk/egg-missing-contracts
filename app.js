/* Missing Contracts – logic ported from wasmegg-carpet/egg (past-contracts, eicoop), MIT licence; see README.md and LICENSE-wasmegg. */
'use strict';

const CLIENT_VERSION = 72;
const APP_VERSION = '1.35.7';
const APP_BUILD = '111343';
const PLATFORM_STRING = 'IOS';
const PLATFORM_IOS = 1;
const DAY = 86400;
const ORIGINAL_VALID = 21 * DAY; // from past-contracts/contracts.ts
const LEGGACY_VALID = 7 * DAY;

const RT = { CASH: 1, GOLD: 2, SOUL_EGGS: 3, PE: 4, EPIC: 5, PIGGY_FILL: 6, PIGGY_MULT: 7, PIGGY_LVL: 8, BOOST: 9,
  BOOST_TOKEN: 10, ARTIFACT: 11, ARTIFACT_CASE: 12, CHICKEN: 13, SHELL_SCRIPT: 14, VIRTUE_GEM: 15 };
const GRADES = { 1: 'C', 2: 'B', 3: 'A', 4: 'AA', 5: 'AAA' };

const EPIC_NAMES = { hold_to_hatch: 'Hold to Hatch', epic_hatchery: 'Epic Hatchery', epic_internal_incubators: 'Epic Int. Hatcheries',
  video_doubler_time: 'Video Doubler Time', epic_clucking: 'Epic Clucking', epic_multiplier: 'Epic Multiplier',
  cheaper_contractors: 'Cheaper Contractors', bust_unions: 'Bust Unions', cheaper_research: 'Lab Upgrade',
  silo_capacity: 'Silo Capacity', int_hatch_sharing: 'Internal Hatchery Sharing', int_hatch_calm: 'Internal Hatchery Calm',
  accounting_tricks: 'Accounting Tricks', soul_eggs: 'Soul Food', prestige_bonus: 'Prestige Bonus', drone_rewards: 'Drone Rewards',
  epic_egg_laying: 'Epic Comfy Nests', transportation_lobbyist: 'Transportation Lobbyists', prophecy_bonus: 'Prophecy Bonus',
  hold_to_research: 'Hold to Research', afx_mission_time: 'FTL Drive Upgrades' };
const BOOST_NAMES = { jimbos_blue: "Jimbo's excellent (2x 1h)", jimbos_blue_v2: "Jimbo's excellent (3x 20m)", jimbos_blue_big: "Jimbo's excellent (3x 4h)",
  jimbos_purple: "Jimbo's premium (10x 30m)", jimbos_purple_v2: "Jimbo's premium (10x 15m)", jimbos_purple_big: "Jimbo's premium (10x 3h)",
  jimbos_orange: "Jimbo's best (50x 10m)", jimbos_orange_big: "Jimbo's best (50x 2h)", subsidy_application: 'Subsidy application',
  blank_check: 'Blank check', money_printer: 'Money printer', tachyon_prism_blue: 'Tachyon prism (10x 30m)',
  tachyon_prism_blue_v2: 'Tachyon prism (10x 10m)', tachyon_prism_blue_big: 'Large tachyon prism (10x 4h)',
  tachyon_prism_purple: 'Powerful tachyon prism (100x 20m)', tachyon_prism_purple_v2: 'Powerful tachyon prism (100x 10m)',
  tachyon_prism_purple_big: 'Epic tachyon prism (100x 2h)', tachyon_prism_orange: 'Legendary tachyon prism (1000x 10m)',
  tachyon_prism_orange_big: 'Supreme tachyon prism (1000x 1h)', soul_beacon_blue: 'Soul beacon (5x 1h)', soul_beacon_blue_v2: 'Soul beacon (5x 30m)',
  soul_beacon_purple: 'Epic soul beacon (50x 30m)', soul_beacon_purple_v2: 'Epic soul beacon (50x 20m)', soul_beacon_orange: 'Legendary soul beacon (500x 10m)',
  boost_beacon_blue: 'Boost beacon (2x 30m)', boost_beacon_purple: 'Epic boost beacon (10x 10m)', boost_beacon_blue_big: 'Large boost beacon (5x 1h)',
  boost_beacon_orange: 'Legendary boost beacon (50x 10m)', soul_mirror_blue: 'Soul mirror (10m)', soul_mirror_purple: 'Epic soul mirror (1h)',
  soul_mirror_orange: 'Legendary soul mirror (1d)', quantum_bulb: 'Quantum warming bulb', dilithium_bulb: 'Dilithium warming bulb' };

// Demo mode: on static hosting (GitHub Pages) there is no server.py to forward
// Auxbrain API calls, so the page shows a saved snapshot instead. Add ?demo to
// try it locally.
const DEMO = location.hostname.endsWith('github.io') || new URLSearchParams(location.search).has('demo');
const DATA_URL = DEMO
  ? { // both allow cross-origin requests, so they can be fetched straight from the browser
      contracts: 'https://raw.githubusercontent.com/wasmegg-carpet/egg/main/periodicals/data/contracts.json',
      magma: 'https://docs.google.com/spreadsheets/d/12S27vKAJW4P1odWh0CtfEZftv5rI9m2VG6A4122qkrA/export?format=csv&gid=586558902',
      customEggs: 'https://raw.githubusercontent.com/wasmegg-carpet/egg/main/periodicals/data/customeggs.json',
    }
  : { contracts: 'data/contracts.json', magma: 'data/magma.csv', customEggs: 'data/customeggs.json' }; // served and cached by server.py
const DEMO_SNAPSHOT = 'demo-snapshot.json';

let ROOT = null;   // protobuf root
let CATALOG = null; // { byId: Map<id, {latest, offerings:[{start,end}]}> }

// ---------- protobuf helpers ----------
const b64ToBytes = s => Uint8Array.from(atob(s.trim()), c => c.charCodeAt(0));
function bytesToB64(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
const toObj = (T, msg) => T.toObject(msg, { longs: Number, enums: Number, defaults: false, arrays: true });

async function inflate(bytes) {
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function decode(typeName, b64, authenticated) {
  let bytes = b64ToBytes(b64);
  if (authenticated) {
    const wrap = toObj(ROOT.lookupType('ei.AuthenticatedMessage'), ROOT.lookupType('ei.AuthenticatedMessage').decode(bytes));
    if (!wrap.message) throw new Error('Empty response from the server.');
    bytes = wrap.compressed ? await inflate(wrap.message) : wrap.message;
  }
  const T = ROOT.lookupType(typeName);
  return toObj(T, T.decode(bytes));
}

function encode(typeName, obj) {
  const T = ROOT.lookupType(typeName);
  return bytesToB64(T.encode(T.fromObject(obj)).finish());
}

const basicRequestInfo = eid => ({ eiUserId: eid, clientVersion: CLIENT_VERSION, version: APP_VERSION, build: APP_BUILD, platform: PLATFORM_STRING });

async function api(endpoint, payloadB64) {
  const resp = await fetch('api' + endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'data=' + encodeURIComponent(payloadB64),
  });
  const text = await resp.text();
  if (!resp.ok) throw new Error(`${endpoint}: HTTP ${resp.status} ${text.slice(0, 200)}`);
  return text;
}

async function fetchBackup(eid) {
  const payload = encode('ei.EggIncFirstContactRequest', {
    rinfo: basicRequestInfo(''), eiUserId: eid, deviceId: 'missing-contracts', clientVersion: CLIENT_VERSION, platform: PLATFORM_IOS,
  });
  const resp = await decode('ei.EggIncFirstContactResponse', await api('/ei/bot_first_contact', payload), false);
  if (resp.errorCode || !resp.backup) throw new Error(resp.errorMessage || 'No backup found for this ID.');
  return resp.backup;
}

async function fetchArchive(eid) {
  const payload = encode('ei.BasicRequestInfo', basicRequestInfo(eid));
  return decode('ei.ContractsArchive', await api('/ei_ctx/get_contracts_archive', payload), true);
}

// ---------- active co-ops (as in wasmegg-carpet/egg eicoop) ----------
const COOP_TRACKER = 'https://eicoop-carpet.netlify.app';

async function fetchCoopStatus(eid, contractId, coopCode) {
  const payload = encode('ei.ContractCoopStatusRequest', {
    rinfo: basicRequestInfo(eid), contractIdentifier: contractId, coopIdentifier: coopCode, userId: eid,
    clientVersion: CLIENT_VERSION, clientTimestamp: Date.now() / 1000,
  });
  // /ei/coop_status_bot requires an approved bot ID; the regular endpoint works for members of the co-op.
  const text = await api('/ei/coop_status', payload);
  try { return await decode('ei.ContractCoopStatusResponse', text, true); }
  catch { return decode('ei.ContractCoopStatusResponse', text, false); }
}

// Expected completion time calculated as in eicoop (CoopStatus/ContractLeagueStatus):
// total rate = sum of contributionRate; "offline adjusted" adds each player's eggs
// since their last sync (at most 30 h), like the tracker's default view.
function coopEta(cs, goals) {
  const contributors = cs.contributors || [];
  const eggsPerHour = contributors.reduce((s, c) => s + (c.contributionRate || 0) * 3600, 0);
  const laid = cs.totalAmount || 0;
  const offline = contributors.reduce((s, c) => {
    const secs = -(c.farmInfo?.timestamp ?? 0);
    return s + (c.contributionRate || 0) * 3600 * Math.min(Math.max(secs, 0) / 3600, 30);
  }, 0);
  const target = goals[goals.length - 1]?.targetAmount || 0;
  const adjusted = Math.min(laid + offline, target);
  const remaining = cs.secondsRemaining ?? 0;
  const at = Date.now(); // when this status was measured
  if (cs.allGoalsAchieved || adjusted >= target) return { done: true, remaining, at };
  const eta = eggsPerHour > 0 ? ((target - adjusted) / eggsPerHour) * 3600 : Infinity;
  return { done: false, eta, remaining, onTrack: remaining > 0 && eta <= remaining, expired: remaining <= 0, at };
}

async function loadCoops(eid, active, grade) {
  const out = new Map();
  await Promise.all(active.map(async lc => {
    const id = lc.contract?.identifier ?? lc.contractIdentifier;
    const code = lc.coopIdentifier;
    if (!id) return;
    const info = { url: code ? `${COOP_TRACKER}/${encodeURIComponent(id)}/${encodeURIComponent(code)}/` : null, code };
    out.set(id, info);
    if (!code) return;
    try {
      const cs = await fetchCoopStatus(eid, id, code);
      if (cs.responseStatus && cs.responseStatus !== 0) throw new Error(`status ${cs.responseStatus}`);
      const goals = goalsFor(lc.contract || CATALOG.byId.get(id)?.latest || {}, cs.grade || lc.grade || grade);
      if (goals.length) info.status = coopEta(cs, goals);
    } catch (err) { console.warn(`coop_status ${id}/${code}:`, err); }
  }));
  return out;
}

// ---------- contract catalogue (as in past-contracts/contracts.ts) ----------
async function loadCatalog() {
  const raw = await (await fetch(DATA_URL.contracts)).json();
  const T = ROOT.lookupType('ei.Contract');
  const list = raw.filter(c => c.proto).map(c => toObj(T, T.decode(b64ToBytes(c.proto))))
    .filter(c => c.identifier && !c.debug)
    .sort((a, b) => a.expirationTime - b.expirationTime);
  const byId = new Map();
  for (const c of list) {
    let e = byId.get(c.identifier);
    const first = !e;
    if (!e) byId.set(c.identifier, (e = { latest: c, offerings: [] }));
    const start = c.startTime || c.expirationTime - (first ? ORIGINAL_VALID : LEGGACY_VALID);
    e.offerings.push({ start, end: c.expirationTime });
    e.latest = c;
  }
  return { byId };
}

function goalsFor(contract, grade) {
  if (contract.gradeSpecs?.length) {
    const g = contract.gradeSpecs[(grade > 0 ? grade : 1) - 1]?.goals;
    if (g?.length) return g;
  }
  if (contract.goalSets?.length) return contract.goalSets[0].goals; // elite
  return contract.goals || [];
}

// ---------- colleggtibles (as in wasmegg-carpet/egg lib/collegtibles.ts) ----------
// A colleggtible's tier is set by the largest farm reached on any contract with that
// custom egg: 10M, 100M, 1B and 10B chickens give tiers 1–4.
const FARM_SIZE_TIERS = [1e7, 1e8, 1e9, 1e10];
const FARM_SIZE_LABELS = ['10M', '100M', '1B', '10B'];
const DIMENSION_NAMES = { 1: 'Earnings', 2: 'Away earnings', 3: 'Internal hatchery rate', 4: 'Egg laying rate',
  5: 'Shipping capacity', 6: 'Hab capacity', 7: 'Vehicle cost', 8: 'Hab cost', 9: 'Research cost' };
let CUSTOM_EGGS = null; // Map<eggId, { name, effect, values: [t1..t4] }>

async function loadCustomEggs() {
  const raw = await (await fetch(DATA_URL.customEggs)).json();
  const T = ROOT.lookupType('ei.CustomEgg');
  const map = new Map();
  for (const b64 of raw) {
    const e = toObj(T, T.decode(b64ToBytes(b64)));
    if (!e.identifier || !e.buffs?.length) continue;
    map.set(e.identifier, { name: titleCase(e.name || e.identifier), effect: DIMENSION_NAMES[e.buffs[0].dimension] || '?', values: e.buffs.map(b => b.value) });
  }
  return map;
}

const tierFor = farm => FARM_SIZE_TIERS.findLastIndex(t => farm >= t) + 1; // 0–4
function buffText(effect, value) {
  const pct = Math.round((value - 1) * 1000) / 10;
  return `${effect} ${pct >= 0 ? '+' : '−'}${Math.abs(pct)}%`;
}
const customEggOf = id => CATALOG.byId.get(id)?.latest.customEggId;

// ---------- Magma's contract predictor (Google Sheet, "Contracts List" tab) ----------
let MAGMA = null; // Map<contractId, { date: sec, ultra: bool }>

function parseCSV(text) {
  const rows = []; let row = [], field = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else q = false; } else field += ch;
    } else if (ch === '"') q = true;
    else if (ch === ',') { row.push(field); field = ''; }
    else if (ch === '\n') { row.push(field.replace(/\r$/, '')); rows.push(row); row = []; field = ''; }
    else field += ch;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  return rows;
}

async function loadMagma() {
  const resp = await fetch(DATA_URL.magma);
  if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
  const [header, ...rows] = parseCSV(await resp.text());
  const col = name => header.findIndex(h => h.trim().toLowerCase() === name);
  const iId = col('contract id'), iDate = col('predicted date'), iUltra = col('predicted ultra');
  if (iId < 0 || iDate < 0) throw new Error('Unexpected format in the Magma sheet');
  const map = new Map();
  for (const r of rows) {
    const id = r[iId]?.trim(), d = r[iDate]?.trim();
    if (!id || !/^\d{4}-\d{2}-\d{2}$/.test(d)) continue;
    map.set(id, { date: Date.parse(d + 'T00:00:00Z') / 1000, ultra: (r[iUltra] || '').trim().toUpperCase() === 'YES' });
  }
  return map;
}

// ---------- prediction ----------
// Primarily Magma's predictor; a history-based estimate as fallback for contracts
// not in the sheet (or where the sheet is outdated for that particular contract).
function predict(entry, nowSec) {
  const offs = entry.offerings;
  const last = offs[offs.length - 1];
  if (last.end > nowSec && last.start <= nowSec) return { status: 'now', date: last.end, text: 'Available now – expires on this date' };
  if (last.start > nowSec) return { status: 'soon', date: last.start, text: 'Announced' };
  const m = MAGMA?.get(entry.latest.identifier);
  // If the contract has run after (or close to) Magma's date, the row is outdated.
  if (m && last.start < m.date - 7 * DAY) {
    const ultra = m.ultra ? ' · expected as Ultra' : '';
    if (m.date + 7 * DAY < nowSec) return { status: 'overdue', date: m.date, text: `Magma – overdue, may return any time${ultra}`, ultra: m.ultra };
    return { status: 'predicted', date: m.date, text: `Magma's predictor${ultra}`, ultra: m.ultra };
  }
  return historyPredict(offs, last, nowSec);
}

function historyPredict(offs, last, nowSec) {
  if (offs.length < 2) return { status: 'unknown', date: null, text: 'Not in the Magma sheet, never re-released' };
  const gaps = [];
  for (let i = 1; i < offs.length; i++) gaps.push(offs[i].start - offs[i - 1].start);
  const avg = gaps.reduce((a, b) => a + b, 0) / gaps.length;
  const next = last.start + avg;
  if (next < nowSec) return { status: 'overdue', date: next, text: 'Own estimate (history) – overdue' };
  return { status: 'predicted', date: next, text: `Own estimate: avg. ${Math.round(avg / DAY)} days between releases` };
}

// ---------- analysis ----------
function analyze(backup, archive) {
  const active = backup.contracts?.contracts || [];
  const past = archive?.archive || backup.contracts?.archive || [];
  const played = new Map();
  for (const lc of [...past, ...active]) {
    const id = lc.contract?.identifier ?? lc.contractIdentifier;
    if (!id) continue;
    const prev = played.get(id);
    if (!prev || (lc.numGoalsAchieved || 0) >= (prev.numGoalsAchieved || 0)) played.set(id, lc);
  }
  const graded = past.filter(c => c.grade).sort((a, b) => (b.timeAccepted || 0) - (a.timeAccepted || 0));
  const detectedGrade = graded[0]?.grade || 5;
  const running = active.filter(lc => lc.accepted && !lc.cancelled);
  const eggFarm = new Map(); // custom egg id -> largest farm reached
  for (const lc of [...past, ...active]) {
    const id = lc.contract?.identifier ?? lc.contractIdentifier;
    const egg = lc.contract?.customEggId || (id && customEggOf(id));
    if (egg) eggFarm.set(egg, Math.max(eggFarm.get(egg) || 0, lc.maxFarmSizeReached || 0));
  }
  return { played, detectedGrade, name: backup.userName, active: running, coops: new Map(), eggFarm };
}

function colleggtibleFor(c, state) {
  const def = c.customEggId && CUSTOM_EGGS?.get(c.customEggId);
  if (!def) return null;
  const tier = tierFor(state.eggFarm.get(c.customEggId) || 0);
  return { ...def, id: c.customEggId, tier, maxed: tier >= FARM_SIZE_TIERS.length };
}

function buildRows(state, grade) {
  const now = Date.now() / 1000;
  const rows = [];
  for (const [id, entry] of CATALOG.byId) {
    const c = entry.latest;
    const goals = goalsFor(c, grade);
    if (!goals.length) continue;
    const lc = state.played.get(id);
    const done = lc ? lc.numGoalsAchieved || 0 : 0;
    if (lc && done >= goals.length) continue;
    rows.push({
      id, contract: c, kind: lc ? 'incomplete' : 'never', coop: state.coops.get(id) || null, cegg: colleggtibleFor(c, state),
      done, goals, missingGoals: goals.slice(done),
      prediction: predict(entry, now), offerings: entry.offerings.length,
    });
  }
  return rows;
}

// ---------- formatting ----------
const UNITS = ['', 'K', 'M', 'B', 'T', 'q', 'Q', 's', 'S', 'o', 'N', 'd', 'U', 'D', 'Td', 'qd', 'Qd', 'sd', 'Sd', 'Od', 'Nd'];
function fmt(v) {
  if (!isFinite(v)) return String(v);
  if (Math.abs(v) < 1000) return String(Math.round(v * 100) / 100);
  const i = Math.min(Math.floor(Math.log10(Math.abs(v)) / 3), UNITS.length - 1);
  return (v / 10 ** (i * 3)).toFixed(3).replace(/\.?0+$/, '') + UNITS[i];
}
const titleCase = s => s.toLowerCase().replace(/_/g, ' ').replace(/\b\w/g, m => m.toUpperCase());
function rewardText(g) {
  const sub = g.rewardSubType || '';
  const amt = g.rewardAmount ?? 0;
  switch (g.rewardType) {
    case RT.GOLD: return `${fmt(amt)} Golden eggs`;
    case RT.SOUL_EGGS: return `${fmt(amt)} Soul eggs`;
    case RT.PE: return `${fmt(amt)} Egg of Prophecy`;
    case RT.EPIC: return `${fmt(amt)}× ${EPIC_NAMES[sub] || sub}`;
    case RT.PIGGY_FILL: return `Piggy +${fmt(amt)}`;
    case RT.PIGGY_MULT: return `Piggy ×${fmt(amt)}`;
    case RT.PIGGY_LVL: return `Piggy level +${fmt(amt)}`;
    case RT.BOOST: return `${fmt(amt)}× ${BOOST_NAMES[sub] || sub}`;
    case RT.BOOST_TOKEN: return `${fmt(amt)} Boost token`;
    case RT.ARTIFACT_CASE: return `${fmt(amt)}× Artifact case`;
    case RT.ARTIFACT: return `${fmt(amt)}× Artifact ${sub}`;
    case RT.SHELL_SCRIPT: return `${fmt(amt)} Tickets`;
    case RT.VIRTUE_GEM: return `${fmt(amt)} Virtue gem`;
    case RT.CASH: return `${fmt(amt)} Cash`;
    default: return `${fmt(amt)} ${sub || 'Unknown'}`;
  }
}
// Egg icons from the asset host used by Wasmegg-Carpet (lib/eggs.ts eggIconPath / lib/utils.ts iconURL).
const EGG_ICON_HOST = 'https://eggincassets.pages.dev/64/egginc/';
const EGG_ICON_FALLBACK = EGG_ICON_HOST + 'egg_unknown.png';
const EGG_ICON_EXCEPTIONS = { MEDICAL: 'medical2', IMMORTALITY: 'crispr', NEBULA: 'vision' };
function eggIcon(c) {
  if (c.customEggId) return `${EGG_ICON_HOST}egg_${c.customEggId.replace(/[-_]/g, '')}.png`;
  const name = ROOT.lookupEnum('ei.Egg').valuesById[c.egg];
  if (!name) return EGG_ICON_FALLBACK;
  return `${EGG_ICON_HOST}egg_${EGG_ICON_EXCEPTIONS[name] || name.toLowerCase().replace(/_/g, '')}.png`;
}
const eggName = (c) => c.customEggId ? titleCase(c.customEggId) : (ROOT.lookupEnum('ei.Egg').valuesById[c.egg] ? titleCase(ROOT.lookupEnum('ei.Egg').valuesById[c.egg]) : '?');
const dateFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const fmtDate = s => (s ? dateFmt.format(new Date(s * 1000)) : '–');
const esc = s => String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

// ---------- UI ----------
const $ = sel => document.querySelector(sel);
let STATE = null;
const STATUS_ORDER = { now: 0, soon: 1, overdue: 2, predicted: 3, unknown: 4 };

function render() {
  if (!STATE) return;
  const grade = Number($('#grade').value);
  const showNever = $('#f-never').checked, showInc = $('#f-incomplete').checked;
  const peOnly = $('#f-pe').checked;
  let rows = buildRows(STATE, grade).filter(r => (r.kind === 'never' ? showNever : showInc));
  if (peOnly) rows = rows.filter(r => r.missingGoals.some(g => g.rewardType === RT.PE));
  const ceggFilter = $('#f-cegg')?.value || 'all';
  if (ceggFilter === 'any') rows = rows.filter(r => r.cegg);
  if (ceggFilter === 'notmax') rows = rows.filter(r => r.cegg && !r.cegg.maxed);
  const sort = $('#sort').value;
  rows.sort((a, b) => {
    if (sort === 'pe') return pe(b) - pe(a);
    if (sort === 'name') return a.contract.name.localeCompare(b.contract.name);
    if (!!a.coop !== !!b.coop) return a.coop ? -1 : 1; // active co-ops first
    const sa = STATUS_ORDER[a.prediction.status], sb = STATUS_ORDER[b.prediction.status];
    return sa - sb || (a.prediction.date ?? Infinity) - (b.prediction.date ?? Infinity);
  });

  const totalPE = rows.reduce((s, r) => s + pe(r), 0);
  const totalGE = rows.reduce((s, r) => s + r.missingGoals.filter(g => g.rewardType === RT.GOLD).reduce((a, g) => a + g.rewardAmount, 0), 0);
  $('#summary').innerHTML = `
    <div class="stat"><b>${rows.length}</b><span>contracts missing</span></div>
    <div class="stat"><b>${rows.filter(r => r.kind === 'never').length}</b><span>never played</span></div>
    <div class="stat"><b>${rows.filter(r => r.kind === 'incomplete').length}</b><span>incomplete</span></div>
    <div class="stat"><b>${fmt(totalPE)}</b><span>Eggs of Prophecy</span></div>
    <div class="stat"><b>${fmt(totalGE)}</b><span>Golden eggs</span></div>
    <div class="stat" title="${esc(ceggSummaryTitle())}"><b>${ceggMaxedCount()}/${CUSTOM_EGGS?.size ?? 0}</b><span>colleggtibles maxed</span></div>`;

  $('#rows').innerHTML = rows.map(r => {
    const c = r.contract, p = r.prediction;
    const coop = c.maxCoopSize > 1 ? `Co-op (${c.maxCoopSize})` : 'Solo';
    return `<tr>
      <td><div class="name"><img class="egg" src="${esc(eggIcon(c))}" alt="" title="${esc(eggName(c))}" width="28" height="28" loading="lazy">${esc(c.name)}${c.ccOnly ? ' <span class="tag" title="Latest release required Ultra">Last Ultra</span>' : ''}</div>
          <div class="sub">${esc(r.id)} · ${esc(eggName(c))} · ${coop}</div>${r.cegg ? ceggTag(r.cegg) : ''}</td>
      <td><span class="tag ${r.kind}">${r.kind === 'never' ? 'Never played' : `${r.done}/${r.goals.length} goals`}</span>${r.coop ? coopTag(r.coop) : ''}</td>
      <td><ul class="rewards">${r.missingGoals.map(g => `<li class="${g.rewardType === RT.PE ? 'pe' : ''}">${esc(rewardText(g))}</li>`).join('')}</ul></td>
      <td>${r.coop ? coopCell(r.coop) : `<div class="pred ${p.status}">${p.date ? fmtDate(p.date) : '–'}</div>
          <div class="sub">${esc(p.text)} · ${r.offerings}× released</div>`}</td>
    </tr>`;
  }).join('') || '<tr><td colspan="4" class="empty">No missing contracts with the selected filters 🎉</td></tr>';
  $('#results').hidden = false;
}
const dateTimeFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const fmtDur = s => {
  const m = Math.round(s / 60), d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), mm = m % 60;
  return d ? `${d}d ${h}h` : h ? `${h}h ${mm}m` : `${mm}m`;
};
function ceggTag(e) {
  const next = e.maxed ? 'maxed' : `next tier at a ${FARM_SIZE_LABELS[e.tier]} farm (${buffText(e.effect, e.values[e.tier])})`;
  const have = e.tier ? `tier ${e.tier}/4 (${buffText(e.effect, e.values[e.tier - 1])})` : 'not started';
  return `<div><span class="tag cegg ${e.maxed ? 'maxed' : ''}" title="Colleggtible ${esc(e.name)}: ${esc(have)}; ${esc(next)}">`
    + `Colleggtible · ${esc(e.effect)} · ${e.maxed ? 'maxed ✓' : `${e.tier}/4`}</span></div>`;
}
function ceggMaxedCount() {
  if (!CUSTOM_EGGS || !STATE) return 0;
  return [...CUSTOM_EGGS.keys()].filter(id => tierFor(STATE.eggFarm.get(id) || 0) >= FARM_SIZE_TIERS.length).length;
}
function ceggSummaryTitle() {
  if (!CUSTOM_EGGS || !STATE) return '';
  return [...CUSTOM_EGGS].map(([id, d]) => `${d.name}: ${tierFor(STATE.eggFarm.get(id) || 0)}/4`).join('\n');
}
function coopTag(coop) {
  const label = coop.code ? `Active · ${esc(coop.code)}` : 'Active';
  return coop.url
    ? `<a class="tag active" href="${esc(coop.url)}" target="_blank" rel="noopener" title="Open in Wasmegg-Carpet's coop tracker">${label} ↗</a>`
    : `<span class="tag active">${label}</span>`;
}
function coopCell(coop) {
  const s = coop.status;
  const link = coop.url ? `<a href="${esc(coop.url)}" target="_blank" rel="noopener">Coop tracker ↗</a>` : 'Solo';
  if (!s) return `<div class="pred now">Active</div><div class="sub">Completion time unknown · ${link}</div>`;
  if (s.done) return `<div class="pred now">All goals reached</div><div class="sub">${link}</div>`;
  const at = s.at ?? Date.now();
  const ends = at + s.remaining * 1000;
  if (s.expired) return `<div class="pred overdue">Time has run out</div><div class="sub">${link}</div>`;
  if (!isFinite(s.eta)) return `<div class="pred overdue">No production</div><div class="sub">Expires ${dateTimeFmt.format(ends)} · ${link}</div>`;
  const cls = s.onTrack ? 'now' : 'overdue';
  return `<div class="pred ${cls}">${dateTimeFmt.format(at + s.eta * 1000)}</div>
    <div class="sub">Expected to finish in ${fmtDur(s.eta)} · ${s.onTrack ? 'on track' : `won't make it – expires ${dateTimeFmt.format(ends)}`} · ${link}</div>`;
}
const pe = r => r.missingGoals.filter(g => g.rewardType === RT.PE).reduce((a, g) => a + g.rewardAmount, 0);

async function run(e) {
  e?.preventDefault();
  const eid = $('#eid').value.trim();
  if (!/^EI\d{16}$/.test(eid)) return setStatus('Enter a valid Egg, Inc. ID (EI followed by 16 digits).', true);
  try { localStorage.setItem('eid', eid); } catch {}
  $('#go').disabled = true;
  try {
    const magmaNote = await loadShared();
    setStatus('Fetching player data…');
    const [backup, archive] = await Promise.all([fetchBackup(eid), fetchArchive(eid).catch(() => null)]);
    STATE = analyze(backup, archive);
    $('#grade').value = String(STATE.detectedGrade);
    if (STATE.active.length) {
      setStatus('Fetching status for active co-ops…');
      STATE.coops = await loadCoops(eid, STATE.active, STATE.detectedGrade);
    }
    setStatus(`${STATE.name ? esc(STATE.name) + ' – ' : ''}${STATE.played.size} contracts played. Grade detected as ${GRADES[STATE.detectedGrade]}.${archive ? '' : ' (Could not fetch the archive – using backup.)'}${magmaNote}`);
    render();
  } catch (err) {
    console.error(err);
    setStatus(`Error: ${esc(err.message)}`, true);
  } finally {
    $('#go').disabled = false;
  }
}
async function loadShared() {
  setStatus('Loading contract data…');
  if (!ROOT) ROOT = await protobuf.load('ei.proto');
  if (!CATALOG) CATALOG = await loadCatalog();
  if (!CUSTOM_EGGS) {
    try { CUSTOM_EGGS = await loadCustomEggs(); } catch (err) { console.warn('custom eggs:', err); CUSTOM_EGGS = new Map(); }
  }
  if (!MAGMA) {
    try { MAGMA = await loadMagma(); } catch (err) { console.warn(err); return ' Could not fetch the Magma sheet – using release history.'; }
  }
  return '';
}

// Demo snapshot: only what the page needs (contracts played with goals reached,
// grade, active co-op status) – not the player's backup.
async function runDemo() {
  try {
    const magmaNote = await loadShared();
    const snap = await (await fetch(DEMO_SNAPSHOT)).json();
    STATE = {
      name: snap.name, detectedGrade: snap.grade, active: [],
      played: new Map(snap.played.map(([id, goals]) => [id, { numGoalsAchieved: goals }])),
      coops: new Map(snap.coops.map(c => [c.id, { ...c, status: c.status && { ...c.status, eta: c.status.eta ?? Infinity } }])),
      eggFarm: new Map(snap.eggFarm || []),
    };
    $('#grade').value = String(STATE.detectedGrade);
    const taken = new Date(snap.takenAt).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });
    setStatus(`<b>Demo</b> – snapshot of ${esc(STATE.name)}'s account taken ${esc(taken)} (${STATE.played.size} contracts played, grade ${GRADES[STATE.detectedGrade]}). Expected dates are live from Magma's sheet; co-op times are as of the snapshot.${magmaNote}`);
    render();
  } catch (err) {
    console.error(err);
    setStatus(`Error: ${esc(err.message)}`, true);
  }
}

// Run exportSnapshot() in the console after a live lookup to make a new demo-snapshot.json.
window.exportSnapshot = () => JSON.stringify({
  takenAt: new Date().toISOString(), name: STATE.name, grade: STATE.detectedGrade,
  played: [...STATE.played].map(([id, lc]) => [id, lc.numGoalsAchieved || 0]),
  coops: [...STATE.coops].map(([id, c]) => ({ id, code: c.code, url: c.url, status: c.status ? { ...c.status, eta: isFinite(c.status.eta) ? c.status.eta : null } : null })),
  eggFarm: [...STATE.eggFarm],
});

function setStatus(html, isError = false) { const s = $('#status'); s.innerHTML = html; s.classList.toggle('error', isError); }

document.addEventListener('DOMContentLoaded', () => {
  if (DEMO) {
    $('#form').hidden = true;
    $('#demo-note').hidden = false;
  } else {
    try { const saved = localStorage.getItem('eid'); if (saved) $('#eid').value = saved; } catch {}
    $('#form').addEventListener('submit', run);
  }
  // Unknown/missing egg icons fall back to the generic egg.
  document.addEventListener('error', e => {
    const img = e.target;
    if (img instanceof HTMLImageElement && img.classList.contains('egg') && img.src !== EGG_ICON_FALLBACK) img.src = EGG_ICON_FALLBACK;
  }, true);
  for (const id of ['#grade', '#sort', '#f-never', '#f-incomplete', '#f-pe', '#f-cegg']) $(id)?.addEventListener('change', render);
  if (DEMO) runDemo();
});
