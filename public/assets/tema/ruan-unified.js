document.addEventListener('DOMContentLoaded', function () {
	// =========================================================
	// 0. CONVERSION TRACKING HELPER (GA4 / dataLayer / Meta Pixel — Cookie Consent Aware)
	// =========================================================
	window.dataLayer = window.dataLayer || [];
	function hasTrackingConsent() {
		try {
			const c = localStorage.getItem('rk_cookie_consent') || localStorage.getItem('cookie_consent');
			return c !== 'rejected';
		} catch (_) { return true; }
	}
	window.rkTrack = function (eventName, params) {
		if (!hasTrackingConsent()) return;
		const payload = Object.assign({ event: eventName, page_path: location.pathname, lang: document.documentElement.lang || 'pt-BR' }, params || {});
		try { window.dataLayer.push(payload); } catch (_) {}
		try { if (typeof window.gtag === 'function') window.gtag('event', eventName, params || {}); } catch (_) {}
		try {
			if (typeof window.fbq === 'function') {
				if (eventName === 'onboarding_lead_submit' || eventName === 'resource_lead_submit') window.fbq('track', 'Lead', params || {});
				else if (eventName === 'mfit_trial_click') window.fbq('track', 'StartTrial', params || {});
				else window.fbq('trackCustom', eventName, params || {});
			}
		} catch (_) {}
	};
	// Track Try Free CTA & MFIT final link clicks automatically
	document.querySelectorAll('a[href="/comecar/"]').forEach(function (a) {
		a.addEventListener('click', function () {
			window.rkTrack('cta_try_free_click', { label: (a.textContent || '').trim() });
		});
	});
	document.querySelectorAll('a[href*="mfitpersonal.com.br"]').forEach(function (a) {
		a.addEventListener('click', function () {
			window.rkTrack('mfit_trial_click', { destination: a.href });
		});
	});
	document.querySelectorAll('.rk-pdf-downloads a').forEach(function (a) {
		a.addEventListener('click', function () {
			window.rkTrack('resource_pdf_download', { file: a.getAttribute('href') || '' });
		});
	});

	// =========================================================
	// 1. AUTO IP-BASED LANGUAGE ENGINE (PT for Lusophone countries, EN for rest of world)
	// =========================================================
	const PT_COUNTRIES = new Set(['BR', 'PT', 'AO', 'MZ', 'CV', 'GW', 'ST', 'TL']);
	const EN_DICT = {
		// Navigation & Footer
		'Como Funciona': 'How It Works',
		'Resultados': 'Results',
		'Receitas': 'Recipes',
		'Materiais Gratuitos': 'Free Resources',
		'Materiais gratuitos': 'Free Resources',
		'Blog': 'Blog',
		'Dúvidas': 'FAQ',
		'Teste Grátis': 'Try Free',
		'Missão': 'Mission',
		'Suporte': 'Support',
		'Termos': 'Terms',
		'Privacidade': 'Privacy',
		'Preferências de cookies': 'Cookie preferences',
		// Home Hero & Trust
		'Treino com direção do Coach Ruan Kovacs': 'Guided Training with Coach Ruan Kovacs',
		'Seu plano de treino e alimentação prática no MFIT, adaptado ao seu nível e à sua rotina.': 'Your structured workout and practical nutrition plan on MFIT, tailored to your level and routine.',
		'Treino pelo seu nível': 'Built for your level',
		'Iniciante, intermediário ou avançado, em casa ou na academia.': 'Beginner, intermediate, or advanced — at home or in the gym.',
		'Direto no app MFIT': 'Delivered on the MFIT app',
		'Treinos estruturados com vídeos, cargas e evolução registrados no MFIT.': 'Structured workouts with videos, weights, and progress tracked on MFIT.',
		'Receitas e bônus grátis': 'Free recipes & guides',
		'Centenas de receitas práticas e materiais gratuitos para baixar.': 'Hundreds of practical recipes and free downloadable PDF guides.',
		// Home Features
		'Construa sua forma física no seu nível': 'Build fitness from your own level',
		'Escolha por onde começar': 'Choose where you start',
		'Treinos para iniciantes, intermediários e avançados adaptados ao seu condicionamento físico.': 'Beginner, intermediate, and advanced workouts tailored to your fitness level.',
		'Treinos para cada momento': 'Workouts for every goal',
		'Força, hipertrofia, emagrecimento e condicionamento para fazer na academia ou em casa.': 'Strength, muscle building, fat loss, and conditioning at home or in the gym.',
		'Comida deliciosa feita para você': 'Delicious food made for you',
		'Receitas práticas para a rotina': 'Practical everyday recipes',
		'Opções rápidas e saborosas pensadas para quem quer resultado sem passar horas na cozinha.': 'Quick, tasty options designed for results without spending hours in the kitchen.',
		'Receitas para a vida real': 'Recipes for real life',
		'Pratos simples que toda a família vai gostar, além de lanches práticos e nutritivos.': 'Simple meals the whole family will love, plus quick nutritious snacks.',
		'Ver Receitas': 'Browse Recipes',
		'Um plano simples para começar': 'A simple plan to get started',
		'Não sabe por onde começar?': 'Not sure where to begin?',
		'Faça o treino de teste no MFIT (Trial de 1 dia) e dê o pontapé inicial com clareza.': 'Start with your 1-day MFIT trial workout and kick things off with clarity.',
		'Foque em pequenos passos': 'Focus on small steps',
		'Tenha um programa direto ao ponto e alcançável para criar constância semana após semana.': 'Get a clear, achievable programme to build consistency week after week.',
		// Results, Blog, Resources, Journey, FAQ
		'Histórias reais de alunos': 'Real student results',
		'Clique em qualquer relato para abrir em tela cheia ou use as setas para ver mais resultados.': 'Click any story to view fullscreen or use the arrows to browse more results.',
		'Últimas do Blog': 'Latest from the Blog',
		'Dicas práticas de treino, força, nutrição e constância por Ruan Kovacs.': 'Practical training, strength, nutrition, and consistency tips by Ruan Kovacs.',
		'Ver todos': 'View all',
		'Abrir Todos': 'Open all',
		'Ver todas': 'View all',
		'Baixe nossos pacotes de receitas e e-books gratuitos para viver uma vida mais saudável.': 'Download our free recipe packs and e-books to live a healthier life.',
		'Comece sua jornada hoje mesmo': 'Start your journey today',
		'Treino, alimentação prática e acompanhamento no MFIT, com direção do Coach Ruan Kovacs para você evoluir no seu nível.': 'Training, practical nutrition, and coaching on MFIT with Coach Ruan Kovacs to progress at your own level.',
		'Perguntas frequentes': 'Frequently asked questions',
		// Recipes & Resources UI
		'Receitas por refeição': 'Recipes by meal',
		'Café da Manhã': 'Breakfasts',
		'Refeições Principais': 'Main Meals',
		'Lanches': 'Snacks',
		'Todas as coleções': 'All collections',
		'Carregar mais receitas': 'Load more recipes',
		'Ver Receita →': 'View Recipe →',
		'Ingredientes': 'Ingredients',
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
		'Continuar': 'Continue',
		'← Voltar': '← Back',
		'Trial de 1 dia': '1-Day Trial',
		'Treino de teste no MFIT': 'MFIT Trial Workout',
		'100% Adaptado': '100% Tailored',
		'Casa ou academia': 'Home or gym',
		'Receitas Práticas': 'Practical Recipes',
		'Fáceis para a rotina': 'Easy for busy days',
		'Receba seu plano estruturado de treino e alimentação prática — tudo organizado no app MFIT.': 'Get your structured workout and practical nutrition plan — all organised inside the MFIT app.',
		'Qual objetivo é mais importante para você?': 'Which goal is most important to you?',
		'Eu gostaria de...': "I'd like to...",
		'Melhorar meu condicionamento físico': 'Improve my fitness level',
		'Ficar mais forte e ganhar massa': 'Get stronger & build lean muscle',
		'Emagrecer com saúde': 'Lose weight sustainably',
		'Ter mais motivação': 'Get motivated',
		'Comer de forma mais saudável': 'Eat healthier',
		'Ter um plano claro para seguir': 'Have a clear plan to follow',
		'Centenas de receitas simples, rápidas e saborosas para sustentar seus resultados sem dietas malucas.': 'Hundreds of quick, tasty recipes to support your results without restrictive diets.',
		'Sessões diretas ao ponto em casa ou na academia, com vídeos demonstrativos e evolução registrada no MFIT.': 'Focused sessions at home or in the gym, with demo videos and progress tracked on MFIT.',
		'O que está te impedindo agora?': "What's holding you back right now?",
		'Selecione o principal desafio que você enfrenta hoje.': 'Select the main obstacle you face right now.',
		'Manter a motivação': 'Staying motivated',
		'Encontrar tempo na rotina': 'Finding the time',
		'Não ver resultados': 'Not seeing results',
		'Comer bem com consistência': 'Eating well consistently',
		'Sentir-se sobrecarregado': 'Feeling overwhelmed',
		'Falta de um plano estruturado': 'Lack of a structured plan',
		'Você consegue.': 'You can do this.',
		'Trial de 1 dia sem compromisso. Preencha seus dados abaixo para receber o acesso imediato.': 'No-commitment 1-day trial. Fill in your details below for instant access.',
		'Liberar Treino de Teste no MFIT': 'Unlock My 1-Day MFIT Trial Workout',
		'Acessar Treino de Teste no MFIT →': 'Start My MFIT Trial Workout →',
		'Acesso Liberado': 'Access Unlocked',
		'Seu cadastro foi recebido. Clique abaixo para acessar seu treino de teste no MFIT (Trial de 1 dia).': 'Your details are in! Click below to start your 1-day MFIT trial workout.',
		// Home FAQ & Footer & Cards
		'Guia Grátis': 'Free Guide',
		'Material Gratuito': 'Free Resource',
		'Receita em Destaque': 'Featured Recipe',
		'O que está incluído no programa?': "What's included in the programme?",
		'Você recebe um plano de treinos estruturado no MFIT, receitas práticas para sua rotina, acompanhamento de evolução e suporte do Coach Ruan Kovacs.': 'You get a structured workout plan on MFIT, practical everyday recipes, progress tracking, and coaching support from Coach Ruan Kovacs.',
		'Preciso de equipamentos para os treinos?': 'Do I need equipment for the workouts?',
		'Muitos treinos podem ser feitos sem equipamentos em casa, e também montamos planos completos para academia ou formato híbrido.': 'Many workouts require no equipment at home, and we also build full gym or hybrid plans.',
		'E quando eu avançar para o Intermediário e Avançado?': 'What happens as I progress to Intermediate and Advanced?',
		'Seu plano evolui com progressão de carga, volume e novos estímulos conforme seu desempenho registrado no MFIT.': 'Your plan progresses with structured loads, volume, and new challenges tracked inside MFIT.',
		'Preciso de academia?': 'Do I need a gym membership?',
		'Não. O treino é adaptado para academia, casa ou rotina híbrida de acordo com o que você tem disponível.': 'No. Your plan adapts to gym, home, or hybrid training based on what you have.',
		'Como funciona o treino de teste no MFIT?': 'How does the 1-day MFIT trial workout work?',
		'Você responde o questionário rápido em Teste Grátis e libera seu Trial de 1 dia no MFIT para experimentar a metodologia na prática.': 'Answer the quick quiz in Try Free and unlock your 1-day MFIT trial workout to experience the method first-hand.',
		'Quanto tempo duram os treinos?': 'How long are the workouts?',
		'Os treinos variam entre 15 e 45 minutos para encaixar perfeitamente na sua rotina diária.': 'Workouts range from 15 to 45 minutes to fit smoothly into your daily schedule.',
		'Treino com direção, alimentação prática e acompanhamento no MFIT para evoluir no seu ritmo.': 'Guided training, practical nutrition, and MFIT coaching to progress at your own pace.',
		'© 2026 Ruan Kovacs. Todos os direitos reservados.': '© 2026 Ruan Kovacs. All rights reserved.',
		'Guia Definitivo de 5 Dias para Iniciantes': '5-Day Ultimate Beginner Guide',
		'15 Receitas Práticas para Preparar em Lote': '15 Batch-Cook Meal Prep Recipes',
		'Desafio de 7 Dias Sem Açúcar': '7-Day Sugar-Free Guide',
		'Acesse todos os meus pacotes de receitas gratuitos, e-books e PDFs para baixar em um só lugar.': 'Access all my free recipe packs, e-books, and downloadable PDFs in one place.',
		'Escolha o guia abaixo, cadastre seu e-mail e receba direto na sua caixa de entrada. Espero que goste!': 'Choose a guide below, enter your email, and unlock instant download. Enjoy!',
		'Preencha seu nome e e-mail abaixo para liberar o download imediato do PDF completo em Português (PT-BR) e Inglês (EN).': 'Enter your name and email below to unlock instant download of your complete free PDF guide.',
		'Por Ruan Kovacs': 'By Ruan Kovacs',
		'Pronto para treinar com direção?': 'Ready to train with direction?',
		'Experimente o treino de teste no MFIT (Trial de 1 dia).': 'Try your 1-day MFIT trial workout.',
		'Refeições em 15 Minutos': '15-Minute Meals',
		'Até 30 Minutos': '30 Minutes or Less',
		'Uma Panela Só': 'One-Pan Meals',
		'Para Toda a Família': 'Family Friendly',
		'Versões Saudáveis': 'Healthy Fakeaways',
		'Vegetarianas': 'Vegetarian',
		'Pescetarianas': 'Pescatarian',
		'Almoço para Levar': 'Lunch On The Go',
		'Sopas': 'Soups',
		'Smoothies': 'Smoothies',
		'Receitas Especiais': 'Special Recipes',
		'Mais Populares': 'Most Popular',
		'Recusar': 'Decline',
		'Aceitar': 'Accept',
		'Início': 'Home',
		'Parcerias': 'Partnerships',
		'Cookies': 'Cookies',
		'Nossa equipe responde diretamente no seu e-mail cadastrado.': 'Our team replies directly to your registered email.',
		'Enviar Mensagem': 'Send Message',
		'Propor uma parceria': 'Propose a partnership',
		'Envie os detalhes do seu projeto por e-mail.': 'Send your project details by email.',
		'Enviar Proposta': 'Send Proposal',
	};

	// Save original PT text for every matching leaf element AND every element with data-en
	const translatableEls = [];
	document.querySelectorAll('[data-en]').forEach(function (el) {
		const pt = (el.textContent || '').trim();
		const en = el.getAttribute('data-en') || '';
		if (pt && en) translatableEls.push({ el: el, pt: pt, en: en });
	});
	document.querySelectorAll('h1,h2,h3,h4,p,a,button,span,strong').forEach(function (el) {
		if (el.hasAttribute('data-en')) return;
		if (el.children.length === 0) {
			const txt = (el.textContent || '').trim();
			if (EN_DICT[txt]) {
				translatableEls.push({ el: el, pt: txt, en: EN_DICT[txt] });
			}
		}
	});

	let currentLang = 'pt';

	function applyGlobalLang(lang, persist) {
		currentLang = lang === 'en' ? 'en' : 'pt';
		document.documentElement.lang = currentLang === 'en' ? 'en' : 'pt-BR';
		if (persist) {
			try { localStorage.setItem('rk_lang_override', currentLang); } catch (_) {}
		}

		// Update translatable UI text
		translatableEls.forEach(function (item) {
			item.el.textContent = currentLang === 'en' ? item.en : item.pt;
		});

		// Update browser tab title if data-title-en is present on body
		if (document.body) {
			if (!document.body.dataset.titlePt) document.body.dataset.titlePt = document.title;
			const titleEn = document.body.getAttribute('data-title-en');
			if (titleEn) document.title = currentLang === 'en' ? titleEn : document.body.dataset.titlePt;
		}

		// Update dynamic recipe counter if present
		const rcEl = document.getElementById('rk-recipe-count');
		if (rcEl) {
			const m = (rcEl.textContent || '').match(/\d+/);
			if (m) rcEl.textContent = currentLang === 'en' ? m[0] + ' recipes found' : m[0] + ' receitas encontradas';
		}

		// Update header switcher pills
		document.querySelectorAll('[data-global-lang]').forEach(function (b) {
			b.classList.toggle('is-active', b.getAttribute('data-global-lang') === currentLang);
		});

		// Switch ALL images that have PT/EN versions (MFIT screens, Resource covers, etc.)
		document.querySelectorAll('img[data-src-pt][data-src-en]').forEach(function (img) {
			const nextSrc = img.getAttribute(currentLang === 'en' ? 'data-src-en' : 'data-src-pt');
			if (nextSrc) img.src = nextSrc;
		});

		// Translate common form placeholders
		const phMap = {
			'Seu nome completo': 'Your full name',
			'Seu nome': 'Your name',
			'Seu melhor e-mail': 'Your best email',
			'Seu e-mail': 'Your email',
			'Seu WhatsApp com DDD (para envio do acesso)': 'Your WhatsApp / phone number (for trial access)',
			'WhatsApp com DDD': 'WhatsApp / Phone number',
			'Buscar receita por nome...': 'Search recipe by name...',
			'Qual é a sua dúvida?': 'How can we help you?',
			'Seu nome / empresa': 'Your name / company',
			'Seu e-mail corporativo': 'Your work email',
			'Resumo da proposta': 'Brief summary of your proposal',
		};
		document.querySelectorAll('input[placeholder]').forEach(function (inp) {
			if (!inp.dataset.phPt) inp.dataset.phPt = inp.placeholder;
			const ptPh = inp.dataset.phPt;
			if (phMap[ptPh]) inp.placeholder = currentLang === 'en' ? phMap[ptPh] : ptPh;
		});

		// Switch ALL feedback cards to PT or EN automatically
		document.querySelectorAll('.rk-feedback-card').forEach(function (card) {
			const img = card.querySelector('img');
			const nextSrc = card.getAttribute(currentLang === 'en' ? 'data-src-en' : 'data-src-pt');
			if (img && nextSrc) {
				img.src = nextSrc;
				card.setAttribute('data-lightbox', nextSrc);
			}
			card.querySelectorAll('.rk-lang-btn').forEach(function (b) {
				b.classList.toggle('is-active', b.getAttribute('data-lang') === currentLang);
			});
		});

		// Update search placeholder if present
		const sInp = document.getElementById('rk-recipe-search');
		if (sInp) sInp.placeholder = currentLang === 'en' ? 'Search recipe by name...' : 'Buscar receita por nome...';

		// Update onboarding echoed goal text if user already chose a goal
		const goalEcho = document.getElementById('rk-onb-goal-echo');
		if (goalEcho && goalEcho.dataset.chosenPt) {
			goalEcho.textContent = (currentLang === 'en' ? (goalEcho.dataset.chosenEn || goalEcho.dataset.chosenPt) : goalEcho.dataset.chosenPt).toLowerCase();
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

	// Detect country by IP (/api/geo on Vercel Edge -> fallback ipapi.co -> navigator.language)
	(async function detectLangByIP() {
		let saved = null;
		try { saved = localStorage.getItem('rk_lang_override'); } catch (_) {}
		if (saved === 'pt' || saved === 'en') {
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
		if (!country) {
			try {
				const r2 = await fetch('https://ipapi.co/country/', { cache: 'no-store' });
				if (r2.ok) {
					const c2 = (await r2.text()).trim().toUpperCase();
					if (/^[A-Z]{2}$/.test(c2)) country = c2;
				}
			} catch (_) {}
		}
		if (country) {
			applyGlobalLang(PT_COUNTRIES.has(country) ? 'pt' : 'en', false);
		} else {
			const navLang = (navigator.language || 'pt').toLowerCase();
			applyGlobalLang(navLang.startsWith('pt') ? 'pt' : 'en', false);
		}
	})();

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
		if (prev) prev.addEventListener('click', function () { track.scrollBy({ left: -step, behavior: 'smooth' }); });
		if (next) next.addEventListener('click', function () { track.scrollBy({ left: step, behavior: 'smooth' }); });
	});

	// =========================================================
	// 4. Per-Feedback PT / EN Toggle + Upgraded Fullscreen Lightbox (with Arrows & PT/EN inside!)
	// =========================================================
	const fbCards = Array.from(document.querySelectorAll('.rk-feedback-card'));
	fbCards.forEach(function (card) {
		const wrap = card.querySelector('.rk-lang-toggle');
		const img = card.querySelector('img');
		if (!wrap || !img) return;
		wrap.addEventListener('click', function (e) { e.stopPropagation(); });
		const btns = wrap.querySelectorAll('.rk-lang-btn');
		btns.forEach(function (btn) {
			btn.addEventListener('click', function (e) {
				e.stopPropagation();
				const lang = btn.getAttribute('data-lang');
				const nextSrc = card.getAttribute(lang === 'en' ? 'data-src-en' : 'data-src-pt');
				if (!nextSrc) return;
				img.src = nextSrc;
				card.setAttribute('data-lightbox', nextSrc);
				btns.forEach(function (b) { b.classList.toggle('is-active', b === btn); });
			});
		});
	});

	if (fbCards.length) {
		const lightbox = document.createElement('div');
		lightbox.id = 'rk-lightbox';
		lightbox.className = 'rk-lightbox';
		lightbox.innerHTML =
			'<button type="button" class="rk-lightbox-close" aria-label="Fechar">×</button>' +
			'<button type="button" class="rk-lb-nav rk-lb-prev" aria-label="Anterior">←</button>' +
			'<img src="" alt="Visualização em tela cheia">' +
			'<button type="button" class="rk-lb-nav rk-lb-next" aria-label="Próximo">→</button>';
		document.body.appendChild(lightbox);

		const lbImg = lightbox.querySelector('img');
		const lbClose = lightbox.querySelector('.rk-lightbox-close');
		const lbPrev = lightbox.querySelector('.rk-lb-prev');
		const lbNext = lightbox.querySelector('.rk-lb-next');
		let lbIndex = 0;

		function showLightbox(idx) {
			lbIndex = (idx + fbCards.length) % fbCards.length;
			const card = fbCards[lbIndex];
			const src = card.getAttribute(currentLang === 'en' ? 'data-src-en' : 'data-src-pt') || card.getAttribute('data-lightbox');
			if (src) lbImg.src = src;
			lightbox.classList.add('is-open');
		}

		fbCards.forEach(function (card, idx) {
			card.addEventListener('click', function () { showLightbox(idx); });
		});

		lbPrev.addEventListener('click', function (e) { e.stopPropagation(); showLightbox(lbIndex - 1); });
		lbNext.addEventListener('click', function (e) { e.stopPropagation(); showLightbox(lbIndex + 1); });
		lbClose.addEventListener('click', function () { lightbox.classList.remove('is-open'); });
		lightbox.addEventListener('click', function (e) { if (e.target === lightbox) lightbox.classList.remove('is-open'); });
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
				if (vid.paused) { vid.play(); playBtn.textContent = '❚❚'; }
				else { vid.pause(); playBtn.textContent = '▶'; }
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
	document.querySelectorAll('.bc-faq-item, .rk-faq-item').forEach(function (item) {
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
		const cards = Array.from(gridContainer.querySelectorAll('[data-recipe-card]'));
		let activeCat = 'all';
		let visibleLimit = 24;

		function renderRecipes() {
			const q = (searchInput ? searchInput.value : '').trim().toLowerCase();
			const matched = cards.filter(function (card) {
				const title = (card.getAttribute('data-title') || '').toLowerCase();
				const cats = (card.getAttribute('data-cats') || '').split(' ');
				return (activeCat === 'all' || cats.includes(activeCat)) && (!q || title.includes(q));
			});
			cards.forEach(function (c) { c.style.display = 'none'; });
			const limit = q ? matched.length : visibleLimit;
			matched.slice(0, limit).forEach(function (c) { c.style.display = 'flex'; });

			const countEl = document.getElementById('rk-recipe-count');
			if (countEl) {
				countEl.textContent = currentLang === 'en'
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
				tabBtns.forEach(function (b) { b.classList.remove('is-active'); });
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

	// =========================================================
	// 8. 9-Step Interactive Onboarding (/comecar/)
	// =========================================================
	const onb = document.getElementById('rk-onboarding');
	if (onb) {
		const steps = onb.querySelectorAll('.rk-onb-step');
		const backBtn = document.getElementById('rk-onb-back');
		let current = 0;
		const state = { goal: '', goal_en: '', barrier: '', barrier_en: '' };

		function showStep(idx) {
			current = Math.max(0, Math.min(steps.length - 1, idx));
			steps.forEach(function (s, i) { s.classList.toggle('is-active', i === current); });
			if (backBtn) backBtn.style.visibility = current > 0 ? 'visible' : 'hidden';
			const goalSlot = document.getElementById('rk-onb-goal-echo');
			if (goalSlot && state.goal) {
				goalSlot.dataset.chosenPt = state.goal;
				goalSlot.dataset.chosenEn = state.goal_en || state.goal;
				goalSlot.textContent = (currentLang === 'en' ? goalSlot.dataset.chosenEn : goalSlot.dataset.chosenPt).toLowerCase();
			}
			window.rkTrack('onboarding_step_view', { step_number: current + 1 });
			window.scrollTo({ top: 0, behavior: 'smooth' });
		}

		onb.querySelectorAll('[data-onb-next]').forEach(function (btn) {
			btn.addEventListener('click', function () { showStep(current + 1); });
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

		if (backBtn) backBtn.addEventListener('click', function () { showStep(current - 1); });

		const leadForm = document.getElementById('rk-onb-form');
		if (leadForm) {
			leadForm.addEventListener('submit', async function (e) {
				e.preventDefault();
				const submitBtn = leadForm.querySelector('button[type="submit"]');
				if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = currentLang === 'en' ? 'Sending...' : 'Enviando...'; }
				const fd = Object.fromEntries(new FormData(leadForm));
				try {
					await fetch('/api/lead', {
						method: 'POST',
						headers: { 'Content-Type': 'application/json' },
						body: JSON.stringify({ ...fd, objetivo: state.goal, barreira: state.barrier, lang: currentLang, origem: 'comecar-onboarding-9-passos' })
					});
				} catch (_) {}
				const doneBox = document.getElementById('rk-onb-done');
				const firstName = (fd.nome || 'Aluno').split(' ')[0];
				const nameEl = document.getElementById('rk-onb-done-name');
				if (nameEl) nameEl.textContent = firstName;
				leadForm.style.display = 'none';
				if (doneBox) doneBox.style.display = 'block';
				window.rkTrack('onboarding_lead_submit', { goal: state.goal, barrier: state.barrier });
			});
		}
		showStep(0);
	}

	// =========================================================
	// 9. Resource Capture Form -> Unlocks PDFs AFTER Name + Email
	// =========================================================
	document.querySelectorAll('.rk-capture-form').forEach(function (form) {
		form.addEventListener('submit', async function (e) {
			if (form.getAttribute('data-static-form') === '1') {
				e.preventDefault();
				const fd = Object.fromEntries(new FormData(form));
				try {
					await fetch('/api/lead', {
						method: 'POST',
						headers: { 'Content-Type': 'application/json' },
						body: JSON.stringify({ ...fd, lang: currentLang, origem: 'material-gratuito', pagina: location.pathname })
					});
				} catch (_) {}
				const msg = form.querySelector('.rk-form-msg');
				if (msg) {
					msg.style.display = 'block';
					msg.textContent = currentLang === 'en'
						? 'Ready! Your free PDF guide (EN) is unlocked below.'
						: 'Pronto! Seu PDF completo em Português (PT-BR) foi liberado abaixo.';
				}
				const box = form.closest('.rk-capture-box');
				const dl = box ? box.querySelector('.rk-pdf-downloads') : null;
				if (dl) {
					dl.hidden = false;
					dl.style.display = 'flex';
					dl.querySelectorAll('a').forEach(function (a) {
						const href = a.getAttribute('href') || '';
						if (href.includes('/pdfs/pt/')) a.style.display = currentLang === 'pt' ? 'inline-flex' : 'none';
						if (href.includes('/pdfs/en/')) a.style.display = currentLang === 'en' ? 'inline-flex' : 'none';
					});
				}
				const btn = form.querySelector('button[type="submit"]');
				if (btn) btn.style.display = 'none';
				window.rkTrack('resource_lead_submit', { resource_path: location.pathname });
			}
		});
	});
});

// Clique no vídeo = tela cheia automática (iOS/Android/PC)
document.querySelectorAll('.rk-video-box').forEach(function(box){
 var vid=box.querySelector('video'); if(!vid) return;
 box.style.cursor='pointer';
 box.addEventListener('click',function(e){
  if(e.target.closest('.rk-vid-btn')) return;
  vid.muted=false; vid.play().catch(function(){});
  try{
   if(vid.webkitEnterFullscreen) vid.webkitEnterFullscreen();
   else if(vid.requestFullscreen) vid.requestFullscreen();
   else if(box.requestFullscreen) box.requestFullscreen();
  }catch(err){}
 });
});
