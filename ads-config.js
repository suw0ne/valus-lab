/**
 * VALUS LAB 중앙 광고 배너 제어 모듈 (Google AdSense · Kakao AdFit 듀얼 프로바이더)
 *
 * 설계 원칙:
 * 1. 승인 전(`enabled: false`): 모든 `.ad-zone`을 `hidden` 유지해 1px 빈 공간이나 저급한 플레이스홀더를 절대 노출하지 않는다.
 * 2. 국내 1차 현금화 가속: Google AdSense 심사 대기 기간에도 심사가 빠른 Kakao AdFit(`provider: 'adfit'`)으로
 *    메인(index.html) 2-Zone + 정적 리서치 아티클(briefings/*.html) 2-Zone 전체 수익화를 즉시 개시할 수 있다.
 * 3. `provider: 'dual'` 설정 시 존(Zone)별 `preferred` 네트워크를 자동 선택하며, 미설정 슬롯은 자동 건너뛴다.
 * 4. 팝업·인터스티셜·시뮬레이터 입력 방해 배너는 영구 금지하며 CLS 0 예약 높이와 SPONSORED 프레임을 강제한다.
 */
(function initValusAds() {
  window.VALUS_ADS_CONFIG = {
    enabled: false, // AdSense 또는 Kakao AdFit 심사 승인 후 true로 전환
    provider: 'adfit', // 'adfit' | 'adsense' | 'dual' (승인 빠른 Kakao AdFit 우선 권장)
    adsenseClient: '', // 예: 'ca-pub-XXXXXXXXXXXXXXXX'
    slots: {
      'valus-brief-mid': {
        preferred: 'adfit',
        slotId: '', // AdSense data-ad-slot
        format: 'horizontal',
        adfitUnitPc: '', // 예: 'DAN-XXXXXXXXXXXXXXXX' (728x90)
        adfitUnitMobile: '', // 예: 'DAN-YYYYYYYYYYYYYYYY' (320x100)
        minHeight: 104,
        label: 'SPONSORED · 브리핑 파트너'
      },
      'valus-sim-bottom': {
        preferred: 'adsense',
        slotId: '',
        format: 'auto',
        adfitUnitPc: '',
        adfitUnitMobile: '',
        minHeight: 112,
        label: 'SPONSORED · 금융 리서치 파트너'
      },
      'valus-article-top': {
        preferred: 'adfit',
        slotId: '',
        format: 'fluid',
        adfitUnitPc: '',
        adfitUnitMobile: '',
        minHeight: 112,
        label: 'SPONSORED'
      },
      'valus-article-bottom': {
        preferred: 'adsense',
        slotId: '',
        format: 'autorelaxed',
        adfitUnitPc: '',
        adfitUnitMobile: '',
        minHeight: 140,
        label: 'SPONSORED · 추천 정보'
      }
    }
  };

  function ensureAdSenseScript(client) {
    if (!client || document.querySelector('script[data-valus-adsense]')) return;
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + encodeURIComponent(client);
    s.crossOrigin = 'anonymous';
    s.setAttribute('data-valus-adsense', '1');
    document.head.appendChild(s);
  }

  function ensureAdFitScript() {
    if (document.querySelector('script[data-valus-adfit]')) return;
    var s = document.createElement('script');
    s.async = true;
    s.type = 'text/javascript';
    s.src = 'https://t1.daumcdn.net/kas/static/ba.min.js';
    s.setAttribute('data-valus-adfit', '1');
    document.head.appendChild(s);
  }

  function renderAdSenseZone(zone, cfg, meta) {
    if (!cfg.adsenseClient || !meta.slotId) return false;
    ensureAdSenseScript(cfg.adsenseClient);
    zone.hidden = false;
    zone.style.minHeight = (meta.minHeight || 104) + 'px';
    zone.innerHTML =
      '<div class="ad-zone-label">' + (meta.label || 'SPONSORED') + '</div>' +
      '<ins class="adsbygoogle" style="display:block" ' +
        'data-ad-client="' + cfg.adsenseClient + '" ' +
        'data-ad-slot="' + meta.slotId + '" ' +
        'data-ad-format="' + (meta.format || 'auto') + '" ' +
        'data-full-width-responsive="true"></ins>';
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch (e) {}
    return true;
  }

  function renderAdFitZone(zone, meta) {
    var isDesktop = (window.innerWidth || 375) >= 768;
    var unit = isDesktop
      ? (meta.adfitUnitPc || meta.adfitUnitMobile)
      : (meta.adfitUnitMobile || meta.adfitUnitPc);
    if (!unit) return false;

    var w = isDesktop && meta.adfitUnitPc ? 728 : 320;
    var h = isDesktop && meta.adfitUnitPc ? 90 : 100;
    zone.hidden = false;
    zone.style.minHeight = Math.max(meta.minHeight || 104, h + 24) + 'px';
    zone.innerHTML =
      '<div class="ad-zone-label">' + (meta.label || 'SPONSORED') + '</div>' +
      '<div style="display:flex;justify-content:center;width:100%;overflow:hidden;">' +
        '<ins class="kakao_ad_area" style="display:none;" ' +
          'data-ad-unit="' + unit + '" ' +
          'data-ad-width="' + w + '" ' +
          'data-ad-height="' + h + '"></ins>' +
      '</div>';
    return true;
  }

  function mountAllZones(cfg) {
    var adfitMounted = false;
    var zones = document.querySelectorAll('.ad-zone[data-ad-slot]');
    zones.forEach(function (zone) {
      var key = zone.getAttribute('data-ad-slot');
      var meta = cfg.slots && cfg.slots[key];
      if (!meta) return;

      var mode = cfg.provider === 'dual' ? (meta.preferred || 'adfit') : cfg.provider;
      var ok = false;
      if (mode === 'adsense') {
        ok = renderAdSenseZone(zone, cfg, meta);
        if (!ok && cfg.provider === 'dual') {
          ok = renderAdFitZone(zone, meta);
          if (ok) adfitMounted = true;
        }
      } else if (mode === 'adfit') {
        ok = renderAdFitZone(zone, meta);
        if (ok) adfitMounted = true;
        if (!ok && cfg.provider === 'dual') {
          renderAdSenseZone(zone, cfg, meta);
        }
      }
    });
    if (adfitMounted) ensureAdFitScript();
  }

  document.addEventListener('DOMContentLoaded', function () {
    var cfg = window.VALUS_ADS_CONFIG;
    if (!cfg || !cfg.enabled) return;
    mountAllZones(cfg);
  });
})();
