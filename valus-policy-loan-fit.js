/* VALUS LAB 2026 정책대출 3종(신생아특례·디딤돌·버팀목) 자격·우대금리·이자 절감 판정기 (0원 로컬 연산) */
(function (root) {
  'use strict';

  var STORAGE_KEY = 'valus_policy_loan_fit_v1';

  var APPLY_CHECKLIST = [
    { id: 'p1', title: '잔금일 30~50일 전 기금e든든(주택도시기금) 온라인 사전 신청', tip: '자산심사(사전·사후)에 2~3주 이상 걸리므로 계약서 작성 직후 바로 신청하세요.' },
    { id: 'p2', title: '방공제(서울 5,500만 차감) 대비 MCG 모기지신용보증 가입 요청', tip: 'MCG 가입이 안 되는 주택은 최우선변제금만큼 한도가 빠지므로 은행에 사전 확인 필수입니다.' },
    { id: 'p3', title: '청약통장 가입기간(5년/10년/15년) 확인서 발급으로 우대금리 0.3~0.5%p 확보', tip: '납입 회차와 가입 기간 기준을 채우면 우대금리가 적용되며 대출 실행 후 해지해도 유지됩니다.' },
    { id: 'p4', title: '부부합산 순자산 기준(매매 4.69억 · 전세 3.45억) 사전 점검', tip: '자동차 가액·금융자산·분양권이 모두 합산되며 대출 잔액은 차감해 순자산으로 산정합니다.' },
    { id: 'p5', title: '디딤돌·신생아 특례 실거주 의무(1개월 내 전입 + 1년 이상 거주) 준수', tip: '타당한 사유 없이 실거주 의무를 어기면 기한이익상실로 대출 전액 회수 대상이 됩니다.' },
    { id: 'p6', title: '신생아 특례 5년 종료 후 금리 전환 대비 (출산 추가 시 +5년 연장)', tip: '특례기간 중 추가 출산 시 신생아 1명당 금리 0.2%p 추가 인하 및 특례 5년 연장이 적용됩니다.' },
    { id: 'p7', title: '디딤돌·신생아는 정책대출이라 스트레스 DSR 3단계에서 유리(DTI 60% 중심)', tip: '시중은행 주담대보다 한도가 넓게 나오는 핵심 이유이므로 기존 마통·신용 정리와 함께 확인하세요.' },
    { id: 'p8', title: '수탁은행 5곳(우리·국민·하나·농협·신한) 중 주거래·부대비용 조건 비교', tip: '기금 금리는 동일하지만 은행별 상담 속도·인지세·채권 안내 편의가 다릅니다.' }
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

  /** 원리금균등 월 납입액 (만 원) */
  function calcMonthlyPmt(principalMan, annualRatePct, years) {
    var p = Math.max(0, Number(principalMan) || 0);
    var n = Math.max(12, Math.round((Number(years) || 30) * 12));
    var r = Math.max(0.0001, (Number(annualRatePct) || 3.0) / 100 / 12);
    var pmt = p * (r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
    return pmt;
  }

  /**
   * 1) 2026 정책대출 3종 자격·우대금리·최대한도 판정 엔진
   */
  function evaluatePolicyLoans(opts) {
    var purpose = opts.purpose === 'jeonse' ? 'jeonse' : 'buy'; // 'buy' | 'jeonse'
    var hhType = opts.hhType || 'newborn'; // 'newborn' | 'newlywed' | 'first_home' | 'youth' | 'general'
    var incomeMan = Math.max(0, Number(opts.incomeMan) || 8000);
    var netAssetMan = Math.max(0, Number(opts.netAssetMan) || 30000);
    var housePriceMan = Math.max(5000, Number(opts.housePriceMan) || 70000);
    var isOver85 = Boolean(opts.isOver85);
    var extraKids = Math.max(0, Math.min(3, Number(opts.extraKids) || 0));
    var subYears = Math.max(0, Number(opts.subYears) || 0); // 청약 가입기간 (0 / 5 / 10 / 15)
    var marketRatePct = Math.max(2.5, Math.min(8.0, Number(opts.marketRatePct) || 4.2));
    var loanYears = Math.max(10, Math.min(30, Number(opts.loanYears) || 30));

    var subDiscount = subYears >= 15 ? 0.5 : (subYears >= 10 ? 0.4 : (subYears >= 5 ? 0.3 : 0));
    var kidsDiscount = extraKids * 0.2;

    var results = [];

    if (purpose === 'buy') {
      // (A) 신생아 특례 디딤돌 (매매)
      var nbFails = [];
      if (hhType !== 'newborn') nbFails.push('2년 내 출산·입양 가구 전용');
      if (incomeMan > 20000) nbFails.push('소득 2.0억 초과 (+' + fmtMan(incomeMan - 20000) + ')');
      if (netAssetMan > 46900) nbFails.push('순자산 4.69억 초과 (+' + fmtMan(netAssetMan - 46900) + ')');
      if (housePriceMan > 90000) nbFails.push('매매가 9억 초과 (+' + fmtMan(housePriceMan - 90000) + ')');
      if (isOver85) nbFails.push('전용 85㎡ 이하 요건 초과');

      var nbBaseRate = incomeMan <= 8500 ? 2.15 : (incomeMan <= 13000 ? 2.85 : 3.45);
      var nbRate = Math.max(1.2, Number((nbBaseRate - kidsDiscount - subDiscount).toFixed(2)));
      var nbLtv = hhType === 'first_home' ? 0.8 : 0.7;
      var nbLimit = Math.min(50000, Math.round(housePriceMan * nbLtv));
      results.push({
        id: 'newborn_buy',
        name: '신생아 특례 디딤돌 (매매)',
        eligible: nbFails.length === 0,
        ratePct: nbRate,
        maxLimitMan: nbLimit,
        failReasons: nbFails,
        highlight: '최대 5억 · 연 ' + nbRate.toFixed(2) + '% · 5년 특례(추가출산 연장)'
      });

      // (B) 내집마련 디딤돌 대출 (일반/생애최초/신혼)
      var ddIncomeCap = (hhType === 'newlywed' || hhType === 'newborn' || extraKids >= 2)
        ? 8500 : (hhType === 'first_home' ? 7000 : 6000);
      var ddPriceCap = (hhType === 'newlywed' || hhType === 'newborn' || extraKids >= 2) ? 60000 : 50000;
      var ddMaxCap = (hhType === 'newlywed' || hhType === 'newborn' || extraKids >= 2)
        ? 40000 : (hhType === 'first_home' ? 30000 : 25000);

      var ddFails = [];
      if (incomeMan > ddIncomeCap) ddFails.push('소득 ' + fmtMan(ddIncomeCap) + ' 초과 (+' + fmtMan(incomeMan - ddIncomeCap) + ')');
      if (netAssetMan > 46900) ddFails.push('순자산 4.69억 초과 (+' + fmtMan(netAssetMan - 46900) + ')');
      if (housePriceMan > ddPriceCap) ddFails.push('매매가 ' + fmtMan(ddPriceCap) + ' 초과');
      if (isOver85) ddFails.push('전용 85㎡ 이하 요건 초과');

      var ddBaseRate = incomeMan <= 4000 ? 2.95 : (incomeMan <= 6000 ? 3.25 : 3.55);
      var ddRate = Math.max(1.5, Number((ddBaseRate - Math.min(0.5, subDiscount) - (hhType === 'newlywed' ? 0.2 : 0) - (extraKids * 0.2)).toFixed(2)));
      var ddLtv = (hhType === 'first_home' || hhType === 'newlywed') ? 0.75 : 0.7;
      var ddLimit = Math.min(ddMaxCap, Math.round(housePriceMan * ddLtv));
      results.push({
        id: 'didimdol_buy',
        name: '내집마련 디딤돌 대출 (매매)',
        eligible: ddFails.length === 0,
        ratePct: ddRate,
        maxLimitMan: ddLimit,
        failReasons: ddFails,
        highlight: '최대 ' + fmtMan(ddLimit) + ' · 연 ' + ddRate.toFixed(2) + '% · 장기 고정'
      });

      // (C) 특례보금자리 / 보금자리론 (일반 무주택 보완)
      var bgIncomeCap = (hhType === 'newlywed' || hhType === 'newborn') ? 8500 : 7000;
      var bgFails = [];
      if (incomeMan > bgIncomeCap) bgFails.push('소득 ' + fmtMan(bgIncomeCap) + ' 초과');
      if (housePriceMan > 60000) bgFails.push('매매가 6억 초과');

      var bgRate = Math.max(3.1, Number((3.85 - (hhType === 'newlywed' ? 0.2 : 0) - (extraKids * 0.15)).toFixed(2)));
      var bgLimit = Math.min(36000, Math.round(housePriceMan * 0.7));
      results.push({
        id: 'bogeumjari_buy',
        name: '보금자리론 (장기 고정 매매)',
        eligible: bgFails.length === 0,
        ratePct: bgRate,
        maxLimitMan: bgLimit,
        failReasons: bgFails,
        highlight: '순자산 심사 없음 · 최대 ' + fmtMan(bgLimit) + ' · 연 ' + bgRate.toFixed(2) + '%'
      });
    } else {
      // 전세 정책대출 3종
      // (A) 신생아 특례 버팀목
      var njFails = [];
      if (hhType !== 'newborn') njFails.push('2년 내 출산·입양 가구 전용');
      if (incomeMan > 20000) njFails.push('소득 2.0억 초과');
      if (netAssetMan > 34500) njFails.push('순자산 3.45억 초과 (+' + fmtMan(netAssetMan - 34500) + ')');
      if (housePriceMan > 50000) njFails.push('보증금 5억 초과 (수도권 기준)');
      if (isOver85) njFails.push('전용 85㎡ 이하 요건 초과');

      var njBase = incomeMan <= 7500 ? 1.85 : (incomeMan <= 13000 ? 2.45 : 3.05);
      var njRate = Math.max(1.1, Number((njBase - kidsDiscount).toFixed(2)));
      var njLimit = Math.min(30000, Math.round(housePriceMan * 0.8));
      results.push({
        id: 'newborn_jeonse',
        name: '신생아 특례 버팀목 (전세)',
        eligible: njFails.length === 0,
        ratePct: njRate,
        maxLimitMan: njLimit,
        failReasons: njFails,
        highlight: '최대 3억 · 연 ' + njRate.toFixed(2) + '% · 보증금 80% 이내'
      });

      // (B) 신혼부부 전용 버팀목
      var nwFails = [];
      if (hhType !== 'newlywed' && hhType !== 'newborn') nwFails.push('혼인 7년 이내 신혼부부 전용');
      if (incomeMan > 7500) nwFails.push('소득 7,500만 초과 (+' + fmtMan(incomeMan - 7500) + ')');
      if (netAssetMan > 34500) nwFails.push('순자산 3.45억 초과');
      if (housePriceMan > 40000) nwFails.push('보증금 4억 초과 (수도권 기준)');
      if (isOver85) nwFails.push('전용 85㎡ 이하 요건 초과');

      var nwRate = Math.max(1.5, Number(((incomeMan <= 4000 ? 2.3 : 2.85) - (extraKids * 0.2)).toFixed(2)));
      var nwLimit = Math.min(30000, Math.round(housePriceMan * 0.8));
      results.push({
        id: 'newlywed_jeonse',
        name: '신혼부부 전용 버팀목 (전세)',
        eligible: nwFails.length === 0,
        ratePct: nwRate,
        maxLimitMan: nwLimit,
        failReasons: nwFails,
        highlight: '최대 3억 · 연 ' + nwRate.toFixed(2) + '% · 보증금 80%'
      });

      // (C) 청년 전용 버팀목
      var ytFails = [];
      if (hhType !== 'youth') ytFails.push('만 19~34세 무주택 세대주 청년 전용');
      if (incomeMan > 5000) ytFails.push('소득 5,000만 초과 (+' + fmtMan(incomeMan - 5000) + ')');
      if (netAssetMan > 34500) ytFails.push('순자산 3.45억 초과');
      if (housePriceMan > 30000) ytFails.push('보증금 3억 초과');
      if (isOver85) ytFails.push('전용 85㎡ 이하 요건 초과');

      var ytRate = incomeMan <= 2000 ? 2.0 : (incomeMan <= 4000 ? 2.5 : 2.9);
      var ytLimit = Math.min(20000, Math.round(housePriceMan * 0.8));
      results.push({
        id: 'youth_jeonse',
        name: '청년 전용 버팀목 (전세)',
        eligible: ytFails.length === 0,
        ratePct: ytRate,
        maxLimitMan: ytLimit,
        failReasons: ytFails,
        highlight: '최대 2억 · 연 ' + ytRate.toFixed(2) + '% · 만 19~34세'
      });
    }

    // 최적 통과 상품 선별 (통과 중 금리 최저)
    var passed = results.filter(function (r) { return r.eligible; }).sort(function (a, b) {
      return a.ratePct - b.ratePct;
    });
    var best = passed.length > 0 ? passed[0] : null;
    if (best) best.isBest = true;

    // 시중은행 비교 (매매는 원리금균등, 전세는 이자만 납입 기준)
    var comparePrincipalMan = best ? best.maxLimitMan : Math.min(40000, Math.round(housePriceMan * 0.7));
    var comparePolicyRate = best ? best.ratePct : 2.8;

    var policyMonthlyMan = 0;
    var marketMonthlyMan = 0;
    var totalSavingMan = 0;
    var saving5YrMan = 0;

    if (purpose === 'buy') {
      policyMonthlyMan = calcMonthlyPmt(comparePrincipalMan, comparePolicyRate, loanYears);
      marketMonthlyMan = calcMonthlyPmt(comparePrincipalMan, marketRatePct, loanYears);
      var policyTotalInt = policyMonthlyMan * loanYears * 12 - comparePrincipalMan;
      var marketTotalInt = marketMonthlyMan * loanYears * 12 - comparePrincipalMan;
      totalSavingMan = Math.max(0, marketTotalInt - policyTotalInt);
      saving5YrMan = Math.max(0, (marketMonthlyMan - policyMonthlyMan) * 60);
    } else {
      // 전세 만기일시상환 월이자 비교 (기본 2년~4년 거치)
      policyMonthlyMan = comparePrincipalMan * (comparePolicyRate / 100 / 12);
      marketMonthlyMan = comparePrincipalMan * (marketRatePct / 100 / 12);
      saving5YrMan = Math.max(0, (marketMonthlyMan - policyMonthlyMan) * 24); // 2년 계약 기준 절감
      totalSavingMan = Math.max(0, (marketMonthlyMan - policyMonthlyMan) * 48); // 4년(갱신 포함) 절감
    }

    return {
      purpose: purpose,
      best: best,
      passedCount: passed.length,
      results: results,
      comparePrincipalMan: comparePrincipalMan,
      comparePolicyRate: comparePolicyRate,
      marketRatePct: marketRatePct,
      loanYears: loanYears,
      policyMonthlyMan: Number(policyMonthlyMan.toFixed(1)),
      marketMonthlyMan: Number(marketMonthlyMan.toFixed(1)),
      monthlySaveMan: Number(Math.max(0, marketMonthlyMan - policyMonthlyMan).toFixed(1)),
      saving5YrMan: Math.round(saving5YrMan),
      totalSavingMan: Math.round(totalSavingMan)
    };
  }

  var engine = {
    APPLY_CHECKLIST: APPLY_CHECKLIST,
    fmtMan: fmtMan,
    calcMonthlyPmt: calcMonthlyPmt,
    evaluatePolicyLoans: evaluatePolicyLoans
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = engine;
  }
  if (root) {
    root.ValusPolicyLoanEngine = engine;
  }

  if (typeof document === 'undefined') return;

  function loadState() {
    var defaults = {
      activeTab: 'fit',
      purpose: 'buy',
      hhType: 'newborn',
      incomeMan: 11000,
      netAssetMan: 32000,
      housePriceMan: 75000,
      isOver85: false,
      extraKids: 0,
      subYears: 5,
      marketRatePct: 4.2,
      loanYears: 30,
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

  function buildCompareSvg(ev) {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 560 150');
    svg.setAttribute('class', 'vplf-svg');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', '정책대출 vs 시중은행 월 납입액 비교 막대 그래프');

    var maxV = Math.max(ev.marketMonthlyMan, ev.policyMonthlyMan, 10) * 1.18;
    var rows = [
      { label: '정책대출 (' + ev.comparePolicyRate.toFixed(2) + '%)', val: ev.policyMonthlyMan, color: '#1b64da' },
      { label: '시중은행 (' + ev.marketRatePct.toFixed(1) + '%)', val: ev.marketMonthlyMan, color: '#94a3b8' }
    ];

    rows.forEach(function (r, i) {
      var y = 26 + i * 62;
      var lbl = document.createElementNS(ns, 'text');
      lbl.setAttribute('x', '8');
      lbl.setAttribute('y', String(y));
      lbl.setAttribute('font-size', '12');
      lbl.setAttribute('font-weight', '700');
      lbl.setAttribute('fill', '#333d4b');
      lbl.textContent = r.label;
      svg.appendChild(lbl);

      var barW = Math.max(12, (r.val / maxV) * 400);
      var rect = document.createElementNS(ns, 'rect');
      rect.setAttribute('x', '8');
      rect.setAttribute('y', String(y + 10));
      rect.setAttribute('width', barW.toFixed(1));
      rect.setAttribute('height', '26');
      rect.setAttribute('rx', '7');
      rect.setAttribute('fill', r.color);
      svg.appendChild(rect);

      var vTxt = document.createElementNS(ns, 'text');
      vTxt.setAttribute('x', (16 + barW).toFixed(1));
      vTxt.setAttribute('y', String(y + 28));
      vTxt.setAttribute('font-size', '12.5');
      vTxt.setAttribute('font-weight', '800');
      vTxt.setAttribute('fill', r.color === '#1b64da' ? '#1b64da' : '#4e5968');
      vTxt.textContent = '월 ' + r.val.toLocaleString('ko-KR') + '만 원';
      svg.appendChild(vTxt);
    });

    return svg;
  }

  function mountApp() {
    var container = document.getElementById('valusPolicyLoanApp');
    if (!container) return;

    var state = loadState();
    var toastMsg = '';

    function setToast(msg) {
      toastMsg = msg;
      render();
      window.setTimeout(function () {
        if (toastMsg === msg) {
          toastMsg = '';
          render();
        }
      }, 2600);
    }

    function createRangeField(label, valueText, min, max, step, val, minHint, maxHint, onChange) {
      var wrap = el('div', 'vplf-field');
      var row = el('div', 'vplf-label-row');
      row.appendChild(el('label', 'vplf-label', label));
      row.appendChild(el('span', 'vplf-val-strong', valueText));
      wrap.appendChild(row);

      var input = document.createElement('input');
      input.type = 'range';
      input.className = 'vplf-range';
      input.min = String(min);
      input.max = String(max);
      input.step = String(step);
      input.value = String(val);
      input.addEventListener('input', function (e) {
        onChange(Number(e.target.value));
      });
      wrap.appendChild(input);

      var hints = el('div', 'vplf-range-hints');
      hints.appendChild(el('span', '', minHint));
      hints.appendChild(el('span', '', maxHint));
      wrap.appendChild(hints);
      return wrap;
    }

    function render() {
      saveState(state);
      container.textContent = '';

      var ev = evaluatePolicyLoans(state);
      var shell = el('div', 'vplf-shell');

      var hero = el('section', 'vplf-hero');
      hero.appendChild(el('span', 'vplf-badge', '2026 신생아특례 · 디딤돌 · 버팀목 3종 통합 판정 (100% 로컬 0원)'));
      hero.appendChild(el('h1', 'vplf-hero-title', '2026 정책대출 3종 자격·우대금리·시중 주담대 이자 절감 1초 판정기'));
      hero.appendChild(el('p', 'vplf-hero-desc', '연소득·순자산·주택가만 입력하면 내가 통과하는 최저금리 정책대출, 탈락 시 정확한 초과 항목, 시중은행 대비 30년 이자 절감액과 기금e든든 방공제 체크표까지 한 번에 확인합니다.'));
      shell.appendChild(hero);

      var tabs = el('div', 'vplf-tabs');
      tabs.setAttribute('role', 'tablist');
      [
        { id: 'fit', label: '1. 3종 자격 1초 판정' },
        { id: 'saving', label: '2. 시중 주담대 이자 절감' },
        { id: 'check', label: '3. 기금e든든·방공제 체크' }
      ].forEach(function (t) {
        var btn = el('button', 'vplf-tab-btn' + (state.activeTab === t.id ? ' is-active' : ''), t.label);
        btn.type = 'button';
        btn.setAttribute('role', 'tab');
        btn.setAttribute('aria-selected', state.activeTab === t.id ? 'true' : 'false');
        btn.addEventListener('click', function () {
          state.activeTab = t.id;
          render();
        });
        tabs.appendChild(btn);
      });
      shell.appendChild(tabs);

      if (state.activeTab === 'fit') {
        shell.appendChild(renderFitTab(ev));
      } else if (state.activeTab === 'saving') {
        shell.appendChild(renderSavingTab(ev));
      } else {
        shell.appendChild(renderCheckTab());
      }

      shell.appendChild(el('footer', 'vplf-disclaimer',
        '안내: 본 판정기는 2026년 주택도시기금 신생아 특례·내집마련 디딤돌·버팀목 대출 일반 기준(소득·순자산 4.69억/3.45억·주택가·전용 85㎡)을 바탕으로 한 참고용 시뮬레이터입니다. 모든 입력값은 브라우저 내부에만 저장되며, 최종 대출 가부와 우대금리는 기금e든든 자산심사 및 수탁은행 심사에 따릅니다.'));

      container.appendChild(shell);
    }

    function renderFitTab(ev) {
      var grid = el('div', 'vplf-grid');

      var left = el('section', 'vplf-card');
      left.appendChild(el('h2', 'vplf-card-title', '내 가구 · 소득 · 순자산 · 주택 조건'));

      // 매매 vs 전세
      var pRow = el('div', 'vplf-chip-row');
      pRow.style.marginTop = '10px';
      [
        { id: 'buy', label: '주택 매매 (구입 자금)' },
        { id: 'jeonse', label: '전세 임차 (보증금)' }
      ].forEach(function (p) {
        var b = el('button', 'vplf-chip' + (state.purpose === p.id ? ' is-active' : ''), p.label);
        b.type = 'button';
        b.addEventListener('click', function () {
          state.purpose = p.id;
          if (p.id === 'jeonse' && state.housePriceMan > 55000) state.housePriceMan = 35000;
          if (p.id === 'buy' && state.housePriceMan < 40000) state.housePriceMan = 75000;
          render();
        });
        pRow.appendChild(b);
      });
      left.appendChild(pRow);

      // 가구 유형
      var hhRow = el('div', 'vplf-chip-row');
      [
        { id: 'newborn', label: '2년 내 출산(신생아)' },
        { id: 'newlywed', label: '신혼(7년 이내)' },
        { id: 'first_home', label: '생애최초' },
        { id: 'youth', label: '청년(19~34세)' },
        { id: 'general', label: '일반 무주택' }
      ].forEach(function (h) {
        var b = el('button', 'vplf-chip' + (state.hhType === h.id ? ' is-active' : ''), h.label);
        b.type = 'button';
        b.addEventListener('click', function () {
          state.hhType = h.id;
          render();
        });
        hhRow.appendChild(b);
      });
      left.appendChild(hhRow);

      left.appendChild(createRangeField(
        '부부합산 세전 연소득',
        fmtMan(state.incomeMan),
        2000, 25000, 500, state.incomeMan, '2,000만', '2.5억',
        function (v) { state.incomeMan = v; render(); }
      ));

      left.appendChild(createRangeField(
        '가구 순자산 (매매 4.69억 · 전세 3.45억 기준)',
        fmtMan(state.netAssetMan),
        5000, 70000, 500, state.netAssetMan, '5,000만', '7억',
        function (v) { state.netAssetMan = v; render(); }
      ));

      left.appendChild(createRangeField(
        state.purpose === 'jeonse' ? '전세 보증금' : '매매 주택 가격',
        fmtMan(state.housePriceMan),
        10000, 120000, 1000, state.housePriceMan, '1억 원', '12억 원',
        function (v) { state.housePriceMan = v; render(); }
      ));

      // 면적 · 청약기간 · 추가 자녀
      var optRow = el('div', 'vplf-chip-row');
      [
        { v: false, l: '전용 85㎡ 이하 (국평)' },
        { v: true, l: '전용 85㎡ 초과' }
      ].forEach(function (a) {
        var b = el('button', 'vplf-chip' + (state.isOver85 === a.v ? ' is-active' : ''), a.l);
        b.type = 'button';
        b.addEventListener('click', function () { state.isOver85 = a.v; render(); });
        optRow.appendChild(b);
      });
      left.appendChild(optRow);

      var subLbl = el('div', 'vplf-label', '청약통장 가입기간 우대금리');
      subLbl.style.marginBottom = '6px';
      left.appendChild(subLbl);
      var subRow = el('div', 'vplf-chip-row');
      [0, 5, 10, 15].forEach(function (yr) {
        var b = el('button', 'vplf-chip' + (state.subYears === yr ? ' is-active' : ''), yr === 0 ? '5년 미만' : (yr + '년 이상'));
        b.type = 'button';
        b.addEventListener('click', function () { state.subYears = yr; render(); });
        subRow.appendChild(b);
      });
      left.appendChild(subRow);

      var kidLbl = el('div', 'vplf-label', '기존·추가 자녀 우대 (1명당 -0.2%p)');
      kidLbl.style.marginBottom = '6px';
      left.appendChild(kidLbl);
      var kidRow = el('div', 'vplf-chip-row');
      [0, 1, 2, 3].forEach(function (k) {
        var b = el('button', 'vplf-chip' + (state.extraKids === k ? ' is-active' : ''), k === 0 ? '해당 없음' : (k + '명 우대'));
        b.type = 'button';
        b.addEventListener('click', function () { state.extraKids = k; render(); });
        kidRow.appendChild(b);
      });
      left.appendChild(kidRow);

      grid.appendChild(left);

      // 우측 판정 결과
      var right = el('section', 'vplf-card');

      var conc = el('div', 'vplf-conclusion');
      conc.appendChild(el('div', 'vplf-conclusion-eyebrow', '2026 정책대출 1초 자격 판정 결과'));
      var cp = el('p', 'vplf-conclusion-text');
      if (ev.best) {
        cp.appendChild(document.createTextNode('최적 추천은 '));
        cp.appendChild(el('strong', '', ev.best.name + ' (연 ' + ev.best.ratePct.toFixed(2) + '% · 최대 ' + fmtMan(ev.best.maxLimitMan) + ')'));
        cp.appendChild(document.createTextNode('입니다. 시중은행(' + ev.marketRatePct.toFixed(1) + '%) 대비 매달 '));
        cp.appendChild(el('strong', '', fmtMan(ev.monthlySaveMan)));
        cp.appendChild(document.createTextNode(', 누적 ' + fmtMan(ev.totalSavingMan) + '을 아낄 수 있습니다.'));
      } else {
        cp.appendChild(document.createTextNode('현재 조건으로는 기금 정책대출 3종 기준을 넘었습니다. 아래 항목별 '));
        cp.appendChild(el('strong', '', '초과 사유'));
        cp.appendChild(document.createTextNode('를 확인하고 주택가·순자산 조정 또는 시중 주담대 갈아타기 전략을 검토하세요.'));
      }
      conc.appendChild(cp);
      right.appendChild(conc);

      var list = el('div', 'vplf-loan-list');
      ev.results.forEach(function (r) {
        var cls = 'vplf-loan-card ' + (r.isBest ? 'is-best' : (r.eligible ? 'is-pass' : 'is-fail'));
        var card = el('div', cls);
        var top = el('div', 'vplf-loan-top');
        top.appendChild(el('span', 'vplf-loan-name', r.name));
        var pill = el('span', 'vplf-status-pill ' + (r.isBest ? 'is-best' : (r.eligible ? 'is-pass' : 'is-fail')),
          r.isBest ? '최저금리 통과 (추천)' : (r.eligible ? '자격 통과' : '기준 초과'));
        top.appendChild(pill);
        card.appendChild(top);

        var met = el('div', 'vplf-loan-metrics');
        met.appendChild(el('span', '', '예상 금리: 연 ' + r.ratePct.toFixed(2) + '%'));
        met.appendChild(el('span', '', '최대 한도: ' + fmtMan(r.maxLimitMan)));
        card.appendChild(met);

        if (r.eligible) {
          card.appendChild(el('div', 'vplf-loan-reason', r.highlight));
        } else {
          card.appendChild(el('div', 'vplf-loan-reason is-fail', '미충족 사유: ' + r.failReasons.join(' · ')));
        }
        list.appendChild(card);
      });
      right.appendChild(list);

      var acts = el('div', 'vplf-actions');
      var copyBtn = el('button', 'vplf-btn-primary', '판정 요약 복사');
      copyBtn.type = 'button';
      copyBtn.addEventListener('click', function () {
        var txt = '[VALUS LAB 2026 정책대출 판정]\n'
          + '- 소득 ' + fmtMan(state.incomeMan) + ' / 순자산 ' + fmtMan(state.netAssetMan) + ' / 주택가 ' + fmtMan(state.housePriceMan) + '\n'
          + (ev.best
            ? ('- 최적 통과: ' + ev.best.name + ' (연 ' + ev.best.ratePct.toFixed(2) + '% · 최대 ' + fmtMan(ev.best.maxLimitMan) + ')\n- 시중은행 대비 절감: 월 ' + ev.monthlySaveMan + '만 / 누적 ' + fmtMan(ev.totalSavingMan))
            : '- 현재 조건 정책대출 3종 기준 초과 (시중 주담대 비교 필요)');
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(txt).then(function () {
            setToast('판정 결과가 복사되었습니다.');
          }).catch(function () {
            setToast('복사 권한이 없어 수동 복사가 필요합니다.');
          });
        } else {
          setToast('이 브라우저는 자동 복사를 지원하지 않습니다.');
        }
      });
      acts.appendChild(copyBtn);

      var lDebt = el('a', 'vplf-btn-ghost', '마통 해지 DSR 회복 →');
      lDebt.href = './debt-diet-planner.html';
      acts.appendChild(lDebt);

      if (toastMsg) acts.appendChild(el('span', 'vplf-toast', toastMsg));
      right.appendChild(acts);

      grid.appendChild(right);
      return grid;
    }

    function renderSavingTab(ev) {
      var grid = el('div', 'vplf-grid');

      var left = el('section', 'vplf-card');
      left.appendChild(el('h2', 'vplf-card-title', '시중은행 주담대·전세대출 비교 조건'));

      left.appendChild(createRangeField(
        '비교 시중은행 대출 금리',
        '연 ' + state.marketRatePct.toFixed(1) + '%',
        3.0, 6.5, 0.1, state.marketRatePct, '3.0%', '6.5%',
        function (v) { state.marketRatePct = v; render(); }
      ));

      if (state.purpose === 'buy') {
        var yrRow = el('div', 'vplf-chip-row');
        [15, 20, 30].forEach(function (y) {
          var b = el('button', 'vplf-chip' + (state.loanYears === y ? ' is-active' : ''), y + '년 원리금균등');
          b.type = 'button';
          b.addEventListener('click', function () { state.loanYears = y; render(); });
          yrRow.appendChild(b);
        });
        left.appendChild(yrRow);
      }

      var infoBox = el('div', 'vplf-conclusion');
      infoBox.style.marginTop = '12px';
      infoBox.appendChild(el('div', 'vplf-conclusion-eyebrow', '비교 기준 대출금'));
      infoBox.appendChild(el('p', 'vplf-conclusion-text', fmtMan(ev.comparePrincipalMan) + ' 기준 · 정책 연 ' + ev.comparePolicyRate.toFixed(2) + '% vs 시중 연 ' + ev.marketRatePct.toFixed(1) + '%'));
      left.appendChild(infoBox);

      grid.appendChild(left);

      var right = el('section', 'vplf-card');

      var kpis = el('div', 'vplf-kpi-grid');
      var k1 = el('div', 'vplf-kpi is-accent');
      k1.appendChild(el('div', 'vplf-kpi-label', '매달 아끼는 원리금·이자'));
      k1.appendChild(el('div', 'vplf-kpi-num', '월 ' + ev.monthlySaveMan.toLocaleString('ko-KR') + '만 원'));
      k1.appendChild(el('div', 'vplf-kpi-sub', '연 약 ' + fmtMan(ev.monthlySaveMan * 12) + ' 절감'));
      kpis.appendChild(k1);

      var k2 = el('div', 'vplf-kpi is-safe');
      k2.appendChild(el('div', 'vplf-kpi-label', state.purpose === 'buy' ? '초기 5년 특례 절감액' : '2년 계약 절감액'));
      k2.appendChild(el('div', 'vplf-kpi-num', fmtMan(ev.saving5YrMan)));
      k2.appendChild(el('div', 'vplf-kpi-sub', '금리차 ' + Math.max(0, ev.marketRatePct - ev.comparePolicyRate).toFixed(2) + '%p'));
      kpis.appendChild(k2);

      var k3 = el('div', 'vplf-kpi is-safe');
      k3.appendChild(el('div', 'vplf-kpi-label', state.purpose === 'buy' ? (ev.loanYears + '년 총 이자 절감') : '4년(갱신) 총 절감'));
      k3.appendChild(el('div', 'vplf-kpi-num', fmtMan(ev.totalSavingMan)));
      k3.appendChild(el('div', 'vplf-kpi-sub', '대출금 ' + fmtMan(ev.comparePrincipalMan) + ' 기준'));
      kpis.appendChild(k3);
      right.appendChild(kpis);

      var chartBox = el('div', 'vplf-chart-box');
      chartBox.appendChild(el('div', 'vplf-chart-title', '월 납입액 1초 비교 (정책대출 vs 시중은행)'));
      chartBox.appendChild(buildCompareSvg(ev));
      right.appendChild(chartBox);

      var tWrap = el('div', 'vplf-table-wrap');
      var tbl = el('table', 'vplf-table');
      var thead = el('thead');
      var hr = el('tr');
      ['구분', '적용 금리', '월 납입액', state.purpose === 'buy' ? '5년 절감액' : '2년 절감액'].forEach(function (h) {
        hr.appendChild(el('th', '', h));
      });
      thead.appendChild(hr);
      tbl.appendChild(thead);

      var tbody = el('tbody');
      var tr1 = el('tr', 'is-highlight');
      tr1.appendChild(el('td', '', ev.best ? ev.best.name : '정책대출 가정'));
      tr1.appendChild(el('td', '', '연 ' + ev.comparePolicyRate.toFixed(2) + '%'));
      tr1.appendChild(el('td', '', '월 ' + ev.policyMonthlyMan.toLocaleString('ko-KR') + '만'));
      tr1.appendChild(el('td', '', '-' + fmtMan(ev.saving5YrMan)));
      tbody.appendChild(tr1);

      var tr2 = el('tr', '');
      tr2.appendChild(el('td', '', '시중은행 일반 대출'));
      tr2.appendChild(el('td', '', '연 ' + ev.marketRatePct.toFixed(1) + '%'));
      tr2.appendChild(el('td', '', '월 ' + ev.marketMonthlyMan.toLocaleString('ko-KR') + '만'));
      tr2.appendChild(el('td', '', '기준'));
      tbody.appendChild(tr2);

      tbl.appendChild(tbody);
      tWrap.appendChild(tbl);
      right.appendChild(tWrap);

      grid.appendChild(right);
      return grid;
    }

    function renderCheckTab() {
      var card = el('section', 'vplf-card');
      var done = 0;
      APPLY_CHECKLIST.forEach(function (c) { if (state.checkedIds[c.id]) done += 1; });

      var head = el('div', 'vplf-card-head');
      head.appendChild(el('h2', 'vplf-card-title', '기금e든든 신청 · 방공제(MCG) · 실거주 8대 체크리스트 (' + done + '/' + APPLY_CHECKLIST.length + ')'));
      var rst = el('button', 'vplf-btn-ghost', '초기화');
      rst.type = 'button';
      rst.style.padding = '5px 10px';
      rst.style.fontSize = '0.76rem';
      rst.addEventListener('click', function () {
        state.checkedIds = {};
        setToast('체크리스트를 초기화했습니다.');
      });
      head.appendChild(rst);
      card.appendChild(head);

      APPLY_CHECKLIST.forEach(function (c) {
        var isDone = Boolean(state.checkedIds[c.id]);
        var row = el('label', 'vplf-check-item' + (isDone ? ' is-done' : ''));
        var cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.checked = isDone;
        cb.addEventListener('change', function (e) {
          state.checkedIds[c.id] = e.target.checked;
          render();
        });
        row.appendChild(cb);
        var box = el('div', '');
        box.appendChild(el('div', 'vplf-check-title', c.title));
        box.appendChild(el('div', 'vplf-check-tip', c.tip));
        row.appendChild(box);
        card.appendChild(row);
      });

      if (toastMsg) card.appendChild(el('div', 'vplf-toast', toastMsg));
      return card;
    }

    render();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountApp);
  } else {
    mountApp();
  }
})(typeof window !== 'undefined' ? window : globalThis);
