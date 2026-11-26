(() => {
  'use strict';

  const DATA = window.TRIP_DATA;
  const EXTRA = window.EXTRA_GUIDES_DATA || {};
  const SOUVENIRS = window.SOUVENIRS_DATA || { categories: [] };
  const OUTFIT = window.OUTFIT_DATA || { bands: [], scenarios: [] };
  const PHRASES = window.PHRASES_DATA || { categories: [], emergency: [] };

  const STORAGE = {
    tab: 'samplel_active_tab',
    day: 'samplel_active_day',
    dayPlan: 'samplel_day_plan',
    infoSub: 'samplel_info_sub',
    guideSub: 'samplel_guide_sub',
    foodFilter: 'samplel_food_filter',
    souvenirFilter: 'samplel_souvenir_filter',
    wishlist: 'samplel_wishlist_v1',
    doneStops: 'samplel_done_stops_v1',
    theme: 'sample_theme_mode',
    rate: 'sample_jpy_twd_rate',
    rateUpdated: 'sample_rate_updated',
    checklist: 'samplel_checklist_v1',
    packing: 'samplel_packing_v1',
    toolsListTab: 'samplel_tools_list_tab',
    weather: 'samplel_weather_cache_v1',
    expenseMe: 'sample_expense_me_v1',
    ledgerCache: 'sample_ledger_cache_v1',
    ledgerQueue: 'sample_ledger_queue_v1'
  };

  const VALID_TABS = new Set(['itinerary', 'info', 'guides', 'expenses', 'tools']);

  function consumeSwitchHash() {
    const raw = (location.hash || '').replace(/^#/, '');
    if (!raw || (!raw.includes('tab=') && !raw.includes('day='))) return {};
    const params = new URLSearchParams(raw);
    const out = {};
    const tab = params.get('tab');
    if (tab && VALID_TABS.has(tab)) out.tab = tab;
    const day = params.get('day');
    if (day && DATA.days.some((d) => d.id === day)) out.dayId = day;
    if (out.tab) saveStr(STORAGE.tab, out.tab);
    if (out.dayId) saveStr(STORAGE.day, out.dayId);
    try {
      history.replaceState(null, '', location.pathname + location.search);
    } catch {
      /* ignore file:// restrictions */
    }
    return out;
  }

  const initialHash = consumeSwitchHash();

  const ICONS = {
    map: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 17.5s5.5-5.2 5.5-9.5a5.5 5.5 0 1 0-11 0c0 4.3 5.5 9.5 5.5 9.5Z"/><circle cx="10" cy="8" r="2"/></svg>',
    copy: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="7" y="6" width="9" height="11" rx="2"/><path d="M5 13H4.5A1.5 1.5 0 0 1 3 11.5v-7A1.5 1.5 0 0 1 4.5 3h7A1.5 1.5 0 0 1 13 4.5V6"/></svg>',
    card: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="4.5" width="15" height="11" rx="2"/><path d="M6 9h8M6 12h5"/></svg>'
  };

  const state = {
    tab: initialHash.tab || loadStr(STORAGE.tab, 'itinerary'),
    dayId: initialHash.dayId || loadStr(STORAGE.day, pickInitialDay()),
    dayPlan: loadStr(STORAGE.dayPlan, 'A'),
    infoSub: loadStr(STORAGE.infoSub, 'food'),
    guideSub: loadStr(STORAGE.guideSub, 'tax'),
    foodFilter: loadStr(STORAGE.foodFilter, Object.keys(DATA.foodBackups || {})[0] || ''),
    souvenirFilter: loadStr(STORAGE.souvenirFilter, ''),
    phraseFilter: '',
    wishlist: flagMap(loadJson(STORAGE.wishlist, {})),
    doneStops: flagMap(loadJson(STORAGE.doneStops, {})),
    colorMode: loadStr(STORAGE.theme, 'light') === 'dark' ? 'dark' : 'light',
    rate: parseFloat(loadStr(STORAGE.rate, String(DATA.meta.defaultJpyToTwd))) || DATA.meta.defaultJpyToTwd,
    rateUpdated: loadStr(STORAGE.rateUpdated, '預設'),
    jpyValue: '5500',
    twdValue: '',
    splitThree: false,
    expMergeTwd: false,
    checklist: flagMap(loadJson(STORAGE.checklist, {})),
    packing: flagMap(loadJson(STORAGE.packing, {})),
    toolsListTab: loadStr(STORAGE.toolsListTab, 'packing'),
    weatherCache: loadJson(STORAGE.weather, null),
    openFoodDrawers: {}
  };

  let toastTimer = null;
  let waitingWorker = null;
  let expense = null;
  let expenseSyncChain = Promise.resolve();

  const els = {
    masthead: document.getElementById('masthead'),
    metaTheme: document.getElementById('meta-theme-color'),
    dayStrip: document.getElementById('day-strip'),
    main: document.getElementById('main-content'),
    netStatus: document.getElementById('net-status'),
    btnEditionSwitch: document.getElementById('btn-edition-switch'),
    btnQuickCalc: document.getElementById('btn-quick-calc'),
    btnTheme: document.getElementById('btn-theme'),
    showCard: document.getElementById('show-card'),
    showKicker: document.getElementById('show-card-kicker'),
    showBody: document.getElementById('show-card-body'),
    showQuick: document.getElementById('show-card-quick'),
    updateBanner: document.getElementById('update-banner'),
    btnReloadSw: document.getElementById('btn-reload-sw'),
    toast: document.getElementById('toast'),
    navBtns: Array.from(document.querySelectorAll('.nav-btn'))
  };

  function reducedMotion() {
    return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function loadStr(k, fb) {
    try { const v = localStorage.getItem(k); return v !== null ? v : fb; } catch { return fb; }
  }
  function saveStr(k, v) { try { localStorage.setItem(k, String(v)); } catch {} }
  function flagMap(r) { return r && typeof r === 'object' && !Array.isArray(r) ? r : {}; }
  function loadJson(k, fb) { try { const r = localStorage.getItem(k); return r ? JSON.parse(r) : fb; } catch { return fb; } }
  function saveJson(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }

  function pickInitialDay() {
    const now = new Date();
    const iso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const hit = DATA.days.find((d) => d.isoDate === iso);
    return hit ? hit.id : 'day1';
  }

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function mapUrl(query, coords) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query || coords || '')}`;
  }

  function formatNum(n, digits = 0) {
    return Number.isFinite(n) ? n.toLocaleString('zh-TW', { minimumFractionDigits: digits, maximumFractionDigits: digits }) : '0';
  }

  function showToast(msg) {
    els.toast.textContent = msg;
    els.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { els.toast.hidden = true; }, 2000);
  }

  async function copyText(text, label) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement('textarea');
        ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove();
      }
      showToast(label ? `已複製：${label}` : '已複製');
    } catch { showToast('請長按手動複製'); }
  }

  function applyColorMode(mode) {
    state.colorMode = mode === 'dark' ? 'dark' : 'light';
    document.documentElement.dataset.colorMode = state.colorMode;
    els.btnTheme.setAttribute('aria-pressed', state.colorMode === 'dark' ? 'true' : 'false');
    saveStr(STORAGE.theme, state.colorMode);
  }

  function updateHeaderTheme() {
    const day = DATA.days.find((d) => d.id === state.dayId) || DATA.days[0];
    const theme = state.tab === 'itinerary' ? day.theme : 'zone-b';
    els.masthead.dataset.theme = theme;
    if (els.metaTheme) els.metaTheme.content = theme === 'zone-a' ? '#7D1B22' : '#1B3254';
  }

  /* 天氣 */
  function wmoEmoji(code) {
    if (code === 0) return '☀️';
    if (code <= 2) return '⛅';
    if (code === 3) return '☁️';
    if (code <= 48) return '🌫️';
    if (code <= 67) return '🌧️';
    if (code <= 77) return '❄️';
    return '🌦️';
  }

  async function fetchWeather(manual = false) {
    if (!navigator.onLine) { if (manual) showToast('離線中，顯示基準天氣'); return; }
    try {
      const next = { cities: {} };
      for (const [k, c] of Object.entries(DATA.weatherCities)) {
        const url = `https://api.open-meteo.com/v1/forecast?latitude=${c.lat}&longitude=${c.lon}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunset&timezone=auto&forecast_days=14`;
        const res = await fetch(url);
        if (!res.ok) continue;
        const json = await res.json();
        if (!json.daily || !Array.isArray(json.daily.time)) continue;
        const byDate = {};
        json.daily.time.forEach((iso, i) => {
          byDate[iso] = {
            high: Math.round(json.daily.temperature_2m_max[i]),
            low: Math.round(json.daily.temperature_2m_min[i]),
            rainProb: json.daily.precipitation_probability_max[i] ?? 0,
            emoji: wmoEmoji(json.daily.weather_code[i]),
            sunset: (json.daily.sunset[i] || '').slice(11, 16)
          };
        });
        next.cities[k] = byDate;
      }
      state.weatherCache = next;
      saveJson(STORAGE.weather, next);
      if (state.tab === 'itinerary') renderMain();
      if (manual) showToast('天氣已更新');
    } catch { if (manual) showToast('沿用本機天氣資料'); }
  }

  function getDayWeather(day) {
    const live = state.weatherCache?.cities?.[day.cityKey]?.[day.isoDate];
    if (live) return { ...live, sunset: live.sunset || day.sunset, isLive: true };
    return { high: day.weatherBaseline.high, low: day.weatherBaseline.low, rainProb: day.weatherBaseline.rainProb, emoji: '⛅', sunset: day.sunset, isLive: false };
  }

  /* 匯率 */
  async function fetchLiveRate() {
    if (!navigator.onLine) { showToast('離線中，沿用本機匯率'); return; }
    try {
      const res = await fetch('https://open.er-api.com/v6/latest/JPY');
      const json = await res.json();
      const twd = Number(json?.rates?.TWD);
      if (twd > 0.1 && twd < 0.5) {
        state.rate = Number(twd.toFixed(4));
        state.rateUpdated = new Date().toLocaleDateString('zh-TW');
        saveStr(STORAGE.rate, state.rate);
        saveStr(STORAGE.rateUpdated, state.rateUpdated);
        recalcFromJpy();
        renderMain();
        showToast(`匯率更新：${state.rate}`);
      }
    } catch { showToast('匯率更新失敗'); }
  }

  function recalcFromJpy() {
    const v = parseFloat(state.jpyValue);
    state.twdValue = Number.isFinite(v) ? String(Math.round(v * state.rate)) : '';
  }

  function recalcFromTwd() {
    const v = parseFloat(state.twdValue);
    state.jpyValue = Number.isFinite(v) && state.rate > 0 ? String(Math.round(v / state.rate)) : '';
  }

  function stopKey(dayId, stop) { return `${dayId}::${stop.time}::${stop.title}`; }

  function shortFee(fee) {
    if (!fee) return '';
    if (fee.includes('免費')) return '免費';
    const m = fee.match(/¥[\d,–\-]+/);
    return m ? m[0] : fee.slice(0, 14);
  }

  function shortHours(hours) {
    if (!hours) return '';
    const m = hours.match(/\d{2}:\d{2}\s*[–\-]\s*\d{2}:\d{2}/);
    return m ? m[0] : hours.slice(0, 16);
  }

  function shortTaxi(taxiReason) {
    if (!taxiReason) return '';
    const m = taxiReason.match(/¥[\d,–\-]+\/人/);
    return m ? `共乘 ${m[0]}` : '計程車共乘';
  }

  function renderDayStrip() {
    els.dayStrip.hidden = state.tab !== 'itinerary';
    if (state.tab !== 'itinerary') return;
    els.dayStrip.innerHTML = DATA.days.map((d) => {
      const active = d.id === state.dayId;
      const shortCity = d.cityLabel.length > 3 ? d.cityLabel.split(' ')[0] : d.cityLabel;
      return `
        <button type="button" class="day-tab${active ? ' active' : ''}" data-day="${d.id}" aria-pressed="${active}">
          <span class="day-tab-num">${esc(d.dayLabel)}</span>
          <span class="day-tab-date">${esc(d.shortDate)}</span>
          <span class="day-tab-city">${esc(shortCity)}</span>
        </button>
      `;
    }).join('');
  }

  function renderFoodListHtml(catKey) {
    const cat = DATA.foodBackups?.[catKey];
    if (!cat) return '';
    return cat.items.map((item) => `
      <article class="panel" style="margin-bottom:7px;">
        <div class="panel-head" style="margin-bottom:4px;">
          <span class="chip transit">#${item.rank} ${esc(item.area)}</span>
          <span class="price-tag">${esc(item.budget.split('（')[0])}</span>
        </div>
        <div class="stop-title" style="margin:2px 0 5px;">${esc(item.name)}</div>
        <div class="chip-row">
          <span class="chip">🕒 ${esc(item.hours)}</span>
          <span class="chip ok">${esc(item.booking)}</span>
        </div>
        <div class="addr-line">${esc(item.address)}</div>
        <div class="act-row">
          <a class="act-btn map" href="${mapUrl(item.mapQuery || item.address)}" target="_blank" rel="noopener noreferrer">${ICONS.map}地圖</a>
          <button type="button" class="act-btn" data-copy="${esc(item.address)}" data-label="${esc(item.name)}">${ICONS.copy}複製</button>
          <button type="button" class="act-btn driver" data-driver-title="${esc(item.name)}" data-driver-addr="${esc(item.address)}">${ICONS.card}司機卡</button>
        </div>
      </article>
    `).join('');
  }

  /* ===== 分頁 1：行程（精簡視覺時刻表） ===== */
  function renderItineraryTab() {
    const day = DATA.days.find((d) => d.id === state.dayId) || DATA.days[0];
    const w = getDayWeather(day);
    const stops = day.stops.filter((s) => !s.plan || s.plan === state.dayPlan);
    const doneCount = stops.filter((s) => state.doneStops[stopKey(day.id, s)]).length;
    const pct = stops.length ? Math.round((doneCount / stops.length) * 100) : 0;

    const planLabels = day.planLabels || { A: '方案 A', B: '方案 B' };
    const planHtml = day.hasPlanToggle ? `
      <div class="plan-toggle" role="group" aria-label="彈性方案切換">
        <button type="button" class="plan-btn${state.dayPlan === 'A' ? ' active' : ''}" data-plan="A">${esc(planLabels.A)}</button>
        <button type="button" class="plan-btn${state.dayPlan === 'B' ? ' active' : ''}" data-plan="B">${esc(planLabels.B)}</button>
      </div>
    ` : '';

    const signalsHtml = (day.alerts || []).length ? `
      <div class="signal-stack">
        ${day.alerts.map((a) => `
          <details class="signal-drawer ${esc(a.level || 'warn')}">
            <summary>
              <span><span class="sig-badge">${a.level === 'danger' ? '必看' : a.level === 'info' ? '動線' : '提醒'}</span>${esc(a.title)}</span>
              <span aria-hidden="true">▾</span>
            </summary>
            <p class="signal-body">${esc(a.body)}</p>
          </details>
        `).join('')}
      </div>
    ` : '';

    const stopsHtml = stops.map((stop, idx) => {
      const key = stopKey(day.id, stop);
      const done = !!state.doneStops[key];
      const foodCat = stop.foodCategory ? DATA.foodBackups?.[stop.foodCategory] : null;
      const foodKey = `${day.id}_${idx}`;
      const foodOpen = !!state.openFoodDrawers[foodKey];
      const hasMore = !!(stop.desc || stop.transit || stop.taxiReason || stop.warning);

      return `
        <article class="stop-card${done ? ' is-done' : ''}" data-type="${esc(stop.type || 'spot')}">
          <span class="stop-node" aria-hidden="true"></span>
          <div class="stop-head">
            <div class="stop-head-left">
              <span class="stop-time">${esc(stop.time)}${stop.endTime ? `–${esc(stop.endTime)}` : ''}</span>
              <span class="stop-badge">${esc(stop.badge || '')}</span>
            </div>
            <button type="button" class="check-circle${done ? ' done' : ''}" data-done="${esc(key)}" aria-pressed="${done}" aria-label="打卡 ${esc(stop.title)}">
              ${done ? '✓' : '○'}
            </button>
          </div>

          <h3 class="stop-title">${esc(stop.title)}</h3>

          <div class="chip-row">
            ${stop.hours ? `<span class="chip">🕒 ${esc(shortHours(stop.hours))}</span>` : ''}
            ${stop.lastEntry ? `<span class="chip urgent">⏱ ${esc(stop.lastEntry)}</span>` : ''}
            ${stop.fee ? `<span class="chip fee">💴 ${esc(shortFee(stop.fee))}</span>` : ''}
            ${stop.taxiReason ? `<span class="chip taxi">🚕 ${esc(shortTaxi(stop.taxiReason))}</span>` : ''}
            ${stop.warning ? `<span class="chip urgent">⚠️ 提醒</span>` : ''}
          </div>

          ${stop.address ? `
            <div class="addr-line">
              ${esc(stop.address)}${stop.coords ? `<span class="addr-coords">(${esc(stop.coords)})</span>` : ''}
            </div>
          ` : ''}

          <div class="act-row">
            ${(stop.mapQuery || stop.coords || stop.address) ? `<a class="act-btn map" href="${mapUrl(stop.mapQuery || stop.address, stop.coords)}" target="_blank" rel="noopener noreferrer">${ICONS.map}地圖</a>` : ''}
            ${stop.address ? `<button type="button" class="act-btn" data-copy="${esc(stop.address)}" data-label="地址">${ICONS.copy}複製</button>` : ''}
            ${stop.address ? `<button type="button" class="act-btn driver" data-driver-title="${esc(stop.title)}" data-driver-addr="${esc(stop.address)}">${ICONS.card}司機卡</button>` : ''}
            ${foodCat ? `<button type="button" class="act-btn food" data-food-drawer="${foodKey}">🍽 備案 (${foodCat.items.length})</button>` : ''}
          </div>

          ${hasMore ? `
            <details class="more-drawer">
              <summary>交通・詳情 ▾</summary>
              <div class="more-body">
                ${stop.warning ? `<p class="more-note warn">${esc(stop.warning)}</p>` : ''}
                ${stop.hours ? `<p class="more-note">🕒 ${esc(stop.hours)}</p>` : ''}
                ${stop.fee ? `<p class="more-note">💴 ${esc(stop.fee)}</p>` : ''}
                ${stop.transit ? `<p class="more-note">${esc(stop.transit)}</p>` : ''}
                ${stop.taxiReason ? `<p class="more-note taxi">${esc(stop.taxiReason)}</p>` : ''}
                ${stop.desc ? `<p class="more-note">${esc(stop.desc)}</p>` : ''}
              </div>
            </details>
          ` : ''}

          ${foodCat && foodOpen ? `<div class="food-drawer">${renderFoodListHtml(stop.foodCategory)}</div>` : ''}
        </article>
      `;
    }).join('');

    return `
      <section class="telemetry-bar" aria-label="當日天氣">
        <div class="telemetry-left">
          <span class="t-temp">${w.emoji} ${esc(w.high)}°/${esc(w.low)}°</span>
          <span class="t-chip">☔ ${esc(w.rainProb)}%</span>
          <span class="t-chip sun">🌅 ${esc(w.sunset)}</span>
        </div>
        <div class="telemetry-actions">
          <button type="button" class="mini-btn" id="btn-refresh-weather">↻</button>
          <button type="button" class="mini-btn accent" id="btn-go-outfit">穿搭</button>
        </div>
      </section>

      <section class="day-summary-card" data-theme="${esc(day.theme)}">
        <h2 class="day-title">${esc(day.dayLabel)}｜${esc(day.title)}</h2>
        <div class="progress-row">
          <div class="progress-track" role="progressbar" aria-valuenow="${doneCount}" aria-valuemin="0" aria-valuemax="${stops.length}">
            <div class="progress-fill" style="width:${pct}%"></div>
          </div>
          <span class="progress-count">${doneCount}/${stops.length}</span>
          <button type="button" class="mini-btn" id="btn-next-stop">下一站 ↓</button>
        </div>
      </section>

      ${planHtml}
      ${signalsHtml}
      <section class="timeline" aria-label="每日行程時間軸">${stopsHtml}</section>
    `;
  }

  /* ===== 分頁 2：須知（登機證・收據・圖塊儀表板） ===== */
  function renderInfoTab() {
    const subs = [
      { id: 'food', label: '美食' },
      { id: 'tickets', label: '門票' },
      { id: 'transit', label: '交通' },
      { id: 'stay', label: '住・飛' },
      { id: 'souvenirs', label: '伴手禮' },
      { id: 'outfit', label: '穿搭' }
    ];
    let body = '';

    if (state.infoSub === 'food') {
      const foodEntries = Object.entries(DATA.foodBackups || {});
      const cats = foodEntries.map(([id, cat]) => ({
        id,
        label: `${(cat.title || id).replace(/（示範）$/, '')} ${(cat.items || []).length}`
      }));
      const activeFood = DATA.foodBackups[state.foodFilter] ? state.foodFilter : (foodEntries[0]?.[0] || '');
      body = `
        <div class="sub-tabs">
          ${cats.map((c) => `<button type="button" class="sub-btn${activeFood === c.id ? ' active' : ''}" data-food-cat="${esc(c.id)}">${esc(c.label)}</button>`).join('')}
        </div>
        ${renderFoodListHtml(activeFood)}
      `;
    } else if (state.infoSub === 'tickets') {
      const base = DATA.ticketSummary.filter((t) => !t.optional).reduce((s, t) => s + t.price, 0);
      body = `
        <section class="panel">
          <div class="panel-head">
            <h2 class="panel-title">門票總覽（每人）</h2>
            <span class="price-tag">約 ¥${formatNum(base)}</span>
          </div>
          <div class="chip-row">
            <span class="chip urgent">💴 留意僅收現金景點</span>
            <span class="chip ok">💳 多數場館支援刷卡</span>
          </div>
          ${DATA.ticketSummary.map((t) => `
            <div class="receipt-row">
              <div>
                <span class="chip transit">${esc(t.day)}</span>
                <div style="font-weight:700;margin-top:3px;">${esc(t.item)}</div>
                <div style="font-size:0.75rem;color:var(--muted);">${esc(t.note)}</div>
              </div>
              <span class="price-tag">${t.price > 0 ? `¥${formatNum(t.price)}` : '已訂'}</span>
            </div>
          `).join('')}
        </section>
      `;
    } else if (state.infoSub === 'transit') {
      body = DATA.transportSummary.map((tr) => `
        <article class="panel">
          <div class="panel-head" style="margin-bottom:4px;">
            <span class="chip ${tr.mode.includes('計程車') ? 'taxi' : 'transit'}">${esc(tr.segment)}</span>
            <span class="chip">${esc(tr.time)}</span>
          </div>
          <div class="stop-title" style="margin:3px 0 5px;">${esc(tr.mode)}</div>
          <div class="chip-row"><span class="chip fee">💴 ${esc(tr.cost)}</span></div>
          <div style="font-size:0.79rem;color:var(--ink-soft);">${esc(tr.tip)}</div>
        </article>
      `).join('');
    } else if (state.infoSub === 'stay') {
      const hotels = DATA.accommodations.map((h) => {
        const quickChips = Array.isArray(h.quickChips) && h.quickChips.length
          ? h.quickChips
          : ['🕒 請見下方入住時間', '🧳 可洽櫃檯寄放', '🚭 全館禁菸'];
        return `
          <article class="panel">
            <div class="panel-head">
              <span class="chip ok">${esc(h.city)}</span>
              <span class="chip">${esc(h.checkin.split('／')[0])}</span>
            </div>
            <div class="stop-title" style="margin:2px 0 6px;">${esc(h.name)}</div>
            <div class="chip-row">${quickChips.map((c) => `<span class="chip">${c}</span>`).join('')}</div>
            <div class="addr-line">${esc(h.address)}<span class="addr-coords">(${esc(h.coords)})</span></div>
            <div class="act-row">
              <a class="act-btn map" href="${mapUrl(h.mapQuery || h.address, h.coords)}" target="_blank" rel="noopener noreferrer">${ICONS.map}地圖</a>
              <button type="button" class="act-btn" data-copy="${esc(h.address)}" data-label="飯店地址">${ICONS.copy}複製</button>
              <button type="button" class="act-btn driver" data-driver-title="${esc(h.name)}" data-driver-addr="${esc(h.address)}">${ICONS.card}司機卡</button>
            </div>
            <details class="more-drawer">
              <summary>完整入住規則 (${h.rules.length}) ▾</summary>
              <div class="more-body">${h.rules.map((r) => `<p class="more-note">${esc(r)}</p>`).join('')}</div>
            </details>
          </article>
        `;
      }).join('');

      const flights = DATA.flights.map((f) => `
        <article class="panel">
          <div class="panel-head" style="margin-bottom:4px;">
            <span class="chip urgent">${esc(f.label)}</span>
            <span class="chip transit num">${esc(f.date)}</span>
          </div>
          <div class="route-strip"><span>${esc(f.route)}</span><span>✈</span></div>
          <div class="chip-row"><span class="chip">${esc(f.carrier)}</span></div>
          <details class="more-drawer">
            <summary>行李與報到規定 ▾</summary>
            <div class="more-body"><p class="more-note">${esc(f.notes)}</p></div>
          </details>
        </article>
      `).join('');

      body = hotels + flights;
    } else if (state.infoSub === 'souvenirs') {
      const cats = SOUVENIRS.categories || [];
      const active = state.souvenirFilter || (cats[0]?.id || 'wish');
      const wishedList = [];
      cats.forEach((c) => c.items.forEach((it) => {
        if (state.wishlist[`${c.id}::${it.name}`]) wishedList.push({ ...it, catId: c.id });
      }));
      const items = active === 'wish'
        ? wishedList
        : (cats.find((c) => c.id === active)?.items || []).map((it) => ({ ...it, catId: active }));

      body = `
        <div class="sub-tabs">
          <button type="button" class="sub-btn${active === 'wish' ? ' active' : ''}" data-souv-cat="wish">♥ 想買 (${wishedList.length})</button>
          ${cats.map((c) => `<button type="button" class="sub-btn${active === c.id ? ' active' : ''}" data-souv-cat="${esc(c.id)}">${esc(c.label)}</button>`).join('')}
        </div>
        ${items.length ? items.map((it) => {
          const wk = `${it.catId}::${it.name}`;
          const on = !!state.wishlist[wk];
          return `
            <article class="panel" style="margin-bottom:8px;">
              <div class="panel-head" style="margin-bottom:4px;">
                <div style="min-width:0;">
                  <div class="stop-title" style="margin:0 0 4px;">${esc(it.name)}</div>
                  <span class="price-tag">${esc(it.price)}</span>
                </div>
                <button type="button" class="wish-btn${on ? ' on' : ''}" data-wish="${esc(wk)}" aria-pressed="${on}" aria-label="收藏 ${esc(it.name)}">${on ? '♥' : '♡'}</button>
              </div>
              <details class="more-drawer">
                <summary>哪裡買・託運避雷 ▾</summary>
                <div class="more-body">
                  <p class="more-note">📍 ${esc(it.where)}</p>
                  <p class="more-note">✨ ${esc(it.why)}</p>
                  <p class="more-note warn">🧳 ${esc(it.packTip)}</p>
                </div>
              </details>
            </article>
          `;
        }).join('') : '<div class="panel">點擊 ♡ 即可把想買伴手禮收進個人清單。</div>'}
      `;
    } else if (state.infoSub === 'outfit') {
      body = `
        <section class="panel">
          <div class="panel-head"><h2 class="panel-title">洋蔥式原則</h2><span class="chip urgent">室內暖氣 22–25°C</span></div>
          <div class="chip-row" style="margin:0;">
            <span class="chip">👕 內薄外厚</span>
            <span class="chip">🧥 外套好脫</span>
            <span class="chip">🧣 必帶圍巾</span>
            <span class="chip">👟 防滑球鞋</span>
          </div>
        </section>
        ${(OUTFIT.bands || []).map((b) => `
          <article class="panel">
            <div class="panel-head" style="margin-bottom:4px;">
              <span class="chip fee num">${esc(b.tempRange)}</span>
              <span style="font-size:0.82rem;font-weight:700;">${esc(b.label.split('（')[0])}</span>
            </div>
            <div class="layer-grid">
              <div class="layer-cell"><span class="layer-k">內層</span><div>${esc(b.inner)}</div></div>
              <div class="layer-cell"><span class="layer-k">中層</span><div>${esc(b.mid)}</div></div>
              <div class="layer-cell"><span class="layer-k">外層</span><div>${esc(b.outer)}</div></div>
              <div class="layer-cell"><span class="layer-k">配件</span><div>${esc(b.accessories)}</div></div>
            </div>
          </article>
        `).join('')}
        <section class="panel">
          <div class="panel-head"><h3 class="panel-title">各場景提醒</h3></div>
          ${(OUTFIT.scenarios || []).map((sc) => `
            <details class="more-drawer" style="margin-top:4px;">
              <summary>${esc(sc.dayTag)}｜${esc(sc.title)} ▾</summary>
              <div class="more-body"><p class="more-note">${esc(sc.advice)}</p></div>
            </details>
          `).join('')}
        </section>
      `;
    }

    return `
      <div class="sub-tabs" role="tablist">
        ${subs.map((s) => `<button type="button" class="sub-btn${state.infoSub === s.id ? ' active' : ''}" data-info-sub="${s.id}">${s.label}</button>`).join('')}
      </div>
      ${body}
    `;
  }

  /* ===== 分頁 3：攻略（流程圖＋對照矩陣，零長文） ===== */
  function renderGuidesTab() {
    const subs = [
      { id: 'tax', label: '退稅' },
      { id: 'tickets', label: '買票' },
      { id: 'taxi', label: '計程車' },
      { id: 'vjw', label: '入境' },
      { id: 'phrases', label: '日語' }
    ];
    let body = '';

    if (state.guideSub === 'tax') {
      body = `
        <section class="panel">
          <div class="panel-head">
            <h2 class="panel-title">退稅防呆流程（示範）</h2>
            <span class="chip urgent">達門檻可辦</span>
          </div>
          <div class="flow-eq">
            <div class="flow-box">店內結帳<strong>出示護照</strong></div>
            <span>→</span>
            <div class="flow-box">機場海關<strong>先查驗</strong></div>
            <span>→</span>
            <div class="flow-box">託運＋<strong>領退款</strong></div>
          </div>
          <div class="chip-row">
            <span class="chip ok">💳 優先退回信用卡</span>
            <span class="chip urgent">📦 離境前不拆封</span>
            <span class="chip taxi">🧳 收據集中夾鏈袋</span>
          </div>
          <div class="step-row">
            <span class="step-idx">1</span>
            <div><strong>店內結帳出示護照</strong><div style="font-size:0.78rem;color:var(--muted);">確認退稅門檻與退款方式，收據統一收夾鏈袋</div></div>
          </div>
          <div class="step-row">
            <span class="step-idx">2</span>
            <div><strong>回程起飛前 3 小時抵機場（先別託運！）</strong><div style="font-size:0.78rem;color:var(--muted);">拖行李先完成海關查驗確認，再交給航空櫃檯託運</div></div>
          </div>
          <div class="split-2" style="margin-top:8px;">
            <div class="split-tile ok"><strong>🟢 通過免抽查</strong><div style="margin-top:2px;">直接去航空櫃檯託運！</div></div>
            <div class="split-tile stop"><strong>🔴 抽查核對</strong><div style="margin-top:2px;">留現場給海關核對實物</div></div>
          </div>
          <div class="copy-list">
            ${DATA.taxWifiCopy.map((c) => `
              <div class="copy-row">
                <div style="min-width:0;"><div class="copy-k">${esc(c.label)}</div><div class="copy-v">${esc(c.value)}</div></div>
                <button type="button" class="mini-btn" data-copy="${esc(c.value)}" data-label="Wi-Fi">複製</button>
              </div>
            `).join('')}
          </div>
          <details class="more-drawer">
            <summary>提醒：請依實際目的地更新規則 ▾</summary>
            <div class="more-body">
              <p class="more-note">請讓 Coding Agent 實查出發當下目的地機場退稅位置與最新規定後替換此區。</p>
            </div>
          </details>
        </section>
      `;
    } else if (state.guideSub === 'tickets') {
      const tg = EXTRA.ticketGuide || { specialTrains: [], attractionTickets: [] };
      body = `
        <div class="split-2">
          <div class="split-tile ok"><strong>✅ 交通卡直接嗶</strong><div style="margin-top:3px;">市區地鐵、一般區間列車、超商結帳</div></div>
          <div class="split-tile stop"><strong>🎫 另買特急 / 現金</strong><div style="margin-top:3px;">對號特急列車、跨城鐵路、部分小店</div></div>
        </div>
        ${tg.specialTrains.map((tr) => `
          <article class="panel">
            <div class="stop-title" style="margin:0 0 5px;">${esc(tr.name)}</div>
            <div class="chip-row" style="margin-bottom:4px;"><span class="chip fee">${esc(tr.bestWay.split('：')[1] || tr.bestWay)}</span></div>
            <details class="more-drawer">
              <summary>買票與進站步驟 ▾</summary>
              <div class="more-body">
                <p class="more-note warn">${esc(tr.whyNotSuica)}</p>
                ${tr.steps.map((s, i) => `<p class="more-note">${i + 1}. ${esc(s)}</p>`).join('')}
              </div>
            </details>
          </article>
        `).join('')}
        <section class="panel">
          <div class="panel-head"><h3 class="panel-title">景點現場購票對照</h3><span class="chip urgent">留意支付方式</span></div>
          ${tg.attractionTickets.map((a) => `
            <div class="step-row">
              <span class="step-idx">票</span>
              <div>
                <div style="font-weight:700;font-size:0.84rem;">${esc(a.place)}</div>
                <div style="font-size:0.76rem;color:var(--muted);">${esc(a.how)} ${esc(a.pay)}</div>
              </div>
            </div>
          `).join('')}
        </section>
      `;
    } else if (state.guideSub === 'taxi') {
      const steps = EXTRA.taxiGuide?.steps || [];
      const shortTitles = ['🚕 優先排計程車招呼站', '📱 先裝當地叫車 App', '🚪 亮出「給司機看」大字卡', '🧳 多件大箱可拆車＋要收據'];
      body = `
        <section class="panel">
          <div class="chip-row" style="margin:0;">
            <span class="chip urgent">🚕 認明空車燈號</span>
            <span class="chip ok">📱 叫車 App 先綁卡</span>
            <span class="chip transit">🪪 亮大字卡給司機</span>
            <span class="chip taxi">🧳 2大箱/車</span>
          </div>
        </section>
        ${steps.map((s, i) => `
          <article class="panel" style="margin-bottom:8px;">
            <div class="panel-head" style="margin-bottom:2px;">
              <h3 class="panel-title">${shortTitles[i] || esc(s.heading)}</h3>
              <span class="chip transit">STEP ${i + 1}</span>
            </div>
            <details class="more-drawer" style="margin-top:4px;">
              <summary>詳細說明 ▾</summary>
              <div class="more-body">
                <p class="more-note">${esc(s.body)}</p>
                <p class="more-note taxi">${esc(s.tip)}</p>
              </div>
            </details>
          </article>
        `).join('')}
      `;
    } else if (state.guideSub === 'vjw') {
      body = `
        <div class="split-2">
          <div class="split-tile ok"><strong>🛂 入境資格</strong><div style="margin-top:2px;">依目的地實查免簽與天數</div></div>
          <div class="split-tile stop"><strong>⚠️ 官網防詐</strong><div style="margin-top:2px;">認明官方網域，勿點付費代辦</div></div>
        </div>
        <section class="panel">
          <div class="panel-head">
            <h2 class="panel-title">電子入境照抄小抄（示範）</h2>
            <span class="chip ok">起飛前 6H 截圖</span>
          </div>
          <div class="chip-row">
            <span class="chip">① 官網建帳</span>
            <span class="chip">② 照抄填單</span>
            <span class="chip">③ 截圖QR</span>
            <span class="chip urgent">④ 離線備查</span>
          </div>
          <div class="copy-list">
            ${DATA.vjwCheatSheet.map((f) => `
              <div class="copy-row">
                <div style="min-width:0;"><div class="copy-k">${esc(f.label)}</div><div class="copy-v">${esc(f.value)}</div></div>
                <button type="button" class="mini-btn" data-copy="${esc(f.value)}" data-label="${esc(f.label)}">複製</button>
              </div>
            `).join('')}
          </div>
        </section>
      `;
    } else if (state.guideSub === 'phrases') {
      const cats = PHRASES.categories || [];
      const active = state.phraseFilter || (cats[0]?.id || '');
      const items = cats.find((c) => c.id === active)?.items || [];
      body = `
        <div class="sub-tabs">
          ${cats.map((c) => `<button type="button" class="sub-btn${active === c.id ? ' active' : ''}" data-phrase-cat="${esc(c.id)}">${esc(c.label)}</button>`).join('')}
        </div>
        ${items.map((p) => `
          <button type="button" class="phrase-btn" data-p-zh="${esc(p.zh)}" data-p-jp="${esc(p.jp)}" data-p-romaji="${esc(p.romaji)}" data-p-tip="${esc(p.tip)}">
            <span class="phrase-zh">${esc(p.zh)}</span>
            <span class="phrase-jp">${esc(p.jp)}</span>
          </button>
        `).join('')}
        <section class="panel" style="margin-top:10px;">
          <div class="panel-head"><h3 class="panel-title">緊急電話（點擊直撥）</h3></div>
          <div class="emg-grid">
            ${(PHRASES.emergency || []).map((e) => `
              <a class="emg-card" href="tel:${esc(e.number.replace(/\s+/g, ''))}">
                <span>${esc(e.label)}</span>
                <span class="emg-num">${esc(e.number)}</span>
              </a>
            `).join('')}
          </div>
        </section>
      `;
    }

    return `
      <div class="sub-tabs" role="tablist">
        ${subs.map((s) => `<button type="button" class="sub-btn${state.guideSub === s.id ? ' active' : ''}" data-guide-sub="${s.id}">${s.label}</button>`).join('')}
      </div>
      ${body}
    `;
  }

  /* ===== 分頁 4：換算與個人清單 ===== */
  function renderToolsTab() {
    if (!state.twdValue) recalcFromJpy();
    const jpy = parseFloat(state.jpyValue) || 0;
    const twd = parseFloat(state.twdValue) || 0;
    const ll = state.splitThree ? '每人日幣 (÷3)' : '未稅參考 (÷1.1)';
    const lv = state.splitThree ? `¥${formatNum(Math.round(jpy / 3))}` : `¥${formatNum(Math.round(jpy / 1.1))}`;
    const rl = state.splitThree ? '每人台幣 (÷3)' : '10% 退稅參考';
    const rv = state.splitThree ? `NT$${formatNum(Math.round(twd / 3))}` : `¥${formatNum(Math.round(jpy - jpy / 1.1))}`;

    const packCats = EXTRA.packingCategories || [];
    const totalPack = packCats.reduce((s, c) => s + c.items.length, 0);
    const donePack = packCats.reduce((s, c) => s + c.items.filter((i) => state.packing[i.id]).length, 0);
    const totalTodo = DATA.checklist.length;
    const doneTodo = DATA.checklist.filter((i) => state.checklist[i.id]).length;
    const curDone = state.toolsListTab === 'packing' ? donePack : doneTodo;
    const curTotal = state.toolsListTab === 'packing' ? totalPack : totalTodo;
    const curPct = curTotal ? Math.round((curDone / curTotal) * 100) : 0;

    const rowsHtml = state.toolsListTab === 'packing'
      ? packCats.map((cat) => `
          <div style="margin:8px 0 5px;"><span class="chip transit">${esc(cat.label)}</span></div>
          ${cat.items.map((it) => {
            const on = !!state.packing[it.id];
            return `
              <div class="check-row${on ? ' checked' : ''}">
                <button type="button" class="check-tap" data-pack-id="${esc(it.id)}" aria-pressed="${on}">
                  <span class="check-box">${on ? '✓' : ''}</span>
                  <span class="check-label">${esc(it.item)}</span>
                </button>
                <button type="button" class="mini-btn" data-tip-title="${esc(it.item)}" data-tip-body="${esc(it.note)}" aria-label="查看說明">i</button>
              </div>
            `;
          }).join('')}
        `).join('')
      : DATA.checklist.map((it) => {
          const on = !!state.checklist[it.id];
          return `
            <div class="check-row${on ? ' checked' : ''}">
              <button type="button" class="check-tap" data-todo-id="${esc(it.id)}" aria-pressed="${on}">
                <span class="check-box">${on ? '✓' : ''}</span>
                <span class="check-label">[${esc(it.tag)}] ${esc(it.title)}</span>
              </button>
              <button type="button" class="mini-btn" data-tip-title="${esc(it.title)}" data-tip-body="${esc(it.desc)}" aria-label="查看說明">i</button>
            </div>
          `;
        }).join('');

    return `
      <section class="panel">
        <div class="panel-head">
          <h2 class="panel-title">日幣 ⇄ 台幣</h2>
          <button type="button" class="mini-btn${state.splitThree ? ' accent' : ''}" id="btn-split-3">${state.splitThree ? '✓ ÷3 三人均分' : '÷3 三人均分'}</button>
        </div>
        <div class="calc-grid">
          <div>
            <label for="input-jpy" class="copy-k">JPY 日幣 ¥</label>
            <input id="input-jpy" class="calc-input" type="number" inputmode="decimal" value="${esc(state.jpyValue)}">
          </div>
          <div>
            <label for="input-twd" class="copy-k">TWD 台幣 NT$</label>
            <input id="input-twd" class="calc-input" type="number" inputmode="decimal" value="${esc(state.twdValue)}">
          </div>
        </div>
        <div class="chip-row" style="margin-bottom:0;">
          ${[500, 1000, 3000, 5500, 10000].map((v) => `
            <button type="button" class="mini-btn${v === 5500 ? ' accent' : ''}" data-coin="${v}">¥${formatNum(v)}${v === 5500 ? ' 免稅' : ''}</button>
          `).join('')}
        </div>
        <div class="sum-grid">
          <div class="sum-box"><span class="sum-k" id="sum-ll">${ll}</span><span class="sum-v" id="sum-lv">${lv}</span></div>
          <div class="sum-box"><span class="sum-k" id="sum-rl">${rl}</span><span class="sum-v" id="sum-rv">${rv}</span></div>
        </div>
        <div class="rate-row">
          <span>1 ¥ = <input id="input-rate" class="rate-input" type="number" step="0.001" value="${esc(state.rate)}"> NT$</span>
          <button type="button" class="mini-btn" id="btn-live-rate">↻ 更新 (${esc(state.rateUpdated)})</button>
        </div>
      </section>

      <section class="panel">
        <div class="panel-head">
          <h2 class="panel-title">個人檢查清單</h2>
          <span class="chip ok">🔒 僅存本機</span>
        </div>
        <div class="plan-toggle" style="margin-bottom:8px;">
          <button type="button" class="plan-btn${state.toolsListTab === 'packing' ? ' active' : ''}" data-list-tab="packing">🧳 行李 ${donePack}/${totalPack}</button>
          <button type="button" class="plan-btn${state.toolsListTab === 'todo' ? ' active' : ''}" data-list-tab="todo">✅ 行前 ${doneTodo}/${totalTodo}</button>
        </div>
        <div class="progress-row" style="margin-top:0;margin-bottom:10px;">
          <div class="progress-track"><div class="progress-fill" style="width:${curPct}%"></div></div>
          <span class="progress-count">${curDone}/${curTotal}</span>
          <button type="button" class="mini-btn" id="btn-reset-list">重設</button>
        </div>
        ${rowsHtml}
      </section>
    `;
  }

  /* ===== 分頁：記帳（多人動態分帳，跨裝置同步） ===== */
  const EXP_MEMBER_ID_RE = /^[A-Za-z0-9_-]{2,32}$/;
  const EXP_ITEM_ID_RE = /^[A-Za-z0-9_-]{6,64}$/;
  const EXP_MIN_MEMBERS = 2;
  const EXP_MAX_MEMBERS = 12;
  const EXP_DEFAULT_MEMBERS = [
    { id: 'm1', name: '旅伴 1' },
    { id: 'm2', name: '旅伴 2' },
    { id: 'm3', name: '旅伴 3' }
  ];
  const EXP_API = '/api/expenses?trip=202X-05_Sample';
  const EXP_SPLIT_MODES = new Set(['equal', 'exact', 'adjust']);
  const EXP_QUICK = [
    { icon: '🚕', title: '計程車' },
    { icon: '🍜', title: '餐飲' },
    { icon: '🎫', title: '門票' },
    { icon: '🏪', title: '共同採買' }
  ];

  function expenseFileMode() {
    return location.protocol === 'file:';
  }

  function defaultExpMembers() {
    return EXP_DEFAULT_MEMBERS.map((m) => ({ ...m }));
  }

  function cloneExpMembers(list) {
    return (Array.isArray(list) ? list : defaultExpMembers()).map((m) => ({ id: m.id, name: m.name }));
  }

  function hasExpMember(members, id) {
    return Boolean(id) && Array.isArray(members) && members.some((m) => m.id === id);
  }

  function expMemberName(members, id) {
    const found = Array.isArray(members) ? members.find((m) => m.id === id) : null;
    return found ? found.name : id;
  }

  function normalizeExpMembers(raw) {
    if (!Array.isArray(raw) || raw.length < EXP_MIN_MEMBERS || raw.length > EXP_MAX_MEMBERS) return null;
    const seen = new Set();
    const out = [];
    for (let i = 0; i < raw.length; i += 1) {
      const entry = raw[i];
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return null;
      const id = String(entry.id || '').trim();
      const name = String(entry.name == null ? '' : entry.name).trim();
      if (!EXP_MEMBER_ID_RE.test(id) || seen.has(id)) return null;
      if (name.length < 1 || name.length > 20) return null;
      seen.add(id);
      out.push({ id, name });
    }
    return out;
  }

  function emptyLedger() {
    return {
      trip: '202X-05_Sample',
      members: defaultExpMembers(),
      items: [],
      updatedAt: null
    };
  }

  function parseAmount(value) {
    if (typeof value === 'boolean' || value == null) return NaN;
    const raw = typeof value === 'string' ? value.replace(/,/g, '').trim() : value;
    return Number(raw);
  }

  function round2(n) {
    return Math.round(n * 100) / 100;
  }

  /* 以整分（cent）為單位等分，確保 sum(shares) === amount */
  function splitEqual(amount, ids) {
    const out = {};
    if (!ids || !ids.length) return out;
    const cents = Math.round(round2(amount) * 100);
    const base = Math.floor(cents / ids.length);
    let rest = cents - base * ids.length;
    ids.forEach((id) => { out[id] = base / 100; });
    for (let i = 0; i < rest; i += 1) out[ids[i]] = (base + 1) / 100;
    return out;
  }

  /* 依現有 shares 比例縮放到目標金額（最大餘數法，總和精確等於 amount；0 元者自動排除） */
  function scaleShares(shares, amount, ids) {
    const list = ids.filter((id) => Number(shares[id]) > 0);
    if (!list.length) return {};
    const sum = list.reduce((s, id) => s + Number(shares[id]), 0);
    const cents = Math.round(round2(amount) * 100);
    const rows = list.map((id) => {
      const exact = (Number(shares[id]) / sum) * cents;
      return { id, base: Math.floor(exact), frac: exact - Math.floor(exact) };
    });
    let used = rows.reduce((s, r) => s + r.base, 0);
    const order = rows.slice().sort((a, b) => b.frac - a.frac);
    let i = 0;
    while (used < cents && order.length) {
      order[i % order.length].base += 1;
      used += 1;
      i += 1;
    }
    const out = {};
    rows.forEach((r) => { if (r.base > 0) out[r.id] = r.base / 100; });
    return out;
  }

  function sumShares(shares) {
    return Object.values(shares || {}).reduce((s, v) => s + (Number(v) || 0), 0);
  }

  /* 過濾成 API 契約要求的形狀：僅正數成員、四捨五入 2 位 */
  function cleanShares(shares) {
    const out = {};
    Object.entries(shares || {}).forEach(([id, v]) => {
      const n = Number(v);
      if (EXP_MEMBER_ID_RE.test(id) && Number.isFinite(n) && n > 0) out[id] = round2(n);
    });
    return out;
  }

  function sameCents(a, b) {
    return Math.abs(round2(a) - round2(b)) <= 0.01;
  }

  function normalizeExpenseItem(it, requireCreated) {
    if (!it || typeof it !== 'object') return null;
    const id = String(it.id || '');
    if (!EXP_ITEM_ID_RE.test(id)) return null;
    const title = String(it.title || '').trim();
    if (title.length < 1 || title.length > 80) return null;
    const payerId = String(it.payerId || '').trim();
    if (!EXP_MEMBER_ID_RE.test(payerId)) return null;
    const amount = parseAmount(it.amount);
    if (!Number.isFinite(amount) || amount <= 0 || amount > 10000000) return null;
    if (it.currency !== 'JPY' && it.currency !== 'TWD') return null;
    const createdAt = typeof it.createdAt === 'string' ? it.createdAt : '';
    if (requireCreated && !createdAt) return null;
    const splitMode = EXP_SPLIT_MODES.has(it.splitMode) ? it.splitMode : 'equal';
    const shares = cleanShares(it.shares);
    return { id, title, payerId, amount, currency: it.currency, splitMode, shares, createdAt };
  }

  function compareExpenseDesc(a, b) {
    if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt ? 1 : -1;
    return a.id < b.id ? 1 : -1;
  }

  function normalizeLedger(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    const members = normalizeExpMembers(raw.members);
    if (!members || !Array.isArray(raw.items)) return null;
    const seen = new Set();
    const items = [];
    raw.items.forEach((row) => {
      const item = normalizeExpenseItem(row, false);
      if (!item || seen.has(item.id)) return;
      seen.add(item.id);
      items.push(item);
    });
    items.sort(compareExpenseDesc);
    return {
      trip: '202X-05_Sample',
      members,
      items,
      updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : null
    };
  }

  function normalizeQueueOp(op) {
    if (!op || typeof op !== 'object') return null;
    if (op.action === 'add') {
      const item = normalizeExpenseItem(op, true);
      if (!item) return null;
      return { action: 'add', ...item };
    }
    if (op.action === 'update') {
      const item = normalizeExpenseItem(op, false);
      if (!item) return null;
      return { action: 'update', ...item };
    }
    if (op.action === 'delete') {
      const id = String(op.id || '');
      if (!EXP_ITEM_ID_RE.test(id)) return null;
      return { action: 'delete', id };
    }
    if (op.action === 'save_members') {
      const members = normalizeExpMembers(op.members);
      if (!members) return null;
      return { action: 'save_members', members };
    }
    return null;
  }

  function loadExpenseCache() {
    return normalizeLedger(loadJson(STORAGE.ledgerCache, null)) || emptyLedger();
  }

  function loadExpenseQueue() {
    const raw = loadJson(STORAGE.ledgerQueue, []);
    if (!Array.isArray(raw)) return [];
    return raw.map(normalizeQueueOp).filter(Boolean);
  }

  function loadExpenseMe() {
    const v = loadStr(STORAGE.expenseMe, '').trim();
    return EXP_MEMBER_ID_RE.test(v) ? v : '';
  }

  function applyExpenseQueue(base, queue) {
    const view = {
      trip: '202X-05_Sample',
      members: cloneExpMembers(base.members),
      items: base.items.map((it) => ({ ...it })),
      updatedAt: base.updatedAt
    };
    queue.forEach((op) => {
      if (op.action === 'add') {
        if (!view.items.some((it) => it.id === op.id)) {
          view.items.push({
            id: op.id,
            title: op.title,
            payerId: op.payerId,
            amount: op.amount,
            currency: op.currency,
            splitMode: op.splitMode,
            shares: { ...op.shares },
            createdAt: op.createdAt
          });
        }
      } else if (op.action === 'update') {
        const idx = view.items.findIndex((it) => it.id === op.id);
        const next = {
          id: op.id,
          title: op.title,
          payerId: op.payerId,
          amount: op.amount,
          currency: op.currency,
          splitMode: op.splitMode,
          shares: { ...op.shares },
          createdAt: idx >= 0 ? view.items[idx].createdAt : op.createdAt
        };
        if (idx >= 0) view.items[idx] = next;
        else view.items.push(next);
      } else if (op.action === 'delete') {
        view.items = view.items.filter((it) => it.id !== op.id);
      } else if (op.action === 'save_members') {
        const members = normalizeExpMembers(op.members);
        if (members) view.members = members;
      }
    });
    view.items.sort(compareExpenseDesc);
    return view;
  }

  function reconcileExpenseChoice(pruneMe) {
    const members = expense.view.members;
    if (pruneMe && expense.me && !hasExpMember(members, expense.me)) {
      expense.me = '';
      saveStr(STORAGE.expenseMe, '');
    }
    if (!hasExpMember(members, expense.draft.payerId)) {
      expense.draft.payerId = hasExpMember(members, expense.me) ? expense.me : members[0].id;
    }
  }

  function recomputeExpenseView(pruneMe) {
    expense.view = applyExpenseQueue(expense.base, expense.queue);
    reconcileExpenseChoice(Boolean(pruneMe));
    if (expense.split) pruneSplitDraft();
  }

  function emptySplitDraft() {
    return { mode: 'equal', ids: [], exact: {}, adjust: {}, signs: {} };
  }

  function resetSplitDraft(ids) {
    expense.split = { mode: 'equal', ids: ids.slice(), exact: {}, adjust: {}, signs: {} };
  }

  /* 成員名單變動後，把分帳草稿收斂回現有成員 */
  function pruneSplitDraft() {
    const s = expense.split;
    const ids = expense.view.members.map((m) => m.id);
    s.ids = ids.filter((id) => s.ids.includes(id));
    ["exact", "adjust", "signs"].forEach((field) => {
      Object.keys(s[field]).forEach((id) => { if (!ids.includes(id)) delete s[field][id]; });
    });
    if (s.mode === 'equal' && !s.ids.length) s.ids = ids.slice();
  }

  function initExpense() {
    const base = loadExpenseCache();
    const queue = loadExpenseQueue();
    const view = applyExpenseQueue(base, queue);
    const me = loadExpenseMe();
    expense = {
      me,
      picking: false,
      renaming: false,
      synced: false,
      lastAddAt: 0,
      base,
      queue,
      view,
      editingId: '',
      draft: { payerId: me || view.members[0].id, title: '', amount: '', currency: 'JPY' },
      split: emptySplitDraft(),
      memberDraft: cloneExpMembers(view.members)
    };
    resetSplitDraft(view.members.map((m) => m.id));
  }

  function usedExpMemberIds() {
    const set = new Set();
    (expense.view.items || []).forEach((it) => {
      if (!it) return;
      if (it.payerId) set.add(it.payerId);
      Object.keys(it.shares || {}).forEach((id) => { if (Number(it.shares[id]) > 0) set.add(id); });
    });
    return set;
  }

  function makeExpMemberId(list) {
    const taken = new Set((list || []).map((m) => m.id));
    for (let i = 0; i < 20; i += 1) {
      const id = `m_${Date.now().toString(36).slice(-4)}${Math.random().toString(36).slice(2, 5)}`;
      if (EXP_MEMBER_ID_RE.test(id) && !taken.has(id)) return id;
    }
    return `m_${Date.now()}`;
  }

  function nextExpMemberName(list) {
    const names = new Set((list || []).map((m) => String(m.name || '').trim()));
    for (let n = 1; n <= 99; n += 1) {
      const candidate = `旅伴 ${n}`;
      if (!names.has(candidate)) return candidate;
    }
    return `旅伴 ${(list || []).length + 1}`;
  }

  function newExpenseId() {
    let rand = '';
    if (window.crypto && crypto.getRandomValues) {
      const bytes = new Uint8Array(4);
      crypto.getRandomValues(bytes);
      rand = Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join('');
    } else {
      rand = Math.random().toString(16).slice(2, 10).padEnd(8, '0');
    }
    return `exp_${Date.now()}_${rand}`;
  }

  function money(amount, currency) {
    const n = Number(amount);
    const v = Number.isFinite(n) ? n : 0;
    const rounded = Math.round(v * 100) / 100;
    const intLike = Math.abs(rounded - Math.round(rounded)) < 0.001;
    const text = formatNum(intLike ? Math.round(rounded) : rounded, intLike ? 0 : 2);
    return currency === 'TWD' ? `NT$${text}` : `¥${text}`;
  }

  /* 取得單筆帳目在各成員間的應分攤額；舊資料沒有 shares 時退回全員平分 */
  function itemShares(it, ids) {
    const valid = ids.filter((id) => Number(it.shares && it.shares[id]) > 0);
    if (valid.length) {
      const out = {};
      valid.forEach((id) => { out[id] = Number(it.shares[id]); });
      return out;
    }
    return splitEqual(it.amount, ids);
  }

  /* 結算：回傳每位成員的墊付、應分攤與淨額，以及最少轉帳筆數 */
  function settleItems(items, members, currency, rate) {
    const ids = members.map((m) => m.id);
    const paid = {};
    const owed = {};
    ids.forEach((id) => { paid[id] = 0; owed[id] = 0; });
    let total = 0;
    (items || []).forEach((it) => {
      if (!it || !Object.prototype.hasOwnProperty.call(paid, it.payerId)) return;
      let amt = null;
      if (currency === 'MERGED') amt = it.currency === 'JPY' ? it.amount * rate : it.amount;
      else if (it.currency === currency) amt = it.amount;
      if (amt === null) return;
      total += amt;
      paid[it.payerId] += amt;
      const ratio = it.amount > 0 ? amt / it.amount : 0;
      Object.entries(itemShares(it, ids)).forEach(([id, v]) => {
        if (Object.prototype.hasOwnProperty.call(owed, id)) owed[id] += v * ratio;
      });
    });
    const bal = {};
    ids.forEach((id) => { bal[id] = paid[id] - owed[id]; });
    const net = { ...bal };
    const transfers = [];
    const maxSteps = Math.max(6, ids.length * 3);
    for (let guard = 0; guard < maxSteps; guard += 1) {
      let debtor = null;
      let creditor = null;
      ids.forEach((id) => {
        if (bal[id] < -0.5 && (debtor === null || bal[id] < bal[debtor])) debtor = id;
        if (bal[id] > 0.5 && (creditor === null || bal[id] > bal[creditor])) creditor = id;
      });
      if (!debtor || !creditor) break;
      const amt = Math.round(Math.min(-bal[debtor], bal[creditor]));
      if (amt < 1) break;
      transfers.push({ from: debtor, to: creditor, amount: amt, currency: currency === 'MERGED' ? 'TWD' : currency });
      bal[debtor] += amt;
      bal[creditor] -= amt;
    }
    return { paid, owed, bal: net, total, transfers };
  }

  function expenseStatus() {
    if (expenseFileMode()) return { key: 'local', label: '本機', aria: '本機模式' };
    if (expense.queue.length > 0 || !expense.synced) return { key: 'wait', label: '待同步', aria: '待同步' };
    return { key: 'ok', label: '已同步', aria: '已同步' };
  }

  function renderExpensesIfActive(preserve) {
    if (!expense || state.tab !== 'expenses') return;
    const y = window.scrollY;
    let id = '';
    let start = null;
    let end = null;
    const active = document.activeElement;
    if (preserve && active && active.id) {
      id = active.id;
      if (typeof active.selectionStart === 'number') {
        start = active.selectionStart;
        end = active.selectionEnd;
      }
    }
    renderMain();
    if (id) {
      const next = document.getElementById(id);
      if (next) {
        try { next.focus({ preventScroll: true }); } catch { next.focus(); }
        if (start !== null && next.setSelectionRange) {
          try { next.setSelectionRange(start, end); } catch { /* 還原游標失敗時維持重新繪製 */ }
        }
      }
    }
    if (preserve) window.scrollTo(0, y);
    refreshSplitIndicators();
  }

  function persistExpenseQueue() {
    saveJson(STORAGE.ledgerQueue, expense.queue);
    if (expense.queue.length) expense.synced = false;
    recomputeExpenseView();
  }

  async function postExpense(op) {
    const res = await fetch(EXP_API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      cache: 'no-store',
      body: JSON.stringify(op)
    });
    const raw = await res.json().catch(() => null);
    if (!res.ok) {
      return { ok: false, status: res.status, code: raw && raw.error ? raw.error : 'post' };
    }
    const ledger = normalizeLedger(raw);
    if (!ledger) throw new Error('shape');
    return { ok: true, status: res.status, ledger };
  }

  async function getExpenseLedger() {
    const res = await fetch(EXP_API, { cache: 'no-store' });
    if (!res.ok) throw new Error('get');
    const ledger = normalizeLedger(await res.json());
    if (!ledger) throw new Error('shape');
    return ledger;
  }

  async function flushExpenseQueue() {
    if (expenseFileMode() || !navigator.onLine) return;
    while (expense.queue.length && navigator.onLine) {
      const op = expense.queue[0];
      let result;
      try {
        result = await postExpense(op);
      } catch {
        return;
      }
      if (result.ok) {
        const idx = expense.queue.indexOf(op);
        if (idx >= 0) expense.queue.splice(idx, 1);
        expense.base = result.ledger;
        saveJson(STORAGE.ledgerCache, expense.base);
        saveJson(STORAGE.ledgerQueue, expense.queue);
        recomputeExpenseView(true);
        if (!expense.queue.length) expense.synced = true;
      } else if (result.status >= 400 && result.status < 500) {
        const idx = expense.queue.indexOf(op);
        if (idx >= 0) expense.queue.splice(idx, 1);
        saveJson(STORAGE.ledgerQueue, expense.queue);
        recomputeExpenseView(true);
        showToast(result.code === 'member_in_use' ? '有帳目者無法移除' : '已重新同步最新帳本');
      } else {
        return;
      }
    }
  }

  async function pullExpenseLedger() {
    if (expenseFileMode() || !navigator.onLine) return;
    try {
      expense.base = await getExpenseLedger();
      saveJson(STORAGE.ledgerCache, expense.base);
      recomputeExpenseView(true);
      if (!expense.queue.length) expense.synced = true;
    } catch { /* 沿用本機帳本 */ }
  }

  function syncExpenses() {
    if (!expense) return Promise.resolve();
    if (expenseFileMode()) {
      renderExpensesIfActive(true);
      return Promise.resolve();
    }
    if (!navigator.onLine) {
      renderExpensesIfActive(true);
      return Promise.resolve();
    }
    const job = expenseSyncChain.then(async () => {
      await flushExpenseQueue();
      await pullExpenseLedger();
      renderExpensesIfActive(true);
    }).catch(() => {
      renderExpensesIfActive(true);
    });
    expenseSyncChain = job.then(() => {}, () => {});
    return job;
  }

  function setExpenseMe(id) {
    if (!hasExpMember(expense.view.members, id)) return;
    expense.me = id;
    saveStr(STORAGE.expenseMe, id);
    expense.picking = false;
    expense.draft.payerId = id;
    renderExpensesIfActive(false);
  }

  function readMemberDraftInputs() {
    expense.memberDraft.forEach((m) => {
      const el = document.getElementById(`exp-name-${m.id}`);
      if (el) m.name = el.value;
    });
  }

  function addMemberDraft() {
    readMemberDraftInputs();
    if (expense.memberDraft.length >= EXP_MAX_MEMBERS) {
      showToast(`最多 ${EXP_MAX_MEMBERS} 人`);
      return;
    }
    const next = { id: makeExpMemberId(expense.memberDraft), name: nextExpMemberName(expense.memberDraft) };
    expense.memberDraft.push(next);
    renderExpensesIfActive(false);
    const inp = document.getElementById(`exp-name-${next.id}`);
    if (inp) {
      inp.focus();
      try { inp.select(); } catch {}
    }
  }

  function removeMemberDraft(id) {
    readMemberDraftInputs();
    if (expense.memberDraft.length <= EXP_MIN_MEMBERS) {
      showToast(`至少 ${EXP_MIN_MEMBERS} 人`);
      return;
    }
    if (usedExpMemberIds().has(id)) {
      showToast('有帳目者無法移除');
      return;
    }
    expense.memberDraft = expense.memberDraft.filter((m) => m.id !== id);
    renderExpensesIfActive(false);
  }

  /* 把畫面輸入值同步回 draft（重繪前呼叫，避免內容遺失） */
  function syncDraftInputs() {
    const titleEl = document.getElementById('exp-title');
    const amountEl = document.getElementById('exp-amount');
    if (titleEl) expense.draft.title = titleEl.value;
    if (amountEl) expense.draft.amount = amountEl.value;
  }

  function readSplitInputs() {
    const s = expense.split;
    if (s.mode === 'exact') {
      expense.view.members.forEach((m) => {
        const el = document.getElementById(`exp-share-${m.id}`);
        if (el) s.exact[m.id] = el.value;
      });
    } else if (s.mode === 'adjust') {
      expense.view.members.forEach((m) => {
        const el = document.getElementById(`exp-adj-${m.id}`);
        if (el) s.adjust[m.id] = Number(el.value) || 0;
      });
    }
  }

  function adjustSigned(id) {
    const mag = Math.abs(Number(expense.split.adjust[id]) || 0);
    return expense.split.signs[id] === -1 ? -mag : mag;
  }

  /* 指定金額草稿只保留目前成員的正數值 */
  function exactShares() {
    const ids = new Set(expense.view.members.map((m) => m.id));
    const out = {};
    Object.entries(cleanShares(expense.split.exact)).forEach(([id, v]) => {
      if (ids.has(id)) out[id] = v;
    });
    return out;
  }

  /* 依模式算出 localStorage/API 契約所需的 shares 與 splitMode */
  function buildShares(amount) {
    const s = expense.split;
    const ids = expense.view.members.map((m) => m.id);
    if (s.mode === 'equal') {
      const picked = ids.filter((id) => s.ids.includes(id));
      const use = picked.length ? picked : ids;
      return { splitMode: 'equal', shares: splitEqual(amount, use) };
    }
    if (s.mode === 'exact') {
      return { splitMode: 'exact', shares: exactShares() };
    }
    const adj = {};
    ids.forEach((id) => {
      const n = adjustSigned(id);
      if (n !== 0) adj[id] = n;
    });
    const totalAdj = Object.values(adj).reduce((sum, v) => sum + v, 0);
    const remaining = round2(amount - totalAdj);
    const base = splitEqual(remaining, ids);
    const shares = {};
    ids.forEach((id) => {
      const v = round2((adj[id] || 0) + (base[id] || 0));
      if (v > 0) shares[id] = v;
    });
    return { splitMode: 'adjust', shares };
  }

  function splitProblem(amount, built, adjustmentTooBig) {
    const ids = expense.view.members.map((m) => m.id);
    if (adjustmentTooBig) return '加減總額超過金額';
    if (!Object.keys(built.shares).length) return '請至少填一位分攤';
    const sum = sumShares(built.shares);
    if (!sameCents(sum, amount)) {
      return sum > amount ? `超出 ${money(sum - amount, expense.draft.currency)}` : `還差 ${money(amount - sum, expense.draft.currency)}`;
    }
    if (Object.keys(built.shares).some((id) => !ids.includes(id))) return '有成員已不在名單';
    return '';
  }

  function cancelEdit() {
    expense.editingId = '';
    expense.draft.title = '';
    expense.draft.amount = '';
    resetSplitDraft(expense.view.members.map((m) => m.id));
    renderExpensesIfActive(true);
    const title = document.getElementById('exp-title');
    if (title) title.focus({ preventScroll: true });
  }

  function startEdit(id) {
    const it = expense.view.items.find((row) => row.id === id);
    if (!it) return;
    readSplitInputs();
    expense.editingId = it.id;
    expense.draft.title = it.title;
    expense.draft.amount = String(it.amount);
    expense.draft.currency = it.currency;
    expense.draft.payerId = it.payerId;
    const ids = expense.view.members.map((m) => m.id);
    const shareIds = Object.keys(it.shares || {}).filter((mid) => ids.includes(mid) && Number(it.shares[mid]) > 0);
    expense.split = { mode: 'equal', ids: ids.slice(), exact: {}, adjust: {}, signs: {} };
    if (it.splitMode !== 'equal' && shareIds.length) {
      expense.split.mode = 'exact';
      shareIds.forEach((mid) => { expense.split.exact[mid] = String(it.shares[mid]); });
    } else if (shareIds.length) {
      expense.split.ids = shareIds;
    }
    renderExpensesIfActive(false);
    const form = document.getElementById('exp-add-panel');
    if (form && form.scrollIntoView) form.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
  }

  function submitExpense() {
    const now = Date.now();
    if (now - expense.lastAddAt < 450) return;
    syncDraftInputs();
    readSplitInputs();
    const title = expense.draft.title.trim();
    const amount = parseAmount(expense.draft.amount);
    const members = expense.view.members;
    const payerId = hasExpMember(members, expense.draft.payerId)
      ? expense.draft.payerId
      : (hasExpMember(members, expense.me) ? expense.me : members[0].id);
    const currency = expense.draft.currency === 'TWD' ? 'TWD' : 'JPY';
    if (title.length < 1 || title.length > 80) { showToast('請填項目'); return; }
    if (!Number.isFinite(amount) || amount <= 0 || amount > 10000000) { showToast('請填金額'); return; }
    const built = buildShares(amount);
    const adjSum = expense.split.mode === 'adjust'
      ? members.reduce((s, m) => s + adjustSigned(m.id), 0)
      : 0;
    if (expense.split.mode === 'adjust') {
      const base = splitEqual(round2(amount - adjSum), members.map((m) => m.id));
      const negative = members.some((m) => round2(adjustSigned(m.id) + (base[m.id] || 0)) <= 0);
      if (negative) { showToast('有人分攤變成 0 或負數，請調小加減'); return; }
    }
    const problem = splitProblem(amount, built, adjSum > amount);
    if (problem) { showToast(problem); return; }
    expense.lastAddAt = now;
    if (expense.editingId) {
      const id = expense.editingId;
      if (!expense.view.items.some((row) => row.id === id)) {
        showToast('這筆已不存在，請重新整理');
        expense.editingId = '';
        renderExpensesIfActive(true);
        return;
      }
      const existing = expense.view.items.find((row) => row.id === id);
      const createdAt = existing ? existing.createdAt : new Date().toISOString();
      const fields = { id, title, payerId, amount, currency, splitMode: built.splitMode, shares: built.shares, createdAt };
      const pending = expense.queue.findIndex((op) => op.action === 'add' && op.id === id);
      const inBase = expense.base.items.some((row) => row.id === id);
      if (pending >= 0 && !inBase) {
        expense.queue[pending] = { action: 'add', ...fields };
      } else {
        const upd = expense.queue.findIndex((op) => op.action === 'update' && op.id === id);
        const op = { action: 'update', ...fields };
        if (upd >= 0) expense.queue[upd] = op;
        else expense.queue.push(op);
      }
      expense.editingId = '';
      expense.draft.title = '';
      expense.draft.amount = '';
      resetSplitDraft(members.map((m) => m.id));
      persistExpenseQueue();
      renderExpensesIfActive(false);
      showToast('已儲存修改');
      syncExpenses();
      return;
    }
    expense.queue.push({
      action: 'add',
      id: newExpenseId(),
      title,
      payerId,
      amount,
      currency,
      splitMode: built.splitMode,
      shares: built.shares,
      createdAt: new Date().toISOString()
    });
    expense.draft.title = '';
    expense.draft.amount = '';
    expense.draft.payerId = hasExpMember(members, expense.me) ? expense.me : payerId;
    resetSplitDraft(members.map((m) => m.id));
    persistExpenseQueue();
    renderExpensesIfActive(false);
    syncExpenses();
  }

  function deleteExpense(id) {
    if (!expense.view.items.some((it) => it.id === id)) return;
    if (expense.editingId === id) {
      expense.editingId = '';
      expense.draft.title = '';
      expense.draft.amount = '';
      resetSplitDraft(expense.view.members.map((m) => m.id));
    }
    const pendingAdd = expense.queue.findIndex((op) => op.action === 'add' && op.id === id);
    const inBase = expense.base.items.some((it) => it.id === id);
    if (pendingAdd >= 0 && !inBase) {
      expense.queue.splice(pendingAdd, 1);
      persistExpenseQueue();
      if (!expense.queue.length && expense.base.updatedAt) expense.synced = true;
      renderExpensesIfActive(true);
      syncExpenses();
      return;
    }
    if (pendingAdd >= 0) expense.queue.splice(pendingAdd, 1);
    expense.queue.push({ action: 'delete', id });
    persistExpenseQueue();
    renderExpensesIfActive(true);
    syncExpenses();
  }

  function saveMemberNames() {
    readMemberDraftInputs();
    const members = normalizeExpMembers(expense.memberDraft);
    if (!members) { showToast(`人數 ${EXP_MIN_MEMBERS}–${EXP_MAX_MEMBERS}、名稱 1–20 字`); return; }
    const nextIds = new Set(members.map((m) => m.id));
    for (const memberId of usedExpMemberIds()) {
      if (!nextIds.has(memberId)) { showToast('有帳目者無法移除'); return; }
    }
    /* 原本全選就維持全選（含新成員）；只選部分人時僅保留仍在名單者 */
    const prevIds = expense.view.members.map((m) => m.id);
    const wasAllPicked = prevIds.length > 0 && prevIds.every((id) => expense.split.ids.includes(id));
    expense.renaming = false;
    const last = expense.queue[expense.queue.length - 1];
    if (last && last.action === 'save_members') {
      expense.queue[expense.queue.length - 1] = { action: 'save_members', members };
    } else {
      expense.queue.push({ action: 'save_members', members });
    }
    persistExpenseQueue();
    recomputeExpenseView(true);
    pruneSplitDraft();
    if (wasAllPicked) expense.split.ids = expense.view.members.map((m) => m.id);
    renderExpensesIfActive(false);
    showToast(`已更新成員（${members.length} 人）`);
    syncExpenses();
  }

  function renderMemberPills(attr, selected) {
    return `<div class="exp-pills">${expense.view.members.map((m) => {
      const on = selected === m.id;
      return `<button type="button" class="exp-pill${on ? ' on' : ''}" ${attr}="${esc(m.id)}" aria-pressed="${on}" title="${esc(m.name)}">${esc(m.name)}</button>`;
    }).join('')}</div>`;
  }

  function renderExpenseIdentity() {
    const status = expenseStatus();
    const members = expense.view.members;
    const count = members.length;
    const renameBtn = `<button type="button" class="mini-btn" id="btn-exp-rename">${expense.renaming ? '關閉' : `成員(${count})`}</button>`;
    let body;
    if (!expense.me || !hasExpMember(members, expense.me)) {
      body = `
        <div class="exp-ask-row">
          <span class="exp-ask">這支手機是誰？</span>
          ${renameBtn}
        </div>
        ${renderMemberPills('data-exp-pick', '')}
      `;
    } else {
      const name = expMemberName(members, expense.me);
      body = `
        <div class="exp-id-bar">
          <span class="exp-who" aria-label="本機：${esc(name)}">👤 ${esc(name)}</span>
          <button type="button" class="mini-btn" id="btn-exp-switch" aria-pressed="${expense.picking}">切換</button>
          ${renameBtn}
          <button type="button" class="mini-btn" id="btn-exp-sync" aria-label="↻ 同步">↻</button>
          <span class="exp-sync ${status.key}" role="status" aria-label="${esc(status.aria)}"><i aria-hidden="true"></i>${esc(status.label)}</span>
        </div>
        ${expense.picking ? `<div class="exp-pick">${renderMemberPills('data-exp-pick', expense.me)}</div>` : ''}
      `;
    }
    let rename = '';
    if (expense.renaming) {
      const used = usedExpMemberIds();
      const draft = expense.memberDraft;
      const canRemove = draft.length > EXP_MIN_MEMBERS;
      const canAdd = draft.length < EXP_MAX_MEMBERS;
      rename = `
        <div class="exp-rename">
          ${draft.map((m, idx) => {
            const locked = used.has(m.id);
            const disabled = !canRemove || locked;
            const reason = locked ? '已有帳目，無法移除' : (!canRemove ? `至少 ${EXP_MIN_MEMBERS} 人` : `移除成員 ${idx + 1}`);
            return `
              <div class="exp-member-row">
                <input id="exp-name-${esc(m.id)}" data-exp-name="${esc(m.id)}" maxlength="20" autocomplete="off" aria-label="成員 ${idx + 1}" placeholder="旅伴 ${idx + 1}" value="${esc(m.name || '')}">
                <button type="button" class="exp-member-rm" data-exp-member-rm="${esc(m.id)}" ${disabled ? 'disabled' : ''} title="${esc(reason)}" aria-label="${esc(reason)}">✕</button>
              </div>
            `;
          }).join('')}
          <div class="exp-member-actions">
            <button type="button" class="mini-btn exp-add-member" id="btn-exp-member-add" ${canAdd ? '' : 'disabled'}>${canAdd ? '＋ 新增成員' : `上限 ${EXP_MAX_MEMBERS} 人`}</button>
            <button type="button" class="mini-btn accent exp-rename-save" id="btn-exp-rename-save">儲存（${draft.length} 人）</button>
          </div>
          <p class="exp-member-hint">${EXP_MIN_MEMBERS}–${EXP_MAX_MEMBERS} 人動態平分；已有帳目者無法移除</p>
        </div>
      `;
    }
    return `<section class="panel exp-panel">${body}${rename}</section>`;
  }

  function splitModeTabs() {
    const modes = [
      { id: 'equal', label: '平分' },
      { id: 'exact', label: '指定金額' },
      { id: 'adjust', label: '微調 +/-' }
    ];
    const open = Boolean(expense.helpOpen);
    return `
      <div class="exp-modes-row">
        <div class="exp-modes" role="group" aria-label="分帳方式">${modes.map((m) => `
          <button type="button" class="exp-mode${expense.split.mode === m.id ? ' on' : ''}" data-exp-mode="${m.id}" aria-pressed="${expense.split.mode === m.id}">${m.label}</button>
        `).join('')}</div>
        <button type="button" class="exp-help-btn${open ? ' on' : ''}" id="btn-exp-help" aria-label="記帳使用說明" aria-expanded="${open}" title="記帳使用說明">?</button>
      </div>
      ${open ? `
        <div class="exp-help" role="note" aria-label="記帳使用說明">
          <div class="exp-help-item"><span class="exp-help-tag">平分</span>點人頭排除沒參加者（留 1 人＝單獨代墊）</div>
          <div class="exp-help-item"><span class="exp-help-tag">指定金額</span>各填各的；「填剩餘」免心算，「按比例攤差」攤稅</div>
          <div class="exp-help-item"><span class="exp-help-tag">微調 +/-</span>多數平分，僅少數人填 ＋多算／−少算，餘額自動平分</div>
          <div class="exp-help-item"><span class="exp-help-tag">改／刪／結算</span>點 ✎ 編輯、✕ 刪除；結算可切「合併台幣」貼 LINE</div>
        </div>
      ` : ''}
    `;
  }

  function equalSelection() {
    const ids = expense.view.members.map((m) => m.id);
    const picked = ids.filter((id) => expense.split.ids.includes(id));
    return picked.length ? picked : ids;
  }

  function renderEqualBody(ccy) {
    const picked = equalSelection();
    const amount = parseAmount(expense.draft.amount);
    const names = picked.map((id) => expMemberName(expense.view.members, id));
    let hint;
    if (picked.length === 1) hint = `僅 ${names[0]} 負擔`;
    else if (Number.isFinite(amount) && amount > 0) hint = `÷${picked.length} ${money(splitEqual(amount, picked)[picked[0]], ccy)}`;
    else hint = `${picked.length} 人平分`;
    return `
      <div class="exp-members" role="group" aria-label="平分成員">
        ${expense.view.members.map((m) => {
          const on = picked.includes(m.id);
          return `<button type="button" class="exp-pill${on ? ' on' : ''}" data-exp-member="${esc(m.id)}" aria-pressed="${on}" title="${esc(m.name)}">${esc(m.name)}</button>`;
        }).join('')}
      </div>
      <div class="exp-hint" id="exp-split-hint">${esc(hint)}</div>
    `;
  }

  function renderExactBody(ccy) {
    const rows = expense.view.members.map((m) => {
      const val = expense.split.exact[m.id] == null ? '' : String(expense.split.exact[m.id]);
      return `
        <div class="exp-share-row">
          <span class="exp-share-name" title="${esc(m.name)}">${esc(m.name)}</span>
          <input id="exp-share-${esc(m.id)}" class="exp-share-input" data-exp-share="${esc(m.id)}" inputmode="decimal" autocomplete="off" placeholder="0" aria-label="${esc(m.name)} 分攤金額" value="${esc(val)}">
          <button type="button" class="mini-btn exp-fill" data-exp-fill="${esc(m.id)}">填剩餘</button>
        </div>
      `;
    }).join('');
    return `
      <div class="exp-shares">${rows}</div>
      <div class="exp-balance" id="exp-balance" role="status" aria-live="polite">已吻合</div>
      <div class="exp-split-tools">
        <button type="button" class="mini-btn" id="btn-exp-scale" hidden>按比例攤差</button>
        <button type="button" class="mini-btn" id="btn-exp-fill-amount" hidden>帶入合計</button>
        <span class="exp-split-note">${ccy === 'JPY' ? '稅金／服務費可按比例攤' : '小費／折扣可按比例攤'}</span>
      </div>
    `;
  }

  function renderAdjustBody(ccy) {
    const s = expense.split;
    const rows = expense.view.members.map((m) => {
      const neg = s.signs[m.id] === -1;
      const mag = Number(s.adjust[m.id]) ? String(Math.abs(Number(s.adjust[m.id]))) : '';
      return `
        <div class="exp-share-row has-sign">
          <button type="button" class="exp-sign${neg ? ' neg' : ''}" data-exp-adjsign="${esc(m.id)}" aria-label="${esc(m.name)} 加減切換" aria-pressed="${neg}">${neg ? '−' : '+'}</button>
          <span class="exp-share-name" title="${esc(m.name)}">${esc(m.name)}</span>
          <input id="exp-adj-${esc(m.id)}" class="exp-share-input" data-exp-adj="${esc(m.id)}" inputmode="decimal" autocomplete="off" placeholder="0" aria-label="${esc(m.name)} 加減金額" value="${esc(mag)}">
          <span class="exp-share-prev" data-exp-prev="${esc(m.id)}"></span>
        </div>
      `;
    }).join('');
    return `
      <div class="exp-shares">${rows}</div>
      <div class="exp-balance" id="exp-balance" role="status" aria-live="polite"></div>
      <p class="exp-split-note">差異加減後，剩餘由 ${expense.view.members.length} 人平均分攤</p>
    `;
  }

  function renderExpenseAdd() {
    const ccy = expense.draft.currency === 'TWD' ? 'TWD' : 'JPY';
    const editing = Boolean(expense.editingId);
    const editingItem = editing ? expense.view.items.find((it) => it.id === expense.editingId) : null;
    const members = expense.view.members;
    const payerId = hasExpMember(members, expense.draft.payerId)
      ? expense.draft.payerId
      : (hasExpMember(members, expense.me) ? expense.me : members[0].id);
    let body;
    if (expense.split.mode === 'exact') body = renderExactBody(ccy);
    else if (expense.split.mode === 'adjust') body = renderAdjustBody(ccy);
    else body = renderEqualBody(ccy);
    return `
      <section class="panel exp-panel" id="exp-add-panel">
        ${editing ? `
          <div class="exp-editing">
            <span class="exp-editing-label" title="${esc(editingItem ? editingItem.title : '')}">編輯中：${esc(editingItem ? editingItem.title : '')}</span>
            <button type="button" class="mini-btn" id="btn-exp-cancel-edit">取消</button>
          </div>
        ` : ''}
        ${renderMemberPills('data-exp-payer', payerId)}
        <div class="exp-chips">
          ${EXP_QUICK.map((q) => `<button type="button" class="exp-chip" data-exp-quick="${esc(q.title)}">${q.icon} ${esc(q.title)}</button>`).join('')}
        </div>
        <input id="exp-title" class="exp-input" maxlength="80" autocomplete="off" placeholder="項目" aria-label="項目" value="${esc(expense.draft.title)}">
        <div class="exp-amt-row">
          <input id="exp-amount" class="exp-input" inputmode="decimal" autocomplete="off" placeholder="金額" aria-label="金額" value="${esc(expense.draft.amount)}">
          <div class="exp-ccy" role="group" aria-label="幣別">
            <button type="button" class="exp-ccy-btn${ccy === 'JPY' ? ' on' : ''}" data-exp-ccy="JPY" aria-pressed="${ccy === 'JPY'}">JPY ¥</button>
            <button type="button" class="exp-ccy-btn${ccy === 'TWD' ? ' on' : ''}" data-exp-ccy="TWD" aria-pressed="${ccy === 'TWD'}">TWD NT$</button>
          </div>
        </div>
        ${splitModeTabs()}
        ${body}
        <button type="button" class="exp-submit" id="btn-exp-add">${editing ? '儲存修改' : (expense.split.mode === 'equal' ? `＋ 記一筆 (÷${equalSelection().length})` : '＋ 記一筆')}</button>
      </section>
    `;
  }

  /* 一次算好結算（畫面與複製共用）：units 是各幣別區塊，成員數字為同長度陣列 */
  function buildSettlement(merged) {
    const items = expense.view.items;
    const members = expense.view.members;
    const jpy = settleItems(items, members, 'JPY', state.rate);
    const twd = settleItems(items, members, 'TWD', state.rate);
    const units = [];
    if (merged) {
      const all = settleItems(items, members, 'MERGED', state.rate);
      units.push({ currency: 'TWD', ...all });
    } else {
      if (jpy.total > 0) units.push({ currency: 'JPY', ...jpy });
      if (twd.total > 0) units.push({ currency: 'TWD', ...twd });
      if (!units.length) units.push({ currency: 'JPY', ...jpy });
    }
    const rows = members.map((m) => ({
      id: m.id,
      name: m.name,
      paid: units.map((u) => u.paid[m.id]),
      owed: units.map((u) => u.owed[m.id]),
      bal: units.map((u) => u.bal[m.id])
    }));
    return {
      merged,
      units,
      rows,
      jpyTotal: jpy.total,
      twdTotal: twd.total,
      mergedTotal: merged ? units[0].total : jpy.total * state.rate + twd.total,
      transfers: units.reduce((acc, u) => acc.concat(u.transfers), [])
    };
  }

  function settlementText(settle) {
    const lines = [`【${DATA.meta.title} 分帳】${settle.merged ? '合併台幣' : '分幣別結算'}`];
    if (settle.merged) {
      lines.push(`匯率 1¥≈${state.rate}NT$｜合計 ${money(settle.mergedTotal, 'TWD')}`);
    } else {
      lines.push(`日幣 ${money(settle.jpyTotal, 'JPY')}｜台幣 ${money(settle.twdTotal, 'TWD')}`);
    }
    settle.rows.forEach((row) => {
      const parts = settle.units.map((u, i) => {
        const b = row.bal[i];
        const tag = b > 0.5 ? `代墊 +${money(b, u.currency)}` : (b < -0.5 ? `應付 −${money(-b, u.currency)}` : '已平');
        return `${tag}`;
      });
      lines.push(`${row.name}：${parts.join('｜')}`);
    });
    if (settle.transfers.length) {
      lines.push('— 轉帳 —');
      settle.transfers.forEach((tr) => {
        lines.push(`${expMemberName(expense.view.members, tr.from)} → ${expMemberName(expense.view.members, tr.to)} ${money(tr.amount, tr.currency)}`);
      });
    } else {
      lines.push('— 不用轉帳 —');
    }
    return lines.join('\n');
  }

  function renderExpenseSettlement() {
    const merged = state.expMergeTwd === true;
    const settle = buildSettlement(merged);
    const css = (v) => (v > 0.5 ? ' pos' : (v < -0.5 ? ' neg' : ''));
    const cells = settle.rows.map((row) => {
      const isMe = expense.me === row.id;
      const line = (list) => list.map((v, i) => `<span class="exp-paid-amt">${money(v, settle.units[i].currency)}</span>`).join('');
      const nets = row.bal.map((v, i) => `<span class="exp-net${css(v)}">${v > 0.5 ? '+' : (v < -0.5 ? '−' : '')}${money(Math.abs(v), settle.units[i].currency)}</span>`).join('');
      return `
        <div class="exp-paid-cell${isMe ? ' me' : ''}">
          <span class="exp-paid-name">${esc(row.name)}</span>
          <div class="exp-paid-line"><span class="exp-paid-k">墊</span>${line(row.paid)}</div>
          <div class="exp-paid-line"><span class="exp-paid-k">花</span>${line(row.owed)}</div>
          <div class="exp-paid-line"><span class="exp-paid-k">淨</span>${nets}</div>
        </div>
      `;
    }).join('');

    const transfers = settle.transfers.map((tr) => `
      <div class="exp-xfer">
        <span class="exp-xfer-name">${esc(expMemberName(expense.view.members, tr.from))}</span>
        <span class="exp-xfer-arrow" aria-hidden="true">→</span>
        <span class="exp-xfer-name">${esc(expMemberName(expense.view.members, tr.to))}</span>
        <span class="exp-xfer-amt">${money(tr.amount, tr.currency)}</span>
      </div>
    `).join('');

    return `
      <section class="panel exp-panel">
        <div class="exp-settle-top">
          <div class="exp-settle-modes" role="group" aria-label="結算幣別">
            <button type="button" class="exp-mode${merged ? '' : ' on'}" data-exp-merge="off" aria-pressed="${!merged}">分幣別</button>
            <button type="button" class="exp-mode${merged ? ' on' : ''}" data-exp-merge="on" aria-pressed="${merged}">合併台幣</button>
          </div>
          ${merged ? `<span class="exp-rate-tag">1¥≈${state.rate}NT$</span>` : ''}
        </div>
        <div class="exp-totals">
          <div class="exp-total jpy"><span class="exp-total-k">JPY</span><b>${money(settle.jpyTotal, 'JPY')}</b></div>
          <div class="exp-total twd"><span class="exp-total-k">TWD</span><b>${money(settle.twdTotal, 'TWD')}</b></div>
        </div>
        <div class="exp-est">${expense.view.members.length} 人｜≈ ${money(settle.mergedTotal, 'TWD')}${merged ? '（日幣已換台幣）' : ''}</div>
        <div class="exp-paid">${cells}</div>
        ${transfers ? `<div class="exp-xfers">${transfers}</div>` : '<div class="exp-est">目前不用轉帳</div>'}
        <button type="button" class="mini-btn accent exp-copy" id="btn-exp-copy">📋 複製結算</button>
      </section>
    `;
  }

  function splitBadge(it, members) {
    const ids = members.map((m) => m.id);
    const shares = itemShares(it, ids);
    const entries = Object.entries(shares).filter(([, v]) => v > 0);
    const n = entries.length;
    if (n === 1) return `僅 ${expMemberName(members, entries[0][0])}`;
    if (it.splitMode === 'equal' || !it.splitMode) {
      const first = entries.length ? entries[0][1] : 0;
      if (n === ids.length && sameCents(first, it.amount / n)) return `÷${n} ${money(first, it.currency)}`;
      return `${n}人平分`;
    }
    if (n <= 2) {
      return entries.map(([id, v]) => `${expMemberName(members, id)} ${money(v, it.currency)}`).join('｜');
    }
    return entries.slice(0, 2).map(([id, v]) => `${expMemberName(members, id)} ${money(v, it.currency)}`).join('｜') + ` +${n - 2}`;
  }

  function renderExpenseList() {
    const items = expense.view.items;
    if (!items.length) return '';
    const members = expense.view.members;
    const rows = items.map((it) => {
      const mine = expense.me && it.payerId === expense.me;
      const pname = expMemberName(members, it.payerId);
      const badge = splitBadge(it, members);
      return `
        <div class="exp-item">
          <span class="exp-payer${mine ? ' me' : ''}" title="${esc(pname)}">${esc(pname)}</span>
          <span class="exp-item-body">
            <span class="exp-item-title">${esc(it.title)}</span>
            <span class="exp-item-share">${esc(badge)}</span>
          </span>
          <span class="exp-item-amt">${money(it.amount, it.currency)}</span>
          <span class="exp-item-acts">
            <button type="button" class="exp-edit" data-exp-edit="${esc(it.id)}" aria-label="編輯 ${esc(it.title)}">✎</button>
            <button type="button" class="exp-del" data-exp-del="${esc(it.id)}" aria-label="刪除 ${esc(it.title)}">✕</button>
          </span>
        </div>
      `;
    }).join('');
    return `<section class="panel exp-panel exp-list">${rows}</section>`;
  }

  function renderExpensesTab() {
    if (!expense) return '';
    return `${renderExpenseIdentity()}${renderExpenseAdd()}${renderExpenseSettlement()}${renderExpenseList()}`;
  }

  function setSplitMode(mode) {
    if (!EXP_SPLIT_MODES.has(mode) || expense.split.mode === mode) return;
    readSplitInputs();
    syncDraftInputs();
    const ids = expense.view.members.map((m) => m.id);
    const amount = parseAmount(expense.draft.amount);
    const prev = expense.split.mode;
    /* 切回平分時，沿用原本真的有分到錢的成員 */
    const carrying = Object.entries(buildShares(Number.isFinite(amount) ? amount : 0).shares)
      .filter(([, v]) => v > 0)
      .map(([id]) => id);
    expense.split.mode = mode;
    if (mode === 'equal' && prev !== 'equal') {
      expense.split.ids = (carrying.length && carrying.length < ids.length) ? carrying : ids.slice();
    }
    renderExpensesIfActive(false);
  }

  function toggleEqualMember(id) {
    if (!hasExpMember(expense.view.members, id)) return;
    const s = expense.split;
    const ids = expense.view.members.map((m) => m.id);
    const picked = ids.filter((mid) => s.ids.includes(mid));
    const current = picked.length ? picked : ids.slice();
    let next;
    if (current.includes(id)) {
      if (current.length <= 1) { showToast('至少要留一位'); return; }
      next = current.filter((mid) => mid !== id);
    } else {
      next = ids.filter((mid) => current.includes(mid) || mid === id);
    }
    s.ids = next;
    renderExpensesIfActive(true);
  }

  function fillRemaining(id) {
    readSplitInputs();
    syncDraftInputs();
    const amount = parseAmount(expense.draft.amount);
    if (!Number.isFinite(amount) || amount <= 0) { showToast('請先填金額'); return; }
    const others = sumShares(exactShares()) - (Number(expense.split.exact[id]) || 0);
    const rest = round2(amount - others);
    if (rest <= 0) { showToast('其他人已分滿'); return; }
    expense.split.exact[id] = String(rest);
    renderExpensesIfActive(false);
  }

  function scaleToAmount() {
    readSplitInputs();
    syncDraftInputs();
    const amount = parseAmount(expense.draft.amount);
    const entered = exactShares();
    if (!Number.isFinite(amount) || amount <= 0 || !Object.keys(entered).length) return;
    const ids = expense.view.members.map((m) => m.id);
    const scaled = scaleShares(entered, amount, ids);
    expense.split.exact = {};
    Object.entries(scaled).forEach(([mid, v]) => { expense.split.exact[mid] = String(v); });
    renderExpensesIfActive(false);
    showToast('已按比例攤到總額');
  }

  function fillAmountFromShares() {
    readSplitInputs();
    syncDraftInputs();
    const sum = sumShares(exactShares());
    if (sum <= 0) return;
    expense.draft.amount = String(round2(sum));
    renderExpensesIfActive(false);
  }

  function toggleAdjustSign(id) {
    readSplitInputs();
    syncDraftInputs();
    expense.split.signs[id] = expense.split.signs[id] === -1 ? 1 : -1;
    renderExpensesIfActive(false);
  }

  function copySettlement() {
    const settle = buildSettlement(state.expMergeTwd === true);
    copyText(settlementText(settle), '結算');
  }

  function handleExpenseClick(t) {
    if (!expense || state.tab !== 'expenses' || !t.closest) return false;
    const pick = t.closest('[data-exp-pick]');
    if (pick) { setExpenseMe(pick.dataset.expPick); return true; }
    if (t.closest('#btn-exp-switch')) {
      expense.picking = !expense.picking;
      renderExpensesIfActive(false);
      return true;
    }
    if (t.closest('#btn-exp-rename')) {
      expense.renaming = !expense.renaming;
      if (expense.renaming) {
        expense.memberDraft = cloneExpMembers(expense.view.members);
      }
      renderExpensesIfActive(false);
      return true;
    }
    if (t.closest('#btn-exp-member-add')) { addMemberDraft(); return true; }
    const rmMember = t.closest('[data-exp-member-rm]');
    if (rmMember) { removeMemberDraft(rmMember.dataset.expMemberRm || ''); return true; }
    if (t.closest('#btn-exp-rename-save')) { saveMemberNames(); return true; }
    if (t.closest('#btn-exp-sync')) { syncExpenses(); return true; }
    const payer = t.closest('[data-exp-payer]');
    if (payer && hasExpMember(expense.view.members, payer.dataset.expPayer)) {
      expense.draft.payerId = payer.dataset.expPayer;
      renderExpensesIfActive(false);
      return true;
    }
    const mode = t.closest('[data-exp-mode]');
    if (mode) { setSplitMode(mode.dataset.expMode); return true; }
    if (t.closest('#btn-exp-help')) {
      const titleEl = document.getElementById('exp-title');
      const amtEl = document.getElementById('exp-amount');
      if (titleEl) expense.draft.title = titleEl.value;
      if (amtEl) expense.draft.amount = amtEl.value;
      readSplitInputs();
      expense.helpOpen = !expense.helpOpen;
      renderExpensesIfActive(true);
      return true;
    }
    const member = t.closest('[data-exp-member]');
    if (member) { toggleEqualMember(member.dataset.expMember); return true; }
    const fill = t.closest('[data-exp-fill]');
    if (fill) { fillRemaining(fill.dataset.expFill); return true; }
    if (t.closest('#btn-exp-scale')) { scaleToAmount(); return true; }
    if (t.closest('#btn-exp-fill-amount')) { fillAmountFromShares(); return true; }
    const sign = t.closest('[data-exp-adjsign]');
    if (sign) { toggleAdjustSign(sign.dataset.expAdjsign); return true; }
    const merge = t.closest('[data-exp-merge]');
    if (merge) {
      state.expMergeTwd = merge.dataset.expMerge === 'on';
      renderExpensesIfActive(true);
      return true;
    }
    if (t.closest('#btn-exp-copy')) { copySettlement(); return true; }
    const edit = t.closest('[data-exp-edit]');
    if (edit) { startEdit(edit.dataset.expEdit); return true; }
    if (t.closest('#btn-exp-cancel-edit')) { cancelEdit(); return true; }
    const quick = t.closest('[data-exp-quick]');
    if (quick) {
      expense.draft.title = quick.dataset.expQuick || '';
      renderExpensesIfActive(false);
      const amt = document.getElementById('exp-amount');
      if (amt) amt.focus();
      return true;
    }
    const ccy = t.closest('[data-exp-ccy]');
    if (ccy) {
      expense.draft.currency = ccy.dataset.expCcy === 'TWD' ? 'TWD' : 'JPY';
      renderExpensesIfActive(false);
      return true;
    }
    if (t.closest('#btn-exp-add')) { submitExpense(); return true; }
    const del = t.closest('[data-exp-del]');
    if (del) { deleteExpense(del.dataset.expDel); return true; }
    return false;
  }

  function updateCalcSummaryDom() {
    const jpy = parseFloat(state.jpyValue) || 0;
    const twd = parseFloat(state.twdValue) || 0;
    const ll = document.getElementById('sum-ll');
    const lv = document.getElementById('sum-lv');
    const rl = document.getElementById('sum-rl');
    const rv = document.getElementById('sum-rv');
    if (!ll || !lv || !rl || !rv) return;
    ll.textContent = state.splitThree ? '每人日幣 (÷3)' : '未稅參考 (÷1.1)';
    lv.textContent = state.splitThree ? `¥${formatNum(Math.round(jpy / 3))}` : `¥${formatNum(Math.round(jpy / 1.1))}`;
    rl.textContent = state.splitThree ? '每人台幣 (÷3)' : '10% 退稅參考';
    rv.textContent = state.splitThree ? `NT$${formatNum(Math.round(twd / 3))}` : `¥${formatNum(Math.round(jpy - jpy / 1.1))}`;
  }

  function openShowCard(card) {
    els.showKicker.textContent = card.kicker || '字卡';
    els.showBody.innerHTML = `
      <p class="show-card-jp">${esc(card.primary)}</p>
      ${card.secondary ? `<p class="show-card-sub">${esc(card.secondary)}</p>` : ''}
      ${card.note ? `<p class="show-card-sub">${esc(card.note)}</p>` : ''}
    `;
    if (card.quickPhrases && card.quickPhrases.length) {
      els.showQuick.hidden = false;
      els.showQuick.innerHTML = card.quickPhrases.map((q) => `<span class="q-chip">${esc(q)}</span>`).join('');
    } else {
      els.showQuick.hidden = true;
      els.showQuick.innerHTML = '';
    }
    els.showCard.hidden = false;
  }

  function closeShowCard() { els.showCard.hidden = true; }

  function renderNavState() {
    els.navBtns.forEach((b) => {
      const on = b.dataset.tab === state.tab;
      b.classList.toggle('active', on);
      if (on) b.setAttribute('aria-current', 'page');
      else b.removeAttribute('aria-current');
    });
  }

  function updateEditionSwitchHref() {
    if (!els.btnEditionSwitch) return;
    const base = els.btnEditionSwitch.dataset.baseHref || els.btnEditionSwitch.getAttribute('href').split('#')[0];
    els.btnEditionSwitch.dataset.baseHref = base;
    els.btnEditionSwitch.setAttribute(
      'href',
      `${base}#tab=${encodeURIComponent(state.tab)}&day=${encodeURIComponent(state.dayId)}`
    );
  }

  function renderMain() {
    updateHeaderTheme();
    updateEditionSwitchHref();
    if (state.tab === 'itinerary') els.main.innerHTML = renderItineraryTab();
    else if (state.tab === 'info') els.main.innerHTML = renderInfoTab();
    else if (state.tab === 'guides') els.main.innerHTML = renderGuidesTab();
    else if (state.tab === 'expenses') els.main.innerHTML = renderExpensesTab();
    else els.main.innerHTML = renderToolsTab();

    const activeSub = els.main.querySelector('.sub-tabs .sub-btn.active');
    if (activeSub && activeSub.scrollIntoView) {
      activeSub.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'auto' });
    }
  }

  function switchDay(dayId) {
    state.dayId = dayId;
    saveStr(STORAGE.day, dayId);
    renderDayStrip();
    renderMain();
    window.scrollTo({ top: 0, behavior: reducedMotion() ? 'auto' : 'smooth' });
  }

  function switchTab(tab) {
    state.tab = tab;
    saveStr(STORAGE.tab, tab);
    renderNavState();
    renderDayStrip();
    renderMain();
    window.scrollTo({ top: 0, behavior: reducedMotion() ? 'auto' : 'smooth' });
    if (tab === 'expenses') syncExpenses();
  }

  els.dayStrip.addEventListener('click', (e) => {
    const b = e.target.closest('.day-tab');
    if (b) switchDay(b.dataset.day);
  });

  els.navBtns.forEach((b) => b.addEventListener('click', () => switchTab(b.dataset.tab)));
  els.btnQuickCalc.addEventListener('click', () => switchTab('tools'));
  els.btnTheme.addEventListener('click', () => applyColorMode(state.colorMode === 'dark' ? 'light' : 'dark'));

  els.showCard.addEventListener('click', (e) => {
    if (e.target.closest('[data-close-card]')) closeShowCard();
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !els.showCard.hidden) closeShowCard(); });

  els.main.addEventListener('click', (e) => {
    const t = e.target;
    if (handleExpenseClick(t)) return;

    const done = t.closest('[data-done]');
    if (done) {
      const k = done.dataset.done;
      state.doneStops[k] = !state.doneStops[k];
      saveJson(STORAGE.doneStops, state.doneStops);
      renderMain();
      return;
    }

    const plan = t.closest('[data-plan]');
    if (plan) { state.dayPlan = plan.dataset.plan; saveStr(STORAGE.dayPlan, state.dayPlan); renderMain(); return; }

    if (t.closest('#btn-refresh-weather')) { fetchWeather(true); return; }
    if (t.closest('#btn-go-outfit')) { state.infoSub = 'outfit'; saveStr(STORAGE.infoSub, 'outfit'); switchTab('info'); return; }
    if (t.closest('#btn-next-stop')) {
      const next = Array.from(els.main.querySelectorAll('.stop-card')).find((c) => !c.classList.contains('is-done'));
      if (!next) showToast('本日已全數打卡！');
      else next.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'center' });
      return;
    }

    const cp = t.closest('[data-copy]');
    if (cp) { copyText(cp.dataset.copy, cp.dataset.label); return; }

    const drv = t.closest('[data-driver-addr]');
    if (drv) {
      openShowCard({
        kicker: '給計程車司機看',
        primary: drv.dataset.driverAddr,
        secondary: `目的地：${drv.dataset.driverTitle}`,
        note: 'ここまでお願いします（請載我到這裡）',
        quickPhrases: ['ここで止めてください（請停這裡）', '領収書をお願いします（請給收據）', 'カードは使えますか？（可刷卡嗎？）']
      });
      return;
    }

    const fd = t.closest('[data-food-drawer]');
    if (fd) { state.openFoodDrawers[fd.dataset.foodDrawer] = !state.openFoodDrawers[fd.dataset.foodDrawer]; renderMain(); return; }

    const isub = t.closest('[data-info-sub]');
    if (isub) { state.infoSub = isub.dataset.infoSub; saveStr(STORAGE.infoSub, state.infoSub); renderMain(); return; }

    const fcat = t.closest('[data-food-cat]');
    if (fcat) { state.foodFilter = fcat.dataset.foodCat; saveStr(STORAGE.foodFilter, state.foodFilter); renderMain(); return; }

    const scat = t.closest('[data-souv-cat]');
    if (scat) { state.souvenirFilter = scat.dataset.souvCat; saveStr(STORAGE.souvenirFilter, state.souvenirFilter); renderMain(); return; }

    const wish = t.closest('[data-wish]');
    if (wish) { state.wishlist[wish.dataset.wish] = !state.wishlist[wish.dataset.wish]; saveJson(STORAGE.wishlist, state.wishlist); renderMain(); return; }

    const gsub = t.closest('[data-guide-sub]');
    if (gsub) { state.guideSub = gsub.dataset.guideSub; saveStr(STORAGE.guideSub, state.guideSub); renderMain(); return; }

    const pcat = t.closest('[data-phrase-cat]');
    if (pcat) { state.phraseFilter = pcat.dataset.phraseCat; renderMain(); return; }

    const pbtn = t.closest('.phrase-btn');
    if (pbtn) {
      openShowCard({
        kicker: '日語大字卡',
        primary: pbtn.dataset.pJp,
        secondary: pbtn.dataset.pZh,
        note: `${pbtn.dataset.pRomaji}｜${pbtn.dataset.pTip}`
      });
      return;
    }

    const tip = t.closest('[data-tip-body]');
    if (tip) {
      openShowCard({ kicker: '檢查項目說明', primary: tip.dataset.tipTitle, secondary: tip.dataset.tipBody });
      return;
    }

    if (t.closest('#btn-split-3')) { state.splitThree = !state.splitThree; renderMain(); return; }
    const coin = t.closest('[data-coin]');
    if (coin) { state.jpyValue = coin.dataset.coin; recalcFromJpy(); renderMain(); return; }
    if (t.closest('#btn-live-rate')) { fetchLiveRate(); return; }

    const ltab = t.closest('[data-list-tab]');
    if (ltab) { state.toolsListTab = ltab.dataset.listTab; saveStr(STORAGE.toolsListTab, state.toolsListTab); renderMain(); return; }

    const pk = t.closest('[data-pack-id]');
    if (pk) { state.packing[pk.dataset.packId] = !state.packing[pk.dataset.packId]; saveJson(STORAGE.packing, state.packing); renderMain(); return; }

    const td = t.closest('[data-todo-id]');
    if (td) { state.checklist[td.dataset.todoId] = !state.checklist[td.dataset.todoId]; saveJson(STORAGE.checklist, state.checklist); renderMain(); return; }

    if (t.closest('#btn-reset-list')) {
      if (state.toolsListTab === 'packing') { state.packing = {}; saveJson(STORAGE.packing, {}); }
      else { state.checklist = {}; saveJson(STORAGE.checklist, {}); }
      renderMain();
      showToast('已重設本機勾選');
    }
  });

  /* 即時更新分帳提示與餘額，不重繪整個表單（避免輸入焦點跳動） */
  function refreshSplitIndicators() {
    if (!expense || state.tab !== 'expenses') return;
    const amount = parseAmount(expense.draft.amount);
    const ccy = expense.draft.currency === 'TWD' ? 'TWD' : 'JPY';
    if (expense.split.mode === 'equal') {
      const hint = document.getElementById('exp-split-hint');
      if (!hint) return;
      const picked = equalSelection();
      if (picked.length === 1) hint.textContent = `僅 ${expMemberName(expense.view.members, picked[0])} 負擔`;
      else if (Number.isFinite(amount) && amount > 0) hint.textContent = `÷${picked.length} ${money(splitEqual(amount, picked)[picked[0]], ccy)}`;
      else hint.textContent = `${picked.length} 人平分`;
      const submit = document.getElementById('btn-exp-add');
      if (submit && !expense.editingId) submit.textContent = `＋ 記一筆 (÷${picked.length})`;
      return;
    }
    if (expense.split.mode === 'exact') {
      const balance = document.getElementById('exp-balance');
      const entered = exactShares();
      const sum = sumShares(entered);
      const hasAmount = Number.isFinite(amount) && amount > 0;
      const diff = hasAmount ? round2(amount - sum) : 0;
      if (balance) {
        let text = '已吻合';
        let cls = ' ok';
        if (!hasAmount) { text = sum > 0 ? '請填金額' : '填金額與各人分攤'; cls = ''; }
        else if (Math.abs(diff) <= 0.01 && sum > 0) { text = '已吻合'; cls = ' ok'; }
        else if (diff > 0) { text = `差 ${money(diff, ccy)}`; cls = ' short'; }
        else { text = `超 ${money(-diff, ccy)}`; cls = ' over'; }
        balance.textContent = text;
        balance.className = `exp-balance${cls}`;
      }
      const scaleBtn = document.getElementById('btn-exp-scale');
      if (scaleBtn) scaleBtn.hidden = !(hasAmount && sum > 0 && Math.abs(diff) > 0.01);
      const fillBtn = document.getElementById('btn-exp-fill-amount');
      if (fillBtn) fillBtn.hidden = !(!hasAmount && sum > 0);
      return;
    }
    /* adjust：即時預覽每人最終分攤 */
    const balance = document.getElementById('exp-balance');
    const ids = expense.view.members.map((m) => m.id);
    const adjSum = ids.reduce((s, id) => s + adjustSigned(id), 0);
    const hasAmount = Number.isFinite(amount) && amount > 0;
    const remaining = hasAmount ? round2(amount - adjSum) : NaN;
    const preview = hasAmount && remaining >= 0 ? splitEqual(remaining, ids) : {};
    expense.view.members.forEach((m) => {
      const el = document.querySelector(`[data-exp-prev="${m.id}"]`);
      if (!el) return;
      if (!hasAmount) { el.textContent = ''; return; }
      const own = round2(adjustSigned(m.id) + (preview[m.id] || 0));
      el.textContent = money(own, ccy);
      el.className = `exp-share-prev${own < 0 ? ' neg' : ''}`;
    });
    if (balance) {
      if (!hasAmount) { balance.textContent = '請填金額'; balance.className = 'exp-balance'; }
      else if (remaining < 0) { balance.textContent = `加減超過 ${money(-remaining, ccy)}`; balance.className = 'exp-balance over'; }
      else { balance.textContent = `剩 ${money(remaining, ccy)} 平均分攤`; balance.className = 'exp-balance ok'; }
    }
  }

  els.main.addEventListener('input', (e) => {
    if (e.target.id === 'exp-title') { expense.draft.title = e.target.value; return; }
    if (e.target.id === 'exp-amount') {
      expense.draft.amount = e.target.value;
      refreshSplitIndicators();
      return;
    }
    if (e.target.dataset && e.target.dataset.expShare) {
      expense.split.exact[e.target.dataset.expShare] = e.target.value;
      refreshSplitIndicators();
      return;
    }
    if (e.target.dataset && e.target.dataset.expAdj) {
      expense.split.adjust[e.target.dataset.expAdj] = e.target.value;
      refreshSplitIndicators();
      return;
    }
    if (e.target.dataset && e.target.dataset.expName) {
      const found = expense.memberDraft.find((m) => m.id === e.target.dataset.expName);
      if (found) found.name = e.target.value;
      return;
    }
    if (e.target.id === 'input-jpy') {
      state.jpyValue = e.target.value; recalcFromJpy();
      const el = document.getElementById('input-twd'); if (el) el.value = state.twdValue;
      updateCalcSummaryDom();
    } else if (e.target.id === 'input-twd') {
      state.twdValue = e.target.value; recalcFromTwd();
      const el = document.getElementById('input-jpy'); if (el) el.value = state.jpyValue;
      updateCalcSummaryDom();
    } else if (e.target.id === 'input-rate') {
      const r = parseFloat(e.target.value);
      if (Number.isFinite(r) && r > 0) {
        state.rate = r; state.rateUpdated = '自訂';
        saveStr(STORAGE.rate, r); saveStr(STORAGE.rateUpdated, '自訂');
        recalcFromJpy();
        const el = document.getElementById('input-twd'); if (el) el.value = state.twdValue;
        updateCalcSummaryDom();
      }
    }
  });

  els.main.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    if (e.target.id === 'exp-title' || e.target.id === 'exp-amount') {
      e.preventDefault();
      submitExpense();
    }
  });

  /* 左右滑動換日 */
  let sx = 0, sy = 0, sblk = false;
  els.main.addEventListener('touchstart', (e) => {
    if (state.tab !== 'itinerary' || !els.showCard.hidden) return;
    sblk = !!e.target.closest('.sub-tabs, input');
    sx = e.touches[0].clientX; sy = e.touches[0].clientY;
  }, { passive: true });

  els.main.addEventListener('touchend', (e) => {
    if (state.tab !== 'itinerary' || sblk || !els.showCard.hidden) return;
    const dx = e.changedTouches[0].clientX - sx;
    const dy = e.changedTouches[0].clientY - sy;
    if (Math.abs(dx) < 56 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
    const idx = DATA.days.findIndex((d) => d.id === state.dayId);
    if (dx < 0 && idx < DATA.days.length - 1) switchDay(DATA.days[idx + 1].id);
    else if (dx > 0 && idx > 0) switchDay(DATA.days[idx - 1].id);
  }, { passive: true });

  function updateOnlineStatus() {
    const on = navigator.onLine;
    els.netStatus.textContent = on ? '離線就緒' : '離線中';
    els.netStatus.classList.toggle('offline', !on);
  }

  function setupServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    navigator.serviceWorker.addEventListener('controllerchange', () => window.location.reload());
    window.addEventListener('load', async () => {
      try {
        const reg = await navigator.serviceWorker.register('./sw.js', { scope: './' });
        if (reg.waiting) { waitingWorker = reg.waiting; els.updateBanner.hidden = false; }
        reg.addEventListener('updatefound', () => {
          const w = reg.installing;
          if (!w) return;
          w.addEventListener('statechange', () => {
            if (w.state === 'installed' && navigator.serviceWorker.controller) {
              waitingWorker = w; els.updateBanner.hidden = false;
            }
          });
        });
      } catch {}
    });
    els.btnReloadSw.addEventListener('click', () => {
      if (waitingWorker) waitingWorker.postMessage({ type: 'SKIP_WAITING' });
      else window.location.reload();
    });
  }

  window.addEventListener('online', () => {
    updateOnlineStatus();
    syncExpenses();
  });
  window.addEventListener('offline', () => {
    updateOnlineStatus();
    renderExpensesIfActive(true);
  });

  initExpense();
  applyColorMode(state.colorMode);
  updateOnlineStatus();
  renderNavState();
  renderDayStrip();
  renderMain();
  fetchWeather(false);
  setupServiceWorker();
  if (state.tab === 'expenses') syncExpenses();
})();
