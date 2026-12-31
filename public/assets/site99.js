(function () {
  var D = window.I18N || {};
  function lang() {
    var q = new URLSearchParams(location.search).get('lang');
    if (q) return q;
    return localStorage.getItem('lang') || '';
  }
  function applyLang(l) {
    if (l !== 'en') return;
    document.documentElement.lang = 'en';
    document.querySelectorAll('[data-en]').forEach(function (e) {
      e.textContent = e.getAttribute('data-en');
    });
    var w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    var n;
    while ((n = w.nextNode())) {
      var t = n.nodeValue.trim();
      if (D[t]) n.nodeValue = n.nodeValue.replace(t, D[t]);
      else {
        var v = t;
        Object.keys(D)
          .sort(function (a, b) {
            return b.length - a.length;
          })
          .forEach(function (k) {
            if (k.length > 3 && v.indexOf(k) >= 0) v = v.split(k).join(D[k]);
          });
        if (v !== t) n.nodeValue = n.nodeValue.replace(t, v);
      }
    }
    document.title = D[document.title] || document.title;
  }
  var prices = {
    BR: [
      'R$ 47,90',
      'R$ 197/mês',
      'pt',
      'Olá Ruan! Quero começar o Protocolo Essencial.',
    ],
    PT: [
      '€29,90',
      '€69/mês',
      'pt',
      'Olá Ruan! Quero começar o Protocolo Essencial.',
    ],
    DE: [
      '€29.90',
      '€69/month',
      'en',
      'Hi Ruan! I want to start the Essential Protocol.',
    ],
    US: [
      'US$29.90',
      'US$89/month',
      'en',
      'Hi Ruan! I want to start the Essential Protocol.',
    ],
    CA: [
      'CAD 39.90',
      'CAD 119/month',
      'en',
      'Hi Ruan! I want to start the Essential Protocol.',
    ],
  };
  function apply(cc) {
    var p = prices[cc] || prices.US;
    document
      .querySelectorAll('[data-price=essencial]')
      .forEach((e) => (e.textContent = p[0]));
    document
      .querySelectorAll('[data-price=consultoria]')
      .forEach((e) => (e.textContent = p[1]));
    document
      .querySelectorAll('a.wa')
      .forEach(
        (a) =>
          (a.href =
            'https://wa.me/5538999682082?text=' + encodeURIComponent(p[3])),
      );
    applyLang(lang() || p[2]);
  }
  fetch('/api/geo')
    .then((r) => r.json())
    .then((d) =>
      apply(
        ((d && (d.country || d.countryCode || d.cc)) || 'US').toUpperCase(),
      ),
    )
    .catch(() => apply('BR'));
  var consent =
      localStorage.getItem('ga-consent') ||
      (localStorage.getItem('tr_marketing_consent') === 'accepted'
        ? 'yes'
        : localStorage.getItem('tr_marketing_consent') === 'rejected'
          ? 'no'
          : null),
    box = document.getElementById('consent');
  function loadGA() {
    if (window.__ga || window.__rkGaConfigured) return;
    window.__ga = 1;
    window.__rkGaConfigured = 1;
    var s = document.createElement('script');
    s.async = 1;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=G-F2GYK6YC5H';
    document.head.appendChild(s);
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () {
      dataLayer.push(arguments);
    };
    gtag('js', new Date());
    gtag('config', 'G-F2GYK6YC5H', { anonymize_ip: true });
    gtag('event', 'page_view', { page_path: location.pathname });
  }
  function ev(n, p) {
    if (window.gtag) gtag('event', n, p || {});
  }
  if (consent === 'yes') loadGA();
  else if (!consent && box) box.style.display = 'block';
  var y = document.getElementById('cyes'),
    no = document.getElementById('cno');
  if (y)
    y.onclick = () => {
      localStorage.setItem('ga-consent', 'yes');
      localStorage.setItem('tr_marketing_consent', 'accepted');
      localStorage.setItem('rk_cookie_consent', 'accepted');
      localStorage.setItem('cookie_consent', 'accepted');
      if (window.rkTrackingConsent) window.rkTrackingConsent(true);
      box.style.display = 'none';
      loadGA();
    };
  if (no)
    no.onclick = () => {
      localStorage.setItem('ga-consent', 'no');
      localStorage.setItem('tr_marketing_consent', 'rejected');
      localStorage.setItem('rk_cookie_consent', 'rejected');
      localStorage.setItem('cookie_consent', 'rejected');
      if (window.rkTrackingConsent) window.rkTrackingConsent(false);
      box.style.display = 'none';
    };
  document.addEventListener('click', (e) => {
    var a = e.target.closest('a,button,summary');
    if (!a) return;
    ev(a.getAttribute('data-ev') || 'click', {
      link_text: (a.textContent || '').trim().slice(0, 60),
      link_url: a.href || '',
      page_path: location.pathname,
    });
    if (a.href && a.href.includes('wa.me')) ev('whatsapp_click');
  });
  var seen = {},
    io = new IntersectionObserver(
      (es) =>
        es.forEach((en) => {
          if (en.isIntersecting && en.target.id && !seen[en.target.id]) {
            seen[en.target.id] = 1;
            ev('section_view', { section_id: en.target.id });
          }
        }),
      { threshold: 0.3 },
    );
  document.querySelectorAll('section[id]').forEach((s) => io.observe(s));
  document.querySelectorAll('details').forEach((d) =>
    d.addEventListener('toggle', () => {
      if (d.open) ev('faq_open');
    }),
  );
  var v = document.querySelector('video');
  if (v) {
    ['play', 'pause'].forEach((x) =>
      v.addEventListener(x, () => ev('video_' + x)),
    );
    v.addEventListener('volumechange', () =>
      ev('video_sound', { muted: v.muted }),
    );
  }
  var done = {};
  addEventListener(
    'scroll',
    () => {
      var h = document.documentElement,
        p = Math.round(((h.scrollTop + innerHeight) / h.scrollHeight) * 100);
      [25, 50, 75, 100].forEach((d) => {
        if (p >= d && !done[d]) {
          done[d] = 1;
          ev('scroll_depth', { percent: d });
        }
      });
    },
    { passive: true },
  );
})();
/* Essencial: CTAs p/ onboarding, fallback imagem receita, form material individual */
document
  .querySelectorAll('a[href="/goal/"],a[href="/goal"]')
  .forEach((a) => (a.href = '/comecar/'));
document.querySelectorAll('main img').forEach((im) => {
  im.onerror = () => {
    im.onerror = null;
    im.src = '/assets/03-alimentacao-APROVADO.webp';
  };
  if (im.complete && !im.naturalWidth) im.onerror();
});
if (/^\/resources\/[^/]+\/?$/.test(location.pathname)) {
  var m = document.querySelector('main');
  var t = (document.querySelector('h1') || {}).textContent || document.title;
  var d = document.createElement('section');
  d.className = 'lead-form';
  d.innerHTML =
    '<h2>Receba este material gratuito</h2><p>Preencha nome, e-mail e WhatsApp (sem senha). Depois baixe o material e conheça o desafio MFIT.</p><form><input name="nome" placeholder="Seu nome" required><input name="email" type="email" placeholder="Seu e-mail" required><input name="whatsapp" placeholder="WhatsApp com DDD" required><button>Quero receber grátis</button><p class="msg"></p></form>';
  m.appendChild(d);
  d.querySelector('form').onsubmit = async (e) => {
    e.preventDefault();
    var f = e.target,
      b = f.querySelector('button'),
      msg = f.querySelector('.msg');
    b.disabled = true;
    b.textContent = 'Enviando...';
    try {
      var r = await fetch('/api/lead', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...Object.fromEntries(new FormData(f)),
          material: t,
          origem: 'material-individual',
        }),
      });
      if (!r.ok) throw 0;
      msg.innerHTML =
        'Cadastro recebido! Use o botão de download acima ou <a href="https://desafio.mfitpersonal.com.br/desafio/157r">entre no desafio MFIT</a>.';
      b.textContent = 'Enviado ✓';
    } catch (x) {
      msg.textContent = 'Não foi possível enviar. Tente novamente.';
      b.disabled = false;
      b.textContent = 'Quero receber grátis';
    }
  };
}
/* Jornada antes FAQ, menu ordem, imagens quebradas */
(function () {
  var hs = [...document.querySelectorAll('h1,h2,h3')];
  var j = hs.find((h) => /Comece sua jornada hoje mesmo/i.test(h.textContent));
  var f = hs.find((h) => /Perguntas frequentes|Dúvidas/i.test(h.textContent));
  if (j && f) {
    var js = j.closest('section') || j.parentElement,
      fs = f.closest('section') || f.parentElement;
    if (js && fs && js !== fs && fs.parentNode)
      fs.parentNode.insertBefore(js, fs);
  }
  document.querySelectorAll('img').forEach(function (im) {
    function fix() {
      if (im.dataset.fixed) return;
      im.dataset.fixed = 1;
      im.src = /comida|receita|prato|aliment/i.test(
        (im.alt || '') + (im.src || ''),
      )
        ? '/assets/03-alimentacao-APROVADO.webp'
        : '/assets/tema-uploads/Retrato-fitness-com-espaco-negativo.png';
    }
    im.addEventListener('error', fix);
    if (im.complete && !im.naturalWidth) fix();
  });
  var order = [
    'Como Funciona',
    'Resultados',
    'Receitas',
    'Materiais Gratuitos',
    'Dúvidas',
    'Teste Grátis',
  ];
  function key(t) {
    t = t.trim().toLowerCase();
    if (/como funciona/.test(t)) return 0;
    if (/resultados/.test(t)) return 1;
    if (/receitas/.test(t)) return 2;
    if (/materiais/.test(t)) return 3;
    if (/dúvidas|duvidas|faq|perguntas/.test(t)) return 4;
    if (/teste grátis|teste gratis|começar|comecar/.test(t)) return 5;
    return 99;
  }
  document.querySelectorAll('header nav,nav,footer').forEach(function (nav) {
    var items = [...nav.querySelectorAll('a')].filter(
      (a) => key(a.textContent) < 99,
    );
    if (items.length < 3) return;
    items.forEach((a) => {
      var k = key(a.textContent);
      if (k === 3) a.textContent = 'Materiais Gratuitos';
      if (k === 4) a.textContent = 'Dúvidas';
      if (k === 5) a.textContent = 'Teste Grátis';
    });
    var parent = items[0].parentElement;
    items
      .sort((a, b) => key(a.textContent) - key(b.textContent))
      .forEach((a) => parent.appendChild(a.closest('li') || a));
  });
})();

/* Menu destinos certos + seções home */
(function () {
  if (location.pathname === '/' || location.pathname === '/index.html') {
    var hs = [...document.querySelectorAll('h1,h2,h3')];
    var cf = hs.find((h) => /Construa força/i.test(h.textContent));
    if (cf) (cf.closest('section') || cf).id = 'como-funciona';
    if (!document.getElementById('resultados')) {
      var s = document.createElement('section');
      s.id = 'resultados';
      s.style.cssText =
        'background:#000;color:#fff;padding:64px 24px;text-align:center';
      s.innerHTML =
        '<h2>Resultados e feedbacks</h2><p>Alunos do Treinador Ruan Kovacs evoluem com treino, alimentação e acompanhamento no app.</p><p><a style="color:#22c55e;font-weight:800" href="/comecar/">Começar grátis</a></p>';
      var ft = document.querySelector('footer');
      ft.parentNode.insertBefore(s, ft);
    }
    if (!document.getElementById('duvidas')) {
      var j = document.createElement('section');
      j.style.cssText =
        'background:#0a0a0a;color:#fff;padding:64px 24px;text-align:center';
      j.innerHTML =
        '<h2>Comece sua jornada hoje mesmo</h2><p>Responda 6 passos e receba seu plano grátis com Ruan Kovacs.</p><p><a href="/comecar/" style="background:#22c55e;color:#000;padding:14px 28px;border-radius:99px;font-weight:900;text-decoration:none">Teste Grátis</a></p>';
      var q = document.createElement('section');
      q.id = 'duvidas';
      q.style.cssText = 'background:#000;color:#fff;padding:64px 24px';
      q.innerHTML =
        '<h2 style="text-align:center">Dúvidas frequentes</h2><details><summary>Preciso de academia?</summary><p>Não. O plano se adapta a academia, casa ou ar livre.</p></details><details><summary>O teste é grátis?</summary><p>Sim, pelo desafio no MFIT após o cadastro em /comecar/.</p></details><details><summary>Preciso criar senha?</summary><p>Não no cadastro inicial: nome, e-mail e WhatsApp.</p></details>';
      var f2 = document.querySelector('footer');
      f2.parentNode.insertBefore(j, f2);
      f2.parentNode.insertBefore(q, f2);
    }
  }
  var dest = [
    ['Como Funciona', '/#como-funciona'],
    ['Resultados', '/#resultados'],
    ['Receitas', '/recipes/'],
    ['Materiais Gratuitos', '/resources/'],
    ['Dúvidas', '/#duvidas'],
    ['Teste Grátis', '/comecar/'],
  ];
  document.querySelectorAll('header nav,nav,footer').forEach(function (nav) {
    var links = [...nav.querySelectorAll('a')];
    if (links.length < 2) return;
    var parent = links[0].parentElement;
    dest.forEach(function (d) {
      var a =
        links.find(
          (x) => x.textContent.trim().toLowerCase() === d[0].toLowerCase(),
        ) ||
        links.find(
          (x) =>
            d[0] === 'Materiais Gratuitos' && /materiais/i.test(x.textContent),
        ) ||
        links.find(
          (x) => d[0] === 'Dúvidas' && /dúvidas|faq/i.test(x.textContent),
        ) ||
        links.find(
          (x) => d[0] === 'Teste Grátis' && /teste/i.test(x.textContent),
        );
      if (!a) {
        a = document.createElement('a');
        parent.appendChild(a);
      }
      a.textContent = d[0];
      a.href = d[1];
      if (d[0] === 'Teste Grátis')
        a.style.cssText =
          'background:#22c55e!important;color:#000!important;padding:10px 18px;border-radius:99px;font-weight:900';
      parent.appendChild(a.closest('li') || a);
    });
  });
})();

/* Limpeza global: sem WhatsApp visível, Instagram ícone, home limpa */
(function () {
  var s = document.createElement('script');
  s.src = '/assets/menu-final.js?v=13';
  document.body.appendChild(s);
})();

(function () {
  var s = document.createElement('script');
  s.src = '/assets/menu-final.js?v=13';
  document.body.appendChild(s);
})();

(function () {
  var s = document.createElement('script');
  s.src = '/assets/menu-final.js?v=13';
  document.body.appendChild(s);
  setTimeout(function () {
    var t = document.getElementById('testimonials');
    if (t)
      t.querySelectorAll('img').forEach(function (i) {
        i.style.cursor = 'zoom-in';
        i.onclick = function () {
          if (i.requestFullscreen) i.requestFullscreen();
        };
      });
  }, 1500);
})();
