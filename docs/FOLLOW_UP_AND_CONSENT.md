# Macrobloco 6 — Follow-up e Consentimento

Status: implementação local e homologação PostgreSQL isolada aprovadas; aplicação no banco principal pendente de janela controlada.
Versão do consentimento comercial: marketing-v1.
Versão do consentimento de checkout: checkout-v1.

## Objetivo e limites

Este macrobloco transforma o retorno solicitado pelo lead em uma tarefa interna auditável e mantém o histórico de permissões separado por finalidade e canal. O follow-up não envia mensagens automaticamente. A equipe decide e executa o contato pelo canal escolhido pelo próprio lead.

O score do macrobloco 5 continua medindo somente completude de qualificação. Dados de saúde, lesão, consentimento de marketing ou inferências sobre intenção de compra não participam do score nem da escolha do canal.

## Preferência de contato

O formulário público solicita que a pessoa escolha explicitamente EMAIL ou WHATSAPP. O backend valida que o dado correspondente foi fornecido. O envio do formulário é um pedido de retorno sobre a solicitação apresentada, não um opt-in para ofertas.

Leads legados sem contactChannel continuam válidos no CRM, mas não recebem follow-up agendado automaticamente. O agendamento administrativo também é bloqueado quando o lead não escolheu canal.

## Fila de follow-up

- O cadastro com canal escolhido cria uma tarefa interna inicial para 15 minutos depois do recebimento.
- A criação ocorre na mesma transação do lead e usa chave idempotente por lead e sequência.
- Só pode existir um follow-up PENDING por lead; transações serializáveis e restrições únicas protegem concorrência.
- A equipe pode agendar uma nova tarefa, reagendar, concluir ou cancelar pela API administrativa.
- A fila tem leitura limitada a 100 itens e ordenação por vencimento.
- A mudança do lead para CONVERTED ou LOST cancela tarefas pendentes, tanto pelo CRM local quanto pela rota interna.
- O sistema não cria mensagem na outbox nem chama provedor de WhatsApp/e-mail ao criar ou concluir uma tarefa.

## Consentimento como eventos imutáveis

As tabelas lead_consent_events e customer_consent_events guardam finalidade, canal, ação (GRANTED/REVOKED), origem, versão da política, snapshot do texto exibido, chave idempotente e instante do evento. Eventos históricos importados sem o texto original mantêm consentText nulo, sem reconstruir uma frase que não foi preservada. Os registros são append-only na aplicação; uma revogação adiciona evento e não apaga a concessão anterior.

Finalidades:

- MARKETING_COMMUNICATION: novidades e ofertas.
- TRANSACTIONAL_WHATSAPP: mensagens de atendimento/compra pelo WhatsApp.
- AD_TRACKING: rastreamento de anúncios no Meta Pixel.

Canais:

- EMAIL, WHATSAPP, META_PIXEL e UNSPECIFIED.

Uma concessão UNSPECIFIED é preservada como evidência de manifestação geral, mas não autoriza disparo em nenhum canal específico. A política isMarketingChannelAuthorized exige uma concessão explícita para o canal solicitado e aplica uma revogação geral posterior a todos os canais. A concessão específica posterior pode voltar a autorizar somente aquele canal.

No checkout, o consentimento transacional de WhatsApp e o consentimento de marketing por WhatsApp são eventos independentes. Nenhum evento é criado para uma caixa desmarcada. O cadastro de cliente existente continua protegido contra alteração anônima de perfil/consentimento: o checkout não sobrescreve consentimentos de um cliente já cadastrado.

Quando o cliente envia uma mensagem de opt-out reconhecida (por exemplo, PARAR), o timestamp existente de opt-out é atualizado e um evento REVOKED de marketing por WhatsApp é persistido na mesma transação da mensagem recebida e da auditoria.

Consentimentos antigos são migrados a partir dos timestamps legados. A migração mantém a data original e marca a origem como legacy_timestamp; timestamps gerais de marketing de leads ficam em UNSPECIFIED, sem conceder permissão específica de canal.

## API administrativa

- GET /api/v1/admin/crm/follow-ups?status=PENDING|COMPLETED|CANCELED
- POST /api/v1/admin/crm/leads/:id/follow-ups — scheduledAt ISO-8601 futuro e note opcional (até 500 caracteres).
- PATCH /api/v1/admin/crm/follow-ups/:id — concluir, cancelar ou reagendar com status PENDING e nova data futura.
- POST /api/v1/admin/crm/leads/:id/consent/marketing/revoke — registra revogação geral de marketing para o lead.
- GET /api/v1/admin/crm/leads — inclui canal escolhido e resumo do último evento de marketing.

Todas as ações administrativas de follow-up e revogação são registradas no auditLog. As rotas permanecem protegidas pelo guard de acesso administrativo local.

## Modelo de dados e migration

Migration adicionada: prisma/migrations/20261126085200_lead_follow_up_consent/migration.sql.

- Lead.contactChannel e Lead.contactRequestedAt.
- LeadFollowUp com sequência, canal, status, vencimento, timestamps de conclusão/cancelamento e idempotência.
- LeadConsentEvent e CustomerConsentEvent com histórico de consentimento.
- Índices para leitura da fila e consulta do histórico por finalidade.
- Backfill dos timestamps legados de leads e clientes.

A migration foi aplicada somente ao banco isolado treinador_ruan_test. As quatro suítes PostgreSQL passaram (16/16 testes), incluindo captura idempotente, fila, conversão/perda e opt-out PARAR. A consulta de backfill no banco de teste encontrou zero timestamps legados, portanto não havia registros antigos a importar nesse ambiente. A migration não foi aplicada ao banco principal e a API ativa não foi reiniciada.

## Validação local

- npm run validate aprovado: Prettier, ESLint, 516 testes unitários aprovados (58 suítes; 4 suítes e 16 testes explicitamente skipped), 5 testes E2E, build NestJS e prisma validate.
- npm run test:integration aprovado no PostgreSQL isolado: 4 suítes, 16/16 testes.
- Cobertura PostgreSQL inclui captura idempotente, consentimento geral sem canal, fila, conclusão, conversão/perda, ausência de follow-up sem canal e revogação WhatsApp PARAR.
- O backfill foi consultado no banco isolado: não havia timestamps legados a importar nesse ambiente.
