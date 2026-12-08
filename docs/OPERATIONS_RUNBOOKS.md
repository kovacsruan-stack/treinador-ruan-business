# Operações, observabilidade e resposta a incidentes

## Endpoints e acesso

- Liveness: `GET /api/v1/health/live` — confirma apenas que o processo HTTP responde.
- Readiness: `GET /api/v1/health/ready` — confirma conectividade com PostgreSQL.
- Painel operacional: `GET /api/v1/admin/operations/observability` — endpoint administrativo protegido pelo `AdminLocalAccessGuard`; aceita somente acesso loopback, sem proxy ou origem cruzada.
- Alertas ativos: `GET /api/v1/admin/operations/alerts`.
- Reconhecimento: `POST /api/v1/admin/operations/alerts/:key/acknowledge`. Reconhecer não resolve a exceção; o monitor a mantém reconhecida enquanto a condição e a contagem não mudarem.

O painel não expõe payloads de webhook, respostas de triagem, telefones, e-mails, tokens ou conteúdo de mensagens. O `correlationId` deve ser usado para localizar a linha de log correspondente.

## Indicadores e limiares atuais

| Sinal                   | Condição                                                                                      | Severidade           |
| ----------------------- | --------------------------------------------------------------------------------------------- | -------------------- |
| Pagamento sem jornada   | Pedido PAID sem jornada após 15 minutos                                                       | Crítica              |
| Triagem parada          | `AWAITING_PROTOCOL` sem atualização por 24 horas                                              | Atenção              |
| WhatsApp Outbox         | Estado `DEAD` ou `FAILED`                                                                     | Crítica              |
| WhatsApp Outbox parada  | `PENDING` por 15 min ou `PROCESSING` com lease acima de 5 min                                 | Atenção              |
| WhatsApp inbound        | `DEAD`                                                                                        | Crítica              |
| WhatsApp inbound parada | `PENDING` por 15 min ou `PROCESSING` com lease acima de 5 min                                 | Atenção              |
| Stripe webhook          | `DEAD`                                                                                        | Crítica              |
| Stripe webhook parado   | `PENDING`/`RETRY` por 15 min ou `PROCESSING` com lease acima de 5 min                         | Atenção              |
| Webhook órfão           | Amostra dos últimos 100 checkouts concluídos em 30 dias sem `metadata.orderId` UUID existente | Crítica / investigar |
| Divergência Stripe      | Eventos locais de mismatch de checkout nos últimos 7 dias                                     | Crítica / investigar |
| Meta CAPI               | Evento em `FAILED`                                                                            | Crítica              |
| Meta CAPI parada        | `PENDING`/`RETRY` por 15 min                                                                  | Atenção              |
| HTTP                    | Pelo menos 20 requisições e taxa combinada 4xx/5xx acima de 5% em 5 min                       | Atenção              |

Os indicadores de IA agregam tokens, latência média e custo estimado em 30 dias. Os indicadores HTTP usam buckets em memória de cinco minutos e são reiniciados quando o processo reinicia. Uptime e memória refletem apenas o processo atual.

## Runbook: alerta crítico

1. Abrir o painel local e registrar `key`, severidade, horário e `correlationId`.
2. Consultar logs estruturados pelo `correlationId`; não copiar payloads, segredos ou dados pessoais para tickets externos.
3. Verificar liveness e readiness antes de atribuir a causa ao banco ou ao worker.
4. Inspecionar a fila e o registro administrativo correspondente. Não apagar eventos, alterar status manualmente nem reenviar mensagens para silenciar o alerta.
5. Corrigir a causa raiz e confirmar que a contagem retorna a zero. O monitor registra `RESOLVED` automaticamente.
6. Reconhecer o alerta somente depois de assumir a investigação. Reconhecimento não substitui correção.

## Runbook: reprocessamento

- WhatsApp inbound: reprocessar somente jobs `DEAD` pela ação administrativa existente, depois de validar idempotência, estado da conversa e causa da falha. O replay pode gerar nova execução da IA; revisar o histórico antes de autorizar.
- WhatsApp Outbox: não recriar mensagens nem alterar o `providerMessageId`. Se a Meta já aceitou a mensagem, preservar a reconciliação pelo ID do provedor para evitar duplicidade.
- Stripe: a reconciliação local é somente leitura e não consulta Stripe. Para evento `DEAD`, validar o estado real no Stripe e a correspondência do pedido antes de qualquer replay aprovado; não executar SQL corretivo manual.
- Meta CAPI: conferir `eventId`/deduplicação e estado do pedido antes de reenfileirar. Não enviar eventos de triagem ou dados sensíveis.

## SLOs propostos e limites de medição

- Disponibilidade mensal alvo: 99,5%, a ser medida por monitor externo independente. Os endpoints locais atuais não comprovam disponibilidade pública.
- Taxa de erro HTTP alvo: abaixo de 1% em janela móvel de cinco minutos; o alerta preventivo atual dispara acima de 5% com pelo menos 20 requisições.
- Latência: a API expõe média e máximo na janela móvel; p95/p99 ainda não são calculados. Definir metas p95 após coletar baseline representativo.
- Filas: pendências e leases são monitoradas pelos limiares acima; revisar limiares após homologação de volume real.

## Retenção, backup e restore

- Retenção de logs, auditoria e eventos ainda depende de aprovação formal de privacidade/LGPD e definição de finalidade; não executar purge automático antes dessa aprovação.
- Backup periódico automatizado, RPO/RTO e retenção ainda não estão implementados por este macrobloco.
- Testes de restore devem ocorrer em banco isolado, validando catálogo, integridade e aplicação; nunca restaurar sobre o banco principal como teste.
- Antes de migrations ou release: backup verificável, plano de rollback, janela operacional e aprovação do responsável.

## Canal de alertas

Nesta etapa, o canal operacional autorizado é o painel administrativo local e o ledger `AuditLog`. Nenhum webhook, e-mail ou WhatsApp externo é configurado ou enviado automaticamente. Um canal fora de banda exige destino aprovado, credencial própria, política de retries e proteção contra SSRF antes de ser habilitado.

## Topologia suportada

O monitor periódico atual usa guarda de concorrência em memória por processo. Até implementar lock distribuído/leader election, operar com apenas uma réplica ativa da API. Não habilitar múltiplas réplicas para o scheduler de alertas sem essa evolução.
