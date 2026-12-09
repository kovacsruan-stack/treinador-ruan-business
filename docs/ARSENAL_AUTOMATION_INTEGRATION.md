# Arsenal IA — integração seletiva ao Treinador Ruan Business

**Atualizado em:** 29/11/2026  
**Escopo:** adaptação local de funcionalidades dos workflows do pacote Arsenal IA.  
**Decisão arquitetural:** não importar os workflows brutos nem criar uma segunda fonte de verdade.

## Princípios de integração

- NestJS + PostgreSQL/Prisma permanecem como autoridade de negócio, CRM, pagamentos, pedidos, consentimentos, conversas, acesso e auditoria.
- Stripe é a única fonte oficial para estado de pagamento. Comprovantes, OCR, texto do cliente ou inferência da IA nunca confirmam pagamento.
- Evolution API é o transporte WhatsApp já integrado; a Outbox existente controla idempotência, janela de atendimento, estado da conversa, consentimento e entrega.
- n8n pode orquestrar tarefas periféricas chamando endpoints internos autenticados. Não deve acessar diretamente o banco de negócio, Evolution ou Stripe para executar regras que pertencem ao backend.
- Nenhuma automação proativa é ativada por esta adaptação. Workers e checkout permanecem desabilitados até homologação explícita.
- Dados de saúde/lesão não são usados para marketing, segmentação ou contexto de provedores de IA.

## Inventário e decisão dos workflows

| Workflow Arsenal | Funcionalidade | Decisão |
|---|---|---|
| #1 Atendente IA | Atendimento WhatsApp | Já adaptado à arquitetura própria. Evoluir prompt, conhecimento, ferramentas e avaliação. |
| #2 Agenda | Agendamento e lembretes | Futuro opcional, inicialmente apenas para Consultoria Premium. Exige regras de disponibilidade, fuso, conflitos, cancelamento e lembretes. |
| #3 Follow-up de orçamento | Retorno a interessados | Adaptado parcialmente ao LeadFollowUp existente. Checkout expirado cria tarefa interna de revisão humana. |
| #4 Qualificação | Perfil e intenção do lead | Já implementado por CommercialQualificationService e CRM. Melhorar interpretação sem transferir regras comerciais ao LLM. |
| #5 Catálogo/pedidos | Consulta de produtos e pedidos | Reutilizar Catalog, Checkout, Stripe e Admin existentes. |
| #6 Reativação | Recuperação de clientes inativos | Pendente. Não inferir inatividade sem dado confiável e consentido de atividade; MFIT não possui sincronização presumida. |
| #7 Cobrança amigável | Lembretes de pagamento | Não duplicar Stripe Billing/dunning. Usar eventos oficiais de fatura/assinatura e fluxo humano quando necessário. |
| #8 Pós-venda/avaliação | Satisfação e experiência | Pendente. Especificar check-ins, consentimento, retenção, histórico e atendimento humano antes de envio. |
| #9 Indicação | Referral e recompensa | Futuro. Depende de atribuição, código rastreável, compra confirmada e regra explícita de benefício. |
| #10 Chat do site | Chat incorporado | Baixa prioridade; WhatsApp continua CTA primário. Se adotado, reutilizar a API e a mesma memória/orquestração. |
| #11 Instagram IA | Directs e comentários | Futuro de alto potencial. Usar APIs oficiais Meta, permissões, templates/janelas e registro da origem do lead. |
| #14 Respostas de avaliações | Reputação | Baixa prioridade e auxiliar de marketing. |
| #17 Landing page | Gerador de páginas | Não duplicar; landing page já possui fluxo de desenvolvimento separado. |
| #18 Leitor de comprovantes | OCR financeiro | Rejeitado como confirmação de pagamento. Pode, no máximo, extrair dados para revisão manual, sem alterar pedido ou acesso. |
| #19 Relatório semanal | Indicadores comerciais | Adaptado como endpoint administrativo somente leitura GET /api/v1/admin/reports/weekly?days=7, com janela de 1 a 90 dias. Ainda não é envio agendado nem tela de dashboard. |
| #29 Kit Academia | Reativação/retenção | Unificar conceitualmente com #6 e #8; não criar motor separado. |
| #31 Aniversariantes | Mensagens de aniversário | Baixa prioridade, depende de dado opcional, finalidade, consentimento e política de frequência. |
| #32 Recuperação de vendas | Checkout abandonado | Adaptado parcialmente: expiração Stripe associada a lead cria tarefa interna idempotente; pagamento confirmado cancela follow-ups pendentes do lead. Não envia mensagem automaticamente. |

## Implementação local — 29/11/2026

### Recuperação de checkout e lead

- LeadFollowUpService.scheduleCheckoutRecovery cria tarefa interna para o lead associado a um checkout Stripe expirado.
- O agendamento exige lead existente, canal de contato explicitamente escolhido e estado não terminal (CONVERTED/LOST são rejeitados).
- Chave idempotente: checkout:<orderId>:lead-recovery.
- O agendamento usa janela inicial de 30 minutos e respeita a regra de no máximo uma tarefa pendente por lead; caso já exista uma, ela é reutilizada.
- A tarefa identifica pedido e motivo e exige revisão humana. Não é Outbox, não é envio e não representa autorização de marketing.
- Quando o Stripe confirma pagamento e converte o lead, as tarefas pendentes desse lead são canceladas na transação de processamento do webhook.
- Alteração integrada ao StripeWebhookService via LeadsModule; não foi criada tabela ou migration nova.

### Relatório semanal

- Endpoint: GET /api/v1/admin/reports/weekly?days=7.
- Janela aceita: 1–90 dias.
- Inclui leads por status, pedidos pagos por moeda, pedidos pendentes, sessões expiradas registradas, tarefas de recuperação, mensagens WhatsApp inbound/outbound e uso/custo estimado da IA.
- Receitas são agrupadas por moeda; valores de moedas diferentes não são somados.
- Resposta identificada como LOCAL_READ_ONLY; não consulta Stripe externo, não executa side effects e não expõe dados de contato.
- A implementação atual é uma API protegida pelo guard administrativo existente. Interface visual e envio semanal agendado ainda não foram implementados.

## Gates antes de automação externa

1. Homologar os fluxos com dados e provedores de teste.
2. Implementar templates aprovados para mensagens fora da janela de atendimento quando necessário.
3. Validar consentimento por finalidade/canal, opt-out, frequência, quiet hours, idempotência e auditoria.
4. Manter atendimento humano disponível e interromper campanhas após resposta, compra, revogação ou solicitação de parada.
5. Confirmar que os workers permanecem desligados por padrão; habilitar somente após autorização operacional específica.
6. Não enviar mensagens outbound reais durante testes locais.

## Próximas fases recomendadas

1. Completar pós-venda/check-ins #6/#8/#29 com histórico próprio, tarefas internas, métricas de resposta e regras de consentimento. Não depender de dados MFIT não disponibilizados por integração oficial.
2. Evoluir Ruan IA com base de conhecimento aprovada, recuperação contextual (RAG), conjunto de avaliação e scorecards de qualidade.
3. Construir interface administrativa para visualizar recuperação, retenção e relatório semanal.
4. Integrar Instagram #11 por APIs oficiais Meta após credenciais e permissões.
5. Implementar indicação #9 depois de validar conversão e definir benefício.
6. Avaliar agenda #2 para Consultoria Premium somente após definir disponibilidade, timezone, conflitos, reagendamento e cancelamento.

## Segurança do pacote de origem

O arquivo de origem contém artefatos de configuração e estado sensíveis, incluindo .env e dados internos do Home Assistant. Não versionar, compartilhar ou importar esses dados para o repositório. Rotacionar segredos reais caso tenham sido válidos fora do ambiente de origem.