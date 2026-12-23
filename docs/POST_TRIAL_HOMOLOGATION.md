# Homologação — cadência pós-trial MFIT

Data: 23/12/2026. Issue: #69.

## Decisão
A cadência é uma **tarefa interna** (`LeadFollowUp`), não envio automático. Isso preserva `docs/FOLLOW_UP_AND_CONSENT.md`: a equipe executa o contato. Nenhum registro é criado em `WhatsAppOutbox` por este fluxo e nenhum preço é apresentado antes da conversa.

## Auditoria resumida
- Já existiam follow-up inicial, consentimento/opt-out, triagem, retenção e alertas.
- `MfitChallenge` é catálogo do desafio; não há vínculo lead↔trial nem confirmação de API MFIT sobre uso/conclusão. Por isso a âncora `trialStartedAt` é informada explicitamente e as notas não presumem conclusão.
- A regra de no máximo um `PENDING` por lead é respeitada: cria-se só a próxima etapa.
- Consultas ao ChatGPT e ao Gemini convergiram para: reaproveitar `LeadFollowUp`, horário comercial, idempotência, revalidar consentimento/opt-out, parar em conversão/perda e homologar em dry-run.

## Cadência
A partir de `trialStartedAt`: D+1, D+3 e D+7, às 10:00 em `America/Sao_Paulo`; domingo move para segunda-feira.

## Endpoint interno
`POST /internal/leads/:id/post-trial-follow-up` (mesma chave interna dos demais endpoints administrativos).

```json
{ "trialStartedAt": "2026-12-23T15:00:00.000Z", "dryRun": true }
```

- `dryRun` omitido equivale a `true`: retorna elegibilidade, cadência e próxima etapa sem persistir.
- `dryRun: false`: cria uma tarefa `PENDING` com chave `post-trial:{leadId}:{trialStartedAt}:{etapa}`; repetir a chamada não duplica a etapa.
- Bloqueios retornados: `TERMINAL_STATUS`, `MISSING_MARKETING_CONSENT`, `MARKETING_REVOKED`, `PENDING_FOLLOW_UP_EXISTS`, `CADENCE_COMPLETED_OR_EXPIRED`.

## Critérios de homologação
- [ ] Lead fictício com consentimento: dry-run mostra D+1/D+3/D+7 às 10:00 de São Paulo e não cria tarefa.
- [ ] `dryRun: false` cria uma única tarefa; repetir não duplica.
- [ ] Com tarefa pendente existente, retorna `PENDING_FOLLOW_UP_EXISTS` sem criar outra.
- [ ] Sem consentimento, com opt-out revogado, `CONVERTED` ou `LOST`: não cria tarefa.
- [ ] Nenhum envio WhatsApp/e-mail e nenhum contato com lead real durante a homologação.
- [ ] Testes unitários e CI do PR verdes (ou falhas pré-existentes da `main` explicitamente separadas).

## Fora de escopo nesta etapa
Scheduler/cron, API MFIT, schema novo, envio automático, merge e deploy em produção.
