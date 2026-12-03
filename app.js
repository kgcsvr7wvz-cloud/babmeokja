/* 밥먹자 — 앱 로직
 * 개인정보는 브라우저 localStorage에만 저장됩니다. 서버 전송 없음.
 */
(function () {
  'use strict';

  const DATA = window.DIET_DATA;
  const FOODS = DATA.foods;
  const FOOD = new Map(FOODS.map(f => [f.id, f]));
  const PLATES = DATA.plates;
  const PATTERNS = DATA.patterns;

  const STORE_KEY = 'harugyunhyung.state.v1';
  const APP_VERSION = '1.4.0';
  const NUTS = ['kcal', 'carb', 'protein', 'fat', 'sugar', 'sodium', 'fiber', 'calcium', 'iron', 'vitc'];
  const MEALS = [
    { key: 'breakfast', label: '아침', en: 'breakfast' },
    { key: 'lunch', label: '점심', en: 'lunch' },
    { key: 'dinner', label: '저녁', en: 'dinner' },
    { key: 'snack', label: '간식', en: 'snack' }
  ];
  const MEAL_LABEL = { breakfast: '아침', lunch: '점심', dinner: '저녁', snack: '간식' };
  const SLOT_KEY = { '아침': 'breakfast', '점심': 'lunch', '저녁': 'dinner', '간식': 'snack' };
  const SLOT_SHARE = { '아침': 0.27, '점심': 0.34, '저녁': 0.31, '간식': 0.10 };
  const STYLE = {
    protein: { label: '저염 · 고단백', cls: 'protein' },
    balance: { label: '균형식', cls: 'balance' },
    light: { label: '가벼운 식단', cls: 'light' }
  };
  const STYLE_ORDER = ['protein', 'balance', 'light'];
  const ACTIVITY = { low: 1.375, normal: 1.55, active: 1.725 };
  const ACTIVITY_LABEL = { low: '낮음 (주로 앉아 지냄)', normal: '보통 (주 2~3회 운동)', active: '활동적 (주 4회 이상 운동)' };
  const GOAL_LABEL = { lose: '체지방 감량', gain: '근력 증가·린매스업', maintain: '체중 유지' };
  const RECIPE_TAGS = ['아침', '점심', '저녁', '간식', '간편식', '고단백', '저염', '저탄수', '고섬유', '채식'];
  const DINING_CATEGORIES = ['한식', '일식', '중식', '양식', '샐러드', '포케', '분식', '아시안', '카페', '기타'];
  /* 외식 메뉴 폼 입력 → 영양 키 */
  const DM_INPUT = { 'dm-kcal': 'kcal', 'dm-prot': 'protein', 'dm-carb': 'carb', 'dm-fat': 'fat', 'dm-sugar': 'sugar', 'dm-sodium': 'sodium', 'dm-fiber': 'fiber' };
  /* 사진은 localStorage를 지키려고 JPEG data URL 90,000자(약 67KB) 이하로 줄입니다. */
  const MAX_PHOTO_CHARS = 90000;
  const DEFAULT_TARGETS = { kcal: 1800, carb: 225, protein: 70, fat: 50, sugar: 45, sodium: 2000, fiber: 20, calcium: 700, iron: 12, vitc: 100 };
  const WORKOUT_PRESETS = [
    { name: '걷기', kind: 'cardio', met: 3.5 },
    { name: '러닝', kind: 'cardio', met: 8.3 },
    { name: '실내 자전거', kind: 'cardio', met: 6.8 },
    { name: '수영', kind: 'cardio', met: 7.0 },
    { name: '근력 운동(헬스)', kind: 'strength', met: 5.0 },
    { name: '홈트', kind: 'strength', met: 5.5 },
    { name: '필라테스', kind: 'flex', met: 3.0 },
    { name: '요가', kind: 'flex', met: 2.5 },
    { name: '스트레칭', kind: 'flex', met: 2.3 }
  ];
  const KIND_LABEL = { cardio: '유산소', strength: '근력', flex: '회복·요가' };
  const INTENSITY = { light: { label: '가볍게', mult: 0.8 }, normal: { label: '보통', mult: 1 }, hard: { label: '격렬', mult: 1.2 } };

  /* ------------------------------------------------------------------ utils */
  const $ = (sel, root) => (root || document).querySelector(sel);
  const pad2 = n => String(n).padStart(2, '0');
  const isoOf = d => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  const todayISO = () => isoOf(new Date());
  function parseISO(s) { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d); }
  function addDays(s, n) { const d = parseISO(s); d.setDate(d.getDate() + n); return isoOf(d); }
  const WEEK = ['일', '월', '화', '수', '목', '금', '토'];
  const mdLabel = s => { const d = parseISO(s); return `${d.getMonth() + 1}월 ${d.getDate()}일`; };
  const mdWeek = s => { const d = parseISO(s); return `${mdLabel(s)} (${WEEK[d.getDay()]})`; };
  function r1(v) { return Math.round(Number(v) * 10) / 10; }
  function r0(v) { return Math.round(Number(v) || 0); }
  function f1(v) { const n = r1(v); return Number.isInteger(n) ? String(n) : n.toFixed(1); }
  function fK(v) { return Math.round(Number(v) || 0).toLocaleString('ko-KR'); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function pct(v, t) { return t > 0 ? (Number(v) || 0) / t * 100 : 0; }
  function uid() { return Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  const norm = s => String(s || '').replace(/\s+/g, '').toLowerCase();
  function hasBatchim(word) {
    const str = String(word || '').trim();
    if (!str) return false;
    const code = str.charCodeAt(str.length - 1);
    if (code >= 0xAC00 && code <= 0xD7A3) return (code - 0xAC00) % 28 !== 0;
    return false;
  }
  function josa(word, withBatchim, without) { return hasBatchim(word) ? withBatchim : without; }
  function emptyNut() { const o = {}; NUTS.forEach(k => o[k] = 0); return o; }
  function addNut(a, b, w) {
    const k = w == null ? 1 : w;
    NUTS.forEach(n => a[n] = (a[n] || 0) + (Number(b[n]) || 0) * k);
    return a;
  }

  /* ------------------------------------------------------------------ state */
  function blankState() {
    return {
      version: 1,
      profile: {
        heightCm: null, gender: 'unspecified', birthYear: null,
        activity: 'normal', goalType: 'maintain',
        targetWeightKg: null, targetMuscleKg: null
      },
      inbody: [],
      weights: [],
      logs: {},
      workouts: {},
      prefs: { likes: [], dislikes: [] },
      recipes: [],
      eatingOutMenus: [],
      settings: { sample: false, veganDefault: false, createdAt: new Date().toISOString() }
    };
  }

  let storageOK = true;
  function load() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (!raw) return blankState();
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return blankState();
      const base = blankState();
      const st = Object.assign(base, parsed);
      st.profile = Object.assign(base.profile, parsed.profile || {});
      st.prefs = Object.assign(base.prefs, parsed.prefs || {});
      st.settings = Object.assign(base.settings, parsed.settings || {});
      if (!Array.isArray(st.inbody)) st.inbody = [];
      if (!Array.isArray(st.weights)) st.weights = [];
      if (!Array.isArray(st.recipes)) st.recipes = [];
      if (!Array.isArray(st.eatingOutMenus)) st.eatingOutMenus = [];
      if (!st.logs || typeof st.logs !== 'object') st.logs = {};
      if (!st.workouts || typeof st.workouts !== 'object') st.workouts = {};
      Object.keys(st.workouts).forEach(k => {
        if (!Array.isArray(st.workouts[k])) st.workouts[k] = [];
      });
      ['likes', 'dislikes'].forEach(k => { if (!Array.isArray(st.prefs[k])) st.prefs[k] = []; });
      return st;
    } catch (e) {
      console.warn('저장된 기록을 읽지 못했습니다.', e);
      return blankState();
    }
  }
  let S = load();

  let saveTimer = null;
  function save(immediate) {
    const write = () => {
      try { localStorage.setItem(STORE_KEY, JSON.stringify(S)); }
      catch (e) { storageOK = false; toast('이 브라우저에서는 기록을 저장할 수 없어요.'); }
    };
    if (immediate) { clearTimeout(saveTimer); write(); return; }
    clearTimeout(saveTimer); saveTimer = setTimeout(write, 120);
  }

  const ui = {
    view: 'today',
    date: todayISO(),
    calMonth: (() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); })(),
    calSel: todayISO(),
    recipeTab: 'mine',
    recipeQ: '',
    recipeTag: '전체',
    expandedRecipe: null,
    diningQ: '',
    diningCat: '전체',
    diningVegan: false,
    pattern: 'cut',
    showInbodyForm: false,
    recSwap: { protein: 0, balance: 0, light: 0 },
    recVegan: !!(S.settings && S.settings.veganDefault),
    closedMeals: {}
  };
  let sheet = null;
  let toastTimer = null;

  /* ------------------------------------------------------------------ dates/logs */
  function getLog(date, create) {
    let log = S.logs[date];
    if (!log && create) {
      log = { meals: { breakfast: [], lunch: [], dinner: [], snack: [] } };
      S.logs[date] = log;
    }
    if (log) {
      log.meals = log.meals || {};
      MEALS.forEach(m => { if (!Array.isArray(log.meals[m.key])) log.meals[m.key] = []; });
    }
    return log || null;
  }
  function mealItems(date, key) {
    const log = getLog(date);
    return log && Array.isArray(log.meals[key]) ? log.meals[key] : [];
  }
  function nutOfItems(items) {
    const t = emptyNut();
    items.forEach(it => NUTS.forEach(k => t[k] += (Number(it.n && it.n[k]) || 0)));
    return t;
  }
  function logTotals(log) {
    const t = emptyNut();
    if (!log) return t;
    MEALS.forEach(m => (log.meals[m.key] || []).forEach(it => NUTS.forEach(k => t[k] += Number(it.n && it.n[k]) || 0)));
    return t;
  }
  function dayHasData(date) {
    const log = getLog(date);
    if (log && MEALS.some(m => (log.meals[m.key] || []).length)) return true;
    if ((S.workouts[date] || []).length) return true;
    return S.weights.some(w => w.date === date) || S.inbody.some(b => b.date === date);
  }

  /* ------------------------------------------------------------------ workouts */
  function workoutList(date) {
    const list = S.workouts && Array.isArray(S.workouts[date]) ? S.workouts[date] : [];
    return list.slice();
  }
  function workoutTotals(date) {
    const list = workoutList(date);
    const sum = kind => list.filter(w => w.kind === kind).reduce((s, w) => s + (Number(w.minutes) || 0), 0);
    return {
      count: list.length,
      minutes: list.reduce((s, w) => s + (Number(w.minutes) || 0), 0),
      kcal: list.reduce((s, w) => s + (Number(w.kcal) || 0), 0),
      cardio: sum('cardio'),
      strength: sum('strength'),
      flex: sum('flex')
    };
  }
  function estBurn(met, minutes, intensity) {
    const b = bodyLatest();
    const kg = (b && Number(b.weightKg)) || 65;
    const mult = (INTENSITY[intensity] || INTENSITY.normal).mult;
    const out = (Number(met) || 3) * mult * 3.5 * kg / 200 * (Number(minutes) || 0);
    return Math.max(0, Math.round(out));
  }
  function burnWeightNote() {
    const b = bodyLatest();
    return b && b.weightKg ? `체중 ${f1(b.weightKg)}kg 기준` : '체중 기록이 없어 65kg 기준';
  }

  function buildWorkoutFeedback(date) {
    const list = workoutList(date);
    const wt = workoutTotals(date);
    const T = targets();
    const tot = logTotals(getLog(date));
    const eaten = tot.kcal > 0;
    const lines = [];
    if (!list.length) {
      lines.push('오늘은 기록된 운동이 없어요. 회복일로 두어도 괜찮아요 — 10~15분 스트레칭만 해도 다음 날 몸이 가벼워져요.');
      if (eaten && tot.kcal > T.kcal * 1.1) lines.push(`식사는 목표보다 ${fK(tot.kcal - T.kcal)}kcal 많았어요. 오늘 저녁 20분 걷기로 균형을 맞춰 볼 수 있어요.`);
      if (eaten && tot.protein >= T.protein * 0.9) lines.push(`단백질 ${f1(tot.protein)}g을 채웠으니 근육 회복에는 충분한 날이에요.`);
      return { empty: true, lines: lines.slice(0, 2), totals: wt };
    }
    if (wt.strength >= 15) {
      if (eaten && tot.protein < T.protein * 0.8) {
        lines.push(`근력 운동 <b>${wt.strength}분</b>을 했는데 단백질이 ${f1(tot.protein)}g으로 목표(${T.protein}g)의 ${r0(pct(tot.protein, T.protein))}%예요. 두부·달걀·닭가슴살로 <b>${f1(Math.max(0, T.protein - tot.protein))}g</b>을 더 채워 주세요.`);
      } else if (eaten) {
        lines.push(`근력 운동 <b>${wt.strength}분</b>에 단백질 ${f1(tot.protein)}g — 근육 회복에 필요한 양을 채웠어요.`);
      } else {
        lines.push(`근력 운동 <b>${wt.strength}분</b>을 기록했어요. 운동 뒤 한 끼에 단백질 20~30g을 챙기면 회복이 빨라져요.`);
      }
    }
    if (wt.cardio >= 20) {
      const water = Math.round((wt.cardio * 8) / 10) * 10;
      lines.push(`유산소 <b>${wt.cardio}분</b>으로 약 ${fK(wt.kcal)}kcal를 썼어요. 물 <b>${Math.max(200, water)}ml</b>를 나눠 마시고, 땀을 많이 냈다면 나트륨도 조금 보충하세요.`);
      if (eaten && tot.sodium >= T.sodium * 0.9) lines.push(`나트륨이 이미 ${fK(tot.sodium)}mg이라, 이온음료보다 물로 수분만 채우는 게 좋아요.`);
    }
    if (wt.flex >= 15 && wt.strength < 15 && wt.cardio < 20) {
      lines.push(`요가·스트레칭 <b>${wt.flex}분</b> — 몸을 푸는 회복 운동이에요. 근력 운동을 더하는 날에는 이 루틴을 마무리로 쓰면 좋아요.`);
    }
    if (eaten && wt.kcal >= 200 && tot.kcal > T.kcal * 1.1) {
      lines.push(`목표보다 ${fK(tot.kcal - T.kcal)}kcal 많이 먹었지만 운동으로 ${fK(wt.kcal)}kcal를 써서 실질 섭취는 약 ${fK(Math.max(0, tot.kcal - wt.kcal))}kcal예요.`);
    }
    if (eaten && wt.kcal >= 200 && tot.kcal > 0 && tot.kcal < T.kcal * 0.7) {
      lines.push(`운동으로 ${fK(wt.kcal)}kcal를 썼는데 섭취는 목표의 ${r0(pct(tot.kcal, T.kcal))}%뿐이에요. 너무 적게 먹으면 회복이 느려지니 한 끼를 더 챙기세요.`);
    }
    if (!lines.length) lines.push(`오늘 총 <b>${wt.minutes}분</b> 운동했어요. 기분 좋은 흐름이에요.`);
    return { empty: false, lines: lines.slice(0, 3), totals: wt };
  }

  /* ------------------------------------------------------------------ body & targets */
  function sortedInbody() { return S.inbody.slice().sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)); }
  function sortedWeights() { return S.weights.slice().sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)); }
  function recTime(r) { return r && r.createdAt ? String(r.createdAt) : (r && r.date ? r.date + 'T00:00:00' : ''); }
  function bodyLatest() {
    const byDate = (a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : recTime(b).localeCompare(recTime(a)));
    const ib = S.inbody.slice().sort(byDate)[0];
    const w = S.weights.slice().sort(byDate)[0];
    if (!ib && !w) return null;
    const takeInbody = ib && (!w || (ib.date === w.date ? recTime(ib) >= recTime(w) : ib.date > w.date));
    if (takeInbody) {
      return { date: ib.date, weightKg: ib.weightKg, muscleKg: ib.muscleKg, fatKg: ib.fatKg, fatPct: ib.fatPct, bmr: ib.bmr, from: 'inbody' };
    }
    // 체중만 기록한 날에도 최근 인바디의 체지방 정보를 붙여 기초대사량을 더 정확히 추정한다.
    const comp = sortedInbody()[0];
    return {
      date: w.date, weightKg: w.weightKg, muscleKg: w.muscleKg,
      fatKg: comp ? comp.fatKg : null, fatPct: comp ? comp.fatPct : null,
      bmr: null, from: 'weight'
    };
  }
  function trendPoints() {
    const map = new Map();
    const put = (date, w, m, at) => {
      const cur = map.get(date);
      if (!cur) { map.set(date, { date, w, m, at: at || '' }); return; }
      if ((at || '') >= (cur.at || '')) {
        if (w != null) cur.w = w;
        if (m != null) cur.m = m;
        cur.at = at || cur.at;
      }
    };
    S.inbody.forEach(b => put(b.date, Number(b.weightKg) || null, Number(b.muscleKg) || null, recTime(b)));
    S.weights.forEach(w => put(w.date, Number(w.weightKg) || null, Number(w.muscleKg) || null, recTime(w)));
    return Array.from(map.values()).sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
  }
  function estimateBMR(b, p) {
    if (!b || !b.weightKg) return null;
    let fatKg = b.fatKg;
    if (!fatKg && b.fatPct) fatKg = b.weightKg * b.fatPct / 100;
    const lbm = fatKg ? b.weightKg - fatKg : null;
    if (lbm && lbm > 10) return 370 + 21.6 * lbm;
    const age = p.birthYear ? Math.max(15, new Date().getFullYear() - Number(p.birthYear)) : 30;
    const h = Number(p.heightCm) || 165;
    const sex = p.gender === 'male' ? 5 : p.gender === 'female' ? -161 : -78;
    return 10 * b.weightKg + 6.25 * h - 5 * age + sex;
  }
  function targets() {
    const p = S.profile || {};
    const b = bodyLatest();
    if (!b || !b.weightKg) return Object.assign({}, DEFAULT_TARGETS, { source: 'default', bmr: null, tdee: null });
    const bmr = Number(b.bmr) || estimateBMR(b, p) || 0;
    const tdee = bmr * (ACTIVITY[p.activity] || 1.55);
    const goal = p.goalType || 'maintain';
    const raw = goal === 'lose' ? tdee * 0.82 : goal === 'gain' ? tdee + 250 : tdee;
    const kcal = Math.round(Math.max(1200, raw) / 10) * 10;
    const refW = (goal === 'lose' && p.targetWeightKg) ? Number(p.targetWeightKg) : b.weightKg;
    const pPerKg = goal === 'lose' ? 2.0 : goal === 'gain' ? 1.8 : 1.6;
    const protein = Math.round(refW * pPerKg);
    const fPerKg = goal === 'lose' ? 0.8 : goal === 'gain' ? 1.0 : 0.9;
    const fat = Math.round(refW * fPerKg);
    let carb = Math.round((kcal - protein * 4 - fat * 9) / 4);
    if (carb < 60) carb = 60;
    const sugar = Math.round(kcal * 0.10 / 4);
    const fiber = clamp(Math.round(kcal / 1000 * 14), 15, 30);
    return {
      kcal, carb, protein, fat, sugar, sodium: 2000, fiber,
      calcium: 700, iron: p.gender === 'female' ? 14 : 12, vitc: 100,
      bmr: Math.round(bmr), tdee: Math.round(tdee), source: 'body'
    };
  }

  /* ------------------------------------------------------------------ preferences */
  function prefMatchesFood(entry, food) {
    const q = norm(entry.name);
    if (!q) return false;
    const names = [food.name].concat(food.aliases || []);
    return names.some(n => {
      const x = norm(n);
      return x === q || x.includes(q) || q.includes(x);
    });
  }
  function findPrefHit(food) {
    const likes = (S.prefs.likes || []).filter(p => prefMatchesFood(p, food));
    const dislikes = (S.prefs.dislikes || []).filter(p => prefMatchesFood(p, food));
    return { likes, dislikes };
  }
  function plateHit(plate) {
    const hit = { likes: [], dislikes: [] };
    plate.items.forEach(it => {
      const f = FOOD.get(it.id);
      if (!f) return;
      const h = findPrefHit(f);
      h.likes.forEach(p => { if (!hit.likes.includes(p.name)) hit.likes.push(p.name); });
      h.dislikes.forEach(p => { if (!hit.dislikes.includes(p.name)) hit.dislikes.push(p.name); });
    });
    return hit;
  }

  /* ------------------------------------------------------------------ calendar helpers */
  function balanceState(date) {
    const log = getLog(date);
    if (!log) return null;
    const tot = logTotals(log);
    if (tot.kcal < 100) return null;
    const T = targets();
    const overSodium = tot.sodium > T.sodium;
    const overSugar = tot.sugar > T.sugar;
    const lowProtein = tot.protein < T.protein * 0.7;
    const kcalOff = tot.kcal > T.kcal * 1.15 || tot.kcal < T.kcal * 0.6;
    return (overSodium || overSugar || lowProtein || kcalOff) ? 'warn' : 'good';
  }

  /* ------------------------------------------------------------------ weekly summary */
  const LOW_NUTS = ['protein', 'fiber', 'calcium', 'iron', 'vitc'];
  const NUT_LABEL = { protein: '단백질', fiber: '식이섬유', calcium: '칼슘', iron: '철분', vitc: '비타민C' };
  const NUT_UNIT = { protein: 'g', fiber: 'g', calcium: 'mg', iron: 'mg', vitc: 'mg' };

  function weekStartOf(dateISO) {
    const d = parseISO(dateISO || todayISO());
    const off = (d.getDay() + 6) % 7; // 월요일 = 0
    d.setDate(d.getDate() - off);
    return isoOf(d);
  }
  function weekRangeLabel(startISO) {
    const s = parseISO(startISO);
    const e = parseISO(addDays(startISO, 6));
    return `${s.getMonth() + 1}월 ${s.getDate()}일(${WEEK[s.getDay()]}) ~ ${e.getMonth() + 1}월 ${e.getDate()}일(${WEEK[e.getDay()]})`;
  }
  function weekOffsetLabel(startISO) {
    const cur = weekStartOf(todayISO());
    if (startISO === cur) return '이번 주';
    const diff = Math.round((parseISO(cur) - parseISO(startISO)) / (7 * 86400000));
    if (diff === 1) return '지난주';
    if (diff === -1) return '다음 주';
    return diff > 1 ? `${diff}주 전` : `${-diff}주 후`;
  }
  function weekBodyChange(start, end) {
    const inWeek = p => p.date >= start && p.date <= end;
    const usable = list => list.filter(p => p.w != null || p.m != null);
    let pts = usable(trendPoints().filter(inWeek));
    let scope = 'week';
    if (pts.length < 2) {
      // 주 안에 기록이 모자라면 앞뒤 3일까지 넓혀 '이 무렵'의 변화로 보여준다.
      const from = addDays(start, -3), to = addDays(end, 3);
      pts = usable(trendPoints().filter(p => p.date >= from && p.date <= to));
      scope = 'near';
    }
    if (pts.length < 2) return null;
    const first = pts[0], last = pts[pts.length - 1];
    return {
      scope, from: first.date, to: last.date,
      w: first.w != null && last.w != null ? r1(last.w - first.w) : null,
      m: first.m != null && last.m != null ? r1(last.m - first.m) : null,
      wFrom: first.w, wTo: last.w, mFrom: first.m, mTo: last.m
    };
  }

  function weekSummary(dayISO) {
    const start = weekStartOf(dayISO);
    const end = addDays(start, 6);
    const T = targets();
    const days = [];
    for (let i = 0; i < 7; i++) {
      const date = addDays(start, i);
      const log = getLog(date);
      const mealCount = log ? MEALS.filter(m => (log.meals[m.key] || []).length).length : 0;
      days.push({ date, mealCount, tot: logTotals(log) });
    }
    const logged = days.filter(d => d.mealCount > 0);
    const avg = emptyNut();
    if (logged.length) NUTS.forEach(k => { avg[k] = logged.reduce((s, d) => s + (d.tot[k] || 0), 0) / logged.length; });
    const lows = LOW_NUTS
      .map(k => ({
        k, label: NUT_LABEL[k], unit: NUT_UNIT[k],
        days: logged.filter(d => pct(d.tot[k], T[k]) < 60).length
      }))
      .filter(x => x.days > 0)
      .sort((a, b) => b.days - a.days);
    const ex = { days: 0, minutes: 0, kcal: 0, cardio: 0, strength: 0, flex: 0, strengthDays: 0, cardioDays: 0 };
    days.forEach(d => {
      const t = workoutTotals(d.date);
      if (t.count) ex.days += 1;
      ex.minutes += t.minutes; ex.kcal += t.kcal;
      ex.cardio += t.cardio; ex.strength += t.strength; ex.flex += t.flex;
      if (t.strength >= 15) ex.strengthDays += 1;
      if (t.cardio >= 15) ex.cardioDays += 1;
    });
    return {
      start, end, days, logged, avg, targets: T, lows, workout: ex,
      body: weekBodyChange(start, end),
      offsetLabel: weekOffsetLabel(start), rangeLabel: weekRangeLabel(start)
    };
  }

  function weekWorkoutFeedback(ws) {
    const ex = ws.workout;
    const T = ws.targets;
    if (!ex.days) return '이 주에는 운동 기록이 없어요. 다음 주는 10분 걷기를 두 번만 더해도 흐름이 달라져요.';
    const bits = [];
    if (ex.strengthDays < 2) bits.push(`근력 운동은 <b>${ex.strengthDays}일</b>뿐이에요. 주 2회 20분만 더하면 감량 중 근손실을 줄일 수 있어요.`);
    else if (ws.logged.length && ws.avg.protein < T.protein * 0.8) bits.push(`근력 운동을 챙긴 주라 단백질을 하루 ${T.protein}g까지 올려 보세요 (이번 주 평균 ${f1(ws.avg.protein)}g).`);
    if (ex.cardio >= 150) bits.push('유산소는 주 150분 권장량을 채웠어요.');
    else if (ex.cardio >= 15) bits.push(`유산소는 권장 150분까지 <b>${150 - ex.cardio}분</b> 남았어요.`);
    else if (!ex.cardio && ex.flex) bits.push('회복·요가 운동 위주였으니 다음 주에는 걷기나 근력 중 하나를 더해 보세요.');
    if (!bits.length) bits.push('유산소와 근력이 고르게 섞인 좋은 주였어요. 같은 흐름을 이어 가 보세요.');
    return bits.slice(0, 2).join(' ');
  }

  function weekFeedback(ws) {
    const T = ws.targets;
    const n = ws.logged.length;
    if (!n) return { good: [], bad: [], direction: '', empty: true };
    const a = ws.avg;
    const cnt = fn => ws.logged.filter(d => fn(d.tot)).length;
    const proteinOk = cnt(t => t.protein >= T.protein * 0.9);
    const sodiumOk = cnt(t => t.sodium <= T.sodium);
    const sugarOk = cnt(t => t.sugar <= T.sugar);
    const kcalOk = cnt(t => Math.abs(t.kcal - T.kcal) <= T.kcal * 0.1);
    const fiberOk = cnt(t => t.fiber >= T.fiber * 0.8);
    const proteinLow = cnt(t => t.protein < T.protein * 0.7);
    const sodiumOver = n - sodiumOk;
    const sugarOver = n - sugarOk;
    const kcalHigh = cnt(t => t.kcal > T.kcal * 1.1);
    const kcalLow = cnt(t => t.kcal < T.kcal * 0.6);
    const strong = Math.max(2, Math.ceil(n * 0.7)); // 뚜렷한 강점으로 볼 기준
    const b = ws.body;
    const avgOver = (key, limit) => {
      const over = ws.logged.filter(d => d.tot[key] > limit);
      return over.length ? over.reduce((s, d) => s + d.tot[key], 0) / over.length : 0;
    };

    const good = [];
    if (proteinOk >= strong) good.push(`단백질 목표를 <b>${proteinOk}일</b> 채웠어요 (평균 <b>${f1(a.protein)}g</b> · 1일 목표 ${T.protein}g).`);
    if (sodiumOk >= strong) good.push(`나트륨이 기준 이내였던 날이 <b>${sodiumOk}일</b>이에요 (평균 <b>${fK(a.sodium)}mg</b>).`);
    if (sugarOk >= strong && n >= 2) good.push(`당류는 <b>${sugarOk}일</b> 기준(${T.sugar}g) 이내로 지켰어요 (평균 ${f1(a.sugar)}g).`);
    if (kcalOk >= strong) good.push(`칼로리가 목표 ±10% 안에 든 날이 <b>${kcalOk}일</b>이에요 (평균 ${fK(a.kcal)}kcal).`);
    if (fiberOk >= strong) good.push(`식이섬유를 충분히 먹은 날이 <b>${fiberOk}일</b> — 평균 ${f1(a.fiber)}g이에요.`);
    if (b && b.w != null && b.w <= -0.2 && (b.m == null || b.m >= -0.1)) {
      good.push(`체중이 <b>${Math.abs(b.w)}kg</b> 줄었어요${b.m != null ? ` (골격근 ${b.m > 0 ? '+' : ''}${b.m}kg)` : ''}. 감량 속도가 무리 없어요.`);
    }
    if (n >= 5 && good.length < 2) good.push(`7일 중 <b>${n}일</b> 기록 — 꾸준함이 이번 주 가장 큰 성과예요.`);
    if (ws.workout.days >= 3) good.push(`운동을 <b>${ws.workout.days}일</b> 했어요 (총 ${fK(ws.workout.minutes)}분).`);
    else if (ws.workout.cardio >= 150) good.push(`유산소 <b>${ws.workout.cardio}분</b> — 주 150분 권장량을 채웠어요.`);
    if (!good.length) good.push(`${n}일치 기록이 쌓였어요. 같은 방식으로 이어 가면 주끼리 비교가 쉬워져요.`);

    const bad = [];
    if (sodiumOver >= 2) bad.push(`나트륨이 기준(${fK(T.sodium)}mg)을 넘은 날이 <b>${sodiumOver}일</b> — 그날 평균 <b>${fK(avgOver('sodium', T.sodium))}mg</b>이에요. 국물·소스·가공식품부터 줄여 보세요.`);
    if (sugarOver >= 2) bad.push(`당류가 기준(${T.sugar}g)을 넘은 날이 <b>${sugarOver}일</b> — 그날 평균 ${f1(avgOver('sugar', T.sugar))}g이에요. 달린 음료·간식이 원인일 수 있어요.`);
    if (proteinLow >= 2) bad.push(`단백질이 목표의 70%에 못 미친 날이 <b>${proteinLow}일</b>이에요 (평균 ${f1(a.protein)}g / 목표 ${T.protein}g).`);
    if (kcalHigh >= 2) bad.push(`칼로리가 목표를 10% 넘긴 날이 <b>${kcalHigh}일</b>이에요 (평균 ${fK(a.kcal)}kcal / 목표 ${fK(T.kcal)}kcal).`);
    if (kcalLow >= 2) bad.push(`칼로리가 목표의 60%도 되지 않은 날이 <b>${kcalLow}일</b>. 너무 적게 먹으면 근손실이 올 수 있어요.`);
    if (ws.lows.length) {
      const x = ws.lows[0];
      const shown = x.unit === 'mg' ? fK(a[x.k]) : f1(a[x.k]);
      const goal = x.unit === 'mg' ? fK(T[x.k]) : f1(T[x.k]);
      bad.push(`${x.label}${josa(x.label, '이', '가')} <b>${x.days}일</b> 부족했어요 — 평균 ${shown}${x.unit} (목표 ${goal}${x.unit}).`);
    }
    if (b && b.w != null && b.w >= 0.4) bad.push(`${mdLabel(b.from)}~${mdLabel(b.to)} 사이 체중이 <b>+${b.w}kg</b> 늘었어요. 다음 주는 저녁 탄수화물 양을 확인해 보세요.`);
    if (ws.workout.days >= 2 && !ws.workout.strengthDays) bad.push(`운동 ${ws.workout.days}일이 모두 유산소예요. 근력 운동을 주 2회 섞으면 근손실을 줄일 수 있어요.`);
    if (7 - n >= 3) bad.push(`기록이 없는 날이 <b>${7 - n}일</b>이에요. 기록이 비면 그날의 다음 끼니 추천도 비어요.`);

    let direction;
    if (sodiumOver >= 2) direction = `국물과 소스를 반으로 줄여 나트륨을 하루 ${fK(T.sodium)}mg 아래로 맞춰 보세요.`;
    else if (proteinLow >= 2) direction = `한 끼에 손바닥 크기 단백질(계란·두부·닭가슴살) 하나를 꼭 더해 목표 ${T.protein}g에 가깝게 채워 보세요.`;
    else if (sugarOver >= 2) direction = `단 음료를 물·무가당 차로 바꿔 당류를 하루 ${T.sugar}g 안으로 줄여 보세요.`;
    else if (kcalHigh >= 2) direction = `저녁 양을 반 공기 줄이고 채소로 채워 하루 ${fK(T.kcal)}kcal에 맞춰 보세요.`;
    else if (kcalLow >= 2) direction = `너무 적게 먹은 날이 많았어요. 간식에 견과·요거트를 더해 ${fK(T.kcal)}kcal에 가깝게 채워 보세요.`;
    else if (7 - n >= 3) direction = `먼저 7일을 채워 보세요. 저녁만이라도 매일 기록하면 다음 주 피드백이 훨씬 정확해져요.`;
    else if (ws.lows.length && ws.lows[0].days >= 2) direction = `${ws.lows[0].label}${josa(ws.lows[0].label, '이', '가')} ${ws.lows[0].days}일 모자랐어요. 하루 한 번 ${ws.lows[0].label}${josa(ws.lows[0].label, '을', '를')} 챙기는 습관부터 만들어 보세요.`;
    else direction = `지금 흐름이 좋아요. 같은 패턴으로 단백질과 나트륨만 지켜 보세요.`;

    return { good: good.slice(0, 3), bad: bad.slice(0, 3), direction, empty: false };
  }

  function weekMetricCell(label, key, value, unit, target) {
    const st = statusFor(key, value, target);
    const cls = st.cls === 'ok' ? 'ok' : st.cls === 'warn' ? 'warn' : 'over';
    const shown = unit === 'g' ? f1(value) : fK(value);
    return `<div class="wk-m">
      <span class="k">${label}</span>
      <span class="v">${shown}<small>${unit}</small></span>
      <span class="badge badge--${cls}">${st.badge} ${r0(st.p)}%</span>
    </div>`;
  }

  function renderWeekPanel() {
    const el = $('#cal-week');
    if (!el) return;
    const ws = weekSummary(ui.calSel);
    const fb = weekFeedback(ws);
    const T = ws.targets;
    const isCur = ws.offsetLabel === '이번 주';
    const nav = `<div class="wk-nav">
        <button class="wk-arrow" type="button" data-act="week-prev" aria-label="지난주 보기"><svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="M14.5 5.5 8 12l6.5 6.5" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
        <div class="wk-title"><b>${esc(ws.rangeLabel)}</b><span>${ws.logged.length ? `7일 중 ${ws.logged.length}일 기록` : '이 주 기록 없음'}</span></div>
        <button class="wk-arrow" type="button" data-act="week-next" aria-label="다음 주 보기"><svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="M9.5 5.5 16 12l-6.5 6.5" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
      </div>
      <div class="wk-sub"><span class="wk-week-chip">${esc(ws.offsetLabel)}</span>${isCur ? '' : '<button class="wk-now" type="button" data-act="week-now">이번 주로</button>'}</div>`;

    let body;
    const ex = ws.workout;
    const exHtml = `<div class="wk-ex">
        <div class="wk-ex-head"><h4>이번 주 운동</h4><span>${ex.days ? `${ex.days}일 · ${fK(ex.minutes)}분` : '기록 없음'}</span></div>
        ${ex.days ? `<div class="micro-chips">
            <span class="micro"><b>운동</b> ${ex.days}일</span>
            <span class="micro"><b>유산소</b> ${ex.cardio}분</span>
            <span class="micro"><b>근력</b> ${ex.strength}분</span>
            ${ex.flex ? `<span class="micro"><b>회복</b> ${ex.flex}분</span>` : ''}
            <span class="micro is-good"><b>소모</b> 약 ${fK(ex.kcal)}kcal</span>
          </div>` : ''}
        <p class="wk-note">${weekWorkoutFeedback(ws)}</p>
      </div>`;
    if (fb.empty) {
      const bodyNote = ws.body && (ws.body.w != null || ws.body.m != null)
        ? `<p class="card-note">이 주의 체중 기록만으로는 ${ws.body.w != null ? `체중 ${ws.body.w > 0 ? '+' : ''}${ws.body.w}kg` : ''}${ws.body.w != null && ws.body.m != null ? ' · ' : ''}${ws.body.m != null ? `골격근 ${ws.body.m > 0 ? '+' : ''}${ws.body.m}kg` : ''} (${mdLabel(ws.body.from)} → ${mdLabel(ws.body.to)}) 변화가 보여요.</p>`
        : '';
      body = `<p class="empty" style="padding:16px 0 4px"><b>이 주에는 아직 식단 기록이 없어요</b>끼니를 하나라도 기록하면 평균 영양과 한 주 피드백을 계산해 드려요.</p>${bodyNote}${ex.days ? exHtml : ''}`;
    } else {
      const metrics = [
        weekMetricCell('평균 칼로리', 'kcal', ws.avg.kcal, 'kcal', T.kcal),
        weekMetricCell('평균 단백질', 'protein', ws.avg.protein, 'g', T.protein),
        weekMetricCell('평균 탄수화물', 'carb', ws.avg.carb, 'g', T.carb),
        weekMetricCell('평균 지방', 'fat', ws.avg.fat, 'g', T.fat),
        weekMetricCell('평균 당류', 'sugar', ws.avg.sugar, 'g', T.sugar),
        weekMetricCell('평균 나트륨', 'sodium', ws.avg.sodium, 'mg', T.sodium)
      ].join('');
      const b = ws.body;
      const bodyRows = b && (b.w != null || b.m != null)
        ? `<div class="wk-body">
            ${b.w != null ? `<div class="wk-body-row"><span class="k">체중</span><span class="v">${f1(b.wFrom)} → ${f1(b.wTo)}kg <b class="${b.w > 0 ? 'up' : ''}">${b.w === 0 ? '변화 없음' : `${b.w > 0 ? '+' : ''}${b.w}kg`}</b></span></div>` : ''}
            ${b.m != null ? `<div class="wk-body-row"><span class="k">골격근량</span><span class="v">${f1(b.mFrom)} → ${f1(b.mTo)}kg <b class="${b.m < 0 ? 'up' : ''}">${b.m === 0 ? '변화 없음' : `${b.m > 0 ? '+' : ''}${b.m}kg`}</b></span></div>` : ''}
            <span class="wk-note">${mdLabel(b.from)} → ${mdLabel(b.to)}${b.scope === 'near' ? ' (이 무렵 기록 기준)' : ''}</span>
          </div>`
        : `<div class="wk-body"><span class="wk-note">체중·골격근량이 이 주에 2회 이상 기록되면 변화까지 같이 보여드려요.</span></div>`;
      const lowsHtml = ws.lows.length
        ? `<div class="wk-lows"><h4>자주 부족했던 영양소</h4><div class="micro-chips">
            ${ws.lows.slice(0, 4).map(x => `<span class="micro is-low"><b>${x.label}</b> ${x.days}일 부족 · 평균 ${x.unit === 'mg' ? fK(ws.avg[x.k]) : f1(ws.avg[x.k])}${x.unit}</span>`).join('')}
          </div></div>`
        : `<div class="wk-lows"><h4>자주 부족했던 영양소</h4><p class="card-note" style="margin-top:0">기록한 날 모두 목표의 60% 이상을 채웠어요.</p></div>`;
      body = `<div class="wk-grid">${metrics}</div>
        <p class="card-note" style="margin-top:9px">기록한 ${ws.logged.length}일의 하루 평균이고, 목표는 하루 기준이에요 — ${fK(T.kcal)}kcal · 단백질 ${T.protein}g · 당류 ${T.sugar}g 이하 · 나트륨 ${fK(T.sodium)}mg 이하.</p>
        ${bodyRows}
        ${exHtml}
        ${lowsHtml}
        <div class="wk-fb">
          <div class="fb-block fb-good">
            <div class="fb-title"><span class="dot" style="background:#6B4AC6"></span>이번 주 잘한 점</div>
            <ul class="fb-list">${fb.good.map(t => `<li><span class="mk">✓</span><span>${t}</span></li>`).join('')}</ul>
          </div>
          <div class="fb-block fb-bad">
            <div class="fb-title"><span class="dot" style="background:#DE8069"></span>개선할 점</div>
            ${fb.bad.length ? `<ul class="fb-list">${fb.bad.map(t => `<li><span class="mk">•</span><span>${t}</span></li>`).join('')}</ul>`
              : '<ul class="fb-list"><li><span class="mk">•</span><span>눈에 띄는 과다·부족이 없었어요. 이 흐름을 다음 주에도 이어가면 좋겠어요.</span></li></ul>'}
          </div>
        </div>
        <div class="wk-next"><div class="t">다음 주 한 줄 방향</div><p>${fb.direction}</p></div>`;
    }

    el.innerHTML = `<div class="section-head"><h2>한 주 총 피드백</h2><span class="hint">월요일–일요일</span></div>
      <div class="card wk-card">${nav}${body}</div>`;
  }

  /* ------------------------------------------------------------------ recommendations */
  function nextMeal(date) {
    const log = getLog(date);
    const filled = k => (log ? (log.meals[k] || []).length > 0 : false);
    if (!filled('breakfast') && !filled('lunch') && !filled('dinner')) return { slot: '아침', label: '아침', tomorrow: false };
    if (filled('breakfast') && filled('lunch') && filled('dinner')) return { slot: '아침', label: '내일 아침', tomorrow: true };
    const order = ['아침', '점심', '저녁'];
    const hour = new Date().getHours();
    for (const s of order) {
      const k = SLOT_KEY[s];
      if (!filled(k)) {
        if (s === '아침' && date === todayISO() && hour >= 14 && !filled('점심')) return { slot: '점심', label: '점심', tomorrow: false };
        return { slot: s, label: s, tomorrow: false };
      }
    }
    return { slot: '간식', label: '간식', tomorrow: false };
  }
  function plateTotals(plate) {
    const t = emptyNut();
    plate.items.forEach(it => {
      const f = FOOD.get(it.id);
      if (f) addNut(t, f, it.p);
    });
    return t;
  }
  function buildRecommendations(date) {
    const log = getLog(date);
    const tot = logTotals(log);
    const T = targets();
    const nm = nextMeal(date);
    const vegan = !!ui.recVegan;
    const pool0 = vegan ? PLATES.filter(p => p.vegan === true) : PLATES;
    const remaining = {};
    // 내일 아침 추천은 오늘 남은 양이 아니라 '하루 예산'을 기준으로 계산한다.
    NUTS.forEach(k => remaining[k] = nm.tomorrow ? (T[k] || 0) : (T[k] || 0) - (tot[k] || 0));
    const share = SLOT_SHARE[nm.slot] || 0.3;
    const idealKcal = clamp(remaining.kcal * share, 180, 900);
    const idealProtein = Math.max(0, remaining.protein * share);

    const candidatesByStyle = {};
    const blockedNames = new Set();
    STYLE_ORDER.forEach(style => {
      const cands = pool0
        .filter(p => p.style === style)
        .filter(p => p.slots.includes(nm.slot) || p.slots.includes('간식') && nm.slot === '간식')
        .map(p => {
          const hit = plateHit(p);
          const n = plateTotals(p);
          let score = 0;
          score -= Math.abs(n.kcal - idealKcal) / 130;
          score -= Math.abs(n.protein - idealProtein) / 9;
          if (n.protein > idealProtein + 20) score -= (n.protein - idealProtein - 20) / 8;
          if (remaining.sodium > 0) score -= Math.max(0, n.sodium - Math.max(250, remaining.sodium * share)) / 180;
          else if (n.sodium > 400) score -= (n.sodium - 400) / 200;
          if (remaining.sugar < 20 && n.sugar > 8) score -= 2;
          score += hit.likes.length * 1.6;
          if (hit.dislikes.length) { hit.dislikes.forEach(x => blockedNames.add(x)); score -= 50; }
          return { plate: p, n, hit, score };
        })
        .sort((a, b) => b.score - a.score);
      candidatesByStyle[style] = cands;
    });

    const chosen = {};
    STYLE_ORDER.forEach(style => {
      const list = (candidatesByStyle[style] || []).filter(c => c.hit.dislikes.length === 0);
      const pool = list.length ? list : (candidatesByStyle[style] || []);
      const i = pool.length ? (ui.recSwap[style] || 0) % pool.length : -1;
      chosen[style] = i >= 0 ? pool[i] : null;
      if (pool.length && !list.length) chosen[style].blockedFallback = true;
    });

    return { date, next: nm, remaining, totals: tot, targets: T, chosen, blocked: Array.from(blockedNames), vegan };
  }

  function whyText(rec, style) {
    const c = rec.chosen[style];
    if (!c) return '';
    const n = c.n, r = rec.remaining, T = rec.targets, t = rec.totals;
    const tomorrow = rec.next.tomorrow;
    const bits = [];
    if (tomorrow) {
      if (style === 'protein') bits.push(`단백질 <b>${f1(n.protein)}g</b> — 하루 목표 ${T.protein}g의 ${Math.round(pct(n.protein, T.protein))}%를 아침에 채워요.`);
      else if (style === 'balance') bits.push(`하루 ${fK(T.kcal)}kcal 중 ${fK(n.kcal)}kcal로 탄수 ${f1(n.carb)}g · 단백질 ${f1(n.protein)}g · 지방 ${f1(n.fat)}g을 고르게 담았어요.`);
      else bits.push(`${fK(n.kcal)}kcal로 아침을 가볍게 시작해요.`);
      if (n.sodium < 500) bits.push(`나트륨은 ${fK(n.sodium)}mg으로 낮게 구성했어요.`);
      else if (n.sodium > 800) bits.push(`나트륨 ${fK(n.sodium)}mg이라 국물은 남기고 드세요.`);
      if (c.hit.likes.length) bits.push(`선호 음식인 ${c.hit.likes[0]}${josa(c.hit.likes[0], '이', '가')} 들어 있어요.`);
      return bits.slice(0, 3).join(' ');
    }
    if (style === 'protein') {
      if (r.protein > 10 && n.protein >= 15) {
        const fill = Math.min(200, Math.round(n.protein / r.protein * 100));
        bits.push(`단백질 <b>${f1(n.protein)}g</b>으로 남은 ${f1(r.protein)}g의 ${fill}%를 채워요.`);
      } else {
        bits.push(`단백질 <b>${f1(n.protein)}g</b> — 오늘 단백질은 이미 채웠으니 근손실을 막는 마무리로 좋아요.`);
      }
      if (t.sodium >= T.sodium * 0.75) bits.push(`오늘 나트륨이 이미 ${Math.round(pct(t.sodium, T.sodium))}%라 국물과 소스는 뺐어요.`);
      else if (n.sodium < 500) bits.push(`나트륨은 ${fK(n.sodium)}mg으로 낮게 구성했어요.`);
    } else if (style === 'balance') {
      bits.push(`탄수 ${f1(n.carb)}g · 단백질 ${f1(n.protein)}g · 지방 ${f1(n.fat)}g으로 세 영양소를 고르게 담았어요.`);
      if (r.kcal > 520) bits.push(`남은 ${fK(r.kcal)}kcal 안에서 ${fK(n.kcal)}kcal로 맞췄어요.`);
      else if (r.kcal > 50) bits.push(`남은 ${fK(r.kcal)}kcal에 맞춰 ${fK(n.kcal)}kcal로 담았어요.`);
      else bits.push(`오늘은 목표를 조금 넘었으니 ${fK(n.kcal)}kcal로 가볍게 나눠 담았어요.`);
    } else {
      if (r.kcal > 120) bits.push(`${fK(n.kcal)}kcal로 남은 ${fK(r.kcal)}kcal를 넘지 않게 담았어요.`);
      else bits.push(`오늘 목표를 넘은 날이라 ${fK(n.kcal)}kcal로 가볍게 마무리해요.`);
      if (r.sugar >= 0 && r.sugar < 20) bits.push('당류 여유가 적은 날이라 단 음료 없이 물을 곁들이세요.');
      else if (n.fiber >= 3) bits.push(`채소로 식이섬유 ${f1(n.fiber)}g을 채워요.`);
    }
    if (c.hit.likes.length) {
      const liked = c.hit.likes[0];
      bits.push(`선호 음식인 ${liked}${josa(liked, '이', '가')} 들어 있어요.`);
    }
    if (!bits.length) bits.push(`목표 칼로리 ${fK(T.kcal)}kcal에 맞춰 ${fK(n.kcal)}kcal로 구성했어요.`);
    return bits.slice(0, 3).join(' ');
  }

  /* ------------------------------------------------------------------ nutrition status */
  function statusFor(key, v, t) {
    const p = pct(v, t);
    if (key === 'kcal') {
      if (p > 110) return { p, badge: '초과', cls: 'over' };
      if (p > 100) return { p, badge: '거의 도달', cls: 'warn' };
      if (p < 60) return { p, badge: '부족', cls: 'warn' };
      return { p, badge: '적정', cls: 'ok' };
    }
    if (key === 'sodium' || key === 'sugar') {
      if (p > 100) return { p, badge: '기준 초과', cls: 'over' };
      if (p > 85) return { p, badge: '주의', cls: 'warn' };
      return { p, badge: '적정', cls: 'ok' };
    }
    if (p >= 90) return { p, badge: '달성', cls: 'ok' };
    if (p >= 60) return { p, badge: '조금 부족', cls: 'warn' };
    return { p, badge: '부족', cls: 'warn' };
  }

  /* ------------------------------------------------------------------ feedback */
  function buildFeedback(date) {
    const log = getLog(date) || { meals: { breakfast: [], lunch: [], dinner: [], snack: [] } };
    const tot = logTotals(log);
    const T = targets();
    const mealCount = MEALS.filter(m => (log.meals[m.key] || []).length).length;
    const good = [], bad = [];
    if (!mealCount) return { good: [], bad: [], empty: true };

    if (tot.protein >= T.protein * 0.9) good.push(`단백질 <b>${f1(tot.protein)}g</b>으로 목표(${T.protein}g)의 ${r0(pct(tot.protein, T.protein))}%를 채웠어요.`);
    if (tot.sodium <= T.sodium * 0.8) good.push(`나트륨 <b>${fK(tot.sodium)}mg</b>으로 ${fK(T.sodium)}mg 이하를 지켰어요.`);
    if (tot.sugar <= T.sugar * 0.6 && tot.kcal > 300) good.push(`당류 <b>${f1(tot.sugar)}g</b>으로 낮게 유지했어요.`);
    if (tot.fiber >= T.fiber * 0.8) good.push(`식이섬유 <b>${f1(tot.fiber)}g</b> — 채소·과일 섭취가 충분했어요.`);
    if ((log.meals.breakfast || []).length) good.push('아침을 챙겨 하루를 안정적으로 시작했어요.');
    if (mealCount === 3) good.push('세 끼를 빠짐없이 기록했어요.');
    if (Math.abs(tot.kcal - T.kcal) <= T.kcal * 0.1) good.push(`칼로리 <b>${fK(tot.kcal)}kcal</b>로 목표에 거의 맞췄어요.`);
    if (!good.length) good.push('오늘 기록을 남긴 것만으로도 흐름을 파악할 수 있어요.');

    if (tot.sodium > T.sodium) bad.push(`나트륨이 <b>${fK(tot.sodium)}mg</b>으로 기준(${fK(T.sodium)}mg)의 ${r0(pct(tot.sodium, T.sodium))}%예요. 다음 끼니는 국물을 빼고 저염으로 가요.`);
    else if (tot.sodium > T.sodium * 0.9) bad.push(`나트륨이 ${r0(pct(tot.sodium, T.sodium))}%까지 올라왔어요. 남은 끼니는 싱겁게 조절해 보세요.`);
    if (tot.sugar > T.sugar) bad.push(`당류가 <b>${f1(tot.sugar)}g</b>으로 하루 기준(${T.sugar}g)을 넘었어요. 달린 음료·간식은 오늘은 여기까지.`);
    if (tot.protein < T.protein * 0.7) bad.push(`단백질이 <b>${f1(tot.protein)}g</b>으로 목표의 ${r0(pct(tot.protein, T.protein))}%예요. 계란·두부·닭가슴살 중 하나를 더해 보세요.`);
    if (tot.fiber < T.fiber * 0.6) bad.push(`식이섬유가 ${f1(Math.max(0, T.fiber - tot.fiber))}g 부족해요. 다음 끼니에 채소 반찬이나 과일을 곁들이세요.`);
    if (tot.calcium < T.calcium * 0.6) bad.push(`칼슘이 ${fK(tot.calcium)}mg으로 부족해요(${r0(pct(tot.calcium, T.calcium))}%). 우유·두부·멸치볶음을 추천해요.`);
    if (tot.iron < T.iron * 0.6) bad.push(`철분이 ${f1(tot.iron)}mg으로 부족해요. 시금치나 소고기, 콩류를 더해 보세요.`);
    if (tot.vitc < T.vitc * 0.6) bad.push(`비타민C가 ${fK(tot.vitc)}mg으로 부족해요. 과일이나 파프리카로 채울 수 있어요.`);
    const dinnerCarb = nutOfItems(mealItems(date, 'dinner')).carb;
    if (tot.carb > 0 && dinnerCarb > 40 && dinnerCarb / tot.carb > 0.45) {
      bad.push(`저녁 탄수화물이 하루의 ${r0(dinnerCarb / tot.carb * 100)}%(${f1(dinnerCarb)}g)예요. 저녁 밥은 반 공기로 줄여 보세요.`);
    }
    if (tot.kcal > T.kcal * 1.1) bad.push(`칼로리가 목표보다 <b>${fK(tot.kcal - T.kcal)}kcal</b> 많아요. 늦은 간식은 가볍게 조정해 보세요.`);
    else if (tot.kcal < T.kcal * 0.6 && mealCount >= 2) bad.push(`칼로리가 목표의 ${r0(pct(tot.kcal, T.kcal))}%로 적어요. 너무 적게 먹으면 근손실이 올 수 있어요.`);
    if (!(log.meals.breakfast || []).length && dataDatePast(date)) bad.push('아침 기록이 비어 있어요. 다음 날은 아침을 조금이라도 챙겨 보세요.');

    return { good: good.slice(0, 3), bad: bad.slice(0, 3), empty: false };
  }
  function dataDatePast(date) { return date < todayISO(); }

  /* ------------------------------------------------------------------ dashboard */
  function progressInfo(start, current, target) {
    if (start == null || current == null || target == null) return null;
    const total = target - start;
    const done = current - start;
    let p = total === 0 ? (Math.abs(done) < 0.001 ? 1 : 0) : done / total;
    p = clamp(p, 0, 1);
    const remain = r1(target - current);
    const reached = total >= 0 ? current >= target - 0.05 : current <= target + 0.05;
    return { pct: p * 100, remain: Math.abs(remain), done: reached, dir: total >= 0 ? 'up' : 'down' };
  }
  function trendPoints() {
    const map = new Map();
    S.weights.forEach(w => map.set(w.date, { date: w.date, w: Number(w.weightKg) || null, m: Number(w.muscleKg) || null }));
    S.inbody.forEach(b => {
      const cur = map.get(b.date) || { date: b.date };
      if (b.weightKg) cur.w = Number(b.weightKg);
      if (b.muscleKg) cur.m = Number(b.muscleKg);
      map.set(b.date, cur);
    });
    return Array.from(map.values()).sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
  }
  function sparkline(pts) {
    if (pts.length < 2) return '';
    const list = pts.slice(-10);
    const W = 300, H = 86, padX = 10, top = 12, bottom = 62;
    const xs = i => padX + (i * (W - padX * 2) / (list.length - 1));
    function series(key, color, dash) {
      const vals = list.map(p => p[key]).filter(v => v != null);
      if (vals.length < 2) return '';
      const min = Math.min(...vals), max = Math.max(...vals);
      const span = max - min || 1;
      const y = v => bottom - ((v - min) / span) * (bottom - top);
      const pts2 = list.map((p, i) => p[key] == null ? null : [xs(i), y(p[key])]).filter(Boolean);
      const d = pts2.map((p, i) => (i ? 'L' : 'M') + r1(p[0]) + ' ' + r1(p[1])).join(' ');
      const dots = pts2.map(p => `<circle cx="${r1(p[0])}" cy="${r1(p[1])}" r="2.2" fill="${color}"/>`).join('');
      return `<path d="${d}" fill="none" stroke="${color}" stroke-width="${dash ? 1.6 : 2.2}" stroke-linecap="round" stroke-linejoin="round" ${dash ? 'stroke-dasharray="3 3"' : ''}/>${dots}`;
    }
    const first = list[0].date, last = list[list.length - 1].date;
    return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="최근 체중·골격근량 추이">
      <line x1="${padX}" y1="${bottom + 1}" x2="${W - padX}" y2="${bottom + 1}" stroke="#E7E2F0" stroke-width="1"/>
      ${series('w', '#6B4AC6', false)}
      ${series('m', '#DE8069', false)}
      <text x="${padX}" y="${H - 6}" font-size="9" fill="#8A849C">${esc(mdLabel(first))}</text>
      <text x="${W - padX}" y="${H - 6}" font-size="9" fill="#8A849C" text-anchor="end">${esc(mdLabel(last))}</text>
    </svg>`;
  }

  /* ------------------------------------------------------------------ render: today */
  function macroRow(label, v, t, unit, cls) {
    const p = pct(v, t);
    return `<div class="macro">
      <span class="name">${label}</span>
      <div class="bar ${cls || ''}"><span style="width:${clamp(p, 0, 100)}%"></span></div>
      <span class="val">${unit === 'kcal' ? fK(v) : f1(v)} / ${unit === 'kcal' ? fK(t) : f1(t)}${unit === 'g' ? 'g' : ''}</span>
    </div>`;
  }

  function renderToday() {
    const date = ui.date;
    const isToday = date === todayISO();
    const log = getLog(date);
    const tot = logTotals(log);
    const T = targets();
    const nm = nextMeal(date);

    $('#today-eyebrow').textContent = isToday ? '오늘' : '선택한 날짜';
    $('#today-title').textContent = isToday ? '오늘의 균형' : `${mdLabel(date)}의 균형`;
    $('#today-lede').innerHTML = isToday
      ? '먹은 만큼 남은 양을 계산해 다음 끼니를 골라 드려요.'
      : `${mdWeek(date)} 기록이에요. 식단을 고치거나 지난 균형을 확인할 수 있어요.`;

    /* date nav */
    let nav = document.getElementById('today-datenav');
    if (!nav) { nav = document.createElement('div'); nav.id = 'today-datenav'; nav.className = 'date-nav'; $('.hero', $('#view-today')).appendChild(nav); }
    nav.innerHTML = `
      <button type="button" data-act="day-prev" aria-label="이전 날"><svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="M14.5 5.5 8 12l6.5 6.5" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
      <span class="d">${mdWeek(date)}</span>
      <button type="button" data-act="day-next" aria-label="다음 날"><svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="M9.5 5.5 16 12l-6.5 6.5" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
      ${isToday ? '' : '<button type="button" class="today-pill" data-act="day-today">오늘로</button>'}`;

    /* 첫 사용 안내 */
    const noData = !S.inbody.length && !S.weights.length && !S.profile.heightCm && !S.profile.targetWeightKg;
    $('#today-onboard').innerHTML = noData
      ? `<div class="onboard">
          <div class="card-title">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none"><path d="M12 3.5c3.6 2 5.8 5 5.8 8.4A5.8 5.8 0 0 1 12 17.7a5.8 5.8 0 0 1-5.8-5.8C6.2 8.5 8.4 5.5 12 3.5Z" stroke="currentColor" stroke-width="1.6"/></svg>
            먼저 세 가지만 알려주세요
          </div>
          <p>키·체중·목표를 넣으면 하루 칼로리와 단백질 목표를 내 몸 기준으로 계산해요. 인바디 결과가 있으면 더 정확합니다. 아직 없다면 샘플로 먼저 둘러봐도 좋아요.</p>
          <div class="btn-row">
            <button class="btn btn--primary btn--sm" type="button" data-act="open-inbody">인바디 입력</button>
            <button class="btn btn--sm" type="button" data-act="sample">샘플로 둘러보기</button>
          </div>
        </div>`
      : '';

    /* dashboard */
    renderDashboard();

    /* sample banner */
    $('#sample-banner').innerHTML = S.settings.sample
      ? `<div class="sample-banner"><span>지금은 <b>샘플 데이터</b>로 둘러보는 중이에요. 내 기록이 아니라 예시값이에요.</span><button type="button" data-act="sample">샘플 종료</button></div>`
      : '';

    /* summary */
    const kp = clamp(pct(tot.kcal, T.kcal), 0, 100);
    const C = 2 * Math.PI * 40;
    const macroBars = [
      macroRow('탄수화물', tot.carb, T.carb, 'g', ''),
      macroRow('단백질', tot.protein, T.protein, 'g', 'bar--coral'),
      macroRow('지방', tot.fat, T.fat, 'g', 'bar--amber')
    ].join('');
    const sodiumSt = statusFor('sodium', tot.sodium, T.sodium);
    const sugarSt = statusFor('sugar', tot.sugar, T.sugar);
    const microDefs = [
      ['fiber', '식이섬유', 'g'], ['calcium', '칼슘', 'mg'], ['iron', '철분', 'mg'], ['vitc', '비타민C', 'mg']
    ];
    const micros = microDefs.map(([k, label, u]) => {
      const p = pct(tot[k], T[k]);
      const cls = p >= 80 ? 'is-good' : p < 50 ? 'is-low' : '';
      const val = u === 'mg' ? fK(tot[k]) : f1(tot[k]);
      return `<span class="micro ${cls}"><b>${label}</b> ${val}/${u === 'mg' ? fK(T[k]) : f1(T[k])}${u}<span class="pct">${r0(p)}%</span></span>`;
    }).join('');
    const lowMicros = microDefs.filter(([k]) => pct(tot[k], T[k]) < 60).map(([, label]) => label);

    $('#today-target-hint').textContent = T.source === 'body' ? '내 몸 기반 목표' : '기본 목표 · 인바디 입력 시 맞춤';    $('#today-summary').innerHTML = `
      <div class="card">
        <div class="sum-top">
          <div class="ring">
            <svg width="96" height="96" viewBox="0 0 96 96" aria-hidden="true">
              <circle cx="48" cy="48" r="40" fill="none" stroke="#F0ECF7" stroke-width="8"/>
              <circle cx="48" cy="48" r="40" fill="none" stroke="${tot.kcal > T.kcal * 1.1 ? '#C55B4D' : '#6B4AC6'}" stroke-width="8"
                stroke-linecap="round" stroke-dasharray="${r1(C)}" stroke-dashoffset="${r1(C * (1 - kp / 100))}"/>
            </svg>
            <div class="center"><b>${fK(tot.kcal)}</b><span>/${fK(T.kcal)}kcal</span></div>
          </div>
          <div class="sum-kcal">
            <div class="left">${tot.kcal > 0 ? `남은 칼로리 <b>${fK(Math.max(0, T.kcal - tot.kcal))}kcal</b>` : `<b>${fK(T.kcal)}kcal</b>이 오늘의 목표예요`}</div>
            <div class="detail">${tot.kcal > 0 ? `목표의 ${r0(pct(tot.kcal, T.kcal))}% 섭취` : '첫 끼니를 기록해 보세요'}</div>
            <div class="badge ${tot.kcal > T.kcal * 1.1 ? 'badge--over' : tot.kcal > 0 && tot.kcal > T.kcal ? 'badge--warn' : 'badge--ok'}" style="margin-top:7px">
              ${tot.kcal === 0 ? '기록 전' : tot.kcal > T.kcal ? '목표 초과' : tot.kcal > T.kcal * 0.8 ? '거의 도달' : '여유 있음'}
            </div>
          </div>
        </div>
        <div class="macros">${macroBars}</div>
        <div class="watch">
          <div class="watch-row"><span class="k">당류</span><span class="v">${f1(tot.sugar)}g / ${T.sugar}g</span>
            <span class="badge badge--${sugarSt.cls === 'ok' ? 'ok' : sugarSt.cls === 'warn' ? 'warn' : 'over'}">${sugarSt.badge}</span></div>
          <div class="bar bar--${sugarSt.cls === 'ok' ? 'amber' : sugarSt.cls === 'warn' ? 'amber' : 'danger'}" style="margin-top:-2px"><span style="width:${clamp(sugarSt.p, 0, 100)}%"></span></div>
          <div class="watch-row" style="margin-top:4px"><span class="k">나트륨</span><span class="v">${fK(tot.sodium)}mg / ${fK(T.sodium)}mg (소금 ${f1(tot.sodium / 400)}g)</span>
            <span class="badge badge--${sodiumSt.cls === 'ok' ? 'ok' : sodiumSt.cls === 'warn' ? 'warn' : 'over'}">${sodiumSt.badge}</span></div>
          <div class="bar bar--${sodiumSt.cls === 'ok' ? '' : sodiumSt.cls === 'warn' ? 'amber' : 'danger'}" style="margin-top:-2px"><span style="width:${clamp(sodiumSt.p, 0, 100)}%"></span></div>
        </div>
        <div class="micros">
          <h4>${lowMicros.length ? `부족한 영양소 · ${lowMicros.join(', ')}` : '미량 영양소'}</h4>
          <div class="micro-chips">${micros}</div>
        </div>
        <p class="card-note">당류 기준은 WHO 권장(하루 칼로리의 10%), 나트륨은 2,000mg(소금 5g) 이하예요.</p>
      </div>`;

    /* meals */
    const mealsHtml = MEALS.map(m => {
      const items = mealItems(date, m.key);
      const n = nutOfItems(items);
      const closed = !!(ui.closedMeals && ui.closedMeals[m.key]);
      const body = items.length
        ? `<div class="meal-items">${items.map(it => `
            <div class="food">
              <span class="fname">${esc(it.name)}${it.portion && it.portion !== 1 ? `<em>${f1(it.portion)}인분</em>` : ''}</span>
              <span class="fkcal">${fK(it.n.kcal)}kcal</span>
              <button class="del" type="button" data-act="item-del" data-meal="${m.key}" data-id="${it.id}" aria-label="${esc(it.name)} 삭제">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>
              </button>
            </div>`).join('')}</div>`
        : '';
      return `<div class="meal ${items.length ? '' : 'is-empty'} ${closed ? '' : 'is-open'}">
        <button class="meal-head" type="button" data-act="meal-toggle" data-meal="${m.key}" aria-expanded="${!closed}">
          <span class="ico">${mealIcon(m.key)}</span>
          <span class="names"><b>${m.label}</b><span>${items.length ? `${items.length}개 · 단백질 ${f1(n.protein)}g` : '기록하기'}</span></span>
          <span class="sum-num">${items.length ? `<b>${fK(n.kcal)}</b> kcal` : ''}</span>
          <span class="chev"><svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="M6 9.5 12 15.5 18 9.5" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg></span>
        </button>
        <div class="meal-body" ${closed ? 'hidden' : ''}>
          ${body}
          <div class="meal-actions">
            <button class="btn btn--soft btn--sm" type="button" data-act="add-food" data-meal="${m.key}">+ 음식 추가</button>
            <button class="btn btn--sm" type="button" data-act="add-recipe" data-meal="${m.key}">레시피 담기</button>
          </div>
        </div>
      </div>`;
    }).join('');
    $('#today-meals').innerHTML = mealsHtml;

    /* workout */
    renderWorkout();

    /* feedback */
    const fb = buildFeedback(date);
    $('#feedback-hint').textContent = fb.empty ? '' : `${MEALS.filter(m => mealItems(date, m.key).length).length}끼 기록 기준`;
    $('#today-feedback').innerHTML = fb.empty
      ? `<div class="card"><p class="empty" style="padding:14px 0"><b>아직 피드백할 기록이 없어요</b>끼니를 하나 기록하면 바로 좋았던 점과 개선할 점을 알려드릴게요.</p></div>`
      : `<div class="card">
          <div class="fb-block fb-good">
            <div class="fb-title"><span class="dot" style="background:#6B4AC6"></span>괜찮았던 점</div>
            <ul class="fb-list">${fb.good.map(t => `<li><span class="mk">✓</span><span>${t}</span></li>`).join('')}</ul>
          </div>
          <div class="fb-block fb-bad">
            <div class="fb-title"><span class="dot" style="background:#DE8069"></span>개선할 점</div>
            ${fb.bad.length ? `<ul class="fb-list">${fb.bad.map(t => `<li><span class="mk">•</span><span>${t}</span></li>`).join('')}</ul>`
              : `<ul class="fb-list"><li><span class="mk">•</span><span>눈에 띄는 과다·부족이 없어요. 지금 흐름을 유지해 보세요.</span></li></ul>`}
          </div>
        </div>`;

    /* recommendations */
    renderRecommendations();
  }

  function mealIcon(key) {
    const icons = {
      breakfast: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="4" stroke="currentColor" stroke-width="1.7"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
      lunch: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M4 13h16a8 8 0 0 1-16 0Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M3 20h18" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><path d="M9 9c0-2 1-3 3-4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
      dinner: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M20 14.5A8.2 8.2 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>',
      snack: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M12 7c-3 0-5 2.2-5 5.4C7 16 9.4 19 12 19s5-3 5-6.6C17 9.2 15 7 12 7Z" stroke="currentColor" stroke-width="1.6"/><path d="M12 7c0-1.6.9-2.6 2.4-3" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>'
    };
    return icons[key] || icons.lunch;
  }

  function renderDashboard() {
    const T = targets();
    const pts = trendPoints();
    const first = pts[0] || null;
    const last = pts[pts.length - 1] || null;
    const cur = bodyLatest();
    const pW = progressInfo(first ? first.w : null, last ? last.w : null, S.profile.targetWeightKg);
    const pM = progressInfo(first ? first.m : null, last ? last.m : null, S.profile.targetMuscleKg);
    const has = cur && cur.weightKg;
    if (!has) {
      $('#today-goal').innerHTML = `
        <div class="card">
          <div class="goal-head"><h3>목표 진행</h3><span class="date">기록 없음</span></div>
          <p class="card-note" style="margin-top:8px">체중과 골격근량을 한 번만 기록해도 목표까지 남은 양과 진행률을 보여드려요. 같은 화면에서 계속 쌓입니다.</p>
          <button class="btn btn--soft btn--block" type="button" data-act="open-weight" style="margin-top:13px">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none"><path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>
            오늘 체중·근력량 기록
          </button>
        </div>`;
      return;
    }
    const cell = (label, color, curV, startV, targetV, unit, info, extra) => {
      if (!targetV) {
        return `<div class="goal-cell">
          <div class="label"><i style="background:${color}"></i>${label}</div>
          <div class="val"><b>${curV ? f1(curV) : '—'}</b><span>${curV ? unit : ''}</span></div>
          <div class="goal-line">목표를 설정해 주세요</div>
          <div class="bar"><span style="width:0%"></span></div>
          <div class="remain" style="color:var(--muted-2);font-weight:600">설정에서 목표 입력</div>
        </div>`;
      }
      const p = info ? info.pct : 0;
      return `<div class="goal-cell">
        <div class="label"><i style="background:${color}"></i>${label}</div>
        <div class="val"><b>${curV ? f1(curV) : '—'}</b><span>${curV ? unit : ''}</span></div>
        <div class="goal-line">시작 ${startV ? f1(startV) : '—'} · 목표 ${f1(targetV)}${unit}</div>
        <div class="bar ${extra || ''}"><span style="width:${clamp(p, 0, 100)}%"></span></div>
        <div class="remain">${info ? (info.done ? '목표 달성 · 유지 구간' : `목표까지 ${f1(info.remain)}${unit}`) : '기록이 더 필요해요'}</div>
      </div>`;
    };
    const html = `
      <div class="card">
        <div class="goal-head">
          <h3>목표 진행</h3>
          <span class="date">${last ? `최근 기록 ${mdLabel(last.date)}` : '기록 없음'}</span>
        </div>
        ${has ? '' : `<p class="card-note" style="margin-top:8px">체중과 골격근량을 기록하면 목표까지 남은 양과 진행률을 보여드려요.</p>`}
        <div class="goal-grid">
          ${cell('몸무게', '#6B4AC6', cur ? cur.weightKg : null, first ? first.w : null, S.profile.targetWeightKg, 'kg', pW, '')}
          ${cell('근력량', '#DE8069', cur ? cur.muscleKg : null, first ? first.m : null, S.profile.targetMuscleKg, 'kg', pM, 'bar--coral')}
        </div>
        <button class="btn btn--soft btn--block" type="button" data-act="open-weight" style="margin-top:13px">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none"><path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>
          오늘 체중·근력량 기록
        </button>
        ${pts.length >= 2 ? `<div class="spark">${sparkline(pts)}
          <div class="legend"><span><i style="background:#6B4AC6"></i>몸무게</span><span><i style="background:#DE8069"></i>골격근량</span></div>
        </div>` : ''}
        <p class="card-note">${T.source === 'body' ? `기초대사량 ${fK(T.bmr)}kcal · 활동 반영 ${fK(T.tdee)}kcal 기준으로 계산했어요.` : '인바디를 입력하면 기초대사량과 활동량을 반영해 목표를 다시 계산해요.'}</p>
      </div>`;
    $('#today-goal').innerHTML = html;
  }

  function renderRecommendations() {
    const rec = buildRecommendations(ui.date);
    const hint = $('#rec-hint');
    hint.textContent = `${rec.next.label} 추천${rec.vegan ? ' · 비건' : ''}`;
    const r = rec.remaining;
    const tm = rec.next.tomorrow;
    const pills = [
      `<span class="pill">${tm ? '하루 예산' : '남은 칼로리'} <b>${fK(Math.max(0, r.kcal))}</b>kcal</span>`,
      `<span class="pill">단백질 <b>${f1(Math.max(0, r.protein))}</b>g</span>`,
      `<span class="pill">탄수화물 <b>${f1(Math.max(0, r.carb))}</b>g</span>`,
      `<span class="pill">지방 <b>${f1(Math.max(0, r.fat))}</b>g</span>`,
      r.sodium >= 0 ? `<span class="pill">나트륨 여유 <b>${fK(r.sodium)}</b>mg</span>` : `<span class="pill is-low">나트륨 <b>${fK(-r.sodium)}</b>mg 초과</span>`,
      r.sugar >= 0 ? `<span class="pill">당류 여유 <b>${f1(r.sugar)}</b>g</span>` : `<span class="pill is-low">당류 <b>${f1(-r.sugar)}</b>g 초과</span>`
    ].join('');
    const cards = STYLE_ORDER.map(style => {
      const c = rec.chosen[style];
      if (!c) return '';
      const n = c.n;
      const plate = c.plate;
      const items = plate.items.map(it => {
        const f = FOOD.get(it.id);
        if (!f) return '';
        const liked = findPrefHit(f).likes.length > 0;
        return `<span class="${liked ? 'liked' : ''}">${esc(f.name)}${it.p !== 1 ? ` ×${f1(it.p)}` : ''}</span>`;
      }).join('');
      const why = whyText(rec, style);
      const warn = c.blockedFallback && rec.blocked.length
        ? `<div class="rec-warn">기피 음식이 들어간 메뉴(${esc(rec.blocked.join(', '))})는 제외했지만, 남는 후보가 적어 일부만 걸러졌어요.</div>`
        : '';
      return `<div class="rec">
        <div class="rec-head"><span class="rec-style rec-style--${STYLE[style].cls}">${STYLE[style].label}</span>
          ${plate.vegan ? '<span class="rec-style rec-style--vegan">비건</span>' : ''}
          <span class="badge badge--soft">${rec.next.label}</span></div>
        <h4>${esc(plate.name)}</h4>
        <p class="why">${why}</p>
        <div class="rec-num">
          <span class="pill"><b>${fK(n.kcal)}</b>kcal</span>
          <span class="pill">단백질 <b>${f1(n.protein)}</b>g</span>
          <span class="pill">탄수 <b>${f1(n.carb)}</b>g</span>
          <span class="pill">나트륨 <b>${fK(n.sodium)}</b>mg</span>
        </div>
        <div class="items">${items}</div>
        ${warn}
        <div class="acts">
          <button class="btn btn--primary btn--sm" type="button" data-act="rec-log" data-style="${style}">이 식단으로 기록</button>
          <button class="btn btn--sm" type="button" data-act="rec-swap" data-style="${style}">다른 안</button>
          <button class="btn btn--sm btn--icon" type="button" data-act="rec-save" data-style="${style}" aria-label="레시피로 저장">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none"><path d="M12 20s-7-4.4-7-9.2A4 4 0 0 1 12 8a4 4 0 0 1 7 2.8C19 15.6 12 20 12 20Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>
          </button>
        </div>
      </div>`;
    }).join('');
    const blockedList = rec.blocked.join(', ');
    const blockedNote = rec.blocked.length
      ? `<p class="card-note" style="margin:9px 0 2px">기피 음식 <b>${esc(blockedList)}</b>${josa(blockedList, '이', '가')} 들어간 구성은 추천에서 뺐어요.</p>` : '';
    $('#today-rec').innerHTML = `
      <div class="card">
        <div class="card-title">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none"><path d="M12 3.5c3.6 2 5.8 5 5.8 8.4A5.8 5.8 0 0 1 12 17.7a5.8 5.8 0 0 1-5.8-5.8C6.2 8.5 8.4 5.5 12 3.5Z" stroke="currentColor" stroke-width="1.6"/></svg>
          ${tm ? `내일 아침 · 하루 예산에서 고른 구성` : `${esc(rec.next.label)}에 맞춘 남은 영양`}
        </div>
        <div class="rec-mode seg" role="tablist" aria-label="추천 방식">
          <button type="button" role="tab" aria-selected="${!rec.vegan}" class="${!rec.vegan ? 'is-on' : ''}" data-act="rec-mode" data-mode="all">전체 추천</button>
          <button type="button" role="tab" aria-selected="${rec.vegan}" class="${rec.vegan ? 'is-on' : ''}" data-act="rec-mode" data-mode="vegan">비건식 추천</button>
        </div>
        <div class="rec-budget">${pills}</div>
        ${rec.vegan ? '<p class="card-note" style="margin-top:9px">비건 구성만 골랐어요 — 고기·생선·달걀·유제품·꿀 없이 담았습니다.</p>' : ''}
        ${blockedNote}
      </div>
      ${cards || `<div class="card"><p class="empty">${rec.vegan ? '이 끼니에 맞는 비건 구성이 없어요. ‘전체 추천’으로 바꾸면 선택지가 늘어나요.' : '추천할 구성이 없어요. 기피 음식을 조금 줄이면 선택지가 늘어나요.'}</p></div>`}
      <p class="card-note" style="padding:10px 4px 0">추천은 참고용이에요. 알레르기나 질환으로 피해야 하는 음식은 설정의 기피 음식에 적어 두면 추천에서 빠집니다.</p>`;
  }

  /* ------------------------------------------------------------------ render: workout */
  function renderWorkout() {
    const el = $('#today-workout');
    if (!el) return;
    const date = ui.date;
    const list = workoutList(date);
    const wt = workoutTotals(date);
    const fb = buildWorkoutFeedback(date);
    const hint = $('#workout-hint');
    if (hint) hint.textContent = list.length ? `${wt.count}개 · ${wt.minutes}분` : '기록 없음';
    const parts = [];
    if (wt.cardio) parts.push(`유산소 ${wt.cardio}분`);
    if (wt.strength) parts.push(`근력 ${wt.strength}분`);
    if (wt.flex) parts.push(`회복 ${wt.flex}분`);
    const rows = list.length
      ? `<div class="meal-items" style="margin-top:12px">${list.map(w => `
          <div class="food">
            <span class="fname">${esc(w.name)}<em>${KIND_LABEL[w.kind] || ''} · ${(INTENSITY[w.intensity] || INTENSITY.normal).label} · ${w.minutes}분</em></span>
            <span class="fkcal">${fK(w.kcal)}kcal</span>
            <button class="del" type="button" data-act="workout-del" data-id="${w.id}" aria-label="${esc(w.name)} 삭제">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>
            </button>
          </div>`).join('')}</div>`
      : '';
    const summary = list.length
      ? `<div class="ex-sum"><b>${wt.minutes}분</b><span>${parts.join(' · ') || '기록'}</span><em>약 ${fK(wt.kcal)}kcal 소모</em></div>`
      : '<div class="ex-sum is-empty"><span>오늘 운동을 남기면 식사와 함께 균형을 봐 드려요.</span></div>';
    el.innerHTML = `<div class="card">
        <div class="ex-head">${summary}
          <button class="btn btn--soft btn--sm" type="button" data-act="open-workout">+ 운동 추가</button>
        </div>
        ${rows}
        <div class="fb-block fb-good ex-fb">
          <div class="fb-title"><span class="dot" style="background:#6B4AC6"></span>운동 피드백</div>
          <ul class="fb-list">${fb.lines.map(t => `<li><span class="mk">·</span><span>${t}</span></li>`).join('')}</ul>
        </div>
      </div>`;
  }

  /* ------------------------------------------------------------------ render: calendar */
  function renderCalendar() {
    const month = ui.calMonth;
    const y = month.getFullYear(), m = month.getMonth();
    $('#cal-title').textContent = `${y}년 ${m + 1}월`;
    const firstDay = new Date(y, m, 1).getDay();
    const lastDate = new Date(y, m + 1, 0).getDate();
    const prevLast = new Date(y, m, 0).getDate();
    const today = todayISO();
    let cells = [];
    for (let i = firstDay - 1; i >= 0; i--) {
      const d = new Date(y, m - 1, prevLast - i);
      cells.push({ date: isoOf(d), day: d.getDate(), out: true });
    }
    for (let d = 1; d <= lastDate; d++) {
      cells.push({ date: isoOf(new Date(y, m, d)), day: d, out: false });
    }
    while (cells.length % 7 !== 0) {
      const last = parseISO(cells[cells.length - 1].date);
      last.setDate(last.getDate() + 1);
      cells.push({ date: isoOf(last), day: last.getDate(), out: true });
    }
    $('#cal-grid').innerHTML = cells.map(c => {
      const log = getLog(c.date);
      const mealCount = log ? MEALS.filter(x => (log.meals[x.key] || []).length).length : 0;
      const bal = balanceState(c.date);
      const hasW = S.weights.some(w => w.date === c.date) || S.inbody.some(b => b.date === c.date);
      const dots = [];
      if (mealCount) dots.push(`<i class="${bal === 'warn' ? 'dot-warn' : 'dot-good'}"></i>`);
      if (hasW) dots.push('<i class="dot-w"></i>');
      const exCount = (S.workouts[c.date] || []).length;
      if (exCount) dots.push('<i class="dot-ex"></i>');
      return `<button type="button" class="cal-cell ${c.out ? 'out' : ''} ${c.date === today ? 'is-today' : ''} ${c.date === ui.calSel ? 'is-sel' : ''}"
        data-act="cal-select" data-date="${c.date}" aria-label="${mdLabel(c.date)}${mealCount ? `, ${mealCount}끼 기록` : ''}${hasW ? ', 체중 기록' : ''}${exCount ? `, 운동 ${exCount}개` : ''}" ${c.date === ui.calSel ? 'aria-current="date"' : ''}>
        <span class="d">${c.day}</span>
        <span class="dots">${dots.join('')}</span>
      </button>`;
    }).join('');
    renderWeekPanel();
    renderCalDay();
  }

  function shiftWeek(n) {
    ui.calSel = addDays(ui.calSel, n);
    const d = parseISO(ui.calSel);
    ui.calMonth = new Date(d.getFullYear(), d.getMonth(), 1);
    renderCalendar();
  }

  function renderCalDay() {
    const date = ui.calSel;
    const log = getLog(date);
    const tot = logTotals(log);
    const T = targets();
    const meals = MEALS.filter(m => mealItems(date, m.key).length);
    const w = S.weights.filter(x => x.date === date)[0] || S.inbody.filter(x => x.date === date)[0];
    const fb = buildFeedback(date);
    const wlist = workoutList(date);
    const wt = workoutTotals(date);
    const barPct = clamp(pct(tot.kcal, T.kcal), 0, 100);
    $('#cal-day-wrap').innerHTML = `
      <div class="section-head" style="padding:0 20px"><h2>${mdWeek(date)}</h2>
        <button class="more-btn" type="button" data-act="go-day" data-date="${date}">이 날 기록하기</button></div>
      <div class="card">
        ${meals.length ? `
          <div class="sum-top" style="gap:12px">
            <div class="sum-kcal">
              <div class="left"><b>${fK(tot.kcal)}</b>kcal <span style="color:var(--muted-2)">/ ${fK(T.kcal)}kcal</span></div>
              <div class="detail">${f1(tot.protein)}g 단백질 · ${fK(tot.sodium)}mg 나트륨 · 당류 ${f1(tot.sugar)}g</div>
            </div>
            <span class="badge badge--${tot.kcal > T.kcal * 1.1 ? 'over' : balanceState(date) === 'warn' ? 'warn' : 'ok'}">${tot.kcal > T.kcal * 1.1 ? '목표 초과' : balanceState(date) === 'warn' ? '균형 주의' : '균형 양호'}</span>
          </div>
          <div class="bar bar--tall ${tot.kcal > T.kcal ? 'bar--amber' : ''}" style="margin-top:10px"><span style="width:${barPct}%"></span></div>
          <div class="meal-items" style="margin-top:12px">
            ${meals.map(m => `<div class="food"><span class="fname">${m.label}<em>${mealItems(date, m.key).map(i => esc(i.name)).join(', ')}</em></span><span class="fkcal">${fK(nutOfItems(mealItems(date, m.key)).kcal)}kcal</span></div>`).join('')}
          </div>
          ${w && w.weightKg ? `<div class="food" style="border-top:1px solid var(--line-soft)"><span class="fname">체중·근력 기록</span><span class="fkcal">${f1(w.weightKg)}kg${w.muscleKg ? ` · ${f1(w.muscleKg)}kg` : ''}</span></div>` : ''}
          ${wlist.length ? `<div class="food" style="border-top:1px solid var(--line-soft)"><span class="fname">운동<em>${esc(wlist.map(x => x.name).join(', '))}</em></span><span class="fkcal">${wt.minutes}분 · ${fK(wt.kcal)}kcal</span></div>` : ''}
          ${fb.good.length || fb.bad.length ? `<div class="fb-block fb-good" style="margin-top:12px">
            <div class="fb-title"><span class="dot" style="background:#6B4AC6"></span>이 날의 피드백</div>
            <ul class="fb-list">${fb.good.slice(0, 2).concat(fb.bad.slice(0, 2)).map(t => `<li><span class="mk">·</span><span>${t}</span></li>`).join('')}</ul>
          </div>` : ''}
        ` : `<p class="empty" style="padding:10px 0 14px"><b>이 날은 기록이 없어요</b>${w && w.weightKg ? `체중 ${f1(w.weightKg)}kg 기록이 있어요.` : (wlist.length ? `운동 ${wt.minutes}분 기록이 있어요.` : '식단을 기록하면 균형을 보여드려요.')}</p>`}
        <button class="btn btn--soft btn--block" type="button" data-act="go-day" data-date="${date}" style="margin-top:10px">${meals.length ? '이 날 식단 보기·수정' : '이 날 식단 기록하기'}</button>
      </div>`;
  }

  /* ------------------------------------------------------------------ render: inbody */
  function inbodyDelta(list) {
    if (list.length < 2) return {};
    const cur = list[0], prev = list[1];
    return {
      w: cur.weightKg && prev.weightKg ? r1(cur.weightKg - prev.weightKg) : null,
      m: cur.muscleKg && prev.muscleKg ? r1(cur.muscleKg - prev.muscleKg) : null,
      f: cur.fatPct && prev.fatPct ? r1(cur.fatPct - prev.fatPct) : null
    };
  }
  function renderInbody() {
    const list = sortedInbody();
    const cur = list[0] || (sortedWeights()[0] || null);
    const T = targets();
    $('#inbody-count').textContent = list.length ? `${list.length}회 기록` : '';
    const curFromInbody = !!(cur && cur.fatPct != null);

    let summary;
    if (!cur) {
      summary = `<div class="card">
        <div class="card-title">아직 인바디 기록이 없어요</div>
        <p class="card-note" style="margin-top:8px">키·체중·골격근량·체지방을 넣으면 하루 섭취 목표와 맞춤 식단표를 계산해 드려요. 측정하지 않았어도 체중과 골격근량만으로 시작할 수 있어요.</p>
        <div class="btn-row" style="margin-top:12px">
          <button class="btn btn--primary" type="button" data-act="open-inbody">인바디 기록 추가</button>
          <button class="btn" type="button" data-act="open-weight">체중만 기록</button>
        </div>
      </div>`;
    } else {
      const fatKg = cur.fatKg != null ? cur.fatKg : (cur.fatPct ? cur.weightKg * cur.fatPct / 100 : null);
      const lbm = fatKg != null ? r1(cur.weightKg - fatKg) : null;
      const bmi = S.profile.heightCm ? r1(cur.weightKg / Math.pow(S.profile.heightCm / 100, 2)) : null;
      const target = S.profile.targetWeightKg;
      const targetM = S.profile.targetMuscleKg;
      const d = inbodyDelta(list);
      const ratioPct = [T.carb * 4, T.protein * 4, T.fat * 9];
      const rSum = ratioPct[0] + ratioPct[1] + ratioPct[2] || 1;
      const rp0 = Math.round(ratioPct[0] / rSum * 100);
      const rp1 = Math.round(ratioPct[1] / rSum * 100);
      const rp2 = Math.max(0, 100 - rp0 - rp1);
      summary = `<div class="card">
        <div class="card-title">${curFromInbody ? '최근 인바디 측정' : '최근 체중 기록'} <span class="tag">${esc(mdWeek(cur.date))}</span></div>
        <div class="kpi-row">
          <div class="kpi"><div class="k">체중</div><div class="v">${f1(cur.weightKg)}<small>kg</small></div></div>
          <div class="kpi"><div class="k">골격근량</div><div class="v">${cur.muscleKg ? f1(cur.muscleKg) : '—'}<small>${cur.muscleKg ? 'kg' : ''}</small></div></div>
          <div class="kpi"><div class="k">체지방률</div><div class="v">${cur.fatPct != null ? f1(cur.fatPct) : '—'}<small>${cur.fatPct != null ? '%' : ''}</small></div></div>
        </div>
        <div class="kpi-row" style="margin-top:8px">
          <div class="kpi"><div class="k">골격근량 비율</div><div class="v">${cur.muscleKg ? f1(cur.muscleKg / cur.weightKg * 100) : '—'}<small>%</small></div></div>
          <div class="kpi"><div class="k">제지방량</div><div class="v">${lbm ? f1(lbm) : '—'}<small>kg</small></div></div>
          <div class="kpi"><div class="k">BMI</div><div class="v">${bmi ? f1(bmi) : '—'}</div></div>
        </div>
        ${d.w != null || d.m != null ? `<p class="card-note">직전 측정 대비 ${d.w != null ? `체중 ${d.w > 0 ? '+' : ''}${d.w}kg` : ''}${d.w != null && d.m != null ? ' · ' : ''}${d.m != null ? `골격근 ${d.m > 0 ? '+' : ''}${d.m}kg` : ''}${d.f != null ? ` · 체지방률 ${d.f > 0 ? '+' : ''}${d.f}%p` : ''}</p>` : ''}
        <div class="card-note" style="margin-top:10px;border-top:1px solid var(--line-soft);padding-top:11px">
          <b>${GOAL_LABEL[S.profile.goalType || 'maintain']}</b> 목표 기준 하루 <b>${fK(T.kcal)}kcal</b>${T.source === 'body' ? ` (기초대사량 ${fK(T.bmr)} × 활동 ${(ACTIVITY[S.profile.activity] || 1.55)})` : ''}<br>
          단백질 ${T.protein}g · 탄수화물 ${T.carb}g · 지방 ${T.fat}g · 당류 ${T.sugar}g 이하 · 나트륨 ${fK(T.sodium)}mg 이하
        </div>
        <div class="ratio-bar">
          <span style="width:${ratioPct[0] / rSum * 100}%;background:#C9A96A"></span>
          <span style="width:${ratioPct[1] / rSum * 100}%;background:#6B4AC6"></span>
          <span style="width:${ratioPct[2] / rSum * 100}%;background:#DE8069"></span>
        </div>
        <div class="ratio-legend">
          <span><i style="background:#C9A96A"></i>탄수 ${rp0}%</span>
          <span><i style="background:#6B4AC6"></i>단백질 ${rp1}%</span>
          <span><i style="background:#DE8069"></i>지방 ${rp2}%</span>
        </div>
        ${target || targetM ? `<div class="target-grid">
          ${target ? `<div class="target"><div class="k">목표 체중까지</div><div class="v">${f1(Math.abs(target - cur.weightKg))}<small>kg</small></div></div>` : ''}
          ${targetM ? `<div class="target"><div class="k">목표 골격근량까지</div><div class="v">${f1(Math.abs(targetM - (cur.muscleKg || 0)))}<small>kg</small></div></div>` : ''}
        </div>` : ''}
        <div class="btn-row" style="margin-top:13px">
          <button class="btn btn--primary" type="button" data-act="open-inbody">새 측정 기록</button>
          <button class="btn" type="button" data-act="open-weight">체중만 기록</button>
        </div>
      </div>`;
    }
    $('#inbody-summary').innerHTML = summary;

    $('#inbody-history').innerHTML = list.length
      ? `<div class="card"><div class="hist">
          ${list.map((b, i) => {
            const prev = list[i + 1];
            const dw = prev && prev.weightKg ? r1(b.weightKg - prev.weightKg) : null;
            const dm = prev && prev.muscleKg && b.muscleKg ? r1(b.muscleKg - prev.muscleKg) : null;
            return `<div class="hist-row">
              <span class="dt">${esc(b.date.slice(5).replace('-', '.'))}</span>
              <span class="vals"><b>${f1(b.weightKg)}</b>kg · 골격근 <b>${b.muscleKg ? f1(b.muscleKg) : '—'}</b>kg · 체지방 <b>${b.fatPct != null ? f1(b.fatPct) : (b.fatKg != null ? f1(b.fatKg) : '—')}${b.fatPct != null ? '%' : 'kg'}</b>
                ${dw != null || dm != null ? `<span class="delta">${dw != null ? ` (${dw > 0 ? '+' : ''}${dw}kg` : '('}${dm != null ? `${dw != null ? ', ' : ''}${dm > 0 ? '+' : ''}${dm}kg)` : ')'}</span>` : ''}
              </span>
              <button class="x" type="button" data-act="inbody-edit" data-id="${b.id}" aria-label="측정 기록 수정">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="M4.5 19.5h3.2L19 8.2l-3.2-3.2L4.5 16.3v3.2Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>
              </button>
              <button class="x" type="button" data-act="inbody-del" data-id="${b.id}" aria-label="측정 기록 삭제">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>
              </button>
            </div>`;
          }).join('')}
        </div></div>`
      : '';

    renderPlan();
  }

  function plateNameList(items, html) {
    return items.map(it => {
      const f = FOOD.get(it.id);
      if (!f) return '';
      const liked = findPrefHit(f).likes.length > 0;
      const label = `${f.name}${it.p !== 1 ? ` ${f1(it.p)}인분` : ''}`;
      if (!html) return label;
      return `<span class="${liked ? 'liked' : ''}">${esc(label)}</span>`;
    }).filter(Boolean).join(' · ');
  }
  function renderPlan() {
    const T = targets();
    const cur = sortedInbody()[0] || sortedWeights()[0] || null;
    const p = PATTERNS.find(x => x.id === ui.pattern) || PATTERNS[0];
    const mealData = p.meals.map(m => {
      const nut = emptyNut();
      m.items.forEach(it => {
        const f = FOOD.get(it.id);
        if (f) addNut(nut, f, it.p);
      });
      return { slot: m.slot, items: m.items, nut };
    });
    const total = emptyNut();
    mealData.forEach(m => addNut(total, m.nut));
    const muscle = cur && cur.muscleKg ? cur.muscleKg : null;
    const proteinPerKg = cur && cur.weightKg ? r1(total.protein / cur.weightKg) : null;
    let reason = '';
    if (p.focus === 'cut') {
      const fatPct = cur && cur.fatPct != null ? cur.fatPct : (cur && cur.fatKg && cur.weightKg ? cur.fatKg / cur.weightKg * 100 : null);
      const lbm = cur && cur.weightKg && fatPct != null ? cur.weightKg * (1 - fatPct / 100) : null;
      const perLbm = lbm ? r1(total.protein / lbm) : null;
      reason = `감량할 때 ${muscle ? `골격근량 ${f1(muscle)}kg을` : '근육을'} 지키는 핵심은 단백질이에요. 이 구성은 하루 <b>${f1(total.protein)}g</b>${perLbm ? ` — 제지방량 ${f1(lbm)}kg 기준 ${perLbm}g/kg` : ''}${proteinPerKg ? `, 체중 1kg당 ${proteinPerKg}g` : ''}으로 근손실을 줄이는 범위예요. 칼로리는 목표 <b>${fK(T.kcal)}kcal</b>에 ${Math.abs(total.kcal - T.kcal) <= T.kcal * 0.08 ? '맞추고' : '가깝게 맞추고'} 탄수화물은 아침·점심에 몰았어요.`;
    } else if (p.focus === 'busy') {
      reason = `준비 시간을 줄이면서도 단백질 <b>${f1(total.protein)}g</b>을 채우는 구성이에요. 다만 간편식은 나트륨이 <b>${fK(total.sodium)}mg</b>까지 올라가니 국물은 남기고 물을 500ml 더 마시는 걸 권해요.`;
    } else {
      reason = `외식이 있는 날에도 총량으로 조절하는 방법이에요. 삼겹살은 1인분보다 적게 담고 쌈채소로 부피를 채웠어요. 단백질 <b>${f1(total.protein)}g</b>, 나트륨 <b>${fK(total.sodium)}mg</b>으로 맞췄어요.`;
    }
    const disliked = [];
    p.meals.forEach(m => m.items.forEach(it => {
      const f = FOOD.get(it.id);
      if (f && findPrefHit(f).dislikes.length) disliked.push(f.name);
    }));
    $('#inbody-plan').innerHTML = `
      <div class="card">
        <div class="plan-tabs" role="tablist">
          ${PATTERNS.map(x => `<button type="button" role="tab" aria-selected="${x.id === p.id}" class="${x.id === p.id ? 'is-on' : ''}" data-act="plan-tab" data-pattern="${x.id}">${x.short}</button>`).join('')}
        </div>
        <div class="card-title" style="margin-top:14px">${esc(p.name)}</div>
        <p class="plan-reason">${reason}</p>
        <div class="plan-meals">
          ${mealData.map(m => `<div class="plan-meal">
            <div class="ph">${m.slot}<span class="n">${fK(m.nut.kcal)}kcal · 단백질 ${f1(m.nut.protein)}g</span></div>
            <div class="pl">${plateNameList(m.items, true)}</div>
            <button class="add" type="button" data-act="plan-add" data-pattern="${p.id}" data-slot="${m.slot}">이 끼니 오늘 식단에 기록 →</button>
          </div>`).join('')}
        </div>
        <div class="plan-total"><span>합계 <b>${fK(total.kcal)}</b>kcal</span><div class="bar"><span style="width:${clamp(pct(total.kcal, T.kcal), 0, 100)}%"></span></div><span>목표 ${fK(T.kcal)}</span></div>
        <div class="kpi-row">
          <div class="kpi"><div class="k">단백질</div><div class="v">${f1(total.protein)}<small>g</small></div></div>
          <div class="kpi"><div class="k">탄수화물</div><div class="v">${f1(total.carb)}<small>g</small></div></div>
          <div class="kpi"><div class="k">나트륨</div><div class="v">${fK(total.sodium)}<small>mg</small></div></div>
        </div>
        ${disliked.length ? `<div class="rec-warn" style="margin-top:10px">기피 음식으로 적어 둔 <b>${esc(Array.from(new Set(disliked)).join(', '))}</b>${josa(Array.from(new Set(disliked)).join(', '), '이', '가')} 들어 있어요. 설정에서 기피 목록을 확인해 주세요.</div>` : ''}
        <p class="card-note">표의 양은 1인분 기준이고, 실제 조리법에 따라 달라질 수 있어요.${T.source !== 'body' ? ' 인바디를 기록하면 목표가 내 몸 기준으로 바뀝니다.' : ''}</p>
      </div>`;
  }

  /* ------------------------------------------------------------------ render: recipes */
  function recipeMatches(r, q, tag) {
    if (tag && tag !== '전체' && !(r.tags || []).includes(tag)) return false;
    if (!q) return true;
    const hay = norm([r.title, r.ingredients, r.steps, (r.tags || []).join(' ')].join(' '));
    return hay.includes(norm(q));
  }
  function diningMatches(m, q, cat, veganOnly) {
    if (cat && cat !== '전체' && m.category !== cat) return false;
    if (veganOnly && !m.vegan) return false;
    if (!q) return true;
    const hay = norm([m.name, m.brand, m.category, m.tip].join(' '));
    return hay.includes(norm(q));
  }
  /* 저장된 레시피·외식 메뉴의 영양값을 끼니 기록용 영양 객체로 옮깁니다. 식이섬유 포함. */
  function nutFromEntry(o) {
    const nut = emptyNut();
    if (!o) return nut;
    NUTS.forEach(k => { nut[k] = Number(o[k]) || 0; });
    return nut;
  }
  /* 카드에 붙는 영양 배지 한 줄 — 값이 있는 항목만, 식이섬유는 강조. */
  const NUT_BADGE = [
    ['kcal', '칼로리', 'kcal'], ['protein', '단백질', 'g'], ['carb', '탄수화물', 'g'],
    ['fat', '지방', 'g'], ['sugar', '당류', 'g'], ['sodium', '나트륨', 'mg'], ['fiber', '식이섬유', 'g']
  ];
  function nutriChips(o, skip) {
    const out = NUT_BADGE.filter(([k]) => !(skip || []).includes(k) && Number(o && o[k]) > 0)
      .map(([k, label, unit]) => {
        const val = (k === 'kcal' || k === 'sodium') ? fK(o[k]) : f1(o[k]);
        return `<span${k === 'fiber' ? ' class="hl"' : ''}>${label} <b>${val}${unit}</b></span>`;
      });
    return out.length ? `<div class="nutrl">${out.join('')}</div>` : '';
  }
  function headNut(o) {
    return [o.kcal ? `${fK(o.kcal)}kcal` : '', o.protein ? `단백질 ${f1(o.protein)}g` : ''].filter(Boolean).join(' · ');
  }
  function renderRecipeTabs() {
    const tabs = $('#recipe-tabs');
    if (!tabs) return;
    Array.from(tabs.querySelectorAll('[data-act="recipe-tab"]')).forEach(b => {
      const on = b.dataset.tab === ui.recipeTab;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
  }
  function renderRecipes() {
    renderRecipeTabs();
    const mine = ui.recipeTab === 'mine';
    const mineWrap = $('#recipe-mine');
    const dineWrap = $('#recipe-dining');
    if (mineWrap) mineWrap.hidden = !mine;
    if (dineWrap) dineWrap.hidden = mine;
    if (mine) {
      $('#recipe-search-area').innerHTML = `
        <div class="search">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none"><circle cx="11" cy="11" r="6.4" stroke="currentColor" stroke-width="1.7"/><path d="m16 16 4 4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>
          <input id="recipe-q" type="search" placeholder="레시피·재료 검색" value="${esc(ui.recipeQ)}" autocomplete="off" aria-label="레시피 검색">
        </div>
        <div class="chips" id="recipe-chips" style="margin-top:11px">
          ${['전체'].concat(RECIPE_TAGS.slice(0, 7)).map(t => `<button class="chip ${ui.recipeTag === t ? 'is-on' : ''}" type="button" data-act="recipe-tag" data-tag="${t}">${t}</button>`).join('')}
        </div>
        <div class="section-head" style="margin-top:16px"><h2>내 레시피 <span class="hint num">${S.recipes.length}</span></h2>
          <button class="more-btn" type="button" data-act="recipe-new">+ 새 레시피</button></div>`;
      if ($('#dining-list')) $('#dining-list').innerHTML = '';
      renderRecipeList();
    } else {
      $('#recipe-search-area').innerHTML = `
        <div class="search">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none"><circle cx="11" cy="11" r="6.4" stroke="currentColor" stroke-width="1.7"/><path d="m16 16 4 4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>
          <input id="dining-q" type="search" placeholder="메뉴·식당 검색" value="${esc(ui.diningQ)}" autocomplete="off" aria-label="외식 메뉴 검색">
        </div>
        <div class="chips" id="dining-chips" style="margin-top:11px">
          ${['전체'].concat(DINING_CATEGORIES).map(c => `<button class="chip ${ui.diningCat === c ? 'is-on' : ''}" type="button" data-act="dining-filter" data-cat="${esc(c)}">${esc(c)}</button>`).join('')}
          <button class="chip ${ui.diningVegan ? 'is-on' : ''}" type="button" data-act="dining-vegan-filter" aria-pressed="${ui.diningVegan}">비건만</button>
        </div>
        <div class="section-head" style="margin-top:16px"><h2>건강한 외식 메뉴 <span class="hint num">${S.eatingOutMenus.length}</span></h2>
          <button class="more-btn" type="button" data-act="dining-new">+ 새 메뉴</button></div>`;
      if ($('#recipe-list')) $('#recipe-list').innerHTML = '';
      renderDiningList();
    }
  }
  function renderRecipeList() {
    const list = S.recipes.filter(r => recipeMatches(r, ui.recipeQ, ui.recipeTag));
    const el = $('#recipe-list');
    if (!el) return;
    if (!S.recipes.length) {
      el.innerHTML = `<div class="card"><p class="empty" style="padding:18px 6px"><b>아직 저장한 레시피가 없어요</b>자주 만드는 한 끼를 저장해 두면 재료와 양을 다시 계산하지 않아도 돼요.</p>
        <button class="btn btn--primary btn--block" type="button" data-act="recipe-new">첫 레시피 만들기</button></div>`;
      return;
    }
    if (!list.length) {
      el.innerHTML = `<div class="card"><p class="empty">조건에 맞는 레시피가 없어요. 검색어나 태그를 바꿔 보세요.</p></div>`;
      return;
    }
    el.innerHTML = list.map(r => {
      const open = ui.expandedRecipe === r.id;
      return `<article class="recipe">
        <div class="recipe-top">
          <h3>${esc(r.title)}</h3>
          <span class="kcal">${headNut(r)}</span>
        </div>
        <div class="tags">${(r.tags || []).map(t => `<span class="tag tag--${esc(t)}">${esc(t)}</span>`).join('')}</div>
        ${nutriChips(r, ['kcal', 'protein'])}
        ${open ? `<div class="body">
          ${r.ingredients ? `<div><div class="k">재료</div><p>${esc(r.ingredients)}</p></div>` : ''}
          ${r.steps ? `<div><div class="k">만드는 법</div><p>${esc(r.steps)}</p></div>` : ''}
        </div>` : ''}
        <button class="toggle" type="button" data-act="recipe-toggle" data-id="${r.id}">${open ? '접기' : '재료·만드는 법 보기'}</button>
        <div class="acts">
          <button class="btn btn--primary btn--sm" type="button" data-act="recipe-add" data-id="${r.id}">오늘 식단에 추가</button>
          <button class="btn btn--ghost" type="button" data-act="recipe-edit" data-id="${r.id}" aria-label="수정">수정</button>
          <button class="btn btn--ghost" type="button" data-act="recipe-del" data-id="${r.id}" aria-label="삭제">삭제</button>
        </div>
      </article>`;
    }).join('');
  }
  function renderDiningList() {
    const list = S.eatingOutMenus.filter(m => diningMatches(m, ui.diningQ, ui.diningCat, ui.diningVegan));
    const el = $('#dining-list');
    if (!el) return;
    if (!S.eatingOutMenus.length) {
      el.innerHTML = `<div class="card"><p class="empty" style="padding:18px 6px"><b>아직 저장한 외식 메뉴가 없어요</b>자주 찾는 메뉴와 주문 팁을 저장해 두면, 먹을 때 영양성분까지 그대로 오늘 식단에 담을 수 있어요.</p>
        <button class="btn btn--primary btn--block" type="button" data-act="dining-new">첫 외식 메뉴 추가하기</button></div>`;
      return;
    }
    if (!list.length) {
      el.innerHTML = `<div class="card"><p class="empty">조건에 맞는 메뉴가 없어요. 검색어나 카테고리를 바꿔 보세요.</p></div>`;
      return;
    }
    el.innerHTML = list.map(m => `<article class="recipe dining${m.photo ? ' has-photo' : ''}">
      ${m.photo ? `<div class="dining-photo"><img src="${esc(m.photo)}" alt="${esc(m.name)} 사진" loading="lazy" decoding="async"></div>` : ''}
      <div class="recipe-top">
        <h3>${esc(m.name)}${m.brand ? `<span class="brand">${esc(m.brand)}</span>` : ''}</h3>
        <span class="kcal">${headNut(m)}</span>
      </div>
      <div class="tags">
        <span class="tag tag--dining">${esc(m.category || '기타')}</span>
        ${m.vegan ? '<span class="tag tag--vegan">비건</span>' : ''}
      </div>
      ${nutriChips(m, ['kcal', 'protein'])}
      ${m.tip ? `<p class="tip-line"><b>주문 팁</b>${esc(m.tip)}</p>` : ''}
      <div class="acts">
        <button class="btn btn--primary btn--sm" type="button" data-act="dining-add" data-id="${m.id}">오늘 식단에 추가</button>
        <button class="btn btn--ghost" type="button" data-act="dining-edit" data-id="${m.id}" aria-label="수정">수정</button>
        <button class="btn btn--ghost" type="button" data-act="dining-del" data-id="${m.id}" aria-label="삭제">삭제</button>
      </div>
    </article>`).join('');
  }

  /* ------------------------------------------------------- 외식 메뉴: 메뉴명으로 성분 찾기 */
  const MENU_STOP = ['세트', '정식', '백반', '한상', '단품', '곱빼기', '라지', '미니', '추가', '반반', '메뉴', '배달', '포장'];
  function menuTokens(raw) {
    return String(raw || '').split(/[\s,·/()\[\]+&~]+/).map(t => norm(t))
      .filter(t => t.length >= 2 && MENU_STOP.indexOf(t) < 0);
  }
  /* 메뉴명 → data.js 음식 한 개. 이름 > 별칭 > 앞부분 > 포함 > 낱말 순으로 점수를 매깁니다. */
  function foodByMenuName(raw) {
    const q = norm(raw);
    if (q.length < 2) return null;
    const tokens = menuTokens(raw);
    let best = null;
    const keep = (f, score) => {
      if (!best || score > best.score || (score === best.score && f.name.length < best.food.name.length)) best = { food: f, score };
    };
    FOODS.forEach(f => {
      const name = norm(f.name);
      const aliases = (f.aliases || []).map(norm).filter(a => a.length >= 2);
      let score = 0;
      if (name === q) score = 100;
      else if (aliases.some(a => a === q)) score = 94;
      else if (name.indexOf(q) === 0 || q.indexOf(name) === 0) score = 82;
      else if (q.indexOf(name) >= 0) score = 78;
      else if (name.indexOf(q) >= 0) score = 70;
      else if (aliases.some(a => a.indexOf(q) >= 0 || q.indexOf(a) >= 0)) score = 62;
      if (!score && tokens.length) {
        let hit = 0;
        tokens.forEach(tok => {
          if (name === tok || aliases.some(a => a === tok)) hit += 26;
          else if (name.indexOf(tok) >= 0 || aliases.some(a => a.indexOf(tok) >= 0)) hit += 16;
        });
        score = Math.min(hit, 58);
      }
      if (score) keep(f, score);
    });
    return best && best.score >= 40 ? best : null;
  }
  let diningAutoTimer = null;
  function scheduleDiningAutoFill() {
    clearTimeout(diningAutoTimer);
    diningAutoTimer = setTimeout(() => { applyDiningAutoFill(false); }, 550);
  }
  function updateDiningMatchNote() {
    const note = $('#dm-match-note');
    if (!note) return;
    note.hidden = false;
    if (sheet.matchName) {
      note.className = 'match-note';
      note.textContent = `‘${sheet.matchName}’${sheet.matchUnit ? ' ' + sheet.matchUnit : ''} 기준으로 채웠어요. 실제 음식과 다르면 고쳐 주세요.`;
    } else {
      note.className = 'match-note is-miss';
      note.textContent = '비슷한 메뉴를 찾지 못했어요. 대략만 넣어도 돼요.';
    }
  }
  /* force=true는 버튼을 눌렀을 때(전부 덮어쓰기), false는 입력 중(빈 칸·자동 채운 칸만). */
  function applyDiningAutoFill(force) {
    if (!sheet || sheet.type !== 'dining') return;
    const nameEl = $('#dm-name');
    const name = String(nameEl ? nameEl.value : sheet.name || '').trim();
    if (nameEl) sheet.name = name;
    const hit = name ? foodByMenuName(name) : null;
    if (!hit) {
      sheet.matchName = null;
      sheet.matchUnit = '';
      sheet.matchTried = true;
      updateDiningMatchNote();
      if (force) toast(name ? '비슷한 메뉴를 찾지 못했어요. 대략만 넣어 주세요' : '메뉴명을 먼저 적어 주세요');
      return;
    }
    const f = hit.food;
    sheet.autoFill = sheet.autoFill || {};
    NUT_BADGE.forEach(([key]) => {
      const el = $('#dm-' + ({ kcal: 'kcal', protein: 'prot', carb: 'carb', fat: 'fat', sugar: 'sugar', sodium: 'sodium', fiber: 'fiber' })[key]);
      if (!el) return;
      const empty = !String(el.value || '').trim();
      if (!force && !empty && !sheet.autoFill[key]) return;
      const v = Number(f[key]) || 0;
      el.value = v ? String(r1(v)) : '';
      sheet[key] = el.value;
      sheet.autoFill[key] = true;
    });
    sheet.matchName = f.name;
    sheet.matchUnit = f.unit;
    sheet.matchTried = true;
    updateDiningMatchNote();
    if (force) toast(`‘${f.name}’ 기준으로 채웠어요`);
  }

  /* ------------------------------------------------------- 외식 메뉴 사진 (압축 저장) */
  function drawJpeg(img, maxSide, quality) {
    const w0 = img.naturalWidth || img.width || 1;
    const h0 = img.naturalHeight || img.height || 1;
    const scale = Math.min(1, maxSide / Math.max(w0, h0));
    const w = Math.max(1, Math.round(w0 * scale));
    const h = Math.max(1, Math.round(h0 * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const c2d = canvas.getContext('2d');
    c2d.fillStyle = '#FFFFFF';
    c2d.fillRect(0, 0, w, h);
    c2d.drawImage(img, 0, 0, w, h);
    return canvas.toDataURL('image/jpeg', quality);
  }
  /* 화면 밖 canvas에서 최대 480px · JPEG 0.72부터, 용량이 크면 한 단계씩 더 줄입니다. */
  function compressImage(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('read'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('decode'));
        img.onload = () => {
          const steps = [[480, 0.72], [480, 0.6], [420, 0.55], [360, 0.5], [300, 0.45]];
          let out = '';
          for (let i = 0; i < steps.length; i++) {
            out = drawJpeg(img, steps[i][0], steps[i][1]);
            if (out.length <= MAX_PHOTO_CHARS) break;
          }
          resolve(out);
        };
        img.src = String(reader.result);
      };
      reader.readAsDataURL(file);
    });
  }

  /* ------------------------------------------------------- 사진 분석 결과 링크 (#import-...) */
  const IMPORT_KEYS = {
    kcal: ['kcal', 'calories', '칼로리'],
    protein: ['protein', '단백질'],
    carb: ['carbs', 'carb', '탄수화물', '탄수'],
    fat: ['fat', '지방'],
    sugar: ['sugar', '당류', '당'],
    sodium: ['sodium', '나트륨'],
    fiber: ['fiber', '식이섬유']
  };
  function numLoose(v) {
    if (typeof v === 'number') return isFinite(v) ? v : null;
    const m = String(v == null ? '' : v).replace(/,/g, '').match(/-?\d+(?:\.\d+)?/);
    return m ? Number(m[0]) : null;
  }
  function pickNum(o, keys) {
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      if (o[k] == null || o[k] === '') continue;
      const v = numLoose(o[k]);
      if (v != null) return v;
    }
    return null;
  }
  function utf8FromB64(str) {
    let b = String(str).replace(/-/g, '+').replace(/_/g, '/').replace(/\s+/g, '');
    while (b.length % 4) b += '=';
    const bin = atob(b);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    if (typeof TextDecoder === 'function') return new TextDecoder('utf-8').decode(bytes);
    return decodeURIComponent(escape(bin));
  }
  /* base64url(UTF-8 JSON) → encodeURIComponent(JSON) → 생 JSON 순으로 시도합니다. */
  function decodeImportPayload(raw) {
    const s = String(raw == null ? '' : raw).trim();
    if (!s) return null;
    const tries = [];
    if (/^[A-Za-z0-9\-_+/=]+$/.test(s)) tries.push(() => JSON.parse(utf8FromB64(s)));
    tries.push(() => JSON.parse(decodeURIComponent(s)));
    tries.push(() => JSON.parse(s));
    for (let i = 0; i < tries.length; i++) {
      try {
        const o = tries[i]();
        if (o && typeof o === 'object' && !Array.isArray(o)) return o;
      } catch (e) { /* 다음 형식 시도 */ }
    }
    return null;
  }
  function diningCategoryOf(v) {
    const s = String(v == null ? '' : v).trim();
    if (!s) return '';
    const exact = DINING_CATEGORIES.find(c => c === s);
    if (exact) return exact;
    const alias = {
      korean: '한식', japanese: '일식', chinese: '중식', western: '양식', salad: '샐러드',
      poke: '포케', snack: '분식', asian: '아시안', cafe: '카페', etc: '기타',
      '한식당': '한식', '일식당': '일식', '중식당': '중식', '양식당': '양식', '분식집': '분식', '샐러드집': '샐러드'
    };
    return alias[String(v).trim().toLowerCase()] || '';
  }
  function importFields(o) {
    const out = {
      name: String(o.name || o.menu || o.title || '').trim(),
      nut: {}
    };
    const place = o.place || o.brand || o.restaurant || o.store || '';
    if (place) out.brand = String(place).trim();
    const cat = diningCategoryOf(o.category);
    if (cat) out.category = cat;
    if (typeof o.vegan === 'boolean') out.vegan = o.vegan;
    else if (typeof o.vegan === 'string') out.vegan = /^(true|y|yes|1|비건|vegan)$/i.test(o.vegan.trim());
    const note = o.note || o.tip || o.memo || '';
    if (note) out.tip = String(note).trim();
    Object.keys(IMPORT_KEYS).forEach(k => {
      const v = pickNum(o, IMPORT_KEYS[k]);
      if (v != null && v >= 0) { out[k] = r1(v); out.nut[k] = r1(v); }
    });
    const slot = String(o.meal || o.slot || '').trim();
    if (SLOT_KEY[slot]) out.mealKey = SLOT_KEY[slot];
    return out;
  }
  function clearImportHash() {
    try { history.replaceState(null, '', location.pathname + location.search); }
    catch (e) { location.hash = ''; }
  }
  function guessSlot() {
    const h = new Date().getHours();
    if (h < 10) return 'breakfast';
    if (h < 15) return 'lunch';
    if (h < 21) return 'dinner';
    return 'snack';
  }
  function applyImportDining(fields) {
    ui.recipeTab = 'dining';
    applyView('recipes');
    openDiningSheet(null);
    Object.assign(sheet, {
      name: fields.name,
      brand: fields.brand || '',
      category: fields.category || '기타',
      vegan: !!fields.vegan,
      kcal: fields.kcal != null ? fields.kcal : '',
      protein: fields.protein != null ? fields.protein : '',
      carb: fields.carb != null ? fields.carb : '',
      fat: fields.fat != null ? fields.fat : '',
      sugar: fields.sugar != null ? fields.sugar : '',
      sodium: fields.sodium != null ? fields.sodium : '',
      fiber: fields.fiber != null ? fields.fiber : '',
      tip: fields.tip || '',
      importNotice: true, photo: null,
      matchName: null, matchUnit: '', matchTried: false, autoFill: {}
    });
    renderSheet();
  }
  function applyImportMeal(fields) {
    ui.date = todayISO();
    applyView('today');
    openSheet('mealimport', {
      name: fields.name,
      nut: fields.nut,
      meal: fields.mealKey || guessSlot()
    });
  }
  function readImportHash() {
    const raw = location.hash || '';
    const m = raw.match(/^#?import-(dining|meal)=(.+)$/);
    if (!m) return false;
    const kind = m[1];
    const payload = decodeImportPayload(m[2]);
    clearImportHash();
    if (!payload) { toast('링크에 담긴 내용을 읽지 못했어요'); return true; }
    const fields = importFields(payload);
    if (!fields.name) { toast('메뉴 이름이 없어 채우지 못했어요'); return true; }
    if (kind === 'dining') applyImportDining(fields);
    else applyImportMeal(fields);
    return true;
  }

  /* ------------------------------------------------------------------ render: settings */
  function renderSettings() {
    const p = S.profile;
    const T = targets();
    const bytes = new Blob([JSON.stringify(S)]).size;
    const kb = bytes > 1024 ? `${(bytes / 1024).toFixed(1)}KB` : `${bytes}B`;
    const prefBlock = (kind, title, color, ph) => {
      const list = (S.prefs[kind] || []);
      return `<div>
        <div class="pref-head"><i style="background:${color}"></i>${title} <span class="hint" style="color:var(--muted-2);font-weight:500">${list.length}</span></div>
        <div class="note-list">
          ${list.length ? list.map(x => `<div class="note-row">
            <div class="nm">${esc(x.name)}${x.note ? `<span>${esc(x.note)}</span>` : ''}</div>
            <button class="x" type="button" data-act="pref-edit" data-kind="${kind}" data-id="${x.id}" aria-label="${esc(x.name)} 수정">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none"><path d="M4.5 19.5h3.2L19 8.2l-3.2-3.2L4.5 16.3v3.2Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>
            </button>
            <button class="x" type="button" data-act="pref-del" data-kind="${kind}" data-id="${x.id}" aria-label="${esc(x.name)} 삭제">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none"><path d="M7 7l10 10M17 7 7 17" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>
            </button>
          </div>`).join('') : `<p class="card-note" style="margin:0">아직 없어요. 음식 이름을 적으면 추천에서 걸러 드려요.</p>`}
        </div>
        <div class="add-inline">
          <input class="input" data-pref-name="${kind}" placeholder="${ph}" aria-label="${title} 음식 이름" maxlength="40">
        </div>
        <div class="add-inline" style="margin-top:7px">
          <input class="input" data-pref-note="${kind}" placeholder="${kind === 'dislikes' ? '메모 (선택, 예: 속이 불편함)' : '메모 (선택, 예: 아침에 자주 먹음)'}" aria-label="메모" maxlength="80">
          <button class="btn btn--sm" type="button" data-act="pref-add" data-kind="${kind}">추가</button>
        </div>
      </div>`;
    };
    $('#settings-body').innerHTML = `
      <div class="set-block">
        <h3><svg width="15" height="15" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="8" r="3.6" stroke="currentColor" stroke-width="1.6"/><path d="M5 20c0-3.4 3.1-5.6 7-5.6s7 2.2 7 5.6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>프로필 · 목표</h3>
        <p class="desc">목표와 활동량에 따라 하루 섭취 목표(${fK(T.kcal)}kcal)가 계산돼요. 바꾸면 기록 화면과 추천에 바로 반영됩니다.</p>
        <div class="form-grid">
          <div class="form-2">
            <label class="field"><span class="lb">키</span><span class="unit-input"><input class="input" type="number" inputmode="decimal" min="100" max="220" step="0.1" placeholder="예: 165" data-field="heightCm" value="${p.heightCm != null ? p.heightCm : ''}"><span class="unit">cm</span></span></label>
            <label class="field"><span class="lb">출생연도</span><input class="input" type="number" inputmode="numeric" min="1930" max="2015" step="1" placeholder="예: 1996" data-field="birthYear" value="${p.birthYear != null ? p.birthYear : ''}"></label>
          </div>
          <div class="form-2">
            <label class="field"><span class="lb">목표 체중</span><span class="unit-input"><input class="input" type="number" inputmode="decimal" min="30" max="200" step="0.1" placeholder="예: 58" data-field="targetWeightKg" value="${p.targetWeightKg != null ? p.targetWeightKg : ''}"><span class="unit">kg</span></span></label>
            <label class="field"><span class="lb">목표 골격근량</span><span class="unit-input"><input class="input" type="number" inputmode="decimal" min="5" max="60" step="0.1" placeholder="예: 26" data-field="targetMuscleKg" value="${p.targetMuscleKg != null ? p.targetMuscleKg : ''}"><span class="unit">kg</span></span></label>
          </div>
          <label class="field"><span class="lb">목표 유형</span>
            <select class="select" data-field="goalType">
              ${Object.keys(GOAL_LABEL).map(k => `<option value="${k}" ${p.goalType === k ? 'selected' : ''}>${GOAL_LABEL[k]}</option>`).join('')}
            </select>
          </label>
          <label class="field"><span class="lb">활동량</span>
            <select class="select" data-field="activity">
              ${Object.keys(ACTIVITY_LABEL).map(k => `<option value="${k}" ${p.activity === k ? 'selected' : ''}>${ACTIVITY_LABEL[k]}</option>`).join('')}
            </select>
          </label>
          <label class="field"><span class="lb">성별 (철분 기준에만 사용)</span>
            <select class="select" data-field="gender">
              <option value="unspecified" ${p.gender === 'unspecified' ? 'selected' : ''}>선택 안 함</option>
              <option value="female" ${p.gender === 'female' ? 'selected' : ''}>여성</option>
              <option value="male" ${p.gender === 'male' ? 'selected' : ''}>남성</option>
            </select>
          </label>
        </div>
      </div>

      <div class="set-block">
        <h3><svg width="15" height="15" viewBox="0 0 24 24" fill="none"><path d="M12 20s-7-4.4-7-9.2A4 4 0 0 1 12 8a4 4 0 0 1 7 2.8C19 15.6 12 20 12 20Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>기피 · 선호 음식 메모</h3>
        <p class="desc">여기에 적은 음식은 다음 끼니 추천과 인바디 식단표에서 걸러지거나 우선 담깁니다. 이름 일부만 적어도 인식해요(예: “오이” → 오이무침·오이장아찌).</p>
        <div class="pref-grid">
          ${prefBlock('likes', '선호 음식', '#6B4AC6', '예: 닭가슴살')}
          ${prefBlock('dislikes', '기피 음식', '#DE8069', '예: 오이')}
        </div>
      </div>

      <div class="set-block">
        <h3><svg width="15" height="15" viewBox="0 0 24 24" fill="none"><path d="M12 3.5c3.6 2 5.8 5 5.8 8.4A5.8 5.8 0 0 1 12 17.7a5.8 5.8 0 0 1-5.8-5.8C6.2 8.5 8.4 5.5 12 3.5Z" stroke="currentColor" stroke-width="1.6"/></svg>추천 방식</h3>
        <p class="desc">비건 추천 모드를 켜 두면 다음 끼니 추천이 항상 100% 식물성(고기·생선·달걀·유제품·꿀 없음) 구성으로 나옵니다. 칼로리·단백질·나트륨 여유와 기피·선호 음식은 그대로 지킵니다.</p>
        <div class="data-row">
          <div class="t"><b>기본 비건 추천 모드</b><span>${S.settings.veganDefault ? '켜짐 · 추천이 비건식으로 시작해요' : '꺼짐 · 일반 추천으로 시작해요'}</span></div>
          <button class="btn btn--sm ${S.settings.veganDefault ? 'btn--primary' : 'btn--soft'}" type="button" data-act="vegan-default">${S.settings.veganDefault ? '켜짐' : '꺼짐'}</button>
        </div>
        <div class="data-row">
          <div class="t"><b>비건 음식·구성</b><span>비건 음식 ${FOODS.filter(f => f.vegan).length}개 · 비건 구성 ${PLATES.filter(p => p.vegan).length}개를 준비해 두었어요.</span></div>
        </div>
      </div>

      <div class="set-block">
        <h3><svg width="15" height="15" viewBox="0 0 24 24" fill="none"><path d="M4 7.5C4 6.1 5.1 5 6.5 5h11C18.9 5 20 6.1 20 7.5v9c0 1.4-1.1 2.5-2.5 2.5h-11A2.5 2.5 0 0 1 4 16.5v-9Z" stroke="currentColor" stroke-width="1.6"/><path d="M4 10h16" stroke="currentColor" stroke-width="1.6"/></svg>데이터 백업 · 복원</h3>
        <p class="desc">기록은 이 브라우저의 저장소에만 있어요. 기기를 바꾸거나 브라우저 데이터를 지우기 전에 JSON으로 백업해 두세요.</p>
        <div style="margin-top:8px">
          <div class="data-row"><div class="t"><b>JSON으로 내보내기</b><span>식단·인바디·레시피·외식 메뉴·메모 전부 포함</span></div><button class="btn btn--sm" type="button" data-act="export">내보내기</button></div>
          <div class="data-row"><div class="t"><b>백업 파일 불러오기</b><span>같은 파일을 다시 넣어 복원</span></div><button class="btn btn--sm" type="button" data-act="import">가져오기</button></div>
          <div class="data-row"><div class="t"><b>${S.settings.sample ? '샘플 데이터 종료' : '샘플 데이터 체험'}</b><span>${S.settings.sample ? '지금 보고 있는 값은 모두 예시예요' : '예시 기록으로 화면을 먼저 둘러보기'}</span></div><button class="btn btn--sm ${S.settings.sample ? 'btn--danger' : 'btn--soft'}" type="button" data-act="sample">${S.settings.sample ? '종료' : '체험'}</button></div>
          <div class="data-row"><div class="t"><b>모든 기록 초기화</b><span>이 기기의 기록을 지웁니다 (되돌릴 수 없음)</span></div><button class="btn btn--sm btn--danger" type="button" data-act="clear">초기화</button></div>
        </div>
        <div class="storage-line">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none"><path d="M12 3 4 6.5v5.2c0 4.6 3.3 8.2 8 9.3 4.7-1.1 8-4.7 8-9.3V6.5L12 3Z" stroke="currentColor" stroke-width="1.6"/></svg>
          저장된 데이터 ${kb} · 이 기기 안에만 보관${storageOK ? '' : ' · 저장 불가 상태'}
        </div>
      </div>

      <div class="set-block">
        <h3>앱 정보</h3>
        <p class="desc">밥먹자 ${APP_VERSION} · 홈 화면에 추가하려면 Safari에서 공유 → <b>홈 화면에 추가</b>를 눌러 주세요. 오프라인에서도 기록을 볼 수 있어요.</p>
        <p class="desc" style="margin-top:8px">이 앱은 의료 진단을 대신하지 않아요. 영양 수치는 1인분 기준 참고값이며, 질환이나 복용 중인 약이 있다면 전문가 지시를 우선해 주세요.</p>
      </div>`;
  }

  /* ------------------------------------------------------------------ render: shell */
  function applyView(view) {
    ui.view = view;
    ['today', 'calendar', 'inbody', 'recipes', 'settings'].forEach(v => {
      $('#view-' + v).hidden = v !== view;
      const tab = $('#tab-' + v);
      tab.classList.toggle('is-on', v === view);
      tab.setAttribute('aria-selected', v === view ? 'true' : 'false');
    });
    window.scrollTo(0, 0);
    renderAll();
  }
  function renderAll() {
    const d = new Date();
    $('#topbar-date').textContent = `${d.getMonth() + 1}월 ${d.getDate()}일 ${WEEK[d.getDay()]}요일`;
    renderToday();
    renderCalendar();
    renderInbody();
    renderRecipes();
    renderSettings();
  }

  /* ------------------------------------------------------------------ toast */
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, 2200);
  }

  /* ------------------------------------------------------------------ sheet shell */
  function openSheet(type, data) {
    clearTimeout(diningAutoTimer);
    sheet = Object.assign({ type }, data || {});
    if (type === 'food') {
      sheet.custom = sheet.custom || { name: '', kcal: '', carb: '', protein: '', fat: '', sugar: '', sodium: '', fiber: '', calcium: '', iron: '', vitc: '' };
      sheet.q = sheet.q || '';
      sheet.step = sheet.step || 'list';
      sheet.tab = sheet.tab || 'search';
      sheet.portion = sheet.portion || 1;
    }
    renderSheet();
    $('#sheet-layer').hidden = false;
    document.body.style.overflow = 'hidden';
    const focusEl = $('#sheet-layer input:not([type=file]), #sheet-layer button');
    if (focusEl) setTimeout(() => { try { focusEl.focus({ preventScroll: true }); } catch (e) {} }, 60);
  }
  function closeSheet() {
    clearTimeout(diningAutoTimer);
    sheet = null;
    $('#sheet-layer').innerHTML = '';
    $('#sheet-layer').hidden = true;
    document.body.style.overflow = '';
  }
  function sheetHTML(head, body, foot) {
    return `<div class="sheet-scrim" data-act="sheet-close"></div>
      <div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(head)}">
        <div class="sheet-grip"></div>
        <div class="sheet-head"><h2>${esc(head)}</h2>
          <button class="close" type="button" data-act="sheet-close" aria-label="닫기">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>
          </button></div>
        <div class="sheet-body">${body}</div>
        ${foot ? `<div class="sheet-foot">${foot}</div>` : ''}
      </div>`;
  }
  function renderSheet() {
    const layer = $('#sheet-layer');
    if (!sheet) { layer.innerHTML = ''; layer.hidden = true; return; }
    let html = '';
    if (sheet.type === 'food') html = sheetFood();
    else if (sheet.type === 'inbody') html = sheetInbody();
    else if (sheet.type === 'weight') html = sheetWeight();
    else if (sheet.type === 'workout') html = sheetWorkout();
    else if (sheet.type === 'recipe') html = sheetRecipe();
    else if (sheet.type === 'dining') html = sheetDining();
    else if (sheet.type === 'mealimport') html = sheetMealImport();
    else if (sheet.type === 'mealpick') html = sheetMealPick();
    else if (sheet.type === 'pref') html = sheetPref();
    else if (sheet.type === 'confirm') html = sheetConfirm();
    layer.innerHTML = html;
    layer.hidden = false;
  }

  /* ---------------- food sheet ---------------- */
  function openFoodSheet(mealKey) {
    openSheet('food', {
      date: ui.date, meal: mealKey, tab: 'search', q: '',
      step: 'list', picked: null, portion: 1,
      custom: { name: '', kcal: '', carb: '', protein: '', fat: '', sugar: '', sodium: '', fiber: '', calcium: '', iron: '', vitc: '' },
      rec: null
    });
  }
  function foodResults(q) {
    const nq = norm(q);
    const scored = FOODS.map(f => {
      if (!nq) return { f, s: 0 };
      const name = norm(f.name);
      let s = -1;
      if (name === nq) s = 100;
      else if (name.startsWith(nq)) s = 80;
      else if (name.includes(nq)) s = 60;
      else if ((f.aliases || []).some(a => norm(a) === nq)) s = 55;
      else if ((f.aliases || []).some(a => norm(a).includes(nq))) s = 45;
      else if (norm(f.cat).includes(nq)) s = 20;
      return { f, s };
    }).filter(x => !nq || x.s > 0).sort((a, b) => b.s - a.s || a.f.name.length - b.f.name.length);
    return scored.slice(0, nq ? 30 : 18).map(x => x.f);
  }
  function foodRow(f) {
    const hit = findPrefHit(f);
    const cls = hit.dislikes.length ? ' is-avoid' : hit.likes.length ? ' is-liked' : '';
    return `<button class="fresult${cls}" type="button" data-act="food-pick" data-id="${f.id}">
      <span class="fi"><b>${esc(f.name)}</b><span>${esc(f.unit)} · 탄 ${f1(f.carb)}g 단 ${f1(f.protein)}g 지 ${f1(f.fat)}g</span></span>
      <span class="fk">${fK(f.kcal)}kcal</span>
      <span class="plus"><svg width="12" height="12" viewBox="0 0 24 24" fill="none"><path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></span>
    </button>`;
  }
  function sheetFood() {
    const s = sheet;
    const mealLabel = MEAL_LABEL[s.meal];
    if (s.step === 'portion' && s.picked) {
      const f = s.picked;
      const p = s.portion;
      const nut = {};
      NUTS.forEach(k => nut[k] = (Number(f[k]) || 0) * p);
      const presets = [0.5, 1, 1.5, 2];
      return sheetHTML(`${f.name} 양 정하기`,
        `<div class="card" style="margin:0">
          <div class="card-title">${esc(f.name)} <span class="tag">${esc(f.unit)}</span></div>
          <div class="nutri-grid" style="grid-template-columns:repeat(2,1fr)">
            <div class="kpi"><div class="k">칼로리</div><div class="v">${fK(nut.kcal)}<small>kcal</small></div></div>
            <div class="kpi"><div class="k">단백질</div><div class="v">${f1(nut.protein)}<small>g</small></div></div>
            <div class="kpi"><div class="k">탄수화물</div><div class="v">${f1(nut.carb)}<small>g</small></div></div>
            <div class="kpi"><div class="k">지방</div><div class="v">${f1(nut.fat)}<small>g</small></div></div>
          </div>
          <div class="added-preview">
            <span>당류 <b>${f1(nut.sugar)}g</b></span><span>나트륨 <b>${fK(nut.sodium)}mg</b></span>
            <span>식이섬유 <b>${f1(nut.fiber)}g</b></span><span>칼슘 <b>${fK(nut.calcium)}mg</b></span>
            <span>철분 <b>${f1(nut.iron)}mg</b></span><span>비타민C <b>${fK(nut.vitc)}mg</b></span>
          </div>
        </div>
        <div class="portion-row">
          <div class="stepper">
            <button type="button" data-act="portion-step" data-d="-1" aria-label="줄이기">−</button>
            <span class="v">${f1(p)}인분</span>
            <button type="button" data-act="portion-step" data-d="1" aria-label="늘리기">+</button>
          </div>
          <div class="quick">
            ${presets.map(x => `<button type="button" class="${Math.abs(p - x) < 0.001 ? 'is-on' : ''}" data-act="portion-set" data-p="${x}">${f1(x)}인분</button>`).join('')}
          </div>
        </div>
        <div class="portion-row" style="margin-top:10px">
          <label class="field" style="flex:1"><span class="lb">직접 배수 입력</span><input class="input" id="portion-custom" type="number" inputmode="decimal" min="0.1" max="10" step="0.1" value="${p}"></label>
        </div>
        <p class="sheet-note">${esc(f.unit)} 기준 영양값에 배수를 곱해 계산해요. ${mealLabel}에 기록됩니다.</p>`,
        `<div class="btn-row"><button class="btn" type="button" data-act="food-back">다시 고르기</button>
         <button class="btn btn--primary" type="button" data-act="food-add">${mealLabel}에 추가</button></div>`);
    }
    if (s.step === 'custom') {
      const c = s.custom;
      const field = (k, label, unit) => `<label class="field"><span class="lb">${label}${unit ? ` (${unit})` : ''}</span>
        <input class="input" type="number" inputmode="decimal" min="0" step="0.1" data-custom="${k}" value="${c[k]}" placeholder="0"></label>`;
      return sheetHTML('직접 입력',
        `<div class="field"><span class="lb">음식 이름</span><input class="input" id="custom-name" type="text" maxlength="40" placeholder="예: 어머니표 미역국" value="${esc(c.name)}"></div>
        <div class="nutri-grid">
          ${field('kcal', '칼로리', 'kcal')}${field('protein', '단백질', 'g')}
          ${field('carb', '탄수화물', 'g')}${field('fat', '지방', 'g')}
          ${field('sugar', '당류', 'g')}${field('sodium', '나트륨', 'mg')}
          ${field('fiber', '식이섬유', 'g')}${field('calcium', '칼슘', 'mg')}
          ${field('iron', '철분', 'mg')}${field('vitc', '비타민C', 'mg')}
        </div>
        <p class="sheet-note">칼로리와 단백질만 넣어도 기록할 수 있어요. 비워 두면 0으로 계산돼요.</p>`,
        `<div class="btn-row"><button class="btn" type="button" data-act="food-back">목록으로</button>
         <button class="btn btn--primary" type="button" data-act="custom-add">${MEAL_LABEL[s.meal]}에 추가</button></div>`);
    }
    if (s.step === 'recipe') {
      const list = S.recipes;
      return sheetHTML('내 레시피에서 담기',
        list.length ? `<div class="fresults">${list.map(r => `<button class="fresult" type="button" data-act="food-from-recipe" data-id="${r.id}">
            <span class="fi"><b>${esc(r.title)}</b><span>${(r.tags || []).slice(0, 3).join(' · ')}${r.kcal ? ` · ${fK(r.kcal)}kcal` : ''}</span></span>
            <span class="plus"><svg width="12" height="12" viewBox="0 0 24 24" fill="none"><path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></span>
          </button>`).join('')}</div>`
          : `<p class="empty"><b>저장한 레시피가 없어요</b>레시피 탭에서 먼저 만들어 주세요.</p>`,
        `<div class="btn-row"><button class="btn" type="button" data-act="food-back">목록으로</button>
          <button class="btn btn--soft" type="button" data-act="go-recipes">레시피 탭 열기</button></div>`);
    }
    const q = s.q;
    return sheetHTML(`${MEAL_LABEL[s.meal]}에 음식 추가`,
      `<div class="seg" role="tablist">
        <button type="button" role="tab" class="${s.tab === 'search' ? 'is-on' : ''}" data-act="food-tab" data-tab="search">음식 찾기</button>
        <button type="button" role="tab" class="${s.tab === 'custom' ? 'is-on' : ''}" data-act="food-tab" data-tab="custom">직접 입력</button>
        <button type="button" role="tab" class="${s.tab === 'recipe' ? 'is-on' : ''}" data-act="food-tab" data-tab="recipe">내 레시피</button>
      </div>
      ${s.tab === 'search' ? `
        <div class="search" style="margin:12px 0 0">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none"><circle cx="11" cy="11" r="6.4" stroke="currentColor" stroke-width="1.7"/><path d="m16 16 4 4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>
          <input id="food-q" type="search" placeholder="음식 이름·종류 검색 (예: 닭가슴살, 국)" value="${esc(q)}" autocomplete="off" aria-label="음식 검색">
        </div>
        <p class="sheet-note" style="margin-top:8px">${q ? `‘${esc(q)}’ 검색 결과` : '자주 먹는 순서로 보여드려요. 이름을 입력하면 좁혀집니다.'}</p>
        <div class="fresults" id="food-results">${foodResults(q).map(foodRow).join('') || '<p class="empty">검색 결과가 없어요. ‘직접 입력’으로 넣을 수 있어요.</p>'}</div>` : ''}
      ${s.tab === 'custom' ? `<div class="field" style="margin-top:12px"><span class="lb">음식 이름</span><input class="input" id="custom-name-inline" type="text" maxlength="40" placeholder="예: 어머니표 미역국"></div>
        <button class="btn btn--primary btn--block" type="button" data-act="food-tab" data-tab="custom-form" style="margin-top:10px">영양 정보 입력하기</button>` : ''}
      ${s.tab === 'recipe' ? `
        ${S.recipes.length ? `<div class="fresults">${S.recipes.map(r => `<button class="fresult" type="button" data-act="food-from-recipe" data-id="${r.id}">
            <span class="fi"><b>${esc(r.title)}</b><span>${(r.tags || []).slice(0, 3).join(' · ')}${r.kcal ? ` · ${fK(r.kcal)}kcal` : ''}</span></span>
            <span class="plus"><svg width="12" height="12" viewBox="0 0 24 24" fill="none"><path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></span>
          </button>`).join('')}</div>` : `<p class="empty" style="padding:22px 0"><b>저장한 레시피가 없어요</b>레시피 탭에서 만들어 두면 여기서 바로 담을 수 있어요.</p>`}` : ''}`);
  }

  /* ---------------- inbody sheet ---------------- */
  function openInbodySheet(edit) {
    const b = edit || {};
    openSheet('inbody', {
      editId: b.id || null,
      fatMode: b.fatPct != null || b.fatKg == null ? 'pct' : 'kg',
      date: b.date || todayISO(),
      weight: b.weightKg != null ? b.weightKg : '',
      muscle: b.muscleKg != null ? b.muscleKg : '',
      fat: b.fatPct != null ? b.fatPct : (b.fatKg != null ? b.fatKg : ''),
      bmr: b.bmr != null ? b.bmr : ''
    });
  }
  function sheetInbody() {
    const s = sheet;
    return sheetHTML(s.editId ? '인바디 기록 수정' : '인바디 기록 추가',
      `<div class="form-grid">
        <label class="field"><span class="lb">측정 날짜</span><input class="input" type="date" id="ib-date" value="${esc(s.date)}" max="${todayISO()}"></label>
        <div class="form-2">
          <label class="field"><span class="lb">체중</span><span class="unit-input"><input class="input" id="ib-weight" type="number" inputmode="decimal" step="0.1" min="20" max="250" placeholder="0.0" value="${s.weight}"><span class="unit">kg</span></span></label>
          <label class="field"><span class="lb">골격근량</span><span class="unit-input"><input class="input" id="ib-muscle" type="number" inputmode="decimal" step="0.1" min="5" max="80" placeholder="0.0" value="${s.muscle}"><span class="unit">kg</span></span></label>
        </div>
        <div class="field"><span class="lb">체지방</span>
          <div class="seg" style="max-width:230px">
            <button type="button" data-act="fat-mode" data-mode="pct" class="${s.fatMode === 'pct' ? 'is-on' : ''}">체지방률 %</button>
            <button type="button" data-act="fat-mode" data-mode="kg" class="${s.fatMode === 'kg' ? 'is-on' : ''}">체지방량 kg</button>
          </div>
          <span class="unit-input" style="margin-top:6px"><input class="input" id="ib-fat" type="number" inputmode="decimal" step="0.1" min="0" max="80" placeholder="${s.fatMode === 'pct' ? '예: 30' : '예: 18'}" value="${s.fat}"><span class="unit">${s.fatMode === 'pct' ? '%' : 'kg'}</span></span>
        </div>
        <label class="field"><span class="lb">기초대사량 (선택)</span>
          <span class="unit-input"><input class="input" id="ib-bmr" type="number" inputmode="numeric" step="1" min="700" max="4000" placeholder="비우면 자동 계산" value="${s.bmr}"><span class="unit">kcal</span></span>
          <span class="hint">제지방량 기준 Katch-McArdle 또는 Mifflin-St Jeor로 자동 추정해요.</span>
        </label>
      </div>
      <p class="sheet-note">체지방은 둘 중 하나만 넣어도 나머지를 계산해요. 기록하면 목표와 권장 식단이 바로 바뀝니다.</p>`,
      `<div class="btn-row"><button class="btn" type="button" data-act="sheet-close">취소</button>
        <button class="btn btn--primary" type="button" data-act="inbody-save">${s.editId ? '수정 저장' : '기록 저장'}</button></div>`);
  }

  /* ---------------- weight sheet ---------------- */
  function openWeightSheet() {
    const last = bodyLatest();
    openSheet('weight', {
      date: todayISO(),
      weight: last && last.weightKg ? last.weightKg : '',
      muscle: last && last.muscleKg ? last.muscleKg : ''
    });
  }
  function sheetWeight() {
    const s = sheet;
    return sheetHTML('오늘 체중·근력량 기록',
      `<div class="form-grid">
        <label class="field"><span class="lb">날짜</span><input class="input" type="date" id="w-date" value="${esc(s.date)}" max="${todayISO()}"></label>
        <div class="form-2">
          <label class="field"><span class="lb">체중</span><span class="unit-input"><input class="input" id="w-weight" type="number" inputmode="decimal" step="0.1" min="20" max="250" placeholder="0.0" value="${s.weight}"><span class="unit">kg</span></span></label>
          <label class="field"><span class="lb">골격근량 (선택)</span><span class="unit-input"><input class="input" id="w-muscle" type="number" inputmode="decimal" step="0.1" min="5" max="80" placeholder="0.0" value="${s.muscle}"><span class="unit">kg</span></span></label>
        </div>
      </div>
      <p class="sheet-note">인바디 없이 체중만 기록해도 목표 진행률과 추이가 쌓여요. 같은 날짜는 마지막 값으로 바뀝니다.</p>`,
      `<div class="btn-row"><button class="btn" type="button" data-act="sheet-close">취소</button>
        <button class="btn btn--primary" type="button" data-act="weight-save">기록 저장</button></div>`);
  }

  /* ---------------- workout sheet ---------------- */
  function openWorkoutSheet() {
    const p = WORKOUT_PRESETS[0];
    openSheet('workout', {
      date: ui.date, preset: 0, name: p.name, kind: p.kind, met: p.met,
      minutes: 30, intensity: 'normal'
    });
  }
  function readWorkoutForm() {
    if (!sheet || sheet.type !== 'workout') return;
    const n = $('#wk-name');
    if (n) sheet.name = n.value.trim();
    const m = $('#wk-minutes');
    if (m && String(m.value).trim() !== '') sheet.minutes = clamp(Math.round(Number(m.value) || 0), 0, 600);
  }
  function sheetWorkout() {
    const s = sheet;
    const kcal = estBurn(s.met, s.minutes, s.intensity);
    const dayLabel = ui.date === todayISO() ? '오늘' : mdLabel(ui.date);
    return sheetHTML('운동 기록',
      `<div class="chips inset" style="flex-wrap:wrap;overflow:visible">
        ${WORKOUT_PRESETS.map((p, i) => `<button class="chip ${s.preset === i ? 'is-on' : ''}" type="button" data-act="wk-preset" data-i="${i}">${esc(p.name)}</button>`).join('')}
      </div>
      <label class="field" style="margin-top:13px"><span class="lb">운동 이름</span>
        <input class="input" id="wk-name" type="text" maxlength="30" value="${esc(s.name)}" placeholder="예: 동네 한 바퀴 걷기"></label>
      <div class="field" style="margin-top:12px"><span class="lb">운동 시간</span>
        <div class="portion-row">
          <div class="stepper">
            <button type="button" data-act="wk-min" data-d="-5" aria-label="5분 줄이기">−</button>
            <span class="v">${s.minutes}분</span>
            <button type="button" data-act="wk-min" data-d="5" aria-label="5분 늘리기">+</button>
          </div>
          <div class="quick">${[10, 20, 30, 45, 60].map(m => `<button type="button" class="${s.minutes === m ? 'is-on' : ''}" data-act="wk-min-set" data-m="${m}">${m}분</button>`).join('')}</div>
        </div>
        <label class="field" style="margin-top:10px"><span class="lb">직접 입력 (분)</span>
          <input class="input" id="wk-minutes" type="number" inputmode="numeric" min="1" max="600" step="5" value="${s.minutes}"></label>
      </div>
      <div class="field" style="margin-top:12px"><span class="lb">강도</span>
        <div class="seg" style="max-width:270px">
          ${Object.keys(INTENSITY).map(k => `<button type="button" data-act="wk-intensity" data-i="${k}" class="${s.intensity === k ? 'is-on' : ''}">${INTENSITY[k].label}</button>`).join('')}
        </div>
      </div>
      <div class="added-preview" style="margin-top:14px">
        <span>종류 <b>${KIND_LABEL[s.kind] || '유산소'}</b></span>
        <span>예상 소모 <b>${fK(kcal)}kcal</b></span>
        <span>${esc(dayLabel)} 기록</span>
      </div>
      <p class="sheet-note">소모 칼로리는 운동별 METs로 계산한 추정치예요(${esc(burnWeightNote())}). 실제 소모량은 컨디션·기온에 따라 달라져요.</p>`,
      `<div class="btn-row"><button class="btn" type="button" data-act="sheet-close">취소</button>
        <button class="btn btn--primary" type="button" data-act="workout-save">기록 저장</button></div>`);
  }

  /* ---------------- recipe sheet ---------------- */
  function openRecipeSheet(edit) {
    const r = edit || {};
    openSheet('recipe', {
      editId: r.id || null,
      title: r.title || '',
      tags: Array.isArray(r.tags) ? r.tags.slice() : [],
      ingredients: r.ingredients || '',
      steps: r.steps || '',
      kcal: r.kcal != null ? r.kcal : '',
      protein: r.protein != null ? r.protein : '',
      carb: r.carb != null ? r.carb : '',
      fat: r.fat != null ? r.fat : '',
      sugar: r.sugar != null ? r.sugar : '',
      sodium: r.sodium != null ? r.sodium : '',
      fiber: r.fiber != null ? r.fiber : ''
    });
  }
  function sheetRecipe() {
    const s = sheet;
    return sheetHTML(s.editId ? '레시피 수정' : '새 레시피',
      `<label class="field"><span class="lb">레시피 이름</span>
        <input class="input" id="rc-title" type="text" maxlength="60" placeholder="예: 닭가슴살 두부 스테이크" value="${esc(s.title)}"></label>
      <div class="field" style="margin-top:12px"><span class="lb">카테고리 태그</span>
        <div class="chips inset" id="rc-tags" style="flex-wrap:wrap;overflow:visible">
          ${RECIPE_TAGS.map(t => `<button class="chip ${s.tags.includes(t) ? 'is-on' : ''}" type="button" data-act="recipe-tag-toggle" data-tag="${t}">${t}</button>`).join('')}
        </div>
      </div>
      <label class="field" style="margin-top:12px"><span class="lb">재료</span>
        <textarea class="textarea" id="rc-ing" maxlength="600" placeholder="닭가슴살 150g, 두부 1/4모, 올리브오일 1작은술">${esc(s.ingredients)}</textarea>
        <span class="hint">한 줄에 하나씩 적어도 좋아요.</span></label>
      <label class="field" style="margin-top:12px"><span class="lb">만드는 법 / 메모</span>
        <textarea class="textarea" id="rc-steps" maxlength="1200" placeholder="1. 닭가슴살을 두드려 밑간한다…">${esc(s.steps)}</textarea></label>
      <div class="field" style="margin-top:14px"><span class="lb">영양성분 (1인분, 선택)</span>
        <div class="nutri-grid">
          <label class="field"><span class="lb">칼로리 (kcal)</span><input class="input" id="rc-kcal" type="number" min="0" step="1" inputmode="numeric" value="${s.kcal}" placeholder="—"></label>
          <label class="field"><span class="lb">단백질 (g)</span><input class="input" id="rc-prot" type="number" min="0" step="0.1" inputmode="decimal" value="${s.protein}" placeholder="—"></label>
          <label class="field"><span class="lb">탄수화물 (g)</span><input class="input" id="rc-carb" type="number" min="0" step="0.1" inputmode="decimal" value="${s.carb}" placeholder="—"></label>
          <label class="field"><span class="lb">지방 (g)</span><input class="input" id="rc-fat" type="number" min="0" step="0.1" inputmode="decimal" value="${s.fat}" placeholder="—"></label>
          <label class="field"><span class="lb">당류 (g)</span><input class="input" id="rc-sugar" type="number" min="0" step="0.1" inputmode="decimal" value="${s.sugar}" placeholder="—"></label>
          <label class="field"><span class="lb">나트륨 (mg)</span><input class="input" id="rc-sodium" type="number" min="0" step="1" inputmode="numeric" value="${s.sodium}" placeholder="—"></label>
          <label class="field"><span class="lb">식이섬유 (g)</span><input class="input" id="rc-fiber" type="number" min="0" step="0.1" inputmode="decimal" value="${s.fiber}" placeholder="—"></label>
        </div>
        <span class="hint">비워 두면 기록 시 0으로 계산돼요. 식이섬유까지 넣으면 하루·주간 피드백에 함께 반영돼요.</span>
      </div>`,
      `<div class="btn-row"><button class="btn" type="button" data-act="sheet-close">취소</button>
        <button class="btn btn--primary" type="button" data-act="recipe-save">저장</button></div>`);
  }

  /* ---------------- dining-out menu sheet ---------------- */
  function openDiningSheet(edit) {
    const m = edit || {};
    openSheet('dining', {
      editId: m.id || null,
      name: m.name || '',
      brand: m.brand || '',
      category: m.category || '샐러드',
      vegan: !!m.vegan,
      kcal: m.kcal != null ? m.kcal : '',
      protein: m.protein != null ? m.protein : '',
      carb: m.carb != null ? m.carb : '',
      fat: m.fat != null ? m.fat : '',
      sugar: m.sugar != null ? m.sugar : '',
      sodium: m.sodium != null ? m.sodium : '',
      fiber: m.fiber != null ? m.fiber : '',
      tip: m.tip || '',
      photo: m.photo || null,
      importNotice: false,
      matchName: null, matchUnit: '', matchTried: false, autoFill: {}
    });
  }
  function sheetDining() {
    const s = sheet;
    const matchNote = s.matchName
      ? `<div class="match-note" id="dm-match-note">‘${esc(s.matchName)}’${s.matchUnit ? ` ${esc(s.matchUnit)}` : ''} 기준으로 채웠어요. 실제 음식과 다르면 고쳐 주세요.</div>`
      : `<div class="match-note is-miss" id="dm-match-note"${s.matchTried ? '' : ' hidden'}>비슷한 메뉴를 찾지 못했어요. 대략만 넣어도 돼요.</div>`;
    return sheetHTML(s.editId ? '외식 메뉴 수정' : '새 외식 메뉴',
      `${s.importNotice ? `<div class="import-notice"><svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="M12 3.6 4.6 7v5.2c0 4.4 3.1 7.9 7.4 8.9 4.3-1 7.4-4.5 7.4-8.9V7L12 3.6Z" stroke="currentColor" stroke-width="1.6"/><path d="m8.8 12.2 2.2 2.2 4.2-4.4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>
        사진 분석 결과를 채워 뒀어요. 확인 후 저장을 누르세요</div>` : ''}
      <label class="field"><span class="lb">메뉴명</span>
        <input class="input" id="dm-name" type="text" maxlength="60" placeholder="예: 닭가슴살 포케" value="${esc(s.name)}" autocomplete="off"></label>
      <div class="field" style="margin-top:12px"><span class="lb">음식 사진 (선택)</span>
        <input class="sr-only" id="dm-photo-input" type="file" accept="image/*" aria-label="음식 사진 선택">
        ${s.photo
          ? `<div class="photo-pick has-photo"><img src="${esc(s.photo)}" alt="음식 사진 미리보기">
              <div class="photo-acts">
                <button class="btn btn--sm" type="button" data-act="dining-photo-pick">사진 바꾸기</button>
                <button class="btn btn--sm btn--danger" type="button" data-act="dining-photo-remove">지우기</button>
              </div></div>`
          : `<button class="photo-pick" type="button" data-act="dining-photo-pick">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none"><rect x="3.4" y="5.4" width="17.2" height="13.2" rx="3" stroke="currentColor" stroke-width="1.6"/><circle cx="9" cy="10.4" r="1.6" stroke="currentColor" stroke-width="1.5"/><path d="m4.6 16.6 4.3-3.6 3.1 2.5 2.9-2.3 4.5 3.9" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>사진 추가
              <span>메뉴판이나 접시 사진을 넣어 두면 목록에서 한눈에 보여요</span>
            </button>`}
      </div>
      <label class="field" style="margin-top:11px"><span class="lb">식당 · 브랜드 (선택)</span>
        <input class="input" id="dm-brand" type="text" maxlength="40" placeholder="예: 포케올데이" value="${esc(s.brand)}"></label>
      <div class="field" style="margin-top:12px"><span class="lb">카테고리</span>
        <div class="chips inset" id="dm-cats" style="flex-wrap:wrap;overflow:visible">
          ${DINING_CATEGORIES.map(c => `<button class="chip ${s.category === c ? 'is-on' : ''}" type="button" data-act="dining-cat" data-cat="${esc(c)}">${esc(c)}</button>`).join('')}
        </div>
      </div>
      <label class="check-row"><input type="checkbox" id="dm-vegan" ${s.vegan ? 'checked' : ''}>
        <span>비건 메뉴예요<span class="sub">고기·생선·달걀·유제품 없이 주문할 수 있어요</span></span></label>
      <div class="field" style="margin-top:14px">
        <div class="nutri-head"><span class="lb">영양성분 (1인분, 선택)</span>
          <button class="btn btn--sm btn--soft" type="button" data-act="dining-autofill">성분 자동 채우기</button></div>
        <div class="nutri-grid">
          <label class="field"><span class="lb">칼로리 (kcal)</span><input class="input" id="dm-kcal" type="number" min="0" step="1" inputmode="numeric" value="${s.kcal}" placeholder="—"></label>
          <label class="field"><span class="lb">단백질 (g)</span><input class="input" id="dm-prot" type="number" min="0" step="0.1" inputmode="decimal" value="${s.protein}" placeholder="—"></label>
          <label class="field"><span class="lb">탄수화물 (g)</span><input class="input" id="dm-carb" type="number" min="0" step="0.1" inputmode="decimal" value="${s.carb}" placeholder="—"></label>
          <label class="field"><span class="lb">지방 (g)</span><input class="input" id="dm-fat" type="number" min="0" step="0.1" inputmode="decimal" value="${s.fat}" placeholder="—"></label>
          <label class="field"><span class="lb">당류 (g)</span><input class="input" id="dm-sugar" type="number" min="0" step="0.1" inputmode="decimal" value="${s.sugar}" placeholder="—"></label>
          <label class="field"><span class="lb">나트륨 (mg)</span><input class="input" id="dm-sodium" type="number" min="0" step="1" inputmode="numeric" value="${s.sodium}" placeholder="—"></label>
          <label class="field"><span class="lb">식이섬유 (g)</span><input class="input" id="dm-fiber" type="number" min="0" step="0.1" inputmode="decimal" value="${s.fiber}" placeholder="—"></label>
        </div>
        ${matchNote}
        <span class="hint">메뉴명을 적으면 비슷한 음식의 1인분 영양값으로 채워 드려요. 모르면 대략만 넣어도 됩니다.</span>
      </div>
      <label class="field" style="margin-top:13px"><span class="lb">메모 · 주문 팁 (선택)</span>
        <textarea class="textarea" id="dm-tip" maxlength="300" placeholder="예: 소스는 반만, 현미밥으로 변경">${esc(s.tip)}</textarea></label>
      <p class="sheet-note">저장한 메뉴는 ‘오늘 식단에 추가’로 아침·점심·저녁·간식 어디에든 담을 수 있어요.</p>`,
      `<div class="btn-row"><button class="btn" type="button" data-act="sheet-close">취소</button>
        <button class="btn btn--primary" type="button" data-act="dining-save">저장</button></div>`);
  }

  /* ---------------- meal import (사진 분석 결과 → 오늘 끼니) ---------------- */
  function sheetMealImport() {
    const s = sheet;
    const nut = s.nut || {};
    const slot = s.meal || 'lunch';
    const main = [
      nut.kcal != null ? `${fK(nut.kcal)}kcal` : '',
      nut.protein != null ? `단백질 ${f1(nut.protein)}g` : '',
      nut.carb != null ? `탄수화물 ${f1(nut.carb)}g` : '',
      nut.fat != null ? `지방 ${f1(nut.fat)}g` : ''
    ].filter(Boolean).join(' · ');
    const extra = [
      nut.sugar != null ? `<span>당류 <b>${f1(nut.sugar)}g</b></span>` : '',
      nut.sodium != null ? `<span>나트륨 <b>${fK(nut.sodium)}mg</b></span>` : '',
      nut.fiber != null ? `<span>식이섬유 <b>${f1(nut.fiber)}g</b></span>` : ''
    ].filter(Boolean).join('');
    return sheetHTML('사진 속 한 끼 기록하기',
      `<div class="import-notice"><svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="M12 3.6 4.6 7v5.2c0 4.4 3.1 7.9 7.4 8.9 4.3-1 7.4-4.5 7.4-8.9V7L12 3.6Z" stroke="currentColor" stroke-width="1.6"/><path d="m8.8 12.2 2.2 2.2 4.2-4.4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>
        사진 분석 결과예요. 끼니만 고르면 바로 기록돼요.</div>
      <div class="card" style="margin:0">
        <div class="card-title">${esc(s.name)}</div>
        <p style="margin-top:6px;font-size:12.5px;font-weight:600;color:var(--ink-soft)">${main || '영양성분이 없어 0kcal로 기록돼요'}</p>
        ${extra ? `<div class="added-preview">${extra}</div>` : ''}
      </div>
      <div class="field" style="margin-top:14px"><span class="lb">어느 끼니에 기록할까요?</span>
        <div class="chips inset" id="mealimport-slots" style="flex-wrap:wrap;overflow:visible;margin-top:6px">
          ${MEALS.map(m => `<button class="chip ${slot === m.key ? 'is-on' : ''}" type="button" data-act="mealimport-slot" data-meal="${m.key}">${m.label}</button>`).join('')}
        </div>
      </div>
      <p class="sheet-note">오늘(${mdWeek(todayISO())}) 기록에 담깁니다. 숫자가 실제와 다르면 ‘직접 입력으로 고치기’에서 바꿀 수 있어요.</p>`,
      `<div class="btn-row"><button class="btn" type="button" data-act="mealimport-edit">직접 입력으로 고치기</button>
        <button class="btn btn--primary" type="button" data-act="mealimport-save">${MEAL_LABEL[slot]}에 기록</button></div>`);
  }
  function saveMealImport() {
    if (!sheet || sheet.type !== 'mealimport') return;
    const name = String(sheet.name || '').trim();
    if (!name) { toast('음식 이름이 없어 기록하지 못했어요'); return; }
    const nut = {};
    NUTS.forEach(k => nut[k] = Number(sheet.nut && sheet.nut[k]) || 0);
    const mealKey = MEAL_LABEL[sheet.meal] ? sheet.meal : guessSlot();
    const label = MEAL_LABEL[mealKey];
    addItems(todayISO(), mealKey, [makeItem(name, 1, nut)]);
    ui.date = todayISO();
    closeSheet();
    applyView('today');
    toast(`${name}${josa(name, '을', '를')} ${label}에 기록했어요`);
  }

  /* ---------------- meal pick ---------------- */
  function mealPickEntry() {
    if (!sheet) return null;
    const list = sheet.itemKind === 'dining' ? S.eatingOutMenus : S.recipes;
    return list.find(x => x.id === sheet.itemId) || null;
  }
  function openMealPick(itemId, kind) {
    const list = kind === 'dining' ? S.eatingOutMenus : S.recipes;
    if (!list.find(x => x.id === itemId)) return;
    openSheet('mealpick', { itemId, itemKind: kind || 'recipe' });
  }
  function sheetMealPick() {
    const r = mealPickEntry();
    const title = r ? (r.name || r.title || '') : '';
    const sub = r && r.brand ? ` · ${r.brand}` : '';
    return sheetHTML('어느 끼니에 담을까요?',
      `<div class="fresults">
        ${MEALS.map(m => `<button class="fresult" type="button" data-act="meal-pick" data-meal="${m.key}">
          <span class="fi"><b>${m.label}</b><span>${esc(title)}${esc(sub)}</span></span>
          <span class="plus"><svg width="12" height="12" viewBox="0 0 24 24" fill="none"><path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></span>
        </button>`).join('')}
      </div>
      <p class="sheet-note">${r && Number(r.kcal) ? `${fK(r.kcal)}kcal · 단백질 ${f1(r.protein || 0)}g · 식이섬유 ${f1(r.fiber || 0)}g` : '영양성분이 없으면 0kcal로 기록돼요.'} · 오늘(${mdWeek(todayISO())}) 식단에 추가됩니다.</p>`,
      `<button class="btn btn--block" type="button" data-act="sheet-close">취소</button>`);
  }

  /* ---------------- pref sheet ---------------- */
  function openPrefSheet(kind, entry) {
    openSheet('pref', { kind, id: entry ? entry.id : null, name: entry ? entry.name : '', note: entry ? entry.note || '' : '' });
  }
  function sheetPref() {
    const s = sheet;
    const label = s.kind === 'likes' ? '선호 음식' : '기피 음식';
    return sheetHTML(s.id ? `${label} 수정` : `${label} 추가`,
      `<label class="field"><span class="lb">음식 이름</span>
        <input class="input" id="pf-name" type="text" maxlength="40" value="${esc(s.name)}" placeholder="예: 오이"></label>
      <label class="field" style="margin-top:11px"><span class="lb">메모 (선택)</span>
        <input class="input" id="pf-note" type="text" maxlength="80" value="${esc(s.note)}" placeholder="예: 샐러드에 들어간 건 괜찮음"></label>
      <p class="sheet-note">${s.kind === 'likes' ? '추천에서 이 음식이 들어간 구성을 먼저 보여드려요.' : '추천에서 이 음식이 들어간 구성을 빼드려요. 이름 일부만 적어도 돼요.'}</p>`,
      `<div class="btn-row"><button class="btn" type="button" data-act="sheet-close">취소</button>
        <button class="btn btn--primary" type="button" data-act="pref-save" data-kind="${s.kind}">저장</button></div>`);
  }

  /* ---------------- confirm ---------------- */
  function openConfirm(opts) {
    openSheet('confirm', opts);
  }
  function sheetConfirm() {
    return sheetHTML(sheet.title || '확인',
      `<p style="font-size:13.5px;line-height:1.7;color:var(--ink-soft);padding:2px 0 4px">${sheet.message || ''}</p>
       ${sheet.detail ? `<p class="sheet-note">${sheet.detail}</p>` : ''}`,
      `<div class="btn-row"><button class="btn" type="button" data-act="sheet-close">취소</button>
        <button class="btn ${sheet.danger ? 'btn--danger' : 'btn--primary'}" type="button" data-act="confirm-ok" id="confirm-ok">${esc(sheet.okLabel || '확인')}</button></div>`);
  }

  /* ------------------------------------------------------------------ actions */
  function addItems(date, mealKey, rows) {
    const log = getLog(date, true);
    rows.forEach(r => log.meals[mealKey].push(r));
    save();
  }
  function makeItem(name, portion, n, extra) {
    const nut = {};
    NUTS.forEach(k => nut[k] = r1(Number(n[k]) || 0));
    return Object.assign({ id: uid(), name, portion: r1(portion), unit: '1인분', n: nut, createdAt: new Date().toISOString() }, extra || {});
  }
  function logFood(food, portion) {
    const nut = {};
    NUTS.forEach(k => nut[k] = (Number(food[k]) || 0) * portion);
    const item = makeItem(food.name, portion, nut, { foodId: food.id });
    addItems(sheet.date, sheet.meal, [item]);
    const mealLabel = MEAL_LABEL[sheet.meal];
    const avoid = findPrefHit(food).dislikes.length > 0;
    closeSheet();
    toast(avoid
      ? `${food.name}은(는) 기피 음식으로 적어 둔 항목이에요. ${mealLabel}에 기록했어요`
      : `${food.name} ${f1(portion)}인분을 ${mealLabel}에 기록했어요`);
    renderAll();
  }

  function handleAction(act, el) {
    const d = el.dataset;
    switch (act) {
      case 'view': applyView(d.view); break;
      case 'day-prev': ui.date = addDays(ui.date, -1); renderToday(); break;
      case 'day-next': ui.date = addDays(ui.date, 1); renderToday(); break;
      case 'day-today': ui.date = todayISO(); renderToday(); break;
      case 'meal-toggle': ui.closedMeals[d.meal] = !ui.closedMeals[d.meal]; renderToday(); break;
      case 'add-food': openFoodSheet(d.meal); break;
      case 'add-recipe': openSheet('food', { date: ui.date, meal: d.meal, tab: 'recipe', q: '', step: 'list', picked: null, portion: 1 }); break;
      case 'item-del': {
        const log = getLog(ui.date);
        if (!log) break;
        log.meals[d.meal] = (log.meals[d.meal] || []).filter(x => x.id !== d.id);
        save(); renderToday(); renderCalendar(); toast('기록에서 지웠어요');
        break;
      }
      case 'open-weight': openWeightSheet(); break;
      case 'open-workout': openWorkoutSheet(); break;
      case 'wk-preset': {
        readWorkoutForm();
        const p = WORKOUT_PRESETS[Number(d.i)];
        if (p) { sheet.preset = Number(d.i); sheet.name = p.name; sheet.kind = p.kind; sheet.met = p.met; }
        renderSheet();
        break;
      }
      case 'wk-min': {
        readWorkoutForm();
        sheet.minutes = clamp(Math.round(Number(sheet.minutes) || 0) + Number(d.d), 5, 600);
        renderSheet();
        break;
      }
      case 'wk-min-set': {
        readWorkoutForm();
        sheet.minutes = Number(d.m) || 30;
        renderSheet();
        break;
      }
      case 'wk-intensity': {
        readWorkoutForm();
        sheet.intensity = d.i;
        renderSheet();
        break;
      }
      case 'workout-save': saveWorkout(); break;
      case 'workout-del': {
        const w = workoutList(ui.date).filter(x => x.id === d.id)[0];
        openConfirm({
          title: '운동 기록 삭제', danger: true, okLabel: '삭제',
          message: w ? `${esc(w.name)} ${w.minutes}분 기록을 지울까요?` : '이 운동 기록을 지울까요?',
          onOk: () => {
            S.workouts[ui.date] = workoutList(ui.date).filter(x => x.id !== d.id);
            save(); renderAll(); toast('운동 기록을 지웠어요');
          }
        });
        break;
      }
      case 'open-inbody': openInbodySheet(null); break;
      case 'inbody-edit': {
        const rec = S.inbody.find(x => x.id === d.id);
        if (rec) openInbodySheet(rec);
        break;
      }
      case 'inbody-del': {
        const item = S.inbody.find(x => x.id === d.id);
        openConfirm({
          title: '측정 기록 삭제', danger: true, okLabel: '삭제',
          message: item ? `${mdWeek(item.date)} 측정 기록(체중 ${f1(item.weightKg)}kg)을 지울까요?` : '이 측정 기록을 지울까요?',
          detail: '같은 날 체중 기록도 함께 지워집니다.', onOk: () => {
            S.inbody = S.inbody.filter(x => x.id !== d.id);
            if (item) S.weights = S.weights.filter(w => !(w.date === item.date && Math.abs(w.weightKg - item.weightKg) < 0.001));
            save(); renderAll(); toast('측정 기록을 지웠어요');
          }
        });
        break;
      }
      case 'fat-mode': {
        const v = $('#ib-fat').value;
        sheet.fatMode = d.mode;
        renderSheet();
        const inp = $('#ib-fat'); if (inp) { inp.value = v; }
        break;
      }
      case 'inbody-save': saveInbody(); break;
      case 'weight-save': saveWeight(); break;
      case 'rec-log': {
        const rec = buildRecommendations(ui.date);
        const c = rec.chosen[d.style];
        if (!c) { toast('추천을 찾지 못했어요'); break; }
        const key = SLOT_KEY[rec.next.slot] || 'snack';
        const targetDate = rec.next.tomorrow ? addDays(ui.date, 1) : ui.date;
        const rows = c.plate.items.map(it => {
          const f = FOOD.get(it.id);
          const nut = {};
          NUTS.forEach(k => nut[k] = (Number(f[k]) || 0) * it.p);
          return makeItem(f.name, it.p, nut, { foodId: f.id });
        });
        addItems(targetDate, key, rows);
        ui.recSwap = { protein: 0, balance: 0, light: 0 };
        renderAll();
        toast(`${c.plate.name}${josa(c.plate.name, '을', '를')} ${rec.next.tomorrow ? '내일 ' : ''}${MEAL_LABEL[key]}에 기록했어요`);
        break;
      }
      case 'rec-mode': {
        ui.recVegan = d.mode === 'vegan';
        ui.recSwap = { protein: 0, balance: 0, light: 0 };
        renderRecommendations();
        toast(ui.recVegan ? '비건 구성만 골라 보여드릴게요' : '전체 추천으로 돌아왔어요');
        break;
      }
      case 'vegan-default': {
        S.settings.veganDefault = !S.settings.veganDefault;
        ui.recVegan = !!S.settings.veganDefault;
        save();
        renderSettings();
        renderRecommendations();
        toast(S.settings.veganDefault ? '기본 비건 추천 모드를 켰어요' : '기본 비건 추천 모드를 껐어요');
        break;
      }
      case 'rec-swap': {
        ui.recSwap[d.style] = (ui.recSwap[d.style] || 0) + 1;
        renderRecommendations();
        break;
      }
      case 'rec-save': {
        const rec = buildRecommendations(ui.date);
        const c = rec.chosen[d.style];
        if (!c) break;
        const tags = [rec.next.slot === '아침' ? '아침' : rec.next.slot, d.style === 'protein' ? '고단백' : d.style === 'light' ? '저염' : '간편식'];
        const n = c.n;
        S.recipes.unshift({
          id: uid(), title: c.plate.name, tags: Array.from(new Set(tags)),
          ingredients: c.plate.items.map(it => { const f = FOOD.get(it.id); return `${f.name} ${f1(it.p)}인분`; }).join(', '),
          steps: c.plate.tip || '', kcal: Math.round(n.kcal), protein: r1(n.protein), carb: r1(n.carb), fat: r1(n.fat),
          sugar: r1(n.sugar), sodium: Math.round(n.sodium), fiber: r1(n.fiber),
          createdAt: new Date().toISOString()
        });
        save(); renderRecipes(); toast('레시피에 저장했어요');
        break;
      }
      case 'plan-tab': ui.pattern = d.pattern; renderPlan(); break;
      case 'plan-add': {
        const p = PATTERNS.find(x => x.id === d.pattern);
        const m = p && p.meals.find(x => x.slot === d.slot);
        if (!m) break;
        const key = SLOT_KEY[d.slot] || 'snack';
        const rows = m.items.map(it => {
          const f = FOOD.get(it.id);
          const nut = {};
          NUTS.forEach(k => nut[k] = (Number(f[k]) || 0) * it.p);
          return makeItem(f.name, it.p, nut, { foodId: f.id });
        });
        addItems(ui.date, key, rows);
        renderAll();
        toast(`${d.slot} 식단을 기록했어요`);
        break;
      }
      case 'week-prev': shiftWeek(-7); break;
      case 'week-next': shiftWeek(7); break;
      case 'week-now': {
        ui.calSel = todayISO();
        const d = parseISO(ui.calSel);
        ui.calMonth = new Date(d.getFullYear(), d.getMonth(), 1);
        renderCalendar();
        break;
      }
      case 'cal-prev': ui.calMonth = new Date(ui.calMonth.getFullYear(), ui.calMonth.getMonth() - 1, 1); renderCalendar(); break;
      case 'cal-next': ui.calMonth = new Date(ui.calMonth.getFullYear(), ui.calMonth.getMonth() + 1, 1); renderCalendar(); break;
      case 'cal-select': {
        ui.calSel = d.date;
        const dt = parseISO(d.date);
        if (dt.getMonth() !== ui.calMonth.getMonth()) ui.calMonth = new Date(dt.getFullYear(), dt.getMonth(), 1);
        renderCalendar(); break;
      }
      case 'go-day': ui.date = d.date; applyView('today'); break;
      case 'recipe-tag': ui.recipeTag = d.tag; renderRecipeList(); break;
      case 'recipe-tab': ui.recipeTab = d.tab === 'dining' ? 'dining' : 'mine'; renderRecipes(); break;
      case 'dining-filter': ui.diningCat = d.cat; renderRecipes(); break;
      case 'dining-vegan-filter': ui.diningVegan = !ui.diningVegan; renderRecipes(); break;
      case 'dining-new': openDiningSheet(null); break;
      case 'dining-edit': { const m = S.eatingOutMenus.find(x => x.id === d.id); if (m) openDiningSheet(m); break; }
      case 'dining-cat': {
        readDiningForm();
        sheet.category = d.cat;
        renderSheet();
        break;
      }
      case 'dining-save': saveDining(); break;
      case 'dining-autofill': readDiningForm(); applyDiningAutoFill(true); break;
      case 'dining-photo-pick': { const pf = $('#dm-photo-input'); if (pf) pf.click(); break; }
      case 'dining-photo-remove':
        readDiningForm();
        sheet.photo = null;
        renderSheet();
        toast('사진을 지웠어요');
        break;
      case 'mealimport-slot': sheet.meal = d.meal; renderSheet(); break;
      case 'mealimport-save': saveMealImport(); break;
      case 'mealimport-edit': {
        const s = sheet;
        const custom = { name: s.name || '', kcal: '', carb: '', protein: '', fat: '', sugar: '', sodium: '', fiber: '', calcium: '', iron: '', vitc: '' };
        Object.keys(custom).forEach(k => {
          if (k !== 'name' && s.nut && s.nut[k] != null) custom[k] = String(s.nut[k]);
        });
        openSheet('food', { date: todayISO(), meal: s.meal || guessSlot(), tab: 'custom', step: 'custom', q: '', picked: null, portion: 1, custom });
        break;
      }
      case 'dining-add': openMealPick(d.id, 'dining'); break;
      case 'dining-del': {
        const m = S.eatingOutMenus.find(x => x.id === d.id);
        openConfirm({
          title: '외식 메뉴 삭제', danger: true, okLabel: '삭제',
          message: `‘${esc(m ? m.name : '')}’ 메뉴를 지울까요?`,
          onOk: () => {
            S.eatingOutMenus = S.eatingOutMenus.filter(x => x.id !== d.id);
            save(); renderRecipes(); toast('외식 메뉴를 지웠어요');
          }
        });
        break;
      }
      case 'recipe-toggle': ui.expandedRecipe = ui.expandedRecipe === d.id ? null : d.id; renderRecipeList(); break;
      case 'recipe-new': openRecipeSheet(null); break;
      case 'recipe-edit': { const r = S.recipes.find(x => x.id === d.id); if (r) openRecipeSheet(r); break; }
      case 'recipe-del': {
        const r = S.recipes.find(x => x.id === d.id);
        openConfirm({
          title: '레시피 삭제', danger: true, okLabel: '삭제',
          message: `‘${esc(r ? r.title : '')}’ 레시피를 지울까요?`,
          onOk: () => {
            S.recipes = S.recipes.filter(x => x.id !== d.id);
            if (ui.expandedRecipe === d.id) ui.expandedRecipe = null;
            save(); renderRecipes(); toast('레시피를 지웠어요');
          }
        });
        break;
      }
      case 'recipe-add': openMealPick(d.id, 'recipe'); break;
      case 'meal-pick': {
        const r = mealPickEntry();
        if (!r) { closeSheet(); break; }
        const isDining = sheet.itemKind === 'dining';
        const title = r.name || r.title || '';
        const nut = nutFromEntry(r);
        addItems(todayISO(), d.meal, [makeItem(title, 1, nut, isDining ? { diningId: r.id } : { recipeId: r.id })]);
        closeSheet(); renderAll();
        toast(`‘${title}’${josa(title, '을', '를')} ${MEAL_LABEL[d.meal]}에 담았어요`);
        break;
      }
      case 'pref-add': {
        const nameEl = document.querySelector(`[data-pref-name="${d.kind}"]`);
        const noteEl = document.querySelector(`[data-pref-note="${d.kind}"]`);
        const name = (nameEl.value || '').trim();
        if (!name) { toast('음식 이름을 적어 주세요'); nameEl.focus(); break; }
        S.prefs[d.kind].push({ id: uid(), name, note: (noteEl.value || '').trim() });
        save(); renderSettings(); renderToday();
        toast(d.kind === 'likes' ? '선호 음식에 추가했어요' : '기피 음식에 추가했어요');
        break;
      }
      case 'pref-edit': {
        const e = S.prefs[d.kind].find(x => x.id === d.id);
        if (e) openPrefSheet(d.kind, e);
        break;
      }
      case 'pref-del': {
        S.prefs[d.kind] = S.prefs[d.kind].filter(x => x.id !== d.id);
        save(); renderSettings(); renderToday(); toast('메모에서 지웠어요');
        break;
      }
      case 'pref-save': {
        const name = ($('#pf-name').value || '').trim();
        const note = ($('#pf-note').value || '').trim();
        if (!name) { toast('음식 이름을 적어 주세요'); $('#pf-name').focus(); break; }
        const kind = d.kind;
        if (sheet.id) {
          const e = S.prefs[kind].find(x => x.id === sheet.id);
          if (e) { e.name = name; e.note = note; }
        } else {
          S.prefs[kind].push({ id: uid(), name, note });
        }
        save(); closeSheet(); renderSettings(); renderToday();
        toast('저장했어요');
        break;
      }
      case 'export': doExport(); break;
      case 'import': $('#import-file').click(); break;
      case 'sample': {
        if (S.settings.sample) {
          openConfirm({
            title: '샘플 데이터 종료', okLabel: '종료', message: '샘플 기록을 지우고 빈 상태로 돌아갈까요?', detail: '직접 기록한 내용이 있다면 함께 사라져요. 먼저 백업을 권해요.', danger: true,
            onOk: () => { S = blankState(); save(true); ui.date = todayISO(); renderAll(); toast('샘플을 종료했어요'); }
          });
        } else if (Object.keys(S.logs).length || S.weights.length || S.inbody.length || S.recipes.length || S.eatingOutMenus.length) {
          openConfirm({
            title: '샘플 데이터로 보기', okLabel: '샘플 보기', message: '지금 기록을 샘플로 바꿀까요?', detail: '현재 기록은 이 브라우저에서 사라져요. 필요하면 먼저 JSON으로 내보내 주세요.', danger: true,
            onOk: () => { loadSample(); }
          });
        } else {
          loadSample();
        }
        break;
      }
      case 'clear': {
        openConfirm({
          title: '모든 기록 초기화', danger: true, okLabel: '모두 지우기',
          message: '이 기기의 식단·인바디·레시피·외식 메뉴·메모를 모두 지울까요?',
          detail: '되돌릴 수 없어요. 필요하면 먼저 JSON으로 내보내 주세요.',
          onOk: () => { S = blankState(); save(true); ui.date = todayISO(); renderAll(); toast('모두 지웠어요'); }
        });
        break;
      }
      case 'confirm-ok': {
        const fn = sheet && sheet.onOk;
        closeSheet();
        if (typeof fn === 'function') fn();
        break;
      }
      case 'sheet-close': closeSheet(); break;
      case 'food-tab': {
        if (d.tab === 'custom-form') {
          const name = ($('#custom-name-inline') || {}).value || '';
          sheet.custom = sheet.custom || { name: '', kcal: '', carb: '', protein: '', fat: '', sugar: '', sodium: '', fiber: '', calcium: '', iron: '', vitc: '' };
          sheet.custom.name = name;
          sheet.step = 'custom';
        } else {
          sheet.tab = d.tab; sheet.step = 'list';
        }
        renderSheet(); break;
      }
      case 'food-pick': {
        const f = FOOD.get(d.id);
        if (!f) break;
        sheet.picked = f; sheet.portion = 1; sheet.step = 'portion';
        renderSheet(); break;
      }
      case 'portion-step': {
        sheet.portion = clamp(r1(sheet.portion + Number(d.d) * 0.5), 0.5, 10);
        renderSheet(); break;
      }
      case 'portion-set': sheet.portion = Number(d.p); renderSheet(); break;
      case 'food-back': sheet.step = 'list'; sheet.picked = null; renderSheet(); break;
      case 'food-add': logFood(sheet.picked, sheet.portion); break;
      case 'custom-add': {
        readCustomForm();
        const c = sheet.custom;
        if (!c.name) { toast('음식 이름을 적어 주세요'); $('#custom-name').focus(); break; }
        const nut = {};
        NUTS.forEach(k => nut[k] = Number(c[k]) || 0);
        const mealLabel = MEAL_LABEL[sheet.meal];
        addItems(sheet.date, sheet.meal, [makeItem(c.name, 1, nut)]);
        closeSheet(); renderAll();
        toast(`${c.name}${josa(c.name, '을', '를')} ${mealLabel}에 기록했어요`);
        break;
      }
      case 'food-from-recipe': {
        const r = S.recipes.find(x => x.id === d.id);
        if (!r) break;
        const nut = nutFromEntry(r);
        addItems(sheet.date, sheet.meal, [makeItem(r.title, 1, nut, { recipeId: r.id })]);
        const ml = MEAL_LABEL[sheet.meal];
        closeSheet(); renderAll(); toast(`‘${r.title}’${josa(r.title, '을', '를')} ${ml}에 담았어요`);
        break;
      }
      case 'go-recipes': closeSheet(); applyView('recipes'); break;
      case 'recipe-tag-toggle': {
        const i = sheet.tags.indexOf(d.tag);
        if (i >= 0) sheet.tags.splice(i, 1); else sheet.tags.push(d.tag);
        el.classList.toggle('is-on');
        break;
      }
      case 'recipe-save': saveRecipe(); break;
      case 'sheet-ok': closeSheet(); break;
      default: break;
    }
  }

  function readCustomForm() {
    if (!sheet || !sheet.custom) return;
    const nameEl = $('#custom-name');
    if (nameEl) sheet.custom.name = nameEl.value.trim();
    document.querySelectorAll('[data-custom]').forEach(inp => {
      sheet.custom[inp.dataset.custom] = inp.value;
    });
  }

  function saveInbody() {
    const date = $('#ib-date').value || todayISO();
    const weight = Number($('#ib-weight').value);
    const muscle = Number($('#ib-muscle').value);
    const fat = Number($('#ib-fat').value);
    const bmr = Number($('#ib-bmr').value);
    const mode = sheet.fatMode;
    if (!weight || weight < 20) { toast('체중을 확인해 주세요'); $('#ib-weight').focus(); return; }
    if (!muscle || muscle < 5) { toast('골격근량을 확인해 주세요'); $('#ib-muscle').focus(); return; }
    if (muscle >= weight) { toast('골격근량이 체중보다 클 수 없어요'); $('#ib-muscle').focus(); return; }
    const fatKg = mode === 'kg' && fat ? fat : (mode === 'pct' && fat ? weight * fat / 100 : null);
    const fatPct = mode === 'pct' && fat ? fat : (mode === 'kg' && fat ? fat / weight * 100 : null);
    const rec = {
      id: sheet.editId || uid(),
      date,
      weightKg: r1(weight), muscleKg: r1(muscle),
      fatKg: fatKg != null ? r1(fatKg) : null,
      fatPct: fatPct != null ? r1(fatPct) : null,
      bmr: bmr > 0 ? Math.round(bmr) : null,
      createdAt: new Date().toISOString()
    };
    if (sheet.editId) S.inbody = S.inbody.filter(x => x.id !== sheet.editId);
    S.inbody.push(rec);
    S.weights = S.weights.filter(w => w.date !== date);
    S.weights.push({ id: uid(), date, weightKg: r1(weight), muscleKg: r1(muscle), createdAt: new Date().toISOString() });
    save(true);
    closeSheet();
    renderAll();
    toast('인바디 기록을 저장했어요');
  }
  function saveWorkout() {
    readWorkoutForm();
    const name = String(sheet.name || '').trim();
    const minutes = Math.round(Number(sheet.minutes) || 0);
    if (!name) { toast('운동 이름을 적어 주세요'); const el = $('#wk-name'); if (el) el.focus(); return; }
    if (!(minutes > 0)) { toast('운동 시간을 확인해 주세요'); const el = $('#wk-minutes'); if (el) el.focus(); return; }
    const date = sheet.date || ui.date;
    const rec = {
      id: uid(), name,
      kind: sheet.kind || 'cardio',
      minutes,
      intensity: sheet.intensity || 'normal',
      kcal: estBurn(sheet.met, minutes, sheet.intensity),
      createdAt: new Date().toISOString()
    };
    S.workouts[date] = (S.workouts[date] || []).concat([rec]);
    save(true);
    closeSheet();
    renderAll();
    toast(`${name} ${minutes}분을 기록했어요 · 약 ${fK(rec.kcal)}kcal`);
  }
  function saveWeight() {
    const date = $('#w-date').value || todayISO();
    const weight = Number($('#w-weight').value);
    const muscle = Number($('#w-muscle').value);
    if (!weight || weight < 20) { toast('체중을 확인해 주세요'); $('#w-weight').focus(); return; }
    S.weights = S.weights.filter(w => w.date !== date);
    S.weights.push({ id: uid(), date, weightKg: r1(weight), muscleKg: muscle > 0 ? r1(muscle) : null, createdAt: new Date().toISOString() });
    save(true);
    closeSheet(); renderAll();
    toast('체중을 기록했어요');
  }
  function saveRecipe() {
    const title = ($('#rc-title').value || '').trim();
    if (!title) { toast('레시피 이름을 적어 주세요'); $('#rc-title').focus(); return; }
    const num = id => { const v = Number($(id).value); return v > 0 ? v : 0; };
    const rec = {
      id: sheet.editId || uid(),
      title,
      tags: sheet.tags.slice(),
      ingredients: ($('#rc-ing').value || '').trim(),
      steps: ($('#rc-steps').value || '').trim(),
      kcal: num('#rc-kcal') || null,
      protein: num('#rc-prot') || null,
      carb: num('#rc-carb') || null,
      fat: num('#rc-fat') || null,
      sugar: num('#rc-sugar') || null,
      sodium: num('#rc-sodium') || null,
      fiber: num('#rc-fiber') || null,
      updatedAt: new Date().toISOString()
    };
    if (sheet.editId) {
      const i = S.recipes.findIndex(x => x.id === sheet.editId);
      S.recipes[i] = Object.assign({}, S.recipes[i], rec);
    } else {
      rec.createdAt = new Date().toISOString();
      S.recipes.unshift(rec);
    }
    save(true);
    const wasEdit = !!sheet.editId;
    closeSheet(); renderRecipes();
    toast(wasEdit ? '레시피를 수정했어요' : '레시피를 저장했어요');
  }
  function readDiningForm() {
    if (!sheet) return;
    const map = { name: '#dm-name', brand: '#dm-brand', kcal: '#dm-kcal', protein: '#dm-prot',
      carb: '#dm-carb', fat: '#dm-fat', sugar: '#dm-sugar', sodium: '#dm-sodium', fiber: '#dm-fiber', tip: '#dm-tip' };
    Object.keys(map).forEach(k => { const el = $(map[k]); if (el) sheet[k] = el.value; });
    const vg = $('#dm-vegan'); if (vg) sheet.vegan = !!vg.checked;
  }
  function saveDining() {
    const name = ($('#dm-name').value || '').trim();
    if (!name) { toast('메뉴명을 적어 주세요'); $('#dm-name').focus(); return; }
    const num = id => { const el = $(id); const v = el ? Number(el.value) : 0; return v > 0 ? v : 0; };
    const rec = {
      id: sheet.editId || uid(),
      name,
      brand: ($('#dm-brand').value || '').trim(),
      category: sheet.category || '기타',
      vegan: !!($('#dm-vegan') && $('#dm-vegan').checked),
      kcal: num('#dm-kcal') || null,
      protein: num('#dm-prot') || null,
      carb: num('#dm-carb') || null,
      fat: num('#dm-fat') || null,
      sugar: num('#dm-sugar') || null,
      sodium: num('#dm-sodium') || null,
      fiber: num('#dm-fiber') || null,
      tip: ($('#dm-tip').value || '').trim(),
      photo: sheet.photo || null,
      updatedAt: new Date().toISOString()
    };
    if (sheet.editId) {
      const i = S.eatingOutMenus.findIndex(x => x.id === sheet.editId);
      if (i >= 0) S.eatingOutMenus[i] = Object.assign({}, S.eatingOutMenus[i], rec);
    } else {
      rec.createdAt = new Date().toISOString();
      S.eatingOutMenus.unshift(rec);
    }
    save(true);
    const wasEdit = !!sheet.editId;
    closeSheet(); renderRecipes();
    toast(wasEdit ? '외식 메뉴를 수정했어요' : '외식 메뉴를 저장했어요');
  }

  /* ------------------------------------------------------------------ export/import/sample */
  function doExport() {
    const payload = JSON.stringify(Object.assign({ app: 'harugyunhyung', version: 1, exportedAt: new Date().toISOString() }, S), null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `harugyunhyung-backup-${todayISO()}.json`;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    toast('백업 파일을 내보냈어요');
  }
  function importFile(file) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const obj = JSON.parse(String(reader.result));
        if (!obj || typeof obj !== 'object' || (!obj.logs && !obj.inbody && !obj.recipes && !obj.eatingOutMenus && !obj.profile)) throw new Error('형식');
        const base = blankState();
        const st = Object.assign(base, obj);
        st.profile = Object.assign(base.profile, obj.profile || {});
        st.prefs = Object.assign(base.prefs, obj.prefs || {});
        st.settings = Object.assign(base.settings, obj.settings || {});
        ['inbody', 'weights', 'recipes', 'eatingOutMenus'].forEach(k => { if (!Array.isArray(st[k])) st[k] = []; });
        ['likes', 'dislikes'].forEach(k => { if (!Array.isArray(st.prefs[k])) st.prefs[k] = []; });
        if (!st.logs || typeof st.logs !== 'object') st.logs = {};
        delete st.app; delete st.exportedAt; delete st.version;
        S = st; save(true); renderAll();
        toast('백업을 복원했어요');
      } catch (e) {
        toast('이 파일은 복원할 수 없어요');
      }
    };
    reader.readAsText(file);
  }

  function loadSample() {
    const t = todayISO();
    const st = blankState();
    st.profile = { heightCm: 165, gender: 'unspecified', birthYear: 1996, activity: 'normal', goalType: 'lose', targetWeightKg: 58.5, targetMuscleKg: 26.2 };
    st.inbody = [
      { id: uid(), date: addDays(t, -42), weightKg: 64.8, muscleKg: 23.9, fatKg: 22.4, fatPct: 34.6, bmr: 1286 },
      { id: uid(), date: addDays(t, -21), weightKg: 63.5, muscleKg: 24.4, fatKg: 20.9, fatPct: 32.9, bmr: 1312 },
      { id: uid(), date: addDays(t, -3), weightKg: 62.4, muscleKg: 24.9, fatKg: 19.8, fatPct: 31.7, bmr: 1330 }
    ];
    st.weights = [];
    for (let i = 14; i >= 0; i -= 2) {
      const k = (14 - i) / 14;
      st.weights.push({
        id: uid(), date: addDays(t, -i),
        weightKg: r1(64.8 - 2.4 * k + (i % 4 === 0 ? 0.1 : -0.05)),
        muscleKg: r1(23.9 + 1.0 * k)
      });
    }
    st.weights = st.weights.filter(w => w.date !== t);
    st.weights.push({ id: uid(), date: t, weightKg: 62.4, muscleKg: 24.9 });
    st.workouts = {};
    [
      { d: 1, name: '러닝', kind: 'cardio', minutes: 30, intensity: 'normal', kcal: 275 },
      { d: 2, name: '근력 운동(헬스)', kind: 'strength', minutes: 45, intensity: 'normal', kcal: 250 },
      { d: 3, name: '요가', kind: 'flex', minutes: 30, intensity: 'light', kcal: 70 },
      { d: 5, name: '걷기', kind: 'cardio', minutes: 50, intensity: 'normal', kcal: 190 },
      { d: 8, name: '근력 운동(헬스)', kind: 'strength', minutes: 40, intensity: 'hard', kcal: 290 }
    ].forEach(x => {
      st.workouts[addDays(t, -x.d)] = [{
        id: uid(), name: x.name, kind: x.kind, minutes: x.minutes,
        intensity: x.intensity, kcal: x.kcal, createdAt: new Date().toISOString()
      }];
    });

    const logSeed = [
      { d: 0, meals: {
        breakfast: [{ id: 'greek-yogurt', p: 1.5 }, { id: 'blueberry', p: 0.8 }, { id: 'almond', p: 0.5 }],
        lunch: [{ id: 'bibimbap', p: 0.9 }, { id: 'kimchi', p: 0.5 }]
      } },
      { d: 1, meals: {
        breakfast: [{ id: 'bread-whole', p: 2 }, { id: 'egg-fried', p: 1.5 }],
        lunch: [{ id: 'brown-rice', p: 0.8 }, { id: 'chicken-breast-grilled', p: 1.2 }, { id: 'broccoli', p: 1 }],
        dinner: [{ id: 'doenjang-stew', p: 1 }, { id: 'egg-roll', p: 0.8 }, { id: 'mixed-grain-rice', p: 0.5 }]
      } },
      { d: 2, meals: {
        breakfast: [{ id: 'milk', p: 1 }, { id: 'banana', p: 1 }],
        lunch: [{ id: 'lunchbox-diet', p: 1 }],
        dinner: [{ id: 'chicken-salad', p: 1 }, { id: 'sweet-potato', p: 1 }]
      } },
      { d: 3, meals: {
        lunch: [{ id: 'tuna-kimbap', p: 1 }, { id: 'americano', p: 1 }],
        dinner: [{ id: 'samgyeopsal', p: 0.9 }, { id: 'lettuce', p: 1.5 }, { id: 'white-rice', p: 0.5 }]
      } },
      { d: 5, meals: {
        breakfast: [{ id: 'greek-yogurt', p: 1.5 }],
        lunch: [{ id: 'pho', p: 1 }],
        dinner: [{ id: 'tofu-braised', p: 1 }, { id: 'brown-rice', p: 0.6 }]
      } },
      { d: 8, meals: {
        breakfast: [{ id: 'egg-boiled', p: 1 }, { id: 'lowfat-milk', p: 1 }],
        lunch: [{ id: 'salmon-poke', p: 1 }],
        snack: [{ id: 'protein-bar', p: 1 }]
      } }
    ];
    logSeed.forEach(seed => {
      const date = addDays(t, -seed.d);
      const log = { meals: { breakfast: [], lunch: [], dinner: [], snack: [] } };
      Object.keys(seed.meals).forEach(slot => {
        seed.meals[slot].forEach(it => {
          const f = FOOD.get(it.id);
          if (!f) return;
          const nut = {};
          NUTS.forEach(k => nut[k] = r1(f[k] * it.p));
          log.meals[slot].push(makeItem(f.name, it.p, nut, { foodId: f.id }));
        });
      });
      st.logs[date] = log;
    });
    st.prefs = {
      likes: [
        { id: uid(), name: '닭가슴살', note: '점심에 자주 먹음' },
        { id: uid(), name: '연어', note: '' },
        { id: uid(), name: '그릭요거트', note: '아침 대용' }
      ],
      dislikes: [
        { id: uid(), name: '오이', note: '샐러드에 들어간 건 괜찮음' },
        { id: uid(), name: '곱창', note: '기름져서 다음 날 속이 불편' }
      ]
    };
    st.recipes = [
      { id: uid(), title: '닭가슴살 두부 스테이크', tags: ['점심', '고단백', '저염'],
        ingredients: '닭가슴살 150g, 두부 1/4모, 올리브오일 1작은술, 마늘 약간, 후추',
        steps: '1. 닭가슴살을 두드려 소금 없이 후추만 뿌려 둔다.\n2. 두부는 물기를 빼고 으깬다.\n3. 팬에 올리브오일을 두르고 닭가슴살을 앞뒤로 굽는다.\n4. 두부를 곁들여 담고, 레몬즙을 살짝 뿌린다.',
        kcal: 320, protein: 38, carb: 6, fat: 15, sugar: 1, sodium: 310, fiber: 2, createdAt: new Date().toISOString() },
      { id: uid(), title: '그릭요거트 베리볼', tags: ['아침', '간편식', '고단백'],
        ingredients: '무가당 그릭요거트 150g, 냉동 블루베리 한 줌, 아몬드 10알, 꿀 1작은술(선택)',
        steps: '요거트에 블루베리와 아몬드를 올린다. 단맛이 필요하면 꿀을 조금만.',
        kcal: 275, protein: 17, carb: 18, fat: 16, sugar: 12, sodium: 55, fiber: 4, createdAt: new Date().toISOString() },
      { id: uid(), title: '저염 닭가슴살 볶음밥', tags: ['저녁', '고단백', '간편식'],
        ingredients: '현미밥 반 공기, 닭가슴살 100g, 브로콜리, 당근, 간장 1/2큰술, 참기름 약간',
        steps: '1. 닭가슴살과 채소를 잘게 썬다.\n2. 팬에 채소를 먼저 볶고 닭가슴살을 더한다.\n3. 밥을 넣고 간장으로 간한다.\n4. 참기름을 마지막에 두른다.',
        kcal: 430, protein: 32, carb: 48, fat: 11, sugar: 3, sodium: 620, fiber: 5, createdAt: new Date().toISOString() }
    ];
    st.eatingOutMenus = [
      { id: 'dine-poke', name: '닭가슴살 포케', brand: '동네 포케집', category: '포케', vegan: false,
        kcal: 520, protein: 32, carb: 55, fat: 17, sugar: 8, sodium: 780, fiber: 7,
        tip: '소스는 반만, 흰쌀밥 대신 현미밥으로 주문', createdAt: new Date().toISOString() },
      { id: 'dine-sushi', name: '연어 초밥 8피스', brand: '회전초밥', category: '일식', vegan: false,
        kcal: 480, protein: 24, carb: 68, fat: 11, sugar: 6, sodium: 920, fiber: 2,
        tip: '간장은 종지에 조금만, 8피스까지만', createdAt: new Date().toISOString() },
      { id: 'dine-hansik', name: '차돌 된장찌개 백반', brand: '동네 한식당', category: '한식', vegan: false,
        kcal: 640, protein: 27, carb: 78, fat: 22, sugar: 9, sodium: 1550, fiber: 8,
        tip: '국물은 건더기 위주로, 밥은 반 공기만', createdAt: new Date().toISOString() },
      { id: 'dine-vegan-salad', name: '두부 스테이크 샐러드', brand: '비건키친', category: '샐러드', vegan: true,
        kcal: 380, protein: 22, carb: 24, fat: 22, sugar: 6, sodium: 520, fiber: 9,
        tip: '드레싱은 오일·식초로 따로 받기', createdAt: new Date().toISOString() }
    ];
    st.settings.sample = true;
    S = st;
    ui.date = t; ui.calSel = t; ui.calMonth = new Date(); ui.calMonth.setDate(1);
    ui.recipeQ = ''; ui.recipeTag = '전체'; ui.expandedRecipe = null;
    ui.diningQ = ''; ui.diningCat = '전체'; ui.diningVegan = false;
    save(true); renderAll();
    toast('샘플 데이터로 둘러보는 중이에요');
  }

  /* ------------------------------------------------------------------ events */
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-act]');
    if (!t) return;
    const act = t.dataset.act;
    if (t.tagName === 'A') e.preventDefault();
    handleAction(act, t);
  });

  document.addEventListener('input', e => {
    if (e.target.id === 'food-q') {
      if (!sheet) return;
      sheet.q = e.target.value;
      const box = $('#food-results');
      if (box) box.innerHTML = foodResults(sheet.q).map(foodRow).join('') || '<p class="empty">검색 결과가 없어요. ‘직접 입력’으로 넣을 수 있어요.</p>';
    } else if (e.target.id === 'recipe-q') {
      ui.recipeQ = e.target.value;
      renderRecipeList();
    } else if (e.target.id === 'dining-q') {
      ui.diningQ = e.target.value;
      renderDiningList();
    } else if (e.target.id === 'dm-name' && sheet && sheet.type === 'dining') {
      sheet.name = e.target.value;
      scheduleDiningAutoFill();
    } else if (sheet && sheet.type === 'dining' && DM_INPUT[e.target.id]) {
      const k = DM_INPUT[e.target.id];
      sheet[k] = e.target.value;
      if (sheet.autoFill) sheet.autoFill[k] = false;
    } else if (e.target.id === 'portion-custom' && sheet && sheet.type === 'food') {
      const v = Number(e.target.value);
      if (v > 0) { sheet.portion = clamp(r1(v), 0.1, 10); }
    } else if (e.target.closest('[data-custom]') && sheet && sheet.custom) {
      const inp = e.target.closest('[data-custom]');
      sheet.custom[inp.dataset.custom] = inp.value;
    }
  });

  document.addEventListener('change', async e => {
    if (e.target.id === 'dm-photo-input') {
      const file = e.target.files && e.target.files[0];
      e.target.value = '';
      if (!file || !sheet || sheet.type !== 'dining') return;
      if (!/^image\//.test(file.type || '')) { toast('이미지 파일만 넣을 수 있어요'); return; }
      readDiningForm();
      try {
        const url = await compressImage(file);
        if (!sheet || sheet.type !== 'dining') return;
        sheet.photo = url;
        renderSheet();
        toast('사진을 넣었어요');
      } catch (err) {
        toast('사진을 읽지 못했어요');
      }
      return;
    }
    if (e.target.id === 'portion-custom' && sheet && sheet.type === 'food') {
      const v = Number(e.target.value);
      if (v > 0) { sheet.portion = clamp(r1(v), 0.1, 10); renderSheet(); }
      return;
    }
    const inp = e.target.closest('[data-field]');
    if (!inp) return;
    const key = inp.dataset.field;
    let v = inp.value;
    if (['heightCm', 'birthYear', 'targetWeightKg', 'targetMuscleKg'].includes(key)) {
      v = v === '' ? null : Number(v);
      if (v != null && !isFinite(v)) v = null;
    }
    S.profile[key] = v;
    if (key === 'targetWeightKg' || key === 'targetMuscleKg' || key === 'heightCm' || key === 'goalType' || key === 'activity') {
      if (key === 'goalType' && v === 'maintain') { /* keep */ }
    }
    save();
    renderToday(); renderInbody(); renderCalendar();
    toast('프로필을 저장했어요');
  });

  $('#import-file').addEventListener('change', e => {
    const f = e.target.files && e.target.files[0];
    if (f) importFile(f);
    e.target.value = '';
  });

  /* scroll shadow */
  window.addEventListener('scroll', () => {
    const bar = $('#topbar');
    if (window.scrollY > 8) bar.classList.add('is-scrolled'); else bar.classList.remove('is-scrolled');
  }, { passive: true });

  /* keyboard: escape closes sheet */
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && sheet) closeSheet();
  });

  /* boot */
  renderAll();
  readImportHash();
  window.addEventListener('hashchange', () => {
    if (/import-(dining|meal)=/.test(location.hash || '')) readImportHash();
  });

  /* PWA: 오프라인 셸 등록 (http/https 에서만 동작) */
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }

  // expose minimal hooks for testing/automation
  window.__harugyunhyung = {
    state: () => S,
    targets,
    totals: (d) => logTotals(getLog(d || ui.date)),
    workouts: (d) => workoutTotals(d || ui.date),
    week: (d) => weekSummary(d || ui.calSel),
    rec: () => buildRecommendations(ui.date),
    selectDate: d => { ui.date = d; renderToday(); },
    view: v => applyView(v),
    menuMatch: name => { const hit = foodByMenuName(name); return hit ? { name: hit.food.name, id: hit.food.id, score: hit.score } : null; },
    decodeImport: str => decodeImportPayload(str),
    importHash: () => readImportHash()
  };
})();
