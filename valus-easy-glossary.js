/**
 * VALUS LAB: 초보자용 쉬운 금융·부동산·거시 10초 용어사전 & OX 퀴즈 (.veg-*)
 *
 * - 토스식 쉬운 우리말 번역(어려운 전문어 → 1줄 비유 + 내 돈 숫자 예시 + 함정 경고 + 1클릭 계산기 연결)
 * - 0원 · 100% 브라우저 로컬 저장(valus_veg_mastered_v1) · PII 0% · CSP 'self' · XSS 이스케이프 100%
 */
(function (global) {
  "use strict";

  var MASTER_KEY = "valus_veg_mastered_v1";

  var CATEGORIES = [
    { id: "all", label: "전체 30선" },
    { id: "re", label: "부동산·청약" },
    { id: "loan", label: "대출·세금" },
    { id: "stock", label: "주식·절세" },
    { id: "macro", label: "거시·경제" }
  ];

  var TERMS = [
    {
      id: "stress_dsr", cat: "loan", catLabel: "대출·세금", term: "스트레스 DSR 3단계",
      oneLiner: "실제 대출 금리에 미래 금리 상승분(+1.5%p)을 미리 얹어 대출 한도를 깐깐하게 계산하는 장치예요.",
      impact: "연봉 1억 직장인이 30년 주담대를 받을 때, 가산금리 1.5%p가 붙으면 실제 한도가 약 6,000만~8,000만 원 줄어듭니다.",
      trap: "기존 마이너스통장(안 써도 한도 전체 반영)이나 신용대출이 있으면 주담대 한도가 훨씬 크게 깎여요.",
      ctaText: "내 DSR 역산 집찾기 →", href: "./budget-finder.html"
    },
    {
      id: "ltv", cat: "loan", catLabel: "대출·세금", term: "LTV (주택담보인정비율)",
      oneLiner: "집값의 최대 몇 %까지 은행에서 빌릴 수 있는지를 정하는 상한선이에요.",
      impact: "매매가 8억 아파트에 LTV 70%가 적용되면 최대 5억 6천만 원까지 가능하지만, 실제론 DSR 한도와 둘 중 낮은 쪽이 적용됩니다.",
      trap: "KB시세 하한가 기준으로 잡히는 경우가 있어, 실거래가보다 시세가 낮으면 대출이 덜 나올 수 있어요.",
      ctaText: "내 예산 아파트 찾기 →", href: "./budget-finder.html"
    },
    {
      id: "acq_tax_69", cat: "loan", catLabel: "대출·세금", term: "취득세 6~9억 점증 구간",
      oneLiner: "1주택 매수 시 6억 이하는 1.1%, 9억 초과는 3.3%, 그 사이는 가격이 오를수록 세율이 비례해 올라가는 구간이에요.",
      impact: "6억 집 취득세는 약 660만 원이지만, 9억 1천만 원 집은 3.3%가 통째로 붙어 약 3,003만 원으로 4.5배 뜁니다.",
      trap: "9억을 1,000만 원만 넘겨도 취득세가 수백만 원 더 나오니 8.9억~9.1억 경계는 반드시 매몰비용을 따져야 해요.",
      ctaText: "매수·갈아타기 비용 계산 →", href: "./tradeup-vs-rent.html"
    },
    {
      id: "temp_2home_123", cat: "loan", catLabel: "대출·세금", term: "일시적 2주택 비과세 1·2·3 원칙",
      oneLiner: "집을 갈아탈 때 양도세를 안 내려면 '1년 뒤 신규 취득 · 종전 2년 보유 · 3년 내 종전 매도' 3박자를 지켜야 해요.",
      impact: "양도가 12억 이하 1주택 갈아타기 시 요건만 지키면 양도세가 0원이지만, 3년 기한을 하루만 넘겨도 수천만 원이 추징됩니다.",
      trap: "계약일이 아니라 '잔금일과 등기접수일 중 빠른 날' 기준으로 날짜를 계산해요.",
      ctaText: "갈아타기 1·2·3 타임라인 →", href: "./tradeup-vs-rent.html?mode=tradeup"
    },
    {
      id: "lthd", cat: "loan", catLabel: "대출·세금", term: "장기보유특별공제 (최대 80%)",
      oneLiner: "1세대 1주택을 오래 보유하고 직접 살수록 12억 초과 양도차익에서 세금을 크게 깎아주는 혜택이에요.",
      impact: "10년 보유(40%) + 10년 거주(40%)를 채우면 12억 초과분 양도차익의 80%를 공제받아 세 부담이 1/5 수준으로 줄어듭니다.",
      trap: "2년 이상 실거주를 못 채우면 1주택자라도 일반 장특공제(연 2%, 최대 30%)로 뚝 떨어져요.",
      ctaText: "12억 초과 양도세 추산 →", href: "./tradeup-vs-rent.html?mode=tradeup"
    },
    {
      id: "equal_pmt", cat: "loan", catLabel: "대출·세금", term: "원리금균등 vs 원금균등",
      oneLiner: "매달 똑같은 돈을 내면 '원리금균등', 초반엔 더 내고 갈수록 줄어 총이자를 아끼면 '원금균등'이에요.",
      impact: "4억(연 4.2%, 30년) 대출 시 원금균등이 총이자를 약 4,500만 원 아끼지만, 첫 달 상환액은 약 55만 원 더 무겁습니다.",
      trap: "초반 원금균등은 첫해 원리금이 높아 DSR 한도가 오히려 줄어드는 역효과가 생길 수 있어요.",
      ctaText: "월급별 안전 원리금 체크 →", href: "./money-checkup.html"
    },
    {
      id: "jeonse_ratio", cat: "re", catLabel: "부동산·청약", term: "전세가율 (매매가 대비 전세가)",
      oneLiner: "집값 중에 전세보증금이 차지하는 비율(%)로, 70%가 넘으면 깡통전세 위험 신호로 봐요.",
      impact: "매매 5억·전세 4억(80%)이면 집값이 20%만 빠져도 보증금 반환이 막힐 수 있고, 50%대는 갭이 커서 전세가 상대적으로 안전해요.",
      trap: "신축 빌라·나홀로 아파트는 매매 실거래 자체가 적어 전세가율이 착시로 낮게 보일 수 있으니 등기부와 공시가격을 함께 보세요.",
      ctaText: "전국 4.4만 실거래 조회 →", href: "./nationwide-trades.html"
    },
    {
      id: "safety_margin", cat: "re", catLabel: "부동산·청약", term: "청약 안전마진",
      oneLiner: "신규 분양가(+옵션·취득세)가 바로 옆 비슷한 연식·평형 아파트 시세보다 얼마나 저렴한지 나타내는 차익이에요.",
      impact: "주변 시세 11억인 곳에서 총원가 8.5억에 분양받으면 안전마진 2.5억이 확보되어 입주 시 하락장 방어력이 커집니다.",
      trap: "분양가표만 보고 발코니 확장·시스템에어컨·중도금 이자(3천~6천만 원)를 빼먹으면 실제 마진이 확 줄어요.",
      ctaText: "2026 청약 안전마진 보기 →", href: "./cheongyak-radar.html"
    },
    {
      id: "cheongyak_84", cat: "re", catLabel: "부동산·청약", term: "청약 가점 84점 만점",
      oneLiner: "무주택 기간(32점) + 부양가족 수(35점) + 통장 가입기간(17점)을 합쳐 당첨 순위를 매기는 점수표예요.",
      impact: "서울 인기 단지는 65점 이상이 자주 나오지만, 전용 85㎡ 이하 비규제 추첨제(60%)와 무순위 청약은 낮은 가점도 기회가 열려 있어요.",
      trap: "혼인 전 배우자 통장 기간 합산(최대 3점)을 놓치거나 부양가족 산정 실수로 부적격 취소되는 경우가 많아요.",
      ctaText: "5초 내 청약 가점 진단 →", href: "./cheongyak-radar.html"
    },
    {
      id: "land_share", cat: "re", catLabel: "부동산·청약", term: "대지지분 (재건축의 핵심)",
      oneLiner: "아파트 전체 땅 중에서 내 집이 실제로 소유한 땅 넓이로, 재건축 사업성과 추가분담금을 결정해요.",
      impact: "같은 30평 구축이라도 대지지분이 20평인 단지는 12평인 단지보다 재건축 시 내야 할 분담금이 수억 원 적을 수 있습니다.",
      trap: "대지지분만 크고 용적률이 이미 200%를 넘으면 일반분양 물량이 적어 사업성이 떨어질 수 있어요.",
      ctaText: "단지 1:1 가격 비교 →", href: "./compare-rankings.html"
    },
    {
      id: "far_bcr", cat: "re", catLabel: "부동산·청약", term: "건폐율 · 용적률",
      oneLiner: "건폐율은 '땅을 얼마나 넓게 덮었나(동간거리)', 용적률은 '얼마나 높게 쌓았나(쾌적성·재건축 여력)'예요.",
      impact: "건폐율 15% 이하 단지는 공원·조경이 넓고, 용적률 150% 이하 구축은 향후 재건축 시 새 아파트를 더 많이 지을 수 있어요.",
      trap: "용적률이 300%에 육박하는 고층 단지는 재건축보다 리모델링 외에 선택지가 좁아집니다.",
      ctaText: "전국 실거래 탐색 →", href: "./nationwide-trades.html"
    },
    {
      id: "provisional_deposit", cat: "re", catLabel: "부동산·청약", term: "가계약금 & 반환 특약",
      oneLiner: "본계약 전에 매물을 먼저 잡기 위해 보내는 소액 계약금(보통 500만~1,000만 원)이에요.",
      impact: "대법원 판례상 매매가·잔금일 등 핵심 내용이 합의됐다면 단순 변심 시 가계약금을 돌려받지 못합니다.",
      trap: "입금 전 '대출 미승인 또는 등기부상 권리 변동 시 전액 반환' 특약을 반드시 문자로 남기고 답장을 받으세요.",
      ctaText: "매수 전 5년 비용 비교 →", href: "./tradeup-vs-rent.html"
    },
    {
      id: "isa_netting", cat: "stock", catLabel: "주식·절세", term: "중개형 ISA (손익통산 · 비과세)",
      oneLiner: "한 계좌 안에서 번 돈과 잃은 돈을 합쳐 순이익에만 세금을 매기고, 200만~400만 원까지 세금을 면제해 주는 만능 통장이에요.",
      impact: "A ETF에서 +500만 벌고 B ETF에서 -300만 잃으면 일반 계좌는 500만에 과세하지만, ISA는 순수익 200만만 따져 세금 0원이 됩니다.",
      trap: "의무 가입기간 3년을 채워야 비과세 혜택을 받지만, 납입한 원금 범위 내에서는 중도 인출도 자유로워요.",
      ctaText: "ISA 10년 절세 시뮬레이션 →", href: "./tax-shield-sim.html"
    },
    {
      id: "pension_irp", cat: "stock", catLabel: "주식·절세", term: "연금저축 · IRP 세액공제",
      oneLiner: "노후 자금을 미리 넣으면 매년 연말정산에서 납입액의 13.2%~16.5%를 현금으로 돌려받는 절세 계좌예요.",
      impact: "연금저축 600만 + IRP 300만 = 총 900만 원을 채우면 총급여 5,500만 이하는 148.5만 원, 초과는 118.8만 원을 매년 환급받아요.",
      trap: "55세 이전에 중도 해지하면 돌려받은 세금과 수익에 16.5% 기타소득세가 붙으니 꼭 여윳돈만 넣으세요.",
      ctaText: "내 연봉 최적 납입 순서 →", href: "./tax-shield-sim.html"
    },
    {
      id: "rule_72", cat: "stock", catLabel: "주식·절세", term: "복리 72의 법칙",
      oneLiner: "72를 연 수익률(%)로 나누면 내 원금이 정확히 2배가 되는 데 걸리는 기간(년)을 1초 만에 구하는 공식이에요.",
      impact: "연 3% 예금은 2배까지 24년 걸리지만, 연 7.2% 복리로 굴리면 딱 10년 만에 원금이 2배로 불어납니다.",
      trap: "높은 수수료(연 1.5%)나 일반 계좌 15.4% 세금 드래그는 복리 속도를 눈에 띄게 깎아먹어요.",
      ctaText: "내 1억~10억 도달 연도 →", href: "./money-checkup.html"
    },
    {
      id: "per_pbr", cat: "stock", catLabel: "주식·절세", term: "PER · PBR (주식 가격표)",
      oneLiner: "PER은 '1년 버는 돈의 몇 배 가격인가', PBR은 '회사가 가진 순자산(청산가치)의 몇 배 가격인가'예요.",
      impact: "PER 10배는 지금 이익으로 10년 벌면 시가총액 본전이라는 뜻이고, PBR 1배 미만은 회사 순자산보다 주가가 싸게 거래된다는 뜻이에요.",
      trap: "이익이 일시적으로 급감하거나 사양 산업이면 저PBR이 '만년 저평가 함정'일 수 있으니 ROE(자기자본이익률)를 함께 보세요.",
      ctaText: "관심 종목 52주 위치 →", href: "./watchlist-briefing.html"
    },
    {
      id: "fx_hedge", cat: "stock", catLabel: "주식·절세", term: "환헤지(H) vs 환노출 ETF",
      oneLiner: "미국 ETF 이름 끝에 '(H)'가 붙으면 환율 변동을 막아주고, 없으면 달러가 오를 때 환차익까지 함께 얻어요.",
      impact: "원/달러가 1,450원대 고점일 땐 환헤지(H)가 유리할 수 있지만, 1,325원대 하단에선 환노출이 장기 헤지 비용도 아끼고 유리해요.",
      trap: "환헤지(H) 상품은 한·미 금리차만큼 숨은 헤지 비용(연 1~2%)이 수익률에서 조용히 빠져나가요.",
      ctaText: "실시간 환율 12M 위치 →", href: "./decision-board.html"
    },
    {
      id: "ex_dividend", cat: "stock", catLabel: "주식·절세", term: "배당락일 · 배당수익률",
      oneLiner: "배당을 받을 권리가 사라지는 날이 '배당락일'이며, 그 전날 장 마감까지 주식을 들고 있어야 배당을 받아요.",
      impact: "연 4% 배당 ETF로 세후 월 100만 원 현금흐름을 만들려면 약 3억 5천만 원의 원금이 필요합니다.",
      trap: "배당률 10%+ 고배당 상품은 원금(주가)을 깎아 나눠주는 '제 살 깎아먹기'인지 총수익률(배당+주가)을 꼭 확인하세요.",
      ctaText: "내 순자산 배당·포트폴리오 →", href: "./portfolio.html"
    },
    {
      id: "us_10y", cat: "macro", catLabel: "거시·경제", term: "미 국채 10년물 금리",
      oneLiner: "전 세계 모든 부동산 대출·주식 밸류에이션의 기준이 되는 '글로벌 돈값의 중력'이에요.",
      impact: "미 10년물이 4.8~5.0%로 치솟으면 성장주·부동산 대출 금리가 압박받고, 4.0% 아래로 내려오면 위험자산 숨통이 트입니다.",
      trap: "기준금리가 내려도 물가·국채 발행 우려로 10년물 장기금리는 반대로 오를 수 있어요.",
      ctaText: "3초 거시 신호등 보기 →", href: "./decision-board.html"
    },
    {
      id: "yield_curve", cat: "macro", catLabel: "거시·경제", term: "장단기 금리차 (10Y - 2Y)",
      oneLiner: "10년짜리 금리에서 2년짜리 금리를 뺀 값으로, 마이너스(역전)에서 플러스로 되돌아올 때 경기 변곡점이 자주 나와요.",
      impact: "정상 장세에선 장기 금리가 더 높아 플러스(+)이며, 역전 해소 직후 6~12개월은 고용·소비 지표를 유심히 봐야 합니다.",
      trap: "금리차 역전 자체보다 '역전이 풀리는 순간'의 경기 둔화 신호를 오해하는 경우가 많아요.",
      ctaText: "거시 8대 게이지 확인 →", href: "./decision-board.html"
    },
    {
      id: "m2_supply", cat: "macro", catLabel: "거시·경제", term: "M2 광의통화량 (시중 돈의 양)",
      oneLiner: "시중에 풀려 있는 현금·예금·MMF 등 언제든 쓸 수 있는 돈의 총량이에요.",
      impact: "M2가 전년 대비 +5% 이상 꾸준히 늘어나면 현금의 구매력이 천천히 녹아 실물·우량 자산 가격이 중장기적으로 지지받아요.",
      trap: "M2가 늘어도 금리가 너무 높으면 돈이 위험자산 대신 파킹통장·채권에 머물러 시차가 생깁니다.",
      ctaText: "돈의 흐름 3초 보드 →", href: "./decision-board.html"
    },
    {
      id: "cpi_pce", cat: "macro", catLabel: "거시·경제", term: "CPI · PCE (물가 지수)",
      oneLiner: "장바구니와 주거비가 1년 전보다 몇 % 올랐는지 재는 온도계로, 중앙은행 금리 결정의 1순위 기준이에요.",
      impact: "미국 물가가 목표치(2%)보다 높은 3%대에 머물면 연준의 금리 인하 속도가 늦춰져 대출 금리가 쉽게 안 내려와요.",
      trap: "변동 큰 에너지·식품을 뺀 '근원(Core) 물가'와 '주거비' 추세가 실제 금리 방향을 좌우합니다.",
      ctaText: "거시 알림 트리거 설정 →", href: "./watchlist-briefing.html"
    },
    {
      id: "fng_index", cat: "macro", catLabel: "거시·경제", term: "공포·탐욕 지수 (0~100점)",
      oneLiner: "시장 참여자들이 지금 얼마나 겁먹었는지(0=극단 공포) 혹은 과열됐는지(100=극단 탐욕) 보여주는 심리 온도계예요.",
      impact: "20점 이하 극단 공포 구간은 단기 변동성이 크지만 역사적으로 분할 매수자들의 관심 구간으로 꼽히고, 80점 이상은 추격매수 경고 구간이에요.",
      trap: "공포지수 10점대에서도 하락장이 몇 달 더 이어질 수 있으니 몰빵 대신 현금 비중과 분할 원칙이 필수예요.",
      ctaText: "실시간 공포지수 알림 →", href: "./watchlist-briefing.html"
    },
    {
      id: "emergency_fund", cat: "loan", catLabel: "대출·세금", term: "비상금 3~6개월 룰",
      oneLiner: "갑작스러운 이직·병원비·하락장에도 주식이나 집을 헐값에 팔지 않게 지켜주는 현금 방패예요.",
      impact: "월 지출이 250만 원이라면 최소 750만~1,500만 원을 파킹통장·CMA에 따로 떼어두어야 투자 멘탈이 흔들리지 않습니다.",
      trap: "비상금을 주식 계좌에 섞어두면 꼭 급전 필요할 때 손실 구간에서 강제 매도하게 돼요.",
      ctaText: "내 비상금 30초 검진 →", href: "./money-checkup.html"
    },
    {
      id: "hug_126", cat: "re", catLabel: "부동산·청약", term: "HUG 전세보증 126% 룰",
      oneLiner: "전세보증보험에 가입하려면 '보증금 + 선순위 대출'이 공시가격의 126%(공시가 × 140% × 90%) 이하여야 해요.",
      impact: "공시가격이 3억인 빌라는 보증금이 3억 7,800만 원을 1원만 넘겨도 HUG 반환보증 가입이 거절됩니다.",
      trap: "집주인이 말하는 시세가 아니라 국토부 공시가격 기준이라, 계약 전 등기부·공시가부터 대조해야 안전해요.",
      ctaText: "HUG 126% 전세안전 판정 →", href: "./jeonse-safety.html"
    },
    {
      id: "mcg_deduction", cat: "loan", catLabel: "대출·세금", term: "방공제 & MCG(모기지신용보증)",
      oneLiner: "은행이 최우선변제금(서울 5,500만 원)만큼 대출 한도에서 먼저 빼는 게 방공제, 보증료로 이를 복원해 주는 게 MCG예요.",
      impact: "서울 아파트 디딤돌 대출 시 방공제에 걸리면 한도가 5,500만 원 줄지만, MCG 보증을 가입하면 그대로 복원됩니다.",
      trap: "아파트가 아닌 빌라·다가구나 주택가 기준 초과 시 MCG 가입이 안 돼 잔금 부족이 생길 수 있어요.",
      ctaText: "신생아·디딤돌 정책대출 판정 →", href: "./policy-loan-fit.html"
    },
    {
      id: "child_gift_20m", cat: "loan", catLabel: "대출·세금", term: "미성년 자녀 비과세 증여 & 유기정기금",
      oneLiner: "미성년 자녀는 10년마다 2,000만 원(성년 5,000만 원)까지 증여세 0원이며, 매달 적립을 한 번에 신고하는 제도가 유기정기금이에요.",
      impact: "0세에 2,000만·10세에 2,000만 원을 비과세 신고해 두고 장기 복리 운용하면 20세 성년 시점 1억 원 이상 종잣돈을 합법적으로 만들 수 있어요.",
      trap: "증여 후 3개월 내 홈택스 신고를 안 하면 훗날 불어난 수익 전체가 증여세 과세 대상이 될 수 있어요.",
      ctaText: "자녀 증여 20년 복리 계산 →", href: "./child-wealth-plan.html"
    },
    {
      id: "car_tco", cat: "loan", catLabel: "대출·세금", term: "자동차 5년 TCO(실질 총비용)",
      oneLiner: "월 납입금만 보지 않고 취등록세·보험·자동차세·할부이자에서 5년 뒤 중고차 매각가(잔존가치)를 뺀 진짜 총지출이에요.",
      impact: "4,500만 원 신차 5년 기준 월 납입금이 싸 보이는 장기렌트가 잔존가치 회수가 가능한 현금·할부보다 총비용은 수백만 원 더 클 수 있어요.",
      trap: "자동차 할부·운용리스는 주담대 DSR 한도를 1억 원 안팎 깎아먹으니 집 매수 전이라면 꼭 DSR 영향부터 계산하세요.",
      ctaText: "현금·할부·렌트·리스 5년 승부 →", href: "./auto-lease-vs-buy.html"
    },
    {
      id: "irp_tax_3040", cat: "stock", catLabel: "주식·절세", term: "퇴직금 IRP 연금 30~40% 세금 감면",
      oneLiner: "퇴직금을 일시금 대신 만 55세 이후 IRP 연금으로 나눠 받으면 퇴직소득세를 1~10년차 30%, 11년차부터 40% 깎아줘요.",
      impact: "퇴직소득세가 1,000만 원 나올 경우 IRP 연금으로 수령하면 300만~400만 원을 아끼고 세전 원금 전체를 굴릴 수 있습니다.",
      trap: "연간 연금수령한도를 넘겨 한꺼번에 인출하면 감면 혜택이 사라지므로 10년 이상 분산 수령이 핵심이에요.",
      ctaText: "퇴직금·IRP 절세 1초 계산 →", href: "./severance-irp-tax.html"
    },
    {
      id: "health_ins_vol", cat: "loan", catLabel: "대출·세금", term: "임의계속가입 & 피부양자 5.4억 기준",
      oneLiner: "퇴사 후 지역건보료가 급등할 때 최대 36개월간 퇴직 전 직장 건보료 수준으로 낼 수 있게 해주는 방어 제도예요.",
      impact: "공시 9억 아파트 보유 퇴직자가 지역건보료(월 60만 원대) 대신 임의계속가입(월 22만 원대)을 신청하면 3년간 1,400만 원 가까이 아낍니다.",
      trap: "지역건보료 최초 납부기한으로부터 2개월 안에 신청하지 않으면 36개월 혜택을 영영 놓치게 돼요.",
      ctaText: "지역건보료·피부양자 판정 →", href: "./health-ins-regional.html"
    }
  ];

  var QUIZ = [
    {
      q: "1주택 갈아타기 시 일시적 2주택 양도세 비과세를 받으려면, 새 집을 먼저 사고 3년 안에만 옛집을 팔면 종전 취득 후 1년 경과 여부는 상관없다.",
      answer: false,
      explain: "X! '1·2·3 원칙' 중 첫 번째(숫자 1)가 '종전 주택 취득일로부터 1년 이상 지난 뒤 신규 주택을 취득'해야 한다는 규정입니다. 1년 안에 새 집을 사면 비과세가 배제돼요.",
      href: "./tradeup-vs-rent.html?mode=tradeup", cta: "1·2·3 타임라인 확인 →"
    },
    {
      q: "1주택 매수 시 6억~9억 구간은 집값이 오를수록 취득세율이 비례 상승하다가, 9억을 초과하면 3.3%가 적용된다.",
      answer: true,
      explain: "O! 6억 이하는 1.1%, 6~9억은 점증 세율, 9억 초과는 3.3%가 적용되어 9억 경계선에서 매몰비용 차이가 큽니다.",
      href: "./budget-finder.html", cta: "취득세 포함 내 예산 집찾기 →"
    },
    {
      q: "마이너스통장은 한도만 뚫어두고 한 푼도 쓰지 않았으면 주담대 DSR 한도 계산에서 완전히 제외된다.",
      answer: false,
      explain: "X! 마이너스통장은 실제 사용액이 아니라 '약정 한도 전체'가 부채로 잡혀 주담대 한도를 크게 깎아먹습니다. 주담대 심사 전 불필요한 마통은 줄이거나 해지하는 게 유리해요.",
      href: "./budget-finder.html", cta: "내 DSR 한도 계산 →"
    },
    {
      q: "중개형 ISA 계좌는 의무 가입기간 3년 안에 돈을 빼야 할 일이 생기면 무조건 계좌를 해지해야 한다.",
      answer: false,
      explain: "X! 중개형 ISA는 '납입한 원금 범위 내'에서는 의무기간 중에도 세제 불이익 없이 자유롭게 중도 인출할 수 있어요(단, 인출한 만큼 연간 한도가 복원되진 않음).",
      href: "./tax-shield-sim.html", cta: "ISA·연금 10년 절세 계산 →"
    },
    {
      q: "총급여 5,500만 원 이하 직장인이 연금저축 600만 + IRP 300만(총 900만)을 채우면 연말정산에서 약 148.5만 원을 환급받을 수 있다.",
      answer: true,
      explain: "O! 총급여 5,500만 원 이하(종합소득 4,500만 이하)는 16.5% 공제율이 적용되어 900만 × 16.5% = 148.5만 원(초과자는 13.2% = 118.8만 원)까지 세액공제됩니다.",
      href: "./tax-shield-sim.html", cta: "내 연봉 환급액 시뮬레이터 →"
    },
    {
      q: "아파트 매매 가계약금은 본계약서를 쓰기 전이므로, 매수인이 단순 변심해도 언제든 전액 돌려받을 수 있다.",
      answer: false,
      explain: "X! 매매가·잔금일 등 핵심 사항이 합의된 상태의 가계약금은 계약금의 일부로 인정돼 단순 변심 시 돌려받기 어렵습니다. 입금 전 '대출 미승인 반환 특약'을 문자로 남겨야 안전해요.",
      href: "./tradeup-vs-rent.html", cta: "매수 전 5년 승부 판정 →"
    },
    {
      q: "복리 72의 법칙에 따르면 연 7.2% 수익률로 복리 투자할 때 원금이 2배가 되는 데 약 10년이 걸린다.",
      answer: true,
      explain: "O! 72 ÷ 7.2 = 10년입니다. 세금과 수수료를 줄여 실질 수익률을 1~2%p만 높여도 10년 뒤 자산 격차가 크게 벌어져요.",
      href: "./money-checkup.html", cta: "내 1억~10억 도달 연도 →"
    },
    {
      q: "전세가율이 80%에 육박하는 집은 집값이 조금만 떨어져도 만기 때 보증금 반환 리스크가 커질 수 있다.",
      answer: true,
      explain: "O! 전세가율 70% 이상 구간은 깡통전세 주의 구간으로 보며, 등기부 선순위 근저당·공시가격·전세보증보험 가입 가능 여부를 계약 전 반드시 확인해야 합니다.",
      href: "./nationwide-trades.html", cta: "전국 4.4만 실거래 조회 →"
    },
    {
      q: "미성년 자녀에게 2,000만 원을 비과세로 증여할 때는 세금이 0원이므로 국세청 홈택스에 증여세 신고를 하지 않아도 된다.",
      answer: false,
      explain: "X! 세금이 0원이라도 3개월 안에 홈택스에 증여 신고를 남겨야 이후 10~20년간 불어난 투자 수익이 자녀 고유 자산으로 인정받아 추후 세금 폭탄을 막을 수 있어요.",
      href: "./child-wealth-plan.html", cta: "자녀 비과세 증여·신고표 →"
    },
    {
      q: "퇴사 후 지역가입자 건강보험료가 직장 시절보다 크게 올랐다면, 최초 납부기한으로부터 2개월 내 신청 시 최대 36개월간 이전 직장 건보료 수준을 유지할 수 있다.",
      answer: true,
      explain: "O! '임의계속가입 제도'를 활용하면 1년 이상 직장가입자 경력이 있는 퇴직자는 최대 36개월간 퇴사 전 본인 부담 직장 건보료만 내면서 수백만~1천만 원 이상 절감할 수 있어요.",
      href: "./health-ins-regional.html", cta: "지역건보료·임의계속 계산 →"
    },
    {
      q: "퇴직금을 만 55세 이후 IRP 연금으로 나눠 받으면 일시금으로 받을 때보다 퇴직소득세를 30~40% 감면받을 수 있다.",
      answer: true,
      explain: "O! 1~10년차 연금 수령 시 퇴직소득세의 30%, 11년차 이후에는 40%를 감면받으며, 세금을 떼기 전 원금 전체가 과세이연 복리로 굴러가는 효과까지 더해집니다.",
      href: "./severance-irp-tax.html", cta: "퇴직금·IRP 절세 비교 →"
    },
    {
      q: "장기렌트와 달리 자동차 할부나 운용리스는 주담대 심사 시 DSR(총부채원리금상환비율) 한도에 반영되어 대출 한도를 줄인다.",
      answer: true,
      explain: "O! 할부와 리스는 금융 부채로 잡혀 월 원리금이 DSR에 그대로 산입되므로, 1~2년 내 내 집 마련 주담대를 앞두고 있다면 차량 구매 방식의 DSR 타격을 먼저 따져야 합니다.",
      href: "./auto-lease-vs-buy.html", cta: "자동차 4종 TCO·DSR 승부 →"
    }
  ];

  function escHtml(v) {
    return String(v == null ? "" : v)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function readMastered() {
    try {
      var raw = global.localStorage.getItem(MASTER_KEY);
      var arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (e) {
      return [];
    }
  }

  function writeMastered(arr) {
    try {
      global.localStorage.setItem(MASTER_KEY, JSON.stringify(arr));
    } catch (e) {
      /* ignore */
    }
  }

  function filterTerms(cat, query) {
    var q = String(query || "").trim().toLowerCase();
    return TERMS.filter(function (t) {
      if (cat && cat !== "all" && t.cat !== cat) return false;
      if (!q) return true;
      var hay = (t.term + " " + t.catLabel + " " + t.oneLiner + " " + t.impact + " " + t.trap).toLowerCase();
      return hay.indexOf(q) >= 0;
    });
  }

  function mount(containerEl) {
    var root = typeof containerEl === "string" ? document.querySelector(containerEl) : containerEl;
    if (!root) return;

    var state = {
      mode: "cards",
      cat: "all",
      query: "",
      spotlightId: null,
      mastered: readMastered(),
      quizIdx: 0,
      quizPicked: null,
      quizCorrectCount: 0,
      quizDone: false
    };

    function catBadgeClass(cat) {
      if (cat === "re") return "veg-cat-re";
      if (cat === "loan") return "veg-cat-loan";
      if (cat === "stock") return "veg-cat-stock";
      return "veg-cat-macro";
    }

    function render() {
      var masteredCount = state.mastered.length;
      var pct = Math.round((masteredCount / TERMS.length) * 100);

      var bodyHtml = state.mode === "cards" ? renderCardsMode() : renderQuizMode();

      root.innerHTML =
        '<div class="veg-root">' +
          '<section class="veg-hero">' +
            '<div class="veg-hero-top">' +
              '<div style="flex:1 1 320px;min-width:0;">' +
                '<span class="veg-kicker">토스식 쉬운 우리말 금융·부동산 번역기 · 24대 필수 개념 · 0원 로컬</span>' +
                '<h1>어려운 금융·부동산 용어, 10초 만에 내 돈 기준으로</h1>' +
                '<p class="veg-hero-sub">스트레스 DSR부터 일시적 2주택 1·2·3, ISA 손익통산, 미 국채 10년물까지 — 중학생도 이해하는 1줄 비유와 내 지갑 숫자 예시, 실전 계산기까지 한 번에 연결합니다.</p>' +
              '</div>' +
              '<div class="veg-progress-wrap">' +
                '<div class="veg-progress-head"><span>내 용어 마스터 진행률</span><span>' + masteredCount + ' / ' + TERMS.length + ' (' + pct + '%)</span></div>' +
                '<div class="veg-progress-track"><div class="veg-progress-fill" style="width:' + pct + '%;"></div></div>' +
                '<div style="font-size:0.73rem;color:#cbd5e1;">이해한 카드를 체크하면 브라우저에 자동 저장됩니다</div>' +
              '</div>' +
            '</div>' +
            '<div class="veg-mode-bar">' +
              '<div class="veg-tabs" role="tablist">' +
                '<button type="button" role="tab" aria-selected="' + (state.mode === "cards") + '" class="veg-tab ' + (state.mode === "cards" ? "is-active" : "") + '" data-mode="cards">10초 카드 사전 (' + TERMS.length + ')</button>' +
                '<button type="button" role="tab" aria-selected="' + (state.mode === "quiz") + '" class="veg-tab ' + (state.mode === "quiz" ? "is-active" : "") + '" data-mode="quiz">실전 OX 퀴즈 (' + QUIZ.length + '문제)</button>' +
              '</div>' +
              '<button type="button" class="veg-btn-ghost" id="vegRandomBtn">오늘의 10초 카드 랜덤 뽑기</button>' +
            '</div>' +
          '</section>' +
          bodyHtml +
          '<div class="veg-disclaimer">' +
            '※ 본 용어사전은 금융·부동산 초보자의 이해를 돕기 위한 일반 교육용 요약이며(서버 전송 0바이트 · 특정 금융상품/매물 매수 권유 아님), 실제 세금·대출·계약 진행 전 최신 법령과 금융기관·세무사 확인을 권장합니다.' +
          '</div>' +
        '</div>';

      bindEvents();
    }

    function renderCardsMode() {
      var list = filterTerms(state.cat, state.query);
      if (state.spotlightId) {
        list = list.slice().sort(function (a, b) {
          return a.id === state.spotlightId ? -1 : (b.id === state.spotlightId ? 1 : 0);
        });
      }

      return (
        '<section class="veg-toolbar">' +
          '<div class="veg-search-row">' +
            '<input id="vegSearch" class="veg-input" type="text" placeholder="궁금한 용어 검색 (예: DSR, 취득세, ISA, 전세가율, 10년물 — 단축키 /)" value="' + escHtml(state.query) + '" autocomplete="off" />' +
          '</div>' +
          '<div class="veg-chips">' +
            CATEGORIES.map(function (c) {
              return '<button type="button" class="veg-chip ' + (state.cat === c.id ? "is-active" : "") + '" data-cat="' + c.id + '">' + escHtml(c.label) + '</button>';
            }).join("") +
          '</div>' +
        '</section>' +
        (list.length
          ? '<section class="veg-grid">' +
              list.map(function (t) {
                var done = state.mastered.indexOf(t.id) >= 0;
                var spot = state.spotlightId === t.id;
                return (
                  '<article class="veg-card ' + (done ? "is-mastered" : "") + (spot ? " is-spotlight" : "") + '">' +
                    '<div class="veg-card-top">' +
                      '<div>' +
                        '<span class="veg-cat-badge ' + catBadgeClass(t.cat) + '">' + escHtml(t.catLabel) + '</span>' +
                        '<h2 class="veg-term">' + escHtml(t.term) + '</h2>' +
                      '</div>' +
                      (spot ? '<span class="veg-cat-badge veg-cat-re">오늘의 추천</span>' : "") +
                    '</div>' +
                    '<p class="veg-one-liner">' + escHtml(t.oneLiner) + '</p>' +
                    '<div class="veg-box-row">' +
                      '<div class="veg-box-item"><strong>내 돈 숫자 예시:</strong> ' + escHtml(t.impact) + '</div>' +
                      '<div class="veg-box-item veg-box-warn"><strong>주의할 함정:</strong> ' + escHtml(t.trap) + '</div>' +
                    '</div>' +
                    '<div class="veg-card-foot">' +
                      '<button type="button" class="veg-master-btn ' + (done ? "is-done" : "") + '" data-master="' + t.id + '">' + (done ? "✓ 이해 완료" : "이해했어요 체크") + '</button>' +
                      '<a class="veg-cta-link" href="' + escHtml(t.href) + '">' + escHtml(t.ctaText) + '</a>' +
                    '</div>' +
                  '</article>'
                );
              }).join("") +
            '</section>'
          : '<div class="veg-card" style="text-align:center;color:#6b7684;">일치하는 용어가 없습니다. 다른 키워드로 검색해 보세요.</div>')
      );
    }

    function renderQuizMode() {
      if (state.quizDone) {
        var scorePct = Math.round((state.quizCorrectCount / QUIZ.length) * 100);
        return (
          '<section class="veg-quiz-card">' +
            '<span class="veg-cat-badge veg-cat-stock" style="width:fit-content;">실전 OX 퀴즈 완료!</span>' +
            '<h2 class="veg-quiz-q">총 ' + QUIZ.length + '문제 중 ' + state.quizCorrectCount + '문제 정답 (' + scorePct + '점)</h2>' +
            '<p style="margin:0;font-size:0.88rem;color:#4e5968;line-height:1.55;">' +
              (scorePct >= 80
                ? "핵심 금융·부동산 규정을 아주 탄탄하게 알고 계시네요! 이제 실제 내 숫자를 넣어 의사결정 계산기로 바로 검증해 보세요."
                : "헷갈렸던 1~2개 함정만 잡아도 수천만 원 손실을 막을 수 있어요. 10초 카드 사전에서 모르는 개념을 체크해 보세요!") +
            '</p>' +
            '<div style="display:flex;gap:10px;flex-wrap:wrap;">' +
              '<button type="button" class="veg-btn-primary" id="vegQuizRestart">OX 퀴즈 다시 풀기</button>' +
              '<a class="veg-cta-link" style="align-self:center;" href="./money-checkup.html">내 월급 30초 건강검진 →</a>' +
            '</div>' +
          '</section>'
        );
      }

      var item = QUIZ[state.quizIdx];
      var answered = state.quizPicked !== null;
      var isRight = answered && state.quizPicked === item.answer;

      return (
        '<section class="veg-quiz-card">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">' +
            '<span class="veg-cat-badge veg-cat-re">문제 ' + (state.quizIdx + 1) + ' / ' + QUIZ.length + '</span>' +
            '<span style="font-size:0.8rem;font-weight:800;color:#4e5968;">현재 정답 ' + state.quizCorrectCount + '개</span>' +
          '</div>' +
          '<h2 class="veg-quiz-q">' + escHtml(item.q) + '</h2>' +
          '<div class="veg-ox-grid">' +
            '<button type="button" class="veg-ox-btn ' + (answered && item.answer === true ? "is-correct" : (answered && state.quizPicked === true && !isRight ? "is-wrong" : "")) + '" data-ox="true"' + (answered ? " disabled" : "") + '>O (맞다)</button>' +
            '<button type="button" class="veg-ox-btn ' + (answered && item.answer === false ? "is-correct" : (answered && state.quizPicked === false && !isRight ? "is-wrong" : "")) + '" data-ox="false"' + (answered ? " disabled" : "") + '>X (틀리다)</button>' +
          '</div>' +
          (answered
            ? '<div class="veg-quiz-explain">' +
                '<strong style="color:' + (isRight ? "#15803d" : "#dc2626") + ';">' + (isRight ? "정답입니다!" : "아쉬워요, 실전에서 자주 놓치는 함정이에요.") + '</strong><br/>' +
                escHtml(item.explain) +
                '<div style="margin-top:8px;"><a class="veg-cta-link" href="' + escHtml(item.href) + '">' + escHtml(item.cta) + '</a></div>' +
              '</div>' +
              '<button type="button" class="veg-btn-primary" id="vegQuizNext">' + (state.quizIdx + 1 < QUIZ.length ? "다음 문제 →" : "최종 점수 보기 →") + '</button>'
            : "") +
        '</section>'
      );
    }

    function bindEvents() {
      Array.prototype.forEach.call(root.querySelectorAll(".veg-tab"), function (btn) {
        btn.addEventListener("click", function () {
          state.mode = btn.getAttribute("data-mode");
          render();
        });
      });

      var rndBtn = root.querySelector("#vegRandomBtn");
      if (rndBtn) {
        rndBtn.addEventListener("click", function () {
          var pool = TERMS.filter(function (t) { return state.mastered.indexOf(t.id) < 0; });
          if (!pool.length) pool = TERMS;
          var pick = pool[Math.floor(Math.random() * pool.length)];
          state.mode = "cards";
          state.cat = "all";
          state.query = "";
          state.spotlightId = pick.id;
          render();
        });
      }

      var searchEl = root.querySelector("#vegSearch");
      if (searchEl) {
        searchEl.addEventListener("input", function () {
          state.query = searchEl.value;
          state.spotlightId = null;
          render();
          var nextEl = root.querySelector("#vegSearch");
          if (nextEl) {
            nextEl.focus();
            nextEl.setSelectionRange(nextEl.value.length, nextEl.value.length);
          }
        });
      }

      Array.prototype.forEach.call(root.querySelectorAll("[data-cat]"), function (chip) {
        chip.addEventListener("click", function () {
          state.cat = chip.getAttribute("data-cat");
          state.spotlightId = null;
          render();
        });
      });

      Array.prototype.forEach.call(root.querySelectorAll("[data-master]"), function (btn) {
        btn.addEventListener("click", function () {
          var id = btn.getAttribute("data-master");
          var idx = state.mastered.indexOf(id);
          if (idx >= 0) state.mastered.splice(idx, 1);
          else state.mastered.push(id);
          writeMastered(state.mastered);
          render();
        });
      });

      Array.prototype.forEach.call(root.querySelectorAll("[data-ox]"), function (btn) {
        btn.addEventListener("click", function () {
          if (state.quizPicked !== null) return;
          var picked = btn.getAttribute("data-ox") === "true";
          state.quizPicked = picked;
          if (picked === QUIZ[state.quizIdx].answer) state.quizCorrectCount += 1;
          render();
        });
      });

      var nextBtn = root.querySelector("#vegQuizNext");
      if (nextBtn) {
        nextBtn.addEventListener("click", function () {
          if (state.quizIdx + 1 < QUIZ.length) {
            state.quizIdx += 1;
            state.quizPicked = null;
          } else {
            state.quizDone = true;
          }
          render();
        });
      }

      var restartBtn = root.querySelector("#vegQuizRestart");
      if (restartBtn) {
        restartBtn.addEventListener("click", function () {
          state.quizIdx = 0;
          state.quizPicked = null;
          state.quizCorrectCount = 0;
          state.quizDone = false;
          render();
        });
      }
    }

    document.addEventListener("keydown", function (ev) {
      if (ev.key === "/" && state.mode === "cards" && document.activeElement.tagName !== "INPUT" && document.activeElement.tagName !== "TEXTAREA") {
        var inp = root.querySelector("#vegSearch");
        if (inp) {
          ev.preventDefault();
          inp.focus();
        }
      }
    });

    render();
  }

  global.ValusEasyGlossary = {
    mount: mount,
    TERMS: TERMS,
    QUIZ: QUIZ,
    filterTerms: filterTerms
  };

  document.addEventListener("DOMContentLoaded", function () {
    var el = document.getElementById("valusEasyGlossaryApp");
    if (el) mount(el);
  });
})(window);
