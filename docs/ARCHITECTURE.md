# Arquitetura alvo

## Contexto

Monólito modular NestJS + PostgreSQL/Prisma. Para o estágio atual, esta opção reduz custo operacional e mantém limites de domínio claros. Separar serviços só quando escala, isolamento ou ownership justificar.

## Módulos de domínio

- `catalog`: produtos, protocolos, preço e link MFIT.
- `customers`: identidade, telefone, consentimento e preferências de contato.
- `commerce`: pedidos, itens, pagamentos, checkout e estados financeiros.
- `access`: direitos de acesso e resolução segura do destino MFIT.
- `messaging`: conversas, mensagens, templates, opt-out, outbox e handoff.
- `webhooks`: entrada autenticada, deduplicação e processamento assíncrono de eventos externos.
- `engagement`: onboarding, check-ins, lembretes e retenção (fase P1/P2).
- `health`: prontidão e saúde operacional.

Cada módulo deve manter `domain`, `application`, `infrastructure` e `presentation` quando houver complexidade suficiente. Evitar criar camadas vazias ou abstrações sem uso.

## Integrações

- Checkout: interface/port interno + adaptador específico do provedor escolhido.
- WhatsApp: interface/port interno + adaptador Meta Cloud API.
- n8n: consumidor de webhooks/eventos e coordenador de workflows; não é fonte de verdade financeira.
- IA: camada de orquestração com ferramentas explícitas e contratos tipados. A IA não acessa banco diretamente.
- MFIT: link de acesso configurado por protocolo; sem integração direta enquanto não houver API oficial autorizada.

## Fluxo financeiro e entrega

1. Provedor envia evento.
2. Controller valida assinatura antes de aceitar o evento.
3. `WebhookEvent` deduplica por provedor + ID externo.
4. Serviço de aplicação valida transição e atualiza pedido em transação.
5. A mesma transação grava concessão de acesso e evento de outbox, com chaves idempotentes.
6. Worker/n8n envia a mensagem pela integração WhatsApp.
7. Resultado, tentativas e falhas ficam rastreáveis; reprocessamento não repete efeitos externos.

## Segurança e privacidade

- HTTPS em endpoints públicos; validação de assinatura para webhooks Meta e checkout.
- Autenticação e autorização antes de expor rotas administrativas.
- Rate limiting, validação DTO, Helmet, limites de payload e proteção contra replay.
- Segredos somente em variáveis seguras; rotação e ambientes separados.
- LGPD: finalidade, minimização, retenção, consentimento quando aplicável, opt-out e processo para solicitações do titular.
- Não registrar conteúdo sensível ou tokens em logs.
- Ferramentas da IA usam allowlist, validação de entrada e autorização no backend.

## Observabilidade

Logs estruturados com correlation ID, métricas de conversão e entrega, alertas para falhas de webhook/outbox e trilha de auditoria para estados financeiros e acesso.

## Invariantes reforçados — 24/11/2026

- Eventos Stripe são deduplicados e processados em transação serializável; o teste PostgreSQL exercita persistência única e rollback.
- Reembolso parcial não bloqueia acesso integral. Reembolso integral, disputa e alerta Radar persistem bloqueio na assinatura; alerta Radar revoga entitlements e atualiza o acesso WhatsApp imediatamente.
- A sincronização de assinatura respeita accessBlockedAt, mesmo quando eventos posteriores informam status active/trialing.
- O acesso Clube/Premium exige assinatura elegível e sem bloqueio de risco no momento da atribuição.
- A numeração de versões de protocolo é calculada dentro de transação serializável.
- Links MFIT usados na seleção/entrega exigem HTTPS, domínio oficial, ausência de userinfo e ausência de porta customizada. Dados legados são revalidados antes de entregar acesso.
- Conversas preservam timestamps máximos de inbound/mensagem e timestamp de opt-out; eventos antigos não retrocedem a janela nem desfazem um opt-out mais recente.
- Handoff humano e retomada da automação gravam estado e auditoria na mesma transação.
- A outbox usa claim condicional, lease, retries limitados e dead-letter; a entrega externa continua com semântica at-least-once, que precisa ser validada com Meta e monitorada pelo worker.

## Limites operacionais ainda não resolvidos

- O worker/agendador não é executado automaticamente por esta API; precisa ser provisionado e monitorado no ambiente.
- A outbox pode reenviar uma mensagem se o provedor aceitar o envio e a persistência local falhar depois. A Meta Cloud API não fornece idempotência equivalente à chave local da outbox; tratar como risco at-least-once.
- Checkout público ainda precisa de rate limiting/WAF de borda.
- Stripe/Meta em ambiente externo, políticas LGPD, restore de backup, observabilidade e deploy/rollback ainda precisam de homologação.

## Evolução WhatsApp — 24/11/2026

- O webhook Meta recebe mensagens inbound e callbacks de status no mesmo endpoint assinado; o processamento de status está isolado em `MetaWhatsAppDeliveryStatusService`.
- Estados de entrega são monotônicos e atualizam somente mensagens outbound identificadas por `providerMessageId`; metadados anteriores são preservados.
- O worker de outbox possui um script PowerShell para invocar o endpoint interno protegido. A tarefa agendada ainda precisa ser criada no ambiente de homologação.


## Validacao de configuracao de ambiente - 24/11/2026

- `ConfigModule` valida PORT, HOST e formato de DATABASE_URL antes de iniciar a aplicacao.
- Chaves internas/administrativas configuradas precisam ter pelo menos 32 caracteres; segredos Meta precisam ter pelo menos 24.
- Credenciais Stripe devem ser fornecidas em par, com formato de chave/segredo reconhecido. `CHECKOUT_ENABLED=true` exige Stripe configurado e URLs HTTPS.
- `META_APP_SECRET` e `META_WHATSAPP_VERIFY_TOKEN` devem ser configurados em conjunto.
- A validacao reduz erros de configuracao e inicializacoes inseguras, mas nao substitui secret manager, rate limiting/WAF, revisao de infraestrutura ou homologacao externa.
