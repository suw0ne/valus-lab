/**
 * VALUS LAB v94.0 — 전 서브페이지 심리스 '다음 이어보기' 여정 바 & 자동 진행률 트래커
 * - 방문한 핵심 도구 페이지를 localStorage["valus_journey_progress_v1"]에 자동 기록(홈 5단계 코스와 실시간 동기화)
 * - 현재 페이지 하단에 맥락별 추천 다음 도구 3종 카드를 자동 배치해 데드엔드(이탈) 0% 구현
 * - 0원 · 100% 브라우저 로컬 · CSP 'self' 준수
 */
(function () {
  'use strict';

  if (window.ValusNextJourney) return;

  var JOURNEY_KEY = 'valus_journey_progress_v1';
  var PINS_KEY = 'valus_hub_pins_v1';
  var RECENT_KEY = 'valus_hub_recent_v1';
  var CORE_IDS = ['signal', 'budget', 'compare', 'tradeup', 'portfolio'];
  var CHO = ['ㄱ','ㄲ','ㄴ','ㄷ','ㄸ','ㄹ','ㅁ','ㅂ','ㅃ','ㅅ','ㅆ','ㅇ','ㅈ','ㅉ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ'];

  var PAGE_MAP = {
    'decision-board.html': {
      stepId: 'signal',
      next: [
        { stepId: 'budget', title: '🧭 내 돈으로 살 수 있는 집', sub: '지금 금리·DSR 기준으로 살 수 있는 전국 단지와 남는 생활비 판정', href: './budget-finder.html', cta: '1분 만에 찾기 →' },
        { stepId: 'tradeup', title: '🔄 매수 vs 전월세 5년 승부', sub: '같은 월예산으로 5년 뒤 통장에 남는 순자산 직접 비교', href: './tradeup-vs-rent.html', cta: '5년 승부 보기 →' },
        { stepId: 'portfolio', title: '💼 내 통합 순자산 점검', sub: '부동산·주식·코인·대출을 한 화면에 모아 LTV 확인', href: './portfolio.html', cta: '내 순자산 보기 →' }
      ]
    },
    'budget-finder.html': {
      stepId: 'budget',
      next: [
        { stepId: 'compare', title: '⚖️ 후보 단지 1:1 가격 겹쳐보기', sub: '고른 단지 2곳의 1년 실거래 추이·전세가율을 한눈에 비교', href: './compare-rankings.html', cta: '1:1 비교하기 →' },
        { stepId: 'tradeup', title: '🔄 매수 vs 전월세 5년 승부', sub: '지금 매수할지, 전세 살며 투자할지 손익분기 상승률 계산', href: './tradeup-vs-rent.html', cta: '승부 판정하기 →' },
        { stepId: 'cheongyak', title: '📅 2026 청약 · 입주 달력', sub: '내 청약 가점(84점)과 현금으로 노릴 단지·입주물량 확인', href: './cheongyak-radar.html', cta: '청약 달력 보기 →' }
      ]
    },
    'compare-rankings.html': {
      stepId: 'compare',
      next: [
        { stepId: 'tradeup', title: '🔄 매수 vs 전월세 · 갈아타기', sub: '비교한 단지로 갈아탈 때 양도세·취득세·1·2·3 비과세 판정', href: './tradeup-vs-rent.html', cta: '갈아타기 계산 →' },
        { stepId: 'budget', title: '🧭 내 예산 맞춤 단지 역탐색', sub: '내 현금·연봉에서 출발해 매달 남는 생활비까지 1초 판정', href: './budget-finder.html', cta: '내 예산 대입 →' },
        { stepId: 'portfolio', title: '💼 내 통합 순자산 포트폴리오', sub: '보유 아파트 실거래가와 주식·코인을 한 번에 합산 관리', href: './portfolio.html', cta: '포트폴리오 열기 →' }
      ]
    },
    'tradeup-vs-rent.html': {
      stepId: 'tradeup',
      next: [
        { stepId: 'portfolio', title: '💼 내 통합 순자산 포트폴리오', sub: '현재 총자산·대출·LTV와 월 현금흐름을 100% 로컬 점검', href: './portfolio.html', cta: '순자산 점검 →' },
        { stepId: 'budget', title: '🧭 내 돈으로 살 수 있는 집', sub: '전국 43,973개 실제 실거래 중 내 예산 안전권 단지 매칭', href: './budget-finder.html', cta: '안전권 단지 보기 →' },
        { stepId: 'signal', title: '🚦 오늘의 쉬운 지표 신호등', sub: '금리·환율·증시·부동산 체온을 3초 신호등으로 확인', href: './decision-board.html', cta: '신호등 보기 →' }
      ]
    },
    'portfolio.html': {
      stepId: 'portfolio',
      next: [
        { stepId: 'budget', title: '🧭 내 순자산으로 살 수 있는 집', sub: '방금 정리한 순자산·현금을 1클릭으로 불러와 매수력 역산', href: './budget-finder.html', cta: '1클릭 연동하기 →' },
        { stepId: 'tradeup', title: '🔄 1주택 갈아타기 · 1·2·3 비과세', sub: '내 보유 집에서 상급지로 옮길 때 세금과 숨통 자동 계산', href: './tradeup-vs-rent.html', cta: '갈아타기 판정 →' },
        { stepId: 'signal', title: '🚦 오늘의 쉬운 지표 신호등', sub: '내 자산 배분 비중을 점검할 오늘의 시장 국면 3초 요약', href: './decision-board.html', cta: '시장 국면 보기 →' }
      ]
    },
    'cheongyak-radar.html': {
      stepId: 'cheongyak',
      next: [
        { stepId: 'budget', title: '🧭 기존 아파트 vs 청약 예산 비교', sub: '같은 현금으로 바로 입주 가능한 전국 4.4만 기존 단지 역탐색', href: './budget-finder.html', cta: '기존 단지 비교 →' },
        { stepId: 'compare', title: '⚖️ 인근 대장 단지 1:1 비교', sub: '청약 단지 주변 아파트 실거래 추이와 신고가·급락 순위 확인', href: './compare-rankings.html', cta: '주변 시세 비교 →' },
        { stepId: 'tradeup', title: '🔄 매수 vs 전월세 5년 승부', sub: '청약 대기(전세) vs 즉시 매수 5년 뒤 순자산 차이 계산', href: './tradeup-vs-rent.html', cta: '5년 승부 계산 →' }
      ]
    },
    'nationwide-trades.html': {
      stepId: 'compare',
      next: [
        { stepId: 'compare', title: '⚖️ 아파트 1:1 겹쳐보기 · TOP 80', sub: '관심 단지 2곳 실거래 그래프 겹쳐보기 및 전국 신고가·급락 순위', href: './compare-rankings.html', cta: '1:1 비교하기 →' },
        { stepId: 'budget', title: '🧭 내 돈으로 살 수 있는 집', sub: '내 현금·연봉으로 살 수 있는 안전권 단지만 자동으로 추려보기', href: './budget-finder.html', cta: '내 예산 대입 →' },
        { stepId: 'tradeup', title: '🔄 매수 vs 전월세 5년 승부', sub: '조회한 단지 가격으로 매수·전세·월세 5년 순자산 비교', href: './tradeup-vs-rent.html', cta: '5년 승부 보기 →' }
      ]
    },
    'money-checkup.html': {
      stepId: 'portfolio',
      next: [
        { stepId: 'portfolio', title: '💼 내 통합 순자산 포트폴리오', sub: '방금 진단한 순자산을 부동산·주식·코인별로 자세히 등록 관리', href: './portfolio.html', cta: '순자산 등록하기 →' },
        { stepId: 'budget', title: '🧭 내 돈으로 살 수 있는 집', sub: '내 월급·현금으로 무리 없는 전국 아파트와 남는 생활비 판정', href: './budget-finder.html', cta: '살 수 있는 집 →' },
        { stepId: 'tradeup', title: '🔄 매수 vs 전월세 5년 승부', sub: '현재 저축 페이스로 매수·전세·월세 5년 뒤 순자산 격차 비교', href: './tradeup-vs-rent.html', cta: '5년 승부 보기 →' }
      ]
    },
    'watchlist-briefing.html': {
      stepId: 'signal',
      next: [
        { stepId: 'compare', title: '⚖️ 찜한 단지 1:1 겹쳐보기', sub: '브리핑에서 골라낸 아파트 2곳의 1년 실거래가 추이 비교', href: './compare-rankings.html', cta: '1:1 비교하기 →' },
        { stepId: 'portfolio', title: '💼 내 통합 순자산 포트폴리오', sub: '관심 단지·종목과 보유 자산을 한 화면에 모아 LTV 점검', href: './portfolio.html', cta: '순자산 열기 →' },
        { stepId: 'budget', title: '🧭 내 돈으로 살 수 있는 집', sub: '목표가에 가까워진 단지가 내 DSR·생활비 안전권인지 즉시 판정', href: './budget-finder.html', cta: '예산 확인하기 →' }
      ]
    },
    'tax-shield-sim.html': {
      stepId: 'portfolio',
      next: [
        { stepId: 'portfolio', title: '💼 내 통합 순자산 포트폴리오', sub: 'ISA·연금·IRP 잔고와 부동산·주식을 한 화면에 모아 자산 비중 점검', href: './portfolio.html', cta: '순자산 열기 →' },
        { stepId: 'budget', title: '🩺 내 월급·자산 30초 건강검진', sub: '절세 계좌에 넣을 여력과 또래 순자산 상위 %를 100점 점수로 진단', href: './money-checkup.html', cta: '30초 검진 →' },
        { stepId: 'tradeup', title: '🔄 매수 vs 전월세 5년 승부', sub: '절세 계좌 적립 투자(연 7%) vs 내 집 매수 5년 뒤 순자산 차이 계산', href: './tradeup-vs-rent.html', cta: '5년 승부 보기 →' }
      ]
    },
    'easy-glossary.html': {
      stepId: 'signal',
      next: [
        { stepId: 'signal', title: '🚦 오늘의 3초 쉬운 지표 신호등', sub: '방금 익힌 금리·환율·물가 용어로 오늘 시장 체온을 3초 만에 판독', href: './decision-board.html', cta: '3초 신호등 →' },
        { stepId: 'budget', title: '🧭 내 돈으로 살 수 있는 집', sub: '스트레스 DSR·취득세 계산을 내 연봉·현금으로 바로 시뮬레이션', href: './budget-finder.html', cta: '살 집 찾기 →' },
        { stepId: 'portfolio', title: '💰 ISA·연금·IRP 절세 복리', sub: 'ISA·연금저축·IRP 절세 규정을 내 월 투자금으로 1초 비교', href: './tax-shield-sim.html', cta: '절세 계산 →' }
      ]
    },
    'loan-refinance.html': {
      stepId: 'budget',
      next: [
        { stepId: 'portfolio', title: '💼 내 통합 순자산 포트폴리오', sub: '대출 갈아타기 후 줄어든 이자와 총부채·LTV를 한 화면에 통합 관리', href: './portfolio.html', cta: '순자산 점검 →' },
        { stepId: 'budget', title: '🩺 내 월급·자산 30초 건강검진', sub: '줄어든 월 원리금이 내 주거비 부담률과 10년 자산 곡선에 주는 효과 확인', href: './money-checkup.html', cta: '30초 검진 →' },
        { stepId: 'tradeup', title: '🔄 매수 vs 전월세 · 갈아타기', sub: '낮아진 주담대 금리 기준으로 5년 순자산 승부와 상급지 갈아타기 판정', href: './tradeup-vs-rent.html', cta: '갈아타기 계산 →' }
      ]
    },
    'retire-cashflow.html': {
      stepId: 'portfolio',
      next: [
        { stepId: 'portfolio', title: '💰 ISA·연금·IRP 절세 복리', sub: '은퇴 전 연금저축·IRP·ISA 최적 납입으로 노후 자산 수천만 원 키우기', href: './tax-shield-sim.html', cta: '절세 시뮬 →' },
        { stepId: 'portfolio', title: '💼 내 통합 순자산 포트폴리오', sub: '현재 금융자산과 보유 자가 시세를 등록해 은퇴 시뮬레이터와 1클릭 연동', href: './portfolio.html', cta: '순자산 관리 →' },
        { stepId: 'budget', title: '🏦 대출 갈아타기 · 중도상환', sub: '은퇴 전 주담대 이자를 줄여 매달 노후 저축 여력을 늘리는 손익 계산', href: './loan-refinance.html', cta: '이자 절감 →' }
      ]
    },
    'salary-tax.html': {
      stepId: 'portfolio',
      next: [
        { stepId: 'portfolio', title: '💰 ISA·연금·IRP 절세 복리', sub: '방금 확인한 연말정산 환급액과 금융소득 2천만 초과분을 절세 계좌로 방어', href: './tax-shield-sim.html', cta: '절세 최적화 →' },
        { stepId: 'portfolio', title: '🩺 30초 월급·자산 건강검진', sub: '내 세후 월 실수령액 기준으로 저축률·주거비·또래 상위 % 즉시 진단', href: './money-checkup.html', cta: '30초 검진 →' },
        { stepId: 'budget', title: '🧭 내 돈으로 살 수 있는 집', sub: '내 연봉·실수령액 기준으로 무리 없는 전국 4.4만 아파트와 남는 생활비 역산', href: './budget-finder.html', cta: '살 집 찾기 →' }
      ]
    },
    'jeonse-safety.html': {
      stepId: 'budget',
      next: [
        { stepId: 'tradeup', title: '🔄 매수 vs 전월세 5년 승부', sub: '전세 위험을 피할 반전세·전세 vs 매매 5년 뒤 순자산 격차 직접 비교', href: './tradeup-vs-rent.html', cta: '5년 승부 보기 →' },
        { stepId: 'budget', title: '🧭 내 돈으로 살 수 있는 집', sub: '지금 전세 보증금 + 대출로 차라리 매수할 수 있는 전국 안전권 단지 탐색', href: './budget-finder.html', cta: '매수 가능 집 →' },
        { stepId: 'budget', title: '🏦 대출 갈아타기 · 중도상환', sub: '전세대출·주담대 금리 인하 시 월 이자 절감액과 손익분기 개월 즉시 계산', href: './loan-refinance.html', cta: '이자 절감 계산 →' }
      ]
    },
    'property-gift-tax.html': {
      stepId: 'portfolio',
      next: [
        { stepId: 'tradeup', title: '🔄 매수 vs 전월세 · 갈아타기', sub: '보유세와 함께 갈아타기 양도세·취득세·1·2·3 비과세 조건까지 1초 점검', href: './tradeup-vs-rent.html', cta: '갈아타기 계산 →' },
        { stepId: 'portfolio', title: '🧾 2026 연봉 실수령 · 연말정산', sub: '보유세·증여세 외 근로·배당·이자 소득세(2천만 건보료)까지 한 번에 진단', href: './salary-tax.html', cta: '소득세 진단 →' },
        { stepId: 'portfolio', title: '💼 내 통합 순자산 포트폴리오', sub: '보유 부동산·금융자산·부채를 등록해 전체 순자산과 세후 현금흐름 관리', href: './portfolio.html', cta: '순자산 관리 →' }
      ]
    },
    'dividend-planner.html': {
      stepId: 'portfolio',
      next: [
        { stepId: 'portfolio', title: '💰 ISA·연금·IRP 절세 복리', sub: '연 2,000만 금융소득종합과세를 피하는 ISA·연금저축·IRP 최적 납입 비교', href: './tax-shield-sim.html', cta: '절세 최적화 →' },
        { stepId: 'portfolio', title: '🌅 은퇴·FIRE 100세 현금흐름', sub: '월배당 포트폴리오 + 국민연금 + 주택연금으로 100세 노후 현금흐름 시뮬레이션', href: './retire-cashflow.html', cta: '100세 시뮬 →' },
        { stepId: 'portfolio', title: '🧾 2026 연봉·금융소득 2천만 진단', sub: '내 연봉 실수령액과 배당 합산 종합과세·건보료 피부양자 경보 확인', href: './salary-tax.html', cta: '종합과세 진단 →' }
      ]
    },
    'moving-cost-checklist.html': {
      stepId: 'budget',
      next: [
        { stepId: 'budget', title: '🧭 내 돈으로 살 수 있는 집', sub: '부대비용까지 뺀 진짜 보유 현금으로 살 수 있는 전국 4.4만 단지 역탐색', href: './budget-finder.html', cta: '안전권 단지 →' },
        { stepId: 'budget', title: '🛡️ 전세 안전진단 · HUG 126%', sub: '전세 이사라면 계약 전 깡통전세·보증보험·반전세 적정성 1초 판정', href: './jeonse-safety.html', cta: '전세 진단 →' },
        { stepId: 'portfolio', title: '🏛️ 2026 보유세 · 가족 증여세', sub: '입주 후 매년 내야 할 재산세·종부세(단독 vs 부부 공동명의)까지 미리 계산', href: './property-gift-tax.html', cta: '보유세 계산 →' }
      ]
    },
    'debt-diet-planner.html': {
      stepId: 'budget',
      next: [
        { stepId: 'budget', title: '🧭 내 돈으로 살 수 있는 집', sub: '방금 회복한 주담대 DSR 한도를 반영해 살 수 있는 전국 4.4만 단지 재탐색', href: './budget-finder.html', cta: '회복 한도 적용 →' },
        { stepId: 'budget', title: '🏦 대출 갈아타기 · 중도상환', sub: '남은 대출의 금리를 낮추거나 중도상환할 때 총이자 절감과 본전 개월 계산', href: './loan-refinance.html', cta: '대환 계산 →' },
        { stepId: 'portfolio', title: '🩺 30초 월급·자산 건강검진', sub: '부채 정리 후 내 순자산 점수와 또래 상위 % 변화를 100점 점수로 진단', href: './money-checkup.html', cta: '30초 검진 →' }
      ]
    },
    'child-wealth-plan.html': {
      stepId: 'portfolio',
      next: [
        { stepId: 'portfolio', title: '🏛️ 2026 보유세 · 가족 증여세', sub: '배우자 6억·성인 자녀 5천·혼인·출산 1.5억 공제 및 공동명의 절세 정밀 비교', href: './property-gift-tax.html', cta: '가족 증여 정밀 →' },
        { stepId: 'portfolio', title: '💰 ISA·연금·IRP 절세 복리', sub: '자녀 증여와 함께 부모 본인 연말정산 환급·비과세 복리를 극대화하는 순서', href: './tax-shield-sim.html', cta: '절세 복리 보기 →' },
        { stepId: 'portfolio', title: '🌅 은퇴·FIRE 100세 현금흐름', sub: '자녀 교육비 3억 지출 후 부모 노후 3층 연금과 100세 생애 자금 균형 점검', href: './retire-cashflow.html', cta: '노후 현금흐름 →' }
      ]
    },
    'policy-loan-fit.html': {
      stepId: 'budget',
      next: [
        { stepId: 'budget', title: '🧭 내 돈으로 살 수 있는 집', sub: '방금 판정받은 신생아특례·디딤돌 한도로 매수 가능한 전국 4.4만 단지 역탐색', href: './budget-finder.html', cta: '한도별 단지 보기 →' },
        { stepId: 'budget', title: '✂️ 다중 부채 탈출 · DSR 회복', sub: '기존 마통·신용대출 정리로 주담대 한도와 월 상환 여력을 얼마나 늘릴지 계산', href: './debt-diet-planner.html', cta: 'DSR 회복 계산 →' },
        { stepId: 'budget', title: '🛡️ 전세 안전진단 · HUG 126%', sub: '버팀목 전세대출 실행 전 깡통전세·보증보험 통과 여부와 특약을 10초 진단', href: './jeonse-safety.html', cta: '전세 안전 진단 →' }
      ]
    },
    'auto-lease-vs-buy.html': {
      stepId: 'budget',
      next: [
        { stepId: 'budget', title: '✂️ 다중 부채 탈출 · DSR 회복', sub: '자동차 할부·리스가 내 주담대 DSR 한도를 얼마나 깎는지 부채 정리 순서까지 역산', href: './debt-diet-planner.html', cta: 'DSR 회복 계산 →' },
        { stepId: 'portfolio', title: '🩺 30초 월급·자산 건강검진', sub: '차량 월 총지출을 포함했을 때 내 저축률과 또래 순자산 상위 % 변화 진단', href: './money-checkup.html', cta: '30초 검진 →' },
        { stepId: 'budget', title: '🏦 2026 신생아특례·디딤돌·버팀목', sub: '차값 지출 전 내 집 마련 정책대출 자격과 순자산 한도 통과 여부를 먼저 확인', href: './policy-loan-fit.html', cta: '정책대출 판정 →' }
      ]
    },
    'severance-irp-tax.html': {
      stepId: 'portfolio',
      next: [
        { stepId: 'portfolio', title: '🏥 퇴사·은퇴 지역건보료 · 피부양자', sub: '퇴직 후 지역가입자 건보료 폭탄과 임의계속가입 36개월 절감·피부양자 탈락 1초 판정', href: './health-ins-regional.html', cta: '건보료 판정 →' },
        { stepId: 'portfolio', title: '🌅 은퇴·FIRE 100세 현금흐름', sub: '방금 계산한 IRP 퇴직연금과 국민연금·주택연금을 합쳐 100세 월 현금흐름 설계', href: './retire-cashflow.html', cta: '100세 현금흐름 →' },
        { stepId: 'portfolio', title: '💰 ISA·연금·IRP 절세 복리', sub: '퇴직금 수령용 IRP 외에 추가 세액공제(연 900만)와 ISA 비과세 한도 최적화', href: './tax-shield-sim.html', cta: '절세 복리 계산 →' }
      ]
    },
    'health-ins-regional.html': {
      stepId: 'portfolio',
      next: [
        { stepId: 'portfolio', title: '💼 퇴직금 실수령 · IRP 30~40% 감면', sub: '퇴사·은퇴 직전 퇴직금 일시금 vs IRP 연금 절세 및 DB/DC 수익률 격차 확인', href: './severance-irp-tax.html', cta: '퇴직금·IRP 계산 →' },
        { stepId: 'portfolio', title: '🏛️ 2026 보유세 · 가족 증여세', sub: '피부양자 재산과표(5.4억) 초과 시 부부 공동명의 지분 분산 절세 효과 계산', href: './property-gift-tax.html', cta: '공동명의 비교 →' },
        { stepId: 'portfolio', title: '📜 2026 상속세 4대 공제 · 사전증여', sub: '일괄 5억·배우자 30억·금융 2억·동거주택 6억 공제 및 10년 사전증여 절세 비교', href: './inheritance-tax-sim.html', cta: '상속세 비교 →' }
      ]
    },
    'inheritance-tax-sim.html': {
      stepId: 'portfolio',
      next: [
        { stepId: 'portfolio', title: '🏛️ 2026 보유세 · 가족 증여세', sub: '배우자 6억·성인 자녀 5천·혼인공제 1.5억 및 부부 공동명의 절세 정밀 계산', href: './property-gift-tax.html', cta: '가족 증여 정밀 →' },
        { stepId: 'budget', title: '🏠 2026 부동산 양도세 · 장특 80%', sub: '1주택 12억 비과세 초과분 · 공동명의 절세 · 2주택 일반/중과 비교 및 필요경비 체크', href: './realty-capital-gains.html', cta: '양도세 계산 →' },
        { stepId: 'portfolio', title: '👶 자녀 증여 1억+ · 부모급여·교육비', sub: '0세·10세·20세 비과세 증여 10년 주기로 상속재산을 미리 합법 분산하는 복리 플랜', href: './child-wealth-plan.html', cta: '자녀 증여 플랜 →' }
      ]
    },
    'realty-capital-gains.html': {
      stepId: 'tradeup',
      next: [
        { stepId: 'tradeup', title: '🔄 매수 vs 전월세 · 갈아타기', sub: '일시적 2주택 1·2·3 비과세 타임라인과 5년 순자산 승부를 함께 판정', href: './tradeup-vs-rent.html', cta: '갈아타기 판정 →' },
        { stepId: 'portfolio', title: '🏛️ 2026 보유세 · 가족 증여세', sub: '매도 대신 보유·부부 공동명의 증여 시 보유세·증여세 절세액 1초 비교', href: './property-gift-tax.html', cta: '보유·증여세 →' },
        { stepId: 'budget', title: '🚚 집 살 때·이사 숨은 부대비용', sub: '매도 후 새 집으로 옮길 때 취득세·복비·등기·올수리 현금 총비용 점검', href: './moving-cost-checklist.html', cta: '이사 총비용 →' }
      ]
    },
    'freelancer-tax-sim.html': {
      stepId: 'portfolio',
      next: [
        { stepId: 'portfolio', title: '🧾 2026 연봉 실수령 · 연말정산', sub: '직장인 N잡러라면 근로소득 합산 세율 구간과 4대보험 실수령액까지 함께 비교', href: './salary-tax.html', cta: '연봉·합산세율 →' },
        { stepId: 'portfolio', title: '💰 ISA·연금·IRP 절세 복리', sub: '노란우산공제에 이어 연금저축·IRP 세액공제 900만 한도와 10년 복리 비교', href: './tax-shield-sim.html', cta: '절세 복리 보기 →' },
        { stepId: 'portfolio', title: '🏥 퇴사·은퇴 지역건보료 · 피부양자', sub: '프리랜서 지역가입자 건보료와 월급 외 소득 2,000만 초과 추가 건보료 1초 판정', href: './health-ins-regional.html', cta: '건보료 판정 →' }
      ]
    },
    'parental-unemp-benefit.html': {
      stepId: 'portfolio',
      next: [
        { stepId: 'portfolio', title: '👶 자녀 증여 1억+ · 부모급여·교육비', sub: '육아휴직급여와 함께 부모급여·아동수당 및 0·10·20세 비과세 증여 복리 플랜 확인', href: './child-wealth-plan.html', cta: '자녀자산 플랜 →' },
        { stepId: 'portfolio', title: '💼 퇴직금 실수령 · IRP 30~40% 감면', sub: '실업급여 수급 전후 퇴직금 일시금 vs IRP 연금 절세 및 퇴직소득세 즉시 계산', href: './severance-irp-tax.html', cta: '퇴직금·IRP 계산 →' },
        { stepId: 'portfolio', title: '🏥 퇴사·은퇴 지역건보료 · 피부양자', sub: '퇴사 후 지역가입자 건보료 폭탄과 임의계속가입 36개월 절감·피부양자 탈락 판정', href: './health-ins-regional.html', cta: '건보료 판정 →' }
      ]
    },
    'credit-card-tax-refund.html': {
      stepId: 'portfolio',
      next: [
        { stepId: 'portfolio', title: '🧾 2026 연봉 실수령 · 연말정산', sub: '카드 소득공제에 이어 4대보험·세후 실수령액과 종합 연말정산 환급액까지 통합 진단', href: './salary-tax.html', cta: '연봉·연말정산 →' },
        { stepId: 'portfolio', title: '💰 ISA·연금·IRP 절세 복리', sub: '카드 공제 한도를 다 채웠다면 연금저축·IRP 연 900만 세액공제로 환급액 극대화', href: './tax-shield-sim.html', cta: '절세 계좌 보기 →' },
        { stepId: 'portfolio', title: '🧾 2026 3.3% 프리랜서·N잡러 종소세', sub: '월급 외 N잡·부업 소득이 있다면 5월 종합소득세 합산세율과 노란우산 절세까지 점검', href: './freelancer-tax-sim.html', cta: '3.3% 종소세 →' }
      ]
    },
    'housing-tax-deduct.html': {
      stepId: 'budget',
      next: [
        { stepId: 'portfolio', title: '💳 2026 신용·체크 25% 카드 소득공제', sub: '주거 4대 공제와 함께 카드 25% 황금비율·맞벌이 몰아주기로 연말정산 환급액 극대화', href: './credit-card-tax-refund.html', cta: '카드 공제 계산 →' },
        { stepId: 'budget', title: '🛡️ 전세 안전진단 · HUG 126%', sub: '전세대출 원리금 공제 전 보증금 안전성·HUG 반환보증·반전세 전환율 1초 진단', href: './jeonse-safety.html', cta: '전세 안전 진단 →' },
        { stepId: 'portfolio', title: '🧾 2026 연봉 실수령 · 연말정산', sub: '4대 주거공제 + 카드공제 + 인적공제를 모두 합산한 내 최종 세후 월급·환급 점검', href: './salary-tax.html', cta: '연봉·연말정산 →' }
      ]
    },
    'etf-isa-compare.html': {
      stepId: 'portfolio',
      next: [
        { stepId: 'portfolio', title: '💰 ISA·연금·IRP 절세 복리', sub: '미국 ETF 절세 승부에 이어 연말정산 세액공제 900만 한도와 10년 최적 납입 순서 계산', href: './tax-shield-sim.html', cta: '절세 복리 보기 →' },
        { stepId: 'portfolio', title: '💵 배당 월세 · 12개월 캘린더', sub: '배당 ETF 포트폴리오의 월 배당금·DRIP 재투자 눈덩이·연 2천만 종합과세 경보 확인', href: './dividend-planner.html', cta: '배당 캘린더 →' },
        { stepId: 'portfolio', title: '💼 내 통합 순자산 포트폴리오', sub: '보유 ETF·주식·부동산·대출을 한 화면에 모아 자산 비중과 순자산 성장 추적', href: './portfolio.html', cta: '순자산 열기 →' }
      ]
    },
    'national-pension-timing.html': {
      stepId: 'portfolio',
      next: [
        { stepId: 'portfolio', title: '🌅 은퇴·FIRE 100세 현금흐름', sub: '국민연금 수령 시점과 퇴직연금·주택연금을 합쳐 100세 월 현금흐름 곡선 시뮬레이션', href: './retire-cashflow.html', cta: '100세 현금흐름 →' },
        { stepId: 'portfolio', title: '🏥 퇴사·은퇴 지역건보료 · 피부양자', sub: '연기연금으로 공적연금 연 2,000만 초과 시 피부양자 탈락과 지역건보료 변동 1초 판정', href: './health-ins-regional.html', cta: '건보료 판정 →' },
        { stepId: 'portfolio', title: '💼 퇴직금 실수령 · IRP 30~40% 감면', sub: '국민연금 공백기(소득 크레바스)를 IRP 퇴직연금 30~40% 감면 수령으로 연결 설계', href: './severance-irp-tax.html', cta: '퇴직금·IRP →' }
      ]
    },
    'auction-yield-sim.html': {
      stepId: 'budget',
      next: [
        { stepId: 'compare', title: '🗺️ 전국 43,973 실거래 조회', sub: '입찰 전 해당 아파트·인근 단지의 최근 1년 실제 급매·실거래가를 먼저 확인', href: './nationwide-trades.html', cta: '주변 실거래 →' },
        { stepId: 'budget', title: '🧭 내 돈으로 살 수 있는 집', sub: '경락잔금대출과 일반 주담대 DSR 한도·월 원리금 여유생활비 기준 동시 점검', href: './budget-finder.html', cta: '내 예산 대입 →' },
        { stepId: 'tradeup', title: '📊 2026 부동산 양도세 · 장특 80%', sub: '낙찰 후 단기 매도(66~77%) vs 2년 보유 일반과세·1주택 비과세 세후 수익 비교', href: './realty-capital-gains.html', cta: '양도세 비교 →' }
      ]
    },
    'rebuild-feasibility.html': {
      stepId: 'tradeup',
      next: [
        { stepId: 'tradeup', title: '🏙️ 재개발 입주권(P)·권리가액 vs 일반분양', sub: '프리미엄(P)·권리가액·이주비 이자까지 반영해 조합원 입주권과 일반분양 손익 비교', href: './reconstruction-contrib-sim.html', cta: '입주권 손익 →' },
        { stepId: 'compare', title: '🗺️ 전국 43,973 실거래 조회', sub: '재건축·리모델링 추진 단지와 인근 신축 대장 단지의 실제 실거래 시세 비교', href: './nationwide-trades.html', cta: '인근 신축 시세 →' },
        { stepId: 'tradeup', title: '📊 2026 부동산 양도세 · 장특 80%', sub: '조합원 입주권·재건축 주택 매도 시 1주택 12억 비과세 초과분과 장특공제 계산', href: './realty-capital-gains.html', cta: '양도세 계산 →' }
      ]
    },
    'reconstruction-contrib-sim.html': {
      stepId: 'tradeup',
      next: [
        { stepId: 'tradeup', title: '🏗️ 재건축 vs 리모델링 공사비 민감도', sub: '대지지분·용적률·평당 공사비(650~1,150만) 변화에 따른 분담금·재초환 비교', href: './rebuild-feasibility.html', cta: '공사비 민감도 →' },
        { stepId: 'budget', title: '🔨 2026 경매·공매 입찰가 · 권리분석', sub: '정비사업 입주권 대신 법원경매 안전마진·경락잔금대출·말소기준권리 대안 비교', href: './auction-yield-sim.html', cta: '경매 대안 비교 →' },
        { stepId: 'tradeup', title: '📊 2026 부동산 양도세 · 장특 80%', sub: '입주권·분양권·1주택 12억 비과세 초과분 및 장기보유특별공제 세금 시뮬레이션', href: './realty-capital-gains.html', cta: '양도세 계산 →' }
      ]
    },
    'jeonse-loan-limit.html': {
      stepId: 'budget',
      next: [
        { stepId: 'budget', title: '🛡️ 전세 안전진단 · HUG 126%', sub: '전세대출 3대 보증 비교와 함께 깡통전세·반환보증·반전세 전환율 1초 안전 판정', href: './jeonse-safety.html', cta: '전세 안전 진단 →' },
        { stepId: 'budget', title: '🏦 2026 신생아특례·디딤돌·버팀목', sub: '청년·신혼·신생아 정책 버팀목 전세대출 우대금리와 시중 대비 이자 절감액 확인', href: './policy-loan-fit.html', cta: '정책대출 판정 →' },
        { stepId: 'budget', title: '🏡 2026 연말정산 4대 주거공제 환급', sub: '전세대출 원리금 상환액 40%(연 400만) 소득공제와 월세 세액공제 환급액 계산', href: './housing-tax-deduct.html', cta: '주거공제 환급 →' }
      ]
    },
    'officetel-rent-yield.html': {
      stepId: 'portfolio',
      next: [
        { stepId: 'budget', title: '🔨 2026 경매·공매 입찰가 · 권리분석', sub: '상가·오피스텔 낙찰가 역산과 경락잔금대출·안전마진·권리분석을 1초에 비교', href: './auction-yield-sim.html', cta: '경매 입찰가 →' },
        { stepId: 'tradeup', title: '📊 2026 부동산 양도세 · 장특 80%', sub: '수익형 부동산 매도 시 취득세 4.6% 반영 세후 수익과 양도소득세·장특공제 계산', href: './realty-capital-gains.html', cta: '양도세 계산 →' },
        { stepId: 'portfolio', title: '💵 배당 월세 · 12개월 캘린더', sub: '상가·오피스텔 공실 리스크와 ETF 배당 월세 현금흐름을 세후 기준으로 나란히 비교', href: './dividend-planner.html', cta: '배당 월세 비교 →' }
      ]
    },
    'corp-vs-sole-tax.html': {
      stepId: 'portfolio',
      next: [
        { stepId: 'portfolio', title: '🧾 2026 3.3% 프리랜서·N잡러 5월 종소세', sub: '법인전환 전 개인사업자·프리랜서 장부 신고와 노란우산·IRP 절세 한도부터 먼저 비교', href: './freelancer-tax-sim.html', cta: '5월 종소세 →' },
        { stepId: 'portfolio', title: '🏢 2026 상가·오피스텔 수익률·RTI·공실', sub: '법인·개인 명의로 수익형 부동산 투자 시 실질 Cap Rate·부가세 환급·공실 스트레스 계산', href: './officetel-rent-yield.html', cta: '수익률·RTI →' },
        { stepId: 'budget', title: '🚗 자동차 현금·할부·렌트·리스 TCO', sub: '법인·개인사업자 차량 연 1,500만 경비처리 절세와 5년 총비용(TCO) 1초 비교', href: './auto-lease-vs-buy.html', cta: '차량 절세 TCO →' }
      ]
    },
    'all-coins.html': {
      stepId: 'signal',
      next: [
        { stepId: 'signal', title: '🚦 3초 쉬운 지표 신호등', sub: '비트코인 공포·탐욕 지수와 환율·금리·증시 시장 체온을 3초 만에 확인', href: './decision-board.html', cta: '3초 신호등 →' },
        { stepId: 'portfolio', title: '💼 내 통합 순자산 포트폴리오', sub: '보유 코인·주식·부동산 비중과 리스크 상한선을 한 화면에서 로컬 관리', href: './portfolio.html', cta: '순자산 열기 →' },
        { stepId: 'compare', title: '🗺️ 전국 43,973 아파트 실거래 지도', sub: '코인 외 실물자산 대표인 전국 모든 아파트 실거래가 흐름을 지도에서 바로 조회', href: './', cta: '전국 지도 보기 →' }
      ]
    }
  };

  var ALL_TOOLS_GROUPS = [
    {
      cat: 'estate',
      label: '🏠 부동산 · 내 집 마련 · 수익형·전세대출·재개발·경매 · 주거공제 · 4대 세금 (16종)',
      items: [
        { key: 'officetel-rent-yield.html', stepId: 'portfolio', title: '🏢 2026 상가·오피스텔 수익률·RTI·공실', sub: '실질 Cap Rate·정/역레버리지·부가세 환급·공실 스트레스', href: './officetel-rent-yield.html' },
        { key: 'jeonse-loan-limit.html', stepId: 'budget', title: '🔑 2026 전세대출 3대보증(HUG·HF·SGI)', sub: '보증기관별 한도·월이자·2년 보증료·버팀목 비교', href: './jeonse-loan-limit.html' },
        { key: 'reconstruction-contrib-sim.html', stepId: 'tradeup', title: '🏙️ 2026 재개발 입주권(P)·권리가액 손익', sub: '프리미엄·이주비 이자 · 조합원 vs 일반분양 승부', href: './reconstruction-contrib-sim.html' },
        { key: 'rebuild-feasibility.html', stepId: 'tradeup', title: '🏗️ 2026 재건축·리모델링 분담금·재초환', sub: '대지지분·공사비 민감도 · 비례율 · 인근 신축 비교', href: './rebuild-feasibility.html' },
        { key: 'auction-yield-sim.html', stepId: 'budget', title: '🔨 2026 경매·공매 입찰가 · 권리분석', sub: '안전마진·경락대출 ROE · 말소기준권리 1초 판정', href: './auction-yield-sim.html' },
        { key: 'housing-tax-deduct.html', stepId: 'budget', title: '🏡 2026 연말정산 4대 주거공제 환급', sub: '월세 17%·전세대출 400만·주담대 2천만·청약', href: './housing-tax-deduct.html' },
        { key: 'realty-capital-gains.html', stepId: 'tradeup', title: '📊 2026 부동산 양도세 · 장특 80%', sub: '12억 비과세 초과 · 공동명의 · 2주택 중과', href: './realty-capital-gains.html' },
        { key: 'policy-loan-fit.html', stepId: 'budget', title: '🏦 2026 신생아특례·디딤돌·버팀목', sub: '정책대출 자격·우대금리·이자 절감', href: './policy-loan-fit.html' },
        { key: 'moving-cost-checklist.html', stepId: 'budget', title: '🚚 집 살 때·이사 숨은 부대비용', sub: '취득세·복비·올수리·D-60 체크리스트', href: './moving-cost-checklist.html' },
        { key: 'property-gift-tax.html', stepId: 'portfolio', title: '🏛️ 2026 보유세 · 가족 증여세', sub: '재산세·종부세 공동명의 · 증여공제', href: './property-gift-tax.html' },
        { key: 'jeonse-safety.html', stepId: 'budget', title: '🛡️ 전세 안전진단 · HUG 126%', sub: '깡통전세·보증보험·반전세 전환율', href: './jeonse-safety.html' },
        { key: 'budget-finder.html', stepId: 'budget', title: '🧭 내 돈으로 살 수 있는 집', sub: '현금·연봉·DSR 4.4만 역탐색', href: './budget-finder.html' },
        { key: 'compare-rankings.html', stepId: 'compare', title: '⚖️ 아파트 1:1 비교 · TOP 80', sub: '아실식 겹쳐보기·신고가·급락', href: './compare-rankings.html' },
        { key: 'tradeup-vs-rent.html', stepId: 'tradeup', title: '🔄 매수 vs 전월세 · 갈아타기', sub: '5년 순자산 승부 · 1·2·3 비과세', href: './tradeup-vs-rent.html' },
        { key: 'cheongyak-radar.html', stepId: 'cheongyak', title: '📅 2026 청약 · 입주 달력', sub: '84점 가점 · 전국 입주물량', href: './cheongyak-radar.html' },
        { key: 'nationwide-trades.html', stepId: 'compare', title: '🗺️ 전국 43,973 실거래 조회', sub: '수도권·지방광역시 전 단지', href: './nationwide-trades.html' }
      ]
    },
    {
      cat: 'money',
      label: '💼 내 돈 · 월급 · 법인전환 · 국민연금 · 연말정산 · 육아/실업 · 3.3% 종소세 · 은퇴 (19종)',
      items: [
        { key: 'corp-vs-sole-tax.html', stepId: 'portfolio', title: '🏛️ 2026 개인사업자 vs 법인전환 손익분기', sub: '종소세 vs 법인세·건보료·배당 2천만 분리과세 5년 절세', href: './corp-vs-sole-tax.html' },
        { key: 'national-pension-timing.html', stepId: 'portfolio', title: '🧓 2026 국민연금 조기·정상·연기 100세 승부', sub: '손익분기 나이 · 피부양자 2천만 경보 · 추납 회수', href: './national-pension-timing.html' },
        { key: 'credit-card-tax-refund.html', stepId: 'portfolio', title: '💳 2026 신용·체크 25% 카드 소득공제', sub: '황금비율 추가환급 · 맞벌이 몰아주기 승자', href: './credit-card-tax-refund.html' },
        { key: 'parental-unemp-benefit.html', stepId: 'portfolio', title: '🍼 2026 육아휴직 6+6 · 실업급여·조기재취업', sub: '사후지급 폐지 최대 450만 · 120~270일 수령액', href: './parental-unemp-benefit.html' },
        { key: 'freelancer-tax-sim.html', stepId: 'portfolio', title: '🧾 2026 3.3% 프리랜서·N잡러 5월 종소세', sub: '환급/추가납부 · 단순경비율 vs 장부 · 노란우산 절세', href: './freelancer-tax-sim.html' },
        { key: 'inheritance-tax-sim.html', stepId: 'portfolio', title: '📜 2026 상속세 4대 공제 · 사전증여', sub: '일괄5억·배우자30억·동거주택6억 · 10년 분산', href: './inheritance-tax-sim.html' },
        { key: 'health-ins-regional.html', stepId: 'portfolio', title: '🏥 퇴사·은퇴 지역건보료 · 피부양자', sub: '임의계속가입 36개월 절감 · 탈락 1초 판정', href: './health-ins-regional.html' },
        { key: 'severance-irp-tax.html', stepId: 'portfolio', title: '💼 퇴직금 실수령 · IRP 30~40% 감면', sub: '일시금 vs 연금 절세 · DB vs DC 수익률', href: './severance-irp-tax.html' },
        { key: 'auto-lease-vs-buy.html', stepId: 'budget', title: '🚗 자동차 현금·할부·렌트·리스 TCO', sub: '5년 총비용 승부 · 사업자 절세 · DSR', href: './auto-lease-vs-buy.html' },
        { key: 'child-wealth-plan.html', stepId: 'portfolio', title: '👶 자녀 증여 1억+ · 부모급여·교육비', sub: '0·10·20세 비과세 복리 · 부모급여 역산', href: './child-wealth-plan.html' },
        { key: 'debt-diet-planner.html', stepId: 'budget', title: '✂️ 다중 부채 탈출 · DSR 회복', sub: '애벌랜치 vs 스노우볼 · 마통 정리', href: './debt-diet-planner.html' },
        { key: 'dividend-planner.html', stepId: 'portfolio', title: '💵 배당 월세 · 12개월 캘린더', sub: '목표 월배당 역산 · DRIP 눈덩이', href: './dividend-planner.html' },
        { key: 'portfolio.html', stepId: 'portfolio', title: '💼 내 통합 순자산 포트폴리오', sub: '부동산·주식·코인·LTV 한눈에', href: './portfolio.html' },
        { key: 'money-checkup.html', stepId: 'portfolio', title: '🩺 30초 월급·자산 건강검진', sub: '100점 점수 · 또래 상위 %', href: './money-checkup.html' },
        { key: 'salary-tax.html', stepId: 'portfolio', title: '🧾 2026 연봉 실수령 · 연말정산', sub: '4대보험 · 금융소득 2천만 진단', href: './salary-tax.html' },
        { key: 'tax-shield-sim.html', stepId: 'portfolio', title: '💰 ISA·연금·IRP 절세 복리', sub: '연말정산 환급 최적 납입 순서', href: './tax-shield-sim.html' },
        { key: 'retire-cashflow.html', stepId: 'portfolio', title: '🌅 은퇴·FIRE 100세 현금흐름', sub: '물가 반영 100세 곡선·국민/주택연금', href: './retire-cashflow.html' },
        { key: 'loan-refinance.html', stepId: 'budget', title: '🏦 대출 갈아타기 · 중도상환', sub: '대환 손익분기 · 상환방식 3종', href: './loan-refinance.html' },
        { key: 'watchlist-briefing.html', stepId: 'signal', title: '🔔 10초 관심 브리핑·알림', sub: '찜한 단지 목표가 · 거시 경보', href: './watchlist-briefing.html' }
      ]
    },
    {
      cat: 'market',
      label: '🚦 시장 · 주식 · ETF · 코인 전종목 · 용어 (6종)',
      items: [
        { key: 'all-coins.html', stepId: 'signal', title: '🪙 업비트·바이낸스 코인 전 종목 744종', sub: '원화 308 + USDT 647 실시간 시세·김프·90일 차트', href: './all-coins.html' },
        { key: 'etf-isa-compare.html', stepId: 'portfolio', title: '📊 2026 미국 ETF 4계좌 세후 승부', sub: '국내일반·ISA·연금 vs 미국직구 10년 세후 격차', href: './etf-isa-compare.html' },
        { key: 'decision-board.html', stepId: 'signal', title: '🚦 3초 쉬운 지표 신호등', sub: '지금 사도 될까? 4대 자산 요약', href: './decision-board.html' },
        { key: 'easy-glossary.html', stepId: 'signal', title: '📖 쉬운 10초 용어사전 30선 & OX', sub: 'DSR·HUG·IRP·건보료 30선 초보자 번역', href: './easy-glossary.html' },
        { key: 'index-kr', stepId: '', title: '📈 한·미 16,537종목 예상수익', sub: '전종목 검색 · 10년 복리 계산', href: './?cat=kr' },
        { key: 'index-btc', stepId: '', title: '🪙 비트코인 김프 · 적립식', sub: '실시간 김프 · 매달 모으기', href: './?cat=btc' }
      ]
    }
  ];

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"'`]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' }[c];
    });
  }

  function readDone() {
    try {
      var raw = localStorage.getItem(JOURNEY_KEY);
      return raw ? (JSON.parse(raw) || {}) : {};
    } catch (e) { return {}; }
  }

  function saveDone(map) {
    try { localStorage.setItem(JOURNEY_KEY, JSON.stringify(map)); } catch (e) {}
  }

  function toCho(str) {
    var out = '';
    var s = String(str || '');
    for (var i = 0; i < s.length; i++) {
      var code = s.charCodeAt(i) - 0xAC00;
      if (code >= 0 && code <= 11171) out += CHO[Math.floor(code / 588)];
      else out += s[i].toLowerCase();
    }
    return out;
  }

  function readList(key) {
    try {
      var arr = JSON.parse(localStorage.getItem(key) || '[]');
      return Array.isArray(arr) ? arr.filter(function (x) { return typeof x === 'string'; }) : [];
    } catch (e) { return []; }
  }

  function saveList(key, arr) {
    try { localStorage.setItem(key, JSON.stringify(arr)); } catch (e) {}
  }

  function recordRecentTool(pageKey) {
    if (!pageKey || pageKey === 'home') return;
    var arr = readList(RECENT_KEY).filter(function (k) { return k !== pageKey; });
    arr.unshift(pageKey);
    saveList(RECENT_KEY, arr.slice(0, 4));
  }

  function getFlatItems() {
    var out = [];
    ALL_TOOLS_GROUPS.forEach(function (g) {
      g.items.forEach(function (it) { out.push(it); });
    });
    return out;
  }

  function detectPageKey() {
    var path = (window.location.pathname || '').toLowerCase();
    var keys = Object.keys(PAGE_MAP);
    for (var i = 0; i < keys.length; i++) {
      if (path.endsWith('/' + keys[i]) || path === keys[i]) return keys[i];
    }
    return '';
  }

  function mount() {
    var pageKey = detectPageKey();
    var done = readDone();

    // 홈(index.html)에서는 중복 하단 바 없이 '전체 13종 의사결정 허브' 시트/모달만 경량 마운트
    if (!pageKey) {
      mountDrawerOnly('home', done);
      return;
    }

    var cfg = PAGE_MAP[pageKey];
    recordRecentTool(pageKey);
    if (cfg.stepId && CORE_IDS.indexOf(cfg.stepId) !== -1) {
      done[cfg.stepId] = true;
      saveDone(done);
    }

    var host = document.querySelector('main') || document.body;
    if (!host || document.getElementById('valus-next-journey-bar')) return;

    var doneCnt = CORE_IDS.filter(function (id) { return !!done[id]; }).length;
    var pct = Math.round((doneCnt / CORE_IDS.length) * 100);

    var box = document.createElement('section');
    box.id = 'valus-next-journey-bar';
    box.className = 'vnj-wrap';
    box.setAttribute('aria-label', '다음으로 이어서 확인하는 VALUS 도구');
    box.innerHTML =
      '<div class="vnj-head">' +
        '<h3 class="vnj-title">👉 다음으로 많이 이어보는 VALUS 도구</h3>' +
        '<div class="vnj-head-r">' +
          '<button type="button" class="vnj-share-btn" id="vnj-share-page-btn">📤 이 도구 공유</button>' +
          '<button type="button" class="vnj-all-btn" id="vnj-open-sheet-btn">☰ 전체 41종 보기</button>' +
          '<div class="vnj-prog">' +
            '<span>내 5단계 코스 ' + doneCnt + '/5 (' + pct + '%)</span>' +
            '<span class="vnj-bar" aria-hidden="true"><span class="vnj-bar-fill" style="width:' + pct + '%;"></span></span>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="vnj-cards">' +
        cfg.next.map(function (n) {
          var isDone = !!done[n.stepId];
          return '<a class="vnj-card' + (isDone ? ' is-done' : '') + '" href="' + n.href + '">' +
            '<div>' +
              '<div class="vnj-card-top">' +
                '<span class="vnj-card-t">' + esc(n.title) + '</span>' +
                '<span class="vnj-card-tag">' + (isDone ? '✓ 완료' : '추천') + '</span>' +
              '</div>' +
              '<p class="vnj-card-sub">' + esc(n.sub) + '</p>' +
            '</div>' +
            '<span class="vnj-card-go">' + esc(n.cta) + '</span>' +
          '</a>';
        }).join('') +
      '</div>';

    host.appendChild(box);
    var shareBtn = document.getElementById('vnj-share-page-btn');
    if (shareBtn) {
      shareBtn.addEventListener('click', function () {
        var shareTitle = document.title || 'VALUS LAB 무료 금융·부동산 계산기';
        var shareUrl = window.location.href;
        var markDone = function (msg) {
          shareBtn.textContent = msg;
          shareBtn.classList.add('is-done');
          setTimeout(function () {
            shareBtn.textContent = '📤 이 도구 공유';
            shareBtn.classList.remove('is-done');
          }, 2000);
        };
        if (navigator.share) {
          navigator.share({ title: shareTitle, text: shareTitle, url: shareUrl })
            .then(function () { markDone('✓ 공유 완료!'); })
            .catch(function () {});
        } else if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(shareTitle + '\n' + shareUrl)
            .then(function () { markDone('✓ 링크 복사됨!'); })
            .catch(function () { markDone('✓ 주소 복사됨'); });
        } else {
          markDone('✓ 공유 준비됨');
        }
      });
    }
    mountDrawerOnly(pageKey, done);
    mountMobileNavOnly(pageKey);
  }

  function mountDrawerOnly(pageKey, done) {
    if (document.getElementById('vnj-all-tools-backdrop')) return;
    var bd = document.createElement('div');
    bd.id = 'vnj-all-tools-backdrop';
    bd.className = 'vnj-backdrop';
    bd.setAttribute('role', 'dialog');
    bd.setAttribute('aria-modal', 'true');
    bd.setAttribute('aria-label', 'VALUS LAB 전체 41종 도구 빠른 이동');

    var sheetState = { q: '', cat: 'all' };
    var allFlat = getFlatItems();
    var byKey = {};
    allFlat.forEach(function (it) { byKey[it.key] = it; });

    bd.innerHTML =
      '<div class="vnj-sheet">' +
        '<div class="vnj-sheet-hd">' +
          '<h3 class="vnj-sheet-title">VALUS LAB 전체 41종 계산기·도구 모음</h3>' +
          '<button type="button" class="vnj-sheet-close" id="vnj-close-sheet-btn" aria-label="닫기">×</button>' +
        '</div>' +
        '<div class="vnj-sheet-controls">' +
          '<div class="vnj-search-wrap">' +
            '<span class="vnj-search-ico" aria-hidden="true">🔍</span>' +
            '<input type="search" id="vnj-sheet-search" class="vnj-search-input" placeholder="도구 빠른 검색 (예: 양도세, 종소세, 전세, ㅂㄷㅅ, ㅈㅅ)" autocomplete="off" />' +
            '<button type="button" id="vnj-sheet-clear" class="vnj-search-clear" aria-label="검색어 지우기">×</button>' +
          '</div>' +
          '<div class="vnj-sheet-chips" id="vnj-sheet-chips" role="tablist" aria-label="도구 카테고리 필터"></div>' +
        '</div>' +
        '<div id="vnj-sheet-body"></div>' +
        '<div class="vnj-backup-bar">' +
          '<span class="vnj-backup-note" id="vnj-backup-msg">💾 내 순자산·찜한 단지·출석 기록을 PC↔폰으로 안전 이전 (서버 전송 0)</span>' +
          '<div class="vnj-backup-acts">' +
            '<button type="button" class="vnj-backup-btn" id="vnj-export-btn">내 기록 백업</button>' +
            '<button type="button" class="vnj-backup-btn" id="vnj-import-btn">백업 불러오기</button>' +
            '<input type="file" id="vnj-import-file" accept=".json,application/json" style="display:none;" />' +
          '</div>' +
        '</div>' +
      '</div>';

    document.body.appendChild(bd);

    var searchEl = document.getElementById('vnj-sheet-search');
    var clearEl = document.getElementById('vnj-sheet-clear');
    var chipsEl = document.getElementById('vnj-sheet-chips');
    var bodyEl = document.getElementById('vnj-sheet-body');

    function renderItemCard(it, pins) {
      var isCur = (it.key === pageKey);
      var isDone = !isCur && it.stepId && !!done[it.stepId];
      var isPinned = pins.indexOf(it.key) !== -1;
      var pill = isCur ? '현재 화면' : (isDone ? '✓ 완료' : '열기 ›');
      return '<div class="vnj-sheet-card' + (isCur ? ' is-cur' : (isDone ? ' is-done' : '')) + '">' +
        '<a class="vnj-sheet-item' + (isCur ? ' is-cur' : (isDone ? ' is-done' : '')) + '" href="' + it.href + '">' +
          '<span style="min-width:0;"><span class="vnj-sheet-it">' + esc(it.title) + '</span><span class="vnj-sheet-isub">' + esc(it.sub) + '</span></span>' +
          '<span class="vnj-sheet-pill">' + pill + '</span>' +
        '</a>' +
        '<button type="button" class="vnj-pin-btn' + (isPinned ? ' is-pinned' : '') + '" data-vnj-pin="' + esc(it.key) + '" aria-label="' + (isPinned ? '즐겨찾기 해제' : '즐겨찾기 고정') + '" title="' + (isPinned ? '고정 해제' : '상단 고정') + '">' + (isPinned ? '★' : '☆') + '</button>' +
      '</div>';
    }

    function matchesQuery(it, q) {
      if (!q) return true;
      var hay = (it.title + ' ' + it.sub + ' ' + it.key).toLowerCase();
      if (hay.indexOf(q) !== -1) return true;
      return toCho(it.title + ' ' + it.sub).indexOf(q) !== -1;
    }

    function renderSheetBody() {
      var pins = readList(PINS_KEY).filter(function (k) { return !!byKey[k]; });
      var recents = readList(RECENT_KEY).filter(function (k) { return !!byKey[k] && k !== pageKey; });
      var q = (sheetState.q || '').trim().toLowerCase();

      if (clearEl) clearEl.classList.toggle('is-show', q.length > 0);

      if (chipsEl) {
        var chipDefs = [
          { id: 'all', lbl: '전체 ' + allFlat.length },
          { id: 'fav', lbl: '⭐ 고정 ' + pins.length },
          { id: 'estate', lbl: '🏠 부동산 16' },
          { id: 'money', lbl: '💼 내 돈·세금 19' },
          { id: 'market', lbl: '🚦 시장·주식·코인 6' }
        ];
        chipsEl.innerHTML = chipDefs.map(function (c) {
          var on = sheetState.cat === c.id;
          return '<button type="button" class="vnj-chip' + (on ? ' is-on' : '') + '" role="tab" aria-selected="' + (on ? 'true' : 'false') + '" data-vnj-cat="' + c.id + '">' + esc(c.lbl) + '</button>';
        }).join('');
        chipsEl.querySelectorAll('[data-vnj-cat]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            sheetState.cat = btn.getAttribute('data-vnj-cat') || 'all';
            renderSheetBody();
          });
        });
      }

      var htmlParts = [];

      if (!q && sheetState.cat === 'all' && recents.length) {
        htmlParts.push(
          '<div class="vnj-recent-bar" aria-label="최근 열어본 도구">' +
            '<span class="vnj-recent-lbl">🕘 최근 본 도구</span>' +
            recents.map(function (rk) {
              var it = byKey[rk];
              var shortTitle = it.title.replace(/^[^\s]+\s+/, '');
              return '<a class="vnj-recent-pill" href="' + it.href + '">' + esc(shortTitle) + '</a>';
            }).join('') +
          '</div>'
        );
      }

      if (sheetState.cat === 'fav') {
        var favItems = pins.map(function (k) { return byKey[k]; }).filter(function (it) { return it && matchesQuery(it, q); });
        if (favItems.length) {
          htmlParts.push(
            '<div class="vnj-sheet-grp">' +
              '<div class="vnj-sheet-glbl">⭐ 내가 고정한 도구 (' + favItems.length + '종)</div>' +
              '<div class="vnj-sheet-grid">' + favItems.map(function (it) { return renderItemCard(it, pins); }).join('') + '</div>' +
            '</div>'
          );
        } else {
          htmlParts.push(
            '<div class="vnj-sheet-empty">' +
              (pins.length ? '조건에 맞는 고정 도구가 없어요.' : '각 도구 오른쪽 ☆ 별표를 누르면 자주 쓰는 계산기를 맨 위에 고정할 수 있어요.') +
              '<div><button type="button" class="vnj-sheet-empty-btn" id="vnj-reset-filter-btn">전체 41종 보기</button></div>' +
            '</div>'
          );
        }
      } else {
        if (!q && sheetState.cat === 'all' && pins.length) {
          var pinItems = pins.map(function (k) { return byKey[k]; }).filter(Boolean);
          htmlParts.push(
            '<div class="vnj-sheet-grp">' +
              '<div class="vnj-sheet-glbl">⭐ 내가 고정한 도구 (' + pinItems.length + '종)</div>' +
              '<div class="vnj-sheet-grid">' + pinItems.map(function (it) { return renderItemCard(it, pins); }).join('') + '</div>' +
            '</div>'
          );
        }

        var matchedTotal = 0;
        ALL_TOOLS_GROUPS.forEach(function (g) {
          if (sheetState.cat !== 'all' && g.cat !== sheetState.cat) return;
          var list = g.items.filter(function (it) { return matchesQuery(it, q); });
          if (!list.length) return;
          matchedTotal += list.length;
          htmlParts.push(
            '<div class="vnj-sheet-grp">' +
              '<div class="vnj-sheet-glbl">' + esc(g.label) + (q ? (' · 검색 ' + list.length + '건') : '') + '</div>' +
              '<div class="vnj-sheet-grid">' + list.map(function (it) { return renderItemCard(it, pins); }).join('') + '</div>' +
            '</div>'
          );
        });

        if (matchedTotal === 0) {
          htmlParts.push(
            '<div class="vnj-sheet-empty">' +
              '"' + esc(sheetState.q) + '"와 일치하는 도구가 없어요.' +
              '<div><button type="button" class="vnj-sheet-empty-btn" id="vnj-reset-filter-btn">검색 초기화</button></div>' +
            '</div>'
          );
        }
      }

      if (bodyEl) {
        bodyEl.innerHTML = htmlParts.join('');
        bodyEl.querySelectorAll('[data-vnj-pin]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            var k = btn.getAttribute('data-vnj-pin');
            var cur = readList(PINS_KEY);
            var idx = cur.indexOf(k);
            if (idx !== -1) cur.splice(idx, 1);
            else cur.unshift(k);
            saveList(PINS_KEY, cur.slice(0, 12));
            renderSheetBody();
          });
        });
        var rstBtn = document.getElementById('vnj-reset-filter-btn');
        if (rstBtn) {
          rstBtn.addEventListener('click', function () {
            sheetState.q = '';
            sheetState.cat = 'all';
            if (searchEl) searchEl.value = '';
            renderSheetBody();
          });
        }
      }
    }

    if (searchEl) {
      searchEl.addEventListener('input', function () {
        sheetState.q = searchEl.value || '';
        renderSheetBody();
      });
    }
    if (clearEl) {
      clearEl.addEventListener('click', function () {
        sheetState.q = '';
        if (searchEl) { searchEl.value = ''; searchEl.focus(); }
        renderSheetBody();
      });
    }

    renderSheetBody();

    var closeFn = function () { bd.classList.remove('is-open'); };
    var openFn = function () {
      renderSheetBody();
      bd.classList.add('is-open');
    };

    bd.addEventListener('click', function (e) { if (e.target === bd) closeFn(); });
    var cBtn = document.getElementById('vnj-close-sheet-btn');
    if (cBtn) cBtn.addEventListener('click', closeFn);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        closeFn();
        return;
      }
      if (pageKey && pageKey !== 'home' && e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        var tag = (document.activeElement && document.activeElement.tagName || '').toLowerCase();
        if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
        e.preventDefault();
        openFn();
        if (searchEl && window.innerWidth > 780) {
          setTimeout(function () { searchEl.focus(); }, 30);
        }
      }
    });

    var oBtn = document.getElementById('vnj-open-sheet-btn');
    if (oBtn) oBtn.addEventListener('click', openFn);

    var expBtn = document.getElementById('vnj-export-btn');
    var impBtn = document.getElementById('vnj-import-btn');
    var impFile = document.getElementById('vnj-import-file');
    var msgEl = document.getElementById('vnj-backup-msg');
    if (expBtn) {
      expBtn.addEventListener('click', function () {
        try {
          var dump = { schema: 'valus_local_backup_v1', exported_at: new Date().toISOString(), keys: {} };
          for (var i = 0; i < localStorage.length; i++) {
            var k = localStorage.key(i);
            if (k && k.indexOf('valus_') === 0) dump.keys[k] = localStorage.getItem(k);
          }
          var blob = new Blob([JSON.stringify(dump, null, 2)], { type: 'application/json' });
          var url = URL.createObjectURL(blob);
          var a = document.createElement('a');
          a.href = url;
          a.download = 'valus-lab-backup-' + new Date().toISOString().slice(0, 10) + '.json';
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
          if (msgEl) msgEl.textContent = '✓ 내 로컬 기록 ' + Object.keys(dump.keys).length + '종을 JSON 파일로 저장했습니다.';
        } catch (e) {
          if (msgEl) msgEl.textContent = '백업 저장 중 오류가 발생했습니다.';
        }
      });
    }
    if (impBtn && impFile) {
      impBtn.addEventListener('click', function () { impFile.click(); });
      impFile.addEventListener('change', function () {
        var f = impFile.files && impFile.files[0];
        if (!f) return;
        var reader = new FileReader();
        reader.onload = function () {
          try {
            var parsed = JSON.parse(String(reader.result || '{}'));
            if (!parsed || parsed.schema !== 'valus_local_backup_v1' || typeof parsed.keys !== 'object') {
              if (msgEl) msgEl.textContent = 'VALUS LAB 백업 JSON 파일이 아닙니다.';
              return;
            }
            var restored = 0;
            Object.keys(parsed.keys).forEach(function (k) {
              if (k.indexOf('valus_') === 0 && typeof parsed.keys[k] === 'string') {
                localStorage.setItem(k, parsed.keys[k]);
                restored++;
              }
            });
            if (msgEl) msgEl.textContent = '✓ ' + restored + '종 기록 복원 완료! 화면을 새로고침합니다.';
            setTimeout(function () { window.location.reload(); }, 700);
          } catch (e) {
            if (msgEl) msgEl.textContent = 'JSON 파일을 읽을 수 없습니다.';
          }
        };
        reader.readAsText(f);
      });
    }

    window.ValusNextJourney.openSheet = openFn;
    window.ValusNextJourney.closeSheet = closeFn;
  }

  function mountMobileNavOnly(pageKey) {
    if (document.getElementById('vnj-mobile-nav')) return;
    document.body.classList.add('vnj-has-mnav');
    var nav = document.createElement('nav');
    nav.id = 'vnj-mobile-nav';
    nav.className = 'vnj-mnav';
    nav.setAttribute('aria-label', '모바일 핵심 하단 이동');
    var tabs = [
      { key: 'home', ico: '🏠', lbl: '홈', href: './' },
      { key: 'budget-finder.html', ico: '🧭', lbl: '살 집', href: './budget-finder.html' },
      { key: 'portfolio.html', ico: '💼', lbl: '순자산', href: './portfolio.html' },
      { key: 'watchlist-briefing.html', ico: '🔔', lbl: '브리핑', href: './watchlist-briefing.html' }
    ];
    nav.innerHTML =
      tabs.map(function (t) {
        var act = (t.key === pageKey) ? ' is-active' : '';
        return '<a class="vnj-mtab' + act + '" href="' + t.href + '"><span class="vnj-mtab-ico">' + t.ico + '</span><span>' + t.lbl + '</span></a>';
      }).join('') +
      '<button type="button" class="vnj-mtab" id="vnj-mnav-all-btn"><span class="vnj-mtab-ico">☰</span><span>전체 41종</span></button>';
    document.body.appendChild(nav);
    var mAll = document.getElementById('vnj-mnav-all-btn');
    if (mAll) {
      mAll.addEventListener('click', function () {
        if (window.ValusNextJourney && typeof window.ValusNextJourney.openSheet === 'function') {
          window.ValusNextJourney.openSheet();
        }
      });
    }
  }

  window.ValusNextJourney = { mount: mount };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }
})();
