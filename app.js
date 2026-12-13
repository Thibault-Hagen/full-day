/* Full Day: check off tasks, earn points, reach your goal for a full day.
   Data lives on each device (localStorage). Optional sync keeps devices in step
   through a private GitHub repo that only the owner's key can open. */
(() => {
  'use strict';

  const APP_VERSION = '1.3.0';
  const STORE_KEY = 'fullday:v1';
  const SYNC_KEY = 'fullday:sync';
  const SYNC_FILE = 'full-day.json';
  const GH_API = 'https://api.github.com';
  const CODE_PREFIX = 'fullday1:';
  const RING_R = 100;
  const RING_C = 2 * Math.PI * RING_R;
  const MAX_PTS = 100;
  const MINUS = '\u2212';
  const WD_LETTER = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
  const WD_ABBR = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const WD_NAME = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  /* ---------- Icons ---------- */

  const svg = (inner, cls = '', sw = 1.8) =>
    `<svg class="ic${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${inner}</svg>`;

  const ICON = {
    check: svg('<path d="M5.5 12.5l4.2 4.2L18.5 7.5"/>', 'i-check'),
    dash: svg('<path d="M7 12h10"/>', 'i-check'),
    minus: svg('<path d="M6 12h12"/>', '', 2),
    plus: svg('<path d="M12 5v14M5 12h14"/>', '', 2),
    chev: svg('<path d="M6 9l6 6 6-6"/>', 'chev', 2),
    left: svg('<path d="M15 6l-6 6 6 6"/>', '', 2),
    right: svg('<path d="M9 6l6 6-6 6"/>', '', 2),
    go: svg('<path d="M9 6l6 6-6 6"/>', 'go', 2),
    up: svg('<path d="M12 19V5M6 11l6-6 6 6"/>', '', 2),
    down: svg('<path d="M12 5v14M6 13l6 6 6-6"/>', '', 2),
    close: svg('<path d="M6 6l12 12M18 6L6 18"/>', '', 2),
    share: svg('<path d="M12 15V3.5M8 7.5l4-4 4 4"/><path d="M6 11v8a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2v-8"/>', 'share-glyph'),
    sun: svg('<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.2M12 19.3v2.2M4.6 4.6l1.6 1.6M17.8 17.8l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.6 19.4l1.6-1.6M17.8 6.2l1.6-1.6"/>'),
    cloud: svg('<path d="M7 18.5h10.5a3.8 3.8 0 0 0 .4-7.6 6 6 0 0 0-11.6 1.3A3.2 3.2 0 0 0 7 18.5z"/>'),
  };

  const TAB_ICON = {
    today: svg('<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.2M12 19.3v2.2M4.6 4.6l1.6 1.6M17.8 17.8l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.6 19.4l1.6-1.6M17.8 6.2l1.6-1.6"/>'),
    history: svg('<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 9.8h17M8 3v4M16 3v4"/><path d="M8 14h.01M12 14h.01M16 14h.01M8 17h.01M12 17h.01" stroke-width="2.4"/>'),
    tasks: svg('<path d="M3.8 7.2l1.9 1.9 3.3-3.6M3.8 15.2l1.9 1.9 3.3-3.6M12.5 7.5h8M12.5 15.5h8"/>'),
    settings: svg('<path d="M4 7h9.5M18.5 7H20M4 17h2.5M11.5 17H20"/><circle cx="16" cy="7" r="2.5"/><circle cx="9" cy="17" r="2.5"/>'),
  };

  const LOGO = `<svg class="logo" viewBox="0 0 32 32" aria-hidden="true" focusable="false"><defs><linearGradient id="logo-grad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFD873"/><stop offset="1" stop-color="#F09A1F"/></linearGradient></defs><circle cx="16" cy="16" r="11.5" fill="none" stroke="url(#logo-grad)" stroke-width="4"/><path d="M11.4 16.4l3.2 3.1 6.2-6.6" fill="none" stroke="url(#logo-grad)" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

  /* ---------- Starter tasks ---------- */

  const STARTER_CATEGORIES = [
    { id: 'basics', name: 'Basics' },
    { id: 'school', name: 'School' },
    { id: 'fitness', name: 'Fitness & health' },
    { id: 'growth', name: 'Growth & hobbies' },
    { id: 'work', name: 'Work & goals' },
    { id: 'slips', name: 'Slip-ups' },
  ];

  function T(id, cat, name, pts, o = {}) {
    return {
      id,
      cat,
      name,
      pts,
      when: o.when || 'every',
      days: o.days || [],
      repeat: !!o.max,
      max: o.max || 3,
      must: !!o.must,
      active: o.active !== false,
      note: o.note || '',
      start: o.start || '', // optional first day (YYYY-MM-DD) the task shows up
      end: o.end || '', // optional last day it shows up
    };
  }

  const STARTER_TASKS = [
    // Basics: small stuff, small points
    T('make-bed', 'basics', 'Make bed', 2),
    T('brush', 'basics', 'Brush teeth', 1, { max: 2, must: true, note: 'Morning and night' }),
    T('floss', 'basics', 'Floss', 1),
    T('shower', 'basics', 'Shower', 2),
    T('water', 'basics', 'Finish a water bottle', 2, { max: 4 }),
    T('tidy', 'basics', 'Tidy room or desk (10 min)', 3),
    T('help-home', 'basics', 'Help out at home', 4, { max: 2, note: 'Dishes, laundry, trash, cooking' }),
    T('plan-tomorrow', 'basics', "Plan tomorrow's top 3", 3),
    T('lights-11', 'basics', 'Lights out by 11 PM', 5, { when: 'school' }),
    T('lights-12', 'basics', 'Lights out by midnight', 5, { when: 'off' }),
    T('deep-clean', 'basics', 'Deep clean room or do laundry', 6, { when: 'off' }),
    T('plan-week', 'basics', 'Plan the week ahead', 5, { when: 'custom', days: [0] }),
    // School
    T('calc', 'school', 'AP Calc BC homework', 12),
    T('stats', 'school', 'AP Stats homework', 10),
    T('micro', 'school', 'AP Micro homework or reading', 10),
    T('other-class', 'school', 'Other class assignment', 8, { max: 3 }),
    T('study-block', 'school', 'Study block (30 min)', 10, { max: 4, note: 'Test prep, review, practice problems' }),
    T('review-notes', 'school', "Review today's class notes (15 min)", 5, { when: 'school' }),
    T('hw-on-track', 'school', 'Homework on track', 5, { when: 'school', must: true, note: 'Nothing due tomorrow is left undone' }),
    // Fitness & health
    T('workout', 'fitness', 'Workout (30+ min)', 15),
    T('abs', 'fitness', 'Ab routine', 8),
    T('stretch', 'fitness', 'Stretch or mobility (10 min)', 4),
    T('steps', 'fitness', 'Hit 8,000 steps', 5),
    T('breakfast', 'fitness', 'Eat a real breakfast', 3),
    T('outside', 'fitness', 'Get outside (15+ min)', 3),
    // Growth & hobbies
    T('read', 'growth', 'Read a book (20 min)', 8, { max: 3 }),
    T('puzzles', 'growth', 'Chess puzzles (15 min)', 4, { max: 2 }),
    T('rapid', 'growth', 'Play a 10-min rapid game', 3, { max: 3 }),
    T('analyze', 'growth', 'Analyze one of my games', 6),
    T('learn', 'growth', 'Learn something new (20 min)', 5, { note: 'A course, video, or article' }),
    T('people', 'growth', 'Time with family or friends', 5),
    // Work & goals
    T('ref', 'work', 'Ref a game', 15, { max: 4, note: 'Center or AR' }),
    T('outreach', 'work', 'Internship outreach', 10, { max: 3, note: 'Email or call one firm' }),
    T('apps', 'work', 'College or scholarship application (30 min)', 12, { max: 2 }),
    T('sie', 'work', 'SIE study (30 min)', 10, { max: 3, start: '2027-01-01', end: '2027-02-28' }),
    T('markets', 'work', 'Markets and investing research (15 min)', 4),
    T('fbla', 'work', 'FBLA prep (20 min)', 6),
    T('project', 'work', 'Side project (30 min)', 8, { max: 2, note: 'Coding, websites, LinkedIn projects' }),
    // Slip-ups: these take points away
    T('doomscroll', 'slips', 'Doomscrolled for an hour or more', -10, { max: 3 }),
    T('phone-bed', 'slips', 'On my phone in bed after midnight', -5),
    T('gaming', 'slips', 'Gaming for 2+ hours', -8),
    T('late-work', 'slips', 'Late or missing assignment', -15, { when: 'school' }),
    T('snooze', 'slips', 'Snoozed 3+ times', -3, { when: 'school' }),
  ];

  const DEFAULT_SETTINGS = { name: 'Thibault', goal: 100, dayStartHour: 3, schoolDays: [1, 2, 3, 4, 5], haptics: true, celebrate: true };

  /* ---------- Small helpers ---------- */

  const clone = (o) => JSON.parse(JSON.stringify(o));
  const $ = (sel, root = document) => root.querySelector(sel);
  const esc = (s) =>
    String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const cssEsc = (s) => (window.CSS && CSS.escape ? CSS.escape(s) : String(s).replace(/["\\]/g, '\\$&'));
  const uid = () => Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
  const fmtPts = (n) => (n > 0 ? `+${n}` : n < 0 ? `${MINUS}${Math.abs(n)}` : '0');
  const fmtScore = (n) => (n < 0 ? `${MINUS}${Math.abs(n)}` : String(n));

  function clampInt(v, min, max, dflt) {
    const n = Math.round(Number(v));
    if (!Number.isFinite(n)) return dflt;
    return Math.min(max, Math.max(min, n));
  }

  /* ---------- Dates (a "day key" is YYYY-MM-DD in local time) ---------- */

  const pad = (n) => String(n).padStart(2, '0');
  const keyOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parseKey = (k) => {
    const [y, m, d] = k.split('-').map(Number);
    return new Date(y, m - 1, d, 12, 0, 0, 0);
  };
  const shiftKey = (k, n) => {
    const d = parseKey(k);
    d.setDate(d.getDate() + n);
    return keyOf(d);
  };
  const weekdayOf = (k) => parseKey(k).getDay();
  const fmtLong = (k) => parseKey(k).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
  const fmtMonthDay = (k) => parseKey(k).toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
  const fmtFull = (k) => parseKey(k).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
  const monthLabel = (mk, withYear) => {
    const [y, m] = mk.split('-').map(Number);
    return new Date(y, m - 1, 1, 12).toLocaleDateString('en-US', withYear ? { month: 'long', year: 'numeric' } : { month: 'long' });
  };
  const shiftMonthKey = (mk, n) => {
    const [y, m] = mk.split('-').map(Number);
    const d = new Date(y, m - 1 + n, 1, 12);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
  };

  const shortDate = (k) => parseKey(k).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const daysBetween = (a, b) => Math.round((parseKey(b) - parseKey(a)) / 86400000);

  // "For 2 months" from Jan 1 runs through Feb 28: the day before the same date two months on.
  function addMonthsKey(k, n) {
    const start = parseKey(k);
    const day = start.getDate();
    const target = new Date(start.getFullYear(), start.getMonth() + n, 1, 12);
    const daysIn = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
    if (day > daysIn) {
      target.setDate(daysIn); // e.g. Jan 31 for 1 month ends on the last day of February
      return keyOf(target);
    }
    target.setDate(day - 1);
    return keyOf(target);
  }

  function rangeLabel(s, e) {
    const thisYear = todayKey().slice(0, 4);
    const fmt = (k, withYear) =>
      parseKey(k).toLocaleDateString('en-US', withYear ? { month: 'short', day: 'numeric', year: 'numeric' } : { month: 'short', day: 'numeric' });
    if (s && e) return `${fmt(s, s.slice(0, 4) !== e.slice(0, 4))}–${fmt(e, e.slice(0, 4) !== thisYear || s.slice(0, 4) !== e.slice(0, 4))}`;
    if (s) return `From ${fmt(s, s.slice(0, 4) !== thisYear)}`;
    return `Until ${fmt(e, e.slice(0, 4) !== thisYear)}`;
  }

  function periodText(t) {
    if (!t.start && !t.end) return null;
    const tk = todayKey();
    const range = rangeLabel(t.start, t.end);
    if (t.end && t.end < tk) return { text: `${range}, ended`, ended: true };
    if (t.start && t.start > tk) {
      const n = daysBetween(tk, t.start);
      return { text: `${range}, starts in ${n} ${n === 1 ? 'day' : 'days'}` };
    }
    return { text: range };
  }

  function periodSummary(s, e) {
    const ok = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v || '');
    if (!ok(s) && !ok(e)) return 'Pick a start date, an end date, or both.';
    if (ok(s) && ok(e)) {
      if (e < s) return 'The end date is before the start date.';
      const n = daysBetween(s, e) + 1;
      return `Shows up ${rangeLabel(s, e)}, ${n} ${n === 1 ? 'day' : 'days'} in all. After that it hides itself.`;
    }
    if (ok(s)) return `Shows up ${rangeLabel(s, '').toLowerCase()} on, with no end date.`;
    return `Shows up ${rangeLabel('', e).toLowerCase()}, then hides itself.`;
  }

  // The day rolls over at settings.dayStartHour, so 1 AM homework still counts for "today".
  function todayKey() {
    const h = state.settings.dayStartHour || 0;
    return keyOf(new Date(Date.now() - h * 3600000));
  }

  /* ---------- State: load, migrate, save ---------- */

  let storageOk = true;

  function freshState() {
    return {
      v: 2,
      createdAt: Date.now(),
      settings: clone(DEFAULT_SETTINGS),
      settingsAt: 0,
      categories: clone(STARTER_CATEGORIES),
      tasks: clone(STARTER_TASKS),
      tasksAt: 0,
      days: {},
      prefs: { collapsed: {}, hideInstall: false, lastBackup: null },
    };
  }

  function normalizeTask(t, catIds, fallbackCat) {
    const n = T(
      String(t.id),
      catIds.has(t.cat) ? t.cat : fallbackCat,
      String(t.name || 'Untitled task').slice(0, 80),
      clampInt(t.pts, -MAX_PTS, MAX_PTS, 0)
    );
    n.when = ['every', 'school', 'off', 'custom'].includes(t.when) ? t.when : 'every';
    n.days = Array.isArray(t.days) ? [...new Set(t.days.map(Number).filter((d) => d >= 0 && d <= 6))].sort((a, b) => a - b) : [];
    n.repeat = !!t.repeat;
    n.max = clampInt(t.max, 2, 20, 3);
    n.must = !!t.must;
    n.active = t.active !== false;
    n.note = typeof t.note === 'string' ? t.note.slice(0, 120) : '';
    n.start = isDayKey(t.start) ? t.start : '';
    n.end = isDayKey(t.end) ? t.end : '';
    if (n.start && n.end && n.end < n.start) [n.start, n.end] = [n.end, n.start];
    return n;
  }
  function isDayKey(v) {
    return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
  }

  function normEntry(e) {
    const out = {
      e: e.e ? String(e.e) : `${e.id}@${Number(e.t) || 0}`,
      id: String(e.id),
      n: String(e.n || ''),
      p: Number(e.p) || 0,
      c: e.c ? String(e.c) : '',
      t: Number(e.t) || 0,
    };
    if (e.u) out.u = Number(e.u) || 0;
    return out;
  }

  // Turns anything we stored (or synced, or restored) into one exact shape, keys in a fixed order.
  function migrate(raw) {
    const base = freshState();
    if (!raw || typeof raw !== 'object') return base;
    const s = { v: 2, createdAt: Number(raw.createdAt) || base.createdAt };

    const rs = raw.settings && typeof raw.settings === 'object' ? raw.settings : {};
    s.settings = {
      name: String(rs.name == null ? DEFAULT_SETTINGS.name : rs.name).slice(0, 30),
      goal: clampInt(rs.goal, 10, 1000, 100),
      dayStartHour: clampInt(rs.dayStartHour, 0, 5, 3),
      schoolDays: Array.isArray(rs.schoolDays)
        ? [...new Set(rs.schoolDays.map(Number).filter((d) => d >= 0 && d <= 6))].sort((a, b) => a - b)
        : [1, 2, 3, 4, 5],
      haptics: rs.haptics !== false,
      celebrate: rs.celebrate !== false,
    };
    s.settingsAt = Number(raw.settingsAt) || 0;

    const cats = Array.isArray(raw.categories)
      ? raw.categories.filter((c) => c && c.id).map((c) => ({ id: String(c.id), name: String(c.name || 'Untitled').slice(0, 40) }))
      : [];
    s.categories = cats.length ? cats : clone(STARTER_CATEGORIES);
    const catIds = new Set(s.categories.map((c) => c.id));
    const fallback = s.categories[0].id;
    const seen = new Set();
    s.tasks = Array.isArray(raw.tasks)
      ? raw.tasks
          .filter((t) => t && t.id != null && !seen.has(String(t.id)) && seen.add(String(t.id)))
          .map((t) => normalizeTask(t, catIds, fallback))
      : clone(STARTER_TASKS);
    s.tasksAt = Number(raw.tasksAt) || 0;

    s.days = {};
    const rawDays = raw.days && typeof raw.days === 'object' ? raw.days : {};
    for (const k of Object.keys(rawDays).sort()) {
      const d = rawDays[k];
      if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || !d || typeof d !== 'object') continue;
      const day = {
        log: Array.isArray(d.log) ? d.log.filter((e) => e && e.id != null).map(normEntry) : [],
        extras: Array.isArray(d.extras)
          ? d.extras.filter((x) => x && x.id).map((x) => ({ id: String(x.id), name: String(x.name || 'One-time task').slice(0, 60), pts: clampInt(x.pts, -MAX_PTS, MAX_PTS, 0) }))
          : [],
        note: typeof d.note === 'string' ? d.note : '',
        noteAt: Number(d.noteAt) || 0,
        gone: Array.isArray(d.gone) ? [...new Set(d.gone.map(String))] : [],
        goneX: Array.isArray(d.goneX) ? [...new Set(d.goneX.map(String))] : [],
        typeAt: Number(d.typeAt) || 0,
        snapAt: Number(d.snapAt) || 0,
      };
      if (d.type === 'school' || d.type === 'off') day.type = d.type;
      if (Array.isArray(d.must)) day.must = d.must.filter((m) => m && m.id).map((m) => ({ id: String(m.id), name: String(m.name || '') }));
      if (d.goal) day.goal = clampInt(d.goal, 10, 1000, 100);
      if (day.gone.length) {
        const g = new Set(day.gone);
        day.log = day.log.filter((e) => !g.has(e.e));
      }
      if (day.goneX.length) {
        const g = new Set(day.goneX);
        day.extras = day.extras.filter((x) => !g.has(x.id));
      }
      day.log.sort((a, b) => a.t - b.t);
      s.days[k] = day;
    }

    const rp = raw.prefs && typeof raw.prefs === 'object' ? raw.prefs : {};
    s.prefs = {
      collapsed: rp.collapsed && typeof rp.collapsed === 'object' ? { ...rp.collapsed } : {},
      hideInstall: !!rp.hideInstall,
      lastBackup: Number(rp.lastBackup) || Number(rs.lastBackup) || null,
    };
    return s;
  }

  function load() {
    let raw = null;
    try {
      raw = localStorage.getItem(STORE_KEY);
    } catch (e) {
      storageOk = false;
      return freshState();
    }
    if (!raw) return freshState();
    try {
      return migrate(JSON.parse(raw));
    } catch (e) {
      try { localStorage.setItem(`${STORE_KEY}:unreadable-${Date.now()}`, raw); } catch (_) { /* ignore */ }
      return freshState();
    }
  }

  let state = load();

  function persist() {
    refreshSnapshot(todayKey());
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(state));
      storageOk = true;
    } catch (e) {
      storageOk = false;
    }
  }
  // Data changed: save it here and let sync know.
  function save() {
    persist();
    markDirty();
  }
  // Only this device's view settings changed (collapsed groups and so on).
  const savePrefs = persist;
  const touchSettings = () => { state.settingsAt = Date.now(); };
  const touchTasks = () => { state.tasksAt = Date.now(); };

  let nameTimer = null;
  function saveSoon() {
    clearTimeout(nameTimer);
    nameTimer = setTimeout(save, 400);
  }

  /* ---------- Day model ---------- */

  const getDay = (k) => state.days[k] || null;

  function ensureDay(k) {
    if (!state.days[k]) {
      state.days[k] = { log: [], extras: [], note: '', noteAt: 0, gone: [], goneX: [], typeAt: 0, snapAt: 0 };
      refreshSnapshot(k);
    }
    return state.days[k];
  }

  const defaultType = (k) => (state.settings.schoolDays.includes(weekdayOf(k)) ? 'school' : 'off');
  const dayType = (k) => {
    const d = getDay(k);
    return d && (d.type === 'school' || d.type === 'off') ? d.type : defaultType(k);
  };

  // A task with dates only exists between its first and last day.
  const inPeriod = (t, k) => (!t.start || k >= t.start) && (!t.end || k <= t.end);

  function showsOn(t, k) {
    if (!inPeriod(t, k)) return false;
    switch (t.when) {
      case 'school': return dayType(k) === 'school';
      case 'off': return dayType(k) === 'off';
      case 'custom': return t.days.includes(weekdayOf(k));
      default: return true;
    }
  }

  const findTask = (id) => state.tasks.find((t) => t.id === id) || null;
  const findItem = (k, id) => findTask(id) || ((getDay(k) || {}).extras || []).find((x) => x.id === id) || null;
  const shownTasks = (k) => state.tasks.filter((t) => t.active && showsOn(t, k));
  const liveMust = (k) => shownTasks(k).filter((t) => t.must).map((t) => ({ id: t.id, name: t.name }));

  // Today always uses the live task list. Past days keep the must-dos and goal they had.
  function mustFor(k) {
    const d = getDay(k);
    if (k === todayKey() || !d || !Array.isArray(d.must)) return liveMust(k);
    return d.must;
  }
  function goalFor(k) {
    const d = getDay(k);
    if (k === todayKey() || !d || !d.goal) return state.settings.goal;
    return d.goal;
  }
  function refreshSnapshot(k) {
    const d = state.days[k];
    if (!d) return;
    const must = liveMust(k);
    const goal = state.settings.goal;
    if (JSON.stringify(must) !== JSON.stringify(d.must || null) || d.goal !== goal) {
      d.must = must;
      d.goal = goal;
      d.snapAt = Date.now();
    }
  }

  function countFor(d, id) {
    if (!d) return 0;
    let c = 0;
    for (const e of d.log) if (e.id === id) c++;
    return c;
  }
  const scoreOf = (k) => {
    const d = getDay(k);
    return d ? d.log.reduce((s, e) => s + (Number(e.p) || 0), 0) : 0;
  };
  function mustStatus(k) {
    const d = getDay(k);
    const list = mustFor(k);
    return { list, missing: list.filter((m) => countFor(d, m.id) === 0) };
  }
  const isFull = (k) => scoreOf(k) >= goalFor(k) && mustStatus(k).missing.length === 0;
  const mustName = (m) => (findTask(m.id) || m).name;

  function dropLastEntry(d, id) {
    for (let i = d.log.length - 1; i >= 0; i--) {
      if (d.log[i].id === id) {
        const [x] = d.log.splice(i, 1);
        d.gone.push(x.e);
        return x;
      }
    }
    return null;
  }

  function firstKey() {
    let min = todayKey();
    for (const k in state.days) if (k < min && state.days[k].log.length) min = k;
    return min;
  }
  function currentStreak() {
    let k = todayKey();
    if (!isFull(k)) k = shiftKey(k, -1);
    let n = 0;
    while (n < 5000 && isFull(k)) {
      n++;
      k = shiftKey(k, -1);
    }
    return n;
  }
  function bestStreak() {
    const end = todayKey();
    let k = firstKey();
    let run = 0;
    let best = 0;
    let guard = 0;
    while (k <= end && guard++ < 5000) {
      if (isFull(k)) {
        run++;
        if (run > best) best = run;
      } else run = 0;
      k = shiftKey(k, 1);
    }
    return best;
  }

  /* ---------- Sync through a private GitHub repo ---------- */

  // Only these parts travel between devices. View settings and the sync key stay on each device.
  const syncDoc = (s) => ({
    app: 'full-day',
    v: 2,
    createdAt: s.createdAt,
    settings: s.settings,
    settingsAt: s.settingsAt || 0,
    categories: s.categories,
    tasks: s.tasks,
    tasksAt: s.tasksAt || 0,
    days: s.days,
  });
  const canon = (s) => JSON.stringify(syncDoc(migrate(syncDoc(s))));

  function mergeDay(a, b) {
    if (!a) return clone(b);
    if (!b) return clone(a);
    const gone = new Set([...(a.gone || []), ...(b.gone || [])]);
    const goneX = new Set([...(a.goneX || []), ...(b.goneX || [])]);
    const log = new Map();
    for (const e of [...a.log, ...b.log]) {
      if (gone.has(e.e)) continue;
      const prev = log.get(e.e);
      if (!prev || (e.u || e.t || 0) > (prev.u || prev.t || 0)) log.set(e.e, e);
    }
    const extras = new Map();
    for (const x of [...a.extras, ...b.extras]) if (!goneX.has(x.id) && !extras.has(x.id)) extras.set(x.id, x);
    const newer = (field) => ((b[field] || 0) > (a[field] || 0) ? b : a);
    const noteSrc = newer('noteAt');
    const typeSrc = newer('typeAt');
    const snapSrc = newer('snapAt');
    const d = {
      log: [...log.values()].sort((x, y) => x.t - y.t),
      extras: [...extras.values()],
      note: noteSrc.note || '',
      noteAt: Math.max(a.noteAt || 0, b.noteAt || 0),
      gone: [...gone],
      goneX: [...goneX],
      typeAt: Math.max(a.typeAt || 0, b.typeAt || 0),
      snapAt: Math.max(a.snapAt || 0, b.snapAt || 0),
    };
    if (typeSrc.type) d.type = typeSrc.type;
    if (snapSrc.must) d.must = snapSrc.must;
    if (snapSrc.goal) d.goal = snapSrc.goal;
    return d;
  }

  // When both devices logged the same one-time thing, keep just one of them.
  function enforceCaps(s, k, isToday) {
    const d = s.days[k];
    if (!d) return;
    const tasks = new Map(s.tasks.map((t) => [t.id, t]));
    const extraIds = new Set(d.extras.map((x) => x.id));
    const seen = new Map();
    const keep = [];
    for (const e of d.log) {
      const t = tasks.get(e.id);
      let cap = Infinity;
      if (t) cap = t.repeat ? (isToday ? t.max : Infinity) : 1;
      else if (extraIds.has(e.id)) cap = 1;
      const n = (seen.get(e.id) || 0) + 1;
      if (n > cap) {
        d.gone.push(e.e);
        continue;
      }
      seen.set(e.id, n);
      keep.push(e);
    }
    d.log = keep;
  }

  function mergeStates(local, remote) {
    const remoteTasks = (remote.tasksAt || 0) > (local.tasksAt || 0);
    const out = {
      v: 2,
      createdAt: Math.min(local.createdAt || Date.now(), remote.createdAt || Date.now()),
      settings: (remote.settingsAt || 0) > (local.settingsAt || 0) ? remote.settings : local.settings,
      settingsAt: Math.max(local.settingsAt || 0, remote.settingsAt || 0),
      categories: remoteTasks ? remote.categories : local.categories,
      tasks: remoteTasks ? remote.tasks : local.tasks,
      tasksAt: Math.max(local.tasksAt || 0, remote.tasksAt || 0),
      days: {},
      prefs: local.prefs,
    };
    const both = [];
    for (const k of new Set([...Object.keys(local.days), ...Object.keys(remote.days)])) {
      out.days[k] = mergeDay(local.days[k], remote.days[k]);
      if (local.days[k] && remote.days[k]) both.push(k);
    }
    const merged = migrate(clone(out));
    const tk = keyOf(new Date(Date.now() - (merged.settings.dayStartHour || 0) * 3600000));
    for (const k of both) enforceCaps(merged, k, k === tk);
    return merged;
  }

  function loadSyncCfg() {
    try {
      const c = JSON.parse(localStorage.getItem(SYNC_KEY) || 'null');
      if (c && c.repo && c.token) return c;
    } catch (e) {
      /* ignore */
    }
    return null;
  }
  let syncCfg = loadSyncCfg();
  const syncInfo = { busy: false, again: false, error: null };
  let syncTimer = null;
  let dataGen = 0;

  function saveSyncCfg() {
    try {
      if (syncCfg) localStorage.setItem(SYNC_KEY, JSON.stringify(syncCfg));
      else localStorage.removeItem(SYNC_KEY);
    } catch (e) {
      /* ignore */
    }
  }

  function markDirty() {
    dataGen++;
    if (!syncCfg) return;
    if (!syncCfg.dirty) {
      syncCfg.dirty = true;
      saveSyncCfg();
    }
    scheduleSync();
  }
  function scheduleSync(ms = 2500) {
    if (!syncCfg) return;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(() => syncNow(false), ms);
  }

  class SyncError extends Error {
    constructor(kind, detail) {
      super(kind);
      this.kind = kind;
      this.detail = detail;
    }
  }

  const SYNC_MESSAGES = {
    auth: "GitHub didn't accept the key. It may be mistyped or expired.",
    repo: "Can't find that repo with this key. Check the name, and that the key includes it.",
    perm: 'The key can see the repo but not save to it. Give it Contents: Read and write.',
    offline: 'Offline. Changes will sync when you reconnect.',
    rate: 'GitHub asked to slow down. Sync will try again in a few minutes.',
    corrupt: "The synced file couldn't be read.",
    busy: 'Another device was saving at the same moment. Try again.',
  };
  const syncMessage = (e) => SYNC_MESSAGES[e.kind] || `GitHub had a problem${e.detail ? ` (${e.detail})` : ''}. Try again in a minute.`;
  const hardError = () => syncInfo.error && ['auth', 'repo', 'perm', 'corrupt'].includes(syncInfo.error.kind);

  async function ghFetch(path, opts = {}) {
    try {
      return await fetch(`${GH_API}${path}`, {
        method: opts.method || 'GET',
        cache: 'no-store',
        headers: Object.assign({ Accept: 'application/vnd.github+json', Authorization: `Bearer ${syncCfg.token}` }, opts.headers || {}),
        body: opts.body,
      });
    } catch (e) {
      throw new SyncError('offline');
    }
  }
  async function failFrom(res) {
    if (res.status === 401) return new SyncError('auth');
    if (res.status === 403 || res.status === 429) {
      let j = {};
      try { j = await res.json(); } catch (e) { /* ignore */ }
      if (res.status === 429 || /rate limit/i.test(j.message || '')) return new SyncError('rate');
      return new SyncError('perm');
    }
    if (res.status === 404) return new SyncError('repo');
    return new SyncError('http', String(res.status));
  }
  const repoPath = () => `/repos/${syncCfg.repo}`;
  const filePath = () => `${repoPath()}/contents/${SYNC_FILE}`;

  // A small listing call tells us whether the synced file changed, without downloading it.
  async function remoteSha() {
    const res = await ghFetch(`${repoPath()}/contents/`);
    if (res.status === 404) {
      const repo = await ghFetch(repoPath());
      if (repo.ok) return null; // a brand-new, empty repo
      throw await failFrom(repo);
    }
    if (!res.ok) throw await failFrom(res);
    const list = await res.json();
    const f = Array.isArray(list) ? list.find((x) => x.path === SYNC_FILE) : null;
    return f ? f.sha : null;
  }

  function b64encode(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(bin);
  }
  function b64decode(b64) {
    const bin = atob(String(b64).replace(/\s/g, ''));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }

  async function pullFile() {
    const res = await ghFetch(filePath(), { headers: { Accept: 'application/vnd.github.object+json' } });
    if (res.status === 404) return { doc: null, sha: null };
    if (!res.ok) throw await failFrom(res);
    const j = await res.json();
    let text = '';
    if (j.encoding === 'base64' && j.content) {
      text = b64decode(j.content);
    } else {
      // Files over 1 MB only come back raw.
      const raw = await ghFetch(filePath(), { headers: { Accept: 'application/vnd.github.raw+json' } });
      if (!raw.ok) throw await failFrom(raw);
      text = await raw.text();
    }
    let doc = null;
    if (text.trim()) {
      try {
        doc = JSON.parse(text);
      } catch (e) {
        throw new SyncError('corrupt');
      }
    }
    return { doc, sha: j.sha || null };
  }

  function deviceLabel() {
    const ua = navigator.userAgent;
    if (/iPhone/.test(ua)) return 'iPhone';
    if (/iPad/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return 'iPad';
    if (/Macintosh/.test(ua)) return 'Mac';
    if (/Android/.test(ua)) return 'Android';
    if (/Windows/.test(ua)) return 'Windows PC';
    return 'a device';
  }

  async function pushFile(doc, sha) {
    const body = { message: `Sync from ${deviceLabel()}`, content: b64encode(JSON.stringify(doc)) };
    if (sha) body.sha = sha;
    const res = await ghFetch(filePath(), { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (res.status === 409 || res.status === 422) return { conflict: true };
    if (res.status === 404) throw new SyncError('perm');
    if (!res.ok) throw await failFrom(res);
    const j = await res.json();
    return { sha: (j.content && j.content.sha) || null };
  }

  // Pull, merge, push. Every device does the same thing, so they all end up with the same day.
  async function syncNow(manual) {
    if (!syncCfg) return false;
    if (syncInfo.busy) {
      syncInfo.again = true;
      return false;
    }
    clearTimeout(syncTimer);
    syncInfo.busy = true;
    updateSyncUI();
    flushNote();
    let ok = false;
    try {
      let rsha = await remoteSha();
      if (rsha && rsha === syncCfg.sha && !syncCfg.dirty) {
        ok = true;
      } else {
        for (let attempt = 0; attempt < 4 && !ok; attempt++) {
          const remote = rsha ? await pullFile() : { doc: null, sha: null };
          const before = canon(state);
          if (remote.doc) {
            state = mergeStates(state, migrate(remote.doc));
            persist();
          }
          const after = canon(state);
          if (after !== before) remoteChanged();
          const remoteText = remote.doc ? canon(migrate(remote.doc)) : null;
          if (remoteText === after) {
            syncCfg.sha = remote.sha;
            ok = true;
            break;
          }
          const genAtPush = dataGen;
          const put = await pushFile(syncDoc(state), remote.sha);
          if (put.conflict) {
            rsha = await remoteSha();
            continue;
          }
          syncCfg.sha = put.sha;
          ok = true;
          if (dataGen !== genAtPush) syncInfo.again = true; // something changed while we were saving
        }
        if (!ok) throw new SyncError('busy');
      }
      if (!syncInfo.again) syncCfg.dirty = false;
      syncCfg.last = Date.now();
      syncInfo.error = null;
      saveSyncCfg();
    } catch (e) {
      const err = e instanceof SyncError ? e : new SyncError('http', e && e.message);
      syncInfo.error = { kind: err.kind, msg: syncMessage(err) };
      if (manual) toast(syncInfo.error.msg);
    } finally {
      syncInfo.busy = false;
      updateSyncUI();
      if (syncInfo.again) {
        syncInfo.again = false;
        scheduleSync(800);
      } else if (syncInfo.error && syncInfo.error.kind === 'rate') {
        scheduleSync(5 * 60000);
      }
    }
    return ok;
  }

  let pendingRender = false;
  function remoteChanged() {
    const active = document.activeElement;
    if (document.getElementById('sheet-root').firstChild || (active && /^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName))) {
      pendingRender = true;
      return;
    }
    render();
  }

  function ago(t) {
    const s = Math.round((Date.now() - t) / 1000);
    if (s < 45) return 'just now';
    const m = Math.round(s / 60);
    if (m < 60) return `${m} min ago`;
    const h = Math.round(m / 60);
    if (h < 24) return `${h} hr ago`;
    return `on ${new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;
  }
  function syncStatusText() {
    if (!syncCfg) return 'Sync is off';
    if (syncInfo.busy) return 'Syncing';
    if (syncInfo.error) return syncInfo.error.kind === 'offline' ? 'Offline, will sync later' : 'Sync needs attention';
    if (syncCfg.last) return `Synced ${ago(syncCfg.last)}`;
    return 'Not synced yet';
  }
  function updateSyncUI() {
    for (const el of document.querySelectorAll('[data-sync-status]')) {
      el.textContent = syncStatusText();
      el.closest('.side-foot, .srow')?.classList.toggle('err', hardError());
    }
    const detail = document.getElementById('sync-detail');
    if (detail) {
      detail.textContent = syncInfo.error ? syncInfo.error.msg : '';
      detail.hidden = !syncInfo.error;
    }
    const b = document.getElementById('sync-banner');
    if (b) {
      b.innerHTML = hardError()
        ? `<div class="banner warn"><span>Sync is paused. ${esc(syncInfo.error.msg)}</span><button type="button" data-action="sync-setup">Fix</button></div>`
        : '';
    }
  }

  function makeSetupCode() {
    return CODE_PREFIX + btoa(JSON.stringify({ r: syncCfg.repo, t: syncCfg.token }));
  }
  function readSetupCode(text) {
    const s = String(text || '').trim();
    if (!s.startsWith(CODE_PREFIX)) return null;
    try {
      const o = JSON.parse(atob(s.slice(CODE_PREFIX.length)));
      if (o && o.r && o.t) return { repo: String(o.r), token: String(o.t) };
    } catch (e) {
      /* ignore */
    }
    return null;
  }

  async function connectSync(repoIn, tokenIn) {
    const repo = String(repoIn || '')
      .trim()
      .replace(/^https?:\/\/github\.com\//i, '')
      .replace(/\.git$/i, '')
      .replace(/\/+$/, '');
    const token = String(tokenIn || '').trim();
    if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) return 'Enter the repo as owner/name, like Thibault-Hagen/full-day-data.';
    if (!token) return 'Paste your GitHub key.';
    const prev = syncCfg;
    syncCfg = { repo, token, sha: null, dirty: true, last: null };
    syncInfo.error = null;
    const ok = await syncNow(false);
    if (!ok) {
      const msg = syncInfo.error ? syncInfo.error.msg : "Couldn't connect.";
      syncCfg = prev;
      syncInfo.error = null;
      saveSyncCfg();
      updateSyncUI();
      return msg;
    }
    saveSyncCfg();
    return null;
  }

  /* ---------- Environment ---------- */

  const isStandalone = () =>
    (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isMacSafari = !isIOS && /Macintosh/.test(navigator.userAgent) && /Safari/.test(navigator.userAgent) && !/Chrome|Chromium|Edg|Firefox/.test(navigator.userAgent);
  const reduceMotion = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let installEvent = null;

  let hapticEl = null;
  function haptic() {
    if (!state.settings.haptics) return;
    try {
      if (typeof navigator.vibrate === 'function') {
        navigator.vibrate(8);
        return;
      }
      // iOS Safari has no vibrate(); toggling a hidden native switch gives a light tap on iOS 18+.
      if (!hapticEl) {
        hapticEl = document.createElement('label');
        hapticEl.className = 'haptic';
        hapticEl.setAttribute('aria-hidden', 'true');
        hapticEl.innerHTML = '<input type="checkbox" switch tabindex="-1">';
        document.body.appendChild(hapticEl);
      }
      hapticEl.click();
    } catch (e) {
      /* no haptics on this device */
    }
  }

  /* ---------- UI state ---------- */

  const ui = { tab: 'today', viewKey: null, ringKey: null, ringP: 0, moreOpen: false, reorder: false, month: null };
  const view = document.getElementById('view');
  const currentKey = () => ui.viewKey || todayKey();

  let toastTimer = null;
  function toast(msg, action) {
    const el = document.getElementById('toast');
    el.innerHTML = `<span>${esc(msg)}</span>${action ? `<button type="button">${esc(action.label)}</button>` : ''}`;
    if (action) el.querySelector('button').addEventListener('click', () => { hideToast(); action.run(); }, { once: true });
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, action ? 4500 : 2600);
  }
  function hideToast() {
    document.getElementById('toast').classList.remove('show');
  }

  const TABS = [['today', 'Today'], ['history', 'History'], ['tasks', 'Tasks'], ['settings', 'Settings']];
  function renderTabbar() {
    document.getElementById('tabbar').innerHTML =
      `<div class="brand">${LOGO}<span>Full Day</span></div>` +
      TABS.map(
        ([id, label]) =>
          `<button type="button" class="tab" data-action="tab" data-tab="${id}" aria-current="${ui.tab === id ? 'page' : 'false'}">${TAB_ICON[id]}<span>${label}</span></button>`
      ).join('') +
      `<button type="button" class="side-foot" data-action="tab" data-tab="settings">${ICON.cloud}<span data-sync-status></span></button>`;
  }

  function render() {
    pendingRender = false;
    for (const b of document.querySelectorAll('.tab')) b.setAttribute('aria-current', b.dataset.tab === ui.tab ? 'page' : 'false');
    document.body.classList.toggle('on-today', ui.tab === 'today');
    if (ui.tab === 'history') renderHistory();
    else if (ui.tab === 'tasks') renderTasks();
    else if (ui.tab === 'settings') renderSettings();
    else renderToday();
    updateSyncUI();
  }

  /* ---------- Today ---------- */

  function installHint() {
    if (isStandalone() || state.prefs.hideInstall) return '';
    if (isIOS) {
      return `<div class="hint">${ICON.share}<p><strong>Add to Home Screen</strong> for the full app: tap Share, then Add to Home Screen.</p><button type="button" class="icon-btn" data-action="hide-install" aria-label="Hide this tip">${ICON.close}</button></div>`;
    }
    if (installEvent) {
      return `<div class="hint">${LOGO}<p><strong>Install Full Day</strong> to open it like an app.</p><button type="button" class="btn-sm primary" data-action="install">Install</button><button type="button" class="icon-btn" data-action="hide-install" aria-label="Hide this tip">${ICON.close}</button></div>`;
    }
    return '';
  }

  function heroHTML(k) {
    const p0 = ui.ringKey === k ? ui.ringP : 0;
    return `<section class="hero">
      <div class="ring-wrap">
        <svg class="ring" viewBox="0 0 240 240" aria-hidden="true" focusable="false">
          <defs><linearGradient id="sun-grad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFD873"/><stop offset="1" stop-color="#F09A1F"/></linearGradient></defs>
          <circle class="ring-track" cx="120" cy="120" r="${RING_R}"/>
          <circle class="ring-fill${p0 === 0 ? ' zero' : ''}" cx="120" cy="120" r="${RING_R}" transform="rotate(-90 120 120)"
            stroke-dasharray="${RING_C.toFixed(2)}" style="stroke-dashoffset:${(RING_C * (1 - p0)).toFixed(2)}"/>
        </svg>
        <div class="ring-center"><div class="score" id="score">0</div><div class="score-sub" id="score-sub"></div></div>
      </div>
      <p class="status" id="status" aria-live="polite"></p>
      <p class="substatus" id="substatus"></p>
      <div class="musts" id="musts"></div>
    </section>`;
  }

  function taskRow(t, isExtra = false) {
    const neg = t.pts < 0;
    const cls = ['task', neg && 'neg', t.repeat && 'rep', t.must && 'must', isExtra && 'extra'].filter(Boolean).join(' ');
    const sub = [];
    if (t.must) sub.push('<span class="must-label">Must-do</span>');
    if (t.note) sub.push(`<span>${esc(t.note)}</span>`);
    if (t.end) sub.push(`<span>Until ${esc(shortDate(t.end))}</span>`);
    if (t.repeat) sub.push(t.max <= 8 ? `<span class="dots" aria-hidden="true">${'<i></i>'.repeat(t.max)}</span>` : '<span class="dots-text"></span>');
    let side = '';
    if (isExtra) {
      side = `<button type="button" class="side-btn" data-action="remove-extra" data-id="${esc(t.id)}" aria-label="Remove ${esc(t.name)}">${ICON.close}</button>`;
    } else if (t.repeat) {
      side = `<button type="button" class="side-btn minus" data-action="unlog" data-id="${esc(t.id)}" aria-label="Take one off ${esc(t.name)}" hidden>${ICON.minus}</button>`;
    }
    return `<li class="${cls}" data-id="${esc(t.id)}">
      <button type="button" class="task-hit" data-action="log" data-id="${esc(t.id)}"${t.repeat ? '' : ' aria-pressed="false"'}>
        <span class="check" aria-hidden="true">${neg ? ICON.dash : ICON.check}<span class="cnt"></span></span>
        <span class="tx"><span class="nm">${esc(t.name)}</span>${sub.length ? `<span class="sub">${sub.join('')}</span>` : ''}</span>
        <span class="pts">${fmtPts(t.pts)}</span>
      </button>${side}
    </li>`;
  }

  function groupHTML(cat, list) {
    const collapsed = !!state.prefs.collapsed[cat.id];
    const allNeg = list.every((t) => t.pts < 0);
    return `<section class="group${collapsed ? ' collapsed' : ''}" data-group="${esc(cat.id)}">
      <button type="button" class="group-head" data-action="collapse" data-id="${esc(cat.id)}" aria-expanded="${!collapsed}">
        <span class="group-title">${esc(cat.name)}</span>
        <span class="group-meta">${allNeg ? '' : `<span data-count="${esc(cat.id)}"></span>`}<span class="earned" data-sum="${esc(cat.id)}"></span>${ICON.chev}</span>
      </button>
      <div class="card"><ul class="list tl">${list.map((t) => taskRow(t)).join('')}</ul></div>
    </section>`;
  }

  function renderToday() {
    const tk = todayKey();
    if (ui.viewKey && ui.viewKey >= tk) ui.viewKey = null;
    const k = currentKey();
    const isToday = k === tk;
    const type = dayType(k);
    const shown = shownTasks(k);
    const shownIds = new Set(shown.map((t) => t.id));
    const others = state.tasks.filter((t) => t.active && !shownIds.has(t.id) && inPeriod(t, k));
    const d = getDay(k);
    const extras = d ? d.extras : [];

    let side = '';
    if (!storageOk) side += `<div class="banner warn"><span>This browser isn't saving your check-offs. Private browsing can cause this.</span></div>`;
    if (!isToday) side += `<div class="banner"><span>Editing a past day</span><button type="button" data-action="back-today">Back to today</button></div>`;
    side += '<div id="sync-banner"></div>';
    side += `<header class="day-head">
      <div><p class="day-kicker">${esc(fmtMonthDay(k))}</p><h1 class="day-title">${esc(WD_NAME[weekdayOf(k)])}</h1></div>
      <div class="seg-toggle" role="group" aria-label="Kind of day">
        <button type="button" data-action="set-type" data-type="school" aria-pressed="${type === 'school'}">School</button>
        <button type="button" data-action="set-type" data-type="off" aria-pressed="${type === 'off'}">Off</button>
      </div>
    </header>`;
    if (isToday) side += installHint();
    side += heroHTML(k);

    let main = '';
    for (const cat of state.categories) {
      const list = shown.filter((t) => t.cat === cat.id);
      if (list.length) main += groupHTML(cat, list);
    }
    main += `<div class="add-list"><button type="button" class="btn btn-quiet btn-block" data-action="new-task">${ICON.plus}<span>Add a task to your list</span></button></div>`;
    main += `<section class="group" data-group="extra">
      <div class="group-head"><span class="group-title">${isToday ? 'Today only' : 'This day only'}</span><span class="group-meta"><span class="earned" data-sum="extra"></span></span></div>
      <div class="card"><ul class="list tl">${extras.map((x) => taskRow(x, true)).join('')}
        <li><button type="button" class="add-row" data-action="add-extra">${ICON.plus}<span>Add a one-time task</span></button></li>
      </ul></div>
    </section>`;
    if (others.length) {
      main += `<section class="group more${ui.moreOpen ? '' : ' collapsed'}" data-group="more">
        <button type="button" class="group-head" data-action="more" aria-expanded="${ui.moreOpen}">
          <span class="group-title">Not on ${isToday ? "today's" : "this day's"} list</span><span class="group-meta"><span>${others.length}</span>${ICON.chev}</span>
        </button>
        <div class="card"><ul class="list tl">${others.map((t) => taskRow(t)).join('')}</ul></div>
      </section>`;
    }
    main += `<section class="group">
      <label class="group-head" for="day-note"><span class="group-title">Note</span></label>
      <textarea id="day-note" class="input note" rows="3" maxlength="600" placeholder="${isToday ? 'What made today good, or what got in the way?' : 'Anything to remember about this day?'}">${esc(d ? d.note : '')}</textarea>
    </section>`;

    view.innerHTML = `<div class="today-layout"><div class="today-side">${side}</div><div class="today-main">${main}</div></div>`;
    updateToday();
  }

  function ariaFor(item, c) {
    const pts = `${item.pts < 0 ? 'minus ' : ''}${Math.abs(item.pts)} points`;
    if (item.repeat) return `${item.name}, ${pts} each, ${c} of ${item.max} today. Tap to add one.`;
    return `${item.name}, ${pts}${item.must ? ', must-do' : ''}`;
  }

  function updateToday() {
    const k = currentKey();
    const d = getDay(k);
    const counts = new Map();
    if (d) for (const e of d.log) counts.set(e.id, (counts.get(e.id) || 0) + 1);

    for (const li of view.querySelectorAll('li.task')) {
      const id = li.dataset.id;
      const item = findItem(k, id);
      if (!item) continue;
      const c = counts.get(id) || 0;
      li.classList.toggle('done', c > 0);
      const hit = li.querySelector('.task-hit');
      hit.setAttribute('aria-label', ariaFor(item, c));
      if (item.repeat) {
        li.classList.toggle('has-count', c > 0);
        li.classList.toggle('maxed', c >= item.max);
        li.querySelector('.cnt').textContent = c > 0 ? String(c) : '';
        li.querySelectorAll('.dots i').forEach((dot, i) => dot.classList.toggle('on', i < c));
        const dt = li.querySelector('.dots-text');
        if (dt) dt.textContent = `${c} of ${item.max}`;
        const m = li.querySelector('.minus');
        if (m) m.hidden = c === 0;
      } else {
        hit.setAttribute('aria-pressed', String(c > 0));
      }
    }

    const sums = {};
    if (d) {
      for (const e of d.log) {
        const t = findTask(e.id);
        const cat = t ? t.cat : e.c || 'extra';
        sums[cat] = (sums[cat] || 0) + (Number(e.p) || 0);
      }
    }
    for (const el of view.querySelectorAll('[data-sum]')) {
      const v = sums[el.dataset.sum] || 0;
      el.textContent = v ? fmtPts(v) : '';
      el.classList.toggle('neg', v < 0);
    }
    for (const el of view.querySelectorAll('[data-count]')) {
      const rows = [...el.closest('.group').querySelectorAll('li.task')].filter((li) => !li.classList.contains('neg'));
      el.textContent = `${rows.filter((li) => li.classList.contains('done')).length}/${rows.length}`;
    }
    updateHero(k);
  }

  let scoreShown = null;
  let scoreShownKey = null;
  let scoreRaf = 0;
  function animateScore(el, k, to) {
    const from = scoreShownKey === k && scoreShown != null ? scoreShown : 0;
    scoreShown = to;
    scoreShownKey = k;
    cancelAnimationFrame(scoreRaf);
    if (from === to || reduceMotion()) {
      el.textContent = fmtScore(to);
      return;
    }
    const t0 = performance.now();
    const dur = 520;
    const step = (now) => {
      const t = Math.min(1, (now - t0) / dur);
      el.textContent = fmtScore(Math.round(from + (to - from) * (1 - Math.pow(1 - t, 3))));
      if (t < 1) scoreRaf = requestAnimationFrame(step);
    };
    el.textContent = fmtScore(from);
    scoreRaf = requestAnimationFrame(step);
  }

  function updateHero(k) {
    const hero = view.querySelector('.hero');
    if (!hero) return;
    const s = scoreOf(k);
    const g = goalFor(k);
    const ms = mustStatus(k);
    const full = s >= g && ms.missing.length === 0;
    const p = Math.max(0, Math.min(1, s / g));
    const fill = hero.querySelector('.ring-fill');
    fill.getBoundingClientRect(); // let the browser register the old value so the ring animates
    fill.style.strokeDashoffset = (RING_C * (1 - p)).toFixed(2);
    fill.classList.toggle('zero', p === 0);
    ui.ringKey = k;
    ui.ringP = p;

    hero.classList.toggle('is-full', full);
    animateScore($('#score'), k, s);
    $('#score-sub').textContent = `of ${g}`;

    const isToday = k === todayKey();
    const d = getDay(k);
    let status;
    if (full) status = s > g ? `Full day, ${s - g} over the goal` : 'Full day';
    else if (s >= g) status = ms.missing.length === 1 ? 'Finish your must-do to lock it in' : `Finish ${ms.missing.length} must-dos to lock it in`;
    else if (isToday && !(d && d.log.length)) status = 'Check off tasks as you finish them';
    else status = isToday ? `${g - s} points to a full day` : `${g - s} points short of a full day`;
    $('#status').textContent = status;

    const streak = isToday ? currentStreak() : 0;
    $('#substatus').innerHTML = streak > 0 ? `${ICON.sun}<span>${streak}-day streak</span>` : '';

    $('#musts').innerHTML = ms.list.length
      ? `<span class="musts-label">Must-dos</span>${ms.list
          .map((m) => {
            const done = countFor(d, m.id) > 0;
            return `<span class="must-chip${done ? ' done' : ''}"><span class="dot">${done ? ICON.check : ''}</span>${esc(mustName(m))}</span>`;
          })
          .join('')}<button type="button" class="musts-edit" data-action="edit-musts">Edit</button>`
      : `<button type="button" class="musts-edit" data-action="edit-musts">Choose must-dos</button>`;

    document.body.style.setProperty('--glow', String(Math.min(1, 0.22 + p * 0.5 + (full ? 0.28 : 0)).toFixed(3)));
  }

  function popRow(id) {
    const li = view.querySelector(`li.task[data-id="${cssEsc(id)}"]`);
    if (!li) return;
    li.classList.remove('pop');
    void li.offsetWidth;
    li.classList.add('pop');
  }

  function doLog(id) {
    const k = currentKey();
    const item = findItem(k, id);
    if (!item) return;
    const d = ensureDay(k);
    const wasFull = isFull(k);
    const c = countFor(d, id);
    if (!item.repeat && c > 0) {
      dropLastEntry(d, id);
      save();
      haptic();
      updateToday();
      return;
    }
    if (item.repeat && c >= item.max) {
      toast(`${item.max} times is the daily limit for this one`);
      return;
    }
    d.log.push({ e: uid(), id, n: item.name, p: item.pts, c: findTask(id) ? item.cat : 'extra', t: Date.now() });
    save();
    haptic();
    updateToday();
    popRow(id);
    if (!wasFull && isFull(k) && k === todayKey()) celebrate();
  }

  function doUnlog(id) {
    const d = getDay(currentKey());
    if (d && dropLastEntry(d, id)) {
      save();
      haptic();
      updateToday();
    }
  }

  function celebrate() {
    const hero = view.querySelector('.hero');
    const n = currentStreak();
    if (hero && state.settings.celebrate) {
      hero.classList.remove('celebrate');
      void hero.offsetWidth;
      hero.classList.add('celebrate');
      if (!reduceMotion()) {
        const wrap = hero.querySelector('.ring-wrap');
        const r = wrap.clientWidth / 2;
        const count = 18;
        for (let i = 0; i < count; i++) {
          const a = (i / count) * Math.PI * 2 - Math.PI / 2;
          const s = document.createElement('span');
          s.className = 'spark';
          const from = r * 0.84;
          const to = r + 14 + Math.random() * 22;
          s.style.setProperty('--sx', `${(Math.cos(a) * from).toFixed(1)}px`);
          s.style.setProperty('--sy', `${(Math.sin(a) * from).toFixed(1)}px`);
          s.style.setProperty('--dx', `${(Math.cos(a) * to).toFixed(1)}px`);
          s.style.setProperty('--dy', `${(Math.sin(a) * to).toFixed(1)}px`);
          s.style.animationDelay = `${Math.round(Math.random() * 90)}ms`;
          wrap.appendChild(s);
          setTimeout(() => s.remove(), 1300);
        }
      }
    }
    setTimeout(haptic, 120);
    toast(n > 1 ? `Full day. ${n} in a row.` : 'Full day. Streak started.');
  }

  function setType(next) {
    const k = currentKey();
    if (dayType(k) === next) return;
    const d = ensureDay(k);
    if (next === defaultType(k)) delete d.type;
    else d.type = next;
    d.typeAt = Date.now();
    if (k !== todayKey()) {
      d.must = liveMust(k);
      d.snapAt = Date.now();
    }
    save();
    renderToday();
    updateSyncUI();
    toast(next === 'off' ? 'Off day. School-day tasks are tucked away below.' : 'School day. School-day tasks are back.');
  }

  function toggleCollapse(id, el) {
    const now = !state.prefs.collapsed[id];
    if (now) state.prefs.collapsed[id] = true;
    else delete state.prefs.collapsed[id];
    savePrefs();
    el.closest('.group').classList.toggle('collapsed', now);
    el.setAttribute('aria-expanded', String(!now));
  }

  function openExtraSheet() {
    const k = currentKey();
    const isToday = k === todayKey();
    openSheet(
      `<div class="grabber"></div>
      <div class="sheet-top"><h2 class="sheet-title">One-time task</h2>${closeBtn()}</div>
      <p class="help top">It shows up on ${isToday ? "today's" : "this day's"} list only.</p>
      <label class="field"><span class="lbl">Name</span><input class="input" id="x-name" maxlength="60" placeholder="Return library books" autocomplete="off" enterkeyhint="done" autofocus></label>
      <div class="field"><span class="lbl-text">Points</span>
        <div class="stepper">${stepBtn('x-pts', -1, 'Fewer points')}<input class="input" id="x-pts" inputmode="numeric" pattern="[0-9]*" value="5" data-min="1" data-max="${MAX_PTS}" aria-label="Points">${stepBtn('x-pts', 1, 'More points')}</div>
      </div>
      <p class="form-error" id="x-err" role="alert" hidden></p>
      <div class="sheet-actions"><button type="button" class="btn btn-primary btn-block" id="x-save">Add to ${isToday ? 'today' : 'this day'}</button></div>`,
      (sheet) => {
        const go = () => {
          const name = $('#x-name', sheet).value.trim();
          const pts = parseInt($('#x-pts', sheet).value, 10);
          const err = $('#x-err', sheet);
          if (!name) { err.textContent = 'Give it a name.'; err.hidden = false; return; }
          if (!Number.isFinite(pts) || pts < 1 || pts > MAX_PTS) { err.textContent = `Points must be a whole number from 1 to ${MAX_PTS}.`; err.hidden = false; return; }
          ensureDay(k).extras.push({ id: 'x-' + uid(), name: name.slice(0, 60), pts });
          save();
          closeSheet();
          renderToday();
        };
        $('#x-save', sheet).addEventListener('click', go);
        $('#x-name', sheet).addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); go(); } });
      },
      'One-time task'
    );
  }

  function removeExtra(id) {
    const k = currentKey();
    const d = getDay(k);
    if (!d) return;
    const i = d.extras.findIndex((x) => x.id === id);
    if (i < 0) return;
    const [x] = d.extras.splice(i, 1);
    const entries = d.log.filter((e) => e.id === id);
    d.log = d.log.filter((e) => e.id !== id);
    d.goneX.push(x.id);
    for (const e of entries) d.gone.push(e.e);
    save();
    renderToday();
    toast(`Removed ${x.name}`, {
      label: 'Undo',
      run: () => {
        // Bring it back under a new id, so a device that already saw the removal still gets it back.
        const nx = { id: 'x-' + uid(), name: x.name, pts: x.pts };
        d.extras.splice(Math.min(i, d.extras.length), 0, nx);
        for (const e of entries) d.log.push({ ...e, e: uid(), id: nx.id });
        d.log.sort((a, b) => a.t - b.t);
        save();
        if (ui.tab === 'today') renderToday();
      },
    });
  }

  let noteTimer = null;
  let notePending = null;
  function queueNote(k, val) {
    notePending = { k, val };
    clearTimeout(noteTimer);
    noteTimer = setTimeout(flushNote, 400);
  }
  function flushNote() {
    clearTimeout(noteTimer);
    if (!notePending) return;
    const { k, val } = notePending;
    notePending = null;
    if (!getDay(k) && !val.trim()) return;
    const d = ensureDay(k);
    if (d.note === val) return;
    d.note = val;
    d.noteAt = Date.now();
    save();
  }

  /* ---------- History ---------- */

  const stat = (label, value, unit, small) =>
    `<div class="stat"><span class="lbl">${esc(label)}</span><span class="val${small ? ' small' : ''}">${esc(String(value))}${unit ? `<span class="unit">${esc(unit)}</span>` : ''}</span></div>`;

  function monthSummary(month, first, tk) {
    const [y, m] = month.split('-').map(Number);
    const daysIn = new Date(y, m, 0).getDate();
    let full = 0;
    let elapsed = 0;
    for (let i = 1; i <= daysIn; i++) {
      const k = `${month}-${pad(i)}`;
      if (k > tk) break;
      if (k < first) continue;
      elapsed++;
      if (isFull(k)) full++;
    }
    return { full, elapsed };
  }

  function recentAverage(first, tk) {
    let sum = 0;
    let n = 0;
    for (let i = 1; i <= 7; i++) {
      const k = shiftKey(tk, -i);
      if (k < first) break;
      sum += scoreOf(k);
      n++;
    }
    return n ? Math.round(sum / n) : null;
  }

  function topRoundedBar(x, y, w, h, r) {
    const rr = Math.min(r, h, w / 2);
    return `M${x},${y + h}V${y + rr}A${rr},${rr} 0 0 1 ${x + rr},${y}H${x + w - rr}A${rr},${rr} 0 0 1 ${x + w},${y + rr}V${y + h}Z`;
  }

  function weekChart(tk) {
    const W = 340;
    const H = 168;
    const top = 22;
    const bottom = 26;
    const left = 2;
    const right = 64;
    const plotH = H - top - bottom;
    const keys = [];
    for (let i = 6; i >= 0; i--) keys.push(shiftKey(tk, -i));
    const vals = keys.map((k) => ({ k, s: scoreOf(k), full: isFull(k) }));
    const goal = state.settings.goal;
    const maxV = Math.max(goal * 1.2, ...vals.map((v) => v.s));
    const band = (W - left - right) / 7;
    const bw = Math.min(24, band * 0.52);
    const base = top + plotH;
    const yOf = (v) => base - (Math.max(0, v) / maxV) * plotH;

    let bars = '';
    let labels = '';
    let hits = '';
    vals.forEach((v, i) => {
      const cx = left + band * i + band / 2;
      const h = base - yOf(v.s);
      if (h > 0.5) bars += `<path class="bar${v.full ? ' full' : ''}" d="${topRoundedBar(cx - bw / 2, base - h, bw, h, 4)}"/>`;
      labels += `<text x="${cx.toFixed(1)}" y="${H - 7}" text-anchor="middle">${i === 6 ? 'Today' : WD_ABBR[weekdayOf(v.k)]}</text>`;
      const label = `${fmtLong(v.k)}: ${fmtScore(v.s)} points${v.full ? ', full day' : ''}`;
      hits += `<rect class="hit" x="${(cx - band / 2).toFixed(1)}" y="${top - 12}" width="${band.toFixed(1)}" height="${plotH + bottom + 12}" rx="8" data-action="open-day" data-key="${v.k}" role="button" tabindex="0" aria-label="${esc(label)}"><title>${esc(label)}</title></rect>`;
    });

    const gy = yOf(goal);
    const t = vals[6];
    const tcx = left + band * 6 + band / 2;
    let tLabelY = yOf(t.s) - 7;
    if (Math.abs(tLabelY - 4 - gy) < 9) tLabelY = gy - 7; // keep today's number off the goal line
    const todayVal = `<text class="val" x="${tcx.toFixed(1)}" y="${Math.max(12, tLabelY).toFixed(1)}" text-anchor="middle">${fmtScore(t.s)}</text>`;
    const goalLine = `<line class="goal" x1="${left}" x2="${W - right + 8}" y1="${gy.toFixed(1)}" y2="${gy.toFixed(1)}"/><text x="${W - right + 14}" y="${(gy + 4).toFixed(1)}">Goal ${goal}</text>`;

    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="group" aria-label="Points for the last 7 days">
      <line class="base" x1="${left}" x2="${W - right + 8}" y1="${base}" y2="${base}"/>
      ${bars}${goalLine}${todayVal}${labels}${hits}
    </svg>`;
  }

  // Each day is a small copy of the Today ring: the gold arc is how far that day got.
  const MINI_R = 17;
  const MINI_C = 2 * Math.PI * MINI_R;
  const miniRing = (p) =>
    `<svg class="mini" viewBox="0 0 40 40" aria-hidden="true" focusable="false"><circle class="mt" cx="20" cy="20" r="${MINI_R}"/>${
      p > 0
        ? `<circle class="mf" cx="20" cy="20" r="${MINI_R}" transform="rotate(-90 20 20)" stroke-dasharray="${MINI_C.toFixed(2)}" stroke-dashoffset="${(MINI_C * (1 - p)).toFixed(2)}"/>`
        : ''
    }</svg>`;

  function calendarGrid(month, tk, first) {
    const [y, m] = month.split('-').map(Number);
    const startWd = new Date(y, m - 1, 1, 12).getDay();
    const daysIn = new Date(y, m, 0).getDate();
    let h = '<div class="cal">';
    h += WD_LETTER.map((l) => `<span class="wd" aria-hidden="true">${l}</span>`).join('');
    for (let i = 0; i < startWd; i++) h += '<span aria-hidden="true"></span>';
    for (let i = 1; i <= daysIn; i++) {
      const k = `${month}-${pad(i)}`;
      const today = k === tk ? ' is-today' : '';
      if (k > tk) {
        h += `<span class="cal-day future" aria-hidden="true"><span class="num">${i}</span></span>`;
        continue;
      }
      const s = scoreOf(k);
      const full = isFull(k);
      const p = Math.max(0, Math.min(1, s / goalFor(k)));
      const tracked = k >= first;
      const cls = full ? 'full' : tracked ? 'prog' : 'before';
      const label = `${fmtLong(k)}: ${fmtScore(s)} points${full ? ', full day' : ''}`;
      h += `<button type="button" class="cal-day ${cls}${today}" data-action="open-day" data-key="${k}" aria-label="${esc(label)}">${!full && tracked ? miniRing(p) : ''}<span class="num">${i}</span></button>`;
    }
    return h + '</div>';
  }

  const legendHTML = () =>
    `<div class="legend" aria-hidden="true"><span class="sw-ring">${miniRing(0.62)}</span><span>Progress toward ${state.settings.goal}</span><span class="gap"></span><span class="sw full"></span><span>Full day</span></div>`;

  function topTasksSection(month) {
    const counts = new Map();
    let slips = 0;
    let slipPts = 0;
    for (const [k, d] of Object.entries(state.days)) {
      if (!k.startsWith(month)) continue;
      for (const e of d.log) {
        if (e.p < 0) {
          slips++;
          slipPts += e.p;
          continue;
        }
        const cur = counts.get(e.id) || { name: e.n, n: 0 };
        cur.n++;
        const t = findTask(e.id);
        if (t) cur.name = t.name;
        counts.set(e.id, cur);
      }
    }
    const top = [...counts.values()].sort((a, b) => b.n - a.n).slice(0, 5);
    const mName = monthLabel(month);
    const max = top.length ? top[0].n : 1;
    let h = `<section class="group"><div class="group-head"><span class="group-title">Most done in ${esc(mName)}</span></div>`;
    h += top.length
      ? `<div class="card"><ul class="list">${top
          .map(
            (r) => `<li class="rank-row"><div class="rank-line"><span>${esc(r.name)}</span><span class="rank-n" aria-label="${r.n} times">${r.n}×</span></div><div class="rank-bar" aria-hidden="true"><i style="width:${Math.max(3, Math.round((r.n / max) * 100))}%"></i></div></li>`
          )
          .join('')}</ul></div>`
      : `<div class="card"><p class="empty">Nothing logged in ${esc(mName)} yet. Your history fills in as you check things off.</p></div>`;
    if (slips) h += `<p class="slip-line">Slip-ups logged this month: ${slips}, for ${fmtPts(slipPts)} points.</p>`;
    return h + '</section>';
  }

  function renderHistory() {
    const tk = todayKey();
    const curMonth = tk.slice(0, 7);
    const first = firstKey();
    const firstMonth = first.slice(0, 7);
    if (!ui.month || ui.month > curMonth) ui.month = curMonth;
    if (ui.month < firstMonth) ui.month = firstMonth;
    const month = ui.month;
    const cur = currentStreak();
    const best = bestStreak();
    const ms = monthSummary(month, first, tk);
    const avg = recentAverage(first, tk);

    view.innerHTML = `<header class="screen-head"><h1 class="screen-title">History</h1></header>
      <section class="stats card" aria-label="Summary">
        ${stat('Current streak', cur, cur === 1 ? 'day' : 'days')}
        ${stat('Best streak', best, best === 1 ? 'day' : 'days')}
        ${stat(`Full days in ${monthLabel(month)}`, ms.full, `of ${ms.elapsed}`)}
        ${avg === null ? stat('Average, last 7 days', 'After your first day', '', true) : stat('Average, last 7 days', fmtScore(avg), 'points')}
      </section>
      <div class="hist-grid">
        <section class="group"><div class="group-head"><span class="group-title">Last 7 days</span></div><div class="card pad">${weekChart(tk)}</div></section>
        <section class="group">
          <div class="group-head"><span class="group-title">${esc(monthLabel(month, true))}</span>
            <span class="cal-nav">
              <button type="button" data-action="month" data-dir="-1" aria-label="Previous month"${month <= firstMonth ? ' disabled' : ''}>${ICON.left}</button>
              <button type="button" data-action="month" data-dir="1" aria-label="Next month"${month >= curMonth ? ' disabled' : ''}>${ICON.right}</button>
            </span>
          </div>
          <div class="card pad">${calendarGrid(month, tk, first)}${legendHTML()}</div>
        </section>
      </div>
      <p class="caption">Tap a day or a bar to see what you did, or to fix it.</p>
      ${topTasksSection(month)}`;
  }

  function openDaySheet(k) {
    const d = getDay(k);
    const s = scoreOf(k);
    const g = goalFor(k);
    const full = isFull(k);
    const ms = mustStatus(k);
    const agg = new Map();
    if (d) {
      for (const e of d.log) {
        const a = agg.get(e.id) || { name: (findItem(k, e.id) || {}).name || e.n, n: 0, p: 0 };
        a.n++;
        a.p += Number(e.p) || 0;
        agg.set(e.id, a);
      }
    }
    const rows = [...agg.values()];
    const musts = ms.list.length
      ? `<div class="musts"><span class="musts-label">Must-dos</span>${ms.list
          .map((m) => {
            const done = countFor(d, m.id) > 0;
            return `<span class="must-chip${done ? ' done' : ''}"><span class="dot">${done ? ICON.check : ''}</span>${esc(mustName(m))}</span>`;
          })
          .join('')}</div>`
      : '';
    const isToday = k === todayKey();
    openSheet(
      `<div class="grabber"></div>
      <div class="sheet-top"><h2 class="sheet-title">${esc(fmtLong(k))}</h2>${closeBtn()}</div>
      <div class="day-score"><span class="big">${fmtScore(s)}</span><span class="of">of ${g}</span>${full ? '<span class="badge-full">Full day</span>' : ''}</div>
      ${musts}
      ${rows.length
        ? `<div class="card"><ul class="list">${rows.map((r) => `<li class="log-row"><span>${esc(r.name)}${r.n > 1 ? `<span class="x">×${r.n}</span>` : ''}</span><span class="pts${r.p < 0 ? ' neg' : ''}">${fmtPts(r.p)}</span></li>`).join('')}</ul></div>`
        : `<p class="help top">Nothing was logged ${isToday ? 'yet today' : 'this day'}.</p>`}
      ${d && d.note ? `<p class="note-view">${esc(d.note)}</p>` : ''}
      <div class="sheet-actions"><button type="button" class="btn btn-quiet btn-block" data-action="edit-day" data-key="${k}">${isToday ? 'Go to today' : 'Edit this day'}</button></div>`,
      null,
      fmtLong(k)
    );
  }

  function editDay(k) {
    ui.viewKey = k === todayKey() ? null : k;
    ui.tab = 'today';
    closeSheet();
    render();
    window.scrollTo(0, 0);
  }

  /* ---------- Tasks ---------- */

  function whenLabel(t) {
    if (t.when === 'school') return 'School days';
    if (t.when === 'off') return 'Off days';
    if (t.when === 'custom') {
      if (t.days.length === 7) return 'Every day';
      return t.days.slice().sort((a, b) => a - b).map((d) => WD_ABBR[d]).join(', ') || 'No days picked';
    }
    return 'Every day';
  }

  function manageRow(t, i, n) {
    const meta = [];
    const when = whenLabel(t);
    if (when !== 'Every day') meta.push(esc(when));
    const period = periodText(t);
    if (period) meta.push(period.ended ? `<span class="paused-label">${esc(period.text)}</span>` : esc(period.text));
    if (t.repeat) meta.push(`up to ${t.max} a day`);
    if (t.must) meta.push('<span class="must-label">must-do</span>');
    if (!t.active) meta.push('<span class="paused-label">paused</span>');
    let metaHTML = meta.join(', ');
    if (metaHTML) metaHTML = metaHTML.charAt(0) === '<' ? metaHTML : metaHTML.charAt(0).toUpperCase() + metaHTML.slice(1);
    const body = `<span class="tx"><span class="nm">${esc(t.name)}</span>${metaHTML ? `<span class="meta">${metaHTML}</span>` : ''}</span><span class="pts${t.pts < 0 ? ' neg' : ''}">${fmtPts(t.pts)}</span>`;
    if (ui.reorder) {
      return `<li class="mrow${t.active ? '' : ' paused'}">${body}<span class="order-btns">
        <button type="button" data-action="task-move" data-id="${esc(t.id)}" data-dir="-1" aria-label="Move ${esc(t.name)} up"${i === 0 ? ' disabled' : ''}>${ICON.up}</button>
        <button type="button" data-action="task-move" data-id="${esc(t.id)}" data-dir="1" aria-label="Move ${esc(t.name)} down"${i === n - 1 ? ' disabled' : ''}>${ICON.down}</button>
      </span></li>`;
    }
    return `<li><button type="button" class="mrow${t.active ? '' : ' paused'}" data-action="edit-task" data-id="${esc(t.id)}">${body}${ICON.go}</button></li>`;
  }

  function renderTasks() {
    let h = `<div class="narrow"><header class="screen-head"><h1 class="screen-title">Tasks</h1><div class="head-actions">
      ${ui.reorder ? '' : '<button type="button" class="btn-sm" data-action="edit-musts">Must-dos</button>'}
      <button type="button" class="btn-sm" data-action="reorder">${ui.reorder ? 'Done' : 'Reorder'}</button>
      ${ui.reorder ? '' : '<button type="button" class="btn-sm primary" data-action="new-task">New task</button>'}
    </div></header>
    <p class="lead">${ui.reorder ? 'Move tasks and categories up or down. Today lists them in this order.' : 'Tap a task to change its points, whether it’s a must-do, the days it shows up, or the dates it runs.'}</p>`;
    state.categories.forEach((cat, ci) => {
      const tasks = state.tasks.filter((t) => t.cat === cat.id);
      const headSide = ui.reorder
        ? `<span class="order-btns">
            <button type="button" data-action="cat-move" data-id="${esc(cat.id)}" data-dir="-1" aria-label="Move ${esc(cat.name)} up"${ci === 0 ? ' disabled' : ''}>${ICON.up}</button>
            <button type="button" data-action="cat-move" data-id="${esc(cat.id)}" data-dir="1" aria-label="Move ${esc(cat.name)} down"${ci === state.categories.length - 1 ? ' disabled' : ''}>${ICON.down}</button>
          </span>`
        : `<button type="button" class="link" data-action="edit-cat" data-id="${esc(cat.id)}" aria-label="Edit ${esc(cat.name)}">Edit</button>`;
      h += `<section class="group"><div class="group-head"><span class="group-title">${esc(cat.name)}</span>${headSide}</div><div class="card"><ul class="list">`;
      tasks.forEach((t, i) => { h += manageRow(t, i, tasks.length); });
      if (!ui.reorder) h += `<li><button type="button" class="add-row" data-action="new-task" data-cat="${esc(cat.id)}">${ICON.plus}<span>Add a task to ${esc(cat.name)}</span></button></li>`;
      h += '</ul></div></section>';
    });
    if (!ui.reorder) h += `<section class="group"><button type="button" class="btn btn-quiet btn-block" data-action="new-cat">Add a category</button></section>`;
    view.innerHTML = h + '</div>';
  }

  function moveTask(id, dir) {
    const t = findTask(id);
    if (!t) return;
    const same = state.tasks.filter((x) => x.cat === t.cat);
    const i = same.indexOf(t);
    const j = i + dir;
    if (j < 0 || j >= same.length) return;
    const a = state.tasks.indexOf(t);
    const b = state.tasks.indexOf(same[j]);
    [state.tasks[a], state.tasks[b]] = [state.tasks[b], state.tasks[a]];
    touchTasks();
    save();
    renderTasks();
    refocus(`[data-action="task-move"][data-id="${cssEsc(id)}"]`, dir);
  }

  function moveCat(id, dir) {
    const arr = state.categories;
    const i = arr.findIndex((c) => c.id === id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= arr.length) return;
    [arr[i], arr[j]] = [arr[j], arr[i]];
    touchTasks();
    save();
    renderTasks();
    refocus(`[data-action="cat-move"][data-id="${cssEsc(id)}"]`, dir);
  }

  function refocus(sel, dir) {
    const btns = [...view.querySelectorAll(sel)];
    const want = btns.find((b) => Number(b.dataset.dir) === dir && !b.disabled) || btns.find((b) => !b.disabled);
    if (want) want.focus();
  }

  function syncTodayEntries(task) {
    const d = getDay(todayKey());
    if (!d) return;
    for (const e of d.log) {
      if (e.id === task.id) {
        e.n = task.name;
        e.p = task.pts;
        e.c = task.cat;
        e.u = Date.now();
      }
    }
  }

  function bindToggle(el, onChange) {
    el.addEventListener('click', () => {
      const on = el.getAttribute('aria-checked') !== 'true';
      el.setAttribute('aria-checked', String(on));
      onChange(on);
    });
  }

  const stepBtn = (forId, step, label) =>
    `<button type="button" data-step="${step}" data-for="${forId}" aria-label="${esc(label)}">${step < 0 ? ICON.minus : ICON.plus}</button>`;

  const switchRow = (id, title, help, on, extra = '') =>
    `<div class="switch-row"><div><div class="sw-title" id="${id}-l">${esc(title)}</div>${help ? `<div class="help">${esc(help)}</div>` : ''}</div>
      <button type="button" class="toggle" role="switch" id="${id}" aria-checked="${on}" aria-labelledby="${id}-l"${extra}></button></div>`;

  function openTaskSheet(id, catId) {
    const existing = id ? findTask(id) : null;
    const t = existing ? clone(existing) : T('t-' + uid(), catId || state.categories[0].id, '', 5);
    let sign = t.pts < 0 ? -1 : 1;
    const amount = Math.abs(t.pts) || 5;
    const hasDates = !!(t.start || t.end);
    const whenOpts = [['every', 'Every day'], ['school', 'School days'], ['off', 'Off days'], ['custom', 'Pick days']];

    openSheet(
      `<div class="grabber"></div>
      <div class="sheet-top"><h2 class="sheet-title">${existing ? 'Edit task' : 'New task'}</h2>${closeBtn()}</div>
      <label class="field"><span class="lbl">Name</span><input class="input" id="f-name" value="${esc(t.name)}" maxlength="60" placeholder="Read a book (20 min)" autocomplete="off" enterkeyhint="done"${existing ? '' : ' autofocus'}></label>
      <div class="field"><span class="lbl-text">Points</span>
        <div class="seg sign" id="f-sign" role="group" aria-label="Earn or lose points">
          <button type="button" data-v="1" aria-pressed="${sign > 0}">Earns points</button>
          <button type="button" data-v="-1" aria-pressed="${sign < 0}">Loses points</button>
        </div>
        <div class="stepper mt10">${stepBtn('f-pts', -1, 'Fewer points')}<input class="input" id="f-pts" inputmode="numeric" pattern="[0-9]*" value="${amount}" data-min="1" data-max="${MAX_PTS}" aria-label="Points">${stepBtn('f-pts', 1, 'More points')}</div>
      </div>
      <div class="field" id="f-must-wrap"${sign < 0 ? ' hidden' : ''}><span class="lbl-text">Priority</span>
        <div class="seg" id="f-must" role="group" aria-label="Optional or must-do">
          <button type="button" data-v="0" aria-pressed="${!t.must}">Optional</button>
          <button type="button" data-v="1" aria-pressed="${t.must}">Must-do</button>
        </div>
        <span class="help">A day only counts as full once every must-do on that day’s list is done. Optional tasks still earn points.</span>
      </div>
      <label class="field"><span class="lbl">Category</span><select class="input" id="f-cat">${state.categories.map((c) => `<option value="${esc(c.id)}"${c.id === t.cat ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>
      <div class="field"><span class="lbl-text">Shows up on</span>
        <div class="seg" id="f-when" role="group" aria-label="Shows up on">${whenOpts.map(([v, l]) => `<button type="button" data-v="${v}" aria-pressed="${t.when === v}">${l}</button>`).join('')}</div>
        <div class="seg days mt10" id="f-days" role="group" aria-label="Days"${t.when === 'custom' ? '' : ' hidden'}>${WD_LETTER.map((l, i) => `<button type="button" data-d="${i}" aria-pressed="${t.days.includes(i)}" aria-label="${WD_NAME[i]}">${l}</button>`).join('')}</div>
        <span class="help">School days and off days follow your settings. You can switch any single day on Today.</span>
      </div>
      <div class="field"><span class="lbl-text">Time period</span>
        <div class="seg" id="f-pmode" role="group" aria-label="Time period">
          <button type="button" data-v="always" aria-pressed="${!hasDates}">Always</button>
          <button type="button" data-v="dates" aria-pressed="${hasDates}">Set dates</button>
        </div>
        <div id="f-dates"${hasDates ? '' : ' hidden'}>
          <div class="date-row mt10">
            <label class="date-field"><span class="lbl">From</span><input class="input" type="date" id="f-start" value="${esc(t.start || todayKey())}"></label>
            <label class="date-field"><span class="lbl">Until</span><input class="input" type="date" id="f-end" value="${esc(t.end)}"></label>
          </div>
          <div class="seg quick mt10" id="f-len" role="group" aria-label="How long">
            <button type="button" data-days="7">1 week</button>
            <button type="button" data-days="14">2 weeks</button>
            <button type="button" data-months="1">1 month</button>
            <button type="button" data-months="2">2 months</button>
            <button type="button" data-months="3">3 months</button>
            <button type="button" data-open="1">No end</button>
          </div>
          <span class="help" id="f-period-sum"></span>
        </div>
      </div>
      ${switchRow('f-repeat', 'Can repeat', 'Tap it more than once a day for more points', t.repeat)}
      <div class="field" id="f-max-wrap"${t.repeat ? '' : ' hidden'}><span class="lbl-text">Most times per day</span>
        <div class="stepper">${stepBtn('f-max', -1, 'Fewer times')}<input class="input" id="f-max" inputmode="numeric" pattern="[0-9]*" value="${t.max || 3}" data-min="2" data-max="20" aria-label="Most times per day">${stepBtn('f-max', 1, 'More times')}</div>
      </div>
      ${switchRow('f-active', 'Show on Today', 'Turn this off to pause the task without deleting it', t.active)}
      <label class="field"><span class="lbl">Note (optional)</span><input class="input" id="f-note" value="${esc(t.note)}" maxlength="80" placeholder="Shown under the name" autocomplete="off" enterkeyhint="done"></label>
      <p class="form-error" id="f-err" role="alert" hidden></p>
      <div class="sheet-actions">
        <button type="button" class="btn btn-primary btn-block" id="f-save">${existing ? 'Save changes' : 'Add task'}</button>
        ${existing ? '<button type="button" class="btn btn-danger btn-block" id="f-del">Delete task</button>' : ''}
      </div>`,
      (sheet) => {
        const q = (s) => $(s, sheet);
        q('#f-sign').addEventListener('click', (e) => {
          const b = e.target.closest('button');
          if (!b) return;
          sign = Number(b.dataset.v);
          for (const x of q('#f-sign').children) x.setAttribute('aria-pressed', String(x === b));
          q('#f-must-wrap').hidden = sign < 0; // a slip-up can't be a must-do
        });
        q('#f-must').addEventListener('click', (e) => {
          const b = e.target.closest('button');
          if (!b) return;
          t.must = b.dataset.v === '1';
          for (const x of q('#f-must').children) x.setAttribute('aria-pressed', String(x === b));
        });
        let pmode = hasDates ? 'dates' : 'always';
        const startEl = q('#f-start');
        const endEl = q('#f-end');
        const showSummary = () => { q('#f-period-sum').textContent = periodSummary(startEl.value, endEl.value); };
        q('#f-pmode').addEventListener('click', (e) => {
          const b = e.target.closest('button');
          if (!b) return;
          pmode = b.dataset.v;
          for (const x of q('#f-pmode').children) x.setAttribute('aria-pressed', String(x === b));
          q('#f-dates').hidden = pmode !== 'dates';
          showSummary();
        });
        q('#f-len').addEventListener('click', (e) => {
          const b = e.target.closest('button');
          if (!b) return;
          if (!isDayKey(startEl.value)) startEl.value = todayKey();
          if (b.dataset.open) endEl.value = '';
          else if (b.dataset.days) endEl.value = shiftKey(startEl.value, Number(b.dataset.days) - 1);
          else endEl.value = addMonthsKey(startEl.value, Number(b.dataset.months));
          showSummary();
        });
        for (const el of [startEl, endEl]) {
          el.addEventListener('change', showSummary);
          el.addEventListener('input', showSummary);
        }
        showSummary();
        q('#f-when').addEventListener('click', (e) => {
          const b = e.target.closest('button');
          if (!b) return;
          t.when = b.dataset.v;
          for (const x of q('#f-when').children) x.setAttribute('aria-pressed', String(x === b));
          q('#f-days').hidden = t.when !== 'custom';
        });
        q('#f-days').addEventListener('click', (e) => {
          const b = e.target.closest('button');
          if (!b) return;
          const day = Number(b.dataset.d);
          const on = b.getAttribute('aria-pressed') !== 'true';
          b.setAttribute('aria-pressed', String(on));
          t.days = on ? [...new Set([...t.days, day])] : t.days.filter((x) => x !== day);
        });
        bindToggle(q('#f-repeat'), (v) => { t.repeat = v; q('#f-max-wrap').hidden = !v; });
        bindToggle(q('#f-active'), (v) => { t.active = v; });
        for (const inp of sheet.querySelectorAll('#f-name, #f-note')) {
          inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); inp.blur(); } });
        }

        q('#f-save').addEventListener('click', () => {
          const err = q('#f-err');
          const fail = (m) => { err.textContent = m; err.hidden = false; };
          const name = q('#f-name').value.trim();
          const amt = parseInt(q('#f-pts').value, 10);
          const max = parseInt(q('#f-max').value, 10);
          if (!name) return fail('Give the task a name.');
          if (!Number.isFinite(amt) || amt < 1 || amt > MAX_PTS) return fail(`Points must be a whole number from 1 to ${MAX_PTS}.`);
          if (t.when === 'custom' && !t.days.length) return fail('Pick at least one day.');
          if (pmode === 'dates') {
            const s = startEl.value;
            const en = endEl.value;
            if ((s && !isDayKey(s)) || (en && !isDayKey(en))) return fail('Pick real dates for the time period.');
            if (!s && !en) return fail('Pick a start date, an end date, or both. Or choose Always.');
            if (s && en && en < s) return fail('The end date is before the start date.');
            t.start = s;
            t.end = en;
          } else {
            t.start = '';
            t.end = '';
          }
          if (sign < 0) t.must = false;
          if (t.repeat && (!Number.isFinite(max) || max < 2 || max > 20)) return fail('Most times per day must be from 2 to 20.');
          t.name = name.slice(0, 60);
          t.pts = sign * amt;
          t.cat = q('#f-cat').value;
          t.note = q('#f-note').value.trim().slice(0, 80);
          if (t.repeat) t.max = max;
          if (existing) {
            Object.assign(existing, t);
            syncTodayEntries(existing);
          } else {
            state.tasks.push(t);
          }
          touchTasks();
          save();
          closeSheet();
          render();
          toast(existing ? 'Task saved' : 'Task added');
          return undefined;
        });

        const del = q('#f-del');
        if (del) {
          del.addEventListener('click', () => {
            if (!del.classList.contains('armed')) {
              del.classList.add('armed');
              del.textContent = 'Tap again to delete';
              return;
            }
            const idx = state.tasks.indexOf(existing);
            const d = getDay(todayKey());
            const removed = d ? d.log.filter((e) => e.id === existing.id) : [];
            state.tasks.splice(idx, 1);
            if (d) {
              d.log = d.log.filter((e) => e.id !== existing.id);
              for (const e of removed) d.gone.push(e.e);
            }
            touchTasks();
            save();
            closeSheet();
            render();
            toast(`Deleted ${existing.name}`, {
              label: 'Undo',
              run: () => {
                state.tasks.splice(Math.min(idx, state.tasks.length), 0, existing);
                if (d) {
                  for (const e of removed) d.log.push({ ...e, e: uid() });
                  d.log.sort((a, b) => a.t - b.t);
                }
                touchTasks();
                save();
                render();
              },
            });
          });
        }
      },
      existing ? 'Edit task' : 'New task'
    );
  }

  // One place to decide what a full day requires.
  function openMustSheet() {
    const groups = state.categories
      .map((cat) => ({ cat, tasks: state.tasks.filter((t) => t.cat === cat.id && t.pts > 0) }))
      .filter((g) => g.tasks.length);
    const helpFor = (t) => {
      const bits = [];
      const when = whenLabel(t);
      if (when !== 'Every day') bits.push(when);
      const period = periodText(t);
      if (period) bits.push(period.text);
      if (!t.active) bits.push('paused');
      return bits.join(', ');
    };
    openSheet(
      `<div class="grabber"></div>
      <div class="sheet-top"><h2 class="sheet-title">Must-dos</h2>${closeBtn()}</div>
      <p class="help top">Switch on the tasks a full day can’t skip. Everything else is optional: it still earns points, it just isn’t required. A must-do only counts on the days it shows up.</p>
      ${groups
        .map(
          (g) => `<div class="must-group"><div class="must-group-title">${esc(g.cat.name)}</div><div class="card"><ul class="list">${g.tasks
            .map((t) => `<li class="srow switch">${switchRow(`m-${t.id}`, t.name, helpFor(t), t.must, ` data-must="${esc(t.id)}"`)}</li>`)
            .join('')}</ul></div></div>`
        )
        .join('')}
      <div class="sheet-actions"><button type="button" class="btn btn-primary btn-block" data-action="close-sheet">Done</button></div>`,
      (sheet) => {
        sheet.addEventListener('click', (e) => {
          const tg = e.target.closest('[data-must]');
          if (!tg) return;
          const t = findTask(tg.dataset.must);
          if (!t) return;
          t.must = !t.must;
          tg.setAttribute('aria-checked', String(t.must));
          touchTasks();
          save();
          render();
          haptic();
        });
      },
      'Must-dos'
    );
  }

  function openCatSheet(id) {
    const cat = id ? state.categories.find((c) => c.id === id) : null;
    const count = cat ? state.tasks.filter((t) => t.cat === cat.id).length : 0;
    openSheet(
      `<div class="grabber"></div>
      <div class="sheet-top"><h2 class="sheet-title">${cat ? 'Edit category' : 'New category'}</h2>${closeBtn()}</div>
      <label class="field"><span class="lbl">Name</span><input class="input" id="c-name" value="${esc(cat ? cat.name : '')}" maxlength="40" placeholder="Music" autocomplete="off" enterkeyhint="done"${cat ? '' : ' autofocus'}></label>
      <p class="form-error" id="c-err" role="alert" hidden></p>
      <div class="sheet-actions">
        <button type="button" class="btn btn-primary btn-block" id="c-save">${cat ? 'Save changes' : 'Add category'}</button>
        ${cat ? (count ? `<p class="help">To delete this category, move or delete its ${count} ${count === 1 ? 'task' : 'tasks'} first.</p>` : '<button type="button" class="btn btn-danger btn-block" id="c-del">Delete category</button>') : ''}
      </div>`,
      (sheet) => {
        const go = () => {
          const name = $('#c-name', sheet).value.trim();
          if (!name) {
            const err = $('#c-err', sheet);
            err.textContent = 'Give the category a name.';
            err.hidden = false;
            return;
          }
          if (cat) cat.name = name.slice(0, 40);
          else state.categories.push({ id: 'c-' + uid(), name: name.slice(0, 40) });
          touchTasks();
          save();
          closeSheet();
          render();
        };
        $('#c-save', sheet).addEventListener('click', go);
        $('#c-name', sheet).addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); go(); } });
        const del = $('#c-del', sheet);
        if (del) {
          del.addEventListener('click', () => {
            if (state.categories.length <= 1) return;
            state.categories = state.categories.filter((c) => c.id !== cat.id);
            touchTasks();
            save();
            closeSheet();
            render();
            toast(`Deleted ${cat.name}`);
          });
        }
      },
      cat ? 'Edit category' : 'New category'
    );
  }

  /* ---------- Settings ---------- */

  function installCopy() {
    if (isIOS) return 'In Safari, tap Share, then Add to Home Screen. Open Full Day from that icon from then on.';
    if (isMacSafari) return 'In Safari, choose File, then Add to Dock, to open Full Day like an app.';
    return 'In Chrome or Edge, use Install app in the address bar or menu.';
  }

  function defaultRepo() {
    const host = location.hostname.endsWith('.github.io') ? location.hostname.split('.')[0] : 'your-username';
    return `${host}/full-day-data`;
  }

  function renderSettings() {
    const s = state.settings;
    const last = state.prefs.lastBackup ? fmtFull(keyOf(new Date(state.prefs.lastBackup))) : 'never';
    let h = `<div class="narrow"><header class="screen-head"><h1 class="screen-title">Settings</h1></header>`;

    h += `<section class="group"><div class="group-head"><span class="group-title">Sync</span></div><div class="card"><ul class="list">`;
    if (!syncCfg) {
      h += `<li class="srow stack"><div><div class="label">Keep your Mac and phone on one meter</div><div class="help">Your meter saves to a private GitHub repo, so every device you connect shows the same day.</div></div></li>
        <li><button type="button" class="row-btn accent" data-action="sync-setup"><span>Set up sync</span>${ICON.go}</button></li>`;
    } else {
      h += `<li class="srow"><span class="label">Status</span><span class="value" data-sync-status></span></li>
        <li class="srow"><span class="label">Repo</span><span class="value">${esc(syncCfg.repo)}</span></li>
        <li><button type="button" class="row-btn" data-action="sync-now"><span>Sync now</span></button></li>
        <li><button type="button" class="row-btn" data-action="sync-copy"><span>Copy setup code for another device</span></button></li>
        <li><button type="button" class="row-btn" data-action="sync-setup"><span>Change repo or key</span>${ICON.go}</button></li>
        <li><button type="button" class="row-btn danger" data-action="sync-off"><span>Turn off sync on this device</span></button></li>`;
    }
    h += `</ul></div><p class="footnote" id="sync-detail" hidden></p></section>`;

    h += `<section class="group"><div class="group-head"><span class="group-title">Your day</span></div><div class="card"><ul class="list">
      <li class="srow"><label class="label" for="s-name">Your name</label><input class="inline-input" id="s-name" value="${esc(s.name)}" maxlength="30" autocomplete="given-name" enterkeyhint="done" placeholder="Name"></li>
      <li class="srow"><span class="label" id="s-goal-l">Full day at</span>
        <span class="mini-stepper">${stepBtn('s-goal', -5, 'Lower the goal')}<input id="s-goal" inputmode="numeric" pattern="[0-9]*" value="${s.goal}" data-min="10" data-max="1000" aria-labelledby="s-goal-l">${stepBtn('s-goal', 5, 'Raise the goal')}</span></li>
      <li class="srow"><label class="label" for="s-start">New day starts</label>
        <select class="inline-select" id="s-start">${[0, 1, 2, 3, 4, 5].map((x) => `<option value="${x}"${x === s.dayStartHour ? ' selected' : ''}>${x === 0 ? 'Midnight' : `${x}:00 AM`}</option>`).join('')}</select></li>
      <li class="srow stack"><span class="label">School days</span>
        <div class="seg days" role="group" aria-label="School days">${WD_LETTER.map((l, i) => `<button type="button" data-action="school-day" data-d="${i}" aria-pressed="${s.schoolDays.includes(i)}" aria-label="${WD_NAME[i]}">${l}</button>`).join('')}</div></li>
    </ul></div>
    <p class="footnote">Check-offs before the new day starts count for the day before. On a break or a day off school, switch that day to Off on Today.</p></section>`;

    h += `<section class="group"><div class="group-head"><span class="group-title">Feel</span></div><div class="card"><ul class="list">
      <li class="srow switch">${switchRow('s-haptics', 'Haptic tap', 'A light tap when you check something off, on phones that support it', s.haptics, ' data-action="setting-toggle" data-key="haptics"')}</li>
      <li class="srow switch">${switchRow('s-celebrate', 'Celebrate a full day', 'A quick glow when you reach your goal', s.celebrate, ' data-action="setting-toggle" data-key="celebrate"')}</li>
    </ul></div></section>`;

    h += `<section class="group"><div class="group-head"><span class="group-title">Backup</span></div><div class="card"><ul class="list">
      <li><button type="button" class="row-btn" data-action="export"><span>Save a backup file</span>${ICON.go}</button></li>
      <li><button type="button" class="row-btn" data-action="import"><span>Restore from a backup file</span>${ICON.go}</button></li>
    </ul></div>
    <p class="footnote">Last backup on this device: ${esc(last)}. ${syncCfg ? 'Sync also keeps a copy in your private repo.' : 'Without sync, your history lives only on this device.'}</p>
    <input type="file" id="import-file" accept="application/json,.json" hidden></section>`;

    if (!isStandalone()) {
      h += `<section class="group"><div class="group-head"><span class="group-title">Open it like an app</span></div><div class="card"><ul class="list">
        <li class="srow stack"><div class="help" style="margin:0">${esc(installCopy())}</div></li>
        ${installEvent ? `<li><button type="button" class="row-btn accent" data-action="install"><span>Install app</span></button></li>` : ''}
      </ul></div></section>`;
    }

    h += `<section class="group"><div class="group-head"><span class="group-title">Start over</span></div><div class="card"><ul class="list">
      <li><button type="button" class="row-btn" data-action="reset-tasks"><span>Reset tasks to the starter list</span></button></li>
      <li><button type="button" class="row-btn danger" data-action="erase"><span>Erase everything on this device</span></button></li>
    </ul></div>
    <p class="footnote">Resetting tasks keeps your history. Erasing deletes your tasks and history from this device${syncCfg ? ' and turns off sync here; the copy in your repo stays' : ''}.</p></section>`;

    h += `<p class="foot">Full Day ${APP_VERSION}. Tracking since ${esc(fmtFull(firstKey()))}.</p></div>`;
    view.innerHTML = h;
  }

  function openSyncSheet() {
    const cfg = syncCfg || { repo: defaultRepo(), token: '' };
    openSheet(
      `<div class="grabber"></div>
      <div class="sheet-top"><h2 class="sheet-title">${syncCfg ? 'Sync settings' : 'Set up sync'}</h2>${closeBtn()}</div>
      <p class="help top">Your meter saves to a private GitHub repo, and every device you connect shows the same day. The key is stored only on your own devices.</p>

      <div class="sheet-section">
        <h3 class="sheet-h">Already set up on another device?</h3>
        <p class="help">On that device, open Settings, then Sync, then Copy setup code. Paste it here.</p>
        <label class="field"><span class="lbl">Setup code</span><input class="input" id="sy-code" placeholder="fullday1:..." autocomplete="off" autocapitalize="off" spellcheck="false"></label>
        <p class="form-error" id="sy-code-err" role="alert" hidden></p>
        <div class="sheet-actions"><button type="button" class="btn btn-primary btn-block" id="sy-code-go">Connect with setup code</button></div>
      </div>

      <div class="sheet-section">
        <h3 class="sheet-h">First device</h3>
        <ol class="steps">
          <li>Create a <strong>private</strong> repo named <strong>full-day-data</strong>. <a href="https://github.com/new" target="_blank" rel="noopener">Open GitHub</a></li>
          <li>Make a fine-grained key. Set <strong>Expiration</strong> to the longest option, <strong>Repository access</strong> to only full-day-data, and under <strong>Repository permissions</strong> set <strong>Contents</strong> to Read and write. <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">Make the key</a></li>
          <li>Paste the repo name and the key below.</li>
        </ol>
        <label class="field"><span class="lbl">Repo</span><input class="input" id="sy-repo" value="${esc(cfg.repo)}" autocomplete="off" autocapitalize="off" spellcheck="false"></label>
        <label class="field"><span class="lbl">Key</span><input class="input" id="sy-token" type="password" value="${esc(syncCfg ? syncCfg.token : '')}" placeholder="github_pat_..." autocomplete="off" autocapitalize="off" spellcheck="false"></label>
        <p class="form-error" id="sy-err" role="alert" hidden></p>
        <div class="sheet-actions"><button type="button" class="btn btn-primary btn-block" id="sy-go">Connect</button></div>
      </div>`,
      (sheet) => {
        const run = async (btn, fn) => {
          const err = btn.id === 'sy-code-go' ? $('#sy-code-err', sheet) : $('#sy-err', sheet);
          for (const x of sheet.querySelectorAll('.form-error')) x.hidden = true;
          btn.setAttribute('aria-busy', 'true');
          const label = btn.textContent;
          btn.textContent = 'Connecting';
          const problem = await fn();
          btn.removeAttribute('aria-busy');
          btn.textContent = label;
          if (problem) {
            err.textContent = problem;
            err.hidden = false;
            return;
          }
          closeSheet();
          render();
          toast('Sync is on. This device is up to date.');
        };
        $('#sy-code-go', sheet).addEventListener('click', (e) => {
          run(e.currentTarget, async () => {
            const code = readSetupCode($('#sy-code', sheet).value);
            if (!code) return "That doesn't look like a setup code. It starts with fullday1:";
            return connectSync(code.repo, code.token);
          });
        });
        $('#sy-go', sheet).addEventListener('click', (e) => {
          run(e.currentTarget, () => connectSync($('#sy-repo', sheet).value, $('#sy-token', sheet).value));
        });
      },
      'Sync'
    );
  }

  async function copySetupCode() {
    if (!syncCfg) return;
    const code = makeSetupCode();
    try {
      await navigator.clipboard.writeText(code);
      toast('Setup code copied. Paste it into Full Day on your other device.');
    } catch (e) {
      openSheet(
        `<div class="grabber"></div>
        <div class="sheet-top"><h2 class="sheet-title">Setup code</h2>${closeBtn()}</div>
        <p class="help top">Copy this and paste it into Full Day on your other device. It includes your key, so keep it to yourself.</p>
        <textarea class="input code-box" rows="4" readonly>${esc(code)}</textarea>`,
        (sheet) => {
          const box = $('.code-box', sheet);
          box.addEventListener('focus', () => box.select());
        },
        'Setup code'
      );
    }
  }

  async function exportBackup() {
    flushNote();
    const json = JSON.stringify({ app: 'full-day', version: APP_VERSION, exportedAt: new Date().toISOString(), data: syncDoc(state) }, null, 2);
    const name = `full-day-backup-${todayKey()}.json`;
    const markDone = () => {
      state.prefs.lastBackup = Date.now();
      savePrefs();
      if (ui.tab === 'settings') renderSettings();
      toast('Backup saved');
    };
    let file = null;
    try { file = new File([json], name, { type: 'application/json' }); } catch (e) { file = null; }
    if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: 'Full Day backup' });
        markDone();
        return;
      } catch (e) {
        if (e && e.name === 'AbortError') return;
      }
    }
    try {
      const blob = file || new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      markDone();
    } catch (e) {
      toast("Couldn't save the backup on this device");
    }
  }

  function handleImport(input) {
    const file = input.files && input.files[0];
    input.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      let data = null;
      try {
        const parsed = JSON.parse(String(reader.result));
        data = parsed && parsed.app === 'full-day' && parsed.data ? parsed.data : parsed;
      } catch (e) {
        data = null;
      }
      if (!data || !Array.isArray(data.tasks) || !data.days || typeof data.days !== 'object') {
        toast("That file isn't a Full Day backup");
        return;
      }
      const dayCount = Object.values(data.days).filter((d) => d && Array.isArray(d.log) && d.log.length).length;
      confirmSheet({
        title: 'Restore this backup?',
        body: `This replaces everything on this device with the backup: ${dayCount} ${dayCount === 1 ? 'day' : 'days'} of history and ${data.tasks.length} tasks.${syncCfg ? ' With sync on, it gets combined with your synced history.' : ''}`,
        confirm: 'Restore backup',
        danger: true,
        onConfirm: () => {
          const restored = migrate(data);
          restored.prefs = state.prefs;
          restored.tasksAt = Date.now();
          restored.settingsAt = Date.now();
          state = restored;
          save();
          ui.viewKey = null;
          ui.month = null;
          render();
          toast('Backup restored');
        },
      });
    };
    reader.onerror = () => toast("Couldn't read that file");
    reader.readAsText(file);
  }

  function confirmSheet({ title, body, confirm, danger, onConfirm }) {
    openSheet(
      `<div class="grabber"></div>
      <div class="sheet-top"><h2 class="sheet-title">${esc(title)}</h2>${closeBtn()}</div>
      <p class="help top">${esc(body)}</p>
      <div class="sheet-actions">
        <button type="button" class="btn ${danger ? 'btn-danger armed' : 'btn-primary'} btn-block" id="c-yes">${esc(confirm)}</button>
        <button type="button" class="btn btn-quiet btn-block" data-action="close-sheet">Cancel</button>
      </div>`,
      (sheet) => {
        $('#c-yes', sheet).addEventListener('click', () => {
          closeSheet();
          onConfirm();
        });
      },
      title
    );
  }

  async function promptInstall() {
    if (!installEvent) return;
    const ev = installEvent;
    installEvent = null;
    try {
      ev.prompt();
      await ev.userChoice;
    } catch (e) {
      /* ignore */
    }
    render();
  }

  /* ---------- Sheets ---------- */

  const closeBtn = () => `<button type="button" class="sheet-close" data-action="close-sheet" aria-label="Close">${ICON.close}</button>`;
  let lastFocus = null;

  function openSheet(html, mount, label) {
    const root = document.getElementById('sheet-root');
    root.classList.remove('open');
    root.innerHTML = `<div class="scrim" data-action="close-sheet"></div><div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(label || 'Dialog')}" tabindex="-1">${html}</div>`;
    document.documentElement.classList.add('sheet-lock');
    const sheet = root.querySelector('.sheet');
    lastFocus = document.activeElement;
    if (mount) mount(sheet);
    sheet.getBoundingClientRect();
    requestAnimationFrame(() => root.classList.add('open'));
    setTimeout(() => {
      const auto = sheet.querySelector('[autofocus]');
      if (auto && !isIOS) auto.focus({ preventScroll: true });
      else sheet.focus({ preventScroll: true });
    }, 60);
  }

  function closeSheet(immediate) {
    const root = document.getElementById('sheet-root');
    if (!root.firstChild) return;
    root.classList.remove('open');
    document.documentElement.classList.remove('sheet-lock');
    const done = () => {
      if (root.classList.contains('open')) return;
      root.innerHTML = '';
      if (pendingRender) render();
    };
    if (immediate) done();
    else setTimeout(done, 300);
    if (!immediate && lastFocus && document.body.contains(lastFocus) && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }

  /* ---------- Events ---------- */

  function stepInput(btn) {
    const inp = document.getElementById(btn.dataset.for);
    if (!inp) return;
    const min = inp.dataset.min !== undefined ? Number(inp.dataset.min) : -Infinity;
    const max = inp.dataset.max !== undefined ? Number(inp.dataset.max) : Infinity;
    let v = parseInt(inp.value, 10);
    if (!Number.isFinite(v)) v = Number.isFinite(min) ? min : 0;
    v = Math.min(max, Math.max(min, v + Number(btn.dataset.step)));
    inp.value = String(v);
    inp.dispatchEvent(new Event('change', { bubbles: true }));
  }

  function switchTab(tab) {
    if (tab === 'today') ui.viewKey = null;
    if (tab !== 'tasks') ui.reorder = false;
    if (tab === 'history' && ui.tab !== 'history') ui.month = null;
    flushNote();
    ui.tab = tab;
    closeSheet(true);
    render();
    window.scrollTo(0, 0);
  }

  document.addEventListener('click', (e) => {
    const stepper = e.target.closest('[data-step]');
    if (stepper) {
      stepInput(stepper);
      return;
    }
    const el = e.target.closest('[data-action]');
    if (!el || el.disabled) return;
    const { action, id } = el.dataset;
    switch (action) {
      case 'tab': switchTab(el.dataset.tab); break;
      case 'log': doLog(id); break;
      case 'unlog': doUnlog(id); break;
      case 'set-type': setType(el.dataset.type); break;
      case 'collapse': toggleCollapse(id, el); break;
      case 'more':
        ui.moreOpen = !ui.moreOpen;
        el.closest('.group').classList.toggle('collapsed', !ui.moreOpen);
        el.setAttribute('aria-expanded', String(ui.moreOpen));
        break;
      case 'add-extra': openExtraSheet(); break;
      case 'remove-extra': removeExtra(id); break;
      case 'back-today':
        ui.viewKey = null;
        renderToday();
        updateSyncUI();
        window.scrollTo(0, 0);
        break;
      case 'hide-install':
        state.prefs.hideInstall = true;
        savePrefs();
        render();
        break;
      case 'install': promptInstall(); break;
      case 'month':
        ui.month = shiftMonthKey(ui.month || todayKey().slice(0, 7), Number(el.dataset.dir));
        renderHistory();
        break;
      case 'open-day': openDaySheet(el.dataset.key); break;
      case 'edit-day': editDay(el.dataset.key); break;
      case 'reorder':
        ui.reorder = !ui.reorder;
        renderTasks();
        break;
      case 'new-task': openTaskSheet(null, el.dataset.cat); break;
      case 'edit-task': openTaskSheet(id); break;
      case 'task-move': moveTask(id, Number(el.dataset.dir)); break;
      case 'cat-move': moveCat(id, Number(el.dataset.dir)); break;
      case 'edit-cat': openCatSheet(id); break;
      case 'edit-musts': openMustSheet(); break;
      case 'new-cat': openCatSheet(null); break;
      case 'setting-toggle': {
        const key = el.dataset.key;
        state.settings[key] = !state.settings[key];
        el.setAttribute('aria-checked', String(state.settings[key]));
        touchSettings();
        save();
        if (key === 'haptics' && state.settings.haptics) haptic();
        break;
      }
      case 'school-day': {
        const d = Number(el.dataset.d);
        const set = new Set(state.settings.schoolDays);
        if (set.has(d)) set.delete(d);
        else set.add(d);
        state.settings.schoolDays = [...set].sort((a, b) => a - b);
        el.setAttribute('aria-pressed', String(set.has(d)));
        touchSettings();
        save();
        break;
      }
      case 'sync-setup': openSyncSheet(); break;
      case 'sync-now': syncNow(true).then((ok) => { if (ok) toast('Up to date'); }); break;
      case 'sync-copy': copySetupCode(); break;
      case 'sync-off':
        confirmSheet({
          title: 'Turn off sync here?',
          body: 'This device stops syncing and forgets the key. Your check-offs stay here, and the copy in your repo stays too.',
          confirm: 'Turn off sync',
          danger: true,
          onConfirm: () => {
            syncCfg = null;
            syncInfo.error = null;
            clearTimeout(syncTimer);
            saveSyncCfg();
            render();
            toast('Sync is off on this device');
          },
        });
        break;
      case 'export': exportBackup(); break;
      case 'import': {
        const inp = document.getElementById('import-file');
        if (inp) inp.click();
        break;
      }
      case 'reset-tasks':
        confirmSheet({
          title: 'Reset your tasks?',
          body: 'Your task list goes back to the starter list. Your history and notes stay.',
          confirm: 'Reset tasks',
          danger: false,
          onConfirm: () => {
            state.tasks = clone(STARTER_TASKS);
            state.categories = clone(STARTER_CATEGORIES);
            touchTasks();
            save();
            render();
            toast('Tasks reset');
          },
        });
        break;
      case 'erase':
        confirmSheet({
          title: 'Erase everything here?',
          body: `This deletes your tasks, history, notes, and settings from this device${syncCfg ? ' and turns off sync here. The copy in your repo stays, so you can connect again to get it back' : '. Save a backup first if you might want them back'}.`,
          confirm: 'Erase everything',
          danger: true,
          onConfirm: () => {
            syncCfg = null;
            syncInfo.error = null;
            clearTimeout(syncTimer);
            saveSyncCfg();
            state = freshState();
            persist();
            ui.viewKey = null;
            ui.ringKey = null;
            ui.tab = 'today';
            render();
            toast('Everything on this device was erased');
          },
        });
        break;
      case 'close-sheet': closeSheet(); break;
      default: break;
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && document.getElementById('sheet-root').firstChild) {
      closeSheet();
      return;
    }
    const t = e.target;
    if ((e.key === 'Enter' || e.key === ' ') && t instanceof SVGElement && t.getAttribute('role') === 'button') {
      e.preventDefault();
      t.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    }
    if (e.key === 'Enter' && t.id === 's-name') t.blur();
  });

  document.addEventListener('input', (e) => {
    const t = e.target;
    if (t.id === 'day-note') queueNote(currentKey(), t.value);
    else if (t.id === 's-name') {
      state.settings.name = t.value.trim().slice(0, 30);
      touchSettings();
      saveSoon();
    }
  });

  document.addEventListener('change', (e) => {
    const t = e.target;
    if (t.id === 's-goal') {
      const v = clampInt(t.value, 10, 1000, state.settings.goal);
      t.value = String(v);
      if (v !== state.settings.goal) {
        state.settings.goal = v;
        touchSettings();
        save();
      }
    } else if (t.id === 's-start') {
      state.settings.dayStartHour = clampInt(t.value, 0, 5, 3);
      ui.viewKey = null;
      lastToday = todayKey();
      touchSettings();
      save();
      toast(state.settings.dayStartHour === 0 ? 'New days start at midnight' : `New days start at ${state.settings.dayStartHour}:00 AM`);
    } else if (t.id === 'import-file') {
      handleImport(t);
    }
  });

  document.addEventListener('focusout', () => {
    if (pendingRender) {
      setTimeout(() => {
        const a = document.activeElement;
        if (pendingRender && !document.getElementById('sheet-root').firstChild && !(a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))) render();
      }, 0);
    }
  });

  // Roll over to a new day while the app is open, or when it comes back from the background.
  let lastToday = todayKey();
  function checkRollover() {
    const tk = todayKey();
    if (tk === lastToday) return;
    lastToday = tk;
    flushNote();
    if (ui.viewKey && ui.viewKey >= tk) ui.viewKey = null;
    const active = document.activeElement;
    if (active && /^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName)) {
      pendingRender = true; // switch to the new day as soon as typing stops
      return;
    }
    render();
  }
  setInterval(checkRollover, 30000);
  setInterval(() => {
    if (syncCfg && document.visibilityState === 'visible') syncNow(false);
    else updateSyncUI();
  }, 45000);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      checkRollover();
      if (syncCfg) syncNow(false);
    } else {
      flushNote();
      if (nameTimer) {
        clearTimeout(nameTimer);
        save();
      }
      if (syncCfg && syncCfg.dirty) syncNow(false);
    }
  });
  window.addEventListener('pagehide', () => {
    flushNote();
    persist();
  });
  window.addEventListener('online', () => { if (syncCfg) syncNow(false); });

  // If the app is open in two tabs, keep them in step instead of overwriting each other.
  window.addEventListener('storage', (e) => {
    if (e.key === SYNC_KEY) {
      syncCfg = loadSyncCfg();
      updateSyncUI();
      return;
    }
    if (e.key !== STORE_KEY || !e.newValue) return;
    try {
      state = migrate(JSON.parse(e.newValue));
    } catch (err) {
      return;
    }
    remoteChanged();
  });

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    installEvent = e;
    if (ui.tab === 'today' || ui.tab === 'settings') render();
  });
  window.addEventListener('appinstalled', () => {
    installEvent = null;
    render();
  });

  /* ---------- Boot ---------- */

  // One-time update for lists made before tasks had dates: the starter "SIE study" was
  // paused until January; give it real dates (Jan 1 for 2 months) instead.
  function upgradeStarterTasks() {
    const t = state.tasks.find((x) => x.id === 'sie');
    if (t && !t.active && t.note === 'Paused until January' && !t.start && !t.end) {
      t.active = true;
      t.note = '';
      t.start = '2027-01-01';
      t.end = '2027-02-28';
      touchTasks();
      return true;
    }
    return false;
  }

  renderTabbar();
  if (upgradeStarterTasks()) save();
  else persist(); // stores the starter list on first launch and tells us if storage works
  render();
  if (syncCfg) syncNow(false);

  // Say so when the app has just updated itself.
  try {
    const prevVersion = localStorage.getItem('fullday:version');
    if (prevVersion && prevVersion !== APP_VERSION) setTimeout(() => toast(`Updated to version ${APP_VERSION}`), 700);
    localStorage.setItem('fullday:version', APP_VERSION);
  } catch (e) {
    /* ignore */
  }

  if (isStandalone() && navigator.storage && navigator.storage.persist) {
    navigator.storage.persisted().then((p) => (p ? p : navigator.storage.persist())).catch(() => {});
  }

  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    // Keep the app current: look for a new version whenever it comes to the front, and switch
    // to it as soon as that's safe (never while a sheet is open or you're typing).
    const hadController = !!navigator.serviceWorker.controller;
    let updateReady = false;
    const reloadWhenSafe = () => {
      if (!updateReady) return;
      const a = document.activeElement;
      if (document.getElementById('sheet-root').firstChild || (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))) return;
      updateReady = false;
      flushNote();
      persist();
      location.reload();
    };
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController) return; // first install: nothing older to switch from
      updateReady = true;
      reloadWhenSafe();
    });
    document.addEventListener('focusout', () => setTimeout(reloadWhenSafe, 0));
    document.addEventListener('click', () => setTimeout(reloadWhenSafe, 350));
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible') return;
      navigator.serviceWorker.getRegistration().then((r) => r && r.update()).catch(() => {});
    });
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }
})();
