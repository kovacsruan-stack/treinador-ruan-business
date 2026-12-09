# Documentação — Treinador Ruan Business

Índice central da documentação do núcleo comercial do Treinador Ruan IA. O serviço coordena aquisição, checkout, pedidos, entrega MFIT, CRM, agentes e atendimento WhatsApp. Não é um sistema de prescrição de exercícios.

## Comece por aqui

| Objetivo | Documento |
|---|---|
| Entender escopo e limites do produto | [Escopo do projeto](PROJECT_SCOPE.md) · [Visão do produto](PRODUCT_VISION.md) |
| Entender arquitetura | [Arquitetura](ARCHITECTURE.md) |
| Consultar decisões e continuidade | [Decisões](DECISIONS.md) · [Estado de continuidade](CONTINUITY_STATE.md) |
| Entender segurança de APIs | [Matriz de segurança da API](API_SECURITY_MATRIX.md) |
| Configurar ambiente | [Guia de configuração](CONFIGURATION_GUIDE.md) |
| Avaliar prontidão operacional | [Prontidão de produção](PRODUCTION_READINESS.md) · [Gate de release](RELEASE_GATE.md) |
| Revisar IA e permissões | [Ferramentas e permissões dos agentes](AGENT_TOOLS_AND_PERMISSIONS.md) |

## Índice por assunto

### 1. Produto, escopo e execução comercial
- [Visão do produto](PRODUCT_VISION.md)
- [Escopo do projeto](PROJECT_SCOPE.md)
- [Plano de execução comercial](COMMERCIAL_EXECUTION_PLAN.md)
- [Backlog do MVP](MVP_BACKLOG.md)
- [Backlog de lançamento automatizado](AUTOMATED_LAUNCH_BACKLOG.md)
- [Progresso do projeto](PROJECT_PROGRESS.md)
- [Changelog de desenvolvimento](CHANGELOG_DEVELOPMENT.md)

### 2. Arquitetura, CRM e funil
- [Arquitetura](ARCHITECTURE.md)
- [CRM administrativo](ADMIN_CRM.md)
- [Funil híbrido e provedores de IA](HYBRID_FUNNEL_AND_AI_PROVIDERS.md)
- [Pontuação e distribuição de leads](LEAD_SCORING_DISTRIBUTION.md)
- [Qualificação comercial com IA](AI_COMMERCIAL_QUALIFICATION.md)
- [Follow-up e consentimento](FOLLOW_UP_AND_CONSENT.md)
- [Plano de automação Arsenal](ARSENAL_AUTOMATION_INTEGRATION.md)
- [Adaptação do sistema Arsenal AI](ARSENAL_AI_SYSTEM_01_ADAPTATION.md)

### 3. API, integrações e canais
- [Integrações de API](API_INTEGRATIONS.md)
- [Matriz de segurança da API](API_SECURITY_MATRIX.md)
- [Rastreamento Meta Ads](META_ADS_TRACKING.md)
- [Eventos Meta WhatsApp CRM](META_WHATSAPP_CRM_EVENTS.md)
- [Conversas WhatsApp](WHATSAPP_CONVERSATION.md)
- [Onboarding WhatsApp pós-compra](POST_PURCHASE_WHATSAPP_ONBOARDING.md)
- [Onboarding WhatsApp com PDF MFIT](WHATSAPP_MFIT_PDF_ONBOARDING.md)
- [Webhook Stripe](stripe-webhooks.md)
- [Runbook Stripe Sandbox](STRIPE_SANDBOX_RUNBOOK.md)

### 4. MFIT, protocolos e conteúdo de treino
- [Inventário de exercícios MFIT](MFIT_EXERCISE_INVENTORY.md)
- [Auditoria de links MFIT](MFIT_LINK_AUDIT_20261126.md)
- [Mapeamento de sessões e músculos MFIT](MFIT_SESSION_MUSCLE_MAPPING.md)
- [Taxonomia de exercícios](EXERCISE_TAXONOMY_AUDIT.md)
- [Política de volume muscular](MUSCLE_VOLUME_POLICY.md)
- [Matriz de protocolos essenciais](ESSENTIAL_PROTOCOL_MATRIX.md)
- [Auditoria de dose e recuperação de protocolos](PROTOCOL_RECOVERY_DOSE_AUDIT.md)
- [Versionamento de protocolos](PROTOCOL_VERSIONING.md)
- [Blueprint de treinamento Ruan IA](RUAN_IA_TRAINING_BLUEPRINT.md)
- [Aprendizado e inteligência Ruan](RUAN_INTELLIGENCE_LEARNING.md)
- [Especificação do ciclo de vida dos três planos](THREE_PLAN_LIFECYCLE_SPEC.md)

### 5. Segurança, privacidade e conformidade
- [Operações de segurança](SECURITY_OPERATIONS.md)
- [Rascunho de conformidade legal](LEGAL_COMPLIANCE_DRAFT.md)
- [Decisão de classificação EMG003](EMG003_CLASSIFICATION_DECISION_20261126.md)
- [Política de segurança do repositório](../SECURITY.md)

> **Atenção:** `LEGAL_COMPLIANCE_DRAFT.md` é um rascunho interno, não uma política aprovada. Não publique dados, fixtures, logs, informações pessoais ou documentos jurídicos sem revisão e autorização.

### 6. Operação, observabilidade e qualidade
- [Guia de configuração](CONFIGURATION_GUIDE.md)
- [Runbooks operacionais](OPERATIONS_RUNBOOKS.md)
- [Observabilidade HTTP](HTTP_OBSERVABILITY.md)
- [Testes de integração PostgreSQL](POSTGRES_INTEGRATION_TESTS.md)
- [Resultados de testes](TEST_RESULTS.md)
- [Auditoria full-stack](FULLSTACK_AUDIT_20261126.md)
- [Homologação da landing page](LANDING_PAGE_HOMOLOGATION.md)
- [Hardening da publicação do catálogo](CATALOG_PUBLICATION_HARDENING_20261125.md)

### 7. Releases e continuidade
- [Checklist de release](RELEASE_CHECKLIST.md)
- [Gate de release](RELEASE_GATE.md)
- [Prontidão de produção](PRODUCTION_READINESS.md)
- [Estado de continuidade](CONTINUITY_STATE.md)

## Como interpretar status e evidências

- Documentos de visão, backlog e arquitetura descrevem intenção ou plano; não comprovam implementação.
- Relatórios de teste e auditorias são datados e devem ser conferidos com o código e ambiente atuais.
- Homologação local não comprova aprovação de provedores externos ou prontidão para produção.
- Checkout, mensagens reais, publicação e deploy exigem configuração, homologação e autorização explícita.
- A IA não deve ser tratada como autoridade financeira, clínica ou de prescrição; decisões sensíveis permanecem sob controles determinísticos e revisão humana.

## Convenções de manutenção

1. Atualize este índice ao adicionar ou renomear documentos.
2. Preserve caminhos usados por código, scripts, testes, migrations e automações.
3. Não altere migrations aplicadas sem estratégia de evolução e compatibilidade.
4. Mantenha credenciais, dados reais de clientes e payloads sensíveis fora do Git.
5. Diferencie implementação, teste local, homologação externa e produção.
6. Mantenha Vibecoding transparente; revisão, decisões, validação e responsabilidade permanecem humanas.

## Instruções para agentes e colaboradores

Antes de alterar código, documentação ou infraestrutura, leia as [instruções do repositório](../AGENTS.md). Elas definem comandos de referência, limites de segurança, regras para arquivos gerados, critérios de validação e cuidados para mudanças estruturais.

## Estrutura do repositório

- [Mapa de diretórios](REPOSITORY_MAP.md) — responsabilidade das pastas, pontos de entrada e cuidados para reorganização.
- [Auditoria de duplicatas](DUPLICATE_CLEANUP.md) — arquivos com hash idêntico, possíveis consumidores e decisões de limpeza.

## Estrutura do repositório

- [Mapa de diretórios](REPOSITORY_MAP.md) — visão das camadas NestJS, banco, infraestrutura e frontend público.
- [Guia de diretórios](REPOSITORY_DIRECTORY_GUIDE.md) — responsabilidade das pastas e limites operacionais.
- [Catálogo de arquivos da raiz](ROOT_FILE_CATALOG.md) — função dos manifests e configurações principais.
