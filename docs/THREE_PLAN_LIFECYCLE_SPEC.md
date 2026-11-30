# Especificação de produto e ciclo de vida — três planos

**Status:** proposta técnica para evolução pós-MVP  
**Data:** 26/11/2026  
**Produto:** Treinador Ruan Business  
**Canal principal:** WhatsApp com Ruan IA  
**Autoridade de negócio:** backend; decisões profissionais individuais: Treinador Ruan

> Este documento consolida melhorias propostas. Não altera preços, benefícios contratados, políticas, status de produtos, protocolos, permissões ou configuração de cobrança. A primeira liberação comercial continua limitada ao Treino Essencial, conforme `RELEASE_GATE.md` e `COMMERCIAL_EXECUTION_PLAN.md`.

## 1. Objetivo e princípios

Construir uma jornada comercial e de relacionamento contínua, com uma única Ruan IA e capacidades especializadas por contexto. A IA conversa, explica, coleta informações e solicita ações; serviços de aplicação validam permissões e executam operações. O backend permanece fonte de verdade para catálogo, preços, pagamentos, assinaturas, acesso, entrega, consentimento e estado do cliente.

Princípios obrigatórios:

1. WhatsApp é o canal central de relacionamento, não um CRM substituto.
2. Uma única identidade de agente, com roteamento interno por intenção e contexto; não criar bots independentes com históricos divergentes.
3. Nenhuma oferta em `DRAFT`, bloqueada ou operacionalmente indisponível pode ser recomendada como comprável.
4. A IA não inventa preço, desconto, vaga, resultado, link MFIT, protocolo, benefício ou política.
5. Nenhuma entrega sem pagamento confirmado por webhook validado e permissão concedida pelo backend.
6. Toda ação externa deve ser idempotente, auditável e recuperável por outbox/retry.
7. Informações de saúde, dor, lesão ou limitação não entram em analytics de marketing nem em prompts de provedores externos.
8. Marketing proativo exige consentimento válido, respeito à janela e às políticas do WhatsApp, frequência controlada e opt-out imediato.
9. Recomendações e upgrades devem ser úteis e contextuais; nunca pressionar, culpabilizar ou forçar uma escada de produtos.
10. Conteúdo e processos só podem ser anunciados quando publicados e realmente disponíveis.

## 2. Catálogo comercial vigente

| Plano                | Condição vigente no Brasil | Entrega central                                                                                                                                                        | Limites principais                                                                                 |
| -------------------- | -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Treino Essencial     | R$ 27,90, pagamento único  | Triagem curta e seleção determinística de um protocolo existente, validado e elegível; entrega via MFIT                                                                | Sem prescrição individual, ajustes personalizados ou acompanhamento contínuo                       |
| Clube Treinador Ruan | R$ 39,90/mês               | Biblioteca, conteúdo educativo semanal, atividade temática mensal e atualização mensal da biblioteca                                                                   | Sem avaliação individual, treino exclusivo, ajustes de prescrição ou suporte individual ilimitado  |
| Consultoria Premium  | R$ 197,00/mês              | Avaliação individual, planejamento/prescrição, MFIT, check-in semanal, até um ajuste programado mensal, reavaliação a cada 8 semanas e suporte individual conforme SLA | Sem atendimento 24/7, resposta imediata, prescrição nutricional, diagnóstico ou tratamento clínico |

Referências de Portugal: Essencial € 7,90 e Clube € 14,90/mês. Preço Premium em Portugal permanece pendente. Não converter automaticamente valores brasileiros.

### Disponibilidade comercial

- **Fase de lançamento atual:** somente Treino Essencial, depois de todos os gates de produto, protocolo, pagamento, segurança, jurídico e operação.
- **Clube:** não abrir cobrança antes de biblioteca inicial, calendário editorial, conteúdo do primeiro ciclo, cancelamento e suporte estarem prontos.
- **Premium:** não abrir vagas antes de processo de avaliação, capacidade semanal, prescrição, check-ins, ajustes, reavaliação e SLA estarem operacionais.
- O status dos produtos no banco e o gate de release prevalecem sobre qualquer texto deste documento.

## 3. Experiência e entregáveis por plano

### 3.1 Treino Essencial — produto de entrada

**Promessa permitida:** receber uma opção de treino existente, selecionada conforme as respostas e os protocolos elegíveis disponíveis.

**Fluxo contratado:**

1. Lead conhece a oferta na landing page e inicia conversa no WhatsApp.
2. Ruan IA explica escopo, preço e limites usando catálogo publicado.
3. Cliente segue para checkout oficial; não envia dados de cartão pelo WhatsApp.
4. Backend cria pedido e associa sessão/lead com identificador seguro.
5. Webhook Stripe assinado confirma pagamento; processamento idempotente atualiza pedido.
6. Ruan IA inicia triagem pós-compra, uma pergunta por vez: objetivo, local, experiência e disponibilidade semanal. Divisão preferida é opcional quando aplicável.
7. Matcher determinístico considera apenas protocolos associados ao produto e versões publicadas, aprovadas, atuais e com URL MFIT HTTPS permitida.
8. Se houver exatamente uma opção elegível e compatível, backend registra a atribuição e agenda entrega; IA comunica apenas o resultado confirmado.
9. Se não houver opção única, respostas forem inconsistentes ou houver restrição relevante, estado permanece pendente e ocorre handoff humano. Não entregar link arbitrário.
10. Cliente recebe orientação inicial de acesso/uso, baseada em conteúdo publicado.

**Pós-entrega:** suporte reativo para acesso e dúvidas de utilização conforme política vigente. A oferta não inclui acompanhamento contínuo. Uma pesquisa de satisfação ou convite para conhecer outro plano pode ser testada futuramente, desde que aprovada, consentida quando aplicável e sem criar expectativa de coaching incluído.

**Não fazer:** criar protocolo exclusivo, editar MFIT, inferir dias/semana a partir de ABC/ABCD/ABCDE, prometer correção individual ou iniciar sequência automática de acompanhamento como se fizesse parte do Essencial.

### 3.2 Clube Treinador Ruan — continuidade por conteúdo

**Promessa permitida:** acesso recorrente à biblioteca e aos conteúdos efetivamente incluídos enquanto a assinatura estiver ativa.

**Operação mínima antes da venda:**

- Biblioteca inicial organizada por objetivo, nível e contexto de uso, usando apenas materiais revisados/publicados.
- Calendário editorial mensal com quatro conteúdos educativos/técnicos como meta operacional.
- Uma atividade/desafio temático por mês, sem prometer premiação ou resultado físico.
- Pelo menos uma publicação ou atualização da biblioteca por mês.
- Política de acesso após cancelamento, inadimplência, reembolso e fim do período pago documentada.
- Canal de suporte e política de resposta definidos. Comunidade exclusiva somente se implementada.

**Organização editorial proposta:**

- Semana 1: organização, consistência e adaptação.
- Semana 2: técnica e execução segura.
- Semana 3: recuperação, descanso e hábitos.
- Semana 4: progressão, revisão e planejamento do próximo ciclo.

Os temas são uma sugestão editorial, não obrigação comercial fixa. Cada conteúdo deve ter objetivo, público, fonte, revisão, data de publicação, versão e estado. Conteúdo com recomendação individual ou tema clínico deve ser revisado e encaminhado adequadamente.

**Jornada do assinante:**

1. Pagamento recorrente confirmado pelo provedor e assinatura sincronizada.
2. Backend concede acesso à biblioteca correspondente ao plano ativo.
3. WhatsApp envia boas-vindas e instrução para encontrar o material publicado.
4. Conteúdos são comunicados conforme calendário, consentimento e políticas do canal.
5. IA responde dúvidas gerais com base em conteúdo publicado; questões individuais de prescrição são explicadas como fora do escopo e podem justificar recomendação de Premium.
6. Renovação, falha de cobrança, cancelamento e fim de acesso são tratados por estados confirmados do provedor.

**Upgrade contextual para Premium:** sugerir apenas quando o cliente expressar necessidade de avaliação, planejamento individual, ajuste de treino ou acompanhamento. Explicar a diferença de escopo e preço vigente; não dizer que o Clube é insuficiente nem pressionar.

### 3.3 Consultoria Premium — serviço individual

**Promessa permitida:** acompanhamento individual realizado pelo Treinador Ruan dentro da capacidade e dos limites contratados.

**Processo operacional obrigatório:**

1. Confirmar assinatura ativa e vaga/capacidade disponível antes de aceitar novo cliente.
2. Coletar avaliação inicial: objetivos, histórico de treino, rotina, equipamentos e limitações relevantes. Dados sensíveis devem ser minimizados e protegidos.
3. Sinalizar para o treinador qualquer dor, lesão, condição clínica, gestação, sintoma ou restrição; IA não avalia clinicamente nem prescreve nesses casos.
4. Treinador revisa e realiza decisões profissionais; IA pode organizar dados e preparar rascunhos, mas não aprova prescrição individual.
5. Treino é organizado e entregue pelo MFIT, com confirmação de link/acesso pelo backend.
6. Check-in semanal registra adesão relatada, dificuldades, percepção de progresso e necessidade de contato humano.
7. Até um ajuste programado por mês; correções necessárias identificadas no acompanhamento seguem avaliação do treinador.
8. Reavaliação estruturada a cada oito semanas.
9. Suporte individual no WhatsApp de segunda a sexta, prazo de resposta de até dois dias úteis.
10. Cancelamento e fim da assinatura encerram novos serviços conforme contrato/política; histórico e registros seguem política de retenção.

**Relatório de progresso — melhoria proposta:** resumo mensal para revisão do treinador contendo frequência relatada, consistência, desafios, percepção de evolução e próximos objetivos. Não inferir dados fisiológicos nem produzir diagnóstico. O relatório só pode ser enviado após validação profissional.

**Capacidade:** controlar vagas com limite operacional configurado pelo responsável. Nunca criar urgência ou escassez artificial. A disponibilidade exibida deve vir de fonte administrativa confiável.

## 4. Jornada única do cliente e estados

A jornada deve ser modelada como estado de negócio no backend, não inferida exclusivamente pelo modelo de linguagem.

Estados conceituais sugeridos:

- `LEAD_NEW`
- `LEAD_QUALIFIED`
- `CHECKOUT_CREATED`
- `PAYMENT_PENDING`
- `PAYMENT_CONFIRMED`
- `PAYMENT_FAILED`
- `REFUND_PENDING`
- `REFUNDED`
- `ONBOARDING_PENDING`
- `TRIAGE_IN_PROGRESS`
- `AWAITING_HUMAN_REVIEW`
- `ACCESS_PENDING`
- `ACCESS_GRANTED`
- `ACTIVE_CUSTOMER`
- `SUBSCRIPTION_PAST_DUE`
- `CANCELLATION_SCHEDULED`
- `ACCESS_EXPIRED`
- `CUSTOMER_CLOSED`

São estados conceituais; mapear para enums/modelos existentes antes de criar qualquer migração. Não duplicar `Order`, `StripeSubscription`, `Journey`, `Lead` ou estados que já atendam à mesma finalidade.

### Transições protegidas

- `PAYMENT_CONFIRMED` somente por webhook validado ou reconciliação administrativa auditada.
- `ACCESS_GRANTED` somente após regra de produto, pagamento e elegibilidade.
- `SUBSCRIPTION_PAST_DUE`, `CANCELLATION_SCHEDULED` e `ACCESS_EXPIRED` somente a partir de estado confirmado do provedor e regras contratuais.
- `AWAITING_HUMAN_REVIEW` não pode ser resolvido pela IA com suposição.
- Reembolso/chargeback deve bloquear ou revogar acesso conforme política e evento financeiro confirmado, com trilha de auditoria.

## 5. Arquitetura alvo

Preservar o monólito modular NestJS no MVP. Não criar microserviços prematuramente.

```text
Landing Page / Ads
       |
       v
Lead Capture + UTM Attribution
       |
       v
WhatsApp Cloud API <----> Ruan IA (identidade única)
       |                         |
       |                         +--> Knowledge Read (publicado)
       |                         +--> Catalog / Offer Read
       |                         +--> Customer Context Read
       |                         +--> Triage Command
       |                         +--> Checkout Link Command
       |                         +--> Human Handoff Command
       v
Application Services / Domain Policies
       |
       +--> Catalog & Eligibility
       +--> Checkout / Stripe Webhooks
       +--> Subscription Lifecycle
       +--> Triage / MFIT Delivery
       +--> Content Library / Editorial Calendar
       +--> Premium Check-ins / Coach Review
       +--> Consent / Messaging Policy
       +--> Audit / Metrics
       |
       v
PostgreSQL + Transactional Outbox + Audit Log
       |
       +--> n8n (orquestração de integrações; sem autoridade de negócio)
       +--> WhatsApp Outbox Worker
       +--> Stripe / MFIT / Meta
```

### Responsabilidades

- **Ruan IA:** compreender intenção, fazer uma pergunta por vez, explicar escopo, resumir contexto e solicitar ferramentas autorizadas.
- **Router:** selecionar contexto de instrução (comercial, suporte, onboarding, relacionamento) sem criar identidades/históricos independentes.
- **Tool executor:** validar argumentos, autorização, cliente, pedido, assinatura e escopo antes de executar.
- **Application services:** implementar regras de negócio determinísticas.
- **Stripe webhook handler:** validar assinatura, deduplicar eventos e atualizar estados financeiros.
- **Outbox/worker:** entregar mensagens e tarefas com retry, backoff, idempotência e dead-letter.
- **n8n:** conectar sistemas e agendar fluxos após contratos de evento; não decidir preço, pagamento, elegibilidade ou permissão.
- **MFIT:** plataforma oficial de treino; o sistema não altera prescrição diretamente no MFIT.

### Reuso identificado no repositório

Já existem módulos e modelos relacionados a `catalog`, `checkout`, `triage`, `leads`, `whatsapp-access`, `admin`, `StripeSubscription`, `Journey`, `LeadFollowUp`, `WhatsAppOutbox`, `WhatsAppConversation`, `WhatsAppKnowledgeEntry` e `AiUsageRecord`. Também existe roteamento de papéis `COMMERCIAL`, `SUPPORT`, `ONBOARDING` e `RETENTION`, e ferramentas de leitura de conhecimento, pedido e acesso. A implementação deve estender esses componentes somente após análise de lacunas; não criar um segundo CRM, outro roteador ou uma segunda outbox.

## 6. Capacidades técnicas propostas

| Capacidade                 | Responsabilidade                                                                    | Prioridade pós-MVP |
| -------------------------- | ----------------------------------------------------------------------------------- | ------------------ |
| Offer Recommendation       | Recomendar apenas ofertas ativas e elegíveis com base em necessidade declarada      | P1                 |
| Customer Lifecycle         | Consolidar estado comercial e operacional do cliente sem duplicar pedido/assinatura | P1                 |
| Content Library            | Publicação/versionamento de conteúdo do Clube e controle de acesso                  | P1 para Clube      |
| Editorial Scheduler        | Planejar comunicação editorial com consentimento e janela válida                    | P1 para Clube      |
| Premium Check-in           | Coletar check-in semanal e gerar fila de revisão humana                             | P1 para Premium    |
| Coach Review Queue         | Aprovar respostas, ajustes e relatórios profissionais                               | P1 para Premium    |
| Renewal & Payment Recovery | Comunicar falha/renovação com dados do Stripe e política aprovada                   | P1                 |
| Churn Signals              | Sinais operacionais de risco de cancelamento, sem dados de saúde                    | P2                 |
| Upgrade Recommendation     | Recomendar mudança de plano com base em necessidade e elegibilidade                 | P2                 |
| Customer Health Score      | Indicador de engajamento comercial, não indicador clínico                           | P2                 |

Nenhuma capacidade desta tabela é declarada como implementada apenas por constar aqui.

## 7. Contratos de ferramenta da Ruan IA

Ferramentas devem ser pequenas, tipadas e com permissões por contexto. Não oferecer SQL livre nem acesso irrestrito ao Prisma ao modelo.

Ferramentas candidatas:

- `catalog.list_active_offers`: lista ofertas publicadas e compráveis, com preço e condições vigentes.
- `catalog.explain_offer`: retorna escopo, inclusões, exclusões e termos publicados de um produto.
- `checkout.create_session`: cria pedido/sessão após validação de produto e chave de idempotência; retorna URL oficial.
- `customer.read_verified_entitlements`: retorna apenas direitos confirmados do cliente.
- `triage.submit_answer`: salva uma resposta de triagem validada, sem permitir que a IA escolha protocolo.
- `triage.request_assignment`: solicita matcher determinístico no backend.
- `delivery.read_status`: retorna estado confirmado da entrega MFIT.
- `content.list_published`: lista conteúdo publicado e acessível ao plano.
- `premium.submit_checkin`: registra resposta do check-in e cria tarefa para revisão, sem alterar prescrição.
- `support.request_human_handoff`: transfere conversa com motivo e resumo mínimo.
- `consent.read_status` / `consent.record_opt_out`: consulta e registra preferências de comunicação.

Antes de adicionar ferramenta, verificar se já existe equivalente e manter compatibilidade com o `WhatsAppAgentToolExecutor` e as permissões do router.

## 8. Modelo de dados — diretrizes, não migração imediata

Reutilizar primeiro os modelos existentes. Se lacunas forem confirmadas, avaliar entidades novas somente para conceitos que não tenham representação adequada:

- `PublishedContent`: conteúdo editorial, versão, categoria, estado, autor/revisor, datas e público elegível.
- `ContentEntitlement`: relação de acesso do assinante ao conteúdo, derivada de assinatura ativa.
- `EditorialSchedule`: agendamento de comunicação associado a conteúdo publicado e política de consentimento.
- `PremiumCheckIn`: período, respostas estruturadas, status e timestamps.
- `CoachReviewTask`: tarefa de revisão, prioridade, responsável, status e trilha de auditoria.
- `CustomerEngagementEvent`: eventos minimizados de uso/participação, sem dados clínicos.

Restrições:

- IDs opacos e relações com FKs.
- Índices para customerId, status, scheduledAt, subscriptionId e chaves de idempotência conforme consultas reais.
- Unique constraints para evitar check-in duplicado por cliente/período e publicação duplicada por versão/canal.
- Transações para atualizar estado e inserir outbox/audit log atomicamente.
- Retenção e exclusão/anonymização alinhadas à política de privacidade aprovada.
- Não armazenar score clínico, diagnóstico ou inferência de saúde.

## 9. Eventos de domínio e confiabilidade

Eventos candidatos:

- `LeadCaptured`, `LeadQualified`, `CheckoutSessionCreated`
- `PaymentConfirmed`, `PaymentFailed`, `PaymentRefunded`, `SubscriptionPastDue`, `SubscriptionCanceled`, `SubscriptionRenewed`
- `TriageSubmitted`, `ProtocolAssigned`, `ProtocolAssignmentBlocked`, `MfitDeliveryQueued`, `MfitDeliveryConfirmed`
- `ContentPublished`, `ContentAccessed`, `ClubChallengePublished`
- `PremiumCheckInSubmitted`, `CoachReviewCompleted`, `PremiumPlanReviewed`
- `MarketingConsentGranted`, `MarketingConsentRevoked`, `HumanHandoffRequested`

Cada evento deve ter `eventId`, `occurredAt`, `aggregateId`, `correlationId`, `schemaVersion` e metadados mínimos. Eventos financeiros devem guardar referência externa e resultado de validação, nunca segredos. Consumidores precisam ser idempotentes. Eventos fora de ordem não podem regredir estado válido; aplicar versionamento/ordenação por agregado quando necessário.

## 10. Políticas de comunicação e privacidade

- Separar mensagens transacionais (pagamento, acesso, suporte solicitado) de marketing/promocionais.
- Registrar fonte, finalidade, versão do texto e timestamp do consentimento.
- Opt-out deve bloquear imediatamente campanhas futuras e ser auditado.
- Respeitar janela de atendimento e templates aprovados pela Meta quando exigidos.
- Aplicar limites de frequência e horário local configuráveis, com preferência do usuário.
- Nunca enviar campanhas para clientes com disputa, reclamação aberta, pedido de exclusão ou opt-out ativo, salvo comunicações estritamente necessárias e legalmente justificadas.
- Enviar ao provedor de IA somente o mínimo necessário; filtrar dados pessoais e excluir dados de saúde/lesão.
- Definir prazo de retenção para conversas, avaliações e check-ins; permitir atendimento a solicitações de acesso/exclusão conforme política jurídica.

## 11. Métricas e indicadores

### Aquisição e conversão

- Leads por canal/campanha/UTM.
- Conversas iniciadas e qualificadas.
- Cliques de checkout, sessões criadas e pagamentos confirmados.
- Conversão por oferta e CAC por compra.

### Entrega e suporte

- Tempo pagamento → entrega confirmada.
- Percentual de entrega automática, pendências e falhas.
- Taxa de handoff humano e tempo de resolução.
- Reembolso, chargeback e reclamação por oferta.

### Clube

- Assinantes ativos, MRR, churn voluntário/involuntário.
- Conteúdos publicados no prazo e consumo agregado por material.
- Participação em atividades, cancelamentos e motivos voluntariamente informados.

### Premium

- Clientes ativos versus capacidade configurada.
- Check-ins recebidos/concluídos por semana.
- Tempo até revisão humana e cumprimento do SLA.
- Ajustes realizados, reavaliações no prazo e cancelamentos.

### Custos e IA

- Tokens e custo estimado por conversa, cliente e intenção.
- Taxa de cache, erros por provedor, fallback e latência.
- Custo por lead qualificado e por venda.

**Customer Health Score proposto:** indicador de engajamento (ex.: participação em conteúdos, check-ins respondidos, satisfação voluntária e interações relevantes). Não utilizar dados de lesão, peso, sintomas, diagnóstico ou qualquer dado clínico. O score nunca deve determinar sozinho cancelamento, preço ou elegibilidade.

## 12. Plano de execução por fases

### Fase 0 — proteger e concluir o lançamento atual (P0)

- Resolver blockers do catálogo Essencial sem publicar automaticamente versões.
- Homologar matriz de seleção, divergência CAS-001 e regras de frequência/Fullbody com revisão do treinador.
- Concluir gates de Stripe TEST, segurança, consentimento, política legal, suporte e entrega.
- Manter `CHECKOUT_ENABLED=false` até autorização explícita.
- Executar testes ponta a ponta e preflight; somente Essential pode entrar no primeiro lançamento.

**Saída:** Treino Essencial pode ser vendido e entregue de ponta a ponta em ambiente aprovado, com evidência e autorização.

### Fase 1 — consolidar venda e atendimento WhatsApp (P1)

- Auditar router, executor de ferramentas, prompts, CRM e outbox já existentes.
- Completar leitura de catálogo publicado, recomendação determinística e link oficial de checkout.
- Garantir contexto de pedido/assinatura/acesso confirmado e handoff humano.
- Homologar Meta/WhatsApp, templates, janela, opt-out, retry e dead-letter.

**Saída:** lead pode tirar dúvidas, escolher oferta disponível e comprar sem respostas inventadas.

### Fase 2 — preparar Clube (P1, bloqueada por operação)

- Preparar biblioteca inicial, conteúdo revisado, calendário editorial e termos.
- Validar Stripe subscription lifecycle, falha de cobrança, cancelamento e acesso por período pago.
- Implementar publicação, autorização de acesso e comunicação editorial usando modelos existentes quando possível.
- Testar renovação, inadimplência, cancelamento, reembolso e revogação de acesso.

**Saída:** todos os benefícios anunciados existem e são entregues continuamente.

### Fase 3 — preparar Premium (P1, bloqueada por capacidade profissional)

- Definir formulário/roteiro de avaliação e consentimentos específicos.
- Implementar fila de check-in semanal e revisão humana.
- Controlar capacidade, agenda, SLA, ajustes mensais e reavaliação de oito semanas.
- Integrar entrega MFIT com confirmação e trilha auditável.
- Testar indisponibilidade do treinador, atraso de check-in, cancelamento e handoff.

**Saída:** operação individual pode cumprir o que foi vendido sem depender de improviso.

### Fase 4 — retenção e otimização (P2)

- Implementar sinais de engajamento minimizados e score não clínico.
- Recomendações de upgrade com regras claras e opção de recusa.
- Recuperação de pagamento e renovação com eventos confirmados.
- Experimentos de mensagem/oferta com grupo de controle e métricas reais.

**Saída:** melhoria comprovada por dados, sem aumentar pressão ou violar consentimento.

## 13. Critérios de aceite e testes

### Segurança e pagamentos

- Webhook inválido, duplicado ou fora de ordem não concede acesso incorreto.
- Retry com mesma chave não cria pedido/sessão duplicados.
- Pagamento pendente/falho/reembolsado não concede nem mantém direito indevido.
- Assinatura inativa não libera conteúdo recorrente.

### IA e ferramentas

- IA só apresenta ofertas ativas e preços do backend.
- IA não escolhe link MFIT nem modifica prescrição.
- Ferramenta fora da allowlist é rejeitada.
- Cliente sem identidade verificada não acessa dados de outra pessoa.
- Perguntas clínicas acionam handoff sem aconselhamento individual.

### Clube

- Conteúdo DRAFT não aparece para cliente.
- Assinante ativo acessa somente conteúdo do seu plano.
- Cancelamento respeita período pago e política publicada.
- Opt-out impede comunicação promocional futura.

### Premium

- Check-in duplicado para o mesmo período é rejeitado/idempotente.
- Check-in não modifica treino nem prescrição automaticamente.
- Relatório só é enviado após revisão profissional.
- SLA é calculado em dias úteis conforme política publicada.

### Operação

- Falha de provedor entra em retry e dead-letter com alerta.
- Handoff mantém histórico e contexto mínimo.
- Toda alteração sensível tem actor, timestamp, motivo e audit log.
- Testes unitários, integração PostgreSQL e E2E cobrem estados e concorrência.

## 14. Decisões pendentes antes de implementação comercial

1. Aprovar ou rejeitar os extras propostos: pesquisa de satisfação do Essencial, relatório mensal Premium, trilha editorial do Clube e score de engajamento.
2. Definir política de cancelamento, reembolso e acesso após cancelamento para cada oferta, alinhada a termos jurídicos.
3. Definir capacidade máxima inicial de clientes Premium e agenda disponível.
4. Definir canal e prazo operacional de suporte do Clube.
5. Aprovar calendário e conteúdo inicial do Clube, incluindo responsáveis por revisão e publicação.
6. Definir política de contato proativo, frequência máxima e horários permitidos.
7. Definir preço Premium em Portugal antes de qualquer publicação nesse mercado.
8. Confirmar se o relatório mensal Premium será benefício incluído ou ferramenta interna sem promessa comercial.

## 15. Fora de escopo

- Transformar o produto em app de treino, editor de treinos, plataforma de fisioterapia ou prontuário clínico.
- Criar microserviços, CRM paralelo, agente IA independente por plano ou banco duplicado de pagamentos.
- Automatizar decisão clínica ou prescrição individual sem validação do treinador.
- Publicar/ativar protocolos, produtos, Stripe live, WhatsApp real ou campanhas sem autorização explícita e gates aprovados.
- Introduzir métricas de saúde para segmentação comercial.

## 16. Referências internas

- `docs/COMMERCIAL_EXECUTION_PLAN.md`
- `docs/DECISIONS.md` — ADR-004, ADR-006, ADR-007, ADR-008, ADR-009 a ADR-013
- `docs/PROJECT_SCOPE.md`
- `docs/PRODUCT_VISION.md`
- `docs/MVP_BACKLOG.md`
- `docs/RELEASE_GATE.md`
- `docs/RUAN_IA_TRAINING_BLUEPRINT.md`
- `docs/MFIT_LINK_AUDIT_20261126.md`
