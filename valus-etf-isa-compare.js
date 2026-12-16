/* VALUS LAB 2026 미국 지수·배당 ETF 국내상장(일반/ISA/연금) vs 미국 직구 10년 세후 승부 계산기 (0원 로컬 연산) */
(function (root) {
  'use strict';

  var STORAGE_KEY = 'valus_etf_isa_compare_v1';

  var ETF_CHECKLIST = [
    { id: 't1', title: '1순위 연금저축(600만)+IRP(300만) → 2순위 중개형 ISA(연 2,000만) → 3순위 미국 직구', tip: '세액공제(13.2~16.5%)와 비과세·9.9% 분리과세 한도를 먼저 채운 뒤 초과 여윳돈을 미국 직구로 보내는 순서가 정석입니다.' },
    { id: 't2', title: '국내상장 해외 ETF를 일반 계좌에서 팔면 매매차익 전액이 "배당소득(15.4%)"으로 합산!', tip: '수익이 2,000만 원을 넘기면 금융소득종합과세와 직장인 건보료(약 8%)까지 따라붙으므로 일반 계좌 장기보유는 불리합니다.' },
    { id: 't3', title: '중개형 ISA 3년 만기 후 60일 내 연금저축으로 이체 시 최대 300만 추가 세액공제', tip: '이체 금액의 10%(최대 300만 원)에 대해 연말정산 추가 세액공제(최대 49.5만 환급)를 받는 황금 콤보입니다.' },
    { id: 't4', title: '미국 직구(해외상장 ETF)는 매년 250만 원 양도차익 비과세 + 금융소득종합과세 제외!', tip: '매년 연말 수익 난 종목을 250만 원 이익선에서 분할 매도 후 재매수하면 취득가를 합법적으로 올려 미래 양도세를 줄입니다.' },
    { id: 't5', title: '미국 직구 계좌는 손익통산 가능 (A 종목 +500만 · B 종목 -250만 → 순이익 250만 = 세금 0원)', tip: '12월 말 결제일 기준(미국 T+1)으로 같은 해 확정된 손익끼리 자동 상계되니 연말 포트폴리오 리밸런싱에 활용하세요.' },
    { id: 't6', title: '2025년 외국납부세액공제 개편: ISA·연금 내 미국 배당도 미국 현지 15% 원천징수 후 입금', tip: '배당 비중이 매우 큰 고배당 ETF보다 성장·지수형 ETF를 절세 계좌에 담을 때 과세이연·저율과세 효과가 극대화됩니다.' },
    { id: 't7', title: '연금저축·IRP는 만 55세 이전 중도 해지 시 세액공제분+수익에 16.5% 기타소득세 부과', tip: '3~5년 내 주택 매수·결혼 자금으로 쓸 돈은 연금저축 대신 만기 3년 중개형 ISA(원금 중도인출 가능)에 담으세요.' },
    { id: 't8', title: '해외주식 양도소득세는 다음 해 5월 1일~31일 신고(증권사 무료 대행 서비스 활용)', tip: '연간 양도차익이 250만 원을 초과하면 5월에 반드시 신고해야 20% 무신고 가산세를 피할 수 있습니다.' }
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
   * 1) 4개 계좌(일반 국내상장 / 중개형 ISA / 연금저축·IRP / 미국 직구) N년 세후 실수령액 시뮬레이션
   */
  function calcEtfAccountBattle(opts) {
    var initMan = Math.max(0, Number(opts.initMan) || 2000);
    var monthlyMan = Math.max(0, Number(opts.monthlyMan) || 100);
    var years = Math.max(3, Math.min(25, Math.round(Number(opts.years) || 10)));
    var priceGrowthPct = Math.max(0, Math.min(14, Number(opts.priceGrowthPct) || 6.5));
    var divYieldPct = Math.max(0, Math.min(8, Number(opts.divYieldPct) || 1.5));
    var isaSeomin = Boolean(opts.isaSeomin); // 서민형 400만 vs 일반형 200만 비과세
    var pensionRatePct = Number(opts.pensionRatePct) === 13.2 ? 13.2 : 16.5;

    var totalPrincipalMan = initMan + monthlyMan * 12 * years;

    // 연도별 복리 누적 (단순 명확한 연 단위 재투자 모델)
    function simAccount(cfg) {
      var balance = initMan;
      var costBasis = initMan;
      var cumDivTax = 0;
      var cumCreditRefund = 0;
      var annualContrib = monthlyMan * 12;

      for (var y = 1; y <= years; y++) {
        balance += annualContrib;
        costBasis += annualContrib;
        // 세액공제 환급액 (연금저축+IRP 연 900만 한도)
        if (cfg.creditRate > 0) {
          var eligibleContrib = Math.min(900, annualContrib + (y === 1 ? initMan : 0));
          cumCreditRefund += eligibleContrib * cfg.creditRate;
        }
        // 운용비용 차감 후 시세 성장 + 배당 재투자
        var netPriceRate = (priceGrowthPct - cfg.feePct) / 100;
        var grossDiv = balance * (divYieldPct / 100);
        var divTax = grossDiv * cfg.annualDivTaxRate;
        cumDivTax += divTax;
        var netDiv = grossDiv - divTax;

        balance = balance * (1 + netPriceRate) + netDiv;
        // 미국 직구·일반 계좌는 이미 과세된 배당 재투자분을 취득원가에 가산해 이중과세 방지
        if (cfg.addNetDivToBasis) {
          costBasis += netDiv;
        }
      }

      var rawGain = Math.max(0, balance - costBasis);
      var exitTax = 0;
      var compWarning = false;

      if (cfg.mode === 'kr_general') {
        // 국내상장 해외ETF 일반 계좌: 매매차익 전액 배당소득 15.4% (2,000만 초과 시 종합과세 실효 가산)
        if (rawGain > 2000) {
          compWarning = true;
          exitTax = 2000 * 0.154 + (rawGain - 2000) * 0.264;
        } else {
          exitTax = rawGain * 0.154;
        }
      } else if (cfg.mode === 'isa') {
        var exempt = isaSeomin ? 400 : 200;
        var taxable = Math.max(0, rawGain - exempt);
        exitTax = taxable * 0.099;
      } else if (cfg.mode === 'pension') {
        // 만 55세 이후 연금 수령 시 연금소득세 5.5% (세액공제 받은 원금+수익 기준 단순 5.5% 반영)
        exitTax = rawGain * 0.055;
      } else if (cfg.mode === 'us_direct') {
        // 미국 직구: 환전비용 약 0.15% + 매년 250만 공제(여기서는 만기 일괄 기준 250만 공제) 후 22% 분리과세
        var fxCost = balance * 0.0015;
        var taxableUs = Math.max(0, rawGain - 250);
        exitTax = taxableUs * 0.22 + fxCost;
      }

      var netFinalMan = balance - exitTax + cumCreditRefund;
      var totalTaxPaidMan = cumDivTax + exitTax;
      var netProfitMan = netFinalMan - totalPrincipalMan;

      return {
        key: cfg.mode,
        label: cfg.label,
        grossBalanceMan: Math.round(balance),
        totalTaxPaidMan: Math.round(totalTaxPaidMan),
        creditRefundMan: Math.round(cumCreditRefund),
        netFinalMan: Math.round(netFinalMan),
        netProfitMan: Math.round(netProfitMan),
        compWarning: compWarning
      };
    }

    // 2025~2026 미국 현지 배당 원천세 15% 공통 반영 (국내상장 해외ETF 과세이연 포함)
    var krGeneral = simAccount({ mode: 'kr_general', label: '① 국내상장 일반 계좌 (15.4%·종합과세)', feePct: 0.08, annualDivTaxRate: 0.154, addNetDivToBasis: true, creditRate: 0 });
    var isa = simAccount({ mode: 'isa', label: '② 중개형 ISA (' + (isaSeomin ? '400만' : '200만') + ' 비과세 + 9.9%)', feePct: 0.08, annualDivTaxRate: 0.15, addNetDivToBasis: true, creditRate: 0 });
    var pension = simAccount({ mode: 'pension', label: '③ 연금저축 · IRP (세액공제 + 5.5%)', feePct: 0.08, annualDivTaxRate: 0.15, addNetDivToBasis: true, creditRate: pensionRatePct / 100 });
    var usDirect = simAccount({ mode: 'us_direct', label: '④ 미국 직구 (250만 공제 + 22% 분리)', feePct: 0.03, annualDivTaxRate: 0.15, addNetDivToBasis: true, creditRate: 0 });

    var ranked = [pension, isa, usDirect, krGeneral].slice().sort(function (a, b) {
      return b.netFinalMan - a.netFinalMan;
    });

    return {
      totalPrincipalMan: Math.round(totalPrincipalMan),
      years: years,
      accounts: {
        krGeneral: krGeneral,
        isa: isa,
        pension: pension,
        usDirect: usDirect
      },
      ranked: ranked,
      winner: ranked[0],
      isaVsGeneralGapMan: isa.netFinalMan - krGeneral.netFinalMan,
      pensionVsGeneralGapMan: pension.netFinalMan - krGeneral.netFinalMan,
      usVsGeneralGapMan: usDirect.netFinalMan - krGeneral.netFinalMan
    };
  }

  /**
   * 2) 매도 수익 규모별 4계좌 세금 및 종합과세 여부 비교표 생성
   */
  function calcGainTierTable(isaSeomin) {
    var exemptIsa = isaSeomin ? 400 : 200;
    var tiers = [500, 2000, 5000, 10000];
    return tiers.map(function (gain) {
      var genTax = gain <= 2000 ? Math.round(gain * 0.154) : Math.round(2000 * 0.154 + (gain - 2000) * 0.264);
      var isaTax = Math.round(Math.max(0, gain - exemptIsa) * 0.099);
      var penTax = Math.round(gain * 0.055);
      var usTax = Math.round(Math.max(0, gain - 250) * 0.22);
      return {
        gainMan: gain,
        genTaxMan: genTax,
        genCompHit: gain > 2000,
        isaTaxMan: isaTax,
        penTaxMan: penTax,
        usTaxMan: usTax
      };
    });
  }

  var engine = {
    ETF_CHECKLIST: ETF_CHECKLIST,
    fmtMan: fmtMan,
    calcEtfAccountBattle: calcEtfAccountBattle,
    calcGainTierTable: calcGainTierTable
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = engine;
  }
  if (root) {
    root.ValusEtfCompareEngine = engine;
  }

  if (typeof document === 'undefined') return;

  function loadState() {
    var defaults = {
      activeTab: 'battle',
      initMan: 2000,
      monthlyMan: 100,
      years: 10,
      priceGrowthPct: 6.5,
      divYieldPct: 1.5,
      isaSeomin: false,
      pensionRatePct: 16.5,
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

  function buildBattleSvg(res) {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 580 230');
    svg.setAttribute('class', 'veic-svg');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', '4개 계좌별 만기 세후 실수령액 비교 막대 그래프');

    var maxV = Math.max(res.winner.netFinalMan, 1000) * 1.28;
    var palette = {
      pension: '#059669',
      isa: '#1b64da',
      us_direct: '#6366f1',
      kr_general: '#94a3b8'
    };

    res.ranked.forEach(function (acc, idx) {
      var y = 22 + idx * 54;
      var lbl = document.createElementNS(ns, 'text');
      lbl.setAttribute('x', '6');
      lbl.setAttribute('y', String(y));
      lbl.setAttribute('font-size', '11.5');
      lbl.setAttribute('font-weight', '700');
      lbl.setAttribute('fill', '#333d4b');
      lbl.textContent = (idx + 1) + '위 · ' + acc.label;
      svg.appendChild(lbl);

      var barW = Math.max(10, (acc.netFinalMan / maxV) * 380);
      var rect = document.createElementNS(ns, 'rect');
      rect.setAttribute('x', '6');
      rect.setAttribute('y', String(y + 7));
      rect.setAttribute('width', String(barW.toFixed(1)));
      rect.setAttribute('height', '20');
      rect.setAttribute('rx', '6');
      rect.setAttribute('fill', palette[acc.key] || '#1b64da');
      svg.appendChild(rect);

      var valTxt = document.createElementNS(ns, 'text');
      valTxt.setAttribute('x', String((barW + 14).toFixed(1)));
      valTxt.setAttribute('y', String(y + 21));
      valTxt.setAttribute('font-size', '12');
      valTxt.setAttribute('font-weight', '800');
      valTxt.setAttribute('fill', '#191f28');
      valTxt.textContent = fmtMan(acc.netFinalMan);
      svg.appendChild(valTxt);
    });

    return svg;
  }

  function makeSliderField(label, valText, min, max, step, val, hint, onInput) {
    var wrap = el('div', 'veic-field');
    var head = el('div', 'veic-field-head');
    head.appendChild(el('span', 'veic-label', label));
    head.appendChild(el('span', 'veic-val-strong', valText));
    wrap.appendChild(head);

    var inp = document.createElement('input');
    inp.type = 'range';
    inp.className = 'veic-range';
    inp.min = String(min);
    inp.max = String(max);
    inp.step = String(step);
    inp.value = String(val);
    inp.setAttribute('aria-label', label);
    inp.addEventListener('input', function () {
      onInput(Number(inp.value));
    });
    wrap.appendChild(inp);

    if (hint) wrap.appendChild(el('div', 'veic-hint', hint));
    return wrap;
  }

  function renderApp() {
    var rootEl = document.getElementById('valusEtfCompareRoot');
    if (!rootEl) return;
    var st = loadState();

    function redraw() {
      saveState(st);
      rootEl.textContent = '';

      var hero = el('section', 'veic-hero');
      hero.appendChild(el('div', 'veic-hero-badge', '2026 ETF 4계좌 세후 승부'));
      hero.appendChild(el('h1', 'veic-hero-title', '미국 지수·배당 ETF 국내상장 vs 미국 직구 10년 승부'));
      hero.appendChild(el('p', 'veic-hero-sub', '같은 미국 지수 ETF라도 일반 계좌·중개형 ISA·연금저축/IRP·미국 직구 중 어디에 담느냐에 따라 10년 뒤 세후 실수령액이 수천만 원 벌어집니다.'));
      rootEl.appendChild(hero);

      var tabs = el('div', 'veic-tabs');
      [
        { key: 'battle', label: '1. 4개 계좌 10년 세후 승부' },
        { key: 'tiers', label: '2. 수익 구간별 세금·종합과세표' },
        { key: 'check', label: '3. ETF 절세 8대 핵심 규칙' }
      ].forEach(function (td) {
        var b = el('button', 'veic-tab' + (st.activeTab === td.key ? ' is-active' : ''), td.label);
        b.type = 'button';
        b.addEventListener('click', function () { st.activeTab = td.key; redraw(); });
        tabs.appendChild(b);
      });
      rootEl.appendChild(tabs);

      if (st.activeTab === 'battle') renderBattleTab(rootEl, st, redraw);
      else if (st.activeTab === 'tiers') renderTiersTab(rootEl, st, redraw);
      else renderCheckTab(rootEl, st, redraw);
    }

    redraw();
  }

  function renderBattleTab(rootEl, st, redraw) {
    var res = calcEtfAccountBattle(st);
    var grid = el('div', 'veic-grid');

    var left = el('section', 'veic-card');
    left.appendChild(el('h2', 'veic-card-title', '적립 투자 시나리오 입력'));

    var presets = [
      { label: '월 100만 × 10년 (지수형)', init: 2000, mon: 100, yrs: 10, pr: 6.5, dv: 1.5 },
      { label: '월 150만 × 15년 (장기)', init: 3000, mon: 150, yrs: 15, pr: 6.5, dv: 1.5 },
      { label: '초기 1억 배당형 (10년)', init: 10000, mon: 50, yrs: 10, pr: 3.5, dv: 4.0 }
    ];
    var pRow = el('div', 'veic-preset-row');
    presets.forEach(function (pr) {
      var btn = el('button', 'veic-preset-btn', pr.label);
      btn.type = 'button';
      btn.addEventListener('click', function () {
        st.initMan = pr.init;
        st.monthlyMan = pr.mon;
        st.years = pr.yrs;
        st.priceGrowthPct = pr.pr;
        st.divYieldPct = pr.dv;
        redraw();
      });
      pRow.appendChild(btn);
    });
    left.appendChild(pRow);

    left.appendChild(makeSliderField('초기 투자 원금', fmtMan(st.initMan), 0, 20000, 500, st.initMan, '시뮬레이션 시작 시점 보유 시드', function (v) { st.initMan = v; redraw(); }));
    left.appendChild(makeSliderField('매월 적립 금액', fmtMan(st.monthlyMan) + '/월', 10, 400, 10, st.monthlyMan, '연간 ' + fmtMan(st.monthlyMan * 12) + ' 적립', function (v) { st.monthlyMan = v; redraw(); }));
    left.appendChild(makeSliderField('투자 기간', st.years + '년', 3, 25, 1, st.years, '총 납입 원금 ' + fmtMan(res.totalPrincipalMan), function (v) { st.years = v; redraw(); }));
    left.appendChild(makeSliderField('가정 연 시세 상승률', st.priceGrowthPct.toFixed(1) + '%', 1, 12, 0.5, st.priceGrowthPct, '단순 시뮬레이션 가정치 (실제 수익률 변동)', function (v) { st.priceGrowthPct = v; redraw(); }));
    left.appendChild(makeSliderField('가정 연 배당(분배)률', st.divYieldPct.toFixed(1) + '%', 0, 6, 0.5, st.divYieldPct, '합산 가정 수익률 연 ' + (st.priceGrowthPct + st.divYieldPct).toFixed(1) + '%', function (v) { st.divYieldPct = v; redraw(); }));

    var fIsa = el('div', 'veic-field');
    fIsa.appendChild(el('span', 'veic-label', '중개형 ISA 비과세 유형'));
    var tIsa = el('div', 'veic-toggle-row');
    var bGen = el('button', 'veic-toggle-btn' + (!st.isaSeomin ? ' is-on' : ''), '일반형 (200만 비과세)');
    var bSeo = el('button', 'veic-toggle-btn' + (st.isaSeomin ? ' is-on' : ''), '서민형 (400만 비과세)');
    bGen.type = 'button'; bSeo.type = 'button';
    bGen.addEventListener('click', function () { st.isaSeomin = false; redraw(); });
    bSeo.addEventListener('click', function () { st.isaSeomin = true; redraw(); });
    tIsa.appendChild(bGen); tIsa.appendChild(bSeo);
    fIsa.appendChild(tIsa);
    left.appendChild(fIsa);

    var fPen = el('div', 'veic-field');
    fPen.appendChild(el('span', 'veic-label', '연금저축·IRP 세액공제율'));
    var tPen = el('div', 'veic-toggle-row');
    var bP16 = el('button', 'veic-toggle-btn' + (st.pensionRatePct === 16.5 ? ' is-on' : ''), '5,500만↓ (16.5%)');
    var bP13 = el('button', 'veic-toggle-btn' + (st.pensionRatePct === 13.2 ? ' is-on' : ''), '5,500만↑ (13.2%)');
    bP16.type = 'button'; bP13.type = 'button';
    bP16.addEventListener('click', function () { st.pensionRatePct = 16.5; redraw(); });
    bP13.addEventListener('click', function () { st.pensionRatePct = 13.2; redraw(); });
    tPen.appendChild(bP16); tPen.appendChild(bP13);
    fPen.appendChild(tPen);
    left.appendChild(fPen);

    var right = el('section', 'veic-card');
    right.appendChild(el('h2', 'veic-card-title', st.years + '년 뒤 4계좌 세후 실수령 승부 결과'));

    var banner = el('div', 'veic-kpi-banner');
    banner.appendChild(el('div', 'veic-kpi-label', '1위 승자 계좌: ' + res.winner.label));
    banner.appendChild(el('div', 'veic-kpi-main', fmtMan(res.winner.netFinalMan)));
    banner.appendChild(el('div', 'veic-kpi-sub', '총 납입 원금 ' + fmtMan(res.totalPrincipalMan) + ' · 일반 계좌 대비 연금저축 +' + fmtMan(res.pensionVsGeneralGapMan) + ' / 중개형 ISA +' + fmtMan(res.isaVsGeneralGapMan)));
    right.appendChild(banner);

    var kGrid = el('div', 'veic-kpi-grid');
    [
      { k: '연금저축·IRP (세액공제 포함)', v: fmtMan(res.accounts.pension.netFinalMan), cls: 'is-green' },
      { k: '중개형 ISA (9.9% 분리과세)', v: fmtMan(res.accounts.isa.netFinalMan), cls: 'is-blue' },
      { k: '미국 직구 (22% 분리과세)', v: fmtMan(res.accounts.usDirect.netFinalMan), cls: '' },
      { k: '국내상장 일반 (종합과세 위험)', v: fmtMan(res.accounts.krGeneral.netFinalMan), cls: 'is-red' }
    ].forEach(function (s) {
      var box = el('div', 'veic-stat-box');
      box.appendChild(el('div', 'veic-stat-k', s.k));
      box.appendChild(el('div', 'veic-stat-v ' + s.cls, s.v));
      kGrid.appendChild(box);
    });
    right.appendChild(kGrid);

    var svgBox = el('div', 'veic-svg-box');
    svgBox.appendChild(buildBattleSvg(res));
    right.appendChild(svgBox);

    var call = el('div', 'veic-callout');
    var stg = document.createElement('strong');
    stg.textContent = '실전 계좌 배치 공식: ';
    call.appendChild(stg);
    call.appendChild(document.createTextNode('연금저축·IRP(세액공제+5.5%)와 중개형 ISA(9.9% 분리)는 일반 계좌 대비 ' + st.years + '년간 각각 ' + fmtMan(res.pensionVsGeneralGapMan) + ' · ' + fmtMan(res.isaVsGeneralGapMan) + ' 더 남깁니다. 절세 한도를 모두 채운 초과 자금은 종합과세가 없는 미국 직구(연 250만 공제)로 분산하세요.'));
    right.appendChild(call);

    var copyBtn = el('button', 'veic-copy-btn', '4계좌 세후 비교 3줄 복사');
    copyBtn.type = 'button';
    copyBtn.addEventListener('click', function () {
      var txt = '[2026 ETF 4계좌 ' + st.years + '년 세후 비교] 원금 ' + fmtMan(res.totalPrincipalMan) + '\n'
        + '연금 ' + fmtMan(res.accounts.pension.netFinalMan) + ' > ISA ' + fmtMan(res.accounts.isa.netFinalMan)
        + ' vs 미국직구 ' + fmtMan(res.accounts.usDirect.netFinalMan) + ' vs 일반 ' + fmtMan(res.accounts.krGeneral.netFinalMan);
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(function () {
          copyBtn.textContent = '복사 완료!';
          setTimeout(function () { copyBtn.textContent = '4계좌 세후 비교 3줄 복사'; }, 1800);
        });
      }
    });
    right.appendChild(copyBtn);

    grid.appendChild(left);
    grid.appendChild(right);
    rootEl.appendChild(grid);
  }

  function renderTiersTab(rootEl, st) {
    var rows = calcGainTierTable(st.isaSeomin);
    var card = el('section', 'veic-card');
    card.appendChild(el('h2', 'veic-card-title', '매도 차익 구간별 4개 계좌 세금 & 2,000만 종합과세 비교표'));

    var tWrap = el('div', 'veic-table-wrap');
    var tbl = el('table', 'veic-table');
    var thead = document.createElement('thead');
    var trH = document.createElement('tr');
    ['매도 순수익', '국내 일반 (15.4%+종합)', '중개형 ISA (9.9%)', '연금저축 (5.5%)', '미국 직구 (22% 분리)'].forEach(function (h) {
      trH.appendChild(el('th', '', h));
    });
    thead.appendChild(trH);
    tbl.appendChild(thead);

    var tbody = document.createElement('tbody');
    rows.forEach(function (r) {
      var tr = document.createElement('tr');
      if (r.gainMan === 5000) tr.className = 'is-win';
      tr.appendChild(el('td', '', fmtMan(r.gainMan)));
      tr.appendChild(el('td', '', fmtMan(r.genTaxMan) + (r.genCompHit ? ' (종합과세!)' : '')));
      tr.appendChild(el('td', '', fmtMan(r.isaTaxMan)));
      tr.appendChild(el('td', '', fmtMan(r.penTaxMan)));
      tr.appendChild(el('td', '', fmtMan(r.usTaxMan) + ' (종합제외)'));
      tbody.appendChild(tr);
    });
    tbl.appendChild(tbody);
    tWrap.appendChild(tbl);
    card.appendChild(tWrap);

    var call = el('div', 'veic-callout');
    call.style.marginTop = '14px';
    var stg = document.createElement('strong');
    stg.textContent = '2,000만 원 벽의 비밀: ';
    call.appendChild(stg);
    call.appendChild(document.createTextNode('국내상장 해외 ETF를 일반 계좌에서 매도해 5,000만 원을 벌면 2,000만 초과분이 근로소득과 합산되어 종합과세+건보료까지 붙습니다. 반면 ISA는 9.9% 분리과세로 종결되고, 미국 직구는 22% 분리과세로 종합과세·건보료 합산에서 완전히 제외됩니다.'));
    card.appendChild(call);
    rootEl.appendChild(card);
  }

  function renderCheckTab(rootEl, st, redraw) {
    var card = el('section', 'veic-card');
    var done = 0;
    ETF_CHECKLIST.forEach(function (it) { if (st.checkedIds[it.id]) done += 1; });
    card.appendChild(el('h2', 'veic-card-title', 'ETF 절세 계좌 운용 8대 핵심 규칙 (' + done + '/' + ETF_CHECKLIST.length + ')'));

    var list = el('div', 'veic-check-list');
    ETF_CHECKLIST.forEach(function (it) {
      var checked = Boolean(st.checkedIds[it.id]);
      var row = el('label', 'veic-check-item' + (checked ? ' is-checked' : ''));
      var cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.className = 'veic-check-box';
      cb.checked = checked;
      cb.addEventListener('change', function () {
        st.checkedIds[it.id] = cb.checked;
        redraw();
      });
      row.appendChild(cb);

      var body = el('div', 'veic-check-body');
      body.appendChild(el('div', 'veic-check-title', it.title));
      body.appendChild(el('div', 'veic-check-tip', it.tip));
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
