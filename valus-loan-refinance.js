/**
 * VALUS LAB: 대출 갈아타기(대환) 손익분기 · 상환방식 3종 · 목돈 중도상환 절감 시뮬레이터 (.vlr-*)
 *
 * - 토스 대출 갈아타기 UX 벤치마킹 + 0원 · 100% 브라우저 로컬 연산 (개인정보 서버 전송 0바이트)
 * - 포트폴리오 부채(valus_networth_portfolio_v1) 1클릭 연동 · CSP 'self' · XSS 이스케이프 100%
 */
(function (global) {
  "use strict";

  var PORTFOLIO_KEY = "valus_networth_portfolio_v1";

  var REFI_PRESETS = [
    { label: "주담대 4억 (4.8% → 3.9%)", balance: 40000, remYears: 25, curRate: 4.8, newRate: 3.9, feePct: 0.6, miscCost: 35, repayType: "equal_pmt" },
    { label: "주담대 3억 · 수수료 면제", balance: 30000, remYears: 20, curRate: 4.6, newRate: 3.85, feePct: 0.0, miscCost: 25, repayType: "equal_pmt" },
    { label: "전세대출 2.5억 (4.5% → 3.7%)", balance: 25000, remYears: 2, curRate: 4.5, newRate: 3.7, feePct: 0.4, miscCost: 15, repayType: "bullet" },
    { label: "신용대출 5천 (6.8% → 5.1%)", balance: 5000, remYears: 5, curRate: 6.8, newRate: 5.1, feePct: 0.0, miscCost: 0, repayType: "equal_pmt" }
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
    if (uk > 0 && rem > 0) return sign + uk.toLocaleString("ko-KR") + "억 " + rem.toLocaleString("ko-KR") + "만";
    if (uk > 0) return sign + uk.toLocaleString("ko-KR") + "억";
    return sign + rem.toLocaleString("ko-KR") + "만";
  }

  function formatWonManDecimal(man) {
    var n = Number(man) || 0;
    if (Math.abs(n) >= 10000) return formatMan(n);
    return (Math.round(n * 10) / 10).toLocaleString("ko-KR") + "만";
  }

  /* 단일 대출 월별 상환 스케줄 계산 (만원) */
  function calcSchedule(principalMan, annualRatePct, years, type) {
    var P = Math.max(0, Number(principalMan) || 0);
    var n = Math.max(1, Math.round((Number(years) || 1) * 12));
    var r = Math.max(0, Number(annualRatePct) || 0) / 100 / 12;
    var totalInterest = 0;
    var firstMonthPmt = 0;
    var lastMonthPmt = 0;
    var yearlyBalance = [P];

    if (type === "bullet") {
      var mInt = P * r;
      firstMonthPmt = mInt;
      lastMonthPmt = mInt;
      totalInterest = mInt * n;
      for (var y = 1; y <= Math.ceil(n / 12); y++) yearlyBalance.push(P);
      return { firstPmt: firstMonthPmt, lastPmt: lastMonthPmt, totalInterest: totalInterest, yearlyBalance: yearlyBalance };
    }

    if (type === "equal_prin") {
      var prinPerM = P / n;
      var rem = P;
      for (var m = 1; m <= n; m++) {
        var mi = rem * r;
        var pmt = prinPerM + mi;
        if (m === 1) firstMonthPmt = pmt;
        if (m === n) lastMonthPmt = pmt;
        totalInterest += mi;
        rem = Math.max(0, rem - prinPerM);
        if (m % 12 === 0 || m === n) yearlyBalance.push(Math.round(rem));
      }
      return { firstPmt: firstMonthPmt, lastPmt: lastMonthPmt, totalInterest: totalInterest, yearlyBalance: yearlyBalance };
    }

    // equal_pmt (원리금균등)
    var pmtEq = r > 0 ? (P * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1) : P / n;
    firstMonthPmt = pmtEq;
    lastMonthPmt = pmtEq;
    var remEq = P;
    for (var m2 = 1; m2 <= n; m2++) {
      var mi2 = remEq * r;
      totalInterest += mi2;
      remEq = Math.max(0, remEq - (pmtEq - mi2));
      if (m2 % 12 === 0 || m2 === n) yearlyBalance.push(Math.round(remEq));
    }
    return { firstPmt: firstMonthPmt, lastPmt: lastMonthPmt, totalInterest: totalInterest, yearlyBalance: yearlyBalance };
  }

  /* 대환 갈아타기 손익분기 및 누적 순절감액 시뮬레이션 */
  function simulateRefinance(cfg) {
    var oldSch = calcSchedule(cfg.balance, cfg.curRate, cfg.remYears, cfg.repayType);
    var newSch = calcSchedule(cfg.balance, cfg.newRate, cfg.remYears, cfg.repayType);

    var feeMan = Math.round((Number(cfg.balance) || 0) * ((Number(cfg.feePct) || 0) / 100));
    var switchCost = feeMan + Math.max(0, Number(cfg.miscCost) || 0);
    var grossSavedInterest = oldSch.totalInterest - newSch.totalInterest;
    var netBenefit = grossSavedInterest - switchCost;
    var monthlySaveFirst = oldSch.firstPmt - newSch.firstPmt;

    // 월별 누적 순이익(수수료 회수 개월수 정밀 산출)
    var totalMonths = Math.max(1, Math.round((Number(cfg.remYears) || 1) * 12));
    var rOld = Math.max(0, Number(cfg.curRate) || 0) / 100 / 12;
    var rNew = Math.max(0, Number(cfg.newRate) || 0) / 100 / 12;
    var remOld = cfg.balance;
    var remNew = cfg.balance;
    var cumSavedInt = 0;
    var breakevenMonth = switchCost <= 0 && cfg.newRate < cfg.curRate ? 1 : null;
    var points = [{ month: 0, net: -switchCost }];

    for (var m = 1; m <= totalMonths; m++) {
      var iOld = remOld * rOld;
      var iNew = remNew * rNew;
      cumSavedInt += (iOld - iNew);

      if (cfg.repayType === "equal_pmt") {
        remOld = Math.max(0, remOld - (oldSch.firstPmt - iOld));
        remNew = Math.max(0, remNew - (newSch.firstPmt - iNew));
      } else if (cfg.repayType === "equal_prin") {
        remOld = Math.max(0, remOld - cfg.balance / totalMonths);
        remNew = Math.max(0, remNew - cfg.balance / totalMonths);
      }

      var curNet = cumSavedInt - switchCost;
      if (breakevenMonth === null && curNet >= 0) {
        breakevenMonth = m;
      }
      var step = totalMonths > 60 ? 12 : (totalMonths > 24 ? 6 : 2);
      if (m % step === 0 || m === totalMonths) {
        points.push({ month: m, net: Math.round(curNet) });
      }
    }

    return {
      oldSch: oldSch,
      newSch: newSch,
      feeMan: feeMan,
      switchCost: switchCost,
      grossSavedInterest: Math.round(grossSavedInterest),
      netBenefit: Math.round(netBenefit),
      monthlySaveFirst: monthlySaveFirst,
      breakevenMonth: breakevenMonth,
      worthSwitching: netBenefit > 0 && (breakevenMonth != null && breakevenMonth <= Math.min(36, totalMonths)),
      points: points
    };
  }

  /* 목돈 일시 중도상환 시 이자 절감 & 만기 단축 효과 (원리금균등 유지 기준) */
  function simulatePrepay(principalMan, annualRatePct, years, lumpPrepayMan, prepayFeePct) {
    var P = Math.max(100, Number(principalMan) || 40000);
    var n = Math.max(12, Math.round((Number(years) || 25) * 12));
    var r = Math.max(0, Number(annualRatePct) || 0) / 100 / 12;
    var base = calcSchedule(P, annualRatePct, years, "equal_pmt");
    var prepay = Math.min(P * 0.95, Math.max(0, Number(lumpPrepayMan) || 0));
    var fee = Math.round(prepay * ((Number(prepayFeePct) || 0) / 100));

    // 기존 월 원리금을 유지한 채 잔여 원금만 줄이면 만기가 크게 단축됨
    var rem = Math.max(0, P - prepay);
    var newInt = 0;
    var monthsUsed = 0;
    var pmt = base.firstPmt;
    while (rem > 0.1 && monthsUsed < n) {
      monthsUsed += 1;
      var mi = rem * r;
      newInt += mi;
      var prinPaid = Math.min(rem, Math.max(0.01, pmt - mi));
      rem = Math.max(0, rem - prinPaid);
    }

    var savedInt = Math.round(base.totalInterest - newInt);
    var netSaved = savedInt - fee;
    var savedMonths = Math.max(0, n - monthsUsed);
    return {
      baseTotalInt: Math.round(base.totalInterest),
      newTotalInt: Math.round(newInt),
      fee: fee,
      savedInt: savedInt,
      netSaved: netSaved,
      savedMonths: savedMonths,
      savedYearsText: Math.floor(savedMonths / 12) + "년 " + (savedMonths % 12) + "개월"
    };
  }

  function buildRefiSvg(points) {
    var W = 660;
    var H = 205;
    var padL = 62;
    var padR = 20;
    var padT = 18;
    var padB = 28;
    var plotW = W - padL - padR;
    var plotH = H - padT - padB;

    var vals = points.map(function (p) { return p.net; }).concat([0]);
    var minV = Math.min.apply(null, vals);
    var maxV = Math.max.apply(null, vals);
    if (maxV - minV < 200) { minV -= 100; maxV += 100; }
    else { var pad = (maxV - minV) * 0.1; minV -= pad; maxV += pad; }

    var maxM = Math.max(1, points[points.length - 1].month);
    function xOf(m) { return padL + (plotW * m) / maxM; }
    function yOf(v) { return padT + plotH * (1 - (v - minV) / (maxV - minV)); }

    var pathD = points.map(function (p, i) {
      return (i === 0 ? "M" : "L") + xOf(p.month).toFixed(1) + "," + yOf(p.net).toFixed(1);
    }).join(" ");

    var zeroY = yOf(0).toFixed(1);
    var grid = "";
    for (var g = 0; g <= 3; g++) {
      var gv = minV + ((maxV - minV) * g) / 3;
      var gy = yOf(gv);
      grid += '<line x1="' + padL + '" y1="' + gy.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + gy.toFixed(1) + '" stroke="#eef1f5" stroke-width="1" />';
      grid += '<text x="' + (padL - 8) + '" y="' + (gy + 4).toFixed(1) + '" text-anchor="end" fill="#6b7684" font-size="11">' + escHtml(formatMan(gv)) + "</text>";
    }

    var last = points[points.length - 1];
    return (
      '<svg viewBox="0 0 ' + W + " " + H + '" width="100%" style="display:block;max-height:215px;" role="img" aria-label="대환 갈아타기 누적 순절감액 추이">' +
        grid +
        '<line x1="' + padL + '" y1="' + zeroY + '" x2="' + (W - padR) + '" y2="' + zeroY + '" stroke="#94a3b8" stroke-width="1.4" stroke-dasharray="4 3" />' +
        '<text x="' + (W - padR) + '" y="' + (Number(zeroY) - 5) + '" text-anchor="end" fill="#64748b" font-size="10.5">손익분기(0원)</text>' +
        '<path d="' + pathD + '" fill="none" stroke="#3182f6" stroke-width="3.2" />' +
        '<circle cx="' + xOf(last.month).toFixed(1) + '" cy="' + yOf(last.net).toFixed(1) + '" r="4.8" fill="' + (last.net >= 0 ? "#10b981" : "#ef4444") + '" />' +
        '<text x="' + padL + '" y="' + (H - 6) + '" fill="#6b7684" font-size="11">대환 직후</text>' +
        '<text x="' + (W - padR) + '" y="' + (H - 6) + '" text-anchor="end" fill="#6b7684" font-size="11">' + Math.round(maxM / 12) + '년 만기</text>' +
      "</svg>"
    );
  }

  function readPortfolioDebt() {
    try {
      var raw = global.localStorage.getItem(PORTFOLIO_KEY);
      var arr = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(arr) || !arr.length) return 0;
      var debt = 0;
      arr.forEach(function (it) {
        if (it.cat === "debt") debt += Math.abs(Number(it.value_man || it.amount_man || 0));
      });
      return Math.round(debt);
    } catch (e) {
      return 0;
    }
  }

  function mount(containerEl) {
    var root = typeof containerEl === "string" ? document.querySelector(containerEl) : containerEl;
    if (!root) return;

    var state = {
      tab: "refi",
      balance: 40000,
      remYears: 25,
      curRate: 4.8,
      newRate: 3.9,
      feePct: 0.6,
      miscCost: 35,
      repayType: "equal_pmt",
      // Tab 2: 상환방식 & 중도상환
      lumpPrepay: 3000,
      prepayFeePct: 0.0,
      toast: ""
    };

    function render() {
      var body = state.tab === "refi" ? renderRefiTab() : renderComparePrepayTab();

      root.innerHTML =
        '<div class="vlr-root">' +
          '<section class="vlr-hero">' +
            '<div class="vlr-hero-top">' +
              '<div style="flex:1 1 320px;min-width:0;">' +
                '<span class="vlr-kicker">토스 대환 갈아타기 UX × 0원 로컬 정밀 계산 · 개인정보 전송 0바이트</span>' +
                '<h1>대출 갈아타면 진짜 이득일까? · 1초 손익분기 판정</h1>' +
                '<p class="vlr-hero-sub">중도상환수수료·부대비용까지 뺀 순절감 이자와 본전 회수 개월 수, 상환방식 3종 총이자 비교, 목돈 중도상환 기간 단축까지 한 번에 계산합니다.</p>' +
              '</div>' +
              '<button type="button" class="vlr-btn-ghost" id="vlrLoadDebtBtn">내 순자산 대출 불러오기</button>' +
            '</div>' +
            '<div class="vlr-tabs" role="tablist">' +
              '<button type="button" role="tab" aria-selected="' + (state.tab === "refi") + '" class="vlr-tab ' + (state.tab === "refi" ? "is-active" : "") + '" data-tab="refi">대출 갈아타기 손익분기</button>' +
              '<button type="button" role="tab" aria-selected="' + (state.tab === "compare") + '" class="vlr-tab ' + (state.tab === "compare" ? "is-active" : "") + '" data-tab="compare">상환방식 3종 &amp; 목돈 중도상환</button>' +
            '</div>' +
            (state.toast ? '<div style="font-size:0.79rem;color:#86efac;font-weight:700;">' + escHtml(state.toast) + '</div>' : "") +
          '</section>' +
          body +
          '<div class="vlr-disclaimer">' +
            '※ 본 계산기는 원리금균등·원금균등·만기일시 수학 공식 기반 참고 시뮬레이션입니다(서버 전송 0바이트 · 특정 금융사 대출 상품 권유 아님). 실제 대환 심사 시 은행별 우대금리·인지세(5천만 초과 시 반반 부담)·중도상환수수료 면제 한도를 확인하세요.' +
          '</div>' +
        '</div>';

      bindEvents();
    }

    function renderRefiTab() {
      var sim = simulateRefinance(state);
      var rateDiff = Math.round((state.curRate - state.newRate) * 100) / 100;
      var verdictCls = sim.worthSwitching ? "" : "is-warn";
      var badgeHtml = sim.worthSwitching
        ? '<span class="vlr-badge vlr-badge-green">갈아타기 유리 (금리 -' + rateDiff.toFixed(2) + '%p)</span>'
        : '<span class="vlr-badge vlr-badge-red">신중 검토 (수수료 대비 실익 낮음)</span>';

      var headline = sim.netBenefit > 0
        ? "수수료 빼고 총 " + formatMan(sim.netBenefit) + " 아껴요 (" + (sim.breakevenMonth ? sim.breakevenMonth + "개월 만에 본전" : "즉시 이득") + ")"
        : "갈아타기 비용이 절감 이자보다 " + formatMan(Math.abs(sim.netBenefit)) + " 더 커요";

      return (
        '<div class="vlr-layout">' +
          '<aside class="vlr-card">' +
            '<h2 class="vlr-card-title"><span>1. 현재 대출 vs 새 금리</span></h2>' +
            '<div class="vlr-presets">' +
              REFI_PRESETS.map(function (p, i) {
                return '<button type="button" class="vlr-chip" data-preset="' + i + '">' + escHtml(p.label) + '</button>';
              }).join("") +
            '</div>' +
            '<div class="vlr-grid-2">' +
              '<div><label class="vlr-label" for="vlrBalance"><span>대출 잔액(만원)</span><span class="vlr-val">' + escHtml(formatMan(state.balance)) + '</span></label><input id="vlrBalance" class="vlr-input" type="number" step="500" value="' + state.balance + '" /></div>' +
              '<div><label class="vlr-label" for="vlrYears"><span>남은 만기(년)</span><span class="vlr-val">' + state.remYears + '년</span></label><input id="vlrYears" class="vlr-input" type="number" min="1" max="40" value="' + state.remYears + '" /></div>' +
            '</div>' +
            '<div class="vlr-grid-2">' +
              '<div><label class="vlr-label" for="vlrCurRate"><span>현재 금리(%)</span><span class="vlr-val">' + state.curRate.toFixed(2) + '%</span></label><input id="vlrCurRate" class="vlr-input" type="number" step="0.05" value="' + state.curRate + '" /></div>' +
              '<div><label class="vlr-label" for="vlrNewRate"><span>새 금리(%)</span><span class="vlr-val">' + state.newRate.toFixed(2) + '%</span></label><input id="vlrNewRate" class="vlr-input" type="number" step="0.05" value="' + state.newRate + '" /></div>' +
            '</div>' +
            '<div class="vlr-grid-2">' +
              '<div><label class="vlr-label" for="vlrFeePct"><span>중도상환수수료(%)</span><span class="vlr-val">' + state.feePct.toFixed(2) + '%</span></label><input id="vlrFeePct" class="vlr-input" type="number" step="0.1" min="0" max="2" value="' + state.feePct + '" /></div>' +
              '<div><label class="vlr-label" for="vlrMisc"><span>인지세·부대비용(만)</span><span class="vlr-val">' + state.miscCost + '만</span></label><input id="vlrMisc" class="vlr-input" type="number" step="5" min="0" value="' + state.miscCost + '" /></div>' +
            '</div>' +
            '<div class="vlr-field">' +
              '<label class="vlr-label" for="vlrType"><span>상환 방식</span></label>' +
              '<select id="vlrType" class="vlr-select">' +
                '<option value="equal_pmt"' + (state.repayType === "equal_pmt" ? " selected" : "") + '>원리금균등 (매달 동일 납입)</option>' +
                '<option value="equal_prin"' + (state.repayType === "equal_prin" ? " selected" : "") + '>원금균등 (초반 높고 갈수록 감소)</option>' +
                '<option value="bullet"' + (state.repayType === "bullet" ? " selected" : "") + '>만기일시 (전세대출·이자만 납부)</option>' +
              '</select>' +
            '</div>' +
          '</aside>' +
          '<section style="min-width:0;">' +
            '<div class="vlr-verdict ' + verdictCls + '">' +
              badgeHtml +
              '<div class="vlr-verdict-main">' + escHtml(headline) + '</div>' +
              '<p class="vlr-verdict-sub">월 납입액이 첫 달 기준 <strong>' + escHtml(formatWonManDecimal(sim.oldSch.firstPmt)) + ' → ' + escHtml(formatWonManDecimal(sim.newSch.firstPmt)) + '</strong>(월 ' + escHtml(formatWonManDecimal(Math.abs(sim.monthlySaveFirst))) + (sim.monthlySaveFirst >= 0 ? " 절감" : " 증가") + ')으로 바뀝니다. 갈아타기 초기 비용은 총 <strong>' + escHtml(formatMan(sim.switchCost)) + '</strong>입니다.</p>' +
            '</div>' +
            '<div class="vlr-kpi-grid">' +
              '<div class="vlr-kpi is-best">' +
                '<div class="vlr-kpi-label">초기 대환 비용 (수수료+부대)</div>' +
                '<div class="vlr-kpi-num" style="color:#dc2626;">' + escHtml(formatMan(sim.switchCost)) + '</div>' +
                '<div class="vlr-kpi-note">중도수수료 ' + escHtml(formatMan(sim.feeMan)) + ' + 부대 ' + state.miscCost + '만</div>' +
              '</div>' +
              '<div class="vlr-kpi">' +
                '<div class="vlr-kpi-label">본전 회수 (손익분기)</div>' +
                '<div class="vlr-kpi-num" style="color:#1b64da;">' + (sim.breakevenMonth ? sim.breakevenMonth + "개월" : "회수 불가") + '</div>' +
                '<div class="vlr-kpi-note">' + (sim.breakevenMonth ? "약 " + (sim.breakevenMonth / 12).toFixed(1) + "년 유지 시 흑자 전환" : "금리 차이 부족") + '</div>' +
              '</div>' +
              '<div class="vlr-kpi">' +
                '<div class="vlr-kpi-label">만기 누적 총이자 절감</div>' +
                '<div class="vlr-kpi-num" style="color:#059669;">' + escHtml(formatMan(sim.grossSavedInterest)) + '</div>' +
                '<div class="vlr-kpi-note">비용 제외 순이익 ' + escHtml(formatMan(sim.netBenefit)) + '</div>' +
              '</div>' +
            '</div>' +
            '<div class="vlr-chart-box">' +
              '<h3 class="vlr-card-title"><span>대환 후 누적 순절감액 곡선 (0원선 돌파 = 본전 회수)</span></h3>' +
              buildRefiSvg(sim.points) +
            '</div>' +
            '<div class="vlr-card">' +
              '<h3 class="vlr-card-title"><span>기존 대출 vs 대환 대출 항목별 비교</span></h3>' +
              '<div class="vlr-table-wrap">' +
                '<table class="vlr-table">' +
                  '<thead><tr><th>비교 항목</th><th class="num">기존 (' + state.curRate.toFixed(2) + '%)</th><th class="num">대환 (' + state.newRate.toFixed(2) + '%)</th><th class="num">차이</th></tr></thead>' +
                  '<tbody>' +
                    '<tr><td>첫 달 납입액</td><td class="num">' + escHtml(formatWonManDecimal(sim.oldSch.firstPmt)) + '</td><td class="num">' + escHtml(formatWonManDecimal(sim.newSch.firstPmt)) + '</td><td class="num" style="color:#1b64da;">' + (sim.monthlySaveFirst >= 0 ? "-" : "+") + escHtml(formatWonManDecimal(Math.abs(sim.monthlySaveFirst))) + '</td></tr>' +
                    '<tr><td>잔여 만기 총이자</td><td class="num">' + escHtml(formatMan(sim.oldSch.totalInterest)) + '</td><td class="num">' + escHtml(formatMan(sim.newSch.totalInterest)) + '</td><td class="num" style="color:#059669;">-' + escHtml(formatMan(sim.grossSavedInterest)) + '</td></tr>' +
                    '<tr><td>갈아타기 초기 비용</td><td class="num">0원</td><td class="num">' + escHtml(formatMan(sim.switchCost)) + '</td><td class="num" style="color:#dc2626;">+' + escHtml(formatMan(sim.switchCost)) + '</td></tr>' +
                  '</tbody>' +
                '</table>' +
              '</div>' +
              '<div class="vlr-footer-links">' +
                '<a class="vlr-link-pill" href="./money-checkup.html">내 월급 30초 건강검진 →</a>' +
                '<a class="vlr-link-pill" href="./tradeup-vs-rent.html">매수·갈아타기 1·2·3 판정 →</a>' +
                '<a class="vlr-link-pill" href="./easy-glossary.html">DSR·원리금균등 10초 사전 →</a>' +
              '</div>' +
            '</div>' +
          '</section>' +
        '</div>'
      );
    }

    function renderComparePrepayTab() {
      var eqPmt = calcSchedule(state.balance, state.curRate, state.remYears, "equal_pmt");
      var eqPrin = calcSchedule(state.balance, state.curRate, state.remYears, "equal_prin");
      var bullet = calcSchedule(state.balance, state.curRate, state.remYears, "bullet");
      var prinSave = Math.round(eqPmt.totalInterest - eqPrin.totalInterest);
      var prepay = simulatePrepay(state.balance, state.curRate, state.remYears, state.lumpPrepay, state.prepayFeePct);

      return (
        '<div class="vlr-layout">' +
          '<aside class="vlr-card">' +
            '<h2 class="vlr-card-title"><span>1. 대출·목돈 중도상환 조건</span></h2>' +
            '<div class="vlr-grid-2">' +
              '<div><label class="vlr-label" for="vlrBalance"><span>대출 원금(만원)</span><span class="vlr-val">' + escHtml(formatMan(state.balance)) + '</span></label><input id="vlrBalance" class="vlr-input" type="number" step="500" value="' + state.balance + '" /></div>' +
              '<div><label class="vlr-label" for="vlrYears"><span>대출 기간(년)</span><span class="vlr-val">' + state.remYears + '년</span></label><input id="vlrYears" class="vlr-input" type="number" min="1" max="40" value="' + state.remYears + '" /></div>' +
            '</div>' +
            '<div class="vlr-field">' +
              '<label class="vlr-label" for="vlrCurRate"><span>적용 금리(%)</span><span class="vlr-val">' + state.curRate.toFixed(2) + '%</span></label>' +
              '<input id="vlrCurRate" class="vlr-input" type="number" step="0.1" value="' + state.curRate + '" />' +
            '</div>' +
            '<hr style="border:0;border-top:1px solid #eef1f5;margin:12px 0;" />' +
            '<div class="vlr-grid-2">' +
              '<div><label class="vlr-label" for="vlrLump"><span>일시 중도상환액(만)</span><span class="vlr-val">' + escHtml(formatMan(state.lumpPrepay)) + '</span></label><input id="vlrLump" class="vlr-input" type="number" step="500" value="' + state.lumpPrepay + '" /></div>' +
              '<div><label class="vlr-label" for="vlrPrepayFee"><span>중도수수료(%)</span><span class="vlr-val">' + state.prepayFeePct.toFixed(1) + '%</span></label><input id="vlrPrepayFee" class="vlr-input" type="number" step="0.1" min="0" max="2" value="' + state.prepayFeePct + '" /></div>' +
            '</div>' +
          '</aside>' +
          '<section style="min-width:0;">' +
            '<div class="vlr-verdict">' +
              '<span class="vlr-badge vlr-badge-green">목돈 ' + escHtml(formatMan(state.lumpPrepay)) + ' 중도상환 효과</span>' +
              '<div class="vlr-verdict-main">총이자 ' + escHtml(formatMan(prepay.netSaved)) + ' 절감 · 만기 ' + escHtml(prepay.savedYearsText) + ' 단축!</div>' +
              '<p class="vlr-verdict-sub">확정 연 <strong>' + state.curRate.toFixed(2) + '% 비과세 수익률</strong>(예적금 세전 ' + (state.curRate / 0.846).toFixed(2) + '%와 동일)을 얻는 효과입니다. 상환방식만 원금균등으로 바꿔도 원리금균등 대비 총이자를 <strong>' + escHtml(formatMan(prinSave)) + '</strong> 줄일 수 있어요.</p>' +
            '</div>' +
            '<div class="vlr-card" style="margin-bottom:16px;">' +
              '<h3 class="vlr-card-title"><span>상환방식 3종 첫 달·마지막 달·총이자 비교</span></h3>' +
              '<div class="vlr-table-wrap">' +
                '<table class="vlr-table">' +
                  '<thead><tr><th>상환 방식</th><th class="num">첫 달 납입</th><th class="num">마지막 달</th><th class="num">총이자</th></tr></thead>' +
                  '<tbody>' +
                    '<tr><td><strong>원리금균등</strong> (안정형)</td><td class="num">' + escHtml(formatWonManDecimal(eqPmt.firstPmt)) + '</td><td class="num">' + escHtml(formatWonManDecimal(eqPmt.lastPmt)) + '</td><td class="num" style="color:#1b64da;">' + escHtml(formatMan(eqPmt.totalInterest)) + '</td></tr>' +
                    '<tr><td><strong>원금균등</strong> (이자절감형)</td><td class="num">' + escHtml(formatWonManDecimal(eqPrin.firstPmt)) + '</td><td class="num">' + escHtml(formatWonManDecimal(eqPrin.lastPmt)) + '</td><td class="num" style="color:#059669;">' + escHtml(formatMan(eqPrin.totalInterest)) + ' (-' + escHtml(formatMan(prinSave)) + ')</td></tr>' +
                    '<tr><td><strong>만기일시</strong> (이자만)</td><td class="num">' + escHtml(formatWonManDecimal(bullet.firstPmt)) + '</td><td class="num">' + escHtml(formatWonManDecimal(bullet.lastPmt)) + '</td><td class="num" style="color:#dc2626;">' + escHtml(formatMan(bullet.totalInterest)) + '</td></tr>' +
                  '</tbody>' +
                '</table>' +
              '</div>' +
            '</div>' +
            '<div class="vlr-card">' +
              '<h3 class="vlr-card-title"><span>실전 의사결정 팁: 대출 갚기 vs 절세 투자</span></h3>' +
              '<p style="margin:0 0 10px;font-size:0.85rem;color:#4e5968;line-height:1.6;">금리가 <strong>' + state.curRate.toFixed(2) + '%</strong>인 대출을 미리 갚는 것은 세전 <strong>' + (state.curRate / 0.846).toFixed(2) + '%</strong>짜리 확정 금리 적금에 드는 것과 같습니다. 연말정산 세액공제(13.2~16.5%)가 나오는 연금저축·IRP 한도를 먼저 채운 뒤, 남는 여유 목돈으로 고금리 대출부터 중도상환(면제 한도 활용)하는 전략이 가장 효율적입니다.</p>' +
              '<div class="vlr-footer-links">' +
                '<a class="vlr-link-pill" href="./tax-shield-sim.html">절세 3종 10년 복리 비교 →</a>' +
                '<a class="vlr-link-pill" href="./budget-finder.html">내 DSR 한도 전국 집찾기 →</a>' +
              '</div>' +
            '</div>' +
          '</section>' +
        '</div>'
      );
    }

    function bindEvents() {
      Array.prototype.forEach.call(root.querySelectorAll(".vlr-tab"), function (btn) {
        btn.addEventListener("click", function () {
          state.tab = btn.getAttribute("data-tab");
          render();
        });
      });

      var debtBtn = root.querySelector("#vlrLoadDebtBtn");
      if (debtBtn) {
        debtBtn.addEventListener("click", function () {
          var d = readPortfolioDebt();
          if (d > 0) {
            state.balance = d;
            state.toast = "내 순자산 포트폴리오에서 총대출 " + formatMan(d) + "을 불러왔습니다.";
          } else {
            state.toast = "포트폴리오에 등록된 대출이 없습니다. [내 순자산] 탭에서 등록하거나 직접 입력해 주세요.";
          }
          render();
        });
      }

      Array.prototype.forEach.call(root.querySelectorAll("[data-preset]"), function (chip) {
        chip.addEventListener("click", function () {
          var p = REFI_PRESETS[Number(chip.getAttribute("data-preset"))];
          if (!p) return;
          state.balance = p.balance;
          state.remYears = p.remYears;
          state.curRate = p.curRate;
          state.newRate = p.newRate;
          state.feePct = p.feePct;
          state.miscCost = p.miscCost;
          state.repayType = p.repayType;
          state.toast = "대표 대환 시나리오를 적용했습니다.";
          render();
        });
      });

      var bindNum = [
        ["#vlrBalance", "balance"],
        ["#vlrYears", "remYears"],
        ["#vlrCurRate", "curRate"],
        ["#vlrNewRate", "newRate"],
        ["#vlrFeePct", "feePct"],
        ["#vlrMisc", "miscCost"],
        ["#vlrLump", "lumpPrepay"],
        ["#vlrPrepayFee", "prepayFeePct"]
      ];
      bindNum.forEach(function (pair) {
        var el = root.querySelector(pair[0]);
        if (!el) return;
        el.addEventListener("change", function () {
          var v = Number(el.value);
          if (!isNaN(v)) {
            state[pair[1]] = v;
            render();
          }
        });
      });

      var typeSel = root.querySelector("#vlrType");
      if (typeSel) {
        typeSel.addEventListener("change", function () {
          state.repayType = typeSel.value;
          render();
        });
      }
    }

    render();
  }

  global.ValusLoanRefinance = {
    mount: mount,
    calcSchedule: calcSchedule,
    simulateRefinance: simulateRefinance,
    simulatePrepay: simulatePrepay
  };

  document.addEventListener("DOMContentLoaded", function () {
    var el = document.getElementById("valusLoanRefinanceApp");
    if (el) mount(el);
  });
})(window);
