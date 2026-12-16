/**
 * Valus Lab 독립 모듈: 재건축·리모델링 분담금 & 비례율 10초 시뮬레이터
 * - CSS 접두어: .vrbf-* (완전 격리)
 * - 전역 노출: window.ValusRebuildFeasibility
 * - 외부 API 의존 0%, 100% 클라이언트 로컬 연산, 유사투자자문·매수권유 0%
 */
(function () {
  'use strict';

  var PRESETS = [
    {
      id: 'gangnam',
      label: '강남·서초 핵심지',
      mode: 'rebuild',
      currentPriceMan: 260000,
      appraisalMan: 180000,
      landSharePy: 18.0,
      targetPy: 34,
      existingFar: 175,
      plannedFar: 295,
      constCostPerPy: 950,
      generalPricePerPy: 6800,
      holdYears: 10,
      nearbyNewPriceMan: 340000,
    },
    {
      id: 'mokdong',
      label: '목동·여의도·성수',
      mode: 'rebuild',
      currentPriceMan: 185000,
      appraisalMan: 130000,
      landSharePy: 17.5,
      targetPy: 34,
      existingFar: 165,
      plannedFar: 299,
      constCostPerPy: 890,
      generalPricePerPy: 5400,
      holdYears: 10,
      nearbyNewPriceMan: 245000,
    },
    {
      id: 'bundang',
      label: '1기 신도시(분당·평촌)',
      mode: 'rebuild',
      currentPriceMan: 125000,
      appraisalMan: 90000,
      landSharePy: 15.2,
      targetPy: 34,
      existingFar: 195,
      plannedFar: 320,
      constCostPerPy: 860,
      generalPricePerPy: 4000,
      holdYears: 6,
      nearbyNewPriceMan: 175000,
    },
    {
      id: 'nodogang',
      label: '서울 외곽 구축',
      mode: 'rebuild',
      currentPriceMan: 72000,
      appraisalMan: 54000,
      landSharePy: 13.5,
      targetPy: 34,
      existingFar: 210,
      plannedFar: 295,
      constCostPerPy: 830,
      generalPricePerPy: 3100,
      holdYears: 6,
      nearbyNewPriceMan: 112000,
    },
    {
      id: 'remodel',
      label: '중층 리모델링',
      mode: 'remodel',
      currentPriceMan: 115000,
      appraisalMan: 85000,
      landSharePy: 13.0,
      targetPy: 34,
      existingFar: 225,
      plannedFar: 280,
      constCostPerPy: 820,
      generalPricePerPy: 4100,
      holdYears: 10,
      nearbyNewPriceMan: 155000,
    },
  ];

  var HOLD_DISCOUNT_RATES = {
    0: 0.0,
    6: 0.1,
    10: 0.5,
    15: 0.6,
    20: 0.7,
  };

  /** 만 원 단위 금액을 'X억 X,XXX만 원' 형식으로 변환한다. */
  function formatMan(valMan) {
    var sign = valMan < 0 ? '-' : '';
    var abs = Math.round(Math.abs(valMan));
    var eok = Math.floor(abs / 10000);
    var rem = abs % 10000;
    if (eok > 0 && rem > 0) {
      return sign + eok.toLocaleString('ko-KR') + '억 ' + rem.toLocaleString('ko-KR') + '만';
    }
    if (eok > 0) {
      return sign + eok.toLocaleString('ko-KR') + '억';
    }
    return sign + rem.toLocaleString('ko-KR') + '만';
  }

  /** 3열 소형 카드 전용 줄바꿈 없는 압축 금액 포맷 (예: '2.9억', '6,300만') */
  function formatCompact(valMan) {
    var sign = valMan < 0 ? '-' : '';
    var abs = Math.round(Math.abs(valMan));
    if (abs >= 10000) {
      var eok = Math.round((abs / 10000) * 100) / 100;
      return sign + eok.toFixed(eok % 1 === 0 ? 0 : (eok * 10 % 1 === 0 ? 1 : 2)) + '억';
    }
    return sign + abs.toLocaleString('ko-KR') + '만';
  }

  /** 2024년 개정 재건축초과이익환수제(면제 8천만 · 5천만 구간 누진 · 1주택 장기보유 감면) 추정 계산 */
  function calcJaechohwan(excessProfitMan, holdYears) {
    if (excessProfitMan <= 8000) return 0;
    var taxable = excessProfitMan - 8000;
    var levy = 0;
    var brackets = [
      { limit: 5000, rate: 0.1 },
      { limit: 5000, rate: 0.2 },
      { limit: 5000, rate: 0.3 },
      { limit: 5000, rate: 0.4 },
      { limit: Infinity, rate: 0.5 },
    ];
    for (var i = 0; i < brackets.length; i++) {
      if (taxable <= 0) break;
      var chunk = Math.min(taxable, brackets[i].limit);
      levy += chunk * brackets[i].rate;
      taxable -= chunk;
    }
    var discount = HOLD_DISCOUNT_RATES[holdYears] || 0;
    return Math.round(levy * (1 - discount));
  }

  /** 핵심 사업성·비례율·분담금·총투입 원가 연산 */
  function compute(input) {
    var mode = input.mode === 'remodel' ? 'remodel' : 'rebuild';
    var currentPrice = Math.max(10000, Number(input.currentPriceMan) || 125000);
    var appraisal = Math.max(10000, Number(input.appraisalMan) || 90000);
    var landShare = Math.max(5, Math.min(45, Number(input.landSharePy) || 15));
    var targetPy = Math.max(18, Math.min(60, Number(input.targetPy) || 34));
    var existingFar = Math.max(80, Math.min(350, Number(input.existingFar) || 195));
    var plannedFar = Math.max(existingFar + 10, Math.min(500, Number(input.plannedFar) || 300));
    var constCost = Math.max(550, Math.min(1300, Number(input.constCostPerPy) || 860));
    var generalPrice = Math.max(1500, Math.min(12000, Number(input.generalPricePerPy) || 4000));
    var holdYears = Number(input.holdYears) || 0;
    var nearbyNewPrice = Math.max(15000, Number(input.nearbyNewPriceMan) || 175000);

    var memberUnitPrice = Math.round(generalPrice * (mode === 'rebuild' ? 0.87 : 0.92));
    var memberSalePrice = Math.round(memberUnitPrice * targetPy);

    var proportionalityPct = 100;
    var rightsValue = appraisal;
    var contributionMan = 0;
    var generalSalePy = 0;
    var totalBuildAreaPy = 0;
    var totalProjectCost = 0;
    var jaechohwanMan = 0;

    if (mode === 'rebuild') {
      // 실무 기준: 도로·공원 기부채납(약 12%) 제외 후 세대당 신축 공급가능 면적 = 대지지분 × (계획용적률/100) × 0.88
      var rawSaleablePy = landShare * (plannedFar / 100) * 0.88;
      // 용적률 230% 초과분의 50% 공공임대 기부채납 반영 (표준건축비 수준 매각)
      var rentalPy = Math.max(0, plannedFar - 230) / 100 * landShare * 0.5 * 0.88;
      var netSaleablePy = Math.max(targetPy * 0.85, rawSaleablePy - rentalPy);
      generalSalePy = Math.max(0, netSaleablePy - targetPy);

      // 지하주차장 2~3층·커뮤니티 포함 건축연면적(총 신축 공급면적의 1.52배) × 평당 공사비 × 사업비 계수(1.22)
      totalBuildAreaPy = (Math.max(targetPy, netSaleablePy) + rentalPy) * 1.52;
      totalProjectCost = Math.round(totalBuildAreaPy * constCost * 1.22);

      var generalRevenue = Math.round(generalSalePy * generalPrice);
      var rentalRevenue = Math.round(rentalPy * 850); // 공공임대 표준건축비 매각 수입
      var totalRevenue = memberSalePrice + generalRevenue + rentalRevenue;
      var rawRatio = ((totalRevenue - totalProjectCost) / appraisal) * 100;
      proportionalityPct = Math.max(50, Math.min(140, Math.round(rawRatio * 10) / 10));

      rightsValue = Math.round(appraisal * (proportionalityPct / 100));
      contributionMan = memberSalePrice - rightsValue;

      // 재초환 추정: 예상 시세 - 현재가 - 분담금 - 표준 개발·정상상승 공제(1.8억)
      var estExcess = Math.max(0, nearbyNewPrice - currentPrice - Math.max(0, contributionMan) - 18000);
      jaechohwanMan = calcJaechohwan(estExcess, holdYears);
    } else {
      // 리모델링 모드: 기존 세대 증축(별동·수평 +15% 일반분양 한도), 재초환 미적용(0원)
      generalSalePy = Math.round(targetPy * 0.14 * 10) / 10;
      totalBuildAreaPy = (targetPy + generalSalePy) * 1.38;
      totalProjectCost = Math.round(totalBuildAreaPy * constCost * 1.14);
      var remodelGeneralRev = Math.round(generalSalePy * generalPrice);
      contributionMan = Math.round(totalProjectCost - remodelGeneralRev);
      proportionalityPct = 100;
      rightsValue = appraisal;
      jaechohwanMan = 0;
    }

    // 취득세·등기·부대비용(약 3.5%) + 이주비·중도금 금융비용(4년 연 4.2% 추정)
    var acqCostMan = Math.round(currentPrice * 0.035);
    var migrationLoan = Math.round(appraisal * 0.5);
    var financeCostMan = Math.round(migrationLoan * 0.042 * (mode === 'rebuild' ? 4 : 3));

    var totalInvestMan = currentPrice + acqCostMan + contributionMan + financeCostMan + jaechohwanMan;
    var marginMan = nearbyNewPrice - totalInvestMan;
    var marginPct = Math.round((marginMan / Math.max(1, totalInvestMan)) * 1000) / 10;

    var verdict = {
      level: 'caution',
      label: '신중 검토 구간',
      detail: '공사비 상승 시 안전마진이 빠르게 줄어드는 구간입니다.',
    };
    if (marginPct >= 15) {
      verdict = {
        level: 'safe',
        label: '사업성 양호 구간',
        detail: '분담금과 금융비용을 반영해도 인근 신축 대비 여유 폭이 확보됩니다.',
      };
    } else if (marginPct < 3) {
      verdict = {
        level: 'danger',
        label: '분담금 과부담 주의',
        detail: '총투입 원가가 인근 신축 시세에 근접하거나 초과해 조건 재점검이 필요합니다.',
      };
    }

    return {
      mode: mode,
      currentPriceMan: currentPrice,
      appraisalMan: appraisal,
      memberSalePriceMan: memberSalePrice,
      proportionalityPct: proportionalityPct,
      rightsValueMan: rightsValue,
      contributionMan: contributionMan,
      generalSalePy: Math.round(generalSalePy * 10) / 10,
      totalBuildAreaPy: Math.round(totalBuildAreaPy * 10) / 10,
      totalProjectCostMan: totalProjectCost,
      jaechohwanMan: jaechohwanMan,
      acqCostMan: acqCostMan,
      financeCostMan: financeCostMan,
      totalInvestMan: totalInvestMan,
      nearbyNewPriceMan: nearbyNewPrice,
      marginMan: marginMan,
      marginPct: marginPct,
      verdict: verdict,
    };
  }

  /** 총투입 원가 구성 vs 인근 신축 시세 수평 비교 SVG 생성 */
  function buildStackSvg(res) {
    var maxVal = Math.max(res.totalInvestMan, res.nearbyNewPriceMan, 10000);
    var barW = 540;
    function w(v) {
      return Math.max(0, Math.round((Math.max(0, v) / maxVal) * barW));
    }

    var wBuy = w(res.currentPriceMan);
    var wContrib = w(Math.max(0, res.contributionMan));
    var wExtra = w(res.acqCostMan + res.financeCostMan + res.jaechohwanMan);
    var wNew = w(res.nearbyNewPriceMan);

    return (
      '<svg viewBox="0 0 600 126" width="100%" height="126" role="img" aria-label="총투입 원가와 인근 신축 시세 비교 막대 차트">' +
      '<text x="0" y="20" font-size="16" font-weight="700" fill="#333d4b">실질 총투입 원가 (' + formatMan(res.totalInvestMan) + '원)</text>' +
      '<rect x="0" y="30" width="' + barW + '" height="24" rx="6" fill="#f2f4f6" />' +
      '<rect x="0" y="30" width="' + wBuy + '" height="24" rx="6" fill="#3182f6" />' +
      '<rect x="' + wBuy + '" y="30" width="' + wContrib + '" height="24" fill="#f59e0b" />' +
      '<rect x="' + (wBuy + wContrib) + '" y="30" width="' + wExtra + '" height="24" rx="4" fill="#ef4444" />' +
      '<text x="0" y="84" font-size="16" font-weight="700" fill="#333d4b">인근 신축 예상 시세 (' + formatMan(res.nearbyNewPriceMan) + '원)</text>' +
      '<rect x="0" y="94" width="' + barW + '" height="24" rx="6" fill="#f2f4f6" />' +
      '<rect x="0" y="94" width="' + wNew + '" height="24" rx="6" fill="#10b981" />' +
      '</svg>'
    );
  }

  /** 스레드 공유용 순수 숫자 요약 텍스트 생성 (URL 0% HOLD 준수) */
  function buildShareSummary(state, res) {
    var modeLabel = res.mode === 'rebuild' ? '재건축' : '리모델링';
    var contribLabel = res.contributionMan >= 0
      ? '추정 분담금 약 ' + formatMan(res.contributionMan) + '원'
      : '추정 환급금 약 ' + formatMan(Math.abs(res.contributionMan)) + '원';
    return (
      '[' + modeLabel + ' 분담금 시뮬레이션 결과]\n' +
      '· 현재가 ' + formatMan(res.currentPriceMan) + ' / 대지지분 ' + state.landSharePy + '평 / 공사비 평당 ' + state.constCostPerPy + '만\n' +
      '· 예상 비례율 ' + res.proportionalityPct + '% → ' + contribLabel + '\n' +
      '· 실질 총투입 ' + formatMan(res.totalInvestMan) + ' vs 신축 시세 ' + formatMan(res.nearbyNewPriceMan) +
      ' (차이 ' + (res.marginMan >= 0 ? '+' : '') + formatMan(res.marginMan) + ', ' + res.marginPct + '%)'
    );
  }

  /** 지정 컨테이너에 시뮬레이터 UI를 마운트한다. */
  function mount(container) {
    if (!container) return null;
    var state = Object.assign({}, PRESETS[2]); // 기본: 1기 신도시 프리셋
    var activePresetId = state.id;

    container.innerHTML =
      '<section class="vrbf-root" aria-label="재건축 리모델링 분담금 및 비례율 시뮬레이터">' +
      '  <div class="vrbf-header">' +
      '    <div>' +
      '      <div class="vrbf-badge-row">' +
      '        <span class="vrbf-badge">재건축·리모델링 사업성</span>' +
      '        <span class="vrbf-badge vrbf-badge-sub">2026 재초환 개정 반영</span>' +
      '      </div>' +
      '      <h2 class="vrbf-title">재건축·리모델링 분담금 &amp; 비례율 10초 시뮬레이터</h2>' +
      '      <p class="vrbf-desc">대지지분·공사비·일반분양가·장기보유 기간을 넣으면 비례율, 분담금, 재초환, 인근 신축 대비 총투입 원가를 즉시 비교합니다.</p>' +
      '    </div>' +
      '    <div class="vrbf-header-actions">' +
      '      <button type="button" class="vrbf-btn vrbf-btn-primary" data-vrbf-action="copy">결과 요약 복사</button>' +
      '      <button type="button" class="vrbf-btn" data-vrbf-action="print">A4 인쇄</button>' +
      '    </div>' +
      '  </div>' +
      '  <div class="vrbf-presets" role="group" aria-label="대표 단지 유형 프리셋">' +
      PRESETS.map(function (p) {
        return '<button type="button" class="vrbf-preset-chip' + (p.id === activePresetId ? ' is-active' : '') + '" data-vrbf-preset="' + p.id + '">' + p.label + '</button>';
      }).join('') +
      '  </div>' +
      '  <div class="vrbf-grid">' +
      '    <div class="vrbf-panel">' +
      '      <h3 class="vrbf-panel-title">단지·내 조건 입력</h3>' +
      '      <div class="vrbf-mode-tabs" role="tablist">' +
      '        <button type="button" class="vrbf-mode-tab is-active" data-vrbf-mode="rebuild" role="tab" aria-selected="true">재건축</button>' +
      '        <button type="button" class="vrbf-mode-tab" data-vrbf-mode="remodel" role="tab" aria-selected="false">리모델링</button>' +
      '      </div>' +
      '      <div class="vrbf-field-grid">' +
      '        <label class="vrbf-field"><span class="vrbf-label">현재 매수가</span><span class="vrbf-input-wrap"><input class="vrbf-input" type="number" step="1000" min="10000" data-vrbf-key="currentPriceMan" /><span class="vrbf-unit">만 원</span></span></label>' +
      '        <label class="vrbf-field"><span class="vrbf-label">종전 감정평가액</span><span class="vrbf-input-wrap"><input class="vrbf-input" type="number" step="1000" min="10000" data-vrbf-key="appraisalMan" /><span class="vrbf-unit">만 원</span></span></label>' +
      '        <label class="vrbf-field"><span class="vrbf-label">내 대지지분</span><span class="vrbf-input-wrap"><input class="vrbf-input" type="number" step="0.5" min="5" max="45" data-vrbf-key="landSharePy" /><span class="vrbf-unit">평</span></span></label>' +
      '        <label class="vrbf-field"><span class="vrbf-label">희망 신축 평형</span><span class="vrbf-input-wrap"><input class="vrbf-input" type="number" step="1" min="18" max="60" data-vrbf-key="targetPy" /><span class="vrbf-unit">평</span></span></label>' +
      '        <label class="vrbf-field"><span class="vrbf-label">기존 용적률</span><span class="vrbf-input-wrap"><input class="vrbf-input" type="number" step="5" min="80" max="350" data-vrbf-key="existingFar" /><span class="vrbf-unit">%</span></span></label>' +
      '        <label class="vrbf-field"><span class="vrbf-label">계획 용적률</span><span class="vrbf-input-wrap"><input class="vrbf-input" type="number" step="5" min="150" max="500" data-vrbf-key="plannedFar" /><span class="vrbf-unit">%</span></span></label>' +
      '        <label class="vrbf-field"><span class="vrbf-label">예상 일반분양가</span><span class="vrbf-input-wrap"><input class="vrbf-input" type="number" step="100" min="1500" data-vrbf-key="generalPricePerPy" /><span class="vrbf-unit">만/평</span></span></label>' +
      '        <label class="vrbf-field"><span class="vrbf-label">인근 신축 시세</span><span class="vrbf-input-wrap"><input class="vrbf-input" type="number" step="1000" min="15000" data-vrbf-key="nearbyNewPriceMan" /><span class="vrbf-unit">만 원</span></span></label>' +
      '        <label class="vrbf-field vrbf-field-full"><span class="vrbf-label">1주택 보유기간 (재초환 감면)</span>' +
      '          <select class="vrbf-select" data-vrbf-key="holdYears">' +
      '            <option value="0">6년 미만 또는 다주택 (감면 0%)</option>' +
      '            <option value="6">1주택 6년 이상 (감면 10%)</option>' +
      '            <option value="10">1주택 10년 이상 (감면 50%)</option>' +
      '            <option value="15">1주택 15년 이상 (감면 60%)</option>' +
      '            <option value="20">1주택 20년 이상 (감면 70%)</option>' +
      '          </select>' +
      '        </label>' +
      '      </div>' +
      '      <div class="vrbf-slider-box">' +
      '        <div class="vrbf-label"><span>평당 공사비 민감도 시뮬레이션</span><span class="vrbf-label-val" data-vrbf-out="constCostLabel">860만 원/평</span></div>' +
      '        <input class="vrbf-range" type="range" min="650" max="1150" step="10" data-vrbf-key="constCostPerPy" aria-label="평당 공사비 슬라이더" />' +
      '        <div class="vrbf-range-ticks"><span>650만</span><span>800만</span><span>950만</span><span>1,150만</span></div>' +
      '      </div>' +
      '    </div>' +
      '    <div>' +
      '      <div class="vrbf-hero">' +
      '        <div class="vrbf-hero-top">' +
      '          <span class="vrbf-hero-label" data-vrbf-out="contribTitle">조합원 추정 분담금</span>' +
      '          <span class="vrbf-verdict-pill vrbf-verdict-caution" data-vrbf-out="verdictPill">신중 검토 구간</span>' +
      '        </div>' +
      '        <div class="vrbf-hero-amount" data-vrbf-out="contribAmount">-</div>' +
      '        <div class="vrbf-hero-sub" data-vrbf-out="heroSub">-</div>' +
      '      </div>' +
      '      <div class="vrbf-kpi-row">' +
      '        <div class="vrbf-kpi"><div class="vrbf-kpi-name">예상 비례율</div><div class="vrbf-kpi-val" data-vrbf-out="kpiRatio">-</div><div class="vrbf-kpi-note" data-vrbf-out="kpiRights">-</div></div>' +
      '        <div class="vrbf-kpi"><div class="vrbf-kpi-name">추정 재초환</div><div class="vrbf-kpi-val" data-vrbf-out="kpiJaechohwan">-</div><div class="vrbf-kpi-note" data-vrbf-out="kpiHoldNote">-</div></div>' +
      '        <div class="vrbf-kpi"><div class="vrbf-kpi-name">신축 대비 마진</div><div class="vrbf-kpi-val" data-vrbf-out="kpiMargin">-</div><div class="vrbf-kpi-note" data-vrbf-out="kpiMarginPct">-</div></div>' +
      '      </div>' +
      '      <div class="vrbf-chart-box">' +
      '        <div class="vrbf-chart-head"><span>실질 총투입 원가 vs 인근 신축 시세</span><span data-vrbf-out="chartDiff">-</span></div>' +
      '        <div data-vrbf-out="svgWrap"></div>' +
      '        <div class="vrbf-legend">' +
      '          <span class="vrbf-legend-item"><i class="vrbf-dot" style="background:#3182f6"></i>현재 매수가</span>' +
      '          <span class="vrbf-legend-item"><i class="vrbf-dot" style="background:#f59e0b"></i>추정 분담금</span>' +
      '          <span class="vrbf-legend-item"><i class="vrbf-dot" style="background:#ef4444"></i>취득·금융·재초환</span>' +
      '          <span class="vrbf-legend-item"><i class="vrbf-dot" style="background:#10b981"></i>인근 신축 시세</span>' +
      '        </div>' +
      '      </div>' +
      '      <div class="vrbf-sens-grid" data-vrbf-out="sensGrid"></div>' +
      '      <table class="vrbf-table" aria-label="총투입 원가 상세 명세">' +
      '        <tbody>' +
      '          <tr><th>조합원 분양가(희망 평형)</th><td data-vrbf-out="rowMemberPrice">-</td></tr>' +
      '          <tr><th>내 권리가액 (감정가 × 비례율)</th><td data-vrbf-out="rowRights">-</td></tr>' +
      '          <tr><th>취득세·등기·부대비용(약 3.5%)</th><td data-vrbf-out="rowAcq">-</td></tr>' +
      '          <tr><th>이주비·중도금 금융비용(추정)</th><td data-vrbf-out="rowFin">-</td></tr>' +
      '          <tr><th>추정 재초환 부담금</th><td data-vrbf-out="rowJae">-</td></tr>' +
      '          <tr class="vrbf-row-total"><th>입주 시점 실질 총투입 원가</th><td data-vrbf-out="rowTotal">-</td></tr>' +
      '        </tbody>' +
      '      </table>' +
      '      <p class="vrbf-disclaimer">본 계산 결과는 입력값 기반의 추정 시뮬레이션이며, 실제 분담금과 부담금은 관리처분인가 시점의 감정평가·공사비·일반분양가·기부채납 비율에 따라 달라집니다. 특정 단지 거래 판단이나 투자 권유 목적이 아닙니다.</p>' +
      '      <div class="vrbf-toast" role="status" aria-live="polite" data-vrbf-out="toast"></div>' +
      '    </div>' +
      '  </div>' +
      '</section>';

    var inputs = container.querySelectorAll('[data-vrbf-key]');
    var presetBtns = container.querySelectorAll('[data-vrbf-preset]');
    var modeTabs = container.querySelectorAll('[data-vrbf-mode]');

    function out(name) {
      return container.querySelector('[data-vrbf-out="' + name + '"]');
    }

    function syncInputsFromState() {
      for (var i = 0; i < inputs.length; i++) {
        var el = inputs[i];
        var key = el.getAttribute('data-vrbf-key');
        if (state[key] !== undefined) {
          el.value = String(state[key]);
        }
      }
      for (var j = 0; j < modeTabs.length; j++) {
        var tab = modeTabs[j];
        var active = tab.getAttribute('data-vrbf-mode') === state.mode;
        tab.classList.toggle('is-active', active);
        tab.setAttribute('aria-selected', active ? 'true' : 'false');
      }
      for (var k = 0; k < presetBtns.length; k++) {
        var btn = presetBtns[k];
        btn.classList.toggle('is-active', btn.getAttribute('data-vrbf-preset') === activePresetId);
      }
    }

    function render() {
      var res = compute(state);
      out('constCostLabel').textContent = state.constCostPerPy.toLocaleString('ko-KR') + '만 원/평';
      out('contribTitle').textContent = res.contributionMan >= 0 ? '조합원 추정 분담금' : '조합원 추정 환급금';
      out('contribAmount').textContent =
        res.contributionMan >= 0
          ? formatMan(res.contributionMan) + '원'
          : '+' + formatMan(Math.abs(res.contributionMan)) + '원 환급';

      var pill = out('verdictPill');
      pill.textContent = res.verdict.label;
      pill.className = 'vrbf-verdict-pill vrbf-verdict-' + res.verdict.level;
      out('heroSub').textContent =
        res.verdict.detail + ' (세대당 일반분양 여유 약 ' + res.generalSalePy + '평 기준)';

      out('kpiRatio').textContent = res.mode === 'rebuild' ? res.proportionalityPct + '%' : '리모델링';
      out('kpiRights').textContent =
        res.mode === 'rebuild' ? '권리가액 ' + formatCompact(res.rightsValueMan) : '재초환 미적용';
      out('kpiJaechohwan').textContent = formatCompact(res.jaechohwanMan) + '원';
      out('kpiHoldNote').textContent =
        res.mode === 'remodel'
          ? '리모델링 면제'
          : '감면 ' + Math.round((HOLD_DISCOUNT_RATES[state.holdYears] || 0) * 100) + '% 적용';
      out('kpiMargin').textContent = (res.marginMan >= 0 ? '+' : '') + formatCompact(res.marginMan) + '원';
      out('kpiMarginPct').textContent = '마진율 ' + (res.marginPct >= 0 ? '+' : '') + res.marginPct + '%';

      out('chartDiff').textContent =
        res.marginMan >= 0
          ? '신축 대비 ' + formatMan(res.marginMan) + '원 여유'
          : '신축 대비 ' + formatMan(Math.abs(res.marginMan)) + '원 초과';
      out('svgWrap').innerHTML = buildStackSvg(res);

      // 공사비 민감도 3시나리오 (-100만 / 현재 / +100만)
      var deltas = [-100, 0, 100];
      var sensHtml = deltas
        .map(function (d) {
          var sCopy = Object.assign({}, state, {
            constCostPerPy: Math.max(550, Math.min(1300, Number(state.constCostPerPy) + d)),
          });
          var sRes = compute(sCopy);
          var title = d === 0 ? '현재 (' + sCopy.constCostPerPy + '만)' : (d < 0 ? '공사비 -100만' : '공사비 +100만');
          return (
            '<div class="vrbf-sens-card' + (d === 0 ? ' is-current' : '') + '">' +
            '  <div class="vrbf-sens-title">' + title + '</div>' +
            '  <div class="vrbf-sens-val">' + formatCompact(sRes.contributionMan) + '원</div>' +
            '  <div class="vrbf-sens-sub">' + (sRes.mode === 'rebuild' ? '비례율 ' + sRes.proportionalityPct + '%' : '총투입 ' + formatCompact(sRes.totalInvestMan)) + '</div>' +
            '</div>'
          );
        })
        .join('');
      out('sensGrid').innerHTML = sensHtml;

      out('rowMemberPrice').textContent = formatMan(res.memberSalePriceMan) + '원';
      out('rowRights').textContent = formatMan(res.rightsValueMan) + '원';
      out('rowAcq').textContent = formatMan(res.acqCostMan) + '원';
      out('rowFin').textContent = formatMan(res.financeCostMan) + '원';
      out('rowJae').textContent = formatMan(res.jaechohwanMan) + '원';
      out('rowTotal').textContent = formatMan(res.totalInvestMan) + '원';
    }

    function showToast(msg) {
      var t = out('toast');
      if (!t) return;
      t.textContent = msg;
      t.classList.add('is-show');
      window.setTimeout(function () {
        t.classList.remove('is-show');
      }, 2400);
    }

    container.addEventListener('input', function (ev) {
      var el = ev.target;
      var key = el && el.getAttribute && el.getAttribute('data-vrbf-key');
      if (!key) return;
      activePresetId = '';
      state[key] = Number(el.value) || 0;
      for (var k = 0; k < presetBtns.length; k++) {
        presetBtns[k].classList.remove('is-active');
      }
      render();
    });

    container.addEventListener('change', function (ev) {
      var el = ev.target;
      var key = el && el.getAttribute && el.getAttribute('data-vrbf-key');
      if (!key) return;
      state[key] = Number(el.value) || 0;
      render();
    });

    container.addEventListener('click', function (ev) {
      var target = ev.target;
      if (!target || !target.closest) return;

      var presetEl = target.closest('[data-vrbf-preset]');
      if (presetEl) {
        var pid = presetEl.getAttribute('data-vrbf-preset');
        for (var i = 0; i < PRESETS.length; i++) {
          if (PRESETS[i].id === pid) {
            state = Object.assign({}, PRESETS[i]);
            activePresetId = pid;
            syncInputsFromState();
            render();
            break;
          }
        }
        return;
      }

      var modeEl = target.closest('[data-vrbf-mode]');
      if (modeEl) {
        state.mode = modeEl.getAttribute('data-vrbf-mode');
        syncInputsFromState();
        render();
        return;
      }

      var actEl = target.closest('[data-vrbf-action]');
      if (actEl) {
        var act = actEl.getAttribute('data-vrbf-action');
        if (act === 'copy') {
          var txt = buildShareSummary(state, compute(state));
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(txt).then(
              function () { showToast('시뮬레이션 숫자 요약을 클립보드에 복사했습니다.'); },
              function () { showToast('복사 권한이 없어 화면 요약을 확인해 주세요.'); }
            );
          } else {
            showToast('시뮬레이션 요약이 준비되었습니다.');
          }
        } else if (act === 'print') {
          window.print();
        }
      }
    });

    syncInputsFromState();
    render();
    return { getState: function () { return Object.assign({}, state); }, render: render };
  }

  window.ValusRebuildFeasibility = {
    mount: mount,
    compute: compute,
    PRESETS: PRESETS,
  };

  function autoMount() {
    var el = document.getElementById('valus-rebuild-feasibility-root');
    if (el && !el.getAttribute('data-vrbf-mounted')) {
      el.setAttribute('data-vrbf-mounted', '1');
      mount(el);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', autoMount);
  } else {
    autoMount();
  }
})();
