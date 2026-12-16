/**
 * VALUS LAB v41.0 — 토스증권 완전 모방: 한국주식 · 미국주식 · 채권 쉬운 정보 탐색 & 상세 시트
 * - 단순 현재가 확인(네이버 금융)을 넘어, 초보자도 10초 만에 기업 구조·배당·채권 금리 민감도(듀레이션)·리스크를 이해하는 토스증권형 UI
 * - 100% 0원 · 공식 FRED 금리/환율(macro_pulse.json) 연동 · 개별 종목 매수 권유 0%
 */
(function () {
  'use strict';

  if (window.ValusTossSecurities) return;

  var ASSETS = [
    // ======================== 한국 주식 · 대표 ETF ========================
    {
      id: 'kr_005930', cat: 'kr', ticker: '005930', name: '삼성전자', logo: '삼전', color: '#1428a0',
      currency: 'KRW', price: 61500, chgPct: 1.48, low52: 49900, high52: 88800,
      divPct: 2.35, per: '11.4배', pbr: '1.08배', roe: '9.2%', cap: '약 367조',
      oneliner: '글로벌 메모리 반도체·스마트폰 1위 · HBM 경쟁력이 핵심 변수',
      series: { '1M': [58200, 59100, 58800, 60200, 60900, 61500], '3M': [66000, 61000, 56500, 58900, 60400, 61500], '1Y': [74000, 81000, 86000, 72000, 57000, 61500] },
      whatItDoes: [
        '전 세계 D램·낸드플래시 메모리 반도체와 갤럭시 스마트폰·가전을 생산하는 대한민국 대표 시가총액 1위 기업입니다.',
        '영업이익의 절반 이상이 반도체(DS) 부문에서 나오며, AI 서버용 고대역폭메모리(HBM) 납품 속도와 범용 메모리 판가가 주가를 좌우합니다.',
        '분기 배당(연 4회)을 실시하며, PBR 1배 부근은 역사적 하방 경직성 구간으로 자주 비교됩니다.'
      ],
      risks: [
        'AI 반도체 경쟁사 대비 HBM 세대 전환 지연 또는 범용 D램 재고 증가 시 실적 변동성이 커질 수 있습니다.',
        '원/달러 환율 급락 시 수출 채산성 둔화 요인으로 작용할 수 있습니다.'
      ],
      extUrl: 'https://finance.naver.com/item/main.naver?code=005930',
      dartUrl: 'https://dart.fss.or.kr/'
    },
    {
      id: 'kr_000660', cat: 'kr', ticker: '000660', name: 'SK하이닉스', logo: '하이', color: '#ea002c',
      currency: 'KRW', price: 184500, chgPct: 2.61, low52: 129000, high52: 248500,
      divPct: 0.82, per: '7.6배', pbr: '1.92배', roe: '26.4%', cap: '약 134조',
      oneliner: 'AI 서버용 HBM 글로벌 선도 · 엔비디아 밸류체인 핵심',
      series: { '1M': [171000, 175500, 173000, 179000, 181200, 184500], '3M': [162000, 174000, 188000, 172000, 178500, 184500], '1Y': [141000, 182000, 236000, 174000, 179000, 184500] },
      whatItDoes: [
        'AI 가속기에 들어가는 고대역폭메모리(HBM3E·HBM4) 시장 점유율 1위를 유지 중인 메모리 전문 반도체 기업입니다.',
        '고부가 HBM 비중이 높아 전통적인 반도체 업황 사이클 대비 높은 이익률(ROE)을 기록하고 있습니다.'
      ],
      risks: [
        '미국 빅테크 기업들의 AI 데이터센터 설비투자(CapEx) 속도 조절 시 주가 변동폭이 큽니다.',
        '메모리 가격 사이클 하락 전환 및 설비투자 부담을 주기적으로 확인해야 합니다.'
      ],
      extUrl: 'https://finance.naver.com/item/main.naver?code=000660',
      dartUrl: 'https://dart.fss.or.kr/'
    },
    {
      id: 'kr_035420', cat: 'kr', ticker: '035420', name: 'NAVER', logo: 'N', color: '#03c75a',
      currency: 'KRW', price: 215000, chgPct: 0.92, low52: 151100, high52: 242500,
      divPct: 0.65, per: '19.8배', pbr: '1.28배', roe: '7.4%', cap: '약 34조',
      oneliner: '국내 검색·커머스·웹툰 1위 · AI 쇼핑·광고 수익화가 핵심',
      series: { '1M': [205000, 208500, 211000, 212500, 213800, 215000], '3M': [182000, 194000, 201000, 207000, 212000, 215000], '1Y': [165000, 178000, 192000, 204000, 210000, 215000] },
      whatItDoes: [
        '국내 대표 검색 포털·네이버쇼핑·네이버페이·웹툰 생태계를 운영하는 IT 플랫폼 기업입니다.',
        '서치플랫폼 광고와 커머스 수수료가 핵심 현금창출원이며 AI 추천·쇼핑 앱 개편 성과가 주가 모멘텀입니다.'
      ],
      risks: [
        '글로벌 빅테크·중국 직구 커머스 경쟁 심화 시 광고·쇼핑 성장률 둔화 위험이 있습니다.'
      ],
      extUrl: 'https://finance.naver.com/item/main.naver?code=035420',
      dartUrl: 'https://dart.fss.or.kr/'
    },
    {
      id: 'kr_035720', cat: 'kr', ticker: '035720', name: '카카오', logo: '카카', color: '#ca8a04',
      currency: 'KRW', price: 46500, chgPct: 0.45, low52: 32550, high52: 61900,
      divPct: 0.15, per: '28.5배', pbr: '1.75배', roe: '4.1%', cap: '약 20조',
      oneliner: '국민 메신저 카카오톡 기반 · 톡비즈·페이·모빌리티 생태계',
      series: { '1M': [44200, 44900, 45300, 45800, 46100, 46500], '3M': [40500, 42100, 43800, 44600, 45900, 46500], '1Y': [36500, 41000, 47000, 44000, 45500, 46500] },
      whatItDoes: [
        '카카오톡 메신저를 중심으로 광고(비즈보드)·선물하기·카카오페이·카카오모빌리티·엔터테인먼트를 운영합니다.',
        '핵심 톡비즈 매출 성장과 비핵심 자회사 효율화 여부가 실적 회복의 관건입니다.'
      ],
      risks: [
        '자회사 중복상장 구조와 플랫폼 규제 이슈에 따른 밸류에이션 변동성을 점검해야 합니다.'
      ],
      extUrl: 'https://finance.naver.com/item/main.naver?code=035720',
      dartUrl: 'https://dart.fss.or.kr/'
    },
    {
      id: 'kr_105560', cat: 'kr', ticker: '105560', name: 'KB금융', logo: 'KB', color: '#b45309',
      currency: 'KRW', price: 92800, chgPct: 0.98, low52: 52500, high52: 103900,
      divPct: 3.45, per: '6.8배', pbr: '0.62배', roe: '9.4%', cap: '약 36조',
      oneliner: '국내 1위 금융지주 · 분기배당·자사주 소각 밸류업 대표',
      series: { '1M': [88400, 89500, 91200, 90600, 91900, 92800], '3M': [81500, 86000, 94500, 91000, 90200, 92800], '1Y': [55000, 72000, 84000, 89000, 93500, 92800] },
      whatItDoes: [
        '국민은행·KB증권·KB손해보험·KB국민카드를 보유한 국내 대표 종합금융그룹입니다.',
        '보통주자본비율(CET1) 13% 초과 자본을 자사주 매입·소각과 분기 균등배당으로 환원하는 주주환원 정책이 핵심입니다.'
      ],
      risks: [
        '기준금리 인하 속도가 빠를 경우 은행 순이자마진(NIM)이 축소될 수 있습니다.',
        '부동산 PF·가계대출 연체율 상승 시 대손충당금 적립 부담이 커질 수 있습니다.'
      ],
      extUrl: 'https://finance.naver.com/item/main.naver?code=105560',
      dartUrl: 'https://dart.fss.or.kr/'
    },
    {
      id: 'kr_005380', cat: 'kr', ticker: '005380', name: '현대차', logo: '현대', color: '#0f172a',
      currency: 'KRW', price: 224000, chgPct: -0.44, low52: 185000, high52: 299500,
      divPct: 5.10, per: '4.7배', pbr: '0.58배', roe: '12.6%', cap: '약 47조',
      oneliner: '글로벌 3위 완성차 · 하이브리드 호조·배당수익률 5%대',
      series: { '1M': [231000, 228500, 225000, 226500, 225000, 224000], '3M': [248000, 238000, 229000, 221000, 226000, 224000], '1Y': [198000, 245000, 292000, 242000, 228000, 224000] },
      whatItDoes: [
        '북미·유럽·인도 시장에서 하이브리드(HEV)와 제네시스 SUV 판매 비중을 높이며 글로벌 3위권 완성차 수익성을 유지 중입니다.',
        '배당성향 25% 이상 정책과 우선주·자사주 소각으로 높은 현금 배당 매력을 제공합니다.'
      ],
      risks: [
        '미국 관세 정책 변화 및 전기차 보조금 축소 시 북미 판매 마진 변동 가능성이 있습니다.',
        '글로벌 경기 둔화 시 할부금융 연체율 및 인센티브 비용 증가를 점검해야 합니다.'
      ],
      extUrl: 'https://finance.naver.com/item/main.naver?code=005380',
      dartUrl: 'https://dart.fss.or.kr/'
    },
    {
      id: 'kr_379800', cat: 'kr', ticker: '379800', name: 'KODEX 미국S&P500', logo: 'ETF', color: '#2563eb',
      currency: 'KRW', price: 19450, chgPct: 0.72, low52: 14800, high52: 19980,
      divPct: 1.35, per: '지수추종', pbr: 'ISA·연금', roe: '환노출', cap: '약 3.5조',
      oneliner: '원화로 미국 500대 기업 분산투자 · ISA/연금저축 절세 1순위',
      series: { '1M': [18820, 18950, 19120, 19050, 19310, 19450], '3M': [17600, 18100, 18550, 18900, 19200, 19450], '1Y': [15100, 16400, 17400, 18100, 18950, 19450] },
      whatItDoes: [
        '국내 계좌(ISA·연금저축·IRP)에서 원화로 미국 S&P500 지수에 초저수수료(연 0.0099%대)로 분산 투자하는 대표 ETF입니다.',
        '환노출 구조라 원/달러 환율이 오르면 원화 기준 수익률이 함께 방어되는 특성이 있습니다.'
      ],
      risks: [
        '미국 증시 조정과 원/달러 환율 하락이 동시에 발생하면 원화 기준 평가손실이 확대될 수 있습니다.'
      ],
      extUrl: 'https://finance.naver.com/item/main.naver?code=379800',
      dartUrl: 'https://www.krx.co.kr/'
    },
    {
      id: 'kr_069500', cat: 'kr', ticker: '069500', name: 'KODEX 200', logo: 'K200', color: '#1d4ed8',
      currency: 'KRW', price: 36500, chgPct: 1.12, low52: 31200, high52: 41800,
      divPct: 2.15, per: '코스피200', pbr: '연0.15%', roe: '대표지수', cap: '약 6.5조',
      oneliner: '대한민국 대표 200개 상장사 지수 추종 · 국내 증시 벤치마크 ETF',
      series: { '1M': [34800, 35100, 35400, 35900, 36200, 36500], '3M': [33200, 34100, 34900, 35500, 36000, 36500], '1Y': [32100, 34800, 37600, 35200, 35800, 36500] },
      whatItDoes: [
        '삼성전자·SK하이닉스·현대차·KB금융 등 코스피 대형 우량주 200개에 한 번에 분산 투자합니다.',
        '국내 증시 전체 흐름과 분기 배당을 가장 낮은 비용과 높은 유동성으로 추종할 수 있습니다.'
      ],
      risks: [
        '반도체 업종 비중이 높아 글로벌 IT 경기 변동에 따른 지수 등락폭이 큽니다.'
      ],
      extUrl: 'https://finance.naver.com/item/main.naver?code=069500',
      dartUrl: 'https://www.krx.co.kr/'
    },
    {
      id: 'kr_133690', cat: 'kr', ticker: '133690', name: 'TIGER 미국나스닥100', logo: '나스', color: '#0284c7',
      currency: 'KRW', price: 132000, chgPct: 0.85, low52: 98500, high52: 141200,
      divPct: 0.52, per: '나스닥100', pbr: 'ISA·연금', roe: '환노출', cap: '약 6.8조',
      oneliner: '원화로 미국 기술주 100대 기업 분산 · 연금·ISA 장기 적립 대표',
      series: { '1M': [126500, 128000, 129200, 130100, 131200, 132000], '3M': [118000, 122000, 125500, 128000, 130500, 132000], '1Y': [102000, 112000, 120000, 126000, 129500, 132000] },
      whatItDoes: [
        '애플·마이크로소프트·엔비디아 등 미국 나스닥 비금융 상위 100개 혁신 기업에 원화로 투자합니다.',
        '연금저축·IRP·ISA 절세 계좌에서 과세이연과 저율과세 혜택을 함께 활용할 수 있습니다.'
      ],
      risks: [
        '기술주 집중 편입 구조라 금리 급등기 변동성이 S&P500 대비 크게 나타납니다.'
      ],
      extUrl: 'https://finance.naver.com/item/main.naver?code=133690',
      dartUrl: 'https://www.krx.co.kr/'
    },

    // ======================== 미국 주식 · 대표 ETF ========================
    {
      id: 'us_nvda', cat: 'us', ticker: 'NVDA', name: '엔비디아', logo: 'NVDA', color: '#16a34a',
      currency: 'USD', price: 141.8, chgPct: 2.34, low52: 75.6, high52: 152.9,
      divPct: 0.03, per: '46.2배', pbr: '42.1배', roe: '115%', cap: '$3.47조',
      oneliner: '전 세계 AI GPU 시장 80%+ 독점 · CUDA 생태계 절대 강자',
      series: { '1M': [132, 136, 134, 139, 138.5, 141.8], '3M': [116, 124, 135, 145, 137, 141.8], '1Y': [68, 92, 122, 118, 138, 141.8] },
      whatItDoes: [
        '생성형 AI 학습·추론에 필수적인 데이터센터 GPU(Hopper·Blackwell)와 소프트웨어 플랫폼(CUDA)을 독점 공급합니다.',
        '빅테크(마이크로소프트·메타·구글·아마존)의 AI 인프라 투자가 곧 매출로 직결되는 구조입니다.'
      ],
      risks: [
        '높은 밸류에이션으로 인해 분기 매출 성장률이 시장 기대치에 소폭만 못 미쳐도 급락 변동성이 발생합니다.',
        '빅테크 자체 맞춤형 AI 칩(ASIC) 확대 및 대중국 수출 규제 변수를 점검해야 합니다.'
      ],
      extUrl: 'https://finance.yahoo.com/quote/NVDA',
      dartUrl: 'https://www.sec.gov/edgar/searchedgar/companysearch'
    },
    {
      id: 'us_aapl', cat: 'us', ticker: 'AAPL', name: '애플', logo: 'AAPL', color: '#191f28',
      currency: 'USD', price: 234.5, chgPct: 0.65, low52: 164.1, high52: 242.8,
      divPct: 0.44, per: '33.1배', pbr: '48.0배', roe: '147%', cap: '$3.55조',
      oneliner: '전 세계 22억대 활성 기기 · 고마진 서비스 매출 & 막대한 자사주 소각',
      series: { '1M': [225, 227, 229, 231, 233, 234.5], '3M': [219, 226, 224, 228, 231, 234.5], '1Y': [185, 172, 212, 225, 230, 234.5] },
      whatItDoes: [
        '아이폰·맥·아이패드 생태계 위에서 앱스토어·아이클라우드·애플페이 등 고마진 구독 서비스 매출을 매년 두 자릿수로 키우고 있습니다.',
        '연간 약 1,000억 달러 규모의 자사주 매입·소각으로 주당순이익(EPS)을 꾸준히 방어합니다.'
      ],
      risks: [
        '중국 스마트폰 시장 경쟁 심화와 반독점 규제(앱스토어 수수료 정책 변화)가 핵심 리스크입니다.'
      ],
      extUrl: 'https://finance.yahoo.com/quote/AAPL',
      dartUrl: 'https://www.sec.gov/edgar/searchedgar/companysearch'
    },
    {
      id: 'us_msft', cat: 'us', ticker: 'MSFT', name: '마이크로소프트', logo: 'MSFT', color: '#0369a1',
      currency: 'USD', price: 432.0, chgPct: 0.74, low52: 366.5, high52: 468.3,
      divPct: 0.76, per: '34.2배', pbr: '11.4배', roe: '36.2%', cap: '$3.21조',
      oneliner: '클라우드 Azure · Copilot AI · 오피스365 글로벌 B2B 절대 강자',
      series: { '1M': [418, 422, 425, 427, 430, 432], '3M': [408, 415, 421, 424, 429, 432], '1Y': [375, 412, 445, 420, 428, 432] },
      whatItDoes: [
        '기업용 클라우드(Azure)와 윈도우·오피스365·Copilot AI 구독 매출을 기반으로 안정적인 현금흐름을 창출합니다.',
        '높은 영업이익률과 20년 이상 연속 배당 성장으로 빅테크 중에서도 방어력이 돋보입니다.'
      ],
      risks: [
        'AI 데이터센터 투자 확대에 따른 감가상각 비용 증가와 클라우드 성장률 둔화 여부를 점검해야 합니다.'
      ],
      extUrl: 'https://finance.yahoo.com/quote/MSFT',
      dartUrl: 'https://www.sec.gov/edgar/searchedgar/companysearch'
    },
    {
      id: 'us_tsla', cat: 'us', ticker: 'TSLA', name: '테슬라', logo: 'TSLA', color: '#dc2626',
      currency: 'USD', price: 342.0, chgPct: 1.85, low52: 138.8, high52: 414.5,
      divPct: 0.0, per: '92.4배', pbr: '15.2배', roe: '19.4%', cap: '$1.09조',
      oneliner: '글로벌 전기차·에너지저장(ESS) 선도 · FSD 자율주행·로보택시 핵심',
      series: { '1M': [315, 322, 328, 334, 338, 342], '3M': [248, 272, 305, 326, 336, 342], '1Y': [175, 210, 245, 290, 325, 342] },
      whatItDoes: [
        '전기차 판매와 에너지저장장치(메가팩 ESS) 외에 완전자율주행(FSD) 소프트웨어와 휴머노이드 로봇을 개발합니다.',
        '차량 인도량 마진과 FSD·로보택시 상용화 일정에 따라 주가 탄력이 크게 움직입니다.'
      ],
      risks: [
        '높은 밸류에이션과 전기차 가격 경쟁, 높은 일일 변동성(베타)을 반드시 감안해야 합니다.'
      ],
      extUrl: 'https://finance.yahoo.com/quote/TSLA',
      dartUrl: 'https://www.sec.gov/edgar/searchedgar/companysearch'
    },
    {
      id: 'us_voo', cat: 'us', ticker: 'VOO', name: 'Vanguard S&P 500 ETF', logo: 'VOO', color: '#0f766e',
      currency: 'USD', price: 548.2, chgPct: 0.58, low52: 432.0, high52: 556.4,
      divPct: 1.28, per: '24.5배', pbr: '연0.03%', roe: '500기업', cap: '$560B+',
      oneliner: '워런 버핏 추천 미국 500대 기업 정통 ETF · 초저비용 장기 복리',
      series: { '1M': [532, 536, 540, 538, 545, 548.2], '3M': [505, 518, 526, 534, 541, 548.2], '1Y': [442, 474, 502, 516, 535, 548.2] },
      whatItDoes: [
        '미국 시가총액 상위 500개 우량 기업을 운용 수수료 연 0.03%로 한 번에 담는 글로벌 대표 인덱스 ETF입니다.',
        '분기마다 부진한 기업을 탈락시키고 신규 성장 기업을 자동 편입해 장기 우상향 복리 구조를 유지합니다.'
      ],
      risks: [
        '상위 빅테크 7개 종목 비중이 약 30% 수준으로 높아 금리 급등기에는 기술주 조정 영향을 받습니다.'
      ],
      extUrl: 'https://finance.yahoo.com/quote/VOO',
      dartUrl: 'https://investor.vanguard.com/'
    },
    {
      id: 'us_schd', cat: 'us', ticker: 'SCHD', name: '슈와브 미국 배당성장 ETF', logo: 'SCHD', color: '#0284c7',
      currency: 'USD', price: 28.9, chgPct: 0.35, low52: 24.4, high52: 29.7,
      divPct: 3.55, per: '16.8배', pbr: '연0.06%', roe: '배당성장', cap: '$64B+',
      oneliner: '10년 연속 배당 지급 미국 우량 100종목 · 연 3.5%대 배당+성장',
      series: { '1M': [28.1, 28.3, 28.4, 28.6, 28.8, 28.9], '3M': [26.8, 27.4, 28.0, 28.5, 28.7, 28.9], '1Y': [25.2, 26.0, 26.5, 27.6, 28.4, 28.9] },
      whatItDoes: [
        '현금흐름이 탄탄하고 10년 이상 꾸준히 배당을 늘려온 미국 우량 가치주 100개(금융·헬스케어·필수소비재 등)에 분산 투자합니다.',
        '분기 배당금 자체가 연평균 8~10% 성장해 은퇴·현금흐름 포트폴리오의 핵심으로 활용됩니다.'
      ],
      risks: [
        '빅테크 성장주 강세장에서는 S&P500·나스닥100 대비 수익률이 뒤처질 수 있습니다.'
      ],
      extUrl: 'https://finance.yahoo.com/quote/SCHD',
      dartUrl: 'https://www.schwabassetmanagement.com/'
    },
    {
      id: 'us_qqq', cat: 'us', ticker: 'QQQ', name: 'Invesco 나스닥 100 ETF', logo: 'QQQ', color: '#4f46e5',
      currency: 'USD', price: 516.4, chgPct: 0.82, low52: 402.0, high52: 526.8,
      divPct: 0.58, per: '31.8배', pbr: '연0.20%', roe: '나스닥100', cap: '$310B+',
      oneliner: '미국 빅테크·AI 혁신 100개 기업 직투 대표 ETF · 글로벌 거래량 최상위',
      series: { '1M': [498, 503, 507, 510, 513, 516.4], '3M': [472, 486, 495, 504, 511, 516.4], '1Y': [415, 448, 476, 492, 508, 516.4] },
      whatItDoes: [
        '미국 나스닥 시장을 이끄는 AI·반도체·클라우드·소프트웨어 대표 100개 기업에 집중 투자합니다.',
        '지난 10여 년간 글로벌 주요 지수 중 가장 높은 장기 누적 성과를 기록해 온 성장 대표 ETF입니다.'
      ],
      risks: [
        '상위 빅테크 집중도가 높아 금리 상승·실적 조정 국면에서 낙폭이 크게 나타날 수 있습니다.'
      ],
      extUrl: 'https://finance.yahoo.com/quote/QQQ',
      dartUrl: 'https://www.invesco.com/'
    },
    {
      id: 'us_jepi', cat: 'us', ticker: 'JEPI', name: 'JP모건 커버드콜 월배당 ETF', logo: 'JEPI', color: '#0f766e',
      currency: 'USD', price: 58.6, chgPct: 0.21, low52: 53.8, high52: 60.4,
      divPct: 7.45, per: '월분배', pbr: '연0.35%', roe: '커버드콜', cap: '$37B+',
      oneliner: '미국 저변동 우량주 + 콜옵션 프리미엄 · 연 7%대 매월 달러 현금흐름',
      series: { '1M': [57.9, 58.1, 58.2, 58.3, 58.5, 58.6], '3M': [56.8, 57.2, 57.7, 58.0, 58.3, 58.6], '1Y': [55.1, 56.2, 57.0, 57.6, 58.1, 58.6] },
      whatItDoes: [
        'S&P500 내 저변동 우량주 포트폴리오에 콜옵션 매도(ELN) 전략을 결합해 매월 높은 분배금을 지급합니다.',
        '횡보장·완만한 상승장에서 월 현금흐름을 만드는 인컴 자산으로 활용됩니다.'
      ],
      risks: [
        '강세장에서는 옵션 매도 구조상 주가 상승폭이 제한(상단 캡)되며 분배금 수준도 변동성에 따라 달라집니다.'
      ],
      extUrl: 'https://finance.yahoo.com/quote/JEPI',
      dartUrl: 'https://am.jpmorgan.com/'
    },

    // ======================== 채권 · 금리 (토스 채권탭 완전 모방) ========================
    {
      id: 'bd_us10y', cat: 'bond', isBond: true, ticker: 'US10Y / IEF', name: '미국 국채 10년물 (중기채)', logo: '국채', color: '#1e3a8a',
      currency: 'USD', price: 93.4, chgPct: 0.42, low52: 88.2, high52: 99.6,
      divPct: 5.08, duration: 7.4, credit: 'AA+ (미 정부)', maturity: '7~10년',
      per: '연 5.08%', pbr: '듀레이션 7.4', roe: '미 재무부', cap: '기준금리 벤치마크',
      oneliner: '글로벌 모든 자산 가격의 기준 · 금리 1%p 하락 시 채권가 약 +7.4% 상승',
      series: { '1M': [92.1, 92.5, 91.9, 92.8, 93.0, 93.4], '3M': [96.2, 95.0, 93.4, 92.1, 92.9, 93.4], '1Y': [94.8, 91.5, 93.2, 97.4, 92.6, 93.4] },
      whatItDoes: [
        '미국 정부가 원리금을 지급하는 전 세계 안전자산 벤치마크입니다. 실시간 수익률은 미 연준(FRED) 공식 통계와 자동 동기화됩니다.',
        '채권은 금리와 가격이 반대로 움직입니다. 듀레이션 7.4년 기준 시장금리가 1%p 내리면 약 7.4% 자본차익이 발생하는 구조입니다.'
      ],
      risks: [
        '인플레이션 재점화나 미 재정적자 확대로 국채금리가 추가 상승하면 만기 전 중도 매도 시 평가손실이 발생할 수 있습니다.'
      ],
      extUrl: 'https://fred.stlouisfed.org/series/DGS10',
      dartUrl: 'https://home.treasury.gov/'
    },
    {
      id: 'bd_sgov', cat: 'bond', isBond: true, ticker: 'SGOV', name: '미국 초단기 국채 (0~3개월)', logo: 'SGOV', color: '#059669',
      currency: 'USD', price: 100.42, chgPct: 0.04, low52: 100.05, high52: 100.74,
      divPct: 3.88, duration: 0.1, credit: 'AA+ (미 정부)', maturity: '0~3개월',
      per: '연 3.88%', pbr: '월배당', roe: '변동성 극소', cap: '달러 파킹 1위',
      oneliner: '달러 현금 파킹 최강자 · 매월 초 미 국채 이자 배당 지급',
      series: { '1M': [100.12, 100.18, 100.24, 100.30, 100.36, 100.42], '3M': [100.10, 100.35, 100.12, 100.38, 100.22, 100.42], '1Y': [100.15, 100.40, 100.20, 100.45, 100.25, 100.42] },
      whatItDoes: [
        '만기 3개월 이내 미국 초단기 국채(T-Bill)에 투자해 금리 변동에 따른 가격 하락 위험이 거의 없는 달러 파킹용 ETF입니다.',
        '매월 초 미국 연준 기준금리 수준의 이자를 달러 분배금으로 지급받아 투자 대기자금을 굴리는 용도로 널리 쓰입니다.'
      ],
      risks: [
        '달러 자산이므로 원/달러 환율이 하락할 경우 원화 환산 수익률이 줄어들 수 있습니다.'
      ],
      extUrl: 'https://finance.yahoo.com/quote/SGOV',
      dartUrl: 'https://www.ishares.com/'
    },
    {
      id: 'bd_tlt', cat: 'bond', isBond: true, ticker: 'TLT', name: '미국 20년+ 초장기 국채 ETF', logo: 'TLT', color: '#7c3aed',
      currency: 'USD', price: 89.6, chgPct: 0.78, low52: 84.5, high52: 101.6,
      divPct: 4.45, duration: 16.5, credit: 'AA+ (미 정부)', maturity: '20년 이상',
      per: '연 4.45%', pbr: '듀레이션 16.5', roe: '월배당', cap: '금리인하 레버리지',
      oneliner: '금리 1%p 하락 시 약 +16.5% 가격 반등 · 경기침체 헤지 대표',
      series: { '1M': [87.2, 88.0, 87.5, 88.6, 89.0, 89.6], '3M': [97.4, 94.2, 91.5, 88.4, 88.9, 89.6], '1Y': [93.2, 88.5, 91.8, 99.2, 88.2, 89.6] },
      whatItDoes: [
        '만기 20년 이상 미국 장기 국채만 담아 매월 이자 분배금을 지급하는 초장기채 ETF입니다.',
        '듀레이션이 약 16.5년으로 길어 경기 침체나 금리 인하 국면에서 주식 하락을 방어하는 강한 자본차익 효과를 냅니다.'
      ],
      risks: [
        '금리가 1%p 오를 경우 반대로 채권 가격이 약 -16% 하락할 수 있어 일반 주식 수준의 큰 변동성을 감안해야 합니다.'
      ],
      extUrl: 'https://finance.yahoo.com/quote/TLT',
      dartUrl: 'https://www.ishares.com/'
    },
    {
      id: 'bd_kr_cd', cat: 'bond', isBond: true, ticker: '459580', name: 'KODEX CD금리액티브 (원화 파킹)', logo: '원화', color: '#0f766e',
      currency: 'KRW', price: 105420, chgPct: 0.01, low52: 101900, high52: 105420,
      divPct: 3.15, duration: 0.05, credit: 'AAA (은행권)', maturity: '초단기 매일복리',
      per: '연 3.15%', pbr: '원화 파킹', roe: 'ISA/연금 활용', cap: '약 9조+',
      oneliner: '단 하루만 맡겨도 CD 91일물 금리가 매일 쌓이는 원화 파킹 ETF',
      series: { '1M': [105160, 105210, 105260, 105310, 105360, 105420], '3M': [104600, 104760, 104920, 105080, 105250, 105420], '1Y': [102100, 102800, 103500, 104200, 104850, 105420] },
      whatItDoes: [
        '양도성예금증서(CD 91일물) 금리를 일할 계산해 매일 기준가에 반영하는 국내 대표 원화 파킹 ETF입니다.',
        '중도 해지 손실 없이 언제든 매도해 청약 계약금·주식 매수 대기자금을 유연하게 보관할 수 있습니다.'
      ],
      risks: [
        '한국은행 기준금리가 인하되면 향후 기대 이자 수익률도 함께 낮아집니다.'
      ],
      extUrl: 'https://finance.naver.com/item/main.naver?code=459580',
      dartUrl: 'https://www.krx.co.kr/'
    },
    {
      id: 'bd_kr_10y', cat: 'bond', isBond: true, ticker: '148070', name: 'KODEX 국고채10년 (한국 국채)', logo: '국고10', color: '#1d4ed8',
      currency: 'KRW', price: 112500, chgPct: 0.28, low52: 105400, high52: 116800,
      divPct: 2.95, duration: 8.2, credit: 'AA (대한민국 정부)', maturity: '10년 중장기',
      per: '연 2.95%', pbr: '듀레이션 8.2', roe: '원화 안전자산', cap: '약 1.8조',
      oneliner: '대한민국 국고채 10년물 추종 · 한국은행 금리 인하기 자본차익 대표',
      series: { '1M': [110800, 111200, 111600, 111900, 112200, 112500], '3M': [108900, 109800, 110600, 111400, 112000, 112500], '1Y': [106500, 108200, 110100, 111500, 112100, 112500] },
      whatItDoes: [
        '대한민국 정부가 발행한 만기 10년 국고채에 투자하는 국내 대표 중장기 채권 ETF입니다.',
        '환율 변동 걱정 없이 원화로 국내 시장금리 하락 시 채권 가격 상승 효과를 얻을 수 있습니다.'
      ],
      risks: [
        '국내 국고채 금리가 반등할 경우 듀레이션(약 8.2년)에 비례해 단기 평가손실이 발생할 수 있습니다.'
      ],
      extUrl: 'https://finance.naver.com/item/main.naver?code=148070',
      dartUrl: 'https://www.krx.co.kr/'
    }
  ];

  var STAR_KEY = 'valus_sec_stars_v1';
  function loadStars() {
    try {
      var raw = localStorage.getItem(STAR_KEY);
      var arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
  }
  function saveStars(arr) {
    try { localStorage.setItem(STAR_KEY, JSON.stringify(arr)); } catch (e) {}
  }

  var state = {
    tab: 'kr', // 'kr' | 'us' | 'bond' | 'star' | 'all'
    quickFilter: 'all', // 'all' | 'up' | 'down' | 'highdiv' | 'nearlow'
    sortBy: 'default', // 'default' | 'chg' | 'div'
    stars: loadStars(),
    query: '',
    compactMode: false, // v109.0 토스증권식 테이블 요약 접기/펼치기 밀도 토글
    showKrwForUs: true,
    usdKrw: 1325.5,
    jpy100Krw: 821.1,
    eurKrw: 1432.4,
    fxAmt: 1000,
    fxBase: 'USD',
    us10y: 4.92,
    fedFunds: 3.88,
    selected: null,
    compareId: null, // v108.0 구글 파이낸스식 % 정규화 비교 종목 ID
    detailTab: 'info', // 'info' | 'sim' | 'links'
    period: '3M',
    simMan: 1000, // 투자금(만 원)
    indices: null,
    quotesUpdatedAt: ''
  };

  function applyMarketQuotes(q) {
    if (!q || typeof q !== 'object') return;
    if (q.indices) state.indices = q.indices;
    if (q.updated_at) state.quotesUpdatedAt = String(q.updated_at);
    if (q.assets) {
      ASSETS.forEach(function (a) {
        var live = q.assets[a.id];
        if (!live) return;
        if (isFinite(Number(live.price)) && Number(live.price) > 0) a.price = Number(live.price);
        if (isFinite(Number(live.chg_pct))) a.chgPct = Number(live.chg_pct);
        if (isFinite(Number(live.low52)) && Number(live.low52) > 0) a.low52 = Number(live.low52);
        if (isFinite(Number(live.high52)) && Number(live.high52) > 0) a.high52 = Number(live.high52);
        if (live.series && Array.isArray(live.series['1M']) && live.series['1M'].length >= 2) {
          a.series = live.series;
        }
      });
    }
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function syncLiveMacroSnapshots() {
    fetch('./macro_pulse.json?t=' + Math.floor(Date.now() / 60000))
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        if (!data || !data.snapshots) return;
        var s = data.snapshots;
        if (s.usd_krw) state.usdKrw = Number(s.usd_krw);
        if (s.us_10y) {
          state.us10y = Number(s.us_10y);
          var b10 = ASSETS.find(function (a) { return a.id === 'bd_us10y'; });
          if (b10) { b10.divPct = state.us10y; b10.per = '연 ' + state.us10y.toFixed(2) + '%'; }
        }
        if (s.fed_funds) {
          state.fedFunds = Number(s.fed_funds);
          var bSg = ASSETS.find(function (a) { return a.id === 'bd_sgov'; });
          if (bSg) { bSg.divPct = state.fedFunds; bSg.per = '연 ' + state.fedFunds.toFixed(2) + '%'; }
        }
        renderBoard();
      })
      .catch(function () {});

    fetch('./market_quotes.json?t=' + Math.floor(Date.now() / 60000))
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (q) {
        if (q) {
          applyMarketQuotes(q);
          renderBoard();
        }
      })
      .catch(function () {});
  }

  function computeFxSummary() {
    var amt = Math.max(0, Number(state.fxAmt) || 0);
    var usd = Number(state.usdKrw) || 1325.5;
    var jpy1 = (Number(state.jpy100Krw) || 821.1) / 100;
    var eur = Number(state.eurKrw) || 1432.4;
    if (state.fxBase === 'USD') {
      return '= ' + Math.round(amt * usd).toLocaleString('ko-KR') + '원 · €' + ((amt * usd) / eur).toFixed(1) + ' · ¥' + Math.round((amt * usd) / jpy1).toLocaleString('ko-KR');
    }
    if (state.fxBase === 'JPY') {
      return '= ' + Math.round(amt * jpy1).toLocaleString('ko-KR') + '원 · $' + ((amt * jpy1) / usd).toFixed(2);
    }
    if (state.fxBase === 'EUR') {
      return '= ' + Math.round(amt * eur).toLocaleString('ko-KR') + '원 · $' + ((amt * eur) / usd).toFixed(2);
    }
    return '= $' + (amt / usd).toFixed(2) + ' · ¥' + Math.round(amt / jpy1).toLocaleString('ko-KR') + ' · €' + (amt / eur).toFixed(2);
  }

  function formatAssetPrice(a) {
    if (a.currency === 'KRW') return Math.round(a.price).toLocaleString('ko-KR') + '원';
    if (state.showKrwForUs) {
      return Math.round(a.price * state.usdKrw).toLocaleString('ko-KR') + '원';
    }
    return '$' + Number(a.price).toFixed(2);
  }

  function buildMiniSparkSvg(vals, isUp) {
    if (!Array.isArray(vals) || vals.length < 2) return '';
    var min = Math.min.apply(null, vals);
    var max = Math.max.apply(null, vals);
    var span = Math.max(0.0001, max - min);
    var pts = vals.map(function (v, i) {
      var x = (i / (vals.length - 1)) * 52 + 2;
      var y = 21 - ((v - min) / span) * 17;
      return x.toFixed(1) + ',' + y.toFixed(1);
    }).join(' ');
    var stroke = isUp ? '#f04452' : '#3182f6';
    return '<svg class="vts-spark" viewBox="0 0 56 24" aria-hidden="true"><polyline fill="none" stroke="' + stroke + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" points="' + pts + '"/></svg>';
  }

  function buildDetailChartSvg(vals, isUp) {
    if (!Array.isArray(vals) || vals.length < 2) return '';
    var min = Math.min.apply(null, vals);
    var max = Math.max.apply(null, vals);
    var span = Math.max(0.0001, max - min);
    var w = 560, h = 132;
    var coords = vals.map(function (v, i) {
      var x = 14 + (i / (vals.length - 1)) * (w - 28);
      var y = 114 - ((v - min) / span) * 92;
      return [x, y];
    });
    var linePts = coords.map(function (c) { return c[0].toFixed(1) + ',' + c[1].toFixed(1); }).join(' ');
    var areaPts = '14,122 ' + linePts + ' ' + (w - 14) + ',122';
    var stroke = isUp ? '#f04452' : '#3182f6';
    var fill = isUp ? 'rgba(240,68,82,0.10)' : 'rgba(49,130,246,0.10)';
    var last = coords[coords.length - 1];
    return '<svg viewBox="0 0 ' + w + ' ' + h + '" style="width:100%;height:126px;display:block;" aria-label="가격 추이 참고 차트">' +
      '<polygon points="' + areaPts + '" fill="' + fill + '"/>' +
      '<polyline fill="none" stroke="' + stroke + '" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" points="' + linePts + '"/>' +
      '<circle cx="' + last[0].toFixed(1) + '" cy="' + last[1].toFixed(1) + '" r="5" fill="' + stroke + '" stroke="#ffffff" stroke-width="2"/>' +
    '</svg>';
  }

  function buildCompareChartSvg(baseA, cmpA, period) {
    var s1 = (baseA && baseA.series && (baseA.series[period] || baseA.series['3M'])) || [];
    var s2 = (cmpA && cmpA.series && (cmpA.series[period] || cmpA.series['3M'])) || [];
    if (s1.length < 2 || s2.length < 2) return buildDetailChartSvg(s1, baseA.chgPct >= 0);
    var p1 = s1.map(function (v) { return ((v / Math.max(0.0001, s1[0])) - 1) * 100; });
    var p2 = s2.map(function (v) { return ((v / Math.max(0.0001, s2[0])) - 1) * 100; });
    var all = p1.concat(p2, [0]);
    var min = Math.min.apply(null, all);
    var max = Math.max.apply(null, all);
    var span = Math.max(1, max - min);
    var w = 560, h = 136;
    function toY(v) { return 114 - ((v - min) / span) * 90; }
    function toPts(arr) {
      return arr.map(function (v, i) {
        var x = 16 + (i / (arr.length - 1)) * (w - 32);
        return [x, toY(v)];
      });
    }
    var c1 = toPts(p1);
    var c2 = toPts(p2);
    var y0 = toY(0).toFixed(1);
    var l1 = c1.map(function (c) { return c[0].toFixed(1) + ',' + c[1].toFixed(1); }).join(' ');
    var l2 = c2.map(function (c) { return c[0].toFixed(1) + ',' + c[1].toFixed(1); }).join(' ');
    var last1 = c1[c1.length - 1];
    var last2 = c2[c2.length - 1];
    return '<svg viewBox="0 0 ' + w + ' ' + h + '" style="width:100%;height:130px;display:block;" aria-label="구글 파이낸스형 두 종목 수익률 정규화 비교 차트">' +
      '<line x1="16" y1="' + y0 + '" x2="' + (w - 16) + '" y2="' + y0 + '" stroke="#cbd5e1" stroke-width="1.2" stroke-dasharray="4 3"/>' +
      '<text x="16" y="' + Math.max(12, Number(y0) - 4) + '" font-size="10" font-weight="700" fill="#64748b">0%</text>' +
      '<polyline fill="none" stroke="#1b64da" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" points="' + l1 + '"/>' +
      '<polyline fill="none" stroke="#7c3aed" stroke-width="2.6" stroke-dasharray="6 3" stroke-linecap="round" stroke-linejoin="round" points="' + l2 + '"/>' +
      '<circle cx="' + last1[0].toFixed(1) + '" cy="' + last1[1].toFixed(1) + '" r="4.5" fill="#1b64da" stroke="#ffffff" stroke-width="2"/>' +
      '<circle cx="' + last2[0].toFixed(1) + '" cy="' + last2[1].toFixed(1) + '" r="4.5" fill="#7c3aed" stroke="#ffffff" stroke-width="2"/>' +
    '</svg>';
  }

  function calcSeriesRetPct(vals) {
    if (!Array.isArray(vals) || vals.length < 2 || !vals[0]) return 0;
    return ((vals[vals.length - 1] / vals[0]) - 1) * 100;
  }

  function renderBoard() {
    var mount = document.getElementById('valus-toss-sec-mount');
    if (!mount) return;

    var q = state.query.trim().toLowerCase();
    var tabFiltered = ASSETS.filter(function (a) {
      if (state.tab === 'star') {
        if (state.stars.indexOf(a.id) === -1) return false;
      } else if (state.tab !== 'all' && a.cat !== state.tab) {
        return false;
      }
      if (!q) return true;
      var hay = (a.name + ' ' + a.ticker + ' ' + a.oneliner).toLowerCase();
      return hay.indexOf(q) !== -1;
    });

    function calcPos52(a) {
      var span = Math.max(0.0001, (Number(a.high52) || 0) - (Number(a.low52) || 0));
      if (!a.low52 || !a.high52 || a.high52 <= a.low52) return 50;
      return Math.max(0, Math.min(100, ((Number(a.price) - Number(a.low52)) / span) * 100));
    }

    function matchQuickFilter(a, qf) {
      if (qf === 'up') return Number(a.chgPct) > 0;
      if (qf === 'down') return Number(a.chgPct) < 0;
      if (qf === 'highdiv') return Number(a.divPct) >= 3.0;
      if (qf === 'nearlow') return !a.isBond && calcPos52(a) <= 35;
      return true;
    }

    var quickChips = [
      { id: 'all', label: '전체', cnt: tabFiltered.length },
      { id: 'up', label: '📈 상승 중', cnt: tabFiltered.filter(function (a) { return matchQuickFilter(a, 'up'); }).length },
      { id: 'down', label: '📉 내린 편', cnt: tabFiltered.filter(function (a) { return matchQuickFilter(a, 'down'); }).length },
      { id: 'highdiv', label: '💰 배당·금리 3%+', cnt: tabFiltered.filter(function (a) { return matchQuickFilter(a, 'highdiv'); }).length },
      { id: 'nearlow', label: '🔍 52주 저점 근처', cnt: tabFiltered.filter(function (a) { return matchQuickFilter(a, 'nearlow'); }).length }
    ];

    var filtered = tabFiltered.filter(function (a) { return matchQuickFilter(a, state.quickFilter); });

    if (state.sortBy === 'chg') {
      filtered = filtered.slice().sort(function (a, b) { return (b.chgPct || 0) - (a.chgPct || 0); });
    } else if (state.sortBy === 'div') {
      filtered = filtered.slice().sort(function (a, b) { return (b.divPct || 0) - (a.divPct || 0); });
    }

    var tabs = [
      { id: 'kr', label: '한국주식·ETF' },
      { id: 'us', label: '미국주식·ETF' },
      { id: 'bond', label: '채권·파킹금리' },
      { id: 'star', label: '★ 관심 (' + state.stars.length + ')' },
      { id: 'all', label: '전체 (' + ASSETS.length + ')' }
    ];

    var starSummaryHtml = '';
    if (state.stars.length > 0) {
      var starredAssets = ASSETS.filter(function (x) { return state.stars.indexOf(x.id) !== -1; });
      if (starredAssets.length) {
        var avgDiv = starredAssets.reduce(function (s, x) { return s + (Number(x.divPct) || 0); }, 0) / starredAssets.length;
        var netYrMan = Math.round(10000 * (avgDiv / 100) * 0.846);
        var netMoMan = (netYrMan / 12).toFixed(1);
        starSummaryHtml = '<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;padding:10px 14px;margin-bottom:10px;border-radius:10px;background:#eff6ff;border:1px solid #bfdbfe;font-size:0.78rem;font-weight:700;color:#1e3a8a;font-variant-numeric:tabular-nums;">' +
          '<span>★ 내 관심 포트폴리오 (' + starredAssets.length + '종목) 평균 배당·금리 <strong>연 ' + avgDiv.toFixed(2) + '%</strong></span>' +
          '<span>1억 균등 분산 시 세후 월 약 <strong>' + netMoMan + '만원</strong> (연 ' + netYrMan.toLocaleString('ko-KR') + '만원)</span>' +
        '</div>';
      }
    }

    var rowsHtml = filtered.map(function (a, idx) {
      var up = a.chgPct >= 0;
      var chgTxt = (up ? '+' : '') + a.chgPct.toFixed(2) + '%';
      var subMetric = a.isBond ? ('수익률 ' + a.divPct.toFixed(2) + '%') : chgTxt;
      var isStar = state.stars.indexOf(a.id) !== -1;
      return '<div class="vts-row-wrap" style="display:flex;align-items:center;gap:4px;border-bottom:1px solid #f2f4f6;">' +
        '<button type="button" class="vts-star-btn" data-vts-star="' + esc(a.id) + '" aria-label="관심종목 저장 ' + esc(a.name) + '" style="flex-shrink:0;appearance:none;border:0;background:transparent;width:32px;height:36px;display:grid;place-items:center;font-size:1.1rem;cursor:pointer;color:' + (isStar ? '#f59e0b' : '#94a3b8') + ';line-height:1;">' + (isStar ? '★' : '☆') + '</button>' +
        '<button type="button" class="vts-row" data-vts-id="' + esc(a.id) + '" style="flex:1 1 0%;min-width:0;border-bottom:0;padding-left:4px;">' +
          '<div class="vts-row-left">' +
            '<span class="vts-rank">' + (idx + 1) + '</span>' +
            '<span class="vts-logo" style="background:' + esc(a.color) + ';">' + esc(a.logo) + '</span>' +
            '<div class="vts-info">' +
              '<div class="vts-name-line"><span class="vts-name">' + esc(a.name) + '</span><span class="vts-ticker">' + esc(a.ticker) + '</span></div>' +
              '<div class="vts-oneliner">' + esc(a.oneliner) + '</div>' +
            '</div>' +
          '</div>' +
          '<div class="vts-row-right">' +
            buildMiniSparkSvg(a.series['1M'], up) +
            '<div class="vts-price-col">' +
              '<div class="vts-price">' + esc(formatAssetPrice(a)) + '</div>' +
              '<span class="vts-chg ' + (up ? 'up' : 'dn') + '">' + esc(subMetric) + '</span>' +
            '</div>' +
          '</div>' +
        '</button>' +
      '</div>';
    }).join('');

    var idxOrder = ['idx_kospi', 'idx_kosdaq', 'idx_sp500', 'idx_nasdaq'];
    var idxHtml = state.indices
      ? '<div class="vts-index-strip" aria-label="한·미 주요 지수">' +
          idxOrder.map(function (ik) {
            var it = state.indices[ik];
            if (!it) return '';
            var upI = Number(it.chg_pct) >= 0;
            return '<div class="vts-idx-card">' +
              '<div class="vts-idx-name">' + esc(it.name) + '</div>' +
              '<div class="vts-idx-val">' + Number(it.price).toLocaleString('ko-KR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '</div>' +
              '<div class="vts-idx-chg ' + (upI ? 'up' : 'dn') + '">' + (upI ? '+' : '') + Number(it.chg_pct).toFixed(2) + '%</div>' +
            '</div>';
          }).join('') +
        '</div>'
      : '';

    var fxConvHtml =
      '<div class="vts-fx-bar" style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;padding:12px 14px;margin-bottom:14px;border-radius:12px;background:#f8fafc;border:1px solid #e2e8f0;font-variant-numeric:tabular-nums;">' +
        '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">' +
          '<span style="font-size:0.78rem;font-weight:800;color:#0f172a;">실시간 환율 계산기</span>' +
          '<select id="vts-fx-base" aria-label="기준 통화" style="height:32px;padding:0 8px;border:1px solid #cbd5e1;border-radius:8px;background:#fff;font-size:0.8rem;font-weight:700;color:#0f172a;">' +
            '<option value="USD"' + (state.fxBase === 'USD' ? ' selected' : '') + '>미국 달러 ($)</option>' +
            '<option value="JPY"' + (state.fxBase === 'JPY' ? ' selected' : '') + '>일본 엔 (¥)</option>' +
            '<option value="EUR"' + (state.fxBase === 'EUR' ? ' selected' : '') + '>유로 (€)</option>' +
            '<option value="KRW"' + (state.fxBase === 'KRW' ? ' selected' : '') + '>대한민국 원 (₩)</option>' +
          '</select>' +
          '<input id="vts-fx-amt" type="number" min="0" step="any" value="' + esc(state.fxAmt) + '" aria-label="환산 금액" style="width:120px;height:32px;padding:0 10px;border:1px solid #cbd5e1;border-radius:8px;background:#fff;font-size:0.84rem;font-weight:800;color:#0f172a;" />' +
        '</div>' +
        '<div id="vts-fx-out" style="font-size:0.84rem;font-weight:900;color:#1d4ed8;">' + esc(computeFxSummary()) + '</div>' +
      '</div>';

    mount.innerHTML =
      '<section class="vts-shell" aria-label="토스증권형 주식·ETF·채권 쉬운 탐색 보드">' +
        idxHtml +
        fxConvHtml +
        '<div class="vts-head">' +
          '<div class="vts-title-group">' +
            '<h3>주식 · ETF · 채권 시세 보드</h3>' +
            '<p>종목이나 채권을 누르면 기업 구조 · 세후 배당/이자 · 금리 민감도를 바로 확인할 수 있습니다.</p>' +
          '</div>' +
          '<div class="vts-controls">' +
            '<input type="search" class="vts-search" id="vts-search-inp" placeholder="종목·ETF·채권 검색" value="' + esc(state.query) + '" />' +
            '<select id="vts-sort-sel" aria-label="종목 정렬" style="height:36px;padding:0 10px;border:1px solid #d1d5db;border-radius:10px;background:#fff;font-size:0.78rem;font-weight:700;color:#334155;">' +
              '<option value="default"' + (state.sortBy === 'default' ? ' selected' : '') + '>기본순</option>' +
              '<option value="chg"' + (state.sortBy === 'chg' ? ' selected' : '') + '>등락률 높은순</option>' +
              '<option value="div"' + (state.sortBy === 'div' ? ' selected' : '') + '>배당·금리 높은순</option>' +
            '</select>' +
            '<button type="button" class="vts-cur-btn' + (state.compactMode ? ' is-krw' : '') + '" id="vts-compact-toggle">' + (state.compactMode ? '요약 펼치기' : '요약 접기') + '</button>' +
            '<button type="button" class="vts-cur-btn' + (state.showKrwForUs ? ' is-krw' : '') + '" id="vts-cur-toggle">' + (state.showKrwForUs ? '₩ 원화 보기' : '$ 달러 보기') + '</button>' +
          '</div>' +
        '</div>' +
        '<div class="vts-tabs" role="tablist">' +
          tabs.map(function (t) {
            return '<button type="button" class="vts-tab' + (state.tab === t.id ? ' active' : '') + '" data-vts-tab="' + t.id + '">' + esc(t.label) + '</button>';
          }).join('') +
        '</div>' +
        '<div class="vts-qbar" role="radiogroup" aria-label="쉬운 원탭 종목 필터">' +
          quickChips.map(function (c) {
            var active = state.quickFilter === c.id;
            return '<button type="button" class="vts-qchip' + (active ? ' is-on' : '') + '" role="radio" aria-checked="' + (active ? 'true' : 'false') + '" data-vts-qf="' + c.id + '">' +
              '<span>' + esc(c.label) + '</span>' +
              '<span class="vts-qcnt">' + c.cnt + '</span>' +
            '</button>';
          }).join('') +
        '</div>' +
        starSummaryHtml +
        '<div class="vts-list' + (state.compactMode ? ' is-compact' : '') + '">' + (rowsHtml || '<div style="padding:20px;text-align:center;font-size:0.82rem;color:#6b7684;">' + (state.tab === 'star' ? '종목 왼쪽 ☆ 버튼을 눌러 관심 포트폴리오를 담아보세요.' : (state.quickFilter !== 'all' ? '선택한 쉬운 조건에 맞는 종목이 현재 탭에 없습니다. <button type="button" id="vts-qf-reset" style="margin-left:6px;padding:4px 10px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;color:#1b64da;font-weight:800;cursor:pointer;">조건 해제</button>' : '검색 결과가 없습니다.')) + '</div>') + '</div>' +
        '<div class="vts-foot">※ 시세 기준: ' + esc(state.quotesUpdatedAt || '최신 종가') + ' · 실시간 환율 ' + Number(state.usdKrw).toLocaleString('ko-KR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '원 · 미 국채 10Y ' + state.us10y.toFixed(2) + '% · 연준 ' + state.fedFunds.toFixed(2) + '%. 특정 종목 매수·매도 권유가 아닙니다.</div>' +
      '</section>';

    var inp = document.getElementById('vts-search-inp');
    if (inp) {
      inp.oninput = function () { state.query = inp.value; renderBoard(); };
    }
    var fxBaseEl = document.getElementById('vts-fx-base');
    var fxAmtEl = document.getElementById('vts-fx-amt');
    var fxOutEl = document.getElementById('vts-fx-out');
    if (fxBaseEl) {
      fxBaseEl.onchange = function () {
        state.fxBase = fxBaseEl.value;
        if (fxOutEl) fxOutEl.textContent = computeFxSummary();
      };
    }
    if (fxAmtEl) {
      fxAmtEl.oninput = function () {
        state.fxAmt = Math.max(0, Number(fxAmtEl.value) || 0);
        if (fxOutEl) fxOutEl.textContent = computeFxSummary();
      };
    }
    var cmpToggle = document.getElementById('vts-compact-toggle');
    if (cmpToggle) {
      cmpToggle.onclick = function () {
        state.compactMode = !state.compactMode;
        renderBoard();
      };
    }
    var curBtn = document.getElementById('vts-cur-toggle');
    if (curBtn) {
      curBtn.onclick = function () {
        state.showKrwForUs = !state.showKrwForUs;
        renderBoard();
        if (state.selected) renderDetailModal();
      };
    }
    var sortSel = document.getElementById('vts-sort-sel');
    if (sortSel) {
      sortSel.onchange = function () { state.sortBy = sortSel.value; renderBoard(); };
    }
    mount.querySelectorAll('[data-vts-tab]').forEach(function (b) {
      b.onclick = function () { state.tab = b.getAttribute('data-vts-tab'); renderBoard(); };
    });
    mount.querySelectorAll('[data-vts-qf]').forEach(function (qb) {
      qb.onclick = function () { state.quickFilter = qb.getAttribute('data-vts-qf') || 'all'; renderBoard(); };
    });
    var qfReset = document.getElementById('vts-qf-reset');
    if (qfReset) {
      qfReset.onclick = function () { state.quickFilter = 'all'; renderBoard(); };
    }
    mount.querySelectorAll('[data-vts-star]').forEach(function (sb) {
      sb.addEventListener('click', function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        if (ev.stopImmediatePropagation) ev.stopImmediatePropagation();
        var id = sb.getAttribute('data-vts-star');
        var idx = state.stars.indexOf(id);
        if (idx === -1) state.stars.push(id);
        else state.stars.splice(idx, 1);
        saveStars(state.stars);
        renderBoard();
      });
    });
    mount.querySelectorAll('[data-vts-id]').forEach(function (b) {
      b.addEventListener('click', function (ev) {
        if (ev.target && ev.target.closest && ev.target.closest('[data-vts-star]')) return;
        var found = ASSETS.find(function (x) { return x.id === b.getAttribute('data-vts-id'); });
        if (found) openDetailModal(found);
      });
    });
  }

  function openDetailModal(asset) {
    state.selected = asset;
    state.compareId = null;
    state.detailTab = 'info';
    state.period = '3M';
    renderDetailModal();
  }

  function renderDetailModal() {
    var a = state.selected;
    var bd = document.getElementById('vts-detail-backdrop');
    if (!a) {
      if (bd) bd.hidden = true;
      return;
    }
    if (!bd) {
      bd = document.createElement('div');
      bd.id = 'vts-detail-backdrop';
      bd.className = 'vts-backdrop';
      bd.setAttribute('role', 'dialog');
      bd.setAttribute('aria-modal', 'true');
      bd.setAttribute('aria-label', '종목 및 채권 상세 정보');
      bd.addEventListener('click', function (ev) {
        if (ev.target === bd) { state.selected = null; bd.hidden = true; }
      });
      document.body.appendChild(bd);
    }
    bd.hidden = false;

    var up = a.chgPct >= 0;
    var chgTxt = (up ? '+' : '') + a.chgPct.toFixed(2) + '%';
    var pos52 = Math.max(4, Math.min(96, Math.round(((a.price - a.low52) / Math.max(0.0001, a.high52 - a.low52)) * 100)));
    var series = a.series[state.period] || a.series['3M'];
    var secPriceTxt = a.currency === 'USD'
      ? (state.showKrwForUs ? ('$' + a.price.toFixed(2) + ' 기준') : (Math.round(a.price * state.usdKrw).toLocaleString('ko-KR') + '원 환산'))
      : 'KRX 원화 기준';

    var bodyHtml = '';
    if (state.detailTab === 'info') {
      var m1Help = a.isBond ? '만기 보유 시 기대되는 연간 이자율 기준' : '1년 순이익 대비 주가 수준 (낮을수록 저평가 경향)';
      var m2Help = a.isBond ? '금리 1%p 하락 시 예상되는 채권 가격 상승폭(%)' : '순자산 대비 주가 수준 또는 연간 총수수료';
      var m3Help = a.isBond ? '발행 주체 신용등급 및 지급 구조' : '자기자본으로 1년간 이익을 내는 효율성';
      var m4Help = a.isBond ? '만기 구간 및 자금 활용 성격' : '매년 주주에게 현금으로 돌려주는 배당 비율';

      var posEasy = pos52 <= 30
        ? ('최근 1년(52주) 가격 중 아래쪽 ' + pos52 + '% 구간으로 비교적 많이 내려온 위치예요.')
        : (pos52 >= 75
          ? ('최근 1년(52주) 가격 중 위쪽 ' + pos52 + '% 구간으로 고점 근처에 와 있어요.')
          : ('최근 1년(52주) 가격 중 중간(' + pos52 + '%) 구간에서 움직이고 있어요.'));
      var divEasy = a.divPct > 0
        ? (' 1억 원을 넣으면 세후 월 약 ' + ((10000 * (a.divPct / 100) * 0.846) / 12).toFixed(1) + '만 원 ' + (a.isBond ? '이자' : '배당') + ' 흐름이 참고돼요.')
        : '';
      var peers = ASSETS.filter(function (x) { return x.cat === a.cat && x.id !== a.id; }).slice(0, 4);
      var cmpAsset = state.compareId ? ASSETS.find(function (x) { return x.id === state.compareId && x.id !== a.id; }) : null;
      var perRet = calcSeriesRetPct(series);
      var perUp = perRet >= 0;
      var perLbl = state.period === '1M' ? '1달' : (state.period === '3M' ? '3달' : '1년');
      var cmpRet = cmpAsset ? calcSeriesRetPct((cmpAsset.series && (cmpAsset.series[state.period] || cmpAsset.series['3M'])) || []) : 0;

      var compareTableHtml = cmpAsset
        ? '<table class="vts-cmp-tbl" aria-label="두 종목 1px 헤어라인 비교표">' +
            '<thead><tr><th>종목</th><th>현재가</th><th>' + perLbl + ' 추이</th><th>배당·금리</th><th>PER/기준</th></tr></thead>' +
            '<tbody>' +
              '<tr><td><span class="vts-cmp-dot is-a"></span><strong>' + esc(a.name) + '</strong></td><td>' + esc(formatAssetPrice(a)) + '</td><td class="' + (perUp ? 'up' : 'dn') + '">' + (perUp ? '+' : '') + perRet.toFixed(1) + '%</td><td>' + a.divPct.toFixed(2) + '%</td><td>' + esc(a.per) + '</td></tr>' +
              '<tr><td><span class="vts-cmp-dot is-b"></span><strong>' + esc(cmpAsset.name) + '</strong></td><td>' + esc(formatAssetPrice(cmpAsset)) + '</td><td class="' + (cmpRet >= 0 ? 'up' : 'dn') + '">' + (cmpRet >= 0 ? '+' : '') + cmpRet.toFixed(1) + '%</td><td>' + cmpAsset.divPct.toFixed(2) + '%</td><td>' + esc(cmpAsset.per) + '</td></tr>' +
            '</tbody>' +
          '</table>'
        : '';

      bodyHtml =
        '<div class="vts-chart-box">' +
          '<div class="vts-gf-head">' +
            '<span class="vts-gf-ret ' + (perUp ? 'up' : 'dn') + '">' +
              '<span class="vts-dir-dot ' + (perUp ? 'up' : 'dn') + '" aria-hidden="true">' + (perUp ? '↑' : '↓') + '</span>' +
              '<span>' + perLbl + ' 기준 ' + (perUp ? '+' : '') + perRet.toFixed(1) + '%</span>' +
            '</span>' +
            '<div class="vts-gf-cmp-chips">' +
              (cmpAsset
                ? '<span class="vts-gf-tag is-a">' + esc(a.name) + '</span>' +
                  '<button type="button" class="vts-gf-tag is-b" id="vts-cmp-clear">' + esc(cmpAsset.name) + ' ×</button>'
                : (peers.length
                  ? '<span class="vts-gf-lbl">겹쳐 비교:</span>' + peers.slice(0, 2).map(function (pr) {
                      return '<button type="button" class="vts-gf-add" data-vts-cmp="' + esc(pr.id) + '">+ ' + esc(pr.name) + '</button>';
                    }).join('')
                  : '')) +
            '</div>' +
          '</div>' +
          (cmpAsset ? buildCompareChartSvg(a, cmpAsset, state.period) : buildDetailChartSvg(series, perUp)) +
          '<div class="vts-period-row">' +
            ['1M', '3M', '1Y'].map(function (p) {
              var lbl = p === '1M' ? '1달' : (p === '3M' ? '3달' : '1년');
              return '<button type="button" class="vts-period-btn' + (state.period === p ? ' active' : '') + '" data-vts-per="' + p + '">' + lbl + '</button>';
            }).join('') +
          '</div>' +
          (function () {
            // v117.0: 토스증권 시그니처 '그때 넣었으면 지금 얼마?' 1초 타임머신 바
            var tmAmt = Number(state.simMan) || 1000;
            var tmNow = Math.max(0, Math.round(tmAmt * (1 + perRet / 100)));
            var tmDiff = tmNow - tmAmt;
            var tmUp = tmDiff >= 0;
            var presets = [100, 500, 1000, 3000];
            return '<div class="vts-tm-box" aria-label="과거 수익 1초 타임머신">' +
              '<div class="vts-tm-top">' +
                '<span class="vts-tm-lbl">⏱️ ' + perLbl + ' 전 넣었으면 지금 얼마?</span>' +
                '<div class="vts-tm-chips">' +
                  presets.map(function (pm) {
                    var pl = pm >= 1000 ? (pm / 1000) + '천만' : (pm + '만');
                    return '<button type="button" class="vts-tm-chip' + (tmAmt === pm ? ' is-on' : '') + '" data-vts-tm="' + pm + '">' + pl + '</button>';
                  }).join('') +
                '</div>' +
              '</div>' +
              '<div class="vts-tm-res">' +
                '<span>' + tmAmt.toLocaleString('ko-KR') + '만 원 → <strong class="vts-tm-now">' + tmNow.toLocaleString('ko-KR') + '만 원</strong></span>' +
                '<span class="vts-tm-diff ' + (tmUp ? 'up' : 'dn') + '">' + (tmUp ? '+' : '') + tmDiff.toLocaleString('ko-KR') + '만 원 (' + (perUp ? '+' : '') + perRet.toFixed(1) + '%)</span>' +
              '</div>' +
              '<div class="vts-tm-note">선택 기간 과거 추이 단순 환산(세금·수수료 제외, 참고용)</div>' +
            '</div>';
          })() +
          compareTableHtml +
          '<div class="vts-52w-bar">' +
            '<div style="display:flex;justify-content:space-between;font-weight:800;color:#333d4b;"><span>52주 가격 위치</span><span style="color:#2563eb;">하단 대비 ' + pos52 + '% 구간</span></div>' +
            '<div class="vts-52w-track"><span class="vts-52w-dot" style="left:' + pos52 + '%;"></span></div>' +
            '<div class="vts-52w-labels"><span>52주 최저 ' + (a.currency === 'USD' ? ('$' + a.low52) : (a.low52.toLocaleString('ko-KR') + '원')) + '</span><span>52주 최고 ' + (a.currency === 'USD' ? ('$' + a.high52) : (a.high52.toLocaleString('ko-KR') + '원')) + '</span></div>' +
          '</div>' +
        '</div>' +

        '<div class="vts-easy-box">' +
          '<div class="vts-easy-txt">✨ <strong>10초 쉬운 해석:</strong> ' + esc(posEasy + divEasy) + '</div>' +
          '<button type="button" class="vts-copy-btn" id="vts-copy-stock-brief">📋 요약 복사</button>' +
        '</div>' +

        '<div class="vts-metric-grid">' +
          '<div class="vts-m-card"><div class="vts-m-k">' + (a.isBond ? '연 수익률 (금리)' : 'PER (주가수익비율)') + ' <span class="vts-qmark" tabindex="0" data-tip="' + esc(m1Help) + '" aria-label="설명">?</span></div><div class="vts-m-v">' + esc(a.per) + '</div><div class="vts-m-help">' + m1Help + '</div></div>' +
          '<div class="vts-m-card"><div class="vts-m-k">' + (a.isBond ? '듀레이션 (금리 민감도)' : 'PBR / 운용수수료') + ' <span class="vts-qmark" tabindex="0" data-tip="' + esc(m2Help) + '" aria-label="설명">?</span></div><div class="vts-m-v">' + esc(a.pbr) + '</div><div class="vts-m-help">' + m2Help + '</div></div>' +
          '<div class="vts-m-card"><div class="vts-m-k">' + (a.isBond ? '신용등급 / 발행처' : 'ROE / 구조') + ' <span class="vts-qmark" tabindex="0" data-tip="' + esc(m3Help) + '" aria-label="설명">?</span></div><div class="vts-m-v">' + esc(a.isBond ? a.credit : a.roe) + '</div><div class="vts-m-help">' + m3Help + '</div></div>' +
          '<div class="vts-m-card"><div class="vts-m-k">' + (a.isBond ? '만기 구간' : '배당수익률 (연)') + ' <span class="vts-qmark" tabindex="0" data-tip="' + esc(m4Help) + '" aria-label="설명">?</span></div><div class="vts-m-v">' + esc(a.isBond ? a.maturity : (a.divPct.toFixed(2) + '%')) + '</div><div class="vts-m-help">' + m4Help + '</div></div>' +
        '</div>' +

        '<div class="vts-procon-grid">' +
          '<div class="vts-plain-box is-pro">' +
            '<h4>💡 핵심 구조 · 강점 포인트</h4>' +
            '<ul>' + a.whatItDoes.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>' +
          '</div>' +
          '<div class="vts-plain-box is-con">' +
            '<h4>⚠️ 반드시 체크할 리스크</h4>' +
            '<ul>' + a.risks.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>' +
          '</div>' +
        '</div>' +
        (peers.length
          ? '<div class="vts-plain-box">' +
              '<h4>⚖️ 같은 분야 다른 종목 바로 비교하기</h4>' +
              '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px;">' +
                peers.map(function (pr) {
                  var pUp = pr.chgPct >= 0;
                  return '<button type="button" data-vts-peer="' + esc(pr.id) + '" style="display:inline-flex;align-items:center;gap:6px;padding:7px 11px;border-radius:10px;border:1px solid #e2e8f0;background:#ffffff;color:#191f28;font-family:inherit;font-size:0.78rem;font-weight:800;cursor:pointer;">' +
                    '<span>' + esc(pr.name) + '</span>' +
                    '<span style="color:' + (pUp ? '#f04452' : '#3182f6') + ';font-variant-numeric:tabular-nums;">' + (pUp ? '+' : '') + pr.chgPct.toFixed(2) + '%</span>' +
                  '</button>';
                }).join('') +
              '</div>' +
            '</div>'
          : '');
    } else if (state.detailTab === 'sim') {
      var amtMan = state.simMan;
      var netRate = (a.divPct / 100) * 0.846; // 배당·이자소득세 15.4% 차감
      var annualNetMan = Math.round(amtMan * netRate);
      var monthlyNetMan = (amtMan * netRate / 12).toFixed(1);
      var dur = Number(a.duration || 0);
      var cutGainMan = Math.round(amtMan * (dur / 100)); // 금리 -1%p 시 채권가 상승분
      var yr5CompMan = Math.round(amtMan * Math.pow(1 + Math.max(0.03, (a.divPct / 100) + (a.isBond ? 0 : 0.045)), 5));

      bodyHtml =
        '<div class="vts-sim-box">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;font-size:0.82rem;font-weight:800;">' +
            '<span>💰 내 돈 대입 시뮬레이터</span>' +
            '<strong style="color:#1d4ed8;font-size:1.0rem;">' + amtMan.toLocaleString('ko-KR') + '만 원 (' + (amtMan / 10000).toFixed(2).replace(/\.00$/, '') + '억)</strong>' +
          '</div>' +
          '<input type="range" id="vts-sim-range" min="100" max="30000" step="100" value="' + amtMan + '" style="width:100%;margin-top:8px;accent-color:#3182f6;" />' +
          '<div class="vts-sim-grid">' +
            '<div class="vts-sim-cell"><span>예상 세후 연 ' + (a.isBond ? '이자' : '배당금') + ' (15.4% 차감)</span><strong>약 ' + annualNetMan.toLocaleString('ko-KR') + '만 원/년</strong></div>' +
            '<div class="vts-sim-cell"><span>월 환산 현금흐름</span><strong>약 ' + monthlyNetMan + '만 원/월</strong></div>' +
            (a.isBond
              ? '<div class="vts-sim-cell"><span>금리 -1%p 인하 시 가격 효과</span><strong style="color:#f04452;">약 +' + cutGainMan.toLocaleString('ko-KR') + '만 원 (+' + dur.toFixed(1) + '%)</strong></div>' +
                '<div class="vts-sim-cell"><span>금리 +1%p 상승 시 가격 효과</span><strong style="color:#3182f6;">약 -' + cutGainMan.toLocaleString('ko-KR') + '만 원 (-' + dur.toFixed(1) + '%)</strong></div>'
              : '<div class="vts-sim-cell"><span>5년 장기 복리 참고 평가액</span><strong>약 ' + yr5CompMan.toLocaleString('ko-KR') + '만 원</strong></div>' +
                '<div class="vts-sim-cell"><span>ISA 절세 계좌 활용 시</span><strong style="color:#047857;">비과세 200~400만 + 9.9% 분리과세</strong></div>'
            ) +
          '</div>' +
          '<p style="margin:10px 0 0;font-size:0.70rem;color:#6b7684;line-height:1.45;">※ 과거 수익률·현재 배당률·듀레이션 기반 단순 수학 참고치이며 미래 수익을 보장하지 않습니다.</p>' +
        '</div>';
    } else {
      bodyHtml =
        '<div class="vts-plain-box">' +
          '<h4>🔗 공식 시세 · 공시 · 원클릭 연동</h4>' +
          '<p style="margin:0 0 12px;font-size:0.79rem;color:#4e5968;line-height:1.5;">실제 매매 전 공식 실시간 호가와 전자공시(DART/SEC/FRED) 원문을 1클릭으로 교차 확인하세요.</p>' +
          '<div class="vts-ext-row">' +
            '<a class="vts-ext-btn primary" href="' + esc(a.extUrl) + '" target="_blank" rel="noopener noreferrer">📊 공식 실시간 시세 열기 →</a>' +
            '<a class="vts-ext-btn" href="' + esc(a.dartUrl) + '" target="_blank" rel="noopener noreferrer">🏛️ 공식 공시·통계 원문 →</a>' +
            '<a class="vts-ext-btn" style="border-color:#fecaca;background:#fff5f5;color:#b91c1c;" href="https://www.youtube.com/results?search_query=' + encodeURIComponent(a.name + ' ' + (a.isBond ? '채권 금리 분석' : '실적 분석 전망')) + '" target="_blank" rel="noopener noreferrer">▶ 유튜브 심층 분석 영상 →</a>' +
          '</div>' +
        '</div>';
    }

    bd.innerHTML =
      '<div class="vts-sheet">' +
        '<div class="vts-sh-head">' +
          '<div class="vts-sh-top">' +
            '<div class="vts-sh-title">' +
              '<span class="vts-logo" style="background:' + esc(a.color) + ';">' + esc(a.logo) + '</span>' +
              '<div><h3 class="vts-sh-name">' + esc(a.name) + ' <span class="vts-ticker">' + esc(a.ticker) + '</span></h3><div class="vts-sh-sub">' + esc(a.oneliner) + '</div></div>' +
            '</div>' +
            '<button type="button" class="vts-cur-btn" id="vts-sh-close" aria-label="닫기">✕</button>' +
          '</div>' +
          '<div class="vts-sh-price-row">' +
            '<div><span class="vts-sh-price">' + esc(formatAssetPrice(a)) + '</span><span class="vts-sh-badge ' + (up ? 'up' : 'dn') + '">' + (a.isBond ? ('연 ' + a.divPct.toFixed(2) + '%') : chgTxt) + '</span></div>' +
            '<span style="font-size:0.74rem;color:#6b7684;font-weight:700;">' + esc(secPriceTxt) + ' · ' + esc(a.cap) + '</span>' +
          '</div>' +
        '</div>' +
        '<div class="vts-sh-tabs" role="tablist">' +
          '<button type="button" class="vts-sh-tab' + (state.detailTab === 'info' ? ' active' : '') + '" data-vts-dtab="info">📊 쉬운 종목·채권 정보</button>' +
          '<button type="button" class="vts-sh-tab' + (state.detailTab === 'sim' ? ' active' : '') + '" data-vts-dtab="sim">💰 배당·이자·금리 계산</button>' +
          '<button type="button" class="vts-sh-tab' + (state.detailTab === 'links' ? ' active' : '') + '" data-vts-dtab="links">🏛️ 공식 시세·공시</button>' +
        '</div>' +
        '<div class="vts-sh-body">' + bodyHtml + '</div>' +
      '</div>';

    document.getElementById('vts-sh-close').onclick = function () { state.selected = null; bd.hidden = true; };
    bd.querySelectorAll('[data-vts-dtab]').forEach(function (b) {
      b.onclick = function () { state.detailTab = b.getAttribute('data-vts-dtab'); renderDetailModal(); };
    });
    bd.querySelectorAll('[data-vts-per]').forEach(function (b) {
      b.onclick = function () { state.period = b.getAttribute('data-vts-per'); renderDetailModal(); };
    });
    bd.querySelectorAll('[data-vts-tm]').forEach(function (tb) {
      tb.onclick = function () {
        state.simMan = Number(tb.getAttribute('data-vts-tm')) || 1000;
        renderDetailModal();
      };
    });
    var copyStBtn = document.getElementById('vts-copy-stock-brief');
    if (copyStBtn) {
      copyStBtn.onclick = function () {
        var curPerRet = calcSeriesRetPct(series);
        var pLbl2 = state.period === '1M' ? '1달' : (state.period === '3M' ? '3달' : '1년');
        var briefTxt = '[VALUS 종목 10초 요약] ' + a.name + ' (' + a.ticker + ')\n' +
          '• 현재가: ' + formatAssetPrice(a) + ' (' + chgTxt + ' · ' + pLbl2 + ' ' + (curPerRet >= 0 ? '+' : '') + curPerRet.toFixed(1) + '%)\n' +
          '• 배당/금리: 연 ' + a.divPct.toFixed(2) + '% · 52주 하단 대비 ' + pos52 + '% 구간\n' +
          '• 핵심: ' + (a.oneliner || '');
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(briefTxt).catch(function () {});
        }
        copyStBtn.textContent = '✓ 복사됨';
        setTimeout(function () { if (copyStBtn) copyStBtn.textContent = '📋 요약 복사'; }, 1800);
      };
    }
    bd.querySelectorAll('[data-vts-cmp]').forEach(function (cb) {
      cb.onclick = function () { state.compareId = cb.getAttribute('data-vts-cmp'); renderDetailModal(); };
    });
    var cmpClr = document.getElementById('vts-cmp-clear');
    if (cmpClr) {
      cmpClr.onclick = function () { state.compareId = null; renderDetailModal(); };
    }
    bd.querySelectorAll('[data-vts-peer]').forEach(function (b) {
      b.onclick = function () {
        var found = ASSETS.find(function (x) { return x.id === b.getAttribute('data-vts-peer'); });
        if (found) openDetailModal(found);
      };
    });
    var simRng = document.getElementById('vts-sim-range');
    if (simRng) {
      simRng.oninput = function () { state.simMan = Number(simRng.value) || 1000; renderDetailModal(); };
    }
  }

  function syncTabWithSector(secKey) {
    if (secKey === 'kr') state.tab = 'kr';
    else if (secKey === 'us') state.tab = 'us';
    else if (secKey === 'fx' || secKey === 'macro') state.tab = 'bond';
    renderBoard();
  }

  function init() {
    renderBoard();
    syncLiveMacroSnapshots();
    window.addEventListener('valus:live-updated', function (ev) {
      var snap = ev && ev.detail;
      if (!snap) return;
      if (snap.fx && Number(snap.fx.usdKrw) > 500) {
        state.usdKrw = Number(snap.fx.usdKrw);
        if (Number(snap.fx.jpy100Krw) > 100) state.jpy100Krw = Number(snap.fx.jpy100Krw);
        if (Number(snap.fx.eurKrw) > 500) state.eurKrw = Number(snap.fx.eurKrw);
      }
      if (snap.quotes) applyMarketQuotes(snap.quotes);
      renderBoard();
      if (state.selected) renderDetailModal();
    });
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && state.selected) {
        state.selected = null;
        renderDetailModal();
      }
    });
  }

  window.ValusTossSecurities = {
    init: init,
    syncTabWithSector: syncTabWithSector,
    setTab: function (tabId) {
      if (tabId) state.tab = tabId;
      renderBoard();
    },
    openById: function (id) {
      var found = ASSETS.find(function (x) { return x.id === id; });
      if (found) openDetailModal(found);
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
