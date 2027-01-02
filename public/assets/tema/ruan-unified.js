document.addEventListener('DOMContentLoaded', function () {  document.querySelectorAll('footer, .footer, .site-footer').forEach(function (el) { el.innerHTML = el.innerHTML.replace(/©\s*20\d{2}/g, '© ' + new Date().getFullYear()); });
  // =========================================================
  // 0. CONVERSION TRACKING HELPER (GA4 / dataLayer / Meta Pixel — Cookie Consent Aware)
  // =========================================================
  window.dataLayer = window.dataLayer || [];
  function hasTrackingConsent() {
    if (typeof window.rkHasMarketingConsent === 'function')
      return window.rkHasMarketingConsent();
    try {
      const primary = localStorage.getItem('tr_marketing_consent');
      if (primary === 'accepted') return true;
      if (primary === 'rejected') return false;
      let accepted = false;
      ['rk_cookie_consent', 'cookie_consent', 'ga-consent'].forEach(
        function (key) {
          const value = localStorage.getItem(key);
          if (value === 'accepted' || value === 'yes') accepted = true;
        },
      );
      return accepted;
    } catch (_) {
      return false;
    }
  }
  const rkTracked = new Set();
  const RK_ATTRIBUTION_KEYS = [
    'utm_source',
    'utm_campaign',
    'utm_medium',
    'utm_content',
    'utm_term',
    'fbclid',
  ];
  function rkAttributionFromSearch() {
    try {
      const p = new URLSearchParams(location.search);
      const cleanUtm = function (v) {
        const t = String(v || '')
          .trim()
          .toLowerCase()
          .slice(0, 255);
        return /^[a-z0-9][a-z0-9._-]*$/.test(t) ? t : undefined;
      };
      const fb = String(p.get('fbclid') || '')
        .trim()
        .slice(0, 512);
      return {
        utm_source: cleanUtm(p.get('utm_source')),
        utm_campaign: cleanUtm(p.get('utm_campaign')),
        utm_medium: cleanUtm(p.get('utm_medium')),
        utm_content: cleanUtm(p.get('utm_content')),
        utm_term: cleanUtm(p.get('utm_term')),
        fbclid: /^[A-Za-z0-9._-]+$/.test(fb) ? fb : undefined,
      };
    } catch (_) {
      return {};
    }
  }
  function rkCaptureAttribution() {
    // So persiste apos consentimento de marketing; URL atual vence a guardada.
    if (!hasTrackingConsent()) return;
    try {
      const current = rkAttributionFromSearch();
      if (
        !RK_ATTRIBUTION_KEYS.some(function (k) {
          return current[k];
        })
      )
        return;
      let stored = {};
      try {
        stored =
          JSON.parse(sessionStorage.getItem('rk-attribution') || '{}') || {};
      } catch (_) {}
      const merged = {};
      RK_ATTRIBUTION_KEYS.forEach(function (k) {
        const v = current[k] || stored[k];
        if (v) merged[k] = v;
      });
      sessionStorage.setItem('rk-attribution', JSON.stringify(merged));
    } catch (_) {}
  }
  function rkAttribution() {
    // P0: UTM/fbclid sao dados de marketing; sem consentimento nao vao no lead.
    if (!hasTrackingConsent()) return {};
    rkCaptureAttribution();
    const current = rkAttributionFromSearch();
    let stored = {};
    try {
      stored =
        JSON.parse(sessionStorage.getItem('rk-attribution') || '{}') || {};
    } catch (_) {}
    const out = {};
    RK_ATTRIBUTION_KEYS.forEach(function (k) {
      out[k] = current[k] || stored[k] || undefined;
    });
    return out;
  }
  // Anuncio cai na home com ?utm_*; CTA /comecar/ descartava a query e o lead
  // perdia a atribuicao. Propaga nos links internos sem guardar nada.
  rkTestEventCode(); // persiste test_event_code da query ja na abertura
  (function rkPropagateAttribution() {
    try {
      const current = rkAttributionFromSearch();
      const testCode = new URLSearchParams(location.search).get(
        'test_event_code',
      );
      if (testCode && /^TEST[A-Za-z0-9_-]{1,64}$/.test(testCode))
        current.test_event_code = testCode;
      const present = RK_ATTRIBUTION_KEYS.concat(['test_event_code']).filter(
        function (k) {
          return current[k];
        },
      );
      if (!present.length) return;
      document.querySelectorAll('a[href*="/comecar"]').forEach(function (a) {
        try {
          const url = new URL(a.getAttribute('href'), location.origin);
          if (url.origin !== location.origin) return;
          present.forEach(function (k) {
            if (!url.searchParams.has(k)) url.searchParams.set(k, current[k]);
          });
          a.setAttribute('href', url.pathname + url.search + url.hash);
        } catch (_) {}
      });
    } catch (_) {}
  })();
  // Test Events abre o site com ?test_event_code=TEST...; sem propagar para
  // /comecar e sem ir no payload, o CompleteRegistration nao aparece no
  // painel de teste. Nao entra no lead/CRM: so no evento Meta/dataLayer.
  function rkTestEventCode() {
    try {
      const fromUrl = new URLSearchParams(location.search).get(
        'test_event_code',
      );
      const stored = sessionStorage.getItem('rk-test-event-code');
      if (fromUrl && /^TEST[A-Za-z0-9_-]{1,64}$/.test(fromUrl))
        sessionStorage.setItem('rk-test-event-code', fromUrl);
      const candidate = fromUrl || stored;
      return candidate && /^TEST[A-Za-z0-9_-]{1,64}$/.test(candidate)
        ? candidate
        : null;
    } catch (_) {
      return null;
    }
  }
  function rkFbOptions(eventId) {
    const testCode = rkTestEventCode();
    const options = {};
    if (eventId) options.eventID = eventId;
    if (testCode) options.test_event_code = testCode;
    return Object.keys(options).length ? options : undefined;
  }
  rkCaptureAttribution();
  window.rkTrack = function (eventName, params) {
    if (!hasTrackingConsent()) return;
    const eventId = params && (params.event_id || params.eventID);
    let dedupeKey = '';
    if (eventId) {
      dedupeKey = eventName + ':' + eventId;
      if (rkTracked.has(dedupeKey)) return;
      try {
        const raw = localStorage.getItem('rk-tracked:' + dedupeKey);
        if (raw) {
          let ts = 0;
          try {
            ts = JSON.parse(raw).ts || 0;
          } catch (_) {}
          if (ts && Date.now() - ts < 7 * 24 * 3600 * 1000) return;
          localStorage.removeItem('rk-tracked:' + dedupeKey);
        }
      } catch (_) {}
    }
    // Failure diagnostics stay in dataLayer only: never a GA4/Meta conversion.
    const diagnosticOnly = /_failed$/.test(eventName);
    const cleanParams = Object.assign({}, params || {});
    if (eventId) cleanParams.event_id = eventId;
    delete cleanParams.eventID;
    // Never send personal data to GA4/Meta.
    [
      'email',
      'phone',
      'whatsapp',
      'nome',
      'name',
      'telefone',
      'goal',
      'level',
      'barrier',
      'objetivo',
      'nivel',
      'barreira',
      'questionario',
      'questionnaire',
      'health',
      'saude',
      'injury',
      'lesao',
      'pain',
      'dor',
    ].forEach(function (k) {
      delete cleanParams[k];
    });
    const testCode = rkTestEventCode();
    if (testCode) cleanParams.test_event_code = testCode;
    const payload = Object.assign(
      {
        event: eventName,
        page_path: location.pathname,
        lang: document.documentElement.lang || 'pt-BR',
      },
      cleanParams,
    );
    let dispatched = false;
    try {
      window.dataLayer.push(payload);
    } catch (_) {}
    try {
      if (
        !diagnosticOnly &&
        (eventName === 'onboarding_lead_submit' ||
          eventName === 'resource_lead_submit')
      ) {
        dispatched = !!(
          window.rkTrackConversion &&
          window.rkTrackConversion('lead', cleanParams)
        );
      } else if (!diagnosticOnly && window.rkMarketingTrack) {
        if (eventName === 'mfit_trial_click')
          dispatched = !!window.rkMarketingTrack('StartTrial', cleanParams, {
            eventId: eventId,
          });
        else
          dispatched = !!window.rkMarketingTrack(eventName, cleanParams, {
            custom: true,
            gaEvent: eventName,
            eventId: eventId,
          });
      }
    } catch (_) {}
    if (dedupeKey && dispatched) {
      rkTracked.add(dedupeKey);
      try {
        localStorage.setItem(
          'rk-tracked:' + dedupeKey,
          JSON.stringify({ ts: Date.now(), state: 'dispatched' }),
        );
      } catch (_) {}
    }
  };
  // Track Try Free CTA & MFIT final link clicks automatically
  document.querySelectorAll('a[href="/comecar/"]').forEach(function (a) {
    a.addEventListener('click', function () {
      window.rkTrack('cta_try_free_click', {
        label: (a.textContent || '').trim(),
      });
    });
  });
  document
    .querySelectorAll('a[href*="mfitpersonal.com.br"]')
    .forEach(function (a) {
      a.addEventListener('click', function () {
        window.rkTrack('mfit_trial_click', { destination: a.href });
      });
    });
  document.querySelectorAll('.rk-pdf-downloads a').forEach(function (a) {
    a.addEventListener('click', function () {
      window.rkTrack('resource_pdf_download', {
        file: a.getAttribute('href') || '',
      });
    });
  });

  // =========================================================
  // 1. AUTO IP-BASED LANGUAGE ENGINE (PT for Lusophone countries, EN for rest of world)
  // =========================================================
  const PT_COUNTRIES = new Set([
    'BR',
    'PT',
    'AO',
    'MZ',
    'CV',
    'GW',
    'ST',
    'TL',
  ]);
  const EN_DICT = {
    // Navigation & Footer
    'Como Funciona': 'How It Works',
    Resultados: 'Results',
    Receitas: 'Recipes',
    'Materiais Gratuitos': 'Free Resources',
    'Materiais gratuitos': 'Free Resources',
    Blog: 'Blog',
    Dúvidas: 'FAQ',
    'Dúvidas e Suporte': 'FAQ & Support',
    'Teste Grátis': 'Try Free',
    Missão: 'Mission',
    Suporte: 'Support',
    Termos: 'Terms',
    Privacidade: 'Privacy',
    'Preferências de cookies': 'Cookie preferences',
    // Home Hero & Trust
    'Treino com direção': 'Guided training',
    'Protocolo Essencial no MFIT, para o seu nível.':
      'Essential Protocol on MFIT, built for your level.',
    'Treino pelo seu nível': 'Built for your level',
    'Iniciante, intermediário ou avançado, em casa ou na academia.':
      'Beginner, intermediate, or advanced — at home or in the gym.',
    'Direto no app MFIT': 'Delivered on the MFIT app',
    'Treinos estruturados com vídeos, cargas e evolução registrados no MFIT.':
      'Structured workouts with videos, weights, and progress tracked on MFIT.',
    // Home Features
    'Construa sua forma física no seu nível':
      'Build fitness from your own level',
    'Escolha por onde começar': 'Choose where you start',
    'Treinos para iniciantes, intermediários e avançados adaptados ao seu condicionamento físico.':
      'Beginner, intermediate, and advanced workouts tailored to your fitness level.',
    'Treinos para cada momento': 'Workouts for every goal',
    'Força, hipertrofia, emagrecimento e condicionamento, 15 a 45 min, na academia ou em casa.':
      'Strength, muscle building, fat loss, and conditioning, 15 to 45 min, at home or in the gym.',
    'Receitas práticas': 'Practical recipes',
    'Opções simples para encaixar na rotina, sem complicação.':
      'Simple options that fit your routine, no fuss.',
    'Suporte simples por 15 dias': 'Simple 15-day support',
    'Para dúvidas de acesso, app e protocolo. Seu Protocolo Essencial não expira.':
      'For access, app, and protocol questions. Your Essential Protocol never expires.',
    'Comida deliciosa feita para você': 'Delicious food made for you',
    'Receitas práticas para a rotina': 'Practical everyday recipes',
    'Opções rápidas e saborosas pensadas para quem quer resultado sem passar horas na cozinha.':
      'Quick, tasty options designed for results without spending hours in the kitchen.',
    'Receitas para a vida real': 'Recipes for real life',
    'Pratos simples que toda a família vai gostar, além de lanches práticos e nutritivos.':
      'Simple meals the whole family will love, plus quick nutritious snacks.',
    'Ver Receitas': 'Browse Recipes',
    'Um plano simples para começar': 'A simple plan to get started',
    'Não sabe por onde começar?': 'Not sure where to begin?',
    'Foque em pequenos passos': 'Focus on small steps',
    'Tenha um programa direto ao ponto e alcançável para criar constância semana após semana.':
      'Get a clear, achievable programme to build consistency week after week.',
    // Results, Blog, Resources, Journey, FAQ
    'Histórias reais de alunos': 'Real student results',
    'Clique em qualquer relato para abrir em tela cheia ou use as setas para ver mais resultados.':
      'Click any story to view fullscreen or use the arrows to browse more results.',
    'Últimas do Blog': 'Latest from the Blog',
    'Dicas práticas de treino, força, nutrição e constância por Ruan Kovacs.':
      'Practical training, strength, nutrition, and consistency tips by Ruan Kovacs.',
    'Ver todos': 'View all',
    'Abrir Todos': 'Open all',
    'Ver todas': 'View all',
    'Baixe os guias gratuitos em PDF com receitas práticas para a rotina.':
      'Download free PDF guides with practical recipes for your routine.',
    'Comece sua jornada hoje mesmo': 'Start your journey today',
    'Perguntas frequentes': 'Frequently asked questions',
    // Recipes & Resources UI
    'Receitas por refeição': 'Recipes by meal',
    'Café da Manhã': 'Breakfasts',
    'Refeições Principais': 'Main Meals',
    Lanches: 'Snacks',
    'Todas as coleções': 'All collections',
    'Carregar mais receitas': 'Load more recipes',
    'Ver Receita →': 'View Recipe →',
    Ingredientes: 'Ingredients',
    'Modo de Preparo': 'Method',
    'Imprimir / Salvar PDF': 'Print / Save PDF',
    'Mais Receitas': 'More Recipes',
    'Baixar Grátis →': 'Download Free →',
    'Receba seu guia gratuito hoje': 'Get your free guide today',
    'Liberar PDFs (PT-BR & EN)': 'Unlock Free PDFs (EN & PT-BR)',
    'Artigos e Dicas': 'Articles & Tips',
    'Leia também': 'Read next',
    // Onboarding (All 9 steps!)
    'Começar Agora': 'Get Started',
    Continuar: 'Continue',
    '← Voltar': '← Back',
    'Treino de teste no MFIT': 'MFIT Trial Workout',
    '100% Adaptado': '100% Tailored',
    'Casa ou academia': 'Home or gym',
    'Receitas Práticas': 'Practical Recipes',
    'Fáceis para a rotina': 'Easy for busy days',
    'Receba seu plano estruturado de treino e alimentação prática — tudo organizado no app MFIT.':
      'Get your structured workout and practical nutrition plan — all organised inside the MFIT app.',
    'Qual objetivo é mais importante para você?':
      'Which goal is most important to you?',
    'Eu gostaria de...': "I'd like to...",
    'Melhorar meu condicionamento físico': 'Improve my fitness level',
    'Ficar mais forte e ganhar massa': 'Get stronger & build lean muscle',
    'Emagrecer com saúde': 'Lose weight sustainably',
    'Ter mais motivação': 'Get motivated',
    'Comer de forma mais saudável': 'Eat healthier',
    'Ter um plano claro para seguir': 'Have a clear plan to follow',
    'Sessões diretas ao ponto em casa ou na academia, com vídeos demonstrativos e evolução registrada no MFIT.':
      'Focused sessions at home or in the gym, with demo videos and progress tracked on MFIT.',
    'O que está te impedindo agora?': "What's holding you back right now?",
    'Selecione o principal desafio que você enfrenta hoje.':
      'Select the main obstacle you face right now.',
    'Manter a motivação': 'Staying motivated',
    'Encontrar tempo na rotina': 'Finding the time',
    'Não ver resultados': 'Not seeing results',
    'Comer bem com consistência': 'Eating well consistently',
    'Sentir-se sobrecarregado': 'Feeling overwhelmed',
    'Falta de um plano estruturado': 'Lack of a structured plan',
    'Você consegue.': 'You can do this.',
    'Liberar Treino de Teste no MFIT': 'Unlock My 1 Free Workout on MFIT',
    'Acessar Treino de Teste no MFIT →': 'Start My MFIT Trial Workout →',
    'Acesso Liberado': 'Access Unlocked',
    // Home FAQ & Footer & Cards
    'Guia Grátis': 'Free Guide',
    'Material Gratuito': 'Free Resource',
    'Receita em Destaque': 'Featured Recipe',
    'O que está incluído no programa?': "What's included in the programme?",
    'Preciso de equipamentos para os treinos?':
      'Do I need equipment for the workouts?',
    'Muitos treinos podem ser feitos sem equipamentos em casa, e também montamos planos completos para academia ou formato híbrido.':
      'Many workouts require no equipment at home, and we also build full gym or hybrid plans.',
    'E quando eu avançar para o Intermediário e Avançado?':
      'What happens as I progress to Intermediate and Advanced?',
    'Seu plano evolui com progressão de carga, volume e novos estímulos conforme seu desempenho registrado no MFIT.':
      'Your plan progresses with structured loads, volume, and new challenges tracked inside MFIT.',
    'Preciso de academia?': 'Do I need a gym membership?',
    'Não. O treino é adaptado para academia, casa ou rotina híbrida de acordo com o que você tem disponível.':
      'No. Your plan adapts to gym, home, or hybrid training based on what you have.',
    'Como funciona o treino de teste no MFIT?':
      'How does the 1 free workout on MFIT work?',
    'Quanto tempo duram os treinos?': 'How long are the workouts?',
    'Os treinos variam entre 15 e 45 minutos para encaixar perfeitamente na sua rotina diária.':
      'Workouts range from 15 to 45 minutes to fit smoothly into your daily schedule.',
    '© 2026 Ruan Kovacs. Todos os direitos reservados.':
      '© 2026 Ruan Kovacs. All rights reserved.',
    'Guia Definitivo de 5 Dias para Iniciantes':
      '5-Day Ultimate Beginner Guide',
    'Marmitas para a Semana': 'Meal Prep for the Week',
    'Desafio de 7 Dias Sem Açúcar': '7-Day Sugar-Free Guide',
    'Acesse todos os meus guias gratuitos em PDF para baixar em um só lugar.':
      'Access all my free PDF guides to download in one place.',
    'Escolha o guia abaixo, cadastre seu e-mail e receba direto na sua caixa de entrada. Espero que goste!':
      'Choose a guide below, enter your email, and unlock instant download. Enjoy!',
    'Preencha seu nome e e-mail abaixo para liberar o download imediato do PDF completo em Português (PT-BR) e Inglês (EN).':
      'Enter your name and email below to unlock instant download of your complete free PDF guide.',
    'Por Ruan Kovacs': 'By Ruan Kovacs',
    'Pronto para treinar com direção?': 'Ready to train with direction?',
    'Refeições em 15 Minutos': '15-Minute Meals',
    'Até 30 Minutos': '30 Minutes or Less',
    'Uma Panela Só': 'One-Pan Meals',
    'Para Toda a Família': 'Family Friendly',
    'Versões Saudáveis': 'Healthy Fakeaways',
    Vegetarianas: 'Vegetarian',
    Pescetarianas: 'Pescatarian',
    'Almoço para Levar': 'Lunch On The Go',
    Sopas: 'Soups',
    Smoothies: 'Smoothies',
    'Receitas Especiais': 'Special Recipes',
    'Mais Populares': 'Most Popular',
    Recusar: 'Decline',
    Aceitar: 'Accept',
    Início: 'Home',
    Parcerias: 'Partnerships',
    Cookies: 'Cookies',
    'Nossa equipe responde diretamente no seu e-mail cadastrado.':
      'Our team replies directly to your registered email.',
    'Enviar Mensagem': 'Send Message',
    'Propor uma parceria': 'Propose a partnership',
    'Envie os detalhes do seu projeto por e-mail.':
      'Send your project details by email.',
    'Enviar Proposta': 'Send Proposal',
    'Receitas e guias gratuitos': 'Free recipes & guides',
    '244 receitas práticas abertas e 17 materiais gratuitos em PDF para baixar.':
      '244 practical recipes and 17 free PDF guides to download.',
    'Alimentação prática para a rotina': 'Practical everyday nutrition',
    '244 receitas práticas abertas para a rotina.':
      '244 practical recipes for your routine.',
    'Pequenos passos, constância semana após semana.':
      'Small steps, consistency week after week.',
    'O que está incluído no Protocolo Essencial?':
      "What's included in the Essential Protocol?",
    'Treinos estruturados no MFIT (15 a 45 min, casa ou academia) e receitas práticas para a rotina.':
      'Structured workouts on MFIT (15 to 45 min, home or gym) and practical recipes for your routine.',
    'Preciso de academia ou equipamentos?': 'Do I need a gym or equipment?',
    'Não. O treino se adapta ao que você tem: casa, academia ou híbrido, com ou sem equipamentos.':
      'No. Training adapts to what you have: home, gym, or hybrid, with or without equipment.',
    'Você responde ao questionário, libera o 1 treino grátis no MFIT e ele permanece liberado na sua conta — sem cartão e sem cobrança automática.':
      'Answer the questionnaire, unlock your 1 free workout on MFIT, and it stays unlocked in your account — no card and no automatic charge.',
    'O protocolo expira? Como funciona o suporte?':
      'Does the protocol expire? How does support work?',
    'Seu Protocolo Essencial não expira. O suporte simples dura 15 dias a partir da confirmação, para dúvidas de acesso, app e protocolo.':
      'Your Essential Protocol never expires. Simple support lasts 15 days from confirmation, for access, app, and protocol questions.',
    'Qual a diferença para a Consultoria mensal?':
      "What's the difference from monthly Coaching?",
    'São formatos independentes, sem crédito ou abatimento: o Essencial organiza seu treino no MFIT; a Consultoria acrescenta acompanhamento individual, plano alimentar, análise de vídeo e ajustes de exercícios.':
      'They are independent formats, with no credit or deduction: Essential organises your training on MFIT; Coaching adds individual follow-up, a meal plan, video review, and exercise adjustments.',
    'Como peço suporte?': 'How do I get support?',
    'página de suporte': 'support page',
    'Treino com direção.': 'Guided training.',
    'Treino com direção, receitas práticas e suporte simples no MFIT para evoluir no seu ritmo.':
      'Guided training, practical recipes, and simple support on MFIT to progress at your own pace.',
    'Treino com direção, alimentação prática e acompanhamento no MFIT para evoluir no seu ritmo.':
      'Guided training, practical nutrition, and simple support on MFIT to progress at your own pace.',
    'Sem cartão e sem renovação automática': 'No card and no automatic renewal',
    'O treino liberado permanece na sua conta':
      'Your unlocked workout stays in your account',
    'Seu Protocolo Essencial não expira. Suporte simples por 15 dias a partir da confirmação.':
      'Your Essential Protocol never expires. Simple support for 15 days from confirmation.',
    '🌍 Outro país': '🌍 Other country',
    'Seu 1 treino grátis está pronto para liberação.':
      'Your 1 free workout is ready to unlock.',
    '1 treino grátis no MFIT': '1 free workout on MFIT',
    'Estamos confirmando sua compra': 'Confirming your order',
    'Divisão de treino preferida (opcional)':
      'Preferred training split (optional)',
    'Aguarde só um instante. Assim que o pagamento for confirmado, liberaremos o acesso ao atendimento pelo WhatsApp.':
      'Just a moment. As soon as payment is confirmed, we will unlock access to support.',
    'Qual seu nível de experiência?': 'What is your experience level?',
    'Responda estas perguntas rápidas para selecionarmos o protocolo mais adequado ao seu objetivo.':
      'Answer these quick questions so we can select the protocol that best fits your goal.',
    Avançado: 'Advanced',
    Intermediário: 'Intermediate',
    Iniciante: 'Beginner',
    'Vamos preparar seu treino': "Let's prepare your training",
    'Onde você treina?': 'Where do you train?',
    'Condicionamento físico': 'Fitness conditioning',
    'Qual é seu objetivo?': 'What is your goal?',
    'Sem preferência': 'No preference',
    'Não compartilhe este link de confirmação com outras pessoas.':
      'Do not share this confirmation link with anyone else.',
    'Treino organizado no aplicativo': 'Your workout organised in the app',
    'Acompanhe sua evolução': 'Track your progress',
    'Buscar artigos': 'Search articles',
    Categoria: 'Category',
    'Todas as categorias': 'All categories',
    'Preparo de Refeições': 'Meal prep',
    'Bem-estar': 'Well-being',
    Motivação: 'Motivation',
    Iniciantes: 'Beginners',
    'Nenhum artigo encontrado. Tente outra busca ou categoria.':
      'No articles found. Try another search or category.',
    'Pronto para treinar com direção?': 'Ready to train with direction?',
    'Experimente o 1 treino grátis no MFIT e veja o método na prática.':
      'Try the 1 free workout on MFIT and see the method in practice.',
    'Guias gratuitos em PDF sobre treino, receitas práticas e rotina.':
      'Free PDF guides on training, practical recipes, and routine.',
    '1. Responda ao questionário rápido': '1. Answer the quick questionnaire',
    '2. Receba no MFIT após o cadastro': '2. Get it in MFIT after sign-up',
    Privacidade: 'Privacy',
    'Corra seus primeiros quilômetros com Ruan Kovacs':
      'Run Your First Kilometres with Ruan Kovacs',
    'Planejamento Semanal de Treinos e Refeições':
      'Weekly Workout & Meal Planner',
    'Recomeço de 7 Dias na Primavera': '7-Day Spring Reset',
    'Experimente o 1 treino grátis no MFIT.': 'Try the 1 free workout on MFIT.',
    'Você responde ao questionário, libera o 1 treino grátis no MFIT e ele permanece liberado na sua conta.':
      'Answer the questionnaire, unlock your 1 free workout on MFIT, and it stays unlocked in your account.',
    'Política de Privacidade': 'Privacy Policy',
    'Experimente o treino de teste de 1 dia no MFIT.':
      'Try the 1 free trial workout on MFIT.',
    'Enviar respostas': 'Send answers',
    'Primeiro você faz o treino de teste. Depois, se fizer sentido, o Ruan te apresenta os próximos passos.':
      'First, you do the trial workout. Then, if it makes sense, Ruan will show you the next steps.',
  };

  // Save original PT text for every matching leaf element AND every element with data-en
  const translatableEls = [];
  document.querySelectorAll('[data-en]').forEach(function (el) {
    const pt = (el.textContent || '').trim();
    const en = el.getAttribute('data-en') || '';
    if (pt && en) translatableEls.push({ el: el, pt: pt, en: en });
  });
  document
    .querySelectorAll(
      'h1,h2,h3,h4,p,a,button,span,strong,option,label,li,small,em',
    )
    .forEach(function (el) {
      if (el.hasAttribute('data-en')) return;
      if (el.children.length === 0) {
        const txt = (el.textContent || '').trim();
        if (EN_DICT[txt]) {
          translatableEls.push({ el: el, pt: txt, en: EN_DICT[txt] });
        }
      }
    });

  let currentLang = 'pt';

  // Accessible names (aria-label/alt/title/placeholder) follow the active language.
  // Re-runnable: dynamic elements created after a language switch are covered by
  // the MutationObserver below; writes only happen when the value changes.
  function applyAccessibility() {
    // Translate alt/aria labels that declare an EN version
    document.querySelectorAll('img[data-alt-en]').forEach(function (img) {
      if (!img.dataset.altPt) img.dataset.altPt = img.alt;
      {
        const n =
          currentLang === 'en'
            ? img.getAttribute('data-alt-en')
            : img.dataset.altPt;
        if (img.alt !== n) img.alt = n;
      }
    });
    document.querySelectorAll('[data-aria-en]').forEach(function (el) {
      if (!el.dataset.ariaPt)
        el.dataset.ariaPt = el.getAttribute('aria-label') || '';
      {
        const n =
          currentLang === 'en'
            ? el.getAttribute('data-aria-en')
            : el.dataset.ariaPt;
        if (el.getAttribute('aria-label') !== n)
          el.setAttribute('aria-label', n);
      }
    });
    // Translate common accessible names, alt text and titles in EN
    const ariaMap = {
      'Menu Principal': 'Main menu',
      'Menu do Rodapé': 'Footer menu',
      'Idioma do site': 'Site language',
      'Abrir menu': 'Open menu',
      'Fechar menu': 'Close menu',
      Anterior: 'Previous',
      Próximo: 'Next',
      Fechar: 'Close',
      'Reproduzir vídeo': 'Play video',
      'Pausar vídeo': 'Pause video',
      'Ativar ou desativar som': 'Toggle sound',
      'Consentimento de cookies': 'Cookie consent',
      'País do telefone': 'Phone country',
      'Código do país': 'Country code',
      'Instagram Ruan Kovacs': 'Ruan Kovacs on Instagram',
      'Logo Ruan Kovacs': 'Ruan Kovacs logo',
      'Pausar ou reproduzir vídeo': 'Pause or play video',
      'Pausar animação': 'Pause animation',
      'Reproduzir animação': 'Play animation',
      'Pausar ou reproduzir animação': 'Pause or play animation',
      'Ampliar relato de aluno em acompanhamento':
        'Enlarge student coaching story',
      'Ampliar relato': 'Enlarge student story',
      'Suporte MFIT Ruan Kovacs': 'Ruan Kovacs MFIT support',
      Som: 'Sound',
      'Fechar visualização': 'Close view',
      'Menu administrativo': 'Admin menu',
    };
    document.querySelectorAll('[aria-label]').forEach(function (el) {
      if (!el.dataset.ariaPt)
        el.dataset.ariaPt = el.getAttribute('aria-label') || '';
      const pt = el.dataset.ariaPt;
      let en =
        el.getAttribute('data-aria-en') ||
        ariaMap[pt] ||
        EN_DICT[pt] ||
        pt
          .replace(/^Ampliar relato (\d+)$/, 'Open story $1')
          .replace(
            /^Ir para depoimento (\d+) de (\d+)$/,
            'Go to testimonial $1 of $2',
          );
      const nextAria = currentLang === 'en' ? en : pt;
      if (el.getAttribute('aria-label') !== nextAria)
        el.setAttribute('aria-label', nextAria);
    });
    const altMap = {
      'Logo Ruan Kovacs': 'Ruan Kovacs logo',
      'Painel MFIT': 'MFIT dashboard',
      'Treino organizado no MFIT': 'Workout organised on MFIT',
      'Treinos no MFIT': 'Workouts on MFIT',
      'Evolução registrada no MFIT': 'Progress tracked on MFIT',
      'Receitas práticas': 'Practical recipes',
      'Treino em casa ou academia': 'Training at home or in the gym',
      'Relato de aluno': 'Student story',
      'Mensagem de relato de aluno': 'Student story message',
      'Visualização em tela cheia': 'Fullscreen view',
      'Alimentação prática para a rotina': 'Practical everyday nutrition',
      'Construa sua forma física no seu nível':
        'Build fitness from your own level',
      'Construa força no seu nível': 'Build strength from your own level',
      'Treino organizado no aplicativo MFIT':
        'Workout organised in the MFIT app',
      'Treinos estruturados e registro de evolução no MFIT':
        'Structured workouts and progress tracking on MFIT',
      'Suporte MFIT Ruan Kovacs': 'Ruan Kovacs MFIT support',
      '12 Dias de Treino de Natal': '12 Days of Christmas Training',
      'Receitas na Panela Elétrica de Ruan Kovacs':
        'Electric Pressure Cooker Recipes by Ruan Kovacs',
      'Receitas Quentes de Inverno': 'Warm Winter Recipes',
      '7 Dias Sem Açúcar por Ruan Kovacs': '7 Days Sugar-Free by Ruan Kovacs',
      'Refeições Econômicas por Ruan Kovacs': 'Budget Meals by Ruan Kovacs',
      'Refeições Econômicas #2': 'Budget Meals #2',
      'Sopas Simples e Nutritivas': 'Simple, Nutritious Soups',
      'Organize Suas Refeições como um Profissional':
        'Organise Your Meals Like a Pro',
      'Guia para Iniciantes sobre Saúde Intestinal':
        "Beginner's Guide to Gut Health",
      'Receitas Práticas para Estudantes': 'Practical Recipes for Students',
      'Pacote de Atividades para Crianças': 'Kids Activity Pack',
      'Sabores de Verão': 'Summer Flavours',
      'Pessoa preparando refeição equilibrada':
        'Person preparing a balanced meal',
      'Pessoa preparando refeição equilibrada…':
        'Person preparing a balanced meal',
      'Mão segurando celular com panquecas e mirtilos sobre a mesa':
        'Hand holding a phone with pancakes and blueberries on the table',
      'Guia Definitivo de 5 Dias para Iniciantes':
        'The Definitive 5-Day Beginner Guide',
      'Marmitas para a Semana': 'Meal Prep for the Week',
      'Corra seus primeiros quilômetros com Ruan Kovacs':
        'Run Your First Kilometres with Ruan Kovacs',
      'Planejamento Semanal de Treinos e Refeições':
        'Weekly Workout and Meal Planner',
      'Recomeço de 7 Dias na Primavera': '7-Day Spring Reset',
      'Desafio de 7 Dias Sem Açúcar': '7-Day Sugar-Free Challenge',
      'Ruan Kovacs na academia': 'Ruan Kovacs at the gym',
      'Feedback de aluno': 'Student feedback',
      'Tela do aplicativo MFIT Personal': 'MFIT Personal app screen',
      'Painel de treino MFIT Personal': 'MFIT Personal training dashboard',
      'Pilha de panquecas com mirtilos e mel':
        'Stack of pancakes with blueberries and honey',
      'Café da Manhã': 'Breakfast',
      'Refeições Principais': 'Main Meals',
      Lanches: 'Snacks',
      'Refeições em 15 Minutos': '15-Minute Meals',
      'Até 30 Minutos': 'Under 30 Minutes',
      'Uma Panela Só': 'One Pan',
      'Para Toda a Família': 'Family Friendly',
      'Versões Saudáveis': 'Healthy Fakeaways',
      Vegetarianas: 'Vegetarian',
      Pescetarianas: 'Pescatarian',
      'Almoço para Levar': 'Lunch to Go',
      Sopas: 'Soups',
      'Receitas Especiais': 'Special Recipes',
      'Mais Populares': 'Most Popular',
    };
    document.querySelectorAll('img[alt]').forEach(function (img) {
      if (!img.dataset.altPt) img.dataset.altPt = img.alt;
      const pt = img.dataset.altPt;
      let en = img.getAttribute('data-alt-en') || altMap[pt] || EN_DICT[pt];
      if (!en) {
        const card = img.closest(
          'article, .rk-card, .rk-resource-card, .rk-blog-card, li, section',
        );
        const heading = card
          ? card.querySelector('h1[data-en],h2[data-en],h3[data-en]')
          : null;
        if (heading)
          en =
            heading.getAttribute('data-en') ||
            EN_DICT[(heading.textContent || '').trim()];
      }
      if (en) {
        const nextAlt = currentLang === 'en' ? en : pt;
        if (img.alt !== nextAlt) img.alt = nextAlt;
      }
    });
    document.querySelectorAll('[title]').forEach(function (el) {
      if (!el.dataset.titlePtAttr)
        el.dataset.titlePtAttr = el.getAttribute('title') || '';
      const pt = el.dataset.titlePtAttr;
      const en =
        el.getAttribute('data-title-en') ||
        ariaMap[pt] ||
        altMap[pt] ||
        EN_DICT[pt];
      if (en) el.setAttribute('title', currentLang === 'en' ? en : pt);
    });
    const pageTitleEn = {
      '/': 'Guided Training | Ruan Kovacs',
      '/comecar/': 'Start Your 1 Free Workout | Ruan Kovacs',
      '/resources/': 'Free Resources | Ruan Kovacs',
      '/support/': 'FAQ & Support | Ruan Kovacs',
      '/articles/': 'Blog | Ruan Kovacs',
      '/recipes/': 'Recipes | Ruan Kovacs',
    };
    if (pageTitleEn[location.pathname]) {
      if (!document.body.dataset.titlePt)
        document.body.dataset.titlePt = document.title;
      document.title =
        currentLang === 'en'
          ? pageTitleEn[location.pathname]
          : document.body.dataset.titlePt;
    }
    // Translate common form placeholders
    const phMap = {
      'Seu nome completo': 'Your full name',
      'Seu nome': 'Your name',
      'Seu melhor e-mail': 'Your best email',
      'Seu e-mail': 'Your email',
      'Seu telefone com DDD': 'Your phone number',
      'Telefone com DDD': 'Phone number',
      'Buscar receita por nome...': 'Search recipe by name...',
      'Qual é a sua dúvida?': 'How can we help you?',
      'Seu nome / empresa': 'Your name / company',
      'Seu e-mail corporativo': 'Your work email',
      'Resumo da proposta': 'Brief summary of your proposal',
      '+ código': '+ code',
      'Qual é a sua dúvida? (inclua o nome e o e-mail do cadastro)':
        'What is your question? (include the name and email used to sign up)',
      'Ex.: força, sono, proteína': 'E.g. strength, sleep, protein',
    };
    document.querySelectorAll('input[placeholder]').forEach(function (inp) {
      if (!inp.dataset.phPt) inp.dataset.phPt = inp.placeholder;
      const ptPh = inp.dataset.phPt;
      if (phMap[ptPh])
        inp.placeholder = currentLang === 'en' ? phMap[ptPh] : ptPh;
    });
  }

  let langChosenByUser = false;
  function savedLang() {
    try {
      const q = new URLSearchParams(location.search).get('lang');
      if (q === 'en' || q === 'pt') return q;
      if (
        location.pathname === '/en' ||
        location.pathname.indexOf('/en/') === 0
      )
        return 'en';
    } catch (_) {}
    try {
      const v = localStorage.getItem('rk_lang_override');
      if (v === 'pt' || v === 'en') return v;
    } catch (_) {}
    const m = document.cookie.match(/(?:^|; )rk_lang=(pt|en)(?:;|$)/);
    return m ? m[1] : null;
  }
  function applyGlobalLang(lang, persist) {
    currentLang = lang === 'en' ? 'en' : 'pt';
    document.documentElement.lang = currentLang === 'en' ? 'en' : 'pt-BR';
    if (persist) {
      langChosenByUser = true;
      try {
        localStorage.setItem('rk_lang_override', currentLang);
      } catch (_) {}
      try {
        document.cookie =
          'rk_lang=' +
          currentLang +
          '; Max-Age=31536000; Path=/; SameSite=Lax' +
          (location.protocol === 'https:' ? '; Secure' : '');
      } catch (_) {}
    }

    // Update translatable UI text
    translatableEls.forEach(function (item) {
      item.el.textContent = currentLang === 'en' ? item.en : item.pt;
    });

    // Update browser tab title if data-title-en is present on body
    if (document.body) {
      if (!document.body.dataset.titlePt)
        document.body.dataset.titlePt = document.title;
      const titleEn = document.body.getAttribute('data-title-en');
      if (titleEn)
        document.title =
          currentLang === 'en' ? titleEn : document.body.dataset.titlePt;
    }

    // Update dynamic recipe counter if present
    const rcEl = document.getElementById('rk-recipe-count');
    if (rcEl) {
      const m = (rcEl.textContent || '').match(/\d+/);
      if (m)
        rcEl.textContent =
          currentLang === 'en'
            ? m[0] + ' recipes found'
            : m[0] + ' receitas encontradas';
    }

    // Update header switcher pills
    document.querySelectorAll('[data-global-lang]').forEach(function (b) {
      b.classList.toggle(
        'is-active',
        b.getAttribute('data-global-lang') === currentLang,
      );
    });

    // Switch ALL images that have PT/EN versions (MFIT screens, Resource covers, etc.)
    document
      .querySelectorAll('img[data-src-pt][data-src-en]')
      .forEach(function (img) {
        const nextSrc = img.getAttribute(
          currentLang === 'en' ? 'data-src-en' : 'data-src-pt',
        );
        if (nextSrc) img.src = nextSrc;
      });

    applyAccessibility();
    // Switch ALL feedback cards to PT or EN automatically
    document.querySelectorAll('.rk-feedback-card').forEach(function (card) {
      const img = card.querySelector('img');
      const nextSrc = card.getAttribute(
        currentLang === 'en' ? 'data-src-en' : 'data-src-pt',
      );
      if (img && nextSrc) {
        img.src = nextSrc;
        card.setAttribute('data-lightbox', nextSrc);
      }
      card.querySelectorAll('.rk-lang-btn').forEach(function (b) {
        b.classList.toggle(
          'is-active',
          b.getAttribute('data-lang') === currentLang,
        );
      });
    });

    // Update search placeholder if present
    const sInp = document.getElementById('rk-recipe-search');
    if (sInp)
      sInp.placeholder =
        currentLang === 'en'
          ? 'Search recipe by name...'
          : 'Buscar receita por nome...';

    // Update onboarding echoed goal text if user already chose a goal
    const goalEcho = document.getElementById('rk-onb-goal-echo');
    if (goalEcho && goalEcho.dataset.chosenPt) {
      goalEcho.textContent = (
        currentLang === 'en'
          ? goalEcho.dataset.chosenEn || goalEcho.dataset.chosenPt
          : goalEcho.dataset.chosenPt
      ).toLowerCase();
    }

    // Show ONLY the matching language PDF download button (PT for Lusophone IPs, EN for rest of world)
    document.querySelectorAll('.rk-pdf-downloads a').forEach(function (a) {
      const href = a.getAttribute('href') || '';
      if (href.includes('/pdfs/pt/')) {
        a.style.display = currentLang === 'pt' ? 'inline-flex' : 'none';
      } else if (href.includes('/pdfs/en/')) {
        a.style.display = currentLang === 'en' ? 'inline-flex' : 'none';
      }
    });
  }

  // Bind header PT/EN buttons
  document.querySelectorAll('[data-global-lang]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      applyGlobalLang(btn.getAttribute('data-global-lang'), true);
    });
  });

  // Detect country by IP (/api/geo proprio -> navigator.language; sem terceiro pre-consentimento)
  (async function detectLangByIP() {
    const saved = savedLang();
    if (saved) {
      applyGlobalLang(saved, false);
      return;
    }
    let country = null;
    try {
      const r = await fetch('/api/geo', { cache: 'no-store' });
      if (r.ok) {
        const d = await r.json();
        if (d && d.country) country = String(d.country).toUpperCase();
      }
    } catch (_) {}
    // Never let slow geo detection override a choice made while it loaded,
    // nor a preference saved in another tab meanwhile.
    if (langChosenByUser || savedLang()) return;
    if (country) {
      applyGlobalLang(PT_COUNTRIES.has(country) ? 'pt' : 'en', false);
    } else {
      const navLang = (navigator.language || 'pt').toLowerCase();
      applyGlobalLang(navLang.startsWith('pt') ? 'pt' : 'en', false);
    }
  })();

  // Dynamic elements (carousel dots, lightbox, cookie banner, late menus)
  // created after the language was applied still get accessible names in
  // the active language, including a persisted EN on first load.
  let a11yTimer = 0;
  const a11yObserver = new MutationObserver(function () {
    if (a11yTimer) return;
    a11yTimer = setTimeout(function () {
      a11yTimer = 0;
      applyAccessibility();
    }, 60);
  });
  if (document.body)
    a11yObserver.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['aria-label', 'alt', 'placeholder', 'title'],
    });
  window.addEventListener('load', function () {
    applyAccessibility();
    setTimeout(applyAccessibility, 700);
  });

  // =========================================================
  // 2. Mobile Header Drawer Toggle
  // =========================================================
  const toggle = document.getElementById('rk-mobile-toggle');
  const drawer = document.getElementById('rk-mobile-drawer');
  if (toggle && drawer) {
    toggle.addEventListener('click', function () {
      const open = drawer.classList.toggle('is-open');
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      drawer.setAttribute('aria-hidden', open ? 'false' : 'true');
    });
    drawer.querySelectorAll('a').forEach(function (a) {
      a.addEventListener('click', function () {
        drawer.classList.remove('is-open');
        toggle.setAttribute('aria-expanded', 'false');
      });
    });
  }

  // =========================================================
  // 3. Horizontal Carousels (< Anterior / > Próximo)
  // =========================================================
  document.querySelectorAll('[data-carousel]').forEach(function (wrap) {
    const track = wrap.querySelector('.rk-carousel-track');
    const prev = wrap.querySelector('[data-prev]');
    const next = wrap.querySelector('[data-next]');
    if (!track) return;
    const step = 350;
    if (prev)
      prev.addEventListener('click', function () {
        track.scrollBy({ left: -step, behavior: 'smooth' });
      });
    if (next)
      next.addEventListener('click', function () {
        track.scrollBy({ left: step, behavior: 'smooth' });
      });
  });

  // =========================================================
  // 4. Per-Feedback PT / EN Toggle + Upgraded Fullscreen Lightbox (with Arrows & PT/EN inside!)
  // =========================================================
  const fbCards = Array.from(document.querySelectorAll('.rk-feedback-card'));
  fbCards.forEach(function (card) {
    const wrap = card.querySelector('.rk-lang-toggle');
    const img = card.querySelector('img');
    if (!wrap || !img) return;
    wrap.addEventListener('click', function (e) {
      e.stopPropagation();
    });
    const btns = wrap.querySelectorAll('.rk-lang-btn');
    btns.forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        const lang = btn.getAttribute('data-lang');
        const nextSrc = card.getAttribute(
          lang === 'en' ? 'data-src-en' : 'data-src-pt',
        );
        if (!nextSrc) return;
        img.src = nextSrc;
        card.setAttribute('data-lightbox', nextSrc);
        btns.forEach(function (b) {
          b.classList.toggle('is-active', b === btn);
        });
      });
    });
  });

  if (fbCards.length) {
    const lightbox = document.createElement('div');
    lightbox.id = 'rk-lightbox';
    lightbox.className = 'rk-lightbox';
    lightbox.innerHTML =
      '<button type="button" class="rk-lightbox-close" aria-label="' +
      (currentLang === 'en' ? 'Close' : 'Fechar') +
      '">×</button>' +
      '<button type="button" class="rk-lb-nav rk-lb-prev" aria-label="' +
      (currentLang === 'en' ? 'Previous' : 'Anterior') +
      '">←</button>' +
      '<img src="" alt="' +
      (currentLang === 'en'
        ? 'Fullscreen view'
        : 'Visualização em tela cheia') +
      '">' +
      '<button type="button" class="rk-lb-nav rk-lb-next" aria-label="' +
      (currentLang === 'en' ? 'Next' : 'Próximo') +
      '">→</button>';
    document.body.appendChild(lightbox);

    const lbImg = lightbox.querySelector('img');
    const lbClose = lightbox.querySelector('.rk-lightbox-close');
    const lbPrev = lightbox.querySelector('.rk-lb-prev');
    const lbNext = lightbox.querySelector('.rk-lb-next');
    let lbIndex = 0;

    function showLightbox(idx) {
      lbIndex = (idx + fbCards.length) % fbCards.length;
      const card = fbCards[lbIndex];
      const src =
        card.getAttribute(
          currentLang === 'en' ? 'data-src-en' : 'data-src-pt',
        ) || card.getAttribute('data-lightbox');
      if (src) lbImg.src = src;
      lightbox.classList.add('is-open');
    }

    fbCards.forEach(function (card, idx) {
      card.addEventListener('click', function () {
        showLightbox(idx);
      });
    });

    lbPrev.addEventListener('click', function (e) {
      e.stopPropagation();
      showLightbox(lbIndex - 1);
    });
    lbNext.addEventListener('click', function (e) {
      e.stopPropagation();
      showLightbox(lbIndex + 1);
    });
    lbClose.addEventListener('click', function () {
      lightbox.classList.remove('is-open');
    });
    lightbox.addEventListener('click', function (e) {
      if (e.target === lightbox) lightbox.classList.remove('is-open');
    });
    document.addEventListener('keydown', function (e) {
      if (!lightbox.classList.contains('is-open')) return;
      if (e.key === 'Escape') lightbox.classList.remove('is-open');
      if (e.key === 'ArrowLeft') showLightbox(lbIndex - 1);
      if (e.key === 'ArrowRight') showLightbox(lbIndex + 1);
    });
  }

  // =========================================================
  // 5. Floating Play/Pause & Mute/Unmute Video Controls
  // =========================================================
  document.querySelectorAll('.rk-video-box').forEach(function (box) {
    const vid = box.querySelector('video');
    const playBtn = box.querySelector('.rk-vid-play');
    const muteBtn = box.querySelector('.rk-vid-mute');
    if (!vid) return;
    if (playBtn) {
      playBtn.addEventListener('click', function () {
        if (vid.paused) {
          vid.play();
          playBtn.textContent = '❚❚';
        } else {
          vid.pause();
          playBtn.textContent = '▶';
        }
      });
    }
    if (muteBtn) {
      muteBtn.addEventListener('click', function () {
        vid.muted = !vid.muted;
        muteBtn.textContent = vid.muted ? '🔇' : '🔊';
      });
    }
  });

  // =========================================================
  // 6. FAQ Accordion
  // =========================================================
  document
    .querySelectorAll('.bc-faq-item, .rk-faq-item')
    .forEach(function (item) {
      const btn = item.querySelector('.bc-faq-question, .rk-faq-question');
      if (!btn) return;
      btn.addEventListener('click', function () {
        const open = item.classList.toggle('is-open');
        btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      });
    });

  // =========================================================
  // 7. Recipes Live Search, Collection Tabs & Progressive Pagination (24 per batch)
  // =========================================================
  const searchInput = document.getElementById('rk-recipe-search');
  const tabBtns = document.querySelectorAll('[data-recipe-tab]');
  const gridContainer = document.getElementById('rk-all-recipes-grid');
  const loadMoreBtn = document.getElementById('rk-load-more-recipes');
  if (gridContainer) {
    const cards = Array.from(
      gridContainer.querySelectorAll('[data-recipe-card]'),
    );
    let activeCat = 'all';
    let visibleLimit = 24;

    function renderRecipes() {
      const q = (searchInput ? searchInput.value : '').trim().toLowerCase();
      const matched = cards.filter(function (card) {
        const title = (card.getAttribute('data-title') || '').toLowerCase();
        const cats = (card.getAttribute('data-cats') || '').split(' ');
        return (
          (activeCat === 'all' || cats.includes(activeCat)) &&
          (!q || title.includes(q))
        );
      });
      cards.forEach(function (c) {
        c.style.display = 'none';
      });
      const limit = q ? matched.length : visibleLimit;
      matched.slice(0, limit).forEach(function (c) {
        c.style.display = 'flex';
      });

      const countEl = document.getElementById('rk-recipe-count');
      if (countEl) {
        countEl.textContent =
          currentLang === 'en'
            ? matched.length + ' recipes found'
            : matched.length + ' receitas encontradas';
      }
      if (loadMoreBtn) {
        const remaining = matched.length - limit;
        loadMoreBtn.style.display = remaining > 0 ? 'inline-flex' : 'none';
      }
    }

    tabBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        tabBtns.forEach(function (b) {
          b.classList.remove('is-active');
        });
        btn.classList.add('is-active');
        activeCat = btn.getAttribute('data-recipe-tab');
        visibleLimit = 24;
        renderRecipes();
      });
    });
    if (searchInput) searchInput.addEventListener('input', renderRecipes);
    if (loadMoreBtn) {
      loadMoreBtn.addEventListener('click', function () {
        visibleLimit += 24;
        renderRecipes();
      });
    }
    renderRecipes();
  }

  // Retry somente em erro transitório/ambíguo, sempre com o mesmo
  // submissionId e payload. Erro permanente nunca entra na fila local.
  // A fila guarda só o necessário para salvar o lead, por no máximo 24h,
  // e o consentimento de marketing é rechecado a cada tentativa/flush.
  const RK_PERMANENT_CODES = new Set([
    'validation_error',
    'consent_required',
    'invalid_json',
    'invalid_submission_id',
    'origin_not_allowed',
    'method_not_allowed',
    'payload_too_large',
    'unsupported_media_type',
    'identity_conflict',
    'submission_conflict',
  ]);
  function rkIsTransientLeadResult(result) {
    if (!result) return true;
    if (result.code && RK_PERMANENT_CODES.has(result.code)) return false;
    return (
      result.ambiguous ||
      [408, 409, 425, 429, 500, 502, 503, 504].includes(result.status)
    );
  }
  function rkMinimizedLeadPayload(payload) {
    const copy = Object.assign({}, payload || {});
    [
      'fbp',
      'fbc',
      'meta_test_event_code',
      'event_source_url',
      'utm_source',
      'utm_campaign',
      'utm_medium',
      'utm_content',
      'utm_term',
      'fbclid',
    ].forEach(function (k) {
      delete copy[k];
    });
    return copy;
  }
  function rkQueuePendingLead(payload, submissionId, meta, result) {
    if (!rkIsTransientLeadResult(result)) return;
    try {
      const key = 'rk-pending-leads';
      const now = Date.now();
      const list = JSON.parse(localStorage.getItem(key) || '[]').filter(
        function (x) {
          return (
            x &&
            x.v === 2 &&
            x.submissionId !== submissionId &&
            now - (x.queuedAt || 0) < 24 * 3600 * 1000
          );
        },
      );
      const attempts = Math.min(6, ((meta && meta.queueAttempts) || 0) + 1);
      const backoff = [60000, 300000, 1800000, 7200000][
        Math.min(attempts - 1, 3)
      ];
      list.push({
        v: 2,
        payload: rkMinimizedLeadPayload(payload),
        submissionId: submissionId,
        event: (meta && meta.event) || '',
        queuedAt: now,
        attempts: attempts,
        nextAttemptAt:
          now + Math.max(backoff, (result && result.retryAfterMs) || 0),
      });
      localStorage.setItem(key, JSON.stringify(list.slice(-3)));
    } catch (_) {}
  }
  async function rkFlushPendingLeads() {
    let list = [];
    try {
      list = JSON.parse(localStorage.getItem('rk-pending-leads') || '[]');
    } catch (_) {
      return;
    }
    if (!Array.isArray(list) || !list.length) return;
    const keep = [];
    for (const item of list) {
      if (
        !item ||
        item.v !== 2 ||
        Date.now() - (item.queuedAt || 0) > 24 * 3600 * 1000
      )
        continue;
      if (item.nextAttemptAt && item.nextAttemptAt > Date.now()) {
        keep.push(item);
        continue;
      }
      const r = await rkPostLeadWithRetry(
        item.payload,
        item.submissionId,
        null,
        { noQueue: true, event: item.event, queueAttempts: item.attempts || 0 },
      );
      if (r && r.saved) {
        if (item.event)
          window.rkTrack(item.event, {
            lead_saved: true,
            event_id: item.submissionId,
          });
      } else if (rkIsTransientLeadResult(r)) {
        const attempts = Math.min(6, (item.attempts || 0) + 1);
        const backoff = [60000, 300000, 1800000, 7200000][
          Math.min(attempts - 1, 3)
        ];
        keep.push(
          Object.assign({}, item, {
            attempts: attempts,
            nextAttemptAt: Date.now() + Math.max(backoff, r.retryAfterMs || 0),
          }),
        );
      }
    }
    try {
      if (keep.length)
        localStorage.setItem(
          'rk-pending-leads',
          JSON.stringify(keep.slice(-3)),
        );
      else localStorage.removeItem('rk-pending-leads');
    } catch (_) {}
  }
  function rkRetryAfterMs(res) {
    try {
      const raw = res.headers.get('Retry-After');
      if (!raw) return 0;
      const seconds = Number(raw);
      if (Number.isFinite(seconds))
        return Math.max(0, Math.min(3600000, seconds * 1000));
      const when = Date.parse(raw);
      return Number.isFinite(when)
        ? Math.max(0, Math.min(3600000, when - Date.now()))
        : 0;
    } catch (_) {
      return 0;
    }
  }
  async function rkPostLeadWithRetry(payload, submissionId, onRetry, meta) {
    let last = {
      saved: false,
      status: 0,
      attempts: 0,
      ambiguous: true,
      reason: 'timeout_or_network',
    };
    for (let attempt = 0; attempt < 3; attempt += 1) {
      if (attempt > 0) {
        const wait = Math.min(
          30000,
          Math.max(last.retryAfterMs || 0, attempt === 1 ? 2000 : 5000),
        );
        if (onRetry) onRetry(attempt, wait);
        await new Promise(function (resolve) {
          setTimeout(resolve, wait);
        });
      }
      // Consentimento explícito e recalculado em toda tentativa.
      const consent = hasTrackingConsent() === true;
      payload.marketing_tracking_consent = consent;
      if (consent) {
        try {
          const rkCookie = function (n) {
            const m = document.cookie.split('; ').find(function (c) {
              return c.startsWith(n + '=');
            });
            return m ? decodeURIComponent(m.slice(n.length + 1)) : undefined;
          };
          payload.meta_test_event_code = rkTestEventCode() || undefined;
          payload.fbp = rkCookie('_fbp');
          payload.fbc = rkCookie('_fbc');
          payload.event_source_url = location.href;
          Object.assign(payload, rkAttribution());
        } catch (_) {}
      } else {
        [
          'fbp',
          'fbc',
          'meta_test_event_code',
          'event_source_url',
          'utm_source',
          'utm_campaign',
          'utm_medium',
          'utm_content',
          'utm_term',
          'fbclid',
        ].forEach(function (k) {
          delete payload[k];
        });
      }
      try {
        const ctrl = new AbortController();
        const timer = setTimeout(function () {
          ctrl.abort();
        }, 15000);
        let res;
        try {
          res = await fetch('/api/lead', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Idempotency-Key': submissionId,
            },
            body: JSON.stringify(payload),
            signal: ctrl.signal,
          });
        } finally {
          clearTimeout(timer);
        }
        let body = null;
        try {
          body = await res.json();
        } catch (_) {}
        if (res.ok)
          return {
            saved: true,
            duplicate: !!(body && body.duplicate),
            status: res.status,
            code: (body && body.code) || '',
            attempts: attempt + 1,
            ambiguous: false,
            delivery: body && body.delivery,
          };
        last = {
          saved: false,
          status: res.status,
          code: (body && body.code) || '',
          fields: body && Array.isArray(body.fields) ? body.fields : [],
          error: (body && body.error) || '',
          attempts: attempt + 1,
          ambiguous: false,
          reason: 'http_' + res.status,
          retryAfterMs: rkRetryAfterMs(res),
        };
        if (!rkIsTransientLeadResult(last)) return last;
        if (last.retryAfterMs > 30000) break;
      } catch (_) {
        last = {
          saved: false,
          status: last.status || 0,
          code: '',
          fields: [],
          attempts: attempt + 1,
          ambiguous: true,
          reason: 'timeout_or_network',
          retryAfterMs: 0,
        };
      }
    }
    if (!(meta && meta.noQueue))
      rkQueuePendingLead(payload, submissionId, meta, last);
    return last;
  }
  function rkNewSubmissionId() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    const b = new Uint8Array(16);
    (window.crypto || {}).getRandomValues
      ? crypto.getRandomValues(b)
      : b.forEach(function (_, i) {
          b[i] = Math.floor(Math.random() * 256);
        });
    b[6] = (b[6] & 15) | 64;
    b[8] = (b[8] & 63) | 128;
    const h = Array.from(b, function (x) {
      return x.toString(16).padStart(2, '0');
    }).join('');
    return (
      h.slice(0, 8) +
      '-' +
      h.slice(8, 12) +
      '-' +
      h.slice(12, 16) +
      '-' +
      h.slice(16, 20) +
      '-' +
      h.slice(20)
    );
  }
  function rkStoredSubmissionId(scope) {
    const key = 'rk-submission:' + scope;
    try {
      let id = sessionStorage.getItem(key);
      if (!id) {
        id = rkNewSubmissionId();
        sessionStorage.setItem(key, id);
      }
      return id;
    } catch (_) {
      return rkNewSubmissionId();
    }
  }
  function rkRotateSubmissionId(scope) {
    const id = rkNewSubmissionId();
    try {
      sessionStorage.setItem('rk-submission:' + scope, id);
    } catch (_) {}
    return id;
  }
  function rkClearSubmissionId(scope) {
    try {
      sessionStorage.removeItem('rk-submission:' + scope);
    } catch (_) {}
  }
  function rkValidateLeadFields(values, requireWhatsapp) {
    const errors = [];
    const nome = String(values.nome || values.name || '').trim();
    if (nome.length < 2) errors.push('nome');
    const email = String(values.email || '')
      .trim()
      .toLowerCase();
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email))
      errors.push('email');
    if (!email && values.requireEmail) errors.push('email');
    const whatsapp = String(values.whatsapp || values.phone || '').trim();
    if (!whatsapp && requireWhatsapp) errors.push('whatsapp');
    if (whatsapp) {
      const brOk = /^\+55(?:1[1-9]|[2-9][1-9])(?:9[6-9]\d{7}|[2-5]\d{7})$/.test(
        whatsapp,
      );
      const intlOk =
        !whatsapp.startsWith('+55') && /^\+[1-9]\d{7,14}$/.test(whatsapp);
      if (!brOk && !intlOk) errors.push('whatsapp');
    }
    if (values.consent === false) errors.push('consent');
    return errors;
  }
  function rkLeadErrorMessage(result) {
    const fields = (result && result.fields) || [];
    const en = currentLang === 'en';
    if (fields.includes('whatsapp'))
      return en
        ? 'Invalid contact: check your WhatsApp number with area/country code.'
        : 'Contato inválido: confira o WhatsApp com DDD.';
    if (fields.includes('email'))
      return en
        ? 'Invalid contact: check your email address.'
        : 'Contato inválido: confira o e-mail informado.';
    if (fields.includes('nome') || fields.includes('name'))
      return en
        ? 'Check your name and try again.'
        : 'Confira seu nome e tente de novo.';
    if (fields.includes('consent'))
      return en
        ? 'Accept the Privacy Policy and Terms to continue.'
        : 'Aceite a Política de Privacidade e os Termos para continuar.';
    if (
      result &&
      (result.code === 'identity_conflict' ||
        result.code === 'submission_conflict')
    )
      return en
        ? 'Check your email and WhatsApp: they may belong to different sign-ups.'
        : 'Confira e-mail e WhatsApp: eles podem pertencer a cadastros diferentes.';
    if (result && result.status === 429)
      return en
        ? 'Too many attempts. Please wait a few minutes and try again.'
        : 'Muitas tentativas. Aguarde alguns minutos e tente de novo.';
    if (result && rkIsTransientLeadResult(result))
      return en
        ? 'We could not confirm your sign-up yet. Your details were kept for an automatic retry; please try again in a moment.'
        : 'Não conseguimos confirmar seu cadastro agora. Seus dados ficaram guardados para nova tentativa automática; tente de novo em instantes.';
    return (
      (result && result.error) ||
      (en
        ? 'Check your details and try again.'
        : 'Confira seus dados e tente de novo.')
    );
  }
  function rkShowLeadError(form, messageEl, result) {
    const fields = (result && result.fields) || [];
    if (messageEl) {
      messageEl.style.display = 'block';
      messageEl.textContent = rkLeadErrorMessage(result);
    }
    let first = null;
    fields.forEach(function (field) {
      const name = field === 'name' ? 'nome' : field;
      const input = form && form.querySelector('[name="' + name + '"]');
      if (input) {
        input.setAttribute('aria-invalid', 'true');
        if (!first) first = input;
      }
    });
    if (first) first.focus();
  }
  function rkClearLeadErrors(form, messageEl) {
    if (messageEl) messageEl.textContent = '';
    if (form)
      form.querySelectorAll('[aria-invalid="true"]').forEach(function (input) {
        input.removeAttribute('aria-invalid');
      });
  }
  rkFlushPendingLeads();
  window.addEventListener('online', rkFlushPendingLeads);
  document.addEventListener('rk:consent', function () {
    rkCaptureAttribution();
  });

  // =========================================================
  // 8. 8-Step Interactive Onboarding (/comecar/)
  // =========================================================
  const onb = document.getElementById('rk-onboarding');
  if (onb) {
    const steps = onb.querySelectorAll('.rk-onb-step');
    const backBtn = document.getElementById('rk-onb-back');
    const progressBar = onb.querySelector('.rk-onb-progress span');
    let current = 0;
    const state = {
      goal: '',
      goal_en: '',
      level: '',
      level_en: '',
      training_location: '',
      training_location_en: '',
      food_preference: '',
      food_preference_en: '',
      session_duration: '',
      session_duration_en: '',
      weekly_frequency: '',
      weekly_frequency_en: '',
      barrier: '',
      barrier_en: '',
    };
    let submissionId = '';
    const startedAt = new Date().toISOString();

    function showStep(idx) {
      current = Math.max(0, Math.min(steps.length - 1, idx));
      steps.forEach(function (s, i) {
        s.classList.toggle('is-active', i === current);
      });
      if (backBtn)
        backBtn.style.visibility = current > 0 ? 'visible' : 'hidden';
      if (progressBar)
        progressBar.style.width = ((current + 1) / steps.length) * 100 + '%';
      const goalSlot = document.getElementById('rk-onb-goal-echo');
      if (goalSlot && state.goal) {
        goalSlot.dataset.chosenPt = state.goal;
        goalSlot.dataset.chosenEn = state.goal_en || state.goal;
        goalSlot.textContent = (
          currentLang === 'en'
            ? goalSlot.dataset.chosenEn
            : goalSlot.dataset.chosenPt
        ).toLowerCase();
      }
      window.rkTrack('onboarding_step_view', { step_number: current + 1 });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    onb.querySelectorAll('[data-onb-next]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        showStep(current + 1);
      });
    });

    onb.querySelectorAll('.rk-onb-options').forEach(function (group) {
      const key = group.getAttribute('data-key');
      const stepEl = group.closest('.rk-onb-step');
      const nextBtn = stepEl ? stepEl.querySelector('[data-onb-next]') : null;
      group.querySelectorAll('.rk-onb-opt').forEach(function (opt) {
        opt.addEventListener('click', function () {
          group.querySelectorAll('.rk-onb-opt').forEach(function (o) {
            o.classList.remove('is-selected');
            const r = o.querySelector('.rk-onb-radio');
            if (r) r.textContent = '';
          });
          opt.classList.add('is-selected');
          const r = opt.querySelector('.rk-onb-radio');
          if (r) r.textContent = '✓';
          state[key] = opt.getAttribute('data-val') || '';
          state[key + '_en'] = opt.getAttribute('data-val-en') || state[key];
          if (nextBtn) nextBtn.disabled = false;
        });
      });
    });

    if (backBtn)
      backBtn.addEventListener('click', function () {
        showStep(current - 1);
      });

    const leadForm = document.getElementById('rk-onb-form');
    if (leadForm) {
      let attempted = false;
      let dirtyAfterAttempt = false;
      leadForm.addEventListener('input', function () {
        if (attempted) dirtyAfterAttempt = true;
        rkClearLeadErrors(leadForm, document.getElementById('rk-onb-err'));
      });
      onb.querySelectorAll('.rk-onb-opt').forEach(function (opt) {
        opt.addEventListener('click', function () {
          if (attempted) dirtyAfterAttempt = true;
        });
      });
      leadForm.addEventListener('submit', async function (e) {
        e.preventDefault();
        const submitBtn = leadForm.querySelector('button[type="submit"]');
        const originalText = submitBtn ? submitBtn.textContent : '';
        const errEl = document.getElementById('rk-onb-err');
        rkClearLeadErrors(leadForm, errEl);
        const fd = Object.fromEntries(new FormData(leadForm));
        const whatsapp = (function () {
          const cc =
            fd.phone_country === 'other'
              ? String(fd.phone_country_code || '').replace(/\D/g, '')
              : String(fd.phone_country || '+55').replace(/\D/g, '');
          let d = String(fd.whatsapp || '').replace(/\D/g, '');
          if (cc && d.startsWith(cc) && d.length > cc.length + 8)
            d = d.slice(cc.length);
          return '+' + cc + d;
        })();
        const consentChecked = !!(
          leadForm.querySelector('input[name="consent"]') || {}
        ).checked;
        const questionnaire = {
          objetivo: state.goal,
          objetivo_en: state.goal_en,
          nivel: state.level,
          nivel_en: state.level_en,
          local_treino: state.training_location,
          local_treino_en: state.training_location_en,
          preferencia_alimentar: state.food_preference,
          preferencia_alimentar_en: state.food_preference_en,
          duracao_treino: state.session_duration,
          duracao_treino_en: state.session_duration_en,
          frequencia_semanal: state.weekly_frequency,
          frequencia_semanal_en: state.weekly_frequency_en,
          barreira: state.barrier,
          barreira_en: state.barrier_en,
        };
        const localErrors = rkValidateLeadFields(
          {
            nome: fd.nome,
            email: fd.email,
            whatsapp: whatsapp,
            consent: consentChecked,
            requireEmail: true,
          },
          true,
        );
        [
          'objetivo',
          'nivel',
          'local_treino',
          'preferencia_alimentar',
          'duracao_treino',
          'frequencia_semanal',
        ].forEach(function (field) {
          if (!questionnaire[field]) localErrors.push('questionario.' + field);
        });
        if (localErrors.length) {
          rkShowLeadError(leadForm, errEl, {
            fields: localErrors,
            status: 400,
            code: 'validation_error',
          });
          return;
        }
        if (!submissionId)
          submissionId = rkStoredSubmissionId('comecar-onboarding');
        if (dirtyAfterAttempt) {
          submissionId = rkRotateSubmissionId('comecar-onboarding');
          dirtyAfterAttempt = false;
        }
        attempted = true;
        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent =
            currentLang === 'en' ? 'Sending...' : 'Enviando...';
        }
        let leadResult = null;
        try {
          leadResult = await rkPostLeadWithRetry(
            {
              nome: fd.nome,
              email: fd.email,
              whatsapp: whatsapp,
              objetivo: state.goal,
              barreira: state.barrier,
              questionario: questionnaire,
              questionario_versao: 'onboarding-v2',
              questionario_iniciado_em: startedAt,
              client_submission_id: submissionId,
              ...rkAttribution(),
              lang: currentLang,
              origem: 'comecar-onboarding',
              pagina: location.pathname,
              consent: consentChecked,
              marketing_opt_in: !!(
                leadForm.querySelector('input[name="marketing_opt_in"]') || {}
              ).checked,
              consent_text_version: 'privacy-terms-v1',
            },
            submissionId,
            function () {
              if (submitBtn)
                submitBtn.textContent =
                  currentLang === 'en'
                    ? 'Almost there, confirming...'
                    : 'Quase lá, confirmando...';
            },
            { event: 'onboarding_lead_submit' },
          );
        } catch (_) {
          leadResult = {
            saved: false,
            status: 0,
            ambiguous: true,
            reason: 'exception',
            fields: [],
          };
        }
        if (leadResult && leadResult.saved) {
          const eventId = submissionId;
          rkClearSubmissionId('comecar-onboarding');
          submissionId = '';
          attempted = false;
          const doneBox = document.getElementById('rk-onb-done');
          const firstName = (fd.nome || 'Aluno').split(' ')[0];
          const nameEl = document.getElementById('rk-onb-done-name');
          if (nameEl) nameEl.textContent = firstName;
          leadForm.style.display = 'none';
          if (doneBox) doneBox.style.display = 'block';
          window.rkTrack('onboarding_lead_submit', {
            lead_saved: true,
            event_id: eventId,
          });
          return;
        }
        window.rkTrack('onboarding_lead_submit_failed', {
          lead_saved: false,
          status: leadResult ? leadResult.status : 0,
          attempts: leadResult ? leadResult.attempts : 0,
          ambiguous: !!(leadResult && leadResult.ambiguous),
          reason: leadResult ? leadResult.reason : 'unknown',
        });
        if (leadResult && !rkIsTransientLeadResult(leadResult))
          dirtyAfterAttempt = true;
        rkShowLeadError(
          leadForm,
          errEl,
          leadResult || { fields: [], status: 0 },
        );
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = originalText;
        }
      });
    }
    showStep(0);
  }

  // =========================================================
  // 9. Resource Capture Form -> Unlocks PDFs AFTER Name + Email
  // =========================================================
  document.querySelectorAll('.rk-capture-form').forEach(function (form) {
    if (form.id === 'rk-onb-form') return;
    let attempted = false;
    let dirtyAfterAttempt = false;
    form.addEventListener('input', function () {
      if (attempted) dirtyAfterAttempt = true;
      rkClearLeadErrors(form, form.querySelector('.rk-form-msg'));
    });
    form.addEventListener('submit', async function (e) {
      e.preventDefault();
      const isSupport = form.getAttribute('data-support-form') === '1';
      const isMaterial = form.getAttribute('data-static-form') === '1';
      if (!isSupport && !isMaterial) return;
      const fd = Object.fromEntries(new FormData(form));
      const btn = form.querySelector('button[type="submit"]');
      const originalText = btn ? btn.textContent : '';
      const msg = form.querySelector('.rk-form-msg');
      rkClearLeadErrors(form, msg);
      const scope = isSupport ? 'suporte' : 'material:' + location.pathname;
      const consentChecked = !!(
        form.querySelector('input[name="consent"]') ||
        form.querySelectorAll('input[type="checkbox"]')[0] ||
        {}
      ).checked;
      const localErrors = rkValidateLeadFields(
        {
          nome: fd.nome || fd.name || 'Contato',
          email: fd.email,
          whatsapp: fd.whatsapp || fd.phone,
          consent: consentChecked,
          requireEmail: true,
        },
        false,
      );
      if (localErrors.length) {
        rkShowLeadError(form, msg, {
          fields: localErrors,
          status: 400,
          code: 'validation_error',
        });
        return;
      }
      if (!form.dataset.submissionId)
        form.dataset.submissionId = rkStoredSubmissionId(scope);
      if (dirtyAfterAttempt) {
        form.dataset.submissionId = rkRotateSubmissionId(scope);
        dirtyAfterAttempt = false;
      }
      attempted = true;
      if (btn) {
        btn.disabled = true;
        btn.textContent = currentLang === 'en' ? 'Sending...' : 'Enviando...';
      }
      const payload = isSupport
        ? {
            ...fd,
            consent: consentChecked,
            consent_text_version: 'privacy-terms-v1',
            lang: currentLang,
            origem: 'suporte',
            pagina: location.pathname,
            client_submission_id: form.dataset.submissionId,
          }
        : {
            ...fd,
            lang: currentLang,
            origem: 'material-gratuito',
            pagina: location.pathname,
            ...rkAttribution(),
            client_submission_id: form.dataset.submissionId,
            consent: consentChecked,
            marketing_opt_in: !!(
              form.querySelector('input[name="marketing_opt_in"]') ||
              form.querySelectorAll('input[type="checkbox"]')[1] ||
              {}
            ).checked,
            consent_text_version: 'privacy-terms-v1',
          };
      const result = await rkPostLeadWithRetry(
        payload,
        form.dataset.submissionId,
        null,
        isMaterial ? { event: 'resource_lead_submit' } : null,
      );
      if (result && result.saved) {
        const eventId = form.dataset.submissionId;
        rkClearSubmissionId(scope);
        delete form.dataset.submissionId;
        attempted = false;
        if (msg) {
          msg.style.display = 'block';
          msg.textContent = isSupport
            ? currentLang === 'en'
              ? 'Message sent. We will reply to the email you provided.'
              : 'Mensagem enviada. Responderemos no e-mail que você informou.'
            : currentLang === 'en'
              ? 'Ready! Your free PDF guide (EN) is unlocked below.'
              : 'Pronto! Seu PDF completo em Português (PT-BR) foi liberado abaixo.';
        }
        if (isMaterial) {
          const box = form.closest('.rk-capture-box');
          const dl = box ? box.querySelector('.rk-pdf-downloads') : null;
          if (dl) {
            dl.hidden = false;
            dl.style.display = 'flex';
            dl.querySelectorAll('a').forEach(function (a) {
              const href = a.getAttribute('href') || '';
              if (href.includes('/pdfs/pt/'))
                a.style.display = currentLang === 'pt' ? 'inline-flex' : 'none';
              if (href.includes('/pdfs/en/'))
                a.style.display = currentLang === 'en' ? 'inline-flex' : 'none';
            });
          }
          window.rkTrack('resource_lead_submit', {
            resource_path: location.pathname,
            lead_saved: true,
            event_id: eventId,
          });
        }
        if (btn) btn.style.display = 'none';
        return;
      }
      if (result && !rkIsTransientLeadResult(result)) dirtyAfterAttempt = true;
      rkShowLeadError(form, msg, result || { fields: [], status: 0 });
      if (btn) {
        btn.disabled = false;
        btn.textContent = originalText;
      }
    });
  });
});

// Clique no vídeo = tela cheia automática (iOS/Android/PC)
document.querySelectorAll('.rk-video-box').forEach(function (box) {
  var vid = box.querySelector('video');
  if (!vid) return;
  box.style.cursor = 'pointer';
  box.addEventListener('click', function (e) {
    if (e.target.closest('.rk-vid-btn')) return;
    vid.muted = false;
    vid.play().catch(function () {});
    try {
      if (vid.webkitEnterFullscreen) vid.webkitEnterFullscreen();
      else if (vid.requestFullscreen) vid.requestFullscreen();
      else if (box.requestFullscreen) box.requestFullscreen();
    } catch (err) {}
  });
});

// Sincroniza ícone mudo com estado real
document.querySelectorAll('.rk-video-box').forEach(function (box) {
  var vid = box.querySelector('video'),
    btn = box.querySelector('.rk-vid-mute');
  if (!vid || !btn) return;
  function sync() {
    btn.textContent = vid.muted ? '🔇' : '🔊';
  }
  vid.addEventListener('volumechange', sync);
  sync();
});

(function () {
  if (location.pathname.startsWith('/comecar')) return;
  var a = document.createElement('a');
  a.href = '/comecar/';
  a.className = 'rk-float-cta';
  function setTxt() {
    a.textContent =
      document.documentElement.lang === 'en' ? 'Try Free' : 'Teste Grátis';
  }
  setTxt();
  new MutationObserver(setTxt).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['lang'],
  });
  document.body.appendChild(a);
  addEventListener(
    'scroll',
    function () {
      a.classList.toggle(
        'is-on',
        scrollY > 650 &&
          scrollY < document.body.scrollHeight - innerHeight - 500,
      );
    },
    { passive: true },
  );
})();
