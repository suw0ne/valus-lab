/**
 * Valus Lab — 청약 가점 10초 정밀 계산기 & 5대 권역 커트라인 합격 진단기
 *
 * - 완전 격리 전역 API: window.ValusCheongyakScore.mount(containerEl, options)
 * - 주택공급에 관한 규칙 공식 84점 배점표 + 배우자 통장 합산(최대 +3점, 총 17점 상한) 반영
 * - 서버 호출·외부 라이브러리 0개 (100% 브라우저 로컬 계산 및 localStorage 저장)
 */
(function (global) {
  "use strict";

  var STORAGE_KEY = "valus_vcs_state_v1";

  /** 무주택 기간 공식 배점표 (0~32점, 16단계) */
  var NO_HOUSE_OPTIONS = [
    { years: 0, label: "유주택 또는 만 30세 미만 미혼 (0점)", pts: 0 },
    { years: 0.5, label: "1년 미만 (2점)", pts: 2 },
    { years: 1, label: "1년 이상 ~ 2년 미만 (4점)", pts: 4 },
    { years: 2, label: "2년 이상 ~ 3년 미만 (6점)", pts: 6 },
    { years: 3, label: "3년 이상 ~ 4년 미만 (8점)", pts: 8 },
    { years: 4, label: "4년 이상 ~ 5년 미만 (10점)", pts: 10 },
    { years: 5, label: "5년 이상 ~ 6년 미만 (12점)", pts: 12 },
    { years: 6, label: "6년 이상 ~ 7년 미만 (14점)", pts: 14 },
    { years: 7, label: "7년 이상 ~ 8년 미만 (16점)", pts: 16 },
    { years: 8, label: "8년 이상 ~ 9년 미만 (18점)", pts: 18 },
    { years: 9, label: "9년 이상 ~ 10년 미만 (20점)", pts: 20 },
    { years: 10, label: "10년 이상 ~ 11년 미만 (22점)", pts: 22 },
    { years: 11, label: "11년 이상 ~ 12년 미만 (24점)", pts: 24 },
    { years: 12, label: "12년 이상 ~ 13년 미만 (26점)", pts: 26 },
    { years: 13, label: "13년 이상 ~ 14년 미만 (28점)", pts: 28 },
    { years: 14, label: "14년 이상 ~ 15년 미만 (30점)", pts: 30 },
    { years: 15, label: "15년 이상 (32점 만점)", pts: 32 }
  ];

  /** 청약통장 가입기간 공식 배점표 (1~17점, 17단계) */
  var ACCOUNT_OPTIONS = [
    { years: 0.2, label: "6개월 미만 (1점)", pts: 1 },
    { years: 0.5, label: "6개월 이상 ~ 1년 미만 (2점)", pts: 2 },
    { years: 1, label: "1년 이상 ~ 2년 미만 (3점)", pts: 3 },
    { years: 2, label: "2년 이상 ~ 3년 미만 (4점)", pts: 4 },
    { years: 3, label: "3년 이상 ~ 4년 미만 (5점)", pts: 5 },
    { years: 4, label: "4년 이상 ~ 5년 미만 (6점)", pts: 6 },
    { years: 5, label: "5년 이상 ~ 6년 미만 (7점)", pts: 7 },
    { years: 6, label: "6년 이상 ~ 7년 미만 (8점)", pts: 8 },
    { years: 7, label: "7년 이상 ~ 8년 미만 (9점)", pts: 9 },
    { years: 8, label: "8년 이상 ~ 9년 미만 (10점)", pts: 10 },
    { years: 9, label: "9년 이상 ~ 10년 미만 (11점)", pts: 11 },
    { years: 10, label: "10년 이상 ~ 11년 미만 (12점)", pts: 12 },
    { years: 11, label: "11년 이상 ~ 12년 미만 (13점)", pts: 13 },
    { years: 12, label: "12년 이상 ~ 13년 미만 (14점)", pts: 14 },
    { years: 13, label: "13년 이상 ~ 14년 미만 (15점)", pts: 15 },
    { years: 14, label: "14년 이상 ~ 15년 미만 (16점)", pts: 16 },
    { years: 15, label: "15년 이상 (17점 만점)", pts: 17 }
  ];

  /** 배우자 청약통장 합산 가점 (개편 규정: 배우자 기간 50% 인정, 최대 +3점, 합계 17점 상한) */
  var SPOUSE_OPTIONS = [
    { pts: 0, label: "해당 없음 / 미혼 (0점)" },
    { pts: 1, label: "배우자 1년 미만 (+1점)" },
    { pts: 2, label: "배우자 1년 이상 ~ 2년 미만 (+2점)" },
    { pts: 3, label: "배우자 2년 이상 (+3점 최대)" }
  ];

  /** 5대 인기 권역 참고 커트라인 (최근 분양가상한제·수도권 일반공급 참고 범위) */
  var CUTLINES = [
    { id: "gangnam", name: "강남3구 · 용산 핵심 분상제", min: 70, safe: 75, note: "참고 당첨선 70~76점 (4인 가족 장기무주택 중심)" },
    { id: "mayongseong", name: "마용성 · 한강벨트 주요지", min: 64, safe: 69, note: "참고 당첨선 64~69점 (전용 84㎡ 기준)" },
    { id: "seoul_core", name: "서울 비강남 · 과천 · 분당 · 판교", min: 58, safe: 64, note: "참고 당첨선 58~64점 (입지·평형별 편차 존재)" },
    { id: "metro_gtx", name: "수도권 GTX · 주요 신도시", min: 48, safe: 56, note: "참고 당첨선 48~57점 (추첨제 병행 공략 유리)" },
    { id: "local_major", name: "지방 광역시 핵심 · 중소형 추첨권", min: 40, safe: 48, note: "참고 당첨선 40~48점 (비규제 60% 추첨제 비중 활용)" }
  ];

  /** 빠른 프로필 프리셋 3종 */
  var PRESETS = [
    {
      id: "solo_2030",
      label: "2030 1인 미혼 (추첨·생애최초)",
      noHouseIdx: 3, // 2~3년 (6점)
      dependents: 0, // 5점
      accountIdx: 7, // 6~7년 (8점)
      spousePts: 0,
      special: { first: true, newly: false, newborn: false, multi: false }
    },
    {
      id: "newly_30s",
      label: "30대 신혼 1자녀 (수도권 도전)",
      noHouseIdx: 7, // 6~7년 (14점)
      dependents: 2, // 배우자+자녀1 (15점)
      accountIdx: 10, // 9~10년 (11점)
      spousePts: 2,
      special: { first: false, newly: true, newborn: true, multi: false }
    },
    {
      id: "family_40s",
      label: "40대 4인가족 장기무주택 (서울 핵심)",
      noHouseIdx: 15, // 14~15년 (30점)
      dependents: 3, // 배우자+자녀2 (20점)
      accountIdx: 15, // 14~15년 (16점)
      spousePts: 3,
      special: { first: false, newly: false, newborn: false, multi: true }
    }
  ];

  function loadState() {
    var d = PRESETS[1];
    var defaults = {
      noHouseIdx: d.noHouseIdx,
      dependents: d.dependents,
      accountIdx: d.accountIdx,
      spousePts: d.spousePts,
      special: Object.assign({}, d.special)
    };
    try {
      var raw = global.localStorage && global.localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaults;
      var p = JSON.parse(raw);
      if (!p || typeof p !== "object") return defaults;
      return {
        noHouseIdx: clampInt(p.noHouseIdx, 0, NO_HOUSE_OPTIONS.length - 1, defaults.noHouseIdx),
        dependents: clampInt(p.dependents, 0, 6, defaults.dependents),
        accountIdx: clampInt(p.accountIdx, 0, ACCOUNT_OPTIONS.length - 1, defaults.accountIdx),
        spousePts: clampInt(p.spousePts, 0, 3, defaults.spousePts),
        special: {
          first: Boolean(p.special && p.special.first),
          newly: Boolean(p.special && p.special.newly),
          newborn: Boolean(p.special && p.special.newborn),
          multi: Boolean(p.special && p.special.multi)
        }
      };
    } catch (e) {
      return defaults;
    }
  }

  function saveState(state) {
    try {
      if (global.localStorage) {
        global.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      }
    } catch (e) {}
  }

  function clampInt(v, min, max, fallback) {
    var n = Number(v);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, Math.round(n)));
  }

  /** 핵심 84점 청약 가점 & 미래 성장·권역 합격권 계산 */
  function evaluateScore(state) {
    var nhPts = NO_HOUSE_OPTIONS[state.noHouseIdx].pts;
    var famPts = (state.dependents + 1) * 5; // 0명=5 ~ 6명+=35
    var selfAccPts = ACCOUNT_OPTIONS[state.accountIdx].pts;
    var accTotalPts = Math.min(17, selfAccPts + state.spousePts);
    var total = nhPts + famPts + accTotalPts;

    // 3년 후 · 5년 후 예상 점수 (유주택 0점이 아닌 무주택자 기준 매년 무주택 +2, 통장 +1, 상한 캡)
    function projectYears(addY) {
      var futureNh = state.noHouseIdx === 0 ? 0 : Math.min(32, nhPts + addY * 2);
      var futureAcc = Math.min(17, accTotalPts + addY);
      return futureNh + famPts + futureAcc;
    }

    var score3y = projectYears(3);
    var score5y = projectYears(5);

    var gradeClass = "is-low";
    var gradeLabel = "추첨제 · 특별공급 전략권";
    var summary = "일반 가점제 단독 경쟁보다 비규제 중소형 추첨제(60%) 및 해당 특별공급 병행이 유리한 구간입니다.";
    if (total >= 65) {
      gradeClass = "is-high";
      gradeLabel = "서울 핵심 · 수도권 상위권";
      summary = "서울 주요 입지와 수도권 핵심 분양가상한제 단지 일반공급 가점제에서 경쟁력이 높은 점수대입니다.";
    } else if (total >= 50) {
      gradeClass = "is-mid";
      gradeLabel = "수도권 신도시 · 비강남 도전권";
      summary = "수도권 GTX·신도시 및 서울 외곽 가점제 도전이 가능하며, 평형별 추첨제 물량을 함께 노릴 수 있습니다.";
    }

    var regions = CUTLINES.map(function (c) {
      var status = "alt";
      var badge = "추첨·특공 공략";
      if (total >= c.safe) {
        status = "safe";
        badge = "유력 구간 (+" + (total - c.safe) + "점)";
      } else if (total >= c.min) {
        status = "try";
        badge = "도전권";
      } else {
        badge = "-" + (c.min - total) + "점 (추첨·특공)";
      }
      return {
        id: c.id,
        name: c.name,
        note: c.note,
        status: status,
        badge: badge
      };
    });

    // 특별공급 팁 조합
    var spNotes = [];
    if (state.special.newborn) spNotes.push("신생아 우선·특별공급(민영·공공 최우선 배정, 소득·자산 요건 확인)");
    if (state.special.newly) spNotes.push("신혼부부 특별공급(혼인 7년 이내, 맞벌이 소득 완화 구간 확인)");
    if (state.special.first) spNotes.push("생애최초 특별공급(1인 가구 포함, 추첨제 물량 활용)");
    if (state.special.multi) spNotes.push("다자녀 특별공급(미성년 2자녀 이상 완화로 경쟁률 분산 구간)");

    var spTip = spNotes.length > 0
      ? "선택하신 자격 기준 활용 가능 트랙: " + spNotes.join(" · ") + ". (민영주택 비규제지역 전용 85㎡ 이하 추첨제 60% 병행 접수 가능)"
      : "특별공급 자격이 없더라도 비규제지역 민영주택은 전용 60㎡ 이하 60%·60~85㎡ 이하 30%·85㎡ 초과 100%가 추첨제로 배정됩니다.";

    return {
      nhPts: nhPts,
      famPts: famPts,
      selfAccPts: selfAccPts,
      accTotalPts: accTotalPts,
      total: total,
      score3y: score3y,
      score5y: score5y,
      gradeClass: gradeClass,
      gradeLabel: gradeLabel,
      summary: summary,
      regions: regions,
      spTip: spTip
    };
  }

  function buildCopyText(state, res) {
    var topHit = res.regions.filter(function (r) { return r.status !== "alt"; }).map(function (r) { return r.name + "(" + r.badge + ")"; });
    return [
      "[Valus Lab 청약 가점 10초 진단 결과]",
      "- 총점: " + res.total + "점 / 84점 (" + res.gradeLabel + ")",
      "- 세부: 무주택 " + res.nhPts + "점 / 부양가족 " + res.famPts + "점(" + state.dependents + "명) / 청약통장 " + res.accTotalPts + "점(배우자 합산 포함)",
      "- 예상 성장: 3년 뒤 " + res.score3y + "점 · 5년 뒤 " + res.score5y + "점",
      "- 가점 도전 가능 권역: " + (topHit.length ? topHit.join(", ") : "추첨제·특별공급 중심 전략 권장"),
      "※ 주택공급에 관한 규칙 일반 기준 참고용 추정치이며, 실제 청약홈 가점 산정 결과와 다를 수 있습니다."
    ].join("\n");
  }

  function copyText(text, onDone) {
    if (global.navigator && global.navigator.clipboard && global.navigator.clipboard.writeText) {
      global.navigator.clipboard.writeText(text).then(
        function () { onDone(true); },
        function () { fallbackCopy(text, onDone); }
      );
    } else {
      fallbackCopy(text, onDone);
    }
  }

  function fallbackCopy(text, onDone) {
    try {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand("copy");
      document.body.removeChild(ta);
      onDone(Boolean(ok));
    } catch (e) {
      onDone(false);
    }
  }

  function escapeHtml(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function mount(containerEl, options) {
    if (!containerEl) return null;
    var opts = options || {};
    var state = loadState();

    containerEl.innerHTML = "";
    var root = document.createElement("section");
    root.className = "vcys-root";
    root.setAttribute("aria-label", "청약 가점 10초 정밀 계산기 및 권역 커트라인 진단기");
    containerEl.appendChild(root);

    function renderSkeleton() {
      var presetHtml = PRESETS.map(function (p) {
        return '<button type="button" class="vcys-preset-btn" data-vcys-preset="' + p.id + '" aria-pressed="false">' + escapeHtml(p.label) + "</button>";
      }).join("");

      var nhOpts = NO_HOUSE_OPTIONS.map(function (o, idx) {
        return '<option value="' + idx + '">' + escapeHtml(o.label) + "</option>";
      }).join("");

      var accOpts = ACCOUNT_OPTIONS.map(function (o, idx) {
        return '<option value="' + idx + '">' + escapeHtml(o.label) + "</option>";
      }).join("");

      var spOpts = SPOUSE_OPTIONS.map(function (o) {
        return '<option value="' + o.pts + '">' + escapeHtml(o.label) + "</option>";
      }).join("");

      var famBtns = [0, 1, 2, 3, 4, 5, 6].map(function (n) {
        var lbl = n === 6 ? "6+" : String(n) + "명";
        return '<button type="button" class="vcys-fam-btn vjg-num" data-vcys-fam="' + n + '" aria-pressed="false">' + lbl + "</button>";
      }).join("");

      root.innerHTML =
        '<header class="vcys-header">' +
          "<div>" +
            '<span class="vcys-kicker">84점 공식 배점 · 배우자 통장 합산 반영</span>' +
            '<h2 class="vcys-title">청약 가점 10초 정밀 계산기 &amp; 권역 커트라인 진단</h2>' +
            '<p class="vcys-subtitle">무주택·부양가족·청약통장 점수와 서울·수도권 5대 권역 참고 합격선, 5년 성장 로드맵을 한 번에 진단하세요.</p>' +
          "</div>" +
          '<button type="button" class="vcys-copy-btn" data-vcys-copy>진단 결과 복사</button>' +
        "</header>" +

        '<div class="vcys-presets" aria-label="빠른 프로필 예시">' + presetHtml + "</div>" +

        '<div class="vcys-grid">' +
          '<div class="vcys-form">' +
            '<div class="vcys-field">' +
              '<div class="vcys-field-top">' +
                '<label class="vcys-label" for="vcys-nh-sel">1. 무주택 기간 (최대 32점)</label>' +
                '<span class="vcys-pt-tag vcys-num" data-vcys-pt-nh>0점</span>' +
              "</div>" +
              '<select id="vcys-nh-sel" class="vcys-select" data-vcys-select="noHouseIdx">' + nhOpts + "</select>" +
              '<div class="vcys-hint">만 30세 도달일(또는 그 이전 혼인신고일)부터 무주택 기간을 기산합니다.</div>' +
            "</div>" +

            '<div class="vcys-field">' +
              '<div class="vcys-field-top">' +
                '<span class="vcys-label">2. 부양가족 수 (본인 제외 · 최대 35점)</span>' +
                '<span class="vcys-pt-tag vcys-num" data-vcys-pt-fam>5점</span>' +
              "</div>" +
              '<div class="vcys-fam-grid" role="group" aria-label="부양가족 수 선택">' + famBtns + "</div>" +
              '<div class="vcys-hint">배우자 + 동일 주민등록표 직계존속(3년 이상 부양)·미혼 직계비속 기준입니다.</div>' +
            "</div>" +

            '<div class="vcys-field">' +
              '<div class="vcys-field-top">' +
                '<label class="vcys-label" for="vcys-acc-sel">3. 본인 청약통장 가입기간 (최대 17점)</label>' +
                '<span class="vcys-pt-tag vcys-num" data-vcys-pt-acc>1점</span>' +
              "</div>" +
              '<select id="vcys-acc-sel" class="vcys-select" data-vcys-select="accountIdx">' + accOpts + "</select>" +
            "</div>" +

            '<div class="vcys-field">' +
              '<div class="vcys-field-top">' +
                '<label class="vcys-label" for="vcys-sp-sel">4. 배우자 통장 합산 가점 (최대 +3점)</label>' +
                '<span class="vcys-pt-tag vcys-num" data-vcys-pt-sp>+0점</span>' +
              "</div>" +
              '<select id="vcys-sp-sel" class="vcys-select" data-vcys-select="spousePts">' + spOpts + "</select>" +
              '<div class="vcys-hint">본인과 배우자 합산 통장 점수는 최대 17점까지만 인정됩니다.</div>' +
            "</div>" +

            '<div class="vcys-sp-box">' +
              '<span class="vcys-label">해당하는 특별공급 자격 (중복 선택)</span>' +
              '<div class="vcys-sp-chips">' +
                '<button type="button" class="vcys-sp-chip" data-vcys-sp="first" aria-pressed="false">생애최초</button>' +
                '<button type="button" class="vcys-sp-chip" data-vcys-sp="newly" aria-pressed="false">신혼부부(7년)</button>' +
                '<button type="button" class="vcys-sp-chip" data-vcys-sp="newborn" aria-pressed="false">신생아(2년)</button>' +
                '<button type="button" class="vcys-sp-chip" data-vcys-sp="multi" aria-pressed="false">다자녀(2명+)</button>' +
              "</div>" +
            "</div>" +
          "</div>" +

          '<div class="vcys-result" aria-live="polite">' +
            '<div class="vcys-score-hero">' +
              '<svg class="vcys-ring-svg" viewBox="0 0 100 100" role="img" aria-label="청약 가점 84점 만점 게이지">' +
                '<circle cx="50" cy="50" r="41" fill="none" stroke="#e5e8eb" stroke-width="10" />' +
                '<circle class="vcys-ring-fg" data-vcys-ring cx="50" cy="50" r="41" fill="none" stroke="#3182f6" stroke-width="10" stroke-linecap="round" stroke-dasharray="257.61" stroke-dashoffset="120" transform="rotate(-90 50 50)" />' +
                '<text x="50" y="51" text-anchor="middle" font-size="24" font-weight="800" fill="#191f28" class="vcys-num" data-vcys-total>0</text>' +
                '<text x="50" y="67" text-anchor="middle" font-size="11" font-weight="700" fill="#6b7684">/ 84점</text>' +
              "</svg>" +
              '<div class="vcys-hero-meta">' +
                '<span class="vcys-grade-pill is-mid" data-vcys-grade></span>' +
                '<p class="vcys-hero-desc" data-vcys-summary></p>' +
              "</div>" +
            "</div>" +

            '<div class="vcys-breakdown">' +
              '<div class="vcys-stack-bar" role="img" aria-label="무주택 부양가족 통장 점수 비중">' +
                '<div class="vcys-bar-seg vcys-seg-nohouse" data-vcys-bar="nh" style="width:33%"></div>' +
                '<div class="vcys-bar-seg vcys-seg-family" data-vcys-bar="fam" style="width:33%"></div>' +
                '<div class="vcys-bar-seg vcys-seg-account" data-vcys-bar="acc" style="width:34%"></div>' +
              "</div>" +
              '<div class="vcys-legend vcys-num">' +
                '<span class="vcys-legend-item"><i class="vcys-dot vcys-seg-nohouse"></i>무주택 <b data-vcys-lg-nh>0점</b></span>' +
                '<span class="vcys-legend-item"><i class="vcys-dot vcys-seg-family"></i>부양가족 <b data-vcys-lg-fam>0점</b></span>' +
                '<span class="vcys-legend-item"><i class="vcys-dot vcys-seg-account"></i>청약통장 <b data-vcys-lg-acc>0점</b></span>' +
              "</div>" +
            "</div>" +

            "<div>" +
              '<h3 class="vcys-section-title">수도권 · 지방 5대 권역 참고 커트라인 진단</h3>' +
              '<div class="vcys-cut-list" data-vcys-cut-list></div>' +
            "</div>" +

            '<div class="vcys-roadmap">' +
              '<div class="vcys-road-card">' +
                '<div class="vcys-road-kicker">3년 뒤 예상 가점 (무주택 유지)</div>' +
                '<div class="vcys-road-score vcys-num" data-vcys-3y>0점</div>' +
                '<div class="vcys-road-note" data-vcys-3y-note></div>' +
              "</div>" +
              '<div class="vcys-road-card">' +
                '<div class="vcys-road-kicker">5년 뒤 예상 가점 (무주택 유지)</div>' +
                '<div class="vcys-road-score vcys-num" data-vcys-5y>0점</div>' +
                '<div class="vcys-road-note" data-vcys-5y-note></div>' +
              "</div>" +
            "</div>" +

            '<div class="vcys-sp-tip" data-vcys-sp-tip></div>' +
          "</div>" +
        "</div>" +

        '<footer class="vcys-disclaimer">' +
          "※ 본 계산기와 권역 참고 커트라인은 주택공급에 관한 규칙 일반 기준을 바탕으로 한 <strong>참고용 진단 정보</strong>이며, 개별 단지의 청약 당첨 가능성이나 분양 신청 자격 확정을 대체하지 않습니다. 실제 청약 접수 전 한국부동산원 청약홈 공식 가점 확인 및 입주자모집공고문 확인을 권장합니다." +
        "</footer>";
    }

    function renderValues() {
      var res = evaluateScore(state);

      root.querySelector('[data-vcys-select="noHouseIdx"]').value = String(state.noHouseIdx);
      root.querySelector('[data-vcys-select="accountIdx"]').value = String(state.accountIdx);
      root.querySelector('[data-vcys-select="spousePts"]').value = String(state.spousePts);

      root.querySelectorAll("[data-vcys-fam]").forEach(function (b) {
        b.setAttribute("aria-pressed", String(Number(b.getAttribute("data-vcys-fam")) === state.dependents));
      });
      root.querySelectorAll("[data-vcys-sp]").forEach(function (b) {
        var k = b.getAttribute("data-vcys-sp");
        b.setAttribute("aria-pressed", String(Boolean(state.special[k])));
      });

      root.querySelector("[data-vcys-pt-nh]").textContent = res.nhPts + "점";
      root.querySelector("[data-vcys-pt-fam]").textContent = res.famPts + "점";
      root.querySelector("[data-vcys-pt-acc]").textContent = res.selfAccPts + "점";
      root.querySelector("[data-vcys-pt-sp]").textContent = "+" + state.spousePts + "점 (합산 " + res.accTotalPts + "점)";

      // 링 게이지 업데이트 (원둘레 257.61)
      var ring = root.querySelector("[data-vcys-ring]");
      var circ = 257.61;
      var ratio = Math.max(0, Math.min(1, res.total / 84));
      var stroke = res.total >= 65 ? "#12b76a" : (res.total >= 50 ? "#3182f6" : "#d97706");
      ring.setAttribute("stroke-dashoffset", (circ * (1 - ratio)).toFixed(2));
      ring.setAttribute("stroke", stroke);

      root.querySelector("[data-vcys-total]").textContent = String(res.total);
      var gradeEl = root.querySelector("[data-vcys-grade]");
      gradeEl.className = "vcys-grade-pill " + res.gradeClass;
      gradeEl.textContent = res.gradeLabel;
      root.querySelector("[data-vcys-summary]").textContent = res.summary;

      var denom = res.total > 0 ? res.total : 1;
      var pNh = Math.round((res.nhPts / denom) * 100);
      var pFam = Math.round((res.famPts / denom) * 100);
      var pAcc = Math.max(0, 100 - pNh - pFam);
      root.querySelector('[data-vcys-bar="nh"]').style.width = pNh + "%";
      root.querySelector('[data-vcys-bar="fam"]').style.width = pFam + "%";
      root.querySelector('[data-vcys-bar="acc"]').style.width = pAcc + "%";
      root.querySelector("[data-vcys-lg-nh]").textContent = res.nhPts + "점";
      root.querySelector("[data-vcys-lg-fam]").textContent = res.famPts + "점";
      root.querySelector("[data-vcys-lg-acc]").textContent = res.accTotalPts + "점";

      var cutHtml = res.regions.map(function (r) {
        return (
          '<div class="vcys-cut-row">' +
            '<div class="vcys-cut-left">' +
              '<div class="vcys-cut-name">' + escapeHtml(r.name) + "</div>" +
              '<div class="vcys-cut-range">' + escapeHtml(r.note) + "</div>" +
            "</div>" +
            '<span class="vcys-cut-badge vcys-num is-' + r.status + '">' + escapeHtml(r.badge) + "</span>" +
          "</div>"
        );
      }).join("");
      root.querySelector("[data-vcys-cut-list]").innerHTML = cutHtml;

      root.querySelector("[data-vcys-3y]").textContent = res.score3y + "점 (+" + (res.score3y - res.total) + "점)";
      root.querySelector("[data-vcys-3y-note]").textContent = res.score3y >= 64 ? "서울 주요지 일반 가점 도전권 진입" : (res.score3y >= 48 ? "수도권 신도시 가점 도전권 진입" : "추첨제·특별공급 병행 유리");

      root.querySelector("[data-vcys-5y]").textContent = res.score5y + "점 (+" + (res.score5y - res.total) + "점)";
      root.querySelector("[data-vcys-5y-note]").textContent = res.score5y >= 70 ? "강남3구·용산 분상제 도전권 도달" : (res.score5y >= 58 ? "서울 비강남·분당·과천 도전권" : "수도권 추첨제·특공 전략 유효");

      root.querySelector("[data-vcys-sp-tip]").textContent = res.spTip;

      if (typeof opts.onChange === "function") {
        try { opts.onChange(res); } catch (e) {}
      }
    }

    function bindEvents() {
      root.addEventListener("click", function (ev) {
        var btn = ev.target.closest("button");
        if (!btn || !root.contains(btn)) return;

        var pid = btn.getAttribute("data-vcys-preset");
        if (pid) {
          for (var i = 0; i < PRESETS.length; i++) {
            if (PRESETS[i].id === pid) {
              state.noHouseIdx = PRESETS[i].noHouseIdx;
              state.dependents = PRESETS[i].dependents;
              state.accountIdx = PRESETS[i].accountIdx;
              state.spousePts = PRESETS[i].spousePts;
              state.special = Object.assign({}, PRESETS[i].special);
              saveState(state);
              root.querySelectorAll("[data-vcys-preset]").forEach(function (b) {
                b.setAttribute("aria-pressed", String(b.getAttribute("data-vcys-preset") === pid));
              });
              renderValues();
              break;
            }
          }
          return;
        }

        if (btn.hasAttribute("data-vcys-fam")) {
          state.dependents = clampInt(btn.getAttribute("data-vcys-fam"), 0, 6, 0);
          saveState(state);
          renderValues();
          return;
        }

        var spKey = btn.getAttribute("data-vcys-sp");
        if (spKey) {
          state.special[spKey] = !state.special[spKey];
          saveState(state);
          renderValues();
          return;
        }

        if (btn.hasAttribute("data-vcys-copy")) {
          var res = evaluateScore(state);
          copyText(buildCopyText(state, res), function () {
            var prev = btn.textContent;
            btn.textContent = "진단 결과 복사 완료";
            btn.classList.add("is-copied");
            setTimeout(function () {
              btn.textContent = prev;
              btn.classList.remove("is-copied");
            }, 1500);
          });
        }
      });

      root.addEventListener("change", function (ev) {
        var selKey = ev.target.getAttribute("data-vcys-select");
        if (!selKey) return;
        state[selKey] = Number(ev.target.value) || 0;
        saveState(state);
        renderValues();
      });
    }

    renderSkeleton();
    bindEvents();
    renderValues();

    return {
      getState: function () { return Object.assign({}, state); },
      evaluate: function () { return evaluateScore(state); },
      destroy: function () { containerEl.innerHTML = ""; }
    };
  }

  global.ValusCheongyakScore = {
    version: "46.0.0",
    mount: mount,
    evaluateScore: evaluateScore
  };
})(typeof window !== "undefined" ? window : globalThis);
