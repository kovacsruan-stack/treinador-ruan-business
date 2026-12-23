document.addEventListener('DOMContentLoaded', function () {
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
