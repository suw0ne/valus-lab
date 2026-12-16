/* VALUS LAB 2026 퇴직금 실수령액 · IRP 연금 30~40% 감면 & DB vs DC 수익률 계산기 (0원 로컬 연산) */
(function (root) {
  'use strict';

  var STORAGE_KEY = 'valus_severance_irp_tax_v1';

  var IRP_CHECKLIST = [
    { id: 'i1', title: '만 55세 미만 퇴직 시 퇴직금 300만 원 초과분은 IRP 계좌 의무 수령', tip: '일반 급여통장으로 받을 수 없으므로 퇴사 전 증권사·은행 IRP 계좌 사본을 회사에 제출하세요.' },
    { id: 'i2', title: 'IRP 일시 해지 대신 만 55세 이후 10년+ 연금 수령으로 세금 30~40% 감면', tip: '1~10년차는 퇴직소득세의 30%, 11년차부터는 무려 40%를 감면받습니다.' },
    { id: 'i3', title: '연간 연금수령한도 = 계좌평가액 ÷ (11 − 연금수령연차) × 120% 준수', tip: '한도를 넘어 인출하면 초과분에는 30~40% 감면이 사라지고 퇴직소득세 100%가 부과됩니다.' },
    { id: 'i4', title: '임금피크제 진입 직전에는 DB형 → DC형 전환 필수 검토', tip: 'DB형은 퇴직 직전 3개월 평균임금 기준이라 임금피크제로 월급이 줄면 퇴직금 전체가 깎입니다.' },
    { id: 'i5', title: '퇴직금 입금용 IRP와 세액공제용(연 900만) IRP 계좌 분리 개설', tip: '계좌를 분리해 두면 급전 필요 시 퇴직금 계좌만 해지해 세액공제분 16.5% 추징을 피할 수 있습니다.' },
    { id: 'i6', title: '퇴직 전 3개월 연차수당·상여금·초과근무수당 평균임금 포함 확인', tip: '연간 상여금과 미사용 연차수당의 3/12이 퇴직금 산정 평균임금에 합산됩니다.' },
    { id: 'i7', title: '증권사 IRP 비대면 개설 시 운용·자산관리 수수료 평생 0원 조건 확인', tip: '연 0.2~0.3% 수수료 차이가 15년 복리에서는 수백만 원 격차로 벌어집니다.' },
    { id: 'i8', title: 'IRP 퇴직금 원금은 연금 수령 시 사적연금 1,500만 분리과세 한도에서 제외', tip: '퇴직금 원금 자체는 건강보험료·종합소득세 합산 대상이 아니며 운용수익만 연 1,500만 기준 적용됩니다.' }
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

  /** 현행 8단계 종합소득세 산출세액 (만 원 단위 과세표준 -> 만 원 단위 산출세액) */
  function calcProgressiveTaxMan(taxBaseMan) {
    var b = Math.max(0, Number(taxBaseMan) || 0);
    if (b <= 1400) return b * 0.06;
    if (b <= 5000) return b * 0.15 - 126;
    if (b <= 8800) return b * 0.24 - 576;
    if (b <= 15000) return b * 0.35 - 1544;
    if (b <= 30000) return b * 0.38 - 1994;
    if (b <= 50000) return b * 0.40 - 2594;
    if (b <= 100000) return b * 0.42 - 3594;
    return b * 0.45 - 6594;
  }

  /**
   * 1) 2026 현행 근속연수공제 상향 기준 퇴직소득세 & IRP 연금 감면 정밀 계산기
   */
  function calcSeveranceTax(opts) {
    var years = Math.max(1, Math.min(40, Math.round(Number(opts.years) || 15)));
    var grossMan = Math.max(300, Number(opts.grossMan) || 10000);
    var irpPayoutYears = Math.max(10, Math.min(20, Math.round(Number(opts.irpPayoutYears) || 15)));
    var irpYieldPct = Math.max(0, Math.min(9.0, Number(opts.irpYieldPct) || 4.5));

    // (1) 2026 현행 근속연수공제 (만 원)
    var serviceDed = 0;
    if (years <= 5) serviceDed = 100 * years;
    else if (years <= 10) serviceDed = 500 + 200 * (years - 5);
    else if (years <= 20) serviceDed = 1500 + 250 * (years - 10);
    else serviceDed = 4000 + 300 * (years - 20);

    // (2) 환산급여
    var afterService = Math.max(0, grossMan - serviceDed);
    var convertedPay = (afterService * 12) / years;

    // (3) 환산급여공제
    var convDed = 0;
    if (convertedPay <= 800) convDed = convertedPay;
    else if (convertedPay <= 7000) convDed = 800 + (convertedPay - 800) * 0.6;
    else if (convertedPay <= 10000) convDed = 4520 + (convertedPay - 7000) * 0.55;
    else if (convertedPay <= 30000) convDed = 6170 + (convertedPay - 10000) * 0.45;
    else convDed = 15170 + (convertedPay - 30000) * 0.35;

    var taxBase = Math.max(0, convertedPay - convDed);
    var convTax = calcProgressiveTaxMan(taxBase);
    var incomeTax = (convTax * years) / 12;
    var localTax = incomeTax * 0.1;
    var lumpSumTaxMan = Math.round(incomeTax + localTax);
    var lumpSumNetMan = Math.round(grossMan - lumpSumTaxMan);
    var effectiveTaxPct = grossMan > 0 ? Number(((lumpSumTaxMan / grossMan) * 100).toFixed(2)) : 0;

    // (4) IRP 연금수령 감면율 (1~10년차 30% 감면, 11년차 이후 40% 감면, 균등 수령 가정)
    var first10Share = Math.min(10, irpPayoutYears) / irpPayoutYears;
    var after10Share = Math.max(0, irpPayoutYears - 10) / irpPayoutYears;
    var weightedDiscountRate = first10Share * 0.30 + after10Share * 0.40;

    var irpTax10YrMan = Math.round(lumpSumTaxMan * 0.70); // 10년 수령 시 30% 감면
    var irpTaxCustomMan = Math.round(lumpSumTaxMan * (1 - weightedDiscountRate));
    var taxSavedMan = Math.max(0, lumpSumTaxMan - irpTaxCustomMan);

    // (5) IRP 과세이연 운용 포함 총 세후 수령액 시뮬 (운용수익은 연금소득세 4.4% 평균 가정)
    var bal = grossMan;
    var principalPerYr = grossMan / irpPayoutYears;
    var totalNetReceived = 0;
    var totalYieldEarned = 0;
    for (var y = 1; y <= irpPayoutYears; y++) {
      var gain = bal * (irpYieldPct / 100);
      totalYieldEarned += gain;
      var yrDisc = y <= 10 ? 0.30 : 0.40;
      var yrPrincipalTax = (lumpSumTaxMan / irpPayoutYears) * (1 - yrDisc);
      var yrGainTax = gain * 0.044;
      totalNetReceived += (principalPerYr - yrPrincipalTax) + (gain - yrGainTax);
      bal = Math.max(0, bal - principalPerYr);
    }

    return {
      years: years,
      grossMan: grossMan,
      serviceDedMan: Math.round(serviceDed),
      lumpSumTaxMan: lumpSumTaxMan,
      lumpSumNetMan: lumpSumNetMan,
      effectiveTaxPct: effectiveTaxPct,
      irpPayoutYears: irpPayoutYears,
      irpTax10YrMan: irpTax10YrMan,
      irpTaxCustomMan: irpTaxCustomMan,
      taxSavedMan: taxSavedMan,
      weightedDiscountPct: Number((weightedDiscountRate * 100).toFixed(1)),
      irpTotalNetWithYieldMan: Math.round(totalNetReceived),
      irpMonthlyAvgMan: Number((totalNetReceived / (irpPayoutYears * 12)).toFixed(1)),
      irpYieldEarnedMan: Math.round(totalYieldEarned)
    };
  }

  /**
   * 2) 퇴직연금 DB형 vs DC형 5~20년 수익률 역전 시뮬레이터
   */
  function calcDbVsDc(opts) {
    var startSalaryMan = Math.max(2500, Number(opts.startSalaryMan) || 6000);
    var years = Math.max(3, Math.min(25, Math.round(Number(opts.years) || 15)));
    var wageGrowthPct = Math.max(0, Math.min(10.0, Number(opts.wageGrowthPct) || 4.0));
    var dcReturnPct = Math.max(1.0, Math.min(11.0, Number(opts.dcReturnPct) || 6.5));
    var wagePeakLast3 = Boolean(opts.wagePeakLast3); // 마지막 3년 임금피크(-25%) 가정

    var curSalary = startSalaryMan;
    var dcBalance = 0;
    var timeline = [];

    for (var y = 1; y <= years; y++) {
      var appliedSalary = curSalary;
      if (wagePeakLast3 && y > years - 3) {
        appliedSalary = curSalary * 0.75;
      }
      // DB형: (해당 연차 월급) x 연차
      var dbVal = (appliedSalary / 12) * y;
      // DC형: 매년 연간 급여의 1/12 납입 + 연 복리 운용
      dcBalance = (dcBalance + appliedSalary / 12) * (1 + dcReturnPct / 100);

      timeline.push({
        year: y,
        dbMan: Math.round(dbVal),
        dcMan: Math.round(dcBalance)
      });

      if (!(wagePeakLast3 && y >= years - 3)) {
        curSalary = curSalary * (1 + wageGrowthPct / 100);
      }
    }

    var last = timeline[timeline.length - 1];
    var diffMan = last.dcMan - last.dbMan;

    return {
      years: years,
      finalDbMan: last.dbMan,
      finalDcMan: last.dcMan,
      diffMan: diffMan,
      winner: diffMan >= 0 ? 'DC형 (확정기여) 우위' : 'DB형 (확정급여) 우위',
      timeline: timeline
    };
  }

  var engine = {
    IRP_CHECKLIST: IRP_CHECKLIST,
    fmtMan: fmtMan,
    calcSeveranceTax: calcSeveranceTax,
    calcDbVsDc: calcDbVsDc
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = engine;
  }
  if (root) {
    root.ValusSeveranceEngine = engine;
  }

  if (typeof document === 'undefined') return;

  function loadState() {
    var defaults = {
      activeTab: 'tax',
      years: 15,
      avgMonthlyMan: 650,
      grossMan: 9750,
      syncGross: true,
      irpPayoutYears: 15,
      irpYieldPct: 4.5,
      startSalaryMan: 6500,
      dbDcYears: 15,
      wageGrowthPct: 4.0,
      dcReturnPct: 6.5,
      wagePeakLast3: false,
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

  function buildTaxBarSvg(res) {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 560 155');
    svg.setAttribute('class', 'vsit-svg');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', '일시금 퇴직소득세 vs IRP 연금수령 감면 세액 비교');

    var maxV = Math.max(res.lumpSumTaxMan, 100) * 1.25;
    var rows = [
      { label: '일시금 수령 (100% 과세)', val: res.lumpSumTaxMan, color: '#ef4444' },
      { label: 'IRP ' + res.irpPayoutYears + '년 연금 (' + res.weightedDiscountPct + '% 감면)', val: res.irpTaxCustomMan, color: '#1b64da' }
    ];

    rows.forEach(function (r, i) {
      var y = 24 + i * 64;
      var lbl = document.createElementNS(ns, 'text');
      lbl.setAttribute('x', '8');
      lbl.setAttribute('y', String(y));
      lbl.setAttribute('font-size', '12');
      lbl.setAttribute('font-weight', '700');
      lbl.setAttribute('fill', '#333d4b');
      lbl.textContent = r.label;
      svg.appendChild(lbl);

      var barW = Math.max(10, (r.val / maxV) * 390);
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
      vTxt.setAttribute('fill', r.color);
      vTxt.textContent = fmtMan(r.val);
      svg.appendChild(vTxt);
    });

    return svg;
  }

  function buildDbDcSvg(sim) {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 600 215');
    svg.setAttribute('class', 'vsit-svg');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', '퇴직연금 DB형 vs DC형 누적 적립금 성장 곡선');

    var padL = 52;
    var padR = 16;
    var padT = 18;
    var padB = 34;
    var chartW = 600 - padL - padR;
    var chartH = 215 - padT - padB;

    var tl = sim.timeline;
    var maxV = Math.max(sim.finalDbMan, sim.finalDcMan, 1000) * 1.12;

    for (var g = 0; g <= 3; g++) {
      var gy = padT + (chartH / 3) * g;
      var gv = maxV * (1 - g / 3);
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
      yl.textContent = Math.round(gv).toLocaleString('ko-KR') + '만';
      svg.appendChild(yl);
    }

    function pts(getter) {
      return tl.map(function (pt, idx) {
        var x = tl.length <= 1 ? padL + chartW / 2 : padL + (chartW * idx) / (tl.length - 1);
        var y = padT + chartH - (getter(pt) / maxV) * chartH;
        return x.toFixed(1) + ',' + y.toFixed(1);
      }).join(' ');
    }

    var dbPoly = document.createElementNS(ns, 'polyline');
    dbPoly.setAttribute('fill', 'none');
    dbPoly.setAttribute('stroke', '#94a3b8');
    dbPoly.setAttribute('stroke-width', '2.5');
    dbPoly.setAttribute('stroke-dasharray', '5 4');
    dbPoly.setAttribute('points', pts(function (p) { return p.dbMan; }));
    svg.appendChild(dbPoly);

    var dcPoly = document.createElementNS(ns, 'polyline');
    dcPoly.setAttribute('fill', 'none');
    dcPoly.setAttribute('stroke', '#1b64da');
    dcPoly.setAttribute('stroke-width', '3');
    dcPoly.setAttribute('points', pts(function (p) { return p.dcMan; }));
    svg.appendChild(dcPoly);

    var step = tl.length <= 10 ? 2 : 5;
    tl.forEach(function (pt, idx) {
      if (idx === 0 || idx === tl.length - 1 || pt.year % step === 0) {
        var x = tl.length <= 1 ? padL + chartW / 2 : padL + (chartW * idx) / (tl.length - 1);
        var xl = document.createElementNS(ns, 'text');
        xl.setAttribute('x', x.toFixed(1));
        xl.setAttribute('y', padT + chartH + 18);
        xl.setAttribute('text-anchor', 'middle');
        xl.setAttribute('font-size', '10');
        xl.setAttribute('font-weight', '700');
        xl.setAttribute('fill', '#4e5968');
        xl.textContent = pt.year + '년차';
        svg.appendChild(xl);
      }
    });

    return svg;
  }

  function mountApp() {
    var container = document.getElementById('valusSeveranceIrpApp');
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
      var wrap = el('div', 'vsit-field');
      var row = el('div', 'vsit-label-row');
      row.appendChild(el('label', 'vsit-label', label));
      row.appendChild(el('span', 'vsit-val-strong', valueText));
      wrap.appendChild(row);

      var input = document.createElement('input');
      input.type = 'range';
      input.className = 'vsit-range';
      input.min = String(min);
      input.max = String(max);
      input.step = String(step);
      input.value = String(val);
      input.addEventListener('input', function (e) {
        onChange(Number(e.target.value));
      });
      wrap.appendChild(input);

      var hints = el('div', 'vsit-range-hints');
      hints.appendChild(el('span', '', minHint));
      hints.appendChild(el('span', '', maxHint));
      wrap.appendChild(hints);
      return wrap;
    }

    function render() {
      saveState(state);
      container.textContent = '';

      var shell = el('div', 'vsit-shell');

      var hero = el('section', 'vsit-hero');
      hero.appendChild(el('span', 'vsit-badge', '2026 퇴직금·IRP·DB vs DC'));
      hero.appendChild(el('h1', 'vsit-hero-title', '퇴직금 실수령액 · IRP 연금 30~40% 감면 & DB vs DC 계산기'));
      hero.appendChild(el('p', 'vsit-hero-desc', '2026 상향 근속연수공제 기준 일시금 세금과 IRP 연금수령(1~10년 30%·11년차+ 40% 감면) 절세액, 임금피크제 대비 DB vs DC 수익률 역전을 1초 만에 비교합니다.'));
      shell.appendChild(hero);

      var tabs = el('div', 'vsit-tabs');
      tabs.setAttribute('role', 'tablist');
      [
        { id: 'tax', label: '1. 퇴직금·IRP 감면 비교' },
        { id: 'dbdc', label: '2. DB vs DC 수익률 승부' },
        { id: 'check', label: '3. IRP 절세 8대 체크표' }
      ].forEach(function (t) {
        var btn = el('button', 'vsit-tab-btn' + (state.activeTab === t.id ? ' is-active' : ''), t.label);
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

      if (state.activeTab === 'tax') {
        shell.appendChild(renderTaxTab());
      } else if (state.activeTab === 'dbdc') {
        shell.appendChild(renderDbDcTab());
      } else {
        shell.appendChild(renderCheckTab());
      }

      shell.appendChild(el('footer', 'vsit-disclaimer',
        '안내: 본 계산기는 2026년 현행 소득세법 퇴직소득 근속연수공제(5년 500만·10년 1,500만·20년 4,000만) 및 IRP 연금수령 퇴직소득세 30~40% 감면 기준의 참고용 시뮬레이터입니다. 모든 입력은 브라우저 내부에만 저장되며 실제 세액은 중간정산 이력·지방소득세 원단위 절사에 따라 소폭 달라질 수 있습니다.'));

      container.appendChild(shell);
    }

    function renderTaxTab() {
      var res = calcSeveranceTax({
        years: state.years,
        grossMan: state.grossMan,
        irpPayoutYears: state.irpPayoutYears,
        irpYieldPct: state.irpYieldPct
      });
      var grid = el('div', 'vsit-grid');

      var left = el('section', 'vsit-card');
      left.appendChild(el('h2', 'vsit-card-title', '근속연수 · 퇴직금 · IRP 수령 조건'));

      var pChips = el('div', 'vsit-chip-row');
      pChips.style.marginTop = '10px';
      [
        { label: '5년 · 2,500만', y: 5, m: 500, g: 2500 },
        { label: '10년 · 6,000만', y: 10, m: 600, g: 6000 },
        { label: '15년 · 1억 원', y: 15, m: 667, g: 10000 },
        { label: '25년 · 2.5억 원', y: 25, m: 1000, g: 25000 }
      ].forEach(function (pr) {
        var b = el('button', 'vsit-chip' + (state.years === pr.y && state.grossMan === pr.g ? ' is-active' : ''), pr.label);
        b.type = 'button';
        b.addEventListener('click', function () {
          state.years = pr.y;
          state.avgMonthlyMan = pr.m;
          state.grossMan = pr.g;
          render();
        });
        pChips.appendChild(b);
      });
      left.appendChild(pChips);

      left.appendChild(createRangeField(
        '총 근속연수 (1년 미만 올림 기준)',
        state.years + '년 근속',
        1, 35, 1, state.years, '1년', '35년',
        function (v) {
          state.years = v;
          if (state.syncGross) state.grossMan = Math.round(state.avgMonthlyMan * v);
          render();
        }
      ));

      left.appendChild(createRangeField(
        '퇴직금 총액 (세전)',
        fmtMan(state.grossMan),
        500, 50000, 500, state.grossMan, '500만', '5억 원',
        function (v) {
          state.syncGross = false;
          state.grossMan = v;
          render();
        }
      ));

      left.appendChild(createRangeField(
        'IRP 연금 수령 기간 (11년차부터 40% 감면)',
        state.irpPayoutYears + '년 분할 수령',
        10, 20, 1, state.irpPayoutYears, '10년 (30%)', '20년 (35%)',
        function (v) { state.irpPayoutYears = v; render(); }
      ));

      left.appendChild(createRangeField(
        'IRP 수령 기간 중 연평균 운용 수익률',
        '연 ' + state.irpYieldPct.toFixed(1) + '%',
        0.0, 8.0, 0.5, state.irpYieldPct, '0% (예금)', '8.0%',
        function (v) { state.irpYieldPct = v; render(); }
      ));

      grid.appendChild(left);

      // 우측 결과
      var right = el('section', 'vsit-card');

      var conc = el('div', 'vsit-conclusion');
      conc.appendChild(el('div', 'vsit-conclusion-eyebrow', '퇴직소득세 · IRP 연금 1초 결론'));
      var cp = el('p', 'vsit-conclusion-text');
      cp.appendChild(document.createTextNode('근속 ' + res.years + '년 · 퇴직금 ' + fmtMan(res.grossMan) + ' 일시금 수령 시 실수령은 '));
      cp.appendChild(el('strong', '', fmtMan(res.lumpSumNetMan) + ' (세금 ' + fmtMan(res.lumpSumTaxMan) + ')'));
      cp.appendChild(document.createTextNode('입니다. IRP ' + res.irpPayoutYears + '년 연금으로 받으면 세금 '));
      cp.appendChild(el('strong', '', fmtMan(res.taxSavedMan) + ' (' + res.weightedDiscountPct + '%)'));
      cp.appendChild(document.createTextNode('을 아끼고 운용수익 포함 총 ' + fmtMan(res.irpTotalNetWithYieldMan) + '을 받습니다.'));
      conc.appendChild(cp);
      right.appendChild(conc);

      var kpis = el('div', 'vsit-kpi-grid');
      var k1 = el('div', 'vsit-kpi is-accent');
      k1.appendChild(el('div', 'vsit-kpi-label', '일시금 세후 실수령액'));
      k1.appendChild(el('div', 'vsit-kpi-num', fmtMan(res.lumpSumNetMan)));
      k1.appendChild(el('div', 'vsit-kpi-sub', '실효세율 ' + res.effectiveTaxPct + '% (세금 ' + fmtMan(res.lumpSumTaxMan) + ')'));
      kpis.appendChild(k1);

      var k2 = el('div', 'vsit-kpi is-safe');
      k2.appendChild(el('div', 'vsit-kpi-label', 'IRP 연금 절세액 (' + res.weightedDiscountPct + '%)'));
      k2.appendChild(el('div', 'vsit-kpi-num', fmtMan(res.taxSavedMan)));
      k2.appendChild(el('div', 'vsit-kpi-sub', 'IRP 납부세액 ' + fmtMan(res.irpTaxCustomMan)));
      kpis.appendChild(k2);

      var k3 = el('div', 'vsit-kpi is-safe');
      k3.appendChild(el('div', 'vsit-kpi-label', 'IRP 월평균 실수령 (' + res.irpPayoutYears + '년)'));
      k3.appendChild(el('div', 'vsit-kpi-num', '월 ' + res.irpMonthlyAvgMan + '만 원'));
      k3.appendChild(el('div', 'vsit-kpi-sub', '운용수익 +' + fmtMan(res.irpYieldEarnedMan)));
      kpis.appendChild(k3);
      right.appendChild(kpis);

      var chartBox = el('div', 'vsit-chart-box');
      chartBox.appendChild(el('div', 'vsit-chart-title', '일시금 vs IRP 연금수령 퇴직소득세 비교 (낮을수록 유리)'));
      chartBox.appendChild(buildTaxBarSvg(res));
      right.appendChild(chartBox);

      var tWrap = el('div', 'vsit-table-wrap');
      var tbl = el('table', 'vsit-table');
      var thead = el('thead');
      var hr = el('tr');
      ['수령 방식', '근속공제', '예상 세금', '총 세후 수령액'].forEach(function (h) { hr.appendChild(el('th', '', h)); });
      thead.appendChild(hr);
      tbl.appendChild(thead);

      var tbody = el('tbody');
      [
        ['일시금 수령 (100%)', fmtMan(res.serviceDedMan), fmtMan(res.lumpSumTaxMan), fmtMan(res.lumpSumNetMan), false],
        ['IRP 10년 연금 (30% 감면)', fmtMan(res.serviceDedMan), fmtMan(res.irpTax10YrMan), fmtMan(res.grossMan - res.irpTax10YrMan) + ' + 운용', false],
        ['IRP ' + res.irpPayoutYears + '년 연금 (운용포함)', fmtMan(res.serviceDedMan), fmtMan(res.irpTaxCustomMan), fmtMan(res.irpTotalNetWithYieldMan), true]
      ].forEach(function (r) {
        var tr = el('tr', r[4] ? 'is-highlight' : '');
        tr.appendChild(el('td', '', r[0]));
        tr.appendChild(el('td', '', r[1]));
        tr.appendChild(el('td', '', r[2]));
        tr.appendChild(el('td', '', r[3]));
        tbody.appendChild(tr);
      });
      tbl.appendChild(tbody);
      tWrap.appendChild(tbl);
      right.appendChild(tWrap);

      var acts = el('div', 'vsit-actions');
      var copyBtn = el('button', 'vsit-btn-primary', '퇴직금·IRP 계산 복사');
      copyBtn.type = 'button';
      copyBtn.addEventListener('click', function () {
        var txt = '[VALUS LAB 2026 퇴직금·IRP 절세 계산]\n'
          + '- 근속 ' + res.years + '년 / 세전 퇴직금 ' + fmtMan(res.grossMan) + '\n'
          + '- 일시금 실수령: ' + fmtMan(res.lumpSumNetMan) + ' (세금 ' + fmtMan(res.lumpSumTaxMan) + ', 실효 ' + res.effectiveTaxPct + '%)\n'
          + '- IRP ' + res.irpPayoutYears + '년 연금: 세금 ' + fmtMan(res.taxSavedMan) + ' 절감 · 월평균 ' + res.irpMonthlyAvgMan + '만 수령';
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(txt).then(function () {
            setToast('퇴직금·IRP 요약이 복사되었습니다.');
          }).catch(function () {
            setToast('복사 권한이 없어 수동 복사가 필요합니다.');
          });
        } else {
          setToast('이 브라우저는 자동 복사를 지원하지 않습니다.');
        }
      });
      acts.appendChild(copyBtn);

      var lRet = el('a', 'vsit-btn-ghost', '100세 은퇴 현금흐름 →');
      lRet.href = './retire-cashflow.html';
      acts.appendChild(lRet);

      if (toastMsg) acts.appendChild(el('span', 'vsit-toast', toastMsg));
      right.appendChild(acts);

      grid.appendChild(right);
      return grid;
    }

    function renderDbDcTab() {
      var sim = calcDbVsDc({
        startSalaryMan: state.startSalaryMan,
        years: state.dbDcYears,
        wageGrowthPct: state.wageGrowthPct,
        dcReturnPct: state.dcReturnPct,
        wagePeakLast3: state.wagePeakLast3
      });

      var grid = el('div', 'vsit-grid');

      var left = el('section', 'vsit-card');
      left.appendChild(el('h2', 'vsit-card-title', 'DB형(임금상승) vs DC형(직접운용) 조건'));

      left.appendChild(createRangeField(
        '현재 세전 연봉',
        fmtMan(state.startSalaryMan),
        3000, 15000, 500, state.startSalaryMan, '3,000만', '1.5억',
        function (v) { state.startSalaryMan = v; render(); }
      ));

      left.appendChild(createRangeField(
        '남은 예상 근속 기간',
        state.dbDcYears + '년',
        5, 25, 1, state.dbDcYears, '5년', '25년',
        function (v) { state.dbDcYears = v; render(); }
      ));

      left.appendChild(createRangeField(
        '예상 연평균 임금상승률 (DB형 핵심)',
        '연 ' + state.wageGrowthPct.toFixed(1) + '%',
        0.0, 9.0, 0.5, state.wageGrowthPct, '0%', '9.0%',
        function (v) { state.wageGrowthPct = v; render(); }
      ));

      left.appendChild(createRangeField(
        'DC형 예상 연평균 운용수익률',
        '연 ' + state.dcReturnPct.toFixed(1) + '%',
        1.5, 10.0, 0.5, state.dcReturnPct, '1.5%', '10.0%',
        function (v) { state.dcReturnPct = v; render(); }
      ));

      var pkRow = el('div', 'vsit-chip-row');
      [
        { v: false, l: '임금피크제 없음' },
        { v: true, l: '마지막 3년 임금피크(-25%) 반영' }
      ].forEach(function (o) {
        var b = el('button', 'vsit-chip' + (state.wagePeakLast3 === o.v ? ' is-active' : ''), o.l);
        b.type = 'button';
        b.addEventListener('click', function () { state.wagePeakLast3 = o.v; render(); });
        pkRow.appendChild(b);
      });
      left.appendChild(pkRow);

      grid.appendChild(left);

      var right = el('section', 'vsit-card');

      var conc = el('div', 'vsit-conclusion');
      conc.appendChild(el('div', 'vsit-conclusion-eyebrow', sim.years + '년 뒤 DB vs DC 승부: ' + sim.winner));
      var cp = el('p', 'vsit-conclusion-text');
      cp.appendChild(document.createTextNode('임금상승률 연 ' + state.wageGrowthPct.toFixed(1) + '% vs DC 운용수익률 연 ' + state.dcReturnPct.toFixed(1) + '% 조건에서 '));
      cp.appendChild(el('strong', '', sim.diffMan >= 0 ? ('DC형이 ' + fmtMan(sim.diffMan) + ' 더 유리') : ('DB형이 ' + fmtMan(Math.abs(sim.diffMan)) + ' 더 유리')));
      cp.appendChild(document.createTextNode('합니다.'));
      conc.appendChild(cp);
      right.appendChild(conc);

      var kpis = el('div', 'vsit-kpi-grid');
      var k1 = el('div', 'vsit-kpi');
      k1.appendChild(el('div', 'vsit-kpi-label', 'DB형 예상 퇴직금'));
      k1.appendChild(el('div', 'vsit-kpi-num', fmtMan(sim.finalDbMan)));
      k1.appendChild(el('div', 'vsit-kpi-sub', state.wagePeakLast3 ? '임금피크 -25% 타격 반영' : '임금상승 ' + state.wageGrowthPct + '%'));
      kpis.appendChild(k1);

      var k2 = el('div', 'vsit-kpi is-accent');
      k2.appendChild(el('div', 'vsit-kpi-label', 'DC형 예상 적립금'));
      k2.appendChild(el('div', 'vsit-kpi-num', fmtMan(sim.finalDcMan)));
      k2.appendChild(el('div', 'vsit-kpi-sub', '연 ' + state.dcReturnPct + '% 직접 운용'));
      kpis.appendChild(k2);

      var k3 = el('div', 'vsit-kpi is-safe');
      k3.appendChild(el('div', 'vsit-kpi-label', 'DB·DC 격차'));
      k3.appendChild(el('div', 'vsit-kpi-num', (sim.diffMan >= 0 ? '+' : '-') + fmtMan(Math.abs(sim.diffMan))));
      k3.appendChild(el('div', 'vsit-kpi-sub', sim.winner));
      kpis.appendChild(k3);
      right.appendChild(kpis);

      var chartBox = el('div', 'vsit-chart-box');
      var ch = el('div', 'vsit-chart-head');
      ch.appendChild(el('span', 'vsit-chart-title', '연차별 DB형 vs DC형 퇴직금 성장 곡선'));
      var leg = el('span', 'vsit-legend');
      [
        { c: '#1b64da', t: 'DC형 (직접운용)' },
        { c: '#94a3b8', t: 'DB형 (임금연동)' }
      ].forEach(function (l) {
        var sp = el('span', '');
        var dt = el('span', 'vsit-dot');
        dt.style.background = l.c;
        sp.appendChild(dt);
        sp.appendChild(document.createTextNode(l.t));
        leg.appendChild(sp);
      });
      ch.appendChild(leg);
      chartBox.appendChild(ch);
      chartBox.appendChild(buildDbDcSvg(sim));
      right.appendChild(chartBox);

      var tip = el('div', 'vsit-alert ' + (state.wagePeakLast3 ? 'is-warn' : 'is-safe'));
      tip.textContent = '핵심 공식: 내 DC 운용수익률이 회사 연봉상승률보다 높거나, 임금피크제 진입을 앞두고 있다면 DB형에서 DC형으로 전환하는 편이 압도적으로 유리합니다. 반대로 대기업 초봉 상승기(연 6~8%)에는 DB형 유지가 안전합니다.';
      right.appendChild(tip);

      grid.appendChild(right);
      return grid;
    }

    function renderCheckTab() {
      var card = el('section', 'vsit-card');
      var done = 0;
      IRP_CHECKLIST.forEach(function (c) { if (state.checkedIds[c.id]) done += 1; });

      var head = el('div', 'vsit-card-head');
      head.appendChild(el('h2', 'vsit-card-title', '퇴직금 · IRP 100% 절세 수령 8대 체크리스트 (' + done + '/' + IRP_CHECKLIST.length + ')'));
      var rst = el('button', 'vsit-btn-ghost', '초기화');
      rst.type = 'button';
      rst.style.padding = '5px 10px';
      rst.style.fontSize = '0.76rem';
      rst.addEventListener('click', function () {
        state.checkedIds = {};
        setToast('체크리스트를 초기화했습니다.');
      });
      head.appendChild(rst);
      card.appendChild(head);

      IRP_CHECKLIST.forEach(function (c) {
        var isDone = Boolean(state.checkedIds[c.id]);
        var row = el('label', 'vsit-check-item' + (isDone ? ' is-done' : ''));
        var cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.checked = isDone;
        cb.addEventListener('change', function (e) {
          state.checkedIds[c.id] = e.target.checked;
          render();
        });
        row.appendChild(cb);
        var box = el('div', '');
        box.appendChild(el('div', 'vsit-check-title', c.title));
        box.appendChild(el('div', 'vsit-check-tip', c.tip));
        row.appendChild(box);
        card.appendChild(row);
      });

      if (toastMsg) card.appendChild(el('div', 'vsit-toast', toastMsg));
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
