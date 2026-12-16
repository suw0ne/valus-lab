/* VALUS LAB 2026 상속세 4대 공제(일괄5억·배우자30억·금융2억·동거주택6억) & 사전증여 10년 비교기 (0원 로컬 연산) */
(function (root) {
  'use strict';

  var STORAGE_KEY = 'valus_inheritance_tax_sim_v1';

  var INHERIT_CHECKLIST = [
    { id: 't1', title: '상속 개시 후 즉시 "안심상속 원스톱 서비스" 신청 (주민센터·정부24)', tip: '금융예금·주식·보험·부동산·국세·지방세·연금·부채를 한 번에 조회할 수 있습니다.' },
    { id: 't2', title: '부채가 재산보다 많으면 3개월 이내 가정법원 상속포기·한정승인 신청', tip: '사망을 안 날로부터 3개월이 지나면 빚까지 단순승인되므로 최우선으로 부채를 확인하세요.' },
    { id: 't3', title: '상속개시일 말일 + 6개월 내 자진신고 완료 → 산출세액 3% 즉시 공제', tip: '납부할 상속세가 0원이더라도 아파트 취득가액 확정을 위해 기한 내 신고하는 편이 유리합니다.' },
    { id: 't4', title: '배우자 5억 초과 공제(최대 30억)는 신고기한+9개월 내 실제 분할 등기 필수', tip: '미분할 시 최소 5억만 인정되므로 기한 내 협의분할 등기를 마쳐야 최대 30억 공제를 받습니다.' },
    { id: 't5', title: '상속세 0원 구간이라면 꼬마빌딩·단독주택 감정평가로 향후 양도세 취득가액 상향', tip: '공시가 대신 시가 감정으로 신고하면 상속세는 여전히 0원이면서 추후 매도 시 양도세를 수천만 줄입니다.' },
    { id: 't6', title: '사망 1~2년 전 예금 인출(1년 2억·2년 5억 이상) 사용처 증빙 정리', tip: '사용처가 불분명한 인출 현금은 추정상속재산으로 간주되어 상속재산에 합산 과세됩니다.' },
    { id: 't7', title: '상속세 2,000만 초과 시 최대 10년 연부연납(분할 납부) 제도 활용', tip: '현금이 부족해 아파트를 급매하지 않도록 담보 제공 후 최장 10년간 나눠 낼 수 있습니다.' },
    { id: 't8', title: '사전증여는 상속인 10년, 사위·며느리·손주(비상속인)는 5년 경과 시 합산 제외', tip: '사전 분산 증여는 10년(비상속인 5년) 이상 여유를 두고 진행해야 합산 과세를 완전히 피합니다.' }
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

  /** 현행 상증세 5단계 세율표 (과표 만 원 -> 산출세액 만 원 & 적용 최고세율) */
  function calcBracketTax(taxBaseMan) {
    var b = Math.max(0, Number(taxBaseMan) || 0);
    if (b <= 0) return { taxMan: 0, topRatePct: 0 };
    if (b <= 10000) return { taxMan: b * 0.10, topRatePct: 10 };
    if (b <= 50000) return { taxMan: b * 0.20 - 1000, topRatePct: 20 };
    if (b <= 100000) return { taxMan: b * 0.30 - 6000, topRatePct: 30 };
    if (b <= 300000) return { taxMan: b * 0.40 - 16000, topRatePct: 40 };
    return { taxMan: b * 0.50 - 46000, topRatePct: 50 };
  }

  /**
   * 1) 2026 상속세 4대 공제 정밀 계산 엔진
   */
  function calcInheritanceTax(opts) {
    var realEstateMan = Math.max(0, Number(opts.realEstateMan) || 0);
    var financialNetMan = Math.max(0, Number(opts.financialNetMan) || 0);
    var debtAndFuneralMan = Math.max(500, Number(opts.debtAndFuneralMan) || 1000);
    var hasSpouse = opts.hasSpouse !== false;
    var spouseActualShareMan = Math.max(0, Number(opts.spouseActualShareMan) || 50000);
    var numChildren = Math.max(1, Math.min(5, Math.round(Number(opts.numChildren) || 2)));
    var useCohabitHome = Boolean(opts.useCohabitHome); // 동거주택 상속공제 (최대 6억)
    var priorGift10YrMan = Math.max(0, Number(opts.priorGift10YrMan) || 0);

    var grossAssetMan = realEstateMan + financialNetMan;
    // 상속세 과세가액 = 총상속재산 - 공과금/채무/장례비 + 10년 이내 사전증여 합산
    var netEstateMan = Math.max(0, grossAssetMan - debtAndFuneralMan);
    var taxableEstateMan = netEstateMan + priorGift10YrMan;

    // 1) 일괄공제(5억) vs 기초(2억)+자녀(인당 5천)
    var lumpOrItemDed = Math.max(50000, 20000 + numChildren * 5000);

    // 2) 배우자 상속공제 (최소 5억 ~ 법정상속지분 한도 내 최대 30억)
    // 배우자 법정상속지분 비율 = 1.5 / (1.5 + 자녀수)
    var spouseDedMan = 0;
    var spouseLegalCapMan = 0;
    if (hasSpouse) {
      var legalRatio = 1.5 / (1.5 + numChildren);
      spouseLegalCapMan = Math.min(300000, Math.round(netEstateMan * legalRatio));
      // 최소 5억은 무조건 보장(실제 상속액이 5억 미만이어도 5억 공제)
      spouseDedMan = Math.max(50000, Math.min(spouseLegalCapMan, spouseActualShareMan));
      spouseDedMan = Math.min(300000, spouseDedMan);
    }

    // 3) 금융재산 상속공제 (2천 이하 전액, 2천~1억은 2천만, 1억 초과 20% 최대 2억)
    var finDedMan = 0;
    if (financialNetMan <= 2000) finDedMan = financialNetMan;
    else if (financialNetMan <= 10000) finDedMan = 2000;
    else finDedMan = Math.min(20000, Math.round(financialNetMan * 0.2));

    // 4) 동거주택 상속공제 (10년 이상 무주택 자녀 동거 1주택, 최대 6억)
    var cohabitDedMan = useCohabitHome ? Math.min(60000, realEstateMan) : 0;

    // 상속공제 종합한도 적용 (단순화: 사전증여 가산분 제외 상속재산 가액 한도)
    var rawTotalDedMan = lumpOrItemDed + spouseDedMan + finDedMan + cohabitDedMan;
    var effectiveDedMan = Math.min(netEstateMan, rawTotalDedMan);

    var taxBaseMan = Math.max(0, taxableEstateMan - effectiveDedMan);
    var br = calcBracketTax(taxBaseMan);
    var calcTaxMan = Math.round(br.taxMan);
    var reportDiscountMan = Math.round(calcTaxMan * 0.03); // 6개월 자진신고 3% 공제
    var finalTaxMan = Math.max(0, calcTaxMan - reportDiscountMan);
    var effRatePct = taxableEstateMan > 0 ? Number(((finalTaxMan / taxableEstateMan) * 100).toFixed(1)) : 0;

    return {
      grossAssetMan: Math.round(grossAssetMan),
      taxableEstateMan: Math.round(taxableEstateMan),
      lumpOrItemDedMan: Math.round(lumpOrItemDed),
      spouseDedMan: Math.round(spouseDedMan),
      spouseLegalCapMan: Math.round(spouseLegalCapMan),
      finDedMan: Math.round(finDedMan),
      cohabitDedMan: Math.round(cohabitDedMan),
      totalDedMan: Math.round(effectiveDedMan),
      taxBaseMan: Math.round(taxBaseMan),
      topRatePct: br.topRatePct,
      calcTaxMan: calcTaxMan,
      reportDiscountMan: reportDiscountMan,
      finalTaxMan: finalTaxMan,
      effRatePct: effRatePct
    };
  }

  /**
   * 2) 그대로 상속 vs 10년 전 사전증여 분산 절세 비교 엔진
   */
  function calcPreGiftCompare(opts) {
    var totalEstateMan = Math.max(50000, Number(opts.totalEstateMan) || 200000);
    var hasSpouse = opts.hasSpouse !== false;
    var numChildren = Math.max(1, Math.min(4, Math.round(Number(opts.numChildren) || 2)));
    var preGiftPerChildMan = Math.max(0, Number(opts.preGiftPerChildMan) || 15000); // 자녀 1인당 10년 전 사전증여액
    var preGiftSpouseMan = hasSpouse ? Math.max(0, Number(opts.preGiftSpouseMan) || 30000) : 0;

    // (A) 사전증여 없이 전액 상속
    var noGift = calcInheritanceTax({
      realEstateMan: Math.round(totalEstateMan * 0.8),
      financialNetMan: Math.round(totalEstateMan * 0.2),
      debtAndFuneralMan: 1000,
      hasSpouse: hasSpouse,
      spouseActualShareMan: 50000,
      numChildren: numChildren,
      useCohabitHome: false,
      priorGift10YrMan: 0
    });

    // (B) 10년 전 미리 분산 증여 (합산 제외 가정)
    var totalPreGiftMan = Math.min(totalEstateMan * 0.65, preGiftSpouseMan + preGiftPerChildMan * numChildren);
    var remainEstateMan = Math.max(0, totalEstateMan - totalPreGiftMan);

    // 사전증여세 계산 (배우자 6억 비과세, 자녀 각 5,000만 비과세 + 3개월 자진신고 3% 공제)
    var spouseGiftTaxBase = Math.max(0, preGiftSpouseMan - 60000);
    var spouseGiftTax = calcBracketTax(spouseGiftTaxBase).taxMan * 0.97;
    var childGiftTaxBase = Math.max(0, preGiftPerChildMan - 5000);
    var childrenGiftTax = calcBracketTax(childGiftTaxBase).taxMan * 0.97 * numChildren;
    var totalGiftTaxMan = Math.round(spouseGiftTax + childrenGiftTax);

    var afterGiftInherit = calcInheritanceTax({
      realEstateMan: Math.round(remainEstateMan * 0.8),
      financialNetMan: Math.round(remainEstateMan * 0.2),
      debtAndFuneralMan: 1000,
      hasSpouse: hasSpouse,
      spouseActualShareMan: 50000,
      numChildren: numChildren,
      useCohabitHome: false,
      priorGift10YrMan: 0
    });

    var combinedTaxMan = totalGiftTaxMan + afterGiftInherit.finalTaxMan;
    var taxSavedMan = noGift.finalTaxMan - combinedTaxMan;

    return {
      totalEstateMan: totalEstateMan,
      totalPreGiftMan: Math.round(totalPreGiftMan),
      remainEstateMan: Math.round(remainEstateMan),
      noGiftTaxMan: noGift.finalTaxMan,
      noGiftTopRate: noGift.topRatePct,
      totalGiftTaxMan: totalGiftTaxMan,
      remainInheritTaxMan: afterGiftInherit.finalTaxMan,
      combinedTaxMan: combinedTaxMan,
      afterTopRate: afterGiftInherit.topRatePct,
      taxSavedMan: Math.round(taxSavedMan)
    };
  }

  var engine = {
    INHERIT_CHECKLIST: INHERIT_CHECKLIST,
    fmtMan: fmtMan,
    calcInheritanceTax: calcInheritanceTax,
    calcPreGiftCompare: calcPreGiftCompare
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = engine;
  }
  if (root) {
    root.ValusInheritanceEngine = engine;
  }

  if (typeof document === 'undefined') return;

  function loadState() {
    var defaults = {
      activeTab: 'calc',
      realEstateMan: 120000,
      financialNetMan: 30000,
      debtAndFuneralMan: 1500,
      hasSpouse: true,
      spouseActualShareMan: 50000,
      numChildren: 2,
      useCohabitHome: false,
      priorGift10YrMan: 0,
      cmpTotalEstateMan: 200000,
      cmpPreGiftPerChildMan: 15000,
      cmpPreGiftSpouseMan: 40000,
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

  function buildTaxFlowSvg(res) {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 580 180');
    svg.setAttribute('class', 'vits-svg');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', '상속재산 대비 공제·과세표준·최종 상속세 비교 막대 그래프');

    var maxV = Math.max(res.taxableEstateMan, 10000) * 1.22;
    var rows = [
      { label: '상속세 과세가액 (총자산-채무+합산)', val: res.taxableEstateMan, color: '#64748b' },
      { label: '4대 상속공제 합계', val: res.totalDedMan, color: '#10b981' },
      { label: '최종 납부 상속세 (3% 공제 후)', val: res.finalTaxMan, color: res.finalTaxMan === 0 ? '#1b64da' : '#ef4444' }
    ];

    rows.forEach(function (r, idx) {
      var y = 22 + idx * 54;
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
      rect.setAttribute('y', String(y + 8));
      rect.setAttribute('width', barW.toFixed(1));
      rect.setAttribute('height', '22');
      rect.setAttribute('rx', '6');
      rect.setAttribute('fill', r.color);
      svg.appendChild(rect);

      var vt = document.createElementNS(ns, 'text');
      vt.setAttribute('x', (14 + barW).toFixed(1));
      vt.setAttribute('y', String(y + 23));
      vt.setAttribute('font-size', '12');
      vt.setAttribute('font-weight', '800');
      vt.setAttribute('fill', r.color);
      vt.textContent = fmtMan(r.val);
      svg.appendChild(vt);
    });

    return svg;
  }

  function mountApp() {
    var container = document.getElementById('valusInheritanceTaxApp');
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
      var wrap = el('div', 'vits-field');
      var row = el('div', 'vits-label-row');
      row.appendChild(el('label', 'vits-label', label));
      row.appendChild(el('span', 'vits-val-strong', valueText));
      wrap.appendChild(row);

      var input = document.createElement('input');
      input.type = 'range';
      input.className = 'vits-range';
      input.min = String(min);
      input.max = String(max);
      input.step = String(step);
      input.value = String(val);
      input.addEventListener('input', function (e) {
        onChange(Number(e.target.value));
      });
      wrap.appendChild(input);

      var hints = el('div', 'vits-range-hints');
      hints.appendChild(el('span', '', minHint));
      hints.appendChild(el('span', '', maxHint));
      wrap.appendChild(hints);
      return wrap;
    }

    function render() {
      saveState(state);
      container.textContent = '';

      var shell = el('div', 'vits-shell');

      var hero = el('section', 'vits-hero');
      hero.appendChild(el('span', 'vits-badge', '2026 상속세·배우자·사전증여'));
      hero.appendChild(el('h1', 'vits-hero-title', '2026 상속세 4대 공제(10억 비과세) & 사전증여 10년 비교기'));
      hero.appendChild(el('p', 'vits-hero-desc', '일괄공제 5억·배우자 5~30억·금융재산 2억·동거주택 6억 공제를 한 번에 반영해 최종 상속세를 계산하고, 10년 전 분산 증여 시 절감 세액을 1초 만에 비교합니다.'));
      shell.appendChild(hero);

      var tabs = el('div', 'vits-tabs');
      tabs.setAttribute('role', 'tablist');
      [
        { id: 'calc', label: '1. 상속세 4대 공제 계산' },
        { id: 'pregift', label: '2. 사전증여 vs 상속 비교' },
        { id: 'check', label: '3. 6개월 골든타임 체크' }
      ].forEach(function (t) {
        var btn = el('button', 'vits-tab-btn' + (state.activeTab === t.id ? ' is-active' : ''), t.label);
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

      if (state.activeTab === 'calc') {
        shell.appendChild(renderCalcTab());
      } else if (state.activeTab === 'pregift') {
        shell.appendChild(renderPreGiftTab());
      } else {
        shell.appendChild(renderCheckTab());
      }

      shell.appendChild(el('footer', 'vits-disclaimer',
        '안내: 본 계산기는 2026년 현행 상속세 및 증여세법(일괄 5억 · 배우자 5~30억 · 금융재산 20% 최대 2억 · 동거주택 최대 6억 · 5단계 누진세율 10~50% · 자진신고 3% 공제) 일반 기준의 참고용 시뮬레이터입니다. 실제 신고 세액은 감정평가·추정상속재산·기납부증여세에 따라 달라질 수 있습니다.'));

      container.appendChild(shell);
    }

    function renderCalcTab() {
      var res = calcInheritanceTax(state);
      var grid = el('div', 'vits-grid');

      var left = el('section', 'vits-card');
      left.appendChild(el('h2', 'vits-card-title', '상속 재산 · 가족 · 4대 공제 조건'));

      var presets = el('div', 'vits-chip-row');
      presets.style.marginTop = '10px';
      [
        { l: '서울 1채 10억(배우자O)', fn: function () { state.realEstateMan = 100000; state.financialNetMan = 0; state.hasSpouse = true; state.spouseActualShareMan = 50000; state.useCohabitHome = false; state.priorGift10YrMan = 0; } },
        { l: '수도권 15억(부동산12+금융3)', fn: function () { state.realEstateMan = 120000; state.financialNetMan = 30000; state.hasSpouse = true; state.spouseActualShareMan = 50000; state.useCohabitHome = false; state.priorGift10YrMan = 0; } },
        { l: '자산가 25억(배우자O)', fn: function () { state.realEstateMan = 200000; state.financialNetMan = 50000; state.hasSpouse = true; state.spouseActualShareMan = 100000; state.useCohabitHome = false; state.priorGift10YrMan = 0; } },
        { l: '배우자X · 동거주택 12억', fn: function () { state.realEstateMan = 120000; state.financialNetMan = 0; state.hasSpouse = false; state.useCohabitHome = true; state.priorGift10YrMan = 0; } }
      ].forEach(function (pr) {
        var b = el('button', 'vits-chip', pr.l);
        b.type = 'button';
        b.addEventListener('click', function () { pr.fn(); render(); });
        presets.appendChild(b);
      });
      left.appendChild(presets);

      var spRow = el('div', 'vits-chip-row');
      [
        { v: true, l: '배우자 생존 (최소 5억~30억 공제)' },
        { v: false, l: '배우자 없음 (일괄 5억 중심)' }
      ].forEach(function (o) {
        var b = el('button', 'vits-chip' + (state.hasSpouse === o.v ? ' is-active' : ''), o.l);
        b.type = 'button';
        b.addEventListener('click', function () { state.hasSpouse = o.v; render(); });
        spRow.appendChild(b);
      });
      left.appendChild(spRow);

      var coRow = el('div', 'vits-chip-row');
      [
        { v: false, l: '동거주택 해당 없음' },
        { v: true, l: '10년 동거 무주택 자녀 (최대 6억 공제)' }
      ].forEach(function (o) {
        var b = el('button', 'vits-chip' + (state.useCohabitHome === o.v ? ' is-active' : ''), o.l);
        b.type = 'button';
        b.addEventListener('click', function () { state.useCohabitHome = o.v; render(); });
        coRow.appendChild(b);
      });
      left.appendChild(coRow);

      left.appendChild(createRangeField(
        '부동산·기타 상속재산 (시가 기준)',
        fmtMan(state.realEstateMan),
        0, 400000, 5000, state.realEstateMan, '0원', '40억 원',
        function (v) { state.realEstateMan = v; render(); }
      ));

      left.appendChild(createRangeField(
        '순금융재산 (예금·주식 등 · 20% 최대 2억 공제)',
        fmtMan(state.financialNetMan),
        0, 150000, 5000, state.financialNetMan, '0원', '15억 원',
        function (v) { state.financialNetMan = v; render(); }
      ));

      if (state.hasSpouse) {
        left.appendChild(createRangeField(
          '배우자 실제 상속분 (법정지분 한도 ' + fmtMan(res.spouseLegalCapMan) + ')',
          fmtMan(state.spouseActualShareMan),
          50000, 300000, 5000, state.spouseActualShareMan, '5억(최소)', '30억(최대)',
          function (v) { state.spouseActualShareMan = v; render(); }
        ));
      }

      left.appendChild(createRangeField(
        '10년 이내 사전증여 합산액 (상속인 기준)',
        fmtMan(state.priorGift10YrMan),
        0, 100000, 2000, state.priorGift10YrMan, '0원', '10억 원',
        function (v) { state.priorGift10YrMan = v; render(); }
      ));

      left.appendChild(createRangeField(
        '채무 · 공과금 · 장례비 차감액',
        fmtMan(state.debtAndFuneralMan),
        500, 50000, 500, state.debtAndFuneralMan, '500만', '5억 원',
        function (v) { state.debtAndFuneralMan = v; render(); }
      ));

      grid.appendChild(left);

      // 우측 결과
      var right = el('section', 'vits-card');

      var conc = el('div', 'vits-conclusion');
      conc.appendChild(el('div', 'vits-conclusion-eyebrow', '2026 상속세 1초 판정 결론'));
      var cp = el('p', 'vits-conclusion-text');
      if (res.finalTaxMan === 0) {
        cp.appendChild(document.createTextNode('총 상속재산 ' + fmtMan(res.grossAssetMan) + '에서 4대 공제 ' + fmtMan(res.totalDedMan) + '을 빼면 '));
        cp.appendChild(el('strong', '', '최종 납부 상속세는 0원'));
        cp.appendChild(document.createTextNode('입니다! (단, 추후 양도세 취득가액 확정을 위해 6개월 내 신고를 권장합니다)'));
      } else {
        cp.appendChild(document.createTextNode('과세가액 ' + fmtMan(res.taxableEstateMan) + '에서 4대 공제 ' + fmtMan(res.totalDedMan) + '을 빼면 과세표준은 ' + fmtMan(res.taxBaseMan) + '(세율 ' + res.topRatePct + '%)이며, 3% 신고공제 후 최종 상속세는 '));
        cp.appendChild(el('strong', '', fmtMan(res.finalTaxMan) + ' (실효 ' + res.effRatePct + '%)'));
        cp.appendChild(document.createTextNode('입니다.'));
      }
      conc.appendChild(cp);
      right.appendChild(conc);

      var kpis = el('div', 'vits-kpi-grid');
      var k1 = el('div', 'vits-kpi ' + (res.finalTaxMan === 0 ? 'is-safe' : 'is-warn'));
      k1.appendChild(el('div', 'vits-kpi-label', '최종 납부 상속세 (3% 공제)'));
      k1.appendChild(el('div', 'vits-kpi-num', fmtMan(res.finalTaxMan)));
      k1.appendChild(el('div', 'vits-kpi-sub', '실효세율 ' + res.effRatePct + '% · 최고구간 ' + res.topRatePct + '%'));
      kpis.appendChild(k1);

      var k2 = el('div', 'vits-kpi is-safe');
      k2.appendChild(el('div', 'vits-kpi-label', '4대 상속공제 합계'));
      k2.appendChild(el('div', 'vits-kpi-num', fmtMan(res.totalDedMan)));
      k2.appendChild(el('div', 'vits-kpi-sub', '배우자 ' + fmtMan(res.spouseDedMan) + ' 포함'));
      kpis.appendChild(k2);

      var k3 = el('div', 'vits-kpi is-accent');
      k3.appendChild(el('div', 'vits-kpi-label', '6개월 자진신고 절감 (3%)'));
      k3.appendChild(el('div', 'vits-kpi-num', fmtMan(res.reportDiscountMan)));
      k3.appendChild(el('div', 'vits-kpi-sub', '기한 내 신고 시 즉시 할인'));
      kpis.appendChild(k3);
      right.appendChild(kpis);

      var chartBox = el('div', 'vits-chart-box');
      chartBox.appendChild(el('div', 'vits-chart-title', '상속세 과세가액 → 4대 공제 → 최종 세액 흐름'));
      chartBox.appendChild(buildTaxFlowSvg(res));
      right.appendChild(chartBox);

      var tWrap = el('div', 'vits-table-wrap');
      var tbl = el('table', 'vits-table');
      var thead = el('thead');
      var hr = el('tr');
      ['공제 · 산출 항목', '적용 기준', '금액'].forEach(function (h) { hr.appendChild(el('th', '', h)); });
      thead.appendChild(hr);
      tbl.appendChild(thead);

      var tbody = el('tbody');
      [
        ['1. 일괄공제 (또는 인적공제)', '기본 5억 원', fmtMan(res.lumpOrItemDedMan), false],
        ['2. 배우자 상속공제', state.hasSpouse ? ('최소 5억~법정한도 ' + fmtMan(res.spouseLegalCapMan)) : '배우자 없음', fmtMan(res.spouseDedMan), false],
        ['3. 금융재산 상속공제', '순금융재산 20% (최대 2억)', fmtMan(res.finDedMan), false],
        ['4. 동거주택 상속공제', state.useCohabitHome ? '10년 무주택 자녀 동거(최대 6억)' : '미적용', fmtMan(res.cohabitDedMan), false],
        ['과세표준 (적용세율 ' + res.topRatePct + '%)', '과세가액 − 공제합계', fmtMan(res.taxBaseMan), false],
        ['최종 납부 상속세', '자진신고 3% 공제(-' + fmtMan(res.reportDiscountMan) + ')', fmtMan(res.finalTaxMan), true]
      ].forEach(function (r) {
        var tr = el('tr', r[3] ? 'is-highlight' : '');
        tr.appendChild(el('td', '', r[0]));
        tr.appendChild(el('td', '', r[1]));
        tr.appendChild(el('td', '', r[2]));
        tbody.appendChild(tr);
      });
      tbl.appendChild(tbody);
      tWrap.appendChild(tbl);
      right.appendChild(tWrap);

      var acts = el('div', 'vits-actions');
      var copyBtn = el('button', 'vits-btn-primary', '상속세 계산 요약 복사');
      copyBtn.type = 'button';
      copyBtn.addEventListener('click', function () {
        var txt = '[VALUS LAB 2026 상속세 계산]\n'
          + '- 총 상속재산: ' + fmtMan(res.grossAssetMan) + ' / 4대 공제: ' + fmtMan(res.totalDedMan) + '\n'
          + '- 과세표준: ' + fmtMan(res.taxBaseMan) + ' (최고구간 ' + res.topRatePct + '%)\n'
          + '- 최종 상속세(3% 공제 후): ' + fmtMan(res.finalTaxMan) + ' (실효 ' + res.effRatePct + '%)';
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(txt).then(function () {
            setToast('상속세 계산 요약이 복사되었습니다.');
          }).catch(function () {
            setToast('복사 권한이 없어 수동 복사가 필요합니다.');
          });
        } else {
          setToast('이 브라우저는 자동 복사를 지원하지 않습니다.');
        }
      });
      acts.appendChild(copyBtn);

      var lGift = el('a', 'vits-btn-ghost', '가족 증여세 정밀 계산 →');
      lGift.href = './property-gift-tax.html';
      acts.appendChild(lGift);

      if (toastMsg) acts.appendChild(el('span', 'vits-toast', toastMsg));
      right.appendChild(acts);

      grid.appendChild(right);
      return grid;
    }

    function renderPreGiftTab() {
      var cmp = calcPreGiftCompare({
        totalEstateMan: state.cmpTotalEstateMan,
        hasSpouse: state.hasSpouse,
        numChildren: state.numChildren,
        preGiftPerChildMan: state.cmpPreGiftPerChildMan,
        preGiftSpouseMan: state.cmpPreGiftSpouseMan
      });

      var grid = el('div', 'vits-grid');

      var left = el('section', 'vits-card');
      left.appendChild(el('h2', 'vits-card-title', '10년 전 분산 사전증여 절세 시뮬레이션'));

      left.appendChild(createRangeField(
        '총 보유 자산 규모',
        fmtMan(state.cmpTotalEstateMan),
        100000, 400000, 10000, state.cmpTotalEstateMan, '10억', '40억',
        function (v) { state.cmpTotalEstateMan = v; render(); }
      ));

      left.appendChild(createRangeField(
        '자녀 수',
        state.numChildren + '명',
        1, 4, 1, state.numChildren, '1명', '4명',
        function (v) { state.numChildren = v; render(); }
      ));

      left.appendChild(createRangeField(
        '자녀 1인당 10년 전 사전증여 (5천만 공제)',
        fmtMan(state.cmpPreGiftPerChildMan),
        0, 50000, 2500, state.cmpPreGiftPerChildMan, '0원', '5억 원',
        function (v) { state.cmpPreGiftPerChildMan = v; render(); }
      ));

      if (state.hasSpouse) {
        left.appendChild(createRangeField(
          '배우자 10년 전 사전증여 (6억 비과세)',
          fmtMan(state.cmpPreGiftSpouseMan),
          0, 60000, 5000, state.cmpPreGiftSpouseMan, '0원', '6억 원',
          function (v) { state.cmpPreGiftSpouseMan = v; render(); }
        ));
      }

      grid.appendChild(left);

      var right = el('section', 'vits-card');

      var conc = el('div', 'vits-conclusion');
      conc.appendChild(el('div', 'vits-conclusion-eyebrow', '10년 사전 분산 증여 절세 효과'));
      var cp = el('p', 'vits-conclusion-text');
      if (cmp.taxSavedMan > 0) {
        cp.appendChild(document.createTextNode(fmtMan(cmp.totalEstateMan) + ' 중 ' + fmtMan(cmp.totalPreGiftMan) + '을 10년 전 미리 분산 증여하면 최고 세율이 ' + cmp.noGiftTopRate + '% → ' + cmp.afterTopRate + '%로 낮아져 총 세금을 '));
        cp.appendChild(el('strong', '', fmtMan(cmp.taxSavedMan) + ' 절감'));
        cp.appendChild(document.createTextNode('합니다!'));
      } else {
        cp.appendChild(document.createTextNode('현재 자산 구간은 상속공제(10억+)만으로도 세금이 낮아 '));
        cp.appendChild(el('strong', '', '사전증여보다 일괄 상속이 유리'));
        cp.appendChild(document.createTextNode('합니다.'));
      }
      conc.appendChild(cp);
      right.appendChild(conc);

      var kpis = el('div', 'vits-kpi-grid');
      var k1 = el('div', 'vits-kpi is-warn');
      k1.appendChild(el('div', 'vits-kpi-label', '그대로 전액 상속 시'));
      k1.appendChild(el('div', 'vits-kpi-num', fmtMan(cmp.noGiftTaxMan)));
      k1.appendChild(el('div', 'vits-kpi-sub', '최고 세율 ' + cmp.noGiftTopRate + '% 구간'));
      kpis.appendChild(k1);

      var k2 = el('div', 'vits-kpi is-accent');
      k2.appendChild(el('div', 'vits-kpi-label', '10년 전 사전증여 합산 세액'));
      k2.appendChild(el('div', 'vits-kpi-num', fmtMan(cmp.combinedTaxMan)));
      k2.appendChild(el('div', 'vits-kpi-sub', '증여세 ' + fmtMan(cmp.totalGiftTaxMan) + ' + 상속세 ' + fmtMan(cmp.remainInheritTaxMan)));
      kpis.appendChild(k2);

      var k3 = el('div', 'vits-kpi is-safe');
      k3.appendChild(el('div', 'vits-kpi-label', '사전 분산 총 절세액'));
      k3.appendChild(el('div', 'vits-kpi-num', cmp.taxSavedMan > 0 ? fmtMan(cmp.taxSavedMan) : '일괄 상속 유리'));
      k3.appendChild(el('div', 'vits-kpi-sub', '10년 경과(합산 제외) 기준'));
      kpis.appendChild(k3);
      right.appendChild(kpis);

      var tip = el('div', 'vits-alert is-safe');
      tip.textContent = '핵심 원리: 상속세는 전체 자산에 누진세율(최대 50%)을 매기지만, 증여세는 받는 사람(배우자·자녀·사위·며느리·손주)별로 쪼개서 낮은 구간(10~20%)을 적용합니다. 단, 상속인 증여는 10년, 사위·며느리·손주 증여는 5년이 지나야 상속세 합산에서 제외됩니다.';
      right.appendChild(tip);

      grid.appendChild(right);
      return grid;
    }

    function renderCheckTab() {
      var card = el('section', 'vits-card');
      var done = 0;
      INHERIT_CHECKLIST.forEach(function (c) { if (state.checkedIds[c.id]) done += 1; });

      var head = el('div', 'vits-card-head');
      head.appendChild(el('h2', 'vits-card-title', '상속 개시 후 6개월 골든타임 8대 체크리스트 (' + done + '/' + INHERIT_CHECKLIST.length + ')'));
      var rst = el('button', 'vits-btn-ghost', '초기화');
      rst.type = 'button';
      rst.style.padding = '5px 10px';
      rst.style.fontSize = '0.76rem';
      rst.addEventListener('click', function () {
        state.checkedIds = {};
        setToast('체크리스트를 초기화했습니다.');
      });
      head.appendChild(rst);
      card.appendChild(head);

      INHERIT_CHECKLIST.forEach(function (c) {
        var isDone = Boolean(state.checkedIds[c.id]);
        var row = el('label', 'vits-check-item' + (isDone ? ' is-done' : ''));
        var cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.checked = isDone;
        cb.addEventListener('change', function (e) {
          state.checkedIds[c.id] = e.target.checked;
          render();
        });
        row.appendChild(cb);
        var box = el('div', '');
        box.appendChild(el('div', 'vits-check-title', c.title));
        box.appendChild(el('div', 'vits-check-tip', c.tip));
        row.appendChild(box);
        card.appendChild(row);
      });

      if (toastMsg) card.appendChild(el('div', 'vits-toast', toastMsg));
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
