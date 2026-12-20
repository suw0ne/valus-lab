/**
 * VALUS LAB — 2026 개인사업자 vs 법인전환 소득세·법인세·건보료·급여배당 손익분기 1초 계산기
 * 100% 브라우저 로컬 연산 (외부 API 0원 · 개인정보 서버 미전송)
 */
(function (root) {
  "use strict";

  var PRESETS = [
    {
      id: "solo_150m",
      label: "순이익 1.5억 1인 사업자",
      sub: "급여 6천 + 배당 2천 표준",
      annualProfitMan: 15000,
      ceoSalaryMan: 6000,
      spouseSalaryMan: 0,
      dividendMan: 2000,
      deductionMan: 600,
      corpExtraFeeMan: 350,
      industry: "service"
    },
    {
      id: "small_80m",
      label: "순이익 8,000만 소규모",
      sub: "개인 유지 vs 법인 경계선",
      annualProfitMan: 8000,
      ceoSalaryMan: 4800,
      spouseSalaryMan: 0,
      dividendMan: 1000,
      deductionMan: 500,
      corpExtraFeeMan: 350,
      industry: "service"
    },
    {
      id: "high_300m",
      label: "순이익 3억 고소득 사업자",
      sub: "법인전환 초절세 구간",
      annualProfitMan: 30000,
      ceoSalaryMan: 8400,
      spouseSalaryMan: 0,
      dividendMan: 2000,
      deductionMan: 900,
      corpExtraFeeMan: 450,
      industry: "retail"
    },
    {
      id: "family_200m",
      label: "순이익 2억 가족법인 분산",
      sub: "대표 6천 + 배우자 3.6천 + 배당 2천",
      annualProfitMan: 20000,
      ceoSalaryMan: 6000,
      spouseSalaryMan: 3600,
      dividendMan: 2000,
      deductionMan: 700,
      corpExtraFeeMan: 400,
      industry: "service"
    }
  ];

  function clamp(v, min, max) {
    var n = Number(v);
    if (!isFinite(n)) return min;
    return Math.min(max, Math.max(min, n));
  }

  /**
   * 2026 종합소득세 8단계 누진세율 + 지방소득세 10% (만원 단위)
   */
  function calcIncomeTaxWithLocalMan(taxBaseMan) {
    var b = Math.max(0, Number(taxBaseMan) || 0);
    var nat = 0;
    if (b <= 1400) nat = b * 0.06;
    else if (b <= 5000) nat = b * 0.15 - 126;
    else if (b <= 8800) nat = b * 0.24 - 576;
    else if (b <= 15000) nat = b * 0.35 - 1544;
    else if (b <= 30000) nat = b * 0.38 - 1994;
    else if (b <= 50000) nat = b * 0.40 - 2594;
    else if (b <= 100000) nat = b * 0.42 - 3594;
    else nat = b * 0.45 - 6594;
    return Math.max(0, Math.round(nat * 1.1));
  }

  /**
   * 2026 근로소득공제 (만원 단위)
   */
  function calcEarnedIncomeDeductionMan(salaryMan) {
    var s = Math.max(0, Number(salaryMan) || 0);
    if (s <= 500) return Math.round(s * 0.7);
    if (s <= 1500) return Math.round(350 + (s - 500) * 0.4);
    if (s <= 4500) return Math.round(750 + (s - 1500) * 0.15);
    if (s <= 10000) return Math.round(1200 + (s - 4500) * 0.05);
    return Math.min(2000, Math.round(1475 + (s - 10000) * 0.02));
  }

  /**
   * 2026 법인세 + 지방소득세 10% (2억 이하 9.9%, 2억~200억 20.9%)
   */
  function calcCorpTaxWithLocalMan(corpBaseMan) {
    var b = Math.max(0, Number(corpBaseMan) || 0);
    var nat = 0;
    if (b <= 20000) nat = b * 0.09;
    else nat = 1800 + (b - 20000) * 0.19;
    return Math.max(0, Math.round(nat * 1.1));
  }

  /**
   * 직장가입자 1인 4대보험(국민연금+건보+장기요양+고용, 개인/법인 각각 근사)
   */
  function calcEmployeeSocialInsMan(salaryMan) {
    var s = Math.max(0, Number(salaryMan) || 0);
    if (s <= 0) return { personalMan: 0, companyMan: 0 };
    // 국민연금 월 상한 617만(연 7,404만) × 4.5%
    var pensionBase = Math.min(s, 7404);
    var pension = Math.round(pensionBase * 0.045);
    // 건강보험 3.545% + 장기요양(건보의 12.95%) ≈ 4.004% (연 상한 약 5,400만 적용)
    var health = Math.min(5400, Math.round(s * 0.04004));
    // 대표이사·임원 기준 고용·산재 최소화 반영(근로자/법인 부담 균등 근사)
    var personal = pension + health;
    var company = pension + health + Math.round(s * 0.005);
    return { personalMan: personal, companyMan: company };
  }

  /**
   * 단일 급여 수령자의 근로소득세(지방세 포함)
   */
  function calcSalaryTaxMan(salaryMan, extraDedMan) {
    if (salaryMan <= 0) return 0;
    var earnedDed = calcEarnedIncomeDeductionMan(salaryMan);
    var ins = calcEmployeeSocialInsMan(salaryMan);
    var base = Math.max(0, salaryMan - earnedDed - ins.personalMan - 150 - (extraDedMan || 0));
    var raw = calcIncomeTaxWithLocalMan(base);
    // 근로소득세액공제 근사 (최대 66만~74만)
    var credit = Math.min(66, Math.round(raw * 0.2));
    return Math.max(0, raw - credit);
  }

  /**
   * 개인사업자 vs 법인전환 핵심 손익 비교 엔진
   */
  function calculateCorpVsSole(input) {
    var annualProfitMan = clamp(input.annualProfitMan, 3000, 100000);
    var ceoSalaryMan = clamp(input.ceoSalaryMan, 0, Math.min(annualProfitMan, 30000));
    var spouseSalaryMan = clamp(input.spouseSalaryMan || 0, 0, Math.min(Math.max(0, annualProfitMan - ceoSalaryMan), 15000));
    var dividendMan = clamp(input.dividendMan || 0, 0, 10000);
    var deductionMan = clamp(input.deductionMan || 600, 150, 3000);
    var corpExtraFeeMan = clamp(input.corpExtraFeeMan || 350, 0, 2000);
    var industry = input.industry || "service";

    // === 1. 개인사업자 총 부담 ===
    // 지역가입자 국민연금(상한 7,404만 × 9%) + 건강·장기요양(약 8.01%, 연 상한 5,400만)
    var solePensionMan = Math.round(Math.min(annualProfitMan, 7404) * 0.09);
    var soleHealthMan = Math.min(5400, Math.round(annualProfitMan * 0.0801));
    var soleTaxBaseMan = Math.max(0, annualProfitMan - deductionMan - solePensionMan);
    var soleIncomeTaxMan = calcIncomeTaxWithLocalMan(soleTaxBaseMan);
    var soleTotalBurdenMan = soleIncomeTaxMan + soleHealthMan + solePensionMan;
    var soleNetTakeHomeMan = annualProfitMan - soleTotalBurdenMan;
    var soleEffRatePct = Math.round((soleTotalBurdenMan / annualProfitMan) * 1000) / 10;

    // === 2. 법인전환 총 부담 (세금 + 4대보험 + 추가 기장비) ===
    var ceoIns = calcEmployeeSocialInsMan(ceoSalaryMan);
    var spouseIns = calcEmployeeSocialInsMan(spouseSalaryMan);
    var totalSalaryMan = ceoSalaryMan + spouseSalaryMan;
    var totalCompanyInsMan = ceoIns.companyMan + spouseIns.companyMan;
    var totalPersonalInsMan = ceoIns.personalMan + spouseIns.personalMan;

    // 법인 과세표준 = 순이익 - 임직원 급여 - 법인 4대보험 - 추가 세무기장비
    var corpTaxBaseMan = Math.max(0, annualProfitMan - totalSalaryMan - totalCompanyInsMan - corpExtraFeeMan);
    var corpTaxMan = calcCorpTaxWithLocalMan(corpTaxBaseMan);
    var corpAfterTaxProfitMan = Math.max(0, corpTaxBaseMan - corpTaxMan);

    // 실제 지급 가능한 배당 (세후이익 한도 내)
    var actualDividendMan = Math.min(dividendMan, corpAfterTaxProfitMan);
    // 배당소득세: 2,000만 이하 15.4% 분리과세, 초과분 종합과세 + 추가 건보료 8% 근사
    var divUnder2000 = Math.min(actualDividendMan, 2000);
    var divOver2000 = Math.max(0, actualDividendMan - 2000);
    var divTaxMan = Math.round(divUnder2000 * 0.154);
    var extraDivHealthMan = 0;
    if (divOver2000 > 0) {
      // 초과분은 대표 근로소득과 합산 과세 차액 + 월급 외 소득 건보료 약 8%
      var ceoEarnedDed = calcEarnedIncomeDeductionMan(ceoSalaryMan);
      var baseWithoutDiv = Math.max(0, ceoSalaryMan - ceoEarnedDed - ceoIns.personalMan - deductionMan);
      var taxDelta = calcIncomeTaxWithLocalMan(baseWithoutDiv + divOver2000) - calcIncomeTaxWithLocalMan(baseWithoutDiv);
      divTaxMan += Math.max(Math.round(divOver2000 * 0.154), taxDelta);
      extraDivHealthMan = Math.round(divOver2000 * 0.0801);
    }

    var ceoIncomeTaxMan = calcSalaryTaxMan(ceoSalaryMan, Math.max(0, deductionMan - 150));
    var spouseIncomeTaxMan = calcSalaryTaxMan(spouseSalaryMan, 150);

    var corpTotalTaxOnlyMan = corpTaxMan + ceoIncomeTaxMan + spouseIncomeTaxMan + divTaxMan;
    var corpTotalInsMan = totalCompanyInsMan + totalPersonalInsMan + extraDivHealthMan;
    var corpTotalBurdenMan = corpTotalTaxOnlyMan + corpTotalInsMan + corpExtraFeeMan;
    var corpRetainedMan = Math.max(0, corpAfterTaxProfitMan - actualDividendMan);
    var corpPersonalNetCashMan =
      (totalSalaryMan - ceoIncomeTaxMan - spouseIncomeTaxMan - totalPersonalInsMan) +
      (actualDividendMan - divTaxMan - extraDivHealthMan);
    var corpCombinedWealthMan = corpPersonalNetCashMan + corpRetainedMan;
    var corpEffRatePct = Math.round((corpTotalBurdenMan / annualProfitMan) * 1000) / 10;

    // 순절감액 (양수 = 법인전환 유리, 음수 = 개인사업자 유지 유리)
    var annualSavingMan = soleTotalBurdenMan - corpTotalBurdenMan;
    var fiveYrSavingMan = annualSavingMan * 5;
    var winner = annualSavingMan >= 300 ? "corp" : annualSavingMan <= -200 ? "sole" : "tie";

    // 순이익 5단계 손익분기 시뮬레이션 테이블
    var levels = [6000, 10000, 15000, 20000, 30000];
    var ratioCeo = annualProfitMan > 0 ? ceoSalaryMan / annualProfitMan : 0.4;
    var ratioSpouse = annualProfitMan > 0 ? spouseSalaryMan / annualProfitMan : 0;
    var breakevenRows = levels.map(function (lv) {
      var sPen = Math.round(Math.min(lv, 7404) * 0.09);
      var sHlt = Math.min(5400, Math.round(lv * 0.0801));
      var sTax = calcIncomeTaxWithLocalMan(Math.max(0, lv - deductionMan - sPen));
      var sTot = sTax + sHlt + sPen;

      var cCeo = Math.min(lv, Math.round((lv * Math.min(0.6, Math.max(0.25, ratioCeo))) / 100) * 100);
      var cSp = Math.min(Math.max(0, lv - cCeo), Math.round((lv * ratioSpouse) / 100) * 100);
      var iCeo = calcEmployeeSocialInsMan(cCeo);
      var iSp = calcEmployeeSocialInsMan(cSp);
      var cBase = Math.max(0, lv - cCeo - cSp - iCeo.companyMan - iSp.companyMan - corpExtraFeeMan);
      var cTax = calcCorpTaxWithLocalMan(cBase);
      var cAfter = Math.max(0, cBase - cTax);
      var cDiv = Math.min(2000, cAfter);
      var cTot =
        cTax +
        calcSalaryTaxMan(cCeo, Math.max(0, deductionMan - 150)) +
        calcSalaryTaxMan(cSp, 150) +
        Math.round(cDiv * 0.154) +
        iCeo.companyMan +
        iSp.companyMan +
        iCeo.personalMan +
        iSp.personalMan +
        corpExtraFeeMan;
      var diff = sTot - cTot;
      return {
        profitMan: lv,
        soleBurdenMan: sTot,
        corpBurdenMan: cTot,
        savingMan: diff,
        isCurrent: Math.abs(lv - annualProfitMan) <= 2000
      };
    });

    // 성실신고확인대상 경보(추정 매출 기준 안내)
    var sincereCapLabel =
      industry === "retail"
        ? "도·소매업 연 매출 15억 원 이상"
        : industry === "food"
          ? "제조·음식·숙박업 연 매출 7.5억 원 이상"
          : "서비스·임대·전문직 연 매출 5억 원 이상";

    return {
      annualProfitMan: annualProfitMan,
      ceoSalaryMan: ceoSalaryMan,
      spouseSalaryMan: spouseSalaryMan,
      dividendMan: actualDividendMan,
      deductionMan: deductionMan,
      corpExtraFeeMan: corpExtraFeeMan,
      soleIncomeTaxMan: soleIncomeTaxMan,
      soleHealthMan: soleHealthMan,
      solePensionMan: solePensionMan,
      soleTotalBurdenMan: soleTotalBurdenMan,
      soleNetTakeHomeMan: soleNetTakeHomeMan,
      soleEffRatePct: soleEffRatePct,
      corpTaxMan: corpTaxMan,
      ceoIncomeTaxMan: ceoIncomeTaxMan,
      spouseIncomeTaxMan: spouseIncomeTaxMan,
      divTaxMan: divTaxMan,
      corpTotalTaxOnlyMan: corpTotalTaxOnlyMan,
      corpTotalInsMan: corpTotalInsMan,
      corpTotalBurdenMan: corpTotalBurdenMan,
      corpPersonalNetCashMan: corpPersonalNetCashMan,
      corpRetainedMan: corpRetainedMan,
      corpCombinedWealthMan: corpCombinedWealthMan,
      corpEffRatePct: corpEffRatePct,
      annualSavingMan: annualSavingMan,
      fiveYrSavingMan: fiveYrSavingMan,
      winner: winner,
      breakevenRows: breakevenRows,
      sincereCapLabel: sincereCapLabel
    };
  }

  function formatMan(man) {
    var n = Math.round(Number(man) || 0);
    var sign = n < 0 ? "-" : "";
    var abs = Math.abs(n);
    var eok = Math.floor(abs / 10000);
    var rem = abs % 10000;
    if (eok > 0 && rem > 0) return sign + eok + "억 " + rem.toLocaleString("ko-KR") + "만 원";
    if (eok > 0) return sign + eok + "억 원";
    return sign + rem.toLocaleString("ko-KR") + "만 원";
  }

  function formatManSigned(man) {
    var n = Math.round(Number(man) || 0);
    return (n > 0 ? "+" : "") + formatMan(n);
  }

  var api = {
    PRESETS: PRESETS,
    calcIncomeTaxWithLocalMan: calcIncomeTaxWithLocalMan,
    calcCorpTaxWithLocalMan: calcCorpTaxWithLocalMan,
    calculateCorpVsSole: calculateCorpVsSole,
    formatMan: formatMan
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.ValusCorpVsSoleTaxEngine = api;
  }

  if (typeof document === "undefined") return;

  function mount() {
    var container = document.getElementById("valusCorpSoleRoot");
    if (!container) return;

    var state = Object.assign({}, PRESETS[0]);
    var activePresetId = PRESETS[0].id;

    function buildShareText(res) {
      var verdict =
        res.winner === "corp"
          ? "법인전환 연 " + formatMan(res.annualSavingMan) + " 절감 (5년 " + formatMan(res.fiveYrSavingMan) + ")"
          : res.winner === "sole"
            ? "개인사업자 유지가 연 " + formatMan(Math.abs(res.annualSavingMan)) + " 유리"
            : "개인 vs 법인 손익분기 경계선 (비슷함)";
      return [
        "[2026 개인사업자 vs 법인전환 1초 진단]",
        "1) 연간 순이익 " + formatMan(res.annualProfitMan) + " 기준",
        "2) 개인사업자 총 부담: " + formatMan(res.soleTotalBurdenMan) + " (실효 " + res.soleEffRatePct + "%)",
        "3) 법인전환 총 부담: " + formatMan(res.corpTotalBurdenMan) + " (실효 " + res.corpEffRatePct + "% · 기장비 포함)",
        "4) 판정: " + verdict
      ].join("\n");
    }

    function render() {
      var res = calculateCorpVsSole(state);
      var isCorpWin = res.winner === "corp";
      var pillTone = isCorpWin ? "is-good" : res.winner === "sole" ? "is-warn" : "is-neutral";
      var pillText = isCorpWin
        ? "법인전환 연 " + formatMan(res.annualSavingMan) + " 절감"
        : res.winner === "sole"
          ? "개인 유지 연 " + formatMan(Math.abs(res.annualSavingMan)) + " 유리"
          : "개인·법인 손익분기 구간";

      var presetHtml = PRESETS.map(function (p) {
        var act = p.id === activePresetId ? " is-active" : "";
        return (
          '<button type="button" class="vcst-preset-btn' + act + '" data-preset="' + p.id + '">' +
            '<span class="vcst-preset-title">' + p.label + "</span>" +
            '<span class="vcst-preset-sub">' + p.sub + "</span>" +
          "</button>"
        );
      }).join("");

      var beRows = res.breakevenRows
        .map(function (r) {
          var cls = r.savingMan >= 300 ? "vcst-pos" : r.savingMan <= -200 ? "vcst-neg" : "";
          var rec = r.savingMan >= 300 ? "법인 우위" : r.savingMan <= -200 ? "개인 유지" : "경계선";
          return (
            '<tr' + (r.isCurrent ? ' class="vcst-row-current"' : "") + ">" +
              "<td><strong>" + formatMan(r.profitMan) + "</strong>" + (r.isCurrent ? ' <span class="vcst-mini-tag">현재</span>' : "") + "</td>" +
              "<td>" + formatMan(r.soleBurdenMan) + "</td>" +
              "<td>" + formatMan(r.corpBurdenMan) + "</td>" +
              '<td class="' + cls + '"><strong>' + formatManSigned(r.savingMan) + "</strong></td>" +
              '<td><span class="vcst-badge-sm ' + (r.savingMan >= 300 ? "is-corp" : "is-sole") + '">' + rec + "</span></td>" +
            "</tr>"
          );
        })
        .join("");

      container.innerHTML =
        '<section class="vcst-hero">' +
          '<div class="vcst-hero-top">' +
            '<span class="vcst-badge">2026 개인 vs 법인전환 판정</span>' +
            '<span class="vcst-pill ' + pillTone + '">' + pillText + "</span>" +
          "</div>" +
          '<h1 class="vcst-title">순이익 얼마부터 법인전환이 이득일까?<br />세금·건보료·급여배당 1초 손익분기</h1>' +
          '<p class="vcst-subtitle">2026 종소세(6~45%)·법인세(9.9%/20.9%)·4대보험·배당 2,000만 분리과세와 추가 세무기장비까지 모두 반영해 진짜 순절세액을 계산합니다.</p>' +
          '<div class="vcst-presets">' + presetHtml + "</div>" +
        "</section>" +

        '<section class="vcst-kpi-grid" aria-label="핵심 비교 지표">' +
          '<article class="vcst-kpi-card is-primary">' +
            '<div class="vcst-kpi-label">법인전환 시 연간 순절감액</div>' +
            '<div class="vcst-kpi-val vcst-val-strong">' + formatManSigned(res.annualSavingMan) + "</div>" +
            '<div class="vcst-kpi-sub">5년 누적 ' + formatManSigned(res.fiveYrSavingMan) + " (기장비 반영)</div>" +
          "</article>" +
          '<article class="vcst-kpi-card">' +
            '<div class="vcst-kpi-label">개인사업자 총 부담</div>' +
            '<div class="vcst-kpi-val vcst-val-strong">' + formatMan(res.soleTotalBurdenMan) + "</div>" +
            '<div class="vcst-kpi-sub">실효 ' + res.soleEffRatePct + "% (종소세 " + formatMan(res.soleIncomeTaxMan) + ")</div>" +
          "</article>" +
          '<article class="vcst-kpi-card">' +
            '<div class="vcst-kpi-label">법인전환 총 부담</div>' +
            '<div class="vcst-kpi-val vcst-val-strong">' + formatMan(res.corpTotalBurdenMan) + "</div>" +
            '<div class="vcst-kpi-sub">실효 ' + res.corpEffRatePct + "% (법인세 " + formatMan(res.corpTaxMan) + ")</div>" +
          "</article>" +
          '<article class="vcst-kpi-card">' +
            '<div class="vcst-kpi-label">법인 개인실수령 + 사내유보</div>' +
            '<div class="vcst-kpi-val vcst-val-strong">' + formatMan(res.corpCombinedWealthMan) + "</div>" +
            '<div class="vcst-kpi-sub">개인 ' + formatMan(res.corpPersonalNetCashMan) + " + 유보 " + formatMan(res.corpRetainedMan) + "</div>" +
          "</article>" +
        "</section>" +

        '<div class="vcst-main-grid">' +
          '<section class="vcst-panel" aria-label="사업 소득 및 법인 설계 입력">' +
            '<h2 class="vcst-panel-title">1. 연간 순이익 &amp; 법인 급여·배당 설계</h2>' +
            '<div class="vcst-seg-wrap">' +
              '<span class="vcst-field-label">업종 구분 (성실신고확인 기준 참고)</span>' +
              '<div class="vcst-seg">' +
                '<button type="button" class="vcst-seg-btn' + (state.industry === "service" ? " is-active" : "") + '" data-ind="service">서비스·IT·임대 (5억)</button>' +
                '<button type="button" class="vcst-seg-btn' + (state.industry === "food" ? " is-active" : "") + '" data-ind="food">제조·음식 (7.5억)</button>' +
                '<button type="button" class="vcst-seg-btn' + (state.industry === "retail" ? " is-active" : "") + '" data-ind="retail">도·소매업 (15억)</button>' +
              "</div>" +
            "</div>" +
            '<div class="vcst-slider-list">' +
              renderSlider("annualProfitMan", "연간 사업 순이익 (매출 - 경비)", state.annualProfitMan, 4000, 50000, 500, formatMan(state.annualProfitMan)) +
              renderSlider("ceoSalaryMan", "대표이사 연봉 (법인 손금 인정)", state.ceoSalaryMan, 0, Math.min(state.annualProfitMan, 20000), 200, formatMan(state.ceoSalaryMan)) +
              renderSlider("spouseSalaryMan", "가족(배우자) 임직원 급여 분산", state.spouseSalaryMan, 0, Math.min(Math.max(0, state.annualProfitMan - state.ceoSalaryMan), 10000), 200, formatMan(state.spouseSalaryMan)) +
              renderSlider("dividendMan", "연 배당금 (2,000만 이하 15.4% 분리과세!)", state.dividendMan, 0, 5000, 200, formatMan(state.dividendMan)) +
              renderSlider("deductionMan", "개인 소득공제 (노란우산·연금 등)", state.deductionMan, 150, 2000, 50, formatMan(state.deductionMan)) +
              renderSlider("corpExtraFeeMan", "법인 운영 추가 기장·조정비 (연간)", state.corpExtraFeeMan, 0, 1000, 50, formatMan(state.corpExtraFeeMan)) +
            "</div>" +
          "</section>" +

          '<section class="vcst-panel" aria-label="세부 항목별 정밀 해부">' +
            '<h2 class="vcst-panel-title">2. 개인사업자 vs 법인전환 항목 해부</h2>' +
            '<div class="vcst-compare-box">' +
              '<div class="vcst-col">' +
                '<div class="vcst-col-title">개인사업자</div>' +
                renderRow("종합소득세+지방세", formatMan(res.soleIncomeTaxMan)) +
                renderRow("지역 건강·장기요양", formatMan(res.soleHealthMan)) +
                renderRow("지역 국민연금", formatMan(res.solePensionMan)) +
                renderRow("추가 세무비용", "0원") +
                renderRow("총 부담 합계", formatMan(res.soleTotalBurdenMan), true) +
              "</div>" +
              '<div class="vcst-col is-highlight">' +
                '<div class="vcst-col-title">법인전환</div>' +
                renderRow("법인세 (9.9%/20.9%)", formatMan(res.corpTaxMan)) +
                renderRow("임직원 근로소득세", formatMan(res.ceoIncomeTaxMan + res.spouseIncomeTaxMan)) +
                renderRow("배당소득세 (15.4%+)", formatMan(res.divTaxMan)) +
                renderRow("4대보험 (개인+법인)", formatMan(res.corpTotalInsMan)) +
                renderRow("추가 기장·조정비", formatMan(res.corpExtraFeeMan)) +
                renderRow("총 부담 합계", formatMan(res.corpTotalBurdenMan), true) +
              "</div>" +
            "</div>" +

            '<div class="vcst-callout">' +
              "<strong>법인전환 전 3대 현실 방어선</strong>" +
              "<ul>" +
                "<li><b>가지급금 금지:</b> 법인 통장에서 대표가 임의로 돈을 빼 쓰면 연 4.6% 인정이자·상여처분 폭탄이 붙습니다.</li>" +
                "<li><b>배당 2,000만 활용:</b> 연 2,000만 원 이하 배당은 15.4% 분리과세로 건보료 추가 없이 현금을 인출할 수 있습니다.</li>" +
                "<li><b>성실신고확인 기준:</b> " + res.sincereCapLabel + " 도달 전 미리 법인전환 일정을 검토하세요.</li>" +
              "</ul>" +
            "</div>" +

            '<div class="vcst-actions">' +
              '<button type="button" class="vcst-btn-primary" id="vcstCopyBtn">스레드·카톡 공유용 요약 복사</button>' +
              '<a class="vcst-btn-ghost" href="./freelancer-tax-sim.html">프리랜서 종소세 →</a>' +
            "</div>" +
            '<div class="vcst-toast" id="vcstToast" aria-live="polite"></div>' +
          "</section>" +
        "</div>" +

        '<section class="vcst-panel vcst-table-panel" aria-label="순이익 구간별 손익분기표">' +
          '<div class="vcst-table-head">' +
            '<h2 class="vcst-panel-title">3. 순이익 6,000만 ~ 3억 손익분기 구간표</h2>' +
            '<span class="vcst-hint">보통 순이익 1억~1.3억 구간에서 법인전환 골든 크로스가 발생합니다</span>' +
          "</div>" +
          '<div class="vcst-table-scroll">' +
            '<table class="vcst-table">' +
              "<thead><tr><th>연간 순이익</th><th>개인 총 부담</th><th>법인 총 부담</th><th>연 순절감액</th><th>추천 방향</th></tr></thead>" +
              "<tbody>" + beRows + "</tbody>" +
            "</table>" +
          "</div>" +
        "</section>";

      bindEvents(res);
    }

    function renderSlider(field, label, val, min, max, step, displayVal) {
      return (
        '<div class="vcst-slider-item">' +
          '<div class="vcst-slider-head"><label for="vcst_' + field + '">' + label + '</label><span class="vcst-val-strong">' + displayVal + "</span></div>" +
          '<input id="vcst_' + field + '" type="range" class="vcst-range" data-range="' + field + '" min="' + min + '" max="' + max + '" step="' + step + '" value="' + val + '" />' +
        "</div>"
      );
    }

    function renderRow(label, val, strong) {
      return (
        '<div class="vcst-bd-row' + (strong ? " is-strong" : "") + '">' +
          "<span>" + label + "</span>" +
          '<strong class="vcst-val-strong">' + val + "</strong>" +
        "</div>"
      );
    }

    function bindEvents(res) {
      container.querySelectorAll("[data-preset]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var id = btn.getAttribute("data-preset");
          var found = PRESETS.find(function (x) { return x.id === id; });
          if (found) {
            activePresetId = found.id;
            state = Object.assign({}, found);
            render();
          }
        });
      });

      container.querySelectorAll("[data-ind]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          activePresetId = "";
          state.industry = btn.getAttribute("data-ind");
          render();
        });
      });

      container.querySelectorAll("[data-range]").forEach(function (inp) {
        inp.addEventListener("input", function () {
          var f = inp.getAttribute("data-range");
          activePresetId = "";
          state[f] = Number(inp.value);
          if (state.ceoSalaryMan > state.annualProfitMan) {
            state.ceoSalaryMan = state.annualProfitMan;
          }
          if (state.ceoSalaryMan + state.spouseSalaryMan > state.annualProfitMan) {
            state.spouseSalaryMan = Math.max(0, state.annualProfitMan - state.ceoSalaryMan);
          }
          render();
        });
      });

      var copyBtn = document.getElementById("vcstCopyBtn");
      var toast = document.getElementById("vcstToast");
      if (copyBtn) {
        copyBtn.addEventListener("click", function () {
          var txt = buildShareText(res);
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(txt).then(function () {
              if (toast) toast.textContent = "손익분기 요약을 클립보드에 복사했습니다.";
            }).catch(function () {
              if (toast) toast.textContent = "복사 권한이 없어 직접 복사해 주세요.";
            });
          } else if (toast) {
            toast.textContent = "이 브라우저에서는 수동 복사를 지원합니다.";
          }
        });
      }
    }

    render();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mount);
  } else {
    mount();
  }
})(typeof window !== "undefined" ? window : globalThis);
