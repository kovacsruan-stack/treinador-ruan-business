> **DECISÃO DE ESCOPO VIGENTE (30/11/2026):** este projeto é uma operação enxuta para vender produtos digitais e entregar o produto comprado pelo WhatsApp após confirmação do pagamento. Não é SaaS e não deve ganhar funcionalidades especulativas. Não implementar login. Priorizar exclusivamente checkout/Stripe, pedido pago, vínculo comprador-produto, WhatsApp, triagem Essencial quando aplicável, acesso MFIT/material, idempotência, recuperação de falhas e homologação ponta a ponta. O que não for necessário à venda/entrega fica adiado. A decisão completa e obrigatória está em [docs/PRODUCT_SCOPE_FREEZE.md](PRODUCT_SCOPE_FREEZE.md) e prevalece sobre roadmaps/backlogs anteriores.
># Treinador Ruan Business

API comercial e nÃºcleo de negÃ³cio do Personal Trainer Ruan IA. O MVP vende produtos digitais, recebe pagamentos, controla acesso ao MFIT e organiza atendimento pelo WhatsApp. A API nÃ£o Ã© um aplicativo de prescriÃ§Ã£o de treinos.

## Jornada de negÃ³cio

Lead â†’ oferta â†’ Stripe Checkout â†’ webhook autenticado â†’ pedido e acesso â†’ triagem Essencial â†’ entrega MFIT â†’ suporte WhatsApp.

## Stack

- Node.js e TypeScript strict
- NestJS 11
- PostgreSQL 16 e Prisma ORM 6
- Stripe Checkout e webhooks assinados
- Meta WhatsApp Cloud API (webhook inbound e outbox de saÃ­da implementados; homologaÃ§Ã£o externa pendente)
- MFIT como plataforma oficial de cadastro, prescriÃ§Ã£o e entrega dos treinos
- n8n como possÃ­vel orquestrador externo, sem autoridade financeira

## MÃ³dulos implementados

- CatÃ¡logo de produtos, protocolos, classificaÃ§Ã£o, desafios MFIT e versionamento.
- RevisÃ£o, publicaÃ§Ã£o controlada e atribuiÃ§Ã£o de versÃµes do Clube/Premium.
- Triagem pÃ³s-compra do Treino Essencial com seleÃ§Ã£o determinÃ­stica e concessÃ£o transacional.
- Checkout Stripe para pagamento Ãºnico do TREINO-ESSENCIAL; assinaturas e produtos futuros permanecem fora do escopo comercial inicial.
- Webhooks Stripe assinados, deduplicaÃ§Ã£o, sincronizaÃ§Ã£o de assinatura, faturas, reembolsos, disputas e bloqueio de risco.
- Conversas WhatsApp, webhook Meta com HMAC SHA-256, opt-out, handoff humano e orquestraÃ§Ã£o.
- Outbox de envio Meta com idempotÃªncia, claim condicional, recuperaÃ§Ã£o de leases, backoff e dead-letter.
- Callbacks Meta de envio/entrega/leitura/falha com atualizaÃ§Ã£o monotÃ´nica do histÃ³rico de mensagens.
- Script PowerShell preparado para acionar a outbox via agendador Windows, com chave somente em variÃ¡vel de ambiente e HTTPS obrigatÃ³rio para URL remota.
- Health check de liveness/readiness com verificaÃ§Ã£o real do PostgreSQL.
- ValidaÃ§Ã£o centralizada de configuraÃ§Ã£o no startup para impedir combinaÃ§Ãµes invÃ¡lidas de credenciais, flags e URLs.
- Auditoria de operaÃ§Ãµes financeiras, acesso e atendimento.

## Regras de negÃ³cio e seguranÃ§a

- MFIT Ã© a Ãºnica plataforma de treinos. A API nÃ£o edita nem prescreve exercÃ­cios.
- Links MFIT aceitos para entrega exigem HTTPS e domÃ­nio oficial desafio.mfitpersonal.com.br, sem credenciais embutidas ou porta customizada.
- Checkout permanece desabilitado por padrÃ£o (CHECKOUT_ENABLED=false).
- Webhooks Stripe validam assinatura sobre o corpo bruto.
- Rotas administrativas e internas exigem chaves prÃ³prias; nunca expor essas chaves no navegador.
- Texto livre no WhatsApp sÃ³ Ã© enviado dentro da janela de atendimento de 24 horas. Fora dela, usar template aprovado.
- Opt-out, pausa, handoff humano e bloqueio de risco impedem automaÃ§Ã£o.
- Bloqueios de risco persistem na assinatura e nÃ£o podem ser revertidos por uma sincronizaÃ§Ã£o ativa posterior.
- Mensagens inbound antigas nÃ£o retrocedem timestamps de conversa ou de opt-out.
- A IA nÃ£o decide pagamento, preÃ§o, acesso, protocolo nem altera treinos; casos clÃ­nicos sÃ£o encaminhados ao atendimento humano.
- NÃ£o habilitar cobranÃ§as, mensagens reais ou produÃ§Ã£o sem homologaÃ§Ã£o e autorizaÃ§Ã£o explÃ­cita.

## ConfiguraÃ§Ã£o local

1. Inicie Docker Desktop.
2. Suba PostgreSQL: docker compose up -d postgres.
3. Instale dependÃªncias: npm ci.
4. Configure .env a partir de .env.example, mantendo segredos apenas localmente.
5. Gere Prisma Client: npm run prisma:generate.
6. Confira/aplique migrations locais: npm run prisma:migrate:deploy.
7. Inicie a API: npm run start:dev.

API local: http://127.0.0.1:3000/api/v1

## Qualidade

Executar npm run validate para formataÃ§Ã£o, ESLint, Jest, E2E, build e Prisma validate. Ãšltima execuÃ§Ã£o local (27/11/2026): 654 testes aprovados, 16 ignorados; 6 testes E2E aprovados. IntegraÃ§Ã£o PostgreSQL isolada: 6 testes aprovados.

A Ãºltima validaÃ§Ã£o completa executou:

- Prettier check e ESLint aprovados.
- Jest: 647 testes aprovados, 16 ignorados; 67 suÃ­tes aprovadas e 4 suÃ­tes opcionais ignoradas (27/11/2026).
- E2E: 6 testes aprovados, incluindo cabeÃ§alhos de seguranÃ§a nas pÃ¡ginas estÃ¡ticas.
- Build NestJS e Prisma validate aprovados.
- IntegraÃ§Ã£o PostgreSQL isolada: 6 testes aprovados, incluindo CRM attribution, AI usage ledger, checkout idempotency and atomic rate limiting.
- node --check aprovado para os scripts pÃºblicos site.js e checkout-success.js.

GET /api/v1/health verifica liveness. GET /api/v1/health/ready verifica a conexÃ£o com PostgreSQL.

## Estado operacional

- The isolated PostgreSQL test database treinador_ruan_test is current at 23 migrations. The development database treinador_ruan still has the two new CRM/AI migrations pending; production was not migrated.
- Banco treinador_ruan_test Ã© isolado do banco treinador_ruan e usado apenas para testes PostgreSQL.
- CHECKOUT_ENABLED=false.
- Credenciais e endpoints Stripe/Meta ainda precisam ser configurados em ambiente de homologaÃ§Ã£o.
- Worker/agendador da outbox ainda precisa ser provisionado e monitorado.
- Rate limiting distribuÃ­do por IP/rota estÃ¡ implementado no PostgreSQL para as rotas pÃºblicas de checkout; ainda faltam WAF/rate limiting de borda para webhooks e demais rotas, observabilidade/alertas e polÃ­tica de retenÃ§Ã£o. O backup/restore local foi validado em ambiente isolado; ainda faltam RPO/RTO aprovados e rotina operacional.
- NÃ£o hÃ¡ confirmaÃ§Ã£o de commit, push ou deploy.

## DocumentaÃ§Ã£o

- docs/PROJECT_SCOPE.md: escopo mestre, jornada WhatsApp-first, IA FULL, triagem pÃ³s-compra e preservaÃ§Ã£o do cadastro MFIT existente.

- docs/ARCHITECTURE.md: arquitetura e invariantes dos mÃ³dulos.
- docs/DECISIONS.md: decisÃµes de produto e arquitetura.
- docs/PRODUCT_VISION.md: visÃ£o e limites da Ruan IA.
- docs/MVP_BACKLOG.md: backlog priorizado e estado operacional.
- docs/COMMERCIAL_EXECUTION_PLAN.md: ofertas, critÃ©rios comerciais e sequÃªncia de execuÃ§Ã£o.
- docs/stripe-webhooks.md: configuraÃ§Ã£o e eventos Stripe.
- docs/WHATSAPP_CONVERSATION.md: conversas, webhook e outbox.
- docs/RELEASE_CHECKLIST.md: critÃ©rios de homologaÃ§Ã£o e liberaÃ§Ã£o.
- docs/SECURITY_OPERATIONS.md: controles de seguranÃ§a, privacidade, rede, incidentes e recuperaÃ§Ã£o.
- docs/LEGAL_COMPLIANCE_DRAFT.md: inventÃ¡rio interno de dados, fornecedores e pendÃªncias LGPD; rascunho nÃ£o publicÃ¡vel sem revisÃ£o jurÃ­dica.
- docs/POSTGRES_INTEGRATION_TESTS.md: execuÃ§Ã£o segura da suÃ­te PostgreSQL isolada e proteÃ§Ã£o contra uso do banco errado.
- docs/API_SECURITY_MATRIX.md: inventÃ¡rio de rotas, autenticaÃ§Ã£o e regras de exposiÃ§Ã£o.

## IdempotÃªncia de checkout e testes PostgreSQL

- O endpoint POST /api/v1/checkout/sessions exige o cabeÃ§alho Idempotency-Key com UUID v4.
- A chave e um fingerprint HMAC-SHA256 do payload ficam vinculados ao pedido; o fingerprint usa CHECKOUT_ACCESS_TOKEN_SECRET com separaÃ§Ã£o de domÃ­nio e nÃ£o armazena PII em texto.
- Retries recuperam a mesma Stripe Checkout Session. Payload divergente retorna 409; sessÃ£o expirada retorna 410. Pedidos antigos sem referÃªncia Stripe entram em reconciliaÃ§Ã£o manual em vez de criar uma nova sessÃ£o fora da janela segura.
- O navegador mantÃ©m a chave durante retries e usa um fingerprint local com salt para detectar alteraÃ§Ãµes no formulÃ¡rio; o payload bruto nÃ£o Ã© persistido em session storage.
- O teste PostgreSQL exige DATABASE_URL apontando exatamente para localhost:5432/treinador_ruan_test. O runner scripts/run-postgres-integration-tests.js valida esse destino e recusa qualquer outro banco.
- CI sobe PostgreSQL 16 efÃªmero, aplica prisma migrate deploy e executa npm run test:integration.
- A migration 20261125020000_checkout_request_idempotency foi aplicada apenas ao banco local treinador_ruan_test. O banco principal e produÃ§Ã£o nÃ£o foram migrados neste bloco.
- CHECKOUT_ENABLED continua false. Nenhuma cobranÃ§a, mensagem real, publicaÃ§Ã£o ou implantaÃ§Ã£o foi executada.

## Arquitetura de IA e funil hÃ­brido

A estratÃ©gia vigente Ã© WhatsApp-first: anÃºncio â†’ landing page â†’ WhatsApp IA â†’ checkout â†’ pagamento confirmado â†’ triagem pÃ³s-compra quando aplicÃ¡vel â†’ entrega MFIT â†’ pÃ³s-venda e upsell. O escopo mestre estÃ¡ em [docs/PROJECT_SCOPE.md](docs/PROJECT_SCOPE.md).




## CRM, agentes e atribui??o

A captura de leads, atribui??o UTM, v?nculo com pedidos pagos, agentes especializados e ledger de custo de IA est?o descritos em [docs/HYBRID_FUNNEL_AND_AI_PROVIDERS.md](docs/HYBRID_FUNNEL_AND_AI_PROVIDERS.md). Endpoints internos exigem INTERNAL_API_KEY; provedores gratuitos permanecem desabilitados por padr?o.
