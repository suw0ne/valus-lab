/**
 * VALUS LAB 시장 지표 신호등 · 의사결정 도우미 보드 (0원 · CSP 'self' · 실시간 JSON 연동)
 *
 * 설계 원칙:
 * - 숫자만 나열하지 않고 모든 핵심 거시·증시·코인·전국 4.4만 아파트 실거래 지표에
 *   ① 3초 신호등 배지(여유/중립/부담/공포) ② 저점─●─고점 시각적 위치 게이지 ③ 쉬운 해요체 의사결정 가이드 제공.
 * - '간단히 보기 / 상세 지표' 토글 + '내 상황별 의사결정 도우미(무주택·갈아타기·주식·코인)'로
 *   VALUS 킬러 도구(살 수 있는 집 역탐색 · 내 순자산 · 1:1 비교)로 즉시 연결.
 * - 법무 준수: 특정 매물·종목 매수/매도 추천 0%, 객관적 조건부 의사결정 참고 가이드.
 */
(function (global) {
  "use strict";

  function escHtml(v) {
    return String(v == null ? "" : v)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function clampPct(val, min, max) {
    if (max <= min) return 50;
    return Math.max(3, Math.min(97, Math.round(((val - min) / (max - min)) * 100)));
  }

  function formatMan(man) {
    var n = Math.round(Number(man) || 0);
    if (n <= 0) return "-";
    var uk = Math.floor(n / 10000);
    var rem = n % 10000;
    if (uk > 0 && rem > 0) return uk + "억 " + rem.toLocaleString("ko-KR") + "만";
    if (uk > 0) return uk + "억";
    return rem.toLocaleString("ko-KR") + "만";
  }

  async function loadAllLiveData() {
    var results = await Promise.all([
      fetch("./macro_pulse.json").then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }),
      fetch("./market_quotes.json").then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }),
      fetch("./real_trades_kr/nationwide_rankings.json").then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }),
      fetch("./coins_all/coins_master.json").then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })
    ]);
    return { macro: results[0] || {}, quotes: results[1] || {}, realty: results[2] || {}, coins: results[3] || {} };
  }

  function buildIndicators(d) {
    var s = d.macro.snapshots || {};
    var fxv = d.macro.fx_visual || {};
    var btcv = d.macro.btc_visual || {};
    var idx = d.quotes.indices || {};
    var seoul = (d.realty.sido_summary || []).find(function (x) { return x.sido_cd === "11"; }) || {};

    var us10y = Number(s.us_10y || 0);
    var usdKrw = Number(s.usd_krw || 0);
    var cpi = Number(s.us_cpi_yoy_pct || 0);
    var m2 = Number(s.us_m2_yoy_pct || 0);
    var spread = Number(s.us_spread_10y2y || 0);
    var fng = Number(btcv.fng_value != null ? btcv.fng_value : (s.btc_fng || 0));
    var kospi = idx.idx_kospi || {};
    var sp500 = idx.idx_sp500 || {};

    var us10yTone = us10y >= 4.5 ? "red" : (us10y >= 3.8 ? "amber" : "green");
    var us10yBadge = us10y >= 4.5 ? "🔴 고금리 부담" : (us10y >= 3.8 ? "🟡 중립 경계" : "🟢 금리 완화");

    var fxMin = Number(fxv.fx_min_12m || 1280);
    var fxMax = Number(fxv.fx_max_12m || 1550);
    var fxPct = fxv.range_pct != null ? Math.max(3, Math.min(97, Math.round(Number(fxv.range_pct)))) : clampPct(usdKrw, fxMin, fxMax);
    var fxTone = fxPct <= 25 ? "green" : (fxPct >= 75 ? "red" : "amber");
    var fxBadge = fxPct <= 25 ? "🟢 12개월 하단권" : (fxPct >= 75 ? "🔴 고환율 부담" : "🟡 중간 레인지");

    var fngTone = fng <= 25 ? "blue" : (fng >= 75 ? "red" : "green");
    var fngBadge = fng <= 25 ? "🔵 극단 공포" : (fng >= 75 ? "🔴 과열 주의" : "🟢 안정 구간");

    var cpiTone = cpi >= 3.3 ? "red" : (cpi >= 2.5 ? "amber" : "green");
    var cpiBadge = cpi >= 3.3 ? "🔴 물가 끈적함" : (cpi >= 2.5 ? "🟡 목표 상회" : "🟢 물가 안정");

    var m2Tone = m2 >= 4.0 ? "green" : (m2 >= 0 ? "amber" : "red");
    var m2Badge = m2 >= 4.0 ? "🟢 유동성 확장" : (m2 >= 0 ? "🟡 완만 증가" : "🔴 유동성 축소");

    var spTone = spread < 0 ? "red" : (spread < 0.3 ? "amber" : "green");
    var spBadge = spread < 0 ? "🔴 침체 경보(역전)" : (spread < 0.3 ? "🟡 정상화 초기" : "🟢 정상 구간");

    var kospiPct = clampPct(Number(kospi.price || 0), Number(kospi.low52 || 1), Number(kospi.high52 || 2));
    var sp500Pct = clampPct(Number(sp500.price || 0), Number(sp500.low52 || 1), Number(sp500.high52 || 2));
    var coinItems = Array.isArray(d.coins && d.coins.items) ? d.coins.items : [];
    var coinTotal = coinItems.length;
    var coinUpPct = coinTotal ? Math.round((coinItems.filter(function (c) { return Number(c.ch) > 0; }).length / coinTotal) * 100) : null;
    var kimpList = coinItems.filter(function (c) { return c && c.kp != null && isFinite(Number(c.kp)) && Math.abs(Number(c.kp)) < 30; });
    var avgKimp = kimpList.length ? (kimpList.reduce(function (acc, c) { return acc + Number(c.kp); }, 0) / kimpList.length) : null;
    var coinMetaTxt = (coinTotal ? (coinTotal + "종 상승 " + coinUpPct + "%") : "") + (avgKimp != null ? (" · 평균 김프 " + (avgKimp >= 0 ? "+" : "") + avgKimp.toFixed(1) + "%") : "");

    return {
      lights: [
        {
          name: "🏠 부동산·주담대",
          tone: us10yTone,
          status: us10y >= 4.5 ? "금리 부담 · 선별 접근" : "금리 안정 · 여력 개선",
          tip: "미 10년물 " + us10y + "% 구간 — 영끌보다 DSR·월 원리금 30% 이내 안전 매수가 핵심이에요."
        },
        {
          name: "💵 원/달러 환율",
          tone: fxTone,
          status: fxPct <= 25 ? "12개월 하단 (원화 강세)" : "환율 변동 경계",
          tip: usdKrw.toLocaleString("ko-KR") + "원 (12개월 레인지 하위 " + fxPct + "%) — 달러·미국 ETF 분할 적립 부담이 낮아진 구간이에요."
        },
        {
          name: "📈 한국 · 미국 증시",
          tone: kospiPct < 35 ? "blue" : "amber",
          status: "국장 52주 " + kospiPct + "% · 미장 " + sp500Pct + "%",
          tip: "코스피는 52주 저점 근처, S&P500은 중상단 흐름이에요. 한쪽 몰빵보다 비중 리밸런싱 점검 구간이에요."
        },
        {
          name: "🪙 코인 시장 심리",
          tone: fngTone,
          status: "공포·탐욕 " + fng + "점" + (avgKimp != null ? (" · 김프 " + (avgKimp >= 0 ? "+" : "") + avgKimp.toFixed(1) + "%") : (" (" + (fng <= 25 ? "극단 공포" : "중립") + ")")),
          tip: (coinMetaTxt ? (coinMetaTxt + " — ") : "") + "심리가 극도로 얼어붙은 구간이에요. 빚투·레버리지는 피하고 여유 현금 비중부터 지키세요."
        }
      ],
      cards: [
        {
          name: "미국 국채 10년물 금리 (주담대·할인율 기준)",
          date: s.us_10y_date || "FRED",
          val: us10y ? us10y.toFixed(2) + "%" : "-",
          delta: "기준금리 " + (s.fed_funds || "-") + "%",
          deltaDir: "up",
          tone: us10yTone,
          badge: us10yBadge,
          pct: clampPct(us10y, 2.5, 5.5),
          lowLbl: "저금리 2.5%",
          midLbl: "중립 4.0%",
          highLbl: "고금리 5.5%",
          meaning: "<strong>결정에 주는 뜻:</strong> 주담대 고정금리와 직결되는 지표예요. 4.5% 이상 고금리 구간에서는 대출 원금을 보수적으로 잡고 월 원리금이 실수령액 30~35%를 넘지 않게 설계하세요.",
          core: true
        },
        {
          name: "원/달러 환율 (해외투자·수입물가 기준)",
          date: "실시간 환율 피드",
          val: usdKrw ? usdKrw.toLocaleString("ko-KR") + "원" : "-",
          delta: "12개월 하위 " + fxPct + "%",
          deltaDir: "down",
          tone: fxTone,
          badge: fxBadge,
          pct: fxPct,
          lowLbl: "12M 저점 " + Math.round(fxMin) + "원",
          midLbl: "중간",
          highLbl: "12M 고점 " + Math.round(fxMax) + "원",
          meaning: "<strong>결정에 주는 뜻:</strong> 12개월 변동폭 중 하단에 위치해 환전·미국 지수 ETF 적립 시 환차손 부담이 이전 고점(1,500원대) 대비 크게 줄어든 구간이에요.",
          core: true
        },
        {
          name: "비트코인 공포·탐욕 & " + (coinTotal || 698) + "종 코인 체온",
          date: btcv.fng_date || "실시간",
          val: fng + "점 / 100",
          delta: "BTC " + formatMan(Math.round(Number(s.btc_krw || 0) / 10000)) + (coinMetaTxt ? (" · " + coinMetaTxt) : ""),
          deltaDir: Number(s.btc_change_24h || 0) >= 0 ? "up" : "down",
          tone: fngTone,
          badge: fngBadge,
          pct: clampPct(fng, 0, 100),
          lowLbl: "0 극단 공포",
          midLbl: "50 중립",
          highLbl: "100 극단 탐욕",
          meaning: "<strong>결정에 주는 뜻:</strong> 공포 구간은 단기 급락 변동성이 매우 크므로 레버리지·신용투자를 피하고, 전체 자산 내 코인 비중 상한(예: 5~15%)을 미리 정해 두는 게 안전해요.",
          core: true
        },
        {
          name: "전국 43,973개 아파트 실거래 체온 (국토부 1년 집계)",
          date: d.realty.updated_at || "국토부 공식",
          val: seoul.avg_84_man ? "서울 84㎡ " + formatMan(seoul.avg_84_man) : "전국 43,973단지",
          delta: "전국 매매 " + Number((d.realty.totals && d.realty.totals.trades) || 0).toLocaleString("ko-KR") + "건",
          deltaDir: "up",
          tone: "blue",
          badge: "🏠 실거래 양극화",
          pct: 62,
          lowLbl: "거래 침체",
          midLbl: "선별 눈치장",
          highLbl: "과열 상승",
          meaning: "<strong>결정에 주는 뜻:</strong> 고금리 속에서도 핵심지 신고가와 외곽 하락이 동시에 벌어지는 장세예요. 감으로 추격하지 말고 내 예산 역탐색과 1:1 실거래 비교로 검증하세요.",
          core: true
        },
        {
          name: "코스피(KOSPI) 52주 위치 게이지",
          date: d.quotes.updated_at || "장중/종가",
          val: kospi.price ? Number(kospi.price).toLocaleString("ko-KR") : "-",
          delta: kospi.chg_pct != null ? (kospi.chg_pct > 0 ? "+" : "") + kospi.chg_pct + "%" : "",
          deltaDir: Number(kospi.chg_pct || 0) >= 0 ? "up" : "down",
          tone: kospiPct < 35 ? "blue" : "amber",
          badge: "52주 " + kospiPct + "% 위치",
          pct: kospiPct,
          lowLbl: "52주 저점 " + Math.round(Number(kospi.low52 || 0)).toLocaleString("ko-KR"),
          midLbl: "중간",
          highLbl: "52주 고점 " + Math.round(Number(kospi.high52 || 0)).toLocaleString("ko-KR"),
          meaning: "<strong>결정에 주는 뜻:</strong> 52주 고점 대비 크게 눌린 구간이에요. 단기 반등 예측보다 실적·배당·현금흐름이 탄탄한 분산 포트폴리오 관점으로 접근하세요.",
          core: false
        },
        {
          name: "미국 S&P500 52주 위치 게이지",
          date: d.quotes.updated_at || "종가",
          val: sp500.price ? Number(sp500.price).toLocaleString("ko-KR") : "-",
          delta: sp500.chg_pct != null ? (sp500.chg_pct > 0 ? "+" : "") + sp500.chg_pct + "%" : "",
          deltaDir: Number(sp500.chg_pct || 0) >= 0 ? "up" : "down",
          tone: sp500Pct > 80 ? "amber" : "green",
          badge: "52주 " + sp500Pct + "% 위치",
          pct: sp500Pct,
          lowLbl: "52주 저점 " + Math.round(Number(sp500.low52 || 0)).toLocaleString("ko-KR"),
          midLbl: "중간",
          highLbl: "52주 고점 " + Math.round(Number(sp500.high52 || 0)).toLocaleString("ko-KR"),
          meaning: "<strong>결정에 주는 뜻:</strong> 52주 중상단 견조 구간이에요. 일시불 추격보다는 매달 정액 적립식과 중개형 ISA·연금저축 절세 한도를 우선 활용하는 전략이 유리해요.",
          core: false
        },
        {
          name: "미국 CPI 소비자물가 (금리 인하 속도)",
          date: s.us_cpi_date || "FRED",
          val: cpi ? cpi.toFixed(2) + "%" : "-",
          delta: "연준 목표 2.0%",
          deltaDir: "up",
          tone: cpiTone,
          badge: cpiBadge,
          pct: clampPct(cpi, 1.5, 5.0),
          lowLbl: "안정 1.5%",
          midLbl: "목표 2~3%",
          highLbl: "고물가 5.0%",
          meaning: "<strong>결정에 주는 뜻:</strong> 물가가 3%대 중후반으로 쉽게 안 내려와 급격한 금리 인하를 기대하기 어려운 구간이에요. 변동금리 대출 비중이 높다면 리스크 점검이 필요해요.",
          core: false
        },
        {
          name: "미국 M2 유동성 증가율 & 장단기 금리차",
          date: s.us_m2_date || "FRED",
          val: (m2 > 0 ? "+" : "") + m2.toFixed(2) + "%",
          delta: "10Y-2Y " + (spread >= 0 ? "+" : "") + spread.toFixed(2) + "%p",
          deltaDir: m2 >= 0 ? "up" : "down",
          tone: m2Tone,
          badge: m2Badge + " · " + spBadge.replace(/^[^\s]+\s/, ""),
          pct: clampPct(m2, -4, 10),
          lowLbl: "축소 -4%",
          midLbl: "중립 +3%",
          highLbl: "확장 +10%",
          meaning: "<strong>결정에 주는 뜻:</strong> 시중 유동성(M2)은 다시 늘고 장단기 금리차도 역전에서 벗어났어요. 현금 가치 하락에 대비해 장기 실물·우량 자산의 균형 비중을 점검하세요.",
          core: false
        }
      ]
    };
  }

  var SITUATIONS = {
    first_home: {
      label: "🏠 내 집 마련 (무주택)",
      headline: "고금리·DSR 3단계 구간에서는 ‘얼마짜리 집인가’보다 ‘사고 매달 얼마가 남는가’부터 확인하세요",
      checks: [
        { num: "CHECK 01", title: "가용 현금에서 매몰비용 먼저 빼기", body: "6억→9억 구간은 취득세가 660만→2,970만 원으로 뛰어요. 취득세·복비·이사비(3~4천만)를 먼저 뺀 순현금으로 예산을 잡으세요." },
        { num: "CHECK 02", title: "월 원리금 실수령액 30~35% 선 지키기", body: "미 10년물 4.9%대 고금리 구간이에요. 스트레스 DSR 3단계 한도를 풀로 채우기보다 금리 변동에도 버틸 안전권으로 진입하세요." },
        { num: "CHECK 03", title: "실거래 1년 추이 & 급매 괴리율 확인", body: "전국 43,973개 아파트 실거래와 매물 호가를 직접 비교해 최근 실거래 대비 과열 호가 추격을 피하세요." }
      ],
      ctas: [
        { label: "🗺️ 전국 43,973 실거래 지도", href: "./index.html", primary: true },
        { label: "🧭 내 돈으로 살 수 있는 집 역탐색", href: "./budget-finder.html", primary: false },
        { label: "🏛️ 전국 4.4만 실거래 목록", href: "./nationwide-trades.html", primary: false }
      ]
    },
    tradeup: {
      label: "🔄 갈아타기 (1주택)",
      headline: "양극화 눈치장에서는 ‘매도 먼저 확정 + 상급지 하락 단지 1:1 비교’가 리스크를 절반으로 줄여요",
      checks: [
        { num: "CHECK 01", title: "보유집 실거래가 + 금융자산 통합 파악", body: "내 집 현재 실거래가에서 주담대를 뺀 실제 순자산과 주식/현금을 합쳐 실제 갈아타기 가용 현금을 먼저 확정하세요." },
        { num: "CHECK 02", title: "갈아타기 부대비용 5,000만 원대 선반영", body: "10억 매도 → 12억 매수 시 차액 2억 외에 취득세·양쪽 복비·이사비로 약 5,000만 원의 생현금이 추가로 필요해요." },
        { num: "CHECK 03", title: "후보 2단지 1:1 겹쳐보기 비교", body: "상급지 중 최고가 대비 낙폭이 큰 단지와 내 집의 최근 1년 가격 갭이 좁혀진 시점을 데이터로 비교해 보세요." }
      ],
      ctas: [
        { label: "⚖️ 후보 단지 1:1 겹쳐보기 비교", href: "./compare-rankings.html", primary: true },
        { label: "💼 내 보유집·순자산 계산", href: "./portfolio.html", primary: false }
      ]
    },
    stock: {
      label: "📈 주식·ETF 투자",
      headline: "환율은 12개월 하단, 국장은 52주 저점권, 미장은 중상단 — 비중 균형과 절세 계좌가 승부처예요",
      checks: [
        { num: "CHECK 01", title: "환율 하단권 활용 분할 적립", body: "원/달러가 12개월 레인지 하단에 있을수록 미국 지수 ETF·달러 자산 분할 매수 시 환차손 리스크가 낮아져요." },
        { num: "CHECK 02", title: "일반 계좌보다 중개형 ISA·연금저축 우선", body: "같은 배당·ETF 수익도 일반 계좌(15.4%) 대비 ISA 비과세·9.9% 분리과세를 쓰면 세금을 절반 이하로 줄일 수 있어요." },
        { num: "CHECK 03", title: "전체 자산 내 부동산·주식 비중 점검", body: "증권사 CSV를 브라우저 로컬 포트폴리오에 올려 내 총자산 대비 주식·현금 비중이 적정한지 한눈에 점검하세요." }
      ],
      ctas: [
        { label: "📈 한·미 16,537 전종목 탐색", href: "./index.html?cat=kr", primary: true },
        { label: "💼 내 통합 순자산 포트폴리오", href: "./portfolio.html", primary: false }
      ]
    },
    crypto_cash: {
      label: "🪙 코인·현금 관리",
      headline: "공포·탐욕 지수 극단 공포 구간 — 수익 극대화보다 ‘빚투 차단 · 비상금 6개월 방어’가 먼저예요",
      checks: [
        { num: "CHECK 01", title: "레버리지·신용·마통 투자 0% 원칙", body: "극단 공포 구간은 하루 ±10% 급등락이 흔해요. 마통·신용대출은 주담대 DSR 한도까지 2배 이상 깎아먹으니 분리하세요." },
        { num: "CHECK 02", title: "전체 순자산 대비 비상금 10~20% 확보", body: "부동산·주식에 묶이지 않은 즉시 유동성(파킹통장·단기채)을 최소 6개월 생활비 이상 확보해 심리적 흔들림을 막으세요." },
        { num: "CHECK 03", title: "코인 비중 상한선(5~15%) 규칙 고정", body: "포트폴리오에서 코인 비중이 스스로 정한 상한을 넘지 않도록 정기적으로 리밸런싱 여부를 확인하세요." }
      ],
      ctas: [
        { label: "🪙 업비트·바이낸스 코인 전종목 · 김프 실시간", href: "./all-coins.html", primary: true },
        { label: "💼 내 LTV·비상금 진단하기", href: "./portfolio.html", primary: false }
      ]
    },
    newlywed_family: {
      label: "👶 신혼·출산·자녀",
      headline: "2026 신생아특례·디딤돌 우대금리와 0세 비과세 증여·부모급여를 먼저 챙기면 수천만 원~1억+ 격차가 생겨요",
      checks: [
        { num: "CHECK 01", title: "신생아특례·디딤돌·버팀목 1초 자격 먼저 통과 확인", body: "부부합산 연소득·순자산(4.69억/3.45억)·주택가 기준을 통과하면 시중 주담대 대비 30년간 1억 원대 이자 절감이 가능해요." },
        { num: "CHECK 02", title: "부모급여·아동수당(3,060만) 전용 계좌 분리 적립", body: "생활비 통장에 섞이지 않게 자녀 전용 계좌로 자동이체하고 0세 2천만 비과세 신고(홈택스 3개월 내)를 완료하세요." },
        { num: "CHECK 03", title: "신차 구매 전 주담대 DSR 타격 선점검", body: "차량 할부·리스는 주담대 한도를 1억 원 안팎 줄이므로 내 집 마련 직전이라면 5년 TCO와 DSR 영향을 먼저 비교하세요." }
      ],
      ctas: [
        { label: "🏦 신생아·디딤돌 정책대출 1초 판정", href: "./policy-loan-fit.html", primary: true },
        { label: "👶 자녀 증여 1억+·부모급여 계산", href: "./child-wealth-plan.html", primary: false }
      ]
    },
    retire_tax: {
      label: "🌅 퇴사·은퇴·상속",
      headline: "퇴직금 IRP 30~40% 감면 · 임의계속가입 36개월 · 상속세 4대 공제 3가지만 챙겨도 세금·건보료 수천만 원을 지켜요",
      checks: [
        { num: "CHECK 01", title: "퇴직금 일시금 vs IRP 연금(30~40% 감면) 비교", body: "만 55세 이후 IRP 연금으로 10년+ 분산 수령하면 퇴직소득세를 30~40% 감면받고 세전 원금 전체를 과세이연으로 굴려요." },
        { num: "CHECK 02", title: "퇴사 후 2개월 내 임의계속가입·피부양자 점검", body: "지역건보료가 급등할 경우 최초 납부기한 2개월 내 임의계속가입을 신청하면 36개월간 이전 직장 건보료 수준으로 방어해요." },
        { num: "CHECK 03", title: "상속세 4대 공제 및 10년 사전증여 시뮬레이션", body: "일괄 5억·배우자 5~30억·금융 2억·동거주택 6억 공제와 10년 주기 사전증여 분산 절세액을 미리 숫자로 확인하세요." }
      ],
      ctas: [
        { label: "💼 퇴직금·IRP 30~40% 감면 계산", href: "./severance-irp-tax.html", primary: true },
        { label: "🏥 지역건보료·피부양자 1초 판정", href: "./health-ins-regional.html", primary: false },
        { label: "📜 상속세 4대 공제 비교", href: "./inheritance-tax-sim.html", primary: false }
      ]
    },
    year_end_tax: {
      label: "🗓️ 12월 연말정산·절세",
      headline: "12월 31일 전 카드 25% 황금비율·주거 4대 공제·연금 900만 한도 3가지만 점검해도 13월의 월급이 달라져요",
      checks: [
        { num: "CHECK 01", title: "총급여 25% 넘긴 뒤 체크·현금영수증(30%) 전환", body: "신용카드(15%)로 25% 문턱을 채운 뒤 초과분을 체크카드·전통시장·대중교통으로 쓰면 같은 소비로 공제액이 최대 2배 늘어요." },
        { num: "CHECK 02", title: "무주택 월세(17%)·전세대출(400만)·주담대(2,000만) 챙기기", body: "전입신고와 계좌이체 내역만 갖춰도 월세 최대 187만 세액공제, 1주택자는 장기 주담대 이자 최대 2,000만 소득공제가 가능해요." },
        { num: "CHECK 03", title: "미국 ETF·배당은 일반 계좌 대신 ISA·연금저축 우선", body: "12월 말 전 연금저축·IRP 900만 세액공제 한도와 중개형 ISA 비과세·9.9% 분리과세 몫을 먼저 채워 10년 복리 격차를 키우세요." }
      ],
      ctas: [
        { label: "💳 카드 25%·맞벌이 공제 계산", href: "./credit-card-tax-refund.html", primary: true },
        { label: "🏡 4대 주거공제 환급 계산", href: "./housing-tax-deduct.html", primary: false },
        { label: "📊 미국 ETF 4계좌 세후 승부", href: "./etf-isa-compare.html", primary: false }
      ]
    },
    yield_jeonse: {
      label: "🏢 수익형·전세·경매",
      headline: "고금리 구간에서는 ‘표면 수익률·겉보기 시세’보다 실질 Cap Rate·RTI·전세 3대 보증 한도가 안전선이에요",
      checks: [
        { num: "CHECK 01", title: "상가·오피스텔 정(+) vs 역(-) 레버리지·RTI 1.5배 확인", body: "취득세 4.6%·유지비·공실 2개월을 반영한 실질 수익률이 대출금리보다 낮다면 빚을 낼수록 월 현금흐름이 마이너스가 돼요." },
        { num: "CHECK 02", title: "전세대출 HUG·HF·SGI 3대 보증 한도와 126% 룰 비교", body: "보증금·연소득·임대인 협조 여부에 따라 HUG·HF·SGI 가능 한도와 2년 보증료가 크게 달라지니 계약 전 3기관을 한 번에 비교하세요." },
        { num: "CHECK 03", title: "경매·정비사업은 안전마진과 말소기준권리 선판정", body: "경매 낙찰가 외 취득세·명도비·선순위 임차인 인수 보증금, 재개발·재건축은 추가분담금과 이주비 이자까지 총원가로 비교하세요." }
      ],
      ctas: [
        { label: "🏢 상가·오피스텔 수익률·RTI 계산", href: "./officetel-rent-yield.html", primary: true },
        { label: "🔑 전세대출 3대 보증 비교", href: "./jeonse-loan-limit.html", primary: false },
        { label: "🔨 경매 입찰가·권리분석", href: "./auction-yield-sim.html", primary: false }
      ]
    }
  };

  async function mount(containerEl) {
    var root = typeof containerEl === "string" ? document.querySelector(containerEl) : containerEl;
    if (!root) return null;

    root.innerHTML = '<div class="vdb-root"><div class="vdb-card">실시간 거시·증시·코인·전국 4.4만 아파트 지표를 불러와 신호등으로 분석 중입니다...</div></div>';

    var raw = await loadAllLiveData();
    var built = buildIndicators(raw);
    var mf = raw.macro.money_flow || {};

    var state = {
      simpleMode: true,
      situation: "first_home"
    };

    root.innerHTML =
      '<div class="vdb-root">' +
      '  <section class="vdb-card">' +
      '    <div class="vdb-hero-top">' +
      '      <div>' +
      '        <span class="vdb-regime-pill">오늘의 시장 국면 · ' + escHtml(mf.regime_label || "거시·실거래 실시간 통합 진단") + "</span>" +
      '        <h1 class="vdb-hero-title">복잡한 경제·부동산 지표, 3초 신호등으로 읽고 결정하세요</h1>' +
      '        <p class="vdb-hero-desc">' + escHtml(mf.regime_summary || "금리·환율·물가·증시·코인·전국 43,973개 아파트 실거래를 한눈에 비교해 내 의사결정에 필요한 핵심만 추려드립니다.") + "</p>" +
      "      </div>" +
      '      <div class="vdb-hero-acts">' +
      '        <button type="button" class="vdb-copy-btn" data-vdb-act="copy-brief">📋 오늘 신호등 3줄 복사</button>' +
      '        <div class="vdb-mode-toggle" role="tablist" aria-label="보기 밀도">' +
      '          <button type="button" class="vdb-mode-btn is-active" data-vdb-act="mode" data-val="simple">핵심 4지표만</button>' +
      '          <button type="button" class="vdb-mode-btn" data-vdb-act="mode" data-val="detail">전체 8지표 보기</button>' +
      '        </div>' +
      "      </div>" +
      "    </div>" +
      '    <div class="vdb-lights" data-vdb="lights"></div>' +
      "  </section>" +
      '  <section class="vdb-card">' +
      '    <div class="vdb-sec-head">' +
      '      <h2 class="vdb-sec-title">1. 내 상황 고르기 — 지금 결정할 때 꼭 챙길 3가지</h2>' +
      '      <span class="vdb-sec-sub">상황 선택 시 핵심 체크 + 계산기 즉시 연결</span>' +
      "    </div>" +
      '    <div class="vdb-sit-tabs" data-vdb="sit-tabs"></div>' +
      '    <div class="vdb-sit-panel" data-vdb="sit-panel"></div>' +
      "  </section>" +
      '  <section class="vdb-card">' +
      '    <div class="vdb-sec-head">' +
      '      <h2 class="vdb-sec-title">2. 핵심 지표 현재 위치 게이지 (저점 ──●── 고점)</h2>' +
      '      <span class="vdb-sec-sub">기준: ' + escHtml(raw.macro.updated_at || "-") + "</span>" +
      "    </div>" +
      '    <div class="vdb-gauge-grid" data-vdb="gauges"></div>' +
      '    <p class="vdb-disclaimer" style="margin-top:14px;">※ 출처: 미 연준(FRED)·공개 환율/시세 피드·국토교통부 실거래가 공개시스템(43,973개 단지) · 본 보드는 의사결정 참고용 객관적 지표 해설이며 특정 종목·매물·금융상품의 매수/매도 권유나 수익 보장이 아닙니다.</p>' +
      "  </section>" +
      "</div>";

    var wrapEl = root.querySelector(".vdb-root");
    var lightsEl = wrapEl.querySelector('[data-vdb="lights"]');
    var sitTabsEl = wrapEl.querySelector('[data-vdb="sit-tabs"]');
    var sitPanelEl = wrapEl.querySelector('[data-vdb="sit-panel"]');
    var gaugesEl = wrapEl.querySelector('[data-vdb="gauges"]');

    lightsEl.innerHTML = built.lights.map(function (l) {
      return (
        '<div class="vdb-light vdb-light--' + escHtml(l.tone) + '">' +
        '  <div class="vdb-light-top"><span>' + escHtml(l.name) + "</span></div>" +
        '  <div class="vdb-light-status">' + escHtml(l.status) + "</div>" +
        '  <div class="vdb-light-tip">' + escHtml(l.tip) + "</div>" +
        "</div>"
      );
    }).join("");

    function renderSituation() {
      var keys = Object.keys(SITUATIONS);
      sitTabsEl.innerHTML = keys.map(function (k) {
        return '<button type="button" class="vdb-sit-btn' + (state.situation === k ? " is-active" : "") + '" data-vdb-act="sit" data-val="' + k + '">' + escHtml(SITUATIONS[k].label) + "</button>";
      }).join("");

      var cur = SITUATIONS[state.situation] || SITUATIONS.first_home;
      sitPanelEl.innerHTML =
        '<h3 class="vdb-sit-headline">' + escHtml(cur.headline) + "</h3>" +
        '<div class="vdb-check-grid">' +
        cur.checks.map(function (c) {
          return (
            '<div class="vdb-check-card">' +
            '  <div class="vdb-check-num">' + escHtml(c.num) + "</div>" +
            '  <div class="vdb-check-t">' + escHtml(c.title) + "</div>" +
            '  <div class="vdb-check-b">' + escHtml(c.body) + "</div>" +
            "</div>"
          );
        }).join("") +
        "</div>" +
        '<div class="vdb-sit-cta-row">' +
        cur.ctas.map(function (cta) {
          return '<a class="vdb-cta-link' + (cta.primary ? "" : " vdb-cta-link--ghost") + '" href="' + escHtml(cta.href) + '">' + escHtml(cta.label) + "</a>";
        }).join("") +
        "</div>";
    }

    function renderGauges() {
      var list = state.simpleMode ? built.cards.filter(function (c) { return c.core; }) : built.cards;
      gaugesEl.innerHTML = list.map(function (c) {
        var dCls = c.deltaDir === "up" ? "vdb-delta-up" : "vdb-delta-down";
        return (
          '<article class="vdb-gcard">' +
          '  <div class="vdb-gcard-top">' +
          '    <div><div class="vdb-gcard-name">' + escHtml(c.name) + '</div><div class="vdb-gcard-date">' + escHtml(c.date) + "</div></div>" +
          '    <span class="vdb-badge vdb-badge--' + escHtml(c.tone) + '">' + escHtml(c.badge) + "</span>" +
          "  </div>" +
          '  <div class="vdb-gcard-val"><span>' + escHtml(c.val) + '</span><span class="vdb-gcard-delta ' + dCls + '">' + escHtml(c.delta) + "</span></div>" +
          '  <div class="vdb-track-wrap">' +
          '    <div class="vdb-track"><div class="vdb-thumb" style="left:' + c.pct + '%"></div></div>' +
          '    <div class="vdb-track-labels"><span>' + escHtml(c.lowLbl) + "</span><span>" + escHtml(c.midLbl) + "</span><span>" + escHtml(c.highLbl) + "</span></div>" +
          "  </div>" +
          '  <div class="vdb-meaning">' + c.meaning + "</div>" +
          "</article>"
        );
      }).join("");
    }

    wrapEl.addEventListener("click", function (ev) {
      var btn = ev.target.closest("[data-vdb-act]");
      if (!btn) return;
      var act = btn.getAttribute("data-vdb-act");
      if (act === "mode") {
        state.simpleMode = btn.getAttribute("data-val") === "simple";
        wrapEl.querySelectorAll('[data-vdb-act="mode"]').forEach(function (b) {
          b.classList.toggle("is-active", (b.getAttribute("data-val") === "simple") === state.simpleMode);
        });
        renderGauges();
      } else if (act === "sit") {
        state.situation = btn.getAttribute("data-val") || "first_home";
        renderSituation();
      } else if (act === "copy-brief") {
        var curSit = SITUATIONS[state.situation] || SITUATIONS.first_home;
        var summaryTxt =
          "[VALUS 오늘의 시장 신호등 · " + (raw.macro.updated_at || "실시간") + "]\n" +
          built.lights.map(function (l) { return "· " + l.name + ": " + l.status; }).join("\n") + "\n" +
          "▶ " + curSit.label + " 핵심: " + curSit.headline + "\n" +
          "(국토부·연준 공식 지표 참고용 · 매수/매도 권유 아님)";
        var markCopied = function () {
          var prev = btn.textContent;
          btn.textContent = "✓ 3줄 요약 복사됨";
          btn.classList.add("is-copied");
          setTimeout(function () {
            btn.textContent = prev;
            btn.classList.remove("is-copied");
          }, 1800);
        };
        if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
          navigator.clipboard.writeText(summaryTxt).then(markCopied).catch(function () {
            try {
              var ta = document.createElement("textarea");
              ta.value = summaryTxt;
              ta.style.position = "fixed";
              ta.style.opacity = "0";
              document.body.appendChild(ta);
              ta.select();
              document.execCommand("copy");
              document.body.removeChild(ta);
            } catch (e) {}
            markCopied();
          });
        } else {
          markCopied();
        }
      }
    });

    renderSituation();
    renderGauges();
    return state;
  }

  global.ValusDecisionBoard = { mount: mount };

  if (typeof document !== "undefined") {
    var autoMount = function () {
      var el = document.getElementById("valus-decision-board-mount");
      if (el && !el.getAttribute("data-vdb-mounted")) {
        el.setAttribute("data-vdb-mounted", "1");
        mount(el);
      }
    };
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", autoMount);
    } else {
      autoMount();
    }
  }
})(window);
