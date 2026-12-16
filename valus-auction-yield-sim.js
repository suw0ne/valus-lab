/* VALUS LAB 2026 아파트 경매·공매 입찰가 역산 · 안전마진 · 경락잔금대출 & 권리분석 판정기 (0원 로컬 연산) */
(function (root) {
  'use strict';

  var STORAGE_KEY = 'valus_auction_yield_sim_v1';

  var AUCTION_CHECKLIST = [
    { id: 'a1', title: '입찰 당일 준비물: 신분증 · 도장 · 입찰보증금 10% (자기앞수표 1장 권장)', tip: '재경매 물건은 입찰보증금이 20%로 올라가니 매각물건명세서 하단의 보증금 비율을 반드시 확인하세요.' },
    { id: 'a2', title: '입찰표 금액란 숫자 "0" 자릿수 3회 검산 (0 하나 더 쓰면 보증금 전액 몰수!)', tip: '입찰표 제출 후에는 단순 오기라도 취소·수정이 불가하므로 제출 직전 한글·숫자 자릿수를 꼭 대조하세요.' },
    { id: 'a3', title: '관리사무소 방문해 체납 관리비 확인 (공용부분 최근 3년 치만 낙찰자 인수)', tip: '전유부분(전기·수도·난방)은 전 소유자 책임이며, 판례상 공용부분 3년 치만 낙찰자가 부담합니다.' },
    { id: 'a4', title: '매각물건명세서 · 전입세대열람내역 · 확정일자 현황 3종 서류 교차 검증', tip: '말소기준권리보다 전입신고가 하루라도 빠른 선순위 임차인이 있다면 보증금 배당·인수 여부를 반드시 계산하세요.' },
    { id: 'a5', title: '잔금 납부 전 1금융권 경락잔금대출 한도(감정가 70% vs 낙찰가 80% 중 작은 값) 사전 심사', tip: '매각허가결정 후 보통 1개월 내 잔금을 내야 하므로 입찰 전 DSR과 대출 가능 한도를 미리 조회하세요.' },
    { id: 'a6', title: '잔금 납부 즉시 법원에 "부동산 인도명령" 신청 (잔금일 + 6개월 이내 필수)', tip: '인도명령 결정문을 확보해 두어야 점유자와 이사비 협의 시 우위를 점하고 필요 시 강제집행이 가능합니다.' },
    { id: 'a7', title: '강제집행 비용(평당 약 10~15만) vs 협의 이사비 비교 후 명도 일정 확정', tip: '강제집행 소요 시간(2~3개월)과 이자 비용을 계산해 합리적 범위에서 명도 합의를 유도하는 편이 빠릅니다.' },
    { id: 'a8', title: '토지거래허가구역 내 아파트도 법원 경매 취득 시 실거주 의무·허가 제외 특례 확인', tip: '경매는 일반 매매와 달리 토지거래허가 대상에서 제외되어 전세 레버리지 활용 시 전략적 이점이 있습니다.' }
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

  /** 취득세율 계산 (1주택 / 2주택 중과 / 3주택 중과) */
  function calcAcqTaxRatePct(priceMan, homeTier) {
    if (homeTier === 'heavy3') return 12.4;
    if (homeTier === 'heavy2') return 8.4;
    if (priceMan <= 60000) return 1.1;
    if (priceMan >= 90000) return 3.3;
    // 6억~9억 선형 구간: (가액(억)*2/3 - 3)% * 1.1
    var eok = priceMan / 10000;
    var basePct = (eok * 2) / 3 - 3;
    return Number((basePct * 1.1).toFixed(2));
  }

  /**
   * 1) 아파트 경매 안전마진 · 경락잔금대출 · 실투자금 ROE 정밀 계산
   */
  function calcAuctionProfit(opts) {
    var appraisalMan = Math.max(10000, Number(opts.appraisalMan) || 100000);
    var marketQuickMan = Math.max(10000, Number(opts.marketQuickMan) || 95000);
    var bidMan = Math.max(5000, Number(opts.bidMan) || 82000);
    var minBidMan = Math.max(5000, Number(opts.minBidMan) || Math.round(appraisalMan * 0.8));
    var assumedDepositMan = Math.max(0, Number(opts.assumedDepositMan) || 0); // 선순위 인수 보증금
    var extraCostMan = Math.max(0, Number(opts.extraCostMan) || 1500); // 명도비·체납관리비·수리비
    var homeTier = opts.homeTier || 'one'; // 'one' | 'heavy2' | 'heavy3'
    var ltvPct = Math.max(0, Math.min(80, Number(opts.ltvPct) || 70));
    var loanRatePct = Math.max(2.0, Math.min(8.0, Number(opts.loanRatePct) || 4.3));

    var bidRatioPct = Number(((bidMan / appraisalMan) * 100).toFixed(1));
    var bidDepositMan = Math.round(minBidMan * 0.10);

    var acqRatePct = calcAcqTaxRatePct(bidMan, homeTier);
    var acqAndRegMan = Math.round(bidMan * (acqRatePct / 100)) + 120; // 법무사·국민주택채권 할인 근사 120만

    var totalCostMan = Math.round(bidMan + assumedDepositMan + acqAndRegMan + extraCostMan);

    // 경락잔금대출 한도: 감정가*ltv%, 낙찰가*80%, 급매시세*ltv% 중 최소값에서 인수금 차감
    var rawLoanCap = Math.min(appraisalMan * (ltvPct / 100), bidMan * 0.80, marketQuickMan * (ltvPct / 100));
    var maxLoanMan = Math.max(0, Math.round(rawLoanCap - assumedDepositMan));

    var ownCashNeededMan = Math.max(0, totalCostMan - maxLoanMan);
    var safetyMarginMan = Math.round(marketQuickMan - totalCostMan);
    var marginPctOfMarket = Number(((safetyMarginMan / marketQuickMan) * 100).toFixed(1));
    var roePct = ownCashNeededMan > 0 ? Number(((safetyMarginMan / ownCashNeededMan) * 100).toFixed(1)) : 0;
    var monthlyInterestMan = Math.round((maxLoanMan * (loanRatePct / 100)) / 12);

    // 권장 최대 입찰가 (급매 시세 대비 최소 5% 안전마진 확보 기준 역산)
    var targetTotalCap = marketQuickMan * 0.95;
    var recMaxBidMan = Math.max(0, Math.round((targetTotalCap - assumedDepositMan - extraCostMan - 120) / (1 + acqRatePct / 100)));

    return {
      appraisalMan: appraisalMan,
      marketQuickMan: marketQuickMan,
      bidMan: bidMan,
      bidRatioPct: bidRatioPct,
      bidDepositMan: bidDepositMan,
      acqRatePct: acqRatePct,
      acqAndRegMan: acqAndRegMan,
      totalCostMan: totalCostMan,
      maxLoanMan: maxLoanMan,
      ownCashNeededMan: ownCashNeededMan,
      safetyMarginMan: safetyMarginMan,
      marginPctOfMarket: marginPctOfMarket,
      roePct: roePct,
      monthlyInterestMan: monthlyInterestMan,
      recMaxBidMan: recMaxBidMan,
      isSafeMargin: safetyMarginMan >= marketQuickMan * 0.05
    };
  }

  /**
   * 2) 권리분석 말소기준권리 & 임차인 대항력·인수 보증금 1초 판정
   */
  function judgeAuctionRights(opts) {
    var baseDate = String(opts.baseDate || '2021-05-10'); // 말소기준권리 설정일 (근저당 등)
    var moveInDate = String(opts.moveInDate || '2022-03-15'); // 임차인 전입신고일
    var demandedDividend = opts.demandedDividend !== false; // 배당요구 종기 내 배당요구 여부
    var depositMan = Math.max(0, Number(opts.depositMan) || 40000);
    var expectedBidMan = Math.max(10000, Number(opts.expectedBidMan) || 82000);

    // 대항력: 전입신고일이 말소기준권리 설정일보다 빠르면 선순위 대항력 있음!
    var hasOpposability = moveInDate < baseDate;
    var assumedMan = 0;
    var status = 'safe'; // 'safe' | 'warn' | 'danger'
    var verdictTitle = '안전 · 말소 대상 임차인 (인수금 0원)';
    var verdictDesc = '임차인 전입일(' + moveInDate + ')이 말소기준권리(' + baseDate + ') 이후이므로 대항력이 없어 낙찰로 권리가 소멸합니다. 명도만 진행하면 됩니다.';

    if (hasOpposability) {
      if (!demandedDividend) {
        assumedMan = depositMan;
        status = 'danger';
        verdictTitle = '고위험 · 선순위 미배당요구 (전액 ' + fmtMan(depositMan) + ' 인수!)';
        verdictDesc = '선순위 대항력 임차인이 배당요구를 하지 않아 보증금 전액(' + fmtMan(depositMan) + ')을 낙찰자가 그대로 인수해야 합니다. 입찰가에서 전액 차감하세요.';
      } else {
        // 배당요구 시 경매비용(약 1% 가정) 제외 후 낙찰가에서 배당, 부족분만 인수
        var distributable = Math.max(0, Math.round(expectedBidMan * 0.99));
        var unpaid = Math.max(0, depositMan - distributable);
        assumedMan = unpaid;
        if (unpaid === 0) {
          status = 'warn';
          verdictTitle = '주의 · 선순위 배당요구 완료 (전액 배당 예상 · 인수 0원)';
          verdictDesc = '선순위 임차인이지만 배당요구를 마쳤고 예상 낙찰가(' + fmtMan(expectedBidMan) + ')가 보증금을 웃돌아 전액 배당이 예상됩니다. 단, 조세채권(당해세) 선순위 여부를 꼭 확인하세요.';
        } else {
          status = 'danger';
          verdictTitle = '위험 · 선순위 미배당 잔액 ' + fmtMan(unpaid) + ' 인수!';
          verdictDesc = '선순위 임차인 보증금 중 낙찰가에서 배당받지 못하는 잔액 ' + fmtMan(unpaid) + '을 낙찰자가 추가 인수해야 합니다.';
        }
      }
    }

    return {
      baseDate: baseDate,
      moveInDate: moveInDate,
      hasOpposability: hasOpposability,
      demandedDividend: demandedDividend,
      depositMan: depositMan,
      assumedMan: assumedMan,
      status: status,
      verdictTitle: verdictTitle,
      verdictDesc: verdictDesc
    };
  }

  var engine = {
    AUCTION_CHECKLIST: AUCTION_CHECKLIST,
    fmtMan: fmtMan,
    calcAcqTaxRatePct: calcAcqTaxRatePct,
    calcAuctionProfit: calcAuctionProfit,
    judgeAuctionRights: judgeAuctionRights
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = engine;
  }
  if (root) {
    root.ValusAuctionYieldEngine = engine;
  }

  if (typeof document === 'undefined') return;

  function loadState() {
    var defaults = {
      activeTab: 'profit',
      appraisalMan: 100000,
      marketQuickMan: 95000,
      bidMan: 82000,
      minBidMan: 80000,
      assumedDepositMan: 0,
      extraCostMan: 1500,
      homeTier: 'one',
      ltvPct: 70,
      loanRatePct: 4.3,
      baseDate: '2021-05-10',
      moveInDate: '2022-03-15',
      demandedDividend: true,
      depositMan: 40000,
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

  function buildMarginSvg(res) {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 580 185');
    svg.setAttribute('class', 'vays-svg');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', '급매 시세 대비 총 취득원가 및 경매 입찰가 비교 막대 그래프');

    var maxV = Math.max(res.marketQuickMan, res.totalCostMan, res.bidMan, 10000) * 1.24;
    var rows = [
      { label: '현재 급매 실거래 시세', val: res.marketQuickMan, color: '#10b981' },
      { label: '총 취득원가 (낙찰+인수+세금+명도)', val: res.totalCostMan, color: res.safetyMarginMan >= 0 ? '#1b64da' : '#ef4444' },
      { label: '입찰 희망가 (낙찰가율 ' + res.bidRatioPct + '%)', val: res.bidMan, color: '#64748b' }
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

      var barW = Math.max(8, (r.val / maxV) * 390);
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
    var wrap = el('div', 'vays-field');
    var head = el('div', 'vays-field-head');
    head.appendChild(el('span', 'vays-label', label));
    head.appendChild(el('span', 'vays-val-strong', valText));
    wrap.appendChild(head);

    var inp = document.createElement('input');
    inp.type = 'range';
    inp.className = 'vays-range';
    inp.min = String(min);
    inp.max = String(max);
    inp.step = String(step);
    inp.value = String(val);
    inp.setAttribute('aria-label', label);
    inp.addEventListener('input', function () {
      onInput(Number(inp.value));
    });
    wrap.appendChild(inp);

    if (hint) wrap.appendChild(el('div', 'vays-hint', hint));
    return wrap;
  }

  function renderApp() {
    var rootEl = document.getElementById('valusAuctionYieldRoot');
    if (!rootEl) return;
    var st = loadState();

    function redraw() {
      saveState(st);
      rootEl.textContent = '';

      var hero = el('section', 'vays-hero');
      hero.appendChild(el('div', 'vays-hero-badge', '2026 경매 안전마진·권리분석'));
      hero.appendChild(el('h1', 'vays-hero-title', '아파트 경매·공매 입찰가 역산 & 권리분석 판정기'));
      hero.appendChild(el('p', 'vays-hero-sub', '감정가·급매 시세·입찰가만 넣으면 취득세·명도비·경락잔금대출을 반영한 진짜 안전마진과 선순위 임차인 인수 보증금 여부를 1초 만에 판정합니다.'));
      rootEl.appendChild(hero);

      var tabs = el('div', 'vays-tabs');
      [
        { key: 'profit', label: '1. 입찰가·안전마진·대출 계산' },
        { key: 'rights', label: '2. 권리분석·임차인 인수 판정' },
        { key: 'check', label: '3. 입찰 당일·명도 8대 체크표' }
      ].forEach(function (td) {
        var b = el('button', 'vays-tab' + (st.activeTab === td.key ? ' is-active' : ''), td.label);
        b.type = 'button';
        b.addEventListener('click', function () { st.activeTab = td.key; redraw(); });
        tabs.appendChild(b);
      });
      rootEl.appendChild(tabs);

      if (st.activeTab === 'profit') renderProfitTab(rootEl, st, redraw);
      else if (st.activeTab === 'rights') renderRightsTab(rootEl, st, redraw);
      else renderCheckTab(rootEl, st, redraw);
    }

    redraw();
  }

  function renderProfitTab(rootEl, st, redraw) {
    var res = calcAuctionProfit(st);
    var grid = el('div', 'vays-grid');

    var left = el('section', 'vays-card');
    left.appendChild(el('h2', 'vays-card-title', '경매 물건 · 입찰 조건 입력'));

    var presets = [
      { label: '서울 10억 (1회유찰 82%)', app: 100000, mkt: 95000, bid: 82000, minb: 80000, ass: 0, ext: 1500, tier: 'one' },
      { label: '수도권 6억 (2회유찰 72%)', app: 60000, mkt: 58000, bid: 43000, minb: 38400, ass: 0, ext: 1200, tier: 'one' },
      { label: '강남권 18억 (고점주의)', app: 180000, mkt: 175000, bid: 168000, minb: 144000, ass: 0, ext: 2000, tier: 'one' }
    ];
    var pRow = el('div', 'vays-preset-row');
    presets.forEach(function (pr) {
      var btn = el('button', 'vays-preset-btn', pr.label);
      btn.type = 'button';
      btn.addEventListener('click', function () {
        st.appraisalMan = pr.app;
        st.marketQuickMan = pr.mkt;
        st.bidMan = pr.bid;
        st.minBidMan = pr.minb;
        st.assumedDepositMan = pr.ass;
        st.extraCostMan = pr.ext;
        st.homeTier = pr.tier;
        redraw();
      });
      pRow.appendChild(btn);
    });
    left.appendChild(pRow);

    left.appendChild(makeSliderField('법원 감정가', fmtMan(st.appraisalMan), 20000, 300000, 1000, st.appraisalMan, '경매 개시 시점 법원 감정평가 금액', function (v) { st.appraisalMan = v; redraw(); }));
    left.appendChild(makeSliderField('현재 급매 실거래 시세', fmtMan(st.marketQuickMan), 20000, 300000, 1000, st.marketQuickMan, '안전마진은 감정가가 아닌 현재 급매가 기준으로 따져야 합니다', function (v) { st.marketQuickMan = v; redraw(); }));
    left.appendChild(makeSliderField('입찰 희망가 (낙찰가율 ' + res.bidRatioPct + '%)', fmtMan(st.bidMan), 10000, 300000, 500, st.bidMan, '5% 안전마진 권장 상한 입찰가: ' + fmtMan(res.recMaxBidMan), function (v) { st.bidMan = v; redraw(); }));
    left.appendChild(makeSliderField('명도비 · 체납관리비 · 수리비', fmtMan(st.extraCostMan), 0, 10000, 100, st.extraCostMan, '이사비·강제집행 예비비·공용관리비·내부 수리 합산', function (v) { st.extraCostMan = v; redraw(); }));
    left.appendChild(makeSliderField('선순위 인수 보증금 (권리분석)', fmtMan(st.assumedDepositMan), 0, 50000, 500, st.assumedDepositMan, '말소되는 후순위 임차인은 0원 · 선순위 미배당액만 입력', function (v) { st.assumedDepositMan = v; redraw(); }));

    var fTier = el('div', 'vays-field');
    fTier.appendChild(el('span', 'vays-label', '취득세 구간 (보유 주택 수)'));
    var tTier = el('div', 'vays-toggle-row');
    [
      { k: 'one', l: '1주택 (1.1~3.3%)' },
      { k: 'heavy2', l: '조정 2주택 (8.4%)' },
      { k: 'heavy3', l: '3주택+ (12.4%)' }
    ].forEach(function (it) {
      var b = el('button', 'vays-toggle-btn' + (st.homeTier === it.k ? ' is-on' : ''), it.l);
      b.type = 'button';
      b.addEventListener('click', function () { st.homeTier = it.k; redraw(); });
      tTier.appendChild(b);
    });
    fTier.appendChild(tTier);
    left.appendChild(fTier);

    var right = el('section', 'vays-card');
    right.appendChild(el('h2', 'vays-card-title', '경매 안전마진 · 실투자금 진단'));

    var bCls = res.safetyMarginMan < 0 ? ' is-danger' : (res.isSafeMargin ? '' : ' is-warn');
    var mCls = res.safetyMarginMan < 0 ? ' is-red' : (res.isSafeMargin ? '' : ' is-amber');
    var banner = el('div', 'vays-kpi-banner' + bCls);
    banner.appendChild(el('div', 'vays-kpi-label', res.safetyMarginMan >= 0 ? '급매 시세 대비 순 안전마진 (실투자금 ROE ' + res.roePct + '%)' : '경고: 급매 시세보다 비싼 고점 낙찰 구간!'));
    banner.appendChild(el('div', 'vays-kpi-main' + mCls, (res.safetyMarginMan >= 0 ? '+' : '') + fmtMan(res.safetyMarginMan) + ' (' + res.marginPctOfMarket + '%)'));
    banner.appendChild(el('div', 'vays-kpi-sub', '총 취득원가 ' + fmtMan(res.totalCostMan) + ' (취득세·등기 ' + fmtMan(res.acqAndRegMan) + ') · 권장 상한 입찰가 ' + fmtMan(res.recMaxBidMan)));
    right.appendChild(banner);

    var kGrid = el('div', 'vays-kpi-grid');
    [
      { k: '경락잔금대출 최대 한도', v: fmtMan(res.maxLoanMan), cls: 'is-blue' },
      { k: '필요 실투자금 (자기자본)', v: fmtMan(res.ownCashNeededMan), cls: 'is-green' },
      { k: '입찰 당일 보증금 (10%)', v: fmtMan(res.bidDepositMan), cls: '' },
      { k: '예상 월 대출이자 (4.3%)', v: '월 ' + fmtMan(res.monthlyInterestMan), cls: '' }
    ].forEach(function (s) {
      var box = el('div', 'vays-stat-box');
      box.appendChild(el('div', 'vays-stat-k', s.k));
      box.appendChild(el('div', 'vays-stat-v ' + s.cls, s.v));
      kGrid.appendChild(box);
    });
    right.appendChild(kGrid);

    var svgBox = el('div', 'vays-svg-box');
    svgBox.appendChild(buildMarginSvg(res));
    right.appendChild(svgBox);

    var call = el('div', 'vays-callout');
    var stg = document.createElement('strong');
    stg.textContent = '경매 입찰 철칙: ';
    call.appendChild(stg);
    call.appendChild(document.createTextNode('법원 감정가는 6개월~1년 전 시세인 경우가 많으므로 반드시 "현재 급매가"에서 취득세·명도비·수리비를 뺀 뒤 최소 5% 이상 안전마진이 남는 선(' + fmtMan(res.recMaxBidMan) + ' 이하)에서 입찰하세요.'));
    right.appendChild(call);

    var copyBtn = el('button', 'vays-copy-btn', '내 경매 입찰가 분석 3줄 복사');
    copyBtn.type = 'button';
    copyBtn.addEventListener('click', function () {
      var txt = '[2026 아파트 경매 분석] 급매 ' + fmtMan(st.marketQuickMan) + ' · 입찰 ' + fmtMan(st.bidMan) + ' (' + res.bidRatioPct + '%)\n'
        + '총원가 ' + fmtMan(res.totalCostMan) + ' → 안전마진 ' + fmtMan(res.safetyMarginMan) + ' (실투자금 ' + fmtMan(res.ownCashNeededMan) + ' · ROE ' + res.roePct + '%)';
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(function () {
          copyBtn.textContent = '복사 완료!';
          setTimeout(function () { copyBtn.textContent = '내 경매 입찰가 분석 3줄 복사'; }, 1800);
        });
      }
    });
    right.appendChild(copyBtn);

    grid.appendChild(left);
    grid.appendChild(right);
    rootEl.appendChild(grid);
  }

  function renderRightsTab(rootEl, st, redraw) {
    var rg = judgeAuctionRights({
      baseDate: st.baseDate,
      moveInDate: st.moveInDate,
      demandedDividend: st.demandedDividend,
      depositMan: st.depositMan,
      expectedBidMan: st.bidMan
    });
    var grid = el('div', 'vays-grid');

    var left = el('section', 'vays-card');
    left.appendChild(el('h2', 'vays-card-title', '말소기준권리 · 임차인 날짜 입력'));

    var fBase = el('div', 'vays-field');
    fBase.appendChild(el('label', 'vays-label', '말소기준권리 설정일 (최선순위 근저당·가압류 등)'));
    var inpBase = document.createElement('input');
    inpBase.type = 'date';
    inpBase.className = 'vays-date-input';
    inpBase.value = st.baseDate;
    inpBase.addEventListener('change', function () { st.baseDate = inpBase.value; redraw(); });
    fBase.appendChild(inpBase);
    left.appendChild(fBase);

    var fMove = el('div', 'vays-field');
    fMove.appendChild(el('label', 'vays-label', '임차인 전입신고일 (전입세대열람내역 기준)'));
    var inpMove = document.createElement('input');
    inpMove.type = 'date';
    inpMove.className = 'vays-date-input';
    inpMove.value = st.moveInDate;
    inpMove.addEventListener('change', function () { st.moveInDate = inpMove.value; redraw(); });
    fMove.appendChild(inpMove);
    left.appendChild(fMove);

    left.appendChild(makeSliderField('임차인 보증금액', fmtMan(st.depositMan), 5000, 120000, 1000, st.depositMan, '예상 낙찰가 ' + fmtMan(st.bidMan) + ' 대비 배당 가능 여부 계산', function (v) { st.depositMan = v; redraw(); }));

    var fDem = el('div', 'vays-field');
    fDem.appendChild(el('span', 'vays-label', '임차인 배당요구 종기 내 배당요구 여부'));
    var tDem = el('div', 'vays-toggle-row is-two');
    var bDY = el('button', 'vays-toggle-btn' + (st.demandedDividend ? ' is-on' : ''), '배당요구 함');
    var bDN = el('button', 'vays-toggle-btn' + (!st.demandedDividend ? ' is-on' : ''), '배당요구 안 함');
    bDY.type = 'button'; bDN.type = 'button';
    bDY.addEventListener('click', function () { st.demandedDividend = true; redraw(); });
    bDN.addEventListener('click', function () { st.demandedDividend = false; redraw(); });
    tDem.appendChild(bDY); tDem.appendChild(bDN);
    fDem.appendChild(tDem);
    left.appendChild(fDem);

    var right = el('section', 'vays-card');
    right.appendChild(el('h2', 'vays-card-title', '권리분석 대항력 · 인수 보증금 판정'));

    var bCls = rg.status === 'danger' ? ' is-danger' : (rg.status === 'warn' ? ' is-warn' : '');
    var mCls = rg.status === 'danger' ? ' is-red' : (rg.status === 'warn' ? ' is-amber' : '');
    var banner = el('div', 'vays-kpi-banner' + bCls);
    banner.appendChild(el('div', 'vays-kpi-label', rg.hasOpposability ? '선순위 임차인 (대항력 있음!)' : '후순위 임차인 (대항력 없음 · 말소)'));
    banner.appendChild(el('div', 'vays-kpi-main' + mCls, rg.verdictTitle));
    banner.appendChild(el('div', 'vays-kpi-sub', rg.verdictDesc));
    right.appendChild(banner);

    var tWrap = el('div', 'vays-table-wrap');
    var tbl = el('table', 'vays-table');
    var tbody = document.createElement('tbody');
    [
      ['말소기준권리 설정일', rg.baseDate],
      ['임차인 전입신고일', rg.moveInDate],
      ['대항력 판정', rg.hasOpposability ? '있음 (선순위 주의!)' : '없음 (후순위 말소)'],
      ['낙찰자 예상 인수 보증금', fmtMan(rg.assumedMan)]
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
    var card = el('section', 'vays-card');
    var done = 0;
    AUCTION_CHECKLIST.forEach(function (it) { if (st.checkedIds[it.id]) done += 1; });
    card.appendChild(el('h2', 'vays-card-title', '법원경매 입찰 당일 · 명도 8대 필수 체크표 (' + done + '/' + AUCTION_CHECKLIST.length + ')'));

    var list = el('div', 'vays-check-list');
    AUCTION_CHECKLIST.forEach(function (it) {
      var checked = Boolean(st.checkedIds[it.id]);
      var row = el('label', 'vays-check-item' + (checked ? ' is-checked' : ''));
      var cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.className = 'vays-check-box';
      cb.checked = checked;
      cb.addEventListener('change', function () {
        st.checkedIds[it.id] = cb.checked;
        redraw();
      });
      row.appendChild(cb);

      var body = el('div', 'vays-check-body');
      body.appendChild(el('div', 'vays-check-title', it.title));
      body.appendChild(el('div', 'vays-check-tip', it.tip));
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
