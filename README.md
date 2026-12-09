> Languages / Idiomas: [Português (Brasil)](README.pt-BR.md) · [English](README.en.md)

# Treinador Ruan Business

API comercial e núcleo de negócio do Personal Trainer Ruan IA. O MVP vende produtos digitais, recebe pagamentos, controla acesso ao MFIT e organiza atendimento pelo WhatsApp. A API não é um aplicativo de prescrição de treinos.

## Jornada de negócio

Lead → oferta → Stripe Checkout → webhook autenticado → pedido e acesso → triagem Essencial → entrega MFIT → suporte WhatsApp.

## Stack

- Node.js e TypeScript strict
- NestJS 11
- PostgreSQL 16 e Prisma ORM 6
- Stripe Checkout e webhooks assinados
- Meta WhatsApp Cloud API (webhook inbound e outbox de saída implementados; homologação externa pendente)
- MFIT como plataforma oficial de cadastro, prescrição e entrega dos treinos
- n8n como possível orquestrador externo, sem autoridade financeira

## Módulos implementados

- Catálogo de produtos, protocolos, classificação, desafios MFIT e versionamento.
- Revisão, publicação controlada e atribuição de versões do Clube/Premium.
- Triagem pós-compra do Treino Essencial com seleção determinística e concessão transacional.
- Checkout Stripe para pagamento único do TREINO-ESSENCIAL; assinaturas e produtos futuros permanecem fora do escopo comercial inicial.
- Webhooks Stripe assinados, deduplicação, sincronização de assinatura, faturas, reembolsos, disputas e bloqueio de risco.
- Conversas WhatsApp, webhook Meta com HMAC SHA-256, opt-out, handoff humano e orquestração.
- Outbox de envio Meta com idempotência, claim condicional, recuperação de leases, backoff e dead-letter.
- Callbacks Meta de envio/entrega/leitura/falha com atualização monotônica do histórico de mensagens.
- Script PowerShell preparado para acionar a outbox via agendador Windows, com chave somente em variável de ambiente e HTTPS obrigatório para URL remota.
- Health check de liveness/readiness com verificação real do PostgreSQL.
- Validação centralizada de configuração no startup para impedir combinações inválidas de credenciais, flags e URLs.
- Auditoria de operações financeiras, acesso e atendimento.

## Regras de negócio e segurança

- MFIT é a única plataforma de treinos. A API não edita nem prescreve exercícios.
- Links MFIT aceitos para entrega exigem HTTPS e domínio oficial desafio.mfitpersonal.com.br, sem credenciais embutidas ou porta customizada.
- Checkout permanece desabilitado por padrão (CHECKOUT_ENABLED=false).
- Webhooks Stripe validam assinatura sobre o corpo bruto.
- Rotas administrativas e internas exigem chaves próprias; nunca expor essas chaves no navegador.
- Texto livre no WhatsApp só é enviado dentro da janela de atendimento de 24 horas. Fora dela, usar template aprovado.
- Opt-out, pausa, handoff humano e bloqueio de risco impedem automação.
- Bloqueios de risco persistem na assinatura e não podem ser revertidos por uma sincronização ativa posterior.
- Mensagens inbound antigas não retrocedem timestamps de conversa ou de opt-out.
- A IA não decide pagamento, preço, acesso, protocolo nem altera treinos; casos clínicos são encaminhados ao atendimento humano.
- Não habilitar cobranças, mensagens reais ou produção sem homologação e autorização explícita.

## Configuração local

1. Inicie Docker Desktop.
2. Suba PostgreSQL: docker compose up -d postgres.
3. Instale dependências: npm ci.
4. Configure .env a partir de .env.example, mantendo segredos apenas localmente.
5. Gere Prisma Client: npm run prisma:generate.
6. Confira/aplique migrations locais: npm run prisma:migrate:deploy.
7. Inicie a API: npm run start:dev.

API local: http://127.0.0.1:3000/api/v1

## Qualidade

Executar npm run validate para formatação, ESLint, Jest, E2E, build e Prisma validate. Última execução local (27/11/2026): 654 testes aprovados, 16 ignorados; 6 testes E2E aprovados. Integração PostgreSQL isolada: 6 testes aprovados.

A última validação completa executou:

- Prettier check e ESLint aprovados.
- Jest: 647 testes aprovados, 16 ignorados; 67 suítes aprovadas e 4 suítes opcionais ignoradas (27/11/2026).
- E2E: 6 testes aprovados, incluindo cabeçalhos de segurança nas páginas estáticas.
- Build NestJS e Prisma validate aprovados.
- Integração PostgreSQL isolada: 6 testes aprovados, incluindo CRM attribution, AI usage ledger, checkout idempotency and atomic rate limiting.
- node --check aprovado para os scripts públicos site.js e checkout-success.js.

GET /api/v1/health verifica liveness. GET /api/v1/health/ready verifica a conexão com PostgreSQL.

## Estado operacional

- The isolated PostgreSQL test database treinador_ruan_test is current at 23 migrations. The development database treinador_ruan still has the two new CRM/AI migrations pending; production was not migrated.
- Banco treinador_ruan_test é isolado do banco treinador_ruan e usado apenas para testes PostgreSQL.
- CHECKOUT_ENABLED=false.
- Credenciais e endpoints Stripe/Meta ainda precisam ser configurados em ambiente de homologação.
- Worker/agendador da outbox ainda precisa ser provisionado e monitorado.
- Rate limiting distribuído por IP/rota está implementado no PostgreSQL para as rotas públicas de checkout; ainda faltam WAF/rate limiting de borda para webhooks e demais rotas, observabilidade/alertas e política de retenção. O backup/restore local foi validado em ambiente isolado; ainda faltam RPO/RTO aprovados e rotina operacional.
- Não há confirmação de commit, push ou deploy.

## Documentação

- docs/PROJECT_SCOPE.md: escopo mestre, jornada WhatsApp-first, IA FULL, triagem pós-compra e preservação do cadastro MFIT existente.

- docs/ARCHITECTURE.md: arquitetura e invariantes dos módulos.
- docs/DECISIONS.md: decisões de produto e arquitetura.
- docs/PRODUCT_VISION.md: visão e limites da Ruan IA.
- docs/MVP_BACKLOG.md: backlog priorizado e estado operacional.
- docs/COMMERCIAL_EXECUTION_PLAN.md: ofertas, critérios comerciais e sequência de execução.
- docs/stripe-webhooks.md: configuração e eventos Stripe.
- docs/WHATSAPP_CONVERSATION.md: conversas, webhook e outbox.
- docs/RELEASE_CHECKLIST.md: critérios de homologação e liberação.
- docs/SECURITY_OPERATIONS.md: controles de segurança, privacidade, rede, incidentes e recuperação.
- docs/LEGAL_COMPLIANCE_DRAFT.md: inventário interno de dados, fornecedores e pendências LGPD; rascunho não publicável sem revisão jurídica.
- docs/POSTGRES_INTEGRATION_TESTS.md: execução segura da suíte PostgreSQL isolada e proteção contra uso do banco errado.
- docs/API_SECURITY_MATRIX.md: inventário de rotas, autenticação e regras de exposição.

## Idempotência de checkout e testes PostgreSQL

- O endpoint POST /api/v1/checkout/sessions exige o cabeçalho Idempotency-Key com UUID v4.
- A chave e um fingerprint HMAC-SHA256 do payload ficam vinculados ao pedido; o fingerprint usa CHECKOUT_ACCESS_TOKEN_SECRET com separação de domínio e não armazena PII em texto.
- Retries recuperam a mesma Stripe Checkout Session. Payload divergente retorna 409; sessão expirada retorna 410. Pedidos antigos sem referência Stripe entram em reconciliação manual em vez de criar uma nova sessão fora da janela segura.
- O navegador mantém a chave durante retries e usa um fingerprint local com salt para detectar alterações no formulário; o payload bruto não é persistido em session storage.
- O teste PostgreSQL exige DATABASE_URL apontando exatamente para localhost:5432/treinador_ruan_test. O runner scripts/run-postgres-integration-tests.js valida esse destino e recusa qualquer outro banco.
- CI sobe PostgreSQL 16 efêmero, aplica prisma migrate deploy e executa npm run test:integration.
- A migration 20261125020000_checkout_request_idempotency foi aplicada apenas ao banco local treinador_ruan_test. O banco principal e produção não foram migrados neste bloco.
- CHECKOUT_ENABLED continua false. Nenhuma cobrança, mensagem real, publicação ou implantação foi executada.

## Arquitetura de IA e funil híbrido

A estratégia vigente é WhatsApp-first: anúncio → landing page → WhatsApp IA → checkout → pagamento confirmado → triagem pós-compra quando aplicável → entrega MFIT → pós-venda e upsell. O escopo mestre está em [docs/PROJECT_SCOPE.md](docs/PROJECT_SCOPE.md).




## CRM, agentes e atribui??o

A captura de leads, atribui??o UTM, v?nculo com pedidos pagos, agentes especializados e ledger de custo de IA est?o descritos em [docs/HYBRID_FUNNEL_AND_AI_PROVIDERS.md](docs/HYBRID_FUNNEL_AND_AI_PROVIDERS.md). Endpoints internos exigem INTERNAL_API_KEY; provedores gratuitos permanecem desabilitados por padr?o.

## Índice da documentação

Consulte o [índice em português](docs/README.md) ou o [índice em inglês](docs/README.en.md) para navegar por escopo do produto, arquitetura, CRM, integrações, protocolos MFIT, segurança, operações e evidências de release.

## Instruções de desenvolvimento

Antes de contribuir, leia o [AGENTS.md](AGENTS.md) e o [índice da documentação](docs/README.md). As instruções registram comandos de validação, limites de segurança e critérios para reorganizar arquivos sem quebrar o projeto.
