/* VALUS LAB 2026 부동산 양도소득세 · 1주택 12억 비과세 초과분 · 장특공제 80% & 2주택 중과 비교기 (0원 로컬 연산) */
(function (root) {
  'use strict';

  var STORAGE_KEY = 'valus_realty_capital_gains_v1';

  var EXPENSE_CHECKLIST = [
    { id: 'e1', allowed: true, title: '취득세 · 농어촌특별세 · 지방교육세 · 법무사 수수료 · 인지대', tip: '취득 당시 납부한 영수증(취득세 납부확인서·법무사 영수증)이 있으면 100% 필요경비로 공제됩니다.' },
    { id: 'e2', allowed: true, title: '취득 시·양도 시 공인중개사 중개수수료(복비)', tip: '현금영수증·세금계산서 또는 계좌이체 내역+거래명세서를 확보해 두어야 인정됩니다.' },
    { id: 'e3', allowed: true, title: '발코니 확장 공사 · 외부 샷시(이중창) 전면 교체 비용', tip: '자산 가치를 높이는 자본적 지출로 대표적으로 인정됩니다(공사계약서+세금계산서/카드/이체 증빙 필수).' },
    { id: 'e4', allowed: true, title: '난방 보일러 교체 · 배관·방수 공사 · 시스템에어컨 매립 설치', tip: '건물 본체와 일체화되는 설비 교체·매립 공사는 자본적 지출로 양도차익에서 차감됩니다.' },
    { id: 'e5', allowed: true, title: '양도세 신고 대행 세무사 수수료 · 공증·소송·명도 비용', tip: '양도를 위해 직접 지출한 세무 신고 수수료와 소유권 확보 소송비용도 필요경비에 포함됩니다.' },
    { id: 'e6', allowed: false, title: '도배 · 장판 · 마루 교체 · 페인트 · 필름 시공 (불인정)', tip: '단순 원상회복·미관 개선 성격의 수익적 지출로 분류되어 양도세 필요경비에서 제외됩니다.' },
    { id: 'e7', allowed: false, title: '싱크대 · 붙박이장 · 신발장 · 화장실 타일/도기·조명 교체 (불인정)', tip: '인테리어 비용 중 비중이 크지만 현행 세법상 자본적 지출로 인정되지 않으니 계약서 분리가 필수입니다.' },
    { id: 'e8', allowed: false, title: '주택담보대출 이자 · 재산세 · 종부세 · 아파트 관리비 (불인정)', tip: '보유 중 발생하는 금융비용과 보유세는 양도소득세 필요경비로 차감할 수 없습니다.' },
    { id: 'e9', allowed: true, title: '적격증빙 3종 세트(세금계산서·현금영수증·신용카드) 확보 필수', tip: '간이영수증이나 현금 미증빙 결제는 국세청 소명 시 부인되므로 공사 단계부터 적격증빙을 챙기세요.' },
    { id: 'e10', allowed: true, title: '잔금일(등기접수일 중 빠른 날) 속한 달의 말일 + 2개월 내 예정신고', tip: '기한을 하루라도 넘기면 무신고 가산세 20%와 납부지연 가산세가 부과됩니다.' }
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

  /** 2026 현행 양도소득세 8단계 누진세율표 (과표 만 원 -> 국세 산출세액 만 원 & 최고세율%) */
  function calcIncomeBracketTax(taxBaseMan, extraRatePct) {
    var b = Math.max(0, Number(taxBaseMan) || 0);
    var add = Math.max(0, Number(extraRatePct) || 0) / 100;
    if (b <= 0) return { taxMan: 0, topRatePct: 0 };

    var baseTax = 0;
    var ratePct = 6;
    if (b <= 1400) {
      baseTax = b * 0.06;
      ratePct = 6;
    } else if (b <= 5000) {
      baseTax = b * 0.15 - 126;
      ratePct = 15;
    } else if (b <= 8800) {
      baseTax = b * 0.24 - 576;
      ratePct = 24;
    } else if (b <= 15000) {
      baseTax = b * 0.35 - 1544;
      ratePct = 35;
    } else if (b <= 30000) {
      baseTax = b * 0.38 - 1994;
      ratePct = 38;
    } else if (b <= 50000) {
      baseTax = b * 0.40 - 2594;
      ratePct = 40;
    } else if (b <= 100000) {
      baseTax = b * 0.42 - 3594;
      ratePct = 42;
    } else {
      baseTax = b * 0.45 - 6594;
      ratePct = 45;
    }

    // 중과세율 가산 시 과세표준 전액에 가산세율 적용
    var finalNational = baseTax + b * add;
    return {
      taxMan: Math.max(0, finalNational),
      topRatePct: Math.round(ratePct + (extraRatePct || 0))
    };
  }

  /**
   * 장기보유특별공제율(%) 산출
   * - 1주택 비과세 충족 & 보유 3년 이상 & 거주 2년 이상: 보유(년4%, 최대40%) + 거주(년4%, 최대40%) = 최대 80%
   * - 그 외(일반 주택 또는 1주택 거주 2년 미만): 보유 3년 이상 연 2% (최대 30%)
   */
  function calcLongTermRatePct(holdYears, liveYears, isOneHomeExempt, noLongTerm) {
    if (noLongTerm) return 0;
    var h = Math.max(0, Math.floor(Number(holdYears) || 0));
    var l = Math.max(0, Math.floor(Number(liveYears) || 0));
    if (h < 3) return 0;
    if (isOneHomeExempt && l >= 2) {
      var hRate = Math.min(40, h * 4);
      var lRate = Math.min(40, l * 4);
      return Math.min(80, hRate + lRate);
    }
    return Math.min(30, h * 2);
  }

  /**
   * 1) 2026 양도소득세 정밀 계산 엔진 (단독 vs 부부 5:5 공동명의 동시 비교)
   */
  function calcCapitalGainsTax(opts) {
    var buyMan = Math.max(0, Number(opts.buyMan) || 0);
    var sellMan = Math.max(0, Number(opts.sellMan) || 0);
    var expenseMan = Math.max(0, Number(opts.expenseMan) || 0);
    var holdYears = Math.max(0, Math.min(30, Number(opts.holdYears) || 0));
    var liveYears = Math.max(0, Math.min(holdYears, Number(opts.liveYears) || 0));
    var isOneHomeExempt = opts.isOneHomeExempt !== false; // 1세대 1주택 2년 보유(조정 2년 거주) 충족
    var isJoint = Boolean(opts.isJoint); // 부부 5:5 공동명의 여부
    var extraRatePct = Math.max(0, Number(opts.extraRatePct) || 0); // 다주택 중과 가산 (+20%p / +30%p)
    var noLongTerm = Boolean(opts.noLongTerm); // 중과 시 장특공제 배제

    var totalGainMan = Math.max(0, sellMan - buyMan - expenseMan);

    // 1세대 1주택 12억 비과세 판정 (보유 2년 이상 충족 시)
    var exemptEligible = isOneHomeExempt && holdYears >= 2 && extraRatePct === 0;
    var taxableGainMan = totalGainMan;
    var isFullExempt = false;

    if (exemptEligible) {
      if (sellMan <= 120000) {
        taxableGainMan = 0;
        isFullExempt = true;
      } else if (sellMan > 0) {
        taxableGainMan = totalGainMan * ((sellMan - 120000) / sellMan);
      }
    }

    var longTermPct = calcLongTermRatePct(holdYears, liveYears, exemptEligible, noLongTerm);
    var longTermDedMan = taxableGainMan * (longTermPct / 100);
    var incomeAmountMan = Math.max(0, taxableGainMan - longTermDedMan);

    function solveOwner(shareCount) {
      var perIncome = incomeAmountMan / shareCount;
      var perBase = Math.max(0, perIncome - 250); // 인별 연간 250만 기본공제
      var br = calcIncomeBracketTax(perBase, extraRatePct);
      var nationalMan = Math.round(br.taxMan * shareCount);
      var localMan = Math.round(nationalMan * 0.10);
      var totalTaxMan = nationalMan + localMan;
      return {
        taxBaseTotalMan: Math.round(perBase * shareCount),
        topRatePct: br.topRatePct,
        nationalMan: nationalMan,
        localMan: localMan,
        totalTaxMan: totalTaxMan
      };
    }

    var sole = solveOwner(1);
    var joint = solveOwner(2);
    var active = isJoint ? joint : sole;
    var jointSaveMan = Math.max(0, sole.totalTaxMan - joint.totalTaxMan);
    var effRatePct = totalGainMan > 0 ? Number(((active.totalTaxMan / totalGainMan) * 100).toFixed(1)) : 0;

    return {
      buyMan: Math.round(buyMan),
      sellMan: Math.round(sellMan),
      expenseMan: Math.round(expenseMan),
      totalGainMan: Math.round(totalGainMan),
      isFullExempt: isFullExempt,
      taxableGainMan: Math.round(taxableGainMan),
      longTermPct: longTermPct,
      longTermDedMan: Math.round(longTermDedMan),
      incomeAmountMan: Math.round(incomeAmountMan),
      taxBaseMan: active.taxBaseTotalMan,
      topRatePct: active.topRatePct,
      nationalTaxMan: active.nationalMan,
      localTaxMan: active.localMan,
      totalTaxMan: active.totalTaxMan,
      soleTotalTaxMan: sole.totalTaxMan,
      jointTotalTaxMan: joint.totalTaxMan,
      jointSaveMan: jointSaveMan,
      effRatePct: effRatePct
    };
  }

  /**
   * 2) 2주택 · 일시적 2주택(1·2·3 비과세) · 조정 중과(+20%p / +30%p) 4종 시나리오 비교
   */
  function calcMultiHomeCompare(opts) {
    var buyMan = Math.max(0, Number(opts.buyMan) || 90000);
    var sellMan = Math.max(buyMan, Number(opts.sellMan) || 150000);
    var expenseMan = Math.max(0, Number(opts.expenseMan) || 3500);
    var holdYears = Math.max(2, Math.min(20, Number(opts.holdYears) || 6));
    var liveYears = Math.max(0, Math.min(holdYears, Number(opts.liveYears) || 4));

    // (1) 일시적 2주택 1·2·3 비과세 (신규 취득 3년 내 종전 주택 매도)
    var tempTwo = calcCapitalGainsTax({
      buyMan: buyMan, sellMan: sellMan, expenseMan: expenseMan,
      holdYears: holdYears, liveYears: liveYears,
      isOneHomeExempt: true, isJoint: false, extraRatePct: 0, noLongTerm: false
    });
    // (2) 다주택 일반과세 (중과 유예 적용: 기본세율 + 장특공제 연2% 최대30%)
    var multiNormal = calcCapitalGainsTax({
      buyMan: buyMan, sellMan: sellMan, expenseMan: expenseMan,
      holdYears: holdYears, liveYears: 0,
      isOneHomeExempt: false, isJoint: false, extraRatePct: 0, noLongTerm: false
    });
    // (3) 조정대상지역 2주택 중과 (+20%p 가산 + 장특공제 0% 배제)
    var heavyTwo = calcCapitalGainsTax({
      buyMan: buyMan, sellMan: sellMan, expenseMan: expenseMan,
      holdYears: holdYears, liveYears: 0,
      isOneHomeExempt: false, isJoint: false, extraRatePct: 20, noLongTerm: true
    });
    // (4) 조정대상지역 3주택 중과 (+30%p 가산 + 장특공제 0% 배제)
    var heavyThree = calcCapitalGainsTax({
      buyMan: buyMan, sellMan: sellMan, expenseMan: expenseMan,
      holdYears: holdYears, liveYears: 0,
      isOneHomeExempt: false, isJoint: false, extraRatePct: 30, noLongTerm: true
    });

    return {
      totalGainMan: tempTwo.totalGainMan,
      tempTwo: tempTwo,
      multiNormal: multiNormal,
      heavyTwo: heavyTwo,
      heavyThree: heavyThree,
      saveTempVsNormalMan: Math.max(0, multiNormal.totalTaxMan - tempTwo.totalTaxMan),
      saveNormalVsHeavy2Man: Math.max(0, heavyTwo.totalTaxMan - multiNormal.totalTaxMan),
      saveTempVsHeavy2Man: Math.max(0, heavyTwo.totalTaxMan - tempTwo.totalTaxMan)
    };
  }

  var engine = {
    EXPENSE_CHECKLIST: EXPENSE_CHECKLIST,
    fmtMan: fmtMan,
    calcIncomeBracketTax: calcIncomeBracketTax,
    calcLongTermRatePct: calcLongTermRatePct,
    calcCapitalGainsTax: calcCapitalGainsTax,
    calcMultiHomeCompare: calcMultiHomeCompare
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = engine;
  }
  if (root) {
    root.ValusCapitalGainsEngine = engine;
  }

  if (typeof document === 'undefined') return;

  function loadState() {
    var defaults = {
      activeTab: 'calc',
      buyMan: 90000,
      sellMan: 160000,
      expenseMan: 4000,
      holdYears: 10,
      liveYears: 10,
      isOneHomeExempt: true,
      isJoint: false,
      cmpBuyMan: 90000,
      cmpSellMan: 150000,
      cmpExpenseMan: 3500,
      cmpHoldYears: 6,
      cmpLiveYears: 4,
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

  function buildGainBarSvg(res) {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 580 185');
    svg.setAttribute('class', 'vrcg-svg');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', '총 양도차익 대비 과세차익·장특공제·최종 양도세 비교 막대 그래프');

    var maxV = Math.max(res.totalGainMan, 1000) * 1.24;
    var rows = [
      { label: '총 양도차익 (양도가-취득가-경비)', val: res.totalGainMan, color: '#64748b' },
      { label: '12억 초과 과세대상 양도차익', val: res.taxableGainMan, color: '#1b64da' },
      { label: '최종 양도세 (지방소득세 10% 포함)', val: res.totalTaxMan, color: res.totalTaxMan === 0 ? '#10b981' : '#ef4444' }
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
    var wrap = el('div', 'vrcg-field');
    var head = el('div', 'vrcg-field-head');
    head.appendChild(el('span', 'vrcg-label', label));
    var out = el('span', 'vrcg-val-strong', valText);
    head.appendChild(out);
    wrap.appendChild(head);

    var inp = document.createElement('input');
    inp.type = 'range';
    inp.className = 'vrcg-range';
    inp.min = String(min);
    inp.max = String(max);
    inp.step = String(step);
    inp.value = String(val);
    inp.setAttribute('aria-label', label);
    inp.addEventListener('input', function () {
      onInput(Number(inp.value));
    });
    wrap.appendChild(inp);

    if (hint) wrap.appendChild(el('div', 'vrcg-hint', hint));
    return wrap;
  }

  function renderApp() {
    var rootEl = document.getElementById('valusCapitalGainsRoot');
    if (!rootEl) return;
    var st = loadState();

    function redraw() {
      saveState(st);
      rootEl.textContent = '';

      // Hero
      var hero = el('section', 'vrcg-hero');
      hero.appendChild(el('div', 'vrcg-hero-badge', '2026 양도세 12억·장특공제 80%'));
      hero.appendChild(el('h1', 'vrcg-hero-title', '내 집 팔 때 양도소득세 1초 계산기'));
      hero.appendChild(el('p', 'vrcg-hero-sub', '1세대 1주택 12억 비과세 초과분, 장기보유특별공제(보유 40%+거주 40%=최대 80%), 부부 공동명의 절세, 2주택 일반/중과(+20%p) 세액을 브라우저에서 바로 비교합니다.'));
      rootEl.appendChild(hero);

      // Tabs
      var tabs = el('div', 'vrcg-tabs');
      var tabDefs = [
        { key: 'calc', label: '1. 1주택 12억·장특80% 계산기' },
        { key: 'multi', label: '2. 2주택 일반 vs 중과 비교' },
        { key: 'expense', label: '3. 인테리어 경비 인정표' }
      ];
      tabDefs.forEach(function (td) {
        var b = el('button', 'vrcg-tab' + (st.activeTab === td.key ? ' is-active' : ''), td.label);
        b.type = 'button';
        b.addEventListener('click', function () {
          st.activeTab = td.key;
          redraw();
        });
        tabs.appendChild(b);
      });
      rootEl.appendChild(tabs);

      if (st.activeTab === 'calc') {
        renderCalcTab(rootEl, st, redraw);
      } else if (st.activeTab === 'multi') {
        renderMultiTab(rootEl, st, redraw);
      } else {
        renderExpenseTab(rootEl, st, redraw);
      }
    }

    redraw();
  }

  function renderCalcTab(rootEl, st, redraw) {
    if (st.liveYears > st.holdYears) st.liveYears = st.holdYears;
    var res = calcCapitalGainsTax(st);
    var grid = el('div', 'vrcg-grid');

    // Left Inputs
    var left = el('section', 'vrcg-card');
    left.appendChild(el('h2', 'vrcg-card-title', '매도 조건 입력'));

    var presets = [
      { label: '11.5억 1주택(비과세)', buy: 70000, sell: 115000, exp: 3000, hold: 5, live: 3, one: true, joint: false },
      { label: '16억 10년보유·거주(80%)', buy: 90000, sell: 160000, exp: 4000, hold: 10, live: 10, one: true, joint: false },
      { label: '22억 고가 1주택(5년)', buy: 120000, sell: 220000, exp: 6000, hold: 5, live: 5, one: true, joint: false },
      { label: '22억 부부 공동명의', buy: 120000, sell: 220000, exp: 6000, hold: 5, live: 5, one: true, joint: true }
    ];
    var pRow = el('div', 'vrcg-preset-row');
    presets.forEach(function (pr) {
      var btn = el('button', 'vrcg-preset-btn', pr.label);
      btn.type = 'button';
      btn.addEventListener('click', function () {
        st.buyMan = pr.buy;
        st.sellMan = pr.sell;
        st.expenseMan = pr.exp;
        st.holdYears = pr.hold;
        st.liveYears = pr.live;
        st.isOneHomeExempt = pr.one;
        st.isJoint = pr.joint;
        redraw();
      });
      pRow.appendChild(btn);
    });
    left.appendChild(pRow);

    left.appendChild(makeSliderField('취득가액 (매수가)', fmtMan(st.buyMan), 20000, 350000, 1000, st.buyMan, '계약서상 최초 매수 금액', function (v) { st.buyMan = v; redraw(); }));
    left.appendChild(makeSliderField('양도가액 (매도가)', fmtMan(st.sellMan), 20000, 450000, 1000, st.sellMan, '1주택은 12억 이하 전액 비과세, 12억 초과분만 안분 과세', function (v) { st.sellMan = v; redraw(); }));
    left.appendChild(makeSliderField('인정 필요경비 (취득세·복비·샷시)', fmtMan(st.expenseMan), 0, 20000, 500, st.expenseMan, '적격증빙 있는 취득세·중개수수료·발코니/샷시/보일러 비용', function (v) { st.expenseMan = v; redraw(); }));
    left.appendChild(makeSliderField('보유기간', st.holdYears + '년', 1, 15, 1, st.holdYears, '1주택 비과세는 2년 이상 보유, 장특공제는 3년 이상부터 적용', function (v) {
      st.holdYears = v;
      if (st.liveYears > v) st.liveYears = v;
      redraw();
    }));
    left.appendChild(makeSliderField('실거주기간', st.liveYears + '년', 0, Math.max(1, st.holdYears), 1, st.liveYears, '1주택 거주 2년 이상 시 보유(년4%)+거주(년4%)=최대 80% 공제', function (v) { st.liveYears = v; redraw(); }));

    // Toggles
    var fOne = el('div', 'vrcg-field');
    fOne.appendChild(el('span', 'vrcg-label', '1세대 1주택 비과세 요건 (2년 보유·조정 2년 거주)'));
    var tOne = el('div', 'vrcg-toggle-row');
    var bOneY = el('button', 'vrcg-toggle-btn' + (st.isOneHomeExempt ? ' is-on' : ''), '1주택 비과세 충족');
    var bOneN = el('button', 'vrcg-toggle-btn' + (!st.isOneHomeExempt ? ' is-on' : ''), '일반과세 (다주택·미충족)');
    bOneY.type = 'button'; bOneN.type = 'button';
    bOneY.addEventListener('click', function () { st.isOneHomeExempt = true; redraw(); });
    bOneN.addEventListener('click', function () { st.isOneHomeExempt = false; redraw(); });
    tOne.appendChild(bOneY); tOne.appendChild(bOneN);
    fOne.appendChild(tOne);
    left.appendChild(fOne);

    var fJnt = el('div', 'vrcg-field');
    fJnt.appendChild(el('span', 'vrcg-label', '명의 구조 (단독 vs 부부 5:5 공동명의)'));
    var tJnt = el('div', 'vrcg-toggle-row');
    var bJntN = el('button', 'vrcg-toggle-btn' + (!st.isJoint ? ' is-on' : ''), '단독명의');
    var bJntY = el('button', 'vrcg-toggle-btn' + (st.isJoint ? ' is-on' : ''), '부부 5:5 공동명의');
    bJntN.type = 'button'; bJntY.type = 'button';
    bJntN.addEventListener('click', function () { st.isJoint = false; redraw(); });
    bJntY.addEventListener('click', function () { st.isJoint = true; redraw(); });
    tJnt.appendChild(bJntN); tJnt.appendChild(bJntY);
    fJnt.appendChild(tJnt);
    left.appendChild(fJnt);

    // Right Result
    var right = el('section', 'vrcg-card');
    right.appendChild(el('h2', 'vrcg-card-title', '2026 양도소득세 진단 결과'));

    var banner = el('div', 'vrcg-kpi-banner' + (res.totalTaxMan === 0 ? ' is-zero' : ''));
    banner.appendChild(el('div', 'vrcg-kpi-label', res.isFullExempt ? '1세대 1주택 12억 이하 전액 비과세' : '최종 납부 양도세 (지방소득세 10% 포함)'));
    banner.appendChild(el('div', 'vrcg-kpi-main', fmtMan(res.totalTaxMan)));
    var subMsg = res.isFullExempt
      ? '양도가액이 12억 원 이하이며 1세대 1주택 비과세 요건을 충족해 세금이 0원입니다.'
      : '총 차익 ' + fmtMan(res.totalGainMan) + ' 중 과세차익 ' + fmtMan(res.taxableGainMan) + ' · 장특공제 ' + res.longTermPct + '% · 최고세율 ' + res.topRatePct + '% (실효 ' + res.effRatePct + '%)';
    banner.appendChild(el('div', 'vrcg-kpi-sub', subMsg));
    right.appendChild(banner);

    var kGrid = el('div', 'vrcg-kpi-grid');
    var stats = [
      { k: '총 양도차익', v: fmtMan(res.totalGainMan), cls: '' },
      { k: '장기보유특별공제 (' + res.longTermPct + '%)', v: '-' + fmtMan(res.longTermDedMan), cls: 'is-green' },
      { k: '과세표준 (기본공제 후)', v: fmtMan(res.taxBaseMan), cls: 'is-blue' },
      { k: '부부 5:5 공동 시 절세액', v: res.jointSaveMan > 0 ? '-' + fmtMan(res.jointSaveMan) : '차이 없음', cls: res.jointSaveMan > 0 ? 'is-green' : '' }
    ];
    stats.forEach(function (s) {
      var box = el('div', 'vrcg-stat-box');
      box.appendChild(el('div', 'vrcg-stat-k', s.k));
      box.appendChild(el('div', 'vrcg-stat-v ' + s.cls, s.v));
      kGrid.appendChild(box);
    });
    right.appendChild(kGrid);

    var svgBox = el('div', 'vrcg-svg-box');
    svgBox.appendChild(buildGainBarSvg(res));
    right.appendChild(svgBox);

    var callout = el('div', 'vrcg-callout');
    var strongEl = document.createElement('strong');
    strongEl.textContent = '실전 절세 포인트: ';
    callout.appendChild(strongEl);
    var tipText = res.jointSaveMan > 0
      ? '동일 조건에서 단독명의(' + fmtMan(res.soleTotalTaxMan) + ') 대비 부부 5:5 공동명의(' + fmtMan(res.jointTotalTaxMan) + ')는 과세표준 분산과 인별 250만 공제 덕분에 약 ' + fmtMan(res.jointSaveMan) + '을 절감합니다.'
      : (st.isOneHomeExempt && st.liveYears < 2 && st.sellMan > 120000
        ? '고가 1주택(12억 초과)은 실거주 2년을 채워야 보유(40%)+거주(40%)=최대 80% 공제가 열립니다. 미거주 시 최대 30%로 급감합니다.'
        : '잔금일 속한 달의 말일로부터 2개월 이내 홈택스 예정신고를 마쳐야 20% 무신고 가산세를 피할 수 있습니다.');
    callout.appendChild(document.createTextNode(tipText));
    right.appendChild(callout);

    var actRow = el('div', 'vrcg-action-row');
    var copyBtn = el('button', 'vrcg-copy-btn', '내 양도세 결과 3줄 복사');
    copyBtn.type = 'button';
    copyBtn.addEventListener('click', function () {
      var summary = '[2026 양도소득세 진단] 매수 ' + fmtMan(st.buyMan) + ' → 매도 ' + fmtMan(st.sellMan)
        + ' (보유 ' + st.holdYears + '년·거주 ' + st.liveYears + '년)\n'
        + '장특공제 ' + res.longTermPct + '% 적용 · 최종 양도세(지방세 포함) ' + fmtMan(res.totalTaxMan)
        + ' (단독 ' + fmtMan(res.soleTotalTaxMan) + ' vs 공동 ' + fmtMan(res.jointTotalTaxMan) + ')';
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(summary).then(function () {
          copyBtn.textContent = '복사 완료!';
          setTimeout(function () { copyBtn.textContent = '내 양도세 결과 3줄 복사'; }, 1800);
        });
      }
    });
    actRow.appendChild(copyBtn);
    right.appendChild(actRow);

    grid.appendChild(left);
    grid.appendChild(right);
    rootEl.appendChild(grid);
  }

  function renderMultiTab(rootEl, st, redraw) {
    if (st.cmpLiveYears > st.cmpHoldYears) st.cmpLiveYears = st.cmpHoldYears;
    var cmp = calcMultiHomeCompare({
      buyMan: st.cmpBuyMan,
      sellMan: st.cmpSellMan,
      expenseMan: st.cmpExpenseMan,
      holdYears: st.cmpHoldYears,
      liveYears: st.cmpLiveYears
    });

    var grid = el('div', 'vrcg-grid');
    var left = el('section', 'vrcg-card');
    left.appendChild(el('h2', 'vrcg-card-title', '2주택·다주택 매도 조건'));

    left.appendChild(makeSliderField('취득가액', fmtMan(st.cmpBuyMan), 20000, 300000, 1000, st.cmpBuyMan, '종전 주택 최초 매수가', function (v) { st.cmpBuyMan = v; redraw(); }));
    left.appendChild(makeSliderField('양도가액', fmtMan(st.cmpSellMan), 20000, 400000, 1000, st.cmpSellMan, '매도 예정가 (취득가보다 높아야 양도차익 발생)', function (v) { st.cmpSellMan = v; redraw(); }));
    left.appendChild(makeSliderField('필요경비', fmtMan(st.cmpExpenseMan), 0, 15000, 500, st.cmpExpenseMan, '취득세·복비·인정 공사비 합계', function (v) { st.cmpExpenseMan = v; redraw(); }));
    left.appendChild(makeSliderField('보유기간', st.cmpHoldYears + '년', 2, 15, 1, st.cmpHoldYears, '다주택 일반과세 시 3년 이상 연 2%(최대 30%)', function (v) {
      st.cmpHoldYears = v;
      if (st.cmpLiveYears > v) st.cmpLiveYears = v;
      redraw();
    }));
    left.appendChild(makeSliderField('실거주기간', st.cmpLiveYears + '년', 0, st.cmpHoldYears, 1, st.cmpLiveYears, '일시적 2주택 12억 초과분 장특공제에 반영', function (v) { st.cmpLiveYears = v; redraw(); }));

    var right = el('section', 'vrcg-card');
    right.appendChild(el('h2', 'vrcg-card-title', '일시적 2주택 vs 일반 vs 조정 중과 4종 비교'));

    var banner = el('div', 'vrcg-kpi-banner is-zero');
    banner.appendChild(el('div', 'vrcg-kpi-label', '일시적 2주택(1·2·3 비과세) 활용 시 조정 2주택 중과 대비 절세액'));
    banner.appendChild(el('div', 'vrcg-kpi-main', fmtMan(cmp.saveTempVsHeavy2Man) + ' 절감'));
    banner.appendChild(el('div', 'vrcg-kpi-sub', '총 양도차익 ' + fmtMan(cmp.totalGainMan) + ' 기준 · 중과 유예 일반과세만 써도 조정 2주택 중과 대비 ' + fmtMan(cmp.saveNormalVsHeavy2Man) + ' 줄어듭니다.'));
    right.appendChild(banner);

    var tWrap = el('div', 'vrcg-table-wrap');
    var tbl = el('table', 'vrcg-table');
    var thead = document.createElement('thead');
    var trH = document.createElement('tr');
    ['매도 시나리오', '장특공제', '최고세율', '최종 양도세(지방세포함)'].forEach(function (h) {
      trH.appendChild(el('th', '', h));
    });
    thead.appendChild(trH);
    tbl.appendChild(thead);

    var tbody = document.createElement('tbody');
    var rows = [
      { name: '① 일시적 2주택 (1·2·3 비과세)', r: cmp.tempTwo },
      { name: '② 다주택 일반과세 (중과 유예)', r: cmp.multiNormal },
      { name: '③ 조정 2주택 중과 (+20%p)', r: cmp.heavyTwo },
      { name: '④ 조정 3주택 중과 (+30%p)', r: cmp.heavyThree }
    ];
    rows.forEach(function (item) {
      var tr = document.createElement('tr');
      tr.appendChild(el('td', '', item.name));
      tr.appendChild(el('td', '', item.r.longTermPct + '%'));
      tr.appendChild(el('td', '', item.r.topRatePct + '%'));
      var tdTax = el('td', '', fmtMan(item.r.totalTaxMan));
      tdTax.style.fontWeight = '800';
      tr.appendChild(tdTax);
      tbody.appendChild(tr);
    });
    tbl.appendChild(tbody);
    tWrap.appendChild(tbl);
    right.appendChild(tWrap);

    var call = el('div', 'vrcg-callout');
    call.style.marginTop = '14px';
    var stg = document.createElement('strong');
    stg.textContent = '1·2·3 비과세 법칙: ';
    call.appendChild(stg);
    call.appendChild(document.createTextNode('종전 주택 취득 후 ① 1년 이상 지나 신규 주택을 취득하고, ② 종전 주택을 2년 이상 보유(조정 2년 거주)한 상태에서, ③ 신규 주택 취득일로부터 3년 이내 종전 주택을 매도하면 1주택 12억 비과세를 그대로 적용받습니다.'));
    right.appendChild(call);

    grid.appendChild(left);
    grid.appendChild(right);
    rootEl.appendChild(grid);
  }

  function renderExpenseTab(rootEl, st, redraw) {
    var card = el('section', 'vrcg-card');
    var doneCount = 0;
    EXPENSE_CHECKLIST.forEach(function (it) {
      if (st.checkedIds[it.id]) doneCount += 1;
    });
    card.appendChild(el('h2', 'vrcg-card-title', '양도세 필요경비 인정 vs 불인정 10대 체크표 (' + doneCount + '/' + EXPENSE_CHECKLIST.length + ')'));

    var list = el('div', 'vrcg-check-list');
    EXPENSE_CHECKLIST.forEach(function (it) {
      var checked = Boolean(st.checkedIds[it.id]);
      var row = el('label', 'vrcg-check-item' + (checked ? ' is-checked' : ''));
      var cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.className = 'vrcg-check-box';
      cb.checked = checked;
      cb.addEventListener('change', function () {
        st.checkedIds[it.id] = cb.checked;
        redraw();
      });
      row.appendChild(cb);

      var body = el('div', 'vrcg-check-body');
      var top = el('div', 'vrcg-check-top');
      top.appendChild(el('span', 'vrcg-check-title', it.title));
      top.appendChild(el('span', it.allowed ? 'vrcg-badge-ok' : 'vrcg-badge-no', it.allowed ? '경비 인정 O' : '경비 불인정 X'));
      body.appendChild(top);
      body.appendChild(el('div', 'vrcg-check-tip', it.tip));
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
