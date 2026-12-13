/**
 * VALUS LAB: 절세 계좌 ISA·연금저축·IRP 10년 복리 시뮬레이터 & 연봉별 최적 납입 순서기 (.vtx-*)
 *
 * - 0원 · 100% 브라우저 로컬 연산 (개인정보 서버 전송 0바이트) · CSP 'self' · XSS 이스케이프 100%
 * - 2026 현행 소득세법/조특법 일반 기준:
 *   - 총급여 5,500만 이하: 연금·IRP 세액공제 16.5%, ISA 서민형 비과세 400만(초과 9.9%)
 *   - 총급여 5,500만 초과: 연금·IRP 세액공제 13.2%, ISA 일반형 비과세 200만(초과 9.9%)
 *   - 일반 계좌: 국내 상장 해외지수/배당 ETF 매매차익·배당 15.4% 원천징수 가정
 */
(function (global) {
  "use strict";

  var PRESETS = [
    { label: "직장인 월 50만 (연봉 5천)", salaryBand: "low", monthlyInv: 50, years: 10, annualRet: 7.0, needLiquidity: true },
    { label: "적립식 월 100만 (연봉 7천)", salaryBand: "high", monthlyInv: 100, years: 10, annualRet: 7.0, needLiquidity: false },
    { label: "절세 풀충전 월 150만 (15년)", salaryBand: "high", monthlyInv: 150, years: 15, annualRet: 7.5, needLiquidity: false },
    { label: "맞벌이·고소득 월 250만 (10년)", salaryBand: "high", monthlyInv: 250, years: 10, annualRet: 7.0, needLiquidity: true }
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

  /* 연봉 구간·유동성 필요 여부에 따른 연간 최적 납입 배분(만원) */
  function allocateAnnualBudget(cfg) {
    var annualInv = Math.max(0, Number(cfg.monthlyInv) || 0) * 12;
    var rem = annualInv;
    var isa = 0;
    var pension = 0;
    var irp = 0;
    var general = 0;

    if (cfg.needLiquidity) {
      // 3~5년 내 집구매·결혼 자금 필요 시: 원금 중도인출 자유로운 ISA 1순위 (연 최대 2,000만)
      isa = Math.min(rem, 2000); rem -= isa;
      pension = Math.min(rem, 600); rem -= pension;
      irp = Math.min(rem, 300); rem -= irp;
      general = rem;
    } else {
      // 장기 은퇴·환급 극대화 시: 연금저축 600 -> IRP 300 (세액공제 900 풀충전) -> ISA 2,000 -> 일반
      pension = Math.min(rem, 600); rem -= pension;
      irp = Math.min(rem, 300); rem -= irp;
      isa = Math.min(rem, 2000); rem -= isa;
      general = rem;
    }

    var creditRate = cfg.salaryBand === "low" ? 0.165 : 0.132;
    var isaExemptLimit = cfg.salaryBand === "low" ? 400 : 200;
    var annualRefund = Math.round((pension + irp) * creditRate);

    return {
      annualInv: annualInv,
      isa: Math.round(isa),
      pension: Math.round(pension),
      irp: Math.round(irp),
      general: Math.round(general),
      creditRatePct: Math.round(creditRate * 1000) / 10,
      isaExemptLimit: isaExemptLimit,
      annualRefund: annualRefund
    };
  }

  /* 3경로(최적 절세 3종 vs ISA 단독 vs 일반 과세 계좌) N년 복리 시뮬레이션 */
  function simulateTaxShield(cfg) {
    var years = Math.max(3, Math.min(25, Math.round(Number(cfg.years) || 10)));
    var r = Math.max(0.5, Number(cfg.annualRet) || 7.0) / 100;
    var alloc = allocateAnnualBudget(cfg);

    // 1. 일반 과세 계좌: 배당·매매차익 과세 15.4% 반영(매년 수익의 ~35% 분배·실현 과세 + 만기 잔여차익 15.4%)
    var genVal = 0;
    var genPrincipal = 0;
    var genTaxPaid = 0;

    // 2. ISA 단독 (연 2,000만 한도, 초과분 일반 계좌) — 3년 주기 비과세 + 9.9% 분리과세
    var isaOnlyVal = 0;
    var isaOnlyTaxPaid = 0;

    // 3. 최적 절세 3종 (ISA + 연금저축 + IRP + 연말정산 환급액 재투자!)
    var optPensionVal = 0;
    var optIsaVal = 0;
    var optGenVal = 0;
    var totalRefundCum = 0;

    var series = [{ year: 0, optimal: 0, isaOnly: 0, general: 0 }];

    for (var y = 1; y <= years; y++) {
      genPrincipal += alloc.annualInv;

      // 일반 계좌 연 성장 (배당/분배분 35% 매년 15.4% 과세 드래그)
      var genGainYr = (genVal + alloc.annualInv * 0.5) * r;
      var genDragTax = genGainYr * 0.35 * 0.154;
      genTaxPaid += genDragTax;
      genVal = genVal + alloc.annualInv + genGainYr - genDragTax;

      // ISA 단독 (연 2,000만까지 과세이연, 초과분 일반)
      var isaCap = Math.min(alloc.annualInv, 2000);
      var isaEx = Math.max(0, alloc.annualInv - 2000);
      var isaGainYr = (isaOnlyVal + isaCap * 0.5) * r;
      var exGainYr = isaEx * 0.5 * r;
      var exTax = exGainYr * 0.154;
      isaOnlyTaxPaid += exTax;
      isaOnlyVal = isaOnlyVal + alloc.annualInv + isaGainYr + exGainYr - exTax;

      // 최적 절세 3종: 연금+IRP는 과세이연 + 연말정산 환급금(annualRefund)을 매년 ISA/연금에 재투자!
      var penContrib = alloc.pension + alloc.irp;
      optPensionVal = (optPensionVal + penContrib * 0.5) * (1 + r) + penContrib * 0.5;
      var isaContribWithRefund = alloc.isa + alloc.annualRefund;
      totalRefundCum += alloc.annualRefund;
      optIsaVal = (optIsaVal + isaContribWithRefund * 0.5) * (1 + r) + isaContribWithRefund * 0.5;
      var optGenGain = (optGenVal + alloc.general * 0.5) * r;
      optGenVal = optGenVal + alloc.general + optGenGain * (1 - 0.35 * 0.154);

      // 매 연도말 세후 추정 순가치
      var genRemGain = Math.max(0, genVal - genPrincipal);
      var genAfterTax = genVal - genRemGain * 0.65 * 0.154;

      var isaCumGain = Math.max(0, isaOnlyVal - genPrincipal);
      // 3년마다 만기 연장/재가입 기준 비과세 한도 적용
      var isaCycles = Math.max(1, Math.floor(y / 3));
      var isaTaxable = Math.max(0, isaCumGain - alloc.isaExemptLimit * isaCycles);
      var isaAfterTax = isaOnlyVal - isaTaxable * 0.099;

      var optIsaGain = Math.max(0, optIsaVal - (alloc.isa + alloc.annualRefund) * y);
      var optIsaTax = Math.max(0, optIsaGain - alloc.isaExemptLimit * isaCycles) * 0.099;
      // 연금 수령 시 저율 연금소득세 4.4%(55~69세 5.5%~3.3% 평균) 추산 반영
      var optPenGain = Math.max(0, optPensionVal - penContrib * y);
      var optPenExitTax = (penContrib * y + optPenGain) * 0.044;
      var optAfterTax = (optPensionVal - optPenExitTax) + (optIsaVal - optIsaTax) + optGenVal;

      series.push({
        year: y,
        optimal: Math.round(optAfterTax),
        isaOnly: Math.round(isaAfterTax),
        general: Math.round(genAfterTax)
      });
    }

    var last = series[series.length - 1];
    var totalPrincipal = Math.round(alloc.annualInv * years);
    var advantageVsGen = last.optimal - last.general;
    var isaAdvantageVsGen = last.isaOnly - last.general;

    return {
      years: years,
      alloc: alloc,
      totalPrincipal: totalPrincipal,
      totalRefundCum: Math.round(totalRefundCum),
      last: last,
      advantageVsGen: advantageVsGen,
      isaAdvantageVsGen: isaAdvantageVsGen,
      series: series
    };
  }

  function buildSvg(series) {
    var W = 680;
    var H = 225;
    var padL = 62;
    var padR = 22;
    var padT = 18;
    var padB = 28;
    var plotW = W - padL - padR;
    var plotH = H - padT - padB;

    var vals = [];
    series.forEach(function (d) { vals.push(d.optimal, d.isaOnly, d.general); });
    var minV = 0;
    var maxV = Math.max.apply(null, vals);
    if (maxV < 1000) maxV = 1000;
    maxV *= 1.08;

    var n = Math.max(1, series.length - 1);
    function xOf(i) { return padL + (plotW * i) / n; }
    function yOf(v) { return padT + plotH * (1 - (v - minV) / (maxV - minV)); }
    function pathFor(key) {
      return series.map(function (d, i) {
        return (i === 0 ? "M" : "L") + xOf(i).toFixed(1) + "," + yOf(d[key]).toFixed(1);
      }).join(" ");
    }

    var grid = "";
    for (var g = 0; g <= 3; g++) {
      var gv = (maxV * g) / 3;
      var gy = yOf(gv);
      grid += '<line x1="' + padL + '" y1="' + gy.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + gy.toFixed(1) + '" stroke="#eef1f5" stroke-width="1" />';
      grid += '<text x="' + (padL - 8) + '" y="' + (gy + 4).toFixed(1) + '" text-anchor="end" fill="#6b7684" font-size="11">' + escHtml(formatMan(gv)) + "</text>";
    }
    var step = series.length > 12 ? 3 : (series.length > 7 ? 2 : 1);
    var xLab = series.map(function (d, i) {
      if (i !== 0 && i !== series.length - 1 && i % step !== 0) return "";
      return '<text x="' + xOf(i).toFixed(1) + '" y="' + (H - 6) + '" text-anchor="middle" fill="#6b7684" font-size="11">' + (d.year === 0 ? "시작" : d.year + "년") + "</text>";
    }).join("");

    var last = series[series.length - 1];
    var lx = xOf(series.length - 1).toFixed(1);

    return (
      '<svg viewBox="0 0 ' + W + " " + H + '" width="100%" style="display:block;max-height:230px;" role="img" aria-label="절세 계좌 vs 일반 계좌 세후 복리 자산 추이">' +
        grid + xLab +
        '<path d="' + pathFor("general") + '" fill="none" stroke="#f97316" stroke-width="2.5" stroke-dasharray="5 3" />' +
        '<path d="' + pathFor("isaOnly") + '" fill="none" stroke="#10b981" stroke-width="2.8" />' +
        '<path d="' + pathFor("optimal") + '" fill="none" stroke="#3182f6" stroke-width="3.2" />' +
        '<circle cx="' + lx + '" cy="' + yOf(last.optimal).toFixed(1) + '" r="4.8" fill="#3182f6" />' +
        '<circle cx="' + lx + '" cy="' + yOf(last.isaOnly).toFixed(1) + '" r="4.4" fill="#10b981" />' +
        '<circle cx="' + lx + '" cy="' + yOf(last.general).toFixed(1) + '" r="4.2" fill="#f97316" />' +
      "</svg>"
    );
  }

  function mount(containerEl) {
    var root = typeof containerEl === "string" ? document.querySelector(containerEl) : containerEl;
    if (!root) return;

    var state = {
      salaryBand: "high",
      monthlyInv: 100,
      years: 10,
      annualRet: 7.0,
      needLiquidity: false
    };

    function render() {
      var sim = simulateTaxShield(state);
      var al = sim.alloc;
      var steps = state.needLiquidity
        ? [
            { step: "1순위", name: "중개형 ISA", amtYr: al.isa, desc: "연 2,000만 한도 · 원금 중도인출 자유 · 비과세 " + al.isaExemptLimit + "만 + 9.9% 분리과세" },
            { step: "2순위", name: "연금저축펀드", amtYr: al.pension, desc: "연 600만 세액공제(" + al.creditRatePct + "%) · ETF 100% 자유 투자" },
            { step: "3순위", name: "개인형 IRP", amtYr: al.irp, desc: "추가 연 300만(합산 900만 공제) · 안전자산 30% 의무" },
            { step: "4순위", name: "일반 계좌", amtYr: al.general, desc: "절세 한도 초과분 운용 · 배당/이자 15.4% 원천징수" }
          ]
        : [
            { step: "1순위", name: "연금저축펀드", amtYr: al.pension, desc: "연 600만 세액공제(" + al.creditRatePct + "%) · 환급금 매년 재투자" },
            { step: "2순위", name: "개인형 IRP", amtYr: al.irp, desc: "연 300만 추가 공제(합산 900만 풀충전) · 안전자산 30% 의무" },
            { step: "3순위", name: "중개형 ISA", amtYr: al.isa, desc: "연 2,000만 한도 · 손익통산 + 비과세 " + al.isaExemptLimit + "만(초과 9.9%)" },
            { step: "4순위", name: "일반 계좌", amtYr: al.general, desc: "연 2,900만 절세 한도 초과분 운용" }
          ];

      root.innerHTML =
        '<div class="vtx-root">' +
          '<section class="vtx-hero">' +
            '<span class="vtx-kicker">2026 절세 3종 1초 시뮬레이터 · 0원 브라우저 로컬 연산 · PII 0%</span>' +
            '<h1>ISA · 연금저축 · IRP, 10년 뒤 세금 격차는?</h1>' +
            '<p class="vtx-hero-sub">같은 돈으로 같은 지수에 투자해도 계좌 순서만 바꾸면 연말정산 환급 + 과세이연 복리로 수천만 원 차이가 납니다. 내 연봉과 월 투자금 기준 최적 순서를 1초 만에 계산해 드립니다.</p>' +
          '</section>' +
          '<div class="vtx-layout">' +
            '<aside class="vtx-card">' +
              '<h2 class="vtx-card-title"><span>1. 내 투자·연봉 조건</span><span class="vtx-badge vtx-badge-blue">공제 ' + al.creditRatePct + '%</span></h2>' +
              '<div class="vtx-presets">' +
                PRESETS.map(function (p, i) {
                  return '<button type="button" class="vtx-chip" data-preset="' + i + '">' + escHtml(p.label) + '</button>';
                }).join("") +
              '</div>' +
              '<div class="vtx-field">' +
                '<label class="vtx-label" for="vtxSalary"><span>총급여(연봉) 구간</span></label>' +
                '<select id="vtxSalary" class="vtx-select">' +
                  '<option value="low"' + (state.salaryBand === "low" ? " selected" : "") + '>5,500만 원 이하 (공제 16.5% · ISA 서민형 400만)</option>' +
                  '<option value="high"' + (state.salaryBand === "high" ? " selected" : "") + '>5,500만 원 초과 (공제 13.2% · ISA 일반형 200만)</option>' +
                '</select>' +
              '</div>' +
              '<div class="vtx-grid-2">' +
                '<div><label class="vtx-label" for="vtxMonthly"><span>월 투자금(만원)</span><span class="vtx-val">' + state.monthlyInv + '만/월</span></label><input id="vtxMonthly" class="vtx-input" type="number" step="10" min="10" max="1000" value="' + state.monthlyInv + '" /></div>' +
                '<div><label class="vtx-label" for="vtxYears"><span>투자 기간(년)</span><span class="vtx-val">' + state.years + '년</span></label>' +
                  '<select id="vtxYears" class="vtx-select">' +
                    [3, 5, 10, 15, 20].map(function (y) {
                      return '<option value="' + y + '"' + (state.years === y ? " selected" : "") + '>' + y + '년</option>';
                    }).join("") +
                  '</select></div>' +
              '</div>' +
              '<div class="vtx-field">' +
                '<label class="vtx-label" for="vtxRet"><span>예상 연 복리 수익률(%)</span><span class="vtx-val">연 ' + state.annualRet.toFixed(1) + '%</span></label>' +
                '<input id="vtxRet" class="vtx-input" type="number" step="0.5" min="2" max="14" value="' + state.annualRet + '" />' +
              '</div>' +
              '<label class="vtx-toggle-row">' +
                '<span>3~5년 내 집구매·결혼 등 중도 인출 가능성 있음 (ISA 1순위)</span>' +
                '<input id="vtxLiq" type="checkbox"' + (state.needLiquidity ? " checked" : "") + ' />' +
              '</label>' +
            '</aside>' +
            '<section>' +
              '<div class="vtx-verdict">' +
                '<span class="vtx-badge vtx-badge-green">' + state.years + '년 절세 복리 1초 판정</span>' +
                '<div class="vtx-verdict-main">일반 계좌 대비 ' + escHtml(formatMan(sim.advantageVsGen)) + ' 더 남아요</div>' +
                '<p class="vtx-verdict-sub">매년 연말정산 환급 <strong>' + escHtml(formatMan(al.annualRefund)) + '</strong>(' + state.years + '년 누적 ' + escHtml(formatMan(sim.totalRefundCum)) + ')을 재투자하고 과세이연 복리를 누릴 때 기준입니다. 투자 원금 총액은 <strong>' + escHtml(formatMan(sim.totalPrincipal)) + '</strong>입니다.</p>' +
              '</div>' +
              '<div class="vtx-kpi-grid">' +
                '<div class="vtx-kpi is-best">' +
                  '<div class="vtx-kpi-label">최적 절세 3종 (세후)</div>' +
                  '<div class="vtx-kpi-num" style="color:#1b64da;">' + escHtml(formatMan(sim.last.optimal)) + '</div>' +
                  '<div class="vtx-kpi-note">연 환급 ' + escHtml(formatMan(al.annualRefund)) + ' 재투자 포함</div>' +
                '</div>' +
                '<div class="vtx-kpi">' +
                  '<div class="vtx-kpi-label">중개형 ISA 단독 (세후)</div>' +
                  '<div class="vtx-kpi-num" style="color:#059669;">' + escHtml(formatMan(sim.last.isaOnly)) + '</div>' +
                  '<div class="vtx-kpi-note">일반 대비 +' + escHtml(formatMan(sim.isaAdvantageVsGen)) + '</div>' +
                '</div>' +
                '<div class="vtx-kpi">' +
                  '<div class="vtx-kpi-label">일반 과세 계좌 (15.4%)</div>' +
                  '<div class="vtx-kpi-num" style="color:#ea580c;">' + escHtml(formatMan(sim.last.general)) + '</div>' +
                  '<div class="vtx-kpi-note">세금 드래그 누적 반영</div>' +
                '</div>' +
              '</div>' +
              '<div class="vtx-card" style="margin-bottom:16px;">' +
                '<h3 class="vtx-card-title"><span>내 맞춤 월 ' + state.monthlyInv + '만 원 최적 납입 순서</span><span class="vtx-badge vtx-badge-blue">' + (state.needLiquidity ? "유동성 우선(ISA 먼저)" : "환급 극대화(연금 먼저)") + '</span></h3>' +
                '<div class="vtx-plan-list">' +
                  steps.map(function (s) {
                    var monAmt = Math.round(s.amtYr / 12);
                    return (
                      '<div class="vtx-plan-step ' + (s.amtYr > 0 ? "is-filled" : "") + '">' +
                        '<div class="vtx-step-head"><span class="vtx-badge ' + (s.amtYr > 0 ? "vtx-badge-blue" : "vtx-badge-amber") + '">' + escHtml(s.step) + ' · ' + escHtml(s.name) + '</span></div>' +
                        '<div class="vtx-step-amt">월 ' + monAmt.toLocaleString("ko-KR") + '만 원 <span style="font-size:0.78rem;color:#6b7684;font-weight:700;">(연 ' + escHtml(formatMan(s.amtYr)) + ')</span></div>' +
                        '<div class="vtx-step-desc">' + escHtml(s.desc) + '</div>' +
                      '</div>'
                    );
                  }).join("") +
                '</div>' +
              '</div>' +
              '<div class="vtx-chart-box">' +
                '<div class="vtx-card-title" style="margin-bottom:8px;"><span>' + state.years + '년 세후 순자산 복리 격차 곡선</span>' +
                  '<div class="vtx-legend">' +
                    '<span><i class="vtx-dot" style="background:#3182f6;"></i>최적 절세 3종</span>' +
                    '<span><i class="vtx-dot" style="background:#10b981;"></i>ISA 단독</span>' +
                    '<span><i class="vtx-dot" style="background:#f97316;"></i>일반 계좌(15.4%)</span>' +
                  '</div>' +
                '</div>' +
                buildSvg(sim.series) +
              '</div>' +
              '<div class="vtx-card">' +
                '<h3 class="vtx-card-title"><span>절세 계좌 4종 핵심 규정 1초 비교</span></h3>' +
                '<div class="vtx-table-wrap">' +
                  '<table class="vtx-table">' +
                    '<thead><tr><th>계좌</th><th>연간 한도</th><th>세제 혜택</th><th>중도 인출</th></tr></thead>' +
                    '<tbody>' +
                      '<tr><td><strong>중개형 ISA</strong></td><td>연 2,000만 (총 1억)</td><td>손익통산 · 비과세 200~400만 · 초과 9.9%</td><td>납입 원금 자유</td></tr>' +
                      '<tr><td><strong>연금저축펀드</strong></td><td>연 1,800만 (공제 600)</td><td>세액공제 13.2~16.5% · 과세이연</td><td>해지 시 16.5% 기타소득세</td></tr>' +
                      '<tr><td><strong>개인형 IRP</strong></td><td>연금합산 900만 공제</td><td>세액공제 13.2~16.5% · 안전자산 30% 의무</td><td>법정 사유 외 제한</td></tr>' +
                      '<tr><td><strong>일반 계좌</strong></td><td>제한 없음</td><td>배당·국내상장 해외ETF 15.4% 과세</td><td>언제든 자유</td></tr>' +
                    '</tbody>' +
                  '</table>' +
                '</div>' +
                '<div class="vtx-footer-links">' +
                  '<a class="vtx-link-pill" href="./money-checkup.html">내 월급 30초 종합 건강검진 →</a>' +
                  '<a class="vtx-link-pill" href="./portfolio.html">내 순자산 포트폴리오 관리 →</a>' +
                  '<a class="vtx-link-pill" href="./watchlist-briefing.html">관심 단지·종목 10초 브리핑 →</a>' +
                '</div>' +
              '</div>' +
            '</section>' +
          '</div>' +
          '<div class="vtx-disclaimer">' +
            '※ 본 시뮬레이션은 2026년 현행 소득세법·조세특례제한법 일반 요건을 바탕으로 한 단순 참고 계산이며(서버 전송 0바이트 · 특정 금융상품/ETF 매수 권유 아님), 연금 수령 시 연금소득세(3.3~5.5%)·사적연금 분리과세 한도(연 1,500만 원) 등은 개인별 세무 조건에 따라 달라질 수 있습니다.' +
          '</div>' +
        '</div>';

      bindEvents();
    }

    function bindEvents() {
      Array.prototype.forEach.call(root.querySelectorAll("[data-preset]"), function (chip) {
        chip.addEventListener("click", function () {
          var p = PRESETS[Number(chip.getAttribute("data-preset"))];
          if (!p) return;
          state.salaryBand = p.salaryBand;
          state.monthlyInv = p.monthlyInv;
          state.years = p.years;
          state.annualRet = p.annualRet;
          state.needLiquidity = p.needLiquidity;
          render();
        });
      });

      var selSal = root.querySelector("#vtxSalary");
      if (selSal) selSal.addEventListener("change", function () { state.salaryBand = selSal.value; render(); });

      var inpMon = root.querySelector("#vtxMonthly");
      if (inpMon) inpMon.addEventListener("change", function () { var v = Number(inpMon.value); if (!isNaN(v) && v > 0) { state.monthlyInv = v; render(); } });

      var selYr = root.querySelector("#vtxYears");
      if (selYr) selYr.addEventListener("change", function () { state.years = Number(selYr.value) || 10; render(); });

      var inpRet = root.querySelector("#vtxRet");
      if (inpRet) inpRet.addEventListener("change", function () { var v = Number(inpRet.value); if (!isNaN(v) && v > 0) { state.annualRet = v; render(); } });

      var chkLiq = root.querySelector("#vtxLiq");
      if (chkLiq) chkLiq.addEventListener("change", function () { state.needLiquidity = chkLiq.checked; render(); });
    }

    render();
  }

  global.ValusTaxShieldSim = {
    mount: mount,
    allocateAnnualBudget: allocateAnnualBudget,
    simulateTaxShield: simulateTaxShield
  };

  document.addEventListener("DOMContentLoaded", function () {
    var el = document.getElementById("valusTaxShieldApp");
    if (el) mount(el);
  });
})(window);
