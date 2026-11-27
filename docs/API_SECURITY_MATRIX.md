# Matriz de exposicao e autenticacao da API

Prefixo global: `/api/v1`. Esta matriz reflete os controllers atuais e deve ser revisada sempre que uma rota for adicionada ou alterada.

| Rota                                | Metodo         | Controle atual                                         | Exposicao permitida         | Observacoes                                                                                                                                          |
| ----------------------------------- | -------------- | ------------------------------------------------------ | --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/health`                           | GET            | Sem autenticacao                                       | Publica                     | Liveness simples; nao retorna dados de infraestrutura.                                                                                               |
| `/health/ready`                     | GET            | Sem autenticacao                                       | Apenas rede interna/proxy   | Consulta PostgreSQL. Nao publicar diretamente na internet; usar como readiness interna.                                                              |
| `/checkout/products`                | GET            | Sem autenticacao                                       | Publica                     | Somente produtos ativos; rate limit PostgreSQL de 120 requisicoes/minuto por IP; WAF/cache de borda pendentes. |
| `/checkout/sessions`                | POST           | DTO + consentimento transacional + `Idempotency-Key` UUID v4; checkout fail-closed | Bloqueada ate homologacao | Chave e fingerprint HMAC-SHA-256 com segredo do servidor persistido no pedido; retries reutilizam a mesma Stripe Session, payload divergente recebe 409. Token HMAC pos-pagamento vincula pedido/telefone; perfis existentes nao sao sobrescritos. Rate limiting distribuido PostgreSQL ativo nas rotas publicas de checkout; WAF de borda e politicas para webhooks/rotas publicas restantes pendentes. |
| `/checkout/confirmation`            | GET            | Stripe Session + pedido local `PAID`; resposta `no-store` | Publica via HTTPS        | `session_id` precisa corresponder ao pedido local e sessao Stripe paga. Rate limit PostgreSQL de 60 requisicoes/minuto por IP comporta o polling de sucesso; WAF de borda pendente. |
| `/webhooks/stripe`                  | POST           | `Stripe-Signature` sobre corpo bruto                   | Publica via HTTPS           | Segredo por endpoint/modo, idempotencia por event ID e correlacao com pedido local. Rate limit de borda deve permitir retries legitimos do provedor. |
| `/webhooks/whatsapp/meta`           | GET            | Challenge + verify token                               | Publica via HTTPS           | Usada na verificacao do webhook Meta.                                                                                                                |
| `/webhooks/whatsapp/meta`           | POST           | `X-Hub-Signature-256` HMAC SHA-256 sobre corpo bruto   | Publica via HTTPS           | Limite de payload e quantidade de itens; idempotencia de mensagens e callbacks.                                                                      |
| `/internal/whatsapp/**`             | GET/POST/PATCH | `InternalApiKeyGuard` (`x-internal-api-key`)           | Somente rede privada        | Conversas, mensagens, takeover/resume e gestao da base de conhecimento; alteracoes da base sao auditadas em transacao. Nao expor ao publico. |
| `/internal/whatsapp/outbox/process` | POST           | `InternalApiKeyGuard` (`x-internal-api-key`)           | Somente rede privada        | Nao expor ao publico; limitar sub-redes e origem no firewall/proxy.                                                                                  |
| `/triage/essential/orders/:orderId` | POST           | `InternalApiKeyGuard` (`x-internal-api-key`)           | Somente rede privada        | Exige pedido elegivel; nao expor chave em browser.                                                                                                   |
| `/products/**`                      | CRUD           | `CatalogAdminGuard` (`x-catalog-admin-key`)            | Somente rede administrativa | Chave exclusiva, allowlist/VPN e auditoria operacional.                                                                                              |
| `/protocols/**`                     | CRUD           | `CatalogAdminGuard` (`x-catalog-admin-key`)            | Somente rede administrativa | Inclui desafios; validar URLs e DTOs.                                                                                                                |
| `/admin/catalog/**`                 | GET/POST/PATCH | `CatalogAdminGuard` (`x-catalog-admin-key`)            | Somente rede administrativa | Inclui publicacao e atribuicao de protocolos/acessos.                                                                                                |

## Regras de publicacao

1. Nao publicar rotas administrativas ou internas em ingress publico, mesmo que possuam guard de chave.
2. Manter WAF/rate limiting na borda e estender o limiter PostgreSQL a triagem e demais rotas publicas. Checkout/produtos/confirmacao ja possuem limites por IP; webhooks Stripe/Meta devem preservar retries legitimos dos provedores. O `Idempotency-Key` nao substitui controle de abuso.
3. Restringir `/health/ready` a probes internas do orquestrador/proxy.
4. Nao confiar em IP encaminhado por proxy sem configurar explicitamente os hops confiaveis.
5. Usar HTTPS e segredos distintos por ambiente/provedor; nunca passar chaves em query string.
6. Confirmar que checkout continua fail-closed ate homologacao do token HMAC vinculado ao telefone, WAF de borda, politicas nas rotas publicas restantes, antifraude, Stripe e aprovacao comercial/juridica. O limiter PostgreSQL ja protege as rotas de checkout; o token valida o remetente WhatsApp apos pagamento e nao substitui autenticacao previa para alteracoes de perfil.

## Pendencias de seguranca

- [x] Implementar rate limiting distribuido PostgreSQL em checkout/products (120/min), confirmation (60/min) e sessions (10/min), com HMAC de IP e contadores atomicos.\n- [ ] Configurar WAF de borda e estender politicas a triagem e demais rotas publicas; preservar retries de webhooks.
- [x] Implementar token HMAC de onboarding vinculado ao pedido pago e ao telefone; validar assinatura, expiracao e remetente no webhook WhatsApp. Nao ha OTP nem prova de posse antes do pagamento.
- [ ] Definir allowlist/VPN e regras de ingress para rotas administrativas/internas.
- [ ] Restringir readiness a rede interna no ambiente de producao.
- [ ] Validar matriz em teste de penetracao/revisao de seguranca antes do deploy.

| /triage/essential/pending | GET | InternalApiKeyGuard (x-internal-api-key) | Somente rede privada | Retorna dados operacionais do comprador; acesso restrito e auditável. |
| /triage/essential/orders/:orderId/protocol | PATCH | InternalApiKeyGuard (x-internal-api-key) | Somente rede privada | Atribuição manual; exige pedido pago e versão MFIT atual publicada/aprovada. |

## Observabilidade HTTP

- Todas as respostas recebem x-request-id; IDs externos são validados e IDs inválidos substituídos por UUID.
- Logs registram apenas método, caminho sem query, status e duração. Corpos, cookies, tokens, IP e dados pessoais não são registrados.
- /health/live não consulta dependências; /health/ready consulta PostgreSQL e permanece restrita à rede interna.


## CRM lead routes - 25/11/2026

- POST /api/v1/leads: public lead capture; distributed PostgreSQL rate limit, strict server-side field validation, UUID submission idempotency, optional marketing consent and no public read access.
- GET /api/v1/internal/leads: InternalApiKeyGuard; bounded 100-row result, explicit field projection.
- PATCH /api/v1/internal/leads/:id/status: InternalApiKeyGuard; UUID validation and allow-listed pipeline statuses.
- GET /api/v1/internal/whatsapp/ai-usage: InternalApiKeyGuard; 1-90 day aggregation without prompt or message content.

- GET /api/v1/internal/whatsapp/ai-providers: InternalApiKeyGuard; exposes provider/model readiness and policy flags only; never returns API keys or secret values.
