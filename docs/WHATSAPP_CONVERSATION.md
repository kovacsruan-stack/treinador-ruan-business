# Atendimento conversacional — Treinador Ruan

## Objetivo

Manter uma conversa natural, acolhedora e profissional com a voz comercial do Treinador Ruan, usando primeira pessoa quando apropriado. Não mencionar espontaneamente IA, bot, robô, ChatGPT ou automação em mensagens rotineiras. Não afirmar ser o próprio Ruan ou uma pessoa humana. Se perguntado diretamente sobre a natureza do atendimento, ou quando houver obrigação legal/regulatória, responder com transparência e brevidade. Quando for necessária atuação real do treinador, encaminhar sem afirmar que a ação já foi realizada.

## Arquitetura implementada

- ConversationOrchestratorService: valida a entrada, localiza/cria contato CRM pelo telefone E.164, classifica intenção e decide automação, pausa ou handoff.
- PrismaConversationRepository: persiste conversas e mensagens, aplica idempotência pelo ID do provedor, registra opt-out e audita takeover/retomada.
- conversation-policy: classifica opt-out, pedido humano, saúde/lesão, cobrança/acesso, suporte de treino e assuntos gerais.
- TreinadorRuanPromptBuilder: gera instruções de voz da marca e injeta somente contexto comercial explicitamente verificado pelo backend.
- WhatsAppAccessService: mantém a política já existente de acesso e recuperação.

## Estados

| Estado        | Significado                                     |
| ------------- | ----------------------------------------------- |
| BOT_ACTIVE    | Automação pode responder se a política permitir |
| HUMAN_PENDING | A conversa aguarda atendimento humano           |
| HUMAN_ACTIVE  | Um atendente assumiu; automação bloqueada       |
| BOT_PAUSED    | Automação pausada, inclusive após opt-out       |
| CLOSED        | Conversa encerrada                              |

A retomada do bot é uma ação explícita da equipe. Mensagens relacionadas a dor, lesão, sintomas ou solicitação humana são encaminhadas; a automação não diagnostica nem altera prescrição.

## Entrada e idempotência

O núcleo recebe telefone E.164, ID único da mensagem do provedor, corpo e data opcional. Mensagens repetidas com o mesmo ID não são processadas novamente. Um contato desconhecido é registrado apenas como contato CRM pelo telefone; isso não cria login, não concede produto e não presume consentimento de marketing.

## Limites ainda pendentes

- O endpoint Meta Cloud API já valida o challenge GET e a assinatura POST X-Hub-Signature-256 por HMAC antes de chamar o orquestrador. Configure META_WHATSAPP_VERIFY_TOKEN e META_APP_SECRET. A deduplicação do ID da mensagem protege reenvios; monitoramento e rate limiting ainda precisam ser configurados na borda.
- Não existe ainda outbox transacional nem worker de envio/retry.
- Não existe ainda provedor de IA conectado. O prompt builder é independente do fornecedor.
- A janela de atendimento de 24 horas e o opt-out sÃ£o validados pelo adaptador; templates aprovados e homologação externa permanecem pendentes.
- O painel de atendimento humano e autenticação de equipe ainda precisam ser implementados.

## Segurança operacional

Não exponha funções internas de takeover ou retomada em rotas públicas sem autenticação de equipe. A chave administrativa do catálogo não deve ser reutilizada para o atendimento. Não registre tokens, credenciais ou dados de cartão em mensagens, logs ou metadados.

## Configuração do webhook Meta

- URL: `GET/POST /api/v1/webhooks/whatsapp/meta`.
- Configure `META_WHATSAPP_VERIFY_TOKEN` (mínimo 24 caracteres) no cadastro do webhook da Meta.
- Configure `META_APP_SECRET` com o App Secret da aplicação Meta; o POST valida HMAC SHA-256 sobre o corpo bruto recebido.
- O servidor NestJS está configurado com `rawBody: true`; não remova essa opção.
- Mensagens inbound de texto são encaminhadas ao orquestrador; callbacks de status de saída são persistidos na inbox `webhook_events` e reconciliados com o histórico local.
- Mensagens de mídia continuam fora do escopo atual.
- Não configure o webhook público antes de preencher os segredos, publicar via HTTPS e habilitar rate limiting/monitoramento no proxy.
- O envio de mensagens está implementado pela outbox; a homologação real com credenciais Meta permanece pendente.

## Retenção e privacidade

As mensagens são persistidas para manter contexto e auditoria. Antes da produção, definir prazo de retenção, rotina de anonimização/exclusão e política de acesso aos registros. Não armazenar conteúdo clínico além do estritamente necessário; casos sensíveis devem ser encaminhados para atendimento humano.

## Outbox e envio Meta

- `WhatsAppOutboxService.enqueue` grava mensagens com chave de idempotência e valida estado da conversa, opt-out e janela de atendimento de 24 horas.
- `processBatch` reivindica mensagens pendentes com atualização condicional para evitar que dois workers processem o mesmo item, envia texto pela Graph API e registra o ID do provedor.
- Falhas são reagendadas com backoff exponencial e limite de cinco tentativas; após isso ficam em DEAD para análise operacional.
- Endpoint interno de processamento: `POST /api/v1/internal/whatsapp/outbox/process`, protegido por `INTERNAL_API_KEY`. Um agendador externo deve chamá-lo periodicamente.
- A recuperação de mensagens PROCESSING abandonadas, callbacks de status e retry são implementados. Antes de produção, faltam rate limiting, métricas, alertas e templates aprovados. O envio de texto livre só é aceito dentro da janela de 24 horas.
- O outbox ainda não está ligado a um gerador de respostas de IA; por isso, a recepção não responde automaticamente até a integração do motor conversacional.

## Atualiza��o t�cnica � 23/11/2026

- A migration 20261123200000_whatsapp_outbox foi aplicada no banco local.
- A outbox agora compara tamb�m o destinat�rio E.164 ao validar a reutiliza��o de uma chave idempotente.
- Conversa pausada, opt-out e janela expirada s�o falhas permanentes (FAILED), sem retry autom�tico.
- Respostas HTTP 4xx da Meta, exceto 429, s�o classificadas como permanentes; 429, 5xx e falhas de rede seguem retry limitado.
- Falhas transit�rias atingindo o limite de tentativas v�o para DEAD.
- O envio ainda exige homologa��o com credenciais Meta, callbacks de status, worker/agendador, rate limiting e observabilidade.

## Atualização técnica — 24/11/2026

- Webhook Meta valida HMAC SHA-256 sobre o corpo bruto, limita o tamanho do payload e rejeita lote excessivo antes de processar mensagens.
- IDs de mensagem são normalizados e validados antes de criar contato no CRM; timestamps inválidos não geram efeitos colaterais.
- Timestamps de inbound, última mensagem e opt-out são monotônicos: evento atrasado não reduz a janela de atendimento nem desfaz um opt-out mais recente.
- Takeover humano e retomada da automação persistem mudança de estado e audit log em uma única transação.
- Outbox possui testes para envio bem-sucedido, 429/retry, falha de rede, dead-letter, conversa inelegível, credenciais inválidas, lease abandonado, concorrência e tamanho de lote não finito.
- O envio continua dependendo de worker/agendador externo. Não assumir execução contínua apenas porque o endpoint de processamento existe.
- A semântica de entrega externa é at-least-once: monitorar duplicidade após falha de persistência posterior à aceitação do provedor.

## Callbacks de entrega Meta — 24/11/2026

- O webhook autenticado agora processa também `value.statuses` para estados `sent`, `delivered`, `read` e `failed`.
- A atualização local é vinculada ao `providerMessageId` e aceita somente mensagens de saída; IDs desconhecidos e payloads inválidos são ignorados.
- O estado não retrocede: `READ` e `FAILED` são terminais; `DELIVERED` não volta para `SENT`; callbacks anteriores ao último timestamp registrado são descartados.
- O merge preserva metadados existentes da mensagem, incluindo o vínculo com a outbox.
- O webhook limita a soma de mensagens inbound e callbacks de status a 100 itens por payload.
- Homologação real dos callbacks, alertas de falha e observabilidade continuam pendentes até configurar WABA, número e endpoint HTTPS na Meta.

## Worker externo Windows — 24/11/2026

- Script preparado em `scripts/process-whatsapp-outbox.ps1`; chama o endpoint interno a cada execução e retorna apenas contadores de processamento.
- Variáveis do processo/agendador: `INTERNAL_API_KEY` (mínimo 32 caracteres) e, opcionalmente, `WHATSAPP_OUTBOX_API_URL`.
- Sem URL customizada, usa somente o loopback local `http://127.0.0.1:3000/api/v1/internal/whatsapp/outbox/process`. URLs remotas são aceitas apenas com HTTPS.
- Agendar no Windows Task Scheduler a cada 1 minuto, executando com uma conta de serviço dedicada e sem colocar a chave nos argumentos da tarefa.
- A tarefa ainda não foi criada nem ativada: depende de ambiente de homologação, API acessível e credenciais Meta de teste.
- O script não inicia a API; o serviço NestJS precisa estar em execução separadamente.

## Concorrência de callbacks de status — 24/11/2026

- Atualizações de status usam compare-and-swap com estado e metadados atuais; em caso de concorrência, o serviço relê e tenta novamente até três vezes.
- Quando o callback chega imediatamente após o envio, antes de a transação local persistir o `wamid`, são feitas até três consultas com espera curta (50 ms) para cobrir a janela normal de commit.
- A inbox durável usa `webhook_events` com `provider=meta_whatsapp`, `eventType=message.status` e chave idempotente SHA-256 derivada de `wamid`, status e timestamp. `createMany(skipDuplicates)` absorve reentregas do provedor sem duplicar o evento.
- Eventos sem mensagem outbound correspondente permanecem com `processedAt=null`; não são descartados. O worker da outbox chama `processPending` antes do lote e após persistir o `wamid`, cobrindo a corrida entre callback e commit.
- Eventos só são marcados como processados depois que a mensagem outbound correspondente existe. Eventos já processados não entram novamente na consulta pendente.
- A reconciliação depende da execução periódica do worker externo; a tarefa do Windows ainda não foi ativada. Não há migration nova: a tabela existente foi reutilizada sem alterar o fluxo Stripe.

## Estado técnico consolidado — 27/11/2026

Esta seção atualiza e substitui as pendências históricas acima quando houver divergência:

- Outbox transacional, envio Meta, retry/backoff, dead-letter, validação de opt-in/opt-out e revalidação imediatamente antes do envio estão implementados. A homologação real com Meta e o agendador/worker de produção continuam pendentes.
- Motor de IA, roteamento de agentes, execução controlada de ferramentas, qualificação comercial determinística e sincronização CRM estão implementados. A disponibilidade de IA não bloqueia a persistência da qualificação comercial.
- Mensagens com intenção `HEALTH_OR_INJURY` não são enfileiradas para IA. O conteúdo histórico com sinal de saúde/lesão também é removido do contexto mesmo quando a intenção original foi classificada de outra forma. Sinais não classificados na mensagem atual são tratados deterministicamente pelo backend e encaminhados para revisão humana, sem chamada ao provedor de IA.
- Após a retomada humana explícita, o contexto comercial enviado à IA passa por allowlist de campos e valores enum; marcadores de revisão de saúde e quaisquer campos livres/desconhecidos são omitidos. Assim, a qualificação comercial pode continuar sem reutilizar texto ou metadados clínicos no prompt.
- A janela Meta é válida somente com timestamp presente, não futuro e com até 24 horas. Timestamps futuros acima da tolerância de cinco minutos são rejeitados também nos callbacks de entrega.
- Workers inbound, outbound e callbacks possuem prevenção de ciclos sobrepostos e encerramento gracioso. O worker inbound agora drena os ciclos ativos antes do fechamento do banco.
- Erros de fila são sanitizados antes de persistência, removendo credenciais, tokens Bearer, e-mails e telefones.
- Os workers de envio permanecem desabilitados por padrão até configuração e homologação explícitas. Não iniciar envio real em testes locais.
