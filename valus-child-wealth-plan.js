/* VALUS LAB 2026 자녀 증여·20년 복리 1억+ & 부모급여·교육비 통합 플래너 (0원 로컬 연산 · 종목 권유 0%) */
(function (root) {
  'use strict';

  var STORAGE_KEY = 'valus_child_wealth_plan_v1';

  // 출생~대학(22세) 양육·교육비 3종 스타일 (월평균 만 원 기준, 4단계)
  var EDU_STYLES = {
    practical: {
      id: 'practical',
      label: '실속 공교육형',
      stages: [
        { name: '영유아 (0~6세 · 7년)', years: 7, monthlyMan: 45 },
        { name: '초등 (7~12세 · 6년)', years: 6, monthlyMan: 65 },
        { name: '중·고등 (13~18세 · 6년)', years: 6, monthlyMan: 95 },
        { name: '대학 (19~22세 · 4년)', years: 4, monthlyMan: 110 }
      ]
    },
    standard: {
      id: 'standard',
      label: '표준 학원병행형',
      stages: [
        { name: '영유아 (0~6세 · 7년)', years: 7, monthlyMan: 65 },
        { name: '초등 (7~12세 · 6년)', years: 6, monthlyMan: 95 },
        { name: '중·고등 (13~18세 · 6년)', years: 6, monthlyMan: 155 },
        { name: '대학 (19~22세 · 4년)', years: 4, monthlyMan: 150 }
      ]
    },
    intensive: {
      id: 'intensive',
      label: '집중 사교육형',
      stages: [
        { name: '영유아 (0~6세 · 7년)', years: 7, monthlyMan: 110 },
        { name: '초등 (7~12세 · 6년)', years: 6, monthlyMan: 150 },
        { name: '중·고등 (13~18세 · 6년)', years: 6, monthlyMan: 240 },
        { name: '대학 (19~22세 · 4년)', years: 4, monthlyMan: 200 }
      ]
    }
  };

  var GIFT_CHECKLIST = [
    { id: 'g1', title: '자녀 명의 증권·은행 계좌 개설 (기본증명서·가족관계증명서)', tip: '비대면 자녀 계좌 개설 시 부모 신분증과 자녀 기준 상세 증명서 2종이 필요합니다.' },
    { id: 'g2', title: '증여일 말일로부터 3개월 내 홈택스 비과세 증여 신고 완료', tip: '세금이 0원이어도 신고서를 남겨야 10년 뒤 불어난 투자 수익 전체가 자녀 자금으로 인정됩니다.' },
    { id: 'g3', title: '부모 계좌 → 자녀 계좌 이체 내역서 PDF 영구 보관', tip: '이체 메모에 "자녀 증여"로 남기고 홈택스 접수증과 함께 클라우드에 보관하세요.' },
    { id: 'g4', title: '월 적립식 증여 시 "유기정기금" 평가 신고 검토', tip: '매월 18~19만 원씩 10년 납입 계획은 연 3% 할인 현재가치로 약 2,000만 원 일괄 신고 가능합니다.' },
    { id: 'g5', title: '10년 주기 재충전 일정(0세 → 10세 → 20세) 캘린더 등록', tip: '미성년 10년당 2,000만 원, 성년(만 19세+) 10년당 5,000만 원으로 총 9,000만 원 비과세 가능합니다.' },
    { id: 'g6', title: '자녀 계좌 원금·수익 부모 생활비로 재인출 금지', tip: '증여 후 부모가 자금을 회수·사용하면 차명계좌로 오해받아 증여 취소·추징 위험이 생깁니다.' },
    { id: 'g7', title: '미성년 자녀 연간 소득(배당·양도차익) 100만 원 기준 점검', tip: '자녀 연 소득금액이 100만 원을 넘으면 부모 연말정산 기본공제(150만 원)에서 제외될 수 있습니다.' },
    { id: 'g8', title: '혼인·출산 추가 공제(1억 원) 향후 성년기 독립 플랜 연계', tip: '성년 5,000만 공제와 별도로 혼인신고 전후 2년 내 1억 원 추가 비과세 활용이 가능합니다.' }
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

  function fmtManShort(man) {
    var v = Math.round(Number(man) || 0);
    var abs = Math.abs(v);
    var sign = v < 0 ? '-' : '';
    if (abs >= 10000) {
      return sign + (abs / 10000).toFixed(2).replace(/\.00$/, '') + '억';
    }
    return sign + abs.toLocaleString('ko-KR') + '만';
  }

  /**
   * 1) 0세·10세·20세 비과세 증여 + 월 적립 20~30년 복리 시뮬레이터
   */
  function calcChildWealthGrowth(opts) {
    var currentAge = Math.max(0, Math.min(16, Math.round(Number(opts.currentAge) || 0)));
    var targetAge = Math.max(currentAge + 5, Math.min(30, Math.round(Number(opts.targetAge) || 20)));
    var giftNowMan = Math.max(0, Number(opts.giftNowMan) || 0);
    var gift10Man = Math.max(0, Number(opts.gift10Man) || 0);
    var giftAdultMan = Math.max(0, Number(opts.giftAdultMan) || 0);
    var monthlyAddMan = Math.max(0, Number(opts.monthlyAddMan) || 0);
    var annualReturnPct = Math.max(1.0, Math.min(12.0, Number(opts.annualReturnPct) || 7.0));

    var rMonthly = annualReturnPct / 100 / 12;
    var balance = giftNowMan;
    var invested = giftNowMan;

    var ageGift2 = currentAge + 10; // 10년 뒤 2차 미성년 증여 시점
    var ageGift3 = Math.max(20, ageGift2 + 10); // 성년(20세 이후 10년 주기) 3차 증여 시점

    var timeline = [{
      age: currentAge,
      investedMan: Math.round(invested),
      balanceMan: Math.round(balance),
      profitMan: 0
    }];

    for (var age = currentAge + 1; age <= targetAge; age++) {
      // 연초 10년 주기 추가 증여 반영
      if (age === ageGift2 && gift10Man > 0) {
        balance += gift10Man;
        invested += gift10Man;
      }
      if (age === ageGift3 && giftAdultMan > 0) {
        balance += giftAdultMan;
        invested += giftAdultMan;
      }
      // 12개월 월 복리 적립
      for (var m = 0; m < 12; m++) {
        balance = (balance + monthlyAddMan) * (1 + rMonthly);
        invested += monthlyAddMan;
      }
      timeline.push({
        age: age,
        investedMan: Math.round(invested),
        balanceMan: Math.round(balance),
        profitMan: Math.round(balance - invested)
      });
    }

    var last = timeline[timeline.length - 1];
    // 10년 단위 비과세 한도 초과 여부 점검 (간이)
    var minorCycle1Total = giftNowMan + monthlyAddMan * 12 * Math.min(10, targetAge - currentAge);
    var taxFreeLimitWarning = minorCycle1Total > 2000 && currentAge < 19;

    return {
      currentAge: currentAge,
      targetAge: targetAge,
      years: targetAge - currentAge,
      ageGift2: ageGift2,
      ageGift3: ageGift3,
      finalInvestedMan: last.investedMan,
      finalBalanceMan: last.balanceMan,
      finalProfitMan: last.profitMan,
      multiple: last.investedMan > 0 ? Number((last.balanceMan / last.investedMan).toFixed(2)) : 1,
      taxFreeLimitWarning: taxFreeLimitWarning,
      minorCycle1TotalMan: Math.round(minorCycle1Total),
      timeline: timeline
    };
  }

  /**
   * 2) 2026 부모급여·아동수당·첫만남이용권 자동 합산 & 성년(20세) 복리 종잣돈 역산기
   */
  function calcPublicBenefitSeed(opts) {
    var childOrder = opts.childOrder === 'second' ? 'second' : 'first';
    var localBonusMan = Math.max(0, Number(opts.localBonusMan) || 0);
    var investRatioPct = Math.max(10, Math.min(100, Number(opts.investRatioPct) || 100));
    var returnPct = Math.max(1.0, Math.min(10.0, Number(opts.returnPct) || 7.0));
    var daycareZero = Boolean(opts.daycareZero); // 0~1세 어린이집 이용 시 현금 차액 반영

    var firstMeetMan = childOrder === 'second' ? 300 : 200;
    // 부모급여: 0세 월 100만(어린이집 이용 시 보육료 ~54만 제외 약 46만 현금), 1세 월 50만(어린이집 시 약 3만 현금)
    var parentPayAge0Monthly = daycareZero ? 46 : 100;
    var parentPayAge1Monthly = daycareZero ? 3 : 50;
    var parentPayTotalMan = parentPayAge0Monthly * 12 + parentPayAge1Monthly * 12;

    // 아동수당: 0~95개월(만 8세 미만) 월 10만 x 96개월 = 960만
    var childAllowanceTotalMan = 960;

    var totalBenefitMan = firstMeetMan + parentPayTotalMan + childAllowanceTotalMan + localBonusMan;
    var ratio = investRatioPct / 100;
    var rM = returnPct / 100 / 12;

    // 0개월~240개월(만 20세) 월별 현금흐름 복리 시뮬
    var bal = (firstMeetMan + localBonusMan) * ratio;
    var invested = bal;

    for (var mo = 1; mo <= 240; mo++) {
      var flow = 0;
      if (mo <= 12) flow += parentPayAge0Monthly;
      else if (mo <= 24) flow += parentPayAge1Monthly;
      if (mo <= 96) flow += 10; // 아동수당 월 10만
      var add = flow * ratio;
      bal = (bal + add) * (1 + rM);
      invested += add;
    }

    return {
      childOrder: childOrder,
      firstMeetMan: firstMeetMan,
      parentPayTotalMan: parentPayTotalMan,
      childAllowanceTotalMan: childAllowanceTotalMan,
      localBonusMan: localBonusMan,
      totalBenefitMan: totalBenefitMan,
      investedPrincipalMan: Math.round(invested),
      age20SeedMan: Math.round(bal),
      age20ProfitMan: Math.round(bal - invested),
      returnPct: returnPct,
      investRatioPct: investRatioPct
    };
  }

  /**
   * 3) 출생~대학(22세) 양육·교육비 4단계 로드맵
   */
  function calcEducationRoadmap(styleId) {
    var style = EDU_STYLES[styleId] || EDU_STYLES.standard;
    var totalMan = 0;
    var rows = style.stages.map(function (st) {
      var subTotal = st.monthlyMan * 12 * st.years;
      totalMan += subTotal;
      return {
        name: st.name,
        years: st.years,
        monthlyMan: st.monthlyMan,
        subTotalMan: subTotal
      };
    });
    return {
      style: style,
      rows: rows,
      totalMan: totalMan,
      avgMonthly23YrMan: Math.round(totalMan / (23 * 12))
    };
  }

  var engine = {
    EDU_STYLES: EDU_STYLES,
    GIFT_CHECKLIST: GIFT_CHECKLIST,
    fmtMan: fmtMan,
    fmtManShort: fmtManShort,
    calcChildWealthGrowth: calcChildWealthGrowth,
    calcPublicBenefitSeed: calcPublicBenefitSeed,
    calcEducationRoadmap: calcEducationRoadmap
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = engine;
  }
  if (root) {
    root.ValusChildWealthEngine = engine;
  }

  if (typeof document === 'undefined') return;

  function loadState() {
    var defaults = {
      activeTab: 'gift',
      currentAge: 0,
      targetAge: 20,
      giftNowMan: 2000,
      gift10Man: 2000,
      giftAdultMan: 0,
      monthlyAddMan: 10,
      annualReturnPct: 7.0,
      childOrder: 'first',
      localBonusMan: 100,
      investRatioPct: 100,
      benefitReturnPct: 7.0,
      daycareZero: false,
      eduStyleId: 'standard',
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

  function buildGrowthSvg(res) {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 600 220');
    svg.setAttribute('class', 'vcwp-svg');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', '자녀 나이별 누적 증여원금 vs 복리 평가자산 성장 곡선');

    var padL = 52;
    var padR = 16;
    var padT = 20;
    var padB = 34;
    var chartW = 600 - padL - padR;
    var chartH = 220 - padT - padB;

    var tl = res.timeline;
    var maxVal = Math.max(res.finalBalanceMan * 1.12, 1000);

    for (var g = 0; g <= 3; g++) {
      var gy = padT + (chartH / 3) * g;
      var gVal = maxVal * (1 - g / 3);
      var line = document.createElementNS(ns, 'line');
      line.setAttribute('x1', padL);
      line.setAttribute('x2', 600 - padR);
      line.setAttribute('y1', gy.toFixed(1));
      line.setAttribute('y2', gy.toFixed(1));
      line.setAttribute('stroke', '#e8eef5');
      line.setAttribute('stroke-width', '1');
      svg.appendChild(line);

      var yl = document.createElementNS(ns, 'text');
      yl.setAttribute('x', padL - 6);
      yl.setAttribute('y', (gy + 3.5).toFixed(1));
      yl.setAttribute('text-anchor', 'end');
      yl.setAttribute('font-size', '9.5');
      yl.setAttribute('fill', '#6b7684');
      yl.textContent = fmtManShort(gVal);
      svg.appendChild(yl);
    }

    function pts(getter) {
      return tl.map(function (pt, idx) {
        var x = tl.length <= 1 ? padL + chartW / 2 : padL + (chartW * idx) / (tl.length - 1);
        var y = padT + chartH - (getter(pt) / maxVal) * chartH;
        return x.toFixed(1) + ',' + y.toFixed(1);
      }).join(' ');
    }

    var invLine = document.createElementNS(ns, 'polyline');
    invLine.setAttribute('fill', 'none');
    invLine.setAttribute('stroke', '#94a3b8');
    invLine.setAttribute('stroke-width', '2.2');
    invLine.setAttribute('stroke-dasharray', '5 4');
    invLine.setAttribute('points', pts(function (p) { return p.investedMan; }));
    svg.appendChild(invLine);

    var balPts = pts(function (p) { return p.balanceMan; });
    var area = document.createElementNS(ns, 'polygon');
    area.setAttribute('fill', 'rgba(27, 100, 218, 0.11)');
    area.setAttribute('points', padL + ',' + (padT + chartH) + ' ' + balPts + ' ' + (600 - padR) + ',' + (padT + chartH));
    svg.appendChild(area);

    var balLine = document.createElementNS(ns, 'polyline');
    balLine.setAttribute('fill', 'none');
    balLine.setAttribute('stroke', '#1b64da');
    balLine.setAttribute('stroke-width', '3');
    balLine.setAttribute('points', balPts);
    svg.appendChild(balLine);

    var step = tl.length <= 10 ? 2 : (tl.length <= 21 ? 5 : 6);
    tl.forEach(function (pt, idx) {
      var x = tl.length <= 1 ? padL + chartW / 2 : padL + (chartW * idx) / (tl.length - 1);
      var y = padT + chartH - (pt.balanceMan / maxVal) * chartH;
      if (idx === 0 || idx === tl.length - 1 || idx % step === 0) {
        var xl = document.createElementNS(ns, 'text');
        xl.setAttribute('x', x.toFixed(1));
        xl.setAttribute('y', padT + chartH + 18);
        xl.setAttribute('text-anchor', 'middle');
        xl.setAttribute('font-size', '10');
        xl.setAttribute('font-weight', '700');
        xl.setAttribute('fill', '#4e5968');
        xl.textContent = pt.age + '세';
        svg.appendChild(xl);
      }
      if (idx === tl.length - 1) {
        var dot = document.createElementNS(ns, 'circle');
        dot.setAttribute('cx', x.toFixed(1));
        dot.setAttribute('cy', y.toFixed(1));
        dot.setAttribute('r', '4.5');
        dot.setAttribute('fill', '#1b64da');
        svg.appendChild(dot);

        var elbl = document.createElementNS(ns, 'text');
        elbl.setAttribute('x', (x - 4).toFixed(1));
        elbl.setAttribute('y', Math.max(13, y - 9).toFixed(1));
        elbl.setAttribute('text-anchor', 'end');
        elbl.setAttribute('font-size', '10.5');
        elbl.setAttribute('font-weight', '800');
        elbl.setAttribute('fill', '#1b64da');
        elbl.textContent = fmtManShort(pt.balanceMan);
        svg.appendChild(elbl);
      }
    });

    return svg;
  }

  function mountApp() {
    var container = document.getElementById('valusChildWealthApp');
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
      var wrap = el('div', 'vcwp-field');
      var row = el('div', 'vcwp-label-row');
      row.appendChild(el('label', 'vcwp-label', label));
      row.appendChild(el('span', 'vcwp-val-strong', valueText));
      wrap.appendChild(row);

      var input = document.createElement('input');
      input.type = 'range';
      input.className = 'vcwp-range';
      input.min = String(min);
      input.max = String(max);
      input.step = String(step);
      input.value = String(val);
      input.addEventListener('input', function (e) {
        onChange(Number(e.target.value));
      });
      wrap.appendChild(input);

      var hints = el('div', 'vcwp-range-hints');
      hints.appendChild(el('span', '', minHint));
      hints.appendChild(el('span', '', maxHint));
      wrap.appendChild(hints);
      return wrap;
    }

    function render() {
      saveState(state);
      container.textContent = '';

      var shell = el('div', 'vcwp-shell');

      var hero = el('section', 'vcwp-hero');
      hero.appendChild(el('span', 'vcwp-badge', '2026 자녀 자산·증여·부모급여 통합 플래너 (100% 로컬 0원)'));
      hero.appendChild(el('h1', 'vcwp-hero-title', '자녀 0세·10세·20세 비과세 증여 1억+ & 부모급여·교육비 플래너'));
      hero.appendChild(el('p', 'vcwp-hero-desc', '세금 0원 비과세 증여 10년 주기(2천+2천+5천)와 2026 부모급여·아동수당·첫만남이용권이 20년 복리로 얼마의 성인 종잣돈이 되는지, 출생~대학 양육비와 홈택스 신고까지 한 번에 설계하세요.'));
      shell.appendChild(hero);

      var tabs = el('div', 'vcwp-tabs');
      tabs.setAttribute('role', 'tablist');
      [
        { id: 'gift', label: '1. 비과세 증여 20년 복리' },
        { id: 'benefit', label: '2. 부모급여·아동수당 종잣돈' },
        { id: 'edu', label: '3. 교육비 로드맵·신고표' }
      ].forEach(function (t) {
        var btn = el('button', 'vcwp-tab-btn' + (state.activeTab === t.id ? ' is-active' : ''), t.label);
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

      if (state.activeTab === 'gift') {
        shell.appendChild(renderGiftTab());
      } else if (state.activeTab === 'benefit') {
        shell.appendChild(renderBenefitTab());
      } else {
        shell.appendChild(renderEduTab());
      }

      shell.appendChild(el('footer', 'vcwp-disclaimer',
        '안내: 본 플래너는 2026년 현행 상증세법 직계비속 증여재산공제(미성년 10년 2,000만·성년 5,000만) 및 부모급여·아동수당·첫만남이용권 일반 기준의 교육·참고용 시뮬레이터입니다. 모든 입력은 브라우저 내부에만 저장되며, 특정 금융상품·종목 매수 권유가 아닙니다.'));

      container.appendChild(shell);
    }

    function renderGiftTab() {
      var res = calcChildWealthGrowth(state);
      var grid = el('div', 'vcwp-grid');

      var left = el('section', 'vcwp-card');
      left.appendChild(el('h2', 'vcwp-card-title', '10년 주기 비과세 증여 & 복리 조건'));

      // 퀵 프리셋
      var presets = el('div', 'vcwp-chip-row');
      presets.style.marginTop = '10px';
      [
        { label: '0세 2천 + 10세 2천 (표준)', fn: function () { state.currentAge = 0; state.targetAge = 20; state.giftNowMan = 2000; state.gift10Man = 2000; state.giftAdultMan = 0; state.monthlyAddMan = 10; state.annualReturnPct = 7.0; } },
        { label: '월 17만 유기정기금 적립', fn: function () { state.currentAge = 0; state.targetAge = 20; state.giftNowMan = 0; state.gift10Man = 0; state.giftAdultMan = 0; state.monthlyAddMan = 17; state.annualReturnPct = 7.0; } },
        { label: '0·10·20세 9천 풀증여(25세)', fn: function () { state.currentAge = 0; state.targetAge = 25; state.giftNowMan = 2000; state.gift10Man = 2000; state.giftAdultMan = 5000; state.monthlyAddMan = 0; state.annualReturnPct = 7.0; } }
      ].forEach(function (pr) {
        var b = el('button', 'vcwp-chip', pr.label);
        b.type = 'button';
        b.addEventListener('click', function () {
          pr.fn();
          render();
        });
        presets.appendChild(b);
      });
      left.appendChild(presets);

      left.appendChild(createRangeField(
        '자녀 현재 나이',
        '만 ' + state.currentAge + '세',
        0, 15, 1, state.currentAge, '0세(출생)', '15세',
        function (v) {
          state.currentAge = v;
          if (state.targetAge < v + 5) state.targetAge = Math.min(30, v + 5);
          render();
        }
      ));

      left.appendChild(createRangeField(
        '자금 독립 목표 나이',
        '만 ' + state.targetAge + '세 (' + (state.targetAge - state.currentAge) + '년 운용)',
        Math.max(15, state.currentAge + 5), 30, 1, state.targetAge, '15세', '30세',
        function (v) { state.targetAge = v; render(); }
      ));

      left.appendChild(createRangeField(
        '1차 증여금 (현재 시점 · 미성년 한도 2,000만)',
        fmtMan(state.giftNowMan),
        0, 2000, 100, state.giftNowMan, '0원', '2,000만 원',
        function (v) { state.giftNowMan = v; render(); }
      ));

      left.appendChild(createRangeField(
        '2차 증여금 (10년 뒤 · ' + (state.currentAge + 10) + '세 시점)',
        fmtMan(state.gift10Man),
        0, 2000, 100, state.gift10Man, '0원', '2,000만 원',
        function (v) { state.gift10Man = v; render(); }
      ));

      left.appendChild(createRangeField(
        '3차 성년 증여금 (' + Math.max(20, state.currentAge + 20) + '세 · 성년 한도 5,000만)',
        fmtMan(state.giftAdultMan),
        0, 5000, 500, state.giftAdultMan, '0원', '5,000만 원',
        function (v) { state.giftAdultMan = v; render(); }
      ));

      left.appendChild(createRangeField(
        '매월 추가 적립 (아동수당·명절용돈 등)',
        '월 ' + state.monthlyAddMan.toLocaleString('ko-KR') + '만 원',
        0, 50, 1, state.monthlyAddMan, '0원', '월 50만 원',
        function (v) { state.monthlyAddMan = v; render(); }
      ));

      left.appendChild(createRangeField(
        '연평균 장기 복리 수익률 가정 (일반 시뮬)',
        '연 ' + state.annualReturnPct.toFixed(1) + '%',
        2.0, 10.0, 0.5, state.annualReturnPct, '2.0% (예금)', '10.0% (공격)',
        function (v) { state.annualReturnPct = v; render(); }
      ));

      grid.appendChild(left);

      // 우측 결과
      var right = el('section', 'vcwp-card');

      var conc = el('div', 'vcwp-conclusion');
      conc.appendChild(el('div', 'vcwp-conclusion-eyebrow', '만 ' + res.targetAge + '세 성인 종잣돈 1초 결론'));
      var cp = el('p', 'vcwp-conclusion-text');
      cp.appendChild(document.createTextNode(res.years + '년간 총 ' + fmtMan(res.finalInvestedMan) + '을 넣으면 연 ' + state.annualReturnPct.toFixed(1) + '% 복리로 '));
      cp.appendChild(el('strong', '', fmtMan(res.finalBalanceMan) + ' (원금의 ' + res.multiple + '배)'));
      cp.appendChild(document.createTextNode('이 됩니다. 증여 시점에 홈택스 신고를 마치면 불어난 수익 '));
      cp.appendChild(el('strong', '', fmtMan(res.finalProfitMan)));
      cp.appendChild(document.createTextNode('에는 추가 증여세가 0원입니다.'));
      conc.appendChild(cp);
      right.appendChild(conc);

      var kpis = el('div', 'vcwp-kpi-grid');
      var k1 = el('div', 'vcwp-kpi is-accent');
      k1.appendChild(el('div', 'vcwp-kpi-label', '만 ' + res.targetAge + '세 예상 총자산'));
      k1.appendChild(el('div', 'vcwp-kpi-num', fmtMan(res.finalBalanceMan)));
      k1.appendChild(el('div', 'vcwp-kpi-sub', '원금 대비 ' + res.multiple + '배 성장'));
      kpis.appendChild(k1);

      var k2 = el('div', 'vcwp-kpi is-safe');
      k2.appendChild(el('div', 'vcwp-kpi-label', '비과세 복리 수익분'));
      k2.appendChild(el('div', 'vcwp-kpi-num', '+' + fmtMan(res.finalProfitMan)));
      k2.appendChild(el('div', 'vcwp-kpi-sub', '사전 신고 시 추가 증여세 0원'));
      kpis.appendChild(k2);

      var k3 = el('div', 'vcwp-kpi');
      k3.appendChild(el('div', 'vcwp-kpi-label', '총 누적 납입 원금'));
      k3.appendChild(el('div', 'vcwp-kpi-num', fmtMan(res.finalInvestedMan)));
      k3.appendChild(el('div', 'vcwp-kpi-sub', '월 ' + state.monthlyAddMan + '만 + 주기 증여'));
      kpis.appendChild(k3);
      right.appendChild(kpis);

      if (res.taxFreeLimitWarning) {
        var warn = el('div', 'vcwp-alert is-warn');
        warn.textContent = '10년 공제 한도 점검: 초기 10년 누적 납입액(' + fmtMan(res.minorCycle1TotalMan) + ')이 미성년 10년 비과세 한도(2,000만 원)를 넘습니다. 초과분은 10% 증여세 대상이 되므로 1차 2,000만 원에 맞추거나 아동수당·본인 용돈 출처를 구분해 관리하세요.';
        right.appendChild(warn);
      }

      var chartBox = el('div', 'vcwp-chart-box');
      var ch = el('div', 'vcwp-chart-head');
      ch.appendChild(el('span', 'vcwp-chart-title', '자녀 나이별 누적 원금 vs 복리 평가자산'));
      var leg = el('span', 'vcwp-legend');
      [
        { c: '#1b64da', t: '복리 평가자산' },
        { c: '#94a3b8', t: '누적 납입원금' }
      ].forEach(function (l) {
        var sp = el('span', '');
        var dt = el('span', 'vcwp-dot');
        dt.style.background = l.c;
        sp.appendChild(dt);
        sp.appendChild(document.createTextNode(l.t));
        leg.appendChild(sp);
      });
      ch.appendChild(leg);
      chartBox.appendChild(ch);
      chartBox.appendChild(buildGrowthSvg(res));
      right.appendChild(chartBox);

      var tWrap = el('div', 'vcwp-table-wrap');
      var tbl = el('table', 'vcwp-table');
      var thead = el('thead');
      var hr = el('tr');
      ['자녀 나이', '누적 원금', '예상 평가자산', '복리 수익'].forEach(function (h) { hr.appendChild(el('th', '', h)); });
      thead.appendChild(hr);
      tbl.appendChild(thead);

      var tbody = el('tbody');
      res.timeline.forEach(function (pt, idx) {
        var pick = idx === 0 || idx === res.timeline.length - 1 || pt.age % 5 === 0;
        if (!pick) return;
        var tr = el('tr', idx === res.timeline.length - 1 ? 'is-highlight' : '');
        tr.appendChild(el('td', '', '만 ' + pt.age + '세'));
        tr.appendChild(el('td', '', fmtMan(pt.investedMan)));
        tr.appendChild(el('td', '', fmtMan(pt.balanceMan)));
        tr.appendChild(el('td', '', '+' + fmtMan(pt.profitMan)));
        tbody.appendChild(tr);
      });
      tbl.appendChild(tbody);
      tWrap.appendChild(tbl);
      right.appendChild(tWrap);

      var acts = el('div', 'vcwp-actions');
      var copyBtn = el('button', 'vcwp-btn-primary', '자녀 증여 플랜 복사');
      copyBtn.type = 'button';
      copyBtn.addEventListener('click', function () {
        var txt = '[VALUS LAB 자녀 비과세 증여·복리 플랜]\n'
          + '- 현재 만 ' + res.currentAge + '세 → 목표 만 ' + res.targetAge + '세 (' + res.years + '년)\n'
          + '- 총 납입원금: ' + fmtMan(res.finalInvestedMan) + ' / 연 ' + state.annualReturnPct.toFixed(1) + '% 복리 가정\n'
          + '- 목표 시점 예상 자산: ' + fmtMan(res.finalBalanceMan) + ' (수익 +' + fmtMan(res.finalProfitMan) + ', 원금 ' + res.multiple + '배)';
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(txt).then(function () {
            setToast('자녀 증여 플랜이 복사되었습니다.');
          }).catch(function () {
            setToast('복사 권한이 없어 수동 복사가 필요합니다.');
          });
        } else {
          setToast('이 브라우저는 자동 복사를 지원하지 않습니다.');
        }
      });
      acts.appendChild(copyBtn);

      var linkGift = el('a', 'vcwp-btn-ghost', '가족 증여세 정밀 계산 →');
      linkGift.href = './property-gift-tax.html';
      acts.appendChild(linkGift);

      if (toastMsg) acts.appendChild(el('span', 'vcwp-toast', toastMsg));
      right.appendChild(acts);

      grid.appendChild(right);
      return grid;
    }

    function renderBenefitTab() {
      var ben = calcPublicBenefitSeed({
        childOrder: state.childOrder,
        localBonusMan: state.localBonusMan,
        investRatioPct: state.investRatioPct,
        returnPct: state.benefitReturnPct,
        daycareZero: state.daycareZero
      });

      var grid = el('div', 'vcwp-grid');

      var left = el('section', 'vcwp-card');
      left.appendChild(el('h2', 'vcwp-card-title', '2026 부모급여·아동수당·첫만남이용권 설정'));

      var orderChips = el('div', 'vcwp-chip-row');
      orderChips.style.marginTop = '10px';
      [
        { id: 'first', label: '첫째아 (첫만남 200만)' },
        { id: 'second', label: '둘째아 이상 (첫만남 300만)' }
      ].forEach(function (o) {
        var b = el('button', 'vcwp-chip' + (state.childOrder === o.id ? ' is-active' : ''), o.label);
        b.type = 'button';
        b.addEventListener('click', function () {
          state.childOrder = o.id;
          render();
        });
        orderChips.appendChild(b);
      });
      left.appendChild(orderChips);

      var careChips = el('div', 'vcwp-chip-row');
      [
        { v: false, label: '0~1세 가정양육 (부모급여 전액 현금)' },
        { v: true, label: '0~1세 어린이집 이용 (보육료 차액 수령)' }
      ].forEach(function (c) {
        var b = el('button', 'vcwp-chip' + (state.daycareZero === c.v ? ' is-active' : ''), c.label);
        b.type = 'button';
        b.addEventListener('click', function () {
          state.daycareZero = c.v;
          render();
        });
        careChips.appendChild(b);
      });
      left.appendChild(careChips);

      left.appendChild(createRangeField(
        '지자체 출산축하금 (시·군·구별 상이)',
        fmtMan(state.localBonusMan),
        0, 1000, 50, state.localBonusMan, '0원', '1,000만 원',
        function (v) { state.localBonusMan = v; render(); }
      ));

      left.appendChild(createRangeField(
        '지원금 중 자녀 계좌 장기 투자 비율',
        state.investRatioPct + '% 저축·투자',
        20, 100, 10, state.investRatioPct, '20%', '100% 전액',
        function (v) { state.investRatioPct = v; render(); }
      ));

      left.appendChild(createRangeField(
        '성년(20세)까지 연평균 복리 가정',
        '연 ' + state.benefitReturnPct.toFixed(1) + '%',
        2.5, 10.0, 0.5, state.benefitReturnPct, '2.5%', '10.0%',
        function (v) { state.benefitReturnPct = v; render(); }
      ));

      grid.appendChild(left);

      var right = el('section', 'vcwp-card');

      var conc = el('div', 'vcwp-conclusion');
      conc.appendChild(el('div', 'vcwp-conclusion-eyebrow', '부모급여·아동수당 20년 복리 효과'));
      var cp = el('p', 'vcwp-conclusion-text');
      cp.appendChild(document.createTextNode('출생~만 7세 공적 지원금 총 ' + fmtMan(ben.totalBenefitMan) + ' 중 ' + ben.investRatioPct + '%(' + fmtMan(ben.investedPrincipalMan) + ')를 연 ' + ben.returnPct.toFixed(1) + '%로 묶어 두면, 만 20세에 '));
      cp.appendChild(el('strong', '', fmtMan(ben.age20SeedMan)));
      cp.appendChild(document.createTextNode('의 대학·독립 종잣돈이 만들어집니다.'));
      conc.appendChild(cp);
      right.appendChild(conc);

      var kpis = el('div', 'vcwp-kpi-grid');
      var k1 = el('div', 'vcwp-kpi');
      k1.appendChild(el('div', 'vcwp-kpi-label', '0~7세 총 수령 지원금'));
      k1.appendChild(el('div', 'vcwp-kpi-num', fmtMan(ben.totalBenefitMan)));
      k1.appendChild(el('div', 'vcwp-kpi-sub', '부모급여 ' + fmtMan(ben.parentPayTotalMan) + ' 포함'));
      kpis.appendChild(k1);

      var k2 = el('div', 'vcwp-kpi is-accent');
      k2.appendChild(el('div', 'vcwp-kpi-label', '만 20세 예상 종잣돈'));
      k2.appendChild(el('div', 'vcwp-kpi-num', fmtMan(ben.age20SeedMan)));
      k2.appendChild(el('div', 'vcwp-kpi-sub', '투자 원금 ' + fmtMan(ben.investedPrincipalMan)));
      kpis.appendChild(k2);

      var k3 = el('div', 'vcwp-kpi is-safe');
      k3.appendChild(el('div', 'vcwp-kpi-label', '시간이 만든 복리 수익'));
      k3.appendChild(el('div', 'vcwp-kpi-num', '+' + fmtMan(ben.age20ProfitMan)));
      k3.appendChild(el('div', 'vcwp-kpi-sub', '연 ' + ben.returnPct.toFixed(1) + '% 20년 거치'));
      kpis.appendChild(k3);
      right.appendChild(kpis);

      var tWrap = el('div', 'vcwp-table-wrap');
      var tbl = el('table', 'vcwp-table');
      var thead = el('thead');
      var hr = el('tr');
      ['공적 지원 항목', '지급 기간 · 기준', '총 수령액'].forEach(function (h) { hr.appendChild(el('th', '', h)); });
      thead.appendChild(hr);
      tbl.appendChild(thead);

      var tbody = el('tbody');
      [
        ['첫만남이용권', ben.childOrder === 'second' ? '둘째아 이상 일시금' : '첫째아 일시금', fmtMan(ben.firstMeetMan)],
        ['부모급여 (0~23개월)', state.daycareZero ? '어린이집 차액 현금 기준' : '0세 월 100만 + 1세 월 50만', fmtMan(ben.parentPayTotalMan)],
        ['아동수당 (0~95개월)', '만 8세 미만 월 10만 × 96개월', fmtMan(ben.childAllowanceTotalMan)],
        ['지자체 출산축하금', '거주 시·군·구 입력 기준', fmtMan(ben.localBonusMan)],
        ['지원금 합계 (투자 시 20세)', '20세 예상 ' + fmtMan(ben.age20SeedMan), fmtMan(ben.totalBenefitMan), true]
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

      var tip = el('div', 'vcwp-alert is-safe');
      tip.textContent = '실전 팁: 부모급여·아동수당은 출생 직후 생활비 통장에 섞어 쓰면 흔적 없이 사라집니다. 자녀 명의 전용 계좌로 자동이체해 두면 부모 월급 부담을 줄이면서도 성년 종잣돈 1억 원의 절반 이상을 미리 확보할 수 있습니다.';
      right.appendChild(tip);

      grid.appendChild(right);
      return grid;
    }

    function renderEduTab() {
      var edu = calcEducationRoadmap(state.eduStyleId);
      var done = 0;
      GIFT_CHECKLIST.forEach(function (g) { if (state.checkedIds[g.id]) done += 1; });

      var grid = el('div', 'vcwp-grid');

      // 좌측 교육비 로드맵
      var left = el('section', 'vcwp-card');
      left.appendChild(el('h2', 'vcwp-card-title', '출생~대학(22세) 양육·교육비 4단계 로드맵'));

      var sChips = el('div', 'vcwp-chip-row');
      sChips.style.marginTop = '10px';
      Object.keys(EDU_STYLES).forEach(function (sid) {
        var b = el('button', 'vcwp-chip' + (state.eduStyleId === sid ? ' is-active' : ''), EDU_STYLES[sid].label);
        b.type = 'button';
        b.addEventListener('click', function () {
          state.eduStyleId = sid;
          render();
        });
        sChips.appendChild(b);
      });
      left.appendChild(sChips);

      var conc = el('div', 'vcwp-conclusion');
      conc.appendChild(el('div', 'vcwp-conclusion-eyebrow', edu.style.label + ' 23년 총 예상 양육·교육비'));
      var cp = el('p', 'vcwp-conclusion-text');
      cp.appendChild(document.createTextNode('출생부터 대학 졸업까지 총 '));
      cp.appendChild(el('strong', '', fmtMan(edu.totalMan)));
      cp.appendChild(document.createTextNode(' (23년 월평균 약 ' + edu.avgMonthly23YrMan + '만 원)이 소요됩니다. 중·고등 6년 구간이 전체 비용의 가장 큰 비중을 차지합니다.'));
      conc.appendChild(cp);
      left.appendChild(conc);

      var tWrap = el('div', 'vcwp-table-wrap');
      var tbl = el('table', 'vcwp-table');
      var thead = el('thead');
      var hr = el('tr');
      ['성장 단계', '월평균 비용', '단계 합계'].forEach(function (h) { hr.appendChild(el('th', '', h)); });
      thead.appendChild(hr);
      tbl.appendChild(thead);

      var tbody = el('tbody');
      edu.rows.forEach(function (r) {
        var tr = el('tr', '');
        tr.appendChild(el('td', '', r.name));
        tr.appendChild(el('td', '', '월 ' + r.monthlyMan + '만 원'));
        tr.appendChild(el('td', '', fmtMan(r.subTotalMan)));
        tbody.appendChild(tr);
      });
      var sumTr = el('tr', 'is-highlight');
      sumTr.appendChild(el('td', '', '총 합계 (23년)'));
      sumTr.appendChild(el('td', '', '월평균 ' + edu.avgMonthly23YrMan + '만'));
      sumTr.appendChild(el('td', '', fmtMan(edu.totalMan)));
      tbody.appendChild(sumTr);
      tbl.appendChild(tbody);
      tWrap.appendChild(tbl);
      left.appendChild(tWrap);

      grid.appendChild(left);

      // 우측 홈택스 미성년 증여 신고 8대 체크리스트
      var right = el('section', 'vcwp-card');
      var head = el('div', 'vcwp-card-head');
      head.appendChild(el('h2', 'vcwp-card-title', '홈택스 미성년 증여 신고 8대 체크표 (' + done + '/' + GIFT_CHECKLIST.length + ')'));
      var rst = el('button', 'vcwp-btn-ghost', '초기화');
      rst.type = 'button';
      rst.style.padding = '5px 10px';
      rst.style.fontSize = '0.76rem';
      rst.addEventListener('click', function () {
        state.checkedIds = {};
        setToast('체크리스트를 초기화했습니다.');
      });
      head.appendChild(rst);
      right.appendChild(head);

      GIFT_CHECKLIST.forEach(function (g) {
        var isDone = Boolean(state.checkedIds[g.id]);
        var row = el('label', 'vcwp-check-item' + (isDone ? ' is-done' : ''));
        var cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.checked = isDone;
        cb.addEventListener('change', function (e) {
          state.checkedIds[g.id] = e.target.checked;
          render();
        });
        row.appendChild(cb);
        var box = el('div', '');
        box.appendChild(el('div', 'vcwp-check-title', g.title));
        box.appendChild(el('div', 'vcwp-check-tip', g.tip));
        row.appendChild(box);
        right.appendChild(row);
      });

      if (toastMsg) right.appendChild(el('div', 'vcwp-toast', toastMsg));
      grid.appendChild(right);

      return grid;
    }

    render();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountApp);
  } else {
    mountApp();
  }
})(typeof window !== 'undefined' ? window : globalThis);
