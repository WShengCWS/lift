/* LIFT domain logic: pure functions, no DOM, no storage.
   Loaded in the browser after data/exercises.js; also runs in Node for tests. */
(function (root) {
'use strict';
/* data/exercises.js declares top-level consts (not window properties), so read them by name */
const EX = typeof EXERCISES !== 'undefined' ? EXERCISES : require('../data/exercises.js').EXERCISES;
const CARDIO = typeof CARDIO_FIELDS !== 'undefined' ? CARDIO_FIELDS : require('../data/exercises.js').CARDIO_FIELDS;

/* ---------- settings ---------- */
const PLATE_COLORS = {25:'#d7263d',20:'#1e5bd8',15:'#f2c230',10:'#2a9d5c',5:'#f4f3ef',2.5:'#d7263d',2:'#1e5bd8',1.5:'#f2c230',1.25:'#c3c8d1',1:'#2a9d5c',0.5:'#f4f3ef',0.25:'#c3c8d1'};
const ALL_PLATES = [25,20,15,10,5,2.5,2,1.5,1.25,1,0.5,0.25];
const KB_COLORS = {4:'#c3c8d1',6:'#f4a7c6',8:'#f06fa8',10:'#f4a7c6',12:'#1e5bd8',14:'#7fb2ff',16:'#f2c230',18:'#c4b7f7',20:'#7a4fd8',22:'#9ad8b0',24:'#2a9d5c',28:'#f08c1e',32:'#d7263d',36:'#8a8f99',40:'#f4f3ef'};
/* pounds: weights are stored in the unit the owner chose (kg or lb); switching converts everything once (convertUnits).
   A pound gym has its own plates, bars and steps, so equipment comes from that unit's table, not from a conversion. */
const LB = 0.45359237;
const LB_PLATE_COLORS = {55:'#d7263d',45:'#1e5bd8',35:'#f2c230',25:'#2a9d5c',15:'#c3c8d1',10:'#f4f3ef',5:'#d7263d',2.5:'#2a9d5c',1.25:'#c3c8d1',0.5:'#f4f3ef'};
const UNITS = {
  kg: {plates: ALL_PLATES, colors: PLATE_COLORS, micro: 1, rack: [1.25, 2.5, 5, 10, 15, 20, 25], bwRange: [40, 140, .5], added: 60, inferSteps: [5, 2.5, 1.25, 1], calc: [100, 2.5], stackTop: 200, stackFine: 0.25, stackSteps: [1, 2.5, 5, 10], fineSteps: [0.25, 0.5, 1, 1.25, 2.5]},
  lb: {plates: [55, 45, 35, 25, 15, 10, 5, 2.5, 1.25, 0.5], colors: LB_PLATE_COLORS, micro: 2.5, rack: [2.5, 5, 10, 25, 35, 45], bwRange: [90, 310, 1], added: 130, inferSteps: [10, 5, 2.5, 1.25, 1], calc: [225, 5], stackTop: 440, stackFine: 0.5, stackSteps: [2.5, 5, 10, 15, 20], fineSteps: [0.5, 1, 1.25, 2.5, 5]},
};
const unitOf = st => (st && st.unit === 'lb') ? 'lb' : 'kg';
const U = st => UNITS[unitOf(st)];
const plateColor = (k, st) => U(st).colors[k] || '#9aa1ad';
/* plate drawing size: a pound plate draws like the metric plate nearest in weight */
const plateLike = (k, st) => unitOf(st) === 'kg' ? k : ({55: 25, 45: 20, 35: 15, 25: 10, 15: 5, 10: 5, 5: 2.5, 2.5: 1.25, 1.25: 1, 0.5: 0.25})[k] || 1.25;
const MUSCLES = ['chest','back','shoulders','biceps','triceps','forearms','quads','hamstrings','glutes','calves','core','traps'];
/* evidence-based weekly working-set ranges (MEV to MRV), editable in Settings */
const RANGES = {chest:[10,20],back:[10,20],shoulders:[8,20],biceps:[8,20],triceps:[8,20],quads:[8,18],hamstrings:[6,16],glutes:[4,16],calves:[8,16]};

function defaultSettings(unit = 'kg') {
  if (unit === 'lb') return Object.assign(defaultSettings('kg'), LB_DEFAULTS());
  return {
    name: '', lang: 'en', theme: 'device', reduceGlass: false, textSize: 'default',
    unit: 'kg', dist: 'km', bw: 72, bar: 20,
    steps: {barbell: 2.5, dumbbell: 2, stack: 5, addon: 2.5, machine: 5, bw: 2.5, round: 0.5},
    micro: false,
    plates: {25:true,20:true,15:true,10:true,5:true,2.5:true,2:false,1.5:false,1.25:true,1:false,0.5:true,0.25:true},
    bars: [
      {id:'olympic', name:'Olympic bar', kg:20, note:'Bench, squat, deadlift'},
      {id:'womens', name:"Women's bar", kg:15, note:''},
      {id:'ez', name:'EZ curl bar', kg:10, note:''},
      {id:'trap', name:'Trap bar', kg:25, note:''},
      {id:'smith', name:'Smith machine', kg:15, note:'Bar counts'},
    ],
    dbMin: 2, dbMax: 50,
    kettlebells: [8,12,16,20,24,28,32],
    machines: [
      {id:'legpress', name:'Leg press', kind:'plates', sled:50, step:5},
      {id:'hack', name:'Hack squat', kind:'plates', sled:40, step:5},
      {id:'stack', name:'Weight stacks', kind:'stack', top:200, step:5, fine:0.25},
      {id:'assist', name:'Assisted pull-up', kind:'assist', min:5, max:70, step:5},
    ],
    bands: [
      {id:'light', name:'Light', color:'#f2c230', kg:10},
      {id:'medium', name:'Medium', color:'#d7263d', kg:20},
      {id:'heavy', name:'Heavy', color:'#7a4fd8', kg:30},
      {id:'xheavy', name:'X-heavy', color:'#2a9d5c', kg:40},
    ],
    rest: 120, restPerExercise: true, sound: true, vibrate: true, keepAwake: true,
    fillLast: true, warmups: 'ask', prAlerts: true, haptics: true, drop: 20, rpe: false,
    weeklyTarget: 4, weekStart: 1, ranges: JSON.parse(JSON.stringify(RANGES)), formula: 'epley',
    backupReminder: true,
  };
}
/* what a pound gym has: 45 lb bar, 45/35/25/10/5/2.5 plates, 5 lb dumbbell steps, 10 lb stack plates */
function LB_DEFAULTS() {
  return {
    unit: 'lb', bw: 160, bar: 45,
    steps: {barbell: 5, dumbbell: 5, stack: 10, addon: 5, machine: 10, bw: 5, round: 1},
    plates: {55:false,45:true,35:true,25:true,15:false,10:true,5:true,2.5:true,1.25:true,0.5:true},
    bars: [
      {id:'olympic', name:'Olympic bar', kg:45, note:'Bench, squat, deadlift'},
      {id:'womens', name:"Women's bar", kg:35, note:''},
      {id:'ez', name:'EZ curl bar', kg:25, note:''},
      {id:'trap', name:'Trap bar', kg:55, note:''},
      {id:'smith', name:'Smith machine', kg:35, note:'Bar counts'},
    ],
    dbMin: 5, dbMax: 120,
    kettlebells: [18, 26, 35, 44, 53, 62, 70],
    machines: [
      {id:'legpress', name:'Leg press', kind:'plates', sled:110, step:10},
      {id:'hack', name:'Hack squat', kind:'plates', sled:90, step:10},
      {id:'stack', name:'Weight stacks', kind:'stack', top:440, step:10, fine:0.5},
      {id:'assist', name:'Assisted pull-up', kind:'assist', min:10, max:150, step:10},
    ],
    bands: [
      {id:'light', name:'Light', color:'#f2c230', kg:25},
      {id:'medium', name:'Medium', color:'#d7263d', kg:45},
      {id:'heavy', name:'Heavy', color:'#7a4fd8', kg:65},
      {id:'xheavy', name:'X-heavy', color:'#2a9d5c', kg:90},
    ],
  };
}
function mergeSettings(saved) {
  const d = defaultSettings(saved && saved.unit === 'lb' ? 'lb' : 'kg');
  if (!saved || typeof saved !== 'object') return d;
  const out = Object.assign({}, d, saved);
  for (const k of ['steps', 'plates', 'ranges']) out[k] = Object.assign({}, d[k], saved[k] || {});
  for (const k of ['bars', 'machines', 'bands', 'kettlebells']) if (!Array.isArray(saved[k])) out[k] = d[k];
  out.unit = unitOf(saved); out.dist = saved.dist === 'mi' ? 'mi' : 'km';
  out.machines = out.machines.map(m => m.kind === 'stack' ? stackSpec(m, out) : m);
  return out;
}
/* a weight stack: top (heaviest weight), step (one plate) and fine (the add-on step under the stack). Stacks saved before
   2.12 had a plate count instead of a top: the untouched default (20 plates) becomes 200 kg / 440 lb, any other count is kept */
function stackSpec(m, st) {
  const u = UNITS[unitOf(st)], step = +m.step || (u === UNITS.lb ? 10 : 5);
  const wasDefault = m.top == null && m.id === 'stack' && (m.plates == null || m.plates === 20);
  const top = m.top != null ? +m.top : wasDefault ? u.stackTop : (+m.plates || 20) * step;
  const o = Object.assign({}, m, {step, top: Math.max(step, top), fine: +m.fine || u.stackFine}); delete o.plates; return o;
}

/* ---------- numbers and dates ---------- */
const fmt = n => (n == null || n === '' || isNaN(n)) ? '' : String(+(+n).toFixed(2));
const fmtThousands = n => Math.round(n).toLocaleString('en-GB');
const mmss = sec => { sec = Math.max(0, Math.round(sec)); return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0'); };
const pad = n => String(n).padStart(2, '0');
/* local calendar dates (never toISOString: that is UTC and shifts the day) */
const localDate = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseDate = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); };
const addDays = (s, n) => { const d = parseDate(s); d.setDate(d.getDate() + n); return localDate(d); };
const daysBetween = (a, b) => Math.round((parseDate(b) - parseDate(a)) / 864e5);
function weekStartOf(s, ws = 1) { const d = parseDate(s); const diff = (d.getDay() - ws + 7) % 7; d.setDate(d.getDate() - diff); return localDate(d); }
function isoWeek(s) { const d = parseDate(s); d.setDate(d.getDate() + 3 - (d.getDay() + 6) % 7); const w1 = new Date(d.getFullYear(), 0, 4); return 1 + Math.round(((d - w1) / 864e5 - 3 + (w1.getDay() + 6) % 7) / 7); }
const roundTo = (v, step, mode) => { if (!step) return v; const q = v / step; const r = mode === 'down' ? Math.floor(q + 1e-9) : mode === 'up' ? Math.ceil(q - 1e-9) : Math.round(q); return +(r * step).toFixed(2); };
const byDate = (a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : (a.start || 0) - (b.start || 0));

/* ---------- exercises ---------- */
function pairDefault(e) {
  if (e.logType !== 'rack') return false;
  if (e.variant === 'dumbbell') return !/single-arm|concentration|kickback|suitcase|pullover|overhead dumbbell extension|goblet|calf raise/i.test(e.name);
  if (e.variant === 'kettlebell') return /carry/i.test(e.name);
  return false;
}
function defaultRest(e) {
  if (!e) return 120;
  if (e.logType === 'cardio') return 0;
  if (['bodyweight', 'timed', 'band'].includes(e.logType) || e.primary === 'core') return 60;
  const big = ['chest', 'back', 'quads', 'hamstrings', 'shoulders', 'glutes'].includes(e.primary);
  if (e.logType === 'barbell' && ['olympic', 'trap'].includes(e.variant) && big && e.secondary.length) return 150;
  if (big && e.secondary.length && e.logType !== 'machine') return 120;
  if (big && e.secondary.length && e.variant === 'plates') return 120;
  return 90;
}
/* the exercise as the app uses it: built-in or custom, with the owner's saved preferences on top */
function resolveExercise(id, custom = [], prefs = []) {
  const base = EX.find(e => e.id === id) || custom.find(e => e.id === id && !e.deleted);
  if (!base) return null;
  const p = prefs.find(x => x.id === id) || {};
  const e = Object.assign({secondary: []}, base, p.fields || {});
  e.pair = p.pair != null ? p.pair : (base.pair != null ? base.pair : pairDefault(e));
  e.rest = p.rest != null ? p.rest : (base.rest != null ? base.rest : defaultRest(e));
  e.note = p.note || base.note || '';
  e.seat = p.seat || '';
  e.machineId = p.machineId || base.machineId || '';
  e.step = p.step != null ? +p.step : (base.step != null ? +base.step : null); /* this machine's own weight step */
  e.warm = p.warm || base.warm || '';
  e.fav = !!p.fav; /* favourites come first wherever an exercise is picked */
  return e;
}
const TYPE_LABEL = {barbell:'Barbell',rack:'Rack',machine:'Machine',bodyweight:'Bodyweight',band:'Band',timed:'Timed',cardio:'Cardio'};
const VARIANT_LABEL = {olympic:'Olympic bar',ez:'EZ bar',trap:'Trap bar',smith:'Smith',dumbbell:'Dumbbells',kettlebell:'Kettlebells',plate:'Plate',stack:'Weight stack',plates:'Plate-loaded',run:'Run',walk:'Walk',bike:'Bike',row:'Row',ski:'SkiErg',stairs:'StairMaster',elliptical:'Elliptical',airbike:'Air bike',rope:'Jump rope'};

/* ---------- equipment ---------- */
function inferStep(weights, st) {
  const w = [...new Set(weights.filter(v => v > 0).map(v => +(+v).toFixed(2)))];
  if (w.length < 2) return null;
  const base = Math.min(...w);
  return U(st).inferSteps.find(st => w.every(v => Math.abs((v - base) / st - Math.round((v - base) / st)) < 1e-6)) || null; /* no clean pattern: keep the default */
}
function plateSet(st) { const u = U(st); return u.plates.filter(k => st.plates[k] && (st.micro || k >= u.micro)); }
function splitPlates(perSide, plates) {
  let r = +perSide.toFixed(2); const out = [];
  if (r <= 0) return {plates: out, rest: 0};
  for (const k of plates) while (r >= k - 1e-9) { out.push(k); r = +(r - k).toFixed(2); }
  return {plates: out, rest: r};
}
function barFor(e, st) {
  const id = e.variant === 'olympic' ? null : e.variant;
  if (!id) return st.bar;
  const b = st.bars.find(x => x.id === id);
  return b ? b.kg : st.bar;
}
function machineFor(e, st) {
  if (e.logType !== 'machine') return null;
  if (e.machineId) { const m = st.machines.find(x => x.id === e.machineId); if (m) return m; }
  if (e.variant === 'plates') {
    const n = e.name.toLowerCase();
    return st.machines.find(m => m.kind === 'plates' && (n.includes(m.name.toLowerCase()) || m.name.toLowerCase().includes(n))) || {id:'', name:'Plate-loaded machine', kind:'plates', sled:0, step:st.steps.machine};
  }
  return st.machines.find(m => m.kind === 'stack') || stackSpec({id:'', name:'Weight stack', kind:'stack', step:st.steps.stack}, st);
}
function stepFor(e, st) {
  if (!e) return 2.5;
  switch (e.logType) {
    case 'barbell': return st.steps.barbell;
    case 'rack': return e.variant === 'dumbbell' ? st.steps.dumbbell : st.steps.barbell;
    case 'machine': { if (e.step) return e.step; const m = machineFor(e, st); return (m && m.step) || (e.variant === 'stack' ? st.steps.stack : st.steps.machine); }
    case 'bodyweight': case 'timed': return st.steps.bw;
    default: return 1;
  }
}
/* the stack an exercise uses: its plate (the exercise's own step, else the machine's), the heaviest weight, the fine add-on step */
function stackFor(e, st) { const m = stackSpec(machineFor(e, st) || {kind: 'stack'}, st); return {plate: stepFor(e, st), top: m.top, fine: m.fine}; }
function minFor(e, st) {
  if (e.logType === 'barbell') return barFor(e, st);
  if (e.logType === 'machine') { const m = machineFor(e, st); return m.kind === 'plates' ? (m.sled || 0) : stepFor(e, st); }
  if (e.logType === 'rack') return e.variant === 'dumbbell' ? st.dbMin : 0;
  return 0;
}
function dumbbellRange(st) { const o = []; for (let v = st.dbMin; v <= st.dbMax + 1e-9; v += st.steps.dumbbell) o.push(+v.toFixed(2)); return o; }
/* clamp and snap a typed or stepped weight to what the gym can make */
function snapWeight(e, st, kg) {
  const step = stepFor(e, st), min = minFor(e, st);
  if (e.logType === 'rack' && e.variant === 'kettlebell') { const ks = st.kettlebells.slice().sort((a, b) => a - b); return ks.reduce((b, k) => Math.abs(k - kg) < Math.abs(b - kg) ? k : b, ks[0] || kg); }
  if (e.logType === 'rack' && e.variant === 'dumbbell') return Math.min(st.dbMax, Math.max(st.dbMin, +(st.dbMin + roundTo(kg - st.dbMin, step)).toFixed(2)));
  if (e.logType === 'machine' && machineFor(e, st).kind !== 'plates') return Math.min(stackFor(e, st).top, Math.max(step, +(+kg).toFixed(2))); /* stacks: keep add-ons like 6.25 */
  return Math.max(min, +(min + roundTo(kg - min, step)).toFixed(2));
}

/* ---------- sets ---------- */
const REAL = {working: 1, drop: 1, failure: 1};
const isReal = s => !!REAL[s.type || 'working'] && !!s.done;
const hasData = s => !!(s.reps || s.l || s.r || s.sec || s.m || s.floors || s.cal || s.jumps);
function setReps(s, e) { return e && e.unilateral ? Math.min(+s.l || 0, +s.r || 0) : (+s.reps || 0); }
function setTotalReps(s, e) { return e && e.unilateral ? (+s.l || 0) + (+s.r || 0) : (+s.reps || 0); }
/* the weight that counts for PRs: bar total, one dumbbell, stack, or you + belt for bodyweight */
function setWeight(s, e) {
  if (!e) return +s.kg || 0;
  if (e.logType === 'bodyweight') return +((+s.bw || 0) + (+s.add || 0)).toFixed(2);
  if (e.logType === 'band') return +s.bandKg || 0;
  if (e.logType === 'timed') return +s.add || 0;
  return +s.kg || 0;
}
function setVolume(s, e) {
  if (!e || ['cardio', 'timed', 'band'].includes(e.logType)) return 0;
  const load = setWeight(s, e) * (e.pair ? 2 : 1);
  return load * setTotalReps(s, e);
}
function e1rm(w, r, formula = 'epley') {
  if (!w || !r) return 0;
  if (r === 1) return w;
  if (formula === 'brzycki') return r >= 37 ? 0 : w * 36 / (37 - r);
  return w * (1 + r / 30);
}
/* warm-ups: the common 3-stage ramp, about 50% x 10, 75% x 6 and 85% x 3 of the working weight (owner, 2026-11-26);
   barbells start with the empty bar. Rounded down to what the gym can make (racks: the nearest dumbbell or kettlebell). */
const WARM_RAMP = [[0.5, 10], [0.75, 6], [0.85, 3]];
function warmups(e, kg, st) {
  if (!['barbell', 'machine', 'rack'].includes(e.logType) || e.distance || !(+kg > 0)) return [];
  const step = stepFor(e, st), min = minFor(e, st), out = [];
  const ramp = e.logType === 'barbell' ? [[0, 10]].concat(WARM_RAMP) : WARM_RAMP;
  for (const [p, reps] of ramp) {
    const w = e.logType === 'rack' ? snapWeight(e, st, kg * p) : p === 0 ? min : Math.max(min || step, +(min + roundTo(kg * p - min, step, 'down')).toFixed(2));
    if (w >= kg) continue;
    if (out.length && out[out.length - 1].kg === w) continue;
    out.push({type: 'warmup', kg: w, reps});
  }
  return out;
}
function dropWeight(e, prevKg, st) {
  const target = prevKg * (1 - st.drop / 100);
  if (e.logType === 'rack' && e.variant === 'kettlebell') { const ks = st.kettlebells.filter(k => k < prevKg); return ks.length ? ks.reduce((b, k) => Math.abs(k - target) < Math.abs(b - target) ? k : b) : prevKg; }
  if (e.logType === 'machine' && machineFor(e, st).kind !== 'plates') return Math.min(prevKg, Math.max(stepFor(e, st), roundTo(target, stepFor(e, st))));
  return Math.min(prevKg, snapWeight(e, st, target));
}

/* ---------- PRs (real sets only; estimates never count) ---------- */
/* returns Map setId -> array of 'weight' | 'reps' | 'volume' | 'time' */
function computePRs(workouts, exOf) {
  const best = {}, tags = new Map();
  for (const w of workouts.slice().sort(byDate)) {
    const seenNow = new Set();
    for (const it of w.items || []) {
      const e = exOf(it.exId); if (!e || e.logType === 'cardio') continue;
      const b = best[it.exId] || (best[it.exId] = {seen: false, maxW: -1, repsAt: {}, maxV: -1, maxSec: -1});
      for (const s of it.sets || []) {
        if (!isReal(s)) continue;
        const t = [], wgt = setWeight(s, e), reps = setReps(s, e), vol = setVolume(s, e);
        if (e.logType === 'timed') {
          if (b.seen && (+s.sec || 0) > b.maxSec) t.push('time');
          b.maxSec = Math.max(b.maxSec, +s.sec || 0);
        } else {
          /* bodyweight: heaviest means most added weight, so a heavier you is not a PR */
          const bwx = e.logType === 'bodyweight', top = bwx ? (+s.add || 0) : wgt;
          const key = e.logType === 'band' ? (s.band || '') : bwx ? fmt(+s.add || 0) : fmt(wgt);
          if (b.seen && e.logType !== 'band' && top > b.maxW && (!bwx || top > 0)) t.push('weight');
          if (b.seen && b.repsAt[key] != null && reps > b.repsAt[key]) t.push('reps');
          if (b.seen && vol > 0 && vol > b.maxV && !t.length) t.push('volume');
          b.maxW = Math.max(b.maxW, top); b.maxV = Math.max(b.maxV, vol);
          b.repsAt[key] = Math.max(b.repsAt[key] || 0, reps);
        }
        if (t.length) tags.set(s.id, t);
      }
      seenNow.add(it.exId);
    }
    seenNow.forEach(id => { best[id].seen = true; });
  }
  return tags;
}
const PR_LABEL = {weight: 'heaviest weight', reps: 'most reps at this weight', volume: 'best single-set volume', time: 'longest hold'};

/* ---------- last and best per exercise (owner, 2026-11-22: "best" = the heaviest real set, its reps break a tie) ---------- */
/* is set a better than set b? Weights are in the owner's unit, so no conversion. Bodyweight: added weight (assisted is negative);
   timed: longest hold; band: most reps; carries: heaviest, then furthest */
function betterSet(a, b, e) {
  if (!b) return true;
  const pair = s => e.logType === 'timed' ? [+s.sec || 0, +s.add || 0] : e.logType === 'band' ? [setReps(s, e), 0]
    : e.logType === 'bodyweight' ? [s.mode === 'plain' ? 0 : +s.add || 0, setReps(s, e)] : [+s.kg || 0, e.distance ? +s.m || 0 : setReps(s, e)];
  const [a1, a2] = pair(a), [b1, b2] = pair(b);
  return a1 > b1 || (a1 === b1 && a2 > b2);
}
const topSet = (sets, e) => sets.reduce((t, s) => betterSet(s, t, e) ? s : t, null);
/* one pass over every workout: per exercise the last session's top set and sets, the best set ever (the first time it was done),
   and the best reps at each weight (barbell, rack, machine) for "At 35 kg: last 12, best 14 reps". Cardio is left out. */
function exerciseBests(workouts, exOf) {
  const out = {};
  for (const w of workouts.slice().sort(byDate)) for (const it of w.items || []) {
    const e = exOf(it.exId); if (!e || e.logType === 'cardio') continue;
    const real = (it.sets || []).filter(isReal); if (!real.length) continue;
    const b = out[it.exId] || (out[it.exId] = {best: null, bestDate: null, repsAt: {}, last: null, lastDate: null, lastSets: []});
    const top = topSet(real, e);
    if (betterSet(top, b.best, e)) { b.best = top; b.bestDate = w.date; }
    if (['barbell', 'rack', 'machine'].includes(e.logType) && !e.distance) for (const s of real) { const k = fmt(+s.kg || 0), r = setReps(s, e); if (!b.repsAt[k] || r > b.repsAt[k].reps) b.repsAt[k] = {reps: r, date: w.date}; }
    b.last = top; b.lastSets = real; b.lastDate = w.date; /* oldest first, so the newest workout ends up as last */
  }
  return out;
}

/* ---------- weekly numbers ---------- */
function workoutSummary(w, exOf) {
  let sets = 0, vol = 0;
  for (const it of w.items || []) { const e = exOf(it.exId); for (const s of it.sets || []) if (isReal(s)) { sets++; vol += setVolume(s, e); } }
  const raw = w.end && w.start ? Math.max(1, Math.round((w.end - w.start) / 60000)) : (w.minutes || 0);
  const min = raw > 300 ? 0 : raw; /* over 5 hours means the app was left open (old LIFT 5 timings): unknown, not real */
  return {sets, vol, min};
}
function muscleSets(workouts, exOf) {
  const m = {};
  for (const w of workouts) for (const it of w.items || []) {
    const e = exOf(it.exId); if (!e || e.logType === 'cardio') continue;
    const n = (it.sets || []).filter(isReal).length; if (!n) continue;
    m[e.primary] = (m[e.primary] || 0) + n;
    for (const s2 of e.secondary || []) m[s2] = (m[s2] || 0) + n / 2;
  }
  return m;
}
function weekWorkouts(workouts, weekStart) { const end = addDays(weekStart, 7); return workouts.filter(w => w.date >= weekStart && w.date < end); }

/* ---------- suggestion: "try +1 step" when every target rep was hit last time ---------- */
function suggestion(e, lastSets, targetReps, st) {
  const work = (lastSets || []).filter(s => isReal(s) && (s.type || 'working') === 'working');
  if (!work.length || !PROG_TYPES.includes(e.logType)) return null;
  const top = Math.max(...work.map(s => +s.kg || 0));
  const target = targetReps || setReps(work[0], e);
  const atTop = work.filter(s => (+s.kg || 0) === top);
  if (!target || !atTop.every(s => setReps(s, e) >= target)) return null;
  const next = stepUp(e, top, st);
  return next == null ? null : {from: top, kg: next, reps: target};
}

/* ---------- progression rules (2.14, owner 2026-12-01) ----------
   A template picks a rule: off, linear (every set hits its reps: +1 step; 3 misses in a row at one weight: back off ~10%)
   or double (a rep range: one more rep each session; every set at the top: +1 step, reps back to the bottom).
   Nothing is stored: the next target is worked out from the history every time, so fixing a mistyped set fixes the target.
   A session is judged by its planned working sets only; warm-ups, drop sets and extra sets do not count, fewer sets is a miss. */
const PROG_TYPES = ['barbell', 'rack', 'machine'];
const RULES = ['off', 'linear', 'double'];
const DELOAD_AFTER = 3, DELOAD_TO = 0.9;
const progressable = e => !!e && PROG_TYPES.includes(e.logType) && !e.distance;
/* the next weight the gym can make above `kg`, or null at the top of the rack / stack */
function stepUp(e, kg, st) {
  if (e.variant === 'kettlebell') { const n = st.kettlebells.filter(k => k > kg).sort((a, b) => a - b)[0]; return n == null ? null : n; }
  const step = stepFor(e, st), m = machineFor(e, st), grid = e.logType === 'barbell' || e.variant === 'dumbbell' || (m && m.kind === 'plates');
  let next;
  /* on the grid: a converted 192.9 lb set goes to 195, not 197.9 */
  if (grid) { const min = e.variant === 'dumbbell' ? st.dbMin : minFor(e, st), k = (kg - min) / step; next = +(min + (Math.abs(k - Math.round(k)) > 1e-6 ? Math.ceil(k) : Math.round(k) + 1) * step).toFixed(2); }
  else next = +(kg + step).toFixed(2);
  if (e.variant === 'dumbbell' && next > st.dbMax + 1e-9) return null;
  if (m && m.kind !== 'plates' && next > stackFor(e, st).top + 1e-9) return null;
  return next;
}
/* about 10% lighter, rounded down to something you can load; null when nothing lighter fits */
function backOff(e, kg, st) {
  const t = kg * DELOAD_TO, step = stepFor(e, st);
  let w;
  if (e.variant === 'kettlebell') { const ks = st.kettlebells.filter(k => k < kg).sort((a, b) => b - a); w = ks.find(k => k <= t + 1e-9); if (w == null) w = ks[0]; }
  else if (e.variant === 'dumbbell') w = Math.max(st.dbMin, +(st.dbMin + roundTo(t - st.dbMin, step, 'down')).toFixed(2));
  else { const m = machineFor(e, st), min = m && m.kind !== 'plates' ? step : minFor(e, st); w = Math.max(min, +(min + roundTo(t - min, step, 'down')).toFixed(2)); if (w >= kg) w = +(kg - step).toFixed(2); if (w < min) w = null; }
  return w == null || !(w < kg) ? null : w;
}
/* what a template item asks for: rule, sets, reps (the top of the range under double) and repsMin */
function planOf(rule, item) {
  const r = RULES.includes(rule) ? rule : 'linear', reps = +(item && item.reps) || 0;
  const p = {rule: r, sets: +(item && item.sets) || 0, reps};
  if (r === 'double' && reps > 1) p.repsMin = Math.min(reps - 1, Math.max(1, +(item && item.repsMin) || (reps >= 10 ? reps - 4 : reps >= 6 ? reps - 2 : reps - 1)));
  return p;
}
/* one past session, judged against its own plan (or `fallback`, the current plan, for sessions saved before 2.14) */
function readSession(e, entry, fallback) {
  const plan = (entry.it && entry.it.plan) || fallback || {};
  const work = (entry.sets || []).filter(s => s.done && (s.type === 'working' || s.type === 'failure' || !s.type));
  const planned = plan.sets || work.length, judged = work.slice(0, Math.max(1, planned));
  const weight = judged.length ? Math.max(...judged.map(s => +s.kg || 0)) : 0;
  const reps = judged.map(s => (+s.kg || 0) >= weight - 1e-6 ? setReps(s, e) : 0); /* a set taken lighter did not hit the target */
  const goal = plan.reps || (judged.length ? setReps(judged[0], e) : 0);
  const low = reps.length ? Math.min(...reps) : 0, enough = work.length >= planned;
  return {plan, own: !!(entry.it && entry.it.plan), weight, reps, low, goal, enough, ok: goal > 0 && enough && reps.length > 0 && low >= goal};
}
/* the next target for one exercise. history: newest first, [{it, sets}] (D.historyOf); plan: the current plan (planOf).
   Returns {rule, kind: up | hold | deload | top, kg, reps, why: [text, ...numbers]} or null. */
function nextTarget(e, history, plan, st) {
  if (!progressable(e) || !plan || plan.rule === 'off' || !history || !history.length) return null;
  const rule = plan.rule === 'double' && plan.repsMin ? 'double' : 'linear';
  const ss = history.map(h => readSession(e, h, plan)).filter(x => x.weight > 0);
  if (!ss.length) return null;
  const last = ss[0], w = last.weight;
  const top = rule === 'double' ? plan.reps : (plan.reps || last.goal), bottom = rule === 'double' ? plan.repsMin : top;
  const hit = rule === 'double' ? last.enough && last.reps.length > 0 && last.low >= top : last.ok;
  const out = (kind, kg, reps, why) => ({rule, kind, kg, reps, why, from: w});
  if (hit) {
    const up = stepUp(e, w, st);
    if (up == null) return out('top', w, top, [e.variant === 'dumbbell' ? 'That is your heaviest dumbbell. Same weight.' : e.variant === 'kettlebell' ? 'That is your heaviest kettlebell. Same weight.' : 'That is the top of the stack. Same weight.']);
    return rule === 'double' ? out('up', up, bottom, ['Every set hit {0}. +1 step, back to {1} reps.', top, bottom]) : out('up', up, top, ['Every set hit {0}. +1 step.', top]);
  }
  /* misses in a row at this weight; under double, beating the best low of this run counts as progress, not a miss */
  let stalls = 0;
  for (let i = 0; i < ss.length; i++) {
    const x = ss[i];
    if (x.weight !== w) break;
    /* only sessions done under this same plan count towards a back-off: misses against an older plan, or from before 2.14, say nothing about this one */
    if (i > 0 && (!x.own || !samePlan(x.plan, plan))) break;
    if (rule === 'double') {
      if (x.enough && x.low >= top) break;
      const run = []; for (let j = i + 1; j < ss.length && ss[j].weight === w; j++) run.push(ss[j].low); /* this run only: rebuilding after a back-off is not held to the old numbers */
      if (x.enough && run.length && x.low > Math.max(...run)) break;
    }
    else if (x.ok) break;
    stalls++;
  }
  if (stalls >= DELOAD_AFTER) {
    const down = backOff(e, w, st);
    if (down != null) return out('deload', down, bottom, ['Missed {0} sessions in a row at this weight. Back off and build up again.', stalls]);
  }
  if (rule === 'double') { const aim = Math.min(top, Math.max(bottom, last.low + 1)); return out('hold', w, aim, ['Same weight, aim for {0} reps in every set.', aim]); }
  return out('hold', w, top, ['Not every set hit {0}. Same weight, miss {1} of {2}.', top, Math.min(stalls, DELOAD_AFTER), DELOAD_AFTER]);
}
const samePlan = (a, b) => !!a && !!b && a.rule === b.rule && (+a.reps || 0) === (+b.reps || 0) && (+a.repsMin || 0) === (+b.repsMin || 0) && (+a.sets || 0) === (+b.sets || 0);
const whyText = why => why ? why[0].replace(/\{(\d)\}/g, (m, i) => String(why[+i + 1])) : '';

/* ---------- cardio ---------- */
const KCAL_PER_MIN = {run: 10.5, walk: 6, bike: 9, row: 11, ski: 12, stairs: 11, elliptical: 9, rope: 12};
function cardioFields(e) { return CARDIO[e.variant] || {fields: ['time', 'distance'], derived: 'pace'}; }
/* distances are stored in metres; shown in km or miles */
const MI = 1609.344;
const distUnit = st => (st && st.dist === 'mi') ? 'mi' : 'km';
const distOut = (m, st) => (+m || 0) / (distUnit(st) === 'mi' ? MI : 1000);
const distIn = (v, st) => Math.round((+v || 0) * (distUnit(st) === 'mi' ? MI : 1000));
const speedUnit = st => distUnit(st) === 'mi' ? 'mph' : 'km/h';
function cardioDerived(e, s, bw = 72, st = null) {
  const min = (+s.sec || 0) / 60, km = distOut(s.m, st), out = [], du = distUnit(st), sp = speedUnit(st);
  const d = cardioFields(e).derived;
  if (st && st.unit === 'lb') bw = bw * LB;
  if (d === 'pace' && km && min) out.push([`Pace /${du}`, mmss(min * 60 / km)], [sp, fmt(+(km / (min / 60)).toFixed(1))]);
  if (d === 'speed' && km && min) out.push([sp, fmt(+(km / (min / 60)).toFixed(1))], [`Pace /${du}`, mmss(min * 60 / km)]);
  if (d === 'split500' && s.m && min) out.push(['Split /500 m', mmss(min * 60 / (s.m / 500))], ['m/min', String(Math.round(s.m / min))]);
  if (d === 'floorsPerMin' && s.floors && min) out.push(['Floors /min', fmt(+(s.floors / min).toFixed(1))]);
  if (d === 'calPerMin' && s.cal && min) out.push(['cal /min', fmt(+(s.cal / min).toFixed(1))]);
  if (d === 'jumpsPerMin' && s.jumps && min) out.push(['Jumps /min', String(Math.round(s.jumps / min))]);
  const kcal = s.kcal ? Math.round(+s.kcal) : e.variant === 'airbike' ? (+s.cal || 0) : Math.round(min * (KCAL_PER_MIN[e.variant] || 8) * bw / 72); /* a watch's measured calories win */
  return {pairs: out, kcal};
}

/* ---------- import from the old app (LIFT 5, localStorage prefix lift5_) ---------- */
/* the old app's built-in exercises: [name, muscle, secondary, equipment, trackingMode, one side]. Its backups only list exercises
   the owner customised, so these fill in how each old default was logged. */
const OLD_DEF = {"ex_bench_bb":["Bench Press","chest",["triceps","shoulders"],"barbell","weighted",0],"ex_bench_db":["DB Bench Press","chest",["triceps"],"dumbbell","weighted",0],"ex_incline_bb":["Incline Bench","chest",["shoulders"],"barbell","weighted",0],"ex_incline_db":["Incline DB Press","chest",["shoulders"],"dumbbell","weighted",0],"ex_cable_fly":["Cable Fly","chest",[],"cable","weighted",0],"ex_pushup":["Push Up","chest",["triceps"],"bodyweight","bodyweight",0],"ex_pullup":["Pull Up","back",["biceps"],"bodyweight","bodyweight",0],"ex_chinup":["Chin Up","back",["biceps"],"bodyweight","bodyweight",0],"ex_row_bb":["Barbell Row","back",["biceps"],"barbell","weighted",0],"ex_row_db":["DB Row","back",["biceps"],"dumbbell","weighted",1],"ex_lat":["Lat Pulldown","back",["biceps"],"cable","weighted",0],"ex_deadlift":["Deadlift","back",["hamstrings","glutes"],"barbell","weighted",0],"ex_facepull":["Face Pull","shoulders",["back"],"cable","weighted",0],"ex_ohp":["OHP","shoulders",["triceps"],"barbell","weighted",0],"ex_ohp_db":["DB Shoulder Press","shoulders",["triceps"],"dumbbell","weighted",0],"ex_curl_bb":["Barbell Curl","biceps",[],"barbell","weighted",0],"ex_curl_db":["DB Curl","biceps",[],"dumbbell","weighted",1],"ex_curl_hammer":["Hammer Curl","biceps",[],"dumbbell","weighted",1],"ex_lateral":["Lateral Raise","shoulders",[],"dumbbell","weighted",0],"ex_pushdown":["Tricep Pushdown","triceps",[],"cable","weighted",0],"ex_dip":["Dip","triceps",["chest"],"bodyweight","bodyweight",0],"ex_squat":["Squat","quads",["glutes","hamstrings"],"barbell","weighted",0],"ex_rdl":["Romanian Deadlift","hamstrings",["glutes"],"barbell","weighted",0],"ex_leg_press":["Leg Press","quads",["glutes"],"machine","weighted",0],"ex_lunge":["DB Lunge","quads",["glutes"],"dumbbell","weighted",1],"ex_split_squat":["Bulgarian Split Squat","quads",["glutes"],"dumbbell","weighted",1],"ex_calf":["Calf Raise","calves",[],"machine","weighted",0],"ex_plank":["Plank","core",[],"bodyweight","bodyweight",0],"ex_crunch":["Crunch","core",[],"bodyweight","bodyweight",0],"ex_run":["Running","cardio",[],"none","cardio",0],"ex_cycle":["Cycling","cardio",[],"machine","cardio",0],"ex_row_erg":["Rowing Machine","cardio",["back"],"machine","cardio",0],"ex_jump":["Jump Rope","cardio",[],"none","cardio",0],"ex_swim":["Swimming","cardio",[],"none","cardio",0],"ex_hiit":["HIIT","cardio",[],"none","cardio",0],"ex_walk":["Walking","cardio",[],"none","cardio",0],"ex_snatch":["Snatch","shoulders",["back","quads"],"barbell","weighted",0],"ex_clean":["Clean & Jerk","quads",["shoulders","back"],"barbell","weighted",0]};
const OLD_DEFAULTS = Object.fromEntries(Object.entries(OLD_DEF).map(([k, v]) => [k, v[0]]));
function oldDefault(id) { const v = OLD_DEF[id]; return v ? {id, name: v[0], muscle: v[1], secondary: v[2], equipment: v[3], trackingMode: v[4], lateral: v[5] ? 'unilateral' : 'bilateral'} : null; }
/* spellings the owner used in the old app ("felt" for delt, "extention", "peck deck", "kattebell") */
const TYPOS = [[/\bextention\b/g, 'extension'], [/\btricpet\b/g, 'triceps'], [/\bpeck\b/g, 'pec'], [/\bk[ae]t+e?bell\b/g, 'kettlebell'], [/\bdumbbel\b/g, 'dumbbell'], [/\bfelt\b/g, 'delt'], [/\bpullup\b/g, 'pull up'], [/\bchinup\b/g, 'chin up']];
function normName(n) {
  let s = String(n || '').toLowerCase().replace(/&/g, ' and ');
  for (const [re, to] of TYPOS) s = s.replace(re, to);
  s = s.replace(/\bdb\b/g, 'dumbbell').replace(/\bbb\b/g, 'barbell').replace(/\btricep\b/g, 'triceps').replace(/\bbicep\b/g, 'biceps');
  return s.replace(/[^a-z0-9]+/g, ' ').trim().split(' ').map(w => w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w).join(' ');
}
/* likely matches for names that are not exact. "~" marks a weak one: offered, but "keep yours" stays selected */
const ALIASES = {'ohp':'overhead-press','overhead press':'overhead-press','military press':'overhead-press','dumbbell row':'single-arm-dumbbell-row','dumbbell shoulder press':'seated-dumbbell-press','squat':'back-squat','incline bench':'incline-bench-press','calf raise':'standing-calf-raise','running':'outdoor-run','run':'outdoor-run','cycling':'outdoor-cycle','walking':'outdoor-walk','dumbbell lunge':'walking-lunge','rdl':'romanian-deadlift','skullcrusher':'skull-crusher','leg curl':'lying-leg-curl',
  'weighted pull up':'~pull-up','weighted chin up':'~chin-up','hamstring curl':'~lying-leg-curl','leg curl sitting':'~seated-leg-curl','hip adductor opener':'~hip-adduction','hip adductor':'~hip-adduction'};
/* names that carry a grip or set-up (", | | grip", "wide", "shoulder width"): the owner tracks these apart on purpose */
const VARIANT_NAME = /grip|width|\bwide\b|narrow|\btight\b|\||\/|\\/i;
function matchOldName(name) {
  const n = normName(name), sq = n.replace(/ /g, '');
  const exact = EX.find(e => normName(e.name) === n || normName(e.name).replace(/ /g, '') === sq);
  if (exact) return {status: 'auto', id: exact.id, sure: true};
  const al = ALIASES[n];
  if (al && EX.find(e => e.id === al.replace('~', ''))) return {status: 'suggest', id: al.replace('~', ''), sure: !al.startsWith('~')};
  const words = n.split(' ').filter(w => w.length > 2);
  const cand = EX.filter(e => { const en = normName(e.name); return en.endsWith(' ' + n) || en.startsWith(n + ' ') || (words.length > 1 && words.every(w => en.includes(w))); });
  if (cand.length) return {status: 'suggest', id: cand.sort((a, b) => a.name.length - b.name.length)[0].id, sure: false};
  return {status: 'none', id: null, sure: false};
}
/* how an old exercise was really done, read from its equipment text and name ("Db", "Cable number 10", "Sitting row machine") */
function oldToType(o) {
  const eq = String(o.equipment || '').toLowerCase(), nm = normName(o.name), all = eq + ' ' + nm, tm = o.trackingMode;
  const t = (logType, variant, sure = true) => ({logType, variant, sure});
  if (tm === 'cardio') return t('cardio', /stair/.test(all) ? 'stairs' : /\brow/.test(all) ? 'row' : /bike|cycl/.test(all) ? 'bike' : /walk/.test(all) ? 'walk' : /\brun|jog/.test(all) ? 'run' : /ellip/.test(all) ? 'elliptical' : /rope|skip/.test(all) ? 'rope' : /ski/.test(all) ? 'ski' : '');
  if (/smith/.test(all)) return t('barbell', 'smith');
  if (/k[ae]t+l?e?bell|\bkb\b/.test(all)) return t('rack', 'kettlebell');
  if (/\bdb\b|dumbbel/.test(all)) return t('rack', 'dumbbell');
  if (tm === 'bodyweight' || eq === 'bodyweight' || /pull up|chin up|\bdip\b|push up|back extension/.test(nm)) return t('bodyweight', '');
  if (/cable|pulldown|pull down|lat pull|pushdown|face pull|crossover/.test(all)) return t('machine', 'stack');
  if (/leg press|hack squat|sled|plate.?loaded|hip thrust machine/.test(all)) return t('machine', 'plates');
  if (/machine|pec deck|peck|leg curl|leg extension|abduct|adduct/.test(all)) return t('machine', 'stack');
  if (/\bband\b/.test(eq)) return t('band', '');
  if (/barbell|\bbar\b|\bez\b/.test(all)) return t('barbell', /\bez\b/.test(all) ? 'ez' : 'olympic');
  if (eq === 'none') return t('bodyweight', '', false);
  return t('rack', 'dumbbell', false); /* nothing to go on: a dumbbell is the most common free weight */
}
/* free-text equipment that says more than "cable" or "machine" (a cable number, a grip, a bench angle) becomes the pinned note */
const FILLER = new Set(['machine', 'cable', 'sitting', 'seated', 'standing', 'dumbbell', 'db', 'bench', 'band', 'barbell', 'bodyweight', 'none', 'kettlebell']);
function setupNote(o) {
  const raw = String(o.equipment || '').trim(); if (!raw) return '';
  if (/[0-9|\\/,]/.test(raw)) return raw.slice(0, 140);
  const nameW = new Set(normName(o.name).split(' '));
  const extra = normName(raw).split(' ').filter(w => w && !FILLER.has(w) && !nameW.has(w));
  return extra.join('').length >= 3 ? raw.slice(0, 140) : '';
}
/* read and check an old backup (or the old app's own storage); returns a plan for the review screen */
function planOldImport(d) {
  if (!d || typeof d !== 'object') throw new Error('This file is not a LIFT backup.');
  if (d.workouts !== undefined && !Array.isArray(d.workouts)) throw new Error('"workouts" in this file is not a list.');
  const workouts = (d.workouts || []).filter(w => w && typeof w === 'object' && typeof w.id === 'string' && typeof w.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(w.date) && Array.isArray(w.exercises));
  const oldEx = {};
  for (const e of (Array.isArray(d.exercises) ? d.exercises : [])) if (e && typeof e.id === 'string' && typeof e.name === 'string') oldEx[e.id] = e;
  const used = {};
  let sets = 0;
  for (const w of workouts) for (const x of w.exercises) {
    if (!x || typeof x.exId !== 'string' || !Array.isArray(x.sets)) continue;
    const real = x.sets.filter(s => s && typeof s === 'object' && (s.reps || s.lReps || s.rReps || s.duration || s.distance));
    if (!real.length) continue;
    const u = used[x.exId] || (used[x.exId] = {workouts: new Set(), sets: 0, lr: 0, dist: 0});
    u.workouts.add(w.id); u.sets += real.length; sets += real.length;
    u.lr += real.filter(s => s.lReps || s.rReps).length; u.dist += real.filter(s => s.distance).length;
  }
  const list = Object.keys(used).map(id => {
    const o = oldEx[id] || oldDefault(id) || {id, name: id};
    const m = matchOldName(o.name), keepAs = oldToType(o), b = m.id ? EX.find(e => e.id === m.id) : null;
    let status = m.status, why = '';
    /* the name matches, but the old equipment says otherwise (a hip thrust machine is not a barbell hip thrust) */
    /* the old app had no timed or band type, so its "bodyweight" fits either */
    const fits = b && (b.logType === keepAs.logType || (keepAs.logType === 'bodyweight' && ['timed', 'band'].includes(b.logType)));
    if (b && keepAs.sure && !fits) { status = 'suggest'; why = `you logged it as ${TYPE_LABEL[keepAs.logType].toLowerCase()}${o.equipment ? ' (' + String(o.equipment).slice(0, 40) + ')' : ''}`; }
    const choice = !b ? 'keep' : status === 'auto' ? 'map' : (m.sure && !why && !VARIANT_NAME.test(o.name)) ? 'map' : 'keep';
    return {oldId: id, name: o.name, old: o, workouts: used[id].workouts.size, sets: used[id].sets, lr: used[id].lr, dist: used[id].dist,
      match: Object.assign({}, m, {status}), why, choice, mapTo: m.id, keepAs, note: setupNote(o)};
  }).sort((a, b) => b.sets - a.sets);
  const dates = workouts.map(w => w.date).sort();
  const lbs = d.settings && d.settings.unit === 'lbs';
  return {kind: 'lift5', workouts, oldEx, exercises: list, sets, from: dates[0], to: dates[dates.length - 1],
    templates: Array.isArray(d.templates) ? d.templates.filter(t => t && typeof t.name === 'string' && Array.isArray(t.exercises)) : [], lbs};
}
const num = v => { const n = parseFloat(v); return isNaN(n) ? 0 : n; };
/* turn the reviewed plan into LIFT 2 records */
function convertOldImport(plan, uid) {
  const k = plan.lbs ? 0.45359237 : 1, kg = v => v ? +(num(v) * k).toFixed(2) : 0;
  const custom = [], prefs = [], idFor = {};
  for (const x of plan.exercises) {
    if (x.choice === 'map' && x.mapTo) {
      idFor[x.oldId] = x.mapTo;
      /* keep how it was really done: one side at a time, reps instead of distance, the set-up note */
      const b = EX.find(e => e.id === x.mapTo), fields = {};
      if (b && x.lr && !b.unilateral) fields.unilateral = true;
      if (b && b.distance && !x.dist) fields.distance = false;
      if (Object.keys(fields).length || x.note) { const pr = prefs.find(p => p.id === x.mapTo); if (pr) { Object.assign(pr.fields, fields); if (!pr.note) pr.note = x.note; } else prefs.push({id: x.mapTo, fields, note: x.note || ''}); }
      continue;
    }
    const o = x.old || {};
    const id = 'c_' + normName(x.name).replace(/ /g, '-').slice(0, 40) + '_' + x.oldId.replace(/[^a-z0-9]/gi, '').slice(-6);
    const muscle = MUSCLES.includes(o.muscle) ? o.muscle : (o.muscle === 'cardio' || x.keepAs.logType === 'cardio' ? 'cardio' : 'core');
    const needsGroup = !MUSCLES.includes(o.muscle) && o.muscle !== 'cardio' && x.keepAs.logType !== 'cardio'; /* unclear muscle: ask once in the library */
    custom.push({id, name: String(x.name).slice(0, 60), logType: x.keepAs.logType, variant: x.keepAs.variant, primary: muscle,
      secondary: (o.secondary || []).filter(m => MUSCLES.includes(m) && m !== muscle), unilateral: o.lateral === 'unilateral' || x.lr > 0, distance: false, custom: true, note: x.note || '', fromOld: x.oldId, needsGroup});
    idFor[x.oldId] = id;
  }
  const exOf = id => resolveExercise(id, custom, prefs);
  const workouts = [], weighins = {};
  for (const w of plan.workouts) {
    const end = num(w.ts) || parseDate(w.date).getTime() + 19 * 3600e3;
    const mins = num(w.duration);
    const bw = num(w.bodyweight) * k;
    const items = [];
    for (const x of w.exercises) {
      const exId = x && idFor[x.exId]; if (!exId) continue;
      const e = exOf(exId);
      const sets = (x.sets || []).filter(s => s && typeof s === 'object' && (s.reps || s.lReps || s.rReps || s.duration || s.distance)).map(s => {
        const o = {id: uid('s'), type: s.type === 'warmup' ? 'warmup' : ['drop', 'failure'].includes(s.type) ? s.type : 'working', done: true, note: typeof s.note === 'string' ? s.note.slice(0, 500) : ''};
        if (e.logType === 'cardio') {
          /* the old "pace" box: minutes per km on runs, the level on a StairMaster or air bike */
          let min = num(s.duration); const km = num(s.distance), pace = num(s.pace);
          if (!min && km && pace) min = km * pace;
          o.sec = Math.round(min * 60); o.m = Math.round(km * 1000);
          if (pace && ['stairs', 'airbike'].includes(e.variant)) o.level = pace;
          else if (pace && num(s.duration)) o.note = [o.note, `old pace box: ${String(s.pace).slice(0, 10)}`].filter(Boolean).join(', ');
        }
        else if (e.logType === 'timed') { o.sec = num(s.duration) ? Math.round(num(s.duration) * 60) : num(s.reps); o.add = kg(s.weight); }
        else if (e.logType === 'bodyweight') { if (e.unilateral) { o.l = num(s.lReps) || num(s.reps); o.r = num(s.rReps) || num(s.reps); } else o.reps = num(s.reps) || Math.max(num(s.lReps), num(s.rReps)); o.add = kg(s.weight); o.bw = bw || 0; o.mode = o.add ? 'added' : 'plain'; }
        else if (e.logType === 'band') { o.band = 'medium'; o.reps = num(s.reps) || Math.max(num(s.lReps), num(s.rReps)); }
        else { o.kg = kg(s.weight); if (e.unilateral) { o.l = num(s.lReps) || num(s.reps); o.r = num(s.rReps) || num(s.reps); } else o.reps = num(s.reps) || Math.max(num(s.lReps), num(s.rReps)); }
        return o;
      });
      if (sets.length) items.push({uid: uid('i'), exId, sets});
    }
    if (!items.length) continue;
    workouts.push({id: w.id, date: w.date, title: typeof w.title === 'string' && w.title.trim() ? w.title.trim().slice(0, 80) : 'Workout', note: typeof w.note === 'string' ? w.note.slice(0, 2000) : '',
      start: mins ? end - mins * 60000 : end - 3600e3, end, items, imported: 'lift5'});
    if (bw) { const wk = weekStartOf(w.date); if (!weighins[wk] || weighins[wk].date < w.date) weighins[wk] = {id: 'bw_' + w.date, date: w.date, kg: +bw.toFixed(1)}; }
  }
  const templates = plan.templates.map(t => ({id: 'tpl_' + String(t.id || t.name).replace(/[^a-z0-9_]/gi, ''), name: String(t.name).slice(0, 60),
    items: t.exercises.filter(x => x && idFor[x.exId]).map(x => ({exId: idFor[x.exId], sets: Math.max(1, Math.min(10, num(x.targetSets) || 3)), reps: 0, link: false}))})).filter(t => t.items.length);
  return {workouts, exercises: custom, prefs, templates, weighins: Object.values(weighins)};
}
/* fit the equipment settings to what the history shows (a 2.5 kg dumbbell rack, a 10 kg kettlebell) */
function fitEquipment(out, st) {
  const exOf = id => resolveExercise(id, out.exercises, out.prefs || []);
  const db = [], kb = new Set();
  for (const w of out.workouts) for (const it of w.items) { const e = exOf(it.exId); if (!e || e.logType !== 'rack') continue; for (const s of it.sets) if (s.kg) { if (e.variant === 'dumbbell') db.push(+s.kg); if (e.variant === 'kettlebell') kb.add(+s.kg); } }
  const patch = {}, notes = [];
  if (db.length >= 10) {
    const on25 = db.filter(v => Math.abs(v / 2.5 - Math.round(v / 2.5)) < 1e-9).length / db.length, on2 = db.filter(v => v % 2 === 0).length / db.length;
    if (on25 >= .8 && on2 < .8 && st.steps.dumbbell !== 2.5) { patch.steps = Object.assign({}, st.steps, {dumbbell: 2.5}); patch.dbMin = 2.5; notes.push('dumbbells in 2.5 kg steps'); }
    const mx = Math.max(...db); if (mx > st.dbMax) { patch.dbMax = Math.ceil(mx / 2.5) * 2.5; notes.push(`dumbbells up to ${patch.dbMax} kg`); }
  }
  const add = [...kb].filter(v => !st.kettlebells.includes(v)).sort((a, b) => a - b);
  if (add.length) { patch.kettlebells = st.kettlebells.concat(add).sort((a, b) => a - b); notes.push(`kettlebell${add.length > 1 ? 's' : ''} ${add.join(', ')} kg added`); }
  return {patch, notes};
}

/* ---------- starter templates (first run) ---------- */
const STARTERS = [
  {id:'start_push', name:'Push', note:'Chest, shoulders, triceps', items:[['bench-press',4,6],['overhead-press',3,8],['incline-dumbbell-press',3,10],['lateral-raise',3,12],['triceps-pushdown',3,12]]},
  {id:'start_pull', name:'Pull', note:'Back, biceps, rear delts', items:[['deadlift',3,5],['pull-up',3,8],['barbell-row',3,8],['face-pull',3,15],['barbell-curl',3,10]]},
  {id:'start_legs', name:'Legs', note:'Quads, hamstrings, glutes, calves', items:[['back-squat',4,5],['romanian-deadlift',3,8],['leg-press',3,12],['lying-leg-curl',3,12],['standing-calf-raise',3,15]]},
  {id:'start_full', name:'Full body', note:'The big lifts, one each', items:[['back-squat',3,5],['bench-press',3,6],['barbell-row',3,8],['overhead-press',3,8],['plank',3,0]]},
];
function starterTemplates() { return STARTERS.map(t => ({id: t.id, name: t.name, note: t.note, starter: true, items: t.items.map(([exId, sets, reps]) => ({exId, sets, reps, link: false}))})); }

/* ---------- Garmin Connect activities (Activities > All activities > Export CSV) ---------- */
/* cardio comes in as finished workouts; anything LIFT has no exercise for is listed, never guessed */
const GARMIN = [
  [/treadmill/, 'treadmill-run'], [/trail run|track run|street run|road run|^running$|^run$|virtual run|ultra run/, 'outdoor-run'],
  [/hik|walk/, 'outdoor-walk'], [/indoor cycl|virtual ride|spin|stationary/, 'stationary-bike'], [/cycl|bik|ride|gravel/, 'outdoor-cycle'],
  [/indoor row|row/, 'rowing-machine'], [/ellip/, 'elliptical'], [/stair|floor climb|step/, 'stairmaster'], [/ski ?erg/, 'skierg'], [/jump rope|skip/, 'jump-rope'],
];
function csvRows(text) {
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; continue; }
    if (c === '"') q = true; else if (c === ',') { row.push(f); f = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; } else f += c;
  }
  if (f || row.length) { row.push(f); rows.push(row); }
  return rows.filter(r => r.some(x => x.trim()));
}
const gNum = v => { const n = parseFloat(String(v || '').replace(/,/g, '')); return isNaN(n) ? 0 : n; };
const gTime = v => { const p = String(v || '').trim().split(':').map(Number); if (!p.length || p.some(isNaN)) return 0; return Math.round(p.reduce((a, x) => a * 60 + x, 0)); };
function parseGarmin(text) {
  const rows = csvRows(String(text || '').replace(/^\ufeff/, ''));
  if (!rows.length) throw new Error('This file is empty.');
  const h = rows[0].map(x => x.trim().toLowerCase()), col = name => h.indexOf(name);
  const iType = col('activity type'), iDate = col('date');
  if (iType < 0 || iDate < 0) throw new Error('This is not a Garmin Connect activities file.');
  const iTitle = col('title'), iDist = col('distance'), iCal = col('calories'), iTime = col('time') >= 0 ? col('time') : col('moving time'), iHr = col('avg hr');
  const acts = [], skipped = {};
  for (const r of rows.slice(1)) {
    const type = (r[iType] || '').trim(), when = (r[iDate] || '').trim(), m = when.match(/^(\d{4}-\d{2}-\d{2})[ T](\d{1,2}):(\d{2})(?::(\d{2}))?/);
    if (!type || !m) continue;
    const t = type.toLowerCase(), hit = GARMIN.find(([re]) => re.test(t));
    if (!hit) { skipped[type] = (skipped[type] || 0) + 1; continue; }
    const start = new Date(+m[1].slice(0, 4), +m[1].slice(5, 7) - 1, +m[1].slice(8, 10), +m[2], +m[3], +(m[4] || 0)).getTime();
    acts.push({type, exId: hit[1], date: m[1], start, title: (r[iTitle] || '').trim() || type, dist: iDist >= 0 ? gNum(r[iDist]) : 0, kcal: iCal >= 0 ? gNum(r[iCal]) : 0, sec: iTime >= 0 ? gTime(r[iTime]) : 0, hr: iHr >= 0 ? gNum(r[iHr]) : 0});
  }
  acts.sort((a, b) => a.start - b.start);
  return {acts, skipped, from: acts.length ? acts[0].date : null, to: acts.length ? acts[acts.length - 1].date : null};
}
/* distances in the file are in km or miles (Garmin's own setting); rowing and SkiErg come in metres */
function garminWorkouts(plan, distUnitOfFile = 'km') {
  const per = distUnitOfFile === 'mi' ? MI : 1000;
  return plan.acts.filter(a => a.sec > 0).map(a => {
    const id = 'gm_' + a.date + '_' + new Date(a.start).toTimeString().slice(0, 8).replace(/:/g, '') + '_' + a.exId;
    const metresAlready = /rowing|skierg/.test(a.exId) && a.dist >= 50;
    const set = {id: id + '_s', type: 'working', done: true, ts: a.start + a.sec * 1000, sec: a.sec};
    if (a.dist) set.m = Math.round(metresAlready ? a.dist : a.dist * per);
    if (a.kcal) set.kcal = Math.round(a.kcal);
    if (a.hr) set.note = `avg HR ${Math.round(a.hr)}`;
    return {id, date: a.date, title: a.title, note: 'From Garmin', start: a.start, end: a.start + a.sec * 1000, items: [{uid: id + '_i', exId: a.exId, link: false, sets: [set]}], skipped: 0, templateId: null, source: 'garmin'};
  });
}

/* ---------- switching kg <-> lb ---------- */
/* history keeps its exact weight (to 0.1); equipment that was still the old unit's default becomes the new unit's
   default (a 20 kg bar is a 45 lb bar, not 44.1), anything the owner changed is converted and rounded */
function convertUnits(d, from, to) {
  if (from === to) return d;
  const f = to === 'lb' ? 1 / LB : LB, w = v => (v == null || v === '' || isNaN(v)) ? v : +(+v * f).toFixed(1);
  const set = x => { const y = Object.assign({}, x); for (const k of ['kg', 'add', 'bandKg', 'bw']) if (y[k] != null && y[k] !== '') y[k] = w(y[k]); return y; };
  const items = its => (its || []).map(it => Object.assign({}, it, {sets: (it.sets || []).map(set)}));
  const out = Object.assign({}, d);
  if (d.workouts) out.workouts = d.workouts.map(x => x.deleted ? x : Object.assign({}, x, {items: items(x.items), bw: w(x.bw)}));
  if (d.session) out.session = Object.assign({}, d.session, {items: items(d.session.items)});
  if (d.weighins) out.weighins = d.weighins.map(x => x.deleted ? x : Object.assign({}, x, {kg: w(x.kg)}));
  if (d.exprefs) out.exprefs = d.exprefs.map(x => x.step ? Object.assign({}, x, {step: +(x.step * f).toFixed(2)}) : x);
  if (d.settings) {
    const st = d.settings, A = defaultSettings(from), B = defaultSettings(to), same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    const near = (v, step) => Math.max(step, Math.round(+v * f / step) * step);
    const big = to === 'lb' ? 5 : 2.5, small = to === 'lb' ? 0.5 : 0.25;
    const ns = Object.assign({}, st, {unit: to, bw: w(st.bw)});
    ns.bar = st.bar === A.bar ? B.bar : near(st.bar, big);
    ns.steps = {}; for (const k in B.steps) ns.steps[k] = st.steps && st.steps[k] !== A.steps[k] ? near(st.steps[k], small) : B.steps[k];
    ns.plates = B.plates;
    ns.bars = (st.bars || []).map(b => { const a = A.bars.find(x => x.id === b.id), bb = B.bars.find(x => x.id === b.id); return Object.assign({}, b, {kg: a && bb && a.kg === b.kg ? bb.kg : near(b.kg, big)}); });
    ns.dbMin = st.dbMin === A.dbMin ? B.dbMin : near(st.dbMin, small * 2); ns.dbMax = st.dbMax === A.dbMax ? B.dbMax : near(st.dbMax, big);
    ns.kettlebells = same(st.kettlebells, A.kettlebells) ? B.kettlebells : (st.kettlebells || []).map(k => Math.round(k * f));
    ns.machines = (st.machines || []).map(m => { const a = A.machines.find(x => x.id === m.id), b = B.machines.find(x => x.id === m.id), keep = a && b && same(m, a); if (keep) return b; const o = Object.assign({}, m); for (const k of ['sled', 'min', 'max']) if (o[k] != null) o[k] = near(o[k], big); if (o.step) o.step = near(o.step, small * 2); if (o.kind === 'stack') { const sp = stackSpec(m, st); o.top = near(sp.top, o.step || big); o.fine = near(sp.fine, to === 'lb' ? 0.5 : 0.25); delete o.plates; } return o; });
    ns.bands = (st.bands || []).map(b => { const a = A.bands.find(x => x.id === b.id), bb = B.bands.find(x => x.id === b.id); return Object.assign({}, b, {kg: a && bb && a.kg === b.kg ? bb.kg : near(b.kg, to === 'lb' ? 5 : 1)}); });
    out.settings = ns;
  }
  return out;
}

const api = {parseGarmin, garminWorkouts, csvRows, EX, CARDIO, PLATE_COLORS, ALL_PLATES, LB, MI, UNITS, unitOf, U, plateColor, plateLike, convertUnits, distUnit, distOut, distIn, speedUnit, KB_COLORS, MUSCLES, RANGES, TYPE_LABEL, VARIANT_LABEL, PR_LABEL,
  defaultSettings, mergeSettings, fmt, fmtThousands, mmss, localDate, parseDate, addDays, daysBetween, weekStartOf, isoWeek, roundTo, byDate,
  pairDefault, defaultRest, resolveExercise, inferStep, plateSet, splitPlates, barFor, machineFor, stepFor, stackSpec, stackFor, minFor, dumbbellRange, snapWeight,
  isReal, hasData, setReps, setTotalReps, setWeight, setVolume, e1rm, warmups, dropWeight, computePRs, betterSet, topSet, exerciseBests, workoutSummary, muscleSets, weekWorkouts,
  suggestion, stepUp, backOff, planOf, readSession, nextTarget, whyText, RULES, progressable, cardioFields, cardioDerived, normName, matchOldName, oldToType, planOldImport, convertOldImport, fitEquipment, starterTemplates, OLD_DEFAULTS};
root.L = api;
if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
