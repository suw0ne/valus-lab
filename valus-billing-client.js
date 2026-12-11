/**
 * VALUS 자체 결제·구독 권한 클라이언트 SDK (웹 + Capacitor 앱 공용 · 0원)
 * - 기본 상태(`apiBase: ''`)에서는 로컬 프리뷰/대기 모드로 안전하게 동작하며,
 *   Cloudflare Worker URL 및 PG 가맹점 키가 활성화되면 즉시 실결제/권한 동기화로 전환된다.
 * - 보안: 카드정보 직접 입력 0%, 외부 미승인 결제창 호출 0%, 인라인 onclick 0%.
 */
(function () {
  'use strict';

  var STORAGE_SESSION_KEY = 'valus_billing_session_v1';
  var STORAGE_CACHE_KEY = 'valus_entitlement_cache_v1';

  var config = {
    apiBase: '', // 배포 후 예: 'https://valus-billing-api.<account>.workers.dev'
    mode: 'preview', // 'preview' | 'sandbox' | 'live'
    plans: {
      PRO_MONTHLY: { priceKrw: 5900, label: '월 5,900원 (언제든 해지)' },
      PRO_YEARLY: { priceKrw: 59000, label: '연 59,000원 (2개월 무료)' }
    }
  };

  function isNativeApp() {
    return Boolean(window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform());
  }

  function readToken() {
    try {
      return window.localStorage.getItem(STORAGE_SESSION_KEY) || '';
    } catch (e) {
      return '';
    }
  }

  function readCachedEntitlement() {
    try {
      var raw = window.localStorage.getItem(STORAGE_CACHE_KEY);
      if (!raw) return { tier: 'FREE', features: [] };
      var parsed = JSON.parse(raw);
      if (parsed && parsed.expiresAt && Date.now() > Date.parse(parsed.expiresAt)) {
        return { tier: 'FREE', features: [] };
      }
      return parsed || { tier: 'FREE', features: [] };
    } catch (e) {
      return { tier: 'FREE', features: [] };
    }
  }

  function saveCachedEntitlement(ent) {
    try {
      window.localStorage.setItem(STORAGE_CACHE_KEY, JSON.stringify(ent));
    } catch (e) {}
  }

  async function syncEntitlements() {
    if (!config.apiBase) {
      return readCachedEntitlement();
    }
    var token = readToken();
    if (!token) {
      var freeState = { authenticated: false, tier: 'FREE', features: [] };
      saveCachedEntitlement(freeState);
      return freeState;
    }
    var resp = await fetch(config.apiBase + '/api/entitlements/me', {
      method: 'GET',
      headers: { Authorization: 'Bearer ' + token }
    });
    if (!resp.ok) {
      return readCachedEntitlement();
    }
    var data = await resp.json();
    saveCachedEntitlement(data);
    window.dispatchEvent(new CustomEvent('valus:entitlement-updated', { detail: data }));
    return data;
  }

  async function startCheckout(planCode) {
    var plan = config.plans[planCode];
    if (!plan) {
      return { ok: false, reason: 'INVALID_PLAN' };
    }
    // 스토어 정책 준수: 네이티브 앱 내부에서는 외부 웹 PG 대신 스토어 IAP 브릿지 경로 분기
    if (isNativeApp()) {
      return {
        ok: false,
        channel: 'native_iap_required',
        message: '모바일 앱에서는 Google Play / App Store 인앱결제 연동 후 바로 이용할 수 있습니다.'
      };
    }
    if (!config.apiBase || config.mode === 'preview') {
      return {
        ok: false,
        channel: 'pg_onboarding_pending',
        message: '자체 결제 오픈 준비 중입니다 (PG 가맹 심사 완료 즉시 1초 자동 해제로 개통됩니다).'
      };
    }
    return {
      ok: true,
      channel: 'web_pg_ready',
      planCode: planCode,
      amountKrw: plan.priceKrw
    };
  }

  window.ValusBilling = {
    configure: function (opts) {
      if (!opts || typeof opts !== 'object') return;
      if (typeof opts.apiBase === 'string') config.apiBase = opts.apiBase.replace(/\/$/, '');
      if (typeof opts.mode === 'string') config.mode = opts.mode;
    },
    getPlans: function () {
      return config.plans;
    },
    getCachedStatus: readCachedEntitlement,
    hasFeature: function (featureKey) {
      var st = readCachedEntitlement();
      return st.tier === 'PRO' && Array.isArray(st.features) && st.features.indexOf(featureKey) !== -1;
    },
    syncEntitlements: syncEntitlements,
    startCheckout: startCheckout
  };
})();
