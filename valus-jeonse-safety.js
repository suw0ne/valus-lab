/**
 * VALUS LAB: 전세 안전진단 · 깡통전세·HUG 126% 보증보험·전월세 전환율 1초 판정기 (.vjs-*)
 *
 * - 전국 43,973개 아파트 실거래 DB(./real_trades_kr/search_index.json 6-튜플 + 시군구 샤드) 연동
 * - 0원 · 100% 브라우저 로컬 연산 (개인정보 서버 전송 0바이트) · CSP 'self' · XSS 이스케이프 100%
 */
(function (global) {
  "use strict";

  var CHECK_KEY = "valus_vjs_checklist_v1";
  var searchCache = null;

  var PRESETS = [
    { label: "서울 아파트 · 매매 9억 / 전세 5.2억", propType: "apt", region: "metro", marketPrice: 90000, officialPrice: 63000, seniorDebt: 0, deposit: 52000 },
    { label: "수도권 빌라 · 공시 2억 / 전세 2.7억 (주의)", propType: "villa", region: "metro", marketPrice: 30000, officialPrice: 20000, seniorDebt: 0, deposit: 27000 },
    { label: "근저당 있는 집 · 매매 6억 / 근저당 1.5억", propType: "apt", region: "metro", marketPrice: 60000, officialPrice: 42000, seniorDebt: 15000, deposit: 35000 },
    { label: "지방 아파트 · 매매 3.8억 / 전세 2.4억", propType: "apt", region: "non_metro", marketPrice: 38000, officialPrice: 26600, seniorDebt: 0, deposit: 24000 }
  ];

  var SAFETY_CHECKLIST = [
    "등기부등본 을구(근저당·전세권·압류·신탁 여부)를 계약 당일·잔금 당일 2회 직접 열람했다",
    "건축물대장에서 '위반건축물' 표기와 실제 용도(주택 vs 근린생활시설)가 일치하는지 확인했다",
    "임대인의 국세·지방세 완납증명서 및 선순위 임차인 보증금 합계를 확인했다",
    "계약서에 '전세보증보험 가입 불가 시 계약 무효 및 계약금 전액 반환' 특약을 넣었다",
    "잔금 지급과 동시에 주민센터(정부24)에서 전입신고·확정일자를 마치고 익일 0시 대항력을 확보한다",
    "전세 계약 후 1개월 이내(잔금~계약기간 절반 이전) HUG·HF·SGI 반환보증에 즉시 가입한다"
  ];

  var SAFE_CLAUSE_TEXT =
    "[필수 안전 특약 예시]\n" +
    "1. 임대인은 잔금 익일까지 현 등기부상 권리 상태를 유지하며, 추가 근저당 설정·소유권 이전 등 권리 변동을 하지 않는다.\n" +
    "2. 본 계약은 임차인의 전세자금대출 및 전세보증금반환보증(HUG/HF/SGI) 가입을 조건으로 하며, 임대인 또는 목적물 하자로 미승인 시 계약은 무효로 하고 임대인은 계약금을 즉시 전액 반환한다.\n" +
    "3. (근저당 존재 시) 임대인은 잔금 수령과 동시에 등기부상 선순위 근저당권을 전액 말소하기로 한다.";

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

  /* HUG 126% 룰 & 깡통전세 위험도 정밀 판정 */
  function evaluateJeonseSafety(cfg) {
    var propType = cfg.propType || "apt";
    var region = cfg.region || "metro";
    var marketPrice = Math.max(1000, Number(cfg.marketPrice) || 50000);
    var officialPrice = Math.max(500, Number(cfg.officialPrice) || Math.round(marketPrice * 0.7));
    var seniorDebt = Math.max(0, Number(cfg.seniorDebt) || 0);
    var deposit = Math.max(500, Number(cfg.deposit) || 30000);

    var regionCapMan = region === "metro" ? 70000 : 50000;
    // 아파트는 KB시세/실거래의 90% 인정, 빌라·오피스텔은 공시가격 × 140% × 90% = 공시가의 126% 인정
    var hugRecognizedPrice = propType === "apt" ? marketPrice : Math.round(officialPrice * 1.4);
    var hugMaxCombined = Math.round(hugRecognizedPrice * 0.90);
    var hugMaxDepositByPrice = Math.max(0, hugMaxCombined - seniorDebt);
    var hugFinalMaxDeposit = Math.min(regionCapMan, hugMaxDepositByPrice);

    var totalClaim = seniorDebt + deposit;
    var effectiveRatioPct = Math.round((totalClaim / marketPrice) * 1000) / 10;
    var seniorRatioPct = Math.round((seniorDebt / marketPrice) * 1000) / 10;
    var hugMarginMan = hugFinalMaxDeposit - deposit;
    var hugEligible = hugMarginMan >= 0 && seniorRatioPct <= 60;

    var level = "safe";
    var label = "안전 통과 · HUG 보증보험 가입권";
    if (!hugEligible || effectiveRatioPct >= 80) {
      level = "danger";
      label = "위험 경보 · HUG 한도 초과 또는 깡통전세 주의";
    } else if (effectiveRatioPct >= 70 || seniorDebt > 0) {
      level = "warn";
      label = "주의 구간 · 근저당 말소·특약 필수 확인";
    }

    // HUG 통과를 위해 줄여야 할 보증금 & 반전세 월세 환산 (연 4.75% 기준)
    var needReduceMan = Math.max(0, deposit - hugFinalMaxDeposit);
    var estMonthlyIfConverted = Math.round((needReduceMan * 0.0475) / 12);

    return {
      hugRecognizedPrice: hugRecognizedPrice,
      hugMaxCombined: hugMaxCombined,
      hugFinalMaxDeposit: hugFinalMaxDeposit,
      regionCapMan: regionCapMan,
      hugMarginMan: hugMarginMan,
      hugEligible: hugEligible,
      effectiveRatioPct: effectiveRatioPct,
      seniorRatioPct: seniorRatioPct,
      level: level,
      label: label,
      needReduceMan: needReduceMan,
      estMonthlyIfConverted: estMonthlyIfConverted
    };
  }

  /* 전월세 전환율 & 반전세 적정성 계산 */
  function evaluateRentConversion(cfg) {
    var baseJeonse = Math.max(1000, Number(cfg.convJeonse) || 50000);
    var newDeposit = Math.max(0, Number(cfg.convNewDeposit) || 30000);
    var askedMonthly = Math.max(0, Number(cfg.convAskedMonthly) || 85);
    var baseRatePct = Math.max(0.5, Number(cfg.bokRatePct) || 2.75);
    var jeonseLoanRatePct = Math.max(1.0, Number(cfg.jeonseLoanRatePct) || 3.9);

    var legalCapPct = Math.round((baseRatePct + 2.0) * 100) / 100; // 주임법 시행령: 기준금리 + 2.0%p
    var reducedDeposit = Math.max(0, baseJeonse - newDeposit);
    var legalMaxMonthly = reducedDeposit > 0 ? Math.round((reducedDeposit * (legalCapPct / 100)) / 12) : 0;
    var impliedRatePct = reducedDeposit > 0 ? Math.round(((askedMonthly * 12) / reducedDeposit) * 10000) / 100 : 0;
    var loanMonthlyEquiv = reducedDeposit > 0 ? Math.round((reducedDeposit * (jeonseLoanRatePct / 100)) / 12) : 0;
    var overLegalMonthly = askedMonthly - legalMaxMonthly;

    return {
      legalCapPct: legalCapPct,
      reducedDeposit: reducedDeposit,
      legalMaxMonthly: legalMaxMonthly,
      impliedRatePct: impliedRatePct,
      loanMonthlyEquiv: loanMonthlyEquiv,
      overLegalMonthly: overLegalMonthly,
      loanBeatsWolse: loanMonthlyEquiv < askedMonthly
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
            last_price_man: Number(row[4] || 0),
            type: row[5] || "apt"
          };
        }
        return row;
      });
      return searchCache;
    } catch (e) {
      return [];
    }
  }

  function readChecklist() {
    try {
      var raw = global.localStorage.getItem(CHECK_KEY);
      var arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
  }

  function writeChecklist(arr) {
    try { global.localStorage.setItem(CHECK_KEY, JSON.stringify(arr)); } catch (e) {}
  }

  function mount(containerEl) {
    var root = typeof containerEl === "string" ? document.querySelector(containerEl) : containerEl;
    if (!root) return;

    var state = {
      tab: "safety",
      aptLabel: "",
      propType: "apt",
      region: "metro",
      marketPrice: 90000,
      officialPrice: 63000,
      seniorDebt: 0,
      deposit: 52000,
      // Tab 2: 전월세 전환율
      convJeonse: 50000,
      convNewDeposit: 30000,
      convAskedMonthly: 85,
      bokRatePct: 2.75,
      jeonseLoanRatePct: 3.9,
      checked: readChecklist(),
      toast: ""
    };

    function render() {
      var body = state.tab === "safety" ? renderSafetyTab() : renderConversionTab();

      root.innerHTML =
        '<div class="vjs-root">' +
          '<section class="vjs-hero">' +
            '<span class="vjs-kicker">HUG 126% 룰 × 전국 43,973 실거래 연동 · 0원 브라우저 로컬 진단</span>' +
            '<h1>내 전세보증금, 깡통전세·보증보험 안전한가요?</h1>' +
            '<p class="vjs-hero-sub">매매가·공시가격·선순위 근저당만 넣으면 HUG 전세보증보험 가입 한도와 깡통전세 위험 신호, 적정 반전세 월세, 필수 특약 문구까지 1초 만에 정리해 드립니다.</p>' +
            '<div class="vjs-tabs" role="tablist">' +
              '<button type="button" role="tab" aria-selected="' + (state.tab === "safety") + '" class="vjs-tab ' + (state.tab === "safety" ? "is-active" : "") + '" data-tab="safety">깡통전세 · HUG 126% 진단</button>' +
              '<button type="button" role="tab" aria-selected="' + (state.tab === "conv") + '" class="vjs-tab ' + (state.tab === "conv" ? "is-active" : "") + '" data-tab="conv">전월세 전환율 · 반전세 판정</button>' +
            '</div>' +
            (state.toast ? '<div style="font-size:0.79rem;color:#86efac;font-weight:700;">' + escHtml(state.toast) + '</div>' : "") +
          '</section>' +
          body +
          '<div class="vjs-disclaimer">' +
            '※ 본 진단기는 HUG 전세보증금반환보증 일반 심사 기준(공시가 126%·수도권 7억/지방 5억·선순위 60%) 및 주택임대차보호법 전환율 상한을 바탕으로 한 참고용 시뮬레이션입니다(서버 전송 0바이트 · 법률 자문 아님). 계약 전 HUG 안심전세앱·등기부등본을 반드시 최종 확인하세요.' +
          '</div>' +
        '</div>';

      bindEvents();
    }

    function renderSafetyTab() {
      var res = evaluateJeonseSafety(state);
      var vCls = res.level === "danger" ? "is-danger" : (res.level === "warn" ? "is-warn" : "");
      var bCls = res.level === "danger" ? "vjs-badge-red" : (res.level === "warn" ? "vjs-badge-amber" : "vjs-badge-green");
      var pinPct = Math.max(4, Math.min(96, Math.round((res.effectiveRatioPct / 100) * 100)));

      return (
        '<div class="vjs-layout">' +
          '<aside class="vjs-card">' +
            '<h2 class="vjs-card-title"><span>1. 계약 예정 주택 정보</span><span class="vjs-badge vjs-badge-blue">로컬 진단</span></h2>' +
            '<div class="vjs-presets">' +
              PRESETS.map(function (p, i) {
                return '<button type="button" class="vjs-chip" data-preset="' + i + '">' + escHtml(p.label) + '</button>';
              }).join("") +
            '</div>' +
            '<div class="vjs-search-wrap">' +
              '<label class="vjs-label" for="vjsAptSearch"><span>전국 43,973개 아파트 실거래 자동입력</span><span class="vjs-val">' + escHtml(state.aptLabel || "직접 입력") + '</span></label>' +
              '<input id="vjsAptSearch" class="vjs-input" type="text" placeholder="아파트 단지명·동 검색 (예: 래미안, 잠실, 분당)" value="' + escHtml(state.aptLabel) + '" autocomplete="off" />' +
              '<div id="vjsAptSuggest" class="vjs-suggest"></div>' +
            '</div>' +
            '<div class="vjs-grid-2">' +
              '<div><label class="vjs-label" for="vjsPropType"><span>주택 유형</span></label>' +
                '<select id="vjsPropType" class="vjs-select">' +
                  '<option value="apt"' + (state.propType === "apt" ? " selected" : "") + '>아파트 (시세 90% 인정)</option>' +
                  '<option value="villa"' + (state.propType === "villa" ? " selected" : "") + '>빌라·다세대 (공시가 126%)</option>' +
                  '<option value="offi"' + (state.propType === "offi" ? " selected" : "") + '>오피스텔 (공시가 126%)</option>' +
                '</select></div>' +
              '<div><label class="vjs-label" for="vjsRegion"><span>지역 (HUG 상한)</span></label>' +
                '<select id="vjsRegion" class="vjs-select">' +
                  '<option value="metro"' + (state.region === "metro" ? " selected" : "") + '>수도권 (최대 7억)</option>' +
                  '<option value="non_metro"' + (state.region === "non_metro" ? " selected" : "") + '>비수도권 (최대 5억)</option>' +
                '</select></div>' +
            '</div>' +
            '<div class="vjs-grid-2">' +
              '<div><label class="vjs-label" for="vjsMarket"><span>매매 시세(만원)</span><span class="vjs-val">' + escHtml(formatMan(state.marketPrice)) + '</span></label><input id="vjsMarket" class="vjs-input" type="number" step="500" value="' + state.marketPrice + '" /></div>' +
              '<div><label class="vjs-label" for="vjsOfficial"><span>공시가격(만원)</span><span class="vjs-val">' + escHtml(formatMan(state.officialPrice)) + '</span></label><input id="vjsOfficial" class="vjs-input" type="number" step="500" value="' + state.officialPrice + '" /></div>' +
            '</div>' +
            '<div class="vjs-grid-2">' +
              '<div><label class="vjs-label" for="vjsSenior"><span>선순위 근저당(만)</span><span class="vjs-val">' + escHtml(formatMan(state.seniorDebt)) + '</span></label><input id="vjsSenior" class="vjs-input" type="number" step="500" min="0" value="' + state.seniorDebt + '" /></div>' +
              '<div><label class="vjs-label" for="vjsDeposit"><span>전세보증금(만원)</span><span class="vjs-val">' + escHtml(formatMan(state.deposit)) + '</span></label><input id="vjsDeposit" class="vjs-input" type="number" step="500" value="' + state.deposit + '" /></div>' +
            '</div>' +
          '</aside>' +
          '<section style="min-width:0;">' +
            '<div class="vjs-verdict ' + vCls + '">' +
              '<span class="vjs-badge ' + bCls + '">' + escHtml(res.label) + '</span>' +
              '<div class="vjs-verdict-main">' +
                (res.hugEligible
                  ? "HUG 보증보험 가입 가능권 · 여유 한도 +" + formatMan(res.hugMarginMan)
                  : "HUG 한도 " + formatMan(res.needReduceMan) + " 초과 — 보증금 인하 또는 월세 전환 필수!") +
              '</div>' +
              '<p class="vjs-verdict-sub">선순위 근저당 + 보증금 합계는 매매 시세의 <strong>' + res.effectiveRatioPct + '%</strong>입니다. ' +
                (res.needReduceMan > 0
                  ? '안전하게 보증보험에 가입하려면 보증금을 <strong>' + formatMan(res.hugFinalMaxDeposit) + '</strong> 이하로 낮추고, 차액 ' + formatMan(res.needReduceMan) + '을 월세(약 월 ' + res.estMonthlyIfConverted + '만 원)로 돌리는 반전세 협상이 안전합니다.'
                  : 'HUG 인정 최대 보증금 한도는 <strong>' + formatMan(res.hugFinalMaxDeposit) + '</strong>이며, 계약 전 아래 6대 필수 안전 체크리스트를 꼭 완료하세요.') +
              '</p>' +
            '</div>' +
            '<div class="vjs-kpi-grid">' +
              '<div class="vjs-kpi">' +
                '<div class="vjs-kpi-label">실질 전세가율 (근저당 포함)</div>' +
                '<div class="vjs-kpi-num" style="color:' + (res.effectiveRatioPct >= 80 ? "#dc2626" : (res.effectiveRatioPct >= 70 ? "#b45309" : "#15803d")) + ';">' + res.effectiveRatioPct + '%</div>' +
                '<div class="vjs-kpi-note">70%↓ 안전 · 80%↑ 깡통 위험</div>' +
              '</div>' +
              '<div class="vjs-kpi">' +
                '<div class="vjs-kpi-label">HUG 가입 가능 최대 보증금</div>' +
                '<div class="vjs-kpi-num" style="color:#1b64da;">' + escHtml(formatMan(res.hugFinalMaxDeposit)) + '</div>' +
                '<div class="vjs-kpi-note">' + (state.propType === "apt" ? "시세 90% 기준" : "공시가 126% 기준") + '</div>' +
              '</div>' +
              '<div class="vjs-kpi">' +
                '<div class="vjs-kpi-label">선순위 근저당 비율</div>' +
                '<div class="vjs-kpi-num">' + res.seniorRatioPct + '%</div>' +
                '<div class="vjs-kpi-note">60% 이하·0원 가장 안전</div>' +
              '</div>' +
            '</div>' +
            '<div class="vjs-card" style="margin-bottom:16px;">' +
              '<h3 class="vjs-card-title"><span>깡통전세 위험도 게이지 (근저당 + 보증금 ÷ 시세)</span></h3>' +
              '<div class="vjs-gauge-track"><div class="vjs-gauge-pin" style="left:' + pinPct + '%;"></div></div>' +
              '<div class="vjs-gauge-labels"><span>안전 (50% 이하)</span><span>적정 (60~70%)</span><span>주의 (70~80%)</span><span>위험 (80%+)</span></div>' +
            '</div>' +
            '<div class="vjs-card">' +
              '<h3 class="vjs-card-title"><span>계약 전 필수 6단계 전세 방어 체크리스트</span><span class="vjs-badge vjs-badge-blue">' + state.checked.length + ' / ' + SAFETY_CHECKLIST.length + '</span></h3>' +
              '<div class="vjs-check-list">' +
                SAFETY_CHECKLIST.map(function (txt, idx) {
                  var isOn = state.checked.indexOf(idx) >= 0;
                  return (
                    '<label class="vjs-check-item ' + (isOn ? "is-checked" : "") + '">' +
                      '<input type="checkbox" data-chk="' + idx + '"' + (isOn ? " checked" : "") + ' />' +
                      '<span>' + escHtml(txt) + '</span>' +
                    '</label>'
                  );
                }).join("") +
              '</div>' +
              '<div class="vjs-clause-box">' + escHtml(SAFE_CLAUSE_TEXT).replace(/\n/g, "<br/>") + '</div>' +
              '<button type="button" class="vjs-btn-primary" id="vjsCopyClauseBtn">필수 안전 특약 문구 1클릭 복사</button>' +
              '<div class="vjs-footer-links">' +
                '<a class="vjs-link-pill" href="./tradeup-vs-rent.html">매수 vs 전세 vs 월세 5년 승부 →</a>' +
                '<a class="vjs-link-pill" href="./nationwide-trades.html">전국 43,973 실거래 조회 →</a>' +
              '</div>' +
            '</div>' +
          '</section>' +
        '</div>'
      );
    }

    function renderConversionTab() {
      var c = evaluateRentConversion(state);
      var isOver = c.overLegalMonthly > 0;

      return (
        '<div class="vjs-layout">' +
          '<aside class="vjs-card">' +
            '<h2 class="vjs-card-title"><span>1. 전세 ↔ 반전세 조건</span><span class="vjs-badge vjs-badge-blue">법정 상한 ' + c.legalCapPct + '%</span></h2>' +
            '<div class="vjs-grid-2">' +
              '<div><label class="vjs-label" for="vjsConvJeonse"><span>기준 전세가(만원)</span><span class="vjs-val">' + escHtml(formatMan(state.convJeonse)) + '</span></label><input id="vjsConvJeonse" class="vjs-input" type="number" step="500" value="' + state.convJeonse + '" /></div>' +
              '<div><label class="vjs-label" for="vjsConvNewDep"><span>조정 보증금(만원)</span><span class="vjs-val">' + escHtml(formatMan(state.convNewDeposit)) + '</span></label><input id="vjsConvNewDep" class="vjs-input" type="number" step="500" value="' + state.convNewDeposit + '" /></div>' +
            '</div>' +
            '<div class="vjs-field">' +
              '<label class="vjs-label" for="vjsConvAsked"><span>집주인 요구 월세(만원/월)</span><span class="vjs-val">월 ' + state.convAskedMonthly + '만</span></label>' +
              '<input id="vjsConvAsked" class="vjs-input" type="number" step="5" value="' + state.convAskedMonthly + '" />' +
            '</div>' +
            '<div class="vjs-grid-2">' +
              '<div><label class="vjs-label" for="vjsBokRate"><span>한국은행 기준금리(%)</span><span class="vjs-val">' + state.bokRatePct.toFixed(2) + '%</span></label><input id="vjsBokRate" class="vjs-input" type="number" step="0.25" value="' + state.bokRatePct + '" /></div>' +
              '<div><label class="vjs-label" for="vjsLoanRate"><span>내 전세대출 금리(%)</span><span class="vjs-val">' + state.jeonseLoanRatePct.toFixed(1) + '%</span></label><input id="vjsLoanRate" class="vjs-input" type="number" step="0.1" value="' + state.jeonseLoanRatePct + '" /></div>' +
            '</div>' +
          '</aside>' +
          '<section style="min-width:0;">' +
            '<div class="vjs-verdict ' + (isOver ? "is-danger" : "") + '">' +
              '<span class="vjs-badge ' + (isOver ? "vjs-badge-red" : "vjs-badge-green") + '">' + (isOver ? "법정 전환율(" + c.legalCapPct + "%) 초과 요구" : "법정 전환율 상한 이내") + '</span>' +
              '<div class="vjs-verdict-main">적정 법정 상한 월세는 월 ' + c.legalMaxMonthly + '만 원 (요구 전환율 연 ' + c.impliedRatePct + '%)</div>' +
              '<p class="vjs-verdict-sub">보증금 차액 <strong>' + escHtml(formatMan(c.reducedDeposit)) + '</strong>을 연 ' + state.jeonseLoanRatePct.toFixed(1) + '% 전세대출로 빌리면 월 이자는 <strong>' + c.loanMonthlyEquiv + '만 원</strong>입니다. ' +
                (c.loanBeatsWolse
                  ? '요구 월세(' + state.convAskedMonthly + '만)보다 <strong>전세대출 유지가 매달 ' + (state.convAskedMonthly - c.loanMonthlyEquiv) + '만 원 저렴</strong>해요!'
                  : '전세대출 이자(' + c.loanMonthlyEquiv + '만)보다 <strong>월세 전환이 매달 ' + (c.loanMonthlyEquiv - state.convAskedMonthly) + '만 원 유리</strong>해요!') +
              '</p>' +
            '</div>' +
            '<div class="vjs-kpi-grid">' +
              '<div class="vjs-kpi">' +
                '<div class="vjs-kpi-label">집주인 요구 전환율</div>' +
                '<div class="vjs-kpi-num" style="color:' + (isOver ? "#dc2626" : "#15803d") + ';">연 ' + c.impliedRatePct + '%</div>' +
                '<div class="vjs-kpi-note">법정 상한 연 ' + c.legalCapPct + '%</div>' +
              '</div>' +
              '<div class="vjs-kpi">' +
                '<div class="vjs-kpi-label">법정 상한 적정 월세</div>' +
                '<div class="vjs-kpi-num" style="color:#1b64da;">월 ' + c.legalMaxMonthly + '만</div>' +
                '<div class="vjs-kpi-note">' + (isOver ? "요구액이 +" + c.overLegalMonthly + "만 과다" : "협상 적정 범위") + '</div>' +
              '</div>' +
              '<div class="vjs-kpi">' +
                '<div class="vjs-kpi-label">전세대출 시 월 이자</div>' +
                '<div class="vjs-kpi-num">월 ' + c.loanMonthlyEquiv + '만</div>' +
                '<div class="vjs-kpi-note">연 ' + state.jeonseLoanRatePct.toFixed(1) + '% 기준</div>' +
              '</div>' +
            '</div>' +
            '<div class="vjs-card">' +
              '<h3 class="vjs-card-title"><span>다음 의사결정 바로가기</span></h3>' +
              '<div class="vjs-footer-links">' +
                '<a class="vjs-link-pill" href="./loan-refinance.html">전세대출 금리 갈아타기 계산 →</a>' +
                '<a class="vjs-link-pill" href="./tradeup-vs-rent.html">매수 vs 전세 vs 월세 5년 승부 →</a>' +
                '<a class="vjs-link-pill" href="./budget-finder.html">내 현금으로 살 수 있는 전국 집 →</a>' +
              '</div>' +
            '</div>' +
          '</section>' +
        '</div>'
      );
    }

    function bindEvents() {
      Array.prototype.forEach.call(root.querySelectorAll(".vjs-tab"), function (btn) {
        btn.addEventListener("click", function () {
          state.tab = btn.getAttribute("data-tab");
          state.toast = "";
          render();
        });
      });

      Array.prototype.forEach.call(root.querySelectorAll("[data-preset]"), function (chip) {
        chip.addEventListener("click", function () {
          var p = PRESETS[Number(chip.getAttribute("data-preset"))];
          if (!p) return;
          state.aptLabel = p.label;
          state.propType = p.propType;
          state.region = p.region;
          state.marketPrice = p.marketPrice;
          state.officialPrice = p.officialPrice;
          state.seniorDebt = p.seniorDebt;
          state.deposit = p.deposit;
          render();
        });
      });

      var copyBtn = root.querySelector("#vjsCopyClauseBtn");
      if (copyBtn) {
        copyBtn.addEventListener("click", function () {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(SAFE_CLAUSE_TEXT).then(function () {
              state.toast = "전세 필수 안전 특약 문구를 클립보드에 복사했습니다.";
              render();
            }).catch(function () {});
          }
        });
      }

      Array.prototype.forEach.call(root.querySelectorAll("[data-chk]"), function (chk) {
        chk.addEventListener("change", function () {
          var idx = Number(chk.getAttribute("data-chk"));
          var pos = state.checked.indexOf(idx);
          if (chk.checked && pos < 0) state.checked.push(idx);
          else if (!chk.checked && pos >= 0) state.checked.splice(pos, 1);
          writeChecklist(state.checked);
          render();
        });
      });

      var searchEl = root.querySelector("#vjsAptSearch");
      var suggestEl = root.querySelector("#vjsAptSuggest");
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
              suggestEl.innerHTML = '<div class="vjs-suggest-item"><span>일치하는 단지가 없습니다.</span></div>';
            } else {
              suggestEl.innerHTML = hits.map(function (h, idx) {
                return '<button type="button" class="vjs-suggest-item" data-pick="' + idx + '"><span><strong>' + escHtml(h.apt) + '</strong> <span style="color:#6b7684;font-size:0.74rem;">' + escHtml(h.sigungu_name + " " + h.dong) + '</span></span><strong style="color:#1b64da;">' + escHtml(formatMan(h.last_price_man)) + '</strong></button>';
              }).join("");
              Array.prototype.forEach.call(suggestEl.querySelectorAll("[data-pick]"), function (btn) {
                btn.addEventListener("click", function () {
                  var picked = hits[Number(btn.getAttribute("data-pick"))];
                  suggestEl.classList.remove("is-open");
                  if (picked && picked.last_price_man > 0) {
                    state.aptLabel = picked.apt + " (" + picked.dong + ")";
                    state.propType = picked.type === "offi" ? "offi" : "apt";
                    state.marketPrice = picked.last_price_man;
                    state.officialPrice = Math.round(picked.last_price_man * 0.70);
                    state.deposit = Math.round(picked.last_price_man * 0.58);
                    state.toast = picked.apt + " 국토부 실거래가(" + formatMan(picked.last_price_man) + ")를 연동했습니다.";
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

      var mapSel = [["#vjsPropType", "propType"], ["#vjsRegion", "region"]];
      mapSel.forEach(function (p) {
        var el = root.querySelector(p[0]);
        if (el) el.addEventListener("change", function () { state[p[1]] = el.value; render(); });
      });

      var mapNum = [
        ["#vjsMarket", "marketPrice"],
        ["#vjsOfficial", "officialPrice"],
        ["#vjsSenior", "seniorDebt"],
        ["#vjsDeposit", "deposit"],
        ["#vjsConvJeonse", "convJeonse"],
        ["#vjsConvNewDep", "convNewDeposit"],
        ["#vjsConvAsked", "convAskedMonthly"],
        ["#vjsBokRate", "bokRatePct"],
        ["#vjsLoanRate", "jeonseLoanRatePct"]
      ];
      mapNum.forEach(function (pair) {
        var el = root.querySelector(pair[0]);
        if (!el) return;
        el.addEventListener("change", function () {
          var v = Number(el.value);
          if (!isNaN(v) && v >= 0) { state[pair[1]] = v; render(); }
        });
      });
    }

    render();
  }

  global.ValusJeonseSafety = {
    mount: mount,
    evaluateJeonseSafety: evaluateJeonseSafety,
    evaluateRentConversion: evaluateRentConversion
  };

  document.addEventListener("DOMContentLoaded", function () {
    var el = document.getElementById("valusJeonseSafetyApp");
    if (el) mount(el);
  });
})(window);
