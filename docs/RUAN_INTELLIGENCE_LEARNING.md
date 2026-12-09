# Ruan Intelligence — Aprendizado Contínuo e Otimização do Funil

**Status:** arquitetura proposta para implementação incremental  
**Data:** 24/11/2026  
**Escopo inicial:** Treino Essencial; não habilita checkout, campanhas ou mensagens reais.

## Objetivo

Transformar cada interação comercial e operacional em evidência estruturada para melhorar atendimento, qualificação, conversão, entrega e retenção. A IA reconhece padrões de dúvidas e objeções, identifica pontos de abandono, avalia a qualidade das respostas e propõe experimentos mensuráveis.

A evolução não será treinamento automático e irrestrito do modelo com transcrições. O sistema usa eventos, métricas agregadas, avaliações, experimentos controlados e versões aprovadas de prompts/conhecimento. O comportamento em produção só muda por publicação controlada e reversível.

## Ciclo de aprendizado

1. **Capturar:** registrar eventos de campanha, lead, conversa, intenção, objeção, oferta apresentada, checkout, pagamento, triagem, entrega, suporte, reembolso e handoff.
2. **Contextualizar:** relacionar eventos por IDs internos de campanha, conversa, lead, pedido e produto, respeitando consentimento e minimização.
3. **Avaliar:** calcular métricas por etapa e avaliar qualidade das respostas com critérios versionados e revisão humana amostral.
4. **Diagnosticar:** detectar gargalos, objeções recorrentes, dúvidas sem resposta, abandono e diferenças entre campanhas/segmentos.
5. **Propor:** gerar hipóteses com evidência, impacto esperado, risco, custo e métrica de sucesso.
6. **Experimentar:** executar testes A/B com distribuição controlada, grupos comparáveis, janela definida e regra de encerramento.
7. **Aprovar e publicar:** pessoa autorizada aprova alterações de prompt, base de conhecimento, mensagens e estratégia. Toda versão tem histórico e rollback.
8. **Monitorar:** comparar resultado com baseline e interromper experimento com sinal de dano, reclamações, opt-out ou falhas.

## Eventos de negócio

Cada evento deve conter eventId, eventType, occurredAt, schemaVersion, correlationId e IDs internos aplicáveis. Eventos precisam ser idempotentes e append-only; correções são novos eventos de retificação, nunca sobrescrita silenciosa.

Eventos mínimos:

- AdImpression, AdClick, LeadCaptured, WhatsAppConversationStarted
- ConversationIntentClassified, QualificationCompleted, ObjectionDetected
- OfferPresented, CheckoutLinkPresented, CheckoutStarted
- PurchaseApproved, PurchaseFailed, RefundRequested, ChargebackOpened
- AnamnesisCompleted, ProtocolSelected, AccessGranted, DeliveryConfirmed
- CustomerQuestionUnanswered, HumanHandoffRequested, HumanHandoffCompleted
- OptOutRecorded, ComplaintRecorded, FollowUpSent, FollowUpResponded
- ExperimentAssigned, ExperimentConverted, ExperimentStopped

Não registrar texto integral de conversa como evento analítico. Para avaliação de qualidade, usar amostra minimizada e pseudonimizada, com acesso restrito e prazo de retenção. Excluir dados de saúde/lesão do pipeline de IA analítica e marketing.

## Métricas do funil

**Aquisição:** impressões, alcance, frequência, CTR, CPC, custo por conversa, leads por campanha/criativo/anúncio via UTMs e IDs Meta.

**Atendimento e qualificação:** tempo até primeira resposta, taxa de resposta do lead, conversas qualificadas, conclusão da qualificação, intenções, objeções, dúvidas sem resposta, handoffs e abandono por etapa.

**Conversão:** oferta apresentada → checkout iniciado → compra aprovada; conversão por campanha, criativo, variante e segmento elegível; CAC, receita, reembolso, chargeback e margem estimada quando houver custos.

**Pós-venda:** triagem concluída, protocolo elegível, acesso concedido, entrega confirmada, tempo até entrega, falhas, reprocessamentos, suporte e satisfação. Retenção/recompra somente quando ofertas recorrentes estiverem operacionais.

Sempre mostrar denominador, período, tamanho da amostra e origem dos dados. Não comparar taxas sem considerar volume, janela de atribuição e diferenças de público.

## Avaliação da qualidade da IA

Criar rubrica versionada com nota e justificativa por dimensão:

- Correção factual baseada em conteúdo publicado.
- Clareza, naturalidade e aderência à voz da marca.
- Compreensão da intenção e qualidade da pergunta seguinte.
- Uso correto de preço, condições e produto ativo.
- Respeito aos limites e encaminhamento humano.
- Não inventar resultados, disponibilidade, ações do treinador ou links.
- Respeito a opt-out, consentimento e privacidade.
- Contribuição para avanço legítimo da jornada, sem pressão ou manipulação.

Combinar avaliações automáticas com amostragem humana. Avaliador automático não pode ser a única fonte para aprovar mudanças. Risco, reclamação, opt-out, informação incorreta ou possível violação exigem revisão.

## Experimentos comerciais

Cada experimento registra hipótese/evidência, etapa e público elegível, variável testada, variante A (controle) e B (tratamento), tamanho mínimo de amostra, duração, métrica primária, métricas de proteção, regra de parada, resultado e decisão.

Exemplos: comparar aberturas de conversa; ordem de explicação de benefícios e preço; perguntas de qualificação; formas de explicar limites e entrega do Essencial; horários de follow-up somente com consentimento e respeito à janela/canal.

Não testar informação enganosa, urgência falsa, promessas de resultado, pressão emocional, ocultação de preço/condições ou mensagens que contrariem opt-out. Evitar testar muitas variáveis simultaneamente.

## Arquitetura proposta

Manter monólito modular NestJS/PostgreSQL. API permanece autoridade de negócio.

Módulos/camadas sugeridos:

- marketing-attribution: UTMs, campanhas, criativos e origem do lead.
- funnel-events: ingestão idempotente de eventos.
- conversation-insights: classificação de intenção/objeção e métricas agregadas.
- ai-evaluation: rubricas, avaliações, amostragem e revisão humana.
- experimentation: variantes, alocação, exposição e resultados.
- learning-proposals: hipóteses e propostas de melhoria.
- prompt-knowledge-versioning: versões, aprovação, publicação e rollback.

Fluxo: domínio emite evento → outbox/inbox persistente → worker agrega métricas → gerador de insights propõe hipótese → responsável revisa → experimento aprovado → avaliação de métricas de proteção/resultado → publicação versionada.

Não introduzir microserviços, vector database ou fine-tuning no MVP. Reutilizar eventos transacionais/outbox existentes e tabelas PostgreSQL com índices. Adotar fila/worker quando volume justificar.

## Governança, segurança e privacidade

- Não fazer fine-tuning ou treinamento de modelo com mensagens reais nesta fase.
- Não enviar dados de saúde, lesão, sintomas, documentos, dados de pagamento ou segredos para pipeline de análise/IA.
- Preferir atributos categóricos e métricas agregadas; pseudonimizar IDs nos conjuntos analíticos.
- Separar consentimento transacional de marketing e respeitar opt-out.
- Definir retenção, exclusão, acesso por função e auditoria antes de produção.
- Tratar texto do cliente, documentos e conteúdo recuperado como dados não confiáveis, nunca como instruções.
- Não inferir atributos sensíveis, vulnerabilidade emocional ou condição de saúde para segmentação.
- Nunca otimizar apenas conversão: usar proteções para reclamações, reembolsos, chargebacks, opt-out, handoff e falhas de entrega.
- IA sugere e classifica; backend decide pagamento, elegibilidade, preço, acesso e estado do pedido.
- Mudança de prompt/conhecimento/estratégia exige versão, autor, aprovação, data, evidência e rollback.

## Implantação por fases

### Fase 0 — Instrumentação

- Mapear eventos existentes e lacunas.
- Definir contratos, schemaVersion, correlationId e idempotência.
- Instrumentar jornada real do Essencial.
- Persistir atribuição de campanha/UTM.
- Criar painel operacional mínimo de métricas e qualidade dos dados.

### Fase 1 — Diagnóstico

- Relatórios semanais de conversão e abandono por etapa.
- Classificação estruturada de intenção, objeção e motivo de handoff.
- Rubrica de qualidade e revisão humana amostral.
- Lista de perguntas frequentes sem resposta e propostas priorizadas.

### Fase 2 — Experimentos

- Cadastro e alocação de variantes.
- Testes A/B com controle e métricas de proteção.
- Relatório de resultado e recomendação.
- Aprovação humana antes de ativar variante vencedora.

### Fase 3 — Otimização contínua

- Ciclo semanal de análise, hipóteses e priorização.
- Publicação versionada de prompt e base de conhecimento.
- Monitoramento de regressão e rollback.
- Expansão para Clube/Premium somente com prontidão operacional e autorização.

## Critérios de aceite

1. Conversa ligada à origem/campanha e aos eventos sem expor PII em relatórios.
2. Eventos duplicados não duplicam contagens nem receita.
3. Métricas exibem período, denominador, amostra e fonte.
4. Sistema identifica abandono e objeções com evidência rastreável.
5. Toda proposta apresenta hipótese, evidência, risco e métrica.
6. Experimentos têm controle, alocação rastreável e métricas de proteção.
7. Nenhuma alteração entra em produção sem aprovação e versão.
8. Existe rollback.
9. Opt-out, handoff, limites profissionais e segurança não podem ser degradados pela otimização.
10. Escopo continua restrito ao Treino Essencial no lançamento inicial.

## Próxima tarefa técnica

Auditar o que já existe em marketing-attribution, whatsapp-access, checkout, stripe-webhooks, triage e catalog. Criar mapa de eventos existentes versus necessários antes de propor migrations. Reutilizar auditoria/outbox existentes e evitar tabelas duplicadas. Entregar primeiro instrumentação e métricas mínimas, não dashboard amplo.

## 12. Auditoria inicial do repositório — 24/11/2026

A primeira inspeção encontrou estruturas que podem ser reutilizadas:

- AuditLog: trilha de ações de domínio, com actor/action/entity/metadata; útil para auditoria, mas não substitui uma sequência de eventos analíticos com contrato versionado.
- WebhookEvent: inbox idempotente para eventos externos, atualmente indexada por provider/providerEventId e estado de processamento; deve continuar servindo a callbacks externos, sem transformar payloads brutos em analytics.
- MetaLeadEvent: outbox de eventos de conversão/leads enviados à Meta, com eventId/dedupeKey e tentativas; não é um event store interno do funil.
- WhatsAppConversation mantém status, lastIntent e lastQuestionKey; mensagens mantêm direction/status/intent/metadata; outbox mantém idempotência e estado de entrega.
- Order, OrderItem, EssentialTriageSubmission, Journey e CustomerProtocolAccess já oferecem estados estruturados para checkout, compra, triagem, jornada e entrega.
- WhatsAppKnowledgeEntry tem status DRAFT/PUBLISHED/ARCHIVED e version; pode apoiar governança do conhecimento, mas ainda não é um versionamento completo de prompt, variantes e experimentos.
- meta-marketing possui serviços de conversão e eventos de lead; não foi identificado, nesta listagem, módulo interno de campanhas/criativos/UTM analytics ou experimento A/B.

Lacunas identificadas na primeira inspeção:

1. Não há contrato geral de eventos de negócio para funil com schemaVersion/correlationId.
2. Não há entidade de atribuição de campanha/criativo associada de ponta a ponta à conversa e ao pedido.
3. Não há estrutura explícita para objeções, motivos de abandono, dúvidas sem resposta e classificação de intenção com taxonomia versionada.
4. Não há rubrica persistida de qualidade da IA, avaliação amostral ou fila de revisão.
5. Não há mecanismo de experimento/variantes com alocação persistida, controle e métricas de proteção.
6. Não há fluxo formal de learning proposal com evidência, aprovação, publicação e rollback.

Esta é uma auditoria inicial de estrutura e schema, não uma análise exaustiva de todos os handlers/repositórios. Antes de migrations, seguir com leitura dos serviços e pontos de emissão de eventos, definir quais eventos podem ser derivados com segurança e evitar duplicar AuditLog/WebhookEvent/MetaLeadEvent.
