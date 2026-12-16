/**
 * VALUS LAB — 2026 재건축·재개발 추가분담금 · 비례율 · 권리가액 · 조합원 vs 일반분양 1초 손익 시뮬레이터
 * 100% 브라우저 로컬 연산 (외부 API 0원 · 개인정보 서버 미전송)
 */
(function (root) {
  "use strict";

  var PRESETS = [
    {
      id: "mokdong_84",
      label: "목동·여의도 84㎡ 표준",
      sub: "감정 8.5억 · 매수 12억 · 비례 100%",
      projectType: "reconstruction",
      memberType: "successor",
      appraisalMan: 85000,
      purchaseMan: 120000,
      propRatePct: 100,
      memberPriceMan: 125000,
      generalPriceMan: 155000,
      expectedMarketMan: 195000,
      moveLtvPct: 50,
      buildYears: 4,
      moveRatePct: 4.2,
      interestFree: false,
      holdYears: 10,
      oneHouseLong: true,
      jaechohwanGainMan: 12000
    },
    {
      id: "bundang_1st",
      label: "1기 신도시 분당 통합",
      sub: "감정 6.5억 · 매수 9.5억 · 비례 90%",
      projectType: "reconstruction",
      memberType: "original",
      appraisalMan: 65000,
      purchaseMan: 95000,
      propRatePct: 90,
      memberPriceMan: 105000,
      generalPriceMan: 128000,
      expectedMarketMan: 152000,
      moveLtvPct: 50,
      buildYears: 5,
      moveRatePct: 4.2,
      interestFree: false,
      holdYears: 15,
      oneHouseLong: true,
      jaechohwanGainMan: 9500
    },
    {
      id: "redev_villa",
      label: "서울 재개발 빌라 입주권",
      sub: "감정 3.5억 · 매수 5.8억 · 비례 105%",
      projectType: "redevelopment",
      memberType: "successor",
      appraisalMan: 35000,
      purchaseMan: 58000,
      propRatePct: 105,
      memberPriceMan: 85000,
      generalPriceMan: 112000,
      expectedMarketMan: 138000,
      moveLtvPct: 50,
      buildYears: 4,
      moveRatePct: 4.3,
      interestFree: true,
      holdYears: 6,
      oneHouseLong: true,
      jaechohwanGainMan: 0
    },
    {
      id: "cost_shock_75",
      label: "공사비 급등 비례율 75%",
      sub: "감정 8.5억 · 비례 75% 스트레스",
      projectType: "reconstruction",
      memberType: "successor",
      appraisalMan: 85000,
      purchaseMan: 120000,
      propRatePct: 75,
      memberPriceMan: 125000,
      generalPriceMan: 155000,
      expectedMarketMan: 185000,
      moveLtvPct: 45,
      buildYears: 5,
      moveRatePct: 4.5,
      interestFree: false,
      holdYears: 6,
      oneHouseLong: false,
      jaechohwanGainMan: 15000
    }
  ];

  function clamp(v, min, max) {
    var n = Number(v);
    if (!isFinite(n)) return min;
    return Math.min(max, Math.max(min, n));
  }

  /**
   * 1주택 기준 일반분양 취득세율(지방교육세·농특세 포함 근사, 전용 84㎡ 기준)
   */
  function calcGeneralAcqTaxMan(priceMan) {
    var p = Math.max(0, Number(priceMan) || 0);
    if (p <= 60000) {
      return Math.round(p * 0.011);
    }
    if (p <= 90000) {
      // 6억~9억 선형 구간: (가격(억)*2/3 - 3)% × 1.1
      var eok = p / 10000;
      var basePct = (eok * 2) / 3 - 3;
      return Math.round(p * (basePct / 100) * 1.1);
    }
    return Math.round(p * 0.033);
  }

  /**
   * 2024.03 시행 개정 재건축초과이익환수법(재초환) 조합원 1인당 부담금 간이 계산
   * - 재개발은 0원 (적용 제외)
   * - 면제 기준: 8,000만 원 이하 0원
   * - 구간(5,000만 단위): ~1.3억(10%), ~1.8억(20%), ~2.3억(30%), ~2.8억(40%), 2.8억 초과(50%)
   * - 1세대 1주택 장기보유 감면: 6년 10% ~ 20년 이상 최대 70%
   */
  function calcJaechohwanMan(projectType, excessGainMan, oneHouseLong, holdYears) {
    if (projectType !== "reconstruction") {
      return { rawMan: 0, discountPct: 0, finalMan: 0 };
    }
    var g = Math.max(0, Number(excessGainMan) || 0);
    if (g <= 8000) {
      return { rawMan: 0, discountPct: 0, finalMan: 0 };
    }
    var raw = 0;
    if (g <= 13000) {
      raw = (g - 8000) * 0.1;
    } else if (g <= 18000) {
      raw = 500 + (g - 13000) * 0.2;
    } else if (g <= 23000) {
      raw = 1500 + (g - 18000) * 0.3;
    } else if (g <= 28000) {
      raw = 3000 + (g - 23000) * 0.4;
    } else {
      raw = 5000 + (g - 28000) * 0.5;
    }
    var discPct = 0;
    if (oneHouseLong) {
      var hy = clamp(holdYears, 0, 30);
      if (hy >= 20) discPct = 70;
      else if (hy >= 15) discPct = 60;
      else if (hy >= 10) discPct = 50;
      else if (hy >= 9) discPct = 40;
      else if (hy >= 8) discPct = 30;
      else if (hy >= 7) discPct = 20;
      else if (hy >= 6) discPct = 10;
    }
    var rawRound = Math.round(raw);
    var finalRound = Math.round(rawRound * (1 - discPct / 100));
    return {
      rawMan: rawRound,
      discountPct: discPct,
      finalMan: finalRound
    };
  }

  /**
   * 재건축·재개발 핵심 손익 계산 엔진
   */
  function calculateReconstruction(input) {
    var projectType = input.projectType === "redevelopment" ? "redevelopment" : "reconstruction";
    var memberType = input.memberType === "original" ? "original" : "successor";
    var appraisalMan = clamp(input.appraisalMan, 5000, 500000);
    var purchaseMan = clamp(input.purchaseMan, 5000, 600000);
    var propRatePct = clamp(input.propRatePct, 50, 150);
    var memberPriceMan = clamp(input.memberPriceMan, 10000, 500000);
    var generalPriceMan = clamp(input.generalPriceMan, 10000, 600000);
    var expectedMarketMan = clamp(input.expectedMarketMan, 10000, 700000);
    var moveLtvPct = clamp(input.moveLtvPct, 0, 70);
    var buildYears = clamp(input.buildYears, 1, 10);
    var moveRatePct = clamp(input.moveRatePct, 0, 10);
    var interestFree = Boolean(input.interestFree);
    var holdYears = clamp(input.holdYears, 0, 30);
    var oneHouseLong = Boolean(input.oneHouseLong);
    var jaechohwanGainMan = clamp(input.jaechohwanGainMan, 0, 60000);

    // 1. 권리가액 & 추가분담금 (음수면 환급금)
    var rightsValueMan = Math.round(appraisalMan * (propRatePct / 100));
    var contribMan = memberPriceMan - rightsValueMan;
    var premiumMan = purchaseMan - appraisalMan;

    // 2. 이주비 대출 & 공사기간 금융비용
    var moveLoanMan = Math.round(appraisalMan * (moveLtvPct / 100));
    var moveInterestMan = interestFree
      ? 0
      : Math.round(moveLoanMan * (moveRatePct / 100) * buildYears);

    // 3. 취득세(조합원 vs 일반분양)
    // 승계조합원: 입주권(토지) 취득세 4.6% + 준공 시 추가분담금 원시취득세 2.96%
    // 원조합원: 기존 보유 주택분 제외, 준공 시 추가분담금(증가 건축물) 원시취득세 2.96%
    var positiveContrib = Math.max(0, contribMan);
    var memberAcqTaxMan =
      memberType === "successor"
        ? Math.round(purchaseMan * 0.046 + positiveContrib * 0.0296)
        : Math.round(positiveContrib * 0.0296 + 250);
    var generalAcqTaxMan = calcGeneralAcqTaxMan(generalPriceMan);

    // 4. 재초환 부담금
    var jaechohwan = calcJaechohwanMan(
      projectType,
      jaechohwanGainMan,
      oneHouseLong,
      holdYears
    );

    // 5. 총 투자원가 (조합원 vs 일반분양)
    var memberTotalCostMan =
      purchaseMan + contribMan + moveInterestMan + memberAcqTaxMan + jaechohwan.finalMan;
    var generalTotalCostMan = generalPriceMan + generalAcqTaxMan;

    // 6. 신축 시세 대비 안전마진 & ROI
    var memberMarginMan = expectedMarketMan - memberTotalCostMan;
    var generalMarginMan = expectedMarketMan - generalTotalCostMan;
    var memberRoiPct =
      memberTotalCostMan > 0
        ? Math.round((memberMarginMan / memberTotalCostMan) * 1000) / 10
        : 0;
    var generalRoiPct =
      generalTotalCostMan > 0
        ? Math.round((generalMarginMan / generalTotalCostMan) * 1000) / 10
        : 0;

    // 7. 조합원 vs 일반분양 유불리(양수 = 조합원 입주권이 일반분양보다 저렴)
    var advantageOverGeneralMan = generalTotalCostMan - memberTotalCostMan;

    // 8. 초기 실투자금 (매수가 - 이주비대출 + 초기 입주권 취득세)
    var initialAcqMan = memberType === "successor" ? Math.round(purchaseMan * 0.046) : 0;
    var initialCashMan = Math.max(0, purchaseMan - moveLoanMan + initialAcqMan);

    // 9. 적정 매수 상한가 (일반분양 총원가와 같아지는 매수가 역산)
    // purchase*(1 + taxRate) + contrib + moveInterest + contribTax + jaechohwan = generalTotalCostMan
    var taxMult = memberType === "successor" ? 1.046 : 1.0;
    var fixedOthers =
      contribMan +
      moveInterestMan +
      Math.round(positiveContrib * 0.0296) +
      (memberType === "original" ? 250 : 0) +
      jaechohwan.finalMan;
    var breakEvenPurchaseMan = Math.max(
      0,
      Math.round((generalTotalCostMan - fixedOthers) / taxMult)
    );

    // 10. 비례율 민감도 5단계 스트레스 테이블 (110%, 100%, 90%, 80%, 70%)
    var rates = [110, 100, 90, 80, 70];
    var sensitivity = rates.map(function (r) {
      var rv = Math.round(appraisalMan * (r / 100));
      var cb = memberPriceMan - rv;
      var posCb = Math.max(0, cb);
      var tax =
        memberType === "successor"
          ? Math.round(purchaseMan * 0.046 + posCb * 0.0296)
          : Math.round(posCb * 0.0296 + 250);
      var tot = purchaseMan + cb + moveInterestMan + tax + jaechohwan.finalMan;
      var margin = expectedMarketMan - tot;
      var vsGen = generalTotalCostMan - tot;
      return {
        propRatePct: r,
        rightsValueMan: rv,
        contribMan: cb,
        totalCostMan: tot,
        marginMan: margin,
        vsGeneralMan: vsGen,
        isCurrent: Math.abs(r - propRatePct) <= 4
      };
    });

    // 11. 신호등 등급 판정
    var grade = "A";
    var gradeLabel = "안전마진 우수";
    var gradeTone = "good";
    if (memberMarginMan < 0) {
      grade = "D";
      gradeLabel = "고점 진입 경계";
      gradeTone = "danger";
    } else if (advantageOverGeneralMan < -5000 || memberRoiPct < 10) {
      grade = "C";
      gradeLabel = "일반분양 대비 부담";
      gradeTone = "warn";
    } else if (advantageOverGeneralMan >= 10000 && memberRoiPct >= 20) {
      grade = "S";
      gradeLabel = "조합원 압도적 우위";
      gradeTone = "good";
    }

    return {
      projectType: projectType,
      memberType: memberType,
      appraisalMan: appraisalMan,
      purchaseMan: purchaseMan,
      propRatePct: propRatePct,
      memberPriceMan: memberPriceMan,
      generalPriceMan: generalPriceMan,
      expectedMarketMan: expectedMarketMan,
      rightsValueMan: rightsValueMan,
      contribMan: contribMan,
      premiumMan: premiumMan,
      moveLoanMan: moveLoanMan,
      moveInterestMan: moveInterestMan,
      memberAcqTaxMan: memberAcqTaxMan,
      generalAcqTaxMan: generalAcqTaxMan,
      jaechohwan: jaechohwan,
      memberTotalCostMan: memberTotalCostMan,
      generalTotalCostMan: generalTotalCostMan,
      memberMarginMan: memberMarginMan,
      generalMarginMan: generalMarginMan,
      memberRoiPct: memberRoiPct,
      generalRoiPct: generalRoiPct,
      advantageOverGeneralMan: advantageOverGeneralMan,
      initialCashMan: initialCashMan,
      breakEvenPurchaseMan: breakEvenPurchaseMan,
      deltaPer10PctPropMan: Math.round(appraisalMan * 0.1),
      sensitivity: sensitivity,
      grade: grade,
      gradeLabel: gradeLabel,
      gradeTone: gradeTone
    };
  }

  function formatMan(man) {
    var n = Math.round(Number(man) || 0);
    var sign = n < 0 ? "-" : "";
    var abs = Math.abs(n);
    var eok = Math.floor(abs / 10000);
    var rem = abs % 10000;
    if (eok > 0 && rem > 0) {
      return sign + eok + "억 " + rem.toLocaleString("ko-KR") + "만 원";
    }
    if (eok > 0) {
      return sign + eok + "억 원";
    }
    return sign + rem.toLocaleString("ko-KR") + "만 원";
  }

  function formatManShort(man) {
    var n = Math.round(Number(man) || 0);
    var sign = n < 0 ? "-" : n > 0 ? "+" : "";
    var abs = Math.abs(n);
    var eok = Math.floor(abs / 10000);
    var rem = abs % 10000;
    if (eok > 0 && rem > 0) {
      return sign + eok + "억 " + rem.toLocaleString("ko-KR") + "만";
    }
    if (eok > 0) {
      return sign + eok + "억";
    }
    return sign + rem.toLocaleString("ko-KR") + "만";
  }

  var api = {
    PRESETS: PRESETS,
    calcGeneralAcqTaxMan: calcGeneralAcqTaxMan,
    calcJaechohwanMan: calcJaechohwanMan,
    calculateReconstruction: calculateReconstruction,
    formatMan: formatMan,
    formatManShort: formatManShort
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.ValusReconstructionContribEngine = api;
  }

  // 브라우저 UI 마운트
  if (typeof document === "undefined") return;

  function mount() {
    var container = document.getElementById("valusReconstructionRoot");
    if (!container) return;

    var state = Object.assign({}, PRESETS[0]);
    var activePresetId = PRESETS[0].id;

    function buildShareText(res) {
      var kind = res.projectType === "reconstruction" ? "재건축" : "재개발";
      var contribLabel =
        res.contribMan >= 0
          ? "추가분담금 " + formatMan(res.contribMan)
          : "환급금 " + formatMan(Math.abs(res.contribMan));
      var vsLabel =
        res.advantageOverGeneralMan >= 0
          ? "일반분양보다 " + formatMan(res.advantageOverGeneralMan) + " 유리"
          : "일반분양보다 " + formatMan(Math.abs(res.advantageOverGeneralMan)) + " 부담";
      return [
        "[" + kind + " 분담금 1초 시뮬 결과]",
        "1) 감정가 " + formatMan(res.appraisalMan) + " × 비례율 " + res.propRatePct + "% = 권리가액 " + formatMan(res.rightsValueMan),
        "2) 조합원가 " + formatMan(res.memberPriceMan) + " 기준 → " + contribLabel,
        "3) 총 투자원가 " + formatMan(res.memberTotalCostMan) + " (" + vsLabel + ")",
        "4) 비례율 10%p 하락 시 분담금 +" + formatMan(res.deltaPer10PctPropMan) + " 즉시 증가!"
      ].join("\n");
    }

    function render() {
      var res = calculateReconstruction(state);
      var isRefund = res.contribMan < 0;
      var vsPositive = res.advantageOverGeneralMan >= 0;
      var marginPositive = res.memberMarginMan >= 0;

      var presetHtml = PRESETS.map(function (p) {
        var active = p.id === activePresetId ? " is-active" : "";
        return (
          '<button type="button" class="vrcs-preset-btn' + active + '" data-preset="' + p.id + '">' +
            '<span class="vrcs-preset-title">' + p.label + "</span>" +
            '<span class="vrcs-preset-sub">' + p.sub + "</span>" +
          "</button>"
        );
      }).join("");

      var sensRows = res.sensitivity
        .map(function (row) {
          var hl = row.isCurrent ? ' class="vrcs-row-current"' : "";
          var contribTxt = row.contribMan < 0 ? "환급 " + formatMan(Math.abs(row.contribMan)) : formatMan(row.contribMan);
          var vsCls = row.vsGeneralMan >= 0 ? "vrcs-pos" : "vrcs-neg";
          var vsTxt =
            row.vsGeneralMan >= 0
              ? "조합원 " + formatManShort(row.vsGeneralMan) + " 유리"
              : "일반분양 " + formatManShort(Math.abs(row.vsGeneralMan)) + " 유리";
          return (
            "<tr" + hl + ">" +
              "<td><strong>" + row.propRatePct + "%</strong>" + (row.isCurrent ? ' <span class="vrcs-mini-tag">현재</span>' : "") + "</td>" +
              "<td>" + formatMan(row.rightsValueMan) + "</td>" +
              "<td><strong>" + contribTxt + "</strong></td>" +
              "<td>" + formatMan(row.totalCostMan) + "</td>" +
              '<td class="' + vsCls + '">' + vsTxt + "</td>" +
            "</tr>"
          );
        })
        .join("");

      // 비교 막대 비율 계산
      var maxBar = Math.max(res.memberTotalCostMan, res.generalTotalCostMan, res.expectedMarketMan, 1);
      var memPct = Math.min(100, Math.round((res.memberTotalCostMan / maxBar) * 100));
      var genPct = Math.min(100, Math.round((res.generalTotalCostMan / maxBar) * 100));
      var mktPct = Math.min(100, Math.round((res.expectedMarketMan / maxBar) * 100));

      container.innerHTML =
        '<section class="vrcs-hero">' +
          '<div class="vrcs-hero-top">' +
            '<span class="vrcs-badge">2026 재건축·재개발 분담금 판정</span>' +
            '<span class="vrcs-grade-pill is-' + res.gradeTone + '">' + res.grade + "등급 · " + res.gradeLabel + "</span>" +
          "</div>" +
          '<h1 class="vrcs-title">내 아파트 재건축·재개발,<br />추가분담금과 일반분양 승부는?</h1>' +
          '<p class="vrcs-subtitle">감정가·프리미엄(P)·비례율만 조절하면 권리가액, 추가분담금, 취득세·이주비 이자, 재초환과 공사비 상승 충격까지 1초 만에 계산합니다.</p>' +
          '<div class="vrcs-presets" role="group" aria-label="실전 시나리오 프리셋">' + presetHtml + "</div>" +
        "</section>" +

        '<section class="vrcs-kpi-grid" aria-label="핵심 판정 지표">' +
          '<article class="vrcs-kpi-card is-primary">' +
            '<div class="vrcs-kpi-label">' + (isRefund ? "예상 환급금" : "예상 추가분담금") + "</div>" +
            '<div class="vrcs-kpi-val vrcs-val-strong">' + formatMan(Math.abs(res.contribMan)) + "</div>" +
            '<div class="vrcs-kpi-sub">권리가액 ' + formatMan(res.rightsValueMan) + " (비례율 " + res.propRatePct + "%)</div>" +
          "</article>" +
          '<article class="vrcs-kpi-card">' +
            '<div class="vrcs-kpi-label">조합원 총 투자원가</div>' +
            '<div class="vrcs-kpi-val vrcs-val-strong">' + formatMan(res.memberTotalCostMan) + "</div>" +
            '<div class="vrcs-kpi-sub">매수가 + 분담금 + 취득세·이자·재초환</div>' +
          "</article>" +
          '<article class="vrcs-kpi-card">' +
            '<div class="vrcs-kpi-label">신축 시세 안전마진</div>' +
            '<div class="vrcs-kpi-val vrcs-val-strong ' + (marginPositive ? "vrcs-pos" : "vrcs-neg") + '">' + formatManShort(res.memberMarginMan) + "</div>" +
            '<div class="vrcs-kpi-sub">총원가 대비 수익률 ' + res.memberRoiPct + "%</div>" +
          "</article>" +
          '<article class="vrcs-kpi-card">' +
            '<div class="vrcs-kpi-label">조합원 vs 일반분양</div>' +
            '<div class="vrcs-kpi-val vrcs-val-strong ' + (vsPositive ? "vrcs-pos" : "vrcs-neg") + '">' +
              (vsPositive ? "조합원 " + formatManShort(res.advantageOverGeneralMan) : "일반 " + formatManShort(Math.abs(res.advantageOverGeneralMan))) +
            "</div>" +
            '<div class="vrcs-kpi-sub">일반분양 총원가 ' + formatMan(res.generalTotalCostMan) + "</div>" +
          "</article>" +
        "</section>" +

        '<div class="vrcs-main-grid">' +
          '<section class="vrcs-panel" aria-label="조건 입력 패널">' +
            '<h2 class="vrcs-panel-title">1. 사업 조건 &amp; 비례율 설정</h2>' +

            '<div class="vrcs-toggle-row">' +
              '<div class="vrcs-toggle-group">' +
                '<span class="vrcs-field-label">정비사업 유형</span>' +
                '<div class="vrcs-seg">' +
                  '<button type="button" class="vrcs-seg-btn' + (state.projectType === "reconstruction" ? " is-active" : "") + '" data-field="projectType" data-val="reconstruction">재건축 (아파트)</button>' +
                  '<button type="button" class="vrcs-seg-btn' + (state.projectType === "redevelopment" ? " is-active" : "") + '" data-field="projectType" data-val="redevelopment">재개발 (재초환 면제)</button>' +
                "</div>" +
              "</div>" +
              '<div class="vrcs-toggle-group">' +
                '<span class="vrcs-field-label">조합원 구분</span>' +
                '<div class="vrcs-seg">' +
                  '<button type="button" class="vrcs-seg-btn' + (state.memberType === "successor" ? " is-active" : "") + '" data-field="memberType" data-val="successor">승계조합원 (입주권 매수)</button>' +
                  '<button type="button" class="vrcs-seg-btn' + (state.memberType === "original" ? " is-active" : "") + '" data-field="memberType" data-val="original">원조합원 (기존 보유)</button>' +
                "</div>" +
              "</div>" +
            "</div>" +

            '<div class="vrcs-slider-list">' +
              renderSlider("appraisalMan", "종전자산 감정평가액", state.appraisalMan, 10000, 250000, 1000, formatMan(state.appraisalMan)) +
              renderSlider("purchaseMan", "현재 매수가 / 시세 (프리미엄 " + formatManShort(res.premiumMan) + ")", state.purchaseMan, 15000, 350000, 1000, formatMan(state.purchaseMan)) +
              renderSlider("propRatePct", "예상 비례율 (공사비 반영 핵심 변수)", state.propRatePct, 60, 130, 1, state.propRatePct + "%") +
              renderSlider("memberPriceMan", "조합원 분양가 (희망 평형)", state.memberPriceMan, 30000, 300000, 1000, formatMan(state.memberPriceMan)) +
              renderSlider("generalPriceMan", "일반 분양가 (비교 기준)", state.generalPriceMan, 35000, 350000, 1000, formatMan(state.generalPriceMan)) +
              renderSlider("expectedMarketMan", "입주 시 예상 신축 시세", state.expectedMarketMan, 40000, 450000, 1000, formatMan(state.expectedMarketMan)) +
            "</div>" +

            '<div class="vrcs-sub-box">' +
              '<h3 class="vrcs-sub-title">이주비 대출 &amp; 재초환 세부 조건</h3>' +
              '<div class="vrcs-mini-grid">' +
                renderSlider("moveLtvPct", "이주비 LTV", state.moveLtvPct, 0, 60, 5, state.moveLtvPct + "% (" + formatMan(res.moveLoanMan) + ")") +
                renderSlider("buildYears", "이주~입주 공사기간", state.buildYears, 2, 7, 1, state.buildYears + "년") +
                renderSlider("moveRatePct", "이주비 금리", state.moveRatePct, 2.5, 7.0, 0.1, state.moveRatePct.toFixed(1) + "%") +
                (state.projectType === "reconstruction"
                  ? renderSlider("jaechohwanGainMan", "1인당 초과이익 추산 (8천만 면제)", state.jaechohwanGainMan, 0, 35000, 500, formatMan(state.jaechohwanGainMan))
                  : '<div class="vrcs-exempt-note">재개발 사업은 재건축초과이익환수제(재초환) 부과 대상에서 제외됩니다 (0원).</div>') +
              "</div>" +
              '<div class="vrcs-check-row">' +
                '<label class="vrcs-check-item">' +
                  '<input type="checkbox" data-check="interestFree"' + (state.interestFree ? " checked" : "") + " />" +
                  "<span>이주비 무이자 조건 (시공사 대여)</span>" +
                "</label>" +
                (state.projectType === "reconstruction"
                  ? '<label class="vrcs-check-item">' +
                      '<input type="checkbox" data-check="oneHouseLong"' + (state.oneHouseLong ? " checked" : "") + " />" +
                      "<span>1주택 장기보유 감면 (" + state.holdYears + "년 · -" + res.jaechohwan.discountPct + "%)</span>" +
                    "</label>"
                  : "") +
              "</div>" +
              (state.projectType === "reconstruction" && state.oneHouseLong
                ? '<div class="vrcs-hold-wrap">' + renderSlider("holdYears", "1주택 보유기간 (6년 10% ~ 20년 최대 70% 감면)", state.holdYears, 0, 20, 1, state.holdYears + "년") + "</div>"
                : "") +
            "</div>" +
          "</section>" +

          '<section class="vrcs-panel" aria-label="손익 분석 결과 패널">' +
            '<h2 class="vrcs-panel-title">2. 조합원 vs 일반분양 원가 해부</h2>' +

            '<div class="vrcs-bars">' +
              renderBar("조합원 총 투자원가", formatMan(res.memberTotalCostMan), memPct, "is-blue") +
              renderBar("일반분양 총 투자원가", formatMan(res.generalTotalCostMan), genPct, "is-slate") +
              renderBar("입주 시 예상 신축 시세", formatMan(res.expectedMarketMan), mktPct, "is-green") +
            "</div>" +

            '<div class="vrcs-breakdown">' +
              renderRow("종전자산 감정가 × 비례율(" + res.propRatePct + "%)", formatMan(res.rightsValueMan), false) +
              renderRow("현재 프리미엄(P = 매수가 - 감정가)", formatManShort(res.premiumMan), false) +
              renderRow("추가분담금 (조합원분양가 - 권리가액)", (isRefund ? "환급 " : "") + formatMan(Math.abs(res.contribMan)), true) +
              renderRow("이주비 대출 금융비용 (" + (state.interestFree ? "무이자" : state.buildYears + "년 후불") + ")", formatMan(res.moveInterestMan), false) +
              renderRow("취득세 추산 (" + (state.memberType === "successor" ? "입주권 4.6% + 분담금 2.96%" : "원조합원 원시 2.96%") + ")", formatMan(res.memberAcqTaxMan), false) +
              renderRow("재건축 초과이익 부담금 (재초환)", formatMan(res.jaechohwan.finalMan) + (res.jaechohwan.discountPct > 0 ? " (-" + res.jaechohwan.discountPct + "%)" : ""), false) +
              renderRow("초기 실투자금 (매수가 - 이주비 + 초기세)", formatMan(res.initialCashMan), true) +
              renderRow("일반분양 대비 적정 매수 상한가", formatMan(res.breakEvenPurchaseMan), true) +
            "</div>" +

            '<div class="vrcs-callout">' +
              '<strong>공사비 충격 주의!</strong> 비례율이 <b>10%p 하락</b>할 때마다 권리가액이 줄어 추가분담금이 <b>' +
              formatMan(res.deltaPer10PctPropMan) +
              "</b> 즉시 늘어납니다. 총 투자원가 상한선(<b>" +
              formatMan(res.breakEvenPurchaseMan) +
              " 이하 매수</b>)을 반드시 점검하세요." +
            "</div>" +

            '<div class="vrcs-actions">' +
              '<button type="button" class="vrcs-btn-primary" id="vrcsCopyBtn">스레드·카톡 공유용 요약 복사</button>' +
              '<a class="vrcs-btn-ghost" href="./realty-capital-gains.html">양도세 계산 이어가기 →</a>' +
            "</div>" +
            '<div class="vrcs-copy-toast" id="vrcsCopyToast" aria-live="polite"></div>' +
          "</section>" +
        "</div>" +

        '<section class="vrcs-panel vrcs-table-section" aria-label="비례율 하락 스트레스 테스트">' +
          '<div class="vrcs-table-head">' +
            '<h2 class="vrcs-panel-title">3. 공사비 상승 · 비례율 5단계 스트레스 테스트</h2>' +
            '<span class="vrcs-hint">감정가 ' + formatMan(res.appraisalMan) + " · 비례율 10%p당 ±" + formatMan(res.deltaPer10PctPropMan) + " 변동</span>" +
          "</div>" +
          '<div class="vrcs-table-scroll">' +
            '<table class="vrcs-table">' +
              "<thead><tr><th>예상 비례율</th><th>권리가액</th><th>추가분담금</th><th>조합원 총원가</th><th>일반분양 대비</th></tr></thead>" +
              "<tbody>" + sensRows + "</tbody>" +
            "</table>" +
          "</div>" +
        "</section>";

      bindEvents(res);
    }

    function renderSlider(field, label, val, min, max, step, displayVal) {
      return (
        '<div class="vrcs-slider-item">' +
          '<div class="vrcs-slider-head">' +
            '<label for="vrcs_' + field + '">' + label + "</label>" +
            '<span class="vrcs-val-strong">' + displayVal + "</span>" +
          "</div>" +
          '<input id="vrcs_' + field + '" type="range" class="vrcs-range" data-range="' + field + '" min="' + min + '" max="' + max + '" step="' + step + '" value="' + val + '" />' +
        "</div>"
      );
    }

    function renderBar(label, valTxt, pct, cls) {
      return (
        '<div class="vrcs-bar-item">' +
          '<div class="vrcs-bar-head">' +
            "<span>" + label + "</span>" +
            '<strong class="vrcs-val-strong">' + valTxt + "</strong>" +
          "</div>" +
          '<div class="vrcs-bar-track"><div class="vrcs-bar-fill ' + cls + '" style="width:' + pct + '%"></div></div>' +
        "</div>"
      );
    }

    function renderRow(label, val, strong) {
      return (
        '<div class="vrcs-bd-row' + (strong ? " is-strong" : "") + '">' +
          "<span>" + label + "</span>" +
          '<strong class="vrcs-val-strong">' + val + "</strong>" +
        "</div>"
      );
    }

    function bindEvents(res) {
      var presetBtns = container.querySelectorAll("[data-preset]");
      presetBtns.forEach(function (btn) {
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

      var segBtns = container.querySelectorAll("[data-field]");
      segBtns.forEach(function (btn) {
        btn.addEventListener("click", function () {
          var f = btn.getAttribute("data-field");
          var v = btn.getAttribute("data-val");
          activePresetId = "";
          state[f] = v;
          render();
        });
      });

      var ranges = container.querySelectorAll("[data-range]");
      ranges.forEach(function (inp) {
        inp.addEventListener("input", function () {
          var f = inp.getAttribute("data-range");
          activePresetId = "";
          state[f] = Number(inp.value);
          render();
        });
      });

      var checks = container.querySelectorAll("[data-check]");
      checks.forEach(function (chk) {
        chk.addEventListener("change", function () {
          var f = chk.getAttribute("data-check");
          activePresetId = "";
          state[f] = chk.checked;
          render();
        });
      });

      var copyBtn = document.getElementById("vrcsCopyBtn");
      var toast = document.getElementById("vrcsCopyToast");
      if (copyBtn) {
        copyBtn.addEventListener("click", function () {
          var text = buildShareText(res);
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(function () {
              if (toast) toast.textContent = "요약 텍스트를 클립보드에 복사했습니다.";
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
