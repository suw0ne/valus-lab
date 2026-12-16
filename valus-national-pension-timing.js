/* VALUS LAB 2026 국민연금 조기(-30%) vs 정상 vs 연기(+36%) 100세 손익분기 & 건보료 판정기 (0원 로컬 연산) */
(function (root) {
  'use strict';

  var STORAGE_KEY = 'valus_national_pension_timing_v1';

  var PENSION_CHECKLIST = [
    { id: 'p1', title: '건보료 피부양자 2,000만 컷(월 166.6만) 확인 → 연기연금으로 컷 넘기면 건보료 폭탄!', tip: '정상 월 150만인 분이 5년 연기(+36%)하면 월 204만(연 2,448만)이 되어 가족 피부양자에서 탈락해 매달 건보료를 새로 냅니다.' },
    { id: 'p2', title: '조기수령(-6%/년)은 은퇴 후 소득이 월 약 308만(A값)을 넘으면 연금이 정지되니 주의', tip: '조기노령연금 신청 후 재취업·사업소득이 A값을 초과하면 지급이 정지되므로 완전 은퇴 시점에만 고려하세요.' },
    { id: 'p3', title: '연기연금은 100% 전액 연기 외에도 50%·60%·70%·80%·90% 부분 연기 선택 가능', tip: '생활비가 일부 필요하거나 피부양자 2,000만 컷을 맞추고 싶을 때 부분 연기로 월 수령액을 정밀 조절할 수 있습니다.' },
    { id: 'p4', title: '가입기간 10년(120개월) 미만이면 연금 불가 → 60~65세 임의계속가입으로 120개월 채우기', tip: '120개월을 못 채우면 반환일시금으로 끝나지만, 임의계속가입으로 채우면 평생 물가연동 종신연금으로 바뀝니다.' },
    { id: 'p5', title: '경력단절·무소득 기간이 있었다면 "추후납부(최대 119개월)"로 약 5~6년 만에 원금 회수', tip: '추납 보험료는 전액 소득공제까지 받을 수 있어 은퇴 전 가장 수익비가 높은 합법 노후 전략입니다.' },
    { id: 'p6', title: '실업크레딧(국가가 보험료 75% 지원·최대 12개월) & 출산크레딧(둘째 12개월~최대 50개월)', tip: '실업급여 수급 중 실업크레딧을 신청하면 본인 부담 25%(월 1~2만)만으로 가입기간을 1년 늘릴 수 있습니다.' },
    { id: 'p7', title: '부부 모두 국민연금 수령 중 한 분 사망 시: 본인연금 + 유족연금 30% 중복 지급', tip: '유족연금(60%)과 본인연금 중 큰 쪽을 고르며, 본인연금을 택하면 유족연금의 30%를 추가로 합산해 받습니다.' },
    { id: 'p8', title: '매년 1월 소비자물가상승률만큼 연금액 자동 인상 → 장수할수록 연기연금 복리 효과 확대', tip: '사적연금과 달리 국민연금은 평생 물가연동이 적용되므로 가족력·건강 상태와 예상 수명에 맞춰 결정하세요.' }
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

  /**
   * 1) 조기(-6%/년) vs 정상(100%) vs 연기(+7.2%/년) 누적 수령액 & 손익분기·건보료 피부양자 판정
   */
  function calcPensionTiming(opts) {
    var normalMonthlyMan = Math.max(40, Number(opts.normalMonthlyMan) || 150);
    var normalAge = Math.max(62, Math.min(65, Math.round(Number(opts.normalAge) || 65)));
    var earlyYears = Math.max(1, Math.min(5, Math.round(Number(opts.earlyYears) || 5)));
    var delayYears = Math.max(1, Math.min(5, Math.round(Number(opts.delayYears) || 5)));
    var targetAge = Math.max(normalAge + 6, Math.min(100, Math.round(Number(opts.targetAge) || 88)));
    var inflationPct = Math.max(0, Math.min(3.5, Number(opts.inflationPct) !== undefined ? Number(opts.inflationPct) : 2.0));
    var otherIncomeAnnualMan = Math.max(0, Number(opts.otherIncomeAnnualMan) || 0); // 이자·배당 등 타 과세소득

    var earlyAge = normalAge - earlyYears;
    var delayAge = normalAge + delayYears;

    var earlyFactor = 1 - earlyYears * 0.06; // 5년 조기 시 0.70
    var delayFactor = 1 + delayYears * 0.072; // 5년 연기 시 1.36

    var earlyMonthlyMan = Number((normalMonthlyMan * earlyFactor).toFixed(1));
    var delayMonthlyMan = Number((normalMonthlyMan * delayFactor).toFixed(1));

    var earlyAnnualMan = Math.round(earlyMonthlyMan * 12);
    var normalAnnualMan = Math.round(normalMonthlyMan * 12);
    var delayAnnualMan = Math.round(delayMonthlyMan * 12);

    // 60세 ~ 100세 연도별 누적 수령액 계산 (물가상승률 반영)
    var cumEarly = 0;
    var cumNormal = 0;
    var cumDelay = 0;
    var series = [];
    var normalBeatsEarlyAge = null;
    var delayBeatsNormalAge = null;
    var delayBeatsEarlyAge = null;
    var atTarget = { early: 0, normal: 0, delay: 0 };

    for (var age = earlyAge; age <= 100; age++) {
      var yrIdx = age - earlyAge;
      var inflMult = Math.pow(1 + inflationPct / 100, yrIdx);
      if (age >= earlyAge) cumEarly += earlyMonthlyMan * 12 * inflMult;
      if (age >= normalAge) cumNormal += normalMonthlyMan * 12 * inflMult;
      if (age >= delayAge) cumDelay += delayMonthlyMan * 12 * inflMult;

      if (normalBeatsEarlyAge === null && age >= normalAge && cumNormal >= cumEarly) {
        normalBeatsEarlyAge = age;
      }
      if (delayBeatsNormalAge === null && age >= delayAge && cumDelay >= cumNormal) {
        delayBeatsNormalAge = age;
      }
      if (delayBeatsEarlyAge === null && age >= delayAge && cumDelay >= cumEarly) {
        delayBeatsEarlyAge = age;
      }

      if (age === targetAge) {
        atTarget = {
          early: Math.round(cumEarly),
          normal: Math.round(cumNormal),
          delay: Math.round(cumDelay)
        };
      }
      if (age <= 95) {
        series.push({
          age: age,
          early: Math.round(cumEarly),
          normal: Math.round(cumNormal),
          delay: Math.round(cumDelay)
        });
      }
    }

    // 피부양자 연 2,000만 원 컷 (공적연금 100% + 타 과세소득)
    var earlyDepPass = (earlyAnnualMan + otherIncomeAnnualMan) <= 2000;
    var normalDepPass = (normalAnnualMan + otherIncomeAnnualMan) <= 2000;
    var delayDepPass = (delayAnnualMan + otherIncomeAnnualMan) <= 2000;

    // 목표 수명 기준 승자
    var winnerKey = 'normal';
    var winnerLabel = '정상수령 (' + normalAge + '세)';
    var maxAtTarget = atTarget.normal;
    if (atTarget.early > maxAtTarget) {
      winnerKey = 'early';
      winnerLabel = '조기수령 (' + earlyAge + '세)';
      maxAtTarget = atTarget.early;
    }
    if (atTarget.delay > maxAtTarget) {
      winnerKey = 'delay';
      winnerLabel = '연기연금 (' + delayAge + '세)';
      maxAtTarget = atTarget.delay;
    }

    return {
      normalAge: normalAge,
      earlyAge: earlyAge,
      delayAge: delayAge,
      earlyMonthlyMan: earlyMonthlyMan,
      normalMonthlyMan: normalMonthlyMan,
      delayMonthlyMan: delayMonthlyMan,
      earlyAnnualMan: earlyAnnualMan,
      normalAnnualMan: normalAnnualMan,
      delayAnnualMan: delayAnnualMan,
      earlyDepPass: earlyDepPass,
      normalDepPass: normalDepPass,
      delayDepPass: delayDepPass,
      normalBeatsEarlyAge: normalBeatsEarlyAge,
      delayBeatsNormalAge: delayBeatsNormalAge,
      delayBeatsEarlyAge: delayBeatsEarlyAge,
      targetAge: targetAge,
      atTarget: atTarget,
      winnerKey: winnerKey,
      winnerLabel: winnerLabel,
      maxAtTargetMan: maxAtTarget,
      series: series
    };
  }

  /**
   * 2) 국민연금 추납(추후납부) · 임의계속가입 회수기간 & 평생 순이익 역산기
   */
  function calcRetroPayback(opts) {
    var months = Math.max(6, Math.min(119, Math.round(Number(opts.months) || 36)));
    var monthlyContribMan = Math.max(9, Math.min(55, Number(opts.monthlyContribMan) || 30));
    var taxDedPct = Math.max(0, Math.min(38.5, Number(opts.taxDedPct) || 16.5)); // 소득공제 절세율

    var grossCostMan = Math.round(months * monthlyContribMan);
    var taxRefundMan = Math.round(grossCostMan * (taxDedPct / 100));
    var netCostMan = Math.max(0, grossCostMan - taxRefundMan);

    // 국민연금 추납 수익비 일반 근사: 12개월 월 30만(360만) 납입 시 월 연금 약 5.2~5.6만 증가 (연 65만, 약 5.5년 회수)
    var monthlyBoostMan = Number(((months / 12) * (monthlyContribMan * 0.175)).toFixed(1));
    var annualBoostMan = Number((monthlyBoostMan * 12).toFixed(1));
    var paybackYearsGross = annualBoostMan > 0 ? Number((grossCostMan / annualBoostMan).toFixed(1)) : 0;
    var paybackYearsNet = annualBoostMan > 0 ? Number((netCostMan / annualBoostMan).toFixed(1)) : 0;
    var lifetime20YrReceiveMan = Math.round(annualBoostMan * 20);
    var lifetime20YrNetGainMan = lifetime20YrReceiveMan - netCostMan;

    return {
      months: months,
      monthlyContribMan: monthlyContribMan,
      grossCostMan: grossCostMan,
      taxRefundMan: taxRefundMan,
      netCostMan: netCostMan,
      monthlyBoostMan: monthlyBoostMan,
      annualBoostMan: annualBoostMan,
      paybackYearsGross: paybackYearsGross,
      paybackYearsNet: paybackYearsNet,
      lifetime20YrReceiveMan: lifetime20YrReceiveMan,
      lifetime20YrNetGainMan: lifetime20YrNetGainMan
    };
  }

  var engine = {
    PENSION_CHECKLIST: PENSION_CHECKLIST,
    fmtMan: fmtMan,
    calcPensionTiming: calcPensionTiming,
    calcRetroPayback: calcRetroPayback
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = engine;
  }
  if (root) {
    root.ValusNationalPensionEngine = engine;
  }

  if (typeof document === 'undefined') return;

  function loadState() {
    var defaults = {
      activeTab: 'timing',
      normalMonthlyMan: 150,
      normalAge: 65,
      earlyYears: 5,
      delayYears: 5,
      targetAge: 88,
      inflationPct: 2.0,
      otherIncomeAnnualMan: 0,
      retroMonths: 36,
      retroMonthlyMan: 30,
      retroTaxPct: 16.5,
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

  function buildCurveSvg(res) {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 580 220');
    svg.setAttribute('class', 'vnpt-svg');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', '조기·정상·연기 국민연금 나이별 누적 수령액 교차 그래프');

    var pts = res.series;
    if (!pts.length) return svg;
    var minAge = pts[0].age;
    var maxAge = pts[pts.length - 1].age;
    var maxVal = Math.max(pts[pts.length - 1].early, pts[pts.length - 1].normal, pts[pts.length - 1].delay, 10000) * 1.1;

    var padL = 48;
    var padR = 20;
    var padT = 26;
    var padB = 32;
    var plotW = 580 - padL - padR;
    var plotH = 220 - padT - padB;

    function xOf(age) { return padL + ((age - minAge) / Math.max(1, maxAge - minAge)) * plotW; }
    function yOf(val) { return padT + plotH - (val / maxVal) * plotH; }

    // Grid lines
    [0, 0.5, 1].forEach(function (ratio) {
      var y = padT + plotH * (1 - ratio);
      var ln = document.createElementNS(ns, 'line');
      ln.setAttribute('x1', String(padL));
      ln.setAttribute('x2', String(580 - padR));
      ln.setAttribute('y1', y.toFixed(1));
      ln.setAttribute('y2', y.toFixed(1));
      ln.setAttribute('stroke', '#e2e8f0');
      ln.setAttribute('stroke-width', '1');
      svg.appendChild(ln);

      var t = document.createElementNS(ns, 'text');
      t.setAttribute('x', String(padL - 6));
      t.setAttribute('y', (y + 4).toFixed(1));
      t.setAttribute('text-anchor', 'end');
      t.setAttribute('font-size', '10');
      t.setAttribute('fill', '#64748b');
      t.textContent = Math.round((maxVal * ratio) / 10000) + '억';
      svg.appendChild(t);
    });

    function addLine(key, color) {
      var d = pts.map(function (p, i) {
        return (i === 0 ? 'M' : 'L') + xOf(p.age).toFixed(1) + ',' + yOf(p[key]).toFixed(1);
      }).join(' ');
      var path = document.createElementNS(ns, 'path');
      path.setAttribute('d', d);
      path.setAttribute('fill', 'none');
      path.setAttribute('stroke', color);
      path.setAttribute('stroke-width', '2.8');
      svg.appendChild(path);
    }

    addLine('early', '#f59e0b');
    addLine('normal', '#1b64da');
    addLine('delay', '#059669');

    // Age axis ticks
    [minAge, 70, 77, 84, 95].forEach(function (a) {
      if (a < minAge || a > maxAge) return;
      var t = document.createElementNS(ns, 'text');
      t.setAttribute('x', xOf(a).toFixed(1));
      t.setAttribute('y', String(220 - 10));
      t.setAttribute('text-anchor', 'middle');
      t.setAttribute('font-size', '10.5');
      t.setAttribute('font-weight', '700');
      t.setAttribute('fill', '#475569');
      t.textContent = a + '세';
      svg.appendChild(t);
    });

    // Legend
    [
      { label: '조기(-30%)', color: '#f59e0b', x: 54 },
      { label: '정상(100%)', color: '#1b64da', x: 155 },
      { label: '연기(+36%)', color: '#059669', x: 256 }
    ].forEach(function (lg) {
      var dot = document.createElementNS(ns, 'rect');
      dot.setAttribute('x', String(lg.x));
      dot.setAttribute('y', '6');
      dot.setAttribute('width', '12');
      dot.setAttribute('height', '6');
      dot.setAttribute('rx', '3');
      dot.setAttribute('fill', lg.color);
      svg.appendChild(dot);

      var tx = document.createElementNS(ns, 'text');
      tx.setAttribute('x', String(lg.x + 17));
      tx.setAttribute('y', '13');
      tx.setAttribute('font-size', '11');
      tx.setAttribute('font-weight', '700');
      tx.setAttribute('fill', '#191f28');
      tx.textContent = lg.label;
      svg.appendChild(tx);
    });

    return svg;
  }

  function makeSliderField(label, valText, min, max, step, val, hint, onInput) {
    var wrap = el('div', 'vnpt-field');
    var head = el('div', 'vnpt-field-head');
    head.appendChild(el('span', 'vnpt-label', label));
    head.appendChild(el('span', 'vnpt-val-strong', valText));
    wrap.appendChild(head);

    var inp = document.createElement('input');
    inp.type = 'range';
    inp.className = 'vnpt-range';
    inp.min = String(min);
    inp.max = String(max);
    inp.step = String(step);
    inp.value = String(val);
    inp.setAttribute('aria-label', label);
    inp.addEventListener('input', function () {
      onInput(Number(inp.value));
    });
    wrap.appendChild(inp);

    if (hint) wrap.appendChild(el('div', 'vnpt-hint', hint));
    return wrap;
  }

  function renderApp() {
    var rootEl = document.getElementById('valusNationalPensionRoot');
    if (!rootEl) return;
    var st = loadState();

    function redraw() {
      saveState(st);
      rootEl.textContent = '';

      var hero = el('section', 'vnpt-hero');
      hero.appendChild(el('div', 'vnpt-hero-badge', '2026 국민연금 조기·정상·연기'));
      hero.appendChild(el('h1', 'vnpt-hero-title', '국민연금 조기(-30%) vs 정상 vs 연기(+36%) 100세 손익분기'));
      hero.appendChild(el('p', 'vnpt-hero-sub', '몇 살까지 살면 연기연금이 유리할지, 연기를 선택했다가 건보료 피부양자(연 2,000만 컷)에서 탈락하지는 않을지 1초 만에 판정합니다.'));
      rootEl.appendChild(hero);

      var tabs = el('div', 'vnpt-tabs');
      [
        { key: 'timing', label: '1. 조기·정상·연기 100세 손익분기' },
        { key: 'retro', label: '2. 추납·임의계속 회수기간' },
        { key: 'check', label: '3. 국민연금 8대 핵심 전략' }
      ].forEach(function (td) {
        var b = el('button', 'vnpt-tab' + (st.activeTab === td.key ? ' is-active' : ''), td.label);
        b.type = 'button';
        b.addEventListener('click', function () { st.activeTab = td.key; redraw(); });
        tabs.appendChild(b);
      });
      rootEl.appendChild(tabs);

      if (st.activeTab === 'timing') renderTimingTab(rootEl, st, redraw);
      else if (st.activeTab === 'retro') renderRetroTab(rootEl, st, redraw);
      else renderCheckTab(rootEl, st, redraw);
    }

    redraw();
  }

  function renderTimingTab(rootEl, st, redraw) {
    var res = calcPensionTiming(st);
    var grid = el('div', 'vnpt-grid');

    var left = el('section', 'vnpt-card');
    left.appendChild(el('h2', 'vnpt-card-title', '내 국민연금 예상액 · 수명 입력'));

    var presets = [
      { label: '월 150만 (피부양자 경계!)', m: 150, age: 65, tgt: 88 },
      { label: '월 180만 (조기 방어 시뮬)', m: 180, age: 65, tgt: 85 },
      { label: '월 110만 (100세 장수형)', m: 110, age: 65, tgt: 95 }
    ];
    var pRow = el('div', 'vnpt-preset-row');
    presets.forEach(function (pr) {
      var btn = el('button', 'vnpt-preset-btn', pr.label);
      btn.type = 'button';
      btn.addEventListener('click', function () {
        st.normalMonthlyMan = pr.m;
        st.normalAge = pr.age;
        st.targetAge = pr.tgt;
        redraw();
      });
      pRow.appendChild(btn);
    });
    left.appendChild(pRow);

    left.appendChild(makeSliderField('정상 개시 기준 예상 월 연금액', fmtMan(st.normalMonthlyMan) + '/월', 50, 260, 5, st.normalMonthlyMan, '국민연금공단(내연금) 정상 수령 월 예상액 (연 ' + fmtMan(st.normalMonthlyMan * 12) + ')', function (v) { st.normalMonthlyMan = v; redraw(); }));

    var fAge = el('div', 'vnpt-field');
    fAge.appendChild(el('span', 'vnpt-label', '출생연도별 정상 수령 개시 연령'));
    var tAge = el('div', 'vnpt-toggle-row');
    [
      { age: 62, l: '62세 (57~60)' },
      { age: 63, l: '63세 (61~64)' },
      { age: 64, l: '64세 (65~68)' },
      { age: 65, l: '65세 (69년~)' }
    ].forEach(function (a) {
      var b = el('button', 'vnpt-toggle-btn' + (st.normalAge === a.age ? ' is-on' : ''), a.l);
      b.type = 'button';
      b.addEventListener('click', function () { st.normalAge = a.age; redraw(); });
      tAge.appendChild(b);
    });
    fAge.appendChild(tAge);
    left.appendChild(fAge);

    left.appendChild(makeSliderField('예상 생존 나이 (누적 비교 기준)', '만 ' + st.targetAge + '세', 72, 100, 1, st.targetAge, '정상 역전: 만 ' + (res.normalBeatsEarlyAge || '-') + '세 · 연기 역전: 만 ' + (res.delayBeatsNormalAge || '-') + '세', function (v) { st.targetAge = v; redraw(); }));
    left.appendChild(makeSliderField('가정 연 물가상승률 (연금 연동)', st.inflationPct.toFixed(1) + '%', 0, 3.0, 0.5, st.inflationPct, '국민연금은 매년 소비자물가상승률만큼 자동 인상됩니다', function (v) { st.inflationPct = v; redraw(); }));
    left.appendChild(makeSliderField('연금 외 연간 과세소득 (이자·배당)', fmtMan(st.otherIncomeAnnualMan), 0, 1500, 100, st.otherIncomeAnnualMan, '공적연금+타 과세소득 2,000만 초과 시 피부양자 탈락', function (v) { st.otherIncomeAnnualMan = v; redraw(); }));

    var right = el('section', 'vnpt-card');
    right.appendChild(el('h2', 'vnpt-card-title', '만 ' + st.targetAge + '세 누적 수령 & 건보료 판정'));

    var banner = el('div', 'vnpt-kpi-banner');
    banner.appendChild(el('div', 'vnpt-kpi-label', '만 ' + st.targetAge + '세 기준 누적 수령액 1위: ' + res.winnerLabel));
    banner.appendChild(el('div', 'vnpt-kpi-main', fmtMan(res.maxAtTargetMan)));
    banner.appendChild(el('div', 'vnpt-kpi-sub', '정상→조기 역전: 만 ' + (res.normalBeatsEarlyAge || '-') + '세 · 연기→정상 역전: 만 ' + (res.delayBeatsNormalAge || '-') + '세'));
    right.appendChild(banner);

    var kGrid = el('div', 'vnpt-kpi-grid');
    [
      {
        k: '조기 (' + res.earlyAge + '세 · -30%)',
        v: '월 ' + res.earlyMonthlyMan + '만',
        note: st.targetAge + '세 누적 ' + fmtMan(res.atTarget.early) + ' · 피부양 ' + (res.earlyDepPass ? '통과' : '탈락'),
        cls: res.earlyDepPass ? 'is-green' : 'is-red'
      },
      {
        k: '정상 (' + res.normalAge + '세 · 100%)',
        v: '월 ' + res.normalMonthlyMan + '만',
        note: st.targetAge + '세 누적 ' + fmtMan(res.atTarget.normal) + ' · 피부양 ' + (res.normalDepPass ? '통과' : '탈락'),
        cls: res.normalDepPass ? 'is-blue' : 'is-red'
      },
      {
        k: '연기 (' + res.delayAge + '세 · +36%)',
        v: '월 ' + res.delayMonthlyMan + '만',
        note: st.targetAge + '세 누적 ' + fmtMan(res.atTarget.delay) + ' · 피부양 ' + (res.delayDepPass ? '통과' : '탈락!'),
        cls: res.delayDepPass ? 'is-green' : 'is-red'
      }
    ].forEach(function (s) {
      var box = el('div', 'vnpt-stat-box');
      box.appendChild(el('div', 'vnpt-stat-k', s.k));
      box.appendChild(el('div', 'vnpt-stat-v ' + s.cls, s.v));
      box.appendChild(el('div', 'vnpt-stat-note', s.note));
      kGrid.appendChild(box);
    });
    right.appendChild(kGrid);

    if (res.normalDepPass && !res.delayDepPass) {
      right.appendChild(el('div', 'vnpt-alert', '건보료 피부양자 경고: 정상수령(연 ' + fmtMan(res.normalAnnualMan) + ')은 피부양자(2,000만↓)를 통과하지만, 5년 연기 시 연 ' + fmtMan(res.delayAnnualMan) + '으로 2,000만 컷을 넘어 가족 피부양자에서 탈락합니다!'));
    } else if (!res.normalDepPass && res.earlyDepPass) {
      right.appendChild(el('div', 'vnpt-alert is-safe', '피부양자 방어 찬스: 정상수령(연 ' + fmtMan(res.normalAnnualMan) + ')은 2,000만 컷 초과지만, 조기수령(연 ' + fmtMan(res.earlyAnnualMan) + ')을 활용하면 가족 피부양자 건보료 0원을 지킬 수 있습니다!'));
    }

    var svgBox = el('div', 'vnpt-svg-box');
    svgBox.appendChild(buildCurveSvg(res));
    right.appendChild(svgBox);

    var call = el('div', 'vnpt-callout');
    var stg = document.createElement('strong');
    stg.textContent = '100세 손익분기 공식: ';
    call.appendChild(stg);
    call.appendChild(document.createTextNode('65세 정상 기준 만 ' + (res.normalBeatsEarlyAge || 76) + '세 이상 살면 정상이 조기를 추월하고, 만 ' + (res.delayBeatsNormalAge || 83) + '세 이상 장수하면 5년 연기(+36%)가 총액 1위가 됩니다. 단, 피부양자 2,000만 컷을 함께 체크하세요.'));
    right.appendChild(call);

    var copyBtn = el('button', 'vnpt-copy-btn', '내 국민연금 손익분기 3줄 복사');
    copyBtn.type = 'button';
    copyBtn.addEventListener('click', function () {
      var txt = '[2026 국민연금 타이밍 진단] 정상 월 ' + res.normalMonthlyMan + '만 (' + res.normalAge + '세)\n'
        + '조기 ' + res.earlyMonthlyMan + '만 vs 정상 ' + res.normalMonthlyMan + '만 vs 연기 ' + res.delayMonthlyMan + '만\n'
        + '정상 역전 만 ' + res.normalBeatsEarlyAge + '세 · 연기 역전 만 ' + res.delayBeatsNormalAge + '세';
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(function () {
          copyBtn.textContent = '복사 완료!';
          setTimeout(function () { copyBtn.textContent = '내 국민연금 손익분기 3줄 복사'; }, 1800);
        });
      }
    });
    right.appendChild(copyBtn);

    grid.appendChild(left);
    grid.appendChild(right);
    rootEl.appendChild(grid);
  }

  function renderRetroTab(rootEl, st, redraw) {
    var rt = calcRetroPayback({
      months: st.retroMonths,
      monthlyContribMan: st.retroMonthlyMan,
      taxDedPct: st.retroTaxPct
    });
    var grid = el('div', 'vnpt-grid');

    var left = el('section', 'vnpt-card');
    left.appendChild(el('h2', 'vnpt-card-title', '추납 · 임의계속가입 조건 입력'));
    left.appendChild(makeSliderField('추가 납입(추납) 개월 수', st.retroMonths + '개월', 12, 119, 6, st.retroMonths, '법정 추납 최대 한도 119개월 (약 10년 미만)', function (v) { st.retroMonths = v; redraw(); }));
    left.appendChild(makeSliderField('월 납입 보험료', fmtMan(st.retroMonthlyMan) + '/월', 9, 55, 3, st.retroMonthlyMan, '총 납입 원금 ' + fmtMan(rt.grossCostMan), function (v) { st.retroMonthlyMan = v; redraw(); }));
    left.appendChild(makeSliderField('소득공제 한계세율 (근로·사업자)', st.retroTaxPct + '%', 0, 38.5, 3.3, st.retroTaxPct, '추납 보험료는 연말정산·종소세 100% 소득공제 가능', function (v) { st.retroTaxPct = v; redraw(); }));

    var right = el('section', 'vnpt-card');
    right.appendChild(el('h2', 'vnpt-card-title', '추납 원금 회수기간 & 20년 순이익'));

    var banner = el('div', 'vnpt-kpi-banner is-blue');
    banner.appendChild(el('div', 'vnpt-kpi-label', '세액절감 반영 실질 원금 회수기간'));
    banner.appendChild(el('div', 'vnpt-kpi-main is-blue', '약 ' + rt.paybackYearsNet + '년 만에 원금 회수'));
    banner.appendChild(el('div', 'vnpt-kpi-sub', '매월 연금 약 +' + rt.monthlyBoostMan + '만 원 평생 증가 · 20년 수령 시 실질 순이익 +' + fmtMan(rt.lifetime20YrNetGainMan)));
    right.appendChild(banner);

    var tWrap = el('div', 'vnpt-table-wrap');
    var tbl = el('table', 'vnpt-table');
    var tbody = document.createElement('tbody');
    [
      ['총 추납 납입액', fmtMan(rt.grossCostMan)],
      ['소득공제 예상 절세 환급액', '-' + fmtMan(rt.taxRefundMan)],
      ['실질 본인 부담 원금', fmtMan(rt.netCostMan)],
      ['월 연금 증가액 / 연간 증가액', '+' + rt.monthlyBoostMan + '만 / 연 +' + rt.annualBoostMan + '만'],
      ['세전 / 세후 원금 회수기간', rt.paybackYearsGross + '년 / ' + rt.paybackYearsNet + '년'],
      ['20년 수령 총액 (물가연동 제외)', fmtMan(rt.lifetime20YrReceiveMan)]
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

    grid.appendChild(left);
    grid.appendChild(right);
    rootEl.appendChild(grid);
  }

  function renderCheckTab(rootEl, st, redraw) {
    var card = el('section', 'vnpt-card');
    var done = 0;
    PENSION_CHECKLIST.forEach(function (it) { if (st.checkedIds[it.id]) done += 1; });
    card.appendChild(el('h2', 'vnpt-card-title', '국민연금 100% 뽑아 먹는 8대 핵심 전략 (' + done + '/' + PENSION_CHECKLIST.length + ')'));

    var list = el('div', 'vnpt-check-list');
    PENSION_CHECKLIST.forEach(function (it) {
      var checked = Boolean(st.checkedIds[it.id]);
      var row = el('label', 'vnpt-check-item' + (checked ? ' is-checked' : ''));
      var cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.className = 'vnpt-check-box';
      cb.checked = checked;
      cb.addEventListener('change', function () {
        st.checkedIds[it.id] = cb.checked;
        redraw();
      });
      row.appendChild(cb);

      var body = el('div', 'vnpt-check-body');
      body.appendChild(el('div', 'vnpt-check-title', it.title));
      body.appendChild(el('div', 'vnpt-check-tip', it.tip));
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
