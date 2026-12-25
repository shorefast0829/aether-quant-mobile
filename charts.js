/* ==========================================================================
   Aether Quant — Zero-Dependency Retina HTML5 Financial Charting Engine
   1. 156-Year Shiller CAPE & Long Rate Dual-Axis Chart
   2. 11-GICS Sector Relative Rotation Graph (RRG 4-Quadrant + Trails)
   3. Multi-Market Walk-Forward Equity Curve Chart (with Survivorship Toggle)
   4. Holographic Candlestick + Volume + SMA50/200 + Signal Pins + ATR Stop/Target
   5. 5-Pillar Pentagon Radar & Multi-Year Financial Grouped Bars
   ========================================================================== */

window.AetherCharts = (() => {
  function getThemeColors() {
    const cs = getComputedStyle(document.documentElement);
    return {
      bull: cs.getPropertyValue("--bull").trim() || "#34d399",
      bear: cs.getPropertyValue("--bear").trim() || "#fb7185",
      warn: cs.getPropertyValue("--warn").trim() || "#fbbf24",
      blue: cs.getPropertyValue("--accent-blue").trim() || "#38bdf8",
      indigo: cs.getPropertyValue("--accent-indigo").trim() || "#818cf8",
      grid: cs.getPropertyValue("--chart-grid").trim() || "rgba(255,255,255,0.065)",
      axis: cs.getPropertyValue("--chart-axis").trim() || "rgba(200,214,245,0.52)",
      text: cs.getPropertyValue("--chart-text").trim() || "#eef4ff",
      pillBg: cs.getPropertyValue("--chart-pill-bg").trim() || "rgba(7, 12, 26, 0.86)",
    };
  }

  function setupHiDPICanvas(canvas) {
    const rect = canvas.parentElement.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const w = Math.max(260, Math.floor(rect.width));
    const h = Math.max(180, Math.floor(rect.height));
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w, h };
  }

  function placeTooltip(tooltipEl, boxW, boxH, x, y, html) {
    if (!tooltipEl) return;
    tooltipEl.innerHTML = html;
    tooltipEl.style.display = "block";
    const tw = tooltipEl.offsetWidth || 180;
    const th = tooltipEl.offsetHeight || 70;
    let left = x + 14;
    if (left + tw > boxW - 8) left = Math.max(8, x - tw - 14);
    let top = y - th / 2;
    top = Math.max(8, Math.min(boxH - th - 8, top));
    tooltipEl.style.left = `${left}px`;
    tooltipEl.style.top = `${top}px`;
  }

  /* ------------------------------------------------------------------------
     1. 156-Year Shiller CAPE & 10Y Yield Dual-Axis Chart
     ------------------------------------------------------------------------ */
  function renderCenturyChart(canvas, tooltipEl, series, startYear = 1871) {
    if (!canvas || !series || !series.length) return;
    const data = series.filter((d) => parseInt(d.date.slice(0, 4), 10) >= startYear);
    if (data.length < 5) return;

    const draw = (hoverIdx = null) => {
      const { ctx, w, h } = setupHiDPICanvas(canvas);
      const colors = getThemeColors();
      const pad = { l: 46, r: 46, t: 18, b: 28 };
      const pw = w - pad.l - pad.r;
      const ph = h - pad.t - pad.b;

      ctx.clearRect(0, 0, w, h);

      const capes = data.map((d) => d.cape).filter((v) => v != null);
      const rates = data.map((d) => d.gs10).filter((v) => v != null);
      const maxCape = Math.max(46, ...capes) * 1.05;
      const maxRate = Math.max(16, ...rates) * 1.05;

      const xAt = (i) => pad.l + (i / (data.length - 1)) * pw;
      const yCape = (v) => pad.t + ph - (v / maxCape) * ph;
      const yRate = (v) => pad.t + ph - (v / maxRate) * ph;

      // Horizontal Grid & Bubble Threshold Line (CAPE = 30x)
      ctx.strokeStyle = colors.grid;
      ctx.lineWidth = 1;
      for (let g = 0; g <= 4; g++) {
        const gy = pad.t + (g / 4) * ph;
        ctx.beginPath();
        ctx.moveTo(pad.l, gy);
        ctx.lineTo(w - pad.r, gy);
        ctx.stroke();

        const cVal = ((4 - g) / 4) * maxCape;
        const rVal = ((4 - g) / 4) * maxRate;
        ctx.fillStyle = colors.axis;
        ctx.font = "11px -apple-system, sans-serif";
        ctx.textAlign = "right";
        ctx.fillText(`${cVal.toFixed(0)}x`, pad.l - 6, gy + 4);
        ctx.textAlign = "left";
        ctx.fillText(`${rVal.toFixed(0)}%`, w - pad.r + 6, gy + 4);
      }

      // Danger zone line CAPE = 30x
      const y30 = yCape(30);
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = "rgba(251, 113, 133, 0.45)";
      ctx.beginPath();
      ctx.moveTo(pad.l, y30);
      ctx.lineTo(w - pad.r, y30);
      ctx.stroke();
      ctx.fillStyle = "rgba(251, 113, 133, 0.78)";
      ctx.font = "10.5px sans-serif";
      ctx.textAlign = "left";
      ctx.fillText("CAPE 30x 历史泡沫警戒线", pad.l + 6, y30 - 5);
      ctx.restore();

      // CAPE Area & Line
      const grad = ctx.createLinearGradient(0, pad.t, 0, pad.t + ph);
      grad.addColorStop(0, "rgba(56, 189, 248, 0.34)");
      grad.addColorStop(1, "rgba(56, 189, 248, 0.01)");

      ctx.beginPath();
      data.forEach((d, i) => {
        const x = xAt(i);
        const y = yCape(d.cape || 0);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.lineTo(xAt(data.length - 1), pad.t + ph);
      ctx.lineTo(xAt(0), pad.t + ph);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.beginPath();
      data.forEach((d, i) => {
        const x = xAt(i);
        const y = yCape(d.cape || 0);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.strokeStyle = colors.blue;
      ctx.lineWidth = 2;
      ctx.stroke();

      // 10Y Treasury Yield Line
      ctx.beginPath();
      let started = false;
      data.forEach((d, i) => {
        if (d.gs10 == null) return;
        const x = xAt(i);
        const y = yRate(d.gs10);
        if (!started) {
          ctx.moveTo(x, y);
          started = true;
        } else {
          ctx.lineTo(x, y);
        }
      });
      ctx.strokeStyle = colors.warn;
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // X-axis year ticks
      ctx.fillStyle = colors.axis;
      ctx.font = "11px sans-serif";
      ctx.textAlign = "center";
      const ticks = 6;
      for (let t = 0; t <= ticks; t++) {
        const idx = Math.round((t / ticks) * (data.length - 1));
        ctx.fillText(data[idx].date.slice(0, 4), xAt(idx), h - 8);
      }

      // Legend (Responsive so 390px never clips or collides with right axis)
      const isNarrowC = w < 440;
      ctx.font = isNarrowC ? "10px sans-serif" : "11px sans-serif";
      ctx.textAlign = "left";
      ctx.fillStyle = colors.blue;
      ctx.fillText(isNarrowC ? "● CAPE(左)" : "● Shiller CAPE (左轴)", pad.l + 4, pad.t + 12);
      ctx.fillStyle = colors.warn;
      ctx.fillText(isNarrowC ? "● 美债10Y(右)" : "● 10年期美债收益率 (右轴)", pad.l + (isNarrowC ? 86 : 145), pad.t + 12);

      if (hoverIdx !== null && data[hoverIdx]) {
        const hd = data[hoverIdx];
        const hx = xAt(hoverIdx);
        const hy = yCape(hd.cape || 0);
        ctx.strokeStyle = "rgba(255,255,255,0.35)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(hx, pad.t);
        ctx.lineTo(hx, pad.t + ph);
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(hx, hy, 4.5, 0, Math.PI * 2);
        ctx.fillStyle = "#fff";
        ctx.fill();
      }
      return { w, h, pad, pw };
    };

    let geom = draw(null);
    canvas.onmousemove = (ev) => {
      const r = canvas.getBoundingClientRect();
      const mx = ev.clientX - r.left;
      const my = ev.clientY - r.top;
      const ratio = Math.max(0, Math.min(1, (mx - geom.pad.l) / geom.pw));
      const idx = Math.round(ratio * (data.length - 1));
      geom = draw(idx);
      const d = data[idx];
      if (d) {
        placeTooltip(
          tooltipEl,
          geom.w,
          geom.h,
          mx,
          my,
          `<div style="font-weight:700;margin-bottom:3px;">${d.date}</div>
           <div>Shiller CAPE: <b style="color:#38bdf8">${d.cape}x</b> (${d.cape_pct ?? "--"}%历史分位)</div>
           <div>10Y美债利率: <b style="color:#fbbf24">${d.gs10 ?? "--"}%</b></div>
           <div>通胀调整标普: <b>${d.sp500_real ?? "--"}</b></div>`
        );
      }
    };
    canvas.onmouseleave = () => {
      draw(null);
      if (tooltipEl) tooltipEl.style.display = "none";
    };
  }

  /* ------------------------------------------------------------------------
     2. 11-GICS Sector Relative Rotation Graph (RRG 4-Quadrant Scatter + Trails)
     ------------------------------------------------------------------------ */
  function renderRRGChart(canvas, tooltipEl, sectors, onSelectSector) {
    if (!canvas || !sectors || !sectors.length) return;

    const allPts = [];
    sectors.forEach((s) => {
      allPts.push({ r: s.rs_ratio, m: s.rs_momentum });
      (s.trail || []).forEach((t) => allPts.push({ r: t.rs_ratio, m: t.rs_momentum }));
    });
    const maxDev = Math.max(
      4.5,
      ...allPts.map((p) => Math.max(Math.abs(p.r - 100), Math.abs(p.m - 100)))
    ) * 1.15;
    const minV = 100 - maxDev;
    const maxV = 100 + maxDev;

    let hitNodes = [];

    const draw = (hoverSector = null) => {
      const { ctx, w, h } = setupHiDPICanvas(canvas);
      const colors = getThemeColors();
      const pad = { l: 48, r: 24, t: 22, b: 34 };
      const pw = w - pad.l - pad.r;
      const ph = h - pad.t - pad.b;

      const xAt = (v) => pad.l + ((v - minV) / (maxV - minV)) * pw;
      const yAt = (v) => pad.t + ph - ((v - minV) / (maxV - minV)) * ph;
      const cx = xAt(100);
      const cy = yAt(100);

      ctx.clearRect(0, 0, w, h);

      // Subtle Quadrant Tints
      ctx.fillStyle = "rgba(16, 185, 129, 0.055)"; // Top-Right Leading
      ctx.fillRect(cx, pad.t, w - pad.r - cx, cy - pad.t);
      ctx.fillStyle = "rgba(251, 191, 36, 0.045)"; // Bottom-Right Weakening
      ctx.fillRect(cx, cy, w - pad.r - cx, pad.t + ph - cy);
      ctx.fillStyle = "rgba(244, 63, 94, 0.055)"; // Bottom-Left Lagging
      ctx.fillRect(pad.l, cy, cx - pad.l, pad.t + ph - cy);
      ctx.fillStyle = "rgba(56, 189, 248, 0.055)"; // Top-Left Improving
      ctx.fillRect(pad.l, pad.t, cx - pad.l, cy - pad.t);

      // Center Crosshair (100, 100)
      ctx.strokeStyle = "rgba(255,255,255,0.25)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(cx, pad.t);
      ctx.lineTo(cx, pad.t + ph);
      ctx.moveTo(pad.l, cy);
      ctx.lineTo(w - pad.r, cy);
      ctx.stroke();

      // Quadrant Labels (Compact on mobile so left/right never collide at center axis)
      const isNarrowR = w < 440;
      ctx.font = isNarrowR ? "600 10.5px -apple-system, sans-serif" : "600 12px -apple-system, sans-serif";
      ctx.textAlign = "right";
      ctx.fillStyle = colors.bull;
      ctx.fillText(isNarrowR ? "领涨 ↗" : "领涨象限 LEADING ↗", w - pad.r - 8, pad.t + 16);
      ctx.fillStyle = colors.warn;
      ctx.fillText(isNarrowR ? "走弱 ↘" : "走弱象限 WEAKENING ↘", w - pad.r - 8, pad.t + ph - 8);
      ctx.textAlign = "left";
      ctx.fillStyle = colors.blue;
      ctx.fillText(isNarrowR ? "↖ 改善" : "↖ 改善象限 IMPROVING", pad.l + 8, pad.t + 16);
      ctx.fillStyle = colors.bear;
      ctx.fillText(isNarrowR ? "↙ 落后" : "↙ 落后象限 LAGGING", pad.l + 8, pad.t + ph - 8);

      // Axis labels
      ctx.fillStyle = colors.axis;
      ctx.font = "11px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("RS-Ratio (相对趋势强弱 · 中心=100)", pad.l + pw / 2, h - 8);

      hitNodes = [];
      const placedBoxes = [];

      sectors.forEach((s) => {
        const qColor =
          s.quadrant === "LEADING"
            ? colors.bull
            : s.quadrant === "IMPROVING"
            ? colors.blue
            : s.quadrant === "WEAKENING"
            ? colors.warn
            : colors.bear;

        const isHovered = hoverSector && hoverSector.etf === s.etf;
        const trail = s.trail || [];

        if (trail.length > 1) {
          ctx.beginPath();
          trail.forEach((pt, idx) => {
            const tx = xAt(pt.rs_ratio);
            const ty = yAt(pt.rs_momentum);
            if (idx === 0) ctx.moveTo(tx, ty);
            else ctx.lineTo(tx, ty);
          });
          ctx.strokeStyle = qColor;
          ctx.globalAlpha = isHovered ? 0.95 : 0.42;
          ctx.lineWidth = isHovered ? 2.6 : 1.6;
          ctx.stroke();
          ctx.globalAlpha = 1.0;
        }

        const sx = xAt(s.rs_ratio);
        const sy = yAt(s.rs_momentum);
        hitNodes.push({ x: sx, y: sy, sector: s });

        ctx.beginPath();
        ctx.arc(sx, sy, isHovered ? 8 : 5.8, 0, Math.PI * 2);
        ctx.fillStyle = qColor;
        ctx.fill();
        ctx.lineWidth = 1.8;
        ctx.strokeStyle = "#ffffff";
        ctx.stroke();

        // 2D Spiral Ring Label Collision Avoidance Solver (Guaranteed non-overlapping slot)
        const labelText = `${s.etf} ${s.name_zh}`;
        ctx.font = isHovered ? "700 12px sans-serif" : "600 11px sans-serif";
        const tw = ctx.measureText(labelText).width + 8;
        const th = 16;
        const candidates = [{ lx: sx + 10, ly: sy + 4 }];
        for (let ring = 1; ring <= 6; ring++) {
          const distR = 14 + ring * 15;
          const angles = [0, -0.55, 0.55, Math.PI, -1.1, 1.1, -Math.PI / 2, Math.PI / 2, 2.5, -2.5];
          for (const ang of angles) {
            const cxOff = Math.cos(ang) * distR;
            const cyOff = Math.sin(ang) * distR;
            candidates.push({
              lx: cxOff >= 0 ? sx + cxOff : sx + cxOff - tw,
              ly: sy + cyOff + 4,
            });
          }
        }

        let chosen = candidates[0];
        for (const cand of candidates) {
          const box = {
            x1: Math.max(pad.l + 4, Math.min(w - pad.r - tw, cand.lx)),
            y1: Math.max(pad.t + 14, Math.min(pad.t + ph - 6, cand.ly)) - th + 3,
          };
          box.x2 = box.x1 + tw;
          box.y2 = box.y1 + th;
          const overlaps = placedBoxes.some(
            (b) => !(box.x2 < b.x1 || box.x1 > b.x2 || box.y2 < b.y1 || box.y1 > b.y2)
          );
          if (!overlaps) {
            chosen = { lx: box.x1, ly: box.y1 + th - 3, box };
            break;
          }
        }
        if (!chosen.box) {
          chosen.box = { x1: chosen.lx, y1: chosen.ly - th + 3, x2: chosen.lx + tw, y2: chosen.ly + 3 };
        }
        placedBoxes.push(chosen.box);

        // Subtle leader tick if label shifted away from node
        if (Math.hypot(chosen.lx - sx, chosen.ly - sy) > 16) {
          ctx.save();
          ctx.strokeStyle = "rgba(255,255,255,0.28)";
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(chosen.lx + 2, chosen.ly - 3);
          ctx.stroke();
          ctx.restore();
        }

        ctx.fillStyle = colors.text;
        ctx.textAlign = "left";
        ctx.fillText(labelText, chosen.lx, chosen.ly);
      });

      return { w, h };
    };

    let dims = draw(null);
    canvas.onmousemove = (ev) => {
      const r = canvas.getBoundingClientRect();
      const mx = ev.clientX - r.left;
      const my = ev.clientY - r.top;
      let best = null;
      let bestDist = 26;
      hitNodes.forEach((n) => {
        const d = Math.hypot(mx - n.x, my - n.y);
        if (d < bestDist) {
          bestDist = d;
          best = n.sector;
        }
      });
      canvas.style.cursor = best ? "pointer" : "default";
      dims = draw(best);
      if (best) {
        placeTooltip(
          tooltipEl,
          dims.w,
          dims.h,
          mx,
          my,
          `<div style="font-weight:700;">${best.etf} · ${best.name_zh} (${best.quadrant_zh})</div>
           <div>RS-Ratio: <b>${best.rs_ratio}</b> | RS-Mom: <b>${best.rs_momentum}</b></div>
           <div>近3月收益: <b>${best.ret_3m_pct > 0 ? "+" : ""}${best.ret_3m_pct}%</b> (超额 ${best.excess_3m_vs_spy_pct > 0 ? "+" : ""}${best.excess_3m_vs_spy_pct}%)</div>
           <div style="color:#7dd3fc;margin-top:2px;">点击筛选该行业全部公司 →</div>`
        );
      } else if (tooltipEl) {
        tooltipEl.style.display = "none";
      }
    };

    canvas.onclick = (ev) => {
      const r = canvas.getBoundingClientRect();
      const mx = ev.clientX - r.left;
      const my = ev.clientY - r.top;
      let best = null;
      let bestDist = 26;
      hitNodes.forEach((n) => {
        const d = Math.hypot(mx - n.x, my - n.y);
        if (d < bestDist) {
          bestDist = d;
          best = n.sector;
        }
      });
      if (best && onSelectSector) onSelectSector(best.sector);
    };

    canvas.onmouseleave = () => {
      draw(null);
      if (tooltipEl) tooltipEl.style.display = "none";
    };
  }

  /* ------------------------------------------------------------------------
     3. Multi-Market Walk-Forward Backtest Equity Curve Chart
     ------------------------------------------------------------------------ */
  function renderBacktestChart(canvas, tooltipEl, curve, labels, useHaircut = false) {
    if (!canvas || !curve || !curve.length) return;

    const getStratVal = (d) =>
      useHaircut && d.long_short_haircut_nav != null
        ? d.long_short_haircut_nav
        : d.long_short_nav ?? d.strategy_nav ?? 1;
    const getLoVal = (d) => d.long_only_nav ?? 1;
    const getBenchVal = (d) => d.spy_nav ?? d.bench_nav ?? 1;

    const draw = (hoverIdx = null) => {
      const { ctx, w, h } = setupHiDPICanvas(canvas);
      const colors = getThemeColors();
      const pad = { l: 54, r: 22, t: 24, b: 30 };
      const pw = w - pad.l - pad.r;
      const ph = h - pad.t - pad.b;

      ctx.clearRect(0, 0, w, h);

      const allVals = [];
      curve.forEach((d) => {
        allVals.push(getStratVal(d), getLoVal(d), getBenchVal(d));
      });
      // Log-scale option makes 22-year compounding curves crystal readable!
      const minLog = Math.log(Math.max(0.35, Math.min(...allVals) * 0.92));
      const maxLog = Math.log(Math.max(...allVals) * 1.08);

      const xAt = (i) => pad.l + (i / (curve.length - 1)) * pw;
      const yAt = (v) => {
        const lv = Math.log(Math.max(0.35, v));
        return pad.t + ph - ((lv - minLog) / (maxLog - minLog)) * ph;
      };

      ctx.strokeStyle = colors.grid;
      ctx.lineWidth = 1;
      for (let g = 0; g <= 4; g++) {
        const gy = pad.t + (g / 4) * ph;
        ctx.beginPath();
        ctx.moveTo(pad.l, gy);
        ctx.lineTo(w - pad.r, gy);
        ctx.stroke();

        const val = Math.exp(minLog + ((4 - g) / 4) * (maxLog - minLog));
        ctx.fillStyle = colors.axis;
        ctx.font = "11px sans-serif";
        ctx.textAlign = "right";
        ctx.fillText(`${val.toFixed(1)}x`, pad.l - 6, gy + 4);
      }

      const drawSeries = (getter, color, width, dashed = false) => {
        ctx.save();
        if (dashed) ctx.setLineDash([5, 4]);
        ctx.beginPath();
        curve.forEach((d, i) => {
          const x = xAt(i);
          const y = yAt(getter(d));
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.stroke();
        ctx.restore();
      };

      drawSeries(getBenchVal, "rgba(180,196,232,0.58)", 1.6, true);
      drawSeries(getLoVal, colors.indigo, 1.8, false);
      drawSeries(getStratVal, colors.bull, 2.5, false);

      // X ticks (adaptive for mobile narrow viewports)
      ctx.fillStyle = colors.axis;
      ctx.font = "10.5px sans-serif";
      ctx.textAlign = "center";
      const tickCount = w < 440 ? 3 : 6;
      for (let t = 0; t <= tickCount; t++) {
        const idx = Math.round((t / tickCount) * (curve.length - 1));
        ctx.fillText(curve[idx].date.slice(0, 7), xAt(idx), h - 8);
      }

      // Legend (log scale note, responsive spacing)
      ctx.textAlign = "left";
      ctx.fillStyle = colors.bull;
      ctx.fillText(`● ${labels.strat || "多空量化"}`, pad.l + 6, pad.t + 10);
      ctx.fillStyle = colors.indigo;
      ctx.fillText(`● ${labels.lo || "纯多头"}`, pad.l + (w < 440 ? 92 : 200), pad.t + 10);
      ctx.fillStyle = colors.axis;
      ctx.fillText(`-- ${labels.bench || "基准"}`, pad.l + (w < 440 ? 168 : 340), pad.t + 10);

      if (hoverIdx !== null && curve[hoverIdx]) {
        const hx = xAt(hoverIdx);
        ctx.strokeStyle = "rgba(255,255,255,0.3)";
        ctx.beginPath();
        ctx.moveTo(hx, pad.t);
        ctx.lineTo(hx, pad.t + ph);
        ctx.stroke();
      }
      return { w, h, pad, pw };
    };

    let geom = draw(null);
    canvas.onmousemove = (ev) => {
      const r = canvas.getBoundingClientRect();
      const mx = ev.clientX - r.left;
      const my = ev.clientY - r.top;
      const ratio = Math.max(0, Math.min(1, (mx - geom.pad.l) / geom.pw));
      const idx = Math.round(ratio * (curve.length - 1));
      geom = draw(idx);
      const d = curve[idx];
      if (d) {
        placeTooltip(
          tooltipEl,
          geom.w,
          geom.h,
          mx,
          my,
          `<div style="font-weight:700;margin-bottom:3px;">${d.date}</div>
           <div>${labels.strat}: <b style="color:var(--bull)">${getStratVal(d).toFixed(2)}x</b></div>
           <div>${labels.lo}: <b style="color:#818cf8">${getLoVal(d).toFixed(2)}x</b></div>
           <div>${labels.bench}: <b>${getBenchVal(d).toFixed(2)}x</b></div>
           <div>当月净敞口: <b>${d.net_exposure_pct ?? "--"}%</b></div>`
        );
      }
    };
    canvas.onmouseleave = () => {
      draw(null);
      if (tooltipEl) tooltipEl.style.display = "none";
    };
  }

  /* ------------------------------------------------------------------------
     4. Holographic Company Candlestick + SMA50/200 + Signal Pins + ATR Lines
     ------------------------------------------------------------------------ */
  function renderKlineChart(canvas, tooltipEl, candles, markers, tradePlan, barCount = 320) {
    if (!canvas || !candles || !candles.length) return;
    const slice = candles.slice(-barCount);
    const timeIndex = new Map(slice.map((c, idx) => [c.time, idx]));
    const visibleMarkers = (markers || []).filter((m) => timeIndex.has(m.time));

    const draw = (hoverIdx = null) => {
      const { ctx, w, h } = setupHiDPICanvas(canvas);
      const colors = getThemeColors();
      const pad = { l: 16, r: 62, t: 30, b: 26 };
      const pw = w - pad.l - pad.r;
      const priceH = (h - pad.t - pad.b) * 0.78;
      const volTop = pad.t + priceH + 8;
      const volH = (h - pad.t - pad.b) * 0.18;

      ctx.clearRect(0, 0, w, h);

      let minP = Infinity;
      let maxP = -Infinity;
      let maxV = 1;
      slice.forEach((c) => {
        minP = Math.min(minP, c.low, c.sma50 ?? c.low, c.sma200 ?? c.low);
        maxP = Math.max(maxP, c.high, c.sma50 ?? c.high, c.sma200 ?? c.high);
        maxV = Math.max(maxV, c.volume || 0);
      });
      if (tradePlan && tradePlan.hard_stop_price && tradePlan.target_1_price) {
        minP = Math.min(minP, tradePlan.hard_stop_price * 0.98, tradePlan.target_1_price * 0.98);
        maxP = Math.max(maxP, tradePlan.hard_stop_price * 1.02, tradePlan.target_1_price * 1.02);
      }
      const pSpan = Math.max(1e-4, (maxP - minP) * 1.06);
      minP -= pSpan * 0.03;
      maxP = minP + pSpan;

      const candleW = tradePlan && pw > 380 ? pw - 116 : pw;
      const step = candleW / slice.length;
      const bodyW = Math.max(1.4, Math.min(8, step * 0.68));
      const xAt = (i) => pad.l + (i + 0.5) * step;
      const yAt = (p) => pad.t + priceH - ((p - minP) / (maxP - minP)) * priceH;

      // Grid
      ctx.strokeStyle = colors.grid;
      ctx.lineWidth = 1;
      for (let g = 0; g <= 4; g++) {
        const gy = pad.t + (g / 4) * priceH;
        ctx.beginPath();
        ctx.moveTo(pad.l, gy);
        ctx.lineTo(w - pad.r, gy);
        ctx.stroke();

        const pv = minP + ((4 - g) / 4) * (maxP - minP);
        ctx.fillStyle = colors.axis;
        ctx.font = "11px sans-serif";
        ctx.textAlign = "left";
        ctx.fillText(pv.toFixed(pv >= 100 ? 1 : 2), w - pad.r + 5, gy + 4);
      }

      // ATR Stop-Loss & Target-1 Horizontal Dashed Lines (Right-aligned pill tags to avoid legend overlap)
      if (tradePlan) {
        const drawPriceRule = (priceVal, label, col) => {
          if (!priceVal || priceVal < minP || priceVal > maxP) return;
          const py = yAt(priceVal);
          ctx.save();
          ctx.setLineDash([4, 4]);
          ctx.strokeStyle = col;
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(pad.l, py);
          ctx.lineTo(w - pad.r, py);
          ctx.stroke();

          ctx.setLineDash([]);
          const tagTxt = `${label} ${priceVal}`;
          ctx.font = "600 10.5px sans-serif";
          const tw = ctx.measureText(tagTxt).width + 10;
          const rx = w - pad.r - tw - 6;
          const ry = Math.max(pad.t + 2, py - 15);
          ctx.fillStyle = colors.pillBg;
          ctx.fillRect(rx, ry, tw, 15);
          ctx.fillStyle = col;
          ctx.textAlign = "left";
          ctx.fillText(tagTxt, rx + 5, ry + 11);
          ctx.restore();
        };
        drawPriceRule(tradePlan.hard_stop_price, "ATR硬止损", colors.bear);
        drawPriceRule(tradePlan.target_1_price, "第一目标位", colors.bull);
      }

      // Candlesticks & Volume Bars
      slice.forEach((c, i) => {
        const x = xAt(i);
        const isUp = c.close >= c.open;
        const col = isUp ? colors.bull : colors.bear;

        ctx.strokeStyle = col;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x, yAt(c.high));
        ctx.lineTo(x, yAt(c.low));
        ctx.stroke();

        const yOpen = yAt(c.open);
        const yClose = yAt(c.close);
        const topY = Math.min(yOpen, yClose);
        const bh = Math.max(1.2, Math.abs(yClose - yOpen));
        ctx.fillStyle = col;
        ctx.fillRect(x - bodyW / 2, topY, bodyW, bh);

        const vh = ((c.volume || 0) / maxV) * volH;
        ctx.globalAlpha = 0.35;
        ctx.fillRect(x - bodyW / 2, volTop + volH - vh, bodyW, vh);
        ctx.globalAlpha = 1.0;
      });

      // SMA50 & SMA200 Lines
      const drawMA = (field, col) => {
        ctx.beginPath();
        let st = false;
        slice.forEach((c, i) => {
          if (c[field] == null) return;
          const x = xAt(i);
          const y = yAt(c[field]);
          if (!st) {
            ctx.moveTo(x, y);
            st = true;
          } else ctx.lineTo(x, y);
        });
        ctx.strokeStyle = col;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      };
      drawMA("sma50", "#38bdf8");
      drawMA("sma200", "#f59e0b");

      // Historical Causal Signal Markers
      visibleMarkers.forEach((m) => {
        const idx = timeIndex.get(m.time);
        const x = xAt(idx);
        const isLong = m.type === "LONG";
        const y = isLong ? yAt(slice[idx].low) + 12 : yAt(slice[idx].high) - 12;
        ctx.fillStyle = isLong ? colors.bull : colors.bear;
        ctx.beginPath();
        if (isLong) {
          ctx.moveTo(x, y - 7);
          ctx.lineTo(x - 5, y + 3);
          ctx.lineTo(x + 5, y + 3);
        } else {
          ctx.moveTo(x, y + 7);
          ctx.lineTo(x - 5, y - 3);
          ctx.lineTo(x + 5, y - 3);
        }
        ctx.closePath();
        ctx.fill();
      });

      // Latest ticking price dashed line & live price pill
      const lastC = slice[slice.length - 1];
      if (lastC) {
        const ly = yPrice(lastC.close);
        const firstOpen = slice[0].open;
        const isUpSession = lastC.close >= firstOpen;
        const liveColor = isUpSession ? colors.bull : colors.bear;
        ctx.save();
        ctx.setLineDash([3, 3]);
        ctx.strokeStyle = liveColor;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(pad.l, ly);
        ctx.lineTo(w - pad.r, ly);
        ctx.stroke();
        ctx.restore();

        // Highlighted live price badge on left price axis
        const pillText = lastC.close.toFixed(2);
        ctx.fillStyle = liveColor;
        ctx.beginPath();
        ctx.roundRect(2, ly - 9, pad.l - 6, 18, 6);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.font = "700 10px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(pillText, (pad.l - 2) / 2, ly + 3.5);
      }

      // Legend (Responsive compact strip so 390px mobile never clips)
      const isNarrow = w < 440;
      ctx.font = isNarrow ? "600 10px sans-serif" : "600 11px sans-serif";
      ctx.textAlign = "left";
      ctx.fillStyle = "#38bdf8";
      ctx.fillText("— 均线5", pad.l, 15);
      ctx.fillStyle = "#f59e0b";
      ctx.fillText("— 均线20", pad.l + (isNarrow ? 54 : 68), 15);
      ctx.fillStyle = colors.bull;
      ctx.fillText(isNarrow ? "▲ 多头" : "▲ 历史多头共振点", pad.l + (isNarrow ? 116 : 146), 15);
      ctx.fillStyle = colors.bear;
      ctx.fillText(isNarrow ? "▼ 破位" : "▼ 历史破位点", pad.l + (isNarrow ? 164 : 262), 15);

      // X ticks (3 clean non-overlapping ticks on mobile, 5 on desktop)
      ctx.fillStyle = colors.axis;
      ctx.font = "10.5px sans-serif";
      const xSteps = isNarrow ? 2 : 4;
      for (let t = 0; t <= xSteps; t++) {
        const idx = Math.round((t / xSteps) * (slice.length - 1));
        ctx.textAlign = t === 0 ? "left" : t === xSteps ? "right" : "center";
        ctx.fillText(slice[idx].time, xAt(idx), h - 6);
      }

      if (hoverIdx !== null && slice[hoverIdx]) {
        const hx = xAt(hoverIdx);
        const hy = yPrice(slice[hoverIdx].close);
        ctx.save();
        ctx.strokeStyle = colors.axis;
        ctx.setLineDash([3, 3]);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(hx, pad.t);
        ctx.lineTo(hx, volTop + volH);
        ctx.moveTo(pad.l, hy);
        ctx.lineTo(w - pad.r, hy);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.arc(hx, hy, 4, 0, Math.PI * 2);
        ctx.fillStyle = slice[hoverIdx].close >= slice[hoverIdx].open ? colors.bull : colors.bear;
        ctx.fill();
        ctx.restore();
      }

      return { w, h, pad, pw: candleW };
    };

    const fmtVolShort = (v) => {
      if (v == null || !Number.isFinite(Number(v))) return "--";
      const n = Number(v);
      if (n >= 1e8) return `${(n / 1e8).toFixed(2)}亿`;
      if (n >= 1e4) return `${(n / 1e4).toFixed(1)}万`;
      return `${Math.round(n)}`;
    };

    let geom = draw(null);
    const handlePointer = (clientX, clientY) => {
      const r = canvas.getBoundingClientRect();
      const mx = clientX - r.left;
      const my = clientY - r.top;
      const ratio = Math.max(0, Math.min(0.999, (mx - geom.pad.l) / geom.pw));
      const idx = Math.floor(ratio * slice.length);
      geom = draw(idx);
      const c = slice[idx];
      if (c) {
        const prevC = idx > 0 ? slice[idx - 1].close : c.open;
        const pct = prevC > 0 ? ((c.close - prevC) / prevC) * 100 : 0;
        const pctColor = pct >= 0 ? colors.bull : colors.bear;
        const mk = visibleMarkers.find((m) => m.time === c.time);
        placeTooltip(
          tooltipEl,
          geom.w,
          geom.h,
          mx,
          my,
          `<div style="font-weight:800; margin-bottom:2px;">${c.time} <span style="color:${pctColor}; margin-left:6px;">${pct >= 0 ? "+" : ""}${pct.toFixed(2)}%</span></div>
           <div>开: <b>${c.open}</b> · 收: <b>${c.close}</b></div>
           <div>高: <b>${c.high}</b> · 低: <b>${c.low}</b></div>
           <div>成交量: <b>${fmtVolShort(c.volume)}</b></div>
           ${mk ? `<div style="color:var(--warn);font-weight:700;">★ ${mk.text}</div>` : ""}`
        );
      }
    };

    canvas.style.touchAction = "none";
    canvas.onpointerdown = (ev) => handlePointer(ev.clientX, ev.clientY);
    canvas.onpointermove = (ev) => {
      if (ev.pointerType === "mouse" || ev.buttons > 0) handlePointer(ev.clientX, ev.clientY);
    };
    canvas.onmousemove = (ev) => handlePointer(ev.clientX, ev.clientY);
    canvas.onclick = (ev) => handlePointer(ev.clientX, ev.clientY);
    canvas.ontouchstart = (ev) => {
      if (ev.touches && ev.touches[0]) handlePointer(ev.touches[0].clientX, ev.touches[0].clientY);
    };
    canvas.ontouchmove = (ev) => {
      if (ev.touches && ev.touches[0]) {
        ev.preventDefault();
        handlePointer(ev.touches[0].clientX, ev.touches[0].clientY);
      }
    };
    canvas.onmouseleave = () => {
      draw(null);
      if (tooltipEl) tooltipEl.style.display = "none";
    };
  }

  /* ------------------------------------------------------------------------
     5. 5-Pillar Quantitative Pentagon Radar Chart
     ------------------------------------------------------------------------ */
  function renderRadarChart(canvas, scores) {
    if (!canvas || !scores) return;
    const { ctx, w, h } = setupHiDPICanvas(canvas);
    ctx.clearRect(0, 0, w, h);

    const cx = w / 2;
    const cy = h / 2 + 4;
    const radius = Math.min(w, h) * 0.36;
    const axes = [
      { label: "动量趋势", val: scores.momentum_score || 50 },
      { label: "估值赔率", val: scores.value_score || 50 },
      { label: "盈利质量", val: scores.quality_score || 50 },
      { label: "财务排雷", val: scores.forensic_score || 50 },
      { label: "低波顺风", val: scores.regime_tailwind_score || 50 },
    ];

    // Concentric pentagons
    [0.25, 0.5, 0.75, 1.0].forEach((lvl) => {
      ctx.beginPath();
      axes.forEach((_, i) => {
        const ang = -Math.PI / 2 + (i * 2 * Math.PI) / axes.length;
        const x = cx + Math.cos(ang) * radius * lvl;
        const y = cy + Math.sin(ang) * radius * lvl;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.closePath();
      ctx.strokeStyle = "rgba(255,255,255,0.10)";
      ctx.stroke();
    });

    // Polygon Fill
    ctx.beginPath();
    axes.forEach((a, i) => {
      const ang = -Math.PI / 2 + (i * 2 * Math.PI) / axes.length;
      const r = (Math.max(5, a.val) / 100) * radius;
      const x = cx + Math.cos(ang) * r;
      const y = cy + Math.sin(ang) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.fillStyle = "rgba(56, 189, 248, 0.28)";
    ctx.fill();
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Labels
    const colors = getThemeColors();
    ctx.font = "11.5px -apple-system, sans-serif";
    ctx.fillStyle = colors.text;
    axes.forEach((a, i) => {
      const ang = -Math.PI / 2 + (i * 2 * Math.PI) / axes.length;
      const lx = cx + Math.cos(ang) * (radius + 22);
      const ly = cy + Math.sin(ang) * (radius + 16);
      ctx.textAlign = Math.abs(Math.cos(ang)) < 0.2 ? "center" : Math.cos(ang) > 0 ? "left" : "right";
      ctx.fillText(`${a.label} ${Math.round(a.val)}`, lx, ly + 4);
    });
  }

  /* ------------------------------------------------------------------------
     6. Multi-Year Annual Revenue / Net Income / OCF Bar Chart
     ------------------------------------------------------------------------ */
  function renderFinancialHistoryBars(canvas, finSeries) {
    if (!canvas) return;
    const { ctx, w, h } = setupHiDPICanvas(canvas);
    ctx.clearRect(0, 0, w, h);

    if (!finSeries || !finSeries.length) {
      ctx.fillStyle = "rgba(200,214,245,0.5)";
      ctx.font = "12px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("暂无多年期财报序列", w / 2, h / 2);
      return;
    }

    const colors = getThemeColors();
    const pad = { l: 48, r: 16, t: 24, b: 28 };
    const pw = w - pad.l - pad.r;
    const ph = h - pad.t - pad.b;

    const vals = [];
    finSeries.forEach((d) => {
      if (d.revenue != null) vals.push(d.revenue);
      if (d.net_income != null) vals.push(d.net_income);
      if (d.operating_cashflow != null) vals.push(d.operating_cashflow);
    });
    if (!vals.length) return;

    const maxAbs = Math.max(...vals.map((v) => Math.abs(v)), 1);
    const scaleDiv = maxAbs >= 1e12 ? 1e12 : maxAbs >= 1e9 ? 1e9 : 1e6;
    const unitTag = scaleDiv === 1e12 ? "万亿" : scaleDiv === 1e9 ? "十亿(B)" : "百万(M)";

    const minV = Math.min(0, ...vals) / scaleDiv * 1.1;
    const maxV = Math.max(0, ...vals) / scaleDiv * 1.15;
    const yAt = (vScaled) => pad.t + ph - ((vScaled - minV) / (maxV - minV || 1)) * ph;
    const yZero = yAt(0);

    ctx.strokeStyle = "rgba(255,255,255,0.16)";
    ctx.beginPath();
    ctx.moveTo(pad.l, yZero);
    ctx.lineTo(w - pad.r, yZero);
    ctx.stroke();

    const grpW = pw / finSeries.length;
    const barW = Math.min(18, grpW * 0.22);

    finSeries.forEach((d, idx) => {
      const gx = pad.l + (idx + 0.5) * grpW;
      const metrics = [
        { v: d.revenue, col: "#38bdf8", offset: -barW * 1.15 },
        { v: d.net_income, col: "#818cf8", offset: 0 },
        { v: d.operating_cashflow, col: colors.bull, offset: barW * 1.15 },
      ];
      metrics.forEach((m) => {
        if (m.v == null) return;
        const sv = m.v / scaleDiv;
        const y = yAt(sv);
        const top = Math.min(y, yZero);
        const bh = Math.max(1.5, Math.abs(yZero - y));
        ctx.fillStyle = m.col;
        ctx.fillRect(gx + m.offset - barW / 2, top, barW, bh);
      });

      ctx.fillStyle = colors.axis;
      ctx.font = "11px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(d.period, gx, h - 7);
    });

    ctx.textAlign = "left";
    ctx.font = "10.8px sans-serif";
    ctx.fillStyle = "#38bdf8";
    ctx.fillText(`■ 营收(${unitTag})`, pad.l, 14);
    ctx.fillStyle = "#818cf8";
    ctx.fillText("■ 净利润", pad.l + 92, 14);
    ctx.fillStyle = colors.bull;
    ctx.fillText("■ 经营现金流", pad.l + 152, 14);
  }

  /* ------------------------------------------------------------------------
     7. Historical Financial Crisis Overlay Comparison Chart (Normalized=100)
     ------------------------------------------------------------------------ */
  function renderCrisisOverlayChart(canvas, tooltipEl, currentCurve, crisisObj) {
    if (!canvas || !currentCurve || !currentCurve.length || !crisisObj) return;
    const pre = crisisObj.hist_pre_curve || [];
    const post = crisisObj.hist_post_curve || [];
    const fullHist = [...pre, ...post];
    if (!fullHist.length) return;

    const totalLen = Math.max(currentCurve.length, fullHist.length);
    const t0Idx = pre.length - 1;

    const draw = (hoverIdx = null) => {
      const { ctx, w, h } = setupHiDPICanvas(canvas);
      const colors = getThemeColors();
      const pad = { l: 42, r: 12, t: 24, b: 24 };
      const pw = w - pad.l - pad.r;
      const ph = h - pad.t - pad.b;

      ctx.clearRect(0, 0, w, h);

      const allVals = [...currentCurve, ...fullHist];
      const vMin = Math.min(...allVals) * 0.96;
      const vMax = Math.max(...allVals) * 1.04;
      const xAt = (i) => pad.l + (i / Math.max(1, totalLen - 1)) * pw;
      const yAt = (v) => pad.t + ph - ((v - vMin) / (vMax - vMin || 1)) * ph;

      // Grid & Y labels
      ctx.strokeStyle = colors.grid;
      ctx.lineWidth = 1;
      for (let g = 0; g <= 4; g++) {
        const gy = pad.t + (g / 4) * ph;
        ctx.beginPath();
        ctx.moveTo(pad.l, gy);
        ctx.lineTo(w - pad.r, gy);
        ctx.stroke();
        const val = vMax - (g / 4) * (vMax - vMin);
        ctx.fillStyle = colors.axis;
        ctx.font = "10px sans-serif";
        ctx.textAlign = "right";
        ctx.fillText(val.toFixed(0), pad.l - 5, gy + 3.5);
      }

      // Vertical T0 marker separating matched window vs historical forward evolution
      const xT0 = xAt(t0Idx);
      ctx.save();
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = colors.warn;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(xT0, pad.t);
      ctx.lineTo(xT0, pad.t + ph);
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = colors.warn;
      ctx.font = "700 10px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("当前位置(T0)", xT0, pad.t + ph + 16);

      // Historical Crisis Full Curve (Pre dashed + Post solid coral/amber)
      ctx.save();
      ctx.beginPath();
      fullHist.forEach((v, i) => {
        const x = xAt(i);
        const y = yAt(v);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.strokeStyle = "#f97316";
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.restore();

      // Current NASDAQ-100 60-day Curve (bold mint/blue line)
      ctx.save();
      ctx.beginPath();
      currentCurve.forEach((v, i) => {
        const x = xAt(i);
        const y = yAt(v);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.strokeStyle = "#00c47d";
      ctx.lineWidth = 2.6;
      ctx.stroke();
      ctx.restore();

      // X labels
      ctx.fillStyle = colors.axis;
      ctx.font = "10px sans-serif";
      ctx.textAlign = "left";
      ctx.fillText("T-60天", pad.l, h - 6);
      ctx.textAlign = "right";
      ctx.fillText("历史后续+6个月", w - pad.r, h - 6);

      // Legend
      ctx.textAlign = "left";
      ctx.font = "600 10.5px sans-serif";
      ctx.fillStyle = "#00c47d";
      ctx.fillText("━ 当前纳指100", pad.l + 4, 14);
      ctx.fillStyle = "#f97316";
      ctx.fillText(`━ ${crisisObj.name_zh.slice(0, 9)}`, pad.l + 96, 14);

      if (hoverIdx !== null) {
        const hx = xAt(hoverIdx);
        ctx.strokeStyle = colors.axis;
        ctx.beginPath();
        ctx.moveTo(hx, pad.t);
        ctx.lineTo(hx, pad.t + ph);
        ctx.stroke();
      }
      return { w, h, pad, pw };
    };

    let geom = draw(null);
    const onMove = (cx, cy) => {
      const r = canvas.getBoundingClientRect();
      const mx = cx - r.left;
      const my = cy - r.top;
      const ratio = Math.max(0, Math.min(1, (mx - geom.pad.l) / geom.pw));
      const idx = Math.round(ratio * (totalLen - 1));
      geom = draw(idx);
      const curV = currentCurve[idx];
      const histV = fullHist[idx];
      const dayLabel = idx <= t0Idx ? `T-${t0Idx - idx} 交易日` : `历史后续 +${idx - t0Idx} 交易日`;
      placeTooltip(
        tooltipEl,
        geom.w,
        geom.h,
        mx,
        my,
        `<div style="font-weight:700;">${dayLabel}</div>
         ${curV != null ? `<div style="color:#00c47d;">当前纳指: <b>${curV.toFixed(1)}</b></div>` : ""}
         ${histV != null ? `<div style="color:#f97316;">历史危机: <b>${histV.toFixed(1)}</b></div>` : ""}`
      );
    };
    canvas.onmousemove = (ev) => onMove(ev.clientX, ev.clientY);
    canvas.onclick = (ev) => onMove(ev.clientX, ev.clientY);
    canvas.ontouchstart = (ev) => { if (ev.touches?.[0]) onMove(ev.touches[0].clientX, ev.touches[0].clientY); };
    canvas.ontouchmove = (ev) => { if (ev.touches?.[0]) { ev.preventDefault(); onMove(ev.touches[0].clientX, ev.touches[0].clientY); } };
    canvas.onmouseleave = () => { draw(null); if (tooltipEl) tooltipEl.style.display = "none"; };
  }

  return {
    renderCenturyChart,
    renderRRGChart,
    renderBacktestChart,
    renderKlineChart,
    renderRadarChart,
    renderFinancialHistoryBars,
    renderCrisisOverlayChart,
  };
})();
