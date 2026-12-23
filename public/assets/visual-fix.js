(() => {
  const s = document.createElement('style');
  s.textContent =
    'section,.section{content-visibility:visible!important;contain-intrinsic-size:auto!important}.offer{display:none!important}.hero{margin:0 14px;border-radius:28px}.hero img{object-position:center 15%!important}.hero-wrap{padding-top:24px!important;justify-content:flex-start!important}.hero h1{margin-top:0}@media(min-width:761px){.menu-toggle{display:none!important}.nav{display:flex!important}}';
  document.head.appendChild(s);
  document.querySelectorAll('img').forEach((i) => {
    const a = i.getAttribute('src');
    if (a && a.startsWith('assets/')) i.src = '/' + a;
  });
  const main = document.querySelector('main');
  if (!main) return;
  const secs = [...main.children];
  const find = (t) => secs.find((e) => e.textContent.includes(t));
  [
    'Treino com direção',
    '4 avaliações no Google',
    'Monte seu condicionamento',
    'Comida simples',
    'Um plano simples em 3 passos',
    'Quem treina com direção',
    'Receitas para o dia a dia',
    'Recursos grátis',
    'Comece sua jornada no app',
    'Benefícios dos planos',
    'Escolha como começar',
    'Perguntas frequentes',
    'Como funciona o método',
    'Conheça o Ruan',
  ].forEach((t) => {
    const e = find(t);
    if (e) main.appendChild(e);
  });
})();
