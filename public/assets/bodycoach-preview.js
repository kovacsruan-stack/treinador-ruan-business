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
  // Provas sociais reais recuperadas do site antigo (commit 6e2985a):
  // prints de WhatsApp e avaliações do Google já publicados, sem edição
  // dos textos, nomes ou imagens.
  const whats = [
    ["whatsapp-feedback-aluna1.jpg", "Depoimento em print de WhatsApp", "WhatsApp"],
    ["whatsapp-feedback-michele.jpg", "Print de WhatsApp da Michele", "Michele"],
    [
      "whatsapp-feedback-evolucao.jpg",
      "Print de WhatsApp sobre evolução",
      "Evolução",
    ],
    [
      "alunos/relato-feedback-whatsapp-10.jpg",
      "Print de WhatsApp de relato de feedback",
      "Relato de feedback",
    ],
    ["alunos/transformacao-01.jpg", "Resultado de aluno 1", "Resultado"],
    ["alunos/transformacao-02.jpg", "Resultado de aluno 2", "Resultado"],
    ["alunos/transformacao-03.jpg", "Resultado de aluno 3", "Resultado"],
    ["alunos/transformacao-04.jpg", "Resultado de aluno 4", "Resultado"],
    ["alunos/transformacao-05.jpg", "Resultado de aluno 5", "Resultado"],
    ["alunos/transformacao-06.jpg", "Resultado de aluno 6", "Resultado"],
    ["alunos/transformacao-07.jpg", "Resultado de aluno 7", "Resultado"],
    ["alunos/transformacao-08.jpg", "Resultado de aluno 8", "Resultado"],
    ["alunos/transformacao-09.jpg", "Resultado de aluno 9", "Resultado"],
  ];
  const google = [
    [
      "avatar-elaine.jpg",
      "Elaine Cristina Martins de Oliveira",
      "O Ruan é um excelente profissional, super atencioso e sempre " +
        "preocupado em oferecer o melhor treino de acordo com as nossas " +
        "necessidades e objetivo. Eu super recomendo o trabalho dele!",
    ],
    [
      "avatar-paulo.jpg",
      "Paulo Roberto Ribeiro da Cruz",
      "Excelente profissional! Recomendo fortemente para todos que " +
        "procuram acompanhamento de qualidade. Sempre atencioso, " +
        "motiva a alcançar os objetivos e transmite muita confiança " +
        "durante todo o processo. Nota 10!",
    ],
    [
      "avatar-robson.jpg",
      "Robson Martins",
      "Ruan é muito comprometido, atencioso e com certeza vai te " +
        "ajudar a chegar no seu objetivo. Os treinos são sempre bem " +
        "estruturados e desafiadores. Parabéns pelo trabalho!",
    ],
    [
      "avatar-andreza.jpg",
      "Andreza Santos",
      "Ótimo profissional, atencioso, dedicado, monta treinos " +
        "personalizados e está sempre disposto a ajudar. Super " +
        "recomendo!",
    ],
  ];
  const section = document.querySelector("#historias");
  if (!section) return;
  const style = document.createElement("style");
  style.textContent =
    ".provas-grid{display:grid;gap:16px;margin-top:24px;" +
    "grid-template-columns:repeat(auto-fit,minmax(180px,1fr))}" +
    ".provas-grid figure{margin:0}" +
    ".provas-grid img{width:100%;height:auto;border-radius:12px}" +
    ".google-grid{display:grid;gap:16px;margin-top:16px;" +
    "grid-template-columns:repeat(auto-fit,minmax(240px,1fr))}" +
    ".google-card{background:#fff;color:#111;border-radius:12px;" +
    "padding:20px;text-align:left}" +
    ".google-card img{width:48px;height:48px;border-radius:50%;" +
    "object-fit:cover}" +
    ".google-stars{color:#f5a623;letter-spacing:2px}";
  document.head.append(style);
  const gallery = section.querySelector(".story-gallery");
  if (gallery) {
    gallery.className = "provas-grid";
    gallery.innerHTML = whats
      .map(
        ([src, alt, caption]) =>
          `<figure class="wa-feedback-card">` +
          `<img src="assets/${src}" alt="${alt}" loading="lazy" />` +
          `<figcaption>${caption}</figcaption></figure>`,
      )
      .join("");
  }
  const reviews = document.createElement("div");
  reviews.innerHTML =
    `<h3>Avaliações no Google</h3><div class="google-grid">` +
    google
      .map(
        ([avatar, name, text]) =>
          `<article class="google-review-card google-card">` +
          `<img src="assets/${avatar}" alt="Foto de ${name}" ` +
          `loading="lazy" /><p class="google-stars" ` +
          `aria-label="5 de 5 estrelas">★★★★★</p>` +
          `<p>${text}</p><strong>${name}</strong>` +
          `<p>Avaliação no Google</p></article>`,
      )
      .join("") +
    `</div>`;
  section.append(reviews);
})();
