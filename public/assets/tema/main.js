document.addEventListener('DOMContentLoaded', function () {
  document.querySelectorAll('[data-cookie-preferences]').forEach(function (btn) { btn.addEventListener('click', function () { try { Object.keys(localStorage).filter(function (k) { return /consent|cookie|privacidade/i.test(k); }).forEach(function (k) { localStorage.removeItem(k); }); } catch (e) {} location.reload(); }); });
  document.addEventListener('keydown', function (e) { if (e.key !== 'Escape') return; var d = document.getElementById('bc-mobile-drawer'); var t = document.getElementById('bc-mobile-toggle'); if (d && d.classList.contains('is-open')) { d.classList.remove('is-open'); d.setAttribute('aria-hidden', 'true'); if (t) { t.setAttribute('aria-expanded', 'false'); t.focus(); } } });
	// Mobile Menu Toggle
	const toggle = document.getElementById('bc-mobile-toggle');
	const drawer = document.getElementById('bc-mobile-drawer');

	if (toggle && drawer) {
		toggle.addEventListener('click', function () {
			const isOpen = drawer.classList.toggle('is-open');
			toggle.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
			drawer.setAttribute('aria-hidden', isOpen ? 'false' : 'true');
		});

		drawer.querySelectorAll('a').forEach(function (link) {
			link.addEventListener('click', function () {
				drawer.classList.remove('is-open');
				toggle.setAttribute('aria-expanded', 'false');
			});
		});
	}

	// FAQ Accordion
	const faqItems = document.querySelectorAll('.bc-faq-item');
	faqItems.forEach(function (item) {
		const btn = item.querySelector('.bc-faq-question');
		if (!btn) return;

		btn.addEventListener('click', function () {
			const isOpen = item.classList.toggle('is-open');
			btn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
		});
	});
});
