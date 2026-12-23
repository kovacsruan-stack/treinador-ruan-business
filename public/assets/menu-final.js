(function () {
  function run() {
    try {
      var path = location.pathname,
        home = path === '/' || path === '/index.html';       /* Trial primeiro: sem precos exibidos (termos/checkout/admin ficam) */       if (!/^\/(terms|terms-en|checkout|admin)(\.html)?(\/|$)/.test(path)) {         document           .querySelectorAll(             '[data-price],.price,.plan-price,.consultoria-price,.essential-compare-price,.plan-original-price',           )           .forEach(function (e) {             e.remove();           });         var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT),           nodes = [],           node;         while ((node = walker.nextNode())) nodes.push(node);         nodes.forEach(function (n) {           n.nodeValue = n.nodeValue.replace(             /\s*(?:[;,.·—-]\s*)?(?:R\$|US\$|CAD|€)\s?\d[\d.,]*(?:\s*\/\s*(?:mês|month))?/g,             '',           );         });       }
      function txt(e) {
        return (e.textContent || '').replace(/\s+/g, ' ').trim();
      }
      function secs() {
        return [].slice
          .call(document.querySelectorAll('section'))
          .filter(function (s) {
            return !s.parentElement.closest('section');
          });
      }
      function byH(re) {
        return secs().filter(function (s) {
          var h = s.querySelector('h1,h2');
          return h && re.test(txt(h));
        });
      }
      /* WhatsApp visível fora; campo do onboarding fica */
      document.querySelectorAll('a,button').forEach(function (e) {
        var h = e.getAttribute('href') || '';
        if (
          /wa\.me|whatsapp/i.test(h) ||
          /^whatsapp$/i.test(txt(e)) ||
          (/falar no whatsapp|chamar no whatsapp|whatsapp/i.test(txt(e)) &&
            e.tagName === 'A')
        )
          e.remove();
      });
      document.querySelectorAll('li,p,span,div').forEach(function (e) {
        if (
          e.children.length === 0 &&
          /whatsapp/i.test(txt(e)) &&
          !e.closest('label,form')
        )
          e.remove();
      });
      /* Instagram com ícone */
      document.querySelectorAll('a[href*="instagram"]').forEach(function (a) {
        if (!a.querySelector('svg'))
          a.insertAdjacentHTML(
            'afterbegin',
            '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="vertical-align:-3px;margin-right:6px"><rect x="2" y="2" width="20" height="20" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor"/></svg>',
          );
      });
      if (!home) return;
      /* FAQ principal e mini fora */
      var faq =
        byH(/perguntas frequentes/i)[0] || byH(/dúvidas frequentes/i)[0];
      secs().forEach(function (s) {
        if (
          s !== faq &&
          /responda 6 passos/i.test(txt(s)) &&
          !/comece sua jornada/i.test(txt(s))
        )
          s.remove();
      });
      if (faq) {
        faq.id = 'duvidas';
      }
      /* Resultados = Acompanhamento internacional */
      var res =
        document.getElementById('testimonials') ||
        byH(/acompanhamento internacional/i)[0];
      if (res && !document.getElementById('resultados')) {
        var an = document.createElement('span');
        an.id = 'resultados';
        res.prepend(an);
      }
      /* feedbacks novos na mesma grade, sem seção nova */
      var fb = [
        '/assets/feedback/relato-feedback-whatsapp-10.jpg',
        '/assets/feedback/relato-transformacao-01.jpg',
        '/assets/feedback/whatsapp-feedback-evolucao.jpg',
      ];
      document.querySelectorAll('img').forEach(function (i) {
        if (
          fb.some(function (f) {
            return (i.getAttribute('src') || '').indexOf(f) > -1;
          }) &&
          res &&
          !res.contains(i)
        ) {
          var s = i.closest('section');
          if (s && s !== res && /resultados/i.test(txt(s))) s.remove();
          else i.remove();
        }
      });
      if (res) {
        var grid = res.querySelector('[class*="grid"]') || res;
        var cards = [].slice.call(grid.children).filter(function (c) {
          return c.querySelector && c.querySelector('img');
        });
        fb.forEach(function (src) {
          if (res.querySelector('img[src="' + src + '"]')) return;
          var wrap = document.createElement('div');
          if (cards[0]) wrap.className = cards[0].className;
          wrap.setAttribute('data-feedback-novo', '1');
          var im = document.createElement('img');
          im.src = src;
          im.alt = 'Feedback de aluno';
          im.loading = 'lazy';
          im.style.cssText =
            'width:100%;height:100%;min-height:260px;object-fit:cover;border-radius:16px;display:block;cursor:zoom-in';
          im.onclick = function () {
            if (im.requestFullscreen) im.requestFullscreen();
          };
          wrap.appendChild(im);
          grid.appendChild(wrap);
        });
      }
      /* seção Resultados duplicada fora */
      byH(/^resultados$/i).forEach(function (s) {
        if (s !== res) s.remove();
      });
      /* Comida deliciosa: celular panquecas mirtilo na mão */
      var comida = byH(/comida deliciosa/i)[0];
      if (comida) {
        var im = comida.querySelector('img');
        if (im) {
          im.src =
            'https://raw.githubusercontent.com/kovacsruan-stack/treinador-ruan-business/main/public/assets/comida-deliciosa-celular-panquecas-mao.png';
          im.alt =
            'Mão segurando celular com panquecas e mirtilos sobre a mesa';
          im.style.cssText =
            'width:100%;max-width:560px;aspect-ratio:4/5;object-fit:cover;border-radius:24px;display:block;margin:0 auto';
        }
      }
      /* Materiais: um Abrir Todos dentro, após cards */
      var mat = byH(/materiais gratuitos/i)[0];
      byH(/materiais gratuitos/i)
        .slice(1)
        .forEach(function (s) {
          s.remove();
        });
      var abrir = [].slice
        .call(document.querySelectorAll('a,button'))
        .filter(function (e) {
          return /abrir todos/i.test(txt(e));
        });
      abrir.forEach(function (e) {
        if (!mat || !mat.contains(e)) e.remove();
      });
      if (mat) {
        var dentro = [].slice
          .call(mat.querySelectorAll('a,button'))
          .filter(function (e) {
            return /abrir todos/i.test(txt(e));
          });
        dentro.slice(1).forEach(function (e) {
          e.remove();
        });
        var btn = dentro[0];
        if (!btn) {
          btn = document.createElement('a');
          btn.textContent = 'Abrir Todos';
          btn.href = '/resources/';
          btn.style.cssText =
            'display:inline-block;background:#16a34a;color:#fff;padding:14px 28px;border-radius:999px;font-weight:700;text-decoration:none';
        }
        btn.href = '/resources/';
        var box = document.createElement('div');
        box.style.cssText = 'text-align:center;margin-top:28px';
        box.appendChild(btn);
        mat.appendChild(box);
      }
      /* Comece jornada: uma, verde claro, antes do FAQ */
      var jornada = byH(/comece sua jornada/i);
      jornada.slice(1).forEach(function (s) {
        s.remove();
      });
      if (jornada[0]) {
        jornada[0].style.background = '#dcfce7';
        jornada[0].style.color = '#111';
        if (faq && faq.parentNode) faq.parentNode.insertBefore(jornada[0], faq);
      }
      /* duplicados por título */
      var seen = {};
      secs().forEach(function (s) {
        var h = s.querySelector('h2');
        if (!h) return;
        var t = txt(h).toLowerCase();
        if (seen[t]) s.remove();
        else seen[t] = 1;
      });
      /* menus destinos */
      var dest = {
        'como funciona': '/#como-funciona',
        resultados: '/#resultados',
        receitas: '/recipes/',
        'materiais gratuitos': '/resources/',
        dúvidas: '/#duvidas',
        'teste grátis': '/comecar/',
      };
      document
        .querySelectorAll('header a,nav a,footer a')
        .forEach(function (a) {
          var k = txt(a).toLowerCase();
          if (dest[k]) a.href = dest[k];
        });
    } catch (e) {}
  }
  if (document.readyState === 'loading')
    document.addEventListener('DOMContentLoaded', run);
  else run();
  setTimeout(run, 900);
})();
/* Tema ZIP Receitas/Materiais + limpeza repetida */
(function () {
  function z() {
    document.querySelectorAll('a,button').forEach(function (e) {
      var h = e.getAttribute('href') || '';
      if (/wa\.me|whatsapp/i.test(h) || /whatsapp/i.test(e.textContent || ''))
        e.remove();
    });
    if (
      /^\/(recipes|resources)/.test(location.pathname) &&
      !document.getElementById('tema-zip')
    ) {
      var s = document.createElement('style');
      s.id = 'tema-zip';
      s.textContent =
        'main a:has(h3){background:#fff!important;color:#111!important;border-radius:20px!important;overflow:hidden;box-shadow:0 10px 30px rgba(0,0,0,.18);text-decoration:none!important}main a:has(h3) h3{color:#111!important}main a:has(h3) img{width:100%;aspect-ratio:4/3;object-fit:cover}main input[type=search],main input:not([type=checkbox]){border-radius:999px!important;padding:14px 20px!important;border:2px solid #22c55e!important}main button{border-radius:999px!important}form{background:#fff;color:#111;border-radius:20px;padding:24px}form input{width:100%;padding:13px 16px;border-radius:12px;border:1px solid #ccc;margin:6px 0 14px}form button{background:#16a34a!important;color:#fff!important;padding:14px 28px;font-weight:700;border:0;cursor:pointer}';
      document.head.appendChild(s);
    }
    var t = document.getElementById('testimonials');
    if (t) {
      var art = t.querySelector('article');
      if (art && art.parentElement) {
        document.querySelectorAll('[data-feedback-novo]').forEach(function (w) {
          if (w.parentElement !== art.parentElement)
            art.parentElement.appendChild(w);
        });
      }
    }
  }
  z();
  var n = 0,
    i = setInterval(function () {
      z();
      if (++n > 12) clearInterval(i);
    }, 700);
})();
(function () {
  function f() {
    var s = [].slice
      .call(document.querySelectorAll('section'))
      .filter(function (x) {
        return /construa um corpo/i.test(x.textContent || '');
      })[0];
    if (s && !document.getElementById('como-funciona')) s.id = 'como-funciona';
    document.querySelectorAll('section').forEach(function (x) {
      if (/comece sua jornada/i.test(x.textContent || '')) {
        x.querySelectorAll('h1,h2,h3,p,li').forEach(function (e) {
          e.style.color = '#111';
        });
      }
    });
  }
  f();
  setTimeout(f, 800);
})();
(function () {
  function f() {
    document.querySelectorAll('img').forEach(function (i) {
      if (
        /comida-deliciosa|panquecas/i.test(i.alt || '') ||
        /comida-deliciosa/.test(i.src || '')
      )
        i.src =
          'https://raw.githubusercontent.com/kovacsruan-stack/treinador-ruan-business/main/public/assets/comida-deliciosa-celular-panquecas-mao.png';
    });
    document.querySelectorAll('a,button').forEach(function (e) {
      if (/começar grátis|comecar gratis/i.test(e.textContent || '')) {
        e.style.background = '#22c55e';
        e.style.color = '#000';
        e.style.fontWeight = '800';
      }
    });
    if (!document.getElementById('hero-mobile-fix')) {
      var s = document.createElement('style');
      s.id = 'hero-mobile-fix';
      s.textContent =
        '@media(max-width:768px){section:first-of-type h1{font-size:34px!important;line-height:1.08!important}section:first-of-type p{font-size:16px!important}}';
      document.head.appendChild(s);
    }
  }
  f();
  setTimeout(f, 700);
  setTimeout(f, 1800);
})();
/* Essencial final: comida local, MFIT x2, hero mobile gradiente, rodape menus topo, feedbacks grade fullscreen, preco unico US29.90/89 */
(function () {
  function run() {
    try {
      if (!document.getElementById('essencial-final-css')) {
        var st = document.createElement('style');
        st.id = 'essencial-final-css';
        st.textContent =
          '@media(max-width:820px){section:first-of-type{position:relative}section:first-of-type::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,.15),rgba(0,0,0,.92));pointer-events:none}section:first-of-type>*{position:relative;z-index:1}}.mfit-final{display:grid;grid-template-columns:1fr 1fr;gap:16px;max-width:760px;margin:28px auto}.mfit-final img{width:100%;border-radius:24px}.fb-final{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:14px;max-width:1100px;margin:24px auto}.fb-final img{width:100%;height:320px;object-fit:cover;border-radius:18px;cursor:zoom-in}.preco-final{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:18px;max-width:900px;margin:24px auto}.preco-final article{background:#fff;color:#111;border-radius:22px;padding:28px;text-align:center}.footer-final{display:flex;flex-wrap:wrap;gap:14px 26px;justify-content:center;margin:22px auto;max-width:1000px}.footer-final a{color:inherit;font-weight:700}';
        document.head.appendChild(st);
      }
      document.querySelectorAll('img').forEach(function (i) {
        if (
          /comida deliciosa|panquecas/i.test(
            (i.alt || '') + ' ' + (i.src || ''),
          )
        ) {
          i.src =
            '/assets/browser-download-20261223T134033.368989629Z-19-Pilha_de_panquecas_com_mirtilos_e_mel.png';
          i.alt = 'Pilha de panquecas com mirtilos e mel';
        }
      });
      document.querySelectorAll('[data-price-essencial]').forEach(function (e) {
        e.textContent = 'US$ 29.90';
      });
      document
        .querySelectorAll('[data-price-consultoria]')
        .forEach(function (e) {
          e.textContent = 'US$ 89/mês';
        });
      var home =
        location.pathname === '/' || location.pathname === '/index.html';
      var foot = document.querySelector('footer');
      if (foot && !foot.querySelector('.footer-final')) {
        var nav = document.createElement('nav');
        nav.className = 'footer-final';
        [
          ['Como funciona', '/#como-funciona'],
          ['Resultados', '/#resultados'],
          ['Receitas', '/recipes/'],
          ['Materiais gratuitos', '/resources/'],
          ['Dúvidas', '/#duvidas'],
          ['Teste grátis', '/comecar/'],
          ['Instagram', 'https://instagram.com/kovacsruan'],
        ].forEach(function (l) {
          var a = document.createElement('a');
          a.textContent = l[0];
          a.href = l[1];
          nav.appendChild(a);
        });
        foot.insertBefore(nav, foot.firstChild);
      }
      if (home) {
        var alvo = [].slice
          .call(document.querySelectorAll('section'))
          .filter(function (s) {
            return /construa um corpo|um plano simples/i.test(
              s.textContent || '',
            );
          })[0];
        if (alvo && !document.querySelector('.mfit-final')) {
          var m = document.createElement('div');
          m.className = 'mfit-final';
          m.innerHTML =
            '<img loading="lazy" alt="Tela do aplicativo MFIT Personal" src="/assets/mfit/Tela_do_App_MFITPERSONAL_em_Azul.png"><img loading="lazy" alt="Painel de treino MFIT Personal" src="/assets/mfit/Painel_de_Fitness_MFITPERSONAL_em_Portugu_s.png">';
          alvo.appendChild(m);
        }
        if (foot && !document.getElementById('feedbacks-final')) {
          var fb = [
            'relato-feedback-whatsapp-10.jpg',
            'relato-transformacao-01.jpg',
            'relato-transformacao-02.jpg',
            'relato-transformacao-03.jpg',
            'relato-transformacao-04.jpg',
            'relato-transformacao-05.jpg',
            'relato-transformacao-06.jpg',
            'relato-transformacao-07.jpg',
          ];
          var sec = document.createElement('section');
          sec.id = 'feedbacks-final';
          sec.innerHTML =
            '<h2 style="text-align:center">Feedbacks de alunos</h2><p style="text-align:center">Toque numa imagem para ver em tela cheia.</p><div class="fb-final">' +
            fb
              .map(function (f) {
                return (
                  '<img loading="lazy" alt="Feedback de aluno" src="/assets/feedback/' +
                  f +
                  '">'
                );
              })
              .join('') +
            '</div>';
          foot.parentNode.insertBefore(sec, foot);
          sec.querySelectorAll('img').forEach(function (i) {
            i.addEventListener('click', function () {
              if (i.requestFullscreen) i.requestFullscreen();
            });
          });
        }
        if (foot && !document.getElementById('preco-final')) {
          var p = document.createElement('section');
          p.id = 'preco-final';
          p.innerHTML =
            '<h2 style="text-align:center">Preço único, sem pegadinha</h2><div class="preco-final"><article><h3>Protocolo Essencial</h3><p><strong style="font-size:2rem">US$ 29.90</strong></p><p>Pagamento único.</p><a href="/comecar/">Começar agora</a></article><article><h3>Consultoria</h3><p><strong style="font-size:2rem">US$ 89/mês</strong></p><p>Acompanhamento individual.</p><a href="/comecar/">Começar agora</a></article></div>';
          foot.parentNode.insertBefore(p, foot);
        }
      }
      if (/^\/(recipes|resources)/.test(location.pathname)) {
        document.querySelectorAll('h2,h3').forEach(function (h) {
          h.textContent = h.textContent.replace(/\s+\d+\s*$/, '');
        });
        document.querySelectorAll('img').forEach(function (i) {
          if (i.closest('a,article,li')) {
            i.alt = '';
            i.loading = 'lazy';
          }
        });
        if (!document.getElementById('gratuito-final')) {
          var b = document.createElement('p');
          b.id = 'gratuito-final';
          b.style.cssText =
            'max-width:900px;margin:18px auto;padding:16px 20px;border-radius:16px;background:#dcfce7;color:#111;text-align:center;font-weight:700';
          b.textContent =
            'Conteúdo gratuito desta página. O Protocolo Essencial completo custa US$ 29.90 (pagamento único); a Consultoria, US$ 89/mês.';
          var main = document.querySelector('main') || document.body;
          main.insertBefore(b, main.firstChild);
        }
      }
    } catch (e) {}
  }
  run();
  setTimeout(run, 900);
  setTimeout(run, 2200);
})();
(function () {
  var n = 0,
    i = setInterval(function () {
      document.querySelectorAll('img').forEach(function (im) {
        if (/panquecas/i.test(im.alt || ''))
          im.src =
            '/assets/browser-download-20261223T134033.368989629Z-19-Pilha_de_panquecas_com_mirtilos_e_mel.png';
      });
      if (++n > 20) clearInterval(i);
    }, 700);
})();
