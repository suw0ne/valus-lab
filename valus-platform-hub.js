/**
 * VALUS LAB v44.0 — 차세대 4자 부동산 역경매 & 3D 집 스튜디오 플랫폼 (VALUS AUCTION)
 * - 매도자: 집 영상 업로드 → 브라우저 3D 인터랙티브 아이소메트릭 집 구현 + 30초 실수령 정산 + 직접 매물 등록
 * - 수수료 역경매장(소비자): 매도자 매물에 공인중개사·법무사 경쟁 입찰 → 최저 수수료·최고 케어 1클릭 직접 선택
 * - 공인중개사 입찰 프로: 법정 상한 이하 수수료 경쟁 입찰 + 광고비 0원 + 고객 1장 A4 브리핑 시트
 * - 법무사 등기 입찰 프로: 고정 세금/공과금 분리 투명 공개 + 순수 등기 대행 수수료 경쟁 입찰
 * - 100% 브라우저 로컬 저장 · 추가 비용 0원 · 법무 가드레일(직접 중개/등기 미수행 소프트웨어 도구) 명시
 */
(function () {
  'use strict';

  if (window.ValusPlatformHub) return;

  var LISTINGS_KEY = 'valus_platform_listings_v2';
  var REQUESTS_KEY = 'valus_platform_requests_v1';

  var DEMO_LISTINGS = [
    {
      id: 'auc_mapo_1',
      isDemo: true,
      role: 'seller',
      dealType: '매매',
      complex: '마포래미안푸르지오 3단지',
      region: '서울 마포구 아현동',
      areaSqm: 84,
      floor: '17층 / 남동향',
      priceUk: 20.2,
      jeonseUk: 10.8,
      officeName: '[플랫폼 데모 예시] 매도자 직접 등록 · 3D 집 구현',
      regNo: '집주인 직접 등재',
      has3D: true,
      videoName: '거실·안방·주방 3D 공간 투어 (데모)',
      note: '올수리 확장형 · 5호선 애오개역 도보 4분 · 수수료 경쟁 제안 환영',
      createdAt: '2026-12-07',
      pickedAgentId: '',
      pickedScrivenerId: '',
      agentBids: [
        { id: 'ab_1', office: '아현역스마트공인중개사 (예시)', regNo: '11440-2026-00011', ratePct: 0.35, perk: '전문 사진·3D 실측 보정 + 잔금 등기 동행 케어', rating: '4.9' },
        { id: 'ab_2', office: '마포밸루스공인중개사 (예시)', regNo: '11440-2026-00024', ratePct: 0.28, perk: '법정 상한 대비 60% 절감 · 계약서 특약 정밀 검토', rating: '4.8' }
      ],
      scrivenerBids: [
        { id: 'sb_1', office: '마포중앙법무사사무소 (예시)', regNo: '서울중앙회 제2026-101호', feeMan: 34, perk: '전자등기 당일 접수 · 채권 할인율 실시간 최저 적용', rating: '4.9' },
        { id: 'sb_2', office: '한강등기법무사합동 (예시)', regNo: '서울중앙회 제2026-205호', feeMan: 29, perk: '소유권이전 원스톱 · 잔금 현장 출장비 포함', rating: '4.8' }
      ]
    },
    {
      id: 'auc_jamsil_1',
      isDemo: true,
      role: 'seller',
      dealType: '매매',
      complex: '잠실 엘스 120동대',
      region: '서울 송파구 잠실동',
      areaSqm: 84,
      floor: '중층 / 남향',
      priceUk: 26.8,
      jeonseUk: 13.5,
      officeName: '[플랫폼 데모 예시] 매도자 직접 등록 · 3D 집 구현',
      regNo: '집주인 직접 등재',
      has3D: true,
      videoName: '남향 채광·초품아 동 3D 공간 투어 (데모)',
      note: '1세대 1주택 갈아타기 · 잔금 3개월 협의 · 중개사·법무사 투명 견적 비교 희망',
      createdAt: '2026-12-07',
      pickedAgentId: '',
      pickedScrivenerId: '',
      agentBids: [
        { id: 'ab_3', office: '잠실새내공인중개사 (예시)', regNo: '11710-2026-00018', ratePct: 0.32, perk: '잠실 3대장 전문 · 진성 매수자 DB 우선 매칭', rating: '4.9' }
      ],
      scrivenerBids: [
        { id: 'sb_3', office: '송파법무사사무소 (예시)', regNo: '서울동부회 제2026-088호', feeMan: 35, perk: '취득세·채권 영수증 100% 투명 정산', rating: '4.9' }
      ]
    },
    {
      id: 'auc_bundang_1',
      isDemo: true,
      role: 'agent',
      dealType: '전세',
      complex: '분당 시범우성',
      region: '경기 성남시 분당구 서현동',
      areaSqm: 84,
      floor: '11층 / 남향',
      priceUk: 8.6,
      jeonseUk: 8.6,
      officeName: '[플랫폼 데모 예시] 서현중앙공인중개사',
      regNo: '41135-2026-00000',
      has3D: true,
      videoName: '서현역 도보권 남향 3D 투어 (데모)',
      note: '전세자금대출 가능 · 융자 없음 확인 · 법정 상한 이하 협의',
      createdAt: '2026-12-07',
      pickedAgentId: '',
      pickedScrivenerId: '',
      agentBids: [
        { id: 'ab_4', office: '서현중앙공인중개사 (예시)', regNo: '41135-2026-00000', ratePct: 0.25, perk: '전세보증보험 사전 심사 무료 지원', rating: '4.9' }
      ],
      scrivenerBids: []
    }
  ];

  var DEMO_REQUESTS = [
    {
      id: 'demo_req_1',
      isDemo: true,
      region: '서울 마포·성동 또는 분당',
      dealType: '매매',
      maxBudgetUk: 18.5,
      cashUk: 6.0,
      incomeUk: 1.4,
      tags: '84㎡ · 역세권 도보 10분 · 1,000세대+ 대단지',
      note: 'DSR 3단계 기준 자금 확인 완료 · 2027년 상반기 입주 희망',
      createdAt: '2026-12-07'
    }
  ];

  var ROOM_PRESETS = {
    59: [
      { id: 'living', name: '거실', sub: '남향 채광', desc: '탁 트인 거실 동선과 발코니 확장감을 3D 각도로 확인하세요.' },
      { id: 'master', name: '안방', sub: '드레스룸', desc: '부부 침실과 파우더·욕실 연결 동선을 점검하세요.' },
      { id: 'kitchen', name: '주방', sub: 'ㄷ자 동선', desc: '냉장고장·아일랜드 식탁 배치와 환기창을 확인하세요.' },
      { id: 'room2', name: '침실2', sub: '자녀·서재', desc: '붙박이장 활용과 채광 방향을 체크하세요.' },
      { id: 'bath', name: '욕실', sub: '환기·수압', desc: '타일 줄눈·배수·환풍기 상태를 점검하세요.' },
      { id: 'entry', name: '현관', sub: '팬트리', desc: '신발장 수납과 중문 설치 여부를 확인하세요.' }
    ],
    84: [
      { id: 'living', name: '광폭 거실', sub: '4Bay 채광', desc: '국민평형 84㎡의 핵심인 4Bay 맞통풍·거실 폭(4.5m+)을 확인하세요.' },
      { id: 'master', name: '안방·드레스', sub: '부부욕실', desc: '안방 발코니·대형 드레스룸·파우더룸 수납을 확인하세요.' },
      { id: 'kitchen', name: '대면 주방', sub: '알파룸', desc: '주방 팬트리·세탁실 동선과 환기창 위치를 확인하세요.' },
      { id: 'room2', name: '침실2', sub: '남향', desc: '자녀방 채광과 동간거리 사생활 보호를 점검하세요.' },
      { id: 'room3', name: '침실3', sub: '서재·방', desc: '재택근무 서재 또는 드레스룸 확장 가능성을 보세요.' },
      { id: 'bath', name: '공용욕실', sub: '욕조·수납', desc: '누수 흔적·수압·방수 상태를 꼼꼼히 체크하세요.' }
    ],
    114: [
      { id: 'living', name: '대형 거실', sub: '파노라마뷰', desc: '44평형급 와이드 거실과 조망권·개방감을 확인하세요.' },
      { id: 'master', name: '마스터존', sub: '워크인', desc: '대형 드레스룸·호텔식 욕실 분리 구조를 확인하세요.' },
      { id: 'kitchen', name: '보조주방', sub: '다이닝', desc: '6인용 다이닝 공간과 보조주방·다용도실 동선을 보세요.' },
      { id: 'room2', name: '침실2', sub: '독립존', desc: '가족 세대 분리형 침실 배치를 확인하세요.' },
      { id: 'room3', name: '침실3', sub: '알파룸', desc: '서재·취미방·자녀방 다목적 활용을 검토하세요.' },
      { id: 'entry', name: '현관창고', sub: '대형수납', desc: '골프백·유모차 수납 가능한 대형 현관 팬트리를 확인하세요.' }
    ]
  };

  var state = {
    role: 'auction', // 'auction' | 'seller' | 'agent' | 'scrivener'
    filter: 'all',
    listings: [],
    requests: [],
    uploadedVideoUrl: '',
    uploadedVideoName: '',
    rotX: 54,
    rotZ: -32,
    activeRoomId: 'living',
    viewerItem: null,
    sellerDraft: {
      complex: '잠실 엘스',
      region: '서울 송파구',
      areaSqm: 84,
      askUk: 26.5,
      buyUk: 16.0,
      holdYears: 6,
      oneHome: '1',
      loanUk: 5.0,
      floor: '중층 · 남향',
      note: '집 영상으로 3D 모델 생성 완료 · 중개사·법무사 수수료 경쟁 입찰 환영'
    },
    agentBidDraft: {
      targetId: '',
      officeName: '',
      regNo: '',
      ratePct: 0.30,
      perk: '법정 상한 대비 대폭 절감 · 전문 3D 촬영 보정 · 계약·잔금 밀착 케어'
    },
    scrivenerBidDraft: {
      targetId: '',
      officeName: '',
      regNo: '',
      feeMan: 32,
      perk: '소유권이전 전자등기 당일 접수 · 국민주택채권 최저 할인율 적용 · 현장 출장 포함'
    }
  };

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function loadStored(key, fallback) {
    try {
      var raw = window.localStorage.getItem(key);
      if (!raw) return fallback.slice();
      var parsed = JSON.parse(raw);
      return Array.isArray(parsed) && parsed.length ? parsed : fallback.slice();
    } catch (e) { return fallback.slice(); }
  }

  function saveStored(key, arr) {
    try { window.localStorage.setItem(key, JSON.stringify(arr)); } catch (e) {}
  }

  function loadUserBudgetProfile() {
    try {
      var raw = window.localStorage.getItem('valus_user_finance_profile_v1');
      if (!raw) return null;
      var p = JSON.parse(raw);
      return (p && p.configured) ? p : null;
    } catch (e) { return null; }
  }

  function calcBrokerageCap(priceUk, dealType) {
    var man = Math.max(0, Number(priceUk || 0) * 10000);
    var rate = 0.004;
    if (dealType === '전세') {
      if (man < 5000) rate = 0.005;
      else if (man < 10000) rate = 0.004;
      else if (man < 60000) rate = 0.003;
      else if (man < 120000) rate = 0.004;
      else if (man < 150000) rate = 0.005;
      else rate = 0.006;
    } else {
      if (man < 5000) rate = 0.006;
      else if (man < 20000) rate = 0.005;
      else if (man < 90000) rate = 0.004;
      else if (man < 120000) rate = 0.005;
      else if (man < 150000) rate = 0.006;
      else rate = 0.007;
    }
    return { ratePct: Number((rate * 100).toFixed(2)), feeMan: Math.round(man * rate) };
  }

  function calcAcqTaxMan(priceUk) {
    var man = Math.max(0, Number(priceUk || 0) * 10000);
    var rate = 0.011;
    if (man <= 60000) rate = 0.011;
    else if (man <= 90000) rate = ((man / 10000) * (2 / 3) - 3) / 100 * 1.1;
    else rate = 0.033;
    return Math.round(man * Math.max(0.011, rate));
  }

  function calcSellerCapitalGainsMan(askUk, buyUk, holdYears, isOneHome) {
    var askMan = Math.max(0, Number(askUk || 0) * 10000);
    var buyMan = Math.max(0, Number(buyUk || 0) * 10000);
    var gainMan = Math.max(0, askMan - buyMan);
    if (gainMan <= 0) return 0;
    var taxableGain = gainMan;
    if (isOneHome && holdYears >= 2) {
      if (askMan <= 120000) return 0;
      taxableGain = gainMan * ((askMan - 120000) / askMan);
      taxableGain = taxableGain * (1 - Math.min(0.80, Math.max(0, (holdYears - 2) * 0.08)));
    } else {
      taxableGain = taxableGain * (1 - (holdYears >= 3 ? Math.min(0.30, holdYears * 0.02) : 0));
    }
    var base = Math.max(0, taxableGain - 250);
    var tax = 0;
    if (base <= 1400) tax = base * 0.06;
    else if (base <= 5000) tax = base * 0.15 - 126;
    else if (base <= 8800) tax = base * 0.24 - 576;
    else if (base <= 15000) tax = base * 0.35 - 1544;
    else if (base <= 30000) tax = base * 0.38 - 1994;
    else if (base <= 50000) tax = base * 0.40 - 2594;
    else if (base <= 100000) tax = base * 0.42 - 3594;
    else tax = base * 0.45 - 6594;
    return Math.max(0, Math.round(tax * 1.1));
  }

  function calcMonthlyLoanMan(loanMan, ratePct) {
    if (loanMan <= 0) return 0;
    var r = (ratePct / 100) / 12;
    var n = 360;
    var p = Math.pow(1 + r, n);
    return Math.round(loanMan * (r * p) / (p - 1));
  }

  function fmtUk(man) {
    var sign = man < 0 ? '-' : '';
    var abs = Math.abs(Math.round(man));
    if (abs >= 10000) return sign + (abs / 10000).toFixed(2).replace(/\.00$/, '') + '억';
    return sign + abs.toLocaleString('ko-KR') + '만';
  }

  function copyText(text, toastMsg) {
    var done = function () {
      if (typeof window.showValusToast === 'function') window.showValusToast(toastMsg || '복사되었습니다.');
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(function () { window.prompt('내용을 복사해 주세요:', text); });
    } else {
      window.prompt('내용을 복사해 주세요:', text);
    }
  }

  // =========================================================================
  // 인터랙티브 3D 집 뷰어 (마우스 드래그 360° 회전 + 방 클릭 포커스 + 로컬 영상 재생)
  // =========================================================================
  function getRoomsForArea(areaSqm) {
    var a = Number(areaSqm || 84);
    if (a < 70) return ROOM_PRESETS[59];
    if (a > 100) return ROOM_PRESETS[114];
    return ROOM_PRESETS[84];
  }

  function build3DHouseHtml(areaSqm, title, videoUrl, videoName) {
    var rooms = getRoomsForArea(areaSqm);
    var activeRoom = rooms.find(function (r) { return r.id === state.activeRoomId; }) || rooms[0];
    var videoHtml = videoUrl
      ? '<video class="vph-video-preview" src="' + esc(videoUrl) + '" controls playsinline muted></video>'
      : '';

    return (
      videoHtml +
      '<div class="vph-3d-stage" id="vph-3d-stage" title="드래그해 3D 집을 360도 회전하세요">' +
        '<div class="vph-3d-hud">' +
          '<span class="vph-3d-pill">🧊 3D 디지털 트윈 · 전용 ' + esc(areaSqm) + '㎡</span>' +
          '<span class="vph-3d-pill">🖱️ 드래그 360° 회전</span>' +
        '</div>' +
        '<div class="vph-3d-house" id="vph-3d-house" style="transform:rotateX(' + state.rotX + 'deg) rotateZ(' + state.rotZ + 'deg);">' +
          '<div class="vph-3d-floor">' +
            rooms.map(function (r) {
              var act = r.id === activeRoom.id ? ' is-active' : '';
              return '<div class="vph-3d-room' + act + '" data-vph-room="' + r.id + '">' + esc(r.name) + '<small>' + esc(r.sub) + '</small></div>';
            }).join('') +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 11px;border-radius:10px;background:#f8fafc;border:1px solid #e5e8eb;margin-bottom:10px;font-size:0.75rem;">' +
        '<span><strong style="color:#1d4ed8;">' + esc(activeRoom.name) + '</strong> — ' + esc(activeRoom.desc) + '</span>' +
        '<span style="font-size:0.68rem;color:#64748b;white-space:nowrap;">' + esc(videoName || '3D 모델 활성') + '</span>' +
      '</div>'
    );
  }

  function bind3DStageInteraction(container) {
    var stage = container.querySelector('#vph-3d-stage');
    var house = container.querySelector('#vph-3d-house');
    if (!stage || !house) return;
    var dragging = false, sx = 0, sy = 0, bRotX = state.rotX, bRotZ = state.rotZ;

    stage.onpointerdown = function (ev) {
      if (ev.target && ev.target.closest('[data-vph-room]')) return;
      dragging = true; sx = ev.clientX; sy = ev.clientY; bRotX = state.rotX; bRotZ = state.rotZ;
    };
    window.onpointermove = function (ev) {
      if (!dragging) return;
      state.rotZ = bRotZ + (ev.clientX - sx) * 0.65;
      state.rotX = Math.max(25, Math.min(76, bRotX - (ev.clientY - sy) * 0.45));
      house.style.transform = 'rotateX(' + state.rotX.toFixed(1) + 'deg) rotateZ(' + state.rotZ.toFixed(1) + 'deg)';
    };
    window.onpointerup = function () { dragging = false; };

    container.querySelectorAll('[data-vph-room]').forEach(function (rm) {
      rm.onclick = function (ev) {
        ev.stopPropagation();
        state.activeRoomId = rm.getAttribute('data-vph-room');
        if (state.viewerItem) open3DViewerModal(state.viewerItem);
        else render();
      };
    });
  }

  function open3DViewerModal(item) {
    state.viewerItem = item;
    var modal = document.getElementById('vph-sheet-backdrop');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'vph-sheet-backdrop';
      modal.className = 'vph-sheet-backdrop';
      modal.setAttribute('role', 'dialog');
      modal.setAttribute('aria-modal', 'true');
      modal.addEventListener('click', function (ev) {
        if (ev.target === modal) { state.viewerItem = null; modal.hidden = true; }
      });
      document.body.appendChild(modal);
    }
    modal.hidden = false;
    modal.innerHTML =
      '<div class="vph-sheet-box">' +
        '<div class="vph-sheet-head">' +
          '<div>' +
            '<span class="vph-badge is-dark">🧊 VALUS 3D 집 투어</span>' +
            '<h3 style="margin:6px 0 0;font-size:1.05rem;font-weight:900;">' + esc(item.complex) + ' (' + esc(item.areaSqm) + '㎡ · ' + Number(item.priceUk).toFixed(1) + '억)</h3>' +
          '</div>' +
          '<button type="button" class="vph-mini-btn" id="vph-sheet-close">닫기 ✕</button>' +
        '</div>' +
        build3DHouseHtml(item.areaSqm, item.complex, item.videoUrl || '', item.videoName || '3D 공간 모델') +
        '<p style="margin:0;font-size:0.75rem;color:#4e5968;">' + esc(item.region) + ' · ' + esc(item.floor) + ' · ' + esc(item.note) + '</p>' +
      '</div>';

    document.getElementById('vph-sheet-close').onclick = function () { state.viewerItem = null; modal.hidden = true; };
    bind3DStageInteraction(modal);
  }

  function openBriefingSheet(item) {
    state.viewerItem = null;
    var fee = calcBrokerageCap(item.priceUk, item.dealType);
    var taxMan = item.dealType === '전세' ? 0 : calcAcqTaxMan(item.priceUk);
    var bestAgent = (item.agentBids || []).slice().sort(function (a, b) { return a.ratePct - b.ratePct; })[0];
    var bestScriv = (item.scrivenerBids || []).slice().sort(function (a, b) { return a.feeMan - b.feeMan; })[0];
    var bestAgentFee = bestAgent ? Math.round(Number(item.priceUk) * 10000 * (bestAgent.ratePct / 100)) : fee.feeMan;
    var saveMan = Math.max(0, fee.feeMan - bestAgentFee);

    var txt = [
      '========================================',
      '[VALUS AUCTION 1장 고객 브리핑 시트]',
      '========================================',
      '■ 단지명: ' + item.complex + ' (' + item.region + ')',
      '■ 거래/금액: ' + item.dealType + ' ' + Number(item.priceUk).toFixed(2) + '억 · 전용 ' + item.areaSqm + '㎡ · ' + (item.floor || '협의'),
      '■ 법정 중개수수료 상한(' + fee.ratePct + '%): ' + fmtUk(fee.feeMan),
      '■ 역경매 최저 중개 제안: ' + (bestAgent ? (bestAgent.office + ' (' + bestAgent.ratePct + '% · ' + fmtUk(bestAgentFee) + ' / 최대 ' + fmtUk(saveMan) + ' 절감)') : '입찰 대기 중'),
      '■ 예상 취득세(1주택 고정 세금): ' + (taxMan ? fmtUk(taxMan) : '전세 해당 없음'),
      '■ 역경매 최저 법무사 등기 대행료: ' + (bestScriv ? (bestScriv.office + ' (' + bestScriv.feeMan + '만 원)') : '입찰 대기 중'),
      '■ 매물 포인트: ' + (item.note || '-'),
      '※ 본 시트는 Valus Lab 소프트웨어 참고용이며, 실제 계약·등기 책임은 등록 개업공인중개사·법무사 및 당사자에게 있습니다.'
    ].join('\n');

    var modal = document.getElementById('vph-sheet-backdrop');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'vph-sheet-backdrop';
      modal.className = 'vph-sheet-backdrop';
      modal.setAttribute('role', 'dialog');
      modal.setAttribute('aria-modal', 'true');
      modal.addEventListener('click', function (ev) { if (ev.target === modal) modal.hidden = true; });
      document.body.appendChild(modal);
    }
    modal.hidden = false;
    modal.innerHTML =
      '<div class="vph-sheet-box">' +
        '<div class="vph-sheet-head">' +
          '<div><span class="vph-badge is-dark">VALUS 고객 1장 브리핑 시트</span><h3 style="margin:6px 0 0;font-size:1.05rem;font-weight:900;">' + esc(item.complex) + '</h3></div>' +
          '<button type="button" class="vph-mini-btn" id="vph-sheet-close">닫기 ✕</button>' +
        '</div>' +
        '<div class="vph-sheet-pre">' + esc(txt) + '</div>' +
        '<div class="vph-actions">' +
          '<button type="button" class="vph-btn-primary" id="vph-sheet-copy">📋 카톡·문자 전송용 복사</button>' +
          '<button type="button" class="vph-btn-ghost" id="vph-sheet-print">🖨️ A4 인쇄 / PDF</button>' +
        '</div>' +
      '</div>';

    document.getElementById('vph-sheet-close').onclick = function () { modal.hidden = true; };
    document.getElementById('vph-sheet-copy').onclick = function () { copyText(txt, '1장 브리핑 시트를 복사했습니다.'); };
    document.getElementById('vph-sheet-print').onclick = function () {
      var htmlDoc = '<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\';"><title>' + esc(item.complex) + '</title><style>body{font-family:"Malgun Gothic",sans-serif;padding:30px;}pre{white-space:pre-wrap;font-family:inherit;line-height:1.7;background:#f8fafc;padding:20px;border:1px solid #cbd5e1;border-radius:12px;}</style></head><body><pre>' + esc(txt) + '</pre></body></html>';
      try {
        var blobUrl = URL.createObjectURL(new Blob([htmlDoc], { type: 'text/html;charset=utf-8' }));
        var w = window.open(blobUrl, '_blank', 'noopener,noreferrer,width=760,height=900');
        if (!w) { URL.revokeObjectURL(blobUrl); window.print(); return; }
        setTimeout(function () { URL.revokeObjectURL(blobUrl); }, 15000);
      } catch (e) {
        window.print();
      }
    };
  }

  // =========================================================================
  // 1. 수수료 역경매장 (소비자: 3D 집 투어 + 중개사/법무사 경쟁 견적 비교 & 1클릭 채택)
  // =========================================================================
  function renderAuctionPane() {
    var items = state.listings.filter(function (it) {
      if (state.filter === '매매' || state.filter === '전세') return it.dealType === state.filter;
      if (state.filter === 'has3d') return !!it.has3D;
      return true;
    });

    var cardsHtml = items.map(function (it) {
      var cap = calcBrokerageCap(it.priceUk, it.dealType);
      var taxMan = it.dealType === '전세' ? 0 : calcAcqTaxMan(it.priceUk);
      var aBids = (it.agentBids || []).slice().sort(function (a, b) { return a.ratePct - b.ratePct; });
      var sBids = (it.scrivenerBids || []).slice().sort(function (a, b) { return a.feeMan - b.feeMan; });

      var agentBidsHtml = aBids.length ? aBids.map(function (b) {
        var bidFeeMan = Math.round(Number(it.priceUk || 0) * 10000 * (b.ratePct / 100));
        var saveMan = Math.max(0, cap.feeMan - bidFeeMan);
        var picked = it.pickedAgentId === b.id;
        return '<div class="vph-bid-row' + (picked ? ' is-picked' : '') + '">' +
          '<div class="vph-bid-info">' +
            '<div class="vph-bid-name">🤝 ' + esc(b.office) + ' <span style="font-size:0.68rem;color:#64748b;">(' + esc(b.regNo) + ')</span></div>' +
            '<div class="vph-bid-sub">' + esc(b.perk) + '</div>' +
          '</div>' +
          '<div class="vph-bid-price-box">' +
            '<div><span class="vph-bid-fee">' + b.ratePct.toFixed(2) + '% (' + esc(fmtUk(bidFeeMan)) + ')</span>' + (saveMan > 0 ? '<span class="vph-bid-save">-' + esc(fmtUk(saveMan)) + ' 절감</span>' : '') + '</div>' +
            '<button type="button" class="vph-mini-btn' + (picked ? ' primary' : '') + '" style="margin-top:4px;" data-pick-agent="' + esc(it.id) + '|' + esc(b.id) + '">' + (picked ? '✓ 채택 완료' : '이 중개사 선택') + '</button>' +
          '</div>' +
        '</div>';
      }).join('') : '<div style="font-size:0.74rem;color:#6b7684;">아직 공인중개사 입찰이 없습니다. 상단 [🤝 공인중개사 입찰] 탭에서 첫 견적을 제안해 보세요!</div>';

      var scrivBidsHtml = sBids.length ? sBids.map(function (b) {
        var picked = it.pickedScrivenerId === b.id;
        var stdMan = 65; // 일반 등기 대행 평균 참고치(만 원)
        var saveMan = Math.max(0, stdMan - b.feeMan);
        return '<div class="vph-bid-row' + (picked ? ' is-picked' : '') + '">' +
          '<div class="vph-bid-info">' +
            '<div class="vph-bid-name">⚖️ ' + esc(b.office) + ' <span style="font-size:0.68rem;color:#64748b;">(' + esc(b.regNo) + ')</span></div>' +
            '<div class="vph-bid-sub">' + esc(b.perk) + '</div>' +
          '</div>' +
          '<div class="vph-bid-price-box">' +
            '<div><span class="vph-bid-fee">대행료 ' + b.feeMan + '만 원</span>' + (saveMan > 0 ? '<span class="vph-bid-save">~' + saveMan + '만 절감</span>' : '') + '</div>' +
            '<button type="button" class="vph-mini-btn' + (picked ? ' primary' : '') + '" style="margin-top:4px;" data-pick-scriv="' + esc(it.id) + '|' + esc(b.id) + '">' + (picked ? '✓ 채택 완료' : '이 법무사 선택') + '</button>' +
          '</div>' +
        '</div>';
      }).join('') : '<div style="font-size:0.74rem;color:#6b7684;">등기 대행 법무사 입찰 대기 중 · [⚖️ 법무사 등기 입찰] 탭에서 경쟁 견적을 올릴 수 있습니다.</div>';

      return '<article class="vph-item">' +
        '<div class="vph-item-top">' +
          '<div class="vph-item-tags">' +
            '<span class="vph-badge is-dark">🔨 역경매 진행 중</span>' +
            (it.has3D ? '<span class="vph-badge is-green">🧊 3D 집 구현됨</span>' : '') +
            '<span class="vph-badge">' + esc(it.dealType) + '</span>' +
          '</div>' +
          '<span class="vph-item-price">' + Number(it.priceUk).toFixed(1) + '억</span>' +
        '</div>' +
        '<h4 class="vph-item-name">' + esc(it.complex) + '</h4>' +
        '<div class="vph-item-meta">' + esc(it.region) + ' · 전용 ' + esc(it.areaSqm) + '㎡ · ' + esc(it.floor) + ' · 법정 중개 상한 ' + cap.ratePct + '%(' + fmtUk(cap.feeMan) + ') · 예상 취득세 ' + (taxMan ? fmtUk(taxMan) : '전세 면제') + '<br/>' + esc(it.note) + '</div>' +
        '<div class="vph-item-acts">' +
          '<button type="button" class="vph-mini-btn primary" data-vph-3d="' + esc(it.id) + '">🧊 3D 집 투어 열기</button>' +
          '<button type="button" class="vph-mini-btn" data-vph-sheet="' + esc(it.id) + '">📄 1장 견적 비교표</button>' +
          '<button type="button" class="vph-mini-btn" data-go-bid-agent="' + esc(it.id) + '">🤝 중개사 입찰하기</button>' +
          '<button type="button" class="vph-mini-btn" data-go-bid-scriv="' + esc(it.id) + '">⚖️ 법무사 입찰하기</button>' +
        '</div>' +
        '<div class="vph-bid-section">' +
          '<div class="vph-bid-head"><span>🤝 공인중개사 수수료 경쟁 입찰 (' + aBids.length + '곳)</span><span style="font-size:0.69rem;color:#6b7684;">법정 상한 ' + cap.ratePct + '% 이내 경쟁</span></div>' +
          agentBidsHtml +
        '</div>' +
        '<div class="vph-bid-section">' +
          '<div class="vph-bid-head"><span>⚖️ 법무사 등기 대행료 경쟁 입찰 (' + sBids.length + '곳)</span><span style="font-size:0.69rem;color:#6b7684;">취득세·채권(고정) 별도 투명 비교</span></div>' +
          scrivBidsHtml +
        '</div>' +
      '</article>';
    }).join('');

    return (
      '<section class="vph-card">' +
        '<div class="vph-card-head">' +
          '<h3 class="vph-card-title">🔨 수수료 역경매장 — 소비자가 중개사·법무사를 직접 고릅니다</h3>' +
          '<span class="vph-badge is-green">중개·등기 수수료 투명 경쟁</span>' +
        '</div>' +
        '<div class="vph-filter-row">' +
          '<button type="button" class="vph-filter-chip' + (state.filter === 'all' ? ' active' : '') + '" data-vph-flt="all">전체 (' + state.listings.length + ')</button>' +
          '<button type="button" class="vph-filter-chip' + (state.filter === '매매' ? ' active' : '') + '" data-vph-flt="매매">매매</button>' +
          '<button type="button" class="vph-filter-chip' + (state.filter === '전세' ? ' active' : '') + '" data-vph-flt="전세">전세</button>' +
          '<button type="button" class="vph-filter-chip' + (state.filter === 'has3d' ? ' active' : '') + '" data-vph-flt="has3d">🧊 3D 집 투어</button>' +
        '</div>' +
        '<div class="vph-list">' + cardsHtml + '</div>' +
      '</section>'
    );
  }

  // =========================================================================
  // 2. 매도자 직등록 & 영상 → 3D 집 구현 스튜디오
  // =========================================================================
  function renderSellerPane() {
    var d = state.sellerDraft;
    var taxMan = calcSellerCapitalGainsMan(d.askUk, d.buyUk, d.holdYears, d.oneHome === '1');
    var cap = calcBrokerageCap(d.askUk, '매매');
    var askMan = Math.round(Number(d.askUk || 0) * 10000);
    var loanMan = Math.round(Number(d.loanUk || 0) * 10000);
    var netCashMan = Math.max(0, askMan - loanMan - taxMan - cap.feeMan);
    var estAuctionSave = Math.round(cap.feeMan * 0.5);

    return (
      '<div class="vph-grid">' +
        '<section class="vph-card">' +
          '<div class="vph-card-head">' +
            '<h3 class="vph-card-title">🏠 매도자 직접 매물 등록 & 역경매 개설</h3>' +
            '<span class="vph-badge is-green">중개사·법무사 경쟁 입찰</span>' +
          '</div>' +
          '<div class="vph-video-drop">' +
            '<div>' +
              '<div style="font-size:0.82rem;font-weight:900;color:#1e3a8a;">🎥 스마트폰 집 촬영 영상 올리기 → 3D 집 자동 구현</div>' +
              '<div style="font-size:0.71rem;color:#4e5968;margin-top:2px;">' + (state.uploadedVideoName ? ('선택된 영상: ' + esc(state.uploadedVideoName)) : 'mp4/mov 집 투어 영상을 올리면 3D 공간 모델과 함께 브라우저에 즉시 구현됩니다 (서버 전송 0%)') + '</div>' +
            '</div>' +
            '<label class="vph-mini-btn primary" style="cursor:pointer;">📹 영상 선택<input type="file" id="vs-video-inp" accept="video/*" style="display:none;" /></label>' +
          '</div>' +
          '<div class="vph-form-grid">' +
            '<div class="vph-field"><label>아파트/단지명</label><input id="vs-complex" value="' + esc(d.complex) + '" /></div>' +
            '<div class="vph-field"><label>소재지(시·구·동)</label><input id="vs-region" value="' + esc(d.region) + '" /></div>' +
            '<div class="vph-field"><label>희망 매도가 (억 원)</label><input id="vs-ask" type="number" step="0.1" value="' + esc(d.askUk) + '" /></div>' +
            '<div class="vph-field"><label>전용면적 (㎡ · 3D 평면 자동 변경)</label><select id="vs-area"><option value="59"' + (Number(d.areaSqm) === 59 ? ' selected' : '') + '>59㎡ (25평형 3D)</option><option value="84"' + (Number(d.areaSqm) === 84 ? ' selected' : '') + '>84㎡ (34평형 4Bay 3D)</option><option value="114"' + (Number(d.areaSqm) === 114 ? ' selected' : '') + '>114㎡ (44평형 대형 3D)</option></select></div>' +
            '<div class="vph-field"><label>당초 취득가 (억 원)</label><input id="vs-buy" type="number" step="0.1" value="' + esc(d.buyUk) + '" /></div>' +
            '<div class="vph-field"><label>기존 주담대 잔액 (억 원)</label><input id="vs-loan" type="number" step="0.1" value="' + esc(d.loanUk) + '" /></div>' +
            '<div class="vph-field"><label>보유 기간 (년)</label><input id="vs-years" type="number" min="0" max="40" value="' + esc(d.holdYears) + '" /></div>' +
            '<div class="vph-field"><label>1세대 1주택 여부</label><select id="vs-onehome"><option value="1"' + (d.oneHome === '1' ? ' selected' : '') + '>1세대 1주택 (12억 비과세)</option><option value="0"' + (d.oneHome === '0' ? ' selected' : '') + '>다주택 / 일반과세</option></select></div>' +
            '<div class="vph-field full"><label>층·향 및 매물 장점</label><textarea id="vs-note">' + esc(d.note) + '</textarea></div>' +
          '</div>' +
          '<div class="vph-kpi-grid">' +
            '<div class="vph-kpi is-accent"><span class="vph-kpi-k">예상 실수령 현금</span><span class="vph-kpi-v">' + esc(fmtUk(netCashMan)) + '</span><span class="vph-kpi-sub">대출·양도세·중개비 차감</span></div>' +
            '<div class="vph-kpi"><span class="vph-kpi-k">역경매 예상 수수료 절감</span><span class="vph-kpi-v" style="color:#e11d48;">최대 ~' + esc(fmtUk(estAuctionSave)) + '</span><span class="vph-kpi-sub">법정 상한 ' + cap.ratePct + '% 대비 50% 경쟁 시</span></div>' +
          '</div>' +
          '<div class="vph-actions">' +
            '<button type="button" class="vph-btn-primary" id="vs-publish-btn">🔨 3D 집 + 수수료 역경매장에 바로 등록 →</button>' +
          '</div>' +
        '</section>' +

        '<section class="vph-card">' +
          '<div class="vph-card-head">' +
            '<h3 class="vph-card-title">🧊 실시간 3D 집 미리보기 (드래그 360° 회전)</h3>' +
            '<span class="vph-badge is-dark">디지털 트윈 프리뷰</span>' +
          '</div>' +
          build3DHouseHtml(d.areaSqm, d.complex, state.uploadedVideoUrl, state.uploadedVideoName) +
          '<div class="vph-item" style="background:#f8fafc;">' +
            '<div class="vph-item-name">✨ 기존 네이버부동산과 무엇이 다른가요?</div>' +
            '<div class="vph-item-meta">1) 매도자가 부동산에 전화 돌릴 필요 없이 <strong>직접 3D 집을 올려</strong> 투명하게 공개합니다.<br/>2) 올린 순간 공인중개사들이 <strong>법정 상한 이하로 수수료 경쟁 입찰</strong>을 시작해 소비자가 직접 선택합니다.<br/>3) <strong>법무사도 등기 대행료를 투명하게 경쟁 제안</strong>해 계약부터 소유권이전까지 비용을 획기적으로 절감합니다.</div>' +
          '</div>' +
        '</section>' +
      '</div>'
    );
  }

  // =========================================================================
  // 3. 공인중개사 수수료 경쟁 입찰 프로
  // =========================================================================
  function renderAgentBidPane() {
    var targetId = state.agentBidDraft.targetId || (state.listings[0] ? state.listings[0].id : '');
    var target = state.listings.find(function (x) { return x.id === targetId; }) || state.listings[0];
    var cap = target ? calcBrokerageCap(target.priceUk, target.dealType) : { ratePct: 0.7, feeMan: 1400 };
    var bidRate = Math.min(cap.ratePct, Number(state.agentBidDraft.ratePct || 0.30));
    var bidFeeMan = target ? Math.round(Number(target.priceUk) * 10000 * (bidRate / 100)) : 0;
    var saveMan = Math.max(0, cap.feeMan - bidFeeMan);

    return (
      '<div class="vph-grid">' +
        '<section class="vph-card">' +
          '<div class="vph-card-head">' +
            '<h3 class="vph-card-title">🤝 공인중개사 수수료 역경매 입찰</h3>' +
            '<span class="vph-badge is-dark">광고비 0원 · 진성 매물 직결</span>' +
          '</div>' +
          '<div class="vph-form-grid">' +
            '<div class="vph-field full"><label>입찰할 역경매 매물 선택</label><select id="va-target">' +
              state.listings.map(function (it) {
                return '<option value="' + esc(it.id) + '"' + (target && it.id === target.id ? ' selected' : '') + '>' + esc(it.complex) + ' (' + esc(it.dealType) + ' ' + Number(it.priceUk).toFixed(1) + '억)</option>';
              }).join('') +
            '</select></div>' +
            '<div class="vph-field"><label>중개사무소명 (표시광고법 필수)</label><input id="va-office" placeholder="예: 반포스마트공인중개사" value="' + esc(state.agentBidDraft.officeName) + '" /></div>' +
            '<div class="vph-field"><label>개설등록번호 (필수)</label><input id="va-regno" placeholder="예: 11650-2026-00000" value="' + esc(state.agentBidDraft.regNo) + '" /></div>' +
            '<div class="vph-field full"><label>제안 수수료율 (%) — 법정 상한 ' + cap.ratePct + '% 이내 경쟁: <strong style="color:#2563eb;">' + bidRate.toFixed(2) + '%</strong></label><input id="va-rate" type="range" min="0.15" max="' + cap.ratePct + '" step="0.01" value="' + bidRate + '" style="min-height:auto;padding:0;accent-color:#2563eb;" /></div>' +
            '<div class="vph-field full"><label>중개사 차별화 케어 제안 (마케팅·권리분석·잔금 동행 등)</label><textarea id="va-perk">' + esc(state.agentBidDraft.perk) + '</textarea></div>' +
          '</div>' +
          '<div class="vph-kpi-grid">' +
            '<div class="vph-kpi is-accent"><span class="vph-kpi-k">제안 중개수수료 (' + bidRate.toFixed(2) + '%)</span><span class="vph-kpi-v">' + esc(fmtUk(bidFeeMan)) + '</span><span class="vph-kpi-sub">법정 상한 ' + esc(fmtUk(cap.feeMan)) + ' 이내</span></div>' +
            '<div class="vph-kpi"><span class="vph-kpi-k">소비자 절감 혜택</span><span class="vph-kpi-v" style="color:#e11d48;">-' + esc(fmtUk(saveMan)) + ' 절감</span><span class="vph-kpi-sub">낮을수록 소비자가 우선 채택</span></div>' +
          '</div>' +
          '<div class="vph-actions">' +
            '<button type="button" class="vph-btn-primary" id="va-bid-submit">🔨 역경매장에 중개사 견적 입찰 →</button>' +
            (target ? '<button type="button" class="vph-btn-ghost" id="va-sheet-btn">📄 고객 1장 브리핑 시트</button>' : '') +
          '</div>' +
        '</section>' +
        '<section class="vph-card">' +
          '<div class="vph-card-head"><h3 class="vph-card-title">📋 중개사 참여 혜택</h3><span class="vph-badge">상생 구조</span></div>' +
          '<div class="vph-list">' +
            '<div class="vph-item"><div class="vph-item-name">1. 매물 광고비 월 수십만 원 → 0원</div><div class="vph-item-meta">네이버·직방 광고비를 아껴 소비자에게 수수료 할인 혜택으로 돌려주고, 실계약 성사율을 높입니다.</div></div>' +
            '<div class="vph-item"><div class="vph-item-name">2. 집주인 직접 등록 3D 매물 즉시 확보</div><div class="vph-item-meta">허위매물 없는 진성 집주인 매물에 바로 입찰하고, 1장 고객 브리핑 시트로 전문성을 증명합니다.</div></div>' +
          '</div>' +
        '</section>' +
      '</div>'
    );
  }

  // =========================================================================
  // 4. 법무사 등기 대행료 역경매 입찰 프로
  // =========================================================================
  function renderScrivenerBidPane() {
    var targetId = state.scrivenerBidDraft.targetId || (state.listings[0] ? state.listings[0].id : '');
    var target = state.listings.find(function (x) { return x.id === targetId; }) || state.listings[0];
    var taxMan = target && target.dealType !== '전세' ? calcAcqTaxMan(target.priceUk) : 0;
    var stampMan = target && target.priceUk >= 10 ? 35 : 15; // 인지세 근사
    var feeMan = Number(state.scrivenerBidDraft.feeMan || 32);
    var totalEstMan = taxMan + stampMan + feeMan;

    return (
      '<div class="vph-grid">' +
        '<section class="vph-card">' +
          '<div class="vph-card-head">' +
            '<h3 class="vph-card-title">⚖️ 법무사 소유권이전 등기 역경매 입찰</h3>' +
            '<span class="vph-badge is-amber">세금(고정) · 대행료(경쟁) 투명 분리</span>' +
          '</div>' +
          '<div class="vph-form-grid">' +
            '<div class="vph-field full"><label>등기 견적을 제안할 매물 선택</label><select id="vl-target">' +
              state.listings.map(function (it) {
                return '<option value="' + esc(it.id) + '"' + (target && it.id === target.id ? ' selected' : '') + '>' + esc(it.complex) + ' (' + esc(it.dealType) + ' ' + Number(it.priceUk).toFixed(1) + '억)</option>';
              }).join('') +
            '</select></div>' +
            '<div class="vph-field"><label>법무사 사무소명 (등록 법무사 필수)</label><input id="vl-office" placeholder="예: 서초밸루스법무사사무소" value="' + esc(state.scrivenerBidDraft.officeName) + '" /></div>' +
            '<div class="vph-field"><label>지방법무사회 등록번호</label><input id="vl-regno" placeholder="예: 서울중앙회 제2026-000호" value="' + esc(state.scrivenerBidDraft.regNo) + '" /></div>' +
            '<div class="vph-field full"><label>순수 등기 대행 수수료 (만 원 · 부가세 별도): <strong style="color:#2563eb;">' + feeMan + '만 원</strong></label><input id="vl-fee" type="range" min="20" max="80" step="1" value="' + feeMan + '" style="min-height:auto;padding:0;accent-color:#2563eb;" /></div>' +
            '<div class="vph-field full"><label>등기 서비스 강점 (전자등기·채권 최저 할인·잔금 현장 출장 등)</label><textarea id="vl-perk">' + esc(state.scrivenerBidDraft.perk) + '</textarea></div>' +
          '</div>' +
          '<div class="vph-kpi-grid">' +
            '<div class="vph-kpi"><span class="vph-kpi-k">고정 제세공과금 (취득세+인지세)</span><span class="vph-kpi-v">' + esc(fmtUk(taxMan + stampMan)) + '</span><span class="vph-kpi-sub">어느 법무사나 동일한 법정 세금</span></div>' +
            '<div class="vph-kpi is-accent"><span class="vph-kpi-k">제안 순수 대행료 · 총 예상</span><span class="vph-kpi-v">' + feeMan + '만 (총 ' + esc(fmtUk(totalEstMan)) + ')</span><span class="vph-kpi-sub">채권 할인액 별도 · 영수증 100% 공개</span></div>' +
          '</div>' +
          '<div class="vph-actions">' +
            '<button type="button" class="vph-btn-primary" id="vl-bid-submit">⚖️ 역경매장에 법무사 등기 견적 입찰 →</button>' +
          '</div>' +
        '</section>' +
        '<section class="vph-card">' +
          '<div class="vph-card-head"><h3 class="vph-card-title">⚖️ 왜 법무사 역경매가 혁신인가요?</h3><span class="vph-badge is-green">소비자 권리 회복</span></div>' +
          '<div class="vph-list">' +
            '<div class="vph-item"><div class="vph-item-name">1. 부동산 소개 법무사 맹목적 수락 종결</div><div class="vph-item-meta">관행적으로 중개사가 지정한 법무사에게 비싼 대행료를 내던 구조에서 벗어나, 소비자가 3~5곳의 등기 대행료를 투명하게 비교·선택합니다.</div></div>' +
            '<div class="vph-item"><div class="vph-item-name">2. 고정 세금과 순수 대행료 100% 분리 표기</div><div class="vph-item-meta">취득세·지방교육세·인지세 등 고정 공과금을 분리해 누구라도 눈속임 없이 순수 대행료만 공정하게 비교할 수 있습니다.</div></div>' +
          '</div>' +
        '</section>' +
      '</div>'
    );
  }

  function render() {
    var root = document.getElementById('valus-platform-mount');
    if (!root) return;

    var totalAgentBids = state.listings.reduce(function (s, x) { return s + (x.agentBids ? x.agentBids.length : 0); }, 0);
    var totalScrivBids = state.listings.reduce(function (s, x) { return s + (x.scrivenerBids ? x.scrivenerBids.length : 0); }, 0);

    var paneHtml = state.role === 'seller'
      ? renderSellerPane()
      : (state.role === 'agent'
        ? renderAgentBidPane()
        : (state.role === 'scrivener' ? renderScrivenerBidPane() : renderAuctionPane()));

    root.innerHTML =
      '<div class="vph-shell">' +
        '<div class="vph-hero">' +
          '<div class="vph-hero-top">' +
            '<div>' +
              '<span class="vph-kicker">VALUS AUCTION · 3D 집 직등록 & 중개사·법무사 수수료 역경매</span>' +
              '<h2>매도자 3D 집 직등록 · 중개사·법무사 수수료 역경매 플랫폼</h2>' +
              '<p class="vph-hero-sub">매도자가 집 영상을 올려 3D 집을 직접 공개하면, 공인중개사와 법무사가 법정 한도 이하로 경쟁 입찰합니다. 소비자가 가장 저렴하고 신뢰할 수 있는 중개사·법무사를 직접 선택하세요.</p>' +
            '</div>' +
            '<div class="vph-stat-strip">' +
              '<div class="vph-stat-pill"><span class="vph-stat-k">3D 역경매 매물</span><span class="vph-stat-v">' + state.listings.length + '건</span></div>' +
              '<div class="vph-stat-pill"><span class="vph-stat-k">중개사 입찰</span><span class="vph-stat-v">' + totalAgentBids + '건</span></div>' +
              '<div class="vph-stat-pill"><span class="vph-stat-k">법무사 입찰</span><span class="vph-stat-v">' + totalScrivBids + '건</span></div>' +
            '</div>' +
          '</div>' +
          '<div class="vph-role-bar" role="tablist" aria-label="4자 역경매 플랫폼 역할 전환">' +
            '<button type="button" class="vph-role-btn' + (state.role === 'auction' ? ' active' : '') + '" data-vph-role="auction"><span>🔨 수수료 역경매장</span><small>3D 집 · 중개사/법무사 선택</small></button>' +
            '<button type="button" class="vph-role-btn' + (state.role === 'seller' ? ' active' : '') + '" data-vph-role="seller"><span>🏠 매도자 직등록·3D</span><small>영상→3D 집 · 실수령 정산</small></button>' +
            '<button type="button" class="vph-role-btn' + (state.role === 'agent' ? ' active' : '') + '" data-vph-role="agent"><span>🤝 공인중개사 입찰</span><small>0원 광고 · 수수료 경쟁 제안</small></button>' +
            '<button type="button" class="vph-role-btn' + (state.role === 'scrivener' ? ' active' : '') + '" data-vph-role="scrivener"><span>⚖️ 법무사 등기 입찰</span><small>등기 대행료 투명 경쟁</small></button>' +
          '</div>' +
        '</div>' +
        paneHtml +
        '<div class="vph-legal">' +
          '※ <strong>법무·안전 고지:</strong> Valus Lab 역경매 플랫폼은 매도자·매수자·개업공인중개사·등록법무사 간의 투명한 조건·견적 비교와 3D 공간 프리뷰를 지원하는 100% 무료 소프트웨어 도구이며, 플랫폼 자체는 중개행위·등기대행·수수료 수취를 하지 않습니다. 중개수수료는 공인중개사법상 법정 상한 범위 내에서 당사자 간 합의로 결정되며, 실제 계약·표시광고·등기 책임은 등록된 개업공인중개사·법무사 및 거래 당사자에게 있습니다. 모든 입력 및 영상 프리뷰는 브라우저 로컬에서만 처리됩니다.' +
        '</div>' +
      '</div>';

    bindEvents(root);
  }

  function bindEvents(root) {
    root.querySelectorAll('[data-vph-role]').forEach(function (btn) {
      btn.onclick = function () { state.role = btn.getAttribute('data-vph-role'); render(); };
    });
    root.querySelectorAll('[data-vph-flt]').forEach(function (btn) {
      btn.onclick = function () { state.filter = btn.getAttribute('data-vph-flt'); render(); };
    });
    root.querySelectorAll('[data-vph-3d]').forEach(function (btn) {
      btn.onclick = function () {
        var it = state.listings.find(function (x) { return x.id === btn.getAttribute('data-vph-3d'); });
        if (it) open3DViewerModal(it);
      };
    });
    root.querySelectorAll('[data-vph-sheet]').forEach(function (btn) {
      btn.onclick = function () {
        var it = state.listings.find(function (x) { return x.id === btn.getAttribute('data-vph-sheet'); });
        if (it) openBriefingSheet(it);
      };
    });
    root.querySelectorAll('[data-go-bid-agent]').forEach(function (btn) {
      btn.onclick = function () {
        state.agentBidDraft.targetId = btn.getAttribute('data-go-bid-agent');
        state.role = 'agent';
        render();
      };
    });
    root.querySelectorAll('[data-go-bid-scriv]').forEach(function (btn) {
      btn.onclick = function () {
        state.scrivenerBidDraft.targetId = btn.getAttribute('data-go-bid-scriv');
        state.role = 'scrivener';
        render();
      };
    });
    root.querySelectorAll('[data-pick-agent]').forEach(function (btn) {
      btn.onclick = function () {
        var parts = btn.getAttribute('data-pick-agent').split('|');
        var it = state.listings.find(function (x) { return x.id === parts[0]; });
        if (it) {
          it.pickedAgentId = it.pickedAgentId === parts[1] ? '' : parts[1];
          saveStored(LISTINGS_KEY, state.listings);
          render();
          if (it.pickedAgentId && typeof window.showValusToast === 'function') {
            window.showValusToast('🤝 선택하신 공인중개사 견적이 채택되었습니다!');
          }
        }
      };
    });
    root.querySelectorAll('[data-pick-scriv]').forEach(function (btn) {
      btn.onclick = function () {
        var parts = btn.getAttribute('data-pick-scriv').split('|');
        var it = state.listings.find(function (x) { return x.id === parts[0]; });
        if (it) {
          it.pickedScrivenerId = it.pickedScrivenerId === parts[1] ? '' : parts[1];
          saveStored(LISTINGS_KEY, state.listings);
          render();
          if (it.pickedScrivenerId && typeof window.showValusToast === 'function') {
            window.showValusToast('⚖️ 선택하신 법무사 등기 견적이 채택되었습니다!');
          }
        }
      };
    });

    // 매도자 3D 스튜디오 이벤트
    if (state.role === 'seller') {
      bind3DStageInteraction(root);
      var vInp = document.getElementById('vs-video-inp');
      if (vInp) {
        vInp.onchange = function () {
          var f = vInp.files && vInp.files[0];
          if (!f) return;
          if (state.uploadedVideoUrl) { try { URL.revokeObjectURL(state.uploadedVideoUrl); } catch (e) {} }
          state.uploadedVideoUrl = URL.createObjectURL(f);
          state.uploadedVideoName = f.name;
          render();
          if (typeof window.showValusToast === 'function') window.showValusToast('🧊 업로드한 집 영상과 3D 공간 모델이 즉시 연동되었습니다!');
        };
      }
      var syncSeller = function () {
        state.sellerDraft = {
          complex: (document.getElementById('vs-complex') || {}).value || '',
          region: (document.getElementById('vs-region') || {}).value || '',
          askUk: Number((document.getElementById('vs-ask') || {}).value) || 0,
          buyUk: Number((document.getElementById('vs-buy') || {}).value) || 0,
          areaSqm: Number((document.getElementById('vs-area') || {}).value) || 84,
          loanUk: Number((document.getElementById('vs-loan') || {}).value) || 0,
          holdYears: Number((document.getElementById('vs-years') || {}).value) || 0,
          oneHome: (document.getElementById('vs-onehome') || {}).value || '1',
          floor: '중층 · 협의',
          note: (document.getElementById('vs-note') || {}).value || ''
        };
      };
      ['vs-ask', 'vs-buy', 'vs-loan', 'vs-years', 'vs-onehome', 'vs-area'].forEach(function (fid) {
        var el = document.getElementById(fid);
        if (el) el.onchange = function () { syncSeller(); render(); };
      });
      var pubS = document.getElementById('vs-publish-btn');
      if (pubS) {
        pubS.onclick = function () {
          syncSeller();
          var d = state.sellerDraft;
          if (!d.complex || d.askUk <= 0) {
            if (typeof window.showValusToast === 'function') window.showValusToast('단지명과 희망 매도가를 입력해 주세요.');
            return;
          }
          state.listings.unshift({
            id: 'auc_' + Date.now(),
            isDemo: false,
            role: 'seller',
            dealType: '매매',
            complex: d.complex,
            region: d.region || '수도권',
            areaSqm: d.areaSqm,
            floor: d.floor,
            priceUk: d.askUk,
            jeonseUk: Number((d.askUk * 0.52).toFixed(1)),
            officeName: '매도자 직접 등록 · 3D 집 구현',
            regNo: '집주인 직접 등재',
            has3D: true,
            videoUrl: state.uploadedVideoUrl || '',
            videoName: state.uploadedVideoName || ('전용 ' + d.areaSqm + '㎡ 3D 공간 모델'),
            note: d.note,
            createdAt: new Date().toISOString().slice(0, 10),
            pickedAgentId: '',
            pickedScrivenerId: '',
            agentBids: [],
            scrivenerBids: []
          });
          saveStored(LISTINGS_KEY, state.listings);
          state.role = 'auction';
          render();
          if (typeof window.showValusToast === 'function') window.showValusToast('🔨 3D 집 매물이 수수료 역경매장에 등록되었습니다!');
        };
      }
    }

    // 공인중개사 입찰 이벤트
    if (state.role === 'agent') {
      var syncA = function () {
        state.agentBidDraft = {
          targetId: (document.getElementById('va-target') || {}).value || '',
          officeName: (document.getElementById('va-office') || {}).value || '',
          regNo: (document.getElementById('va-regno') || {}).value || '',
          ratePct: Number((document.getElementById('va-rate') || {}).value) || 0.30,
          perk: (document.getElementById('va-perk') || {}).value || ''
        };
      };
      ['va-target', 'va-rate'].forEach(function (fid) {
        var el = document.getElementById(fid);
        if (el) el.onchange = function () { syncA(); render(); };
      });
      var subA = document.getElementById('va-bid-submit');
      if (subA) {
        subA.onclick = function () {
          syncA();
          var d = state.agentBidDraft;
          var it = state.listings.find(function (x) { return x.id === d.targetId; }) || state.listings[0];
          if (!it) return;
          it.agentBids = it.agentBids || [];
          it.agentBids.push({
            id: 'ab_' + Date.now(),
            office: d.officeName || '등록 개업공인중개사사무소',
            regNo: d.regNo || '개설등록번호 확인',
            ratePct: d.ratePct,
            perk: d.perk || '법정 상한 이하 수수료 경쟁 제안',
            rating: '5.0'
          });
          saveStored(LISTINGS_KEY, state.listings);
          state.role = 'auction';
          render();
          if (typeof window.showValusToast === 'function') window.showValusToast('🤝 공인중개사 수수료 입찰(' + d.ratePct.toFixed(2) + '%)이 등록되었습니다!');
        };
      }
      var shA = document.getElementById('va-sheet-btn');
      if (shA) {
        shA.onclick = function () {
          syncA();
          var it = state.listings.find(function (x) { return x.id === state.agentBidDraft.targetId; }) || state.listings[0];
          if (it) openBriefingSheet(it);
        };
      }
    }

    // 법무사 등기 입찰 이벤트
    if (state.role === 'scrivener') {
      var syncL = function () {
        state.scrivenerBidDraft = {
          targetId: (document.getElementById('vl-target') || {}).value || '',
          officeName: (document.getElementById('vl-office') || {}).value || '',
          regNo: (document.getElementById('vl-regno') || {}).value || '',
          feeMan: Number((document.getElementById('vl-fee') || {}).value) || 32,
          perk: (document.getElementById('vl-perk') || {}).value || ''
        };
      };
      ['vl-target', 'vl-fee'].forEach(function (fid) {
        var el = document.getElementById(fid);
        if (el) el.onchange = function () { syncL(); render(); };
      });
      var subL = document.getElementById('vl-bid-submit');
      if (subL) {
        subL.onclick = function () {
          syncL();
          var d = state.scrivenerBidDraft;
          var it = state.listings.find(function (x) { return x.id === d.targetId; }) || state.listings[0];
          if (!it) return;
          it.scrivenerBids = it.scrivenerBids || [];
          it.scrivenerBids.push({
            id: 'sb_' + Date.now(),
            office: d.officeName || '등록 법무사사무소',
            regNo: d.regNo || '법무사회 등록번호 확인',
            feeMan: d.feeMan,
            perk: d.perk || '전자등기 당일 접수 · 채권 최저 할인',
            rating: '5.0'
          });
          saveStored(LISTINGS_KEY, state.listings);
          state.role = 'auction';
          render();
          if (typeof window.showValusToast === 'function') window.showValusToast('⚖️ 법무사 등기 대행료 입찰(' + d.feeMan + '만 원)이 등록되었습니다!');
        };
      }
    }
  }

  function mount(initialRole) {
    state.listings = loadStored(LISTINGS_KEY, DEMO_LISTINGS);
    state.requests = loadStored(REQUESTS_KEY, DEMO_REQUESTS);
    if (initialRole && ['auction', 'seller', 'agent', 'scrivener'].indexOf(initialRole) !== -1) {
      state.role = initialRole;
    } else {
      state.role = 'auction';
    }
    render();
  }

  window.ValusPlatformHub = {
    mount: mount,
    setRole: function (r) { state.role = r; render(); },
    open3DViewerModal: open3DViewerModal,
    openBriefingSheet: openBriefingSheet
  };
})();
