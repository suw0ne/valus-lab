/**
 * VALUS LAB 시그니처 엔진: 내 지갑(현금·연봉·기존대출)으로 살 수 있는 전국 43,973개 아파트 역탐색기
 *
 * 고유 컨셉:
 * - 기존 앱(호갱노노·아실·네이버)은 '집에서 출발해 가격만 보여준다'.
 * - VALUS LAB은 '내 지갑(현금·연봉·순자산·기존대출)에서 출발해 2026 스트레스 DSR 3단계와 취득세·복비를 역산하고,
 *   전국 43,973개 아파트 중 실제로 살 수 있는 단지와 매달 남는 생활비까지 1초 만에 판정한다'.
 *
 * - 0원 · 100% 브라우저 로컬 연산 (개인정보 서버 전송 0바이트) · CSP 'self' · XSS 이스케이프 100%
 */
(function (global) {
  "use strict";

  var PORTFOLIO_STORAGE_KEY = "valus_networth_portfolio_v1";
  var WATCHLIST_STORAGE_KEY = "valus_saved_complexes_v1";
  var searchCache = null;
  var indexCache = null;

  function readWatchlist() {
    try {
      var raw = global.localStorage.getItem(WATCHLIST_STORAGE_KEY);
      var arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
  }

  function isWatched(lawdCd, apt, dong) {
    return readWatchlist().some(function (w) {
      return w.lawd_cd === lawdCd && w.apt === apt && (!dong || w.dong === dong);
    });
  }

  function toggleWatchlist(item) {
    var list = readWatchlist();
    var idx = list.findIndex(function (w) {
      return w.lawd_cd === item.lawd_cd && w.apt === item.apt && (!item.dong || w.dong === item.dong);
    });
    if (idx >= 0) {
      list.splice(idx, 1);
    } else {
      list.unshift({
        lawd_cd: item.lawd_cd,
        apt: item.apt,
        dong: item.dong || "",
        sigungu_name: item.sigungu_name || "",
        price_man: Number(item.price_man || 0),
        saved_at: new Date().toISOString().slice(0, 10)
      });
      if (list.length > 30) list = list.slice(0, 30);
    }
    try { global.localStorage.setItem(WATCHLIST_STORAGE_KEY, JSON.stringify(list)); } catch (e) {}
    return idx < 0;
  }

  var PRESETS = [
    { label: "신혼 · 현금 1.5억 / 연봉 9천 (경기)", cash: 15000, income: 9000, debt: 2000, sido: "41" },
    { label: "수도권 첫집 · 현금 2.5억 / 연봉 1.1억 (서울)", cash: 25000, income: 11000, debt: 0, sido: "11" },
    { label: "갈아타기 · 현금 5억 / 연봉 1.5억 (서울)", cash: 50000, income: 15000, debt: 3000, sido: "11" },
    { label: "부산 광역시 · 현금 2억 / 연봉 1억", cash: 20000, income: 10000, debt: 0, sido: "26" },
    { label: "대구 광역시 · 현금 1.5억 / 연봉 8천", cash: 15000, income: 8000, debt: 1000, sido: "27" },
    { label: "대전·충청 · 현금 1.5억 / 연봉 8.5천", cash: 15000, income: 8500, debt: 0, sido: "30" }
  ];

  var RATE_CHIPS = [
    { rate: 2.4, lbl: "2.4% 정책(신생아·디딤돌)" },
    { rate: 3.6, lbl: "3.6% 금리인하" },
    { rate: 4.2, lbl: "4.2% 현재 시중" },
    { rate: 5.2, lbl: "5.2% 금리상승" }
  ];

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
    if (n === 0) return "0원";
    var sign = n < 0 ? "-" : "";
    var abs = Math.abs(n);
    var uk = Math.floor(abs / 10000);
    var rem = abs % 10000;
    if (uk > 0 && rem > 0) return sign + uk + "억 " + rem.toLocaleString("ko-KR") + "만";
    if (uk > 0) return sign + uk + "억";
    return sign + rem.toLocaleString("ko-KR") + "만";
  }

  /* 2026 지방세법 1주택(85㎡ 이하) 취득세 + 복비 + 등기/이사 매몰비용 정밀 계산(만원) */
  function calcClosingCostMan(priceMan) {
    var p = Math.max(0, Number(priceMan) || 0);
    var uk = p / 10000;
    var acqRate = 0.011;
    if (uk > 9) {
      acqRate = 0.033;
    } else if (uk > 6) {
      acqRate = (((uk * 2) / 3 - 3) / 100) * 1.1;
    }
    var brokerRate = 0.0044;
    if (uk >= 15) brokerRate = 0.0077;
    else if (uk >= 12) brokerRate = 0.0066;
    else if (uk >= 9) brokerRate = 0.0055;
    var acqTax = Math.round(p * acqRate);
    var broker = Math.round(p * brokerRate);
    var misc = 350; // 등기·채권할인·이사·입주청소 기본 추산
    return { acqTax: acqTax, broker: broker, misc: misc, total: acqTax + broker + misc };
  }

  /* 원리금균등 월 상환액 (만원) */
  function calcMonthlyPmt(loanMan, annualRatePct, years) {
    var principal = Math.max(0, Number(loanMan) || 0);
    if (principal <= 0) return 0;
    var r = (Number(annualRatePct) / 100) / 12;
    var n = (Number(years) || 30) * 12;
    if (r <= 0) return principal / n;
    var f = Math.pow(1 + r, n);
    return (principal * r * f) / (f - 1);
  }

  /* 월 상환 여력 -> 최대 주담대 원금 역산 (만원) */
  function maxLoanFromMonthly(monthlyCapMan, annualRatePct, years) {
    var cap = Math.max(0, Number(monthlyCapMan) || 0);
    if (cap <= 0) return 0;
    var r = (Number(annualRatePct) / 100) / 12;
    var n = (Number(years) || 30) * 12;
    if (r <= 0) return cap * n;
    var f = Math.pow(1 + r, n);
    return (cap * (f - 1)) / (r * f);
  }

  /* 세전 연봉 -> 대략 월 세후 실수령액(만원) */
  function estMonthlyNetMan(annualGrossMan) {
    var g = Math.max(0, Number(annualGrossMan) || 0);
    var effRate = g <= 5000 ? 0.87 : (g <= 9000 ? 0.83 : (g <= 14000 ? 0.79 : 0.75));
    return Math.round((g * effRate) / 12);
  }

  /* 현금 + 최대 대출 + LTV 70% + 부대비용을 동시에 만족하는 최대 매매가 이진 탐색(만원) */
  function solveMaxHousePrice(cashMan, maxLoanMan, ltvCap) {
    var lo = 0, hi = Math.max(cashMan + maxLoanMan, 5000);
    for (var i = 0; i < 24; i++) {
      var mid = (lo + hi) / 2;
      var closing = calcClosingCostMan(mid).total;
      var netCash = cashMan - closing;
      var neededLoan = Math.max(0, mid - netCash);
      var ltvAllowed = mid * ltvCap;
      if (netCash >= 0 && neededLoan <= maxLoanMan && neededLoan <= ltvAllowed) {
        lo = mid;
      } else {
        hi = mid;
      }
    }
    return Math.floor(lo / 500) * 500;
  }

  function computeBudgets(cashMan, incomeMan, existingDebtMan, ratePct) {
    var monthlyNet = estMonthlyNetMan(incomeMan);
    // 기존 신용/마통/할부 대출 연간 원리금 추산 (DSR 5년 분할 기준 약 연 23%)
    var existingAnnualPmt = existingDebtMan * 0.23;
    var dsrAnnualCap = Math.max(0, incomeMan * 0.40 - existingAnnualPmt);
    // 2026 스트레스 DSR 3단계 (+1.5%p 가산금리 적용)
    var stressRate = ratePct + 1.5;
    var maxLoanDsr = Math.floor(maxLoanFromMonthly(dsrAnnualCap / 12, stressRate, 30));

    var safeLoan = Math.min(maxLoanDsr, Math.floor(maxLoanFromMonthly(Math.max(0, monthlyNet * 0.28 - existingAnnualPmt / 12), ratePct, 30)));
    var fitLoan = Math.min(maxLoanDsr, Math.floor(maxLoanFromMonthly(Math.max(0, monthlyNet * 0.36 - existingAnnualPmt / 12), ratePct, 30)));

    var safePrice = solveMaxHousePrice(cashMan, safeLoan, 0.70);
    var fitPrice = solveMaxHousePrice(cashMan, fitLoan, 0.70);
    var maxPrice = solveMaxHousePrice(cashMan, maxLoanDsr, 0.70);

    return {
      monthlyNet: monthlyNet,
      existingMonthlyPmt: Math.round(existingAnnualPmt / 12),
      maxLoanDsr: maxLoanDsr,
      safe: { price: safePrice, loan: Math.min(safeLoan, Math.max(0, safePrice - (cashMan - calcClosingCostMan(safePrice).total))) },
      fit: { price: fitPrice, loan: Math.min(fitLoan, Math.max(0, fitPrice - (cashMan - calcClosingCostMan(fitPrice).total))) },
      max: { price: maxPrice, loan: Math.min(maxLoanDsr, Math.max(0, maxPrice - (cashMan - calcClosingCostMan(maxPrice).total))) }
    };
  }

  async function loadData() {
    if (!indexCache) {
      var ir = await fetch("./real_trades_kr/index.json");
      if (ir.ok) indexCache = await ir.json();
    }
    if (!searchCache) {
      var sr = await fetch("./real_trades_kr/search_index.json");
      if (sr.ok) {
        var sd = await sr.json();
        searchCache = Array.isArray(sd.items) ? sd.items : [];
      }
    }
    return { index: indexCache, items: searchCache || [] };
  }

  async function mount(containerEl) {
    var root = typeof containerEl === "string" ? document.querySelector(containerEl) : containerEl;
    if (!root) return null;

    root.innerHTML = '<div class="vbf-root"><div class="vbf-card">전국 43,973개 아파트 실거래 DB와 2026 DSR 역탐색 엔진을 불러오는 중입니다...</div></div>';

    var data;
    try {
      data = await loadData();
    } catch (e) {
      root.innerHTML = '<div class="vbf-root"><div class="vbf-card">전국 실거래 데이터를 불러오지 못했습니다.</div></div>';
      return null;
    }

    var state = {
      cashMan: 25000,
      incomeMan: 11000,
      existingDebtMan: 0,
      ratePct: 4.2,
      sidoCd: "11",
      lawdFilter: "ALL",
      activeTier: "fit",
      query: "",
      sortBy: "price_desc",
      pageSize: 30,
      selectedApt: null,
      copiedBrief: false
    };

    var sidos = (data.index && data.index.sidos) || [];

    root.innerHTML =
      '<div class="vbf-root">' +
      '  <section class="vbf-card">' +
      '    <div class="vbf-head">' +
      '      <div>' +
      '        <span class="vbf-pill">VALUS 시그니처 · 내 지갑에서 출발하는 부동산 역탐색</span>' +
      '        <h1 class="vbf-title">내 돈으로 지금 살 수 있는 전국 아파트는 어디일까?</h1>' +
      '        <p class="vbf-sub">현금·연봉·기존대출만 넣으면 2026 스트레스 DSR 3단계와 취득세·복비를 역산해 전국 43,973개 아파트 중 실제로 살 수 있는 단지와 매달 남는 생활비를 1초 만에 판정합니다.</p>' +
      "      </div>" +
      '      <button type="button" class="vbf-sync-btn" data-vbf-act="sync-portfolio">💼 내 순자산 포트폴리오에서 불러오기</button>' +
      "    </div>" +
      '    <div class="vbf-inputs">' +
      '      <div class="vbf-field"><label class="vbf-label">가용 순현금 (만원)</label><input type="number" class="vbf-input" data-vbf="cash" value="25000" step="1000" min="0" /></div>' +
      '      <div class="vbf-field"><label class="vbf-label">세전 연봉 합산 (만원)</label><input type="number" class="vbf-input" data-vbf="income" value="11000" step="500" min="1000" /></div>' +
      '      <div class="vbf-field"><label class="vbf-label">기존 신용·마통 대출 (만원)</label><input type="number" class="vbf-input" data-vbf="debt" value="0" step="500" min="0" /></div>' +
      '      <div class="vbf-field"><label class="vbf-label">희망 지역 (시도)</label><select class="vbf-select" data-vbf="sido">' +
      '        <option value="ALL">전국 전체 (252개 시군구)</option>' +
      sidos.map(function (s) {
        return '<option value="' + escHtml(s.sido_cd) + '"' + (s.sido_cd === "11" ? " selected" : "") + ">" + escHtml(s.sido_name) + "</option>";
      }).join("") +
      "      </select></div>" +
      "    </div>" +
      '    <div class="vbf-rate-bar">' +
      '      <div class="vbf-rate-left">' +
      '        <span class="vbf-rate-lbl">주담대 금리 시나리오</span>' +
      '        <span class="vbf-rate-val" data-vbf="rate-echo">연 4.2%</span>' +
      '        <input type="range" class="vbf-rate-slider" data-vbf="rate" min="2.0" max="6.5" step="0.1" value="4.2" aria-label="주담대 금리 시나리오 조절" />' +
      '      </div>' +
      '      <div class="vbf-rate-chips" data-vbf="rate-chips"></div>' +
      '    </div>' +
      '    <div class="vbf-quick-presets" data-vbf="presets"></div>' +
      '    <div class="vbf-tiers" data-vbf="tiers"></div>' +
      "  </section>" +
      '  <section class="vbf-card">' +
      '    <div class="vbf-sec-head">' +
      '      <h2 class="vbf-sec-title" data-vbf="match-title">내 예산 진입 가능 아파트</h2>' +
      '      <span style="font-size:0.78rem;font-weight:700;color:#6b7684;" data-vbf="match-sub"></span>' +
      "    </div>" +
      '    <div class="vbf-filter-bar">' +
      '      <input type="search" class="vbf-search-inp" data-vbf="query" placeholder="단지명·동네 빠른 검색 (예: 래미안, 잠실, 해운대, 수성...)" autocomplete="off" />' +
      '      <div class="vbf-sort-grp">' +
      '        <button type="button" class="vbf-sort-btn is-on" data-vbf-act="sort" data-val="price_desc">상급지순</button>' +
      '        <button type="button" class="vbf-sort-btn" data-vbf-act="sort" data-val="price_asc">생활비 여유순</button>' +
      '      </div>' +
      '    </div>' +
      '    <div class="vbf-gu-chips" data-vbf="gu-chips"></div>' +
      '    <div class="vbf-split">' +
      '      <div>' +
      '        <div class="vbf-list" data-vbf="match-list"></div>' +
      '        <button type="button" class="vbf-more-btn" data-vbf-act="load-more" hidden>매칭 단지 더 보기</button>' +
      "      </div>" +
      '      <aside class="vbf-verdict" data-vbf="verdict-card"></aside>' +
      "    </div>" +
      '    <p class="vbf-disclaimer">※ 2026 스트레스 DSR 3단계(+1.5%p) · LTV 70% · 1주택 85㎡ 이하 취득세/복비 일반 산식 기반 참고용 역탐색 결과이며, 실제 대출 한도·세금은 개인 신용·규제지역·생애최초 여부에 따라 다릅니다. 특정 매물·단지 매수 추천이 아닙니다.</p>' +
      "  </section>" +
      "</div>";

    var wrapEl = root.querySelector(".vbf-root");
    var rateEchoEl = wrapEl.querySelector('[data-vbf="rate-echo"]');
    var rateChipsEl = wrapEl.querySelector('[data-vbf="rate-chips"]');
    var presetsEl = wrapEl.querySelector('[data-vbf="presets"]');
    var tiersEl = wrapEl.querySelector('[data-vbf="tiers"]');
    var guChipsEl = wrapEl.querySelector('[data-vbf="gu-chips"]');
    var matchTitleEl = wrapEl.querySelector('[data-vbf="match-title"]');
    var matchSubEl = wrapEl.querySelector('[data-vbf="match-sub"]');
    var matchListEl = wrapEl.querySelector('[data-vbf="match-list"]');
    var moreBtn = wrapEl.querySelector('[data-vbf-act="load-more"]');
    var verdictEl = wrapEl.querySelector('[data-vbf="verdict-card"]');

    presetsEl.innerHTML = PRESETS.map(function (p, i) {
      return '<button type="button" class="vbf-qbtn" data-vbf-act="preset" data-idx="' + i + '">' + escHtml(p.label) + "</button>";
    }).join("");

    function getMatchingComplexes(budgets) {
      var capPrice = budgets[state.activeTier].price;
      var floorPrice = Math.max(10000, Math.round(capPrice * 0.55));
      var q = (state.query || "").trim().toLowerCase();
      var out = [];
      var items = data.items || [];
      for (var i = 0; i < items.length; i++) {
        var r = items[i];
        var ptype = r[5] || "apt";
        if (ptype !== "apt") continue;
        var price = Number(r[4] || 0);
        if (price <= 0 || price > capPrice || price < floorPrice) continue;
        var lawd = String(r[2] || "");
        if (state.sidoCd !== "ALL" && lawd.slice(0, 2) !== state.sidoCd) continue;
        if (state.lawdFilter !== "ALL" && lawd !== state.lawdFilter) continue;
        if (q) {
          var qComp = q.replace(/\s+/g, "");
          var hay = (String(r[0] || "") + " " + String(r[1] || "") + " " + String(r[3] || "")).toLowerCase();
          var hayComp = hay.replace(/\s+/g, "");
          if (hay.indexOf(q) === -1 && hayComp.indexOf(qComp) === -1) continue;
        }
        out.push({
          apt: r[0],
          dong: r[1],
          lawd_cd: lawd,
          sigungu_name: r[3],
          price_man: price
        });
      }
      if (state.sortBy === "price_asc") {
        out.sort(function (a, b) { return a.price_man - b.price_man; });
      } else {
        out.sort(function (a, b) { return b.price_man - a.price_man; });
      }
      return out;
    }

    function renderVerdict(item, budgets) {
      if (!item) {
        verdictEl.innerHTML = '<div style="padding:22px 12px;text-align:center;font-size:0.82rem;color:#6b7684;">왼쪽에서 단지를 클릭하면 이 집을 살 때 매달 남는 생활비와 필요 현금을 1초 만에 계산해 드려요.</div>';
        return;
      }
      var closing = calcClosingCostMan(item.price_man);
      var usableCash = Math.max(0, state.cashMan - closing.total);
      var neededLoan = Math.max(0, item.price_man - usableCash);
      var monthlyPmt = Math.round(calcMonthlyPmt(neededLoan, state.ratePct, 30));
      var totalMonthlyDebt = monthlyPmt + budgets.existingMonthlyPmt;
      var burdenPct = budgets.monthlyNet > 0 ? ((totalMonthlyDebt / budgets.monthlyNet) * 100).toFixed(1) : "0.0";
      var leftCash = budgets.monthlyNet - totalMonthlyDebt;

      var tierBadge = item.price_man <= budgets.safe.price
        ? '<span class="vbf-badge vbf-badge--safe">여유 안전권</span>'
        : (item.price_man <= budgets.fit.price
          ? '<span class="vbf-badge vbf-badge--fit">현실 적정권</span>'
          : '<span class="vbf-badge vbf-badge--max">영끌 도전권</span>');

      verdictEl.innerHTML =
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;">' +
        '  <span style="font-size:0.75rem;font-weight:800;color:#4e5968;">내 지갑 1초 판정 리포트</span>' +
        tierBadge +
        "</div>" +
        '<h3 class="vbf-verdict-apt">' + escHtml(item.apt) + "</h3>" +
        '<p class="vbf-verdict-sub">' + escHtml(item.sigungu_name + " " + item.dong) + " · 최근 국토부 실거래 " + escHtml(formatMan(item.price_man)) + "</p>" +
        '<div class="vbf-vgrid">' +
        '  <div class="vbf-vrow"><span>필요 주담대 (30년 · ' + state.ratePct + '%)</span><strong>' + escHtml(formatMan(neededLoan)) + "</strong></div>" +
        '  <div class="vbf-vrow"><span>매몰 부대비용 (취득세·복비·이사)</span><strong style="color:#d92d3a;">' + escHtml(formatMan(closing.total)) + "</strong></div>" +
        '  <div class="vbf-vrow"><span>세부: 취득세 ' + escHtml(formatMan(closing.acqTax)) + " · 복비 " + escHtml(formatMan(closing.broker)) + '</span><span>등기/이사 350만</span></div>' +
        '  <div class="vbf-vrow"><span>월 주담대 원리금</span><strong style="color:#1b64da;">월 ' + escHtml(formatMan(monthlyPmt)) + "</strong></div>" +
        '  <div class="vbf-vrow"><span>월 실수령 대비 총 원리금 부담</span><strong>' + burdenPct + "%</strong></div>" +
        '  <div class="vbf-vrow vbf-vrow--highlight"><span>집 사고 매달 남는 생활비</span><strong>월 ' + escHtml(formatMan(leftCash)) + "</strong></div>" +
        "</div>" +
        '<div style="display:flex;gap:6px;margin-top:10px;flex-wrap:wrap;">' +
        '  <button type="button" data-vbf-act="toggle-watch" style="width:100%;border:1px solid rgba(49,130,246,0.3);background:' + (isWatched(item.lawd_cd, item.apt, item.dong) ? "#191f28;color:#ffffff" : "#ffffff;color:#1b64da") + ';font-size:0.8rem;font-weight:800;padding:9px;border-radius:9px;cursor:pointer;font-family:inherit;">' + (isWatched(item.lawd_cd, item.apt, item.dong) ? "★ 내 관심 단지에 저장됨 (클릭 시 해제)" : "☆ 내 관심 단지에 담기 (비교·추적)") + "</button>" +
        '  <button type="button" class="vbf-copy-btn" data-vbf-act="copy-verdict">' + (state.copiedBrief ? "✓ 판정 3줄 요약 복사 완료!" : "📋 이 단지 내 지갑 판정 3줄 복사") + "</button>" +
        '  <a href="./index.html?mapLawd=' + encodeURIComponent(item.lawd_cd) + "&mapApt=" + encodeURIComponent(item.apt) + "&mapDong=" + encodeURIComponent(item.dong) + '" style="flex:1;text-align:center;text-decoration:none;font-size:0.78rem;font-weight:800;padding:8px;border-radius:9px;background:#191f28;color:#ffffff;">🗺️ 지도 보기</a>' +
        '  <a href="./nationwide-trades.html?lawd=' + encodeURIComponent(item.lawd_cd) + "&apt=" + encodeURIComponent(item.apt) + "&dong=" + encodeURIComponent(item.dong) + '" style="flex:1;text-align:center;text-decoration:none;font-size:0.78rem;font-weight:700;padding:8px;border-radius:9px;background:#ffffff;border:1px solid rgba(15,23,42,0.14);color:#191f28;">실거래 추이</a>' +
        '  <a href="./compare-rankings.html?lawdA=' + encodeURIComponent(item.lawd_cd) + "&aptA=" + encodeURIComponent(item.apt) + "&dongA=" + encodeURIComponent(item.dong) + '" style="flex:1;text-align:center;text-decoration:none;font-size:0.78rem;font-weight:700;padding:8px;border-radius:9px;background:#eef4ff;color:#1b64da;">1:1 비교</a>' +
        "</div>" +
        '<div class="vbf-bridge-3">' +
        '  <a class="vbf-bridge-tile" href="./policy-loan-fit.html">🏦 정책대출<span>신생아·디딤돌</span></a>' +
        '  <a class="vbf-bridge-tile" href="./moving-cost-checklist.html">🚚 부대비용<span>취득·이사·수리</span></a>' +
        '  <a class="vbf-bridge-tile" href="./debt-diet-planner.html">✂️ DSR 회복<span>마통·신용 정리</span></a>' +
        "</div>";
    }

    function renderAll() {
      var budgets = computeBudgets(state.cashMan, state.incomeMan, state.existingDebtMan, state.ratePct);
      if (rateEchoEl) rateEchoEl.textContent = "연 " + state.ratePct.toFixed(1) + "%";
      if (rateChipsEl) {
        rateChipsEl.innerHTML = RATE_CHIPS.map(function (rc) {
          var on = Math.abs(state.ratePct - rc.rate) < 0.05;
          return '<button type="button" class="vbf-rchip' + (on ? " is-on" : "") + '" data-vbf-act="rate-chip" data-val="' + rc.rate + '">' + escHtml(rc.lbl) + "</button>";
        }).join("");
      }
      wrapEl.querySelectorAll('[data-vbf-act="sort"]').forEach(function (sb) {
        sb.classList.toggle("is-on", sb.getAttribute("data-val") === state.sortBy);
      });

      tiersEl.innerHTML =
        '<button type="button" class="vbf-tier vbf-tier--safe' + (state.activeTier === "safe" ? " is-active" : "") + '" data-vbf-act="tier" data-val="safe">' +
        '  <div class="vbf-tier-tag">🟢 여유 안전권 (월급 28% 이내)</div>' +
        '  <div class="vbf-tier-price">' + escHtml(formatMan(budgets.safe.price)) + "</div>" +
        '  <div class="vbf-tier-meta">예상 대출 ' + escHtml(formatMan(budgets.safe.loan)) + " · 월 원리금 " + escHtml(formatMan(calcMonthlyPmt(budgets.safe.loan, state.ratePct, 30))) + "</div>" +
        "</button>" +
        '<button type="button" class="vbf-tier vbf-tier--fit' + (state.activeTier === "fit" ? " is-active" : "") + '" data-vbf-act="tier" data-val="fit">' +
        '  <div class="vbf-tier-tag">🔵 현실 적정권 (월급 36% 이내)</div>' +
        '  <div class="vbf-tier-price">' + escHtml(formatMan(budgets.fit.price)) + "</div>" +
        '  <div class="vbf-tier-meta">예상 대출 ' + escHtml(formatMan(budgets.fit.loan)) + " · 월 원리금 " + escHtml(formatMan(calcMonthlyPmt(budgets.fit.loan, state.ratePct, 30))) + "</div>" +
        "</button>" +
        '<button type="button" class="vbf-tier vbf-tier--max' + (state.activeTier === "max" ? " is-active" : "") + '" data-vbf-act="tier" data-val="max">' +
        '  <div class="vbf-tier-tag">🔴 영끌 상한선 (DSR 40% 풀한도)</div>' +
        '  <div class="vbf-tier-price">' + escHtml(formatMan(budgets.max.price)) + "</div>" +
        '  <div class="vbf-tier-meta">최대 대출 ' + escHtml(formatMan(budgets.max.loan)) + " · 월 원리금 " + escHtml(formatMan(calcMonthlyPmt(budgets.max.loan, state.ratePct, 30))) + "</div>" +
        "</button>";

      // 진입 가능 시군구 칩 계산
      var districts = (data.index && data.index.districts) || [];
      var capPrice = budgets[state.activeTier].price;
      var guPool = districts.filter(function (d) {
        if (state.sidoCd !== "ALL" && d.sido_cd !== state.sidoCd) return false;
        return Number(d.complex_count || 0) > 0 && (Number(d.avg_84_man || 0) === 0 || Number(d.avg_84_man) <= capPrice * 1.15);
      }).sort(function (a, b) { return Number(b.avg_84_man || 0) - Number(a.avg_84_man || 0); });

      guChipsEl.innerHTML =
        '<button type="button" class="vbf-gu-chip' + (state.lawdFilter === "ALL" ? " is-active" : "") + '" data-vbf-act="gu" data-val="ALL">전체 시군구</button>' +
        guPool.slice(0, 18).map(function (d) {
          var avgStr = Number(d.avg_84_man) > 0 ? " · 84㎡ " + formatMan(d.avg_84_man) : "";
          return '<button type="button" class="vbf-gu-chip' + (state.lawdFilter === d.lawd_cd ? " is-active" : "") + '" data-vbf-act="gu" data-val="' + escHtml(d.lawd_cd) + '">' + escHtml(d.sigungu_name) + escHtml(avgStr) + "</button>";
        }).join("");

      var matches = getMatchingComplexes(budgets);
      var tierName = state.activeTier === "safe" ? "여유 안전권" : (state.activeTier === "fit" ? "현실 적정권" : "영끌 상한선");
      matchTitleEl.textContent = tierName + " (" + formatMan(capPrice) + " 이하) 실거래 단지 " + matches.length.toLocaleString("ko-KR") + "곳";
      matchSubEl.textContent = "추정 월 실수령 " + formatMan(budgets.monthlyNet) + " · DSR 최대대출 " + formatMan(budgets.maxLoanDsr);

      if (!matches.length) {
        matchListEl.innerHTML = '<div style="padding:28px;text-align:center;background:#f6f8fa;border-radius:12px;font-size:0.84rem;color:#6b7684;">현재 조건에 맞는 단지가 없습니다. 희망 지역을 [전국 전체]로 넓히거나 상단 티어를 바꿔 보세요.</div>';
        moreBtn.hidden = true;
        renderVerdict(null, budgets);
        return;
      }

      if (!state.selectedApt || !matches.some(function (m) { return m.lawd_cd === state.selectedApt.lawd_cd && m.apt === state.selectedApt.apt; })) {
        state.selectedApt = matches[0];
      }

      var shown = matches.slice(0, state.pageSize);
      matchListEl.innerHTML = shown.map(function (m, idx) {
        var isSel = state.selectedApt && state.selectedApt.lawd_cd === m.lawd_cd && state.selectedApt.apt === m.apt && state.selectedApt.dong === m.dong;
        var cl = calcClosingCostMan(m.price_man).total;
        var loan = Math.max(0, m.price_man - Math.max(0, state.cashMan - cl));
        var pmt = Math.round(calcMonthlyPmt(loan, state.ratePct, 30));
        var badge = m.price_man <= budgets.safe.price
          ? '<span class="vbf-badge vbf-badge--safe">여유</span>'
          : (m.price_man <= budgets.fit.price ? '<span class="vbf-badge vbf-badge--fit">적정</span>' : '<span class="vbf-badge vbf-badge--max">영끌</span>');
        return (
          '<button type="button" class="vbf-row' + (isSel ? " is-selected" : "") + '" data-vbf-act="pick-apt" data-idx="' + idx + '">' +
          '  <div>' +
          '    <div class="vbf-row-apt">' + escHtml(m.apt) + " " + badge + "</div>" +
          '    <div class="vbf-row-loc">' + escHtml(m.sigungu_name + " " + m.dong) + "</div>" +
          "  </div>" +
          '  <div class="vbf-row-right">' +
          '    <div class="vbf-row-price">' + escHtml(formatMan(m.price_man)) + "</div>" +
          '    <div class="vbf-row-monthly">예상 월 ' + escHtml(formatMan(pmt)) + "</div>" +
          "  </div>" +
          "</button>"
        );
      }).join("");

      moreBtn.hidden = matches.length <= shown.length;
      if (!moreBtn.hidden) {
        moreBtn.textContent = "매칭 단지 더 보기 (" + shown.length + " / " + matches.length.toLocaleString("ko-KR") + "곳)";
      }
      renderVerdict(state.selectedApt, budgets);
    }

    function syncInputsFromState() {
      wrapEl.querySelector('[data-vbf="cash"]').value = String(state.cashMan);
      wrapEl.querySelector('[data-vbf="income"]').value = String(state.incomeMan);
      wrapEl.querySelector('[data-vbf="debt"]').value = String(state.existingDebtMan);
      wrapEl.querySelector('[data-vbf="sido"]').value = state.sidoCd;
    }

    wrapEl.addEventListener("input", function (ev) {
      if (ev.target.matches('[data-vbf="cash"]')) { state.cashMan = Math.max(0, Number(ev.target.value) || 0); state.pageSize = 30; renderAll(); }
      else if (ev.target.matches('[data-vbf="income"]')) { state.incomeMan = Math.max(0, Number(ev.target.value) || 0); state.pageSize = 30; renderAll(); }
      else if (ev.target.matches('[data-vbf="debt"]')) { state.existingDebtMan = Math.max(0, Number(ev.target.value) || 0); state.pageSize = 30; renderAll(); }
      else if (ev.target.matches('[data-vbf="rate"]')) { state.ratePct = Math.max(2.0, Math.min(6.5, Number(ev.target.value) || 4.2)); state.pageSize = 30; renderAll(); }
      else if (ev.target.matches('[data-vbf="query"]')) { state.query = ev.target.value || ""; state.pageSize = 30; renderAll(); }
    });

    wrapEl.addEventListener("change", function (ev) {
      if (ev.target.matches('[data-vbf="sido"]')) {
        state.sidoCd = ev.target.value || "ALL";
        state.lawdFilter = "ALL";
        state.pageSize = 30;
        renderAll();
      }
    });

    wrapEl.addEventListener("click", function (ev) {
      var btn = ev.target.closest("[data-vbf-act]");
      if (!btn) return;
      var act = btn.getAttribute("data-vbf-act");
      if (act === "preset") {
        var p = PRESETS[Number(btn.getAttribute("data-idx"))];
        if (!p) return;
        state.cashMan = p.cash;
        state.incomeMan = p.income;
        state.existingDebtMan = p.debt;
        state.sidoCd = p.sido;
        state.lawdFilter = "ALL";
        state.pageSize = 30;
        syncInputsFromState();
        renderAll();
      } else if (act === "rate-chip") {
        state.ratePct = Number(btn.getAttribute("data-val")) || 4.2;
        var rs = wrapEl.querySelector('[data-vbf="rate"]');
        if (rs) rs.value = String(state.ratePct);
        state.pageSize = 30;
        renderAll();
      } else if (act === "sort") {
        state.sortBy = btn.getAttribute("data-val") || "price_desc";
        state.pageSize = 30;
        renderAll();
      } else if (act === "copy-verdict" && state.selectedApt) {
        var bCopy = computeBudgets(state.cashMan, state.incomeMan, state.existingDebtMan, state.ratePct);
        var clCopy = calcClosingCostMan(state.selectedApt.price_man);
        var loanCopy = Math.max(0, state.selectedApt.price_man - Math.max(0, state.cashMan - clCopy.total));
        var pmtCopy = Math.round(calcMonthlyPmt(loanCopy, state.ratePct, 30));
        var leftCopy = bCopy.monthlyNet - (pmtCopy + bCopy.existingMonthlyPmt);
        var txt = "[VALUS 내 지갑 1초 판정 · " + state.selectedApt.apt + "]\n" +
          "• 실거래 " + formatMan(state.selectedApt.price_man) + " (" + state.selectedApt.sigungu_name + " " + state.selectedApt.dong + ") · 부대비용 " + formatMan(clCopy.total) + "\n" +
          "• 필요 주담대 " + formatMan(loanCopy) + " (연 " + state.ratePct.toFixed(1) + "% · 월 원리금 " + formatMan(pmtCopy) + ")\n" +
          "• 집 사고 매달 남는 생활비: 월 " + formatMan(leftCopy);
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(txt).catch(function () {});
        }
        state.copiedBrief = true;
        renderVerdict(state.selectedApt, bCopy);
        setTimeout(function () { state.copiedBrief = false; renderVerdict(state.selectedApt, bCopy); }, 1800);
      } else if (act === "tier") {
        state.activeTier = btn.getAttribute("data-val") || "fit";
        state.pageSize = 30;
        renderAll();
      } else if (act === "gu") {
        state.lawdFilter = btn.getAttribute("data-val") || "ALL";
        state.pageSize = 30;
        renderAll();
      } else if (act === "load-more") {
        state.pageSize += 40;
        renderAll();
      } else if (act === "pick-apt") {
        var budgets = computeBudgets(state.cashMan, state.incomeMan, state.existingDebtMan, state.ratePct);
        var matches = getMatchingComplexes(budgets);
        state.selectedApt = matches[Number(btn.getAttribute("data-idx"))] || null;
        renderAll();
      } else if (act === "toggle-watch" && state.selectedApt) {
        toggleWatchlist(state.selectedApt);
        renderAll();
      } else if (act === "sync-portfolio") {
        try {
          var raw = global.localStorage.getItem(PORTFOLIO_STORAGE_KEY);
          var arr = raw ? JSON.parse(raw) : [];
          if (!Array.isArray(arr) || !arr.length) {
            btn.textContent = "포트폴리오 비어있음 (먼저 자산 등록)";
            return;
          }
          var gross = 0, debt = 0;
          arr.forEach(function (it) {
            var v = Math.round(Number(it.value_man) || 0);
            if (it.cat === "debt") debt += v;
            else gross += v;
          });
          var netCash = Math.max(0, gross - debt);
          state.cashMan = netCash;
          syncInputsFromState();
          renderAll();
          btn.textContent = "💼 순자산 " + formatMan(netCash) + " 연동됨";
        } catch (e) {
          btn.textContent = "연동 실패 (로컬 저장소 확인)";
        }
      }
    });

    renderAll();
    return state;
  }

  global.ValusBudgetFinder = { mount: mount };

  if (typeof document !== "undefined") {
    var autoMount = function () {
      var el = document.getElementById("valus-budget-finder-mount");
      if (el && !el.getAttribute("data-vbf-mounted")) {
        el.setAttribute("data-vbf-mounted", "1");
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
