/**
 * VALUS LAB 전국 아파트 매물 등록·조회 보드 (0원 · CSP 'self' · 공인중개사법 제18조의2 준수)
 *
 * 특징:
 * 1. 전국 43,973개 단지(search_index.json) 자동완성 연동 -> 매물 등록 시 최근 국토부 실거래가 대비 호가 괴리율(%) 자동 산출
 * 2. 집주인 직거래(owner) vs 개업공인중개사(broker, 법정 4대 필수항목 강제) 엄격 분리
 * 3. 이중 모드:
 *    - window.VALUS_LISTINGS_API_URL 설정 시: Cloudflare Workers + D1 전국 공용 DB와 실시간 연동
 *    - 미설정 시: 브라우저 로컬 체험 모드(localStorage)로 즉시 매물 등록·검색·실거래 비교·거래완료 검증 가능
 */
(function (global) {
  "use strict";

  var LOCAL_KEY = "valus_listings_local_v1";
  var DEAL_LABEL = { sale: "매매", jeonse: "전세", wolse: "월세" };
  var PTYPE_LABEL = { apt: "아파트", silv: "분양·입주권", offi: "오피스텔", rh: "연립·다세대" };
  var searchIndexCache = null;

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
    if (n <= 0) return "-";
    var uk = Math.floor(n / 10000);
    var rem = n % 10000;
    if (uk > 0 && rem > 0) return uk + "억 " + rem.toLocaleString("ko-KR") + "만";
    if (uk > 0) return uk + "억";
    return rem.toLocaleString("ko-KR") + "만";
  }

  function formatDealPrice(item) {
    if (item.deal_type === "wolse") {
      return formatMan(item.price_man) + " / 월 " + Number(item.monthly_man || 0).toLocaleString("ko-KR") + "만";
    }
    return formatMan(item.price_man);
  }

  function sqmToPyeong(sqm) {
    var n = Number(sqm) || 0;
    return n > 0 ? Math.round(n / 3.3058) + "평" : "-";
  }

  function getApiBase() {
    var base = global.VALUS_LISTINGS_API_URL ? String(global.VALUS_LISTINGS_API_URL).trim() : "";
    return base.replace(/\/+$/, "");
  }

  async function loadSearchIndex() {
    if (searchIndexCache) return searchIndexCache;
    try {
      var resp = await fetch("./real_trades_kr/search_index.json");
      if (!resp.ok) return [];
      var d = await resp.json();
      searchIndexCache = Array.isArray(d.items) ? d.items : [];
      return searchIndexCache;
    } catch (e) {
      return [];
    }
  }

  function readLocalListings() {
    try {
      var raw = global.localStorage.getItem(LOCAL_KEY);
      var arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (e) {
      return [];
    }
  }

  function writeLocalListings(arr) {
    try {
      global.localStorage.setItem(LOCAL_KEY, JSON.stringify(arr));
    } catch (e) {
      /* ignore quota */
    }
  }

  async function apiList(params) {
    var base = getApiBase();
    if (base) {
      var qs = new URLSearchParams();
      Object.keys(params || {}).forEach(function (k) {
        if (params[k]) qs.set(k, String(params[k]));
      });
      var resp = await fetch(base + "/api/listings?" + qs.toString());
      var data = await resp.json();
      if (!resp.ok || !data.ok) throw new Error(data.error || "매물 조회 실패");
      return data.items || [];
    }

    var all = readLocalListings().filter(function (x) {
      return x.status !== "hidden";
    });
    if (params.deal_type && params.deal_type !== "ALL") {
      all = all.filter(function (x) { return x.deal_type === params.deal_type; });
    }
    if (params.seller_type && params.seller_type !== "ALL") {
      all = all.filter(function (x) { return x.seller_type === params.seller_type; });
    }
    if (params.q) {
      var q = String(params.q).toLowerCase();
      all = all.filter(function (x) {
        return (x.apt_name + " " + x.dong_name + " " + x.sigungu_name + " " + x.title).toLowerCase().indexOf(q) !== -1;
      });
    }
    if (params.sort === "price_asc") {
      all.sort(function (a, b) { return Number(a.price_man) - Number(b.price_man); });
    } else if (params.sort === "bargain") {
      all.sort(function (a, b) {
        var ga = a.gap_vs_trade_pct == null ? 999 : Number(a.gap_vs_trade_pct);
        var gb = b.gap_vs_trade_pct == null ? 999 : Number(b.gap_vs_trade_pct);
        return ga - gb;
      });
    } else {
      all.sort(function (a, b) { return String(b.created_at).localeCompare(String(a.created_at)); });
    }
    return all;
  }

  async function apiCreate(payload) {
    var base = getApiBase();
    if (base) {
      var resp = await fetch(base + "/api/listings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      var data = await resp.json();
      if (!resp.ok || !data.ok) throw new Error(data.error || "매물 등록 실패");
      return data;
    }

    var nowIso = new Date().toISOString();
    var expIso = new Date(Date.now() + 30 * 86400 * 1000).toISOString();
    var gap =
      payload.deal_type === "sale" && Number(payload.ref_trade_man) > 0
        ? Math.round(((Number(payload.price_man) - Number(payload.ref_trade_man)) / Number(payload.ref_trade_man)) * 1000) / 10
        : null;
    var item = Object.assign({}, payload, {
      id: "vl_local_" + Date.now().toString(36),
      gap_vs_trade_pct: gap,
      status: "active",
      tier: "free",
      report_count: 0,
      created_at: nowIso,
      expires_at: expIso
    });
    var list = readLocalListings();
    list.unshift(item);
    writeLocalListings(list);
    return { ok: true, id: item.id, gap_vs_trade_pct: gap };
  }

  async function apiUpdateStatus(id, nextStatus, pin) {
    var base = getApiBase();
    if (base) {
      var resp = await fetch(base + "/api/listings/" + encodeURIComponent(id) + "/status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus, manage_pin: pin })
      });
      var data = await resp.json();
      if (!resp.ok || !data.ok) throw new Error(data.error || "상태 변경 실패");
      return data;
    }

    var list = readLocalListings();
    var hit = list.find(function (x) { return x.id === id; });
    if (!hit) throw new Error("매물을 찾을 수 없습니다.");
    if (String(hit.manage_pin) !== String(pin)) throw new Error("관리 비밀번호가 일치하지 않습니다.");
    hit.status = nextStatus;
    writeLocalListings(list);
    return { ok: true, id: id, status: nextStatus };
  }

  async function apiReport(id, reason) {
    var base = getApiBase();
    if (base) {
      var resp = await fetch(base + "/api/listings/" + encodeURIComponent(id) + "/report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: reason })
      });
      var data = await resp.json();
      if (!resp.ok || !data.ok) throw new Error(data.error || "신고 접수 실패");
      return data;
    }

    var list = readLocalListings();
    var hit = list.find(function (x) { return x.id === id; });
    if (hit) {
      hit.report_count = Number(hit.report_count || 0) + 1;
      if (hit.report_count >= 3) hit.status = "hidden";
      writeLocalListings(list);
    }
    return { ok: true };
  }

  function gapBadgeHtml(item) {
    if (item.deal_type !== "sale" || item.gap_vs_trade_pct == null) return "";
    var g = Number(item.gap_vs_trade_pct);
    if (g <= -3) return '<span class="vlb-badge vlb-badge--bargain">실거래 대비 ' + g + "% (급매 구간)</span>";
    if (g <= 0) return '<span class="vlb-badge vlb-badge--bargain">실거래 대비 ' + g + "%</span>";
    if (g >= 8) return '<span class="vlb-badge vlb-badge--premium">실거래 대비 +' + g + "%</span>";
    return '<span class="vlb-badge vlb-badge--broker">실거래 대비 +' + g + "%</span>";
  }

  function mount(containerEl) {
    var root = typeof containerEl === "string" ? document.querySelector(containerEl) : containerEl;
    if (!root) return null;

    var state = {
      dealType: "ALL",
      sellerType: "ALL",
      q: "",
      sort: "latest",
      items: [],
      selectedComplex: null,
      deeplinkComplex: null
    };

    var isLiveApi = Boolean(getApiBase());

    root.innerHTML =
      '<section class="vlb-root" aria-label="전국 아파트 매물 등록 및 조회">' +
      '  <header class="vlb-head">' +
      '    <div>' +
      '      <span class="vlb-eyebrow">국토부 43,973개 단지 실거래가 자동 대조 · 허위·미끼매물 판별</span>' +
      '      <h2 class="vlb-title">전국 아파트 매물 등록 · 직거래 / 공인중개사 보드</h2>' +
      '      <p class="vlb-sub">집주인 직거래 또는 개업공인중개사가 매물을 직접 등록하면 최근 국토부 실거래가 대비 호가 차이를 자동으로 보여줍니다.</p>' +
      "    </div>" +
      '    <button type="button" class="vlb-cta-btn" data-vlb-action="open-create">+ 매물 올리기</button>' +
      "  </header>" +
      '  <div class="vlb-mode-banner" data-vlb="deeplink-bar" hidden style="background:#eff6ff;border-color:#bfdbfe;color:#1e3a8a;margin-bottom:10px;"></div>' +
      '  <div class="vlb-mode-banner">' +
      '    <span>' + (isLiveApi ? "실시간 공용 매물 서버(Cloudflare D1) 연결됨" : "현재 브라우저 로컬 체험 모드 — 등록한 매물은 이 기기에 즉시 저장되며, Cloudflare D1 연결 시 전국 공용 게시판으로 전환됩니다.") + "</span>" +
      '    <span class="vlb-num" data-vlb="count-label">등록 매물 0건</span>' +
      "  </div>" +
      '  <div class="vlb-filters">' +
      '    <div class="vlb-seg" role="tablist" aria-label="거래 유형">' +
      ['ALL', 'sale', 'jeonse', 'wolse'].map(function (t) {
        return '<button type="button" class="vlb-seg-btn' + (t === "ALL" ? " is-active" : "") + '" data-vlb-action="filter-deal" data-val="' + t + '">' + (t === "ALL" ? "전체" : DEAL_LABEL[t]) + "</button>";
      }).join("") +
      "    </div>" +
      '    <div class="vlb-filter-right">' +
      '      <select class="vlb-select" data-vlb="seller-filter" aria-label="등록자 구분">' +
      '        <option value="ALL">전체 등록자</option>' +
      '        <option value="owner">집주인 직거래</option>' +
      '        <option value="broker">개업공인중개사</option>' +
      "      </select>" +
      '      <input type="search" class="vlb-input" data-vlb="search-q" placeholder="단지명 · 법정동 · 지역 검색" />' +
      '      <select class="vlb-select" data-vlb="sort-select" aria-label="정렬">' +
      '        <option value="latest">최신 등록순</option>' +
      '        <option value="bargain">실거래 대비 저렴순</option>' +
      '        <option value="price_asc">낮은 가격순</option>' +
      "      </select>" +
      "    </div>" +
      "  </div>" +
      '  <div data-vlb="list-container"></div>' +
      '  <p class="vlb-legal-foot">※ 법적 고지: 본 플랫폼은 거래 당사자 및 개업공인중개사가 매물 정보를 게시하는 공간(정보제공 게시판)이며, VALUS LAB은 부동산 중개행위·계약 당사자 책임을 지지 않습니다. 개업공인중개사는 공인중개사법 제18조의2에 따라 중개사무소 명칭·등록번호·대표자 성명·소재지를 반드시 정확히 기재해야 합니다.</p>' +
      "</section>";

    var sectionEl = root.querySelector(".vlb-root");
    var listContainer = sectionEl.querySelector('[data-vlb="list-container"]');
    var countLabel = sectionEl.querySelector('[data-vlb="count-label"]');

    /* 공용 모달(등록 / 상세) 생성 */
    var modalBackdrop = document.createElement("div");
    modalBackdrop.className = "vlb-backdrop";
    modalBackdrop.setAttribute("hidden", "");
    modalBackdrop.setAttribute("role", "dialog");
    modalBackdrop.setAttribute("aria-modal", "true");
    document.body.appendChild(modalBackdrop);

    function closeModal() {
      modalBackdrop.setAttribute("hidden", "");
      modalBackdrop.innerHTML = "";
      document.body.style.overflow = "";
    }

    modalBackdrop.addEventListener("click", function (ev) {
      if (ev.target === modalBackdrop) closeModal();
    });

    document.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape" && !modalBackdrop.hasAttribute("hidden")) closeModal();
    });

    function renderList() {
      countLabel.textContent = "등록 매물 " + state.items.length.toLocaleString("ko-KR") + "건";
      if (!state.items.length) {
        listContainer.innerHTML =
          '<div class="vlb-empty">' +
          '  <p class="vlb-empty-title">아직 등록된 매물이 없습니다.</p>' +
          '  <p class="vlb-empty-sub">전국 43,973개 아파트·분양권·오피스텔 단지를 검색해 첫 매물을 올려보세요.<br/>등록 즉시 최근 국토부 실거래가 대비 호가 차이(%)가 자동 계산됩니다.</p>' +
          '  <button type="button" class="vlb-cta-btn" data-vlb-action="open-create">+ 첫 매물 등록하기</button>' +
          "</div>";
        return;
      }

      listContainer.innerHTML =
        '<div class="vlb-grid">' +
        state.items.map(function (it) {
          var sellerBadge = it.seller_type === "broker"
            ? '<span class="vlb-badge vlb-badge--broker">공인중개사</span>'
            : '<span class="vlb-badge vlb-badge--owner">집주인 직거래</span>';
          var soldBadge = it.status === "sold" ? '<span class="vlb-badge vlb-badge--sold">거래완료</span>' : "";
          var refTxt = Number(it.ref_trade_man) > 0 ? "최근 실거래 " + formatMan(it.ref_trade_man) : "";
          return (
            '<button type="button" class="vlb-card" data-vlb-action="open-detail" data-id="' + escHtml(it.id) + '">' +
            '  <div class="vlb-card-top">' +
            '    <div class="vlb-badges">' +
            '      <span class="vlb-badge vlb-badge--' + escHtml(it.deal_type) + '">' + escHtml(DEAL_LABEL[it.deal_type] || "매매") + "</span>" +
            sellerBadge + gapBadgeHtml(it) + soldBadge +
            "    </div>" +
            "  </div>" +
            '  <div class="vlb-price-line">' +
            '    <span class="vlb-price">' + escHtml(formatDealPrice(it)) + "</span>" +
            '    <span class="vlb-ref-trade">' + escHtml(refTxt) + "</span>" +
            "  </div>" +
            '  <div class="vlb-apt-title">' + escHtml(it.apt_name) + " · " + escHtml(it.sigungu_name + " " + it.dong_name) + "</div>" +
            '  <div class="vlb-headline">' + escHtml(it.title) + "</div>" +
            '  <div class="vlb-meta-row">' +
            "    <span>전용 " + escHtml(it.area_sqm) + "㎡(" + escHtml(sqmToPyeong(it.area_sqm)) + ")" + (it.floor_info ? " · " + escHtml(it.floor_info) : "") + (it.direction ? " · " + escHtml(it.direction) : "") + "</span>" +
            "    <span>" + escHtml(String(it.created_at || "").slice(0, 10)) + "</span>" +
            "  </div>" +
            "</button>"
          );
        }).join("") +
        "</div>";
    }

    async function reload() {
      try {
        state.items = await apiList({
          deal_type: state.dealType,
          seller_type: state.sellerType,
          q: state.q,
          sort: state.sort
        });
        renderList();
      } catch (err) {
        listContainer.innerHTML = '<div class="vlb-empty"><p class="vlb-empty-title">매물을 불러오지 못했습니다: ' + escHtml(err.message) + "</p></div>";
      }
    }

    function openCreateModal(prefill) {
      state.selectedComplex = prefill ? Object.assign({}, prefill) : null;
      modalBackdrop.innerHTML =
        '<div class="vlb-modal">' +
        '  <div class="vlb-modal-head">' +
        '    <h3 class="vlb-modal-title">매물 올리기 (국토부 43,973개 단지 실거래 자동 대조)</h3>' +
        '    <button type="button" class="vlb-close-btn" data-vlb-m="close" aria-label="닫기">✕</button>' +
        "  </div>" +
        '  <div class="vlb-modal-body">' +
        '    <form data-vlb-form="create" novalidate>' +
        '      <div class="vlb-form-grid">' +
        '        <div class="vlb-field vlb-field--full">' +
        '          <label class="vlb-label">1. 단지 선택 (전국 43,973개 아파트·분양권·오피스텔 자동완성)</label>' +
        '          <input type="search" class="vlb-input" data-vlb-f="apt_search" placeholder="단지명 또는 법정동 입력 (예: 은마, 래미안, 검단, 해운대)" autocomplete="off" />' +
        '          <div class="vlb-apt-suggest" data-vlb-f="apt_suggest" hidden></div>' +
        '          <div class="vlb-gap-box" data-vlb-f="gap_preview" hidden></div>' +
        "        </div>" +
        '        <div class="vlb-field">' +
        '          <label class="vlb-label">등록자 구분 (법적 필수)</label>' +
        '          <select class="vlb-select" name="seller_type" data-vlb-f="seller_type">' +
        '            <option value="owner">집주인 직거래</option>' +
        '            <option value="broker">개업공인중개사</option>' +
        "          </select>" +
        "        </div>" +
        '        <div class="vlb-field">' +
        '          <label class="vlb-label">거래 유형</label>' +
        '          <select class="vlb-select" name="deal_type" data-vlb-f="deal_type">' +
        '            <option value="sale">매매</option>' +
        '            <option value="jeonse">전세</option>' +
        '            <option value="wolse">월세</option>' +
        "          </select>" +
        "        </div>" +
        '        <div class="vlb-field">' +
        '          <label class="vlb-label">매매가 / 보증금 (만원 단위, 예: 85000 = 8억 5천)</label>' +
        '          <input type="number" class="vlb-input" name="price_man" data-vlb-f="price_man" min="100" step="100" placeholder="85000" required />' +
        "        </div>" +
        '        <div class="vlb-field" data-vlb-f="monthly_wrap" hidden>' +
        '          <label class="vlb-label">월세 (만원)</label>' +
        '          <input type="number" class="vlb-input" name="monthly_man" min="0" step="5" placeholder="120" />' +
        "        </div>" +
        '        <div class="vlb-field">' +
        '          <label class="vlb-label">전용면적 (㎡)</label>' +
        '          <input type="number" class="vlb-input" name="area_sqm" min="10" max="400" step="0.01" placeholder="84.95" required />' +
        "        </div>" +
        '        <div class="vlb-field">' +
        '          <label class="vlb-label">층수 (예: 중층 / 12층)</label>' +
        '          <input type="text" class="vlb-input" name="floor_info" maxlength="20" placeholder="중층 / 12층" />' +
        "        </div>" +
        '        <div class="vlb-field">' +
        '          <label class="vlb-label">향 · 입주가능일</label>' +
        '          <input type="text" class="vlb-input" name="direction" maxlength="20" placeholder="남향 · 즉시입주" />' +
        "        </div>" +
        '        <div class="vlb-field">' +
        '          <label class="vlb-label">월 관리비 (만원, 선택)</label>' +
        '          <input type="number" class="vlb-input" name="mgmt_fee_man" min="0" max="300" placeholder="22" />' +
        "        </div>" +
        '        <div class="vlb-field vlb-field--full" data-vlb-f="broker_fields" hidden>' +
        '          <div class="vlb-broker-box">' +
        '            <div class="vlb-field"><label class="vlb-label">중개사무소 명칭 (필수)</label><input type="text" class="vlb-input" name="broker_office_name" placeholder="OO공인중개사사무소" /></div>' +
        '            <div class="vlb-field"><label class="vlb-label">개설등록번호 (필수)</label><input type="text" class="vlb-input" name="broker_reg_no" placeholder="11680-2024-00001" /></div>' +
        '            <div class="vlb-field"><label class="vlb-label">대표 공인중개사 성명 (필수)</label><input type="text" class="vlb-input" name="broker_rep_name" placeholder="홍길동" /></div>' +
        '            <div class="vlb-field"><label class="vlb-label">중개사무소 소재지 (필수)</label><input type="text" class="vlb-input" name="broker_address" placeholder="서울 강남구 대치동 ..." /></div>' +
        "          </div>" +
        "        </div>" +
        '        <div class="vlb-field vlb-field--full">' +
        '          <label class="vlb-label">매물 한줄 소개 (4~80자)</label>' +
        '          <input type="text" class="vlb-input" name="title" maxlength="80" placeholder="예: 남향 로열층 올수리 · 학군 도보 5분 · 입주 협의 가능" required />' +
        "        </div>" +
        '        <div class="vlb-field vlb-field--full">' +
        '          <label class="vlb-label">상세 설명 (수리 내역·주차·채광·입주 조건 등, 주민번호/수익보장 문구 금지)</label>' +
        '          <textarea class="vlb-textarea" name="description" rows="3" maxlength="600" placeholder="매물의 실제 상태를 객관적으로 작성해 주세요."></textarea>' +
        "        </div>" +
        '        <div class="vlb-field">' +
        '          <label class="vlb-label">안심 연락 채널 (오픈채팅 링크·이메일·사무소 번호)</label>' +
        '          <input type="text" class="vlb-input" name="contact_channel" maxlength="120" placeholder="예: 02-000-0000 또는 오픈채팅" required />' +
        "        </div>" +
        '        <div class="vlb-field">' +
        '          <label class="vlb-label">관리 비밀번호 (숫자 4~8자리, 거래완료 처리용)</label>' +
        '          <input type="password" class="vlb-input" name="manage_pin" inputmode="numeric" maxlength="8" placeholder="숫자 4~8자리" required />' +
        "        </div>" +
        '        <div class="vlb-field vlb-field--full" data-vlb-f="owner_agree_wrap">' +
        '          <label class="vlb-check-row"><input type="checkbox" name="owner_legal_agree" /><span>소유자(집주인) 본인 또는 적법한 위임을 받은 직거래 매물임을 확인하며, VALUS LAB이 중개행위에 관여하지 않는 정보제공 게시판임에 동의합니다.</span></label>' +
        "        </div>" +
        "      </div>" +
        '      <div class="vlb-err" data-vlb-f="form_err" hidden></div>' +
        '      <div class="vlb-actions-row">' +
        '        <button type="submit" class="vlb-cta-btn">매물 등록 완료</button>' +
        '        <button type="button" class="vlb-btn-ghost" data-vlb-m="close">취소</button>' +
        "      </div>" +
        "    </form>" +
        "  </div>" +
        "</div>";

      modalBackdrop.removeAttribute("hidden");
      document.body.style.overflow = "hidden";

      var form = modalBackdrop.querySelector('[data-vlb-form="create"]');
      var aptInput = form.querySelector('[data-vlb-f="apt_search"]');
      var suggestBox = form.querySelector('[data-vlb-f="apt_suggest"]');
      var gapBox = form.querySelector('[data-vlb-f="gap_preview"]');
      var sellerSel = form.querySelector('[data-vlb-f="seller_type"]');
      var dealSel = form.querySelector('[data-vlb-f="deal_type"]');
      var priceInput = form.querySelector('[data-vlb-f="price_man"]');
      var monthlyWrap = form.querySelector('[data-vlb-f="monthly_wrap"]');
      var brokerBox = form.querySelector('[data-vlb-f="broker_fields"]');
      var ownerWrap = form.querySelector('[data-vlb-f="owner_agree_wrap"]');
      var errBox = form.querySelector('[data-vlb-f="form_err"]');
      var timer = null;

      function updateGapPreview() {
        var c = state.selectedComplex;
        if (!c) {
          gapBox.setAttribute("hidden", "");
          return;
        }
        var refP = Number(c.ref_trade_man || 0);
        var askP = Number(priceInput.value || 0);
        gapBox.removeAttribute("hidden");
        gapBox.classList.remove("is-bargain");
        if (dealSel.value === "sale" && refP > 0 && askP > 0) {
          var gap = (((askP - refP) / refP) * 100).toFixed(1);
          if (Number(gap) <= 0) gapBox.classList.add("is-bargain");
          gapBox.textContent =
            "선택 단지: " + c.apt_name + " (" + c.sigungu_name + " " + c.dong_name + ") · 최근 국토부 실거래 " +
            formatMan(refP) + " 대비 " + (Number(gap) > 0 ? "+" : "") + gap + "%";
        } else {
          gapBox.textContent =
            "선택 단지: " + c.apt_name + " (" + c.sigungu_name + " " + c.dong_name + ")" +
            (refP > 0 ? " · 최근 국토부 실거래 " + formatMan(refP) : " · 국토부 공식 단지 연동됨");
        }
      }

      if (state.selectedComplex) {
        aptInput.value = state.selectedComplex.apt_name +
          (state.selectedComplex.sigungu_name || state.selectedComplex.dong_name
            ? " (" + [state.selectedComplex.sigungu_name, state.selectedComplex.dong_name].filter(Boolean).join(" ") + ")"
            : "");
        if (Number(state.selectedComplex.ref_trade_man) > 0 && !priceInput.value) {
          priceInput.value = String(Math.round(Number(state.selectedComplex.ref_trade_man)));
        }
        updateGapPreview();
      }

      aptInput.addEventListener("input", function () {
        var q = aptInput.value.trim().toLowerCase();
        clearTimeout(timer);
        if (q.length < 2) {
          suggestBox.setAttribute("hidden", "");
          return;
        }
        timer = setTimeout(async function () {
          var items = await loadSearchIndex();
          var qCompact = q.replace(/\s+/g, "");
          var terms = q.split(/\s+/).filter(Boolean);
          var scored = [];
          for (var i = 0; i < items.length; i++) {
            var r = items[i];
            var nLow = String(r[0] || "").toLowerCase();
            var nComp = nLow.replace(/\s+/g, "");
            var hay = nLow + " " + nComp + " " + String(r[1] || "").toLowerCase() + " " + String(r[3] || "").toLowerCase();
            var ok = (qCompact.length >= 2 && nComp.indexOf(qCompact) !== -1) || terms.every(function (t) { return hay.indexOf(t) !== -1; });
            if (ok) {
              var sc = 200;
              if (nComp === qCompact) sc = 10000;
              else if (nComp.indexOf(qCompact) === 0) sc = 3000;
              else if (nComp.indexOf(qCompact) !== -1) sc = 1000;
              scored.push({ row: r, score: sc, price: Number(r[4] || 0) });
            }
          }
          scored.sort(function (a, b) {
            if (b.score !== a.score) return b.score - a.score;
            return b.price - a.price;
          });
          var hits = scored.slice(0, 25).map(function (x) { return x.row; });
          if (!hits.length) {
            suggestBox.innerHTML = '<div style="padding:10px 12px;font-size:0.8rem;color:#6b7684;">일치하는 단지가 없습니다.</div>';
            suggestBox.removeAttribute("hidden");
            return;
          }
          suggestBox.innerHTML = hits.map(function (r) {
            return (
              '<button type="button" class="vlb-suggest-item" data-pick="1" ' +
              'data-apt="' + escHtml(r[0]) + '" data-dong="' + escHtml(r[1]) + '" ' +
              'data-lawd="' + escHtml(r[2]) + '" data-gu="' + escHtml(r[3]) + '" ' +
              'data-ref="' + escHtml(r[4] || 0) + '" data-pt="' + escHtml(r[5] || "apt") + '">' +
              "<span><strong>" + escHtml(r[0]) + "</strong> · " + escHtml(r[3] + " " + r[1]) + "</span>" +
              '<span class="vlb-num" style="color:#1b64da;font-weight:700;">' + escHtml(Number(r[4]) > 0 ? formatMan(r[4]) : "실거래 연동") + "</span>" +
              "</button>"
            );
          }).join("");
          suggestBox.removeAttribute("hidden");
        }, 120);
      });

      suggestBox.addEventListener("click", function (ev) {
        var btn = ev.target.closest("[data-pick]");
        if (!btn) return;
        state.selectedComplex = {
          apt_name: btn.getAttribute("data-apt"),
          dong_name: btn.getAttribute("data-dong"),
          lawd_cd: btn.getAttribute("data-lawd"),
          sigungu_name: btn.getAttribute("data-gu"),
          ref_trade_man: Number(btn.getAttribute("data-ref") || 0),
          ptype: btn.getAttribute("data-pt") || "apt"
        };
        aptInput.value = state.selectedComplex.apt_name + " (" + state.selectedComplex.sigungu_name + " " + state.selectedComplex.dong_name + ")";
        suggestBox.setAttribute("hidden", "");
        updateGapPreview();
      });

      sellerSel.addEventListener("change", function () {
        var isBroker = sellerSel.value === "broker";
        brokerBox.hidden = !isBroker;
        ownerWrap.hidden = isBroker;
      });
      dealSel.addEventListener("change", function () {
        monthlyWrap.hidden = dealSel.value !== "wolse";
        updateGapPreview();
      });
      priceInput.addEventListener("input", updateGapPreview);

      modalBackdrop.querySelectorAll('[data-vlb-m="close"]').forEach(function (b) {
        b.addEventListener("click", closeModal);
      });

      form.addEventListener("submit", async function (ev) {
        ev.preventDefault();
        errBox.setAttribute("hidden", "");
        if (!state.selectedComplex) {
          errBox.textContent = "상단 자동완성에서 전국 국토부 등록 단지를 먼저 선택해 주세요.";
          errBox.removeAttribute("hidden");
          return;
        }
        var fd = new FormData(form);
        var sellerType = String(fd.get("seller_type") || "owner");
        var payload = {
          lawd_cd: state.selectedComplex.lawd_cd,
          sigungu_name: state.selectedComplex.sigungu_name,
          dong_name: state.selectedComplex.dong_name,
          apt_name: state.selectedComplex.apt_name,
          ptype: state.selectedComplex.ptype,
          ref_trade_man: state.selectedComplex.ref_trade_man,
          seller_type: sellerType,
          deal_type: String(fd.get("deal_type") || "sale"),
          price_man: Number(fd.get("price_man") || 0),
          monthly_man: Number(fd.get("monthly_man") || 0),
          area_sqm: Number(fd.get("area_sqm") || 0),
          floor_info: String(fd.get("floor_info") || "").trim(),
          direction: String(fd.get("direction") || "").trim(),
          mgmt_fee_man: Number(fd.get("mgmt_fee_man") || 0),
          broker_office_name: String(fd.get("broker_office_name") || "").trim(),
          broker_reg_no: String(fd.get("broker_reg_no") || "").trim(),
          broker_rep_name: String(fd.get("broker_rep_name") || "").trim(),
          broker_address: String(fd.get("broker_address") || "").trim(),
          title: String(fd.get("title") || "").trim(),
          description: String(fd.get("description") || "").trim(),
          contact_channel: String(fd.get("contact_channel") || "").trim(),
          manage_pin: String(fd.get("manage_pin") || "").trim(),
          owner_legal_agree: Boolean(fd.get("owner_legal_agree"))
        };

        if (payload.price_man <= 0) { errBox.textContent = "매매가/보증금(만원)을 입력해 주세요."; errBox.removeAttribute("hidden"); return; }
        if (payload.deal_type === "wolse" && payload.monthly_man <= 0) { errBox.textContent = "월세(만원)를 입력해 주세요."; errBox.removeAttribute("hidden"); return; }
        if (payload.area_sqm <= 5) { errBox.textContent = "전용면적(㎡)을 정확히 입력해 주세요."; errBox.removeAttribute("hidden"); return; }
        if (sellerType === "broker" && (!payload.broker_office_name || !payload.broker_reg_no || !payload.broker_rep_name || !payload.broker_address)) {
          errBox.textContent = "공인중개사법 제18조의2 필수 4종(사무소명·등록번호·대표자·소재지)을 모두 입력해 주세요.";
          errBox.removeAttribute("hidden");
          return;
        }
        if (sellerType === "owner" && !payload.owner_legal_agree) {
          errBox.textContent = "집주인 직거래 본인 확인 및 중개 미관여 고지에 동의해 주세요.";
          errBox.removeAttribute("hidden");
          return;
        }
        if (payload.title.length < 4) { errBox.textContent = "매물 한줄 소개를 4자 이상 입력해 주세요."; errBox.removeAttribute("hidden"); return; }
        if (payload.contact_channel.length < 4) { errBox.textContent = "안심 연락 채널을 입력해 주세요."; errBox.removeAttribute("hidden"); return; }
        if (!/^\d{4,8}$/.test(payload.manage_pin)) { errBox.textContent = "관리 비밀번호는 숫자 4~8자리로 입력해 주세요."; errBox.removeAttribute("hidden"); return; }

        try {
          await apiCreate(payload);
          closeModal();
          await reload();
        } catch (err) {
          errBox.textContent = err.message || "등록 중 오류가 발생했습니다.";
          errBox.removeAttribute("hidden");
        }
      });
    }

    function openDetailModal(item) {
      var brokerBlock = item.seller_type === "broker"
        ? '<div class="vlb-spec-cell" style="grid-column:1/-1;"><div class="vlb-spec-k">개업공인중개사 법정 표시사항 (공인중개사법 제18조의2)</div><div class="vlb-spec-v">' +
          escHtml(item.broker_office_name) + " · 대표 " + escHtml(item.broker_rep_name) + " · 등록번호 " + escHtml(item.broker_reg_no) + "<br/>" + escHtml(item.broker_address) + "</div></div>"
        : '<div class="vlb-spec-cell" style="grid-column:1/-1;"><div class="vlb-spec-k">등록자 유형</div><div class="vlb-spec-v">집주인 직거래 매물 (플랫폼 중개 미관여 · 등기부등본 직접 확인 필수)</div></div>';

      var mapBackBtn = item.lawd_cd
        ? '<a class="vlb-btn-ghost" href="./index.html?mapLawd=' + encodeURIComponent(item.lawd_cd) + "&mapApt=" + encodeURIComponent(item.apt_name || "") + "&mapDong=" + encodeURIComponent(item.dong_name || "") + '" style="text-decoration:none;display:inline-flex;align-items:center;">🗺️ 지도에서 보기</a>'
        : "";
      var realTradeBtn = (global.ValusNationwideExplorer && typeof global.ValusNationwideExplorer.openComplex === "function")
        ? '<button type="button" class="vlb-btn-ghost" data-vlb-d="open-trades">이 단지 실거래 추이 보기</button>'
        : '<a class="vlb-btn-ghost" href="./nationwide-trades.html' + (item.lawd_cd ? ('?lawd=' + encodeURIComponent(item.lawd_cd) + '&apt=' + encodeURIComponent(item.apt_name || '') + '&dong=' + encodeURIComponent(item.dong_name || '')) : '') + '" style="text-decoration:none;display:inline-flex;align-items:center;">이 단지 실거래 보기</a>';

      modalBackdrop.innerHTML =
        '<div class="vlb-modal">' +
        '  <div class="vlb-modal-head">' +
        '    <h3 class="vlb-modal-title">' + escHtml(item.apt_name) + " (" + escHtml(item.sigungu_name + " " + item.dong_name) + ")</h3>" +
        '    <button type="button" class="vlb-close-btn" data-vlb-m="close" aria-label="닫기">✕</button>' +
        "  </div>" +
        '  <div class="vlb-modal-body">' +
        '    <div class="vlb-badges">' +
        '      <span class="vlb-badge vlb-badge--' + escHtml(item.deal_type) + '">' + escHtml(DEAL_LABEL[item.deal_type]) + "</span>" +
        '      <span class="vlb-badge vlb-badge--broker">' + escHtml(PTYPE_LABEL[item.ptype] || "아파트") + "</span>" +
        gapBadgeHtml(item) +
        "    </div>" +
        '    <div class="vlb-price" style="font-size:1.35rem;margin-top:10px;">' + escHtml(formatDealPrice(item)) + "</div>" +
        '    <p style="margin:6px 0 0;font-weight:700;font-size:0.95rem;">' + escHtml(item.title) + "</p>" +
        '    <p style="margin:8px 0 0;font-size:0.84rem;color:#4e5968;line-height:1.6;white-space:pre-line;">' + escHtml(item.description || "추가 설명 없음") + "</p>" +
        '    <div class="vlb-spec-grid">' +
        '      <div class="vlb-spec-cell"><div class="vlb-spec-k">전용면적</div><div class="vlb-spec-v">' + escHtml(item.area_sqm) + "㎡ (" + escHtml(sqmToPyeong(item.area_sqm)) + ")</div></div>" +
        '      <div class="vlb-spec-cell"><div class="vlb-spec-k">최근 국토부 실거래가</div><div class="vlb-spec-v">' + escHtml(Number(item.ref_trade_man) > 0 ? formatMan(item.ref_trade_man) : "-") + "</div></div>" +
        '      <div class="vlb-spec-cell"><div class="vlb-spec-k">층수 · 향/입주</div><div class="vlb-spec-v">' + escHtml([item.floor_info, item.direction].filter(Boolean).join(" · ") || "-") + "</div></div>" +
        '      <div class="vlb-spec-cell"><div class="vlb-spec-k">안심 연락 채널</div><div class="vlb-spec-v">' + escHtml(item.contact_channel) + "</div></div>" +
        brokerBlock +
        "    </div>" +
        '    <div class="vlb-actions-row">' +
        mapBackBtn +
        realTradeBtn +
        '      <button type="button" class="vlb-btn-ghost" data-vlb-d="mark-sold">등록자 거래완료 처리</button>' +
        '      <button type="button" class="vlb-btn-danger" data-vlb-d="report">허위·거래완료 신고</button>' +
        "    </div>" +
        '    <div class="vlb-err" data-vlb-d="msg" hidden></div>' +
        "  </div>" +
        "</div>";

      modalBackdrop.removeAttribute("hidden");
      document.body.style.overflow = "hidden";

      var msgEl = modalBackdrop.querySelector('[data-vlb-d="msg"]');
      modalBackdrop.querySelector('[data-vlb-m="close"]').addEventListener("click", closeModal);

      var tradeBtn = modalBackdrop.querySelector('[data-vlb-d="open-trades"]');
      if (tradeBtn) {
        tradeBtn.addEventListener("click", function () {
          closeModal();
          global.ValusNationwideExplorer.openComplex(item.lawd_cd, item.apt_name, item.dong_name);
        });
      }

      modalBackdrop.querySelector('[data-vlb-d="mark-sold"]').addEventListener("click", async function () {
        var pin = global.prompt("매물 등록 시 설정한 관리 비밀번호(숫자 4~8자리)를 입력하세요.");
        if (!pin) return;
        try {
          await apiUpdateStatus(item.id, "sold", pin);
          closeModal();
          await reload();
        } catch (err) {
          msgEl.textContent = err.message;
          msgEl.removeAttribute("hidden");
        }
      });

      modalBackdrop.querySelector('[data-vlb-d="report"]').addEventListener("click", async function () {
        try {
          await apiReport(item.id, "already_sold");
          msgEl.style.background = "#e8f8ee";
          msgEl.style.color = "#028a3f";
          msgEl.textContent = "신고가 접수되었습니다. 누적 신고 시 자동으로 숨김 처리됩니다.";
          msgEl.removeAttribute("hidden");
          await reload();
        } catch (err) {
          msgEl.textContent = err.message;
          msgEl.removeAttribute("hidden");
        }
      });
    }

    sectionEl.addEventListener("click", function (ev) {
      var btn = ev.target.closest("[data-vlb-action]");
      if (!btn) return;
      var act = btn.getAttribute("data-vlb-action");
      if (act === "open-create") {
        openCreateModal(state.deeplinkComplex || null);
      } else if (act === "clear-deeplink") {
        state.deeplinkComplex = null;
        state.q = "";
        var sq = sectionEl.querySelector('[data-vlb="search-q"]');
        if (sq) sq.value = "";
        var dlBar = sectionEl.querySelector('[data-vlb="deeplink-bar"]');
        if (dlBar) dlBar.setAttribute("hidden", "");
        reload();
      } else if (act === "filter-deal") {
        state.dealType = btn.getAttribute("data-val") || "ALL";
        sectionEl.querySelectorAll('[data-vlb-action="filter-deal"]').forEach(function (b) {
          b.classList.toggle("is-active", b.getAttribute("data-val") === state.dealType);
        });
        reload();
      } else if (act === "open-detail") {
        var id = btn.getAttribute("data-id");
        var hit = state.items.find(function (x) { return x.id === id; });
        if (hit) openDetailModal(hit);
      }
    });

    sectionEl.querySelector('[data-vlb="seller-filter"]').addEventListener("change", function (ev) {
      state.sellerType = ev.target.value || "ALL";
      reload();
    });
    sectionEl.querySelector('[data-vlb="sort-select"]').addEventListener("change", function (ev) {
      state.sort = ev.target.value || "latest";
      reload();
    });
    var qTimer = null;
    sectionEl.querySelector('[data-vlb="search-q"]').addEventListener("input", function (ev) {
      var v = ev.target.value || "";
      clearTimeout(qTimer);
      qTimer = setTimeout(function () {
        state.q = v.trim();
        reload();
      }, 150);
    });

    // URL 딥링크(?apt=&dong=&region=&price=) 지도 v6 -> 매물 보드 자동 프리필 연동
    (async function applyQueryDeeplink() {
      try {
        var sp = new URLSearchParams(global.location.search || "");
        var qApt = (sp.get("apt") || "").trim();
        var qDong = (sp.get("dong") || "").trim();
        var qReg = (sp.get("region") || "").trim();
        var qPrice = Number(sp.get("price") || 0) || 0;
        if (!qApt) {
          reload();
          return;
        }
        state.q = qApt;
        var sqEl = sectionEl.querySelector('[data-vlb="search-q"]');
        if (sqEl) sqEl.value = qApt;
        var resolved = {
          apt_name: qApt,
          dong_name: qDong,
          sigungu_name: qReg,
          lawd_cd: "",
          ref_trade_man: qPrice,
          ptype: "apt"
        };
        var items = await loadSearchIndex();
        var targetNorm = qApt.toLowerCase().replace(/\s+/g, "");
        var hit = items.find(function (r) {
          return String(r[0] || "").toLowerCase().replace(/\s+/g, "") === targetNorm && (!qDong || String(r[1] || "").indexOf(qDong) !== -1);
        }) || items.find(function (r) {
          return String(r[0] || "").toLowerCase().replace(/\s+/g, "") === targetNorm;
        });
        if (hit) {
          resolved.apt_name = hit[0] || qApt;
          resolved.dong_name = hit[1] || qDong;
          resolved.lawd_cd = String(hit[2] || "");
          resolved.sigungu_name = hit[3] || qReg;
          resolved.ref_trade_man = Number(hit[4] || qPrice || 0);
          resolved.ptype = hit[5] || "apt";
        }
        state.deeplinkComplex = resolved;
        var dlBar = sectionEl.querySelector('[data-vlb="deeplink-bar"]');
        if (dlBar) {
          var mapHref = resolved.lawd_cd
            ? "./index.html?mapLawd=" + encodeURIComponent(resolved.lawd_cd) + "&mapApt=" + encodeURIComponent(resolved.apt_name) + "&mapDong=" + encodeURIComponent(resolved.dong_name || "")
            : "./index.html";
          dlBar.innerHTML =
            '<span>📍 <strong>' + escHtml(resolved.apt_name) + '</strong> (' + escHtml([resolved.sigungu_name, resolved.dong_name].filter(Boolean).join(" ")) +
            (resolved.ref_trade_man > 0 ? (" · 최근 실거래 " + escHtml(formatMan(resolved.ref_trade_man))) : "") + ") 기준으로 연결되었습니다.</span>" +
            '<span style="display:inline-flex;gap:6px;flex-wrap:wrap;align-items:center;">' +
              '<button type="button" class="vlb-cta-btn" style="padding:6px 12px;font-size:0.78rem;" data-vlb-action="open-create">+ 이 단지 매물 바로 올리기</button>' +
              '<a class="vlb-btn-ghost" style="text-decoration:none;padding:6px 10px;font-size:0.78rem;" href="' + mapHref + '">🗺️ 지도 보기</a>' +
              '<button type="button" class="vlb-btn-ghost" style="padding:6px 10px;font-size:0.78rem;" data-vlb-action="clear-deeplink">전체 보기</button>' +
            "</span>";
          dlBar.removeAttribute("hidden");
        }
        reload();
      } catch (e) {
        reload();
      }
    })();
    return { reload: reload, openCreateModal: openCreateModal };
  }

  global.ValusListingsBoard = { mount: mount };

  if (typeof document !== "undefined") {
    var autoMount = function () {
      var el = document.getElementById("valus-listings-board-mount");
      if (el && !el.getAttribute("data-vlb-mounted")) {
        el.setAttribute("data-vlb-mounted", "1");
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
