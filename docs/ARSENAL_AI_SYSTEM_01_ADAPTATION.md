# Arsenal IA — Sistema 01: adaptação ao Treinador Ruan Business

**Status:** Evolution configurada e webhook habilitado; código aprovado em build, testes e lint. Workers de atendimento automático aguardam autorização.  
**Projeto:** Treinador Ruan Business — uso pessoal para vender pacotes de treinamento  
**Repositório:** `D:\GitHub\treinador-ruan-business`  
**Host:** `RUAN-NOTE`  
**Data:** 29/11/2026

## 1. Decisão de produto e arquitetura

O Treinador Ruan Business é uma ferramenta de uso próprio do treinador para captar, atender e converter clientes para seus produtos e serviços: Treino Essencial, Clube do Treinador Ruan e Consultoria Premium. Não é um produto SaaS para terceiros. Multi-tenancy, isolamento de empresas e administração de contas de outros treinadores estão fora do escopo atual.

O Sistema 01 do Arsenal IA será aproveitado como referência de experiência e automação, mas não será importado como workflow separado. O backend NestJS já implementa CRM, qualificação, memória persistente, agentes, regras de segurança, gateway de IA e Outbox. Criar uma segunda memória ou um segundo motor de atendimento duplicaria responsabilidades.

**Decisão atual:** Evolution API é o transporte WhatsApp principal, usando a instância existente `Atendente`. O NestJS continua como autoridade de negócio, orquestrador, CRM e motor de atendimento. PostgreSQL mantém o estado; n8n pode auxiliar em automações periféricas; Stripe continua responsável pelos pagamentos.

O JSON original dos 17 nós do pacote não foi disponibilizado nesta etapa. Não reconstruir nem presumir detalhes dos nós ausentes.

## 2. Estado da Evolution API

- Manager local: `http://localhost:8080/manager`.
- Container existente: `arsenal_evolution`.
- Versão observada: `2.3.8`.
- Instância existente: `Atendente`.
- Estado de conexão observado: `open`.
- A instância tem token próprio, diferente da chave global do Manager. O backend usa o token específico da instância.
- O webhook estava desativado inicialmente; agora está habilitado e confirmado por `GET /webhook/find/Atendente`.
- Configuração no `.env`: `WHATSAPP_PROVIDER=evolution`, URL local, nome da instância e segredos server-side. Nenhum segredo deve ser exibido em logs, documentação, HTML ou chat.
- O webhook de entrada do NestJS foi criado em `POST /api/v1/webhooks/evolution`; a autenticação usa o header `x-evolution-webhook-secret`, sem segredo na URL.
- O callback da instância aponta para `http://host.docker.internal:3000/api/v1/webhooks/evolution`, com header customizado `x-evolution-webhook-secret`; o segredo não fica exposto no endereço. Somente `MESSAGES_UPSERT` está habilitado, com `byEvents=false` e `base64=false`; o segredo segue em header customizado.
- O container Evolution alcança o endpoint NestJS; uma chamada de teste com segredo inválido recebeu 401, confirmando rota e autenticação sem persistir mensagem. Os workers inbound e Outbox permanecem desabilitados.

## 3. Arquitetura de destino

```mermaid
flowchart TD
    A[WhatsApp do cliente] --> B[Evolution API - Atendente]
    B --> C[Webhook autenticado do NestJS]
    C --> D[Conversation Orchestrator]
    D --> E[(PostgreSQL / Prisma)]
    D --> F{Política de conversa}
    F -->|Saúde, opt-out ou humano| G[Handoff / bloqueio persistido]
    F -->|Automação autorizada| H[WhatsApp Inbound Queue]
    H --> I[WhatsAppAiService]
    I --> J[Agent Router + ferramentas allowlist]
    J --> K[AiProviderGateway]
    K --> L[OpenAI / Gemini / Groq / OpenRouter]
    I --> M[WhatsApp Outbox]
    M --> N[Outbox Worker]
    N --> B
    I -. eventos mínimos .-> O[n8n opcional]
    O -. alertas e tarefas auxiliares .-> P[Operação interna]
    Q[Stripe] --> E
```

Fluxo obrigatório:

1. A Evolution recebe a mensagem do WhatsApp e envia o evento `messages.upsert` ao endpoint autenticado do NestJS.
2. O backend valida segredo do callback, instância, estrutura, limites, número, timestamp e ID da mensagem.
3. O orquestrador classifica a intenção e persiste a mensagem e o estado da conversa.
4. Opt-out, pedido humano e sinais de saúde/lesão são bloqueados antes da geração de IA.
5. Mensagens elegíveis entram na fila persistida do PostgreSQL.
6. O serviço de IA resolve o agente, monta contexto limitado e consulta apenas ferramentas autorizadas.
7. O gateway escolhe um provedor de IA elegível conforme disponibilidade, custo e política de compartilhamento.
8. A resposta passa pela Outbox com chave de idempotência.
9. A Outbox entrega pela Evolution, respeitando consentimento, estado da conversa e janela de atendimento definida para o canal.

## 4. Mapeamento do Sistema 01 para o projeto

| Componente de referência | Decisão | Implementação |
|---|---|---|
| Webhook POST | Adaptado à Evolution | `EvolutionWebhookController` e `EvolutionWebhookService` |
| Evolution API | Usar a instância existente | `Atendente`; não criar outra instância nem outro container |
| Gemini como único provedor | Substituir pelo gateway central | `AiProviderGateway`: OpenAI primário e provedores alternativos condicionados a aprovação |
| Buffer de mensagens | Não usar memória efêmera como fonte oficial | PostgreSQL; contexto do modelo limitado a 12 mensagens e 12.000 caracteres |
| Pausa via `staticData` | Não utilizar | Estado de automação e takeover persistidos na conversa |
| Prompt comercial fixo | Substituir pelo prompt da marca e agentes | `TreinadorRuanPromptBuilder` e `WhatsAppAgentRouter` |
| Respostas curtas | Aproveitar | Prompt orienta mensagens curtas e uma pergunta por vez |
| Separação de mensagens | Não importar implementação do pacote | Outbox continua responsável por idempotência e entrega; fragmentação pode ser uma evolução controlada |
| CRM e criação de pedidos | Manter no backend | Qualificação comercial e sincronização CRM existentes; preço, pedido, pagamento e acesso permanecem determinísticos |
| Agendamento | Não presumir que existe | Especificar entidade, disponibilidade, conflitos, fuso horário e cancelamento antes de oferecer essa função |
| Configuração da empresa | Configuração única do negócio | Ambiente local e configurações protegidas; sem contas multiempresa |
| n8n | Auxiliar opcional | Alertas, relatórios e integrações externas periféricas, sem duplicar atendimento |

## 5. Componentes existentes e novos componentes

### Entrada Evolution

- `src/modules/whatsapp-access/presentation/evolution-webhook.controller.ts`
- `src/modules/whatsapp-access/application/evolution-webhook.service.ts`

O endpoint recebe eventos da instância `Atendente`, compara o segredo em tempo constante e aceita apenas mensagens inbound da instância configurada. Mensagens enviadas pelo próprio negócio, grupos, tipos não suportados, payloads excessivos e dados inválidos são ignorados ou rejeitados. Eventos duplicados são reconciliados com a fila existente.

### Transporte de saída

- `src/modules/whatsapp-access/application/whatsapp-outbox.service.ts`

A Outbox mantém a autoridade de envio. O transporte é selecionado por `WHATSAPP_PROVIDER`; para este ambiente, `evolution` direciona textos a `/message/sendText/{instance}` e documentos a `/message/sendMedia/{instance}`. A chave da Evolution é enviada somente no header `apikey`, nunca em URL ou corpo de log.

### Orquestração e classificação

- `conversation-orchestrator.service.ts`
- `domain/conversation-policy.ts`
- `domain/health-signal.policy.ts`

Opt-out, solicitação humana, saúde/lesão, cobrança/acesso, suporte de treino e mensagens gerais continuam classificados pelo backend. A decisão de segurança nunca depende apenas do prompt do modelo.

### Fila e memória persistente

- `whatsapp-inbound-queue.service.ts`
- Modelos Prisma `WhatsAppConversation`, `WhatsAppConversationMessage` e `WhatsAppInboundJob`.

Jobs persistidos, idempotência, claim/lease, retentativas e estado terminal continuam sob responsabilidade do serviço atual. O histórico persistente substitui o buffer efêmero do workflow de referência.

### IA, agentes e ferramentas

- `whatsapp-ai.service.ts`
- `ai-provider.gateway.ts`
- `whatsapp-agent-router.service.ts`
- `whatsapp-agent-tool-executor.service.ts`
- `treinador-ruan-prompt.builder.ts`

O executor utiliza allowlist. Ferramentas observadas são de leitura: conhecimento publicado, resumo de pedidos e status de acesso. A IA não recebe poder genérico para alterar pagamento, criar pedido, conceder acesso ou modificar protocolos.

## 6. Regras obrigatórias de segurança

1. **Saúde e lesão:** sinais de dor, lesão, doença, limitação ou sintomas devem ser bloqueados pelo backend antes de qualquer chamada ao provedor de IA e encaminhados para revisão humana.
2. **Opt-out:** registrar revogação e impedir respostas automáticas, follow-up e marketing posterior não autorizado.
3. **Handoff:** enquanto a conversa estiver sob atendimento humano, a IA não responde nem concorre com o atendente.
4. **Dados mínimos:** não incluir telefone, e-mail, dados de pagamento, tokens de acesso ou identificadores desnecessários no prompt do modelo.
5. **Provedores alternativos:** Gemini, Groq e OpenRouter só podem receber dados após avaliação e aprovação de compartilhamento. Plano gratuito não significa privacidade equivalente, disponibilidade garantida ou SLA.
6. **Ferramentas:** validar autorização e estado no backend. Nunca aceitar nomes de ferramentas ou permissões enviados livremente pelo modelo.
7. **Outbox:** toda resposta passa pela Outbox. Não enviar WhatsApp diretamente pelo n8n nem pelo gateway de IA.
8. **Segredos:** Evolution API key e segredo de webhook somente no `.env` local / mecanismo seguro. Nunca em prompt, HTML, logs, documentação, Git ou chat.
9. **n8n:** receber apenas eventos mínimos e não sensíveis; chamadas de retorno devem usar autenticação e autorização do NestJS.
10. **Auditoria:** registrar ator, entidade, resultado e correlação sem armazenar conteúdo sensível desnecessário.

## 7. Papel do n8n

O projeto já possui adaptador `N8N:n8n` no registro de integrações. O n8n pode executar:

- alertas operacionais e notificações de falha;
- relatórios e métricas internas;
- tarefas administrativas sem decisão financeira ou clínica;
- integrações periféricas com payload versionado e mínimo;
- follow-up somente quando o backend confirmar consentimento, opt-out, janela/template permitido, frequência e idempotência.

Não utilizar n8n para receber em paralelo o webhook público do WhatsApp, manter outra memória, decidir risco de saúde, determinar preço, protocolo, link MFIT, conceder acesso ou enviar WhatsApp fora da Outbox.

## 8. Homologação e critérios de aceite

### P0 — Entrada e segurança

- [x] Serviço de entrada Evolution integrado ao orquestrador existente.
- [x] Instância `Atendente` identificada e conectada.
- [x] Credencial específica da instância configurada server-side.
- [x] Segredo de webhook exclusivo gerado e armazenado no `.env`.
- [x] Testes unitários do webhook: segredo incorreto, mensagem inbound, mensagem própria, grupo, evento não suportado, handoff e duplicidade.
- [x] Configurar e conferir o callback da Evolution após reiniciar a API com o novo build.
- [x] Validar a conectividade do container ao callback com segredo inválido (401 esperado; nenhum dado persistido).
- [ ] Validar mensagem inbound real somente com autorização e número controlado.

### P0 — Saída controlada

- [x] Transporte Evolution adicionado à Outbox existente.
- [x] Teste de envio simulado pela rota Evolution, sem chamada externa real.
- [x] Reiniciar a API para carregar a nova implementação e confirmar a rota protegida.
- [ ] Homologar entrega real para número controlado após autorização explícita.
- [x] Conferir filas antes de habilitar workers: não havia jobs inbound nem mensagens Outbox pendentes.

### P1 — Vendas e automações

- Manter qualificação comercial e CRM como operações determinísticas.
- Ampliar ferramentas com DTOs, autorização e testes; começar por leitura.
- Definir follow-up separado, com consentimento, opt-out, frequência e auditoria.
- Especificar agendamento antes de oferecê-lo ao agente.
- Usar n8n somente para automações auxiliares.

## 9. Resultado e limites desta etapa

- Não importar nem ativar os 17 nós do workflow original.
- Usar a instância Evolution `Atendente` já existente, sem recriar container ou parear outro QR Code.
- NestJS permanece a única autoridade de negócio, CRM, memória e envio.
- Este produto é de uso pessoal; arquitetura SaaS/multi-tenant está fora de escopo.
- A integração de código está implantada no processo local, o webhook Evolution está habilitado e a instância permanece conectada. Os workers continuam desativados: mensagens recebidas são persistidas/enfileiradas, mas a Ruan IA ainda não gera nem envia respostas automáticas.
- Nenhuma mensagem real foi enviada, nenhuma cobrança foi criada, não houve migration, deploy, commit ou push.
- O repositório já possuía alterações locais não commitadas antes desta etapa; preservar integralmente.
