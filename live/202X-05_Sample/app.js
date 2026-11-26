(() => {
  'use strict';

  const DATA = window.TRIP_DATA;
  const STORAGE = {
    tab: 'sample_active_tab',
    day: 'sample_active_day',
    dayPlan: 'sample_day_plan',
    infoSub: 'sample_info_sub',
    guideSub: 'sample_guide_sub',
    foodFilter: 'sample_food_filter',
    souvenirFilter: 'sample_souvenir_filter',
    wishlist: 'sample_souvenir_wishlist_v1',
    doneStops: 'sample_done_stops_v1',
    theme: 'sample_theme_mode',
    rate: 'sample_jpy_twd_rate',
    rateUpdated: 'sample_rate_updated',
    checklist: 'sample_checklist_v1',
    packing: 'sample_packing_v1',
    toolsListTab: 'sample_tools_list_tab',
    weather: 'sample_weather_cache_v1',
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

  const state = {
    tab: initialHash.tab || loadStr(STORAGE.tab, 'itinerary'),
    dayId: initialHash.dayId || loadStr(STORAGE.day, pickInitialDay()),
    dayPlan: loadStr(STORAGE.dayPlan, 'A'),
    infoSub: loadStr(STORAGE.infoSub, 'food'),
    guideSub: loadStr(STORAGE.guideSub, 'vjw'),
    foodFilter: loadStr(STORAGE.foodFilter, Object.keys(DATA.foodBackups || {})[0] || ''),
    souvenirFilter: loadStr(STORAGE.souvenirFilter, ''),
    wishlist: flagMap(loadJson(STORAGE.wishlist, {})),
    doneStops: flagMap(loadJson(STORAGE.doneStops, {})),
    colorMode: loadStr(STORAGE.theme, 'light') === 'dark' ? 'dark' : 'light',
    phraseFilter: '',
    pulseKey: '',
    card: null,
    rate: parseFloat(loadStr(STORAGE.rate, String(DATA.meta.defaultJpyToTwd))) || DATA.meta.defaultJpyToTwd,
    rateUpdated: loadStr(STORAGE.rateUpdated, '內建預設匯率'),
    jpyValue: '5000',
    twdValue: '',
    splitThree: false,
    checklist: loadJson(STORAGE.checklist, {}),
    packing: flagMap(loadJson(STORAGE.packing, {})),
    toolsListTab: loadStr(STORAGE.toolsListTab, 'packing'),
    weatherCache: loadJson(STORAGE.weather, null),
    openFoodDrawers: {},
    expenseMe: '',
    expensePayer: 'm1',
    expenseTitle: '',
    expenseAmount: '',
    expenseCurrency: 'JPY',
    expenseRenameOpen: false,
    expenseSwitchOpen: false,
    expenseHelpOpen: false,
    expenseMemberDraft: [],
    expenseSplitMode: 'equal',
    expenseEqualIds: [],
    expenseExactShares: {},
    expenseAdjust: {},
    expenseAdjustSign: {},
    expenseEditId: '',
    expenseSettleMode: 'split',
    ledgerBase: null,
    ledgerQueue: [],
    expenseSyncing: false
  };

  let toastTimer = null;
  let waitingWorker = null;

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

  function loadStr(key, fallback) {
    try {
      const v = localStorage.getItem(key);
      return v !== null ? v : fallback;
    } catch {
      return fallback;
    }
  }

  function saveStr(key, val) {
    try {
      localStorage.setItem(key, String(val));
    } catch {
      /* ignore quota / private mode */
    }
  }

  function flagMap(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
    return raw;
  }

  function loadJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function saveJson(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch {
      /* ignore */
    }
  }

  function pickInitialDay() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    const todayIso = `${y}-${m}-${d}`;
    const match = DATA.days.find((day) => day.isoDate === todayIso);
    return match ? match.id : 'day1';
  }

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function mapUrl(query, coords) {
    const q = query || coords || '';
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
  }

  function formatNum(n, digits = 0) {
    if (!Number.isFinite(n)) return '0';
    return n.toLocaleString('zh-TW', {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits
    });
  }

  function showToast(msg) {
    els.toast.textContent = msg;
    els.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      els.toast.hidden = true;
    }, 2200);
  }

  async function copyText(text, label) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
      }
      showToast(label ? `已複製：${label}` : '已複製到剪貼簿');
    } catch {
      showToast('無法自動複製，請長按文字手動選取');
    }
  }

  /* 天氣模組（Open-Meteo 免金鑰 API + localStorage 快取 + 季節氣候基準回退） */
  function wmoToText(code) {
    if (code === 0) return '晴朗';
    if (code <= 2) return '晴時多雲';
    if (code === 3) return '多雲陰天';
    if (code <= 48) return '有霧';
    if (code <= 57) return '毛毛細雨';
    if (code <= 67) return '有雨（記得帶傘）';
    if (code <= 77) return '降雪／雨夾雪';
    if (code <= 82) return '陣雨（帶折傘）';
    return '雷陣雨';
  }

  async function fetchWeather(manual = false) {
    if (!navigator.onLine) {
      if (manual) showToast('目前離線，顯示上次快取或氣候基準');
      return;
    }
    try {
      const entries = Object.entries(DATA.weatherCities);
      const results = await Promise.all(
        entries.map(async ([key, cfg]) => {
          const url = `https://api.open-meteo.com/v1/forecast?latitude=${cfg.lat}&longitude=${cfg.lon}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunset&timezone=auto&forecast_days=16`;
          const res = await fetch(url);
          if (!res.ok) throw new Error('weather fetch failed');
          const json = await res.json();
          return [key, json.daily];
        })
      );
      const byCity = {};
      results.forEach(([key, daily]) => {
        if (!daily || !Array.isArray(daily.time)) return;
        byCity[key] = {};
        daily.time.forEach((iso, idx) => {
          const sunsetRaw = daily.sunset && daily.sunset[idx] ? daily.sunset[idx].slice(11, 16) : null;
          byCity[key][iso] = {
            high: Math.round(daily.temperature_2m_max[idx]),
            low: Math.round(daily.temperature_2m_min[idx]),
            rainProb: daily.precipitation_probability_max ? daily.precipitation_probability_max[idx] : null,
            condition: wmoToText(daily.weather_code[idx]),
            sunset: sunsetRaw
          };
        });
      });
      const now = new Date();
      const stamp = `${now.getMonth() + 1}/${now.getDate()} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      state.weatherCache = { updatedAt: stamp, byCity };
      saveJson(STORAGE.weather, state.weatherCache);
      if (state.tab === 'itinerary') renderMain();
      if (manual) showToast('已更新最新天氣預報');
    } catch {
      if (manual) showToast('天氣更新失敗，保留快取／氣候基準');
    }
  }

  function getDayWeather(day) {
    const cachedDay = state.weatherCache?.byCity?.[day.cityKey]?.[day.isoDate];
    if (cachedDay) {
      return {
        high: cachedDay.high,
        low: cachedDay.low,
        rainProb: cachedDay.rainProb ?? day.weatherBaseline.rainProb,
        condition: cachedDay.condition,
        sunset: cachedDay.sunset || day.sunset,
        outfit: day.weatherBaseline.outfit,
        source: `即時預報（${state.weatherCache.updatedAt} 更新）`
      };
    }
    return {
      high: day.weatherBaseline.high,
      low: day.weatherBaseline.low,
      rainProb: day.weatherBaseline.rainProb,
      condition: day.weatherBaseline.condition,
      sunset: day.sunset,
      outfit: day.weatherBaseline.outfit,
      source: '季節氣候基準（連線可更新預報）'
    };
  }

  /* 匯率即時更新（免金鑰公開 API + 離線完全可用） */
  async function fetchLiveRate() {
    if (!navigator.onLine) {
      showToast('目前離線，持續使用本機設定匯率');
      return;
    }
    try {
      const res = await fetch('https://open.er-api.com/v6/latest/JPY');
      if (!res.ok) throw new Error('rate fetch failed');
      const json = await res.json();
      const twd = json?.rates?.TWD;
      if (typeof twd === 'number' && twd > 0.05 && twd < 1) {
        state.rate = Number(twd.toFixed(4));
        const now = new Date();
        state.rateUpdated = `${now.getMonth() + 1}/${now.getDate()} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')} 更新`;
        saveStr(STORAGE.rate, state.rate);
        saveStr(STORAGE.rateUpdated, state.rateUpdated);
        recalcFromJpy();
        renderMain();
        showToast(`匯率已更新：1 JPY ≈ ${state.rate} TWD`);
      } else {
        throw new Error('unexpected rate');
      }
    } catch {
      showToast('匯率更新失敗，可手動修改匯率數值');
    }
  }

  function recalcFromJpy() {
    const jpy = parseFloat(state.jpyValue);
    if (Number.isFinite(jpy) && jpy >= 0) {
      state.twdValue = String(Math.round(jpy * state.rate));
    } else {
      state.twdValue = '';
    }
  }

  function recalcFromTwd() {
    const twd = parseFloat(state.twdValue);
    if (Number.isFinite(twd) && twd >= 0 && state.rate > 0) {
      state.jpyValue = String(Math.round(twd / state.rate));
    } else {
      state.jpyValue = '';
    }
  }

  /* 渲染控制 */
  function updateHeaderTheme() {
    let theme = 'zone-b';
    if (state.tab === 'itinerary') {
      const day = DATA.days.find((d) => d.id === state.dayId) || DATA.days[0];
      theme = day.theme;
    }
    els.masthead.dataset.theme = theme;
    let color = theme === 'zone-a' ? '#7D1B22' : '#1B3254';
    if (state.colorMode === 'dark') color = theme === 'zone-a' ? '#5C1419' : '#121C2E';
    els.metaTheme.setAttribute('content', color);
    els.dayStrip.hidden = state.tab !== 'itinerary';
  }

  function applyColorMode(mode) {
    const next = mode === 'dark' ? 'dark' : 'light';
    state.colorMode = next;
    document.documentElement.dataset.colorMode = next;
    if (els.btnTheme) els.btnTheme.setAttribute('aria-pressed', next === 'dark' ? 'true' : 'false');
    updateHeaderTheme();
  }

  function switchDay(dayId) {
    if (!dayId || dayId === state.dayId) return;
    state.dayId = dayId;
    saveStr(STORAGE.day, state.dayId);
    renderMain();
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function stopKey(dayId, stop) {
    return `${dayId}|${stop.time || ''}|${stop.title || ''}`;
  }

  function rerenderKeepScroll() {
    const y = window.scrollY;
    renderMain();
    window.scrollTo(0, y);
  }

  function renderDayStrip() {
    els.dayStrip.innerHTML = DATA.days.map((day) => {
      const active = day.id === state.dayId;
      const shortCity = day.cityLabel || '';
      return `
        <button type="button" class="day-tab ${active ? 'active' : ''}" data-day="${day.id}" data-theme="${day.theme}" aria-pressed="${active}">
          <span class="day-tab-num">${esc(day.dayLabel)}</span>
          <span class="day-tab-date">${esc(day.shortDate)}</span>
          <span class="day-tab-city">${esc(shortCity)}</span>
        </button>
      `;
    }).join('');
  }

  function renderFoodListHtml(categoryKey) {
    const cat = DATA.foodBackups[categoryKey];
    if (!cat) return '';
    return `
      <div class="food-note">${esc(cat.note)}</div>
      ${cat.items.map((item) => `
        <article class="food-item">
          <div class="food-item-head">
            <span class="food-rank">${item.rank}</span>
            <div class="food-name">${esc(item.name)}</div>
          </div>
          <div class="food-area">${esc(item.area)}</div>
          <p class="food-detail">${esc(item.highlight)}</p>
          <div class="food-tags">
            <span class="tag">${esc(item.hours)}</span>
            <span class="tag">${esc(item.budget)}</span>
            <span class="tag">${esc(item.booking)}</span>
          </div>
          <div class="loc-text">${esc(item.address)}</div>
          <div class="action-row">
            <a class="btn btn-map" href="${mapUrl(item.mapQuery || `${item.name} ${item.address}`)}" target="_blank" rel="noopener noreferrer">開啟地圖</a>
            <button type="button" class="btn btn-copy" data-copy="${esc(`${item.name} ${item.address}`)}" data-copy-label="${esc(item.name)}地址">複製地址</button>
            ${item.address ? `<button type="button" class="btn btn-driver" data-show-name="${esc(item.name)}" data-show-address="${esc(item.address)}">給司機看</button>` : ''}
          </div>
        </article>
      `).join('')}
    `;
  }

  function renderItineraryTab() {
    const day = DATA.days.find((d) => d.id === state.dayId) || DATA.days[0];
    const weather = getDayWeather(day);
    const visibleStops = day.stops.filter((s) => !s.plan || s.plan === state.dayPlan);

    const alertsHtml = day.alerts.map((a) => `
      <div class="alert-card ${esc(a.level)}">
        <div class="alert-title">${esc(a.title)}</div>
        <div class="alert-body">${esc(a.body)}</div>
      </div>
    `).join('');

    const planLabels = day.planLabels || { A: '方案 A', B: '方案 B' };
    const planToggleHtml = day.hasPlanToggle ? `
      <div class="plan-toggle" role="group" aria-label="彈性方案切換">
        <button type="button" class="plan-btn ${state.dayPlan === 'A' ? 'active' : ''}" data-plan="A">${esc(planLabels.A)}</button>
        <button type="button" class="plan-btn ${state.dayPlan === 'B' ? 'active' : ''}" data-plan="B">${esc(planLabels.B)}</button>
      </div>
    ` : '';

    const stopKeys = visibleStops.map((stop) => stopKey(day.id, stop));
    const doneCount = stopKeys.filter((key) => state.doneStops[key]).length;
    const totalStops = stopKeys.length;
    const donePct = totalStops ? Math.round((doneCount / totalStops) * 100) : 0;

    const stopsHtml = visibleStops.map((stop, idx) => {
      const timeRange = stop.endTime ? `${stop.time} – ${stop.endTime}` : stop.time;
      const hasFacts = stop.hours || stop.lastEntry || stop.fee;
      const drawerKey = `${day.id}_${idx}_${stop.foodCategory || ''}`;
      const isDrawerOpen = Boolean(state.openFoodDrawers[drawerKey]);
      const foodCat = stop.foodCategory ? DATA.foodBackups[stop.foodCategory] : null;
      const key = stopKeys[idx];
      const done = Boolean(state.doneStops[key]);

      return `
        <article class="stop-card${done ? ' is-done' : ''}${state.pulseKey === key ? ' just-done' : ''}" data-type="${esc(stop.type)}" data-stop-key="${esc(key)}">
          <span class="stop-dot" aria-hidden="true"></span>
          <div class="stop-header">
            <span class="stop-time">${esc(timeRange)}</span>
            <span class="stop-head-side">
              <span class="stop-badge">${esc(stop.badge)}</span>
              <button type="button" class="checkin-btn${done ? ' is-done' : ''}" data-checkin="${esc(key)}" aria-pressed="${done ? 'true' : 'false'}">${done ? '✓ 已到' : '○ 打卡'}</button>
            </span>
          </div>
          <h3 class="stop-title">${esc(stop.title)}</h3>
          ${hasFacts ? `
            <div class="facts-grid">
              ${stop.hours ? `<div class="fact-row"><span class="fact-label">開放時間</span><span class="fact-val">${esc(stop.hours)}</span></div>` : ''}
              ${stop.lastEntry ? `<div class="fact-row"><span class="fact-label">最終入場</span><span class="fact-val urgent">${esc(stop.lastEntry)}</span></div>` : ''}
              ${stop.fee ? `<div class="fact-row"><span class="fact-label">門票費用</span><span class="fact-val">${esc(stop.fee)}</span></div>` : ''}
            </div>
          ` : ''}
          ${stop.transit ? `<div class="transit-box">${esc(stop.transit)}</div>` : ''}
          ${stop.taxiReason ? `<div class="taxi-box">${esc(stop.taxiReason)}</div>` : ''}
          ${stop.warning ? `<div class="warn-box">${esc(stop.warning)}</div>` : ''}
          <p class="stop-desc">${esc(stop.desc)}</p>
          ${foodCat ? `
            <button type="button" class="btn btn-food" data-food-drawer="${esc(drawerKey)}" aria-expanded="${isDrawerOpen}">
              ${isDrawerOpen ? `收合 ${esc(foodCat.title)}` : `展開 ${esc(foodCat.title)}（共 ${foodCat.items.length} 家備案）`}
            </button>
            <div class="food-drawer" id="drawer-${esc(drawerKey)}" ${isDrawerOpen ? '' : 'hidden'}>
              ${renderFoodListHtml(stop.foodCategory)}
            </div>
          ` : ''}
          ${(stop.address || stop.coords || stop.mapQuery) ? `
            <div class="loc-block">
              ${stop.address ? `<div class="loc-text">${esc(stop.address)}</div>` : ''}
              ${stop.coords ? `<div class="loc-coords">座標：${esc(stop.coords)}</div>` : ''}
              <div class="action-row">
                <a class="btn btn-map" href="${mapUrl(stop.mapQuery || stop.address, stop.coords)}" target="_blank" rel="noopener noreferrer">開啟地圖</a>
                ${stop.address ? `<button type="button" class="btn btn-copy" data-copy="${esc(stop.address)}" data-copy-label="地址">複製地址</button>` : ''}
                ${stop.address ? `<button type="button" class="btn btn-driver" data-show-name="${esc(stop.title)}" data-show-address="${esc(stop.address)}">給司機看</button>` : ''}
              </div>
            </div>
          ` : ''}
        </article>
      `;
    }).join('');

    return `
      <section class="weather-bar" aria-label="當日天氣與日落">
        <div class="weather-head">
          <div class="weather-main">
            <span class="weather-city">${esc(day.cityLabel)} ${esc(day.shortDate)}（${esc(day.weekday)}）</span>
            <span class="weather-temp">${weather.high}° / ${weather.low}°C</span>
            <span class="weather-cond">${esc(weather.condition)}</span>
          </div>
          <div class="weather-actions">
            <button type="button" class="mini-btn" id="btn-refresh-weather">更新預報</button>
            <button type="button" class="mini-btn mini-btn-accent" id="btn-open-outfit">穿搭對照</button>
          </div>
        </div>
        <div class="weather-meta">
          <span>降雨機率約 ${weather.rainProb}%</span>
          <span class="weather-sunset">日落 ${esc(weather.sunset)}</span>
          <span>${esc(weather.source)}</span>
        </div>
        <p class="weather-outfit">${esc(weather.outfit)}</p>
      </section>

      <h2 class="day-heading">${esc(day.dayLabel)}｜${esc(day.title)}</h2>
      <div class="alerts-stack">${alertsHtml}</div>
      ${planToggleHtml}
      <div class="day-progress">
        <div class="day-progress-row">
          <span class="day-progress-count">今日打卡 ${doneCount} / ${totalStops} 站</span>
          <button type="button" class="mini-btn" id="btn-next-stop">跳到下一站</button>
        </div>
        <div class="day-progress-track" role="progressbar" aria-valuemin="0" aria-valuemax="${totalStops}" aria-valuenow="${doneCount}" aria-label="今日打卡 ${doneCount} / ${totalStops} 站">
          <span class="day-progress-fill" style="width:${donePct}%"></span>
        </div>
      </div>
      <section class="timeline" aria-label="每日行程時間軸">
        ${stopsHtml}
      </section>
    `;
  }

  function missingPanel(title) {
    return `
      <section class="section-card">
        <h2 class="section-title">${esc(title)}</h2>
        <p class="section-sub">資料尚未載入，請重新整理後再看。</p>
      </section>
    `;
  }

  function souvenirCategories() {
    const data = window.SOUVENIRS_DATA;
    if (!data || typeof data !== 'object' || !Array.isArray(data.categories)) return [];
    return data.categories.filter((cat) => cat && typeof cat === 'object' && cat.id && cat.label);
  }

  function wishKey(catId, name) {
    return `${catId}::${name || ''}`;
  }

  function flattenSouvenirs() {
    return souvenirCategories().flatMap((cat) => {
      const items = Array.isArray(cat.items) ? cat.items.filter((item) => item && typeof item === 'object') : [];
      return items.map((item) => ({
        ...item,
        catId: cat.id,
        catLabel: cat.label,
        key: wishKey(cat.id, item.name)
      }));
    });
  }

  function wishedSouvenirs() {
    return flattenSouvenirs().filter((item) => state.wishlist[item.key]);
  }

  function souvenirCardHtml(item, showCat) {
    const on = Boolean(item.key && state.wishlist[item.key]);
    return `
      <article class="souvenir-card">
        <div class="souvenir-head">
          <h3 class="souvenir-name">${esc(item.name)}</h3>
          ${item.price ? `<span class="souvenir-price">${esc(item.price)}</span>` : ''}
        </div>
        ${item.where || showCat ? `<div class="souvenir-where">${showCat && item.catLabel ? `${esc(item.catLabel)} · ` : ''}${esc(item.where || '')}</div>` : ''}
        ${item.why ? `<p class="souvenir-why">${esc(item.why)}</p>` : ''}
        ${item.packTip ? `<div class="souvenir-pack"><span>打包</span>${esc(item.packTip)}</div>` : ''}
        <button type="button" class="wish-btn${on ? ' is-on' : ''}" data-wish="${esc(item.key)}" aria-pressed="${on ? 'true' : 'false'}">${on ? '✓ 已收藏' : '＋想買'}</button>
      </article>
    `;
  }

  function renderSouvenirsBody() {
    const data = window.SOUVENIRS_DATA;
    const cats = souvenirCategories();
    if (!data || typeof data !== 'object' || !cats.length) {
      return missingPanel('必買伴手禮');
    }
    const wishMode = state.souvenirFilter === 'wishlist';
    const active = wishMode ? null : (cats.find((cat) => cat.id === state.souvenirFilter) || cats[0]);
    const wished = wishedSouvenirs();
    const items = wishMode
      ? wished
      : (active && Array.isArray(active.items)
        ? active.items.filter((item) => item && typeof item === 'object').map((item) => ({
          ...item,
          catId: active.id,
          catLabel: active.label,
          key: wishKey(active.id, item.name)
        }))
        : []);
    return `
      <section class="section-card">
        <h2 class="section-title">${esc(data.title || '必買伴手禮')}</h2>
        ${data.subtitle ? `<p class="section-sub">${esc(data.subtitle)}</p>` : ''}
        ${data.taxTip ? `<div class="tax-tip">${esc(data.taxTip)}</div>` : ''}
        <div class="pill-row" role="tablist" aria-label="伴手禮分類">
          <button type="button" class="sub-tab-btn${wishMode ? ' active' : ''}" data-souvenir-filter="wishlist">我想買 (${wished.length})</button>
          ${cats.map((cat) => `
            <button type="button" class="sub-tab-btn ${!wishMode && active && active.id === cat.id ? 'active' : ''}" data-souvenir-filter="${esc(cat.id)}">${esc(cat.label)}</button>
          `).join('')}
        </div>
        ${!wishMode && active && active.desc ? `<div class="food-note">${esc(active.desc)}</div>` : ''}
        ${items.length
          ? items.map((item) => souvenirCardHtml(item, wishMode)).join('')
          : `<p class="section-sub">${wishMode ? '還沒收藏。點商品上的「＋想買」，這裡會集中你的必買清單。' : '這個分類目前沒有項目。'}</p>`}
      </section>
    `;
  }

  function outfitTone(tone) {
    return tone === 'mild' || tone === 'cool' || tone === 'cold' || tone === 'rain' ? tone : 'cool';
  }

  function layerRow(label, value) {
    return `
      <div class="fact-row">
        <span class="fact-label layer-label">${label}</span>
        <span class="fact-val">${value ? esc(value) : '—'}</span>
      </div>
    `;
  }

  function renderOutfitBody() {
    const data = window.OUTFIT_DATA;
    if (!data || typeof data !== 'object') return missingPanel('天氣穿搭');
    const bands = Array.isArray(data.bands) ? data.bands.filter((band) => band && typeof band === 'object') : [];
    const scenarios = Array.isArray(data.scenarios) ? data.scenarios.filter((row) => row && typeof row === 'object') : [];
    const packing = Array.isArray(data.packingChecklist) ? data.packingChecklist.filter((row) => row && typeof row === 'object') : [];
    return `
      <section class="section-card">
        <h2 class="section-title">${esc(data.title || '天氣穿搭')}</h2>
        ${data.subtitle ? `<p class="section-sub">${esc(data.subtitle)}</p>` : ''}
        ${data.goldenRule ? `<div class="outfit-rule">${esc(data.goldenRule)}</div>` : ''}
      </section>
      ${bands.length ? `
        <section class="section-card">
          <h2 class="section-title">溫度區間</h2>
          <div class="band-list">
            ${bands.map((band) => `
              <article class="band-card tone-${outfitTone(band.tone)}">
                <div class="band-head">
                  <span class="band-range">${esc(band.tempRange)}</span>
                  <span class="band-label">${esc(band.label)}</span>
                </div>
                ${band.feel ? `<p class="band-feel">${esc(band.feel)}</p>` : ''}
                <div class="facts-grid band-layers">
                  ${layerRow('內搭', band.inner)}
                  ${layerRow('中層', band.mid)}
                  ${layerRow('外層', band.outer)}
                  ${layerRow('鞋襪配件', band.accessories)}
                </div>
              </article>
            `).join('')}
          </div>
        </section>
      ` : ''}
      ${scenarios.length ? `
        <section class="section-card">
          <h2 class="section-title">本趟情境穿搭</h2>
          <div class="scenario-list">
            ${scenarios.map((row) => `
              <article class="scenario-card">
                ${row.dayTag ? `<div class="scenario-tag">${esc(row.dayTag)}</div>` : ''}
                ${row.title ? `<h3 class="scenario-title">${esc(row.title)}</h3>` : ''}
                ${row.advice ? `<p class="scenario-advice">${esc(row.advice)}</p>` : ''}
              </article>
            `).join('')}
          </div>
        </section>
      ` : ''}
      ${packing.length ? `
        <section class="section-card">
          <h2 class="section-title">打包建議</h2>
          <div class="pack-list">
            ${packing.map((row) => `
              <article class="pack-row">
                <div class="pack-item">${esc(row.item)}</div>
                ${row.note ? `<div class="pack-note">${esc(row.note)}</div>` : ''}
              </article>
            `).join('')}
          </div>
        </section>
      ` : ''}
    `;
  }

  function renderInfoTab() {
    const subTabs = [
      { id: 'food', label: '美食備案' },
      { id: 'tickets', label: '門票費用表' },
      { id: 'transport', label: '交通＆計程車理由' },
      { id: 'stays', label: '住宿與航班' },
      { id: 'souvenirs', label: '必買伴手禮' },
      { id: 'outfit', label: '天氣穿搭' }
    ];

    let bodyHtml = '';
    if (state.infoSub === 'food') {
      const foodEntries = Object.entries(DATA.foodBackups || {});
      const foodTabs = foodEntries.map(([id, cat]) => ({
        id,
        label: `${(cat.title || id).replace(/（示範）$/, '')} (${(cat.items || []).length})`
      }));
      const fallbackKey = foodEntries[0] ? foodEntries[0][0] : '';
      const activeFoodKey = DATA.foodBackups[state.foodFilter] ? state.foodFilter : fallbackKey;
      const currentCat = DATA.foodBackups[activeFoodKey];
      bodyHtml = currentCat ? `
        <section class="section-card">
          <h2 class="section-title">${esc(currentCat.title)}</h2>
          <p class="section-sub">${esc(currentCat.subtitle)}</p>
          <div class="sub-tabs" role="tablist">
            ${foodTabs.map((ft) => `
              <button type="button" class="sub-tab-btn ${activeFoodKey === ft.id ? 'active' : ''}" data-food-filter="${esc(ft.id)}">${esc(ft.label)}</button>
            `).join('')}
          </div>
          ${renderFoodListHtml(activeFoodKey)}
        </section>
      ` : '';
    } else if (state.infoSub === 'tickets') {
      const coreTotal = DATA.ticketSummary
        .filter((t) => !t.optional)
        .reduce((acc, t) => acc + t.price, 0);
      const twdEst = Math.round(coreTotal * state.rate);
      bodyHtml = `
        <section class="section-card">
          <h2 class="section-title">全趟門票與體驗費用總覽（每人）</h2>
          <p class="section-sub">請由 AI 實查最新官方票價後更新，方便估算需準備的現金。</p>
          <div class="data-list">
            ${DATA.ticketSummary.map((t) => `
              <div class="ticket-row">
                <div>
                  <div class="ticket-name"><span class="check-tag">${esc(t.day)}</span>${esc(t.item)}</div>
                  <div class="ticket-note">${esc(t.note)}</div>
                </div>
                <div class="ticket-price">${t.price > 0 ? `¥${formatNum(t.price)}` : '已預訂'}</div>
              </div>
            `).join('')}
          </div>
          <div class="ticket-total">
            <span>必排付費項目每人小計</span>
            <span>¥${formatNum(coreTotal)}（約 NT$${formatNum(twdEst)}）</span>
          </div>
        </section>
      `;
    } else if (state.infoSub === 'transport') {
      bodyHtml = `
        <section class="section-card">
          <h2 class="section-title">全趟交通速查與計程車理由</h2>
          <p class="section-sub">原則：大眾運輸優先，僅在拖大行李、交通不便或深夜末班車後共乘計程車。</p>
          <div class="data-list">
            ${DATA.transportSummary.map((tr) => `
              <article class="transport-card">
                <div class="transport-seg">${esc(tr.segment)}</div>
                <div class="transport-meta">${esc(tr.mode)} ｜ ${esc(tr.time)} ｜ ${esc(tr.cost)}</div>
                <div class="transport-tip">${esc(tr.tip)}</div>
              </article>
            `).join('')}
          </div>
        </section>
      `;
    } else if (state.infoSub === 'souvenirs') {
      bodyHtml = renderSouvenirsBody();
    } else if (state.infoSub === 'outfit') {
      bodyHtml = renderOutfitBody();
    } else {
      bodyHtml = `
        <section class="section-card">
          <h2 class="section-title">去回程航班資訊</h2>
          <p class="section-sub">公開頁面不含訂位代碼與機票號碼，報到請查各自電子機票信件。</p>
          <div class="data-list">
            ${DATA.flights.map((fl) => `
              <article class="transport-card">
                <div class="transport-seg"><span class="check-tag">${esc(fl.label)}</span>${esc(fl.carrier)}</div>
                <div class="transport-meta">${esc(fl.date)} ｜ ${esc(fl.route)}</div>
                <div class="transport-tip">${esc(fl.notes)}</div>
              </article>
            `).join('')}
          </div>
        </section>

        ${DATA.accommodations.map((acc) => `
          <section class="section-card">
            <h2 class="section-title">${esc(acc.name)}</h2>
            <p class="section-sub">${esc(acc.city)} ｜ ${esc(acc.sub)}</p>
            <div class="facts-grid">
              <div class="fact-row"><span class="fact-label">入退時間</span><span class="fact-val">${esc(acc.checkin)}</span></div>
              ${acc.phone ? `<div class="fact-row"><span class="fact-label">飯店電話</span><span class="fact-val">${esc(acc.phone)}</span></div>` : ''}
            </div>
            <ul class="rule-list">
              ${acc.rules.map((r) => `<li>${esc(r)}</li>`).join('')}
            </ul>
            <div class="loc-block">
              <div class="loc-text">${esc(acc.address)}</div>
              <div class="loc-coords">座標：${esc(acc.coords)}</div>
              <div class="action-row">
                <a class="btn btn-map" href="${mapUrl(acc.mapQuery, acc.coords)}" target="_blank" rel="noopener noreferrer">開啟地圖</a>
                <button type="button" class="btn btn-copy" data-copy="${esc(`${acc.name} ${acc.address}`)}" data-copy-label="住宿地址">複製地址</button>
                ${acc.address ? `<button type="button" class="btn btn-driver" data-show-name="${esc(acc.name)}" data-show-address="${esc(acc.address)}">給司機看</button>` : ''}
              </div>
            </div>
          </section>
        `).join('')}
      `;
    }

    return `
      <div class="sub-tabs" role="tablist" aria-label="須知子分類">
        ${subTabs.map((t) => `
          <button type="button" class="sub-tab-btn ${state.infoSub === t.id ? 'active' : ''}" data-info-sub="${t.id}">${esc(t.label)}</button>
        `).join('')}
      </div>
      ${bodyHtml}
    `;
  }

  function phraseCategories() {
    const data = window.PHRASES_DATA;
    if (!data || typeof data !== 'object' || !Array.isArray(data.categories)) return [];
    return data.categories.filter((cat) => cat && typeof cat === 'object' && cat.id && cat.label);
  }

  function renderPhrasesBody() {
    const data = window.PHRASES_DATA;
    const cats = phraseCategories();
    const emergency = data && Array.isArray(data.emergency)
      ? data.emergency.filter((row) => row && typeof row === 'object' && row.number)
      : [];
    if (!data || typeof data !== 'object' || (!emergency.length && !cats.length)) {
      return missingPanel('日語／緊急');
    }
    const active = cats.find((cat) => cat.id === state.phraseFilter) || cats[0] || null;
    const items = active && Array.isArray(active.items)
      ? active.items.filter((item) => item && typeof item === 'object')
      : [];
    return `
      <section class="section-card">
        <h2 class="section-title">${esc(data.title || '日語／緊急')}</h2>
        ${data.subtitle ? `<p class="section-sub">${esc(data.subtitle)}</p>` : ''}
        ${emergency.length ? `
          <div class="emergency-list">
            ${emergency.map((row) => {
              const tel = String(row.number).replace(/[^\d+]/g, '');
              return `
                <article class="emergency-card">
                  <div class="emergency-main">
                    <div class="emergency-label">${esc(row.label)}</div>
                    <a class="emergency-num" href="tel:${tel}">${esc(row.number)}</a>
                    ${row.note ? `<div class="emergency-note">${esc(row.note)}</div>` : ''}
                  </div>
                  <button type="button" class="mini-btn" data-copy="${esc(row.number)}" data-copy-label="${esc(row.label || '電話')}">複製</button>
                </article>
              `;
            }).join('')}
          </div>
        ` : ''}
      </section>
      ${cats.length ? `
        <section class="section-card">
          <h2 class="section-title">指著就懂</h2>
          <p class="section-sub">點一張字卡放大給對方看。</p>
          <div class="pill-row" role="tablist" aria-label="日語分類">
            ${cats.map((cat) => `
              <button type="button" class="sub-tab-btn ${active && active.id === cat.id ? 'active' : ''}" data-phrase-filter="${esc(cat.id)}">${esc(cat.label)}</button>
            `).join('')}
          </div>
          ${items.length ? items.map((item, idx) => `
            <button type="button" class="phrase-card" data-phrase-cat="${esc(active.id)}" data-phrase-idx="${idx}">
              <span class="phrase-zh">${esc(item.zh)}</span>
              <span class="phrase-jp">${esc(item.jp)}</span>
              ${item.tip ? `<span class="phrase-tip">${esc(item.tip)}</span>` : ''}
            </button>
          `).join('') : '<p class="section-sub">這個分類目前沒有句子。</p>'}
        </section>
      ` : ''}
    `;
  }

  function renderTicketsGuideBody() {
    const extra = window.EXTRA_GUIDES_DATA;
    const tg = extra && extra.ticketGuide;
    if (!tg) return missingPanel('買票教學');

    return `
      <section class="section-card">
        <h2 class="section-title">${esc(tg.title)}</h2>
        <p class="section-sub">${esc(tg.subtitle)}</p>
        <div class="do-dont-grid">
          <div class="do-box">
            <strong>✅ 交通卡直接嗶就好</strong><br>${esc(tg.suicaRule.ok)}
          </div>
          <div class="dont-box">
            <strong>⚠️ 交通卡不能直接坐（須另買票！）</strong><br>${esc(tg.suicaRule.needTicket)}
          </div>
        </div>
      </section>

      <section class="section-card">
        <h2 class="section-title">對號列車與特急：一步步買票＆進站教學</h2>
        <div class="step-list" style="margin-top:10px;">
          ${tg.specialTrains.map((tr) => `
            <article class="step-card">
              <h3 class="step-heading">${esc(tr.name)}</h3>
              <div class="warn-box" style="margin:6px 0;">${esc(tr.whyNotSuica)}</div>
              <p class="step-body" style="font-weight:700;color:var(--navy);margin-bottom:6px;">${esc(tr.bestWay)}</p>
              <ol class="train-step-list">
                ${tr.steps.map((s) => `<li>${esc(s)}</li>`).join('')}
              </ol>
            </article>
          `).join('')}
        </div>
      </section>

      <section class="section-card">
        <h2 class="section-title">本趟景點門票怎麼買＆收什麼錢？</h2>
        <p class="section-sub">先整理各景點可刷卡或只收現金，出門前先備好零錢最安心！</p>
        <div class="step-list">
          ${tg.attractionTickets.map((at) => `
            <article class="step-card">
              <h3 class="step-heading">${esc(at.place)}</h3>
              <p class="step-body"><strong>買法：</strong>${esc(at.how)}</p>
              <p class="step-body" style="margin-top:4px;"><strong>付款：</strong>${esc(at.pay)}</p>
            </article>
          `).join('')}
        </div>
      </section>
    `;
  }

  function renderTaxiGuideBody() {
    const extra = window.EXTRA_GUIDES_DATA;
    const taxi = extra && extra.taxiGuide;
    if (!taxi) return missingPanel('計程車攻略');

    return `
      <section class="section-card">
        <h2 class="section-title">${esc(taxi.title)}</h2>
        <p class="section-sub">${esc(taxi.subtitle)}</p>
        <div class="step-list">
          ${taxi.steps.map((st, idx) => `
            <article class="step-card ${idx === 2 || idx === 3 ? 'critical' : ''}">
              <span class="step-num">${esc(st.badge)}</span>
              <h3 class="step-heading">${esc(st.heading)}</h3>
              <p class="step-body">${esc(st.body)}</p>
              ${st.tip ? `<div class="taxi-tip-line">${esc(st.tip)}</div>` : ''}
            </article>
          `).join('')}
        </div>
      </section>
    `;
  }

  function renderGuidesTab() {
    const subTabs = [
      { id: 'vjw', label: '入境申報' },
      { id: 'tax', label: '退稅保母級' },
      { id: 'tickets', label: '買票教學' },
      { id: 'taxi', label: '計程車攻略' },
      { id: 'phrases', label: '日語／緊急' }
    ];

    let bodyHtml = '';
    if (state.guideSub === 'vjw') {
      bodyHtml = `
        <section class="section-card">
          <h2 class="section-title">入境與簽證防呆（示範區塊）</h2>
          <div class="alerts-stack" style="margin-top:8px;margin-bottom:0;">
            <div class="alert-card info">
              <div class="alert-title">簽證／免簽資格提醒（請讓 AI 依出發時官方公告實查）</div>
              <div class="alert-body">在此清楚說明台灣護照是否免簽、是否需填電子入境申報，幫旅伴一眼破除迷思。</div>
            </div>
            <div class="alert-card danger">
              <div class="alert-title">提防收費代辦詐騙網站</div>
              <div class="alert-body">多數國家官方電子入境申報為免費網站，切勿透過搜尋廣告付費代辦。</div>
            </div>
          </div>
        </section>

        <section class="section-card">
          <h2 class="section-title">電子入境申報照抄教學（示範）</h2>
          <p class="section-sub">旅伴各自於官方網站完成登錄，並將完成後的 QR Code 截圖存在手機相簿。</p>

          <div class="step-list">
            <article class="step-card">
              <span class="step-num">STEP 1</span>
              <h3 class="step-heading">前往官方網站建帳並核對護照資料</h3>
              <p class="step-body">確認個人英文姓名、護照號碼與效期無誤（若目的地支援電子免稅碼，建議一併開啟）。</p>
            </article>

            <article class="step-card">
              <span class="step-num">STEP 2</span>
              <h3 class="step-heading">填入航班與第一晚住宿（下方一鍵複製！）</h3>
              <p class="step-body">公開網站不放私人電話或訂位碼；若需房東聯絡電話，請旅伴由各自訂房信抄寫：</p>
              <div class="copy-grid">
                ${DATA.vjwCheatSheet.map((row) => `
                  <div class="copy-row">
                    <div class="copy-meta">
                      <div class="copy-label">${esc(row.label)}</div>
                      <div class="copy-val">${esc(row.value)}</div>
                    </div>
                    <button type="button" class="mini-btn" data-copy="${esc(row.value)}" data-copy-label="${esc(row.label)}">複製</button>
                  </div>
                `).join('')}
              </div>
            </article>

            <article class="step-card critical">
              <span class="step-num">STEP 3</span>
              <h3 class="step-heading">完成海關申報並截圖保存 QR Code</h3>
              <p class="step-body">建議起飛前至少 6 小時完成，將二維碼截圖存在相簿，下機沒網路也能快速通關。</p>
            </article>
          </div>
        </section>
      `;
    } else if (state.guideSub === 'phrases') {
      bodyHtml = renderPhrasesBody();
    } else if (state.guideSub === 'tickets') {
      bodyHtml = renderTicketsGuideBody();
    } else if (state.guideSub === 'taxi') {
      bodyHtml = renderTaxiGuideBody();
    } else {
      bodyHtml = `
        <section class="section-card">
          <h2 class="section-title">購物退稅 3 步驟防呆（示範區塊）</h2>
          <div class="xhs-hero">
            <div class="xhs-hero-title">💡 請讓 AI 依目的地最新官方退稅制度替換本頁流程！</div>
            <div class="xhs-example">
              <strong>示範流程說明：</strong><br>
              ① 在標示 Tax-Free 的門市達退稅門檻，結帳出示實體護照並選擇建議退款方式（如退回信用卡）。<br>
              ② 免稅商品離境前不可拆封使用，同張收據集中放於買家本人行李箱。<br>
              ③ 回程提早 3 小時抵機場，依規定先完成海關查驗確認再託運大行李！
            </div>
          </div>
          <div class="do-dont-grid" style="margin-top:10px;">
            <div class="do-box">
              <strong>✅ 必做順手習慣</strong><br>
              ・所有收據與退稅單收進同一個透明夾鏈袋。<br>
              ・免稅商品集中放行李箱最上層方便抽查。
            </div>
            <div class="dont-box">
              <strong>❌ 常見雷區</strong><br>
              ・離境前先拆開吃掉或使用免稅品。<br>
              ・未過海關查驗就先把免稅品託運。
            </div>
          </div>
        </section>

        <section class="section-card">
          <h2 class="section-title">機場海關查驗 3 步驟（示範）</h2>
          <div class="step-list">
            <article class="step-card critical">
              <span class="step-num">第 1 步（⚠️ 先別託運！）</span>
              <h3 class="step-heading">攜帶護照與大行李先至退稅海關區完成確認</h3>
              <p class="step-body">若有提供機場海關專用 Wi-Fi 或自助機台，可像下方這樣做成一鍵複製卡片：</p>
              <div class="copy-grid">
                ${DATA.taxWifiCopy.map((row) => `
                  <div class="copy-row">
                    <div class="copy-meta">
                      <div class="copy-label">${esc(row.label)}</div>
                      <div class="copy-val">${esc(row.value)}</div>
                    </div>
                    <button type="button" class="mini-btn" data-copy="${esc(row.value)}" data-copy-label="${esc(row.label)}">複製</button>
                  </div>
                `).join('')}
              </div>
            </article>

            <article class="step-card">
              <span class="step-num">第 2 步（看查驗結果）</span>
              <h3 class="step-heading">免抽查或人工核對實物</h3>
              <div class="light-grid">
                <div class="light-box green">
                  <strong>🟢 通過（免開箱）</strong><br>確認完成即可前往航空櫃檯託運！
                </div>
                <div class="light-box red">
                  <strong>🔴 抽查核對</strong><br>出示免稅商品與夾鏈袋收據供海關核對後再託運。
                </div>
              </div>
            </article>

            <article class="step-card">
              <span class="step-num">第 3 步（託運與入帳）</span>
              <h3 class="step-heading">前往航空櫃檯報到託運、輕鬆過安檢</h3>
              <p class="step-body">選擇退回信用卡者不須再排現金櫃檯，依退稅機構作業時間入帳即可。</p>
            </article>
          </div>
        </section>
      `;
    }

    return `
      <div class="sub-tabs" role="tablist" aria-label="攻略教學子分類">
        ${subTabs.map((t) => `
          <button type="button" class="sub-tab-btn ${state.guideSub === t.id ? 'active' : ''}" data-guide-sub="${t.id}">${esc(t.label)}</button>
        `).join('')}
      </div>
      ${bodyHtml}
    `;
  }

  function renderToolsTab() {
    if (state.twdValue === '' && state.jpyValue !== '') {
      recalcFromJpy();
    }
    const jpyNum = parseFloat(state.jpyValue) || 0;
    const twdNum = parseFloat(state.twdValue) || 0;
    const perJpy = jpyNum / DATA.meta.partySize;
    const perTwd = twdNum / DATA.meta.partySize;
    const preTaxJpy = jpyNum / 1.1;
    const estRefundJpy = jpyNum - preTaxJpy;
    const estRefundTwd = estRefundJpy * state.rate;

    const doneCount = DATA.checklist.filter((c) => state.checklist[c.id]).length;
    const totalCount = DATA.checklist.length;
    const pct = totalCount ? Math.round((doneCount / totalCount) * 100) : 0;

    const packingCats = window.EXTRA_GUIDES_DATA && Array.isArray(window.EXTRA_GUIDES_DATA.packingCategories)
      ? window.EXTRA_GUIDES_DATA.packingCategories
      : [];
    const allPackItems = packingCats.flatMap((cat) => cat.items || []);
    const packDone = allPackItems.filter((it) => state.packing[it.id]).length;
    const packTotal = allPackItems.length;
    const packPct = packTotal ? Math.round((packDone / packTotal) * 100) : 0;
    const isPacking = state.toolsListTab !== 'todo';

    return `
      <section class="section-card" aria-label="日幣台幣離線換算機">
        <h2 class="section-title">日幣 ⇄ 台幣離線換算機</h2>
        <p class="section-sub">100% 離線可用｜逛街、點餐、計程車分帳、退稅試算一秒搞定</p>

        <div class="calc-rate-bar">
          <div class="rate-input-wrap">
            <span>1 JPY =</span>
            <input id="input-rate" class="rate-input" type="number" step="0.0001" min="0.05" max="1" value="${esc(state.rate)}" aria-label="自訂日幣對台幣匯率">
            <span>TWD</span>
          </div>
          <div style="display:flex;align-items:center;gap:6px;">
            <span style="font-size:0.74rem;color:var(--muted);">${esc(state.rateUpdated)}</span>
            <button type="button" class="mini-btn" id="btn-fetch-rate">更新匯率</button>
          </div>
        </div>

        <div class="calc-field">
          <label class="calc-label" for="input-jpy"><span>日幣 JPY（¥）</span><span>輸入含稅總額</span></label>
          <input id="input-jpy" class="calc-input" type="number" inputmode="decimal" min="0" value="${esc(state.jpyValue)}" placeholder="輸入日幣金額">
        </div>

        <div class="quick-chips" aria-label="常用日幣金額快捷鍵">
          <button type="button" class="chip-btn" data-quick-jpy="500">¥500</button>
          <button type="button" class="chip-btn" data-quick-jpy="1000">¥1,000</button>
          <button type="button" class="chip-btn" data-quick-jpy="3000">¥3,000</button>
          <button type="button" class="chip-btn highlight" data-quick-jpy="5500">¥5,500（免稅門檻）</button>
          <button type="button" class="chip-btn" data-quick-jpy="10000">¥10,000</button>
          <button type="button" class="chip-btn" data-quick-jpy="">清空</button>
        </div>

        <div class="calc-field">
          <label class="calc-label" for="input-twd"><span>台幣 TWD（NT$）</span><span>雙向即時換算</span></label>
          <input id="input-twd" class="calc-input" type="number" inputmode="decimal" min="0" value="${esc(state.twdValue)}" placeholder="輸入台幣金額">
        </div>

        <div class="split-toggle">
          <label for="toggle-split">
            <input id="toggle-split" type="checkbox" ${state.splitThree ? 'checked' : ''}>
            <span>開啟 3 人均分（÷ 3）</span>
          </label>
          <span style="font-size:0.82rem;font-weight:800;color:var(--navy);font-variant-numeric:tabular-nums;" id="split-preview">
            ${state.splitThree ? `每人 ¥${formatNum(Math.round(perJpy))} / NT$${formatNum(Math.round(perTwd))}` : '餐費／計程車超好用'}
          </span>
        </div>

        <div class="calc-summary">
          <div class="summary-box">
            <div class="summary-k" id="summary-left-label">${state.splitThree ? '3 人平分・每人日幣' : '未稅金額參考（÷1.1）'}</div>
            <div class="summary-v" id="summary-left">${state.splitThree ? `¥${formatNum(Math.round(perJpy))}` : `¥${formatNum(Math.round(preTaxJpy))}`}</div>
          </div>
          <div class="summary-box">
            <div class="summary-k" id="summary-right-label">${state.splitThree ? '3 人平分・每人台幣' : '10% 退稅預估（機場後退）'}</div>
            <div class="summary-v" id="summary-right">${state.splitThree ? `NT$${formatNum(Math.round(perTwd))}` : `¥${formatNum(Math.round(estRefundJpy))}（約 NT$${formatNum(Math.round(estRefundTwd))}）`}</div>
          </div>
        </div>
      </section>

      <section class="section-card" aria-label="個人互動檢查清單">
        <div class="personal-note">🔒 個人專屬紀錄：本頁所有打勾、景點打卡與想買收藏都<strong>只存在你自己這台手機</strong>，完全不會影響到旅伴！</div>

        <div class="plan-toggle" role="tablist" aria-label="清單切換" style="margin-bottom:12px;">
          <button type="button" class="plan-btn ${isPacking ? 'active' : ''}" data-tools-list="packing">🧳 出國行李 (${packDone}/${packTotal})</button>
          <button type="button" class="plan-btn ${!isPacking ? 'active' : ''}" data-tools-list="todo">📋 行前待辦 (${doneCount}/${totalCount})</button>
        </div>

        ${isPacking ? `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <div>
              <h2 class="section-title">出國必帶行李檢查清單</h2>
              <p class="section-sub" style="margin-bottom:8px;">勾選進度只保存在這支手機，不會同步給旅伴。</p>
            </div>
            <button type="button" class="mini-btn" id="btn-reset-pack">重設</button>
          </div>

          <div class="progress-wrap">
            <div class="progress-head">
              <span>行李打包進度</span>
              <span>${packDone} / ${packTotal}（${packPct}%）</span>
            </div>
            <div class="progress-track">
              <div class="progress-fill" style="width:${packPct}%"></div>
            </div>
          </div>

          ${packingCats.map((cat) => `
            <div class="pack-cat-block">
              <h3 class="pack-cat-title">${esc(cat.label)}</h3>
              ${(cat.items || []).map((item) => {
                const checked = Boolean(state.packing[item.id]);
                return `
                  <label class="check-item ${checked ? 'done' : ''}">
                    <input type="checkbox" data-pack-id="${esc(item.id)}" ${checked ? 'checked' : ''}>
                    <div>
                      <div class="check-title">${esc(item.item)}</div>
                      <div class="check-desc">${esc(item.note)}</div>
                    </div>
                  </label>
                `;
              }).join('')}
            </div>
          `).join('')}
        ` : `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <div>
              <h2 class="section-title">行前與現場待辦清單</h2>
              <p class="section-sub" style="margin-bottom:8px;">行前預訂、電子入境與出發前必做確認（僅存本機）。</p>
            </div>
            <button type="button" class="mini-btn" id="btn-reset-check">重設</button>
          </div>

          <div class="progress-wrap">
            <div class="progress-head">
              <span>待辦完成進度</span>
              <span>${doneCount} / ${totalCount}（${pct}%）</span>
            </div>
            <div class="progress-track">
              <div class="progress-fill" style="width:${pct}%"></div>
            </div>
          </div>

          <div>
            ${DATA.checklist.map((item) => {
              const checked = Boolean(state.checklist[item.id]);
              return `
                <label class="check-item ${checked ? 'done' : ''}">
                  <input type="checkbox" data-check-id="${esc(item.id)}" ${checked ? 'checked' : ''}>
                  <div>
                    <div class="check-title"><span class="check-tag">${esc(item.tag)}</span>${esc(item.title)}</div>
                    <div class="check-desc">${esc(item.desc)}</div>
                  </div>
                </label>
              `;
            }).join('')}
          </div>
        `}
      </section>
    `;
  }

  function updateCalcSummaryDom() {
    const jpyNum = parseFloat(state.jpyValue) || 0;
    const twdNum = parseFloat(state.twdValue) || 0;
    const perJpy = jpyNum / DATA.meta.partySize;
    const perTwd = twdNum / DATA.meta.partySize;
    const preTaxJpy = jpyNum / 1.1;
    const estRefundJpy = jpyNum - preTaxJpy;
    const estRefundTwd = estRefundJpy * state.rate;

    const preview = document.getElementById('split-preview');
    const leftLabel = document.getElementById('summary-left-label');
    const rightLabel = document.getElementById('summary-right-label');
    const left = document.getElementById('summary-left');
    const right = document.getElementById('summary-right');
    if (preview) {
      preview.textContent = state.splitThree
        ? `每人 ¥${formatNum(Math.round(perJpy))} / NT$${formatNum(Math.round(perTwd))}`
        : '餐費／計程車超好用';
    }
    if (leftLabel) {
      leftLabel.textContent = state.splitThree ? '3 人平分・每人日幣' : '未稅金額參考（÷1.1）';
    }
    if (rightLabel) {
      rightLabel.textContent = state.splitThree ? '3 人平分・每人台幣' : '10% 退稅預估（機場後退）';
    }
    if (left) {
      left.textContent = state.splitThree ? `¥${formatNum(Math.round(perJpy))}` : `¥${formatNum(Math.round(preTaxJpy))}`;
    }
    if (right) {
      right.textContent = state.splitThree
        ? `NT$${formatNum(Math.round(perTwd))}`
        : `¥${formatNum(Math.round(estRefundJpy))}（約 NT$${formatNum(Math.round(estRefundTwd))}）`;
    }
  }

  const EXPENSE_API = '/api/expenses?trip=202X-05_Sample';
  const MEMBER_ID_RE = /^[A-Za-z0-9_-]{2,32}$/;
  const EXPENSE_ID_RE = /^[A-Za-z0-9_-]{6,64}$/;
  const MIN_EXPENSE_MEMBERS = 2;
  const MAX_EXPENSE_MEMBERS = 12;
  const DEFAULT_EXPENSE_MEMBERS = [
    { id: 'm1', name: '旅伴 1' },
    { id: 'm2', name: '旅伴 2' },
    { id: 'm3', name: '旅伴 3' }
  ];
  const EXPENSE_CHIPS = [
    ['🚕 計程車', '計程車'],
    ['🍜 餐飲', '餐飲'],
    ['🎫 門票', '門票'],
    ['🏪 共同採買', '共同採買']
  ];
  state.ledgerBase = normalizeLedger(loadJson(STORAGE.ledgerCache, null));
  state.ledgerQueue = normalizeQueue(loadJson(STORAGE.ledgerQueue, []), state.ledgerBase.members);
  const initialLedger = viewLedger();
  state.expenseMe = loadMemberId(loadStr(STORAGE.expenseMe, ''));
  state.expensePayer = state.expenseMe || initialLedger.members[0].id;
  state.expenseMemberDraft = cloneMembers(initialLedger.members);
  let expenseSyncQueued = false;
  let expenseSyncManual = false;

  function defaultMembers() {
    return DEFAULT_EXPENSE_MEMBERS.map((m) => ({ ...m }));
  }

  function cloneMembers(list) {
    return (Array.isArray(list) ? list : defaultMembers()).map((m) => ({ id: m.id, name: m.name }));
  }

  function hasMember(members, id) {
    return Boolean(id) && Array.isArray(members) && members.some((m) => m.id === id);
  }

  function loadMemberId(raw, members) {
    const id = typeof raw === 'string' ? raw.trim() : '';
    if (!MEMBER_ID_RE.test(id)) return '';
    if (Array.isArray(members) && !hasMember(members, id)) return '';
    return id;
  }

  function normalizeMembers(raw) {
    if (!Array.isArray(raw) || raw.length < MIN_EXPENSE_MEMBERS || raw.length > MAX_EXPENSE_MEMBERS) return null;
    const seen = new Set();
    const out = [];
    for (let i = 0; i < raw.length; i += 1) {
      const entry = raw[i];
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return null;
      const id = String(entry.id || '').trim();
      const name = String(entry.name == null ? '' : entry.name).trim();
      if (!MEMBER_ID_RE.test(id) || seen.has(id)) return null;
      if (name.length < 1 || name.length > 20) return null;
      seen.add(id);
      out.push({ id, name });
    }
    return out;
  }

  const SPLIT_MODES = new Set(['equal', 'exact', 'adjust']);

  function round2(n) {
    return Math.round(n * 100) / 100;
  }

  function sumShares(shares) {
    return Object.keys(shares || {}).reduce((total, id) => total + (Number(shares[id]) || 0), 0);
  }

  /* 精確到分的均分：先分整數分，餘分逐位補給前幾位，保證 sum === amount */
  function splitEqual(amount, ids) {
    const shares = {};
    const list = Array.isArray(ids) ? ids : [];
    if (!list.length) return shares;
    const cents = Math.round(amount * 100);
    const base = Math.floor(cents / list.length);
    const rest = cents - base * list.length;
    list.forEach((id, idx) => {
      shares[id] = (base + (idx < rest ? 1 : 0)) / 100;
    });
    return shares;
  }

  function readShares(raw, members, amount) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    const valid = new Set((members || []).map((m) => m.id));
    const out = {};
    Object.keys(raw).forEach((memberId) => {
      const value = Number(raw[memberId]);
      if (!valid.has(memberId) || !Number.isFinite(value) || value <= 0) return;
      out[memberId] = round2(value);
    });
    if (!Object.keys(out).length) return null;
    if (Math.abs(sumShares(out) - amount) > 0.02) return null;
    return out;
  }

  function normalizeExpenseItem(raw, members) {
    if (!raw || typeof raw !== 'object') return null;
    const id = String(raw.id || '');
    if (!EXPENSE_ID_RE.test(id)) return null;
    const title = String(raw.title || '').trim();
    if (title.length < 1 || title.length > 80) return null;
    const payerId = String(raw.payerId || '').trim();
    if (!MEMBER_ID_RE.test(payerId)) return null;
    const amount = Number(raw.amount);
    if (!Number.isFinite(amount) || amount <= 0 || amount > 10000000) return null;
    if (raw.currency !== 'JPY' && raw.currency !== 'TWD') return null;
    const createdAt = String(raw.createdAt || '');
    if (!createdAt || Number.isNaN(new Date(createdAt).getTime())) return null;
    const splitMode = SPLIT_MODES.has(raw.splitMode) ? raw.splitMode : 'equal';
    const membersOrFallback = Array.isArray(members) && members.length ? members : defaultMembers();
    const shares = readShares(raw.shares, membersOrFallback, amount)
      || splitEqual(amount, membersOrFallback.map((m) => m.id));
    return { id, title, payerId, amount, currency: raw.currency, splitMode, shares, createdAt };
  }

  function normalizeLedger(raw) {
    const members = normalizeMembers(raw && raw.members) || defaultMembers();
    const items = [];
    const source = raw && Array.isArray(raw.items) ? raw.items : [];
    source.forEach((item) => {
      const next = normalizeExpenseItem(item, members);
      if (next) items.push(next);
    });
    items.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
    return {
      trip: '202X-05_Sample',
      members,
      items,
      updatedAt: raw && typeof raw.updatedAt === 'string' ? raw.updatedAt : ''
    };
  }

  function normalizeQueue(raw, members) {
    if (!Array.isArray(raw)) return [];
    const out = [];
    raw.forEach((op) => {
      if (!op || typeof op !== 'object') return;
      if (op.action === 'add' || op.action === 'update') {
        const item = normalizeExpenseItem(op, members);
        if (!item) return;
        if (op.action === 'update') {
          const { createdAt, ...rest } = item;
          out.push({ action: 'update', ...rest });
        } else {
          out.push({ action: 'add', ...item });
        }
      } else if (op.action === 'delete') {
        const id = String(op.id || '');
        if (EXPENSE_ID_RE.test(id)) out.push({ action: 'delete', id });
      } else if (op.action === 'save_members') {
        const next = normalizeMembers(op.members);
        if (next) out.push({ action: 'save_members', members: next });
      }
    });
    return out;
  }

  function cloneLedger(ledger) {
    return {
      trip: '202X-05_Sample',
      members: cloneMembers(ledger.members),
      items: ledger.items.map((item) => ({ ...item, shares: { ...item.shares } })),
      updatedAt: ledger.updatedAt || ''
    };
  }

  function applyExpenseOp(ledger, op) {
    if (!op) return;
    if (op.action === 'add') {
      const item = normalizeExpenseItem(op, ledger.members);
      if (!item) return;
      if (!ledger.items.some((row) => row.id === item.id)) ledger.items.push(item);
    } else if (op.action === 'update') {
      const item = normalizeExpenseItem(op, ledger.members);
      if (!item) return;
      const existing = ledger.items.find((row) => row.id === item.id);
      if (existing) Object.assign(existing, item, { createdAt: existing.createdAt });
    } else if (op.action === 'delete') {
      ledger.items = ledger.items.filter((row) => row.id !== op.id);
    } else if (op.action === 'save_members') {
      const members = normalizeMembers(op.members);
      if (members) ledger.members = members;
    }
    ledger.items.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  }

  function viewLedger() {
    const ledger = cloneLedger(state.ledgerBase);
    state.ledgerQueue.forEach((op) => applyExpenseOp(ledger, op));
    return ledger;
  }

  function reconcileExpenseSelection(members) {
    if (state.expenseMe && !hasMember(members, state.expenseMe)) {
      state.expenseMe = '';
      saveStr(STORAGE.expenseMe, '');
    }
    if (!hasMember(members, state.expensePayer)) {
      state.expensePayer = state.expenseMe || members[0].id;
    }
  }

  /* 付款人或分帳 shares 仍被引用的成員一律鎖定，避免帳目對不到人 */
  function usedMemberIds(ledger) {
    const used = new Set();
    (ledger.items || []).forEach((item) => {
      if (!item) return;
      if (item.payerId) used.add(item.payerId);
      Object.keys(item.shares || {}).forEach((memberId) => {
        if ((Number(item.shares[memberId]) || 0) > 0) used.add(memberId);
      });
    });
    return used;
  }

  function makeMemberId(list) {
    const taken = new Set((list || []).map((m) => m.id));
    for (let i = 0; i < 20; i += 1) {
      const id = `m_${Date.now().toString(36).slice(-4)}${Math.random().toString(36).slice(2, 5)}`;
      if (MEMBER_ID_RE.test(id) && !taken.has(id)) return id;
    }
    return `m_${Date.now()}`;
  }

  function nextDefaultMemberName(list) {
    const names = new Set((list || []).map((m) => String(m.name || '').trim()));
    for (let n = 1; n <= 99; n += 1) {
      const candidate = `旅伴 ${n}`;
      if (!names.has(candidate)) return candidate;
    }
    return `旅伴 ${(list || []).length + 1}`;
  }

  function pendingExpenseIds() {
    const ids = new Set();
    state.ledgerQueue.forEach((op) => {
      if (op.action === 'add') ids.add(op.id);
      if (op.action === 'delete') ids.delete(op.id);
    });
    return ids;
  }

  function saveExpenseQueue() {
    saveJson(STORAGE.ledgerQueue, state.ledgerQueue);
  }

  function saveExpenseBase() {
    saveJson(STORAGE.ledgerCache, state.ledgerBase);
  }

  function formatInputNum(n) {
    if (!Number.isFinite(n)) return '';
    return String(Math.round(n * 100) / 100);
  }

  function formatAmount(n) {
    if (!Number.isFinite(n)) return '0';
    const rounded = Math.round(n * 100) / 100;
    const digits = Math.abs(rounded - Math.round(rounded)) < 0.001 ? 0 : 2;
    return formatNum(rounded, digits);
  }

  function formatMoney(amount, currency) {
    const body = formatAmount(amount);
    return currency === 'TWD' ? `NT$${body}` : `¥${body}`;
  }

  function formatExpenseTime(iso) {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    const p = (n) => String(n).padStart(2, '0');
    return `${p(d.getMonth() + 1)}/${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
  }

  function emptyStats(ids) {
    const out = {};
    ids.forEach((id) => { out[id] = { paid: 0, owed: 0, net: 0 }; });
    return out;
  }

  /* 嚴格依 paid[payerId] += amount、owed[id] += shares[id] 累計 */
  function accumulateStats(stats, items, ids, convert) {
    const known = new Set(ids);
    items.forEach((item) => {
      if (!item) return;
      const factor = convert ? convert(item) : 1;
      if (!Number.isFinite(factor) || factor <= 0) return;
      const amount = item.amount * factor;
      if (known.has(item.payerId)) stats[item.payerId].paid += amount;
      Object.keys(item.shares || {}).forEach((memberId) => {
        if (!known.has(memberId)) return;
        stats[memberId].owed += (Number(item.shares[memberId]) || 0) * factor;
      });
    });
    ids.forEach((id) => { stats[id].net = stats[id].paid - stats[id].owed; });
    return stats;
  }

  /* 貪心債務簡化：每次找最大債權人與最大債務人對沖，產生最少筆數的整數轉帳 */
  function simplifyTransfers(stats, ids, currency) {
    const nets = {};
    ids.forEach((id) => { nets[id] = stats[id].net; });
    const transfers = [];
    const maxSteps = Math.max(6, ids.length * 2);
    for (let guard = 0; guard < maxSteps; guard += 1) {
      let debtorId = '';
      let creditorId = '';
      ids.forEach((id) => {
        if (nets[id] < -0.5 && (!debtorId || nets[id] < nets[debtorId])) debtorId = id;
        if (nets[id] > 0.5 && (!creditorId || nets[id] > nets[creditorId])) creditorId = id;
      });
      if (!debtorId || !creditorId) break;
      const amount = Math.round(Math.min(-nets[debtorId], nets[creditorId]));
      if (amount < 1) break;
      transfers.push({ from: debtorId, to: creditorId, amount, currency });
      nets[debtorId] += amount;
      nets[creditorId] -= amount;
    }
    return transfers;
  }

  function settleCurrency(items, members, currency) {
    const ids = members.map((m) => m.id);
    const stats = accumulateStats(emptyStats(ids), items.filter((item) => item.currency === currency), ids, null);
    const total = ids.reduce((sum, id) => sum + stats[id].paid, 0);
    return { stats, total, transfers: simplifyTransfers(stats, ids, currency) };
  }

  function settleCombined(items, members) {
    const ids = members.map((m) => m.id);
    const stats = accumulateStats(emptyStats(ids), items, ids, (item) => (
      item.currency === 'JPY' ? state.rate : 1
    ));
    const jpyTotal = items.filter((item) => item.currency === 'JPY').reduce((sum, item) => sum + item.amount, 0);
    const total = jpyTotal * state.rate
      + items.filter((item) => item.currency === 'TWD').reduce((sum, item) => sum + item.amount, 0);
    return { stats, total, jpyTotal, transfers: simplifyTransfers(stats, ids, 'TWD') };
  }

  function expenseStatus() {
    if (location.protocol === 'file:') return { kind: 'local', label: '本機模式' };
    if (state.expenseSyncing) return { kind: 'syncing', label: '同步中' };
    if (state.ledgerQueue.length > 0) return { kind: 'pending', label: `待同步 ${state.ledgerQueue.length}` };
    return { kind: 'synced', label: '已同步' };
  }

  function memberName(members, id) {
    const found = Array.isArray(members) ? members.find((m) => m.id === id) : null;
    return found ? found.name : id;
  }

  function memberSlot(members, id) {
    const idx = Array.isArray(members) ? members.findIndex((m) => m.id === id) : -1;
    return idx >= 0 ? idx % 4 : 0;
  }

  function newExpenseId() {
    const rand = Math.random().toString(36).slice(2, 8).padEnd(4, '0');
    return `exp_${Date.now()}_${rand}`;
  }

  function readExpenseFields() {
    const titleEl = document.getElementById('exp-title');
    const amountEl = document.getElementById('exp-amount');
    if (titleEl) state.expenseTitle = titleEl.value;
    if (amountEl) state.expenseAmount = amountEl.value;
    state.expenseMemberDraft.forEach((member) => {
      const el = document.getElementById(`exp-name-${member.id}`);
      if (el) member.name = el.value;
    });
    const shareEls = els.main ? els.main.querySelectorAll('[data-exp-share]') : [];
    shareEls.forEach((el) => {
      const id = el.dataset.expShare;
      state.expenseExactShares[id] = el.value;
    });
    const adjustEls = els.main ? els.main.querySelectorAll('[data-exp-adjust]') : [];
    adjustEls.forEach((el) => {
      const id = el.dataset.expAdjust;
      state.expenseAdjust[id] = el.value;
    });
  }

  function parseFieldNumber(raw) {
    const cleaned = String(raw == null ? '' : raw).replace(/,/g, '').trim();
    if (!cleaned) return NaN;
    return Number(cleaned);
  }

  function currentEqualIds(members) {
    const valid = new Set(members.map((m) => m.id));
    const picked = state.expenseEqualIds.filter((id) => valid.has(id));
    return picked.length ? picked : members.map((m) => m.id);
  }

  function currentExactShares(members) {
    const out = {};
    members.forEach((m) => {
      const value = round2(parseFieldNumber(state.expenseExactShares[m.id]));
      if (Number.isFinite(value) && value > 0) out[m.id] = value;
    });
    return out;
  }

  /* 微調輸入存絕對值，正負號另外記在 expenseAdjustSign（預設加項） */
  function currentAdjustments(members) {
    const out = {};
    members.forEach((m) => {
      const magnitude = Math.abs(round2(parseFieldNumber(state.expenseAdjust[m.id]))) || 0;
      const sign = state.expenseAdjustSign[m.id] === -1 ? -1 : 1;
      out[m.id] = round2(magnitude * sign) || 0;
    });
    return out;
  }

  /* 微調模式：amount - sum(adjust) 由全員均分，回傳每人最終分攤或錯誤 */
  function computeAdjustShares(amount, members) {
    const ids = members.map((m) => m.id);
    const adjust = currentAdjustments(members);
    const adjustSum = ids.reduce((sum, id) => sum + adjust[id], 0);
    const remaining = round2(amount - adjustSum);
    const error = remaining < 0 ? '微調總額超過帳目金額' : '';
    const equalPart = splitEqual(Math.max(remaining, 0), ids);
    const shares = {};
    ids.forEach((id) => {
      shares[id] = round2(equalPart[id] + adjust[id]);
    });
    if (!error && ids.some((id) => shares[id] < 0)) {
      return { shares, remaining, adjustSum, error: '有成員分攤金額變成負數' };
    }
    return { shares, remaining, adjustSum, error };
  }

  function resolveSplit(members) {
    const amount = round2(parseFieldNumber(state.expenseAmount));
    if (!Number.isFinite(amount) || amount <= 0) return { error: '請先輸入大於 0 的金額' };
    if (state.expenseSplitMode === 'equal') {
      const ids = currentEqualIds(members);
      if (!ids.length) return { error: '至少選 1 位分攤成員' };
      return { splitMode: 'equal', shares: splitEqual(amount, ids), amount };
    }
    if (state.expenseSplitMode === 'exact') {
      const shares = currentExactShares(members);
      if (!Object.keys(shares).length) return { error: '請至少填一位成員的金額' };
      const sum = sumShares(shares);
      if (Math.abs(sum - amount) > 0.02) {
        return { error: sum < amount ? `還差 ${formatMoney(round2(amount - sum), state.expenseCurrency)}` : `超出 ${formatMoney(round2(sum - amount), state.expenseCurrency)}` };
      }
      return { splitMode: 'exact', shares, amount };
    }
    const result = computeAdjustShares(amount, members);
    if (result.error) return { error: result.error };
    const shares = {};
    Object.keys(result.shares).forEach((id) => {
      if (result.shares[id] > 0) shares[id] = result.shares[id];
    });
    if (!Object.keys(shares).length) return { error: '分攤結果為 0，請調整' };
    return { splitMode: 'adjust', shares, amount };
  }

  /* innerHTML 重繪會殺掉焦點，靠輸入框的穩定 id 找回並還原游標位置 */
  function paintExpenses() {
    if (state.tab !== 'expenses') return;
    const active = document.activeElement;
    const focusId = active && active.id && els.main.contains(active) ? active.id : '';
    let caret = null;
    if (focusId && typeof active.selectionStart === 'number') caret = active.selectionStart;
    const y = window.scrollY;
    renderMain();
    window.scrollTo(0, y);
    if (!focusId) return;
    const el = document.getElementById(focusId);
    if (!el) return;
    el.focus();
    if (caret !== null) {
      try { el.setSelectionRange(caret, caret); } catch { /* number input */ }
    }
  }

  async function postExpense(op) {
    const res = await fetch(EXPENSE_API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      cache: 'no-store',
      body: JSON.stringify(op)
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      return { ok: false, status: res.status, code: data && data.error ? data.error : 'post_failed' };
    }
    if (!data || typeof data !== 'object' || !Array.isArray(data.items) || !Array.isArray(data.members)) {
      throw new Error('bad ledger');
    }
    return { ok: true, status: res.status, data };
  }

  async function pullLedger() {
    const res = await fetch(EXPENSE_API, { cache: 'no-store' });
    if (!res.ok) throw new Error('get failed');
    const data = await res.json();
    if (!data || typeof data !== 'object' || !Array.isArray(data.items) || !Array.isArray(data.members)) {
      throw new Error('bad ledger');
    }
    state.ledgerBase = normalizeLedger(data);
    saveExpenseBase();
    reconcileExpenseSelection(viewLedger().members);
  }

  async function flushExpenseQueue() {
    while (state.ledgerQueue.length) {
      const op = state.ledgerQueue[0];
      const result = await postExpense(op);
      if (result.ok) {
        state.ledgerBase = normalizeLedger(result.data);
        saveExpenseBase();
        state.ledgerQueue.shift();
        saveExpenseQueue();
        reconcileExpenseSelection(viewLedger().members);
      } else if (result.status >= 400 && result.status < 500) {
        state.ledgerQueue.shift();
        saveExpenseQueue();
        showToast(result.code === 'member_in_use' ? '這位成員已有帳目，無法移除' : '部分變更與最新帳本衝突，已重新同步');
      } else {
        throw new Error(result.code || 'post failed');
      }
    }
  }

  async function syncExpenses(manual) {
    if (location.protocol === 'file:') {
      if (manual) showToast('本機模式，帳本只存在這支手機');
      paintExpenses();
      return;
    }
    if (state.expenseSyncing) {
      expenseSyncQueued = true;
      expenseSyncManual = expenseSyncManual || Boolean(manual);
      return;
    }
    state.expenseSyncing = true;
    expenseSyncManual = Boolean(manual);
    paintExpenses();
    try {
      for (;;) {
        expenseSyncQueued = false;
        await flushExpenseQueue();
        await pullLedger();
        if (!expenseSyncQueued) break;
      }
      if (expenseSyncManual) showToast('帳本已同步');
    } catch {
      if (expenseSyncManual) showToast('暫時連不上，已先記在本機');
    } finally {
      const again = expenseSyncQueued;
      const againManual = expenseSyncManual;
      state.expenseSyncing = false;
      expenseSyncQueued = false;
      expenseSyncManual = false;
      paintExpenses();
      if (again) syncExpenses(againManual);
    }
  }

  function setExpenseMe(id) {
    const members = viewLedger().members;
    if (!hasMember(members, id)) return;
    state.expenseMe = id;
    saveStr(STORAGE.expenseMe, id);
    state.expensePayer = id;
    state.expenseSwitchOpen = false;
    paintExpenses();
  }

  function toggleExpenseRename() {
    if (state.expenseRenameOpen) {
      state.expenseRenameOpen = false;
    } else {
      state.expenseMemberDraft = cloneMembers(viewLedger().members);
      state.expenseRenameOpen = true;
    }
    paintExpenses();
  }

  function addMemberDraft() {
    readExpenseFields();
    if (state.expenseMemberDraft.length >= MAX_EXPENSE_MEMBERS) {
      showToast(`最多 ${MAX_EXPENSE_MEMBERS} 位成員`);
      return;
    }
    const next = {
      id: makeMemberId(state.expenseMemberDraft),
      name: nextDefaultMemberName(state.expenseMemberDraft)
    };
    state.expenseMemberDraft.push(next);
    paintExpenses();
    const inp = document.getElementById(`exp-name-${next.id}`);
    if (inp) {
      inp.focus();
      try { inp.select(); } catch { /* ignore */ }
    }
  }

  function removeMemberDraft(id) {
    readExpenseFields();
    if (state.expenseMemberDraft.length <= MIN_EXPENSE_MEMBERS) {
      showToast(`至少需要 ${MIN_EXPENSE_MEMBERS} 位成員`);
      return;
    }
    if (usedMemberIds(viewLedger()).has(id)) {
      showToast('這位成員已有帳目，無法移除');
      return;
    }
    state.expenseMemberDraft = state.expenseMemberDraft.filter((m) => m.id !== id);
    paintExpenses();
  }

  function saveMemberNames() {
    readExpenseFields();
    const members = normalizeMembers(state.expenseMemberDraft);
    if (!members) {
      showToast(`成員 ${MIN_EXPENSE_MEMBERS}–${MAX_EXPENSE_MEMBERS} 人，每個名字 1–20 字`);
      return;
    }
    const nextIds = new Set(members.map((m) => m.id));
    for (const payerId of usedMemberIds(viewLedger())) {
      if (!nextIds.has(payerId)) {
        showToast('已有帳目的成員無法移除');
        return;
      }
    }
    const last = state.ledgerQueue[state.ledgerQueue.length - 1];
    if (last && last.action === 'save_members') {
      state.ledgerQueue[state.ledgerQueue.length - 1] = { action: 'save_members', members };
    } else {
      state.ledgerQueue.push({ action: 'save_members', members });
    }
    saveExpenseQueue();
    reconcileExpenseSelection(members);
    state.expenseRenameOpen = false;
    paintExpenses();
    showToast(`已更新成員（${members.length} 人）`);
    syncExpenses(false);
  }

  function resetExpenseForm(members) {
    state.expenseTitle = '';
    state.expenseAmount = '';
    state.expenseSplitMode = 'equal';
    state.expenseEqualIds = members.map((m) => m.id);
    state.expenseExactShares = {};
    state.expenseAdjust = {};
    state.expenseEditId = '';
  }

  function startEditExpense(id) {
    const ledger = viewLedger();
    const item = ledger.items.find((row) => row.id === id);
    if (!item) return;
    readExpenseFields();
    state.expenseEditId = item.id;
    state.expenseTitle = item.title;
    state.expenseAmount = formatInputNum(item.amount);
    state.expenseCurrency = item.currency;
    state.expensePayer = item.payerId;
    state.expenseExactShares = {};
    state.expenseAdjust = {};
    if (item.splitMode === 'equal') {
      const ids = Object.keys(item.shares).filter((memberId) => hasMember(ledger.members, memberId));
      state.expenseSplitMode = 'equal';
      state.expenseEqualIds = ids.length ? ids : ledger.members.map((m) => m.id);
    } else {
      /* exact 或 adjust 一律用 exact 模式帶入精確 shares，無損且不會因四捨五入走鐘 */
      state.expenseSplitMode = 'exact';
      state.expenseEqualIds = ledger.members.map((m) => m.id);
      Object.keys(item.shares).forEach((memberId) => {
        state.expenseExactShares[memberId] = formatInputNum(item.shares[memberId]);
      });
    }
    paintExpenses();
    const form = document.getElementById('exp-form-card');
    if (form) form.scrollIntoView({ behavior: 'smooth', block: 'start' });
    const titleEl = document.getElementById('exp-title');
    if (titleEl) titleEl.focus();
  }

  function cancelEditExpense() {
    resetExpenseForm(viewLedger().members);
    paintExpenses();
  }

  function submitExpense() {
    readExpenseFields();
    const ledger = viewLedger();
    const members = ledger.members;
    const title = state.expenseTitle.trim();
    if (title.length < 1 || title.length > 80) {
      showToast('請填項目，80 字以內');
      return;
    }
    const resolved = resolveSplit(members);
    if (resolved.error) {
      showToast(resolved.error);
      return;
    }
    const payerId = hasMember(members, state.expensePayer)
      ? state.expensePayer
      : (hasMember(members, state.expenseMe) ? state.expenseMe : members[0].id);
    const fields = {
      title,
      payerId,
      amount: resolved.amount,
      currency: state.expenseCurrency === 'TWD' ? 'TWD' : 'JPY',
      splitMode: resolved.splitMode,
      shares: resolved.shares
    };
    const editingId = state.expenseEditId;
    if (editingId) {
      queueExpenseUpdate(editingId, fields);
      resetExpenseForm(members);
      paintExpenses();
      showToast('已儲存修改');
      syncExpenses(false);
      return;
    }
    state.ledgerQueue.push({
      action: 'add',
      id: newExpenseId(),
      ...fields,
      createdAt: new Date().toISOString()
    });
    saveExpenseQueue();
    resetExpenseForm(members);
    state.expensePayer = hasMember(members, state.expenseMe) ? state.expenseMe : members[0].id;
    paintExpenses();
    showToast('已記上一筆');
    syncExpenses(false);
  }

  /* 尚未同步的 add 直接就地改寫；已在伺服器上的才排 update（同 id 只留一筆） */
  function queueExpenseUpdate(id, fields) {
    const pendingAdd = state.ledgerQueue.find((op) => op.action === 'add' && op.id === id);
    if (pendingAdd) {
      Object.assign(pendingAdd, fields);
    } else {
      state.ledgerQueue = state.ledgerQueue.filter((op) => !(op.action === 'update' && op.id === id));
      state.ledgerQueue.push({ action: 'update', id, ...fields });
    }
    saveExpenseQueue();
  }

  function deleteExpense(id) {
    if (!EXPENSE_ID_RE.test(id)) return;
    const queuedAdd = state.ledgerQueue.some((op) => op.action === 'add' && op.id === id);
    state.ledgerQueue = state.ledgerQueue.filter((op) => !(op.action === 'add' && op.id === id));
    state.ledgerQueue = state.ledgerQueue.filter((op) => !(op.action === 'update' && op.id === id));
    const inBase = state.ledgerBase.items.some((item) => item.id === id);
    if (inBase) {
      state.ledgerQueue = state.ledgerQueue.filter((op) => !(op.action === 'delete' && op.id === id));
      state.ledgerQueue.push({ action: 'delete', id });
    }
    if (state.expenseEditId === id) resetExpenseForm(viewLedger().members);
    saveExpenseQueue();
    paintExpenses();
    showToast('已刪除這筆');
    if (inBase || queuedAdd) syncExpenses(false);
  }

  function renderTransferLines(transfers, members, currency) {
    if (!transfers.length) return '<p class="exp-balanced">目前不用互轉</p>';
    return transfers.map((row) => `
      <p class="exp-transfer">${esc(memberName(members, row.from))} → ${esc(memberName(members, row.to))}　<strong>${esc(formatMoney(row.amount, currency))}</strong></p>
    `).join('');
  }

  function renderRenameDrawer(ledger) {
    if (!state.expenseRenameOpen) return '';
    const used = usedMemberIds(ledger);
    const draft = state.expenseMemberDraft;
    const canRemoveAny = draft.length > MIN_EXPENSE_MEMBERS;
    const canAdd = draft.length < MAX_EXPENSE_MEMBERS;
    return `
      <div class="exp-rename">
        <p class="section-sub">成員名單（${draft.length} 人）會同步到所有人的手機，分帳會依人數平分。</p>
        ${draft.map((member, idx) => {
          const locked = used.has(member.id);
          const disabled = !canRemoveAny || locked;
          const reason = locked ? '已有帳目紀錄，無法移除' : (!canRemoveAny ? `至少保留 ${MIN_EXPENSE_MEMBERS} 人` : `移除第 ${idx + 1} 人`);
          return `
            <div class="exp-member-row">
              <span class="exp-member-idx">#${idx + 1}</span>
              <input id="exp-name-${esc(member.id)}" class="exp-input" type="text" maxlength="20" autocomplete="off" data-exp-name="${esc(member.id)}" value="${esc(member.name || '')}" placeholder="旅伴 ${idx + 1}" aria-label="第 ${idx + 1} 位成員名字">
              <button type="button" class="exp-member-rm" data-exp-member-rm="${esc(member.id)}" ${disabled ? 'disabled' : ''} title="${esc(reason)}" aria-label="${esc(reason)}">✕</button>
            </div>
          `;
        }).join('')}
        <div class="exp-member-actions">
          <button type="button" class="exp-add-member" id="exp-add-member" ${canAdd ? '' : 'disabled'}>${canAdd ? '＋ 新增成員' : `已達上限 ${MAX_EXPENSE_MEMBERS} 人`}</button>
          <button type="button" class="exp-save" id="exp-save-names">儲存成員（${draft.length} 人）</button>
        </div>
        <p class="exp-member-hint">支援 ${MIN_EXPENSE_MEMBERS}–${MAX_EXPENSE_MEMBERS} 人；已有付款紀錄的成員需先刪帳目才能移除。</p>
      </div>
    `;
  }

  function splitModeButtonsHtml() {
    const modes = [
      ['equal', '平分'],
      ['exact', '指定金額'],
      ['adjust', '微調 +/-']
    ];
    return `
      <div class="exp-seg exp-seg-3" role="group" aria-label="分帳方式">
        ${modes.map(([id, label]) => `
          <button type="button" class="exp-seg-btn ${state.expenseSplitMode === id ? 'active' : ''}" data-exp-split-mode="${id}" aria-pressed="${state.expenseSplitMode === id ? 'true' : 'false'}">${label}</button>
        `).join('')}
      </div>
    `;
  }

  function equalModeHtml(members, amount) {
    const picked = currentEqualIds(members);
    const pickedSet = new Set(picked);
    const names = picked.map((id) => memberName(members, id));
    let summary;
    if (!names.length) summary = '請至少選 1 位分攤成員';
    else if (names.length === 1) summary = `專屬代墊：僅由 ${names[0]} 負擔`;
    else {
      const per = Number.isFinite(amount) && amount > 0 ? amount / names.length : 0;
      summary = Number.isFinite(amount) && amount > 0
        ? `${names.length} 人平分，每人約 ${formatMoney(round2(per), state.expenseCurrency)}`
        : `${names.length} 人平分`;
    }
    return `
      <div class="exp-split-block">
        <span class="exp-name-label">分攤成員（預設全選）</span>
        <div class="quick-chips exp-split-pills" role="group" aria-label="選擇分攤成員">
          ${members.map((member) => {
            const on = pickedSet.has(member.id);
            return `
              <button type="button" class="chip-btn exp-pill ${on ? 'active' : ''}" data-exp-equal-toggle="${esc(member.id)}" aria-pressed="${on ? 'true' : 'false'}">${esc(member.name)}</button>
            `;
          }).join('')}
        </div>
        <p class="exp-split-summary" id="exp-split-summary">${esc(summary)}</p>
      </div>
    `;
  }

  function exactModeHtml(members) {
    const amount = round2(parseFieldNumber(state.expenseAmount));
    const shares = currentExactShares(members);
    const sum = sumShares(shares);
    return `
      <div class="exp-split-block">
        <span class="exp-name-label">各人分攤金額（可分開填，再按比例攤差額）</span>
        ${members.map((member) => `
          <div class="exp-split-row">
            <span class="exp-split-name">${esc(member.name)}</span>
            <input class="exp-input exp-split-input" id="exp-share-${esc(member.id)}" type="number" inputmode="decimal" min="0" step="any" data-exp-share="${esc(member.id)}" value="${esc(state.expenseExactShares[member.id] || '')}" aria-label="${esc(member.name)} 分攤金額">
            <button type="button" class="exp-text-btn exp-fill-btn" data-exp-fill-rest="${esc(member.id)}">填剩餘</button>
          </div>
        `).join('')}
        <div class="exp-balance ${balanceTone(amount, sum, Object.keys(shares).length)}" id="exp-balance">
          ${esc(balanceText(amount, sum, Object.keys(shares).length))}
        </div>
        <div class="exp-split-actions">
          <button type="button" class="exp-text-btn" id="exp-scale-shares">按比例攤差額</button>
          <button type="button" class="exp-text-btn" id="exp-total-from-shares">以合計帶入總額</button>
        </div>
      </div>
    `;
  }

  function balanceTone(amount, sum, filledCount) {
    if (!Number.isFinite(amount) || amount <= 0 || !filledCount) return 'is-idle';
    return Math.abs(round2(sum - amount)) <= 0.01 ? 'is-ok' : 'is-off';
  }

  function balanceText(amount, sum, filledCount) {
    if (!Number.isFinite(amount) || amount <= 0) return '先輸入總金額，再分配各人金額';
    if (!filledCount) return `${formatMoney(amount, state.expenseCurrency)} 尚未分配到任何人`;
    const diff = round2(sum - amount);
    if (Math.abs(diff) <= 0.01) return `已吻合 ${formatMoney(amount, state.expenseCurrency)}`;
    return diff < 0
      ? `還差 ${formatMoney(round2(-diff), state.expenseCurrency)}`
      : `超出 ${formatMoney(diff, state.expenseCurrency)}`;
  }

  function adjustModeHtml(members) {
    const amount = round2(parseFieldNumber(state.expenseAmount));
    const result = computeAdjustShares(Number.isFinite(amount) && amount > 0 ? amount : 0, members);
    return `
      <div class="exp-split-block">
        <span class="exp-name-label">個別加減（其餘由 ${members.length} 人平分）</span>
        ${members.map((member) => {
          const sign = state.expenseAdjustSign[member.id] === -1 ? -1 : 1;
          const finalShare = result.shares[member.id] || 0;
          return `
            <div class="exp-split-row exp-adjust-row">
              <span class="exp-split-name">${esc(member.name)}</span>
              <button type="button" class="exp-sign-btn ${sign === -1 ? 'is-minus' : 'is-plus'}" data-exp-sign="${esc(member.id)}" aria-label="${esc(member.name)} 加減切換">${sign === -1 ? '−' : '＋'}</button>
              <input class="exp-input exp-split-input" id="exp-adjust-${esc(member.id)}" type="number" inputmode="decimal" min="0" step="any" data-exp-adjust="${esc(member.id)}" value="${esc(state.expenseAdjust[member.id] || '')}" placeholder="0" aria-label="${esc(member.name)} 微調金額">
              <span class="exp-adjust-final" data-exp-adjust-final="${esc(member.id)}">${esc(formatMoney(finalShare, state.expenseCurrency))}</span>
            </div>
          `;
        }).join('')}
        <div class="exp-balance ${result.error ? 'is-off' : 'is-idle'}" id="exp-adjust-note">
          ${result.error ? esc(result.error) : `均分基準 ${esc(formatMoney(round2(result.remaining), state.expenseCurrency))}（已扣微調）`}
        </div>
      </div>
    `;
  }

  function splitFormHtml(members, amount) {
    if (state.expenseSplitMode === 'exact') return exactModeHtml(members);
    if (state.expenseSplitMode === 'adjust') return adjustModeHtml(members);
    return equalModeHtml(members, amount);
  }

  /* 把「總額 − 其他人已填」直接灌進這一列，省去心算 */
  function fillRestRest(memberId) {
    readExpenseFields();
    const members = viewLedger().members;
    if (!hasMember(members, memberId)) return;
    const amount = round2(parseFieldNumber(state.expenseAmount));
    if (!Number.isFinite(amount) || amount <= 0) {
      showToast('請先輸入總金額');
      return;
    }
    const filled = currentExactShares(members);
    const others = members.reduce((sum, member) => (
      member.id === memberId ? sum : sum + (Number(filled[member.id]) || 0)
    ), 0);
    const rest = round2(amount - others);
    if (rest <= 0) {
      showToast('其他人已填滿，沒有剩餘可帶入');
      return;
    }
    state.expenseExactShares[memberId] = formatInputNum(rest);
    paintExpenses();
    showToast(`已帶入剩餘 ${formatMoney(rest, state.expenseCurrency)}`);
  }

  /* 依現有比例放大／縮小，讓總和精準等於總額（解餐廳稅金／服務費） */
  function scaleSharesToTotal() {
    readExpenseFields();
    const members = viewLedger().members;
    const amount = round2(parseFieldNumber(state.expenseAmount));
    const current = currentExactShares(members);
    const ids = Object.keys(current);
    if (!Number.isFinite(amount) || amount <= 0) {
      showToast('請先輸入總金額');
      return;
    }
    if (!ids.length) {
      showToast('請先填至少一個人的金額');
      return;
    }
    const sum = sumShares(current);
    const scaled = {};
    ids.forEach((id) => {
      scaled[id] = round2((current[id] / sum) * amount);
    });
    /* 比例換算的尾差補給金額最大的人，確保 sum === amount */
    const diff = round2(amount - sumShares(scaled));
    if (Math.abs(diff) > 0.001) {
      const largest = ids.reduce((best, id) => (scaled[id] > scaled[best] ? id : best), ids[0]);
      scaled[largest] = round2(scaled[largest] + diff);
    }
    state.expenseExactShares = {};
    Object.keys(scaled).forEach((id) => {
      state.expenseExactShares[id] = formatInputNum(scaled[id]);
    });
    paintExpenses();
    showToast(`已按比例攤到 ${formatMoney(amount, state.expenseCurrency)}`);
  }

  /* 反向操作：把各人已填金額加總，直接當成這筆總額 */
  function totalFromShares() {
    readExpenseFields();
    const members = viewLedger().members;
    const shares = currentExactShares(members);
    const sum = round2(sumShares(shares));
    if (sum <= 0) {
      showToast('請先填至少一個人的金額');
      return;
    }
    state.expenseAmount = formatInputNum(sum);
    paintExpenses();
    showToast(`總額已帶入 ${formatMoney(sum, state.expenseCurrency)}`);
  }

  /* 輸入時只更新摘要／餘額／比例提示，不重繪整頁，避免手機鍵盤收起與游標跳位 */
  function updateSplitPreviewDom() {
    const members = viewLedger().members;
    const amount = round2(parseFieldNumber(state.expenseAmount));
    if (state.expenseSplitMode === 'equal') {
      const summary = document.getElementById('exp-split-summary');
      if (!summary) return;
      const picked = currentEqualIds(members);
      const names = picked.map((id) => memberName(members, id));
      if (names.length === 1) summary.textContent = `專屬代墊：僅由 ${names[0]} 負擔`;
      else if (Number.isFinite(amount) && amount > 0) {
        summary.textContent = `${names.length} 人平分，每人約 ${formatMoney(round2(amount / names.length), state.expenseCurrency)}`;
      } else {
        summary.textContent = `${names.length} 人平分`;
      }
      return;
    }
    if (state.expenseSplitMode === 'exact') {
      const balance = document.getElementById('exp-balance');
      if (!balance) return;
      const shares = currentExactShares(members);
      const sum = sumShares(shares);
      balance.textContent = balanceText(amount, sum, Object.keys(shares).length);
      balance.className = `exp-balance ${balanceTone(amount, sum, Object.keys(shares).length)}`;
      return;
    }
    const note = document.getElementById('exp-adjust-note');
    if (!note) return;
    const result = computeAdjustShares(Number.isFinite(amount) && amount > 0 ? amount : 0, members);
    note.textContent = result.error
      ? result.error
      : `均分基準 ${formatMoney(round2(result.remaining), state.expenseCurrency)}（已扣微調）`;
    note.className = `exp-balance ${result.error ? 'is-off' : 'is-idle'}`;
    members.forEach((member) => {
      const row = els.main.querySelector(`[data-exp-adjust-final="${member.id}"]`);
      if (row) row.textContent = formatMoney(result.shares[member.id] || 0, state.expenseCurrency);
    });
  }

  /* 一鍵複製的純文字結算，貼到 LINE 也不怕格式跑掉 */
  function buildSettlementText(ledger, members) {
    const combinedMode = state.expenseSettleMode === 'combined';
    const jpy = settleCurrency(ledger.items, members, 'JPY');
    const twd = settleCurrency(ledger.items, members, 'TWD');
    const merged = settleCombined(ledger.items, members);
    const lines = [`【${DATA.meta.title} 分帳結算】`];
    if (combinedMode) {
      lines.push(`總支出：約 NT$${formatNum(Math.round(merged.total))}（日幣 ¥${formatNum(jpy.total)} 以 1 JPY ≈ ${state.rate} TWD 換算）`);
      members.forEach((member) => {
        const row = merged.stats[member.id];
        const net = round2(row.net);
        const netText = Math.abs(net) < 0.5 ? '已結清' : (net > 0 ? `應收 NT$${formatAmount(net)}` : `應付 NT$${formatAmount(-net)}`);
        lines.push(`・${member.name}：墊付 NT$${formatAmount(row.paid)}／應付 NT$${formatAmount(row.owed)} → ${netText}`);
      });
      lines.push('建議轉帳：');
      if (!merged.transfers.length) lines.push('　目前不用互轉');
      merged.transfers.forEach((row) => {
        lines.push(`　${memberName(members, row.from)} → ${memberName(members, row.to)}　NT$${formatAmount(row.amount)}`);
      });
    } else {
      lines.push(`日幣合計 ¥${formatNum(jpy.total)}；台幣合計 NT$${formatNum(twd.total)}；估算約 NT$${formatNum(Math.round(merged.total))}（1 JPY ≈ ${state.rate} TWD）`);
      members.forEach((member) => {
        const j = jpy.stats[member.id];
        const t = twd.stats[member.id];
        lines.push(`・${member.name}：日幣墊 ¥${formatAmount(j.paid)}／花 ¥${formatAmount(j.owed)}；台幣墊 NT$${formatAmount(t.paid)}／花 NT$${formatAmount(t.owed)}`);
      });
      lines.push('日幣轉帳：');
      if (!jpy.transfers.length) lines.push('　目前不用互轉');
      jpy.transfers.forEach((row) => {
        lines.push(`　${memberName(members, row.from)} → ${memberName(members, row.to)}　¥${formatAmount(row.amount)}`);
      });
      lines.push('台幣轉帳：');
      if (!twd.transfers.length) lines.push('　目前不用互轉');
      twd.transfers.forEach((row) => {
        lines.push(`　${memberName(members, row.from)} → ${memberName(members, row.to)}　NT$${formatAmount(row.amount)}`);
      });
    }
    return lines.join('\n');
  }

  function renderExpensesTab() {
    const ledger = viewLedger();
    const members = ledger.members;
    const memberCount = members.length;
    const status = expenseStatus();
    const me = hasMember(members, state.expenseMe) ? state.expenseMe : '';
    const payer = hasMember(members, state.expensePayer) ? state.expensePayer : (me || members[0].id);
    const jpy = settleCurrency(ledger.items, members, 'JPY');
    const twd = settleCurrency(ledger.items, members, 'TWD');
    const combined = jpy.total * state.rate + twd.total;
    const pending = pendingExpenseIds();
    const meName = me ? memberName(members, me) : '';
    const identityHtml = me ? `
      <div class="exp-bar">
        <div class="exp-me">本機：${esc(meName)}</div>
        <button type="button" class="exp-text-btn" id="exp-switch-toggle" aria-expanded="${state.expenseSwitchOpen ? 'true' : 'false'}">切換</button>
        <button type="button" class="exp-text-btn" id="exp-rename-toggle" aria-expanded="${state.expenseRenameOpen ? 'true' : 'false'}">成員(${memberCount})</button>
        <button type="button" class="exp-text-btn" id="exp-sync">↻ 同步</button>
        <span class="exp-status is-${status.kind}" id="exp-status">${esc(status.label)}</span>
      </div>
      ${state.expenseSwitchOpen ? `
        <div class="exp-who" role="group" aria-label="切換這支手機的身份">
          ${members.map((member) => `
            <button type="button" class="exp-who-btn" data-exp-pick="${esc(member.id)}">${esc(member.name)}</button>
          `).join('')}
        </div>
      ` : ''}
      ${renderRenameDrawer(ledger)}
    ` : `
      <section class="section-card exp-who-card" aria-label="設定這支手機的身份">
        <h2 class="section-title">這支手機是誰？</h2>
        <p class="section-sub">選一次之後，記帳會自動帶入付款人。</p>
        <div class="exp-who" role="group" aria-label="這支手機是誰">
          ${members.map((member) => `
            <button type="button" class="exp-who-btn" data-exp-pick="${esc(member.id)}">${esc(member.name)}</button>
          `).join('')}
        </div>
        <button type="button" class="exp-text-btn" id="exp-rename-toggle" aria-expanded="${state.expenseRenameOpen ? 'true' : 'false'}">管理成員・改名（${memberCount} 人）</button>
        ${renderRenameDrawer(ledger)}
      </section>
    `;

    return `
      ${identityHtml}
      <section class="section-card${state.expenseEditId ? ' exp-editing' : ''}" aria-label="快速記帳" id="exp-form-card">
        <div class="exp-form-head">
          <h2 class="section-title">${state.expenseEditId ? '編輯帳目' : '記一筆'}</h2>
          <button type="button" class="exp-text-btn exp-help-btn" id="exp-help-toggle" aria-expanded="${state.expenseHelpOpen ? 'true' : 'false'}">${state.expenseHelpOpen ? '收合說明' : '？ 怎麼用'}</button>
        </div>
        ${state.expenseHelpOpen ? `
          <div class="exp-help-box" role="note" aria-label="記帳操作說明">
            <ul class="exp-help-list">
              <li><span class="exp-help-tag">平分</span>預設全員均分；點人頭可取消沒參加者（只留 1 人＝單獨代墊）。</li>
              <li><span class="exp-help-tag">指定金額</span>各點各的時各自填金額；點「填剩餘」免心算，含稅總額點「按比例攤差額」自動攤稅。</li>
              <li><span class="exp-help-tag">微調 +/-</span>多數平分、僅少數人多點（＋）或少算（−）；填完差額，其餘自動平分。</li>
              <li><span class="exp-help-tag">改／刪／結算</span>下方帳目點「編輯」修改、「✕」刪除；結算可切「合併台幣」並一鍵複製貼 LINE。</li>
            </ul>
          </div>
        ` : ''}
        ${state.expenseEditId ? `
          <div class="exp-edit-banner">
            <span>${esc(`編輯中：${state.expenseTitle || '未命名'}`)}</span>
          </div>
        ` : ''}
        <p class="section-sub">誰先付錢，就記在誰頭上。預設 ${memberCount} 人平分，也可指定金額或微調。</p>
        <div class="quick-chips" role="group" aria-label="付款人">
          ${members.map((member) => `
            <button type="button" class="chip-btn exp-payer ${payer === member.id ? 'active' : ''}" data-exp-payer="${esc(member.id)}" aria-pressed="${payer === member.id ? 'true' : 'false'}">${esc(member.name)}</button>
          `).join('')}
        </div>
        <div class="quick-chips" aria-label="常用項目">
          ${EXPENSE_CHIPS.map(([label, title]) => `
            <button type="button" class="chip-btn ${state.expenseTitle.trim() === title ? 'highlight' : ''}" data-exp-chip="${esc(title)}">${label}</button>
          `).join('')}
        </div>
        <label class="exp-name-label" for="exp-title">項目</label>
        <input id="exp-title" class="exp-input" type="text" maxlength="80" autocomplete="off" placeholder="例如計程車、午餐" value="${esc(state.expenseTitle)}" style="margin-bottom:8px;">
        <label class="exp-name-label" for="exp-amount">金額</label>
        <input id="exp-amount" class="exp-input exp-amount" type="number" inputmode="decimal" min="0" step="any" placeholder="輸入金額" value="${esc(state.expenseAmount)}">
        <div class="exp-seg" role="group" aria-label="幣別">
          <button type="button" class="exp-seg-btn ${state.expenseCurrency !== 'TWD' ? 'active' : ''}" data-exp-ccy="JPY" aria-pressed="${state.expenseCurrency !== 'TWD' ? 'true' : 'false'}">JPY ¥</button>
          <button type="button" class="exp-seg-btn ${state.expenseCurrency === 'TWD' ? 'active' : ''}" data-exp-ccy="TWD" aria-pressed="${state.expenseCurrency === 'TWD' ? 'true' : 'false'}">TWD NT$</button>
        </div>
        ${splitModeButtonsHtml()}
        ${splitFormHtml(members, round2(parseFieldNumber(state.expenseAmount)))}
        <button type="button" class="exp-submit" id="exp-submit">${state.expenseEditId ? '儲存修改' : (state.expenseSplitMode === 'equal' ? `＋ 記一筆（${currentEqualIds(members).length}人平分）` : (state.expenseSplitMode === 'exact' ? '＋ 記一筆（指定金額）' : '＋ 記一筆（微調分攤）'))}</button>
        ${state.expenseEditId ? '<button type="button" class="exp-cancel-edit" id="exp-cancel-edit">取消編輯</button>' : ''}
      </section>
      ${renderSettlementHtml(ledger, members)}
      <section class="section-card" aria-label="帳目">
        <h2 class="section-title">帳目</h2>
        ${ledger.items.length ? ledger.items.map((item) => `
          <article class="exp-card${state.expenseEditId === item.id ? ' is-editing' : ''}">
            <div class="exp-card-top">
              <span class="exp-badge" data-slot="${memberSlot(members, item.payerId)}">${esc(memberName(members, item.payerId))}</span>
              <div class="exp-card-title">${esc(item.title)}</div>
              <button type="button" class="exp-edit-btn" data-exp-edit="${esc(item.id)}" aria-label="編輯這筆">編輯</button>
              <button type="button" class="exp-del" data-exp-del="${esc(item.id)}" aria-label="刪除這筆">✕</button>
            </div>
            <div class="exp-card-amt">${esc(formatMoney(item.amount, item.currency))}</div>
            <div class="exp-card-split">${splitCardText(item, members)}</div>
            <div class="exp-card-meta">
              <time datetime="${esc(item.createdAt)}">${esc(formatExpenseTime(item.createdAt))}</time>
              ${pending.has(item.id) ? '<span class="exp-pending">待同步</span>' : ''}
            </div>
          </article>
        `).join('') : '<p class="exp-empty">還沒有帳目。</p>'}
      </section>
    `;
  }

  /* 卡片分帳摘要：平分顯示人數與每人金額，指定/微調顯示緊湊逐人明細 */
  function splitCardText(item, members) {
    const entries = Object.keys(item.shares || {})
      .filter((id) => (Number(item.shares[id]) || 0) > 0)
      .sort((a, b) => members.findIndex((m) => m.id === a) - members.findIndex((m) => m.id === b));
    if (!entries.length) return '';
    if (item.splitMode === 'equal') {
      const per = Number(item.shares[entries[0]]) || 0;
      if (entries.length === 1) return `僅 ${esc(memberName(members, entries[0]))} 負擔`;
      const uniform = entries.every((id) => Math.abs((Number(item.shares[id]) || 0) - per) <= 0.01);
      const names = entries.map((id) => memberName(members, id)).join('、');
      if (uniform) {
        return `${entries.length} 人平分 ${esc(formatMoney(per, item.currency))}/人（${esc(names)}）`;
      }
      return `${entries.length} 人平分（${esc(names)}）`;
    }
    return entries.map((id) => `${esc(memberName(members, id))} ${esc(formatMoney(item.shares[id], item.currency))}`).join(' · ');
  }

  function memberStatLine(member, stats, currency) {
    const row = stats[member.id] || { paid: 0, owed: 0, net: 0 };
    const net = round2(row.net);
    const netText = Math.abs(net) < 0.5 ? '已結清' : (net > 0 ? `+應收 ${formatMoney(net, currency)}` : `-應付 ${formatMoney(-net, currency)}`);
    return `
      <div class="exp-paid ${Math.abs(net) < 0.5 ? 'is-even' : (net > 0 ? 'is-credit' : 'is-debt')}">
        <span class="exp-paid-name">${esc(member.name)}</span>
        <span class="exp-paid-amt">墊 ${esc(formatMoney(row.paid, currency))}</span>
        <span class="exp-paid-amt">花 ${esc(formatMoney(row.owed, currency))}</span>
        <span class="exp-paid-net">${esc(netText)}</span>
      </div>
    `;
  }

  function renderSettlementHtml(ledger, members) {
    const memberCount = members.length;
    const combinedMode = state.expenseSettleMode === 'combined';
    const jpy = settleCurrency(ledger.items, members, 'JPY');
    const twd = settleCurrency(ledger.items, members, 'TWD');
    const merged = settleCombined(ledger.items, members);
    const mergeRate = `1 JPY ≈ ${esc(state.rate)} TWD`;
    return `
      <section class="section-card" aria-label="${memberCount} 人結算">
        <h2 class="section-title">${memberCount} 人結算</h2>
        <div class="exp-seg" role="group" aria-label="結算幣別模式">
          <button type="button" class="exp-seg-btn ${!combinedMode ? 'active' : ''}" data-exp-settle="split" aria-pressed="${!combinedMode ? 'true' : 'false'}">分幣別</button>
          <button type="button" class="exp-seg-btn ${combinedMode ? 'active' : ''}" data-exp-settle="combined" aria-pressed="${combinedMode ? 'true' : 'false'}">合併台幣</button>
        </div>
        <div class="exp-totals">
          <div class="exp-total">
            <div class="exp-total-k">日幣合計</div>
            <div class="exp-total-v">${esc(formatMoney(jpy.total, 'JPY'))}</div>
          </div>
          <div class="exp-total">
            <div class="exp-total-k">台幣合計</div>
            <div class="exp-total-v">${esc(formatMoney(twd.total, 'TWD'))}</div>
          </div>
          <div class="exp-total is-wide">
            <div class="exp-total-k">估算合計（${mergeRate}）</div>
            <div class="exp-total-v">約 NT$${esc(formatNum(Math.round(merged.total)))}</div>
          </div>
        </div>
        ${combinedMode
          ? members.map((member) => memberStatLine(member, merged.stats, 'TWD')).join('')
          : `${members.map((member) => memberStatLine(member, jpy.stats, 'JPY')).join('')}
             <p class="exp-member-hint">台幣帳目另計：${members.map((member) => `${esc(member.name)} 墊 ${esc(formatMoney(twd.stats[member.id].paid, 'TWD'))}／花 ${esc(formatMoney(twd.stats[member.id].owed, 'TWD'))}`).join('、')}</p>`}
        ${combinedMode ? `
          <h3 class="exp-subhead">合併後誰該給誰（依 ${mergeRate} 換算）</h3>
          ${renderTransferLines(merged.transfers, members, 'TWD')}
        ` : `
          <h3 class="exp-subhead">日幣誰該給誰</h3>
          ${renderTransferLines(jpy.transfers, members, 'JPY')}
          <h3 class="exp-subhead">台幣誰該給誰</h3>
          ${renderTransferLines(twd.transfers, members, 'TWD')}
        `}
        <button type="button" class="exp-copy-settle" id="exp-copy-settle">複製結算（貼到 LINE）</button>
      </section>
    `;
  }

  function handleExpenseClick(e) {
    if (state.tab !== 'expenses') return false;
    const pick = e.target.closest('[data-exp-pick]');
    if (pick) {
      setExpenseMe(pick.dataset.expPick);
      return true;
    }
    if (e.target.closest('#exp-switch-toggle')) {
      state.expenseSwitchOpen = !state.expenseSwitchOpen;
      paintExpenses();
      return true;
    }
    if (e.target.closest('#exp-rename-toggle')) {
      toggleExpenseRename();
      return true;
    }
    if (e.target.closest('#exp-add-member')) {
      addMemberDraft();
      return true;
    }
    const rmMember = e.target.closest('[data-exp-member-rm]');
    if (rmMember) {
      removeMemberDraft(rmMember.dataset.expMemberRm || '');
      return true;
    }
    if (e.target.closest('#exp-sync')) {
      syncExpenses(true);
      return true;
    }
    const payerBtn = e.target.closest('[data-exp-payer]');
    if (payerBtn) {
      const id = loadMemberId(payerBtn.dataset.expPayer, viewLedger().members);
      if (id) {
        state.expensePayer = id;
        paintExpenses();
      }
      return true;
    }
    const chip = e.target.closest('[data-exp-chip]');
    if (chip) {
      state.expenseTitle = chip.dataset.expChip || '';
      paintExpenses();
      return true;
    }
    const ccy = e.target.closest('[data-exp-ccy]');
    if (ccy) {
      state.expenseCurrency = ccy.dataset.expCcy === 'TWD' ? 'TWD' : 'JPY';
      paintExpenses();
      return true;
    }
    if (e.target.closest('#exp-submit')) {
      submitExpense();
      return true;
    }
    if (e.target.closest('#exp-help-toggle')) {
      readExpenseFields();
      state.expenseHelpOpen = !state.expenseHelpOpen;
      paintExpenses();
      return true;
    }
    if (e.target.closest('#exp-cancel-edit')) {
      cancelEditExpense();
      return true;
    }
    const editBtn = e.target.closest('[data-exp-edit]');
    if (editBtn) {
      startEditExpense(editBtn.dataset.expEdit || '');
      return true;
    }
    const modeBtn = e.target.closest('[data-exp-split-mode]');
    if (modeBtn) {
      readExpenseFields();
      state.expenseSplitMode = SPLIT_MODES.has(modeBtn.dataset.expSplitMode) ? modeBtn.dataset.expSplitMode : 'equal';
      paintExpenses();
      return true;
    }
    const equalToggle = e.target.closest('[data-exp-equal-toggle]');
    if (equalToggle) {
      readExpenseFields();
      const members = viewLedger().members;
      const id = loadMemberId(equalToggle.dataset.expEqualToggle, members);
      if (id) {
        const picked = new Set(currentEqualIds(members));
        if (picked.has(id)) picked.delete(id);
        else picked.add(id);
        if (!picked.size) {
          showToast('至少要保留 1 位分攤成員');
        } else {
          state.expenseEqualIds = members.map((m) => m.id).filter((memberId) => picked.has(memberId));
        }
      }
      paintExpenses();
      return true;
    }
    const fillRest = e.target.closest('[data-exp-fill-rest]');
    if (fillRest) {
      fillRestRest(fillRest.dataset.expFillRest || '');
      return true;
    }
    if (e.target.closest('#exp-scale-shares')) {
      scaleSharesToTotal();
      return true;
    }
    if (e.target.closest('#exp-total-from-shares')) {
      totalFromShares();
      return true;
    }
    const sign = e.target.closest('[data-exp-sign]');
    if (sign) {
      readExpenseFields();
      const id = sign.dataset.expSign;
      state.expenseAdjustSign[id] = state.expenseAdjustSign[id] === -1 ? 1 : -1;
      paintExpenses();
      return true;
    }
    const settleBtn = e.target.closest('[data-exp-settle]');
    if (settleBtn) {
      state.expenseSettleMode = settleBtn.dataset.expSettle === 'combined' ? 'combined' : 'split';
      paintExpenses();
      return true;
    }
    if (e.target.closest('#exp-copy-settle')) {
      const ledger = viewLedger();
      copyText(buildSettlementText(ledger, ledger.members), '結算摘要');
      return true;
    }
    if (e.target.closest('#exp-save-names')) {
      saveMemberNames();
      return true;
    }
    const del = e.target.closest('[data-exp-del]');
    if (del) {
      deleteExpense(del.dataset.expDel || '');
      return true;
    }
    return false;
  }

  function renderNavState() {
    els.navBtns.forEach((btn) => {
      const active = btn.dataset.tab === state.tab;
      btn.classList.toggle('active', active);
      if (active) btn.setAttribute('aria-current', 'page');
      else btn.removeAttribute('aria-current');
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
    renderNavState();
    if (state.tab === 'itinerary') {
      renderDayStrip();
      els.main.innerHTML = renderItineraryTab();
    } else if (state.tab === 'info') {
      els.main.innerHTML = renderInfoTab();
    } else if (state.tab === 'guides') {
      els.main.innerHTML = renderGuidesTab();
    } else if (state.tab === 'expenses') {
      els.main.innerHTML = renderExpensesTab();
    } else {
      els.main.innerHTML = renderToolsTab();
    }
    els.main.querySelectorAll('.sub-tabs .sub-tab-btn.active').forEach((btn) => {
      try {
        btn.scrollIntoView({ inline: 'center', block: 'nearest' });
      } catch {
        /* ignore */
      }
    });
    state.pulseKey = '';
  }

  function switchTab(tab) {
    state.tab = tab;
    saveStr(STORAGE.tab, tab);
    if (tab === 'expenses') {
      const members = viewLedger().members;
      state.expensePayer = state.expenseMe || members[0].id;
    }
    renderMain();
    window.scrollTo({ top: 0, behavior: 'auto' });
    if (tab === 'expenses') syncExpenses(false);
  }

  /* 全域事件委派 */
  els.dayStrip.addEventListener('click', (e) => {
    const btn = e.target.closest('.day-tab');
    if (!btn) return;
    switchDay(btn.dataset.day);
  });

  els.navBtns.forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  els.btnTheme.addEventListener('click', () => {
    const next = state.colorMode === 'dark' ? 'light' : 'dark';
    saveStr(STORAGE.theme, next);
    applyColorMode(next);
  });

  els.btnQuickCalc.addEventListener('click', () => {
    switchTab('tools');
    setTimeout(() => {
      const inp = document.getElementById('input-jpy');
      if (inp) inp.focus();
    }, 60);
  });

  els.main.addEventListener('click', (e) => {
    if (handleExpenseClick(e)) return;

    const copyBtn = e.target.closest('[data-copy]');
    if (copyBtn) {
      copyText(copyBtn.dataset.copy, copyBtn.dataset.copyLabel);
      return;
    }

    const driverBtn = e.target.closest('[data-show-address]');
    if (driverBtn) {
      openShowCard({
        kind: 'taxi',
        name: driverBtn.dataset.showName || '',
        address: driverBtn.dataset.showAddress || '',
        line: 'dest'
      });
      return;
    }

    const checkinBtn = e.target.closest('[data-checkin]');
    if (checkinBtn) {
      const key = checkinBtn.dataset.checkin;
      if (state.doneStops[key]) delete state.doneStops[key];
      else {
        state.doneStops[key] = true;
        state.pulseKey = key;
      }
      saveJson(STORAGE.doneStops, state.doneStops);
      rerenderKeepScroll();
      return;
    }

    if (e.target.closest('#btn-next-stop')) {
      jumpNextStop();
      return;
    }

    const wishBtn = e.target.closest('[data-wish]');
    if (wishBtn) {
      const key = wishBtn.dataset.wish;
      if (state.wishlist[key]) delete state.wishlist[key];
      else state.wishlist[key] = true;
      saveJson(STORAGE.wishlist, state.wishlist);
      rerenderKeepScroll();
      return;
    }

    const phraseBtn = e.target.closest('[data-phrase-idx]');
    if (phraseBtn) {
      const cat = phraseCategories().find((row) => row.id === phraseBtn.dataset.phraseCat);
      const item = cat && Array.isArray(cat.items) ? cat.items[Number(phraseBtn.dataset.phraseIdx)] : null;
      if (!item) return;
      openShowCard({
        kind: 'phrase',
        jp: item.jp || '',
        romaji: item.romaji || '',
        zh: item.zh || ''
      });
      return;
    }

    const phraseFilterBtn = e.target.closest('[data-phrase-filter]');
    if (phraseFilterBtn) {
      state.phraseFilter = phraseFilterBtn.dataset.phraseFilter;
      renderMain();
      return;
    }

    const planBtn = e.target.closest('[data-plan]');
    if (planBtn) {
      state.dayPlan = planBtn.dataset.plan;
      saveStr(STORAGE.dayPlan, state.dayPlan);
      renderMain();
      return;
    }

    const foodDrawerBtn = e.target.closest('[data-food-drawer]');
    if (foodDrawerBtn) {
      const key = foodDrawerBtn.dataset.foodDrawer;
      state.openFoodDrawers[key] = !state.openFoodDrawers[key];
      renderMain();
      return;
    }

    const infoSubBtn = e.target.closest('[data-info-sub]');
    if (infoSubBtn) {
      state.infoSub = infoSubBtn.dataset.infoSub;
      saveStr(STORAGE.infoSub, state.infoSub);
      renderMain();
      return;
    }

    const foodFilterBtn = e.target.closest('[data-food-filter]');
    if (foodFilterBtn) {
      state.foodFilter = foodFilterBtn.dataset.foodFilter;
      saveStr(STORAGE.foodFilter, state.foodFilter);
      renderMain();
      return;
    }

    const guideSubBtn = e.target.closest('[data-guide-sub]');
    if (guideSubBtn) {
      state.guideSub = guideSubBtn.dataset.guideSub;
      saveStr(STORAGE.guideSub, state.guideSub);
      renderMain();
      return;
    }

    const quickJpyBtn = e.target.closest('[data-quick-jpy]');
    if (quickJpyBtn) {
      state.jpyValue = quickJpyBtn.dataset.quickJpy;
      recalcFromJpy();
      const jpyEl = document.getElementById('input-jpy');
      const twdEl = document.getElementById('input-twd');
      if (jpyEl) jpyEl.value = state.jpyValue;
      if (twdEl) twdEl.value = state.twdValue;
      updateCalcSummaryDom();
      return;
    }

    if (e.target.closest('#btn-refresh-weather')) {
      fetchWeather(true);
      return;
    }

    if (e.target.closest('#btn-open-outfit')) {
      state.tab = 'info';
      state.infoSub = 'outfit';
      saveStr(STORAGE.tab, state.tab);
      saveStr(STORAGE.infoSub, state.infoSub);
      renderMain();
      window.scrollTo({ top: 0, behavior: 'auto' });
      return;
    }

    const souvenirFilterBtn = e.target.closest('[data-souvenir-filter]');
    if (souvenirFilterBtn) {
      state.souvenirFilter = souvenirFilterBtn.dataset.souvenirFilter;
      saveStr(STORAGE.souvenirFilter, state.souvenirFilter);
      renderMain();
      return;
    }

    if (e.target.closest('#btn-fetch-rate')) {
      fetchLiveRate();
      return;
    }

    const toolsListBtn = e.target.closest('[data-tools-list]');
    if (toolsListBtn) {
      state.toolsListTab = toolsListBtn.dataset.toolsList;
      saveStr(STORAGE.toolsListTab, state.toolsListTab);
      rerenderKeepScroll();
      return;
    }

    if (e.target.closest('#btn-reset-pack')) {
      state.packing = {};
      saveJson(STORAGE.packing, state.packing);
      rerenderKeepScroll();
      showToast('已重設自己的行李清單勾選狀態');
      return;
    }

    if (e.target.closest('#btn-reset-check')) {
      state.checklist = {};
      saveJson(STORAGE.checklist, state.checklist);
      rerenderKeepScroll();
      showToast('已重設自己的待辦清單勾選狀態');
    }
  });

  els.main.addEventListener('input', (e) => {
    if (e.target.dataset && e.target.dataset.expName) {
      const found = state.expenseMemberDraft.find((m) => m.id === e.target.dataset.expName);
      if (found) found.name = e.target.value;
      return;
    }
    const id = e.target.id;
    if (id === 'exp-title') {
      state.expenseTitle = e.target.value;
      return;
    }
    if (id === 'exp-amount') {
      state.expenseAmount = e.target.value;
      updateSplitPreviewDom();
      return;
    }
    const shareId = e.target.dataset && e.target.dataset.expShare;
    if (shareId) {
      state.expenseExactShares[shareId] = e.target.value;
      updateSplitPreviewDom();
      return;
    }
    const adjustId = e.target.dataset && e.target.dataset.expAdjust;
    if (adjustId) {
      state.expenseAdjust[adjustId] = e.target.value;
      updateSplitPreviewDom();
      return;
    }
    if (id === 'input-jpy') {
      state.jpyValue = e.target.value;
      recalcFromJpy();
      const twdEl = document.getElementById('input-twd');
      if (twdEl) twdEl.value = state.twdValue;
      updateCalcSummaryDom();
    } else if (id === 'input-twd') {
      state.twdValue = e.target.value;
      recalcFromTwd();
      const jpyEl = document.getElementById('input-jpy');
      if (jpyEl) jpyEl.value = state.jpyValue;
      updateCalcSummaryDom();
    } else if (id === 'input-rate') {
      const next = parseFloat(e.target.value);
      if (Number.isFinite(next) && next > 0.01 && next < 5) {
        state.rate = next;
        state.rateUpdated = '自訂匯率';
        saveStr(STORAGE.rate, state.rate);
        saveStr(STORAGE.rateUpdated, state.rateUpdated);
        recalcFromJpy();
        const twdEl = document.getElementById('input-twd');
        if (twdEl) twdEl.value = state.twdValue;
        updateCalcSummaryDom();
      }
    }
  });

  els.main.addEventListener('change', (e) => {
    if (e.target.id === 'toggle-split') {
      state.splitThree = e.target.checked;
      updateCalcSummaryDom();
      return;
    }
    const packId = e.target.dataset.packId;
    if (packId) {
      if (e.target.checked) state.packing[packId] = true;
      else delete state.packing[packId];
      saveJson(STORAGE.packing, state.packing);
      rerenderKeepScroll();
      return;
    }
    const checkId = e.target.dataset.checkId;
    if (checkId) {
      state.checklist[checkId] = e.target.checked;
      saveJson(STORAGE.checklist, state.checklist);
      rerenderKeepScroll();
    }
  });

  /* 離線狀態指示 */
  function updateOnlineStatus() {
    const online = navigator.onLine;
    els.netStatus.textContent = online ? '離線就緒' : '離線模式';
    els.netStatus.classList.toggle('offline', !online);
  }
  window.addEventListener('online', () => {
    updateOnlineStatus();
    fetchWeather(false);
    syncExpenses(false);
  });
  window.addEventListener('offline', updateOnlineStatus);

  /* Service Worker 註冊與更新提示（確保改版後旅伴不會看到舊行程） */
  function setupServiceWorker() {
    if (!('serviceWorker' in navigator)) return;

    let refreshing = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (refreshing) return;
      refreshing = true;
      window.location.reload();
    });

    els.btnReloadSw.addEventListener('click', () => {
      if (waitingWorker) {
        waitingWorker.postMessage({ type: 'SKIP_WAITING' });
      } else {
        window.location.reload();
      }
    });

    window.addEventListener('load', async () => {
      try {
        const reg = await navigator.serviceWorker.register('./sw.js', { scope: './' });
        if (reg.waiting) {
          waitingWorker = reg.waiting;
          els.updateBanner.hidden = false;
        }
        reg.addEventListener('updatefound', () => {
          const worker = reg.installing;
          if (!worker) return;
          worker.addEventListener('statechange', () => {
            if (worker.state === 'installed' && navigator.serviceWorker.controller) {
              waitingWorker = worker;
              els.updateBanner.hidden = false;
            }
          });
        });
      } catch {
        /* local file:// or blocked SW */
      }
    });
  }

  const TAXI_QUICK = [
    { id: 'dest', label: '目的地地址' },
    { id: 'stop', label: 'ここで止めてください', jp: 'ここで止めてください', zh: '請在這裡停車' },
    { id: 'receipt', label: '領収書をお願いします', jp: '領収書をお願いします', zh: '請給我收據' },
    { id: 'card', label: 'クレジットカードは使えますか？', jp: 'クレジットカードは使えますか？', zh: '可以刷卡嗎？' }
  ];

  function renderShowCard() {
    const card = state.card;
    if (!card || !els.showCard) return;
    if (card.kind === 'phrase') {
      els.showKicker.textContent = card.zh || '日語溝通卡';
      els.showBody.innerHTML = `
        <p class="show-jp">${esc(card.jp)}</p>
        ${card.romaji ? `<p class="show-romaji">${esc(card.romaji)}</p>` : ''}
        ${card.zh ? `<p class="show-zh">${esc(card.zh)}</p>` : ''}
      `;
      els.showQuick.hidden = true;
      els.showQuick.innerHTML = '';
      return;
    }
    const line = TAXI_QUICK.find((row) => row.id === card.line) || TAXI_QUICK[0];
    els.showKicker.textContent = 'すみません、こちらまでお願いします。';
    if (line.id === 'dest') {
      els.showBody.innerHTML = `
        ${card.name ? `<p class="show-name">${esc(card.name)}</p>` : ''}
        <p class="show-address">${esc(card.address)}</p>
      `;
    } else {
      els.showBody.innerHTML = `
        <p class="show-jp">${esc(line.jp)}</p>
        <p class="show-zh">${esc(line.zh)}</p>
      `;
    }
    els.showQuick.hidden = false;
    els.showQuick.innerHTML = TAXI_QUICK.map((row) => `
      <button type="button" class="show-quick-btn${row.id === line.id ? ' active' : ''}" data-taxi-line="${row.id}">${esc(row.label)}</button>
    `).join('');
  }

  function openShowCard(card) {
    state.card = card;
    renderShowCard();
    els.showCard.hidden = false;
    document.body.classList.add('card-open');
    const closeBtn = els.showCard.querySelector('.show-card-close');
    if (closeBtn) closeBtn.focus();
  }

  function closeShowCard() {
    if (!state.card) return;
    state.card = null;
    els.showCard.hidden = true;
    document.body.classList.remove('card-open');
  }

  function jumpNextStop() {
    const card = els.main.querySelector('.stop-card:not(.is-done)');
    if (!card) {
      showToast('今天每一站都打卡了');
      return;
    }
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    card.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  }

  els.showCard.addEventListener('click', (e) => {
    if (e.target.closest('[data-close-card]')) {
      closeShowCard();
      return;
    }
    const lineBtn = e.target.closest('[data-taxi-line]');
    if (lineBtn && state.card && state.card.kind === 'taxi') {
      state.card.line = lineBtn.dataset.taxiLine;
      renderShowCard();
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && state.card) {
      e.preventDefault();
      closeShowCard();
    }
  });

  let swipe = null;
  document.addEventListener('touchstart', (e) => {
    if (state.tab !== 'itinerary' || state.card || e.touches.length !== 1) {
      swipe = null;
      return;
    }
    if (e.target.closest('.sub-tabs') || e.target.closest('#show-card')) {
      swipe = null;
      return;
    }
    const t = e.touches[0];
    swipe = { x: t.clientX, y: t.clientY };
  }, { passive: true });

  document.addEventListener('touchend', (e) => {
    if (!swipe || state.tab !== 'itinerary' || state.card) {
      swipe = null;
      return;
    }
    const t = e.changedTouches[0];
    const dx = t.clientX - swipe.x;
    const dy = t.clientY - swipe.y;
    swipe = null;
    if (Math.abs(dx) <= 60 || Math.abs(dx) <= Math.abs(dy) * 1.6) return;
    const ids = DATA.days.map((day) => day.id);
    const index = ids.indexOf(state.dayId);
    const next = dx < 0 ? index + 1 : index - 1;
    if (next < 0 || next >= ids.length) return;
    switchDay(ids[next]);
  }, { passive: true });

  document.addEventListener('touchcancel', () => {
    swipe = null;
  }, { passive: true });

  /* 初始化 */
  applyColorMode(state.colorMode);
  updateOnlineStatus();
  recalcFromJpy();
  renderMain();
  setupServiceWorker();
  fetchWeather(false);
  if (state.tab === 'expenses') syncExpenses(false);
})();
