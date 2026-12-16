/**
 * VALUS LAB v96.0 — 체류시간 극대화 2-모드 참여 스튜디오 (valus-dwell-engine.js)
 * - 모드 1: 10초 밸런스 투표 5문항 → 완료 시 개인 맞춤 재테크·주거 성향 리포트 & 1클릭 공유 복사
 * - 모드 2: 10초 내 목표자산 역산기 (1억·3억·5억·10억까지 예금 vs 적립 투자 도달 연수 즉시 비교)
 * - 우측: 자이가르닉(Zeigarnik) 5단계 내 자산 의사결정 여정 프로그레스 바 + 30초 재무검진 직통 연동
 * - 0원 · 개인정보 서버 전송 0바이트 · 특정 종목/매물 매수 권유 0%
 */
(function () {
  'use strict';

  if (window.ValusDwellEngine) return;

  var POLL_KEY = 'valus_vde_polls_v1';
  var JOURNEY_KEY = 'valus_journey_progress_v1';
  var GOAL_KEY = 'valus_vde_goal_v1';

  var POLLS = [
    {
      id: 'p1_buy_vs_rent',
      cat: '🏠 부동산 · 내 집 마련',
      q: '현금 3억 · 합산 연봉 1억이라면 지금 어떤 선택을 하실 건가요?',
      opts: [
        { k: 'a', label: '대출 받아 수도권 실거주 1채 먼저 매수', base: 54 },
        { k: 'b', label: '전세 살면서 남은 돈 미국 지수 ETF 적립', base: 46 }
      ],
      insight: '현재 서울 9억 매매 vs 전세 5.2억 조건에서는 집값이 연 +3.2% 이상 올라야 매수가 전세+투자(연 5%)를 추월해요. 내 조건으로 5년 뒤 통장 잔액을 직접 비교해 보세요.',
      ctaLabel: '내 조건으로 5년 승부 계산 →',
      ctaHref: './tradeup-vs-rent.html'
    },
    {
      id: 'p2_budget_limit',
      cat: '🧭 예산 · 대출 안전선',
      q: '집을 살 때 매달 나가는 대출 원리금, 월급의 몇 %까지 감당할 수 있나요?',
      opts: [
        { k: 'a', label: '월급의 30% 이내 (생활비 여유 우선)', base: 63 },
        { k: 'b', label: '월급의 40% 가까이 (입지·상급지 우선)', base: 37 }
      ],
      insight: '2026 스트레스 DSR 3단계(+1.5%p)와 6~9억 구간 취득세·복비(약 2~4천만 원)를 빼고 계산해야 실제 안전한 매수 상한가와 매달 남는 생활비가 정확히 나와요.',
      ctaLabel: '내 월급으로 살 수 있는 집 찾기 →',
      ctaHref: './budget-finder.html'
    },
    {
      id: 'p3_kr_vs_us',
      cat: '📈 주식 · ETF 자산배분',
      q: '여유자금 1,000만 원이 생겼을 때 지금 더 눈길이 가는 시장은?',
      opts: [
        { k: 'a', label: '52주 저점 근처로 많이 내려온 한국 증시·배당주', base: 34 },
        { k: 'b', label: '꾸준히 우상향하는 미국 S&P500·나스닥 ETF', base: 66 }
      ],
      insight: '현재 한국 증시 온도는 낮아진 편, 미국 증시는 보통 수준이에요. 한쪽 몰빵보다 ISA 절세 계좌를 활용해 5년·10년 뒤 예상 금액을 미리 시뮬레이션해 보세요.',
      ctaLabel: '전종목 1.6만 · 예상수익 계산 →',
      ctaAct: 'kr'
    },
    {
      id: 'p4_btc_fear',
      cat: '₿ 비트코인 · 현금 비중',
      q: '비트코인 시장 심리가 극단 공포 구간까지 식었을 때 내 선택은?',
      opts: [
        { k: 'a', label: '변동성이 무서워 현금·파킹통장으로 지킨다', base: 58 },
        { k: 'b', label: '여유돈 소액만 매달 나눠 적립식(DCA)으로 모은다', base: 42 }
      ],
      insight: '공포 구간에서는 한 번에 몰빵하기보다 국내·해외 가격 차이(김프)를 확인하고 감당 가능한 소액만 분할 시나리오로 점검하는 습관이 중요해요.',
      ctaLabel: '매달 코인 모으기 시뮬레이터 →',
      ctaAct: 'btc'
    },
    {
      id: 'p5_cheongyak_vs_existing',
      cat: '📅 청약 · 입주물량 전략',
      q: '2026~2027 내 집 마련 전략, 어느 쪽에 더 무게를 두고 있나요?',
      opts: [
        { k: 'a', label: '분양가 상한제·신축 청약 가점 노리기', base: 41 },
        { k: 'b', label: '전국 실거래 급매·입주장 전세/매매 직접 비교', base: 59 }
      ],
      insight: '청약은 내 가점(84점 만점)과 계약금·중도금 현금 스케줄, 그리고 입주 시점 주변 물량까지 함께 봐야 헛걸음을 줄일 수 있어요.',
      ctaLabel: '내 가점 청약 · 입주 달력 보기 →',
      ctaHref: './cheongyak-radar.html'
    },
    {
      id: 'p6_car_tco',
      cat: '🚗 자동차 · 5년 총비용(TCO)',
      q: '4,500만 원 신차를 5년 탄다면, 어떤 방식이 가장 아낀다고 보세요?',
      opts: [
        { k: 'a', label: '현금·할부 매수 (잔존가치 회수·오토캐시백)', base: 64 },
        { k: 'b', label: '장기렌트·리스 (보험·세금 포함·주담대 DSR 회피)', base: 36 }
      ],
      insight: '4,500만 원 신차 5년 직장인 기준 현금(3,885만)이 장기렌트(4,458만)보다 약 573만 원 유리하지만, 사업자 경비처리(연 1,500만)나 주담대 DSR 한도 방어 시 결과가 뒤집혀요.',
      ctaLabel: '4종 방식 5년 TCO 1초 승부 →',
      ctaHref: './auto-lease-vs-buy.html'
    },
    {
      id: 'p7_severance_irp',
      cat: '💼 퇴직금 · IRP 절세',
      q: '15년 일하고 받은 퇴직금 1억~2억 원, 어떻게 수령하시겠어요?',
      opts: [
        { k: 'a', label: 'IRP 연금 수령 (퇴직소득세 30~40% 감면 + 복리)', base: 71 },
        { k: 'b', label: '일시금 수령 (세금 먼저 내고 내 집·부채에 바로 투입)', base: 29 }
      ],
      insight: '퇴직금 2억(15년 근속)을 IRP 연금으로 받으면 퇴직소득세 1,162만 원 중 최대 387만 원을 감면받고, 과세이연 운용수익까지 겹쳐 수령 총액이 크게 달라져요.',
      ctaLabel: '퇴직금·IRP 30~40% 감면 계산 →',
      ctaHref: './severance-irp-tax.html'
    },
    {
      id: 'p8_child_gift',
      cat: '👶 자녀 증여 · 부모급여',
      q: '자녀가 태어나면 성년 종잣돈 1억+, 어떤 방식으로 먼저 시작할까요?',
      opts: [
        { k: 'a', label: '0세 2천 + 10세 2천 비과세 증여 신고 후 장기 복리', base: 58 },
        { k: 'b', label: '부모급여·아동수당(3,060만)을 자녀 계좌에 전액 적립', base: 42 }
      ],
      insight: '0세 2천+10세 2천+월 10만 원 적립(연 7%) 시 20세에 약 1.76억 원, 부모급여·아동수당 3,060만 원만 전액 투자해도 20세에 약 1.1억 원까지 커져요.',
      ctaLabel: '자녀 비과세 증여·부모급여 계산 →',
      ctaHref: './child-wealth-plan.html'
    },
    {
      id: 'p9_card_25pct',
      cat: '💳 12월 연말정산 · 카드 25%',
      q: '연봉 6,000만 직장인 연 지출 2,500만 원, 어떻게 결제하시나요?',
      opts: [
        { k: 'a', label: '25%(1,500만)까지 신용 → 초과 1,000만은 체크·현금(30%)', base: 68 },
        { k: 'b', label: '포인트·할인 챙기려고 연 2,500만 전부 신용카드(15%)', base: 32 }
      ],
      insight: '25% 문턱 이후 체크카드(30%)로 갈아타면 연말정산 환급액이 24.8만→49.5만 원으로 정확히 2배 뛰고, 전통시장·대중교통 추가 300만까지 채우면 최대 99만~118.8만 원까지 환급돼요.',
      ctaLabel: '내 연봉 카드 25% 황금비율 계산 →',
      ctaHref: './credit-card-tax-refund.html'
    },
    {
      id: 'p10_etf_4acct',
      cat: '📊 미국 ETF · 4계좌 승부',
      q: '미국 S&P500·배당 ETF를 매달 100만씩 10년 모은다면 어느 계좌가 1순위인가요?',
      opts: [
        { k: 'a', label: '국내상장 중개형 ISA·연금저축 (비과세·저율과세 극대화)', base: 65 },
        { k: 'b', label: '미국 직구 계좌 (달러 자산·연 250만 공제·종합과세 제외)', base: 35 }
      ],
      insight: '10년 원금 1.4억 기준 연금·IRP(2억 3,738만) > 중개형 ISA(2억 1,955만) > 미국 직구(2억 1,140만) > 국내 일반(2억 957만) 순으로 최대 2,781만 원 세후 격차가 벌어져요.',
      ctaLabel: '미국 ETF 4계좌 10년 세후 비교 →',
      ctaHref: './etf-isa-compare.html'
    },
    {
      id: 'p11_pension_timing',
      cat: '🧓 국민연금 · 수령 시점',
      q: '월 150만 원 예상 국민연금, 몇 살부터 받는 쪽을 선호하시나요?',
      opts: [
        { k: 'a', label: '60세 조기수령(-30% · 월 105만)으로 건강할 때 먼저 쓰기', base: 44 },
        { k: 'b', label: '65세 정상(150만) 또는 70세 연기(+36% · 월 204만)로 장기 극대화', base: 56 }
      ],
      insight: '물가 연 2% 반영 시 조기→정상 역전은 만 75세, 정상→연기 역전은 만 81세예요. 다만 연기연금으로 공적연금이 연 2,000만(월 166.6만)을 넘으면 피부양자에서 탈락하니 꼭 미리 계산하세요.',
      ctaLabel: '내 국민연금 100세 손익분기 계산 →',
      ctaHref: './national-pension-timing.html'
    },
    {
      id: 'p12_auction_vs_buy',
      cat: '🔨 아파트 경매 · 급매 승부',
      q: '감정가 10억·급매 9.5억 아파트가 경매에 나왔다면 어느 쪽을 선택하시겠어요?',
      opts: [
        { k: 'a', label: '권리분석 후 8.2억대 입찰로 안전마진 9,000만+ 노리기', base: 52 },
        { k: 'b', label: '명도·하자 리스크 없는 일반 급매로 안전하게 매수하기', base: 48 }
      ],
      insight: '감정가 10억·급매 9.5억 물건을 8.2억에 낙찰받으면 취득세·명도비 포함 총원가 8.58억으로 약 +9,158만 원(ROE 45.2%) 마진이 생기지만, 선순위 임차인 인수 보증금이 1건이라도 있으면 손익이 역전돼요.',
      ctaLabel: '경매 입찰가·말소기준권리 판정 →',
      ctaHref: './auction-yield-sim.html'
    }
  ];

  var JOURNEY_STEPS = [
    { id: 'signal', title: '1. 오늘 시장 쉬운 신호등 확인', sub: '지금 사도 될까? 3초 요약 (30초)', href: './decision-board.html', time: '30초' },
    { id: 'budget', title: '2. 내 돈으로 살 수 있는 집 역산', sub: 'DSR·취득세 빼고 남는 생활비 (1분)', href: './budget-finder.html', time: '1분' },
    { id: 'compare', title: '3. 관심 아파트 1:1 가격 겹쳐보기', sub: '전국 4.4만 단지·신고가 TOP 비교 (1분)', href: './compare-rankings.html', time: '1분' },
    { id: 'tradeup', title: '4. 매수 vs 전월세 5년 승부 판정', sub: '기회비용·갈아타기 1·2·3 검증 (1분)', href: './tradeup-vs-rent.html', time: '1분' },
    { id: 'portfolio', title: '5. 내 순자산 포트폴리오 점검', sub: '부동산·주식·코인 통합 LTV 확인 (1분)', href: './portfolio.html', time: '1분' }
  ];

  var state = {
    mode: 'poll', // poll | goal
    pollIdx: 0,
    showPersona: false,
    copied: false,
    votes: {},
    doneMap: {},
    goal: { targetUk: 3, currentMan: 5000, monthlyMan: 150 },
    div: { targetMonMan: 50, yieldPct: 4.5, saveMonMan: 100 }
  };

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"'`]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' }[c];
    });
  }

  function loadLocal() {
    try {
      var vRaw = localStorage.getItem(POLL_KEY);
      if (vRaw) state.votes = JSON.parse(vRaw) || {};
    } catch (e) {}
    try {
      var jRaw = localStorage.getItem(JOURNEY_KEY);
      if (jRaw) state.doneMap = JSON.parse(jRaw) || {};
    } catch (e) {}
    try {
      var gRaw = localStorage.getItem(GOAL_KEY);
      if (gRaw) {
        var gObj = JSON.parse(gRaw);
        if (gObj && Number(gObj.targetUk) > 0) {
          state.goal = {
            targetUk: Number(gObj.targetUk) || 3,
            currentMan: Math.max(0, Number(gObj.currentMan) || 0),
            monthlyMan: Math.max(20, Number(gObj.monthlyMan) || 150)
          };
        }
      }
    } catch (e) {}

    try {
      var pf = JSON.parse(localStorage.getItem('valus_networth_portfolio_v1') || '[]');
      if (Array.isArray(pf) && pf.length > 0) state.doneMap.portfolio = true;
      var wc = JSON.parse(localStorage.getItem('valus_saved_complexes_v1') || '[]');
      if (Array.isArray(wc) && wc.length > 0) state.doneMap.compare = true;
    } catch (e) {}
  }

  function saveVotes() {
    try { localStorage.setItem(POLL_KEY, JSON.stringify(state.votes)); } catch (e) {}
  }

  function saveGoal() {
    try { localStorage.setItem(GOAL_KEY, JSON.stringify(state.goal)); } catch (e) {}
  }

  function markJourneyDone(stepId) {
    if (!stepId) return;
    state.doneMap[stepId] = true;
    try { localStorage.setItem(JOURNEY_KEY, JSON.stringify(state.doneMap)); } catch (e) {}
  }

  function countAnswered() {
    return POLLS.filter(function (p) { return !!state.votes[p.id]; }).length;
  }

  function computePersona() {
    var v = state.votes;
    var reFocus = (v.p1_buy_vs_rent === 'a');
    var aggLoan = (v.p2_budget_limit === 'b');
    var usBias = (v.p3_kr_vs_us === 'b');
    var riskOn = (v.p4_btc_fear === 'b');

    if (reFocus && aggLoan) {
      return {
        badge: '🚀 상급지 레버리지 설계형',
        name: '입지와 갈아타기 속도를 중시하는 실전형',
        desc: '주거 안정과 입지 우위를 동시에 노리는 성향이에요. 금리 변동에 흔들리지 않도록 DSR 원리금 상한선과 부대비용(취득세·복비)을 먼저 숫자로 고정해 두면 훨씬 안전해요.',
        tips: [
          '1단계: 내 연봉·현금으로 2026 스트레스 DSR 통과 상한가와 남는 생활비 확인',
          '2단계: 관심 상급지 2곳의 최근 1년 실거래가와 전세가율을 1:1로 겹쳐 비교'
        ],
        ctaLabel: '내 예산 살 집 역산하기 →',
        ctaHref: './budget-finder.html'
      };
    }
    if (reFocus && !aggLoan) {
      return {
        badge: '🛡️ 안전 실수요 밸런스형',
        name: '생활비 여유를 지키며 내 집을 준비하는 균형형',
        desc: '무리한 영끌보다 매달 남는 현금흐름과 실거주 만족도를 균형 있게 설계하는 성향이에요. 급매·청약·입주물량을 비교해 안전마진이 확실한 구간을 노리기 좋아요.',
        tips: [
          '1단계: 5년 기준 매수 vs 전·월세 총비용 손익분기(연 몇 % 상승) 먼저 확인',
          '2단계: 2026 청약 가점(84점)과 입주물량 많은 지역 급매 리스트 점검'
        ],
        ctaLabel: '매수 vs 전월세 5년 승부 →',
        ctaHref: './tradeup-vs-rent.html'
      };
    }
    if (!reFocus && (usBias || riskOn)) {
      return {
        badge: '📈 글로벌 복리 적립형',
        name: '현금흐름을 금융자산 복리로 굴리는 성장형',
        desc: '집에 묶이는 기회비용을 줄이고 지수 ETF·배당·적립식 자산으로 순자산을 키우는 성향이에요. 절세 계좌(ISA·연금저축)와 주거비 총액을 함께 관리하면 10년 격차가 커져요.',
        tips: [
          '1단계: 월급·저축률·비상금 4대 건강 점수와 또래 순자산 상위 % 확인',
          '2단계: 한/미 16,456종목·ETF 10년 복리 예상 금액 시뮬레이션'
        ],
        ctaLabel: '30초 월급·자산 건강검진 →',
        ctaHref: './money-checkup.html'
      };
    }
    return {
      badge: '💎 현금 방어·기회포착형',
      name: '변동성을 피하고 확실한 저평가 구간을 기다리는 신중형',
      desc: '손실 방어와 현금 유동성을 가장 중시하는 성향이에요. 비상금과 파킹 자산을 지키면서도 시장 온도계가 식었을 때 바로 움직일 수 있게 기준선만 미리 잡아두세요.',
      tips: [
        '1단계: 부동산·주식·비트코인 3초 신호등으로 현재 과열/저평가 위치 점검',
        '2단계: 30초 재무검진으로 1억·3억·5억 도달 시점과 절약 레버 확인'
      ],
      ctaLabel: '3초 시장 신호등 보기 →',
      ctaHref: './decision-board.html'
    };
  }

  function calcMonthsToTarget(currentMan, monthlyMan, targetMan, annualRate) {
    if (currentMan >= targetMan) return 0;
    var r = annualRate / 12;
    var bal = currentMan;
    for (var m = 1; m <= 600; m++) {
      bal = bal * (1 + r) + monthlyMan;
      if (bal >= targetMan) return m;
    }
    return 600;
  }

  function fmtYm(months) {
    if (months <= 0) return '이미 달성!';
    if (months >= 600) return '50년 이상';
    var y = Math.floor(months / 12);
    var m = months % 12;
    if (y === 0) return m + '개월';
    if (m === 0) return y + '년';
    return y + '년 ' + m + '개월';
  }

  function fmtMan(man) {
    var n = Math.round(Number(man) || 0);
    if (n <= 0) return '0원';
    var uk = Math.floor(n / 10000);
    var rem = n % 10000;
    if (uk > 0) return uk + '억' + (rem > 0 ? ' ' + rem.toLocaleString('ko-KR') + '만' : '');
    return rem.toLocaleString('ko-KR') + '만 원';
  }

  function renderLeftBody() {
    if (state.mode === 'div') {
      var dv = state.div;
      var taxRate = 0.154;
      var netYield = (dv.yieldPct / 100) * (1 - taxRate);
      var reqMan = netYield > 0 ? Math.ceil((dv.targetMonMan * 12) / netYield) : 0;
      var reqIsaMan = dv.yieldPct > 0 ? Math.ceil((dv.targetMonMan * 12) / ((dv.yieldPct / 100) * 0.95)) : 0;
      var mToDiv = calcMonthsToTarget(state.goal.currentMan || 0, dv.saveMonMan, reqMan, Math.max(0.04, dv.yieldPct / 100));
      var tiers = [
        { y: 3.0, lbl: '예금·파킹 3%' },
        { y: 4.5, lbl: '배당 ETF 4.5%' },
        { y: 6.5, lbl: '고배당·리츠 6.5%' },
        { y: 9.0, lbl: '커버드콜 9%' }
      ];

      return '<div class="vde-goal-box">' +
        '<div class="vde-goal-targets" role="group" aria-label="목표 월 배당금 선택">' +
          [30, 50, 100, 200].map(function (m) {
            return '<button type="button" class="vde-gt-btn' + (dv.targetMonMan === m ? ' is-active' : '') + '" data-vde-dmon="' + m + '">월 ' + m + '만</button>';
          }).join('') +
        '</div>' +
        '<div class="vde-goal-targets" role="group" aria-label="예상 배당률 선택">' +
          tiers.map(function (t) {
            return '<button type="button" class="vde-gt-btn' + (Math.abs(dv.yieldPct - t.y) < 0.05 ? ' is-active' : '') + '" data-vde-dy="' + t.y + '" style="font-size:0.71rem;">' + esc(t.lbl) + '</button>';
          }).join('') +
        '</div>' +
        '<div class="vde-slider-row">' +
          '<div class="vde-slider-hd"><span>매달 배당주 적립액</span><span class="vde-slider-val">월 ' + dv.saveMonMan.toLocaleString('ko-KR') + '만 원</span></div>' +
          '<input type="range" class="vde-range" id="vde-dsave-rng" min="30" max="500" step="10" value="' + dv.saveMonMan + '" aria-label="매달 배당주 적립액" />' +
        '</div>' +
        '<div class="vde-goal-res">' +
          '<div class="vde-gr-card is-fast">' +
            '<span class="vde-gr-lbl">세후 월 ' + dv.targetMonMan + '만 필요 원금</span>' +
            '<strong class="vde-gr-val">' + esc(fmtMan(reqMan)) + '</strong>' +
            '<span class="vde-gr-sub">배당소득세 15.4% 반영</span>' +
          '</div>' +
          '<div class="vde-gr-card">' +
            '<span class="vde-gr-lbl">ISA·연금 절세 시 필요액</span>' +
            '<strong class="vde-gr-val">' + esc(fmtMan(reqIsaMan)) + '</strong>' +
            '<span class="vde-gr-sub">달성 예상 ' + esc(fmtYm(mToDiv)) + '</span>' +
          '</div>' +
        '</div>' +
        '<div class="vde-goal-diff">' +
          '💡 일반 계좌 대신 <strong>ISA·연금 계좌</strong>를 활용하면 필요 원금을 약 <strong>' + esc(fmtMan(Math.max(0, reqMan - reqIsaMan))) + '</strong> 줄일 수 있어요. (단순 가정 시뮬레이션 · 수익 보장 아님)' +
        '</div>' +
        '<div class="vde-insight-acts">' +
          '<a class="vde-cta-link" href="./dividend-planner.html">💵 배당 12개월 달력·DRIP →</a>' +
          '<a class="vde-next-btn" href="./tax-shield-sim.html" style="text-decoration:none;">💰 ISA·연금 절세 ›</a>' +
        '</div>' +
      '</div>';
    }

    if (state.mode === 'goal') {
      var g = state.goal;
      var targetMan = g.targetUk * 10000;
      var mSafe = calcMonthsToTarget(g.currentMan, g.monthlyMan, targetMan, 0.03);
      var mInv = calcMonthsToTarget(g.currentMan, g.monthlyMan, targetMan, 0.07);
      var savedMonths = Math.max(0, mSafe - mInv);
      var nowY = new Date().getFullYear();
      var yrSafe = mSafe <= 0 ? '달성 완료' : ((nowY + Math.ceil(mSafe / 12)) + '년 예상');
      var yrInv = mInv <= 0 ? '달성 완료' : ((nowY + Math.ceil(mInv / 12)) + '년 예상');

      return '<div class="vde-goal-box">' +
        '<div class="vde-goal-targets" role="group" aria-label="목표 순자산 선택">' +
          [1, 3, 5, 10].map(function (uk) {
            return '<button type="button" class="vde-gt-btn' + (g.targetUk === uk ? ' is-active' : '') + '" data-vde-uk="' + uk + '">목표 ' + uk + '억</button>';
          }).join('') +
        '</div>' +
        '<div class="vde-slider-row">' +
          '<div class="vde-slider-hd"><span>현재 모은 돈</span><span class="vde-slider-val" id="vde-cur-val">' + esc(fmtMan(g.currentMan)) + '</span></div>' +
          '<input type="range" class="vde-range" id="vde-cur-rng" min="0" max="50000" step="500" value="' + g.currentMan + '" aria-label="현재 모은 돈" />' +
        '</div>' +
        '<div class="vde-slider-row">' +
          '<div class="vde-slider-hd"><span>매달 저축·투자액</span><span class="vde-slider-val" id="vde-mon-val">월 ' + g.monthlyMan.toLocaleString('ko-KR') + '만 원</span></div>' +
          '<input type="range" class="vde-range" id="vde-mon-rng" min="30" max="600" step="10" value="' + g.monthlyMan + '" aria-label="매달 저축 투자액" />' +
        '</div>' +
        '<div class="vde-goal-res">' +
          '<div class="vde-gr-card">' +
            '<span class="vde-gr-lbl">예·적금 위주 (연 3% 가정)</span>' +
            '<strong class="vde-gr-val">' + esc(fmtYm(mSafe)) + '</strong>' +
            '<span class="vde-gr-sub">' + esc(yrSafe) + '</span>' +
          '</div>' +
          '<div class="vde-gr-card is-fast">' +
            '<span class="vde-gr-lbl">적립 복리 (연 7% 가정)</span>' +
            '<strong class="vde-gr-val">' + esc(fmtYm(mInv)) + '</strong>' +
            '<span class="vde-gr-sub">' + esc(yrInv) + '</span>' +
          '</div>' +
        '</div>' +
        '<div class="vde-goal-diff">' +
          (mSafe <= 0
            ? '🎉 이미 목표 ' + g.targetUk + '억을 달성했어요! 다음 목표(5억·10억)나 내 돈 살 집을 확인해 보세요.'
            : (savedMonths > 0
              ? '⚡ 복리 차이만으로 <strong>' + esc(fmtYm(savedMonths)) + '</strong> 더 빨리 ' + g.targetUk + '억에 도달하는 시나리오예요. (단순 복리 참고치 · 수익 보장 아님)'
              : '💡 매달 저축액을 30만 원만 늘려도 도달 시점이 크게 앞당겨져요.')) +
        '</div>' +
        '<div class="vde-insight-acts">' +
          '<a class="vde-cta-link" href="./money-checkup.html">🩺 내 월급 30초 건강검진 →</a>' +
          '<a class="vde-next-btn" href="./budget-finder.html" style="text-decoration:none;">🧭 이 돈으로 살 집 찾기 ›</a>' +
        '</div>' +
      '</div>';
    }

    var ansCnt = countAnswered();
    if (state.showPersona && ansCnt >= POLLS.length) {
      var per = computePersona();
      return '<div class="vde-persona">' +
        '<div class="vde-persona-top">' +
          '<span class="vde-persona-badge">' + POLLS.length + '/' + POLLS.length + ' 완료 · 내 돈 성향 리포트</span>' +
          '<button type="button" class="vde-pg-btn" id="vde-back-polls">투표 다시 보기</button>' +
        '</div>' +
        '<h4 class="vde-persona-name">' + esc(per.badge) + '</h4>' +
        '<p class="vde-persona-desc"><strong>' + esc(per.name) + '</strong> — ' + esc(per.desc) + '</p>' +
        '<ul class="vde-persona-tips">' +
          per.tips.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') +
        '</ul>' +
        '<div class="vde-persona-acts">' +
          '<a class="vde-cta-link" href="' + per.ctaHref + '">' + esc(per.ctaLabel) + '</a>' +
          '<button type="button" class="vde-copy-btn" id="vde-copy-persona">' + (state.copied ? '✓ 결과 복사됨!' : '📋 내 성향 요약 복사') + '</button>' +
        '</div>' +
      '</div>';
    }

    var p = POLLS[state.pollIdx] || POLLS[0];
    var picked = state.votes[p.id] || '';
    var optsHtml = p.opts.map(function (o) {
      var isPick = picked === o.k;
      var displayPct = o.base;
      if (picked) {
        displayPct = isPick ? Math.min(92, o.base + 2) : Math.max(8, 100 - Math.min(92, (p.opts.find(function (x) { return x.k === picked; }).base + 2)));
      }
      return '<button type="button" class="vde-opt' + (isPick ? ' is-picked' : '') + '" data-vde-opt="' + o.k + '">' +
        '<span class="vde-opt-bar" style="width:' + (picked ? displayPct : 0) + '%;"></span>' +
        '<span class="vde-opt-row">' +
          '<span class="vde-opt-lbl">' + (isPick ? '✓ ' : '') + esc(o.label) + '</span>' +
          (picked ? ('<span class="vde-opt-pct">' + displayPct + '%</span>') : '<span class="vde-opt-pct" style="color:#8b95a1;font-weight:700;">선택</span>') +
        '</span>' +
      '</button>';
    }).join('');

    var dotsHtml = POLLS.map(function (item, idx) {
      var cls = state.votes[item.id] ? ' is-done' : (idx === state.pollIdx ? ' is-cur' : '');
      return '<span class="vde-dot' + cls + '"></span>';
    }).join('');

    var nextBtnHtml = ansCnt >= POLLS.length
      ? '<button type="button" class="vde-cta-link" style="border:none;cursor:pointer;background:#7c3aed;" id="vde-open-persona">✨ 내 성향 리포트 보기 →</button>'
      : '<button type="button" class="vde-next-btn" id="vde-next-poll">다음 질문 (' + (((state.pollIdx + 1) % POLLS.length) + 1) + '/' + POLLS.length + ') →</button>';

    var insightHtml = picked
      ? ('<div class="vde-insight">' +
          '<div>💡 <strong>데이터 1줄 해설:</strong> ' + esc(p.insight) + '</div>' +
          '<div class="vde-insight-acts">' +
            (p.ctaHref
              ? ('<a class="vde-cta-link" href="' + p.ctaHref + '">' + esc(p.ctaLabel) + '</a>')
              : ('<button type="button" class="vde-cta-link" style="border:none;cursor:pointer;" data-vde-act="' + p.ctaAct + '">' + esc(p.ctaLabel) + '</button>')) +
            nextBtnHtml +
          '</div>' +
        '</div>')
      : '<div class="vde-foot-note">' + POLLS.length + '문항을 가볍게 고르면 <strong>내 재테크·주거 성향 리포트</strong>와 맞춤 행동 2가지를 바로 열어드려요.</div>';

    return '<div class="vde-poll-prog">' +
        '<span>' + (ansCnt >= POLLS.length ? ('🎉 ' + POLLS.length + '문항 완료! 성향 리포트 준비됨') : ('진행률 ' + ansCnt + '/' + POLLS.length + ' · 완료 시 성향 리포트 공개')) + '</span>' +
        '<span class="vde-dots">' + dotsHtml + '</span>' +
      '</div>' +
      '<div class="vde-q-box">' +
        '<div class="vde-q-cat">' + esc(p.cat) + '</div>' +
        '<p class="vde-q-text">' + esc(p.q) + '</p>' +
      '</div>' +
      '<div class="vde-opts">' + optsHtml + '</div>' +
      insightHtml;
  }

  function renderInto(host) {
    if (!host) return;
    loadLocal();

    var doneCnt = JOURNEY_STEPS.filter(function (s) { return !!state.doneMap[s.id]; }).length;
    var pct = Math.round((doneCnt / JOURNEY_STEPS.length) * 100);
    var nextStep = JOURNEY_STEPS.find(function (s) { return !state.doneMap[s.id]; }) || JOURNEY_STEPS[0];

    var stepsHtml = JOURNEY_STEPS.map(function (s, idx) {
      var isDone = !!state.doneMap[s.id];
      return '<a class="vde-step' + (isDone ? ' is-done' : '') + '" href="' + s.href + '" data-vde-step="' + s.id + '">' +
        '<span class="vde-step-l">' +
          '<span class="vde-step-chk">' + (isDone ? '✓' : (idx + 1)) + '</span>' +
          '<span style="min-width:0;"><span class="vde-step-nm">' + esc(s.title) + '</span><span class="vde-step-sub">' + esc(s.sub) + '</span></span>' +
        '</span>' +
        '<span class="vde-step-badge">' + (isDone ? '완료' : (s.time + ' ›')) + '</span>' +
      '</a>';
    }).join('');

    var kickerTxt = state.mode === 'poll' ? '10초 참여' : (state.mode === 'goal' ? '목표 역산' : '현금흐름');
    var titleTxt = state.mode === 'poll' ? '밸런스 투표 · 내 돈 성향' : (state.mode === 'goal' ? '1억~10억 몇 년 걸릴까?' : '매달 배당금 얼마 필요할까?');
    var pagerHtml = state.mode === 'poll'
      ? ('<div class="vde-pager">' +
          '<button type="button" class="vde-pg-btn" id="vde-prev-q" aria-label="이전 질문">‹</button>' +
          '<span class="vde-pg-cnt">' + (state.pollIdx + 1) + ' / ' + POLLS.length + '</span>' +
          '<button type="button" class="vde-pg-btn" id="vde-next-q" aria-label="다음 질문">›</button>' +
        '</div>')
      : ('<span class="vde-pg-cnt">' + (state.mode === 'goal' ? '10초 복리 역산' : '세후 배당 역산') + '</span>');

    host.innerHTML =
      '<div class="vde-grid" aria-label="경제 밸런스 투표, 목표자산·배당 역산기 및 5단계 의사결정 여정">' +
        '<section class="vde-card">' +
          '<div class="vde-head">' +
            '<div class="vde-head-l">' +
              '<span class="vde-kicker">' + kickerTxt + '</span>' +
              '<h3 class="vde-title">' + titleTxt + '</h3>' +
            '</div>' +
            pagerHtml +
          '</div>' +
          '<div class="vde-mode-tabs" role="tablist">' +
            '<button type="button" class="vde-mode-btn' + (state.mode === 'poll' ? ' is-active' : '') + '" data-vde-mode="poll">🔥 성향 투표</button>' +
            '<button type="button" class="vde-mode-btn' + (state.mode === 'goal' ? ' is-active' : '') + '" data-vde-mode="goal">⏱️ 1억~10억</button>' +
            '<button type="button" class="vde-mode-btn' + (state.mode === 'div' ? ' is-active' : '') + '" data-vde-mode="div">💵 월 배당금</button>' +
          '</div>' +
          renderLeftBody() +
        '</section>' +

        '<section class="vde-card">' +
          '<div class="vde-head">' +
            '<div class="vde-head-l">' +
              '<span class="vde-kicker" style="color:#047857;background:#ecfdf5;border-color:#a7f3d0;">5분 완성</span>' +
              '<h3 class="vde-title">내 자산 의사결정 5단계 코스</h3>' +
            '</div>' +
          '</div>' +
          '<div class="vde-prog-wrap">' +
            '<div class="vde-prog-top">' +
              '<span>' + (doneCnt >= JOURNEY_STEPS.length ? '🏆 5단계 모두 완료! 나만의 기준이 완성됐어요' : ('다음 추천: ' + nextStep.title.replace(/^\d+\.\s*/, ''))) + '</span>' +
              '<span class="vde-prog-pct">' + doneCnt + '/' + JOURNEY_STEPS.length + ' (' + pct + '%)</span>' +
            '</div>' +
            '<div class="vde-prog-track"><div class="vde-prog-fill" style="width:' + pct + '%;"></div></div>' +
          '</div>' +
          '<div class="vde-steps">' + stepsHtml + '</div>' +
          '<a class="vde-checkup-bar" href="./money-checkup.html"><span>🩺 보너스 · 내 월급·순자산 30초 종합 건강검진</span><span>100점 진단 ›</span></a>' +
          '<div class="vde-foot-note">※ 모든 선택·진행 기록은 내 기기(브라우저)에만 저장되며 외부 서버로 전송되지 않습니다.</div>' +
        '</section>' +
      '</div>';

    host.querySelectorAll('[data-vde-mode]').forEach(function (btn) {
      btn.onclick = function () {
        state.mode = btn.dataset.vdeMode;
        state.copied = false;
        renderInto(host);
      };
    });

    var p = POLLS[state.pollIdx] || POLLS[0];
    host.querySelectorAll('[data-vde-opt]').forEach(function (btn) {
      btn.onclick = function () {
        state.votes[p.id] = btn.dataset.vdeOpt;
        saveVotes();
        state.copied = false;
        if (countAnswered() >= POLLS.length) {
          state.showPersona = true;
        }
        renderInto(host);
      };
    });

    var prevQ = host.querySelector('#vde-prev-q');
    if (prevQ) prevQ.onclick = function () { state.showPersona = false; state.pollIdx = (state.pollIdx - 1 + POLLS.length) % POLLS.length; renderInto(host); };
    var nextQ = host.querySelector('#vde-next-q');
    if (nextQ) nextQ.onclick = function () { state.showPersona = false; state.pollIdx = (state.pollIdx + 1) % POLLS.length; renderInto(host); };
    var nextPollBtn = host.querySelector('#vde-next-poll');
    if (nextPollBtn) nextPollBtn.onclick = function () { state.pollIdx = (state.pollIdx + 1) % POLLS.length; renderInto(host); };
    var openPer = host.querySelector('#vde-open-persona');
    if (openPer) openPer.onclick = function () { state.showPersona = true; renderInto(host); };
    var backPolls = host.querySelector('#vde-back-polls');
    if (backPolls) backPolls.onclick = function () { state.showPersona = false; renderInto(host); };

    var copyPer = host.querySelector('#vde-copy-persona');
    if (copyPer) {
      copyPer.onclick = function () {
        var per = computePersona();
        var txt = '[VALUS 내 돈 성향 진단] ' + per.badge + ' (' + per.name + ')\n- ' + per.tips.join('\n- ');
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(txt).catch(function () {});
        }
        state.copied = true;
        renderInto(host);
      };
    }

    host.querySelectorAll('[data-vde-uk]').forEach(function (btn) {
      btn.onclick = function () {
        state.goal.targetUk = Number(btn.dataset.vdeUk) || 3;
        saveGoal();
        renderInto(host);
      };
    });
    var curRng = host.querySelector('#vde-cur-rng');
    if (curRng) {
      curRng.oninput = function () {
        state.goal.currentMan = Number(curRng.value) || 0;
        saveGoal();
        renderInto(host);
      };
    }
    var monRng = host.querySelector('#vde-mon-rng');
    if (monRng) {
      monRng.oninput = function () {
        state.goal.monthlyMan = Number(monRng.value) || 150;
        saveGoal();
        renderInto(host);
      };
    }
    host.querySelectorAll('[data-vde-dmon]').forEach(function (btn) {
      btn.onclick = function () {
        state.div.targetMonMan = Number(btn.dataset.vdeDmon) || 50;
        renderInto(host);
      };
    });
    host.querySelectorAll('[data-vde-dy]').forEach(function (btn) {
      btn.onclick = function () {
        state.div.yieldPct = Number(btn.dataset.vdeDy) || 4.5;
        renderInto(host);
      };
    });
    var dSaveRng = host.querySelector('#vde-dsave-rng');
    if (dSaveRng) {
      dSaveRng.oninput = function () {
        state.div.saveMonMan = Number(dSaveRng.value) || 100;
        renderInto(host);
      };
    }

    host.querySelectorAll('[data-vde-act]').forEach(function (btn) {
      btn.onclick = function () {
        if (typeof window.jumpToCategory === 'function') window.jumpToCategory(btn.dataset.vdeAct);
      };
    });
    host.querySelectorAll('[data-vde-step]').forEach(function (a) {
      a.addEventListener('click', function () {
        markJourneyDone(a.dataset.vdeStep);
      });
    });
  }

  function mount(target) {
    var el = typeof target === 'string' ? document.getElementById(target) : target;
    if (!el) return;
    renderInto(el);
  }

  window.ValusDwellEngine = {
    mount: mount,
    markDone: markJourneyDone
  };

  window.addEventListener('DOMContentLoaded', function () {
    var el = document.getElementById('valus-dwell-mount');
    if (el) mount(el);
    var feed = document.getElementById('vtoss-home-feed');
    if (feed && typeof MutationObserver !== 'undefined') {
      var mo = new MutationObserver(function () {
        var m = document.getElementById('valus-dwell-mount');
        if (m && !m.querySelector('.vde-grid')) renderInto(m);
      });
      mo.observe(feed, { childList: true });
    }
  });
})();
