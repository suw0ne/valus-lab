/**
 * VALUS LAB v82.0 — 테마별 주목 종목·ETF 탐색 & 시나리오별 예상 수익·평가금액 시뮬레이터
 * - 0원 · 100% 브라우저 로컬 연산 · market_quotes.json 실시간 시세 자동 연동
 * - 법무 준수: 특정 종목 매수·매도 권유 및 수익 보장 표현 0% (가정 시나리오 비교 참고 도구)
 */
(function () {
  'use strict';

  if (window.ValusStockSimulator) return;

  var STORAGE_KEY = 'valus_vss_state_v1';

  var ITEMS = [
    // 국내 대표 · 배당
    { id: 'kr_005930', group: 'kr', market: 'KR', name: '삼성전자', ticker: '005930', tag: '반도체 대장', defaultPrice: 175900, divPct: 2.1, baseCagr: 8.0, note: '메모리·파운드리 대표 대형주 · 분기 배당' },
    { id: 'kr_000660', group: 'kr', market: 'KR', name: 'SK하이닉스', ticker: '000660', tag: 'AI HBM', defaultPrice: 1165000, divPct: 0.8, baseCagr: 11.0, note: 'AI 서버용 HBM 핵심 공급 · 변동성 높음' },
    { id: 'kr_105560', group: 'kr', market: 'KR', name: 'KB금융', ticker: '105560', tag: '금융 고배당', defaultPrice: 143400, divPct: 3.8, baseCagr: 7.5, note: '분기 균등배당·주주환원 중심 대형 금융주' },
    { id: 'kr_069500', group: 'kr', market: 'KR', name: 'KODEX 200', ticker: '069500', tag: '코스피 지수', defaultPrice: 78885, divPct: 2.0, baseCagr: 7.0, note: '코스피 200개 대표 기업 1주 분산 ETF' },
    // 미국 지수 · AI 성장
    { id: 'us_voo', group: 'us', market: 'US', name: 'S&P 500 (VOO)', ticker: 'VOO', tag: '미국 500대', defaultPrice: 648.43, divPct: 1.3, baseCagr: 9.0, note: '미국 대표 500개 기업 초저보수 분산 ETF' },
    { id: 'us_qqq', group: 'us', market: 'US', name: '나스닥100 (QQQ)', ticker: 'QQQ', tag: '빅테크 100', defaultPrice: 640.57, divPct: 0.6, baseCagr: 11.5, note: '미국 대형 기술주 100개 집중 지수 ETF' },
    { id: 'us_nvda', group: 'us', market: 'US', name: '엔비디아', ticker: 'NVDA', tag: 'AI 인프라', defaultPrice: 127.53, divPct: 0.03, baseCagr: 14.0, note: '글로벌 AI GPU 선도 · 고변동성 성장주' },
    { id: 'us_msft', group: 'us', market: 'US', name: '마이크로소프트', ticker: 'MSFT', tag: '클라우드 AI', defaultPrice: 439.91, divPct: 0.8, baseCagr: 11.0, note: '클라우드·기업 소프트웨어·AI 결합 대형주' },
    // 배당 · 채권 · 파킹
    { id: 'us_schd', group: 'div', market: 'US', name: '배당성장 (SCHD)', ticker: 'SCHD', tag: '배당성장', defaultPrice: 34.02, divPct: 3.6, baseCagr: 7.5, note: '10년+ 연속 배당 미국 우량주 100종목 분산' },
    { id: 'us_jepi', group: 'div', market: 'US', name: '월배당 (JEPI)', ticker: 'JEPI', tag: '월분배 현금', defaultPrice: 55.23, divPct: 7.4, baseCagr: 6.5, note: '매월 분배금 수령형 커버드콜 인컴 ETF' },
    { id: 'bd_sgov', group: 'div', market: 'US', name: '미 초단기채 (SGOV)', ticker: 'SGOV', tag: '달러 파킹', defaultPrice: 100.55, divPct: 4.3, baseCagr: 4.3, note: '만기 3개월 이내 미 국채 월이자 파킹' },
    { id: 'bd_tlt', group: 'div', market: 'US', name: '미 장기채 (TLT)', ticker: 'TLT', tag: '금리 헤지', defaultPrice: 81.78, divPct: 4.2, baseCagr: 5.5, note: '20년+ 미 장기국채 · 금리 하락기 가격 탄력' },
    // 분산 포트폴리오 프리셋
    { id: 'pf_balanced', group: 'pf', market: 'MIX', name: '글로벌 균형 조합', ticker: 'VOO50·QQQ25·K200', tag: '분산 모델', defaultPrice: 0, divPct: 1.4, baseCagr: 9.2, note: '미국 지수 75% + 코스피 25% 장기 적립 참고 모델' },
    { id: 'pf_income', group: 'pf', market: 'MIX', name: '안정 배당·이자 조합', ticker: 'SCHD40·SGOV30·KB30', tag: '현금흐름', defaultPrice: 0, divPct: 3.9, baseCagr: 6.5, note: '배당성장 + 달러 단기채 + 국내 금융 균형 모델' },
    { id: 'pf_growth', group: 'pf', market: 'MIX', name: 'AI 핵심 성장 조합', ticker: 'NVDA35·MSFT35·SK30', tag: '고변동성', defaultPrice: 0, divPct: 0.5, baseCagr: 12.2, note: '한·미 AI 반도체·클라우드 집중 · 변동성 주의 모델' },
    { id: 'pf_isa', group: 'pf', market: 'KR', name: 'ISA 절세 적립 조합', ticker: 'S&P500·K200·KB', tag: '세제혜택', defaultPrice: 0, divPct: 2.3, baseCagr: 8.2, note: '국내 상장 해외ETF + 국내 배당주 ISA 비과세 모델' }
  ];

  var state = {
    group: 'us',
    selectedId: 'us_voo',
    initialMan: 1000,
    monthlyMan: 50,
    years: 5,
    annualReturnPct: 9.0,
    accountType: 'general', // 'general' | 'isa'
    reinvestDiv: true,
    fxUsdKrw: 1325.5,
    quotes: {},
    customItem: null
  };

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"'`]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' }[c];
    });
  }

  function fmtMan(man) {
    var n = Math.round(Number(man) || 0);
    var sign = n < 0 ? '-' : '';
    var a = Math.abs(n);
    if (a >= 10000) {
      var uk = Math.floor(a / 10000);
      var rem = a % 10000;
      return sign + uk.toLocaleString('ko-KR') + '억' + (rem > 0 ? ' ' + rem.toLocaleString('ko-KR') + '만' : '');
    }
    return sign + a.toLocaleString('ko-KR') + '만';
  }

  function loadSaved() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      var saved = JSON.parse(raw);
      if (saved && typeof saved === 'object') {
        if (saved.group) state.group = saved.group;
        if (saved.selectedId) state.selectedId = saved.selectedId;
        if (isFinite(Number(saved.initialMan))) state.initialMan = Math.max(0, Number(saved.initialMan));
        if (isFinite(Number(saved.monthlyMan))) state.monthlyMan = Math.max(0, Number(saved.monthlyMan));
        if (isFinite(Number(saved.years))) state.years = Math.min(30, Math.max(1, Number(saved.years)));
        if (isFinite(Number(saved.annualReturnPct))) state.annualReturnPct = Math.min(25, Math.max(-10, Number(saved.annualReturnPct)));
        if (saved.accountType === 'isa' || saved.accountType === 'general') state.accountType = saved.accountType;
        if (typeof saved.reinvestDiv === 'boolean') state.reinvestDiv = saved.reinvestDiv;
      }
    } catch (e) {}
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        group: state.group,
        selectedId: state.selectedId,
        initialMan: state.initialMan,
        monthlyMan: state.monthlyMan,
        years: state.years,
        annualReturnPct: state.annualReturnPct,
        accountType: state.accountType,
        reinvestDiv: state.reinvestDiv
      }));
    } catch (e) {}
  }

  function getSelectedItem() {
    if (state.customItem && state.selectedId === state.customItem.id) return state.customItem;
    return ITEMS.find(function (x) { return x.id === state.selectedId; }) || ITEMS[4];
  }

  function getLiveQuote(item) {
    if (state.customItem && item && item.id === state.customItem.id) {
      return { price: Number(item.defaultPrice) || 0, chg: item.chgPct != null ? Number(item.chgPct) : null };
    }
    var q = state.quotes && state.quotes[item.id] ? state.quotes[item.id] : null;
    var price = q && q.price != null ? Number(q.price) : item.defaultPrice;
    var chg = q && q.chg_pct != null ? Number(q.chg_pct) : null;
    return { price: price, chg: chg };
  }

  function simulateScenario(item, annualPct) {
    var initMan = Math.max(0, Number(state.initialMan) || 0);
    var monthlyMan = Math.max(0, Number(state.monthlyMan) || 0);
    var yrs = Math.max(1, Math.min(30, Number(state.years) || 5));
    var divRate = (item.divPct || 0) / 100;
    var divTaxRate = state.accountType === 'isa' ? 0.0 : 0.154;
    var netDivRate = divRate * (1 - divTaxRate);

    // 총 수익률에서 가격 성장률과 배당률을 분리 (재투자 미체크 시 배당은 현금 누적)
    var totalRate = annualPct / 100;
    var priceGrowthRate = totalRate - divRate;
    var rMonthlyComp = state.reinvestDiv ? ((priceGrowthRate + netDivRate) / 12) : (priceGrowthRate / 12);

    var balance = initMan;
    var totalContrib = initMan;
    var cumCashDiv = 0;
    var series = [{ year: 0, contrib: initMan, value: initMan }];

    for (var y = 1; y <= yrs; y++) {
      for (var m = 0; m < 12; m++) {
        if (!state.reinvestDiv) {
          cumCashDiv += balance * (netDivRate / 12);
        }
        balance = balance * (1 + rMonthlyComp) + monthlyMan;
        if (balance < 0) balance = 0;
        totalContrib += monthlyMan;
      }
      series.push({
        year: y,
        contrib: Math.round(totalContrib),
        value: Math.round(balance + cumCashDiv)
      });
    }

    var grossFinal = balance + cumCashDiv;
    var grossGain = grossFinal - totalContrib;

    // 해외주식 일반계좌 양도소득세(연 250만원 공제 후 22%) 참고 차감
    var capTax = 0;
    if (state.accountType === 'general' && item.market === 'US' && grossGain > 250) {
      capTax = (grossGain - 250) * 0.22;
    } else if (state.accountType === 'general' && item.market === 'MIX' && grossGain > 250) {
      capTax = (grossGain - 250) * 0.11; // 국내/해외 혼합 참고 추정
    }

    var netFinal = Math.max(0, grossFinal - capTax);
    var netGain = netFinal - totalContrib;
    var netRoiPct = totalContrib > 0 ? (netGain / totalContrib) * 100 : 0;
    var initMonthlyDivMan = (initMan * netDivRate) / 12;
    var endMonthlyDivMan = (balance * netDivRate) / 12;

    return {
      totalContrib: Math.round(totalContrib),
      netFinal: Math.round(netFinal),
      netGain: Math.round(netGain),
      capTax: Math.round(capTax),
      netRoiPct: netRoiPct,
      initMonthlyDivMan: initMonthlyDivMan,
      endMonthlyDivMan: endMonthlyDivMan,
      series: series
    };
  }

  function buildSvgChart(lowRes, midRes, highRes) {
    var W = 520, H = 172, PL = 46, PR = 14, PT = 14, PB = 24;
    var maxVal = 100;
    [lowRes, midRes, highRes].forEach(function (r) {
      r.series.forEach(function (pt) {
        if (pt.value > maxVal) maxVal = pt.value;
        if (pt.contrib > maxVal) maxVal = pt.contrib;
      });
    });
    maxVal = maxVal * 1.08;
    var n = midRes.series.length - 1;
    function xOf(i) { return PL + (n > 0 ? (i / n) * (W - PL - PR) : 0); }
    function yOf(v) { return H - PB - (v / maxVal) * (H - PT - PB); }
    function pathOf(arr, key) {
      return arr.map(function (pt, i) {
        return (i === 0 ? 'M' : 'L') + xOf(i).toFixed(1) + ',' + yOf(pt[key]).toFixed(1);
      }).join(' ');
    }

    var gridLines = [0, 0.5, 1].map(function (ratio) {
      var val = maxVal * ratio;
      var y = yOf(val).toFixed(1);
      return '<line x1="' + PL + '" y1="' + y + '" x2="' + (W - PR) + '" y2="' + y + '" stroke="#eef0f3" stroke-width="1"/>' +
        '<text x="' + (PL - 6) + '" y="' + (Number(y) + 3) + '" text-anchor="end" font-size="10" fill="#8b95a1">' + esc(fmtMan(val)) + '</text>';
    }).join('');

    var xLabels = [0, Math.floor(n / 2), n].filter(function (v, idx, a) { return a.indexOf(v) === idx; }).map(function (yr) {
      return '<text x="' + xOf(yr).toFixed(1) + '" y="' + (H - 6) + '" text-anchor="middle" font-size="10" fill="#8b95a1">' + yr + '년</text>';
    }).join('');

    return (
      '<svg viewBox="0 0 ' + W + ' ' + H + '" style="width:100%;height:auto;display:block;" role="img" aria-label="시나리오별 예상 평가금액 추이 차트">' +
        gridLines + xLabels +
        '<path d="' + pathOf(midRes.series, 'contrib') + '" fill="none" stroke="#94a3b8" stroke-width="1.6" stroke-dasharray="4 4" />' +
        '<path d="' + pathOf(lowRes.series, 'value') + '" fill="none" stroke="#64748b" stroke-width="2" />' +
        '<path d="' + pathOf(highRes.series, 'value') + '" fill="none" stroke="#10b981" stroke-width="2" />' +
        '<path d="' + pathOf(midRes.series, 'value') + '" fill="none" stroke="#3182f6" stroke-width="2.8" />' +
      '</svg>'
    );
  }

  function render(mountEl) {
    if (!mountEl) return;
    var item = getSelectedItem();
    var q = getLiveQuote(item);

    var lowRate = Math.max(-10, Number((state.annualReturnPct - 4).toFixed(1)));
    var midRate = Number(state.annualReturnPct.toFixed(1));
    var highRate = Math.min(25, Number((state.annualReturnPct + 4).toFixed(1)));

    var lowRes = simulateScenario(item, lowRate);
    var midRes = simulateScenario(item, midRate);
    var highRes = simulateScenario(item, highRate);
    var bankRes = simulateScenario({ market: 'KR', divPct: 0 }, 2.54); // 은행 예·적금 연 3.0% 세후(15.4%) 단순 비교
    var diffVsBank = Math.round(midRes.netFinal - bankRes.netFinal);

    // 현재 시세 기준 초기 매입 가능 주식 수
    var sharesTxt = '분산 포트폴리오 모델';
    if (q.price > 0) {
      var unitKrw = item.market === 'US' ? (q.price * state.fxUsdKrw) : q.price;
      var qty = unitKrw > 0 ? ((state.initialMan * 10000) / unitKrw) : 0;
      sharesTxt = '초기 약 ' + qty.toLocaleString('ko-KR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '주 (현재가 기준)';
    }

    var groupTabs = [
      ['us', '🇺🇸 미국 지수·AI'],
      ['kr', '🇰🇷 한국 대형·배당'],
      ['div', '💰 월배당·채권'],
      ['pf', '✨ 분산 조합 프리셋']
    ];
    var visibleItems = ITEMS.filter(function (x) { return x.group === state.group; });

    mountEl.innerHTML =
      '<section class="vss-wrap" aria-label="테마별 주목 종목·ETF 탐색 및 예상 수익 시뮬레이터">' +
        '<div class="vss-head">' +
          '<div>' +
            '<span class="vss-kicker">실시간 시세 연동 · 시나리오 시뮬레이터</span>' +
            '<h3 class="vss-title">주목 종목·ETF 탐색 &amp; 예상 수익·평가금액 계산</h3>' +
            '<p class="vss-sub">테마별 대표 종목·ETF를 고르고 투자금·적립금·기간을 입력하면 3단계 시나리오별 예상 평가금액과 세후 수익·월배당을 바로 산출합니다.</p>' +
          '</div>' +
        '</div>' +

        '<div class="vss-tabs" role="tablist" aria-label="테마 선택">' +
          groupTabs.map(function (t) {
            return '<button type="button" class="vss-tab' + (state.group === t[0] ? ' is-on' : '') + '" data-vss-grp="' + t[0] + '">' + t[1] + '</button>';
          }).join('') +
        '</div>' +

        '<div class="vss-cards">' +
          visibleItems.map(function (it) {
            var lq = getLiveQuote(it);
            var priceStr = it.market === 'MIX'
              ? ('기준 연 ' + it.baseCagr.toFixed(1) + '%')
              : (it.market === 'US'
                  ? ('$' + lq.price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }))
                  : (Math.round(lq.price).toLocaleString('ko-KR') + '원'));
            var chgStr = lq.chg != null ? ((lq.chg >= 0 ? '+' : '') + lq.chg.toFixed(2) + '%') : ('연 ' + it.baseCagr.toFixed(1) + '% 가정');
            var chgCls = lq.chg != null ? (lq.chg >= 0 ? 'up' : 'dn') : '';
            return (
              '<button type="button" class="vss-card' + (it.id === state.selectedId ? ' is-selected' : '') + '" data-vss-id="' + esc(it.id) + '">' +
                '<div class="vss-card-top"><span class="vss-card-name">' + esc(it.name) + '</span><span class="vss-card-tag">' + esc(it.tag) + '</span></div>' +
                '<div class="vss-card-price-row"><span class="vss-card-price">' + esc(priceStr) + '</span><span class="vss-card-chg ' + chgCls + '">' + esc(chgStr) + '</span></div>' +
                '<div class="vss-card-div">참고 배당률 연 ' + it.divPct.toFixed(1) + '%</div>' +
                '<div class="vss-card-meta">' + esc(it.note) + '</div>' +
              '</button>'
            );
          }).join('') +
        '</div>' +

        '<div class="vss-sim-layout">' +
          '<div class="vss-controls">' +
            '<div class="vss-field">' +
              '<div class="vss-field-head"><span>초기 투자금</span><span class="vss-field-val">' + esc(fmtMan(state.initialMan)) + '원</span></div>' +
              '<div class="vss-input-row"><input type="number" id="vss-init-inp" class="vss-num-inp" min="0" step="100" value="' + state.initialMan + '" /><span class="vss-unit">만원</span></div>' +
              '<div class="vss-chips">' +
                [100, 500, 1000, 3000, 5000, 10000].map(function (v) {
                  return '<button type="button" class="vss-chip' + (state.initialMan === v ? ' is-on' : '') + '" data-vss-init="' + v + '">' + esc(fmtMan(v)) + '</button>';
                }).join('') +
              '</div>' +
            '</div>' +

            '<div class="vss-field">' +
              '<div class="vss-field-head"><span>월 추가 적립금</span><span class="vss-field-val">' + esc(fmtMan(state.monthlyMan)) + '원/월</span></div>' +
              '<div class="vss-input-row"><input type="number" id="vss-mon-inp" class="vss-num-inp" min="0" step="10" value="' + state.monthlyMan + '" /><span class="vss-unit">만원</span></div>' +
              '<div class="vss-chips">' +
                [0, 30, 50, 100, 200].map(function (v) {
                  return '<button type="button" class="vss-chip' + (state.monthlyMan === v ? ' is-on' : '') + '" data-vss-mon="' + v + '">' + (v === 0 ? '적립 없음' : (v + '만')) + '</button>';
                }).join('') +
              '</div>' +
            '</div>' +

            '<div class="vss-field">' +
              '<div class="vss-field-head"><span>투자 기간</span><span class="vss-field-val">' + state.years + '년</span></div>' +
              '<div class="vss-chips">' +
                [1, 3, 5, 10, 15].map(function (y) {
                  return '<button type="button" class="vss-chip' + (state.years === y ? ' is-on' : '') + '" data-vss-yr="' + y + '">' + y + '년</button>';
                }).join('') +
              '</div>' +
            '</div>' +

            '<div class="vss-field">' +
              '<div class="vss-field-head"><span>1년에 얼마나 오를지 가정 (배당 포함)</span><span class="vss-field-val">' + (midRate >= 0 ? '+' : '') + midRate.toFixed(1) + '% /년</span></div>' +
              '<input type="range" id="vss-rate-rng" class="vss-range" min="-5" max="20" step="0.5" value="' + midRate + '" />' +
            '</div>' +

            '<div class="vss-toggle-row">' +
              '<div class="vss-chips">' +
                '<button type="button" class="vss-chip' + (state.accountType === 'general' ? ' is-on' : '') + '" data-vss-acc="general">일반 계좌</button>' +
                '<button type="button" class="vss-chip' + (state.accountType === 'isa' ? ' is-on' : '') + '" data-vss-acc="isa">ISA·연금 절세</button>' +
              '</div>' +
              '<label class="vss-check-lbl"><input type="checkbox" id="vss-reinv" ' + (state.reinvestDiv ? 'checked' : '') + ' /> 배당 재투자</label>' +
            '</div>' +
          '</div>' +

          '<div class="vss-results">' +
            '<div class="vss-selected-banner">' +
              '<span>선택: <strong>' + esc(item.name) + '</strong> (' + esc(item.ticker) + ')</span>' +
              '<span style="color:#4e5968;font-weight:700;">' + esc(sharesTxt) + '</span>' +
            '</div>' +

            '<div class="vss-kpis">' +
              '<div class="vss-kpi primary">' +
                '<div class="vss-kpi-lbl">' + state.years + '년 후 예상 평가금액 (중립 · 세후)</div>' +
                '<div class="vss-kpi-val blue">' + esc(fmtMan(midRes.netFinal)) + '원</div>' +
                '<div class="vss-kpi-sub">총 투입 원금 ' + esc(fmtMan(midRes.totalContrib)) + '원' + (midRes.capTax > 0 ? ' · 양도세 약 ' + esc(fmtMan(midRes.capTax)) + ' 반영' : '') + '</div>' +
              '</div>' +
              '<div class="vss-kpi">' +
                '<div class="vss-kpi-lbl">세금 빼고 실제 버는 돈 (수익률)</div>' +
                '<div class="vss-kpi-val ' + (midRes.netGain >= 0 ? 'red' : 'blue') + '">' + (midRes.netGain >= 0 ? '+' : '') + esc(fmtMan(midRes.netGain)) + '원 (' + (midRes.netRoiPct >= 0 ? '+' : '') + midRes.netRoiPct.toFixed(1) + '%)</div>' +
                '<div class="vss-kpi-sub">가정 연 ' + midRate.toFixed(1) + '% · ' + (state.accountType === 'isa' ? '절세 계좌 기준' : '일반 과세 기준') + '</div>' +
              '</div>' +
              '<div class="vss-kpi">' +
                '<div class="vss-kpi-lbl">예상 월 배당·이자 (세후 참고)</div>' +
                '<div class="vss-kpi-val green">월 ' + Math.round(midRes.endMonthlyDivMan * 10) / 10 + '만 원</div>' +
                '<div class="vss-kpi-sub">첫해 월 ' + Math.round(midRes.initMonthlyDivMan * 10) / 10 + '만 원 · 참고 배당률 ' + item.divPct.toFixed(1) + '%</div>' +
              '</div>' +
              '<div class="vss-kpi">' +
                '<div class="vss-kpi-lbl">연간 배당·이자 수령액 (만기 시)</div>' +
                '<div class="vss-kpi-val">' + esc(fmtMan(midRes.endMonthlyDivMan * 12)) + '원 /년</div>' +
                '<div class="vss-kpi-sub">' + (state.reinvestDiv ? '배당 복리 재투자 적용' : '배당 현금 수령 적용') + '</div>' +
              '</div>' +
            '</div>' +

            '<div class="vss-bank-cmp" style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;padding:10px 13px;border-radius:12px;background:#ecfdf5;border:1px solid #a7f3d0;font-size:0.79rem;font-weight:800;color:#065f46;margin-bottom:10px;">' +
              '<span>🏦 같은 돈을 은행 예·적금(연 3% 세후)에 넣으면 <strong>' + esc(fmtMan(bankRes.netFinal)) + '원</strong> → 이 시나리오와 <strong>' + (diffVsBank >= 0 ? '+' : '') + esc(fmtMan(diffVsBank)) + '원</strong> 차이</span>' +
              '<a href="./tax-shield-sim.html" style="text-decoration:none;color:#047857;background:#ffffff;border:1px solid #a7f3d0;padding:4px 9px;border-radius:8px;font-size:0.74rem;white-space:nowrap;">💰 ISA·연금 절세 비교 →</a>' +
            '</div>' +

            '<div class="vss-scenarios">' +
              '<div class="vss-sc-card">' +
                '<div class="vss-sc-title">보수적 (연 ' + (lowRate >= 0 ? '+' : '') + lowRate.toFixed(1) + '%)</div>' +
                '<div class="vss-sc-val">' + esc(fmtMan(lowRes.netFinal)) + '원</div>' +
                '<div class="vss-sc-sub">' + (lowRes.netGain >= 0 ? '+' : '') + esc(fmtMan(lowRes.netGain)) + '원 (' + (lowRes.netRoiPct >= 0 ? '+' : '') + lowRes.netRoiPct.toFixed(1) + '%)</div>' +
              '</div>' +
              '<div class="vss-sc-card mid">' +
                '<div class="vss-sc-title">중립 기준 (연 ' + (midRate >= 0 ? '+' : '') + midRate.toFixed(1) + '%)</div>' +
                '<div class="vss-sc-val">' + esc(fmtMan(midRes.netFinal)) + '원</div>' +
                '<div class="vss-sc-sub">' + (midRes.netGain >= 0 ? '+' : '') + esc(fmtMan(midRes.netGain)) + '원 (' + (midRes.netRoiPct >= 0 ? '+' : '') + midRes.netRoiPct.toFixed(1) + '%)</div>' +
              '</div>' +
              '<div class="vss-sc-card">' +
                '<div class="vss-sc-title">낙관적 (연 ' + (highRate >= 0 ? '+' : '') + highRate.toFixed(1) + '%)</div>' +
                '<div class="vss-sc-val">' + esc(fmtMan(highRes.netFinal)) + '원</div>' +
                '<div class="vss-sc-sub">' + (highRes.netGain >= 0 ? '+' : '') + esc(fmtMan(highRes.netGain)) + '원 (' + (highRes.netRoiPct >= 0 ? '+' : '') + highRes.netRoiPct.toFixed(1) + '%)</div>' +
              '</div>' +
            '</div>' +

            '<div class="vss-chart-box">' +
              '<div class="vss-chart-head">' +
                '<span>연도별 예상 자산 성장 곡선</span>' +
                '<span class="vss-legend"><span>--- 원금</span><span style="color:#64748b;">— 보수</span><span style="color:#3182f6;">— 중립</span><span style="color:#10b981;">— 낙관</span></span>' +
              '</div>' +
              buildSvgChart(lowRes, midRes, highRes) +
            '</div>' +
          '</div>' +
        '</div>' +

        '<div class="vss-foot">' +
          '<div class="vss-disclaimer">※ 본 시뮬레이터는 공개 시세·참고 배당률과 사용자가 가정한 수익률에 따른 단순 산출 도구입니다. 특정 종목·ETF의 매수·매도 권유나 미래 수익을 보장하지 않으며, 실제 투자 손실 가능성이 있으므로 모든 투자 판단과 책임은 본인에게 있습니다.</div>' +
          '<button type="button" class="vss-copy-btn" id="vss-copy-btn">시뮬레이션 요약 복사</button>' +
        '</div>' +
      '</section>';

    mountEl.querySelectorAll('[data-vss-grp]').forEach(function (b) {
      b.onclick = function () {
        state.customItem = null;
        state.group = b.dataset.vssGrp;
        var first = ITEMS.find(function (x) { return x.group === state.group; });
        if (first) {
          state.selectedId = first.id;
          state.annualReturnPct = first.baseCagr;
        }
        saveState();
        render(mountEl);
      };
    });

    mountEl.querySelectorAll('[data-vss-id]').forEach(function (b) {
      b.onclick = function () {
        var found = ITEMS.find(function (x) { return x.id === b.dataset.vssId; });
        if (found) {
          state.customItem = null;
          state.selectedId = found.id;
          state.annualReturnPct = found.baseCagr;
          saveState();
          render(mountEl);
        }
      };
    });

    mountEl.querySelectorAll('[data-vss-init]').forEach(function (b) {
      b.onclick = function () { state.initialMan = Number(b.dataset.vssInit) || 0; saveState(); render(mountEl); };
    });
    mountEl.querySelectorAll('[data-vss-mon]').forEach(function (b) {
      b.onclick = function () { state.monthlyMan = Number(b.dataset.vssMon) || 0; saveState(); render(mountEl); };
    });
    mountEl.querySelectorAll('[data-vss-yr]').forEach(function (b) {
      b.onclick = function () { state.years = Number(b.dataset.vssYr) || 5; saveState(); render(mountEl); };
    });
    mountEl.querySelectorAll('[data-vss-acc]').forEach(function (b) {
      b.onclick = function () { state.accountType = b.dataset.vssAcc; saveState(); render(mountEl); };
    });

    var initInp = mountEl.querySelector('#vss-init-inp');
    if (initInp) initInp.onchange = function () { state.initialMan = Math.max(0, Number(initInp.value) || 0); saveState(); render(mountEl); };
    var monInp = mountEl.querySelector('#vss-mon-inp');
    if (monInp) monInp.onchange = function () { state.monthlyMan = Math.max(0, Number(monInp.value) || 0); saveState(); render(mountEl); };
    var rng = mountEl.querySelector('#vss-rate-rng');
    if (rng) rng.oninput = function () { state.annualReturnPct = Number(rng.value) || 0; saveState(); render(mountEl); };
    var reinv = mountEl.querySelector('#vss-reinv');
    if (reinv) reinv.onchange = function () { state.reinvestDiv = Boolean(reinv.checked); saveState(); render(mountEl); };

    var copyBtn = mountEl.querySelector('#vss-copy-btn');
    if (copyBtn) {
      copyBtn.onclick = function () {
        var summary = '[VALUS 예상 수익 시뮬레이션]\n' +
          '대상: ' + item.name + ' (' + item.ticker + ')\n' +
          '조건: 초기 ' + fmtMan(state.initialMan) + '원 + 월 ' + fmtMan(state.monthlyMan) + '원 × ' + state.years + '년 (가정 연 ' + midRate.toFixed(1) + '%)\n' +
          '원금: ' + fmtMan(midRes.totalContrib) + '원 → 예상 평가금(세후): ' + fmtMan(midRes.netFinal) + '원 (' + (midRes.netGain >= 0 ? '+' : '') + fmtMan(midRes.netGain) + '원 / ' + (midRes.netRoiPct >= 0 ? '+' : '') + midRes.netRoiPct.toFixed(1) + '%)\n' +
          '보수적: ' + fmtMan(lowRes.netFinal) + '원 | 낙관적: ' + fmtMan(highRes.netFinal) + '원\n' +
          '※ 단순 가정 시뮬레이션이며 매수 권유·수익 보장이 아닙니다.';
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(summary).then(function () {
            copyBtn.textContent = '✓ 복사 완료';
            setTimeout(function () { copyBtn.textContent = '시뮬레이션 요약 복사'; }, 1500);
          }).catch(function () {});
        }
      };
    }
  }

  function syncLiveQuotes(mountEl) {
    fetch('./market_quotes.json?t=' + Math.floor(Date.now() / 60000))
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (q) {
        if (q && q.assets) {
          state.quotes = q.assets;
          render(mountEl);
        }
      })
      .catch(function () {});

    fetch('./macro_pulse.json?t=' + Math.floor(Date.now() / 60000))
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (m) {
        if (m && m.snapshots && Number(m.snapshots.usd_krw) > 500) {
          state.fxUsdKrw = Number(m.snapshots.usd_krw);
          render(mountEl);
        }
      })
      .catch(function () {});
  }

  var _vssMountedEl = null;

  function mount(containerEl) {
    var el = typeof containerEl === 'string' ? document.getElementById(containerEl) : containerEl;
    if (!el) return;
    _vssMountedEl = el;
    loadSaved();
    render(el);
    syncLiveQuotes(el);
    window.addEventListener('valus:live-updated', function (ev) {
      if (ev && ev.detail) {
        if (ev.detail.quotes && ev.detail.quotes.assets) state.quotes = ev.detail.quotes.assets;
        if (ev.detail.fx && ev.detail.fx.usdKrw > 500) state.fxUsdKrw = Number(ev.detail.fx.usdKrw);
        render(el);
      }
    });
  }

  function loadCustomStock(spec) {
    if (!spec || !spec.ticker) return;
    var mkt = spec.market === 'US' ? 'US' : 'KR';
    state.customItem = {
      id: 'custom_' + String(spec.ticker),
      group: mkt === 'US' ? 'us' : 'kr',
      market: mkt,
      name: String(spec.name || spec.ticker),
      ticker: String(spec.ticker),
      tag: String(spec.tag || mkt),
      defaultPrice: Number(spec.price) || 0,
      chgPct: spec.chgPct != null ? Number(spec.chgPct) : null,
      divPct: isFinite(Number(spec.divPct)) ? Number(spec.divPct) : 1.5,
      baseCagr: isFinite(Number(spec.baseCagr)) ? Number(spec.baseCagr) : 8.5,
      note: String(spec.note || '')
    };
    state.group = state.customItem.group;
    state.selectedId = state.customItem.id;
    state.annualReturnPct = state.customItem.baseCagr;
    var el = _vssMountedEl || document.getElementById('valus-stock-sim-mount');
    if (el) {
      el.hidden = false;
      render(el);
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  window.ValusStockSimulator = { mount: mount, loadCustomStock: loadCustomStock };

  window.addEventListener('DOMContentLoaded', function () {
    var autoEl = document.getElementById('valus-stock-sim-mount');
    if (autoEl) mount(autoEl);
  });
})();
