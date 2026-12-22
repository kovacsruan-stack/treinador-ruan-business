(() => {
  const toggle = document.querySelector(".menu-toggle");
  const nav = document.querySelector("#main-nav");
  const year = document.querySelector("#year");
  if (year) year.textContent = String(new Date().getFullYear());
  if (toggle && nav) {
    const closeMenu = () => {
      nav.classList.remove("is-open");
      toggle.setAttribute("aria-expanded", "false");
      toggle.setAttribute("aria-label", "Abrir menu");
      document.body.classList.remove("menu-open");
    };
    toggle.addEventListener("click", () => {
      const isOpen = toggle.getAttribute("aria-expanded") === "true";
      if (isOpen) {
        closeMenu();
        return;
      }
      nav.classList.add("is-open");
      toggle.setAttribute("aria-expanded", "true");
      toggle.setAttribute("aria-label", "Fechar menu");
      document.body.classList.add("menu-open");
    });
    nav.addEventListener("click", (event) => {
      if (event.target instanceof HTMLAnchorElement) closeMenu();
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") closeMenu();
    });
  }
  const whats = [
    "whatsapp-feedback-michele.jpg|Feedback da Michele no WhatsApp|Disposição e rotina",
    "whatsapp-feedback-evolucao.jpg|Feedback de evolução no WhatsApp|Evolução em um mês",
    "whatsapp-feedback-aluna1.jpg|Depoimento de aluna no WhatsApp|Superação e constância",
    "alunos/relato-transformacao-01.jpg|Relato de transformação de aluno 1|Transformação e confiança",
    "alunos/relato-transformacao-02.jpg|Relato de transformação de aluno 2|Hábitos que sustentam o resultado",
    "alunos/relato-transformacao-03.jpg|Relato de transformação de aluno 3|Progresso no processo",
    "alunos/relato-transformacao-04.jpg|Relato de transformação de aluno 4|Constância na rotina",
    "alunos/relato-transformacao-05.jpg|Relato de transformação de aluno 5|Evolução acompanhada",
    "alunos/relato-transformacao-06.jpg|Relato de transformação de aluno 6|Resultado construído",
    "alunos/relato-transformacao-07.jpg|Relato de transformação de aluno 7|Mais disposição",
    "alunos/relato-transformacao-08.jpg|Relato de transformação de aluno 8|Confiança no processo",
    "alunos/relato-transformacao-09.jpg|Relato de transformação de aluno 9|Mudança de hábitos",
    "alunos/relato-feedback-whatsapp-10.jpg|Relato de feedback no WhatsApp|Feedback de acompanhamento",
  ];
  const google = [
    "avatar-elaine-cristina.jpg|Elaine Cristina Souza|Excelente profissional, que se preocupa com seu aluno, incentiva, cobra, nos dá uma orientação excelente, respeitando os limites de cada aluno, mas sempre impulsionando a um patamar acima. Super recomendo!",
    "avatar-paulo-marcelo.jpg|Paulo Marcelo|Excelente profissional! O Ruan é atencioso, motiva a alcançar os objetivos e transmite muita confiança durante todo o processo.",
    "avatar-robson-oliveira.jpg|Robson Oliveira|O Ruan é um excelente profissional, super atencioso e sempre preocupado em oferecer o melhor treino de acordo com as nossas necessidades e objetivo. Eu super recomendo o trabalho dele!",
    "avatar-andreza-lomelino.jpg|Andreza Lomelino|Ótimo profissional, atencioso, dedicado, monta treinos personalizados e está sempre disposto a ajudar. Super recomendo!",
  ];
  const section = document.querySelector("#historias");
  if (!section) return;
  const style = document.createElement("style");
  style.textContent =
    ".provas-grid{display:grid;gap:20px;margin-top:32px;grid-template-columns:repeat(auto-fit,minmax(200px,1fr))}.provas-grid figure{margin:0;transition:transform .35s cubic-bezier(.22,1,.36,1)}.provas-grid figure:hover{transform:translateY(-4px)}.provas-grid img{width:100%;height:auto;border-radius:16px;box-shadow:0 18px 40px rgba(0,0,0,.18)}.provas-grid figcaption{margin-top:10px;font-weight:600;letter-spacing:-.01em}.google-grid{display:grid;gap:20px;margin-top:20px;grid-template-columns:repeat(auto-fit,minmax(260px,1fr))}.google-card{background:#fff;color:#111;border:1px solid rgba(0,0,0,.06);border-radius:20px;padding:24px;text-align:left;box-shadow:0 18px 40px rgba(0,0,0,.10);transition:transform .35s cubic-bezier(.22,1,.36,1),box-shadow .35s cubic-bezier(.22,1,.36,1)}.google-card:hover{transform:translateY(-4px);box-shadow:0 24px 48px rgba(0,0,0,.14)}.google-card img{width:48px;height:48px;border-radius:50%;object-fit:cover}.google-stars{color:#f5a623;letter-spacing:2px}@media(prefers-reduced-motion:reduce){.provas-grid figure,.google-card{transition:none}.provas-grid figure:hover,.google-card:hover{transform:none}}";
  document.head.append(style);
  const gallery = section.querySelector(".stories-gallery");
  if (gallery) {
    gallery.className = "provas-grid";
    gallery.innerHTML = whats
      .map((item) => {
        const [src, alt, caption] = item.split("|");
        return `<figure class="wa-feedback-card"><img src="assets/${src}" alt="${alt}" loading="lazy" /><figcaption>${caption}</figcaption></figure>`;
      })
      .join("");
  }
  const reviews = document.createElement("div");
  const cards = google
    .map((item) => {
      const [avatar, name, text] = item.split("|");
      return `<article class="google-review-card google-card"><img src="assets/${avatar}" alt="Foto de ${name}" loading="lazy" /><p class="google-stars" aria-label="5 de 5 estrelas">★★★★★</p><p>${text}</p><strong>${name}</strong><p>Avaliação no Google</p></article>`;
    })
    .join("");
  reviews.innerHTML = `<h3>Avaliações no Google</h3><div class="google-grid">${cards}</div>`;
  section.append(reviews);
})();
