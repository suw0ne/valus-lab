/* VALUS LAB 2026 3.3% 프리랜서·N잡러 5월 종합소득세 환급/추가납부 · 노란우산 절세 계산기 (0원 로컬 연산) */
(function (root) {
  'use strict';

  var STORAGE_KEY = 'valus_freelancer_tax_sim_v1';

  var INDUSTRY_PROFILES = {
    it_design: { name: 'IT개발·디자인·마케팅 (940909)', simplePct: 64.1, excessPct: 49.7, stdPct: 19.3 },
    creator: { name: '강사·유튜버·작가 (940306)', simplePct: 64.1, excessPct: 49.7, stdPct: 21.0 },
    delivery: { name: '배달·운송·대리 (940918)', simplePct: 75.0, excessPct: 60.0, stdPct: 24.5 },
    commerce: { name: '온라인 쇼핑몰·소매 (525101)', simplePct: 86.0, excessPct: 80.0, stdPct: 14.0 }
  };

  var FREELANCER_CHECKLIST = [
    { id: 'f1', title: '사업용 신용카드·체크카드 홈택스 사전 등록 완료', tip: '등록된 카드로 결제한 노트북·SW·통신비·교통비·작업실 커피/식대가 자동으로 경비 집계됩니다.' },
    { id: 'f2', title: '전년도 3.3% 수입 3,600만(신규 7,500만) 초과 여부 확인 → 간편장부 전환', tip: '단순경비율 기준을 넘기면 기준경비율(약 20%)로 급락해 세금이 2~3배 뛰므로 반드시 간편장부를 써야 합니다.' },
    { id: 'f3', title: '노란우산공제 연간 최대 600만 원 소득공제 (2025~2026 한도 상향)', tip: '사업소득 4천만 이하 최대 600만(4천~1억 400만, 1억 초과 200만) 공제로 세율 26.4% 구간 기준 연 105~158만 절세!' },
    { id: 'f4', title: '연금저축(600만) + IRP(300만) 합산 900만 세액공제 채우기', tip: '종합소득금액 4,500만 이하 16.5%(최대 148.5만 환급), 초과 시 13.2%(최대 118.8만 환급) 즉시 차감됩니다.' },
    { id: 'f5', title: '프리랜서 3.3% 원천징수영수증과 실제 입금액 1:1 대조', tip: '거래처가 3.3%를 떼고 국세청에 미신고하면 기납부세액에서 누락되니 홈택스 지급명세서를 꼭 대조하세요.' },
    { id: 'f6', title: '직장인 N잡러: 월급 외 사업소득금액 연 2,000만 원 방어선 관리', tip: '부업 순소득이 2,000만 원을 넘으면 초과분에 약 8.0%의 건보료 소득월액보험료가 추가 부과됩니다.' },
    { id: 'f7', title: '연 매출 7,500만 원 초과 시 다음 해 복식부기 의무자 전환 대비', tip: '복식부기 대상자가 추계신고하면 무기장 가산세 20%가 붙으므로 매출 7,500만 돌파 전 세무 기장을 준비하세요.' },
    { id: 'f8', title: '5월 1일 ~ 5월 31일 홈택스 종소세 + 위택스 지방소득세 10% 동시 신고', tip: '환급액이 나오는 프리랜서도 5월 정기신고를 마쳐야 6월 말 계좌로 3.3% 환급금이 입금됩니다.' }
  ];

  function fmtMan(man) {
    var v = Math.round(Number(man) || 0);
    var sign = v < 0 ? '-' : '';
    var abs = Math.abs(v);
    if (abs >= 10000) {
      var eok = Math.floor(abs / 10000);
      var rem = abs % 10000;
      if (rem === 0) return sign + eok.toLocaleString('ko-KR') + '억 원';
      return sign + eok.toLocaleString('ko-KR') + '억 ' + rem.toLocaleString('ko-KR') + '만 원';
    }
    return sign + abs.toLocaleString('ko-KR') + '만 원';
  }

  /** 2026 현행 종합소득세 8단계 누진세율표 (과표 만 원 -> 국세 산출세액 만 원 & 최고세율%) */
  function calcCompTaxBracket(taxBaseMan) {
    var b = Math.max(0, Number(taxBaseMan) || 0);
    if (b <= 0) return { taxMan: 0, topRatePct: 0 };
    if (b <= 1400) return { taxMan: b * 0.06, topRatePct: 6 };
    if (b <= 5000) return { taxMan: b * 0.15 - 126, topRatePct: 15 };
    if (b <= 8800) return { taxMan: b * 0.24 - 576, topRatePct: 24 };
    if (b <= 15000) return { taxMan: b * 0.35 - 1544, topRatePct: 35 };
    if (b <= 30000) return { taxMan: b * 0.38 - 1994, topRatePct: 38 };
    if (b <= 50000) return { taxMan: b * 0.40 - 2594, topRatePct: 40 };
    if (b <= 100000) return { taxMan: b * 0.42 - 3594, topRatePct: 42 };
    return { taxMan: b * 0.45 - 6594, topRatePct: 45 };
  }

  /** 2026 노란우산공제 소득구간별 공제 한도 (만 원) */
  function getYellowUmbrellaCap(bizIncomeMan) {
    if (bizIncomeMan <= 4000) return 600;
    if (bizIncomeMan <= 10000) return 400;
    return 200;
  }

  /**
   * 1) 2026 3.3% 프리랜서·개인사업자 5월 종합소득세 환급/추가납부 정밀 계산
   */
  function calcFreelancerTax(opts) {
    var revenueMan = Math.max(0, Number(opts.revenueMan) || 0);
    var industryKey = opts.industryKey && INDUSTRY_PROFILES[opts.industryKey] ? opts.industryKey : 'it_design';
    var prof = INDUSTRY_PROFILES[industryKey];
    var expenseMode = opts.expenseMode || 'simple'; // 'simple' | 'standard' | 'ledger'
    var ledgerExpensePct = Math.max(0, Math.min(90, Number(opts.ledgerExpensePct) || 55));
    var dependents = Math.max(1, Math.min(5, Math.round(Number(opts.dependents) || 1)));
    var yellowUmbrellaMan = Math.max(0, Math.min(600, Number(opts.yellowUmbrellaMan) || 0));
    var pensionIrpMan = Math.max(0, Math.min(900, Number(opts.pensionIrpMan) || 0));

    // 경비 계산
    var expenseMan = 0;
    if (expenseMode === 'simple') {
      var upTo40 = Math.min(4000, revenueMan);
      var over40 = Math.max(0, revenueMan - 4000);
      expenseMan = upTo40 * (prof.simplePct / 100) + over40 * (prof.excessPct / 100);
    } else if (expenseMode === 'standard') {
      // 기준경비율 (주요경비 약 15% 증빙 가정 포함)
      expenseMan = revenueMan * ((prof.stdPct + 15) / 100);
    } else {
      expenseMan = revenueMan * (ledgerExpensePct / 100);
    }

    var bizIncomeMan = Math.max(0, revenueMan - expenseMan);
    var personalDedMan = dependents * 150;
    var yellowCapMan = getYellowUmbrellaCap(bizIncomeMan);
    var yellowEffMan = Math.min(yellowCapMan, yellowUmbrellaMan);

    function solveWithShields(useYellow, usePension) {
      var base = Math.max(0, bizIncomeMan - personalDedMan - (useYellow ? yellowEffMan : 0));
      var br = calcCompTaxBracket(base);
      var pensionCreditRate = bizIncomeMan <= 4500 ? 0.15 : 0.12; // 국세 기준 (지방세 10% 자동 반영 시 16.5% / 13.2%)
      var pensionCreditMan = usePension ? pensionIrpMan * pensionCreditRate : 0;
      var stdCreditMan = 7; // 표준세액공제 7만 원
      var nationalTaxMan = Math.max(0, br.taxMan - pensionCreditMan - stdCreditMan);
      var localTaxMan = nationalTaxMan * 0.10;
      return {
        taxBaseMan: Math.round(base),
        topRatePct: br.topRatePct,
        nationalTaxMan: Math.round(nationalTaxMan),
        localTaxMan: Math.round(localTaxMan),
        totalTaxMan: Math.round(nationalTaxMan + localTaxMan)
      };
    }

    var withShield = solveWithShields(true, true);
    var noShield = solveWithShields(false, false);

    // 기납부 3.3% 원천징수세액 (국세 3.0% + 지방세 0.3%)
    var prepaid33Man = Math.round(revenueMan * 0.033);
    // 최종 정산: 양수 = 추가납부, 음수 = 환급!
    var netBalanceMan = withShield.totalTaxMan - prepaid33Man;
    var shieldSavedMan = Math.max(0, noShield.totalTaxMan - withShield.totalTaxMan);

    return {
      revenueMan: Math.round(revenueMan),
      expenseMan: Math.round(expenseMan),
      expenseRatePct: revenueMan > 0 ? Number(((expenseMan / revenueMan) * 100).toFixed(1)) : 0,
      bizIncomeMan: Math.round(bizIncomeMan),
      yellowCapMan: yellowCapMan,
      yellowEffMan: yellowEffMan,
      taxBaseMan: withShield.taxBaseMan,
      topRatePct: withShield.topRatePct,
      totalTaxMan: withShield.totalTaxMan,
      noShieldTaxMan: noShield.totalTaxMan,
      shieldSavedMan: shieldSavedMan,
      prepaid33Man: prepaid33Man,
      netBalanceMan: netBalanceMan, // < 0 이면 환급, > 0 이면 추가납부
      isRefund: netBalanceMan < 0,
      refundOrPayAbsMan: Math.abs(netBalanceMan),
      simpleOverWarning: revenueMan >= 3600,
      doubleBookWarning: revenueMan >= 7500
    };
  }

  /**
   * 2) 직장인 N잡러 본업 연봉 + 부업 3.3% 5월 합산 종합소득세 & 건보료 2,000만 경보
   */
  function calcNjobMergeTax(opts) {
    var salaryMan = Math.max(2000, Number(opts.salaryMan) || 6000);
    var sideRevMan = Math.max(0, Number(opts.sideRevMan) || 2000);
    var sideExpPct = Math.max(0, Math.min(85, Number(opts.sideExpPct) || 50));

    // 근로소득공제 약식 정밀 계산
    var earnedDed = 0;
    if (salaryMan <= 500) earnedDed = salaryMan * 0.7;
    else if (salaryMan <= 1500) earnedDed = 350 + (salaryMan - 500) * 0.4;
    else if (salaryMan <= 4500) earnedDed = 750 + (salaryMan - 1500) * 0.15;
    else if (salaryMan <= 10000) earnedDed = 1200 + (salaryMan - 4500) * 0.05;
    else earnedDed = Math.min(2000, 1475 + (salaryMan - 10000) * 0.02);

    var earnedIncomeMan = Math.max(0, salaryMan - earnedDed);
    // 직장인 기본+4대보험+카드공제 평균 추정 (약 1,050만 + 급여 7%)
    var salaryAvgDedMan = 900 + Math.min(900, salaryMan * 0.08);
    var salaryBaseMan = Math.max(0, earnedIncomeMan - salaryAvgDedMan);
    var salaryBr = calcCompTaxBracket(salaryBaseMan);
    var salaryOnlyTotalMan = Math.round(salaryBr.taxMan * 1.10);

    var sideIncomeMan = Math.max(0, sideRevMan * (1 - sideExpPct / 100));
    var mergedBaseMan = salaryBaseMan + sideIncomeMan;
    var mergedBr = calcCompTaxBracket(mergedBaseMan);
    var mergedTotalMan = Math.round(mergedBr.taxMan * 1.10);

    var extraTaxBySideMan = Math.max(0, mergedTotalMan - salaryOnlyTotalMan);
    var prepaidSide33Man = Math.round(sideRevMan * 0.033);
    var maySettlementMan = extraTaxBySideMan - prepaidSide33Man; // > 0 추가납부, < 0 환급

    // 월급 외 소득 2,000만 원 초과 시 건강보험 소득월액보험료 (약 8.008%)
    var excessHealthIncomeMan = Math.max(0, sideIncomeMan - 2000);
    var extraHealthAnnualMan = Math.round(excessHealthIncomeMan * 0.0801);

    return {
      salaryMan: Math.round(salaryMan),
      sideRevMan: Math.round(sideRevMan),
      sideIncomeMan: Math.round(sideIncomeMan),
      salaryTopRatePct: salaryBr.topRatePct,
      mergedTopRatePct: mergedBr.topRatePct,
      extraTaxBySideMan: extraTaxBySideMan,
      prepaidSide33Man: prepaidSide33Man,
      maySettlementMan: maySettlementMan,
      isRefund: maySettlementMan < 0,
      extraHealthAnnualMan: extraHealthAnnualMan,
      healthCliffHit: excessHealthIncomeMan > 0
    };
  }

  var engine = {
    INDUSTRY_PROFILES: INDUSTRY_PROFILES,
    FREELANCER_CHECKLIST: FREELANCER_CHECKLIST,
    fmtMan: fmtMan,
    getYellowUmbrellaCap: getYellowUmbrellaCap,
    calcFreelancerTax: calcFreelancerTax,
    calcNjobMergeTax: calcNjobMergeTax
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = engine;
  }
  if (root) {
    root.ValusFreelancerTaxEngine = engine;
  }

  if (typeof document === 'undefined') return;

  function loadState() {
    var defaults = {
      activeTab: 'free',
      revenueMan: 4500,
      industryKey: 'it_design',
      expenseMode: 'simple',
      ledgerExpensePct: 55,
      dependents: 1,
      yellowUmbrellaMan: 300,
      pensionIrpMan: 600,
      salaryMan: 6500,
      sideRevMan: 2500,
      sideExpPct: 45,
      checkedIds: {}
    };
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        for (var k in parsed) {
          if (Object.prototype.hasOwnProperty.call(defaults, k)) {
            defaults[k] = parsed[k];
          }
        }
      }
    } catch (e) { /* ignore */ }
    return defaults;
  }

  function saveState(st) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(st));
    } catch (e) { /* ignore */ }
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function buildTaxCompareSvg(res) {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 580 185');
    svg.setAttribute('class', 'vfts-svg');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', '기납부 3.3% 세액 대비 공제 전·후 결정세액 비교 그래프');

    var maxV = Math.max(res.prepaid33Man, res.noShieldTaxMan, res.totalTaxMan, 100) * 1.28;
    var rows = [
      { label: '이미 낸 3.3% 원천징수세액', val: res.prepaid33Man, color: '#64748b' },
      { label: '절세 공제 전 결정세액', val: res.noShieldTaxMan, color: '#f59e0b' },
      { label: '노란우산·IRP 적용 후 최종 결정세액', val: res.totalTaxMan, color: res.isRefund ? '#10b981' : '#ef4444' }
    ];

    rows.forEach(function (r, idx) {
      var y = 22 + idx * 56;
      var lbl = document.createElementNS(ns, 'text');
      lbl.setAttribute('x', '6');
      lbl.setAttribute('y', String(y));
      lbl.setAttribute('font-size', '11.5');
      lbl.setAttribute('font-weight', '700');
      lbl.setAttribute('fill', '#333d4b');
      lbl.textContent = r.label;
      svg.appendChild(lbl);

      var barW = Math.max(6, (r.val / maxV) * 390);
      var rect = document.createElementNS(ns, 'rect');
      rect.setAttribute('x', '6');
      rect.setAttribute('y', String(y + 7));
      rect.setAttribute('width', String(barW.toFixed(1)));
      rect.setAttribute('height', '22');
      rect.setAttribute('rx', '6');
      rect.setAttribute('fill', r.color);
      svg.appendChild(rect);

      var valTxt = document.createElementNS(ns, 'text');
      valTxt.setAttribute('x', String((barW + 14).toFixed(1)));
      valTxt.setAttribute('y', String(y + 22));
      valTxt.setAttribute('font-size', '12');
      valTxt.setAttribute('font-weight', '800');
      valTxt.setAttribute('fill', '#191f28');
      valTxt.textContent = fmtMan(r.val);
      svg.appendChild(valTxt);
    });

    return svg;
  }

  function makeSliderField(label, valText, min, max, step, val, hint, onInput) {
    var wrap = el('div', 'vfts-field');
    var head = el('div', 'vfts-field-head');
    head.appendChild(el('span', 'vfts-label', label));
    head.appendChild(el('span', 'vfts-val-strong', valText));
    wrap.appendChild(head);

    var inp = document.createElement('input');
    inp.type = 'range';
    inp.className = 'vfts-range';
    inp.min = String(min);
    inp.max = String(max);
    inp.step = String(step);
    inp.value = String(val);
    inp.setAttribute('aria-label', label);
    inp.addEventListener('input', function () {
      onInput(Number(inp.value));
    });
    wrap.appendChild(inp);

    if (hint) wrap.appendChild(el('div', 'vfts-hint', hint));
    return wrap;
  }

  function renderApp() {
    var rootEl = document.getElementById('valusFreelancerTaxRoot');
    if (!rootEl) return;
    var st = loadState();

    function redraw() {
      saveState(st);
      rootEl.textContent = '';

      var hero = el('section', 'vfts-hero');
      hero.appendChild(el('div', 'vfts-hero-badge', '2026 3.3% 종소세·노란우산'));
      hero.appendChild(el('h1', 'vfts-hero-title', '프리랜서·N잡러 5월 종소세 환급 1초 판정기'));
      hero.appendChild(el('p', 'vfts-hero-sub', '이미 뗀 3.3% 세금을 5월에 얼마나 돌려받을지(또는 더 낼지), 단순경비율 vs 장부 격차, 노란우산 600만·IRP 900만 절세와 N잡 건보료 경보까지 한눈에 계산합니다.'));
      rootEl.appendChild(hero);

      var tabs = el('div', 'vfts-tabs');
      var tabDefs = [
        { key: 'free', label: '1. 3.3% 종소세 환급 계산기' },
        { key: 'njob', label: '2. 직장인 N잡 합산·건보료' },
        { key: 'check', label: '3. 5월 종소세 절세 8대 체크' }
      ];
      tabDefs.forEach(function (td) {
        var b = el('button', 'vfts-tab' + (st.activeTab === td.key ? ' is-active' : ''), td.label);
        b.type = 'button';
        b.addEventListener('click', function () {
          st.activeTab = td.key;
          redraw();
        });
        tabs.appendChild(b);
      });
      rootEl.appendChild(tabs);

      if (st.activeTab === 'free') renderFreeTab(rootEl, st, redraw);
      else if (st.activeTab === 'njob') renderNjobTab(rootEl, st, redraw);
      else renderCheckTab(rootEl, st, redraw);
    }

    redraw();
  }

  function renderFreeTab(rootEl, st, redraw) {
    var res = calcFreelancerTax(st);
    var grid = el('div', 'vfts-grid');

    var left = el('section', 'vfts-card');
    left.appendChild(el('h2', 'vfts-card-title', '프리랜서·사업자 수입 및 절세 입력'));

    var presets = [
      { label: '연 3,000만 (단순경비)', rev: 3000, mode: 'simple', yellow: 0, irp: 0 },
      { label: '연 4,500만 + 노란우산·IRP', rev: 4500, mode: 'simple', yellow: 300, irp: 600 },
      { label: '연 8,000만 간편장부(55%)', rev: 8000, mode: 'ledger', yellow: 400, irp: 900 },
      { label: '연 8,000만 기준경비(경고)', rev: 8000, mode: 'standard', yellow: 0, irp: 0 }
    ];
    var pRow = el('div', 'vfts-preset-row');
    presets.forEach(function (pr) {
      var btn = el('button', 'vfts-preset-btn', pr.label);
      btn.type = 'button';
      btn.addEventListener('click', function () {
        st.revenueMan = pr.rev;
        st.expenseMode = pr.mode;
        st.yellowUmbrellaMan = pr.yellow;
        st.pensionIrpMan = pr.irp;
        redraw();
      });
      pRow.appendChild(btn);
    });
    left.appendChild(pRow);

    left.appendChild(makeSliderField('연간 3.3% 총수입 (세전 매출)', fmtMan(st.revenueMan), 500, 20000, 100, st.revenueMan, '원천징수 3.3% 차감 전 계약 금액 합계', function (v) { st.revenueMan = v; redraw(); }));

    var fMode = el('div', 'vfts-field');
    fMode.appendChild(el('span', 'vfts-label', '경비 처리 방식 (단순경비율 vs 기준경비율 vs 간편장부)'));
    var tMode = el('div', 'vfts-toggle-row');
    [
      { key: 'simple', label: '단순경비율' },
      { key: 'ledger', label: '간편장부(실경비)' },
      { key: 'standard', label: '기준경비율' }
    ].forEach(function (m) {
      var b = el('button', 'vfts-toggle-btn' + (st.expenseMode === m.key ? ' is-on' : ''), m.label);
      b.type = 'button';
      b.addEventListener('click', function () { st.expenseMode = m.key; redraw(); });
      tMode.appendChild(b);
    });
    fMode.appendChild(tMode);
    left.appendChild(fMode);

    if (st.expenseMode === 'ledger') {
      left.appendChild(makeSliderField('장부 인정 실경비율', st.ledgerExpensePct + '%', 20, 80, 1, st.ledgerExpensePct, '장비·외주·작업실·교통·통신·식대 적격증빙 경비 비율', function (v) { st.ledgerExpensePct = v; redraw(); }));
    } else {
      var fInd = el('div', 'vfts-field');
      fInd.appendChild(el('span', 'vfts-label', '업종별 경비율 유형'));
      var tInd = el('div', 'vfts-toggle-row is-two');
      Object.keys(INDUSTRY_PROFILES).forEach(function (k) {
        var b = el('button', 'vfts-toggle-btn' + (st.industryKey === k ? ' is-on' : ''), INDUSTRY_PROFILES[k].name.split(' (')[0]);
        b.type = 'button';
        b.addEventListener('click', function () { st.industryKey = k; redraw(); });
        tInd.appendChild(b);
      });
      fInd.appendChild(tInd);
      left.appendChild(fInd);
    }

    left.appendChild(makeSliderField('노란우산공제 연 납입액', fmtMan(st.yellowUmbrellaMan), 0, 600, 50, st.yellowUmbrellaMan, '소득 4천↓ 최대 600만 · 4천~1억 400만 · 1억 초과 200만 소득공제', function (v) { st.yellowUmbrellaMan = v; redraw(); }));
    left.appendChild(makeSliderField('연금저축·IRP 연 납입액', fmtMan(st.pensionIrpMan), 0, 900, 50, st.pensionIrpMan, '연 900만 한도 (소득 4,500만↓ 16.5% · 초과 13.2% 세액공제)', function (v) { st.pensionIrpMan = v; redraw(); }));
    left.appendChild(makeSliderField('기본 인적공제 인원 (본인 포함)', st.dependents + '명', 1, 5, 1, st.dependents, '1인당 연 150만 원 소득공제', function (v) { st.dependents = v; redraw(); }));

    // Right Result
    var right = el('section', 'vfts-card');
    right.appendChild(el('h2', 'vfts-card-title', '5월 종합소득세 정산 결과'));

    var banner = el('div', 'vfts-kpi-banner ' + (res.isRefund ? 'is-refund' : 'is-pay'));
    banner.appendChild(el('div', 'vfts-kpi-label', res.isRefund ? '5월 신고 시 예상 환급액 (3.3% 기납부 차감)' : '5월 신고 시 예상 추가납부액 (3.3% 기납부 차감)'));
    banner.appendChild(el('div', 'vfts-kpi-main ' + (res.isRefund ? 'is-green' : 'is-red'), (res.isRefund ? '+' : '-') + fmtMan(res.refundOrPayAbsMan) + (res.isRefund ? ' 환급' : ' 추가납부')));
    banner.appendChild(el('div', 'vfts-kpi-sub', '최종 결정세액 ' + fmtMan(res.totalTaxMan) + ' − 이미 낸 3.3% 세금 ' + fmtMan(res.prepaid33Man) + ' · 적용 최고세율 ' + res.topRatePct + '%'));
    right.appendChild(banner);

    var kGrid = el('div', 'vfts-kpi-grid');
    [
      { k: '인정 경비 (' + res.expenseRatePct + '%)', v: fmtMan(res.expenseMan), cls: '' },
      { k: '종합소득금액 (순소득)', v: fmtMan(res.bizIncomeMan), cls: 'is-blue' },
      { k: '이미 낸 3.3% 기납부세액', v: fmtMan(res.prepaid33Man), cls: '' },
      { k: '노란우산·IRP 절세 효과', v: res.shieldSavedMan > 0 ? '-' + fmtMan(res.shieldSavedMan) : '미적용 (0원)', cls: res.shieldSavedMan > 0 ? 'is-green' : '' }
    ].forEach(function (s) {
      var box = el('div', 'vfts-stat-box');
      box.appendChild(el('div', 'vfts-stat-k', s.k));
      box.appendChild(el('div', 'vfts-stat-v ' + s.cls, s.v));
      kGrid.appendChild(box);
    });
    right.appendChild(kGrid);

    var svgBox = el('div', 'vfts-svg-box');
    svgBox.appendChild(buildTaxCompareSvg(res));
    right.appendChild(svgBox);

    if (st.expenseMode === 'simple' && res.simpleOverWarning) {
      right.appendChild(el('div', 'vfts-alert', '주의: 인적용역 3.3% 프리랜서는 직전 연도 매출이 3,600만 원 이상(신규 7,500만 이상)이면 단순경비율이 제외되어 기준경비율로 전환됩니다. 간편장부(실경비)와 꼭 비교해 보세요.'));
    }
    if (res.doubleBookWarning) {
      right.appendChild(el('div', 'vfts-alert is-danger', '복식부기 경고: 연 매출 7,500만 원을 넘기면 다음 해 복식부기 의무자가 됩니다. 추계신고 시 무기장 가산세 20%가 부과되니 미리 장부 기장을 준비하세요.'));
    }

    var call = el('div', 'vfts-callout');
    var stg = document.createElement('strong');
    stg.textContent = '절세 핵심 진단: ';
    call.appendChild(stg);
    call.appendChild(document.createTextNode('현재 순소득(' + fmtMan(res.bizIncomeMan) + ') 구간의 노란우산공제 최대 한도는 연 ' + fmtMan(res.yellowCapMan) + '입니다. 노란우산 + 연금저축/IRP 조합만으로 올해 세금 ' + fmtMan(res.shieldSavedMan) + '을 합법적으로 줄이고 있습니다.'));
    right.appendChild(call);

    var copyBtn = el('button', 'vfts-copy-btn', '내 5월 종소세 결과 3줄 복사');
    copyBtn.type = 'button';
    copyBtn.addEventListener('click', function () {
      var txt = '[2026 3.3% 프리랜서 5월 종소세 진단] 매출 ' + fmtMan(st.revenueMan) + ' (경비율 ' + res.expenseRatePct + '%)\n'
        + '결정세액 ' + fmtMan(res.totalTaxMan) + ' − 기납부 3.3% ' + fmtMan(res.prepaid33Man) + ' = '
        + (res.isRefund ? '+' + fmtMan(res.refundOrPayAbsMan) + ' 환급 예상' : '-' + fmtMan(res.refundOrPayAbsMan) + ' 추가납부 예상');
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(function () {
          copyBtn.textContent = '복사 완료!';
          setTimeout(function () { copyBtn.textContent = '내 5월 종소세 결과 3줄 복사'; }, 1800);
        });
      }
    });
    right.appendChild(copyBtn);

    grid.appendChild(left);
    grid.appendChild(right);
    rootEl.appendChild(grid);
  }

  function renderNjobTab(rootEl, st, redraw) {
    var nj = calcNjobMergeTax({
      salaryMan: st.salaryMan,
      sideRevMan: st.sideRevMan,
      sideExpPct: st.sideExpPct
    });

    var grid = el('div', 'vfts-grid');
    var left = el('section', 'vfts-card');
    left.appendChild(el('h2', 'vfts-card-title', '직장인 본업 + N잡 부업 입력'));

    left.appendChild(makeSliderField('본업 직장 연봉 (세전)', fmtMan(st.salaryMan), 3000, 15000, 200, st.salaryMan, '연말정산 완료된 근로소득 총급여', function (v) { st.salaryMan = v; redraw(); }));
    left.appendChild(makeSliderField('N잡 부업 연 매출 (3.3%·콘텐츠)', fmtMan(st.sideRevMan), 200, 8000, 100, st.sideRevMan, '강의·전자책·외주·유튜브 등 1년 부업 총수입', function (v) { st.sideRevMan = v; redraw(); }));
    left.appendChild(makeSliderField('부업 인정 경비율', st.sideExpPct + '%', 15, 80, 5, st.sideExpPct, '단순경비율 또는 장부 증빙 실경비율', function (v) { st.sideExpPct = v; redraw(); }));

    var right = el('section', 'vfts-card');
    right.appendChild(el('h2', 'vfts-card-title', '5월 N잡 합산세율 & 건보료 경보'));

    var banner = el('div', 'vfts-kpi-banner ' + (nj.isRefund ? 'is-refund' : 'is-pay'));
    banner.appendChild(el('div', 'vfts-kpi-label', nj.isRefund ? '5월 합산 신고 예상 환급액' : '5월 합산 신고 예상 추가납부액 (3.3% 기납부 차감 후)'));
    banner.appendChild(el('div', 'vfts-kpi-main ' + (nj.isRefund ? 'is-green' : 'is-red'), (nj.isRefund ? '+' : '-') + fmtMan(Math.abs(nj.maySettlementMan)) + (nj.isRefund ? ' 환급' : ' 추가납부')));
    banner.appendChild(el('div', 'vfts-kpi-sub', '본업 최고세율 ' + nj.salaryTopRatePct + '% → 합산 최고세율 ' + nj.mergedTopRatePct + '% · 부업 순소득 ' + fmtMan(nj.sideIncomeMan)));
    right.appendChild(banner);

    var tWrap = el('div', 'vfts-table-wrap');
    var tbl = el('table', 'vfts-table');
    var tbody = document.createElement('tbody');
    [
      ['부업 순소득 (매출-경비)', fmtMan(nj.sideIncomeMan)],
      ['부업 합산 추가 발생 세금 (지방세 포함)', fmtMan(nj.extraTaxBySideMan)],
      ['이미 낸 부업 3.3% 원천징수세액', '-' + fmtMan(nj.prepaidSide33Man)],
      ['5월 최종 정산액', (nj.isRefund ? '+' : '') + fmtMan(Math.abs(nj.maySettlementMan)) + (nj.isRefund ? ' 환급' : ' 추가납부')],
      ['월급 외 2,000만 초과 건보료 (연간)', nj.healthCliffHit ? '연 약 ' + fmtMan(nj.extraHealthAnnualMan) + ' 추가 부과!' : '0원 (2,000만 이하 통과)']
    ].forEach(function (pair) {
      var tr = document.createElement('tr');
      tr.appendChild(el('td', '', pair[0]));
      var tdV = el('td', '', pair[1]);
      tdV.style.fontWeight = '800';
      tdV.style.textAlign = 'right';
      tr.appendChild(tdV);
      tbody.appendChild(tr);
    });
    tbl.appendChild(tbody);
    tWrap.appendChild(tbl);
    right.appendChild(tWrap);

    if (nj.healthCliffHit) {
      var al = el('div', 'vfts-alert is-danger', '월급 외 소득 2,000만 원 초과 경보: 부업 순소득(' + fmtMan(nj.sideIncomeMan) + ')이 2,000만 원을 넘어 초과분에 약 8.0%의 건보료(연 ' + fmtMan(nj.extraHealthAnnualMan) + ')가 추가 부과됩니다. 장비·경비 증빙으로 순소득을 2,000만 이하로 관리하세요.');
      al.style.marginTop = '12px';
      right.appendChild(al);
    }

    var call = el('div', 'vfts-callout');
    call.style.marginTop = '12px';
    var stg = document.createElement('strong');
    stg.textContent = 'N잡러 세금 공식: ';
    call.appendChild(stg);
    call.appendChild(document.createTextNode('연봉 6,000만 이상 직장인은 본업만으로도 이미 24%(지방세 포함 26.4%) 구간에 걸쳐 있어, 3.3%만 떼고 받은 부업 소득에 5월 약 23%p가 추가 과세됩니다. 부업 입금액의 15~20%는 세금 통장에 따로 떼어 두세요.'));
    right.appendChild(call);

    grid.appendChild(left);
    grid.appendChild(right);
    rootEl.appendChild(grid);
  }

  function renderCheckTab(rootEl, st, redraw) {
    var card = el('section', 'vfts-card');
    var done = 0;
    FREELANCER_CHECKLIST.forEach(function (it) { if (st.checkedIds[it.id]) done += 1; });
    card.appendChild(el('h2', 'vfts-card-title', '5월 종소세 프리랜서·N잡러 8대 절세 체크표 (' + done + '/' + FREELANCER_CHECKLIST.length + ')'));

    var list = el('div', 'vfts-check-list');
    FREELANCER_CHECKLIST.forEach(function (it) {
      var checked = Boolean(st.checkedIds[it.id]);
      var row = el('label', 'vfts-check-item' + (checked ? ' is-checked' : ''));
      var cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.className = 'vfts-check-box';
      cb.checked = checked;
      cb.addEventListener('change', function () {
        st.checkedIds[it.id] = cb.checked;
        redraw();
      });
      row.appendChild(cb);

      var body = el('div', 'vfts-check-body');
      body.appendChild(el('div', 'vfts-check-title', it.title));
      body.appendChild(el('div', 'vfts-check-tip', it.tip));
      row.appendChild(body);
      list.appendChild(row);
    });
    card.appendChild(list);
    rootEl.appendChild(card);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', renderApp);
  } else {
    renderApp();
  }
})(typeof window !== 'undefined' ? window : globalThis);
