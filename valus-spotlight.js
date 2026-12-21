/**
 * VALUS LAB v95.0 — 토스증권식 `/` 통합 실시간 스포트라이트 & 개인화 복귀 바 (valus-spotlight.js)
 * - 아파트 핵심 단지 + 한·미 16,456종목·ETF + VALUS 핵심 도구·계산기 11종을 1초 자동완성 통합 검색
 * - 초성 검색(ㅅㅅㅈㅈ, ㄹㅁㅇ) · 키보드(`/`, ↑/↓/Enter/Esc) · 최근 본 항목 로컬 기억(서버 전송 0바이트)
 * - 법무 준수: 특정 종목·매물 매수/매도 권유 및 수익 보장 표현 0%
 */
(function () {
  'use strict';

  if (window.ValusSpotlight) return;

  var RECENT_KEY = 'valus_recent_spotlight_v1';
  var CHO_LIST = ['ㄱ','ㄲ','ㄴ','ㄷ','ㄸ','ㄹ','ㅁ','ㅂ','ㅃ','ㅅ','ㅆ','ㅇ','ㅈ','ㅉ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ'];

  function toChoseong(str) {
    if (!str) return '';
    if (window.valusHangul && typeof window.valusHangul.getChoseong === 'function') {
      try { return window.valusHangul.getChoseong(str); } catch (e) {}
    }
    var out = '';
    for (var i = 0; i < str.length; i++) {
      var code = str.charCodeAt(i) - 0xAC00;
      if (code >= 0 && code <= 11171) out += CHO_LIST[Math.floor(code / 588)];
      else out += str[i];
    }
    return out;
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  var QUICK_TOOLS = [
    { id: 'all-coins', title: '업비트·바이낸스 코인 전 종목 697종 실시간 시세 · 김치프리미엄 탐색기', sub: '업비트 원화 307종 + 바이낸스 글로벌 USDT 600종 실시간 시세·김프·거래대금·30일 일봉 차트', href: './all-coins.html', kw: '코인 가상자산 암호화폐 비트코인 이더리움 솔라나 리플 도지 업비트 바이낸스 전종목 김프 김치프리미엄 시세 차트' },
    { id: 'corp-vs-sole-tax', title: '2026 개인사업자 vs 법인전환 소득세·법인세·건보료·급여배당 손익분기 1초 계산기', sub: '순이익·대표 급여·배당 2,000만 분리과세 · 종소세 vs 법인세 5년 절세·성실신고·가지급금 방어', href: './corp-vs-sole-tax.html', kw: '법인전환 개인사업자 법인세 종소세 종합소득세 건보료 대표이사 급여 배당 2000만 분리과세 가지급금 성실신고 가족법인 세금 절세' },
    { id: 'officetel-rent-yield', title: '2026 상가·오피스텔·꼬마빌딩 수익률 · 레버리지 · RTI · 공실 손익 계산기', sub: '표면→실질 Cap Rate·정/역레버리지 ROE · 은행 RTI 심사 · 부가세 10% 환급 · 공실 4단계 스트레스', href: './officetel-rent-yield.html', kw: '상가 오피스텔 꼬마빌딩 수익형 부동산 수익률 캡레이트 cap rate 레버리지 역레버리지 roe rti 1.5 1.25 부가세 환급 일반임대사업자 공실 월세 취득세 4.6' },
    { id: 'jeonse-loan-limit', title: '2026 전세대출 3대 보증(HUG·HF·SGI) 한도·금리·보증료·연장 조건 1초 비교기', sub: '전세 보증금·소득·임대인 협조 기준 HUG·HF·SGI 한도·월이자·2년 보증료 & 버팀목 자격', href: './jeonse-loan-limit.html', kw: '전세대출 전세자금대출 hug hf sgi 서울보증 한국주택금융공사 주택도시보증공사 한도 금리 보증료 연장 질권설정 버팀목' },
    { id: 'reconstruction-contrib-sim', title: '2026 재개발·재건축 조합원 입주권(P) · 권리가액 · 추가분담금 vs 일반분양 계산기', sub: '종전자산 감정가·프리미엄(P)·비례율·이주비 이자 · 조합원 입주권 vs 일반분양 1초 손익', href: './reconstruction-contrib-sim.html', kw: '재개발 입주권 프리미엄 p 권리가액 종전자산 감정가 비례율 추가분담금 이주비 이자 조합원 일반분양 정비사업' },
    { id: 'rebuild-feasibility', title: '2026 재건축·리모델링 분담금 · 비례율 · 재초환 10초 시뮬레이터', sub: '대지지분·용적률·평당 공사비(650~1,150만) 민감도 · 2024 개정 재초환 70% 감면 · 인근 신축 비교', href: './rebuild-feasibility.html', kw: '재건축 리모델링 분담금 비례율 대지지분 용적률 공사비 재초환 재건축초과이익환수제 1기신도시 목동 강남 조합원' },
    { id: 'auction-yield-sim', title: '2026 아파트 경매·공매 입찰가 역산 · 안전마진 · 경락잔금대출 & 권리분석 판정기', sub: '감정가·급매가·입찰가 총원가·실투자 ROE · 말소기준권리 vs 선순위 임차인 인수 보증금 판정', href: './auction-yield-sim.html', kw: '경매 공매 법원경매 낙찰가율 입찰가 안전마진 경락잔금대출 명도비 권리분석 말소기준권리 대항력 선순위 임차인 배당' },
    { id: 'national-pension-timing', title: '2026 국민연금 조기수령(-30%) vs 정상 vs 연기(+36%) 100세 손익분기 & 건보료 판정기', sub: '60~100세 물가연동 3선 누적 비교 · 피부양자 2,000만 탈락 경보 · 추납 회수기간 1초 계산', href: './national-pension-timing.html', kw: '국민연금 조기수령 조기노령연금 연기연금 30 36 손익분기 75세 81세 추납 임의계속가입 피부양자 2000만 건보료 은퇴 노후' },
    { id: 'etf-isa-compare', title: '2026 미국 지수·배당 ETF 국내상장(일반/ISA/연금) vs 미국 직구 10년 세후 승부 계산기', sub: 'S&P500·나스닥100·배당 ETF 4계좌 세후 실수령 비교 · 250만 비과세 vs ISA 9.9% vs 연금 5.5%', href: './etf-isa-compare.html', kw: '미국 etf sp500 나스닥100 schd 직구 국내상장 isa 중개형 연금저축 irp 250만 양도세 22 배당소득세 절세' },
    { id: 'housing-tax-deduct', title: '2026 연말정산 4대 주거공제(월세 17%·전세대출 400만·주담대 이자 2,000만·청약 300만) 통합 환급 계산기', sub: '무주택 월세 세액공제 최대 187만 · 전세+청약 400만 · 1주택 주담대 이자 최대 2,000만 1초 계산', href: './housing-tax-deduct.html', kw: '연말정산 월세 세액공제 17 15 전세대출 원리금 400만 주담대 이자 2000만 장기주택저당차입금 청약저축 300만 주거공제 환급' },
    { id: 'credit-card-tax-refund', title: '2026 연말정산 신용카드·체크카드 25% 황금비율 소득공제 & 맞벌이 몰아주기 계산기', sub: '총급여 25% 문턱 황금비율 환급액 · 신용 100% 대비 추가환급 · 맞벌이 부부 몰아주기 승자', href: './credit-card-tax-refund.html', kw: '연말정산 신용카드 체크카드 현금영수증 25 25% 황금비율 소득공제 전통시장 대중교통 맞벌이 몰아주기 환급' },
    { id: 'parental-unemp-benefit', title: '2026 육아휴직급여(6+6 부모제 월 최대 450만) & 실업급여·조기재취업수당 계산기', sub: '사후지급금 폐지 100% 지급 · 6+6 부부 최대 4,000만 · 구직급여 120~270일 + 조기재취업 50%', href: './parental-unemp-benefit.html', kw: '육아휴직 육아휴직급여 6+6 부모육아휴직 사후지급금 250만 450만 한부모 실업급여 구직급여 조기재취업수당 고용보험 고용24' },
    { id: 'freelancer-tax-sim', title: '2026 3.3% 프리랜서·N잡러 5월 종합소득세 환급/추가납부 · 노란우산 절세', sub: '단순경비율 vs 장부 격차 · 직장인 N잡 합산세율 · 월급 외 2천만 건보료 경보 1초 판정', href: './freelancer-tax-sim.html', kw: '프리랜서 3.3 종합소득세 종소세 5월 환급 추가납부 n잡러 부업 개인사업자 단순경비율 기준경비율 장부 노란우산 노란우산공제 irp 건보료 2천만' },
    { id: 'realty-capital-gains', title: '2026 부동산 양도소득세 · 1주택 12억 비과세 초과분 · 장특공제 80% & 2주택 중과', sub: '보유40%+거주40% 장특공제 · 부부 공동명의 절세 · 2주택 일반/중과 비교 · 인테리어 필요경비', href: './realty-capital-gains.html', kw: '양도세 양도소득세 12억 비과세 장기보유특별공제 장특공제 80 공동명의 다주택 2주택 중과 필요경비 샷시 보일러' },
    { id: 'inheritance-tax-sim', title: '2026 상속세 4대 공제(일괄5억·배우자30억·금융2억·동거주택6억) & 사전증여 10년 비교기', sub: '자진신고 3% 공제 최종 세액 · 사전증여 10년 합산 절세 효과 1초 비교', href: './inheritance-tax-sim.html', kw: '상속세 일괄공제 5억 배우자공제 30억 금융재산공제 2억 동거주택 6억 사전증여 10년 유류분 세금 절세' },
    { id: 'health-ins-regional', title: '2026 지역가입자 건보료 · 피부양자 탈락 & 임의계속가입 36개월 절감 판정기', sub: '퇴사·은퇴 후 지역건보료(재산 1억 공제) · 임의계속가입 절감 · 피부양자 2천/5.4억 판정', href: './health-ins-regional.html', kw: '건보료 건강보험료 지역가입자 피부양자 탈락 임의계속가입 36개월 퇴사 은퇴 재산과표 5.4억 9억 2천만' },
    { id: 'severance-irp-tax', title: '2026 퇴직금 실수령액 · IRP 연금 30~40% 감면 & DB vs DC 수익률 계산기', sub: '상향 근속연수공제 퇴직소득세 · 일시금 vs IRP 연금 절세 · 퇴직연금 DB vs DC 역전', href: './severance-irp-tax.html', kw: '퇴직금 퇴직소득세 실수령액 irp 연금수령 30 40 감면 근속연수공제 db dc 퇴직연금 이직 퇴사' },
    { id: 'auto-lease-vs-buy', title: '2026 자동차 현금 vs 할부 vs 장기렌트 vs 리스 5년 TCO·DSR 승부', sub: '취등록세·보험·잔존가치·사업자 경비 절세 · 할부 주담대 DSR 타격 1초 계산', href: './auto-lease-vs-buy.html', kw: '자동차 차량 현금 할부 장기렌트 리스 tco 5년 총비용 카푸어 적정차값 취등록세 오토캐시백 사업자 경비 dsr' },
    { id: 'policy-loan-fit', title: '2026 정책대출 3종(신생아특례·디딤돌·버팀목) 자격·우대금리·이자 절감 판정기', sub: '소득·순자산·주택가 1초 통과 판정 · 시중 주담대 대비 30년 이자 절감 · 방공제', href: './policy-loan-fit.html', kw: '정책대출 신생아특례 디딤돌 버팀목 신혼부부 청년 기금e든든 우대금리 방공제 mci mcg 2.5억 5억' },
    { id: 'child-wealth-plan', title: '2026 자녀 증여·20년 복리 1억+ & 부모급여·교육비 통합 플래너', sub: '0·10·20세 비과세 증여 복리 · 부모급여·아동수당 역산 · 교육비 로드맵', href: './child-wealth-plan.html', kw: '자녀 증여 미성년 비과세 2천만 5천만 복리 1억 부모급여 아동수당 첫만남이용권 교육비 홈택스 유기정기금' },
    { id: 'debt-diet-planner', title: '2026 다중 부채 탈출 · 애벌랜치 vs 스노우볼 & DSR 회복 역산기', sub: '신용·마통·카드론 상환 순서 총이자 절감 · 마통 해지 시 주담대 한도 회복', href: './debt-diet-planner.html', kw: '부채 빚 갚기 상환 순서 애벌랜치 스노우볼 마통 마이너스통장 신용대출 카드론 dsr 한도 회복' },
    { id: 'moving-cost-checklist', title: '2026 집 살 때·이사 숨은 부대비용 1초 총계산기 & D-60 체크리스트', sub: '취득세·중개복비·등기·포장이사·구축 올수리 vs 신축 비교 · 16단계 체크', href: './moving-cost-checklist.html', kw: '이사 부대비용 취득세 복비 중개수수료 등기 법무사 올수리 인테리어 포장이사 입주청소 잔금 체크리스트' },
    { id: 'dividend-planner', title: '2026 배당 월세 계산기 · 12개월 캘린더 & DRIP 눈덩이', sub: '목표 월배당 50~300만 원금 역산 · 2천만 종합과세 경보 · 12개월 배당 달력', href: './dividend-planner.html', kw: '배당 월배당 배당금 캘린더 달력 drip 재투자 눈덩이 2천만 종합과세 월세 현금흐름' },
    { id: 'property-gift-tax', title: '2026 부동산 보유세(재산세·종부세) & 가족 증여세 계산기', sub: '단독 vs 부부 공동명의 유불리 · 배우자 6억·자녀 5천·혼인공제 1.5억', href: './property-gift-tax.html', kw: '보유세 재산세 종부세 종합부동산세 증여세 공동명의 단독명의 배우자 6억 자녀 5천 혼인 출산 공제' },
    { id: 'jeonse-safety', title: '전세 안전진단 · HUG 126% 보증보험 & 전월세 전환율 판정기', sub: '깡통전세 위험도 · 보증금 인하 반전세 협상안 · 필수 특약 복사', href: './jeonse-safety.html', kw: '전세 깡통전세 전세사기 hug 126 보증보험 반환보증 전월세 전환율 반전세 근저당 특약' },
    { id: 'salary-tax', title: '2026 연봉 실수령액 · 연말정산 환급 & 금융소득 2천만 진단', sub: '4대보험·세후 월급 · 연봉 1천 인상 체감액 · 배당 2천만 건보료 경보', href: './salary-tax.html', kw: '연봉 실수령액 월급 4대보험 연말정산 환급 금융소득 종합과세 2천만 건보료 배당' },
    { id: 'retire-cashflow', title: '은퇴·파이어(FIRE)·국민연금·주택연금 100세 현금흐름', sub: '물가 2.2% 반영 100세 생애 곡선 · 3층 연금 월 현금흐름', href: './retire-cashflow.html', kw: '은퇴 파이어 fire 국민연금 주택연금 노후 100세 현금흐름 퇴직 배당 생활비' },
    { id: 'loan-refinance', title: '대출 갈아타기(대환) 손익분기 & 중도상환 시뮬레이터', sub: '주담대·전세·신용 대환 본전 개월 · 상환방식 3종 총이자 비교', href: './loan-refinance.html', kw: '대환 대출 갈아타기 중도상환 수수료 원리금균등 원금균등 주담대 이자 절감' },
    { id: 'easy-glossary', title: '쉬운 금융·부동산 10초 용어사전 30선 & OX 퀴즈 12선', sub: '스트레스 DSR·HUG 126%·MCG·유기정기금·IRP·임의계속가입 1줄 번역', href: './easy-glossary.html', kw: '용어 사전 초보 쉬운 퀴즈 ox dsr ltv 전세가율 m2 김프 72법칙 hug mcg 유기정기금 임의계속가입 공부' },
    { id: 'tax-shield-sim', title: '절세 계좌 ISA·연금저축·IRP 10년 복리 시뮬레이터', sub: '연말정산 환급 최대화 순서 · 일반 계좌 대비 10년 격차', href: './tax-shield-sim.html', kw: 'isa 연금저축 irp 절세 세액공제 연말정산 환급 비과세 서민형 복리 15.4' },
    { id: 'watchlist-briefing', title: '내 관심 단지·종목 10초 데일리 브리핑 & 알림', sub: '찜한 아파트 목표가 도달 · 환율/금리 알림 · 10초 요약 복사', href: './watchlist-briefing.html', kw: '관심 알림 브리핑 목표가 찜한 단지 종목 52주 모닝브리핑 변동 급락' },
    { id: 'money-checkup', title: '내 월급·자산 30초 종합 건강검진', sub: '100점 점수 · 또래 상위 % · 1억~10억 로드맵', href: './money-checkup.html', kw: '월급 자산 재무 검진 건강검진 또래 백분위 저축 비상금 1억 3억 10억' },
    { id: 'budget-finder', title: '내 돈으로 살 수 있는 집 역탐색', sub: '현금·연봉·DSR 기준 전국 43,973단지 자동 추천', href: './budget-finder.html', kw: '살집 예산 내집마련 현금 연봉 대출 한도 dsr 아파트 추천' },
    { id: 'tradeup-vs-rent', title: '매수 vs 전세·월세 5년 순자산 승부 & 갈아타기', sub: '5년 뒤 순자산 차이 · 1·2·3 비과세 판정', href: './tradeup-vs-rent.html', kw: '매수 전세 월세 5년 갈아타기 일시적 2주택 비과세 123 주거비' },
    { id: 'compare-rankings', title: '전국 아파트 1:1 겹쳐보기 비교 & 급락·신고가 TOP 80', sub: '아실·호갱노노식 1년 추이 비교 · 시도별 평당가', href: './compare-rankings.html', kw: '비교 1:1 겹쳐보기 신고가 급락 랭킹 순위 평당가 아실 호갱노노' },
    { id: 'portfolio', title: '내 통합 순자산 포트폴리오', sub: '부동산·주식·코인 한눈에 · CSV 로컬 업로드', href: './portfolio.html', kw: '순자산 포트폴리오 자산관리 csv 가계부 비중 페이스메이커' },
    { id: 'decision-board', title: '쉬운 지표 3초 신호등 의사결정 보드', sub: '부동산·주식·코인·현금 지금 사도 될까 3초 요약', href: './decision-board.html', kw: '신호등 지표 금리 환율 물가 m2 거시 경제 온도계 지금 사도' },
    { id: 'cheongyak-radar', title: '2026 청약·분양·입주물량 달력 & 84점 가점', sub: '5초 가점 자가진단 · 전국 입주물량 캘린더', href: './cheongyak-radar.html', kw: '청약 분양 가점 84점 입주물량 로또 달력 캘린더 lh' },
    { id: 'nationwide-trades', title: '전국 43,973 아파트 실거래 전체 검색', sub: '수도권·지방광역시 전 단지 최신 실거래가 조회', href: './nationwide-trades.html', kw: '실거래 전국 아파트 매매가 전세가 지방 광역시 검색' },
    { id: 'calc-dsr', title: '대출 한도(DSR) & 갈아타기 이자 계산기', sub: '스트레스 DSR 3단계 기준 최대 대출 가능액', toolJump: 'dsr', kw: 'dsr 주담대 대출한도 이자 갈아타기 대환 원리금' },
    { id: 'calc-tax', title: '부동산 세금 계산기 (취득·보유·양도세)', sub: '살 때·가질 때·팔 때 세금 1초 시뮬레이션', toolJump: 'tax3', kw: '세금 취득세 보유세 재산세 종부세 양도세 중과' },
    { id: 'crypto-dca', title: '비트코인 김프 & 월 적립식 시뮬레이터', sub: '김치프리미엄 실시간 확인 · 매달 모으기 수익 계산', catJump: 'btc', kw: '비트코인 코인 김프 김치프리미엄 적립식 dca 가상자산' }
  ];

  var POPULAR_CHIPS = [
    { label: '래미안 원베일리', q: '래미안 원베일리' },
    { label: '헬리오시티', q: '헬리오시티' },
    { label: '삼성전자', q: '삼성전자' },
    { label: '엔비디아', q: 'NVDA' },
    { label: 'SCHD', q: 'SCHD' },
    { label: '코인 전종목 697종', href: './all-coins.html' },
    { label: '개인 vs 법인전환 절세', href: './corp-vs-sole-tax.html' },
    { label: '상가·오피스텔 수익률·RTI', href: './officetel-rent-yield.html' },
    { label: '전세대출 HUG·HF·SGI', href: './jeonse-loan-limit.html' },
    { label: '입주권(P)·권리가액', href: './reconstruction-contrib-sim.html' },
    { label: '재건축 분담금·재초환', href: './rebuild-feasibility.html' },
    { label: '경매 입찰·권리분석', href: './auction-yield-sim.html' },
    { label: '국민연금 조기·연기', href: './national-pension-timing.html' },
    { label: '미국ETF 4계좌 승부', href: './etf-isa-compare.html' },
    { label: '월세·주담대 연말정산', href: './housing-tax-deduct.html' },
    { label: '카드 25% 연말정산', href: './credit-card-tax-refund.html' },
    { label: '육아휴직 6+6·실업급여', href: './parental-unemp-benefit.html' },
    { label: '프리랜서 3.3% 종소세', href: './freelancer-tax-sim.html' },
    { label: '양도세·장특 80%', href: './realty-capital-gains.html' },
    { label: '상속세 4대공제', href: './inheritance-tax-sim.html' },
    { label: '지역건보료·피부양자', href: './health-ins-regional.html' },
    { label: '퇴직금·IRP 30~40%절세', href: './severance-irp-tax.html' },
    { label: '자동차 TCO·렌트vs할부', href: './auto-lease-vs-buy.html' },
    { label: '신생아·디딤돌 대출', href: './policy-loan-fit.html' },
    { label: '자녀 증여·1억+', href: './child-wealth-plan.html' },
    { label: '부채 탈출·DSR', href: './debt-diet-planner.html' },
    { label: '이사 부대비용', href: './moving-cost-checklist.html' },
    { label: '배당 월세 계산', href: './dividend-planner.html' },
    { label: '전세 안전진단(HUG)', href: './jeonse-safety.html' },
    { label: '30초 재무검진', href: './money-checkup.html' },
    { label: 'ISA·연금·IRP 절세', href: './tax-shield-sim.html' },
    { label: '10초 용어·OX 퀴즈', href: './easy-glossary.html' },
    { label: '관심 브리핑·알림', href: './watchlist-briefing.html' },
    { label: '내 돈으로 살 집', href: './budget-finder.html' },
    { label: '매수 vs 전월세', href: './tradeup-vs-rent.html' }
  ];

  var cache = {
    apts: null,
    krStocks: null,
    usStocks: null,
    coins: null,
    loadingApts: false,
    loadingStocks: false,
    loadingCoins: false
  };

  function readRecent() {
    try {
      var raw = localStorage.getItem(RECENT_KEY);
      var arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr.slice(0, 6) : [];
    } catch (e) {
      return [];
    }
  }

  function recordRecent(entry) {
    if (!entry || !entry.label) return;
    try {
      var arr = readRecent().filter(function (x) { return x.key !== entry.key; });
      arr.unshift(entry);
      localStorage.setItem(RECENT_KEY, JSON.stringify(arr.slice(0, 6)));
    } catch (e) {}
    var rMount = document.getElementById('valus-memory-ribbon-mount');
    if (rMount) renderMemoryRibbon(rMount);
  }

  function ensureApts() {
    if (cache.apts) return Promise.resolve(cache.apts);
    if (cache.loadingApts) return Promise.resolve([]);
    cache.loadingApts = true;
    return fetch('./real_trades_kr/search_index.json')
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        cache.loadingApts = false;
        var list = (d && Array.isArray(d.items)) ? d.items : [];
        cache.apts = list.map(function (r) {
          var isArr = Array.isArray(r);
          var name = isArr ? (r[0] || '') : (r.a || r.apt || '');
          var dong = isArr ? (r[1] || '') : (r.d || r.dong || '');
          var lawd = String(isArr ? (r[2] || '') : (r.lc || r.lawd_cd || ''));
          var sgg = isArr ? (r[3] || '') : (r.s || '');
          var pMan = Number(isArr ? r[4] : (r.p || r.price_man)) || 0;
          var loc = [sgg, dong].filter(Boolean).join(' ');
          var pTxt = pMan >= 10000
            ? (pMan / 10000).toFixed(2).replace(/\.00$/, '') + '억'
            : (pMan > 0 ? Math.round(pMan).toLocaleString('ko-KR') + '만' : '전월세');
          return {
            id: lawd + ':' + name + ':' + dong,
            lawd: lawd,
            dong: dong,
            name: name,
            loc: loc,
            priceMan: pMan,
            price: pTxt,
            _q: (name + ' ' + dong + ' ' + sgg).toLowerCase(),
            _cho: toChoseong(name)
          };
        });
        return cache.apts;
      })
      .catch(function () {
        cache.loadingApts = false;
        cache.apts = [];
        return [];
      });
  }

  function ensureCoins() {
    if (cache.coins) return Promise.resolve(cache.coins);
    if (cache.loadingCoins) return Promise.resolve([]);
    cache.loadingCoins = true;
    return fetch('./coins_all/coins_master.json')
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        cache.loadingCoins = false;
        var list = (d && Array.isArray(d.items)) ? d.items : [];
        cache.coins = list.map(function (c) {
          var sym = String(c.s || '');
          var ko = String(c.ko || sym);
          var en = String(c.en || '');
          var pk = Number(c.pk || 0);
          var pu = Number(c.pu || 0);
          return {
            sym: sym,
            name: ko,
            enName: en,
            pk: pk,
            pu: pu,
            ch: c.ch != null ? Number(c.ch) : null,
            kp: c.kp != null ? Number(c.kp) : null,
            vk: Number(c.vk || 0),
            hasKrw: pk > 0,
            _q: (sym + ' ' + ko + ' ' + en).toLowerCase(),
            _cho: toChoseong(ko)
          };
        });
        return cache.coins;
      })
      .catch(function () {
        cache.loadingCoins = false;
        cache.coins = [];
        return [];
      });
  }

  function ensureStocks() {
    if (cache.krStocks && cache.usStocks) return Promise.resolve();
    if (cache.loadingStocks) return Promise.resolve();
    cache.loadingStocks = true;
    var pKr = fetch('./stocks_all/kr_all.json?v=840')
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        var rows = (d && Array.isArray(d.rows)) ? d.rows : [];
        cache.krStocks = rows.map(function (r) {
          var name = r[1] || '';
          return {
            isUs: false,
            code: r[0],
            name: name,
            mkt: r[2] || 'KRX',
            price: Number(r[4]) || 0,
            capEok: Number(r[5]) || 0,
            chgPct: r[9] != null ? Number(r[9]) : null,
            _q: (r[0] + ' ' + name).toLowerCase(),
            _cho: toChoseong(name)
          };
        });
      })
      .catch(function () { cache.krStocks = []; });

    var pUs = fetch('./stocks_all/us_all.json?v=840')
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        var rows = (d && Array.isArray(d.rows)) ? d.rows : [];
        cache.usStocks = rows.map(function (r) {
          var ko = r[1] || r[2] || r[0];
          var en = r[2] || '';
          return {
            isUs: true,
            code: r[0],
            name: ko,
            enName: en,
            mkt: r[4] === 1 ? 'US ETF' : (r[3] || 'US'),
            exch: r[3] || 'US',
            isEtf: r[4] === 1,
            price: Number(r[5]) || 0,
            chgPct: r[6] != null ? Number(r[6]) : null,
            _q: (r[0] + ' ' + ko + ' ' + en).toLowerCase(),
            _cho: toChoseong(ko)
          };
        });
      })
      .catch(function () { cache.usStocks = []; });

    return Promise.all([pKr, pUs]).then(function () {
      cache.loadingStocks = false;
    });
  }

  function runStockAction(st) {
    recordRecent({
      key: 'stock:' + st.code,
      type: 'stock',
      label: st.name,
      sub: st.code,
      payload: {
        isUs: st.isUs, code: st.code, name: st.name, enName: st.enName || '',
        mkt: st.mkt, exch: st.exch || '', isEtf: !!st.isEtf,
        price: st.price, capEok: st.capEok || 0, chgPct: st.chgPct
      }
    });
    window.__valusStockTab = 'sim';
    if (typeof window.jumpToCategory === 'function') {
      window.jumpToCategory(st.isUs ? 'us' : 'kr');
    }
    setTimeout(function () {
      if (typeof window.setStockWorkspaceTab === 'function') window.setStockWorkspaceTab('sim');
      if (window.ValusStockSimulator && typeof window.ValusStockSimulator.loadCustomStock === 'function') {
        var isEtf = st.mkt === 'ETF' || st.isEtf;
        window.ValusStockSimulator.loadCustomStock({
          name: st.name,
          ticker: st.code,
          market: st.isUs ? 'US' : 'KR',
          price: st.price,
          chgPct: st.chgPct,
          tag: st.mkt,
          divPct: isEtf ? 2.0 : (st.isUs ? 0.8 : 1.8),
          baseCagr: isEtf ? 8.5 : (st.isUs ? 10.0 : 8.0),
          note: st.isUs ? ((st.exch || 'US') + ' 상장 · ' + (st.enName || st.code)) : (st.mkt + ' 상장 · 통합 스포트라이트 연동')
        });
      }
      var el = document.getElementById('valus-stock-sim-mount');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 240);
  }

  function runAptAction(ap, jumpAptFn) {
    recordRecent({
      key: 'apt:' + ap.id,
      type: 'apt',
      label: ap.name,
      sub: ap.loc || '실거래 지도',
      aptId: ap.id,
      lawd: ap.lawd || '',
      dong: ap.dong || ''
    });
    if (ap.lawd && window.ValusNationwideMap && typeof window.ValusNationwideMap.focusComplex === 'function') {
      window.ValusNationwideMap.focusComplex(ap.lawd, ap.name, ap.dong || '').then(function (ok) {
        if (!ok) {
          window.location.href = './nationwide-trades.html?lawd=' + encodeURIComponent(ap.lawd) + '&apt=' + encodeURIComponent(ap.name) + '&dong=' + encodeURIComponent(ap.dong || '');
        }
      });
      return;
    }
    if (ap.lawd) {
      window.location.href = './nationwide-trades.html?lawd=' + encodeURIComponent(ap.lawd) + '&apt=' + encodeURIComponent(ap.name) + '&dong=' + encodeURIComponent(ap.dong || '');
      return;
    }
    if (typeof jumpAptFn === 'function') {
      jumpAptFn(ap.id);
    } else if (typeof window.jumpToCategory === 'function') {
      window.jumpToCategory('map');
    }
  }

  function runCoinAction(c) {
    recordRecent({
      key: 'coin:' + c.sym,
      type: 'coin',
      label: c.name + ' (' + c.sym + ')',
      sub: '코인 전종목',
      href: './all-coins.html?coin=' + encodeURIComponent(c.sym)
    });
    if (typeof window.jumpToCategory === 'function' && document.getElementById('valus-all-coins-mount')) {
      window.jumpToCategory('btc');
      setTimeout(function () {
        var el = document.getElementById('valus-all-coins-mount');
        if (el) {
          el.hidden = false;
          if (window.ValusAllCoins && typeof window.ValusAllCoins.mount === 'function' && !el.getAttribute('data-vac-mounted')) {
            el.setAttribute('data-vac-mounted', '1');
            window.ValusAllCoins.mount(el);
          }
          if (window.ValusAllCoins && typeof window.ValusAllCoins.focusCoin === 'function') {
            window.ValusAllCoins.focusCoin(c.sym);
          } else {
            var inp = el.querySelector('input[type="search"]');
            if (inp) {
              inp.value = c.sym;
              inp.dispatchEvent(new Event('input', { bubbles: true }));
            }
          }
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 240);
      return;
    }
    window.location.href = './all-coins.html?coin=' + encodeURIComponent(c.sym);
  }

  function runToolAction(tool) {
    recordRecent({
      key: 'tool:' + tool.id,
      type: 'tool',
      label: tool.title.length > 16 ? tool.title.slice(0, 16) + '…' : tool.title,
      href: tool.href || '',
      toolJump: tool.toolJump || '',
      catJump: tool.catJump || ''
    });
    if (tool.href) {
      window.location.href = tool.href;
      return;
    }
    if (tool.toolJump && typeof window.jumpToCategory === 'function') {
      window.jumpToCategory('calc');
      setTimeout(function () {
        var btn = document.querySelector('[data-tool="' + tool.toolJump + '"], .sim-tab[data-sim="' + tool.toolJump + '"]');
        if (btn) btn.click();
      }, 220);
      return;
    }
    if (tool.catJump && typeof window.jumpToCategory === 'function') {
      window.jumpToCategory(tool.catJump);
    }
  }

  function searchAll(rawQ) {
    var q = (rawQ || '').trim().toLowerCase();
    var isCho = /^[ㄱ-ㅎ]+$/.test(q);
    var tools = QUICK_TOOLS.filter(function (t) {
      var hay = (t.title + ' ' + t.sub + ' ' + t.kw).toLowerCase();
      return isCho ? toChoseong(t.title).indexOf(q) !== -1 : hay.indexOf(q) !== -1;
    }).slice(0, 4);

    var apts = [];
    var aptPool = cache.apts || [];
    for (var ai = 0; ai < aptPool.length; ai++) {
      var a = aptPool[ai];
      if (isCho ? a._cho.indexOf(q) !== -1 : a._q.indexOf(q) !== -1) {
        apts.push(a);
        if (apts.length >= 6) break;
      }
    }

    var coins = (cache.coins || []).filter(function (c) {
      return isCho ? c._cho.indexOf(q) !== -1 : c._q.indexOf(q) !== -1;
    });
    coins.sort(function (a, b) {
      var ae = (a.sym.toLowerCase() === q || a.name.toLowerCase() === q) ? 1 : 0;
      var be = (b.sym.toLowerCase() === q || b.name.toLowerCase() === q) ? 1 : 0;
      if (ae !== be) return be - ae;
      return (b.vk || 0) - (a.vk || 0);
    });
    coins = coins.slice(0, 5);

    var kr = (cache.krStocks || []).filter(function (s) {
      return isCho ? s._cho.indexOf(q) !== -1 : s._q.indexOf(q) !== -1;
    });
    kr.sort(function (a, b) {
      var ae = (a.name.toLowerCase() === q || a.code.toLowerCase() === q) ? 1 : 0;
      var be = (b.name.toLowerCase() === q || b.code.toLowerCase() === q) ? 1 : 0;
      if (ae !== be) return be - ae;
      return (b.capEok || 0) - (a.capEok || 0);
    });

    var us = (cache.usStocks || []).filter(function (s) {
      return isCho ? s._cho.indexOf(q) !== -1 : s._q.indexOf(q) !== -1;
    });
    us.sort(function (a, b) {
      var ae = (a.code.toLowerCase() === q || a.name.toLowerCase() === q) ? 1 : 0;
      var be = (b.code.toLowerCase() === q || b.code.toLowerCase() === q) ? 1 : 0;
      return be - ae;
    });

    var stocks = kr.slice(0, 4).concat(us.slice(0, 3)).slice(0, 6);
    return { tools: tools, apts: apts, coins: coins, stocks: stocks };
  }

  function renderMemoryRibbon(mountEl, jumpAptFn) {
    if (!mountEl) return;
    var chips = [];
    var hasPersonal = false;

    try {
      var rec = readRecent();
      if (rec.length) {
        hasPersonal = true;
        rec.slice(0, 3).forEach(function (r, idx) {
          chips.push(
            '<button type="button" class="vsp-rchip is-accent" data-vsp-rec-idx="' + idx + '">' +
              '<span>⏱️ ' + esc(r.label) + '</span>' +
            '</button>'
          );
        });
      }

      var wcRaw = localStorage.getItem('valus_saved_complexes_v1');
      var wcArr = wcRaw ? JSON.parse(wcRaw) : [];
      if (Array.isArray(wcArr) && wcArr.length > 0) {
        hasPersonal = true;
        chips.push('<a class="vsp-rchip" href="./compare-rankings.html">⭐ 찜한 단지 ' + wcArr.length + '곳</a>');
      }

      var wsRaw = localStorage.getItem('valus_saved_stocks_v1');
      var wsArr = wsRaw ? JSON.parse(wsRaw) : [];
      if (Array.isArray(wsArr) && wsArr.length > 0) {
        hasPersonal = true;
        chips.push('<button type="button" class="vsp-rchip" data-vsp-go="saved-stocks">★ 관심 종목 ' + wsArr.length + '개</button>');
      }
    } catch (e) {}

    if (!hasPersonal) {
      // v105.0 첫페이지 가독성 극대화: 최근 본·찜한 기록이 없을 때는 불필요한 중복 칩 리본을 숨김
      mountEl.innerHTML = '';
      return;
    }

    // v105.0: 이어보기 리본에는 실제 사용자의 개인 기록(최근 본·찜한 단지·관심 종목)만 최대 4개 깔끔하게 노출 (중복 메뉴 0%)
    chips = chips.slice(0, 4);

    mountEl.innerHTML =
      '<div class="vsp-ribbon" aria-label="최근 본 항목과 찜한 목록 바로 이어보기">' +
        '<span class="vsp-ribbon-lbl">이어보기</span>' +
        chips.join('') +
      '</div>';

    var recList = readRecent();
    mountEl.querySelectorAll('[data-vsp-rec-idx]').forEach(function (btn) {
      btn.onclick = function () {
        var r = recList[Number(btn.getAttribute('data-vsp-rec-idx'))];
        if (!r) return;
        if (r.type === 'stock' && r.payload) runStockAction(r.payload);
        else if (r.type === 'apt' && (r.lawd || r.aptId)) runAptAction({ id: r.aptId, lawd: r.lawd || '', dong: r.dong || '', name: r.label, loc: r.sub }, jumpAptFn);
        else if (r.href) window.location.href = r.href;
        else if (r.toolJump || r.catJump) runToolAction({ id: r.key, title: r.label, toolJump: r.toolJump, catJump: r.catJump });
      };
    });

    mountEl.querySelectorAll('[data-vsp-go]').forEach(function (btn) {
      btn.onclick = function () {
        var go = btn.getAttribute('data-vsp-go');
        if (go === 'saved-stocks' && typeof window.jumpToCategory === 'function') {
          window.__valusStockTab = 'allstocks';
          window.jumpToCategory('kr');
          if (typeof window.setStockWorkspaceTab === 'function') window.setStockWorkspaceTab('allstocks');
        } else if (go === 'stock-sim' && typeof window.jumpToCategory === 'function') {
          window.__valusStockTab = 'sim';
          window.jumpToCategory('kr');
          if (typeof window.setStockWorkspaceTab === 'function') window.setStockWorkspaceTab('sim');
        } else if (go === 'all-hub') {
          if (window.ValusNextJourney && typeof window.ValusNextJourney.openSheet === 'function') {
            window.ValusNextJourney.openSheet();
          }
        } else if (go === 'btc-dca' && typeof window.jumpToCategory === 'function') {
          window.jumpToCategory('btc');
        }
      };
    });
  }

  function attach(opts) {
    var input = opts && opts.input;
    var cmdBar = opts && opts.cmdBar;
    var jumpAptFn = opts && opts.jumpAptFn;
    if (!input || !cmdBar || cmdBar.dataset.vspAttached === '1') return;
    cmdBar.dataset.vspAttached = '1';
    cmdBar.classList.add('vsp-anchor');

    var searchBox = input.closest('.vtoss-search-box');
    var clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'vsp-clear-btn';
    clearBtn.setAttribute('aria-label', '검색어 지우기');
    clearBtn.textContent = '×';

    var kbd = document.createElement('span');
    kbd.className = 'vsp-kbd';
    kbd.textContent = '/';
    kbd.title = '/ 키로 즉시 검색';

    if (searchBox) {
      searchBox.appendChild(clearBtn);
      searchBox.appendChild(kbd);
    }

    var drop = document.createElement('div');
    drop.className = 'vsp-drop';
    drop.setAttribute('role', 'listbox');
    drop.setAttribute('aria-label', '통합 실시간 검색 결과');
    cmdBar.appendChild(drop);

    var activeIdx = -1;
    var activeScope = 'all'; // 'all' | 'apt' | 'stock' | 'tool' (Google Finance 검색 드롭다운 자산군 필터)
    var flatActions = [];
    var timer = null;

    function buildScopeBar(counts) {
      var scopes = [
        { id: 'all', lbl: '모두', cnt: counts ? (counts.apts + counts.stocks + counts.coins + counts.tools) : null },
        { id: 'apt', lbl: '🏢 아파트 4.4만', cnt: counts ? counts.apts : null },
        { id: 'stock', lbl: '📈 주식 1.6만', cnt: counts ? counts.stocks : null },
        { id: 'coin', lbl: '🪙 코인 733', cnt: counts ? counts.coins : null },
        { id: 'tool', lbl: '🧮 계산기', cnt: counts ? counts.tools : null }
      ];
      return '<div class="vsp-scope-bar" role="tablist" aria-label="검색 대상 필터">' +
        scopes.map(function (sc) {
          var on = activeScope === sc.id;
          var cntTxt = (sc.cnt != null) ? (' <span class="vsp-sc-cnt">' + sc.cnt + '</span>') : '';
          return '<button type="button" class="vsp-sc-btn' + (on ? ' is-on' : '') + '" role="tab" aria-selected="' + (on ? 'true' : 'false') + '" data-vsp-scope="' + sc.id + '">' + sc.lbl + cntTxt + '</button>';
        }).join('') +
      '</div>';
    }

    function closeDrop() {
      drop.classList.remove('is-open');
      activeIdx = -1;
    }

    function openDrop() {
      drop.classList.add('is-open');
      renderDrop();
      ensureApts().then(function () { if (drop.classList.contains('is-open')) renderDrop(); });
      ensureStocks().then(function () { if (drop.classList.contains('is-open')) renderDrop(); });
      ensureCoins().then(function () { if (drop.classList.contains('is-open')) renderDrop(); });
    }

    function renderDrop() {
      var q = (input.value || '').trim();
      clearBtn.classList.toggle('is-visible', q.length > 0);
      flatActions = [];
      activeIdx = -1;

      if (!q) {
        var rec = readRecent();
        var recHtml = rec.length
          ? '<div class="vsp-section">' +
              '<div class="vsp-sec-head"><span>⏱️ 내가 최근 찾아본 항목</span><span class="vsp-sec-meta">로컬 저장</span></div>' +
              '<div class="vsp-chips">' +
                rec.map(function (r, idx) {
                  return '<button type="button" class="vsp-chip is-recent" data-vsp-drec="' + idx + '">' + esc(r.label) + '</button>';
                }).join('') +
              '</div>' +
            '</div>'
          : '';

        var popHtml =
          '<div class="vsp-section">' +
            '<div class="vsp-sec-head"><span>🔥 지금 많이 찾는 인기 검색</span><span class="vsp-sec-meta">1클릭 바로 이동</span></div>' +
            '<div class="vsp-chips">' +
              POPULAR_CHIPS.map(function (c, idx) {
                return c.href
                  ? '<a class="vsp-chip" href="' + esc(c.href) + '">' + esc(c.label) + '</a>'
                  : '<button type="button" class="vsp-chip" data-vsp-pop="' + idx + '">' + esc(c.label) + '</button>';
              }).join('') +
            '</div>' +
          '</div>';

        var quickList = activeScope === 'tool' ? QUICK_TOOLS.slice(0, 8) : QUICK_TOOLS.slice(0, 4);
        var quickHtml = (activeScope === 'all' || activeScope === 'tool')
          ? '<div class="vsp-section">' +
              '<div class="vsp-sec-head"><span>🧭 인기 의사결정 도구 바로가기</span><span class="vsp-sec-meta">0원 · 로그인 없음</span></div>' +
              '<div class="vsp-list">' +
                quickList.map(function (t) {
                  var idx = flatActions.length;
                  flatActions.push(function () { runToolAction(t); });
                  return (
                    '<button type="button" class="vsp-item" data-vsp-act="' + idx + '">' +
                      '<span class="vsp-item-left"><span class="vsp-badge tool">도구</span><span class="vsp-item-txt"><span class="vsp-item-title">' + esc(t.title) + '</span><span class="vsp-item-sub">' + esc(t.sub) + '</span></span></span>' +
                      '<span class="vsp-item-right"><span class="vsp-chg">열기 ›</span></span>' +
                    '</button>'
                  );
                }).join('') +
              '</div>' +
            '</div>'
          : '';

        var scopePreviewHtml = '';
        if (activeScope === 'apt' && cache.apts && cache.apts.length) {
          scopePreviewHtml = '<div class="vsp-section">' +
            '<div class="vsp-sec-head"><span>🏢 대표 아파트 실거래 단지</span><span class="vsp-sec-meta">단지명·초성 입력</span></div>' +
            '<div class="vsp-list">' +
              cache.apts.slice(0, 5).map(function (a) {
                var idx = flatActions.length;
                flatActions.push(function () { runAptAction(a, jumpAptFn); });
                return '<button type="button" class="vsp-item" data-vsp-act="' + idx + '">' +
                  '<span class="vsp-item-left"><span class="vsp-badge apt">아파트</span><span class="vsp-item-txt"><span class="vsp-item-title">' + esc(a.name) + '</span><span class="vsp-item-sub">' + esc(a.loc) + '</span></span></span>' +
                  '<span class="vsp-item-right"><span class="vsp-price">' + esc(a.price || '지도 ›') + '</span></span>' +
                '</button>';
              }).join('') +
            '</div>' +
          '</div>';
        } else if (activeScope === 'stock' && cache.krStocks && cache.krStocks.length) {
          scopePreviewHtml = '<div class="vsp-section">' +
            '<div class="vsp-sec-head"><span>📈 시가총액 상위 종목 (16,456 통합)</span><span class="vsp-sec-meta">종목명·티커·초성</span></div>' +
            '<div class="vsp-list">' +
              cache.krStocks.slice(0, 5).map(function (s) {
                var idx = flatActions.length;
                flatActions.push(function () { runStockAction(s); });
                return '<button type="button" class="vsp-item" data-vsp-act="' + idx + '">' +
                  '<span class="vsp-item-left"><span class="vsp-badge kr">' + esc(s.mkt) + '</span><span class="vsp-item-txt"><span class="vsp-item-title">' + esc(s.name) + '</span><span class="vsp-item-sub">' + esc(s.code) + '</span></span></span>' +
                  '<span class="vsp-item-right"><span class="vsp-price">' + (s.price > 0 ? Math.round(s.price).toLocaleString('ko-KR') + '원' : '-') + '</span></span>' +
                '</button>';
              }).join('') +
            '</div>' +
          '</div>';
        } else if (activeScope === 'coin' && cache.coins && cache.coins.length) {
          scopePreviewHtml = '<div class="vsp-section">' +
            '<div class="vsp-sec-head"><span>🪙 업비트·바이낸스 전 종목 코인 (' + cache.coins.length + '종)</span><span class="vsp-sec-meta">코인명·티커·초성</span></div>' +
            '<div class="vsp-list">' +
              cache.coins.slice(0, 5).map(function (c) {
                var idx = flatActions.length;
                flatActions.push(function () { runCoinAction(c); });
                var pTxt = c.pk > 0 ? (c.pk >= 1000 ? Math.round(c.pk).toLocaleString('ko-KR') + '원' : c.pk.toFixed(1) + '원') : ('$' + c.pu.toLocaleString('en-US', { maximumFractionDigits: 4 }));
                return '<button type="button" class="vsp-item" data-vsp-act="' + idx + '">' +
                  '<span class="vsp-item-left"><span class="vsp-badge coin">' + (c.hasKrw ? 'KRW' : 'USDT') + '</span><span class="vsp-item-txt"><span class="vsp-item-title">' + esc(c.name) + '</span><span class="vsp-item-sub">' + esc(c.sym + (c.kp != null ? (' · 김프 ' + (c.kp > 0 ? '+' : '') + c.kp.toFixed(1) + '%') : '')) + '</span></span></span>' +
                  '<span class="vsp-item-right"><span class="vsp-price">' + esc(pTxt) + '</span></span>' +
                '</button>';
              }).join('') +
            '</div>' +
          '</div>';
        }

        drop.innerHTML = buildScopeBar(null) + recHtml + (activeScope === 'all' ? popHtml : '') + scopePreviewHtml + quickHtml +
          '<div class="vsp-foot"><span>🏢 4.4만 아파트 · 📈 1.6만 주식 · 🪙 733 코인 통합 검색</span><span>↑↓ 이동 · Enter 선택 · Esc 닫기</span></div>';
        bindDropEvents(rec);
        return;
      }

      var res = searchAll(q);
      var counts = { apts: res.apts.length, stocks: res.stocks.length, coins: res.coins.length, tools: res.tools.length };
      var sections = [];

      if ((activeScope === 'all' || activeScope === 'tool') && res.tools.length) {
        sections.push(
          '<div class="vsp-section">' +
            '<div class="vsp-sec-head"><span>🧭 바로 쓰는 도구 · 계산기</span><span class="vsp-sec-meta">' + res.tools.length + '건</span></div>' +
            '<div class="vsp-list">' +
              res.tools.map(function (t) {
                var idx = flatActions.length;
                flatActions.push(function () { runToolAction(t); });
                return (
                  '<button type="button" class="vsp-item" data-vsp-act="' + idx + '">' +
                    '<span class="vsp-item-left"><span class="vsp-badge tool">도구</span><span class="vsp-item-txt"><span class="vsp-item-title">' + esc(t.title) + '</span><span class="vsp-item-sub">' + esc(t.sub) + '</span></span></span>' +
                    '<span class="vsp-item-right"><span class="vsp-chg">바로가기 ›</span></span>' +
                  '</button>'
                );
              }).join('') +
            '</div>' +
          '</div>'
        );
      }

      if ((activeScope === 'all' || activeScope === 'apt') && res.apts.length) {
        sections.push(
          '<div class="vsp-section">' +
            '<div class="vsp-sec-head"><span>🏢 아파트 실거래 단지</span><span class="vsp-sec-meta">' + res.apts.length + '건</span></div>' +
            '<div class="vsp-list">' +
              res.apts.map(function (a) {
                var idx = flatActions.length;
                flatActions.push(function () { runAptAction(a, jumpAptFn); });
                return (
                  '<button type="button" class="vsp-item" data-vsp-act="' + idx + '">' +
                    '<span class="vsp-item-left"><span class="vsp-badge apt">아파트</span><span class="vsp-item-txt"><span class="vsp-item-title">' + esc(a.name) + '</span><span class="vsp-item-sub">' + esc(a.loc || '실거래 지도 바로 이동') + '</span></span></span>' +
                    '<span class="vsp-item-right"><span class="vsp-price">' + esc(a.price || '지도 ›') + '</span></span>' +
                  '</button>'
                );
              }).join('') +
            '</div>' +
          '</div>'
        );
      }

      if ((activeScope === 'all' || activeScope === 'coin') && res.coins.length) {
        sections.push(
          '<div class="vsp-section">' +
            '<div class="vsp-sec-head"><span>🪙 업비트·바이낸스 전 종목 코인 (733종)</span><span class="vsp-sec-meta">' + res.coins.length + '건</span></div>' +
            '<div class="vsp-list">' +
              res.coins.map(function (c) {
                var idx = flatActions.length;
                flatActions.push(function () { runCoinAction(c); });
                var pTxt = c.pk > 0 ? (c.pk >= 1000 ? Math.round(c.pk).toLocaleString('ko-KR') + '원' : c.pk.toFixed(1) + '원') : (c.pu > 0 ? '$' + c.pu.toLocaleString('en-US', { maximumFractionDigits: 4 }) : '-');
                var chTxt = c.ch != null ? ((c.ch > 0 ? '+' : '') + Number(c.ch).toFixed(2) + '%') : '';
                var chCls = c.ch > 0 ? 'up' : (c.ch < 0 ? 'dn' : '');
                return (
                  '<button type="button" class="vsp-item" data-vsp-act="' + idx + '">' +
                    '<span class="vsp-item-left"><span class="vsp-badge coin">' + (c.hasKrw ? 'KRW' : 'USDT') + '</span><span class="vsp-item-txt"><span class="vsp-item-title">' + esc(c.name) + '</span><span class="vsp-item-sub">' + esc(c.sym + (c.kp != null ? (' · 김프 ' + (c.kp > 0 ? '+' : '') + c.kp.toFixed(1) + '%') : '')) + '</span></span></span>' +
                    '<span class="vsp-item-right"><span class="vsp-price">' + esc(pTxt) + '</span>' + (chTxt ? '<span class="vsp-chg ' + chCls + '">' + esc(chTxt) + '</span>' : '') + '</span>' +
                  '</button>'
                );
              }).join('') +
            '</div>' +
          '</div>'
        );
      }

      if ((activeScope === 'all' || activeScope === 'stock') && res.stocks.length) {
        sections.push(
          '<div class="vsp-section">' +
            '<div class="vsp-sec-head"><span>📈 한·미 16,456종목 · ETF 예상수익 연동</span><span class="vsp-sec-meta">' + res.stocks.length + '건</span></div>' +
            '<div class="vsp-list">' +
              res.stocks.map(function (s) {
                var idx = flatActions.length;
                flatActions.push(function () { runStockAction(s); });
                var priceTxt = s.isUs
                  ? (s.price > 0 ? '$' + Number(s.price).toLocaleString('en-US', { maximumFractionDigits: 2 }) : '-')
                  : (s.price > 0 ? Math.round(s.price).toLocaleString('ko-KR') + '원' : '-');
                var chgTxt = s.chgPct != null ? ((s.chgPct > 0 ? '+' : '') + Number(s.chgPct).toFixed(2) + '%') : '';
                var chgCls = s.chgPct > 0 ? 'up' : (s.chgPct < 0 ? 'dn' : '');
                return (
                  '<button type="button" class="vsp-item" data-vsp-act="' + idx + '">' +
                    '<span class="vsp-item-left"><span class="vsp-badge ' + (s.isUs ? 'us' : 'kr') + '">' + esc(s.mkt) + '</span><span class="vsp-item-txt"><span class="vsp-item-title">' + esc(s.name) + '</span><span class="vsp-item-sub">' + esc(s.code + (s.enName ? ' · ' + s.enName : '')) + '</span></span></span>' +
                    '<span class="vsp-item-right"><span class="vsp-price">' + esc(priceTxt) + '</span>' + (chgTxt ? '<span class="vsp-chg ' + chgCls + '">' + esc(chgTxt) + '</span>' : '') + '</span>' +
                  '</button>'
                );
              }).join('') +
            '</div>' +
          '</div>'
        );
      }

      if (!sections.length) {
        var loadingHint = (cache.loadingStocks || cache.loadingApts) ? '한·미 16,456종목 데이터 불러오는 중…' : ('"' + esc(q) + '"에 대한 전국 43,973 실거래 검색으로 바로 이동할 수 있어요.');
        var idxFallback = flatActions.length;
        flatActions.push(function () {
          window.location.href = './nationwide-trades.html?q=' + encodeURIComponent(q);
        });
        sections.push(
          '<div class="vsp-empty">' + loadingHint + '</div>' +
          '<button type="button" class="vsp-item" data-vsp-act="' + idxFallback + '">' +
            '<span class="vsp-item-left"><span class="vsp-badge apt">전국</span><span class="vsp-item-txt"><span class="vsp-item-title">전국 43,973 실거래에서 "' + esc(q) + '" 찾기</span><span class="vsp-item-sub">지방광역시·신축 포함 전체 실거래 통합 조회</span></span></span>' +
            '<span class="vsp-item-right"><span class="vsp-chg">이동 ›</span></span>' +
          '</button>'
        );
      }

      drop.innerHTML = buildScopeBar(counts) + sections.join('') +
        '<div class="vsp-foot"><span>종목 클릭 시 예상 수익 시뮬레이터 자동 세팅</span><span>Esc 닫기</span></div>';
      bindDropEvents([]);
    }

    function bindDropEvents(recList) {
      drop.querySelectorAll('[data-vsp-scope]').forEach(function (sb) {
        sb.onmousedown = function (e) { e.preventDefault(); e.stopPropagation(); };
        sb.onclick = function (e) {
          if (e) { e.preventDefault(); e.stopPropagation(); }
          activeScope = sb.getAttribute('data-vsp-scope') || 'all';
          renderDrop();
          input.focus();
        };
      });
      drop.querySelectorAll('[data-vsp-act]').forEach(function (el) {
        el.onmousedown = function (e) { e.preventDefault(); };
        el.onclick = function () {
          var fn = flatActions[Number(el.getAttribute('data-vsp-act'))];
          closeDrop();
          if (typeof fn === 'function') fn();
        };
      });
      drop.querySelectorAll('[data-vsp-pop]').forEach(function (el) {
        el.onmousedown = function (e) { e.preventDefault(); e.stopPropagation(); };
        el.onclick = function (e) {
          if (e) { e.preventDefault(); e.stopPropagation(); }
          var c = POPULAR_CHIPS[Number(el.getAttribute('data-vsp-pop'))];
          if (c && c.q) {
            input.value = c.q;
            input.focus();
            renderDrop();
          }
        };
      });
      drop.querySelectorAll('[data-vsp-drec]').forEach(function (el) {
        el.onmousedown = function (e) { e.preventDefault(); };
        el.onclick = function () {
          var r = recList[Number(el.getAttribute('data-vsp-drec'))];
          closeDrop();
          if (!r) return;
          if (r.type === 'stock' && r.payload) runStockAction(r.payload);
          else if (r.type === 'apt' && r.aptId) runAptAction({ id: r.aptId, name: r.label, loc: r.sub }, jumpAptFn);
          else if (r.href) window.location.href = r.href;
          else if (r.toolJump || r.catJump) runToolAction({ id: r.key, title: r.label, toolJump: r.toolJump, catJump: r.catJump });
        };
      });
    }

    input.addEventListener('focus', openDrop);
    input.addEventListener('input', function () {
      if (!drop.classList.contains('is-open')) openDrop();
      clearTimeout(timer);
      timer = setTimeout(renderDrop, 60);
    });

    clearBtn.addEventListener('click', function () {
      input.value = '';
      input.focus();
      renderDrop();
    });

    input.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        closeDrop();
        input.blur();
        return;
      }
      var items = drop.querySelectorAll('.vsp-item');
      if (!drop.classList.contains('is-open') || !items.length) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        activeIdx = (activeIdx + 1) % items.length;
        items.forEach(function (el, i) { el.classList.toggle('is-active', i === activeIdx); });
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        activeIdx = (activeIdx - 1 + items.length) % items.length;
        items.forEach(function (el, i) { el.classList.toggle('is-active', i === activeIdx); });
      } else if (e.key === 'Enter' && activeIdx >= 0 && items[activeIdx]) {
        e.preventDefault();
        e.stopImmediatePropagation();
        items[activeIdx].click();
      }
    });

    document.addEventListener('click', function (e) {
      if (!cmdBar.contains(e.target)) closeDrop();
    });

    if (!window.__vspSlashBound) {
      window.__vspSlashBound = true;
      document.addEventListener('keydown', function (e) {
        if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
        var tag = (document.activeElement && document.activeElement.tagName) || '';
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (document.activeElement && document.activeElement.isContentEditable)) return;
        var target = document.getElementById('vtoss-home-search');
        if (!target) return;
        var rect = target.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return;
        e.preventDefault();
        target.focus();
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    }
  }

  window.ValusSpotlight = {
    attach: attach,
    renderMemoryRibbon: renderMemoryRibbon,
    recordRecent: recordRecent
  };
})();
