# Reauditoria do site - 23/12/2026

Fontes: home publicada, public/index.html, reauditoria ChatGPT e Gemini (links no PR). Nao inventar metricas/depoimentos.

## Corrigido neste PR (P0)
- SEO: title, description, canonical, robots, OG/Twitter, theme-color na home.
- Ancoras: como-funciona/resultados/duvidas/topo com destino; fechado body ausente.
- Performance: menu-final duplicado removido, defer em scripts, hotlink raw -> /assets/.
- Acessibilidade: skip-link, main#conteudo, aria-expanded/controls, Escape fecha drawer e devolve foco.
- Consentimento: Preferencias de cookies no rodape reabre banner.
- Copy/prova social: removidos selo verificado e acompanhamento internacional sem evidencia; aviso resultados individuais; nutricao personalizada -> educativo, sem substituir nutricionista; hero com 7 dias gratis sem cartao, a partir de R$ 39,90/mes, cancele quando quiser.

## P0 restantes (decisao do dono)
1. Funil /goal/ vs /comecar/ e trial 1 vs 7 dias: um canonico, redirect do outro, alinhar MFIT/Stripe/planos/FAQ.
2. Saude em localStorage e lead com falha silenciosa: consentimento especifico, minimizacao, expiracao, erro visivel/retry, sucesso so apos backend.
3. Receitas/materiais: card entrega o material, nao /comecar/; consolidar duplicatas finas, canonical, Recipe schema so com dados reais; robots/sitemap no dominio real.
4. Consentimento: rejeitar tao proeminente quanto aceitar, role/aria, foco, marketing so apos aceite.
5. CREF, CNPJ/contato, reembolso visiveis antes do checkout.

## Oferta preco trial retencao upgrade
Essencial R$ 39,90 vs Premium R$ 59,90: diferenca de R$ 20 com valor explicito sem promessa clinica. Trial sem cartao + lembretes D-2/D-1, fim de trial e upgrade 1 clique; medir 1o treino concluido. Retencao: check-in, ajuste de carga, pausa em vez de cancelar, winback por motivo. Upgrade por comportamento, nunca urgencia falsa; downgrade/cancelar tao facil quanto upgrade. Prova social so com consentimento arquivado, contexto/data, resultados tipicos.

## Riscos e aceite
LGPD dado sensivel de saude, publicidade saude/nutricao, WCAG 2.2 AA, LCP/CLS, SEO coerente. Aceite: ancoras rolam, title no HTML, 1 menu-final, banner reabre, teclado completa menu/CTA, preco/trial unicos home-planos-checkout, Lighthouse mobile sem regressao.

## Design UX/UI senior (screenshots PC + largura mobile simulada)
Manter: foto real do coach, contraste escuro/laranja, promessa direta anti-improviso.
P0 visual: H1 domina 4 linhas e empurra oferta; reduzir clamp(40px,6vw,72px), max 3 linhas PC/4 mobile, subtitulo 18-20px/1.5 max 560px; CTA primario min-height 56px, padding 0 32px, texto de acao + microcopy logo abaixo (7 dias gratis, sem cartao, a partir de R$39,90/mes, cancele quando quiser) em 14px contraste >=4.5:1; nav CTA vira botao, alvos >=44px, header 64-72px com blur/borda.
Hierarquia: eyebrow de prova (CREF + MFIT) antes do H1; uma acao primaria por viewport, secundaria texto Ver planos; preco/trial nao podem viver so em /planos/.
Espacamento: escala 8px, secoes 96px PC/64px mobile, container 1200px, gutter 24/20px, cards padding 24-32px raio consistente, gap 24px; alinhar baseline dos cards e limitar largura de leitura 65ch.
Tipografia: display so H1/H2, corpo 16-18px, labels uppercase 12-13px tracking .08em com parcimonia; evitar caixa alta em paragrafos/FAQ.
Confianca: foto com nome+CREF, depoimento com contexto/data/consentimento, selos so verificaveis, contato/CNPJ/reembolso no rodape e perto do CTA final; nada de metricas sem fonte.
Mobile: CTA sticky inferior apos hero (56px, safe-area), hero foto 4:5 sem cortar rosto, menu drawer com foco preso/Escape, sem scroll horizontal, fontes >=16px em inputs.
Teste A/B 1: hero com microcopy preco/trial+prova vs atual; metrica clique CTA e cadastro concluido. Teste 2: H1 beneficio especifico vs anti-improviso.
Cruzamento ChatGPT+Gemini+Kimi: consenso em funil unico, preco/trial visiveis, prova social verificavel, consentimento simetrico, acessibilidade; divergencia so de enfase (SEO tecnico vs emocao da oferta) - resolver com P0 acima sem inventar prova.

