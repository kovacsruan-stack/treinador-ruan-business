# Landing Page — implementação e homologação

**Escopo:** somente a landing page pública do Treinador Ruan Business.  
**Ambiente alvo:** homologação, sem ativação comercial.  
**Última atualização:** 28/11/2026.

## Implementado nesta etapa

- Reestruturação da página principal com proposta comercial focada exclusivamente no Treino Essencial.
- Header sticky com navegação por âncoras e CTA.
- Hero com espaço visual reservado para retrato oficial do treinador.
- Seções de identificação do problema, solução, benefícios e funcionamento em três etapas.
- Oferta dinâmica com catálogo do backend; nenhum preço foi codificado no HTML.
- FAQ com elementos nativos details/summary, acessíveis por teclado.
- CTA para compra pelo fluxo já existente do checkout.
- CTA WhatsApp resolvido por GET /api/v1/checkout/contact-options; a mensagem é apenas pré-preenchida e só é enviada quando o visitante toca no link.
- Preservação do fluxo existente de leads, UTMs, consentimento e integração de marketing.
- Modal de checkout mantido conectado ao endpoint existente, que deve recusar criação de sessão quando CHECKOUT_ENABLED=false.
- Páginas preliminares de privacidade e termos, explicitamente marcadas como documentos de homologação.
- Layout mobile-first, estados de foco, link para pular conteúdo, tipografia responsiva e suporte a prefers-reduced-motion.
- Meta robots noindex,nofollow para a versão de homologação.
- Script de verificação estática da landing page.

## Integrações existentes reutilizadas

| Finalidade | Endpoint |
|---|---|
| Catálogo do Treino Essencial | GET /api/v1/checkout/products |
| Opções públicas de WhatsApp | GET /api/v1/checkout/contact-options |
| Criação de checkout | POST /api/v1/checkout/sessions |
| Cadastro de lead | POST /api/v1/leads |

O serviço de catálogo já restringe a listagem ao produto TREINO-ESSENCIAL ativo. O backend continua sendo a fonte de verdade para preço, disponibilidade e criação de checkout.

## Proteções preservadas

- CHECKOUT_ENABLED=false.
- AI_FREE_PROVIDER_FALLBACK_ENABLED=false.
- AI_FREE_PROVIDER_DATA_SHARING_APPROVED=false.
- Nenhuma configuração de worker ou webhook foi alterada.
- Nenhuma credencial ou segredo foi adicionado ao frontend.
- Nenhum commit, push ou deploy foi realizado.
- Nenhum arquivo do backend foi modificado nesta etapa.

## Pendências antes de aprovar a homologação

1. Disponibilizar o arquivo final do retrato em public/assets/ruan-portrait.png e validar recorte, resolução e compressão. A referência de imagem foi adicionada ao HTML, com fallback visual se o arquivo não estiver disponível.
2. Validar visualmente em 360, 390 e 430 px, tablet e desktop em navegador real.
3. Confirmar o texto de WhatsApp e o número público configurado para a Ruan IA.
4. Validar preço e descrição reais retornados pelo catálogo no ambiente de homologação.
   - Na verificação local desta etapa, GET /api/v1/checkout/products respondeu HTTP 503 e GET /api/v1/checkout/contact-options respondeu HTTP 404; investigar disponibilidade do serviço/versão do processo local antes de aprovar a integração.
5. Confirmar que a tentativa de checkout recebe a resposta de bloqueio de negócio e não cria sessão Stripe.
6. Revisar os textos legais com a identificação do controlador, contato, bases legais, retenção e direitos do titular. Os documentos atuais são placeholders de homologação, não documentos jurídicos finais.
7. Executar testes E2E de navegação, consentimento, WhatsApp e checkout bloqueado.
8. Executar auditoria de acessibilidade, Lighthouse/Core Web Vitals e segurança no ambiente temporário.
9. Publicar em URL temporária isolada, somente após autorização específica.

## Verificação

Execute node scripts/verify-landing-page.mjs e node --check public/assets/site.js.

A verificação estática não substitui teste visual, E2E, segurança ou homologação comercial.


## Atualização de interface — 28/11/2026

- Adicionado CTA fixo no rodapé da viewport mobile, com espaçamento para safe area de iOS/Android.
- Reduzida a largura máxima do CTA do header em telas pequenas e ajustada a escala tipográfica do hero para melhorar a leitura.
- Adicionadas proteções de largura para conteúdo do hero e painel de consentimento.
- Mantida a fotografia local `public/assets/ruan-portrait.png` (1080x1080; aproximadamente 446 KB) como imagem principal.
- Nenhum arquivo de vídeo `.mp4`, `.webm` ou `.mov` foi encontrado em `public/`; os vídeos promocional e institucional ainda precisam ser disponibilizados como arquivos locais ou URLs definitivas antes de serem incorporados.

## Revalidação local — 28/11/2026

- `node scripts/verify-landing-page.mjs`: aprovado (14 elementos obrigatórios, 23 IDs únicos, 2 páginas legais, breakpoint mobile e 4 endpoints detectados).
- `node --check public/assets/site.js`: aprovado.
- `git diff --check` nos arquivos da landing page: aprovado.
- Screenshot headless gerado em 390x844 e 1440x1000 para inspeção visual; a validação visual final em dispositivos reais continua pendente.
- `GET /api/v1/checkout/products` respondeu HTTP 200, mas retornou lista vazia no processo local. A oferta e o preço não devem ser codificados no frontend para contornar essa ausência.
- `GET /api/v1/checkout/contact-options` respondeu HTTP 404 no processo local, embora a rota esteja presente no controller TypeScript atual. Investigar build/processo local desatualizado antes de aprovar o CTA de WhatsApp.
- Flags lidas do `.env`: `CHECKOUT_ENABLED=false`, `AI_FREE_PROVIDER_FALLBACK_ENABLED=false` e `AI_FREE_PROVIDER_DATA_SHARING_APPROVED=false`.
- Nenhuma configuração comercial foi alterada; nenhum commit, push ou deploy foi executado.


## Mídia e identidade visual — 28/11/2026

- Importados para `public/assets/` os três vídeos enviados pelo usuário: trajetória, institucional e promocional da consultoria.
- Importadas as três capas correspondentes e o monograma RK oficial em fundo verde petróleo.
- Os três vídeos foram integrados em uma seção própria com `controls`, `playsinline` e `preload="none"`; não há autoplay nem pré-carregamento integral.
- A seção informa explicitamente que os vídeos são institucionais e que a oferta comercial desta página permanece exclusivamente o Treino Essencial.
- O script `scripts/verify-landing-page.mjs` agora valida os três elementos de vídeo, sete arquivos de mídia/marca e os atributos de reprodução econômica.
- Chrome DevTools com emulação real de viewport confirmou `scrollWidth === clientWidth` nas larguras 360, 390 e 430 px; três cartões de vídeo presentes e CTA mobile visível em todas as larguras testadas.
- Os três MP4s responderam HTTP 200 com `Content-Type: video/mp4` e suporte a requisições de faixa (`Accept-Ranges: bytes`).


## Pendências de configuração comercial — 28/11/2026

- `WHATSAPP_PUBLIC_NUMBER` não está configurado no `.env` local. O valor não foi exibido nem alterado. Por segurança, o CTA de WhatsApp permanece oculto até que o número oficial seja informado e o endpoint de opções de contato esteja operacional.
- O catálogo local continua sem produtos ativos; a landing page não deve substituir a fonte oficial com preço estático.
- O módulo `CheckoutModule` está importado no `AppModule` e o controller contém a rota pública de contato, mas o processo HTTP local retorna 404 para essa rota. A reconstrução/reinicialização do backend não foi executada, pois esta frente está limitada à landing page.
- A observação inicial sobre ausência de arquivos de vídeo foi superada: os três vídeos e suas capas foram importados e integrados nesta atualização.


## Galeria adicional de histórias e feedbacks — 29/11/2026

- Recebidos e adicionados 10 novos registros enviados pelo treinador em `public/assets/alunos/`.
- A landing page reutiliza a seção existente de depoimentos no WhatsApp e agora apresenta uma galeria adicional responsiva, com ampliação por lightbox.
- O décimo arquivo continha avisos de entrada no grupo com números de telefone. A versão pública foi recortada para manter apenas o depoimento da aluna; o original foi movido para `backups/landing-social-proof-20261129/`, fora da pasta pública.
- Atributos `alt`, carregamento lazy e `decoding=async` foram aplicados às novas imagens.
- O script `scripts/verify-landing-page.mjs` passou a validar a presença dos 10 arquivos e dos 10 cards.
- Validação executada: verificações estáticas da landing page aprovadas; `node --check public/assets/site.js` aprovado; 10/10 imagens presentes.
- Nenhum backend, banco de dados, checkout, preço, credencial, integração ou configuração comercial foi alterado.
- A landing page permanece em homologação e com `noindex,nofollow`. Nenhum commit, push ou deploy foi realizado nesta etapa.
