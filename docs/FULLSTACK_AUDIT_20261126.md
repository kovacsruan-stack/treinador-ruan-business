# Auditoria fullstack — Treinador Ruan Business

**Data:** 26/11/2026  
**Host:** RUAN-NOTE  
**Projeto:** D:\GitHub\treinador-ruan-business  
**Modo:** auditoria local, leituras, validações automatizadas e preflight read-only  
**Alterações em código executável:** nenhuma  
**Migrações, deploy, reinicialização, mensagens reais e operações financeiras:** nenhuma

## 1. Resumo executivo

A base técnica está em bom estado para desenvolvimento: o pipeline local de qualidade passou, a API respondeu readiness com PostgreSQL saudável, os testes PostgreSQL isolados passaram e a auditoria de dependências de produção não encontrou vulnerabilidades.

O projeto ainda **não está pronto para lançamento**. Os principais bloqueios são operacionais e de negócio: o produto Treino Essencial e os protocolos continuam em estado de rascunho, faltam credenciais Stripe e Meta, não existe tarefa agendada para o worker de envio WhatsApp, a homologação externa não foi realizada e há uma migration pendente no banco de desenvolvimento.

A evolução solicitada para a IA — continuar a conversa comercial, preparar proposta de ajuste para revisão do treinador e enviar diretamente ao aluno somente após aprovação — é viável, mas altera regras documentadas de segurança e escopo. Deve ser implementada como fluxo separado de proposta profissional, sem edição automática do treino/MFIT e sem compartilhar dados de saúde com provedores gratuitos.

## 2. Integridade do repositório

- Branch observada: main.
- O repositório Git não possui commits; HEAD não é resolvível.
- O snapshot reportou zero arquivos rastreados e centenas de arquivos locais não rastreados.
- O arquivo .env está ignorado pelo Git; node_modules, coverage, logs e backups também estão nas regras de exclusão.
- Não foi executado git add, commit, reset, clean, checkout ou push.
- Não foi criado baseline de Git nesta auditoria.

**Risco:** não há baseline versionado para comparar ou reverter mudanças. Antes de alterações estruturais, obter autorização explícita para criar um primeiro commit local ou definir outro mecanismo de backup. Não publicar nem enviar esse conteúdo para remoto.

## 3. Stack e inventário

- Backend: NestJS 11, TypeScript strict e Prisma 6.
- Banco: PostgreSQL.
- Frontend: landing page e painel administrativo em HTML/CSS/JavaScript estático, servidos pela API.
- Integrações previstas: Stripe, Meta WhatsApp Cloud API, OpenAI e MFIT.
- Inventário local: 631 arquivos em src, 68 arquivos de teste e 31 diretórios de migrations.

## 4. Validação executada

### Pipeline principal

Comando: npm run validate

Resultado: **APROVADO**.

- Prettier check: aprovado.
- ESLint: aprovado.
- Jest: 63 suítes aprovadas, 562 testes aprovados, 16 testes ignorados; 4 suítes opcionais ignoradas.
- E2E: 1 suíte, 5 testes aprovados.
- Build NestJS: aprovado.
- Prisma validate: aprovado.

### Integração PostgreSQL

O primeiro disparo foi corretamente recusado porque DATABASE_URL não apontava para o banco isolado. A segunda execução usou as credenciais locais sem exibi-las e alterou somente o nome do banco para treinador_ruan_test, respeitando a proteção do runner.

Resultado: **APROVADO** — 4 suítes e 16 testes PostgreSQL passaram:

- Stripe webhook: idempotência e persistência.
- Rate limiting distribuído.
- Concorrência da qualificação WhatsApp.
- Follow-up de leads.

### Dependências

- npm audit --omit=dev: zero vulnerabilidades reportadas em dependências de produção.
- npm audit completo: 19 vulnerabilidades moderadas em dependências de desenvolvimento, concentradas na cadeia Jest / glob / minimatch.
- A correção sugerida pelo npm exigiria --force e mudança major do Nest CLI; não foi executada. Tratar por atualização compatível e lockfile, sem aplicar correção breaking automaticamente.

## 5. Estado operacional local

- GET /api/v1/health/ready: status ok; PostgreSQL ok.
- API local observada em 127.0.0.1:3000.
- PostgreSQL local observado em 127.0.0.1:5432.
- NODE_ENV=development.
- CHECKOUT_ENABLED=false.
- Credenciais Stripe ausentes.
- Credenciais Meta WhatsApp ausentes.
- Número público WhatsApp ausente.
- OPENAI_API_KEY configurada; OPENAI_MODEL configurado como gpt-6-luna.
- Chaves Gemini, Groq e OpenRouter ausentes.
- AI_FREE_PROVIDER_FALLBACK_ENABLED=false e AI_FREE_PROVIDER_DATA_SHARING_APPROVED=false.
- Nenhuma tarefa agendada relacionada a WhatsApp, Treinador ou Stripe foi encontrada.
- Não houve envio de mensagens reais.

O identificador gpt-6-luna existe no catálogo oficial da API OpenAI e suporta Responses API e function calling. A auditoria não realizou chamada de inferência nem teste autenticado com a chave. Fonte: https://developers.openai.com/api/docs/models/gpt-6-luna

## 6. Banco e catálogo

### Migrations

O banco de desenvolvimento treinador_ruan contém 31 migrations no diretório; a consulta prisma migrate status encontrou uma migration pendente:

- 20261126170000_fix_cas001_training_split

Nenhuma migration foi aplicada nesta auditoria. O banco de testes isolado foi usado somente pela suíte de integração.

### Preflight do catálogo

Comando: npm run catalog:essential:preflight

Modo: READ_ONLY_DRY_RUN  
Resultado: 49 blockers, zero warnings, zero escritas.

- TREINO-ESSENCIAL permanece DRAFT.
- 16 séries estão associadas ao produto.
- 16 protocolos legados permanecem DRAFT.
- 16 versões permanecem DRAFT / APPROVED / NOT_CURRENT.
- Não existe versão elegível publicada/current para entrega automática.

Os bloqueios são gates comerciais e de homologação; não devem ser contornados por código ou ativação automática. Os links MFIT existentes não foram alterados.

## 7. Auditoria específica — WhatsApp IA

### Fluxo atual identificado

1. O webhook Meta valida o evento e persiste a mensagem.
2. O orquestrador classifica intenção e decide estado da conversa.
3. A fila inbound persiste e processa jobs com lease, retry e dead-letter.
4. WhatsAppAiService valida conversa, automação, opt-out, histórico e idempotência.
5. O roteador seleciona os agentes comercial, suporte, onboarding ou retenção.
6. O gateway seleciona o provedor habilitado.
7. A resposta é persistida na outbox.
8. O worker outbox envia pela Meta e reconcilia callbacks.

### Proteção atual de saúde/lesão

A proteção está distribuída e é efetiva para impedir geração automática:

- enqueueInbound ignora mensagens com intent HEALTH_OR_INJURY.
- reconcileUnqueuedMessages também exclui essas mensagens.
- WhatsAppAiService retorna antes da chamada ao provedor quando a intenção é HEALTH_OR_INJURY.
- A qualificação comercial também pode detectar dor/lesão mesmo quando a intenção inicial foi GENERAL; nesse caso persiste REVIEW_REQUIRED, HUMAN_PENDING e automationEnabled=false, e interrompe a geração antes do provedor.
- O histórico enviado ao modelo filtra mensagens marcadas HEALTH_OR_INJURY.
- O prompt proíbe diagnóstico, tratamento e prescrição individual e encaminha questões clínicas ao humano.

### Impedimentos para a nova experiência solicitada

A IA não consegue continuar respondendo automaticamente após a qualificação sinalizar risco porque:

- A qualificação força HUMAN_PENDING e desliga automationEnabled.
- A fila exclui a intenção HEALTH_OR_INJURY.
- O serviço de IA retorna quando a conversa não está BOT_ACTIVE.
- O prompt atual instrui handoff e não permite proposta de ajuste.
- O roteador não possui agente de revisão de treino.
- Não existe entidade persistente de proposta, estado de aprovação ou interface de revisão.
- O envio humano existente exige HUMAN_ACTIVE, usa a outbox HUMAN e verifica opt-out e janela de 24 horas.
- O worker de outbox depende de acionamento externo; não há tarefa agendada instalada.

### Arquitetura alvo aprovada para detalhamento

A mudança deve separar três trilhas:

1. **Conversa comercial:** continua com contexto sanitizado. O modelo comercial não recebe texto, sintomas ou dados de saúde. Pode coletar objetivo, modalidade, frequência e dados comerciais não sensíveis, sem aconselhar treino para a condição.
2. **Proposta de ajuste:** cria registro de revisão associado ao aluno, conversa, treino/protocolo e versão. A geração com dados de saúde deve permanecer bloqueada até existir consentimento específico e revisão de privacidade/fornecedor. Enquanto isso, o caso pode ser encaminhado para análise humana sem inferência externa.
3. **Aprovação e envio:** o treinador pode aprovar, editar ou rejeitar. Somente a versão aprovada é enviada ao aluno, usando a outbox existente, chave de idempotência própria, auditoria do ator, checagem de opt-out, estado da conversa e janela Meta de 24 horas. Fora da janela, exigir template aprovado ou aguardar nova mensagem.

Regras não negociáveis:

- Nunca encaminhar dados de saúde a provedores gratuitos.
- Não usar o modelo comercial como autoridade clínica.
- Não diagnosticar nem recomendar exercício que ignore sinais de alerta.
- Não alterar automaticamente protocolo, treino ou cadastro MFIT.
- Não enviar proposta antes de aprovação explícita.
- Não permitir aprovação duplicada nem envio duplicado.
- Guardar autor, timestamps, versão do texto aprovado, status e ID da mensagem Meta.
- Manter a conversa comercial separada do conteúdo sensível.
- Definir consentimento, finalidade, retenção e base legal antes de processar dados de saúde por fornecedor externo.

## 8. Auditoria frontend, API e segurança

### Frontend

- Landing page e painel são assets estáticos servidos pelo NestJS.
- A atribuição e consentimento de marketing são tratados no browser.
- O uso de innerHTML encontrado em site.js substitui o botão por markup constante; não foi observado uso do conteúdo do usuário nesse ponto.
- O painel administrativo possui guard local que exige loopback, host local e rejeita cabeçalhos forwarded; não deve ser publicado atrás de proxy.
- Não foi encontrado uso de eval ou document.write nos assets próprios pesquisados.

### API e backend

- Helmet está habilitado.
- ValidationPipe usa whitelist, forbidNonWhitelisted e transform.
- O middleware gera request ID/correlation ID e logs sem corpo, cookies ou credenciais.
- Checkout, captura pública de leads e triagem possuem rate limiting distribuído por PostgreSQL.
- Webhooks Stripe e Meta têm validação de assinatura.
- Endpoints internos usam INTERNAL_API_KEY; o painel admin é local-only.
- O fluxo de outbox tem idempotência, lease, retries e reconciliação de callbacks.

### Lacunas de segurança/produção

- WAF e rate limiting de borda para webhooks e demais rotas públicas ainda pendentes.
- Retenção, exportação e exclusão/anonimização de dados ainda precisam de política operacional e jurídica.
- Contratos, bases legais e tratamento de dados de saúde com provedores externos precisam de revisão.
- Observabilidade externa, alertas, on-call e runbooks de produção incompletos.
- Worker/agendador de outbox não provisionado.
- Homologação real Stripe/Meta pendente.
- Backup/restore local existe, mas RPO/RTO ainda precisam de aprovação e rotina operacional.

## 9. Backlog recomendado — ordem de execução

### P0 — Integridade e baseline

1. Obter autorização para criar primeiro baseline local de Git ou backup versionado.
2. Resolver a migration pendente em ambiente controlado, após conferir o estado do banco e autorização específica.
3. Corrigir vulnerabilidades moderadas da cadeia de desenvolvimento sem atualização major forçada.

### P0 — Catálogo e entrega

4. Resolver os 49 blockers de publicação/eligibilidade com aprovação profissional e comercial.
5. Validar a jornada de compra, pagamento, triagem, seleção, concessão e entrega.
6. Homologar Stripe e Meta em ambiente de teste.
7. Provisionar e monitorar o worker de outbox e callbacks.

### P1 — WhatsApp IA adaptativa

8. Consolidar Context Engine e memória comercial estruturada.
9. Separar dados sensíveis da trilha comercial.
10. Definir consentimento específico e política de dados de saúde.
11. Criar entidade e fila de propostas de ajuste com versionamento.
12. Implementar aprovação/edição/rejeição no painel local.
13. Enviar somente a versão aprovada via outbox e validar entrega.
14. Cobrir concorrência, idempotência, janela Meta, opt-out, falhas e regressões.

### P1/P2 — Continuidade do produto

15. Completar CRM, atribuição, follow-up e medição de conversão.
16. Completar observabilidade, alertas, WAF, retenção e recuperação.
17. Homologar as ofertas Clube e Consultoria Premium conforme escopo comercial vigente.
18. Executar release gate, rollback rehearsal e liberação gradual somente após aprovação.

## 10. Limites desta auditoria

Esta foi uma auditoria local estática e automatizada, não um pentest independente nem uma homologação externa. Não houve acesso a produção, chamada real à Meta/Stripe/OpenAI, teste de envio, pagamento, alteração de credenciais, migração, deploy, reinicialização, publicação ou operação Git destrutiva.

**Conclusão:** a base técnica está validada para continuar desenvolvimento. O lançamento permanece bloqueado por catálogo, integrações, worker e requisitos jurídicos/operacionais. A evolução de saúde/lesão deve ser feita como proposta profissional versionada, com aprovação explícita e envio pela outbox existente — nunca como prescrição autônoma ou edição direta do MFIT.
