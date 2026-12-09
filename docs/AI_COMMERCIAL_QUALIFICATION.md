# Qualificação comercial da IA — Treinador Ruan Business

## Objetivo

Registrar de forma estruturada as respostas comerciais do interessado durante o atendimento WhatsApp, manter a etapa da conversa e sincronizar o resultado com o CRM sem misturar fluxos de suporte ou onboarding.

## Escopo implementado

- Extração determinística e conservadora, sem segunda chamada de LLM.
- Campos: objetivo, modalidade, experiência, frequência semanal, disponibilidade e principal obstáculo.
- Etapas persistidas: DISCOVERY, PROFILE, SCHEDULING e READY.
- Próxima pergunta persistida em `lastQuestionKey`.
- Dados salvos na conversa e replicados no lead comercial.
- Sincronização CRM somente quando o roteador seleciona o agente COMMERCIAL.
- Leads CONVERTED não são rebaixados para QUALIFIED.
- Falha na sincronização CRM é isolada e não bloqueia a resposta do agente.
- Dor/lesão é sinalizada para revisão humana; mensagens classificadas como HEALTH_OR_INJURY não seguem para geração de IA.
- Painel administrativo exibe totais por estágio sem expor conteúdo das mensagens.

## Vocabulário canônico

| Campo        | Valores                                                  |
| ------------ | -------------------------------------------------------- |
| goal         | WEIGHT_LOSS, HYPERTROPHY, CONDITIONING, HEALTH, STRENGTH |
| modality     | PERSONAL, FUNCTIONAL, GYM, ONLINE                        |
| experience   | BEGINNER, INTERMEDIATE, ADVANCED                         |
| frequency    | 1x_WEEK a 7x_WEEK                                        |
| availability | MORNING, AFTERNOON, EVENING, FLEXIBLE                    |
| obstacle     | TIME, MOTIVATION, GUIDANCE, HEALTH_REVIEW_REQUIRED       |

## Regras de segurança e produto

1. A qualificação não prescreve treinamento nem recomenda protocolo automaticamente.
2. Campos ausentes permanecem ausentes; o agente deve perguntar um item por vez.
3. Dor ou lesão exige encaminhamento humano, sem avaliação ou diagnóstico automatizado.
4. A qualificação não deve ser executada por agentes SUPPORT ou ONBOARDING.
5. Nenhum preço, oferta, benefício, link MFIT ou política pode ser inventado pela IA.
6. Não usar transcrições reais para treinamento automático nem alterar prompts/políticas sem revisão e aprovação.
7. Não ativar provedores, WhatsApp Cloud API ou compartilhamento de dados sem autorização explícita.

## Testes

A suíte unitária cobre extração explícita, preservação de respostas anteriores, campos desconhecidos, conclusão da qualificação, sinalização de saúde, negação de objetivo e normalização de disponibilidade. A suíte de WhatsApp cobre sincronização CRM comercial e isolamento dos agentes de suporte/onboarding.

## Limitações conhecidas e backlog

- O parser determinístico não interpreta linguagem natural complexa, múltiplas correções, ironia ou todas as formas de negação.
- A proteção contextual básica contra negação cobre objetivo, modalidade e experiência; frequência, disponibilidade e obstáculos ainda precisam de tratamento contextual equivalente.
- Concorrência entre mensagens pode disputar atualizações da mesma conversa. Avaliar serialização/controle otimista.
- Sincronização de lead usa busca por telefone seguida de update/create. Como leads permitem telefones repetidos, duas execuções simultâneas podem criar duplicatas. Definir chave de idempotência/índice parcial ou transação serializável após auditoria dos dados existentes.
- Adicionar testes de respostas incrementais em mensagens separadas, correção de resposta anterior, opt-out, lead CONVERTED, CRM indisponível e duplicidade concorrente.
- Executar E2E com banco isolado e provedor mockado. Não usar número real nem enviar mensagens externas nos testes.

## Arquivos principais

- `src/modules/whatsapp-access/application/commercial-qualification.service.ts`
- `src/modules/whatsapp-access/application/commercial-qualification.service.spec.ts`
- `src/modules/whatsapp-access/application/whatsapp-ai.service.ts`
- `src/modules/whatsapp-access/application/whatsapp-ai.service.spec.ts`
- `prisma/schema.prisma`
- `prisma/migrations/20261125060000_commercial_ai_qualification/migration.sql`
- `src/modules/admin/admin.controller.ts`
- `public/admin.html`
- `public/assets/admin.js`
- `public/assets/admin.css`

## Checkpoint de execução — 25/11/2026

- Correção: persistência e sincronização CRM restritas ao agente COMMERCIAL.
- Correção: disponibilidade mapeada para enums canônicos em inglês.
- Correção: objetivo negado não é capturado como positivo quando há alternativa explícita.
- Testes direcionados após as alterações de parser: 21 testes aprovados em 2 suítes; testes WhatsApp AI: 12/12 aprovados após o hardening transacional.
- Validação global após hardening de concorrência: conferir o checkpoint mais recente em docs/PROJECT_PROGRESS.md; a validação completa foi reexecutada após Prettier final.
- Ambiente local: API em `127.0.0.1:3000`; não iniciar outra instância sem verificar listener/PID.
- Não houve chamada real de WhatsApp, ativação de credenciais, commit, push ou deploy.

## Hardening de concorrência — 25/11/2026

- A persistência de respostas de qualificação agora ocorre em transação PostgreSQL com advisory transaction lock por conversa. Cada execução relê qualificationData dentro do lock e faz merge sobre o estado mais recente, evitando lost updates entre mensagens simultâneas.
- A sincronização CRM usa advisory transaction lock por telefone e relê qualificationData atual da conversa dentro da transação, evitando que uma execução atrasada grave snapshot antigo no lead.
- A consulta do CRM é limitada a source=whatsapp; leads de landing page não são sobrescritos por uma conversa WhatsApp com o mesmo telefone.
- Migration `20261125070000_whatsapp_lead_phone_idempotency` cria índice único parcial em `leads(phone_e164)` para source=whatsapp e telefone não nulo. A auditoria do banco principal antes da migration encontrou zero leads WhatsApp e zero grupos duplicados.
- A suíte PostgreSQL isolada testa merge concorrente de quatro campos, criação concorrente do lead, bloqueio de duplicata mesmo sem advisory lock e fluxo inbound completo com IA simulada, persistência, CRM e outbox real.
- A suíte usa somente o banco `treinador_ruan_test`, telefone aleatório de teste e resposta de IA simulada. Nenhuma mensagem é enviada à Meta.
- O índice parcial é definido em SQL porque Prisma Schema não representa índices parciais. Não declarar `phoneE164` globalmente único: leads de outras origens podem compartilhar telefone.

- O advisory lock impede lost updates no JSONB, mas a ordem de aquisição do lock não garante ordem cronológica das mensagens. Respostas simultâneas conflitantes para o mesmo campo podem privilegiar a primeira transação a obter o lock; uma fila ordenada por occurredAt ou controle de versão por mensagem ainda é recomendável.

## Additional concurrency and parser safeguards — 25/11/2026

- Older inbound messages are ignored when a newer inbound message is already stored. A second check after AI generation discards a response if a newer inbound arrived while the provider was working.
- Conversation context is ordered by occurredAt, then createdAt.
- This is a stale-response suppression layer, not a strict FIFO queue. A narrow race remains between the final check and outbox enqueue; strict ordering requires a durable per-conversation queue or claim/sequence model.
- A newly detected pain/injury signal overrides earlier commercial obstacles and routes the conversation to human review. Explicitly denied pain/injury is not classified as a positive health signal by the deterministic parser.
- Frequency parser recognizes explicit "N dias por semana" but does not infer weekly frequency from an ambiguous "N dias livres".
- Negated guidance phrases are excluded from obstacle capture.
- Regression tests cover stale messages before and during AI generation, CRM converted status preservation, CRM failure isolation and parser edge cases.

## Durable inbound processing � 25/11/2026

- Inbound messages are persisted to `whatsapp_inbound_jobs` with a unique message relation. The webhook enqueues idempotently after persistence; duplicate webhook delivery also reconciles the job.
- `WhatsAppInboundQueueService` claims one eligible head-of-line job at a time using PostgreSQL row locks with `SKIP LOCKED`. The ordering key is provider `occurredAt`, then database `createdAt`, then job ID.
- A PENDING or PROCESSING earlier job blocks later jobs in the same conversation. Transient errors return the job to PENDING with exponential backoff. Six failed attempts move the job to DEAD, which requires operational review and no longer blocks future messages indefinitely.
- Processing leases older than five minutes are recovered. A bounded reconciliation pass recreates missing jobs for recent inbound messages in the persist/enqueue crash window.
- AI response generation is still guarded by the existing idempotent outbox key. This provides at-least-once job execution with deduplicated response creation, not exactly-once calls to the external model provider.
- Health/injury messages remain excluded from automated qualification and require human handoff. The queue does not select protocols, create prescriptions or authorize training plans.
- Automated worker polling runs every five seconds in the API process. Production deployment still requires process supervision, monitoring, DEAD-job alerting/replay controls and test-mode provider homologation.
- PostgreSQL integration test verifies that jobs inserted in reverse order execute according to occurredAt.
