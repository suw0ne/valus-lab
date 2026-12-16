/**
 * VALUS LAB 내 가점·현금 기반 2026~2027 청약·분양·입주물량 캘린더 레이더
 *
 * - 데이터 출처(0원 · 무단 크롤링 0%):
 *   1. `./pro/catalog.json`의 `cheongyak_teasers` 공개 요약(청약홈·LH 안전마진·총원가)
 *   2. `./real_trades_kr/index.json`의 전국 252개 시군구 국평(84㎡) 실거래 평균 실시간 대조
 *   3. 2026~2027 권역별 입주물량 vs 적정수요 공개 통계 요약
 * - 기능:
 *   - 내 청약 가점(0~84점 · 간편 계산기 내장) + 가용 현금(내 순자산 포트폴리오 1클릭 연동) + 희망 권역 필터
 *   - 단지별 🟢 도전 가능 / 🟡 추첨·특공 공략 / 🔴 현금·가점 보완 자동 신호등 판정
 *   - 우측 360px '내 조건 청약 1초 판정 & 자금 스케줄(계약금 10% · 중도금 60% · 잔금 30%)' + 4.4만 실거래 딥링크
 */
(function (global) {
  "use strict";

  var PORTFOLIO_KEY = "valus_networth_portfolio_v1";

  /* 지역 텍스트 -> 5자리 LAWD_CD 및 권역 그룹 자동 매칭 */
  var REGION_LAWD_RULES = [
    { kw: "서초", lawd: "11650", grp: "서울", cutScore: 69 },
    { kw: "강남", lawd: "11680", grp: "서울", cutScore: 70 },
    { kw: "송파", lawd: "11710", grp: "서울", cutScore: 68 },
    { kw: "구로", lawd: "11530", grp: "서울", cutScore: 55 },
    { kw: "용인", lawd: "41461", grp: "경기", cutScore: 48 },
    { kw: "화성", lawd: "41590", grp: "경기", cutScore: 52 },
    { kw: "부천", lawd: "41192", grp: "경기", cutScore: 56 },
    { kw: "의정부", lawd: "41150", grp: "경기", cutScore: 48 },
    { kw: "평택", lawd: "41220", grp: "경기", cutScore: 42 },
    { kw: "계양", lawd: "28245", grp: "인천", cutScore: 50 },
    { kw: "세종", lawd: "36110", grp: "지방", cutScore: 54 },
    { kw: "수도권", lawd: "41135", grp: "경기", cutScore: 55 }
  ];

  /* 2026~2027 주요 권역 연간 입주물량 vs 적정수요 참고 요약 (단위: 천 가구, 공개 통계 기반) */
  var SUPPLY_CALENDAR = [
    { region: "서울특별시", optimal: 46, y2026: 24, y2027: 17, status: "short", badge: "🔴 공급 절벽 · 전세 압력", note: "적정수요 대비 절반 이하 수준 — 신축 희소성 및 전세가 하방 경직 주의" },
    { region: "경기도", optimal: 68, y2026: 62, y2027: 49, status: "short", badge: "🟡 공급 감소 전환", note: "2026년 보합 후 2027년 입주량 감소 — GTX·역세권 핵심지 선별 흐름" },
    { region: "인천광역시", optimal: 15, y2026: 18, y2027: 14, status: "ok", badge: "🔵 적정 수급 진입", note: "검단·송도 대규모 입주 정점 통과 후 2027년 적정수요 근접" },
    { region: "부산광역시", optimal: 16, y2026: 14, y2027: 12, status: "ok", badge: "🔵 바닥 다지기", note: "입주물량 감소세 진입 — 학군·해운대 등 선호지 중심 소화 여부 점검" },
    { region: "대구광역시", optimal: 12, y2026: 11, y2027: 9, status: "ok", badge: "🔵 공급 과잉 해소 구간", note: "2023~2024년 대량 입주 여파 마무리 — 미분양 소화 속도 체크 필요" },
    { region: "대전 · 세종", sidoCd: "30", optimal: 10, y2026: 13, y2027: 9, status: "over", badge: "🟢 2026 일시 여유", note: "2026년 일시적 입주 증가 구간 — 실수요자 급매·전세 선택지 확대" },
    { region: "광주광역시", sidoCd: "29", optimal: 7, y2026: 8, y2027: 6, status: "ok", badge: "🔵 수급 균형권", note: "첨단·상무 등 핵심 생활권 신축 선별 수요와 적정 입주량 유지" },
    { region: "울산광역시", sidoCd: "31", optimal: 6, y2026: 5, y2027: 4, status: "short", badge: "🟡 공급 감소 진입", note: "남구·중구 선호지 중심 입주물량 축소 — 전세가 지지 여부 점검" }
  ];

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
    if (uk > 0 && rem > 0) return sign + uk + "억 " + rem.toLocaleString("ko-KR") + "만";
    if (uk > 0) return sign + uk + "억";
    return sign + rem.toLocaleString("ko-KR") + "만";
  }

  function matchRegionMeta(regionStr) {
    var s = String(regionStr || "");
    for (var i = 0; i < REGION_LAWD_RULES.length; i++) {
      if (s.indexOf(REGION_LAWD_RULES[i].kw) !== -1) return REGION_LAWD_RULES[i];
    }
    return { kw: "", lawd: "11650", grp: "경기", cutScore: 52 };
  }

  async function loadSources() {
    var res = await Promise.all([
      fetch("./pro/catalog.json").then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }),
      fetch("./real_trades_kr/index.json").then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })
    ]);
    return { catalog: res[0] || {}, tradesIndex: res[1] || {} };
  }

  function evaluateFit(item, myScore, myCashMan) {
    var totalCost = Math.round(Number(item.total_cost_man || item.sale_price_man || 0));
    var upfrontNeed = Math.round(totalCost * 0.22); // 계약금 10% + 옵션·중도금 자납/취득세 보수적 22%
    var isUnranked = /무순위|줍줍|신혼|공공/.test(String(item.subscription_date || "") + " " + String(item.source_platform || ""));
    var cashOk = myCashMan >= upfrontNeed;
    var scoreOk = isUnranked || myScore >= item.est_cut_score;

    if (cashOk && scoreOk) {
      return { code: "go", badge: "🟢 도전 가능", cls: "green", upfrontNeed: upfrontNeed, reason: "초기 현금과 예상 가점/전형 기준을 모두 충족해요." };
    }
    if (cashOk && !scoreOk) {
      return { code: "lotto", badge: "🟡 추첨·특공 공략", cls: "amber", upfrontNeed: upfrontNeed, reason: "현금은 충분해요. 가점제보다 추첨제·특별공급·무순위 비중을 노려보세요." };
    }
    var shortMan = Math.max(0, upfrontNeed - myCashMan);
    return { code: "short", badge: "🔴 현금 " + formatMan(shortMan) + " 보완", cls: "red", upfrontNeed: upfrontNeed, reason: "계약금·옵션·취득세 포함 초기 현금 약 " + formatMan(upfrontNeed) + "이 필요해요." };
  }

  async function mount(containerEl) {
    var root = typeof containerEl === "string" ? document.querySelector(containerEl) : containerEl;
    if (!root) return null;

    root.innerHTML = '<div class="vcr-root"><div class="vcr-card">청약 안전마진 데이터와 전국 252개 시군구 국토부 실거래 시세를 결합하는 중입니다...</div></div>';

    var src = await loadSources();
    var districtMap = Object.create(null);
    ((src.tradesIndex && src.tradesIndex.districts) || []).forEach(function (d) {
      districtMap[d.lawd_cd] = d;
    });

    var rawTeasers = (src.catalog && src.catalog.cheongyak_teasers) || [];
    var items = rawTeasers.map(function (t, i) {
      var meta = matchRegionMeta(t.region);
      var dist = districtMap[meta.lawd] || null;
      return Object.assign({}, t, {
        idx: i,
        lawd_cd: meta.lawd,
        region_group: meta.grp,
        est_cut_score: meta.cutScore,
        sigungu_avg84_man: dist ? Number(dist.avg_84_man || 0) : 0,
        sigungu_full_name: dist ? dist.full_name : t.region
      });
    });

    var state = {
      score: 54,
      cashMan: 20000,
      regionGroup: "ALL",
      fitFilter: "all",
      sortBy: "margin_desc",
      helperOpen: false,
      selectedSlug: items[0] ? items[0].slug : null,
      copiedBrief: false
    };

    root.innerHTML =
      '<div class="vcr-root">' +
      '  <section class="vcr-card">' +
      '    <div class="vcr-head">' +
      '      <div>' +
      '        <span class="vcr-pill">청약홈·LH 안전마진 × 전국 43,973개 실거래 주변시세 대조</span>' +
      '        <h1 class="vcr-title">내 가점·내 현금으로 노릴 2026~2027 청약 · 입주물량 캘린더</h1>' +
      '        <p class="vcr-sub">단순 공고 나열이 아니라 내 청약 가점과 현금을 기준으로 도전 가능 단지·계약금/중도금/잔금 자금 스케줄·권역별 입주물량까지 한 번에 확인하세요.</p>' +
      "      </div>" +
      '      <button type="button" class="vcr-sync-btn" data-vcr-act="sync-portfolio">💼 내 순자산 포트폴리오 연동</button>' +
      "    </div>" +
      '    <div class="vcr-inputs">' +
      '      <div class="vcr-field"><label class="vcr-label">내 청약 가점 (0~84점)</label><input type="number" class="vcr-input" data-vcr="score" value="54" min="0" max="84" /></div>' +
      '      <div class="vcr-field"><label class="vcr-label">청약 가용 현금 (만원)</label><input type="number" class="vcr-input" data-vcr="cash" value="20000" step="1000" min="0" /></div>' +
      '      <div class="vcr-field"><label class="vcr-label">희망 권역</label><select class="vcr-select" data-vcr="region"><option value="ALL">전국 전체</option><option value="서울">서울</option><option value="경기">경기</option><option value="인천">인천</option><option value="지방">세종·지방</option></select></div>' +
      '      <div class="vcr-field"><label class="vcr-label">가점 모르신다면?</label><button type="button" class="vcr-sync-btn" style="width:100%;" data-vcr-act="toggle-helper">🧮 5초 가점 계산기 열기</button></div>' +
      "    </div>" +
      '    <div class="vcr-score-helper" data-vcr="helper" hidden>' +
      '      <div class="vcr-helper-grid">' +
      '        <div class="vcr-field"><label class="vcr-label">무주택 기간 (최대 32점)</label><select class="vcr-select" data-vcr="h-homeless">' +
      '          <option value="2">1년 미만 (2점)</option><option value="12">5~6년 (12점)</option><option value="22" selected>10~11년 (22점)</option><option value="32">15년 이상 (32점)</option>' +
      "        </select></div>" +
      '        <div class="vcr-field"><label class="vcr-label">부양가족 수 (최대 35점)</label><select class="vcr-select" data-vcr="h-family">' +
      '          <option value="5">0명 (5점)</option><option value="10">1명 (10점)</option><option value="15" selected>2명 (15점)</option><option value="20">3명 (20점)</option><option value="25">4명 (25점)</option><option value="35">6명 이상 (35점)</option>' +
      "        </select></div>" +
      '        <div class="vcr-field"><label class="vcr-label">청약통장 가입기간 (최대 17점)</label><select class="vcr-select" data-vcr="h-bank">' +
      '          <option value="6">4~5년 (6점)</option><option value="10">8~9년 (10점)</option><option value="14">12~13년 (14점)</option><option value="17" selected>15년 이상 (17점)</option>' +
      "        </select></div>" +
      "      </div>" +
      "    </div>" +
      '    <div class="vcr-kpis" data-vcr="kpis"></div>' +
      "  </section>" +
      '  <section class="vcr-card">' +
      '    <div class="vcr-sec-head">' +
      '      <h2 class="vcr-sec-title">1. 청약 안전마진 캘린더 — 내 조건 1초 판정</h2>' +
      '      <span class="vcr-sec-sub">갱신: ' + escHtml((src.catalog && src.catalog.updated_at) || "-") + "</span>" +
      "    </div>" +
      '    <div class="vcr-fit-bar">' +
      '      <div class="vcr-fit-chips" data-vcr="fit-chips"></div>' +
      '      <div class="vcr-fit-chips" data-vcr="sort-chips"></div>' +
      "    </div>" +
      '    <div class="vcr-split">' +
      '      <div class="vcr-list" data-vcr="list"></div>' +
      '      <aside class="vcr-detail" data-vcr="detail"></aside>' +
      "    </div>" +
      "  </section>" +
      '  <section class="vcr-card">' +
      '    <div class="vcr-sec-head">' +
      '      <h2 class="vcr-sec-title">2. 2026~2027 전국 권역별 입주물량 vs 적정수요 캘린더</h2>' +
      '      <span class="vcr-sec-sub">단위: 천 가구/년 (공급 부족 시 전세·신축 압력↑)</span>' +
      "    </div>" +
      '    <div class="vcr-supply-grid" data-vcr="supply-grid"></div>' +
      '    <p class="vcr-disclaimer">※ 출처: 청약홈·LH 공개 공고 요약 및 국토교통부 전국 43,973개 아파트 실거래가 집계 · 모든 수치와 안전마진은 일반 참고용 시뮬레이션이며 실제 청약 자격·분양가·당첨 가점은 입주자모집공고 원문을 반드시 확인하세요. 특정 단지 청약·매수 권유가 아닙니다.</p>' +
      "  </section>" +
      "</div>";

    var wrapEl = root.querySelector(".vcr-root");
    var kpisEl = wrapEl.querySelector('[data-vcr="kpis"]');
    var fitChipsEl = wrapEl.querySelector('[data-vcr="fit-chips"]');
    var sortChipsEl = wrapEl.querySelector('[data-vcr="sort-chips"]');
    var listEl = wrapEl.querySelector('[data-vcr="list"]');
    var detailEl = wrapEl.querySelector('[data-vcr="detail"]');
    var supplyEl = wrapEl.querySelector('[data-vcr="supply-grid"]');
    var helperEl = wrapEl.querySelector('[data-vcr="helper"]');

    function renderSupplyCalendar() {
      supplyEl.innerHTML = SUPPLY_CALENDAR.map(function (s) {
        var maxV = Math.max(s.optimal, s.y2026, s.y2027, 1) * 1.15;
        var pOpt = Math.round((s.optimal / maxV) * 100);
        var p26 = Math.round((s.y2026 / maxV) * 100);
        var p27 = Math.round((s.y2027 / maxV) * 100);
        var cls = s.status === "short" ? "vcr-bar-fill--short" : (s.status === "over" ? "vcr-bar-fill--over" : "vcr-bar-fill--ok");
        var bCls = s.status === "short" ? "red" : (s.status === "over" ? "green" : "blue");
        return (
          '<article class="vcr-supply-card">' +
          '  <div class="vcr-supply-top"><span class="vcr-supply-name">' + escHtml(s.region) + '</span><span class="vcr-badge vcr-badge--' + bCls + '">' + escHtml(s.badge) + "</span></div>" +
          '  <div class="vcr-bar-row"><span>적정수요</span><div class="vcr-bar-track"><div class="vcr-bar-fill" style="width:' + pOpt + '%;background:#94a3b8;"></div></div><span>' + s.optimal + "천</span></div>" +
          '  <div class="vcr-bar-row"><span>2026 입주</span><div class="vcr-bar-track"><div class="vcr-bar-fill ' + cls + '" style="width:' + p26 + '%"></div></div><span>' + s.y2026 + "천</span></div>" +
          '  <div class="vcr-bar-row"><span>2027 입주</span><div class="vcr-bar-track"><div class="vcr-bar-fill ' + cls + '" style="width:' + p27 + '%"></div></div><span>' + s.y2027 + "천</span></div>" +
          '  <div class="vcr-supply-note">' + escHtml(s.note) + "</div>" +
          '  <div class="vcr-supply-foot"><a class="vcr-supply-link" href="./nationwide-trades.html">해당 권역 4.4만 실거래 보기 →</a></div>' +
          "</article>"
        );
      }).join("");
    }

    function renderAll() {
      var filtered = items.filter(function (it) {
        return state.regionGroup === "ALL" || it.region_group === state.regionGroup;
      });
      var evals = filtered.map(function (it) {
        return { item: it, fit: evaluateFit(it, state.score, state.cashMan) };
      });
      var goCnt = evals.filter(function (e) { return e.fit.code === "go"; }).length;
      var lottoCnt = evals.filter(function (e) { return e.fit.code === "lotto"; }).length;
      var maxMargin = filtered.reduce(function (m, it) { return Math.max(m, Number(it.margin_man || 0)); }, 0);

      if (fitChipsEl) {
        var fDefs = [
          { id: "all", lbl: "전체 " + evals.length },
          { id: "go", lbl: "🟢 도전 가능 " + goCnt },
          { id: "lotto", lbl: "🟡 추첨·특공 " + lottoCnt }
        ];
        fitChipsEl.innerHTML = fDefs.map(function (c) {
          return '<button type="button" class="vcr-fchip' + (state.fitFilter === c.id ? " is-on" : "") + '" data-vcr-act="fit-filter" data-val="' + c.id + '">' + escHtml(c.lbl) + "</button>";
        }).join("");
      }
      if (sortChipsEl) {
        var sDefs = [
          { id: "margin_desc", lbl: "안전마진순" },
          { id: "price_asc", lbl: "분양가 낮은순" }
        ];
        sortChipsEl.innerHTML = sDefs.map(function (c) {
          return '<button type="button" class="vcr-fchip' + (state.sortBy === c.id ? " is-on" : "") + '" data-vcr-act="sort" data-val="' + c.id + '">' + escHtml(c.lbl) + "</button>";
        }).join("");
      }

      var viewEvals = evals.filter(function (e) {
        if (state.fitFilter === "all") return true;
        return e.fit.code === state.fitFilter;
      });
      if (state.sortBy === "price_asc") {
        viewEvals.sort(function (a, b) { return Number(a.item.sale_price_man || 0) - Number(b.item.sale_price_man || 0); });
      } else {
        viewEvals.sort(function (a, b) { return Number(b.item.margin_man || 0) - Number(a.item.margin_man || 0); });
      }

      kpisEl.innerHTML =
        '<div class="vcr-kpi"><div class="vcr-kpi-k">내 가점 · 현금 기준 도전 가능</div><div class="vcr-kpi-v vcr-kpi-v--green">' + goCnt + "곳 (추첨·특공 +" + lottoCnt + "곳)</div></div>" +
        '<div class="vcr-kpi"><div class="vcr-kpi-k">트래킹 청약 단지</div><div class="vcr-kpi-v">' + filtered.length + "곳</div></div>" +
        '<div class="vcr-kpi"><div class="vcr-kpi-k">최대 추정 안전마진</div><div class="vcr-kpi-v vcr-kpi-v--blue">' + escHtml(formatMan(maxMargin)) + "</div></div>";

      if (!viewEvals.length) {
        listEl.innerHTML = '<div style="padding:28px;text-align:center;background:#f6f8fa;border-radius:12px;font-size:0.84rem;color:#6b7684;">선택한 조건에 맞는 청약 일정이 없습니다. 필터를 [전체] 또는 [전국 전체]로 넓혀 보세요.</div>';
        detailEl.innerHTML = "";
        return;
      }

      var selected = viewEvals.find(function (e) { return e.item.slug === state.selectedSlug; }) || viewEvals[0];
      state.selectedSlug = selected.item.slug;

      listEl.innerHTML = viewEvals.map(function (e) {
        var it = e.item, f = e.fit;
        var isSel = it.slug === state.selectedSlug;
        var marginVal = Number(it.margin_man || 0);
        var marginCls = marginVal >= 0 ? "vcr-margin-pos" : "vcr-margin-neg";
        var guAvgTxt = it.sigungu_avg84_man > 0 ? " · 해당 시군구 국평 실거래 평균 " + formatMan(it.sigungu_avg84_man) : "";
        return (
          '<button type="button" class="vcr-item' + (isSel ? " is-selected" : "") + '" data-vcr-act="pick" data-slug="' + escHtml(it.slug) + '">' +
          '  <div class="vcr-item-top">' +
          '    <div>' +
          '      <div class="vcr-item-name">' + escHtml(it.complex_name) + ' <span class="vcr-badge vcr-badge--' + escHtml(f.cls) + '">' + escHtml(f.badge) + "</span></div>" +
          '      <div class="vcr-item-sub">' + escHtml(it.region) + " · " + escHtml(it.area_sqm) + "㎡ · " + escHtml(it.subscription_date || "-") + "</div>" +
          "    </div>" +
          '    <div class="vcr-item-price">' +
          '      <div class="vcr-price-main">' + escHtml(formatMan(it.sale_price_man)) + "</div>" +
          '      <div class="vcr-margin-tag ' + marginCls + '">안전마진 ' + (marginVal >= 0 ? "+" : "") + escHtml(formatMan(marginVal)) + " (" + escHtml(it.margin_pct) + "%)</div>" +
          "    </div>" +
          "  </div>" +
          '  <div class="vcr-item-foot">' +
          "    <span>초기 현금 약 " + escHtml(formatMan(f.upfrontNeed)) + " · 주변비교 " + escHtml(formatMan(it.comp_price_man)) + escHtml(guAvgTxt) + "</span>" +
          "  </div>" +
          "</button>"
        );
      }).join("");

      var sit = selected.item, sfit = selected.fit;
      var totalCost = Math.round(Number(sit.total_cost_man || sit.sale_price_man || 0));
      var down10 = Math.round(Number(sit.sale_price_man || 0) * 0.10);
      var mid60 = Math.round(Number(sit.sale_price_man || 0) * 0.60);
      var bal30 = Math.max(0, totalCost - down10 - mid60);
      var neededLoan = Math.max(0, totalCost - state.cashMan);
      var midIntEst = Math.round(mid60 * 0.045 * 1.25); // 2.5년 분할 중도금 이자(연 4.5% 평균잔액 기준 추산)

      detailEl.innerHTML =
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;">' +
        '  <span style="font-size:0.75rem;font-weight:800;color:#4e5968;">내 조건 청약 1초 판정</span>' +
        '  <span class="vcr-badge vcr-badge--' + escHtml(sfit.cls) + '">' + escHtml(sfit.badge) + "</span>" +
        "</div>" +
        '<h3 class="vcr-detail-title">' + escHtml(sit.complex_name) + "</h3>" +
        '<p class="vcr-detail-sub">' + escHtml(sit.region) + " · " + escHtml(sit.source_platform || "청약홈/LH") + "</p>" +
        '<div class="vcr-drows">' +
        '  <div class="vcr-drow"><span>분양가 + 옵션(' + escHtml(formatMan(sit.option_est_man)) + ') + 취득세</span><strong>' + escHtml(formatMan(totalCost)) + "</strong></div>" +
        '  <div class="vcr-drow"><span>인근 비교 시세</span><strong>' + escHtml(formatMan(sit.comp_price_man)) + "</strong></div>" +
        (sit.sigungu_avg84_man > 0 ? '  <div class="vcr-drow"><span>국토부 ' + escHtml(sit.sigungu_full_name) + ' 84㎡ 평균</span><strong style="color:#1b64da;">' + escHtml(formatMan(sit.sigungu_avg84_man)) + "</strong></div>" : "") +
        '  <div class="vcr-drow"><span>추정 안전마진</span><strong style="color:' + (Number(sit.margin_man) >= 0 ? "#028a3f" : "#d92d3a") + ';">' + (Number(sit.margin_man) >= 0 ? "+" : "") + escHtml(formatMan(sit.margin_man)) + " (" + escHtml(sit.margin_pct) + "%)</strong></div>" +
        '  <div class="vcr-drow"><span>예상 중도금 이자 (연 4.5% · 2.5년)</span><strong>약 ' + escHtml(formatMan(midIntEst)) + "</strong></div>" +
        '  <div class="vcr-drow vcr-drow--dark"><span>내 현금(' + escHtml(formatMan(state.cashMan)) + ') 기준 잔금 필요 대출</span><strong>' + escHtml(formatMan(neededLoan)) + "</strong></div>" +
        "</div>" +
        '<div class="vcr-schedule">' +
        '  <div class="vcr-step"><div class="vcr-step-k">계약금 10%</div><div class="vcr-step-v">' + escHtml(formatMan(down10)) + "</div></div>" +
        '  <div class="vcr-step"><div class="vcr-step-k">중도금 60%</div><div class="vcr-step-v">' + escHtml(formatMan(mid60)) + "</div></div>" +
        '  <div class="vcr-step"><div class="vcr-step-k">잔금·세금</div><div class="vcr-step-v">' + escHtml(formatMan(bal30)) + "</div></div>" +
        "</div>" +
        '<p style="margin:10px 0 0;font-size:0.78rem;font-weight:600;color:#4e5968;line-height:1.5;">💡 ' + escHtml(sfit.reason) + "</p>" +
        '<button type="button" class="vcr-copy-btn" data-vcr-act="copy-plan">' + (state.copiedBrief ? "✓ 청약 자금 판정 3줄 복사됨!" : "📋 이 단지 청약 판정 3줄 복사") + "</button>" +
        '<div class="vcr-links">' +
        '  <a class="vcr-link-btn" href="./nationwide-trades.html?lawd=' + encodeURIComponent(sit.lawd_cd) + '">주변 4.4만 실거래 보기</a>' +
        '  <a class="vcr-link-btn vcr-link-btn--ghost" href="./budget-finder.html">내 DSR 한도 점검</a>' +
        "</div>" +
        '<div class="vcr-bridge-3">' +
        '  <a class="vcr-bridge-tile" href="./policy-loan-fit.html">🏦 정책대출<span>신생아·디딤돌</span></a>' +
        '  <a class="vcr-bridge-tile" href="./moving-cost-checklist.html">🚚 입주비용<span>취득·옵션·이사</span></a>' +
        '  <a class="vcr-bridge-tile" href="./tradeup-vs-rent.html">🔄 청약vs매수<span>5년 순자산 승부</span></a>' +
        "</div>";
    }

    function recalcHelperScore() {
      var h1 = Number(wrapEl.querySelector('[data-vcr="h-homeless"]').value || 0);
      var h2 = Number(wrapEl.querySelector('[data-vcr="h-family"]').value || 0);
      var h3 = Number(wrapEl.querySelector('[data-vcr="h-bank"]').value || 0);
      state.score = Math.min(84, h1 + h2 + h3);
      wrapEl.querySelector('[data-vcr="score"]').value = String(state.score);
      renderAll();
    }

    wrapEl.addEventListener("input", function (ev) {
      if (ev.target.matches('[data-vcr="score"]')) {
        state.score = Math.max(0, Math.min(84, Number(ev.target.value) || 0));
        renderAll();
      } else if (ev.target.matches('[data-vcr="cash"]')) {
        state.cashMan = Math.max(0, Number(ev.target.value) || 0);
        renderAll();
      }
    });

    wrapEl.addEventListener("change", function (ev) {
      if (ev.target.matches('[data-vcr="region"]')) {
        state.regionGroup = ev.target.value || "ALL";
        renderAll();
      } else if (ev.target.matches('[data-vcr="h-homeless"],[data-vcr="h-family"],[data-vcr="h-bank"]')) {
        recalcHelperScore();
      }
    });

    wrapEl.addEventListener("click", function (ev) {
      var btn = ev.target.closest("[data-vcr-act]");
      if (!btn) return;
      var act = btn.getAttribute("data-vcr-act");
      if (act === "toggle-helper") {
        state.helperOpen = !state.helperOpen;
        helperEl.hidden = !state.helperOpen;
        btn.textContent = state.helperOpen ? "🧮 가점 계산기 닫기" : "🧮 5초 가점 계산기 열기";
        if (state.helperOpen) recalcHelperScore();
      } else if (act === "fit-filter") {
        state.fitFilter = btn.getAttribute("data-val") || "all";
        renderAll();
      } else if (act === "sort") {
        state.sortBy = btn.getAttribute("data-val") || "margin_desc";
        renderAll();
      } else if (act === "copy-plan") {
        var cur = items.find(function (x) { return x.slug === state.selectedSlug; });
        if (cur) {
          var cf = evaluateFit(cur, state.score, state.cashMan);
          var tc = Math.round(Number(cur.total_cost_man || cur.sale_price_man || 0));
          var nl = Math.max(0, tc - state.cashMan);
          var txtPlan = "[VALUS 청약 1초 판정 · " + cur.complex_name + "]\n" +
            "• 판정: " + cf.badge + " (내 가점 " + state.score + "점 · 가용현금 " + formatMan(state.cashMan) + ")\n" +
            "• 총원가 " + formatMan(tc) + " vs 주변시세 " + formatMan(cur.comp_price_man) + " (안전마진 " + (Number(cur.margin_man) >= 0 ? "+" : "") + formatMan(cur.margin_man) + ")\n" +
            "• 잔금 시 예상 필요대출: " + formatMan(nl);
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(txtPlan).catch(function () {});
          }
          state.copiedBrief = true;
          renderAll();
          setTimeout(function () { state.copiedBrief = false; renderAll(); }, 1800);
        }
      } else if (act === "pick") {
        state.selectedSlug = btn.getAttribute("data-slug");
        renderAll();
      } else if (act === "sync-portfolio") {
        try {
          var raw = global.localStorage.getItem(PORTFOLIO_KEY);
          var arr = raw ? JSON.parse(raw) : [];
          if (!Array.isArray(arr) || !arr.length) {
            btn.textContent = "포트폴리오 비어있음";
            return;
          }
          var gross = 0, debt = 0;
          arr.forEach(function (it) {
            var v = Math.round(Number(it.value_man) || 0);
            if (it.cat === "debt") debt += v; else gross += v;
          });
          state.cashMan = Math.max(0, gross - debt);
          wrapEl.querySelector('[data-vcr="cash"]').value = String(state.cashMan);
          renderAll();
          btn.textContent = "💼 순자산 " + formatMan(state.cashMan) + " 연동됨";
        } catch (e) {
          btn.textContent = "연동 실패";
        }
      }
    });

    renderSupplyCalendar();
    renderAll();
    return state;
  }

  global.ValusCheongyakRadar = { mount: mount };

  if (typeof document !== "undefined") {
    var autoMount = function () {
      var el = document.getElementById("valus-cheongyak-radar-mount");
      if (el && !el.getAttribute("data-vcr-mounted")) {
        el.setAttribute("data-vcr-mounted", "1");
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
