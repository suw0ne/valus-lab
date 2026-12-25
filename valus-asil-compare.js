/**
 * VALUS 전국 43,973개 아파트 1:1 겹쳐보기 비교 & 전국 TOP 랭킹 보드
 *
 * 실브라우저 4대 슈퍼앱 벤치마킹 직적용 (`2026-12-12` 실측):
 * 1. 아실(asil.kr): 1:1 중앙축 대칭 스펙 비교표 · 동기화 2라인 실거래가 겹쳐보기 SVG 차트 · 랜덤비교 · 3단 델타 랭킹
 * 2. 토스증권(tossinvest.com): Master-Detail 분할(`요약 접기` 360px 우측 인라인 프리뷰) · `/` 키보드 검색 · 보더리스 카드
 * 3. 네이버페이 부동산(new.land.naver.com): 글로벌 `㎡ ↔ 평` 1클릭 일괄 단위 전환 · 갱신 타임스탬프 배지
 * 4. 호갱노노(hogangnono.com): 17개 시도별 국평(84㎡) 평균 실거래가 수평 막대 벤치마크
 *
 * - 0원 · CSP 'self' · XSS 100% 이스케이프 · 인라인 onclick 0% · 외부 크롤링 0%
 */
(function (global) {
  "use strict";

  var WATCHLIST_KEY = "valus_saved_complexes_v1";
  var rankingsCache = null;
  var searchCache = null;
  var shardCache = Object.create(null);

  function readWatchlist() {
    try {
      var raw = global.localStorage.getItem(WATCHLIST_KEY);
      var arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
  }

  function removeWatchItem(lawdCd, apt, dong) {
    var list = readWatchlist().filter(function (w) {
      return !(w.lawd_cd === lawdCd && w.apt === apt && (!dong || w.dong === dong));
    });
    try { global.localStorage.setItem(WATCHLIST_KEY, JSON.stringify(list)); } catch (e) {}
  }

  function escHtml(v) {
    return String(v == null ? "" : v)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatMan(man) {
    var n = Math.round(Number(man) || 0);
    if (n === 0) return "-";
    var sign = n < 0 ? "-" : "";
    var abs = Math.abs(n);
    var uk = Math.floor(abs / 10000);
    var rem = abs % 10000;
    if (uk > 0 && rem > 0) return sign + uk + "억 " + rem.toLocaleString("ko-KR") + "만";
    if (uk > 0) return sign + uk + "억";
    return sign + rem.toLocaleString("ko-KR") + "만";
  }

  function formatShortUk(man) {
    var n = Number(man) || 0;
    if (n <= 0) return "-";
    if (n >= 10000) return (n / 10000).toFixed(2).replace(/\.00$/, "") + "억";
    return Math.round(n).toLocaleString("ko-KR") + "만";
  }

  function formatArea(sqm, usePyeong) {
    var a = Number(sqm) || 0;
    if (a <= 0) return "-";
    if (usePyeong) return Math.round(a / 3.3058) + "평";
    return a.toFixed(1).replace(/\.0$/, "") + "㎡";
  }

  async function fetchRankings() {
    if (rankingsCache) return rankingsCache;
    var resp = await fetch("./real_trades_kr/nationwide_rankings.json");
    if (!resp.ok) throw new Error("RANKINGS_HTTP_" + resp.status);
    rankingsCache = await resp.json();
    return rankingsCache;
  }

  async function fetchSearchIndex() {
    if (searchCache) return searchCache;
    var resp = await fetch("./real_trades_kr/search_index.json");
    if (!resp.ok) return [];
    var d = await resp.json();
    searchCache = Array.isArray(d.items) ? d.items : [];
    return searchCache;
  }

  async function fetchComplex(lawdCd, aptName, dongName) {
    var code = String(lawdCd || "").trim();
    if (!/^\d{5}$/.test(code)) return null;
    var shard = shardCache[code];
    if (!shard) {
      var resp = await fetch("./real_trades_kr/" + code.slice(0, 2) + "/" + code + ".json");
      if (!resp.ok) return null;
      shard = await resp.json();
      shardCache[code] = shard;
    }
    var list = Array.isArray(shard.apartments) ? shard.apartments : [];
    var hit = list.find(function (a) {
      return a.apt === aptName && (!dongName || a.dong === dongName);
    }) || list.find(function (a) {
      return a.apt === aptName;
    });
    if (!hit) return null;
    return Object.assign({}, hit, { full_name: shard.full_name || "", lawd_cd: code });
  }

  /* 동기화 2라인 실거래가 오버레이 SVG (아실 겹쳐보기 그래프) */
  function buildDualOverlaySvg(cA, cB) {
    function seriesOf(c) {
      if (!c || !Array.isArray(c.trades)) return [];
      var byMonth = Object.create(null);
      c.trades.forEach(function (t) {
        if (t.is_direct || !Number(t.price_man) || !t.date) return;
        var ym = t.date.slice(0, 7);
        if (!byMonth[ym]) byMonth[ym] = [];
        byMonth[ym].push(Number(t.price_man));
      });
      return Object.keys(byMonth).sort().map(function (ym) {
        var arr = byMonth[ym];
        var avg = Math.round(arr.reduce(function (s, v) { return s + v; }, 0) / arr.length);
        return { ym: ym, price: avg };
      });
    }

    var sA = seriesOf(cA);
    var sB = seriesOf(cB);
    var monthSet = Object.create(null);
    sA.forEach(function (p) { monthSet[p.ym] = true; });
    sB.forEach(function (p) { monthSet[p.ym] = true; });
    var months = Object.keys(monthSet).sort();

    if (months.length < 2) {
      return '<div style="padding:28px 12px;text-align:center;font-size:0.82rem;color:#6b7684;">2개월 이상 매매 이력이 있는 단지를 고르면 1년 겹쳐보기 추이 차트가 표시됩니다.</div>';
    }

    var allP = sA.concat(sB).map(function (p) { return p.price; });
    var minP = Math.min.apply(null, allP);
    var maxP = Math.max.apply(null, allP);
    if (minP === maxP) { minP = Math.max(0, minP - 1000); maxP += 1000; }

    var w = 720, h = 210, padL = 58, padR = 20, padT = 18, padB = 28;
    var plotW = w - padL - padR, plotH = h - padT - padB;

    function xOf(ym) {
      var idx = months.indexOf(ym);
      return Number((padL + (months.length === 1 ? plotW / 2 : (idx / (months.length - 1)) * plotW)).toFixed(1));
    }
    function yOf(price) {
      return Number((padT + plotH - ((price - minP) / (maxP - minP)) * plotH).toFixed(1));
    }

    function lineAndDots(series, color, label) {
      if (!series.length) return "";
      var pts = series.map(function (p) { return xOf(p.ym) + "," + yOf(p.price); }).join(" ");
      var dots = series.map(function (p) {
        return '<circle cx="' + xOf(p.ym) + '" cy="' + yOf(p.price) + '" r="3.6" fill="#ffffff" stroke="' + color + '" stroke-width="2.2"><title>' +
          escHtml(label + " · " + p.ym + " 평균 " + formatMan(p.price)) + "</title></circle>";
      }).join("");
      return '<polyline points="' + pts + '" fill="none" stroke="' + color + '" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>' + dots;
    }

    var midP = Math.round((minP + maxP) / 2);
    var firstM = months[0].slice(2);
    var midM = months[Math.floor(months.length / 2)].slice(2);
    var lastM = months[months.length - 1].slice(2);

    return (
      '<svg class="vac-chart-svg" viewBox="0 0 ' + w + " " + h + '" role="img" aria-label="1:1 실거래가 추이 겹쳐보기 그래프">' +
      '<line x1="' + padL + '" y1="' + padT + '" x2="' + (w - padR) + '" y2="' + padT + '" stroke="#e5ebf3" stroke-width="1"/>' +
      '<line x1="' + padL + '" y1="' + (padT + plotH / 2) + '" x2="' + (w - padR) + '" y2="' + (padT + plotH / 2) + '" stroke="#edf1f7" stroke-width="1" stroke-dasharray="3 3"/>' +
      '<line x1="' + padL + '" y1="' + (padT + plotH) + '" x2="' + (w - padR) + '" y2="' + (padT + plotH) + '" stroke="#dbe3ee" stroke-width="1"/>' +
      '<text x="' + (padL - 8) + '" y="' + (padT + 4) + '" text-anchor="end" font-size="11" fill="#6b7684">' + escHtml(formatShortUk(maxP)) + "</text>" +
      '<text x="' + (padL - 8) + '" y="' + (padT + plotH / 2 + 4) + '" text-anchor="end" font-size="11" fill="#6b7684">' + escHtml(formatShortUk(midP)) + "</text>" +
      '<text x="' + (padL - 8) + '" y="' + (padT + plotH + 4) + '" text-anchor="end" font-size="11" fill="#6b7684">' + escHtml(formatShortUk(minP)) + "</text>" +
      '<text x="' + padL + '" y="' + (h - 6) + '" text-anchor="start" font-size="11" fill="#6b7684">' + escHtml(firstM) + "</text>" +
      '<text x="' + (padL + plotW / 2) + '" y="' + (h - 6) + '" text-anchor="middle" font-size="11" fill="#6b7684">' + escHtml(midM) + "</text>" +
      '<text x="' + (w - padR) + '" y="' + (h - 6) + '" text-anchor="end" font-size="11" fill="#6b7684">' + escHtml(lastM) + "</text>" +
      lineAndDots(sA, "#3182f6", cA ? cA.apt : "단지 1") +
      lineAndDots(sB, "#f04452", cB ? cB.apt : "단지 2") +
      "</svg>"
    );
  }

  /* 토스증권 우측 프리뷰용 미니 스파크 SVG */
  function buildMiniChartSvg(trades) {
    var valid = (trades || [])
      .filter(function (t) { return !t.is_direct && Number(t.price_man) > 0 && t.date; })
      .slice(0, 20)
      .sort(function (a, b) { return a.date.localeCompare(b.date); });
    if (valid.length < 2) return '<div style="padding:14px;font-size:0.76rem;color:#6b7684;text-align:center;">최근 매매 추이 데이터 부족</div>';

    var ps = valid.map(function (t) { return Number(t.price_man); });
    var minP = Math.min.apply(null, ps), maxP = Math.max.apply(null, ps);
    if (minP === maxP) { minP -= 500; maxP += 500; }
    var w = 320, h = 104, pL = 10, pR = 10, pT = 12, pB = 14;
    var pts = valid.map(function (t, i) {
      var x = pL + (i / (valid.length - 1)) * (w - pL - pR);
      var y = pT + (h - pT - pB) - ((Number(t.price_man) - minP) / (maxP - minP)) * (h - pT - pB);
      return x.toFixed(1) + "," + y.toFixed(1);
    }).join(" ");
    var isUp = ps[ps.length - 1] >= ps[0];
    var stroke = isUp ? "#f04452" : "#3182f6";
    return (
      '<svg viewBox="0 0 ' + w + " " + h + '" style="width:100%;height:104px;display:block;background:#ffffff;border-radius:10px;" role="img" aria-label="미니 실거래 추이">' +
      '<polyline points="' + pts + '" fill="none" stroke="' + stroke + '" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>' +
      "</svg>"
    );
  }

  async function mount(containerEl) {
    var root = typeof containerEl === "string" ? document.querySelector(containerEl) : containerEl;
    if (!root) return null;

    root.innerHTML = '<div class="vac-root"><div class="vac-card">전국 43,973개 단지 랭킹 및 비교 엔진을 불러오는 중입니다...</div></div>';

    var data;
    try {
      data = await fetchRankings();
    } catch (e) {
      root.innerHTML = '<div class="vac-root"><div class="vac-card">전국 랭킹 데이터를 불러오지 못했습니다.</div></div>';
      return null;
    }

    var state = {
      usePyeong: false,
      rankTab: "newhigh",
      sidoFilter: "ALL",
      rankQuery: "",
      previewOpen: true,
      selectedRankItem: null,
      selectedRankComplex: null,
      compA: null,
      compB: null,
      copiedDiff: false
    };

    var totals = data.totals || {};
    var presets = data.preset_pairs || [];

    root.innerHTML =
      '<div class="vac-root">' +
      '  <section class="vac-card vac-topbar">' +
      '    <div class="vac-title-wrap">' +
      '      <h1>전국 43,973개 아파트 1:1 실거래 비교 · TOP 랭킹</h1>' +
      '      <p>아실 1:1 가격 겹쳐보기 × 토스증권 분할 프리뷰 × 국토부 ' + Number(totals.trades || 0).toLocaleString("ko-KR") + "건 실거래 자체 집계 (`/ 를 눌러 단지 검색`)</p>" +
      "    </div>" +
      '    <div class="vac-top-controls">' +
      '      <button type="button" class="vac-unit-btn" data-vac-act="toggle-unit">단위: ㎡ → 평 전환</button>' +
      '      <span class="vac-ts-pill">실거래 갱신 ' + escHtml(data.updated_at || "-") + "</span>" +
      "    </div>" +
      "  </section>" +
      '  <section class="vac-card" data-vac="compare-sec">' +
      '    <div class="vac-sec-head">' +
      '      <h2 class="vac-sec-title">1. 전국 아파트 1:1 실거래가 겹쳐보기 비교 (아실 스타일)</h2>' +
      "    </div>" +
      '    <div data-vac="watchlist-bar" style="margin-bottom:10px;"></div>' +
      '    <div class="vac-presets" data-vac="presets"></div>' +
      '    <div class="vac-pickers">' +
      '      <div class="vac-picker vac-picker--a">' +
      '        <div class="vac-picker-label vac-picker-label--a"><span>단지 1 (파랑)</span><span data-vac="label-a">선택 대기</span></div>' +
      '        <input type="search" class="vac-input" data-vac="input-a" placeholder="/ 키로 바로 검색 — 예: 은마, 반포자이, 청라" autocomplete="off" />' +
      '        <div class="vac-suggest" data-vac="sug-a" hidden></div>' +
      "      </div>" +
      '      <div class="vac-picker vac-picker--b">' +
      '        <div class="vac-picker-label vac-picker-label--b"><span>단지 2 (코랄)</span><span data-vac="label-b">선택 대기</span></div>' +
      '        <input type="search" class="vac-input" data-vac="input-b" placeholder="비교할 전국 단지명 입력 — 예: 잠실엘스, 해운대" autocomplete="off" />' +
      '        <div class="vac-suggest" data-vac="sug-b" hidden></div>' +
      "      </div>" +
      "    </div>" +
      '    <div class="vac-chart-wrap" data-vac="dual-chart"></div>' +
      '    <div class="vac-sym-table" data-vac="sym-table"></div>' +
      "  </section>" +
      '  <section class="vac-card" data-vac="ranking-sec">' +
      '    <div class="vac-rank-controls">' +
      '      <div class="vac-tabs" role="tablist">' +
      '        <button type="button" class="vac-tab is-active" data-vac-act="rtab" data-val="newhigh">🔥 신고가 TOP</button>' +
      '        <button type="button" class="vac-tab" data-vac-act="rtab" data-val="drop">📉 최고가 대비 하락</button>' +
      '        <button type="button" class="vac-tab" data-vac-act="rtab" data-val="volume">📊 거래량 TOP</button>' +
      '        <button type="button" class="vac-tab" data-vac-act="rtab" data-val="jeonse_ratio">🏠 전세가율 TOP</button>' +
      "      </div>" +
      '      <div class="vac-rank-right-ctrl">' +
      '        <input type="search" class="vac-rank-search" data-vac="rank-search" placeholder="랭킹 단지·구·동 검색" autocomplete="off" />' +
      '        <select class="vac-select" data-vac="sido-filter" aria-label="시도 필터">' +
      '          <option value="ALL">전국 전체</option>' +
      (data.sido_summary || []).map(function (s) {
        return '<option value="' + escHtml(s.sido_cd) + '">' + escHtml(s.sido_name) + "</option>";
      }).join("") +
      "        </select>" +
      '        <button type="button" class="vac-mini-btn" data-vac-act="toggle-preview">요약 접기</button>' +
      "      </div>" +
      "    </div>" +
      '    <div class="vac-master-detail" data-vac="md-wrap">' +
      '      <div class="vac-rank-list" data-vac="rank-list"></div>' +
      '      <aside class="vac-preview-pane" data-vac="preview-pane"></aside>' +
      "    </div>" +
      "  </section>" +
      '  <section class="vac-card">' +
      '    <div class="vac-sec-head"><h2 class="vac-sec-title">3. 전국 17개 시도 국평(84㎡) 평균 실거래가 비교 (클릭 시 해당 시도 랭킹 이동)</h2></div>' +
      '    <div class="vac-sido-bars" data-vac="sido-bars"></div>' +
      '    <p class="vac-disclaimer" style="margin-top:14px;">출처: 국토교통부 실거래가 공개시스템 43,973개 전 단지 1년 공식 실거래 자체 집계(해제·직거래 제외) · 일반 참고용 정보이며 특정 매물·단지 매수 추천이 아닙니다.</p>' +
      "  </section>" +
      "</div>";

    var wrapEl = root.querySelector(".vac-root");
    var watchBarEl = wrapEl.querySelector('[data-vac="watchlist-bar"]');
    var presetsEl = wrapEl.querySelector('[data-vac="presets"]');

    function renderWatchlistBar() {
      var wl = readWatchlist();
      if (!wl.length) {
        watchBarEl.innerHTML = "";
        return;
      }
      watchBarEl.innerHTML =
        '<div style="padding:10px 12px;border-radius:11px;background:#eef4ff;display:flex;flex-wrap:wrap;align-items:center;gap:6px;">' +
        '<span style="font-size:0.76rem;font-weight:800;color:#1b64da;margin-right:4px;">★ 내 관심 단지 (' + wl.length + ')</span>' +
        wl.slice(0, 8).map(function (w, i) {
          return (
            '<span style="display:inline-flex;align-items:center;gap:4px;background:#ffffff;border:1px solid rgba(49,130,246,0.22);border-radius:999px;padding:3px 9px;font-size:0.75rem;font-weight:700;">' +
            escHtml(w.apt) +
            ' <button type="button" data-vac-act="wl-a" data-idx="' + i + '" style="border:0;background:#eef4ff;color:#1b64da;border-radius:5px;padding:1px 5px;font-size:0.69rem;font-weight:800;cursor:pointer;">A</button>' +
            ' <button type="button" data-vac-act="wl-b" data-idx="' + i + '" style="border:0;background:#ffeeef;color:#d92d3a;border-radius:5px;padding:1px 5px;font-size:0.69rem;font-weight:800;cursor:pointer;">B</button>' +
            ' <button type="button" data-vac-act="wl-del" data-idx="' + i + '" style="border:0;background:transparent;color:#6b7684;font-size:0.72rem;cursor:pointer;" aria-label="관심 삭제">✕</button>' +
            "</span>"
          );
        }).join("") +
        "</div>";
    }
    var dualChartEl = wrapEl.querySelector('[data-vac="dual-chart"]');
    var symTableEl = wrapEl.querySelector('[data-vac="sym-table"]');
    var rankListEl = wrapEl.querySelector('[data-vac="rank-list"]');
    var previewEl = wrapEl.querySelector('[data-vac="preview-pane"]');
    var mdWrapEl = wrapEl.querySelector('[data-vac="md-wrap"]');
    var sidoBarsEl = wrapEl.querySelector('[data-vac="sido-bars"]');

    presetsEl.innerHTML =
      presets.map(function (p, i) {
        return '<button type="button" class="vac-preset-btn" data-vac-act="preset" data-idx="' + i + '">' + escHtml(p.label) + "</button>";
      }).join("") +
      '<button type="button" class="vac-preset-btn vac-preset-btn--rand" data-vac-act="random-pair">🎲 인기 단지 랜덤 비교</button>';

    function renderSidoBars() {
      var list = (data.sido_summary || []).slice().sort(function (a, b) { return Number(b.avg_84_man) - Number(a.avg_84_man); });
      var maxV = Math.max.apply(null, list.map(function (x) { return Number(x.avg_84_man) || 1; }));
      sidoBarsEl.innerHTML = list.map(function (s) {
        var shortNm = String(s.sido_name || "")
          .replace("특별자치시", "").replace("특별자치도", "").replace("특별시", "").replace("광역시", "")
          .replace("충청북도", "충북").replace("충청남도", "충남").replace("전라남도", "전남")
          .replace("경상북도", "경북").replace("경상남도", "경남").replace("경기도", "경기");
        var pct = Math.max(6, Math.round((Number(s.avg_84_man) / maxV) * 100));
        var isOn = state.sidoFilter === s.sido_cd;
        return (
          '<button type="button" class="vac-sbar-row' + (isOn ? " is-active" : "") + '" data-vac-act="pick-sido-bar" data-sido="' + escHtml(s.sido_cd) + '">' +
          "<span>" + escHtml(shortNm) + "</span>" +
          '<div class="vac-sbar-track"><div class="vac-sbar-fill" style="width:' + pct + '%"></div></div>' +
          '<span style="text-align:right;color:#1b64da;">' + escHtml(formatShortUk(s.avg_84_man)) + "</span>" +
          "</button>"
        );
      }).join("");
    }

    function renderComparison() {
      var a = state.compA, b = state.compB;
      var lA = wrapEl.querySelector('[data-vac="label-a"]');
      var lB = wrapEl.querySelector('[data-vac="label-b"]');
      if (lA) lA.textContent = a ? (a.full_name + " " + a.dong) : "선택 대기";
      if (lB) lB.textContent = b ? (b.full_name + " " + b.dong) : "선택 대기";

      dualChartEl.innerHTML =
        '<div class="vac-chart-legend">' +
        '  <div class="vac-leg-items">' +
        '    <span><i class="vac-leg-dot" style="background:#3182f6"></i>' + escHtml(a ? a.apt : "단지 1") + "</span>" +
        '    <span><i class="vac-leg-dot" style="background:#f04452"></i>' + escHtml(b ? b.apt : "단지 2") + "</span>" +
        "  </div>" +
        '  <span style="font-size:0.74rem;color:#6b7684;">최근 1년 월평균 실거래가 (직거래 제외)</span>' +
        "</div>" +
        buildDualOverlaySvg(a, b);

      if (!a || !b) {
        symTableEl.innerHTML = '<div style="padding:18px;text-align:center;font-size:0.82rem;color:#6b7684;">위에서 두 단지를 선택하면 중앙축 대칭 비교표가 표시됩니다.</div>';
        return;
      }

      var ltA = a.latest_trade || {}, ltB = b.latest_trade || {};
      var ljA = a.latest_jeonse || {}, ljB = b.latest_jeonse || {};
      var pA = Number(ltA.price_man || 0), pB = Number(ltB.price_man || 0);
      var jA = Number(ljA.deposit_man || 0), jB = Number(ljB.deposit_man || 0);
      var gapA = pA > 0 && jA > 0 ? pA - jA : 0;
      var gapB = pB > 0 && jB > 0 ? pB - jB : 0;

      var rows = [
        { mid: "최근 실거래가", va: formatMan(pA), vb: formatMan(pB), win: pA > pB ? "a" : (pB > pA ? "b" : "") },
        { mid: "최근 거래면적", va: formatArea(ltA.area, state.usePyeong) + " · " + (ltA.floor || "-") + "층", vb: formatArea(ltB.area, state.usePyeong) + " · " + (ltB.floor || "-") + "층", win: "" },
        { mid: "1년 최고가", va: formatMan(a.max_price_man), vb: formatMan(b.max_price_man), win: Number(a.max_price_man) > Number(b.max_price_man) ? "a" : "b" },
        { mid: "최고가 대비", va: a.drawdown_from_high_pct != null ? a.drawdown_from_high_pct + "%" : "-", vb: b.drawdown_from_high_pct != null ? b.drawdown_from_high_pct + "%" : "-", win: "" },
        { mid: "최근 전세가", va: formatMan(jA), vb: formatMan(jB), win: jA > jB ? "a" : (jB > jA ? "b" : "") },
        { mid: "전세가율", va: a.jeonse_ratio_pct != null ? a.jeonse_ratio_pct + "%" : "-", vb: b.jeonse_ratio_pct != null ? b.jeonse_ratio_pct + "%" : "-", win: "" },
        { mid: "매매·전세 갭", va: gapA > 0 ? formatMan(gapA) : "-", vb: gapB > 0 ? formatMan(gapB) : "-", win: "" },
        { mid: "1년 매매량", va: Number(a.trade_count || 0) + "건", vb: Number(b.trade_count || 0) + "건", win: Number(a.trade_count) > Number(b.trade_count) ? "a" : "b" },
        { mid: "준공연도", va: a.build_year ? a.build_year + "년" : "-", vb: b.build_year ? b.build_year + "년" : "-", win: Number(a.build_year) > Number(b.build_year) ? "a" : "b" }
      ];

      var priceDiff = pA - pB;
      var absDiff = Math.abs(priceDiff);
      var higherName = priceDiff >= 0 ? a.apt : b.apt;
      var lowerName = priceDiff >= 0 ? b.apt : a.apt;
      var higherPrice = Math.max(pA, pB);
      var diffHeadline = (pA > 0 && pB > 0)
        ? (absDiff === 0
          ? (a.apt + "와 " + b.apt + " 최근 실거래가가 동일해요 (" + formatMan(pA) + ")")
          : (higherName + "이(가) " + lowerName + "보다 " + formatMan(absDiff) + " 더 높아요"))
        : "두 단지의 실거래 스펙을 중앙축으로 비교해 보세요";
      var gapNote = (gapA > 0 && gapB > 0)
        ? ("전세 끼고 매수 갭: " + a.apt + " " + formatMan(gapA) + " vs " + b.apt + " " + formatMan(gapB) + " (격차 " + formatMan(Math.abs(gapA - gapB)) + ")")
        : ("1년 매매 거래량: " + a.apt + " " + Number(a.trade_count || 0) + "건 vs " + b.apt + " " + Number(b.trade_count || 0) + "건");
      var tradeupHref = "./tradeup-vs-rent.html?mode=tradeup&price=" + encodeURIComponent(String(higherPrice || 90000)) + "&apt=" + encodeURIComponent(higherName);

      symTableEl.innerHTML =
        '<div class="vac-diff-banner">' +
        '  <div class="vac-diff-copy">' +
        '    <div class="vac-diff-main">⚖️ ' + escHtml(diffHeadline) + "</div>" +
        '    <div class="vac-diff-sub">' + escHtml(gapNote) + "</div>" +
        "  </div>" +
        '  <div class="vac-diff-acts">' +
        '    <button type="button" class="vac-diff-btn" data-vac-act="swap-ab">⇄ A↔B 바꾸기</button>' +
        '    <button type="button" class="vac-diff-btn" data-vac-act="copy-diff">' + (state.copiedDiff ? "✓ 복사됨!" : "📋 비교 3줄 복사") + "</button>" +
        '    <a class="vac-diff-btn vac-diff-btn--primary" href="' + tradeupHref + '">🔄 갈아타기 계산 →</a>' +
        "  </div>" +
        "</div>" +
        '<div class="vac-sym-row vac-sym-row--head">' +
        '  <div class="vac-sym-a is-win">' + escHtml(a.apt) + "</div>" +
        '  <div class="vac-sym-mid">비교 항목</div>' +
        '  <div class="vac-sym-b is-win">' + escHtml(b.apt) + "</div>" +
        "</div>" +
        rows.map(function (r) {
          return (
            '<div class="vac-sym-row">' +
            '  <div class="vac-sym-a' + (r.win === "a" ? " is-win" : "") + '">' + escHtml(r.va) + "</div>" +
            '  <div class="vac-sym-mid">' + escHtml(r.mid) + "</div>" +
            '  <div class="vac-sym-b' + (r.win === "b" ? " is-win" : "") + '">' + escHtml(r.vb) + "</div>" +
            "</div>"
          );
        }).join("");
    }

    function getCurrentRankList() {
      var arr = (data.rankings && data.rankings[state.rankTab]) || [];
      if (state.sidoFilter !== "ALL") {
        arr = arr.filter(function (x) { return x.sido_cd === state.sidoFilter; });
      }
      var rq = (state.rankQuery || "").trim().toLowerCase();
      if (rq) {
        arr = arr.filter(function (x) {
          var hay = (String(x.apt || "") + " " + String(x.sigungu_name || "") + " " + String(x.dong || "")).toLowerCase();
          return hay.indexOf(rq) !== -1;
        });
      }
      return arr.slice(0, 40);
    }

    function renderPreviewPane() {
      mdWrapEl.classList.toggle("is-collapsed", !state.previewOpen);
      previewEl.hidden = !state.previewOpen;
      if (!state.previewOpen) return;
      var it = state.selectedRankItem;
      if (!it) {
        previewEl.innerHTML = '<div style="padding:20px;text-align:center;font-size:0.82rem;color:#6b7684;">왼쪽 랭킹에서 단지를 클릭하면 여기에서 바로 추이 차트와 실거래 5건을 볼 수 있어요.</div>';
        return;
      }
      var comp = state.selectedRankComplex;
      var trades = (comp && Array.isArray(comp.trades)) ? comp.trades.slice(0, 5) : [];
      previewEl.innerHTML =
        '<h3 class="vac-prev-title">' + escHtml(it.apt) + "</h3>" +
        '<p class="vac-prev-sub">' + escHtml(it.sido_name + " " + it.sigungu_name + " " + it.dong) + (it.build_year ? " · " + escHtml(it.build_year) + "년" : "") + "</p>" +
        buildMiniChartSvg(comp ? comp.trades : []) +
        '<div class="vac-prev-actions">' +
        '  <button type="button" class="vac-mini-btn vac-mini-btn--a" data-vac-act="set-comp-a">단지 1(파랑)</button>' +
        '  <button type="button" class="vac-mini-btn vac-mini-btn--b" data-vac-act="set-comp-b">단지 2(코랄)</button>' +
        '  <a class="vac-mini-btn" style="text-decoration:none;text-align:center;" href="./index.html?mapLawd=' + encodeURIComponent(it.lawd_cd || "") + "&mapApt=" + encodeURIComponent(it.apt || "") + "&mapDong=" + encodeURIComponent(it.dong || "") + '">🗺️ 지도</a>' +
        "</div>" +
        '<div class="vac-prev-trades">' +
        (trades.length
          ? trades.map(function (t) {
            return '<div class="vac-prev-trow"><span>' + escHtml(t.date) + " · " + escHtml(formatArea(t.area, state.usePyeong)) + " · " + escHtml(t.floor || "-") + '층</span><strong style="color:#1b64da;">' + escHtml(formatMan(t.price_man)) + "</strong></div>";
          }).join("")
          : '<div class="vac-prev-trow"><span>실거래 상세 불러오는 중...</span></div>') +
        "</div>";
    }

    async function selectRankItem(item) {
      state.selectedRankItem = item;
      state.selectedRankComplex = null;
      renderRankList();
      renderPreviewPane();
      if (item) {
        state.selectedRankComplex = await fetchComplex(item.lawd_cd, item.apt, item.dong);
        renderPreviewPane();
      }
    }

    function renderRankList() {
      var list = getCurrentRankList();
      if (!list.length) {
        rankListEl.innerHTML = '<div style="padding:24px;text-align:center;color:#6b7684;font-size:0.84rem;">선택한 시도의 해당 랭킹 데이터가 없습니다.</div>';
        return;
      }
      rankListEl.innerHTML = list.map(function (it, idx) {
        var isSel = state.selectedRankItem && state.selectedRankItem.lawd_cd === it.lawd_cd && state.selectedRankItem.apt === it.apt && state.selectedRankItem.dong === it.dong;
        var deltaHtml = "";
        if (state.rankTab === "drop") {
          deltaHtml = '<div class="vac-rank-delta vac-down">최고 ' + escHtml(formatMan(it.same_area_peak_man)) + " 대비 " + escHtml(it.same_area_drop_pct) + "% (" + escHtml(formatMan(it.same_area_drop_man)) + ")</div>";
        } else if (state.rankTab === "newhigh") {
          deltaHtml = '<div class="vac-rank-delta vac-up">신고가 · 1년 ' + Number(it.trade_count) + "건</div>";
        } else if (state.rankTab === "volume") {
          deltaHtml = '<div class="vac-rank-delta vac-up">1년 매매 ' + Number(it.trade_count).toLocaleString("ko-KR") + "건</div>";
        } else {
          deltaHtml = '<div class="vac-rank-delta vac-good">전세가율 ' + escHtml(it.jeonse_ratio_pct) + "% · 전세 " + escHtml(formatMan(it.latest_jeonse_man)) + "</div>";
        }
        return (
          '<button type="button" class="vac-rank-row' + (isSel ? " is-selected" : "") + '" data-vac-act="pick-rank" data-idx="' + idx + '">' +
          '  <span class="vac-rank-no">' + (idx + 1) + "</span>" +
          '  <div>' +
          '    <div class="vac-rank-apt">' + escHtml(it.apt) + "</div>" +
          '    <div class="vac-rank-loc">' + escHtml(it.sigungu_name + " " + it.dong) + " · " + escHtml(formatArea(it.latest_area, state.usePyeong)) + " · " + escHtml(it.latest_date) + "</div>" +
          "  </div>" +
          '  <div class="vac-rank-right">' +
          '    <div class="vac-rank-price">' + escHtml(formatMan(it.latest_price_man)) + "</div>" +
          deltaHtml +
          "  </div>" +
          "</button>"
        );
      }).join("");
    }

    async function loadPair(pairA, pairB) {
      var res = await Promise.all([
        fetchComplex(pairA[0], pairA[1], pairA[2]),
        fetchComplex(pairB[0], pairB[1], pairB[2])
      ]);
      state.compA = res[0];
      state.compB = res[1];
      var inA = wrapEl.querySelector('[data-vac="input-a"]');
      var inB = wrapEl.querySelector('[data-vac="input-b"]');
      if (inA && state.compA) inA.value = state.compA.apt;
      if (inB && state.compB) inB.value = state.compB.apt;
      renderComparison();
    }

    function bindAutocomplete(slot) {
      var inp = wrapEl.querySelector('[data-vac="input-' + slot + '"]');
      var sug = wrapEl.querySelector('[data-vac="sug-' + slot + '"]');
      var timer = null;
      inp.addEventListener("input", function () {
        var q = inp.value.trim().toLowerCase();
        clearTimeout(timer);
        if (q.length < 2) { sug.setAttribute("hidden", ""); return; }
        timer = setTimeout(async function () {
          var rows = await fetchSearchIndex();
          var qCompact = q.replace(/\s+/g, "");
          var terms = q.split(/\s+/).filter(Boolean);
          var scored = [];
          for (var i = 0; i < rows.length; i++) {
            var r = rows[i];
            var nLow = String(r[0] || "").toLowerCase();
            var nComp = nLow.replace(/\s+/g, "");
            var hay = nLow + " " + nComp + " " + String(r[1] || "").toLowerCase() + " " + String(r[3] || "").toLowerCase();
            var ok = (qCompact.length >= 2 && nComp.indexOf(qCompact) !== -1) || terms.every(function (t) { return hay.indexOf(t) !== -1; });
            if (ok) {
              var sc = 200;
              if (nComp === qCompact) sc = 10000;
              else if (nComp.indexOf(qCompact) === 0) sc = 3000;
              else if (nComp.indexOf(qCompact) !== -1) sc = 1000;
              scored.push({ row: r, score: sc, price: Number(r[4] || 0) });
            }
          }
          scored.sort(function (a, b) {
            if (b.score !== a.score) return b.score - a.score;
            return b.price - a.price;
          });
          var hits = scored.slice(0, 20).map(function (x) { return x.row; });
          if (!hits.length) {
            sug.innerHTML = '<div style="padding:10px 12px;font-size:0.8rem;color:#6b7684;">일치하는 단지가 없습니다.</div>';
            sug.removeAttribute("hidden");
            return;
          }
          sug.innerHTML = hits.map(function (r) {
            return (
              '<button type="button" class="vac-sug-item" data-vac-act="pick-comp" data-slot="' + slot + '" ' +
              'data-lawd="' + escHtml(r[2]) + '" data-apt="' + escHtml(r[0]) + '" data-dong="' + escHtml(r[1]) + '">' +
              "<span><strong>" + escHtml(r[0]) + "</strong> · " + escHtml(r[3] + " " + r[1]) + "</span>" +
              '<span class="vac-num" style="color:#1b64da;font-weight:700;">' + escHtml(Number(r[4]) > 0 ? formatMan(r[4]) : "실거래") + "</span>" +
              "</button>"
            );
          }).join("");
          sug.removeAttribute("hidden");
        }, 120);
      });
    }

    bindAutocomplete("a");
    bindAutocomplete("b");

    // 토스증권 `/` 키보드 검색 단축키
    document.addEventListener("keydown", function (ev) {
      if (ev.key === "/" && !/INPUT|TEXTAREA|SELECT/i.test((document.activeElement && document.activeElement.tagName) || "")) {
        ev.preventDefault();
        var inA = wrapEl.querySelector('[data-vac="input-a"]');
        if (inA) { inA.focus(); inA.select(); }
      }
    });

    wrapEl.addEventListener("click", async function (ev) {
      var btn = ev.target.closest("[data-vac-act]");
      if (!btn) return;
      var act = btn.getAttribute("data-vac-act");
      if (act === "toggle-unit") {
        state.usePyeong = !state.usePyeong;
        btn.classList.toggle("is-py", state.usePyeong);
        btn.textContent = state.usePyeong ? "단위: 평 표시 중 (㎡ 전환)" : "단위: ㎡ → 평 전환";
        renderComparison();
        renderRankList();
        renderPreviewPane();
      } else if (act === "wl-a" || act === "wl-b") {
        var wlItem = readWatchlist()[Number(btn.getAttribute("data-idx"))];
        if (wlItem) {
          var wlComp = await fetchComplex(wlItem.lawd_cd, wlItem.apt, wlItem.dong);
          if (wlComp) {
            if (act === "wl-a") {
              state.compA = wlComp;
              var ia2 = wrapEl.querySelector('[data-vac="input-a"]');
              if (ia2) ia2.value = wlComp.apt;
            } else {
              state.compB = wlComp;
              var ib2 = wrapEl.querySelector('[data-vac="input-b"]');
              if (ib2) ib2.value = wlComp.apt;
            }
            renderComparison();
          }
        }
      } else if (act === "wl-del") {
        var delItem = readWatchlist()[Number(btn.getAttribute("data-idx"))];
        if (delItem) {
          removeWatchItem(delItem.lawd_cd, delItem.apt, delItem.dong);
          renderWatchlistBar();
        }
      } else if (act === "preset") {
        var p = presets[Number(btn.getAttribute("data-idx"))];
        if (p) loadPair(p.a, p.b);
      } else if (act === "random-pair") {
        var pool = (data.rankings && data.rankings.volume) || [];
        if (pool.length >= 2) {
          var i1 = Math.floor(Math.random() * Math.min(40, pool.length));
          var i2 = (i1 + 1 + Math.floor(Math.random() * (Math.min(40, pool.length) - 1))) % Math.min(40, pool.length);
          loadPair([pool[i1].lawd_cd, pool[i1].apt, pool[i1].dong], [pool[i2].lawd_cd, pool[i2].apt, pool[i2].dong]);
        }
      } else if (act === "pick-comp") {
        var slot = btn.getAttribute("data-slot");
        var comp = await fetchComplex(btn.getAttribute("data-lawd"), btn.getAttribute("data-apt"), btn.getAttribute("data-dong"));
        var sugEl = wrapEl.querySelector('[data-vac="sug-' + slot + '"]');
        var inpEl = wrapEl.querySelector('[data-vac="input-' + slot + '"]');
        if (sugEl) sugEl.setAttribute("hidden", "");
        if (inpEl && comp) inpEl.value = comp.apt;
        if (slot === "a") state.compA = comp; else state.compB = comp;
        renderComparison();
      } else if (act === "rtab") {
        state.rankTab = btn.getAttribute("data-val") || "newhigh";
        wrapEl.querySelectorAll('[data-vac-act="rtab"]').forEach(function (b) {
          b.classList.toggle("is-active", b.getAttribute("data-val") === state.rankTab);
        });
        var first = getCurrentRankList()[0] || null;
        selectRankItem(first);
      } else if (act === "toggle-preview") {
        state.previewOpen = !state.previewOpen;
        btn.textContent = state.previewOpen ? "요약 접기" : "요약 펼치기";
        renderPreviewPane();
      } else if (act === "pick-rank") {
        var item = getCurrentRankList()[Number(btn.getAttribute("data-idx"))];
        if (item) selectRankItem(item);
      } else if (act === "set-comp-a" && state.selectedRankComplex) {
        state.compA = state.selectedRankComplex;
        var ia = wrapEl.querySelector('[data-vac="input-a"]');
        if (ia) ia.value = state.compA.apt;
        renderComparison();
        wrapEl.querySelector('[data-vac="compare-sec"]').scrollIntoView({ behavior: "smooth", block: "start" });
      } else if (act === "swap-ab" && state.compA && state.compB) {
        var tmp = state.compA;
        state.compA = state.compB;
        state.compB = tmp;
        var swA = wrapEl.querySelector('[data-vac="input-a"]');
        var swB = wrapEl.querySelector('[data-vac="input-b"]');
        if (swA) swA.value = state.compA.apt;
        if (swB) swB.value = state.compB.apt;
        renderComparison();
      } else if (act === "copy-diff" && state.compA && state.compB) {
        var ca = state.compA, cb = state.compB;
        var pa = Number((ca.latest_trade && ca.latest_trade.price_man) || 0);
        var pb = Number((cb.latest_trade && cb.latest_trade.price_man) || 0);
        var ja = Number((ca.latest_jeonse && ca.latest_jeonse.deposit_man) || 0);
        var jb = Number((cb.latest_jeonse && cb.latest_jeonse.deposit_man) || 0);
        var txtDiff = "[VALUS 1:1 실거래 비교 · " + ca.apt + " vs " + cb.apt + "]\n" +
          "• 최근 실거래: " + ca.apt + " " + formatMan(pa) + " vs " + cb.apt + " " + formatMan(pb) + " (차이 " + formatMan(Math.abs(pa - pb)) + ")\n" +
          "• 최근 전세/전세가율: " + formatMan(ja) + "(" + (ca.jeonse_ratio_pct || "-") + "%) vs " + formatMan(jb) + "(" + (cb.jeonse_ratio_pct || "-") + "%)\n" +
          "• 1년 매매량: " + Number(ca.trade_count || 0) + "건 vs " + Number(cb.trade_count || 0) + "건";
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(txtDiff).catch(function () {});
        }
        state.copiedDiff = true;
        renderComparison();
        setTimeout(function () { state.copiedDiff = false; renderComparison(); }, 1800);
      } else if (act === "pick-sido-bar") {
        var scd = btn.getAttribute("data-sido") || "ALL";
        state.sidoFilter = (state.sidoFilter === scd) ? "ALL" : scd;
        var selSido = wrapEl.querySelector('[data-vac="sido-filter"]');
        if (selSido) selSido.value = state.sidoFilter;
        renderSidoBars();
        selectRankItem(getCurrentRankList()[0] || null);
        wrapEl.querySelector('[data-vac="ranking-sec"]').scrollIntoView({ behavior: "smooth", block: "start" });
      } else if (act === "set-comp-b" && state.selectedRankComplex) {
        state.compB = state.selectedRankComplex;
        var ib = wrapEl.querySelector('[data-vac="input-b"]');
        if (ib) ib.value = state.compB.apt;
        renderComparison();
        wrapEl.querySelector('[data-vac="compare-sec"]').scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });

    wrapEl.querySelector('[data-vac="sido-filter"]').addEventListener("change", function (ev) {
      state.sidoFilter = ev.target.value || "ALL";
      renderSidoBars();
      selectRankItem(getCurrentRankList()[0] || null);
    });

    var rankSearchEl = wrapEl.querySelector('[data-vac="rank-search"]');
    if (rankSearchEl) {
      rankSearchEl.addEventListener("input", function () {
        state.rankQuery = rankSearchEl.value || "";
        selectRankItem(getCurrentRankList()[0] || null);
      });
    }

    renderWatchlistBar();
    renderSidoBars();
    // URL 딥링크(?lawdA=...&aptA=...&dongA=...) 자동 비교 프리로드
    var loadedFromQuery = false;
    try {
      var sp = new URLSearchParams(global.location.search || "");
      var lA = sp.get("lawdA"), aA = sp.get("aptA"), dA = sp.get("dongA") || "";
      var lB = sp.get("lawdB"), aB = sp.get("aptB"), dB = sp.get("dongB") || "";
      if (lA && aA) {
        var pairB = (lB && aB) ? [lB, aB, dB] : (presets[0] ? presets[0].b : ["11710", "잠실엘스", "잠실동"]);
        await loadPair([lA, aA, dA], pairB);
        loadedFromQuery = true;
      }
    } catch (e) { /* ignore invalid query */ }
    if (!loadedFromQuery && presets.length) {
      await loadPair(presets[0].a, presets[0].b);
    }
    var initialRank = getCurrentRankList()[0] || null;
    if (initialRank) await selectRankItem(initialRank);
    return state;
  }

  global.ValusAsilCompare = { mount: mount };

  if (typeof document !== "undefined") {
    var autoMount = function () {
      var el = document.getElementById("valus-asil-compare-mount");
      if (el && !el.getAttribute("data-vac-mounted")) {
        el.setAttribute("data-vac-mounted", "1");
        mount(el);
      }
    };
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", autoMount);
    } else {
      autoMount();
    }
  }
})(window);
