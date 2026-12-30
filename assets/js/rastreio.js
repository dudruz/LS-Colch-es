/* Rastreamento do site LS Colchões: GA4, Google Ads e Meta Pixel, com aviso de cookies (LGPD).
   Nada grava cookie antes do "Aceitar". IDs vazios = aquela ferramenta não carrega. */
(function () {
  'use strict';
  var CFG = {
    ga4: 'G-Y6LCNFR7LL', // GA4, ex.: 'G-XXXXXXXXXX'
    ads: '',        // Google Ads, ex.: 'AW-123456789'
    adsWhats: '',   // rótulo da conversão "Clique no WhatsApp", ex.: 'AbCdEfGhIj'
    pixel: '1502008544715011' // Meta Pixel, ex.: '123456789012345'
  };
  var CHAVE = 'ls_cookies';
  if (/\/painel\//.test(location.pathname)) return;

  function lerEscolha() { try { return localStorage.getItem(CHAVE); } catch (e) { return null; } }
  function salvarEscolha(v) { try { localStorage.setItem(CHAVE, v); } catch (e) { /* sem storage */ } }

  /* ---------- origem da visita (para o lead chegar marcado no WhatsApp) ---------- */
  var q = new URLSearchParams(location.search);
  var origem = null;
  var src = (q.get('utm_source') || '').toLowerCase();
  if (q.get('gclid') || q.get('gbraid') || q.get('wbraid') || src === 'google') origem = 'Google';
  else if (q.get('fbclid') || /^(facebook|fb|instagram|ig|meta)$/.test(src)) origem = 'Instagram/Facebook';
  else if (q.get('ttclid') || src === 'tiktok') origem = 'TikTok';
  else if (src) origem = src;
  try {
    if (origem) sessionStorage.setItem('ls_origem', origem);
    else origem = sessionStorage.getItem('ls_origem');
  } catch (e) { /* sem storage */ }

  /* ---------- Google (gtag) com Consent Mode ---------- */
  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
  var gtag = window.gtag;
  var temGoogle = !!(CFG.ga4 || CFG.ads);
  if (temGoogle) {
    var escolha0 = lerEscolha();
    var g0 = escolha0 === 'sim' ? 'granted' : 'denied';
    gtag('consent', 'default', { ad_storage: g0, analytics_storage: g0, ad_user_data: g0, ad_personalization: g0, wait_for_update: 500 });
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + (CFG.ga4 || CFG.ads);
    document.head.appendChild(s);
    gtag('js', new Date());
    if (CFG.ga4) gtag('config', CFG.ga4);
    if (CFG.ads) gtag('config', CFG.ads);
  }

  /* ---------- Meta Pixel (só carrega depois do aceite) ---------- */
  var pixelPronto = false;
  function carregarPixel() {
    if (!CFG.pixel || pixelPronto) return;
    pixelPronto = true;
    /* eslint-disable */
    !function (f, b, e, v, n, t, s) { if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); }; if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = '2.0'; n.queue = []; t = b.createElement(e); t.async = !0; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s); }(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
    /* eslint-enable */
    window.fbq('init', CFG.pixel);
    window.fbq('track', 'PageView');
    var p = produtoAtual();
    if (p) window.fbq('track', 'ViewContent', { content_ids: [p], content_type: 'product' });
  }

  function produtoAtual() {
    return /produto\.html$/.test(location.pathname) || /\/produto$/.test(location.pathname) ? (q.get('p') || null) : null;
  }

  function aceitar() {
    salvarEscolha('sim');
    if (temGoogle) gtag('consent', 'update', { ad_storage: 'granted', analytics_storage: 'granted', ad_user_data: 'granted', ad_personalization: 'granted' });
    carregarPixel();
  }

  /* ---------- eventos ---------- */
  var prod = produtoAtual();
  if (prod && temGoogle) gtag('event', 'view_item', { items: [{ item_id: prod }] });

  document.addEventListener('click', function (ev) {
    var a = ev.target && ev.target.closest ? ev.target.closest('a[href*="wa.me/"], a[href*="api.whatsapp.com"]') : null;
    if (!a) return;
    // marca a origem na mensagem, para o lead entrar no painel com o canal certo
    if (origem) {
      try {
        var u = new URL(a.href);
        var t = u.searchParams.get('text') || 'Olá! Vim pelo site da LS Colchões.';
        if (t.indexOf('(via ') === -1) { u.searchParams.set('text', t + ' (via ' + origem + ')'); a.href = u.toString(); }
      } catch (e) { /* link fora do padrão */ }
    }
    var dados = { pagina: location.pathname, produto: prod || undefined, origem: origem || undefined };
    if (temGoogle) {
      gtag('event', 'clique_whatsapp', dados);
      if (CFG.ads && CFG.adsWhats) gtag('event', 'conversion', { send_to: CFG.ads + '/' + CFG.adsWhats });
    }
    if (pixelPronto && window.fbq) window.fbq('track', 'Contact', { content_name: prod || location.pathname });
  }, true);

  /* ---------- aviso de cookies ---------- */
  var escolha = lerEscolha();
  if (escolha === 'sim') { carregarPixel(); return; }
  if (escolha === 'nao' || !(temGoogle || CFG.pixel)) return;

  function montarAviso() {
    var css = document.createElement('style');
    css.textContent =
      '#ls-cookies{position:fixed;left:16px;right:16px;bottom:16px;z-index:9999;max-width:560px;margin:0 auto;background:#062A4F;color:#FAF8F2;' +
      'border-radius:14px;padding:16px 18px;box-shadow:0 10px 30px rgba(2,26,51,.25);font:14px/1.5 Montserrat,system-ui,sans-serif;display:flex;gap:14px;align-items:center;flex-wrap:wrap}' +
      '#ls-cookies p{margin:0;flex:1 1 260px}' +
      '#ls-cookies .b{display:flex;gap:8px}' +
      '#ls-cookies button{font:600 13px Montserrat,system-ui,sans-serif;border-radius:999px;padding:9px 16px;cursor:pointer;border:1px solid #C9A65A}' +
      '#ls-cookies .ok{background:#C9A65A;color:#062A4F}' +
      '#ls-cookies .no{background:transparent;color:#E8D6A8}';
    document.head.appendChild(css);
    var box = document.createElement('div');
    box.id = 'ls-cookies';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', 'Aviso de cookies');
    box.innerHTML = '<p>Usamos cookies para entender como o site é usado e melhorar nossos anúncios. Você pode aceitar ou recusar.</p>' +
      '<div class="b"><button type="button" class="no">Recusar</button><button type="button" class="ok">Aceitar</button></div>';
    box.querySelector('.ok').onclick = function () { aceitar(); box.remove(); };
    box.querySelector('.no').onclick = function () { salvarEscolha('nao'); box.remove(); };
    document.body.appendChild(box);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', montarAviso);
  else montarAviso();
})();
