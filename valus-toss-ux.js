/**
 * VALUS LAB v52.0 — 첫 화면 6대 킬러 쇼케이스 벤토 & 토스 30초 마법사 (valus-toss-ux.js)
 * - 중복 구형 섹션을 없애고 첫 화면에 6대 핵심 기능(호갱노노 지도·3D 수수료 역경매·30초 한도/3대세금·
 *   토스증권 주식/채권·업비트 김프/캔들차트·5대 1위 앱 워크벤치)을 라이브 수치 미리보기와 함께 배치
 * - 1줄 슬림 내 자산 바(🙈 숨기기 토글) + 토스식 1화면 1질문 30초 내집마련 한도 마법사
 */
(function () {
  'use strict';

  if (window.ValusTossUX) return;

  var PRIVACY_KEY = 'valus_toss_hide_money_v1';
  var NW_KEY = 'valus_vsl_networth_v1';
  var DIV_KEY = 'valus_vsl_dividend_v1';

  var state = {
    hideMoney: false,
    macro: null,
    wizStep: 1,
    wizIncome: 9000,
    wizCash: 25000,
    wizDebt: 0
  };

  function esc(v) {
    if (window.ValusSecurity && typeof window.ValusSecurity.escHtml === 'function') {
      return window.ValusSecurity.escHtml(v);
    }
    return String(v == null ? '' : v).replace(/[&<>"'`]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' }[c];
    });
  }

  function readJson(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      if (!raw) return fallback;
      if (window.ValusSecurity && window.ValusSecurity.safeJsonParse) {
        return window.ValusSecurity.safeJsonParse(raw, fallback) || fallback;
      }
      return JSON.parse(raw);
    } catch (e) {
      return fallback;
    }
  }

  function fmtMan(v) {
    var n = Math.round(Number(v) || 0);
    var sign = n < 0 ? '-' : '';
    var a = Math.abs(n);
    if (a >= 10000) {
      var eok = Math.floor(a / 10000);
      var rem = a % 10000;
      return sign + eok.toLocaleString('ko-KR') + '억' + (rem > 0 ? ' ' + rem.toLocaleString('ko-KR') + '만' : '');
    }
    return sign + a.toLocaleString('ko-KR') + '만';
  }

  function maskMoney(txt) {
    return state.hideMoney ? '금액 숨김' : txt;
  }

  function getPortfolioSummary() {
    var nw = readJson(NW_KEY, {
      items: [
        { cat: 'estate', amt: 95000 },
        { cat: 'stock', amt: 8500 },
        { cat: 'cash', amt: 5500 },
        { cat: 'crypto', amt: 1500 },
        { cat: 'debt', amt: 44500 }
      ]
    });
    var sums = { estate: 0, stock: 0, cash: 0, crypto: 0, debt: 0 };
    (nw.items || []).forEach(function (it) {
      if (sums[it.cat] !== undefined) sums[it.cat] += Math.max(0, Number(it.amt) || 0);
    });
    var gross = sums.estate + sums.stock + sums.cash + sums.crypto;
    var net = gross - sums.debt;

    var div = readJson(DIV_KEY, {
      items: [
        { amt: 4000, yieldPct: 3.5 },
        { amt: 2500, yieldPct: 7.2 },
        { amt: 2000, yieldPct: 5.5 },
        { amt: 3000, yieldPct: 4.3 },
        { amt: 2000, yieldPct: 4.0 },
        { amt: 5000, yieldPct: 4.8 }
      ]
    });
    var annualDiv = 0;
    (div.items || []).forEach(function (it) {
      annualDiv += (Number(it.amt) || 0) * ((Number(it.yieldPct) || 0) / 100) * 0.846;
    });
    return {
      net: net,
      gross: gross,
      monthlyDiv: Math.round((annualDiv / 12) * 10) / 10
    };
  }

  function calcSafeBuyPower(incomeMan, cashMan, existingDebtMan) {
    var stressRate = (4.2 + 1.5) / 100 / 12;
    var n = 360;
    var existingAnnual = existingDebtMan * 0.068;
    var maxAnnualPmt = Math.max(0, incomeMan * 0.40 - existingAnnual);
    var maxMonthly = maxAnnualPmt / 12;
    var factor = (stressRate * Math.pow(1 + stressRate, n)) / (Math.pow(1 + stressRate, n) - 1);
    var maxLoan = Math.round(maxMonthly / factor);
    var safeMaxPrice = Math.round((cashMan + maxLoan) * 0.96);
    return { maxLoan: maxLoan, safeMaxPrice: safeMaxPrice };
  }

  function ensureWizardModal() {
    var bd = document.getElementById('vtoss-modal-bd');
    if (bd) return bd;
    bd = document.createElement('div');
    bd.id = 'vtoss-modal-bd';
    bd.className = 'vtoss-modal-bd';
    bd.setAttribute('role', 'dialog');
    bd.setAttribute('aria-modal', 'true');
    bd.setAttribute('aria-label', '30초 내집마련 한도 마법사');
    bd.innerHTML = '<div class="vtoss-modal" id="vtoss-modal"></div>';
    bd.addEventListener('click', function (e) {
      if (e.target === bd) closeWizard();
    });
    document.body.appendChild(bd);
    return bd;
  }

  function closeWizard() {
    var bd = document.getElementById('vtoss-modal-bd');
    if (bd) bd.classList.remove('open');
  }

  function renderWizard() {
    var bd = ensureWizardModal();
    var box = document.getElementById('vtoss-modal');
    if (!box) return;

    var step = state.wizStep;
    var pct = step === 1 ? 33 : (step === 2 ? 66 : (step === 3 ? 90 : 100));

    if (step === 1) {
      box.innerHTML =
        '<div class="vtoss-progress"><div class="vtoss-progress-bar" style="width:' + pct + '%"></div></div>' +
        '<h3 class="vtoss-step-q">세전 연봉(부부 합산)이<br/>얼마인가요?</h3>' +
        '<p class="vtoss-step-hint">입력값은 서버로 전송되지 않고 이 기기에서만 계산돼요.</p>' +
        '<div class="vtoss-big-input-wrap">' +
          '<input type="number" id="vt-wiz-inp" class="vtoss-big-input" value="' + state.wizIncome + '" step="500" min="0" inputmode="numeric" />' +
          '<span class="vtoss-big-unit">만원</span>' +
        '</div>' +
        '<div class="vtoss-add-pills">' +
          '<button type="button" class="vtoss-pill-add" data-add="1000">+1,000만</button>' +
          '<button type="button" class="vtoss-pill-add" data-add="3000">+3,000만</button>' +
          '<button type="button" class="vtoss-pill-add" data-set="6000">6,000만</button>' +
          '<button type="button" class="vtoss-pill-add" data-set="12000">1.2억</button>' +
        '</div>' +
        '<div class="vtoss-modal-actions">' +
          '<button type="button" class="vtoss-btn-sub" id="vt-wiz-close">닫기</button>' +
          '<button type="button" class="vtoss-btn-primary" id="vt-wiz-next">다음</button>' +
        '</div>';
    } else if (step === 2) {
      box.innerHTML =
        '<div class="vtoss-progress"><div class="vtoss-progress-bar" style="width:' + pct + '%"></div></div>' +
        '<h3 class="vtoss-step-q">지금 바로 쓸 수 있는<br/>현금은 얼마인가요?</h3>' +
        '<p class="vtoss-step-hint">예·적금, 주식, 현재 전세 보증금 회수액을 합산해 보세요.</p>' +
        '<div class="vtoss-big-input-wrap">' +
          '<input type="number" id="vt-wiz-inp" class="vtoss-big-input" value="' + state.wizCash + '" step="1000" min="0" inputmode="numeric" />' +
          '<span class="vtoss-big-unit">만원</span>' +
        '</div>' +
        '<div class="vtoss-add-pills">' +
          '<button type="button" class="vtoss-pill-add" data-add="5000">+5,000만</button>' +
          '<button type="button" class="vtoss-pill-add" data-add="10000">+1억</button>' +
          '<button type="button" class="vtoss-pill-add" data-set="20000">2억</button>' +
          '<button type="button" class="vtoss-pill-add" data-set="40000">4억</button>' +
        '</div>' +
        '<div class="vtoss-modal-actions">' +
          '<button type="button" class="vtoss-btn-sub" id="vt-wiz-prev">이전</button>' +
          '<button type="button" class="vtoss-btn-primary" id="vt-wiz-next">다음</button>' +
        '</div>';
    } else if (step === 3) {
      box.innerHTML =
        '<div class="vtoss-progress"><div class="vtoss-progress-bar" style="width:' + pct + '%"></div></div>' +
        '<h3 class="vtoss-step-q">유지할 기존 신용·마통<br/>대출이 있나요?</h3>' +
        '<p class="vtoss-step-hint">없다면 0만원 그대로 두고 바로 결과를 확인하세요.</p>' +
        '<div class="vtoss-big-input-wrap">' +
          '<input type="number" id="vt-wiz-inp" class="vtoss-big-input" value="' + state.wizDebt + '" step="500" min="0" inputmode="numeric" />' +
          '<span class="vtoss-big-unit">만원</span>' +
        '</div>' +
        '<div class="vtoss-add-pills">' +
          '<button type="button" class="vtoss-pill-add" data-set="0">없음 (0원)</button>' +
          '<button type="button" class="vtoss-pill-add" data-add="3000">+3,000만</button>' +
          '<button type="button" class="vtoss-pill-add" data-add="5000">+5,000만</button>' +
          '<button type="button" class="vtoss-pill-add" data-set="10000">1억</button>' +
        '</div>' +
        '<div class="vtoss-modal-actions">' +
          '<button type="button" class="vtoss-btn-sub" id="vt-wiz-prev">이전</button>' +
          '<button type="button" class="vtoss-btn-primary" id="vt-wiz-next">내 한도 확인하기</button>' +
        '</div>';
    } else {
      var res = calcSafeBuyPower(state.wizIncome, state.wizCash, state.wizDebt);
      box.innerHTML =
        '<div class="vtoss-progress"><div class="vtoss-progress-bar" style="width:100%;background:#027a48;"></div></div>' +
        '<div style="font-size:0.78rem;font-weight:800;color:#3182f6;margin-bottom:6px;">2026 스트레스 DSR 3단계 기준</div>' +
        '<h3 class="vtoss-step-q">최대 <span style="color:#3182f6;">' + fmtMan(res.safeMaxPrice) + '원</span><br/>아파트까지 안전해요</h3>' +
        '<p class="vtoss-step-hint">취득세·중개비(약 4%)를 따로 빼둔 안전한 매수 상한가예요.</p>' +
        '<div style="background:#f9fafb;border-radius:16px;padding:14px 16px;margin-bottom:18px;display:flex;flex-direction:column;gap:8px;font-size:0.86rem;">' +
          '<div style="display:flex;justify-content:space-between;"><span style="color:#6b7684;">내 보유 현금</span><strong>' + fmtMan(state.wizCash) + '원</strong></div>' +
          '<div style="display:flex;justify-content:space-between;"><span style="color:#6b7684;">DSR 주담대 최대 한도</span><strong style="color:#3182f6;">+' + fmtMan(res.maxLoan) + '원</strong></div>' +
          '<div style="display:flex;justify-content:space-between;padding-top:8px;border-top:1px solid #e5e8eb;"><span style="color:#191f28;font-weight:800;">안전 매수 상한가</span><strong style="color:#027a48;font-size:1rem;">' + fmtMan(res.safeMaxPrice) + '원</strong></div>' +
        '</div>' +
        '<div class="vtoss-modal-actions">' +
          '<button type="button" class="vtoss-btn-sub" id="vt-wiz-reset">다시 입력</button>' +
          '<button type="button" class="vtoss-btn-primary" id="vt-wiz-go-map">이 예산 아파트 지도 보기 →</button>' +
        '</div>';
    }

    bd.classList.add('open');

    var inp = box.querySelector('#vt-wiz-inp');
    box.querySelectorAll('[data-add]').forEach(function (b) {
      b.onclick = function () { if (inp) inp.value = Math.max(0, (Number(inp.value) || 0) + Number(b.dataset.add)); };
    });
    box.querySelectorAll('[data-set]').forEach(function (b) {
      b.onclick = function () { if (inp) inp.value = Number(b.dataset.set); };
    });

    var closeBtn = box.querySelector('#vt-wiz-close');
    if (closeBtn) closeBtn.onclick = closeWizard;
    var prevBtn = box.querySelector('#vt-wiz-prev');
    if (prevBtn) prevBtn.onclick = function () { state.wizStep = Math.max(1, step - 1); renderWizard(); };
    var nextBtn = box.querySelector('#vt-wiz-next');
    if (nextBtn) {
      nextBtn.onclick = function () {
        var val = Math.max(0, Number(inp && inp.value) || 0);
        if (step === 1) state.wizIncome = val;
        else if (step === 2) state.wizCash = val;
        else if (step === 3) state.wizDebt = val;
        state.wizStep = step + 1;
        renderWizard();
      };
    }
    var resetBtn = box.querySelector('#vt-wiz-reset');
    if (resetBtn) resetBtn.onclick = function () { state.wizStep = 1; renderWizard(); };
    var goMapBtn = box.querySelector('#vt-wiz-go-map');
    if (goMapBtn) {
      goMapBtn.onclick = function () {
        closeWizard();
        var cEl = document.getElementById('dsr-cash');
        var iEl = document.getElementById('dsr-income');
        if (cEl) cEl.value = state.wizCash;
        if (iEl) iEl.value = state.wizIncome;
        if (typeof window.calcDSR === 'function') window.calcDSR();
        if (typeof window.jumpToCategory === 'function') window.jumpToCategory('map');
      };
    }
  }

  function openWizard() {
    state.wizStep = 1;
    renderWizard();
  }

  function renderFeed(host) {
    var pf = getPortfolioSummary();
    var m = state.macro && state.macro.snapshots ? state.macro.snapshots : null;
    var usdTxt = m && m.usd_krw ? Number(m.usd_krw).toLocaleString('ko-KR') + '원' : '1,318원';
    var us10Txt = m && m.us_10y ? m.us_10y + '%' : '5.08%';
    var btcTxt = m && m.btc_krw ? Math.round(m.btc_krw / 10000).toLocaleString('ko-KR') + '만' : '6,338만';
    var btcChg = m && m.btc_change_24h != null ? (m.btc_change_24h >= 0 ? '+' : '') + Number(m.btc_change_24h).toFixed(1) + '%' : '+10.3%';

    host.innerHTML =
      '<div class="vtoss-top-strip">' +
        '<div class="vtoss-strip-left">' +
          '<span class="vtoss-strip-lbl">내 순자산</span>' +
          '<strong class="vtoss-strip-amt">' + esc(maskMoney(fmtMan(pf.net) + '원')) + '</strong>' +
          '<button type="button" class="vtoss-ghost-btn" id="vtoss-privacy-btn">' + (state.hideMoney ? '👁️ 보기' : '🙈 숨기기') + '</button>' +
          '<button type="button" class="vtoss-ghost-btn" id="vtoss-edit-nw">편집</button>' +
        '</div>' +
        '<div class="vtoss-strip-right">' +
          '<span class="vtoss-live-pill">💵 환율 ' + esc(usdTxt) + '</span>' +
          '<span class="vtoss-live-pill">🇺🇸 미10Y ' + esc(us10Txt) + '</span>' +
          '<span class="vtoss-live-pill">₿ ' + esc(btcTxt) + ' (' + esc(btcChg) + ')</span>' +
          '<button type="button" class="vtoss-cta-pill" id="vtoss-wizard-open">⚡ 30초 내 한도</button>' +
        '</div>' +
      '</div>' +

      '<div class="vtoss-bento-head">' +
        '<h2 class="vtoss-bento-title">핵심 기능 바로 열기 (로그인 없음 · 100% 무료)</h2>' +
        '<span class="vtoss-bento-sub">12대 1위 앱 올인원 통합</span>' +
      '</div>' +

      '<div class="vtoss-bento-grid" role="navigation" aria-label="VALUS 6대 핵심 기능 쇼케이스">' +
        '<button type="button" class="vtoss-bento-card is-purple" data-act="map">' +
          '<div>' +
            '<div class="vtoss-bc-top"><span class="vtoss-bc-ico">🗺️</span><span class="vtoss-bc-badge">호갱노노 1:1</span></div>' +
            '<h3 class="vtoss-bc-title" style="margin-top:10px;">전국 169+ 아파트 지도</h3>' +
            '<p class="vtoss-bc-desc">보라 꼬리 가격핀 · 5년 차트 · 학원가 · 로드뷰 · 자동차/도보 임장루트</p>' +
          '</div>' +
          '<div class="vtoss-bc-chips">' +
            '<span class="vtoss-bc-chip">🔥 원베일리 46.5억</span>' +
            '<span class="vtoss-bc-chip">잠실엘스 28.4억</span>' +
          '</div>' +
          '<div class="vtoss-bc-cta"><span>아파트 지도 열기</span><span>→</span></div>' +
        '</button>' +

        '<button type="button" class="vtoss-bento-card is-navy" data-act="platform">' +
          '<div>' +
            '<div class="vtoss-bc-top"><span class="vtoss-bc-ico">🔨</span><span class="vtoss-bc-badge">4자 역경매</span></div>' +
            '<h3 class="vtoss-bc-title" style="margin-top:10px;">3D 집 직등록 · 수수료 역경매</h3>' +
            '<p class="vtoss-bc-desc">매도자 영상→3D 투어 · 중개사/법무사 경쟁 입찰 · 전세사기 10초 진단</p>' +
          '</div>' +
          '<div class="vtoss-bc-chips">' +
            '<span class="vtoss-bc-chip">중개비 -848만 절감</span>' +
            '<span class="vtoss-bc-chip">🛡️ 전세안전</span>' +
          '</div>' +
          '<div class="vtoss-bc-cta"><span>3D · 역경매장 열기</span><span>→</span></div>' +
        '</button>' +

        '<button type="button" class="vtoss-bento-card is-blue" data-act="calc">' +
          '<div>' +
            '<div class="vtoss-bc-top"><span class="vtoss-bc-ico">📄</span><span class="vtoss-bc-badge">A4 PDF 출력</span></div>' +
            '<h3 class="vtoss-bc-title" style="margin-top:10px;">DSR · 청약 · 3대 세금 PDF</h3>' +
            '<p class="vtoss-bc-desc">스트레스 DSR 한도 · 청약 안전마진 · 취득/보유/양도세 통합 리포트</p>' +
          '</div>' +
          '<div class="vtoss-bc-chips">' +
            '<span class="vtoss-bc-chip">연말정산 148.5만</span>' +
            '<span class="vtoss-bc-chip">세금 A4 인쇄</span>' +
          '</div>' +
          '<div class="vtoss-bc-cta"><span>계산기 · 세금 열기</span><span>→</span></div>' +
        '</button>' +

        '<button type="button" class="vtoss-bento-card" data-act="kr">' +
          '<div>' +
            '<div class="vtoss-bc-top"><span class="vtoss-bc-ico" style="background:#fff1f2;">📈</span><span class="vtoss-bc-badge" style="background:#fff1f2;color:#e11d48;">토스증권 1:1</span></div>' +
            '<h3 class="vtoss-bc-title" style="margin-top:10px;">한국·미국 주식 · 채권 보드</h3>' +
            '<p class="vtoss-bc-desc">₩/$ 실시간 전환 · 연준 FRED 연동 · 채권 금리 ±1%p 민감도 계산</p>' +
          '</div>' +
          '<div class="vtoss-bc-chips">' +
            '<span class="vtoss-bc-chip">삼성전자 +1.5%</span>' +
            '<span class="vtoss-bc-chip">미10Y ' + esc(us10Txt) + '</span>' +
          '</div>' +
          '<div class="vtoss-bc-cta"><span>주식·채권 보드 열기</span><span>→</span></div>' +
        '</button>' +

        '<button type="button" class="vtoss-bento-card" data-act="btc">' +
          '<div>' +
            '<div class="vtoss-bc-top"><span class="vtoss-bc-ico" style="background:#fef3c7;">₿</span><span class="vtoss-bc-badge" style="background:#fef3c7;color:#b45309;">업비트 · 차트</span></div>' +
            '<h3 class="vtoss-bc-title" style="margin-top:10px;">김치프리미엄 · 캔들 차트</h3>' +
            '<p class="vtoss-bc-desc">BTC/ETH/SOL/XRP 김프 온도 게이지 · 볼린저밴드 · 이평선 · RSI</p>' +
          '</div>' +
          '<div class="vtoss-bc-chips">' +
            '<span class="vtoss-bc-chip">BTC ' + esc(btcTxt) + '</span>' +
            '<span class="vtoss-bc-chip">' + esc(btcChg) + ' · 김프 역산</span>' +
          '</div>' +
          '<div class="vtoss-bc-cta"><span>김프·캔들 차트 열기</span><span>→</span></div>' +
        '</button>' +

        '<button type="button" class="vtoss-bento-card" data-act="vsl-div">' +
          '<div>' +
            '<div class="vtoss-bc-top"><span class="vtoss-bc-ico" style="background:#ecfdf5;">💎</span><span class="vtoss-bc-badge" style="background:#ecfdf5;color:#027a48;">5대 앱 통합</span></div>' +
            '<h3 class="vtoss-bc-title" style="margin-top:10px;">배당 · 대출갈아타기 · 입주물량</h3>' +
            '<p class="vtoss-bc-desc">더리치 12월 배당 · 핀다 대출 손익분기점 · 인베스팅 FOMC · 아실 공급량</p>' +
          '</div>' +
          '<div class="vtoss-bc-chips">' +
            '<span class="vtoss-bc-chip">월배당 ' + esc(maskMoney(pf.monthlyDiv.toFixed(0) + '만')) + '</span>' +
            '<span class="vtoss-bc-chip">대출 +223만 절감</span>' +
          '</div>' +
          '<div class="vtoss-bc-cta"><span>아래 5대 도구 펼치기</span><span>↓</span></div>' +
        '</button>' +
      '</div>';

    host.querySelector('#vtoss-privacy-btn').onclick = function () {
      state.hideMoney = !state.hideMoney;
      try { localStorage.setItem(PRIVACY_KEY, state.hideMoney ? '1' : '0'); } catch (e) {}
      renderFeed(host);
    };
    host.querySelector('#vtoss-edit-nw').onclick = function () {
      if (window.ValusSuperappLeaders && window.ValusSuperappLeaders.openTab) {
        window.ValusSuperappLeaders.openTab('networth');
      }
    };
    host.querySelector('#vtoss-wizard-open').onclick = openWizard;

    host.querySelectorAll('[data-act]').forEach(function (btn) {
      btn.onclick = function () {
        var act = btn.dataset.act;
        if (act === 'wizard') openWizard();
        else if (act === 'vsl-div' && window.ValusSuperappLeaders) window.ValusSuperappLeaders.openTab('dividend');
        else if (typeof window.jumpToCategory === 'function') window.jumpToCategory(act);
      };
    });
  }

  function init() {
    var stage = document.querySelector('#slide-cover .cover-stage');
    if (!stage || document.getElementById('vtoss-home-feed')) return;

    try { state.hideMoney = localStorage.getItem(PRIVACY_KEY) === '1'; } catch (e) {}

    var host = document.createElement('div');
    host.id = 'vtoss-home-feed';
    host.className = 'vtoss-feed';
    stage.insertBefore(host, stage.firstChild);
    renderFeed(host);

    fetch('./macro_pulse.json')
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (d) {
          state.macro = d;
          renderFeed(host);
        }
      })
      .catch(function () {});

    window.addEventListener('storage', function () { renderFeed(host); });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  window.ValusTossUX = {
    openWizard: openWizard,
    refresh: function () {
      var host = document.getElementById('vtoss-home-feed');
      if (host) renderFeed(host);
    }
  };
})();
