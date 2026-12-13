/**
 * VALUS LAB: 2026 부동산 보유세(재산세·종부세) 단독 vs 공동명의 비교 & 가족 증여세 1초 계산기 (.vpg-*)
 *
 * - 전국 43,973개 아파트 6-튜플 실거래 DB(./real_trades_kr/search_index.json) 연동
 * - 0원 · 100% 브라우저 로컬 연산 (개인정보 서버 전송 0바이트) · CSP 'self' · XSS 이스케이프 100%
 */
(function (global) {
  "use strict";

  var searchCache = null;

  var PROP_PRESETS = [
    { label: "서울 국평 (공시 8억 · 1주택)", officialMan: 80000, houseCount: "1_sole", ageBand: "under60", holdBand: "under5" },
    { label: "강남·마용성 (공시 15억 · 1주택)", officialMan: 150000, houseCount: "1_sole", ageBand: "under60", holdBand: "5to9" },
    { label: "초고가 1주택 (공시 22억 · 10년+)", officialMan: 220000, houseCount: "1_sole", ageBand: "65to69", holdBand: "10to14" },
    { label: "2주택 합산 (공시 14억)", officialMan: 140000, houseCount: "2_multi", ageBand: "under60", holdBand: "under5" }
  ];

  var GIFT_PRESETS = [
    { label: "배우자 6억 증여 (비과세)", relation: "spouse", giftMan: 60000, priorMan: 0, marriageBirth: false },
    { label: "성년 자녀 결혼 1.5억 (비과세)", relation: "adult_child", giftMan: 15000, priorMan: 0, marriageBirth: true },
    { label: "성년 자녀 3억 증여 (결혼 특례)", relation: "adult_child", giftMan: 30000, priorMan: 0, marriageBirth: true },
    { label: "미성년 자녀 5천만 증여", relation: "minor_child", giftMan: 5000, priorMan: 0, marriageBirth: false }
  ];

  var GIFT_EXEMPT_MAP = {
    spouse: { label: "배우자 (10년 6억 공제)", exemptMan: 60000, allowMarriage: false },
    adult_child: { label: "성년 자녀·직계비속 (10년 5천만)", exemptMan: 5000, allowMarriage: true },
    minor_child: { label: "미성년 자녀 (10년 2천만)", exemptMan: 2000, allowMarriage: false },
    other: { label: "사위·며느리 등 기타친족 (10년 1천만)", exemptMan: 1000, allowMarriage: false }
  };

  function escHtml(v) {
    return String(v == null ? "" : v)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatMan(man) {
    var n = Math.round(Number(man) || 0);
    if (n === 0) return "0원";
    var sign = n < 0 ? "-" : "";
    var abs = Math.abs(n);
    var uk = Math.floor(abs / 10000);
    var rem = abs % 10000;
    if (uk > 0 && rem > 0) return sign + uk.toLocaleString("ko-KR") + "억 " + rem.toLocaleString("ko-KR") + "만";
    if (uk > 0) return sign + uk.toLocaleString("ko-KR") + "억";
    return sign + rem.toLocaleString("ko-KR") + "만";
  }

  function formatWon(won) {
    return Math.round(Number(won) || 0).toLocaleString("ko-KR") + "원";
  }

  /* 2026 재산세 정밀 계산 (원) */
  function calcPropertyTaxWon(officialMan, isOneHome) {
    var pubWon = Math.max(0, Number(officialMan) || 0) * 10000;
    // 1세대 1주택 공정시장가액비율 특례(공시 3억↓ 43%, 6억↓ 44%, 초과 45%), 다주택 60%
    var fairRatio = 0.60;
    if (isOneHome) {
      fairRatio = officialMan <= 30000 ? 0.43 : (officialMan <= 60000 ? 0.44 : 0.45);
    }
    var base = Math.round(pubWon * fairRatio);
    var useSpecial = isOneHome && officialMan <= 90000;
    var basic = 0;

    if (useSpecial) {
      // 1주택 공시 9억 이하 특례세율 (각 구간 0.05%p 인하)
      if (base <= 60000000) basic = base * 0.0005;
      else if (base <= 150000000) basic = 30000 + (base - 60000000) * 0.0010;
      else if (base <= 300000000) basic = 120000 + (base - 150000000) * 0.0020;
      else basic = 420000 + (base - 300000000) * 0.0035;
    } else {
      // 일반 주택 재산세율
      if (base <= 60000000) basic = base * 0.0010;
      else if (base <= 150000000) basic = 60000 + (base - 60000000) * 0.0015;
      else if (base <= 300000000) basic = 195000 + (base - 150000000) * 0.0025;
      else basic = 570000 + (base - 300000000) * 0.0040;
    }

    var urban = Math.round(base * 0.0014); // 도시지역분
    var edu = Math.round(basic * 0.20); // 지방교육세
    return {
      baseWon: base,
      basicWon: Math.round(basic),
      urbanWon: urban,
      eduWon: edu,
      totalWon: Math.round(basic) + urban + edu
    };
  }

  /* 2026 종합부동산세 구간별 산출세액 (원) */
  function calcJongbuBracketWon(taxBaseWon, isHeavy3Plus) {
    var b = Math.max(0, taxBaseWon);
    if (b <= 0) return 0;
    if (!isHeavy3Plus) {
      // 일반(1~2주택): 3억 0.5%, 6억 0.7%, 12억 1.0%, 25억 1.3%, 50억 1.5%, 94억 2.0%, 초과 2.7%
      if (b <= 300000000) return Math.round(b * 0.005);
      if (b <= 600000000) return Math.round(b * 0.007 - 600000);
      if (b <= 1200000000) return Math.round(b * 0.010 - 2400000);
      if (b <= 2500000000) return Math.round(b * 0.013 - 6000000);
      if (b <= 5000000000) return Math.round(b * 0.015 - 11000000);
      if (b <= 9400000000) return Math.round(b * 0.020 - 36000000);
      return Math.round(b * 0.027 - 101800000);
    }
    // 3주택 이상 중과세율(과표 12억 초과 구간 가산)
    if (b <= 300000000) return Math.round(b * 0.005);
    if (b <= 600000000) return Math.round(b * 0.007 - 600000);
    if (b <= 1200000000) return Math.round(b * 0.010 - 2400000);
    if (b <= 2500000000) return Math.round(b * 0.020 - 14400000);
    if (b <= 5000000000) return Math.round(b * 0.030 - 39400000);
    if (b <= 9400000000) return Math.round(b * 0.040 - 89400000);
    return Math.round(b * 0.050 - 183400000);
  }

  function calcHoldingTax(cfg) {
    var pubMan = Math.max(5000, Number(cfg.officialMan) || 80000);
    var mode = cfg.houseCount || "1_sole";
    var isOneHome = mode === "1_sole" || mode === "1_joint";
    var prop = calcPropertyTaxWon(pubMan, isOneHome);

    var ageCredit = cfg.ageBand === "70plus" ? 40 : (cfg.ageBand === "65to69" ? 30 : (cfg.ageBand === "60to64" ? 20 : 0));
    var holdCredit = cfg.holdBand === "15plus" ? 50 : (cfg.holdBand === "10to14" ? 40 : (cfg.holdBand === "5to9" ? 20 : 0));
    var oneHomeCreditPct = Math.min(80, ageCredit + holdCredit);

    function computeJongbu(deductMan, applyCredit, isHeavy, splitTwo) {
      if (splitTwo) {
        var halfMan = pubMan / 2;
        var overHalfWon = Math.max(0, (halfMan - 90000) * 10000);
        var baseHalf = Math.round(overHalfWon * 0.60);
        var rawHalf = calcJongbuBracketWon(baseHalf, false);
        var dupHalf = Math.round(rawHalf * 0.25); // 재산세 중복분 근사 차감
        var netHalf = Math.max(0, rawHalf - dupHalf);
        var ruralHalf = Math.round(netHalf * 0.20);
        return (netHalf + ruralHalf) * 2;
      }
      var overWon = Math.max(0, (pubMan - deductMan) * 10000);
      var baseWon = Math.round(overWon * 0.60);
      var rawWon = calcJongbuBracketWon(baseWon, isHeavy);
      var dupWon = Math.round(rawWon * 0.25);
      var afterDup = Math.max(0, rawWon - dupWon);
      var afterCredit = applyCredit ? Math.round(afterDup * (1 - oneHomeCreditPct / 100)) : afterDup;
      var rural = Math.round(afterCredit * 0.20);
      return afterCredit + rural;
    }

    var soleJongbu = computeJongbu(120000, true, false, false);
    var jointJongbu = computeJongbu(90000, false, false, true);

    var jongbuWon = 0;
    if (mode === "1_sole") jongbuWon = soleJongbu;
    else if (mode === "1_joint") jongbuWon = jointJongbu;
    else if (mode === "2_multi") jongbuWon = computeJongbu(90000, false, false, false);
    else jongbuWon = computeJongbu(90000, false, true, false);

    var totalWon = prop.totalWon + jongbuWon;
    return {
      propTaxWon: prop.totalWon,
      propBasicWon: prop.basicWon,
      propUrbanWon: prop.urbanWon,
      propEduWon: prop.eduWon,
      jongbuWon: jongbuWon,
      totalWon: totalWon,
      monthlyEquivWon: Math.round(totalWon / 12),
      oneHomeCreditPct: oneHomeCreditPct,
      soleTotalWon: prop.totalWon + soleJongbu,
      jointTotalWon: prop.totalWon + jointJongbu,
      jointBetterByWon: (prop.totalWon + soleJongbu) - (prop.totalWon + jointJongbu)
    };
  }

  /* 2026 가족 증여세 계산 (만원 입력 -> 원 반환) */
  function calcGiftTax(cfg) {
    var info = GIFT_EXEMPT_MAP[cfg.relation] || GIFT_EXEMPT_MAP.adult_child;
    var giftMan = Math.max(0, Number(cfg.giftMan) || 0);
    var priorMan = Math.max(0, Number(cfg.priorMan) || 0);
    var extraMarriageMan = (info.allowMarriage && cfg.marriageBirth) ? 10000 : 0;
    var totalExemptMan = info.exemptMan + extraMarriageMan;
    var combinedMan = giftMan + priorMan;
    var taxBaseMan = Math.max(0, combinedMan - totalExemptMan);
    var taxBaseWon = taxBaseMan * 10000;

    // 5단계 증여세 누진세율표
    var ratePct = 10;
    var dedWon = 0;
    if (taxBaseWon <= 100000000) { ratePct = 10; dedWon = 0; }
    else if (taxBaseWon <= 500000000) { ratePct = 20; dedWon = 10000000; }
    else if (taxBaseWon <= 1000000000) { ratePct = 30; dedWon = 60000000; }
    else if (taxBaseWon <= 3000000000) { ratePct = 40; dedWon = 160000000; }
    else { ratePct = 50; dedWon = 460000000; }

    var grossTaxWon = taxBaseWon > 0 ? Math.max(0, Math.round(taxBaseWon * (ratePct / 100) - dedWon)) : 0;
    var selfReportCreditWon = Math.round(grossTaxWon * 0.03); // 기한 내 자진신고 3% 세액공제
    var finalTaxWon = Math.max(0, grossTaxWon - selfReportCreditWon);
    var effRatePct = giftMan > 0 ? Math.round((finalTaxWon / (giftMan * 10000)) * 1000) / 10 : 0;

    return {
      relationLabel: info.label,
      totalExemptMan: totalExemptMan,
      taxBaseMan: taxBaseMan,
      bracketRatePct: taxBaseWon > 0 ? ratePct : 0,
      grossTaxWon: grossTaxWon,
      selfReportCreditWon: selfReportCreditWon,
      finalTaxWon: finalTaxWon,
      effRatePct: effRatePct
    };
  }

  async function ensureSearchIndex() {
    if (searchCache) return searchCache;
    try {
      var r = await fetch("./real_trades_kr/search_index.json");
      if (!r.ok) return [];
      var d = await r.json();
      var items = Array.isArray(d.items) ? d.items : [];
      searchCache = items.map(function (row) {
        if (Array.isArray(row)) {
          return {
            apt: row[0] || "",
            dong: row[1] || "",
            lawd_cd: row[2] || "",
            sigungu_name: row[3] || "",
            last_price_man: Number(row[4] || 0)
          };
        }
        return row;
      });
      return searchCache;
    } catch (e) {
      return [];
    }
  }

  function mount(containerEl) {
    var root = typeof containerEl === "string" ? document.querySelector(containerEl) : containerEl;
    if (!root) return;

    var state = {
      tab: "holding",
      aptLabel: "",
      officialMan: 150000,
      houseCount: "1_sole",
      ageBand: "under60",
      holdBand: "5to9",
      // Tab 2: 증여세
      relation: "adult_child",
      giftMan: 30000,
      priorMan: 0,
      marriageBirth: true,
      toast: ""
    };

    function render() {
      var body = state.tab === "holding" ? renderHoldingTab() : renderGiftTab();

      root.innerHTML =
        '<div class="vpg-root">' +
          '<section class="vpg-hero">' +
            '<span class="vpg-kicker">2026 지방세법·종부세법·상증세법 반영 · 0원 브라우저 로컬 연산 · PII 0%</span>' +
            '<h1>내 집 보유세(재산세·종부세) &amp; 가족 증여세 1초 계산</h1>' +
            '<p class="vpg-hero-sub">전국 43,973개 아파트 실거래가로 공시가격 보유세와 단독 vs 부부 공동명의 유불리를 즉시 비교하고, 배우자 6억·자녀 5천·혼인/출산 1.5억 증여세까지 한 번에 계산합니다.</p>' +
            '<div class="vpg-tabs" role="tablist">' +
              '<button type="button" role="tab" aria-selected="' + (state.tab === "holding") + '" class="vpg-tab ' + (state.tab === "holding" ? "is-active" : "") + '" data-tab="holding">2026 보유세 · 단독 vs 공동명의</button>' +
              '<button type="button" role="tab" aria-selected="' + (state.tab === "gift") + '" class="vpg-tab ' + (state.tab === "gift" ? "is-active" : "") + '" data-tab="gift">가족 증여세 (6억·5천·1.5억)</button>' +
            '</div>' +
            (state.toast ? '<div style="font-size:0.79rem;color:#99f6e4;font-weight:700;">' + escHtml(state.toast) + '</div>' : "") +
          '</section>' +
          body +
          '<div class="vpg-disclaimer">' +
            '※ 본 계산기는 2026년 현행 재산세·종합부동산세·증여세 일반 요건을 바탕으로 한 참고용 추정치입니다(서버 전송 0바이트 · 세무 대리 아님). 세부담 상한(150%)·특례 신청 여부·채무부담부 증여 등은 관할 지자체 및 세무사 확인을 권장합니다.' +
          '</div>' +
        '</div>';

      bindEvents();
    }

    function renderHoldingTab() {
      var res = calcHoldingTax(state);
      var isOneHome = state.houseCount === "1_sole" || state.houseCount === "1_joint";
      var jointHint = !isOneHome
        ? "다주택자는 인별 공시가격 9억 공제가 적용됩니다."
        : (res.jointBetterByWon > 0
          ? "현재 조건에서는 부부 공동명의(5:5 · 18억 공제)가 단독명의보다 연 " + formatWon(res.jointBetterByWon) + " 더 유리해요!"
          : (res.jointBetterByWon < 0
            ? "고령·장기 세액공제(" + res.oneHomeCreditPct + "%) 덕분에 단독명의가 공동명의보다 연 " + formatWon(Math.abs(res.jointBetterByWon)) + " 더 유리해요!"
            : "공시가격 12억 이하라 단독·공동명의 모두 종부세 0원으로 동일해요!"));

      return (
        '<div class="vpg-layout">' +
          '<aside class="vpg-card">' +
            '<h2 class="vpg-card-title"><span>1. 보유 주택 공시가격 설정</span></h2>' +
            '<div class="vpg-presets">' +
              PROP_PRESETS.map(function (p, i) {
                return '<button type="button" class="vpg-chip" data-ppreset="' + i + '">' + escHtml(p.label) + '</button>';
              }).join("") +
            '</div>' +
            '<div class="vpg-search-wrap">' +
              '<label class="vpg-label" for="vpgAptSearch"><span>전국 43,973개 아파트로 공시가 자동추정</span><span class="vpg-val">' + escHtml(state.aptLabel || "직접 입력") + '</span></label>' +
              '<input id="vpgAptSearch" class="vpg-input" type="text" placeholder="단지명·동 검색 (실거래가 × 70% 자동환산)" value="' + escHtml(state.aptLabel) + '" autocomplete="off" />' +
              '<div id="vpgAptSuggest" class="vpg-suggest"></div>' +
            '</div>' +
            '<div class="vpg-field">' +
              '<label class="vpg-label" for="vpgOfficial"><span>합산 공시가격(만원)</span><span class="vpg-val">' + escHtml(formatMan(state.officialMan)) + '</span></label>' +
              '<input id="vpgOfficial" class="vpg-input" type="number" step="1000" value="' + state.officialMan + '" />' +
            '</div>' +
            '<div class="vpg-field">' +
              '<label class="vpg-label" for="vpgHouseCount"><span>주택 수 · 명의 형태</span></label>' +
              '<select id="vpgHouseCount" class="vpg-select">' +
                '<option value="1_sole"' + (state.houseCount === "1_sole" ? " selected" : "") + '>1세대 1주택 · 단독명의 (12억 공제+세액공제)</option>' +
                '<option value="1_joint"' + (state.houseCount === "1_joint" ? " selected" : "") + '>1세대 1주택 · 부부 공동명의 5:5 (18억 공제)</option>' +
                '<option value="2_multi"' + (state.houseCount === "2_multi" ? " selected" : "") + '>2주택 합산 (인별 9억 공제 · 일반세율)</option>' +
                '<option value="3_multi"' + (state.houseCount === "3_multi" ? " selected" : "") + '>3주택 이상 합산 (9억 공제 · 중과세율)</option>' +
              '</select>' +
            '</div>' +
            '<div class="vpg-grid-2">' +
              '<div><label class="vpg-label" for="vpgAge"><span>보유자 연령 (1주택)</span></label>' +
                '<select id="vpgAge" class="vpg-select">' +
                  '<option value="under60"' + (state.ageBand === "under60" ? " selected" : "") + '>60세 미만 (0%)</option>' +
                  '<option value="60to64"' + (state.ageBand === "60to64" ? " selected" : "") + '>60~64세 (20%)</option>' +
                  '<option value="65to69"' + (state.ageBand === "65to69" ? " selected" : "") + '>65~69세 (30%)</option>' +
                  '<option value="70plus"' + (state.ageBand === "70plus" ? " selected" : "") + '>70세 이상 (40%)</option>' +
                '</select></div>' +
              '<div><label class="vpg-label" for="vpgHold"><span>보유 기간 (1주택)</span></label>' +
                '<select id="vpgHold" class="vpg-select">' +
                  '<option value="under5"' + (state.holdBand === "under5" ? " selected" : "") + '>5년 미만 (0%)</option>' +
                  '<option value="5to9"' + (state.holdBand === "5to9" ? " selected" : "") + '>5~9년 (20%)</option>' +
                  '<option value="10to14"' + (state.holdBand === "10to14" ? " selected" : "") + '>10~14년 (40%)</option>' +
                  '<option value="15plus"' + (state.holdBand === "15plus" ? " selected" : "") + '>15년 이상 (50%)</option>' +
                '</select></div>' +
            '</div>' +
          '</aside>' +
          '<section style="min-width:0;">' +
            '<div class="vpg-verdict">' +
              '<span class="vpg-badge vpg-badge-green">2026 연간 총 보유세 (재산세 + 종부세)</span>' +
              '<div class="vpg-verdict-main">연 약 ' + escHtml(formatWon(res.totalWon)) + ' (월 환산 ' + escHtml(formatWon(res.monthlyEquivWon)) + ')</div>' +
              '<p class="vpg-verdict-sub">' + escHtml(jointHint) + '</p>' +
            '</div>' +
            '<div class="vpg-kpi-grid">' +
              '<div class="vpg-kpi is-best">' +
                '<div class="vpg-kpi-label">재산세 (7월·9월 분납)</div>' +
                '<div class="vpg-kpi-num" style="color:#0f766e;">' + escHtml(formatWon(res.propTaxWon)) + '</div>' +
                '<div class="vpg-kpi-note">도시지역분·교육세 포함</div>' +
              '</div>' +
              '<div class="vpg-kpi">' +
                '<div class="vpg-kpi-label">종합부동산세 (12월)</div>' +
                '<div class="vpg-kpi-num" style="color:' + (res.jongbuWon > 0 ? "#dc2626" : "#15803d") + ';">' + escHtml(formatWon(res.jongbuWon)) + '</div>' +
                '<div class="vpg-kpi-note">농어촌특별세 20% 포함</div>' +
              '</div>' +
              '<div class="vpg-kpi">' +
                '<div class="vpg-kpi-label">단독 vs 공동(5:5) 비교</div>' +
                '<div class="vpg-kpi-num" style="color:#1b64da;">' + escHtml(formatWon(Math.abs(res.jointBetterByWon))) + '</div>' +
                '<div class="vpg-kpi-note">' + (res.jointBetterByWon > 0 ? "공동명의 절세폭" : (res.jointBetterByWon < 0 ? "단독명의 절세폭" : "동일 (종부세 0)")) + '</div>' +
              '</div>' +
            '</div>' +
            '<div class="vpg-card">' +
              '<h3 class="vpg-card-title"><span>단독명의(12억+공제) vs 부부 공동명의(18억) 1초 대조표</span></h3>' +
              '<div class="vpg-table-wrap">' +
                '<table class="vpg-table">' +
                  '<thead><tr><th>비교 항목</th><th class="num">1주택 단독명의</th><th class="num">부부 공동명의 (5:5)</th></tr></thead>' +
                  '<tbody>' +
                    '<tr><td>종부세 기본 공제</td><td class="num">12억 원</td><td class="num">18억 원 (인별 9억)</td></tr>' +
                    '<tr><td>고령·장기 세액공제</td><td class="num">' + res.oneHomeCreditPct + '% 적용</td><td class="num">미적용 (특례 선택 가능)</td></tr>' +
                    '<tr><td>예상 재산세 합계</td><td class="num">' + escHtml(formatWon(res.propTaxWon)) + '</td><td class="num">' + escHtml(formatWon(res.propTaxWon)) + '</td></tr>' +
                    '<tr class="is-total"><td>연간 총 보유세 합계</td><td class="num" style="color:#1b64da;">' + escHtml(formatWon(res.soleTotalWon)) + '</td><td class="num" style="color:#0f766e;">' + escHtml(formatWon(res.jointTotalWon)) + '</td></tr>' +
                  '</tbody>' +
                '</table>' +
              '</div>' +
              '<div class="vpg-footer-links">' +
                '<a class="vpg-link-pill" href="./tradeup-vs-rent.html?mode=tradeup">1주택 갈아타기 양도세·취득세 →</a>' +
                '<a class="vpg-link-pill" href="./nationwide-trades.html">전국 43,973 실거래 조회 →</a>' +
              '</div>' +
            '</div>' +
          '</section>' +
        '</div>'
      );
    }

    function renderGiftTab() {
      var g = calcGiftTax(state);
      var info = GIFT_EXEMPT_MAP[state.relation] || GIFT_EXEMPT_MAP.adult_child;

      return (
        '<div class="vpg-layout">' +
          '<aside class="vpg-card">' +
            '<h2 class="vpg-card-title"><span>1. 증여 대상 · 금액 설정</span><span class="vpg-badge vpg-badge-blue">자진신고 -3%</span></h2>' +
            '<div class="vpg-presets">' +
              GIFT_PRESETS.map(function (p, i) {
                return '<button type="button" class="vpg-chip" data-gpreset="' + i + '">' + escHtml(p.label) + '</button>';
              }).join("") +
            '</div>' +
            '<div class="vpg-field">' +
              '<label class="vpg-label" for="vpgRel"><span>증여받는 사람 (10년 공제 한도)</span></label>' +
              '<select id="vpgRel" class="vpg-select">' +
                Object.keys(GIFT_EXEMPT_MAP).map(function (k) {
                  return '<option value="' + k + '"' + (state.relation === k ? " selected" : "") + '>' + escHtml(GIFT_EXEMPT_MAP[k].label) + '</option>';
                }).join("") +
              '</select>' +
            '</div>' +
            '<div class="vpg-grid-2">' +
              '<div><label class="vpg-label" for="vpgGiftAmt"><span>이번 증여액(만원)</span><span class="vpg-val">' + escHtml(formatMan(state.giftMan)) + '</span></label><input id="vpgGiftAmt" class="vpg-input" type="number" step="500" value="' + state.giftMan + '" /></div>' +
              '<div><label class="vpg-label" for="vpgPriorAmt"><span>10년 내 기증여(만)</span><span class="vpg-val">' + escHtml(formatMan(state.priorMan)) + '</span></label><input id="vpgPriorAmt" class="vpg-input" type="number" step="500" min="0" value="' + state.priorMan + '" /></div>' +
            '</div>' +
            (info.allowMarriage
              ? '<label class="vpg-toggle-row"><span>혼인·출산 증여재산공제 +1억 적용 (총 1.5억 비과세)</span><input id="vpgMarriage" type="checkbox"' + (state.marriageBirth ? " checked" : "") + ' /></label>'
              : "") +
          '</aside>' +
          '<section style="min-width:0;">' +
            '<div class="vpg-verdict is-blue">' +
              '<span class="vpg-badge ' + (g.finalTaxWon === 0 ? "vpg-badge-green" : "vpg-badge-blue") + '">' + (g.finalTaxWon === 0 ? "증여세 0원 (비과세 한도 이내!)" : "최고세율 " + g.bracketRatePct + "% · 실효세율 " + g.effRatePct + "%") + '</span>' +
              '<div class="vpg-verdict-main">최종 납부 증여세 ' + escHtml(formatWon(g.finalTaxWon)) + '</div>' +
              '<p class="vpg-verdict-sub">적용된 10년 증여재산공제는 <strong>' + escHtml(formatMan(g.totalExemptMan)) + '</strong>이며, 과세표준 ' + escHtml(formatMan(g.taxBaseMan)) + '에 대해 3개월 내 자진신고 공제(3% · ' + escHtml(formatWon(g.selfReportCreditWon)) + ')를 차감한 금액입니다. 부부가 각자 부모님께 혼인·출산 공제를 받으면 양가 합산 최대 <strong>3억 원</strong>까지 비과세됩니다.</p>' +
            '</div>' +
            '<div class="vpg-kpi-grid">' +
              '<div class="vpg-kpi is-best">' +
                '<div class="vpg-kpi-label">적용 증여재산공제</div>' +
                '<div class="vpg-kpi-num" style="color:#0f766e;">' + escHtml(formatMan(g.totalExemptMan)) + '</div>' +
                '<div class="vpg-kpi-note">10년 합산 기준</div>' +
              '</div>' +
              '<div class="vpg-kpi">' +
                '<div class="vpg-kpi-label">과세표준 (공제 초과분)</div>' +
                '<div class="vpg-kpi-num">' + escHtml(formatMan(g.taxBaseMan)) + '</div>' +
                '<div class="vpg-kpi-note">적용 구간세율 ' + g.bracketRatePct + '%</div>' +
              '</div>' +
              '<div class="vpg-kpi">' +
                '<div class="vpg-kpi-label">기한 내 신고 절감 (3%)</div>' +
                '<div class="vpg-kpi-num" style="color:#1b64da;">-' + escHtml(formatWon(g.selfReportCreditWon)) + '</div>' +
                '<div class="vpg-kpi-note">증여월 말일부터 3개월 내</div>' +
              '</div>' +
            '</div>' +
            '<div class="vpg-card">' +
              '<h3 class="vpg-card-title"><span>증여세 5단계 누진세율표 (과세표준 기준)</span></h3>' +
              '<div class="vpg-table-wrap">' +
                '<table class="vpg-table">' +
                  '<thead><tr><th>과세표준 구간</th><th class="num">세율</th><th class="num">누진공제</th></tr></thead>' +
                  '<tbody>' +
                    '<tr><td>1억 원 이하</td><td class="num">10%</td><td class="num">0원</td></tr>' +
                    '<tr><td>1억 초과 ~ 5억 이하</td><td class="num">20%</td><td class="num">1,000만 원</td></tr>' +
                    '<tr><td>5억 초과 ~ 10억 이하</td><td class="num">30%</td><td class="num">6,000만 원</td></tr>' +
                    '<tr><td>10억 초과 ~ 30억 이하</td><td class="num">40%</td><td class="num">1억 6,000만 원</td></tr>' +
                    '<tr><td>30억 원 초과</td><td class="num">50%</td><td class="num">4억 6,000만 원</td></tr>' +
                  '</tbody>' +
                '</table>' +
              '</div>' +
              '<div class="vpg-footer-links">' +
                '<a class="vpg-link-pill" href="./salary-tax.html">배당 2,000만 배우자 분산 효과 →</a>' +
                '<a class="vpg-link-pill" href="./tax-shield-sim.html">ISA·연금저축·IRP 절세 복리 →</a>' +
              '</div>' +
            '</div>' +
          '</section>' +
        '</div>'
      );
    }

    function bindEvents() {
      Array.prototype.forEach.call(root.querySelectorAll(".vpg-tab"), function (btn) {
        btn.addEventListener("click", function () {
          state.tab = btn.getAttribute("data-tab");
          state.toast = "";
          render();
        });
      });

      Array.prototype.forEach.call(root.querySelectorAll("[data-ppreset]"), function (chip) {
        chip.addEventListener("click", function () {
          var p = PROP_PRESETS[Number(chip.getAttribute("data-ppreset"))];
          if (!p) return;
          state.aptLabel = p.label;
          state.officialMan = p.officialMan;
          state.houseCount = p.houseCount;
          state.ageBand = p.ageBand;
          state.holdBand = p.holdBand;
          render();
        });
      });

      Array.prototype.forEach.call(root.querySelectorAll("[data-gpreset]"), function (chip) {
        chip.addEventListener("click", function () {
          var p = GIFT_PRESETS[Number(chip.getAttribute("data-gpreset"))];
          if (!p) return;
          state.relation = p.relation;
          state.giftMan = p.giftMan;
          state.priorMan = p.priorMan;
          state.marriageBirth = p.marriageBirth;
          render();
        });
      });

      var searchEl = root.querySelector("#vpgAptSearch");
      var suggestEl = root.querySelector("#vpgAptSuggest");
      if (searchEl && suggestEl) {
        var timer = null;
        searchEl.addEventListener("input", function () {
          var q = searchEl.value.trim().toLowerCase();
          clearTimeout(timer);
          if (q.length < 2) { suggestEl.classList.remove("is-open"); return; }
          timer = setTimeout(async function () {
            var items = await ensureSearchIndex();
            var hits = [];
            for (var i = 0; i < items.length && hits.length < 12; i++) {
              var it = items[i];
              var hay = ((it.apt || "") + " " + (it.dong || "") + " " + (it.sigungu_name || "")).toLowerCase();
              if (hay.indexOf(q) >= 0) hits.push(it);
            }
            if (!hits.length) {
              suggestEl.innerHTML = '<div class="vpg-suggest-item"><span>일치하는 단지가 없습니다.</span></div>';
            } else {
              suggestEl.innerHTML = hits.map(function (h, idx) {
                return '<button type="button" class="vpg-suggest-item" data-pick="' + idx + '"><span><strong>' + escHtml(h.apt) + '</strong> <span style="color:#6b7684;font-size:0.74rem;">' + escHtml(h.sigungu_name + " " + h.dong) + '</span></span><strong style="color:#0f766e;">' + escHtml(formatMan(h.last_price_man)) + '</strong></button>';
              }).join("");
              Array.prototype.forEach.call(suggestEl.querySelectorAll("[data-pick]"), function (btn) {
                btn.addEventListener("click", function () {
                  var picked = hits[Number(btn.getAttribute("data-pick"))];
                  suggestEl.classList.remove("is-open");
                  if (picked && picked.last_price_man > 0) {
                    state.aptLabel = picked.apt + " (" + picked.dong + ")";
                    state.officialMan = Math.round(picked.last_price_man * 0.70);
                    state.toast = picked.apt + " 실거래(" + formatMan(picked.last_price_man) + ") 기준 추정 공시가 " + formatMan(state.officialMan) + "을 적용했습니다.";
                    render();
                  }
                });
              });
            }
            suggestEl.classList.add("is-open");
          }, 120);
        });
        document.addEventListener("click", function (ev) {
          if (!suggestEl.contains(ev.target) && ev.target !== searchEl) suggestEl.classList.remove("is-open");
        });
      }

      var selMap = [["#vpgHouseCount", "houseCount"], ["#vpgAge", "ageBand"], ["#vpgHold", "holdBand"], ["#vpgRel", "relation"]];
      selMap.forEach(function (pair) {
        var el = root.querySelector(pair[0]);
        if (el) el.addEventListener("change", function () { state[pair[1]] = el.value; render(); });
      });

      var numMap = [["#vpgOfficial", "officialMan"], ["#vpgGiftAmt", "giftMan"], ["#vpgPriorAmt", "priorMan"]];
      numMap.forEach(function (pair) {
        var el = root.querySelector(pair[0]);
        if (!el) return;
        el.addEventListener("change", function () {
          var v = Number(el.value);
          if (!isNaN(v) && v >= 0) { state[pair[1]] = v; render(); }
        });
      });

      var chkM = root.querySelector("#vpgMarriage");
      if (chkM) chkM.addEventListener("change", function () { state.marriageBirth = chkM.checked; render(); });
    }

    render();
  }

  global.ValusPropertyGiftTax = {
    mount: mount,
    calcHoldingTax: calcHoldingTax,
    calcGiftTax: calcGiftTax
  };

  document.addEventListener("DOMContentLoaded", function () {
    var el = document.getElementById("valusPropertyGiftTaxApp");
    if (el) mount(el);
  });
})(window);
