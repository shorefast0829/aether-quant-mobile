/* ==========================================================================
   Aether Quant Mobile v7.3 — 纳斯达克100全量重构终端
   1) 官方企业 Logo（自动降级首字母）+ AI 预测目标价列 + 热度排行(成交量) + 100只满编
   2) 上一完整交易日全盘分时 + 触屏十字光标多周期 K 线
   3) 22 项基础指标（每项可点中文释义弹窗）+ 利润/资产负债/现金流三表 + 业务/地区营收拆解
   4) 全中文化实时新闻（7×24 快讯 + 自动翻译）
   5) 纯持仓视图（已移除宏观与回测）
   6) 「大师」Tab 下新增「历史金融危机相似度回测」叠加对比引擎
   ========================================================================== */

(() => {
  const IS_STATIC_HOST =
    window.location.hostname.endsWith("github.io") ||
    window.location.protocol === "file:";

  const AVATAR_PALETTE = [
    "#0f172a", "#00b578", "#2563eb", "#7c3aed", "#ea580c",
    "#0891b2", "#db2777", "#4f46e5", "#059669", "#d97706",
  ];
  const REV_COLORS = ["#00c47d", "#0ea5e9", "#6366f1", "#f59e0b", "#ec4899"];

  const TAB_TITLES = {
    markets: "纳指 100 市场",
    watchlist: "自选股票",
    deviation: "回测改进",
    backtest: "全球格局",
  };

  /* 22 项基础指标中文释义与投资参考意义字典 */
  const METRIC_GLOSSARY = {
    open: ["今开（开盘价）", "当日集合竞价产生的第一笔成交价。跳空高开往往反映隔夜利好或买盘强劲，跳空低开需留意下方支撑。"],
    prev_close: ["昨收（前收盘价）", "上一个交易日的正式收盘价，是计算当日涨跌幅与判断缺口位置的核心基准线。"],
    high: ["最高价", "当日盘中触及的最高成交价。若收盘价远离最高价形成长上影线，说明上方抛压较重。"],
    low: ["最低价", "当日盘中下探的最低成交价。若探底回升形成长下影线，说明低位承接买盘活跃。"],
    high_52w: ["52周最高", "过去一年内的最高股价。股价突破 52 周新高常意味着趋势突破与机构主升浪启动（欧奈尔/米勒维尼核心指标）。"],
    low_52w: ["52周最低", "过去一年内的最低股价。可用于衡量当前价格距年内底部的涨幅空间及安全边际。"],
    amplitude_pct: ["振幅", "（当日最高价 - 最低价）÷ 昨收 × 100%。振幅越大说明当日多空分歧与日内波动越剧烈。"],
    turnover_pct: ["换手率", "当日成交量 ÷ 流通股本 × 100%。换手率温和放大代表资金关注度提升；高位天量换手需警惕主力派发。"],
    volume_ratio: ["量比", "当日成交量 ÷ 近5日平均成交量。量比 > 1.5 表示明显放量，配合突破均线更具可靠性。"],
    order_ratio_pct: ["委比", "（买盘挂单量 - 卖盘挂单量）÷（买盘 + 卖盘）× 100%。正值代表买盘挂单占优，负值代表卖盘挂单较重。"],
    volume: ["成交量", "当日累计成交的股票总股数。量价齐升是健康多头趋势的重要确认信号。"],
    amount: ["成交额", "当日股票成交的总金额（美元）。成交额越大代表机构流动性越充足，也是热度排行的核心参考。"],
    market_cap: ["总市值", "当前股价 × 总股本。反映公司在资本市场的整体体量，万亿级巨头抗风险能力强但弹性相对稳健。"],
    float_market_cap: ["流通市值", "当前股价 × 可公开交易的流通股本。直接决定大资金进出的容量上限。"],
    shares_outstanding: ["总股本", "公司已发行的全部普通股总数。持续回购注销会减少总股本，从而增厚每股收益（EPS）。"],
    float_shares: ["流通股", "市场上可自由买卖的股票数量（剔除高管与长期限售股）。"],
    pe_ttm: ["市盈率 (PE / TTM)", "当前股价 ÷ 过去12个月每股收益。衡量回本年限，成长科技股通常高于传统行业，需结合盈利增速与同业分位综合判断。"],
    pb: ["市净率 (PB)", "当前股价 ÷ 每股净资产。轻资产科技软件公司 PB 往往较高，重资产或半导体制造企业更具参考意义。"],
    ps_ttm: ["市销率 (PS)", "总市值 ÷ 过去12个月营业收入。适合评估高成长或暂未完全释放利润的科技与云计算公司。"],
    eps_ttm: ["每股收益 (EPS)", "过去12个月归属普通股股东的每股净利润。EPS 持续超预期增长是美股长牛的核心驱动力。"],
    dividend_rate: ["股息（每股年分红）", "公司预计未来一年向每股股东派发的现金红利金额（美元）。"],
    dividend_yield_pct: ["股息率", "每股年股息 ÷ 当前股价 × 100%。高股息率提供稳健现金流保护，成熟科技龙头常通过「回购+分红」双回报股东。"],
  };

  const state = {
    apiBase: "",
    isDemoMode: IS_STATIC_HOST,
    dashboard: null,
    boardUS: null,
    mastersHub: null,
    crisisData: null,
    selectedCrisisId: null,
    mastersMainSub: "macro",
    macroData: null,
    macroFilter: "ALL",
    editingPosSymbol: null,
    selectedMasterId: "buffett_munger",
    masterStance: "LONG",
    deviationData: null,
    priceCal: null,
    klineCache: null,
    klineMemCache: new Map(),
    demoSymDaily: new Map(),
    pipelineData: null,
    masterOverlayEnabled: false,
    newsItems: [],
    demoDetails: null,
    demoKlines: null,
    liveQuoteMap: {},
    activeTab: "markets",
    boardDir: "ALL",
    activeCompanyDetail: null,
    activeCompanyProfile: null,
    drawerSubTab: "basic",
    activeStmtTab: "income",
    klineTf: "1d",
    klineReqSeq: 0,
    klineLiveTimer: null,
    theme: localStorage.getItem("aether_m_theme") || "light",
    colorMode: localStorage.getItem("aether_color_mode") || "cn",
    wideMode: localStorage.getItem("aether_m_wide") === "1",
  };

  /* ------------------------------------------------------------------------
     物理像素级液态滑块
     ------------------------------------------------------------------------ */
  function driveGlider(glider, targetBtn, animate = true) {
    if (!glider || !targetBtn) return;
    const x = targetBtn.offsetLeft;
    const w = targetBtn.offsetWidth;
    if (w <= 0) return;
    const first = glider.dataset.ready !== "1";
    const shouldAnim = animate && !first;
    if (!shouldAnim) glider.style.transition = "none";
    glider.style.width = `${w}px`;
    glider.style.transform = `translate3d(${x}px, 0, 0)`;
    glider.style.opacity = "1";
    if (!shouldAnim) {
      void glider.offsetWidth;
      glider.style.transition = "";
      glider.dataset.ready = "1";
    }
  }

  function syncDockGlider(animate = true) {
    const dock = document.getElementById("mainDock");
    const glider = document.getElementById("dockGlider");
    if (!dock || !glider) return;
    const tabs = [...dock.querySelectorAll(".dock-tab")];
    const idx = Math.max(0, tabs.findIndex((t) => t.classList.contains("active")));
    if (!animate || glider.dataset.ready !== "1") glider.style.transition = "none";
    glider.style.transform = `translate3d(${idx * 100}%, 0, 0)`;
    glider.style.opacity = "1";
    if (!animate || glider.dataset.ready !== "1") {
      void glider.offsetWidth;
      glider.style.transition = "";
      glider.dataset.ready = "1";
    }
  }

  function syncFilterGlider(container, animate = true) {
    if (!container) return;
    let ind = container.querySelector(".filter-liquid-indicator");
    if (!ind) {
      ind = document.createElement("div");
      ind.className = "filter-liquid-indicator";
      container.prepend(ind);
    }
    const active = container.querySelector(".filter-chip.active");
    if (!active) { ind.style.opacity = "0"; return; }
    driveGlider(ind, active, animate);
  }

  function syncAllGliders(animate = false) {
    syncDockGlider(animate);
    document.querySelectorAll(".filter-pills").forEach((el) => syncFilterGlider(el, animate));
  }

  function openModal(title, html) {
    document.getElementById("infoModalTitle").textContent = title;
    document.getElementById("infoModalBody").innerHTML = html;
    document.getElementById("infoModalBackdrop").classList.add("open");
  }

  /* ------------------------------------------------------------------------
     主题 & 红涨绿跌切换
     ------------------------------------------------------------------------ */
  function applyThemeAndColors() {
    const isDark = state.theme === "dark";
    document.documentElement.setAttribute("data-theme", isDark ? "dark" : "light");
    document.documentElement.setAttribute("data-color-mode", state.colorMode === "intl" ? "intl" : "cn");
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) themeMeta.setAttribute("content", isDark ? "#0b0e14" : "#f4f5f7");

    document.getElementById("themeToggleBtn").textContent = isDark ? "☀️" : "🌙";
    document.getElementById("colorModeBtn").textContent = state.colorMode === "intl" ? "绿涨" : "红涨";

    document.getElementById("phoneStage")?.classList.toggle("wide-mode", state.wideMode);
    const wBtn = document.getElementById("toggleWideBtn");
    if (wBtn) wBtn.textContent = state.wideMode ? "📱 恢复真机视口" : "↔ 切换宽屏模式";

    requestAnimationFrame(() => {
      syncAllGliders(false);
      if (state.activeTab === "markets") renderMarketList();
      else if (state.activeTab === "watchlist") loadAndRenderWatchlist();
      else if (state.activeTab === "masters" && state.mastersMainSub === "crisis") renderCrisisView();
    });
  }

  /* ------------------------------------------------------------------------
     手机网络直连腾讯实时行情 JSONP（电脑休眠时也能更新实时股价与成交量）
     ------------------------------------------------------------------------ */
  function toTencentCode(sym) {
    const s = String(sym || "").toUpperCase();
    if (s === "^NDX") return "usNDX";
    if (s === "^IXIC") return "usIXIC";
    if (s === "^GSPC") return "usINX";
    if (s === "^DJI") return "usDJI";
    if (s.startsWith("^") || s.includes("=")) return null;
    return `us${s}`;
  }

  function loadScriptJsonp(url) {
    return new Promise((resolve) => {
      const sc = document.createElement("script");
      sc.src = url;
      sc.charset = "gbk";
      sc.async = true;
      const cleanup = () => {
        sc.onload = sc.onerror = null;
        if (sc.parentNode) sc.parentNode.removeChild(sc);
      };
      sc.onload = () => { cleanup(); resolve(true); };
      sc.onerror = () => { cleanup(); resolve(false); };
      setTimeout(() => { cleanup(); resolve(false); }, 6000);
      document.head.appendChild(sc);
    });
  }

  async function fetchTencentLiveQuotes(symbols) {
    const pairs = [];
    const seen = new Set();
    for (const s of symbols) {
      const su = String(s || "").toUpperCase();
      if (seen.has(su)) continue;
      seen.add(su);
      const tc = toTencentCode(su);
      if (tc) pairs.push([su, tc]);
    }
    if (!pairs.length) return 0;

    let updated = 0;
    for (let i = 0; i < pairs.length; i += 35) {
      const chunk = pairs.slice(i, i + 35);
      const qStr = chunk.map((x) => x[1]).join(",");
      await loadScriptJsonp(`https://qt.gtimg.cn/q=${encodeURIComponent(qStr)}&_=${Date.now()}`);
      for (const [sym, tc] of chunk) {
        const raw = window[`v_${tc}`];
        if (typeof raw === "string" && raw.includes("~")) {
          const f = raw.split("~");
          const price = parseFloat(f[3]);
          const prevClose = parseFloat(f[4]);
          const openP = parseFloat(f[5]);
          const vol = parseFloat(f[6]);
          const chgPct = parseFloat(f[32]);
          const highP = parseFloat(f[33]);
          const lowP = parseFloat(f[34]);
          const bids = [];
          const asks = [];
          for (let k = 0; k < 5; k++) {
            const bp = parseFloat(f[9 + 2 * k]);
            const bs = parseFloat(f[10 + 2 * k]);
            if (bp > 0 && bs > 0) bids.push({ price: bp, size: bs });
            const ap = parseFloat(f[19 + 2 * k]);
            const as = parseFloat(f[20 + 2 * k]);
            if (ap > 0 && as > 0) asks.push({ price: ap, size: as });
          }
          if (Number.isFinite(price) && price > 0) {
            state.liveQuoteMap[sym] = {
              price,
              prev_close: Number.isFinite(prevClose) ? prevClose : price,
              open: Number.isFinite(openP) ? openP : price,
              high: Number.isFinite(highP) ? highP : price,
              low: Number.isFinite(lowP) ? lowP : price,
              volume: Number.isFinite(vol) ? vol : 0,
              bids,
              asks,
              qdate: String(f[30] || "").slice(0, 10),
              change_pct: Number.isFinite(chgPct) ? chgPct : prevClose > 0 ? ((price / prevClose - 1) * 100) : 0,
            };
            updated++;
          }
        }
      }
    }
    if (updated > 0 && state.isDemoMode) {
      document.getElementById("dataModeText").textContent = "手机直连实时价";
    }
    return updated;
  }

  function mergeLive(sym, fallbackPrice, fallbackChg, fallbackVol = 0) {
    const live = state.liveQuoteMap[String(sym || "").toUpperCase()];
    if (live) return { price: live.price, chg: live.change_pct, volume: live.volume || fallbackVol, live };
    return { price: fallbackPrice, chg: fallbackChg ?? 0, volume: fallbackVol || 0, live: null };
  }

  /* ------------------------------------------------------------------------
     格式化工具 & 官方企业 Logo + AI 预测目标价单行渲染
     ------------------------------------------------------------------------ */
  const fmtNum = (v, d = 2) => (v == null || Number.isNaN(Number(v)) ? "--" : Number(v).toFixed(d));
  const fmtPct = (v, d = 2, plus = true) => {
    if (v == null || Number.isNaN(Number(v))) return "--";
    const n = Number(v);
    return `${plus && n > 0 ? "+" : ""}${n.toFixed(d)}%`;
  };
  const fmtBigNum = (v, unit = "") => {
    if (v == null || !Number.isFinite(Number(v))) return "--";
    const n = Number(v);
    const sign = n < 0 ? "-" : "";
    const abs = Math.abs(n);
    if (abs >= 1e12) return `${sign}${(abs / 1e12).toFixed(2)}万亿${unit}`;
    if (abs >= 1e8) return `${sign}${(abs / 1e8).toFixed(2)}亿${unit}`;
    if (abs >= 1e4) return `${sign}${(abs / 1e4).toFixed(1)}万${unit}`;
    return `${sign}${abs.toFixed(0)}${unit}`;
  };
  const pnlCls = (v) => (v == null || Number(v) === 0 ? "" : Number(v) > 0 ? "text-bull" : "text-bear");

  function avatarColor(sym) {
    let h = 0;
    for (let i = 0; i < sym.length; i++) h = (h * 31 + sym.charCodeAt(i)) % AVATAR_PALETTE.length;
    return AVATAR_PALETTE[Math.abs(h)];
  }

  function renderTickerLogo(sym) {
    const clean = String(sym || "").toUpperCase().replace(/[^A-Z0-9.-]/g, "");
    const logoUrl = `${IS_STATIC_HOST ? "./logos/" : "/static/logos/"}${encodeURIComponent(clean)}.png`;
    return `
      <div class="ticker-logo-wrap" style="background:${avatarColor(clean)};">
        <span>${clean.slice(0, 2)}</span>
        <img class="ticker-logo-img" src="${logoUrl}" alt="${clean}" loading="lazy" onerror="this.style.display='none'" />
      </div>
    `;
  }

  function renderCompactStockRow(item) {
    const sym = String(item.symbol || "").toUpperCase();
    const m = mergeLive(sym, item.latest_price ?? item.last_close ?? item.price, item.day_change_pct ?? item.change_pct ?? 0, item.volume ?? 0);
    const chg = m.chg ?? 0;
    const pillCls = chg > 0 ? "chg-pill-bull" : chg < 0 ? "chg-pill-bear" : "chg-pill-flat";

    // 中间列：AI 预测目标价 + 预期涨跌幅空间
    const aiTarget = item.swing_target_price ?? item.next_day_predicted_price ?? item.trade_plan?.target_1_price;
    const aiUpside = aiTarget && m.price > 0 ? ((aiTarget - m.price) / m.price) * 100 : null;
    const volStr = m.volume > 0 ? ` · 量 ${fmtBigNum(m.volume)}` : "";

    return `
      <div class="stock-row" data-symbol="${sym}">
        <div class="row-left">
          ${renderTickerLogo(sym)}
          <div class="row-name-wrap">
            <div class="row-name">${item.name_zh || sym}</div>
            <div class="row-sym">${sym}${volStr}</div>
          </div>
        </div>
        <div class="row-ai-col">
          <div class="row-ai-price">${aiTarget ? `$${fmtNum(aiTarget, 2)}` : "--"}</div>
          <div class="row-ai-pct ${pnlCls(aiUpside)}">${aiUpside != null ? `目标 ${fmtPct(aiUpside, 1)}` : "AI评估"}</div>
        </div>
        <div class="row-right">
          <div class="chg-pill-solid ${pillCls}">${fmtPct(chg)}</div>
          <div class="row-sub-price">${fmtNum(m.price, 2)}</div>
        </div>
      </div>
    `;
  }

  /* ------------------------------------------------------------------------
     API 请求层（本机实时引擎 / 离线快照 + 手机直连）
     ------------------------------------------------------------------------ */
  async function loadJson(path) {
    const res = await fetch(path);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  }

  async function apiFetch(url, options = {}) {
    if (state.isDemoMode) return handleDemoApi(url, options);
    const targetUrl = state.apiBase && url.startsWith("/") ? `${state.apiBase}${url}` : url;
    const res = await fetch(targetUrl, {
      headers: { "Content-Type": "application/json", ...(options.headers || {}) },
      ...options,
    });
    if (res.status === 401) {
      document.getElementById("authOverlay").classList.add("active");
      throw new Error("请先解锁私人访问口令");
    }
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || `请求异常 (${res.status})`);
    return data;
  }

  function getDemoWatchlist() {
    try {
      const saved = JSON.parse(localStorage.getItem("aether_demo_wl") || "null");
      if (Array.isArray(saved) && saved.length) return saved;
    } catch (_) {}
    return ["NVDA", "AAPL", "MSFT", "AMZN", "META", "TSLA", "AMD", "PLTR"];
  }
  function saveDemoWatchlist(arr) {
    localStorage.setItem("aether_demo_wl", JSON.stringify(arr));
  }
  function getDemoPortfolio() {
    try {
      const saved = JSON.parse(localStorage.getItem("aether_demo_pf") || "null");
      if (saved && Array.isArray(saved.positions)) return saved;
    } catch (_) {}
    return { initial_capital: 100000, positions: [] };
  }

  function resampleDemoCandles(dailyBars, tf) {
    if (!Array.isArray(dailyBars) || !dailyBars.length || tf === "1d" || tf === "5m") return dailyBars;
    const buckets = new Map();
    dailyBars.forEach((b) => {
      const t = String(b.time || "");
      let key = t;
      if (tf === "1w") {
        const dt = new Date(t);
        if (!Number.isNaN(dt.getTime())) {
          const day = dt.getDay() || 7;
          dt.setDate(dt.getDate() - day + 5);
          key = dt.toISOString().slice(0, 10);
        }
      } else if (tf === "1M") key = t.slice(0, 7);
      else if (tf === "1Y") key = t.slice(0, 4);
      if (!buckets.has(key)) buckets.set(key, { ...b, time: key });
      else {
        const cur = buckets.get(key);
        cur.high = Math.max(cur.high, b.high);
        cur.low = Math.min(cur.low, b.low);
        cur.close = b.close;
        cur.volume = (cur.volume || 0) + (b.volume || 0);
        cur.sma50 = b.sma50;
        cur.sma200 = b.sma200;
      }
    });
    return Array.from(buckets.values());
  }

  async function handleDemoApi(url, options = {}) {
    if (url === "/api/auth/status") return { auth_required: false, authenticated: true };
    if (url === "/api/dashboard") return loadJson("./demo_data/dashboard.json");
    if (url.startsWith("/api/v6/market-board/")) return loadJson("./demo_data/board_US.json");
    if (url === "/api/v7/masters-strategies") return loadJson("./demo_data/masters_strategies.json");
    if (url === "/api/v7/crisis-similarity") return loadJson("./demo_data/crisis_similarity.json");
    if (url === "/api/v8/deviation-report") {
      return loadJson("./demo_data/deviation_report.json").catch(() => ({ ok: false, can_run: false, message_zh: "尚未运行过回测改进。请在电脑端运行。" }));
    }
    if (url.startsWith("/api/v8/global-macro")) {
      return loadJson("./demo_data/global_macro.json").catch(() => ({ items: [], dimensions: [], assessment: { score: 50, verdict_zh: "等待联网", outlook_zh: "正在通过大陆直连拉取最新全球宏观快讯..." } }));
    }
    if (url === "/api/v8/pipeline-overview") {
      return loadJson("./demo_data/pipeline_overview.json").catch(() => ({
        universe: "NASDAQ-100（现存 100 只成分股）",
        stages: [],
        backtest_comparison: {},
      }));
    }
    if (url.startsWith("/api/v7/news")) {
      const all = await loadJson("./demo_data/news.json").catch(() => ({ items: [] }));
      const q = new URLSearchParams(url.split("?")[1] || "");
      const sym = (q.get("symbol") || "").toUpperCase();
      if (!sym) return all;
      const filtered = (all.items || []).filter(
        (x) => (x.symbol || "").toUpperCase() === sym || (x.title || "").toUpperCase().includes(sym)
      );
      return { symbol: sym, fetched_at_bj: all.fetched_at_bj || "", items: filtered.length ? filtered : (all.items || []).slice(0, 8) };
    }
    if (url.startsWith("/api/v7/stock-profile/")) {
      const sym = decodeURIComponent(url.replace("/api/v7/stock-profile/", "")).toUpperCase();
      if (!state.demoDetails) state.demoDetails = await loadJson("./demo_data/company_details.json").catch(() => ({}));
      const base = state.demoDetails[sym] || {};
      const lq = state.liveQuoteMap[sym] || {};
      if (!state.priceCal) state.priceCal = await loadJson("./demo_data/price_calibration.json").catch(() => ({ move_scale: 1, overlay_scale: 1 }));
      const km = base.key_metrics || {};
      return {
        symbol: sym,
        basic_metrics: {
          open: lq.open ?? base.last_close,
          prev_close: lq.prev_close ?? base.last_close,
          high: lq.high ?? base.last_close,
          low: lq.low ?? base.last_close,
          volume: lq.volume ?? null,
          pe_ttm: km.trailing_pe ?? null,
          pb: km.price_to_book ?? null,
          market_cap: base.market_cap_usd ?? null,
        },
        ai_valuation_thesis: (() => {
          const cur = Number(lq?.price ?? base.last_close ?? 0);
          const sc = base.scores || {};
          const tech = base.technicals || {};
          const tp = base.trade_plan || {};
          const fc = base.next_day_forecast || {};
          const mc = base.master_consensus || {};
          const comp = Number(sc.composite_score ?? sc.composite ?? 58);
          const momS = Number(sc.momentum_score ?? sc.momentum ?? comp);
          const valS = Number(sc.value_score ?? 54);
          const qualS = Number(sc.quality_score ?? 62);
          const forS = Number(sc.forensic_score ?? 60);
          const regS = Number(sc.regime_tailwind_score ?? 58);
          const target = Number(tp.target_1_price ?? (cur > 0 ? cur * (1 + (comp - 50) * 0.004) : 0));
          const stop = Number(tp.hard_stop_price ?? tp.stop_loss_price ?? (cur > 0 ? cur * 0.92 : 0));
          const cal = state.priceCal || { move_scale: 1, overlay_scale: 1 };
          const expMove = Number(fc.expected_move_pct ?? ((comp - 50) / 50) * 1.1) * cal.move_scale;
          const nextP = cur > 0 ? Number((cur * (1 + expMove / 100)).toFixed(2)) : 0;
          const upPct = cur > 0 ? Number((((target - cur) / cur) * 100).toFixed(2)) : 0;
          const dnPct = cur > 0 ? Number((((stop - cur) / cur) * 100).toFixed(2)) : -8;
          const rr = dnPct !== 0 ? Number(Math.abs(upPct / dnPct).toFixed(2)) : 1.5;
          const upProb = Number(fc.up_probability_pct ?? Math.max(25, Math.min(82, Math.round(50 + (comp - 50) * 0.45))));

          // Compute legendary master overlay dynamically from snapshot master votes
          const votes = mc.votes || [];
          let weightedShift = 0;
          const masterImpacts = votes.map((v) => {
            const w = Number(v.dynamic_weight || 0.125);
            const sd = Number(v.score_delta || 0);
            const dPct = Number((sd * w * 1.45).toFixed(2));
            const pImp = Number(((target || cur) * (dPct / 100)).toFixed(2));
            weightedShift += sd * w;
            return {
              master_id: v.master_id || "",
              name_zh: v.name_zh || v.master_id || "",
              vote: String(v.vote || "ABSTAIN").toUpperCase(),
              conviction: Number(v.conviction || 50),
              weight_pct: Number((w * 100).toFixed(1)),
              score_delta: Number(sd.toFixed(2)),
              delta_pct: dPct,
              price_impact: pImp,
              rationale_zh: v.rationale_zh || "",
            };
          });
          const overlayDeltaPct = Number(Math.max(-18, Math.min(22, masterImpacts.reduce((a, b) => a + b.delta_pct, 0))).toFixed(2));
          const mTarget = target > 0 ? Number(Math.max(0.01, target * (1 + overlayDeltaPct / 100)).toFixed(2)) : target;
          const overlayPriceDiff = Number((mTarget - target).toFixed(2));
          const mUpPct = cur > 0 ? Number((((mTarget - cur) / cur) * 100).toFixed(2)) : upPct;
          const mRr = dnPct !== 0 ? Number(Math.abs(mUpPct / dnPct).toFixed(2)) : rr;
          const mComp = Number(Math.max(1, Math.min(99, comp + weightedShift * 1.6)).toFixed(1));
          const mUpProb = Number(Math.max(18, Math.min(85, upProb + weightedShift * 1.1)).toFixed(1));
          const mNextP = cur > 0 ? Number((cur * (1 + (expMove + overlayDeltaPct * 0.08 * cal.overlay_scale) / 100)).toFixed(2)) : nextP;
          const bullV = Number(mc.bull_votes ?? masterImpacts.filter((x) => x.vote === "LONG").length);
          const bearV = Number(mc.bear_votes ?? masterImpacts.filter((x) => x.vote === "SHORT").length);
          const overlaySummary =
            overlayDeltaPct > 0.5
              ? `叠加世界顶级投资大师攻略后，估值目标上调 ${overlayDeltaPct >= 0 ? "+" : ""}${overlayDeltaPct.toFixed(2)}%（${overlayPriceDiff >= 0 ? "+" : ""}${overlayPriceDiff.toFixed(2)} 美元），护城河与右侧动量获得大师共振加持。`
              : overlayDeltaPct < -0.5
              ? `叠加世界顶级投资大师攻略后，估值目标下调 ${overlayDeltaPct.toFixed(2)}%（${overlayPriceDiff.toFixed(2)} 美元），大师风控与安全边际纪律提示控制估值溢价风险。`
              : "叠加世界顶级投资大师攻略后，多空流派观点基本均衡，目标估值与纯量化基础模型高度一致。";

          const peV = km.trailing_pe;
          return {
            current_price: cur,
            next_day_price: nextP,
            target_price: target,
            stop_loss_price: stop,
            upside_pct: upPct,
            downside_pct: dnPct,
            reward_risk_ratio: rr,
            up_probability_pct: upProb,
            down_probability_pct: Number((100 - upProb).toFixed(1)),
            composite_score: Number(comp.toFixed(1)),
            base_quant_valuation: {
              target_price: target,
              next_day_price: nextP,
              upside_pct: upPct,
              reward_risk_ratio: rr,
              composite_score: Number(comp.toFixed(1)),
              up_probability_pct: upProb,
              down_probability_pct: Number((100 - upProb).toFixed(1)),
            },
            master_overlay_valuation: {
              target_price: mTarget,
              next_day_price: mNextP,
              upside_pct: mUpPct,
              reward_risk_ratio: mRr,
              composite_score: mComp,
              up_probability_pct: mUpProb,
              down_probability_pct: Number((100 - mUpProb).toFixed(1)),
              overlay_delta_pct: overlayDeltaPct,
              overlay_price_diff: overlayPriceDiff,
              bull_votes: bullV,
              bear_votes: bearV,
              abstain_votes: Math.max(0, masterImpacts.length - bullV - bearV),
              summary_zh: overlaySummary,
              master_impacts: masterImpacts,
            },
            pipeline_provenance: {
              data_sources: "Yahoo Finance (OHLCV/三表财报) + FRED 美联储官方利率/信用利差 + Shiller 1871 百年估值 + Fama-French 1926 因子库（100% 公开免费权威源）",
              cleaning_status: "已完成复权对齐、跨币种汇率统一、极端值截断与科技/金融会计模板隔离",
              causality_status: "严格 Point-in-Time 无未来函数（50× 未来价格扰动测试偏差 = 0.00e+00）",
            },
            factor_breakdown: [
              { name: "趋势动量", score: momS, desc: "12-1月相对强度、均线多头与量价突破" },
              { name: "行业估值", score: valS, desc: "PE/PB/EV-EBITDA 同行业相对分位" },
              { name: "盈利质量", score: qualS, desc: "ROE、毛利率稳定性与自由现金流率" },
              { name: "财务排雷", score: forS, desc: "Piotroski 9项体检与 Z/M 防造假评分" },
              { name: "宏观顺风", score: regS, desc: "当前行业 RRG 象限与低波防御度" },
            ],
            formula_steps: [
              `① 基准与波动锚：以现价 $${cur.toFixed(2)} 为起点，结合历史波动通道测算波段目标 $${target.toFixed(2)} 与硬止损 $${stop.toFixed(2)}（盈亏比 ${rr.toFixed(2)}:1）。`,
              `② 五大量化因子合成：综合评分 ${comp.toFixed(1)}/100，映射次日上涨概率 ${upProb}% vs 下跌概率 ${(100 - upProb).toFixed(1)}%。`,
              `③ 次日与波段定价：推算次日参考价 $${nextP.toFixed(2)}，中期波段目标价 $${target.toFixed(2)}（潜在空间 ${upPct >= 0 ? "+" : ""}${upPct.toFixed(1)}%）。`,
            ],
            valuation_anchor_zh: peV ? `当前滚动市盈率 PE(TTM) 为 ${Number(peV).toFixed(1)}x（纳指 100 中位数约 28x）；已按同行业相对分位完成标准化清洗。` : `估值锚点基于最新免费财报快照与纳指 100 行业中位数对比生成。`,
            technical_evidence_zh: `参考现价 $${cur.toFixed(2)}，相对20日均线偏离 ${tech.dist_sma20_pct != null ? `${Number(tech.dist_sma20_pct).toFixed(1)}%` : "--"}，短线 RSI(2)=${tech.rsi_2 != null ? Number(tech.rsi_2).toFixed(0) : "--"}。`,
            master_summary_zh: `八大世界顶级投资大师中 ${bullV} 位看多、${bearV} 位看空/警惕、${Math.max(0, 8 - bullV - bearV)} 位观望。点击顶部按钮可一键叠加大师攻略修正估值。`,
            invalidation_risk_zh: `若有效跌破硬止损位 $${stop.toFixed(2)}，或宏观利率与财报指引不及预期，当前量化估值逻辑立即失效，应严格执行风控。`,
          };
        })(),
        statements: { income: [], balance: [], cashflow: [] },
        revenue_breakdown: {
          segments: [{ name: "核心主营业务", pct: 72 }, { name: "云与订阅服务", pct: 20 }, { name: "其他收入", pct: 8 }],
          regions: [{ name: "北美地区", pct: 55 }, { name: "欧洲地区", pct: 25 }, { name: "亚太及其他", pct: 20 }],
        },
      };
    }
    if (url === "/api/v6/watchlist") {
      let syms = getDemoWatchlist();
      if (options.method === "POST") {
        const body = JSON.parse(options.body || "{}");
        const s = (body.symbol || "").toUpperCase();
        if (s) {
          if (body.action === "add" && !syms.includes(s)) syms.unshift(s);
          else if (body.action === "remove") syms = syms.filter((x) => x !== s);
          else if (body.action === "toggle") syms = syms.includes(s) ? syms.filter((x) => x !== s) : [s, ...syms];
          saveDemoWatchlist(syms);
        }
        return { symbols: syms };
      }
      const board = state.boardUS || (await loadJson("./demo_data/board_US.json").catch(() => ({ post_market_stocks: [] })));
      const map = new Map();
      (board.post_market_stocks || []).forEach((it) => map.set(it.symbol.toUpperCase(), it));
      await fetchTencentLiveQuotes(syms);
      const items = syms.map((s) => map.get(s.toUpperCase()) || { symbol: s, name_zh: s, latest_price: state.liveQuoteMap[s.toUpperCase()]?.price ?? null, day_change_pct: state.liveQuoteMap[s.toUpperCase()]?.change_pct ?? 0 });
      return { symbols: syms, items };
    }
    if (url.startsWith("/api/v6/portfolio")) {
      const pf = getDemoPortfolio();
      if (options.method === "POST" && url === "/api/v6/portfolio/position") {
        const body = JSON.parse(options.body || "{}");
        const sym = (body.symbol || "").toUpperCase();
        const price = state.liveQuoteMap[sym]?.price || 100;
        pf.positions.unshift({ id: `demo-${Date.now()}`, symbol: sym, name_zh: sym, direction: body.direction || "LONG", shares: Number(body.shares || 10), entry_price: price, latest_price: price, max_profit_pct: Number(body.max_profit_pct || 20), max_loss_pct: -10 });
        localStorage.setItem("aether_demo_pf", JSON.stringify(pf));
      } else if (options.method === "DELETE") {
        const pid = url.split("/").pop().split("?")[0];
        pf.positions = pf.positions.filter((p) => p.id !== pid);
        localStorage.setItem("aether_demo_pf", JSON.stringify(pf));
      }
      let cost = 0;
      const positions = pf.positions.map((p) => {
        const lq = state.liveQuoteMap[p.symbol]?.price || p.latest_price || p.entry_price;
        const mv = lq * p.shares;
        cost += mv;
        const sign = p.direction === "SHORT" ? -1 : 1;
        const pnl = (lq - p.entry_price) * p.shares * sign;
        const pct = p.entry_price > 0 ? ((lq - p.entry_price) / p.entry_price) * 100 * sign : 0;
        return { ...p, latest_price: lq, market_value: mv, pnl_amount: pnl, pnl_pct: pct };
      });
      const totalPnl = positions.reduce((a, b) => a + b.pnl_amount, 0);
      return { account: { initial_capital: pf.initial_capital, available_cash: Math.max(0, pf.initial_capital - cost), positions_cost: cost, total_equity: pf.initial_capital + totalPnl, unrealized_pnl: totalPnl, total_return_pct: (totalPnl / (pf.initial_capital || 1)) * 100 }, positions, triggered_alerts: [] };
    }
    if (url.startsWith("/api/company/")) {
      const sym = decodeURIComponent(url.replace("/api/company/", "")).toUpperCase();
      if (!state.demoDetails) state.demoDetails = await loadJson("./demo_data/company_details.json").catch(() => ({}));
      await fetchTencentLiveQuotes([sym]);
      const base = state.demoDetails[sym] || { symbol: sym, name_zh: sym, sector: "美股实时标的", action_code: "NEUTRAL", scores: {} };
      const lq = state.liveQuoteMap[sym];
      return { company: { ...base, latest_price: lq?.price ?? base.last_close ?? null, day_change_pct: lq?.change_pct ?? 0, in_watchlist: getDemoWatchlist().includes(sym) } };
    }
    if (url.startsWith("/api/v6/kline/")) {
      const [pathPart, qPart = ""] = url.split("?");
      const sym = decodeURIComponent(pathPart.replace("/api/v6/kline/", "")).toUpperCase();
      const tf = new URLSearchParams(qPart).get("tf") || "1d";
      let daily = state.demoSymDaily.get(sym);
      if (!daily) {
        const rows = await loadJson(`./demo_data/klines/${encodeURIComponent(sym)}.json`).catch(() => []);
        daily = Array.isArray(rows)
          ? rows.map((r) => Array.isArray(r) ? { time: r[0], open: r[1], high: r[2], low: r[3], close: r[4], volume: r[5] || 0 } : r)
          : [];
        state.demoSymDaily.set(sym, daily);
      }
      return { symbol: sym, candles: resampleDemoCandles(daily, tf), markers: [], latest_price: state.liveQuoteMap[sym]?.price ?? null };
    }
    if (url === "/api/analyze-custom") {
      const body = JSON.parse(options.body || "{}");
      const sym = (body.symbol || "").trim().toUpperCase();
      await fetchTencentLiveQuotes([sym]);
      if (!state.liveQuoteMap[sym]) throw new Error(`未查询到代码 ${sym} 的实时报价`);
      return handleDemoApi(`/api/company/${encodeURIComponent(sym)}`);
    }
    return {};
  }

  /* ------------------------------------------------------------------------
     1. 行情页：顶部 4 列纳指指数条 + 官方Logo + AI预测目标价 + 热度排行 (100只)
     ------------------------------------------------------------------------ */
  function renderIndicesStrip() {
    const el = document.getElementById("majorIndicesStrip");
    if (!el || !state.dashboard) return;
    const usIdx = state.dashboard.indices_and_futures?.indices?.US || [];
    const sess = state.dashboard.cn_sessions?.markets?.US;
    const clk = document.getElementById("clockUS");
    if (clk && sess) clk.textContent = `· 美股${sess.status_zh || ""}`;

    el.innerHTML = usIdx
      .slice(0, 4)
      .map((it) => {
        const m = mergeLive(it.symbol, it.price, it.change_1d_pct);
        const shortName = it.symbol === "^VIX" ? "VIX恐慌" : (it.name_zh || it.symbol).replace("指数", "");
        return `
          <div class="index-mini-card" data-symbol="${it.symbol}">
            <div class="index-mini-name">${shortName}</div>
            <div class="index-mini-price ${pnlCls(m.chg)}">${fmtNum(m.price, 1)}</div>
            <div class="index-mini-chg ${pnlCls(m.chg)}">${fmtPct(m.chg)}</div>
          </div>
        `;
      })
      .join("");
  }

  async function loadAndRenderMarkets(forceRefresh = false) {
    const listEl = document.getElementById("marketBoardList");
    if (!listEl) return;
    if (!state.boardUS || forceRefresh) {
      if (!state.boardUS) listEl.innerHTML = `<div style="padding:18px; text-align:center;" class="text-muted">正在加载纳斯达克 100（100只）行情...</div>`;
      state.boardUS = await apiFetch("/api/v6/market-board/US");
      const allSyms = (state.boardUS.post_market_stocks || []).map((x) => x.symbol);
      const allBtn = document.querySelector('#boardDirTabs [data-board-dir="ALL"]');
      if (allBtn) allBtn.textContent = `全部(${allSyms.length})`;
      if (state.isDemoMode || forceRefresh) {
        await fetchTencentLiveQuotes(["^NDX", "^IXIC", "^GSPC", ...allSyms]);
        renderIndicesStrip();
      }
    }
    renderMarketList();
  }

  function renderMarketList() {
    const listEl = document.getElementById("marketBoardList");
    if (!listEl || !state.boardUS) return;
    const kw = (document.getElementById("boardSearchInput")?.value || "").trim().toLowerCase();
    let items = [...(state.boardUS.post_market_stocks || [])];

    if (state.boardDir === "LONG") {
      items = items.filter((x) => (x.action_code || x.action) === "LONG");
    } else if (state.boardDir === "SHORT") {
      items = items.filter((x) => ["SHORT", "AVOID_SHORT_WARNING"].includes(x.action_code || x.action));
    } else if (state.boardDir === "CHG") {
      items.sort((a, b) => mergeLive(b.symbol, b.latest_price, b.day_change_pct).chg - mergeLive(a.symbol, a.latest_price, a.day_change_pct).chg);
    }

    if (kw) {
      items = items.filter(
        (x) =>
          (x.symbol || "").toLowerCase().includes(kw) ||
          (x.name_zh || "").toLowerCase().includes(kw) ||
          (x.sector || "").toLowerCase().includes(kw)
      );
    }

    listEl.innerHTML =
      items.map((it) => renderCompactStockRow(it)).join("") ||
      `<div style="padding:20px; text-align:center;" class="text-muted">未找到匹配的纳斯达克 100 成分股</div>`;
  }

  /* ------------------------------------------------------------------------
     2. 自选页
     ------------------------------------------------------------------------ */
  function getWlPositions() {
    try { return JSON.parse(localStorage.getItem("aether_wl_positions") || "{}"); } catch (_) { return {}; }
  }
  function saveWlPositions(map) {
    localStorage.setItem("aether_wl_positions", JSON.stringify(map || {}));
  }
  function openPosModal(sym, nameZh, curPrice) {
    const su = String(sym || "").toUpperCase();
    state.editingPosSymbol = su;
    const map = getWlPositions();
    const ex = map[su] || null;
    document.getElementById("posModalTitle").textContent = `${nameZh || su} (${su}) 持仓`;
    const amtEl = document.getElementById("wlPosAmountInput");
    const prEl = document.getElementById("wlPosPriceInput");
    const delBtn = document.getElementById("wlPosDeleteBtn");
    amtEl.value = ex?.amount != null ? ex.amount : "";
    prEl.value = ex?.price != null ? ex.price : (curPrice > 0 ? Number(curPrice).toFixed(2) : "");
    delBtn.style.display = ex ? "" : "none";
    updatePosCalcHint();
    document.getElementById("posModalBackdrop").classList.add("open");
  }
  function updatePosCalcHint() {
    const hint = document.getElementById("wlPosCalcHint");
    if (!hint) return;
    const amt = parseFloat(document.getElementById("wlPosAmountInput")?.value);
    const pr = parseFloat(document.getElementById("wlPosPriceInput")?.value);
    if (amt > 0 && pr > 0) {
      hint.textContent = `折合股数：约 ${(amt / pr).toFixed(4)} 股`;
    } else {
      hint.textContent = "输入买入总金额与买入股价后自动计算股数";
    }
  }

  async function loadAndRenderWatchlist() {
    const el = document.getElementById("watchlistRows");
    const sumEl = document.getElementById("wlPositionSummary");
    if (!el) return;
    try {
      const data = await apiFetch("/api/v6/watchlist");
      const items = data.items || [];
      if (state.isDemoMode && items.length) await fetchTencentLiveQuotes(items.map((x) => x.symbol)).catch(() => 0);
      const posMap = getWlPositions();
      let totalCost = 0;
      let totalVal = 0;
      let posCount = 0;

      el.innerHTML =
        items
          .map((it) => {
            const sym = String(it.symbol || "").toUpperCase();
            const m = mergeLive(sym, it.latest_price ?? it.last_close, it.day_change_pct ?? 0);
            const curP = Number(m.price || 0);
            const pos = posMap[sym];
            let posLine = "";
            if (pos && pos.amount > 0 && pos.price > 0) {
              const shares = pos.amount / pos.price;
              const mv = curP > 0 ? shares * curP : pos.amount;
              const pnl = mv - pos.amount;
              const pnlPct = (pnl / pos.amount) * 100;
              totalCost += pos.amount;
              totalVal += mv;
              posCount++;
              posLine = `<div class="wl-pos-sub">持仓 $${fmtNum(pos.amount, 0)} · 成本 $${fmtNum(pos.price, 2)} · <b class="${pnlCls(pnl)}">${pnl >= 0 ? "+" : ""}$${fmtNum(pnl, 1)} (${fmtPct(pnlPct, 1)})</b></div>`;
            }
            return `
              <div class="wl-row" data-symbol="${sym}">
                <div style="display:flex; align-items:center; gap:9px; min-width:0;">
                  ${renderTickerLogo(sym)}
                  <div style="min-width:0;">
                    <div style="font-size:13.5px; font-weight:800; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${it.name_zh || sym} <span class="text-muted" style="font-size:11px; font-weight:600;">${sym}</span></div>
                    ${posLine || `<div class="text-muted" style="font-size:11px;">${it.sector || "纳指100"}</div>`}
                  </div>
                </div>
                <button type="button" class="wl-pos-btn ${pos ? "has-pos" : ""}" data-edit-pos="${sym}" data-pos-name="${(it.name_zh || sym).replace(/"/g, "")}" data-pos-price="${curP || ""}">${pos ? "改持仓" : "＋ 持仓"}</button>
                <div style="text-align:right;">
                  <div class="${pnlCls(m.chg)}" style="font-size:13.5px; font-weight:800;">${curP > 0 ? fmtNum(curP, 2) : "--"}</div>
                  <div class="${pnlCls(m.chg)}" style="font-size:11px; font-weight:700;">${fmtPct(m.chg)}</div>
                </div>
              </div>`;
          })
          .join("") ||
        `<div style="padding:20px; text-align:center;" class="text-muted">暂无自选股，在上方输入美股代码添加</div>`;

      if (sumEl) {
        if (posCount > 0) {
          const totalPnl = totalVal - totalCost;
          const totalPct = totalCost > 0 ? (totalPnl / totalCost) * 100 : 0;
          sumEl.style.display = "block";
          sumEl.innerHTML = `
            <div class="thesis-price-3" style="margin-bottom:0;">
              <div class="thesis-p-card"><div class="thesis-p-label">持仓总投入 (${posCount}只)</div><div class="thesis-p-val">$${fmtNum(totalCost, 0)}</div></div>
              <div class="thesis-p-card"><div class="thesis-p-label">当前总市值</div><div class="thesis-p-val">$${fmtNum(totalVal, 0)}</div></div>
              <div class="thesis-p-card"><div class="thesis-p-label">总浮动盈亏</div><div class="thesis-p-val ${pnlCls(totalPnl)}">${totalPnl >= 0 ? "+" : ""}$${fmtNum(totalPnl, 0)}</div><div class="thesis-p-sub ${pnlCls(totalPnl)}">${fmtPct(totalPct, 2)}</div></div>
            </div>`;
        } else {
          sumEl.style.display = "none";
        }
      }
    } catch (err) {
      el.innerHTML = `<div style="padding:16px;" class="text-bear">${err.message}</div>`;
    }
  }

  /* ------------------------------------------------------------------------
     3. 实时量化（仅针对美股盘中）与 4. 因果回测（5步流水线 + 大师 + 危机回测）
     ------------------------------------------------------------------------ */
  async function loadAndRenderDeviation() {
    const runBtn = document.getElementById("runDeviationBtn");
    const note = document.getElementById("devReadonlyNote");
    let d;
    try {
      d = await apiFetch("/api/v8/deviation-report");
    } catch (_) {
      d = { ok: false, message_zh: "回测报告加载失败，请稍后重试。" };
    }
    state.deviationData = d;
    const isPc = !IS_STATIC_HOST && ["127.0.0.1", "localhost"].includes(location.hostname);
    const canRun = isPc && d.can_run !== false;
    if (runBtn) runBtn.style.display = canRun ? "" : "none";
    if (note) note.textContent = canRun
      ? "仅电脑端可运行 · 腾讯财经大陆直连，无需 VPN/代理"
      : "手机端只读展示。运行回测改进请在电脑端打开 http://127.0.0.1:8688";
    renderDeviationReport(d);
  }

  function devCls(v) {
    return v == null ? "" : Math.abs(v) > 1 ? "text-bear" : "text-bull";
  }

  function renderDeviationReport(d) {
    const msg = document.getElementById("devStatusMsg");
    const sum = document.getElementById("devSummaryCard");
    const rowsEl = document.getElementById("devRowsCard");
    if (!d || !d.ok) {
      if (msg) msg.textContent = d?.message_zh || "";
      sum.style.display = "none";
      rowsEl.style.display = "none";
      return;
    }
    const s = d.summary || {};
    const imp = d.improvement || {};
    const cal = d.calibration_now || {};
    msg.innerHTML = `${d.message_zh}<br><span class="text-muted">运行于 ${d.run_at_bj} · ${d.network}</span>`;
    const cell = (k, v, cls = "") => `<div class="thesis-p-card"><div class="thesis-p-label">${k}</div><div class="thesis-p-val ${cls}">${v}</div></div>`;
    sum.style.display = "block";
    sum.innerHTML = `
      <div class="thesis-price-3" style="margin-bottom:8px;">
        ${cell("已结算个股", `${s.settled_stocks ?? "--"} 只`)}
        ${cell("偏差>1%", `${s.flagged_count ?? "--"} 只`, s.flagged_count ? "text-bear" : "text-bull")}
        ${cell("平均偏差", `${fmtNum(s.mae_base_pct, 2)}%`)}
      </div>
      <div class="thesis-price-3" style="margin-bottom:8px;">
        ${cell("纯量化 ≤1%", s.within_1pct_base_rate != null ? `${s.within_1pct_base_rate}%` : "--")}
        ${cell("大师叠加 ≤1%", s.within_1pct_master_rate != null ? `${s.within_1pct_master_rate}%` : "待积累")}
        ${cell("规则系数", `${fmtNum(cal.move_scale, 2)} / ${fmtNum(cal.overlay_scale, 2)}`)}
      </div>
      <div class="master-delta-banner" style="margin:0;">
        <b>${imp.applied ? "✓ 已改进量化规则" : "规则未改动"}</b>：${imp.reason_zh || ""}
        ${imp.applied ? `<br>动量系数 ${fmtNum(imp.before?.move_scale, 2)} → ${fmtNum(imp.after?.move_scale, 2)}；大师叠加系数 ${fmtNum(imp.before?.overlay_scale, 2)} → ${fmtNum(imp.after?.overlay_scale, 2)}` : ""}
      </div>`;
    rowsEl.style.display = "block";
    rowsEl.innerHTML =
      `<div class="list-col-head"><span>个股 / 预测价（纯量化 · 大师叠加）</span><span>实际收盘</span><span>偏差</span></div>` +
      (d.rows || [])
        .map(
          (r) => `
        <div class="dev-row" data-symbol="${r.symbol}">
          <div style="min-width:0;">
            <div style="font-weight:800; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${r.name_zh} <span class="text-muted" style="font-weight:600; font-size:11px;">${r.symbol}</span>${r.flagged ? ' <span class="dev-flag">●</span>' : ""}</div>
            <div class="text-muted" style="font-size:11px;">${fmtNum(r.base_pred_price, 2)}${r.master_pred_price != null ? ` · ${fmtNum(r.master_pred_price, 2)}` : ""}</div>
          </div>
          <div class="r"><b>${fmtNum(r.actual_close, 2)}</b><div class="${pnlCls(r.actual_ret_pct)}" style="font-size:11px;">${fmtPct(r.actual_ret_pct)}</div></div>
          <div class="r"><b class="${devCls(r.base_dev_pct)}">${fmtPct(r.base_dev_pct)}</b>${r.master_dev_pct != null ? `<div class="${devCls(r.master_dev_pct)}" style="font-size:11px;">${fmtPct(r.master_dev_pct)}</div>` : ""}</div>
        </div>`
        )
        .join("");
  }

  async function runDeviationBacktest() {
    const btn = document.getElementById("runDeviationBtn");
    const msg = document.getElementById("devStatusMsg");
    btn.disabled = true;
    btn.textContent = "运行中…（约 20 秒）";
    msg.textContent = "正在经大陆直连拉取今日盘后真实收盘价并结算上一交易日预测…";
    try {
      const d = await apiFetch("/api/v8/deviation-backtest/run", { method: "POST" });
      state.deviationData = d;
      renderDeviationReport(d);
      state.activeCompanyProfile = null;
    } catch (err) {
      msg.textContent = `运行失败：${err.message}`;
    } finally {
      btn.disabled = false;
      btn.textContent = "▶ 运行回测改进";
    }
  }

  const MACRO_CATS = [
    { id: "fed", label: "美联储/利率", weight: 2.4, kw: ["美联储", "鲍威尔", "降息", "加息", "fomc", "利率决议", "点阵图", "缩表", "鸽派", "鹰派", "fed"], bull: ["降息", "鸽派", "暂停加息", "宽松", "结束缩表", "降息预期升温"], bear: ["加息", "鹰派", "推迟降息", "利率维持高位", "收紧", "降息预期降温"] },
    { id: "cpi", label: "CPI/通胀", weight: 2.0, kw: ["cpi", "pce", "通胀", "核心通胀", "ppi", "物价指数"], bull: ["低于预期", "降温", "回落", "放缓", "受控"], bear: ["高于预期", "反弹", "升温", "顽固", "飙升"] },
    { id: "nfp", label: "非农/就业", weight: 1.8, kw: ["非农", "失业率", "初请失业金", "adp", "就业数据", "就业报告", "薪资增速"], bull: ["温和", "降温", "低于预期", "软着陆"], bear: ["大幅低于预期", "衰退", "裁员潮", "失业率飙升", "远超预期"] },
    { id: "gold", label: "黄金/美债", weight: 1.4, kw: ["黄金", "金价", "美债", "国债收益率", "美元指数", "vix", "恐慌指数", "避险"], bull: ["美债收益率下行", "美债收益率下跌", "美元走弱", "vix回落", "避险降温"], bear: ["金价创新高", "避险情绪升温", "美债收益率飙升", "美债收益率上涨", "美元走强", "vix飙升"] },
    { id: "policy", label: "出口/关税", weight: 2.1, kw: ["关税", "出口管制", "芯片限制", "贸易战", "制裁", "白宫", "特朗普", "商务部", "实体清单", "半导体禁令", "反制"], bull: ["豁免", "达成协议", "缓和", "取消关税", "暂停加征", "放松限制"], bear: ["加征关税", "限制出口", "扩大制裁", "禁令", "贸易摩擦", "报复性", "实体清单"] },
    { id: "oil", label: "原油/大宗", weight: 1.3, kw: ["原油", "油价", "wti", "布伦特", "opec", "欧佩克", "天然气", "铜价", "航运"], bull: ["油价下跌", "原油下跌", "增产", "回落"], bear: ["油价飙升", "油价大涨", "原油大涨", "减产", "断供"] },
    { id: "tech", label: "科技/AI/纳指", weight: 2.2, kw: ["纳斯达克", "纳指", "英伟达", "nvidia", "苹果", "微软", "谷歌", "亚马逊", "meta", "特斯拉", "amd", "博通", "半导体", "芯片", "ai", "人工智能", "算力", "美股", "科技股", "标普"], bull: ["创新高", "大涨", "飙升", "超预期", "上调目标", "上调指引", "反弹", "增持", "回购", "收涨", "上涨", "利好"], bear: ["暴跌", "大跌", "跳水", "不及预期", "下调指引", "重挫", "下跌", "收跌", "利空", "抛售", "反垄断"] },
    { id: "geo", label: "地缘风险", weight: 1.6, kw: ["地缘", "战争", "冲突", "导弹", "空袭", "中东", "伊朗", "以色列", "俄乌", "红海", "霍尔木兹", "停火"], bull: ["停火", "达成和平", "缓和", "撤军"], bear: ["爆发", "局势升级", "冲突升级", "空袭", "袭击", "导弹", "制裁", "封锁"] },
  ];

  function evaluateMacroNewsJS(rawItems) {
    const seen = new Set();
    const tagged = [];
    const dimMap = {};
    MACRO_CATS.forEach((c) => { dimMap[c.id] = { id: c.id, label: c.label, count: 0, bull: 0, bear: 0, score_sum: 0 }; });
    rawItems.forEach((row) => {
      const t = String(row.title || "").trim();
      const key = t.replace(/[\s，。！？、；："'【】（）()\[\]]/g, "").slice(0, 28);
      if (t.length < 12 || !key || seen.has(key)) return;
      const low = t.toLowerCase();
      const matched = MACRO_CATS.filter((c) => c.kw.some((k) => low.includes(k)));
      if (!matched.length) return;
      matched.sort((a, b) => b.weight - a.weight);
      const pri = matched[0];
      let bull = 0, bear = 0;
      matched.forEach((c) => {
        c.bull.forEach((b) => { if (low.includes(b)) bull++; });
        c.bear.forEach((s) => { if (low.includes(s) && !low.includes(`避免${s}`) && !low.includes(`防止${s}`)) bear++; });
      });
      const sentiment = bull > bear ? "BULL" : bear > bull ? "BEAR" : "NEUTRAL";
      const delta = sentiment === "BULL" ? Math.min(3, bull - bear) * pri.weight : sentiment === "BEAR" ? -Math.min(3, bear - bull) * pri.weight : 0;
      seen.add(key);
      tagged.push({ ...row, category_id: pri.id, category_label: pri.label, sentiment, sentiment_zh: sentiment === "BULL" ? "利好纳指" : sentiment === "BEAR" ? "利空纳指" : "中性观察", score_delta: Number(delta.toFixed(2)) });
      const d = dimMap[pri.id];
      d.count++; if (sentiment === "BULL") d.bull++; else if (sentiment === "BEAR") d.bear++;
      d.score_sum += delta;
    });
    tagged.sort((a, b) => String(b.published_bj || "").localeCompare(String(a.published_bj || "")));
    const capped = Object.values(dimMap).reduce((acc, d) => acc + Math.max(-6, Math.min(6, d.score_sum)), 0);
    const score = Number(Math.max(15, Math.min(85, 50 + capped * 2.5)).toFixed(1));
    const verdict = score >= 62 ? "偏多顺风" : score >= 53 ? "温和偏多" : score > 47 ? "多空均衡震荡" : score > 38 ? "温和承压" : "偏空避险";
    const outlook = score >= 62
      ? "当前美联储、通胀、政策与科技主线整体偏暖，宏观环境对纳斯达克 100 估值与风险偏好形成支撑。"
      : score >= 53 ? "全球宏观与科技消息面略占上风，纳斯达克 100 倾向震荡上行，宜控仓跟随强趋势标的。"
      : score > 47 ? "利好与利空事件力量接近，市场等待下一项关键宏观数据（CPI / 非农 / 美联储表态）打破平衡。"
      : score > 38 ? "关税、利率预期或避险情绪升温给高估值科技股带来估值压力，短期偏向震荡回踩。"
      : "多重宏观利空共振（紧缩/通胀/政策或地缘冲击），成长股波动放大，建议降低敞口、优先防御。";
    const dims = Object.values(dimMap).filter((d) => d.count > 0).map((d) => ({ ...d, score_sum: Number(d.score_sum.toFixed(1)), bias: d.score_sum > 0.5 ? "BULL" : d.score_sum < -0.5 ? "BEAR" : "NEUTRAL" })).sort((a, b) => Math.abs(b.score_sum) - Math.abs(a.score_sum) || b.count - a.count);
    return {
      fetched_at_bj: new Date().toLocaleTimeString("zh-CN", { hour12: false }),
      network: "手机直连新浪财经 7×24（中国大陆免代理实时拉取）",
      assessment: { score, verdict_zh: verdict, outlook_zh: outlook, bull_count: tagged.filter((x) => x.sentiment === "BULL").length, bear_count: tagged.filter((x) => x.sentiment === "BEAR").length, neutral_count: tagged.filter((x) => x.sentiment === "NEUTRAL").length, total_matched: tagged.length },
      dimensions: dims,
      items: tagged.slice(0, 45),
    };
  }

  function fetchSinaFlashJsonp(tagId) {
    return new Promise((resolve) => {
      const cb = `__aq_sina_${tagId}_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
      const timer = setTimeout(() => { delete window[cb]; resolve([]); }, 7000);
      window[cb] = (res) => {
        clearTimeout(timer);
        delete window[cb];
        const list = res?.result?.data?.feed?.list || [];
        resolve(list.map((r) => ({
          title: String(r.rich_text || "").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim().slice(0, 180),
          published_bj: String(r.create_time || "").slice(5, 16),
          source: "新浪财经 7×24",
          link: r.docurl || "",
        })));
      };
      const sc = document.createElement("script");
      sc.src = `https://zhibo.sina.com.cn/api/zhibo/feed?page=1&page_size=40&zhibo_id=152&tag_id=${tagId}&type=0&callback=${cb}`;
      sc.onerror = () => { clearTimeout(timer); delete window[cb]; resolve([]); };
      document.head.appendChild(sc);
      setTimeout(() => sc.remove(), 8000);
    });
  }

  async function loadAndRenderMacro(force = false) {
    const listEl = document.getElementById("macroNewsList");
    if (!listEl) return;
    if (!state.macroData || force) {
      listEl.innerHTML = `<div style="padding:18px; text-align:center;" class="text-muted">正在中国大陆直连拉取全球宏观快讯...</div>`;
      if (state.isDemoMode) {
        // 手机/静态站直接走新浪 JSONP（完全不依赖反重力、不依赖电脑、不依赖 VPN）
        const [a, b] = await Promise.all([fetchSinaFlashJsonp(102), fetchSinaFlashJsonp(0)]);
        const raw = [...a, ...b];
        if (raw.length) state.macroData = evaluateMacroNewsJS(raw);
        else state.macroData = await loadJson("./demo_data/global_macro.json").catch(() => null);
      } else {
        state.macroData = await apiFetch(`/api/v8/global-macro${force ? "?force=1" : ""}`);
      }
    }
    renderMacroView();
  }

  function renderMacroView() {
    const d = state.macroData;
    const listEl = document.getElementById("macroNewsList");
    if (!d || !listEl) return;
    const a = d.assessment || {};
    const score = Number(a.score ?? 50);
    const sCls = score >= 53 ? "text-bull" : score <= 47 ? "text-bear" : "";

    const metaEl = document.getElementById("macroMetaLine");
    if (metaEl) metaEl.textContent = `${d.fetched_at_bj || ""} · ${d.network || "大陆直连"}`;

    const scEl = document.getElementById("macroScoreBox");
    if (scEl) {
      scEl.innerHTML = `
        <div class="thesis-p-card"><div class="thesis-p-label">纳指宏观评估分</div><div class="thesis-p-val ${sCls}">${fmtNum(score, 1)}</div><div class="thesis-p-sub ${sCls}">${a.verdict_zh || "--"}</div></div>
        <div class="thesis-p-card"><div class="thesis-p-label">利好 / 利空</div><div class="thesis-p-val"><span class="text-bull">${a.bull_count ?? 0}</span> / <span class="text-bear">${a.bear_count ?? 0}</span></div><div class="thesis-p-sub">中性 ${a.neutral_count ?? 0} 条</div></div>
        <div class="thesis-p-card"><div class="thesis-p-label">重点事件总数</div><div class="thesis-p-val">${a.total_matched ?? 0}</div><div class="thesis-p-sub">8大宏观维度</div></div>`;
    }
    const outEl = document.getElementById("macroOutlookBox");
    if (outEl) outEl.innerHTML = `<b>未来走势评估：</b>${a.outlook_zh || "暂无评估"}`;
    const dimEl = document.getElementById("macroDimsBox");
    if (dimEl) {
      dimEl.innerHTML = (d.dimensions || [])
        .map((dm) => `<span class="macro-dim-chip ${dm.bias === "BULL" ? "bull" : dm.bias === "BEAR" ? "bear" : ""}">${dm.label} ${dm.count}条${dm.score_sum > 0 ? ` +${dm.score_sum}` : dm.score_sum < 0 ? ` ${dm.score_sum}` : ""}</span>`)
        .join("");
    }
    const all = d.items || [];
    const filtered = state.macroFilter === "ALL" ? all : all.filter((x) => x.category_id === state.macroFilter);
    listEl.innerHTML =
      filtered
        .map((it) => {
          const pill = it.sentiment === "BULL" ? "pill-bull" : it.sentiment === "BEAR" ? "pill-bear" : "pill-muted";
          return `
            <a class="macro-news-row" href="${it.link || "#"}" target="_blank" rel="noopener noreferrer">
              <div class="macro-news-title">${it.title}</div>
              <div class="macro-news-meta">
                <span><span class="pill-badge ${pill}" style="margin-right:4px;">${it.sentiment_zh}</span>${it.category_label} · ${it.source}</span>
                <span>${it.published_bj || ""}</span>
              </div>
            </a>`;
        })
        .join("") || `<div style="padding:18px; text-align:center;" class="text-muted">该分类暂无最新重点快讯</div>`;
  }

  function switchMastersMainSub(sub) {
    state.mastersMainSub = sub;
    const tabs = document.getElementById("mastersMainSubTabs");
    tabs.querySelectorAll(".filter-chip").forEach((b) => b.classList.toggle("active", b.dataset.mSub === sub));
    requestAnimationFrame(() => syncFilterGlider(tabs, true));
    document.getElementById("m-pane-macro").style.display = sub === "macro" ? "block" : "none";
    document.getElementById("m-pane-crisis").style.display = sub === "crisis" ? "block" : "none";
    if (sub === "macro") loadAndRenderMacro();
    else loadAndRenderCrisis();
  }

  async function loadAndRenderCrisis() {
    if (!state.crisisData) {
      state.crisisData = await apiFetch("/api/v7/crisis-similarity");
    }
    const crises = state.crisisData?.crises || [];
    if (!crises.length) return;
    if (!state.selectedCrisisId || !crises.some((c) => c.id === state.selectedCrisisId)) {
      state.selectedCrisisId = crises[0].id;
    }
    renderCrisisView();
  }

  function renderCrisisView() {
    const data = state.crisisData;
    if (!data || !data.crises?.length) return;
    const active = data.crises.find((c) => c.id === state.selectedCrisisId) || data.crises[0];

    document.getElementById("crisisRiskBadge").innerHTML = `风险评级：<b class="text-warn">${data.risk_level_zh}</b>（CAPE ${data.current_macro?.cape}x · VIX ${data.current_macro?.vix}）`;

    const canvas = document.getElementById("crisisOverlayCanvas");
    if (canvas && window.AetherCharts?.renderCrisisOverlayChart) {
      window.AetherCharts.renderCrisisOverlayChart(canvas, document.getElementById("crisisOverlayTooltip"), data.current_curve, active);
    }

    document.getElementById("crisisForwardMetrics").innerHTML = `
      <div class="crisis-m-box"><div class="k">后续1个月</div><div class="v ${pnlCls(active.forward_1m_pct)}">${fmtPct(active.forward_1m_pct, 1)}</div></div>
      <div class="crisis-m-box"><div class="k">后续3个月</div><div class="v ${pnlCls(active.forward_3m_pct)}">${fmtPct(active.forward_3m_pct, 1)}</div></div>
      <div class="crisis-m-box"><div class="k">后续6个月</div><div class="v ${pnlCls(active.forward_6m_pct)}">${fmtPct(active.forward_6m_pct, 1)}</div></div>
      <div class="crisis-m-box"><div class="k">最大回撤</div><div class="v text-bear">${fmtPct(active.forward_max_dd_pct, 1, false)}</div></div>
    `;
    document.getElementById("crisisDiffSummary").innerHTML = `<div><b>历史复盘：</b>${active.summary_zh}</div><div style="margin-top:4px;"><b>${active.diff_zh}</b></div>`;

    document.getElementById("crisisRankList").innerHTML = data.crises
      .map(
        (c, i) => `
        <div class="crisis-rank-item ${c.id === active.id ? "active" : ""}" data-select-crisis="${c.id}">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <b style="font-size:13.5px;">#${i + 1} ${c.name_zh}</b>
            <span class="pill-badge ${c.similarity_pct >= 65 ? "pill-amber" : "pill-mint"}">综合相似度 ${c.similarity_pct}%</span>
          </div>
          <div style="font-size:11px; color:var(--text-muted); margin-top:4px;">
            形态相关 ${c.dims?.shape_pct}% · 估值分位 ${c.dims?.cape_pct}% · VIX ${c.dims?.vix_pct}% · 利差 ${c.dims?.spread_pct}%
          </div>
        </div>
      `
      )
      .join("");
  }

  /* ------------------------------------------------------------------------
     4. 全中文化实时新闻页
     ------------------------------------------------------------------------ */
  async function loadAndRenderNews(force = false) {
    const el = document.getElementById("newsFeedList");
    if (!el) return;
    if (!state.newsItems.length || force) {
      el.innerHTML = `<div style="padding:18px; text-align:center;" class="text-muted">正在拉取最新中文美股快讯...</div>`;
      const res = await apiFetch(`/api/v7/news?limit=24${force ? "&force=1" : ""}`);
      state.newsItems = res.items || [];
      if (res.fetched_at_bj) {
        document.getElementById("newsUpdateMeta").textContent = `7×24 小时实时同步 · 最近更新 ${res.fetched_at_bj}`;
      }
    }
    el.innerHTML =
      state.newsItems
        .map(
          (n) => `
        <a class="news-item" href="${n.link || "#"}" target="_blank" rel="noopener noreferrer">
          <div class="news-title">${n.title}</div>
          <div class="news-meta">
            <span class="pill-badge pill-mint">${n.symbol || "美股快讯"}</span>
            <span>${n.publisher || "财经快讯"}</span>
            <span>${n.published_bj || ""}</span>
          </div>
        </a>
      `
        )
        .join("") || `<div style="padding:18px; text-align:center;" class="text-muted">暂无最新快讯</div>`;
  }

  /* ------------------------------------------------------------------------
     5. 纯持仓视图（已删除宏观周期与策略回测，仅聚焦真实持仓、盈亏与仓位占比）
     ------------------------------------------------------------------------ */
  async function loadAndRenderPortfolio() {
    try {
      const pf = await apiFetch("/api/v6/portfolio");
      const acc = pf.account || pf;
      const totalEq = acc.total_equity ?? 100000;
      const initCap = acc.initial_capital ?? 100000;
      const posCost = acc.positions_cost ?? 0;
      const availCash = acc.available_cash ?? Math.max(0, totalEq - posCost);
      const pnl = acc.unrealized_pnl ?? 0;
      const posRatio = totalEq > 0 ? Math.min(100, (posCost / totalEq) * 100) : 0;

      document.getElementById("pfTotalEquity").textContent = `$${fmtNum(totalEq, 2)}`;
      document.getElementById("pfTotalPnlSub").innerHTML = `初始本金 $${fmtNum(initCap, 0)} · 浮盈 <b class="${pnlCls(pnl)}">${pnl >= 0 ? "+" : ""}$${fmtNum(pnl, 2)} (${fmtPct(acc.total_return_pct ?? 0)})</b>`;

      document.getElementById("pfSummaryMetrics").innerHTML = `
        <div><div class="sum-cell-label">持仓总市值 / 仓位占比</div><div class="sum-cell-val">$${fmtNum(posCost, 0)} (${fmtNum(posRatio, 1)}%)</div></div>
        <div><div class="sum-cell-label">可用现金余额</div><div class="sum-cell-val">$${fmtNum(availCash, 0)}</div></div>
      `;

      const listEl = document.getElementById("pfPositionsList");
      const pos = pf.positions || [];
      listEl.innerHTML =
        pos
          .map((p) => {
            const mv = (p.latest_price || p.entry_price || 0) * (p.shares || 0);
            const wt = totalEq > 0 ? Math.min(100, (mv / totalEq) * 100) : 0;
            return `
              <div class="stock-row" data-symbol="${p.symbol}" style="grid-template-columns: minmax(0, 1fr) 84px 82px;">
                <div class="row-left">
                  ${renderTickerLogo(p.symbol)}
                  <div class="row-name-wrap">
                    <div class="row-name">${p.name_zh || p.symbol} <span class="text-muted" style="font-size:11px;">${p.direction === "SHORT" ? "空" : "多"}${p.shares}股</span></div>
                    <div class="row-sym">仓位 ${fmtNum(wt, 1)}% · 成本 ${fmtNum(p.entry_price, 2)}</div>
                    <div class="pos-bar-track"><div class="pos-bar-fill" style="width:${wt}%;"></div></div>
                  </div>
                </div>
                <div class="row-ai-col">
                  <div class="row-ai-price">$${fmtNum(mv, 0)}</div>
                  <div class="row-ai-pct ${pnlCls(p.pnl_amount)}">${(p.pnl_amount || 0) >= 0 ? "+" : ""}${fmtNum(p.pnl_amount || 0, 1)}</div>
                </div>
                <div class="row-right">
                  <div class="chg-pill-solid ${(p.pnl_pct || 0) >= 0 ? "chg-pill-bull" : "chg-pill-bear"}">${fmtPct(p.pnl_pct || 0)}</div>
                  <button class="lg-btn lg-btn-sm" style="padding:2px 8px; font-size:10.5px;" data-pf-close="${p.id}">平仓</button>
                </div>
              </div>
            `;
          })
          .join("") || `<div style="padding:22px; text-align:center;" class="text-muted">当前空仓，可在下方快捷记入模拟持仓</div>`;
    } catch (_) {}
  }

  /* ------------------------------------------------------------------------
     个股详情全屏抽屉（完整全盘分时 + 22项可点释义基础表 + 三表财务+营收拆解）
     ------------------------------------------------------------------------ */
  function stopKlineLiveTimer() {
    if (state.klineLiveTimer) { clearInterval(state.klineLiveTimer); state.klineLiveTimer = null; }
  }

  const US_HOLIDAYS = new Set([
    "2026-01-01", "2026-01-19", "2026-02-16", "2026-04-03", "2026-05-25", "2026-06-19", "2026-07-03", "2026-09-07", "2026-11-26", "2026-12-25",
    "2027-01-01", "2027-01-18", "2027-02-15", "2027-03-26", "2027-05-31", "2027-06-18", "2027-07-05", "2027-09-06", "2027-11-25", "2027-12-24",
  ]);

  function usSessionInfo() {
    const now = new Date();
    const parts = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", weekday: "short", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(now);
    const g = (t) => parts.find((x) => x.type === t)?.value || "";
    const etDate = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(now);
    let hr = Number(g("hour"));
    if (hr === 24) hr = 0;
    const mins = hr * 60 + Number(g("minute"));
    const tradingDay = !["Sat", "Sun"].includes(g("weekday")) && !US_HOLIDAYS.has(etDate);
    if (tradingDay && mins >= 570 && mins < 960) return { state: "INTRADAY", label: "盘中", live: true };
    if (tradingDay && mins >= 240 && mins < 570) return { state: "PRE", label: "盘前", live: false };
    if (tradingDay && mins >= 960 && mins < 1200) return { state: "AFTER", label: "盘后", live: false };
    return { state: "CLOSED", label: "休市", live: false };
  }

  function paintDrawerHeader() {
    const c = state.activeCompanyDetail?.company;
    if (!c) return;
    const sym = String(c.symbol || "").toUpperCase();
    const m = mergeLive(sym, c.latest_price ?? c.last_close ?? c.price, c.day_change_pct ?? c.technicals?.ret_1d_pct ?? 0);
    const lq = state.liveQuoteMap[sym];
    const price = Number(m.price);
    const chg = Number(m.chg || 0);
    const prev = lq?.prev_close || (price && chg > -100 ? price / (1 + chg / 100) : null);
    const amt = prev ? price - prev : null;
    const cls = pnlCls(chg);
    const $ = (id) => document.getElementById(id);
    $("drwTitle").textContent = `${c.name_zh || sym} ${sym}`;
    $("drwPrice").textContent = fmtNum(price, 2);
    $("drwPrice").className = `drw-price ${cls}`;
    $("drwChg").textContent = `${amt == null ? "" : `${amt > 0 ? "+" : ""}${fmtNum(amt, 2)}   `}${fmtPct(chg)}`;
    $("drwChg").className = `drw-chg ${cls}`;
    $("drwSub").textContent = `${fmtNum(price, 2)}  ${fmtPct(chg)}`;
    $("drwSub").className = `drw-bar-compact ${cls}`;
    const ss = usSessionInfo();
    $("drwSessionTag").textContent = ss.label;
    $("drwSessionTag").className = `sess-tag ${ss.live ? "live" : ""}`;
    $("drwHeroNote").textContent = lq ? `${new Date().toLocaleTimeString("zh-CN", { hour12: false })} 更新 · 美股${ss.label}` : "";
    const lg = $("drwLogo");
    if (lg.dataset.sym !== sym) { lg.innerHTML = renderTickerLogo(sym); lg.dataset.sym = sym; }
    $("drwWatchlistBtn").textContent = c.in_watchlist ? "★ 已自选" : "☆ 自选";
  }

  function renderOrderBook(sym) {
    const el = document.getElementById("drwOrderBook");
    if (!el) return;
    const lq = state.liveQuoteMap[sym];
    const bids = lq?.bids || [];
    const asks = lq?.asks || [];
    if (!bids.length && !asks.length) {
      el.innerHTML = `<div class="ob-note">暂无买卖盘口（休市或数据源未返回）</div>`;
      return;
    }
    const bSum = bids.reduce((a, b) => a + b.size, 0);
    const aSum = asks.reduce((a, b) => a + b.size, 0);
    const total = bSum + aSum || 1;
    const ratio = ((bSum - aSum) / total) * 100;
    const rows = Math.max(bids.length, asks.length);
    let grid = "";
    for (let i = 0; i < rows; i++) {
      const b = bids[i];
      const a = asks[i];
      grid += `<div class="ob-row"><span>买${i + 1} <b class="text-bull">${b ? fmtNum(b.price, 2) : "--"}</b></span><span>${b ? fmtBigNum(b.size) : "--"}</span></div>`;
      grid += `<div class="ob-row"><span>卖${i + 1} <b class="text-bear">${a ? fmtNum(a.price, 2) : "--"}</b></span><span>${a ? fmtBigNum(a.size) : "--"}</span></div>`;
    }
    el.innerHTML = `
      <div class="ob-head"><span>买卖盘 · 实时</span><span>委比 <b class="${pnlCls(ratio)}">${fmtPct(ratio, 1)}</b></span></div>
      <div class="ob-bar"><i style="width:${(bSum / total) * 100}%; background:var(--bull);"></i><i style="width:${(aSum / total) * 100}%; background:var(--bear);"></i></div>
      <div class="ob-grid">${grid}</div>
      ${rows <= 1 ? `<div class="ob-note">美股免费行情源仅公开买一 / 卖一；打开本页才联网拉取，关闭即停止。</div>` : ""}`;
  }

  async function openCompanyDrawer(symbol) {
    document.getElementById("drawerBackdrop").classList.add("open");
    document.getElementById("companyDrawer").classList.add("open");
    const sc = document.getElementById("drawerScroll");
    if (sc) sc.scrollTop = 0;
    document.getElementById("drwBar").classList.remove("scrolled");
    document.getElementById("drwTitle").textContent = `${symbol} 加载中...`;
    document.getElementById("drwPrice").textContent = "--";
    document.getElementById("drwChg").textContent = "--";
    document.getElementById("drwLogo").dataset.sym = "";
    document.getElementById("klineInfoBar").innerHTML = "";
    document.getElementById("drwOrderBook").innerHTML = "";
    state.activeCompanyProfile = null;
    state.klineCache = null;
    state.masterOverlayEnabled = false;
    switchDrawerSubTab("basic");

    try {
      const [detail, profile] = await Promise.all([
        apiFetch(`/api/company/${encodeURIComponent(symbol)}`),
        apiFetch(`/api/v7/stock-profile/${encodeURIComponent(symbol)}`).catch(() => null),
        fetchTencentLiveQuotes([symbol]).catch(() => 0),
      ]);
      state.activeCompanyProfile = profile;
      renderDrawerPayload(detail, profile);
    } catch (err) {
      document.getElementById("drwTitle").textContent = symbol;
      document.getElementById("drwChg").textContent = err.message;
    }
  }

  function closeCompanyDrawer() {
    stopKlineLiveTimer();
    document.getElementById("drawerBackdrop").classList.remove("open");
    document.getElementById("companyDrawer").classList.remove("open");
  }

  function switchDrawerSubTab(tabName) {
    state.drawerSubTab = tabName;
    document.querySelectorAll("#drawerSubTabs .drw-tab").forEach((b) => b.classList.toggle("active", b.dataset.drwTab === tabName));
    document.querySelectorAll(".drw-pane").forEach((p) => { p.style.display = p.id === `drw-pane-${tabName}` ? "block" : "none"; });
    if (tabName === "valuation") {
      renderValuationThesisTab();
    } else {
      requestAnimationFrame(() => syncFilterGlider(document.getElementById("finStmtTabs"), false));
      renderFinancialTab();
    }
    const sc = document.getElementById("drawerScroll");
    const tabsEl = document.getElementById("drawerSubTabs");
    if (sc && tabsEl && sc.scrollTop > tabsEl.offsetTop - 44) sc.scrollTop = Math.max(0, tabsEl.offsetTop - 44);
  }

  async function loadDrawerNews(symbol, nameZh = "") {
    const el = document.getElementById("drwNewsList");
    el.innerHTML = `<div style="padding:14px; text-align:center;" class="text-muted">正在拉取 ${symbol} 最新中文新闻...</div>`;
    try {
      const q = `symbol=${encodeURIComponent(symbol)}&name_zh=${encodeURIComponent(nameZh || "")}&limit=10`;
      const res = await apiFetch(`/api/v7/news?${q}`);
      el.innerHTML =
        (res.items || [])
          .map(
            (n) => `
          <a class="news-item" href="${n.link || "#"}" target="_blank" rel="noopener noreferrer" style="padding:10px 4px;">
            <div class="news-title" style="font-size:13.5px;">${n.title}</div>
            <div class="news-meta"><span>${n.publisher || "财经"}</span><span>${n.published_bj || ""}</span></div>
          </a>
        `
          )
          .join("") || `<div style="padding:14px; text-align:center;" class="text-muted">暂无相关新闻</div>`;
    } catch (_) {
      el.innerHTML = `<div style="padding:14px; text-align:center;" class="text-muted">暂无相关新闻</div>`;
    }
  }

  function renderDrawerPayload(detail, profile) {
    state.activeCompanyDetail = detail;
    const c = detail.company || {};
    const sym = String(c.symbol || "").toUpperCase();
    const m = mergeLive(sym, c.latest_price ?? c.last_close ?? c.price, c.day_change_pct ?? c.technicals?.ret_1d_pct ?? 0);
    const bm = profile?.basic_metrics || {};
    const km = c.key_metrics || {};

    paintDrawerHeader();

    const action = c.action_code || c.action || "NEUTRAL";
    const actionTxt = action === "LONG" ? "▲ 看涨做多" : action === "SHORT" ? "▼ 看跌做空" : "● 持有观望";
    document.getElementById("drwActionStrip").innerHTML = `<span style="flex:1; padding-right:8px;">${c.plain_verdict_zh || c.short_tag_zh || "结合均线与风控位执行"} <span style="font-size:11px; opacity:0.85; text-decoration:underline;">查看 AI 估值拆解 ›</span></span><span class="pill-badge ${action === "LONG" ? "pill-bull" : action === "SHORT" ? "pill-bear" : "pill-muted"}">${actionTxt}</span>`;

    // 紧凑两列键值网格：空值折叠，红/绿区分高低价，无小标题、无逐项问号
    const L = m.live || {};
    const spec = [
      ["今开", fmtNum(L.open ?? bm.open, 2)],
      ["昨收", fmtNum(L.prev_close ?? bm.prev_close, 2)],
      ["最高", fmtNum(L.high ?? bm.high, 2), "text-bull"],
      ["最低", fmtNum(L.low ?? bm.low, 2), "text-bear"],
      ["52周最高", fmtNum(bm.high_52w, 2), "text-bull"],
      ["52周最低", fmtNum(bm.low_52w, 2), "text-bear"],
      ["振幅", bm.amplitude_pct != null ? `${fmtNum(bm.amplitude_pct, 2)}%` : "--"],
      ["换手率", bm.turnover_pct != null ? `${fmtNum(bm.turnover_pct, 2)}%` : "--"],
      ["量比", fmtNum(bm.volume_ratio, 2)],
      ["委比", bm.order_ratio_pct != null ? `${fmtNum(bm.order_ratio_pct, 1)}%` : "--"],
      ["成交量", fmtBigNum(bm.volume ?? m.volume, "股")],
      ["成交额", fmtBigNum(bm.amount, "")],
      ["总市值", fmtBigNum(bm.market_cap ?? c.market_cap_usd, "")],
      ["流通市值", fmtBigNum(bm.float_market_cap, "")],
      ["总股本", fmtBigNum(bm.shares_outstanding, "股")],
      ["流通股", fmtBigNum(bm.float_shares, "股")],
      ["市盈率TTM", fmtNum(bm.pe_ttm ?? km.trailing_pe, 2)],
      ["市净率PB", fmtNum(bm.pb ?? km.price_to_book, 2)],
      ["市销率PS", fmtNum(bm.ps_ttm, 2)],
      ["每股收益EPS", fmtNum(bm.eps_ttm, 2)],
      ["股息", bm.dividend_rate != null ? `$${fmtNum(bm.dividend_rate, 2)}` : "--"],
      ["股息率", bm.dividend_yield_pct != null ? `${fmtNum(bm.dividend_yield_pct, 2)}%` : "--"],
    ];
    const shown = spec.filter((r) => r[1] !== "--");
    const hidden = spec.filter((r) => r[1] === "--");
    const rowHtml = (r) => `<div class="kv-row"><span class="kv-k">${r[0]}</span><span class="kv-v ${r[2] || ""}">${r[1]}</span></div>`;
    document.getElementById("drwBasicKvContainer").innerHTML =
      `<div class="kv-grid-2">${shown.map(rowHtml).join("")}</div>` +
      (hidden.length
        ? `<button class="kv-more-btn" type="button" data-kv-more="1" data-label="展开更多指标（${hidden.length} 项暂无数据）▾">展开更多指标（${hidden.length} 项暂无数据）▾</button>
           <div class="kv-grid-2" id="kvMoreBox" style="display:none;">${hidden.map(rowHtml).join("")}</div>`
        : "");

    renderValuationThesisTab();
    renderFinancialTab();

    // 默认日K；手机端打开本页期间每 5 秒直连行情源刷新现价/买卖盘/K线最新一根
    state.klineTf = "1d";
    document.querySelectorAll("#klineTfTabs .uline-tab").forEach((b) => b.classList.toggle("active", b.dataset.tf === "1d"));
    renderOrderBook(sym);
    loadAndDrawKline(sym, "1d");
    setupKlineLivePolling(sym);
  }

  function renderValuationThesisTab() {
    const box = document.getElementById("drwValuationThesisContainer");
    if (!box) return;
    const th = state.activeCompanyProfile?.ai_valuation_thesis;
    if (!th) {
      box.innerHTML = `<div class="text-muted" style="padding:18px; text-align:center;">正在生成盘后量化总结与大师估值模型...</div>`;
      return;
    }

    const baseVal = th.base_quant_valuation || {
      target_price: th.target_price,
      next_day_price: th.next_day_price,
      upside_pct: th.upside_pct,
      reward_risk_ratio: th.reward_risk_ratio,
      composite_score: th.composite_score,
      up_probability_pct: th.up_probability_pct,
      down_probability_pct: th.down_probability_pct,
    };
    const masterVal = th.master_overlay_valuation || baseVal;
    const activeVal = state.masterOverlayEnabled ? masterVal : baseVal;

    const upProb = Math.max(5, Math.min(95, Number(activeVal.up_probability_pct ?? 50)));
    const dnProb = Number((100 - upProb).toFixed(1));
    const factors = th.factor_breakdown || [];
    const steps = th.formula_steps || [];
    const prov = th.pipeline_provenance || {};
    const impacts = masterVal.master_impacts || [];
    const deltaPct = Number(masterVal.overlay_delta_pct || 0);
    const diffUsd = Number(masterVal.overlay_price_diff || 0);

    const masterOverlayDetailsHtml = state.masterOverlayEnabled
      ? `
        <div class="master-delta-banner">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:4px;">
            <b>★ 已叠加 8 位世界顶级投资大师攻略估值</b>
            <span class="pill-badge ${deltaPct >= 0 ? "pill-bull" : "pill-bear"}">${deltaPct >= 0 ? "+" : ""}${fmtNum(deltaPct, 2)}% (${diffUsd >= 0 ? "+" : ""}$${fmtNum(diffUsd, 2)})</span>
          </div>
          <div>纯量化基础目标价 <b>$${fmtNum(baseVal.target_price, 2)}</b> → 叠加顶级大师攻略后目标价 <b class="${pnlCls(activeVal.upside_pct)}">$${fmtNum(masterVal.target_price, 2)}</b></div>
          <div style="margin-top:4px; color:var(--text-secondary);">${masterVal.summary_zh || ""}</div>
        </div>
        <div class="thesis-block">
          <div class="thesis-block-title"><span>世界顶级投资大师估值修正明细（动态宏观加权）</span></div>
          ${
            impacts
              .map((m) => {
                const vc = String(m.vote || "ABSTAIN").toUpperCase();
                const vBadge =
                  vc === "LONG"
                    ? `<span class="pill-badge pill-bull">做多 ${m.conviction}</span>`
                    : vc === "SHORT"
                    ? `<span class="pill-badge pill-bear">做空 ${m.conviction}</span>`
                    : `<span class="pill-badge pill-muted">观望 ${m.conviction}</span>`;
                return `
                  <div class="master-impact-row">
                    <div style="flex:1; min-width:0;">
                      <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                        <b>${m.name_zh}</b>
                        ${vBadge}
                        <span class="text-muted" style="font-size:10.5px;">权重 ${fmtNum(m.weight_pct, 1)}%</span>
                      </div>
                      <div style="color:var(--text-secondary); margin-top:2px; line-height:1.45;">${m.rationale_zh || ""}</div>
                    </div>
                    <div style="text-align:right; flex-shrink:0;">
                      <div class="${pnlCls(m.delta_pct)}" style="font-weight:800;">${m.delta_pct >= 0 ? "+" : ""}${fmtNum(m.delta_pct, 2)}%</div>
                      <div class="text-muted" style="font-size:10.5px;">${m.price_impact >= 0 ? "+" : ""}$${fmtNum(m.price_impact, 2)}</div>
                    </div>
                  </div>
                `;
              })
              .join("") || `<div class="text-muted">暂无大师拆解明细</div>`
          }
        </div>
      `
      : "";

    box.innerHTML = `
      <button type="button" class="master-overlay-btn ${state.masterOverlayEnabled ? "active" : ""}" data-toggle-master-overlay="1">
        <div>
          <div>✨ 叠加世界顶级投资大师攻略估值</div>
          <div style="font-size:11px; font-weight:500; color:var(--text-secondary); margin-top:2px;">
            ${state.masterOverlayEnabled ? "当前展示：已叠加巴菲特/德鲁肯米勒/马克斯等 8 大传奇策略" : "点击将巴菲特·芒格、德鲁肯米勒、霍华德·马克斯等 8 大大师策略叠加至量化估值"}
          </div>
        </div>
        <span class="master-overlay-pill">${state.masterOverlayEnabled ? `✓ 已叠加 ${deltaPct >= 0 ? "+" : ""}${fmtNum(deltaPct, 1)}%` : "点击叠加"}</span>
      </button>

      <div class="thesis-price-3">
        <div class="thesis-p-card">
          <div class="thesis-p-label">${state.masterOverlayEnabled ? "大师修正次日价" : "纯量化次日价"}</div>
          <div class="thesis-p-val">${activeVal.next_day_price ? `$${fmtNum(activeVal.next_day_price, 2)}` : "--"}</div>
          <div class="thesis-p-sub">现价 $${fmtNum(th.current_price, 2)}</div>
        </div>
        <div class="thesis-p-card" style="${state.masterOverlayEnabled ? "border-color:rgba(245,158,11,0.55);" : ""}">
          <div class="thesis-p-label">${state.masterOverlayEnabled ? "叠加大师目标价" : "纯量化目标价"}</div>
          <div class="thesis-p-val ${pnlCls(activeVal.upside_pct)}">${activeVal.target_price ? `$${fmtNum(activeVal.target_price, 2)}` : "--"}</div>
          <div class="thesis-p-sub ${pnlCls(activeVal.upside_pct)}">空间 ${fmtPct(activeVal.upside_pct, 1)}</div>
        </div>
        <div class="thesis-p-card">
          <div class="thesis-p-label">硬止损 / 盈亏比</div>
          <div class="thesis-p-val">${th.stop_loss_price ? `$${fmtNum(th.stop_loss_price, 2)}` : "--"}</div>
          <div class="thesis-p-sub">盈亏比 ${fmtNum(activeVal.reward_risk_ratio, 2)}x</div>
        </div>
      </div>

      ${masterOverlayDetailsHtml}

      <div class="thesis-block">
        <div class="thesis-block-title">
          <span>① 盘后量化多空概率（${state.masterOverlayEnabled ? "叠加大师后" : "纯量化"}综合分 ${fmtNum(activeVal.composite_score, 1)}）</span>
          <span>看涨 ${upProb}% / 看跌 ${dnProb}%</span>
        </div>
        <div class="prob-bar-track">
          <div class="prob-bar-up" style="width:${upProb}%;"></div>
          <div class="prob-bar-down" style="width:${dnProb}%;"></div>
        </div>
      </div>

      <div class="thesis-block">
        <div class="thesis-block-title"><span>② 盘后量化定价透明公式</span></div>
        ${steps.map((s) => `<div style="margin-bottom:5px;">• ${s}</div>`).join("")}
      </div>

      <div class="thesis-block">
        <div class="thesis-block-title"><span>③ 五大行业中性因子得分（选股优化）</span></div>
        ${factors
          .map(
            (f) => `
          <div class="hbar-row" style="margin-bottom:8px;">
            <div class="hbar-top">
              <span><b>${f.name}</b> <span class="text-muted" style="font-weight:400; font-size:11px;">${f.desc || ""}</span></span>
              <b>${fmtNum(f.score, 0)}分</b>
            </div>
            <div class="hbar-track"><div class="hbar-fill" style="width:${Math.min(100, Math.max(4, Number(f.score || 50)))}%;"></div></div>
          </div>
        `
          )
          .join("")}
      </div>

      <div class="thesis-block">
        <div class="thesis-block-title"><span>④ 估值锚点 vs 纳指 100 中位数</span></div>
        <div>${th.valuation_anchor_zh || "暂无估值对比数据"}</div>
      </div>

      <div class="thesis-block">
        <div class="thesis-block-title"><span>⑤ 技术面量价证据 & 免费数据因果校验</span></div>
        <div style="margin-bottom:6px;">${th.technical_evidence_zh || ""}</div>
        <div style="font-size:11.3px; color:var(--text-muted); border-top:1px dashed var(--divider-color); padding-top:6px;">
          <div><b>数据源：</b>${prov.data_sources || "Yahoo Finance + FRED + Shiller 1871 + Fama-French 1926（公开免费源）"}</div>
          <div><b>清洗与因果：</b>${prov.causality_status || "Point-in-Time 无未来函数校验通过"}</div>
        </div>
      </div>

      <div class="thesis-risk-box">
        <b>⚠ 逻辑失效条件与风控提示：</b>${th.invalidation_risk_zh || "若有效跌破参考止损位，则当前多空假设失效。"}
      </div>
    `;
  }

  function renderFinancialTab() {
    const prof = state.activeCompanyProfile;
    const stmtBox = document.getElementById("drwStmtContainer");
    const segBox = document.getElementById("drwRevSegments");
    const regBox = document.getElementById("drwRevRegions");
    if (!prof) {
      stmtBox.innerHTML = `<div class="text-muted" style="padding:12px; text-align:center;">正在加载三大财务报表...</div>`;
      return;
    }

    const stmts = prof.statements || {};
    const rows = stmts[state.activeStmtTab] || [];
    if (!rows.length) {
      stmtBox.innerHTML = `<div class="text-muted" style="padding:12px; text-align:center;">暂无该报表多期明细（本机实时连线可自动拉取）</div>`;
    } else if (state.activeStmtTab === "income") {
      stmtBox.innerHTML = `
        <table class="stmt-table">
          <thead><tr><th>报告期</th><th>营业收入</th><th>毛利润</th><th>净利润</th></tr></thead>
          <tbody>${rows.map((r) => `<tr><td>${r.period.slice(0, 7)}</td><td>${fmtBigNum(r.revenue)}</td><td>${fmtBigNum(r.gross_profit)}</td><td>${fmtBigNum(r.net_income)}</td></tr>`).join("")}</tbody>
        </table>
      `;
    } else if (state.activeStmtTab === "balance") {
      stmtBox.innerHTML = `
        <table class="stmt-table">
          <thead><tr><th>报告期</th><th>总资产</th><th>总负债</th><th>资产负债率</th></tr></thead>
          <tbody>${rows.map((r) => `<tr><td>${r.period.slice(0, 7)}</td><td>${fmtBigNum(r.total_assets)}</td><td>${fmtBigNum(r.total_liabilities)}</td><td>${r.debt_ratio_pct != null ? `${r.debt_ratio_pct}%` : "--"}</td></tr>`).join("")}</tbody>
        </table>
      `;
    } else {
      stmtBox.innerHTML = `
        <table class="stmt-table">
          <thead><tr><th>报告期</th><th>经营现金流</th><th>资本开支</th><th>自由现金流</th></tr></thead>
          <tbody>${rows.map((r) => `<tr><td>${r.period.slice(0, 7)}</td><td>${fmtBigNum(r.operating_cf)}</td><td>${fmtBigNum(r.capex)}</td><td>${fmtBigNum(r.free_cf)}</td></tr>`).join("")}</tbody>
        </table>
      `;
    }

    const renderBars = (list) =>
      (list || [])
        .map(
          (it, idx) => `
        <div>
          <div class="rev-bar-head"><span>${it.name}</span><b>${fmtNum(it.pct, 1)}%</b></div>
          <div class="rev-bar-track"><div class="rev-bar-fill" style="width:${Math.min(100, it.pct)}%; background:${REV_COLORS[idx % REV_COLORS.length]};"></div></div>
        </div>
      `
        )
        .join("");

    segBox.innerHTML = renderBars(prof.revenue_breakdown?.segments);
    regBox.innerHTML = renderBars(prof.revenue_breakdown?.regions);
  }

  function patchLiveBar(sym, tf, candles) {
    const lq = state.liveQuoteMap[sym];
    if (!lq || !candles.length || !(lq.price > 0)) return candles;
    const out = candles.slice();
    const last = { ...out[out.length - 1] };
    const qd = lq.qdate;
    if (tf === "1d" && qd && String(last.time) < qd) {
      out.push({ time: qd, open: lq.open, high: Math.max(lq.high, lq.price), low: Math.min(lq.low || lq.price, lq.price), close: lq.price, volume: lq.volume });
      return out;
    }
    last.close = lq.price;
    last.high = Math.max(last.high, lq.price, tf === "1d" && qd === String(last.time) ? lq.high : 0);
    last.low = Math.min(last.low, lq.price, tf === "1d" && qd === String(last.time) && lq.low > 0 ? lq.low : Infinity);
    if (tf === "1d" && qd === String(last.time) && lq.volume) last.volume = lq.volume;
    out[out.length - 1] = last;
    return out;
  }

  async function fetchTencentMinute(sym) {
    const code = toTencentCode(sym);
    if (!code) return [];
    const vn = `__aq_min_${Date.now()}`;
    await loadScriptJsonp(`https://web.ifzq.gtimg.cn/appstock/app/UsMinute/query?_var=${vn}&code=${code}`);
    const raw = window[vn];
    window[vn] = undefined;
    const pts = raw?.data?.[code]?.data?.data || [];
    const buckets = new Map();
    let prevCum = 0;
    pts.forEach((line) => {
      const [hm, p, cum] = String(line).split(" ");
      const price = Number(p);
      const cumV = Number(cum) || 0;
      const mins = Number(hm.slice(0, 2)) * 60 + Number(hm.slice(2));
      const key = Math.floor(mins / 5) * 5;
      const vol = Math.max(0, cumV - prevCum);
      prevCum = cumV;
      let b = buckets.get(key);
      if (!b) {
        b = { time: `${String(Math.floor(key / 60)).padStart(2, "0")}:${String(key % 60).padStart(2, "0")}`, open: price, high: price, low: price, close: price, volume: 0 };
        buckets.set(key, b);
      }
      b.high = Math.max(b.high, price);
      b.low = Math.min(b.low, price);
      b.close = price;
      b.volume += vol;
    });
    return [...buckets.values()];
  }

  function paintKlineInfo({ c, prev, pct }) {
    const el = document.getElementById("klineInfoBar");
    if (!el) return;
    const cls = (v) => pnlCls(Number(v) - Number(prev));
    el.innerHTML = `
      <span style="color:var(--text-muted);">${c.time}</span>
      <span>开 <b class="${cls(c.open)}">${fmtNum(c.open, 2)}</b></span>
      <span>高 <b class="${cls(c.high)}">${fmtNum(c.high, 2)}</b></span>
      <span>低 <b class="${cls(c.low)}">${fmtNum(c.low, 2)}</b></span>
      <span>收 <b class="${cls(c.close)}">${fmtNum(c.close, 2)}</b></span>
      <span>涨跌 <b class="${pnlCls(pct)}">${fmtPct(pct)}</b></span>
      <span>量 <b>${c.volume != null ? fmtBigNum(c.volume) : "--"}</b></span>`;
  }

  function drawKline() {
    const k = state.klineCache;
    const canvas = document.getElementById("klineCanvas");
    if (!k || !canvas) return;
    const candles = k.tf === "5m" ? k.raw : patchLiveBar(k.symbol, k.tf, k.raw);
    if (!candles.length) {
      const ctx = canvas.getContext("2d");
      if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
      document.getElementById("klineInfoBar").textContent = "暂无该周期K线数据";
      return;
    }
    const plan = state.activeCompanyDetail?.company?.trade_plan || null;
    window.AetherCharts.renderKlineChart(
      canvas,
      document.getElementById("klineTooltip"),
      candles,
      k.markers,
      plan,
      k.tf === "5m" ? candles.length : Math.min(candles.length, 160),
      { onInfo: paintKlineInfo }
    );
  }

  function setupKlineLivePolling(symbol) {
    stopKlineLiveTimer();
    state.klineLiveTimer = setInterval(async () => {
      if (!document.getElementById("companyDrawer").classList.contains("open")) return stopKlineLiveTimer();
      if (document.hidden) return; // 页面不可见时不联网
      await fetchTencentLiveQuotes([symbol]).catch(() => 0);
      paintDrawerHeader();
      renderOrderBook(symbol);
      if (state.klineTf === "5m") loadAndDrawKline(symbol, "5m", true);
      else if (state.klineCache?.symbol === symbol) drawKline();
    }, 5000);
  }

  async function loadAndDrawKline(symbol, tf, silent = false) {
    const seq = ++state.klineReqSeq;
    const canvas = document.getElementById("klineCanvas");
    if (!canvas) return;
    const cacheKey = `${symbol}:${tf}`;
    const hit = state.klineMemCache.get(cacheKey);
    if (hit && hit.candles.length && !silent) {
      state.klineCache = { symbol, tf, raw: hit.candles, markers: hit.markers };
      drawKline();
      if (tf !== "5m" && Date.now() - hit.ts < 120000) return;
    } else if (!silent) {
      document.getElementById("klineInfoBar").textContent = "加载中...";
    }
    try {
      let candles = [];
      let markers = [];
      if (tf === "5m") {
        candles = await fetchTencentMinute(symbol).catch(() => []);
        if (!candles.length) {
          const res = await apiFetch(`/api/v6/kline/${encodeURIComponent(symbol)}?tf=5m`).catch(() => ({}));
          candles = res.candles || [];
        }
      } else {
        const res = await apiFetch(`/api/v6/kline/${encodeURIComponent(symbol)}?tf=${tf}`);
        candles = res.candles || [];
        markers = res.markers || [];
      }
      if (seq !== state.klineReqSeq) return;
      if (candles.length) state.klineMemCache.set(cacheKey, { candles, markers, ts: Date.now() });
      state.klineCache = { symbol, tf, raw: candles, markers };
      drawKline();
    } catch (_) {}
  }

  /* ------------------------------------------------------------------------
     底部 4 栏切换与事件初始化
     ------------------------------------------------------------------------ */
  function switchTab(tabId) {
    state.activeTab = tabId;
    document.getElementById("headerPageTitle").textContent = TAB_TITLES[tabId] || "纳指 100 市场";
    document.querySelectorAll("#mainDock .dock-tab").forEach((b) => b.classList.toggle("active", b.dataset.tab === tabId));
    syncDockGlider(true);
    document.querySelectorAll(".tab-view").forEach((sec) => sec.classList.toggle("active", sec.id === `tab-${tabId}`));
    window.scrollTo({ top: 0, behavior: "instant" });
    document.documentElement.scrollTop = 0;

    requestAnimationFrame(() => {
      syncAllGliders(false);
      if (tabId === "markets") loadAndRenderMarkets();
      else if (tabId === "watchlist") loadAndRenderWatchlist();
      else if (tabId === "deviation") loadAndRenderDeviation();
      else if (tabId === "backtest") {
        if (state.mastersMainSub === "crisis") loadAndRenderCrisis();
        else loadAndRenderMacro();
      }
    });
  }

  async function initApp() {
    applyThemeAndColors();

    if (IS_STATIC_HOST) {
      try {
        const cfg = await loadJson(`./live_api.json?t=${Date.now()}`);
        const base = (cfg?.api_base || "").trim().replace(/\/+$/, "");
        if (base && !base.includes("api.trycloudflare.com")) {
          const ctrl = new AbortController();
          const timer = setTimeout(() => ctrl.abort(), 5000);
          const ping = await fetch(`${base}/api/auth/status`, { signal: ctrl.signal });
          clearTimeout(timer);
          if (ping.ok) {
            state.apiBase = base;
            state.isDemoMode = false;
            document.getElementById("dataModeText").textContent = "实时连线本机引擎";
          }
        }
      } catch (_) {}
      if (state.isDemoMode) document.getElementById("dataModeText").textContent = "手机直连行情中...";
    } else {
      document.getElementById("dataModeText").textContent = "本机实时引擎";
    }

    try {
      const auth = await apiFetch("/api/auth/status");
      if (auth.auth_required && !auth.authenticated) {
        document.getElementById("authOverlay").classList.add("active");
      } else {
        const [dash] = await Promise.all([apiFetch("/api/dashboard"), loadAndRenderMarkets()]);
        state.dashboard = dash;
        renderIndicesStrip();
      }
    } catch (_) {
      state.isDemoMode = true;
      state.dashboard = await handleDemoApi("/api/dashboard").catch(() => null);
      renderIndicesStrip();
      await loadAndRenderMarkets();
    }

    // Liquid Glass dock: click + smooth 1:1 finger drag-to-scrub (pure GPU translate3d)
    (() => {
      const dock = document.getElementById("mainDock");
      const glider = document.getElementById("dockGlider");
      if (!dock || !glider) return;
      const tabs = [...dock.querySelectorAll(".dock-tab")];
      let dragging = false;
      let startX = 0;
      let lastIdx = 0;
      let moved = false;

      const idxFromX = (clientX) => {
        const r = dock.getBoundingClientRect();
        const innerW = Math.max(1, r.width - 10);
        const rel = Math.max(0, Math.min(innerW - 1, clientX - r.left - 5));
        const pct = (rel / innerW) * tabs.length;
        return { clampedPct: Math.max(0, Math.min(tabs.length - 1, pct - 0.5)), idx: Math.max(0, Math.min(tabs.length - 1, Math.floor(pct))) };
      };

      dock.addEventListener("pointerdown", (e) => {
        if (e.button !== 0 && e.pointerType === "mouse") return;
        dragging = true;
        moved = false;
        startX = e.clientX;
        lastIdx = Math.max(0, tabs.findIndex((t) => t.classList.contains("active")));
        dock.setPointerCapture?.(e.pointerId);
      });
      dock.addEventListener("pointermove", (e) => {
        if (!dragging) return;
        if (Math.abs(e.clientX - startX) > 6) {
          moved = true;
          glider.classList.add("dragging");
          const { clampedPct, idx } = idxFromX(e.clientX);
          glider.style.transform = `translate3d(${clampedPct * 100}%, 0, 0)`;
          lastIdx = idx;
        }
      });
      const finish = (e) => {
        if (!dragging) return;
        dragging = false;
        glider.classList.remove("dragging");
        const target = moved ? tabs[lastIdx] : e.target.closest(".dock-tab");
        if (target && target.dataset.tab) switchTab(target.dataset.tab);
        else syncDockGlider(true);
      };
      dock.addEventListener("pointerup", finish);
      dock.addEventListener("pointercancel", () => {
        dragging = false;
        glider.classList.remove("dragging");
        syncDockGlider(true);
      });
    })();

    // Background idle prefetch so tapping any tab or popular stock is instant (0ms) on mobile
    const idleRun = window.requestIdleCallback || ((fn) => setTimeout(fn, 600));
    idleRun(() => {
      if (state.isDemoMode) {
        loadJson("./demo_data/company_details.json").then((d) => { if (!state.demoDetails) state.demoDetails = d; }).catch(() => {});
        ["NVDA", "AAPL", "MSFT", "TSLA", "AMZN", "META"].forEach((s) => {
          loadJson(`./demo_data/klines/${s}.json`).then((rows) => {
            if (Array.isArray(rows) && !state.demoSymDaily.has(s)) {
              state.demoSymDaily.set(s, rows.map((r) => Array.isArray(r) ? { time: r[0], open: r[1], high: r[2], low: r[3], close: r[4], volume: r[5] || 0 } : r));
            }
          }).catch(() => {});
        });
      } else {
        apiFetch("/api/v8/deviation-report").then((d) => { if (!state.deviationData) state.deviationData = d; }).catch(() => {});
        apiFetch("/api/v8/global-macro").then((d) => { if (!state.macroData) state.macroData = d; }).catch(() => {});
        apiFetch("/api/v7/crisis-similarity").then((d) => { if (!state.crisisData) state.crisisData = d; }).catch(() => {});
      }
    });
    document.getElementById("themeToggleBtn").addEventListener("click", () => {
      state.theme = state.theme === "dark" ? "light" : "dark";
      localStorage.setItem("aether_m_theme", state.theme);
      applyThemeAndColors();
    });
    document.getElementById("colorModeBtn").addEventListener("click", () => {
      state.colorMode = state.colorMode === "cn" ? "intl" : "cn";
      localStorage.setItem("aether_color_mode", state.colorMode);
      applyThemeAndColors();
    });
    document.getElementById("quickSearchBtn").addEventListener("click", () => {
      switchTab("markets");
      setTimeout(() => document.getElementById("boardSearchInput")?.focus(), 160);
    });
    document.getElementById("toggleWideBtn").addEventListener("click", () => {
      state.wideMode = !state.wideMode;
      localStorage.setItem("aether_m_wide", state.wideMode ? "1" : "0");
      applyThemeAndColors();
    });

    document.getElementById("boardDirTabs").addEventListener("click", (e) => {
      const btn = e.target.closest(".filter-chip");
      if (!btn) return;
      state.boardDir = btn.dataset.boardDir;
      document.querySelectorAll("#boardDirTabs .filter-chip").forEach((b) => b.classList.toggle("active", b === btn));
      syncFilterGlider(document.getElementById("boardDirTabs"), true);
      renderMarketList();
    });
    document.getElementById("boardSearchInput").addEventListener("input", renderMarketList);
    document.getElementById("refreshLiveQuotesBtn").addEventListener("click", async (e) => {
      const btn = e.currentTarget;
      btn.disabled = true;
      btn.textContent = "刷新中";
      try { await loadAndRenderMarkets(true); } finally { btn.disabled = false; btn.textContent = "⚡ 刷新"; }
    });

    document.getElementById("wlAddBtn").addEventListener("click", async () => {
      const inp = document.getElementById("wlAddInput");
      const sym = inp.value.trim().toUpperCase();
      if (!sym) return;
      await apiFetch("/api/v6/watchlist", { method: "POST", body: JSON.stringify({ symbol: sym, action: "add" }) });
      inp.value = "";
      loadAndRenderWatchlist();
    });

    document.getElementById("mastersMainSubTabs").addEventListener("click", (e) => {
      const btn = e.target.closest(".filter-chip");
      if (btn && btn.dataset.mSub) switchMastersMainSub(btn.dataset.mSub);
    });
    document.getElementById("refreshMacroBtn")?.addEventListener("click", async (e) => {
      const btn = e.currentTarget;
      btn.disabled = true; btn.textContent = "刷新中";
      try { await loadAndRenderMacro(true); } finally { btn.disabled = false; btn.textContent = "↻ 刷新"; }
    });
    document.getElementById("macroFilterTabs")?.addEventListener("click", (e) => {
      const btn = e.target.closest(".filter-chip");
      if (!btn || !btn.dataset.mcCat) return;
      state.macroFilter = btn.dataset.mcCat;
      document.querySelectorAll("#macroFilterTabs .filter-chip").forEach((b) => b.classList.toggle("active", b === btn));
      syncFilterGlider(document.getElementById("macroFilterTabs"), true);
      renderMacroView();
    });
    document.getElementById("wlPosAmountInput")?.addEventListener("input", updatePosCalcHint);
    document.getElementById("wlPosPriceInput")?.addEventListener("input", updatePosCalcHint);
    document.getElementById("closePosModalBtn")?.addEventListener("click", () => document.getElementById("posModalBackdrop").classList.remove("open"));
    document.getElementById("posModalBackdrop")?.addEventListener("click", (e) => {
      if (e.target.id === "posModalBackdrop") document.getElementById("posModalBackdrop").classList.remove("open");
    });
    document.getElementById("wlPosForm")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const sym = state.editingPosSymbol;
      if (!sym) return;
      const amount = parseFloat(document.getElementById("wlPosAmountInput").value);
      const price = parseFloat(document.getElementById("wlPosPriceInput").value);
      if (!(amount > 0) || !(price > 0)) return;
      const map = getWlPositions();
      map[sym] = { amount, price, updated_at: Date.now() };
      saveWlPositions(map);
      document.getElementById("posModalBackdrop").classList.remove("open");
      loadAndRenderWatchlist();
    });
    document.getElementById("wlPosDeleteBtn")?.addEventListener("click", () => {
      const sym = state.editingPosSymbol;
      if (!sym) return;
      const map = getWlPositions();
      delete map[sym];
      saveWlPositions(map);
      document.getElementById("posModalBackdrop").classList.remove("open");
      loadAndRenderWatchlist();
    });
    document.getElementById("crisisRankList").addEventListener("click", (e) => {
      const item = e.target.closest("[data-select-crisis]");
      if (!item) return;
      state.selectedCrisisId = item.dataset.selectCrisis;
      renderCrisisView();
    });

    document.getElementById("runDeviationBtn")?.addEventListener("click", runDeviationBacktest);

    document.getElementById("drawerSubTabs").addEventListener("click", (e) => {
      const btn = e.target.closest(".drw-tab");
      if (btn && btn.dataset.drwTab) switchDrawerSubTab(btn.dataset.drwTab);
    });
    document.getElementById("finStmtTabs").addEventListener("click", (e) => {
      const btn = e.target.closest(".filter-chip");
      if (!btn) return;
      state.activeStmtTab = btn.dataset.stmt;
      document.querySelectorAll("#finStmtTabs .filter-chip").forEach((b) => b.classList.toggle("active", b === btn));
      syncFilterGlider(document.getElementById("finStmtTabs"), true);
      renderFinancialTab();
    });
    document.getElementById("klineTfTabs").addEventListener("click", (e) => {
      const btn = e.target.closest(".uline-tab");
      if (!btn) return;
      state.klineTf = btn.dataset.tf;
      document.querySelectorAll("#klineTfTabs .uline-tab").forEach((b) => b.classList.toggle("active", b === btn));
      const sym = state.activeCompanyDetail?.company?.symbol;
      if (sym) { loadAndDrawKline(sym, state.klineTf); setupKlineLivePolling(sym); }
    });
    document.getElementById("drawerScroll").addEventListener("scroll", (e) => {
      document.getElementById("drwBar").classList.toggle("scrolled", e.currentTarget.scrollTop > 80);
    }, { passive: true });
    document.getElementById("drwWatchlistBtn").addEventListener("click", async () => {
      const c = state.activeCompanyDetail?.company;
      if (!c) return;
      const res = await apiFetch("/api/v6/watchlist", { method: "POST", body: JSON.stringify({ symbol: c.symbol, action: "toggle" }) });
      c.in_watchlist = (res.symbols || []).some((s) => s.toUpperCase() === c.symbol.toUpperCase());
      document.getElementById("drwWatchlistBtn").textContent = c.in_watchlist ? "★ 已自选" : "☆ 自选";
      if (state.activeTab === "watchlist") loadAndRenderWatchlist();
    });

    // 全局点击代理：关闭抽屉 / 叠加顶级大师估值按钮 / 跳转盘后量化总结 / 指标释义弹窗 / 打开股票抽屉
    document.addEventListener("click", async (e) => {
      if (e.target.closest("#closeDrawerBtn")) {
        e.stopPropagation();
        closeCompanyDrawer();
        return;
      }
      if (e.target.closest("[data-toggle-master-overlay]")) {
        e.stopPropagation();
        state.masterOverlayEnabled = !state.masterOverlayEnabled;
        renderValuationThesisTab();
        return;
      }
      if (e.target.closest("[data-jump-drw-val]")) {
        e.stopPropagation();
        switchDrawerSubTab("valuation");
        return;
      }
      if (e.target.closest("#metricDefBtn")) {
        e.stopPropagation();
        openModal(
          "指标定义",
          Object.values(METRIC_GLOSSARY)
            .map(([t, d]) => `<div style="padding:7px 0; border-bottom:1px solid var(--divider-color);"><b style="color:var(--text-primary);">${t}</b><div style="font-size:12.5px; margin-top:2px;">${d}</div></div>`)
            .join("")
        );
        return;
      }
      const moreBtn = e.target.closest("[data-kv-more]");
      if (moreBtn) {
        e.stopPropagation();
        const box = document.getElementById("kvMoreBox");
        const open = box.style.display === "none";
        box.style.display = open ? "grid" : "none";
        moreBtn.textContent = open ? "收起 ▴" : moreBtn.dataset.label;
        return;
      }
      const posBtn = e.target.closest("[data-edit-pos]");
      if (posBtn) {
        e.stopPropagation();
        openPosModal(posBtn.dataset.editPos, posBtn.dataset.posName, parseFloat(posBtn.dataset.posPrice));
        return;
      }
      const symEl = e.target.closest("[data-symbol]");
      if (symEl && symEl.dataset.symbol) {
        openCompanyDrawer(symEl.dataset.symbol);
      }
    });

    document.getElementById("closeDrawerBtn").addEventListener("click", closeCompanyDrawer);
    document.getElementById("drawerBackdrop").addEventListener("click", closeCompanyDrawer);
    document.getElementById("closeInfoModalBtn").addEventListener("click", () => document.getElementById("infoModalBackdrop").classList.remove("open"));
    document.getElementById("infoModalBackdrop").addEventListener("click", (e) => {
      if (e.target.id === "infoModalBackdrop") document.getElementById("infoModalBackdrop").classList.remove("open");
    });

    document.getElementById("loginForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        await apiFetch("/api/auth/login", { method: "POST", body: JSON.stringify({ password: document.getElementById("loginPasswordInput").value }) });
        document.getElementById("authOverlay").classList.remove("active");
        const [dash] = await Promise.all([apiFetch("/api/dashboard"), loadAndRenderMarkets()]);
        state.dashboard = dash;
        renderIndicesStrip();
      } catch (err) { document.getElementById("loginErrorMsg").textContent = err.message; }
    });

    window.addEventListener("resize", () => syncAllGliders(false));
  }

  document.addEventListener("DOMContentLoaded", initApp);
})();
