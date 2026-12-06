/**
 * VALUS LAB 중앙 광고 배너 제어 모듈 (Google AdSense · Kakao AdFit 공용)
 *
 * 설계 원칙:
 * 1. 승인 전(`enabled: false`): 모든 `.ad-zone`을 `hidden` 유지해 1px 빈 공간이나 저급한 플레이스홀더를 절대 노출하지 않는다.
 * 2. 승인 후(`enabled: true`): `adsenseClient` 및 슬롯 ID를 기입하면 메인(index.html) 2-Zone +
 *    정적 리서치 아티클(briefings/*.html) 2-Zone 전체에 절제된 에디토리얼 프레임(CLS 0 예약 높이 + SPONSORED 라벨)으로 일괄 활성화한다.
 * 3. 팝업·인터스티셜·시뮬레이터 입력 방해 배너는 영구 금지한다.
 */
(function initValusAds() {
  window.VALUS_ADS_CONFIG = {
    enabled: false, // Google AdSense 또는 Kakao AdFit 심사 승인 후 true로 전환
    provider: 'adsense', // 'adsense' | 'adfit'
    adsenseClient: '', // 예: 'ca-pub-XXXXXXXXXXXXXXXX'
    slots: {
      'valus-brief-mid': { slotId: '', format: 'horizontal', minHeight: 104, label: 'SPONSORED · 브리핑 파트너' },
      'valus-sim-bottom': { slotId: '', format: 'auto', minHeight: 112, label: 'SPONSORED · 금융 리서치 파트너' },
      'valus-article-top': { slotId: '', format: 'fluid', minHeight: 112, label: 'SPONSORED' },
      'valus-article-bottom': { slotId: '', format: 'autorelaxed', minHeight: 140, label: 'SPONSORED · 추천 정보' }
    }
  };

  function mountAdSense(cfg) {
    if (!cfg.adsenseClient) return;
    if (!document.querySelector('script[data-valus-adsense]')) {
      var s = document.createElement('script');
      s.async = true;
      s.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + encodeURIComponent(cfg.adsenseClient);
      s.crossOrigin = 'anonymous';
      s.setAttribute('data-valus-adsense', '1');
      document.head.appendChild(s);
    }

    var zones = document.querySelectorAll('.ad-zone[data-ad-slot]');
    zones.forEach(function (zone) {
      var key = zone.getAttribute('data-ad-slot');
      var meta = cfg.slots[key];
      if (!meta || !meta.slotId) return;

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
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    var cfg = window.VALUS_ADS_CONFIG;
    if (!cfg || !cfg.enabled) return;
    if (cfg.provider === 'adsense') {
      mountAdSense(cfg);
    }
  });
})();
