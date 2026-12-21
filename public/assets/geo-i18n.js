(() => {
  const EURO_COUNTRIES = new Set([
    'AD',
    'AT',
    'BE',
    'CY',
    'DE',
    'EE',
    'ES',
    'FI',
    'FR',
    'GR',
    'HR',
    'IE',
    'IT',
    'LT',
    'LU',
    'LV',
    'MC',
    'ME',
    'MT',
    'NL',
    'PT',
    'SI',
    'SK',
    'SM',
    'VA',
    'XK',
  ]);
  const PORTUGUESE_COUNTRIES = new Set([
    'AO',
    'BR',
    'CV',
    'GW',
    'MZ',
    'PT',
    'ST',
    'TL',
  ]);

  const EN = {
    'Treinador Ruan | Seu próximo passo começa aqui':
      'Coach Ruan | Your next step starts here',
    'Pular para o conteúdo': 'Skip to content',
    TREINADOR: 'COACH',
    Início: 'Home',
    'Minha trajetória': 'My journey',
    'Meu trabalho': 'My work',
    Metodologia: 'Method',
    'Protocolo Essencial': 'Essential Protocol',
    Resultados: 'Results',
    Avaliações: 'Reviews',
    'Perguntas frequentes': 'Frequently asked questions',
    Contato: 'Contact',
    'Falar no Direct': 'Message on Instagram',
    'TREINADOR RUAN KOVACS': 'COACH RUAN KOVACS',
    EVOLUÇÃO: 'PROGRESS',
    COM: 'WITH ',
    'MÉTODO,': 'METHOD,',
    CIÊNCIA: 'SCIENCE',
    E: ' AND',
    ACOMPANHAMENTO: 'PROFESSIONAL',
    PROFISSIONAL: 'COACHING',
    'Treinamentos inteligentes para ganho de força, definição e saúde, desenvolvidos por Ruan Kovacs, Personal Trainer.':
      'Smart training for strength, definition and health, developed by Ruan Kovacs, Personal Trainer.',
    'Conhecer o Protocolo Essencial': 'See the Essential Protocol',
    'Saiba mais': 'Learn more',
    'Seleção para seu perfil': 'Selected for your profile',
    'Método estruturado': 'Structured method',
    'Saúde e performance': 'Health and performance',
    'Histórias de alunos': 'Client stories',
    'VOCÊ NÃO PRECISA COMEÇAR NO ESCURO': 'YOU DO NOT NEED TO START BLIND',
    'Treinar sem direção pode deixar tudo mais difícil.':
      'Training without direction can make everything harder.',
    'Escolher exercícios, organizar os dias e manter uma rotina pode parecer complicado quando falta um ponto de partida.':
      'Choosing exercises, organizing your days and keeping a routine can feel complicated without a clear starting point.',
    'Você não sabe como organizar os treinos.':
      'You do not know how to organize your workouts.',
    'Tem dúvidas sobre quais exercícios priorizar.':
      'You are unsure which exercises to prioritize.',
    'Começa animado, mas sente dificuldade para manter a consistência.':
      'You start motivated, but struggle to stay consistent.',
    'MINHA METODOLOGIA': 'MY METHOD',
    'Treinamento com estratégia e propósito.':
      'Training with strategy and purpose.',
    'Uma metodologia que une conhecimento técnico, experiência prática e critérios claros para construir consistência, com mais saúde, força, disposição e bem-estar.':
      'A method that combines technical knowledge, practical experience and clear criteria to build consistency, health, strength, energy and well-being.',
    'Mais organização': 'More organization',
    'Uma estrutura para você entender melhor sua rotina de treinamento.':
      'A structure that helps you understand your training routine.',
    Direcionamento: 'Direction',
    'Um ponto de partida com exercícios organizados de acordo com o protocolo elegível.':
      'A starting point with exercises organized according to the eligible protocol.',
    'Acesso simples': 'Simple access',
    'Conheça a proposta, faça a triagem e siga as orientações de entrega previstas.':
      'Review the offer, complete screening and follow the delivery instructions.',
    'COMO FUNCIONA': 'HOW IT WORKS',
    'Três passos para começar.': 'Three steps to get started.',
    'Um processo simples, com informações claras em cada etapa.':
      'A simple process, with clear information at every step.',
    'Saiba mais': 'Learn more',
    'No Direct, você informa objetivo, local, experiência, frequência e qualquer dor, lesão ou limitação.':
      'On Instagram Direct, share your goal, training location, experience, frequency and any pain, injury or limitation.',
    'Confirme a elegibilidade': 'Confirm eligibility',
    'Se houver um protocolo compatível, você recebe um link individual e seguro de pagamento da Stripe.':
      'If a compatible protocol is available, you receive an individual secure Stripe payment link.',
    'Receba no MFIT': 'Receive it in MFIT',
    'Após a confirmação do pagamento, a entrega e as instruções de acesso seguem pelo WhatsApp.':
      'After payment is confirmed, delivery and access instructions are sent by WhatsApp.',
    PROTOCOLO: 'ESSENTIAL ',
    ESSENCIAL: 'PROTOCOL',
    'Um protocolo estruturado, selecionado pela sua triagem e entregue no aplicativo MFIT.':
      'A structured protocol selected through screening and delivered in the MFIT app.',
    'Seleção por objetivo, nível, local e frequência':
      'Selected by goal, level, location and frequency',
    'Acesso ao protocolo no MFIT por 12 meses':
      '12 months of protocol access in MFIT',
    '7 dias de acompanhamento ativo no WhatsApp':
      '7 days of active WhatsApp follow-up',
    '30 dias de suporte para acesso e utilização':
      '30 days of access and usage support',
    'Não inclui consultoria individual nem revisão semanal':
      'Does not include individual coaching or weekly reviews',
    'Troca ou reembolso em até 7 dias, conforme as condições dos':
      '7-day exchange or refund policy, subject to the ',
    'Termos de Uso': 'Terms of Use',
    '.': '.',
    '30 dias de suporte de acesso': '30 days of access support',
    '7 dias de acompanhamento ativo': '7 days of active follow-up',
    'Até 2 vídeos de execução por semana': 'Up to 2 form-check videos per week',
    Avaliações: 'Reviews',
    CIÊNCIA: 'SCIENCE',
    'Chamar no WhatsApp': 'Message on WhatsApp',
    'Check-ins e acompanhamento': 'Check-ins and follow-up',
    Contato: 'Contact',
    Direcionamento: 'Guidance',
    ESSENCIAL: 'ESSENTIAL',
    FREQUENTES: 'QUESTIONS',
    Início: 'Home',
    'MFIT por 12 meses': 'MFIT for 12 months',
    Metodologia: 'Methodology',
    Privacidade: 'Privacy',
    'Protocolo ajustado ao seu momento':
      'Protocol adjusted to your current level',
    'Protocolo selecionado para seu perfil':
      'Protocol selected for your profile',
    Resultados: 'Results',
    'Revisão semanal do Ruan': 'Weekly check-in with Ruan',
    TRAJETÓRIA: 'JOURNEY',
    TREINADOR: 'COACH',
    'CONHEÇA MINHA': 'MY',
    'Protocolo de treino no aplicativo, selecionado para seu objetivo, nível e rotina.':
      'An app-based training protocol selected for your goal, level and routine.',
    'MFIT · 12 meses de acesso · pagamento único':
      'MFIT · 12 months of access · one-time payment',
    'Um protocolo estruturado, selecionado para o seu perfil e entregue no aplicativo MFIT.':
      'A structured protocol, selected for your profile and delivered in the MFIT app.',
    'Inclui a seleção de um protocolo estruturado para seu perfil, acesso no MFIT por 12 meses, 7 dias de acompanhamento ativo no WhatsApp e 30 dias de suporte para acesso e utilização. Não inclui consultoria individual, revisão semanal, dieta personalizada ou ajustes periódicos.':
      'It includes selection of a structured protocol for your profile, 12 months of MFIT access, 7 days of active WhatsApp follow-up and 30 days of access and usage support. It does not include individual coaching, weekly reviews, a personalized diet or periodic adjustments.',
    'Treinador Ruan | Protocolo Essencial': 'Coach Ruan | Essential Protocol',
    'No Protocolo Essencial, o treino é selecionado para seu perfil entre protocolos estruturados; ele não é prescrito do zero para cada pessoa. Ajustes individuais e revisão semanal fazem parte da Consultoria Acompanhada.':
      'In the Essential Protocol, your workout is selected for your profile from structured protocols; it is not prescribed from scratch for each person. Individual adjustments and weekly reviews are part of Guided Coaching.',
    'Depois da avaliação rápida, você recebe um checkout individual da Stripe. Com o pagamento confirmado pelo sistema, a entrega segue pelo WhatsApp com o link do MFIT e as instruções de acesso. Não é necessário enviar comprovante.':
      'After the quick assessment, you receive an individual Stripe checkout. Once payment is confirmed, delivery is sent by WhatsApp with the MFIT link and access instructions. You do not need to send a receipt.',
    'SAIBA MAIS': 'LEARN MORE',
    'ESCOLHA COM CLAREZA': 'CHOOSE WITH CLARITY',
    'Essencial ou Consultoria?': 'Essential or Coaching?',
    'Pagamento único': 'One-time payment',
    'Consultoria Acompanhada': 'Guided Coaching',
    'Revisão e ajustes contínuos': 'Ongoing reviews and adjustments',
    'Não há link público de pagamento. Se você for elegível, o checkout individual será enviado após a triagem.':
      'There is no public payment link. If you are eligible, your individual checkout will be sent after screening.',
    CONHEÇA: 'DISCOVER',
    MINHA: 'JOURNEY',
    TRAJETÓRIA: 'JOURNEY',
    'Formação, experiência e o propósito que me trouxe até aqui.':
      'Education, experience and the purpose that brought me here.',
    'MEU TRABALHO': 'MY WORK',
    'NA PRÁTICA': 'IN PRACTICE',
    'Veja como é o meu acompanhamento, a orientação dos treinos e o suporte aos meus alunos no dia a dia.':
      'See how my coaching, workout guidance and day-to-day client support work.',
    'A METODOLOGIA': 'THE METHOD',
    'Veja como o treino digital é organizado e como os ajustes acompanham sua evolução.':
      'See how digital training is organized and how adjustments follow your progress.',
    'DEPOIMENTOS E HISTÓRIAS REAIS': 'REAL TESTIMONIALS AND STORIES',
    'Relatos de alunos em acompanhamento ou consultoria. Eles não representam promessa de resultado nem o suporte incluído no Protocolo Essencial; resultados variam conforme cada pessoa.':
      'Reports from coaching or consulting clients, shown in their original Portuguese. They are not a promise of results or a representation of Essential Protocol support; results vary by person.',
    'Disposição e rotina': 'Energy and routine',
    'Toque para ampliar': 'Tap to enlarge',
    'Evolução em um mês': 'Progress in one month',
    'Superação e constância': 'Resilience and consistency',
    'Consistência e evolução': 'Consistency and progress',
    'A evolução continua': 'Progress continues',
    'Mudança e recomeço': 'Change and a fresh start',
    'Dedicação e evolução': 'Dedication and progress',
    'Jornada de transformação': 'Transformation journey',
    'Desafios e retomadas': 'Challenges and comebacks',
    'Acompanhamento próximo': 'Close follow-up',
    'Mais confiança': 'More confidence',
    'Fases da evolução': 'Stages of progress',
    'Feedback de acompanhamento': 'Coaching feedback',
    'Use as setas ou deslize para ver mais histórias. Toque em qualquer imagem para ampliar.':
      'Use the arrows or swipe to see more stories. Tap any image to enlarge it.',
    AVALIAÇÕES: 'GOOGLE ',
    'NO GOOGLE': 'REVIEWS',
    'Opiniões de alunos e clientes sobre o meu trabalho.':
      'Client opinions about my work, shown in their original Portuguese.',
    PERGUNTAS: 'FREQUENTLY ASKED',
    FREQUENTES: 'QUESTIONS',
    'Tire suas dúvidas e saiba mais sobre o treinamento e o acompanhamento.':
      'Find answers about the training and coaching.',
    'O que está incluído no Protocolo Essencial?':
      'What is included in the Essential Protocol?',
    'Inclui a seleção de um protocolo estruturado por triagem, acesso no MFIT por 12 meses, 7 dias de acompanhamento ativo no WhatsApp e 30 dias de suporte para acesso e utilização. Não inclui consultoria individual, revisão semanal, dieta personalizada ou ajustes periódicos.':
      'It includes screening-based selection of a structured protocol, 12 months of MFIT access, 7 days of active WhatsApp follow-up and 30 days of access and usage support. It does not include individual coaching, weekly reviews, a personalized diet or periodic adjustments.',
    'Preciso frequentar uma academia?': 'Do I need a gym membership?',
    'O protocolo deve ser utilizado conforme a estrutura e os equipamentos previstos. Se você treina em casa ou tem acesso limitado a equipamentos, fale com o Ruan antes da compra para confirmar se o Protocolo Essencial atende à sua realidade.':
      'The protocol must be used with the facilities and equipment it requires. If you train at home or have limited equipment, talk to Ruan before buying to confirm whether the Essential Protocol fits your situation.',
    'Os treinos são personalizados?': 'Are the workouts personalized?',
    'No Protocolo Essencial, o treino é selecionado por triagem entre protocolos estruturados; ele não é prescrito do zero para cada pessoa. Ajustes individuais e revisão semanal fazem parte da Consultoria Acompanhada.':
      'In the Essential Protocol, your workout is selected through screening from structured protocols; it is not prescribed from scratch for each person. Individual adjustments and weekly reviews are part of Guided Coaching.',
    'Como recebo meus treinos?': 'How do I receive my workouts?',
    'Depois da triagem, você recebe um checkout individual da Stripe. Com o pagamento confirmado pelo sistema, a entrega segue pelo WhatsApp com o link do MFIT e as instruções de acesso. Não é necessário enviar comprovante.':
      'After screening, you receive an individual Stripe checkout. Once the system confirms payment, delivery is sent by WhatsApp with the MFIT link and access instructions. You do not need to send a receipt.',
    'Posso treinar mesmo sendo iniciante?': 'Can I join as a beginner?',
    'Pode, se a avaliação indicar um protocolo compatível com seu objetivo e rotina.':
      'Yes, if the assessment identifies a protocol that fits your goal and routine.',
    'Como funcionam os ajustes dos treinos?':
      'How do workout adjustments work?',
    'No acompanhamento individual, os ajustes são definidos com base no feedback e na evolução registrada. O Protocolo Essencial é um protocolo estruturado de entrada e não inclui, por si só, acompanhamento contínuo ou ajustes individuais periódicos.':
      'In individual coaching, adjustments are based on feedback and recorded progress. The Essential Protocol is a structured entry-level protocol and does not itself include ongoing coaching or periodic individual adjustments.',
    'Qual a diferença entre o Protocolo Essencial e o acompanhamento?':
      'What is the difference between the Essential Protocol and coaching?',
    'Como faço para contratar?': 'How do I sign up?',
    'SUA EVOLUÇÃO': 'YOUR PROGRESS',
    'COMEÇA COM': 'STARTS WITH',
    'UMA DECISÃO.': 'ONE DECISION.',
    'Saiba mais.': 'Learn more.',
    'Se houver um protocolo compatível com seu objetivo e rotina, você recebe as condições e o checkout individual.':
      'If a protocol fits your goal and routine, you will receive the terms and your individual checkout.',
    'Chamar @ruan.kovacs no Direct': 'Message @ruan.kovacs on Instagram',
    'Treinamento com direção, organização e consistência.':
      'Training with direction, organization and consistency.',
    Privacidade: 'Privacy',
    'Termos de uso': 'Terms of use',
    'Preferências de cookies': 'Cookie preferences',
    'Treinador Ruan. Todos os direitos reservados.':
      'Coach Ruan. All rights reserved.',
    'Informações comerciais sujeitas às condições oficiais do produto.':
      'Commercial information is subject to the official product terms.',
    'Sua privacidade importa': 'Your privacy matters',
    'Cookies não essenciais e tecnologias de marketing só serão utilizados após sua autorização. Você pode alterar sua escolha a qualquer momento.':
      'Non-essential cookies and marketing technologies will only be used with your permission. You can change your choice at any time.',
    Recusar: 'Decline',
    'Aceitar cookies de marketing': 'Accept marketing cookies',
    'Comece com mais direção': 'Start with clearer direction',
    'VER TREINO': 'SEE TRAINING',
  };

  function marketFor(country) {
    if (country === 'BR') {
      return { country, language: 'pt', currency: 'BRL', price: 'R$ 47,90' };
    }
    if (country === 'PT') {
      return { country, language: 'pt', currency: 'EUR', price: '€ 29,90' };
    }
    if (EURO_COUNTRIES.has(country)) {
      return { country, language: 'en', currency: 'EUR', price: '€29.90' };
    }
    if (country === 'CA') {
      return { country, language: 'en', currency: 'CAD', price: 'CAD 39.90' };
    }
    return {
      country: country || 'US',
      language: PORTUGUESE_COUNTRIES.has(country) ? 'pt' : 'en',
      currency: 'USD',
      price: PORTUGUESE_COUNTRIES.has(country) ? 'US$ 29,90' : 'US$29.90',
    };
  }

  function translatePage() {
    const walker = document.createTreeWalker(
      document.documentElement,
      NodeFilter.SHOW_TEXT,
    );
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach((node) => {
      const original = node.nodeValue.replace(/\s+/g, ' ').trim();
      if (Object.prototype.hasOwnProperty.call(EN, original)) {
        node.nodeValue = EN[original];
      }
    });
    document.title = EN[document.title] || document.title;
    const description = document.querySelector('meta[name="description"]');
    if (description) {
      description.content =
        'Essential Protocol by Coach Ruan: structured training selected through screening and delivered in MFIT.';
    }
  }

  function countryName(market) {
    try {
      return new Intl.DisplayNames(
        [market.language === 'pt' ? 'pt-BR' : 'en'],
        { type: 'region' },
      ).of(market.country);
    } catch {
      return market.country;
    }
  }

  function applyMarket(market) {
    const pt = market.language === 'pt';
    document.documentElement.lang = pt ? 'pt-BR' : 'en';
    document.documentElement.dataset.country = market.country;
    document.documentElement.dataset.currency = market.currency;
    if (!pt) translatePage();

    const name = countryName(market).toUpperCase();
    const tag = document.querySelector('.essential-tag');
    const planLabel = document.querySelector('.plan-original-price');
    const price = document.querySelector('.plan-price');
    const comparePrice = document.querySelector('.essential-compare-price');
    if (comparePrice) comparePrice.textContent = market.price;
    const consultoria = document.querySelector('.consultoria-price');
    if (consultoria)
      consultoria.textContent =
        market.currency === 'BRL'
          ? 'R$ 197/mês'
          : market.currency === 'EUR'
            ? market.language === 'pt'
              ? '€ 69/mês'
              : '€69/month'
            : market.currency === 'CAD'
              ? 'CAD 119/month'
              : 'US$89/month';
    const note = document.querySelector('.plan-card p:not(.plan-price)');
    const ctaMessage = document.querySelector('.buy-cta-price-holder');
    const faqAnswers = document.querySelectorAll('.faq-answer p');

    if (tag) tag.textContent = `ONLINE · ${name}`;
    if (planLabel) {
      planLabel.textContent = pt ? `PAGAMENTO ÚNICO` : `ONE-TIME PAYMENT`;
    }
    if (price) price.textContent = market.price;
    if (note) {
      note.textContent = pt
        ? 'Pagamento único, sem mensalidade. Protocolo selecionado para seu objetivo, nível e rotina.'
        : 'One-time payment, no monthly fee. Protocol selected for your goal, level and routine.';
    }
    if (ctaMessage) {
      ctaMessage.textContent = '';
      ctaMessage.hidden = true;
      const cta = document.querySelectorAll(
        '.essential-buy-cta, .essential-buy-cta-link',
      );
      cta.forEach((el) => {
        el.href =
          'https://wa.me/5538999682082?text=' +
          encodeURIComponent(
            pt
              ? `Olá! Quero saber do Protocolo Essencial (${market.country}).`
              : `Hi! I'd like to learn more about the Essential Protocol (${market.country}).`,
          );
      });
    }
    if (faqAnswers[6]) {
      faqAnswers[6].textContent = pt
        ? `O Protocolo Essencial é um pagamento único de ${market.price} por um protocolo selecionado por triagem. A Consultoria Acompanhada é mensal e inclui revisão semanal do Ruan, ajustes e análise de execução.`
        : `The Essential Protocol is a one-time ${market.price} payment for a protocol selected through screening. Guided Coaching is monthly and includes Ruan's weekly review, adjustments and exercise-form analysis.`;
    }
    if (faqAnswers[7]) {
      faqAnswers[7].textContent = pt
        ? `Chame no WhatsApp com a mensagem “Olá! Quero saber do Protocolo Essencial (${market.country}).” A triagem confirma país, preço e moeda antes do pagamento; somente pessoas elegíveis recebem o checkout individual.`
        : `Message us on WhatsApp: “Hi! I'd like to learn more about the Essential Protocol (${market.country}).” Screening confirms country, price and currency before payment; only eligible people receive an individual checkout.`;
    }
    window.dispatchEvent(
      new CustomEvent('essential-market', { detail: market }),
    );
  }

  async function detectMarket() {
    try {
      const response = await fetch('/api/geo', {
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      });
      const data = response.ok ? await response.json() : {};
      applyMarket(marketFor(data.country || null));
    } catch {
      applyMarket(marketFor(null));
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', detectMarket, {
      once: true,
    });
  } else {
    void detectMarket();
  }
})();
