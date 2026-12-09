> **DECISÃO DE ESCOPO VIGENTE (30/11/2026):** este projeto é uma operação enxuta para vender produtos digitais e entregar o produto comprado pelo WhatsApp após confirmação do pagamento. Não é SaaS e não deve ganhar funcionalidades especulativas. Não implementar login. Priorizar exclusivamente checkout/Stripe, pedido pago, vínculo comprador-produto, WhatsApp, triagem Essencial quando aplicável, acesso MFIT/material, idempotência, recuperação de falhas e homologação ponta a ponta. O que não for necessário à venda/entrega fica adiado. A decisão completa e obrigatória está em [docs/PRODUCT_SCOPE_FREEZE.md](PRODUCT_SCOPE_FREEZE.md) e prevalece sobre roadmaps/backlogs anteriores.
># MVP comercial â€” backlog priorizado

**Atualizado em:** 24/11/2026

Legenda: [x] implementado e validado localmente; [~] implementado parcialmente ou aguardando integraÃ§Ã£o/validaÃ§Ã£o operacional; [ ] pendente. ImplementaÃ§Ã£o local nÃ£o significa integraÃ§Ã£o em produÃ§Ã£o.

## P0 â€” vender e entregar com seguranÃ§a

### CatÃ¡logo e protocolos

- [x] Catalogar e classificar inicialmente os 16 protocolos.
- [~] Versionamento, revisÃ£o, publicaÃ§Ã£o controlada, trilhas do Clube e atribuiÃ§Ã£o Premium.
- [x] RevisÃ£o tÃ©cnica dos 16 protocolos confirmada pelo treinador; todos aprovados no cadastro. EMG-003 classificado como condicionamento fÃ­sico. Treinos MFIT preservados.
- [x] Cadastrar e conferir os 16 links MFIT definitivos em Protocol e ProtocolVersion; revisÃ£o tÃ©cnica confirmada e aprovada. [~] Publicar versÃµes de forma controlada apÃ³s decisÃ£o operacional.
- [ ] Preparar biblioteca inicial e calendÃ¡rio editorial do Clube.
- [ ] Validar as trÃªs ofertas pÃºblicas: Essencial, Clube e Consultoria Premium.

### Checkout, pagamento e acesso

- [x] Landing page responsiva servida pela aplicaÃ§Ã£o NestJS.
- [x] CatÃ¡logo pÃºblico exibe somente produtos ativos/publicados.
- [x] SessÃ£o Stripe Checkout com preÃ§o do banco, cliente, pedido e snapshot dos itens.
- [x] Suporte de cÃ³digo a pagamento Ãºnico e assinatura mensal.
- [x] Webhook Stripe com validaÃ§Ã£o de assinatura, vÃ­nculo da sessÃ£o ao pedido, pedido pago, jornada pendente, auditoria e cancelamento de sessÃµes expiradas/falhas assÃ­ncronas.
- [x] Checkout desabilitado por padrÃ£o (CHECKOUT_ENABLED=false).
- [~] Triagem do Treino Essencial vinculada a pedido pago, com idempotÃªncia e auditoria; concessÃ£o transacional de acesso Ã  versÃ£o MFIT vigente, publicada e aprovada implementada; falta validar entrega ponta a ponta.
- [ ] Configurar credenciais e preÃ§os reais Stripe, URLs pÃºblicas e ambiente de produÃ§Ã£o.
- [ ] Definir termos, privacidade, cancelamento, reembolso e consentimentos.
- [~] RevogaÃ§Ã£o de acesso do Treino Essencial em reembolso integral/contestaÃ§Ã£o e sincronizaÃ§Ã£o de acessos Clube/Premium implementadas. Bloqueio persistente de assinatura apÃ³s reembolso integral/contestaÃ§Ã£o adicionado ao schema e migration 20261123210000_stripe_subscription_access_risk_block; migration aplicada e conferida localmente. Falta validaÃ§Ã£o ponta a ponta com Stripe.
- [x] Implementar onboarding WhatsApp pos-pagamento com token HMAC de 48 horas vinculado ao pedido e ao telefone; o remetente precisa corresponder ao telefone do pedido. Nao e OTP nem prova de posse antes do pagamento. O checkout preserva dados/consentimentos de cadastros existentes.
- [ ] Executar testes ponta a ponta de checkout, webhook, acesso e entrega.

### WhatsApp e atendimento

- [x] PersistÃªncia de conversas e mensagens com estados de automaÃ§Ã£o e atendimento humano.
- [x] OrquestraÃ§Ã£o inbound com telefone E.164, classificaÃ§Ã£o de intenÃ§Ã£o e deduplicaÃ§Ã£o.
- [x] Cadastro de lead como contato CRM, sem criar login nem conceder acesso.
- [x] Opt-out, pausa da automaÃ§Ã£o, handoff humano e retomada explÃ­cita com auditoria.
- [x] Webhook Meta com challenge GET e assinatura HMAC SHA-256; mensagens de texto.
- [x] Outbox com idempotÃªncia, controle concorrente, recuperaÃ§Ã£o de lease, retry limitado e adaptador Meta Graph API.
- [x] Callbacks Meta de status sent/delivered/read/failed, com idempotÃªncia lÃ³gica e proteÃ§Ã£o contra regressÃ£o de estado.
- [x] Endpoint interno de processamento protegido por INTERNAL_API_KEY.
- [x] Migration 20261123200000_whatsapp_outbox aplicada e conferida no banco local; o banco operacional de desenvolvimento e o banco isolado de testes permanecem separados.
- [ ] Configurar app, nÃºmero, token e webhook oficiais da Meta; homologar.
- [~] Script PowerShell para acionar a outbox preparado; ainda falta criar tarefa agendada, configurar conta de serviÃ§o e monitorar falhas no ambiente.
- [ ] Implementar templates aprovados, status de entrega e rate limiting.
- [~] Timestamps inbound/opt-out monotÃ´nicos e auditoria de takeover transacional implementados; semÃ¢ntica at-least-once do provedor e concorrÃªncia externa de envio ainda exigem homologaÃ§Ã£o.
- [ ] Criar painel interno seguro para atendimento humano.

## P1 â€” Personal Trainer IA

- [x] Prompt builder com identidade Treinador Ruan, transparÃªncia sobre IA, limites de seguranÃ§a e proteÃ§Ã£o contra prompt injection.
- [ ] Conectar provedor de IA com segredo protegido, timeout, limites e observabilidade.
- [ ] Implementar base de conhecimento comercial versionada e aprovada.
- [ ] Usar contexto verificado do backend; IA nÃ£o pode inventar preÃ§o, pagamento, acesso ou link MFIT.
- [ ] Conectar respostas aprovadas Ã  outbox com validaÃ§Ã£o e bloqueio por opt-out/handoff.
- [ ] Implementar onboarding pÃ³s-compra e instruÃ§Ãµes do MFIT.
- [ ] Implementar perfil mÃ­nimo, consentimento e minimizaÃ§Ã£o de dados.
- [ ] Implementar check-ins consentidos, com limites de frequÃªncia e interrupÃ§Ã£o apÃ³s resposta.
- [ ] Encaminhar dor, lesÃ£o, sintomas, reclamaÃ§Ãµes e questÃµes clÃ­nicas para atendimento humano.

## P2 â€” retenÃ§Ã£o e otimizaÃ§Ã£o

- [ ] Check-ins em 7/15/30 dias, atÃ© trÃªs tentativas e interrupÃ§Ã£o apÃ³s resposta.
- [ ] SegmentaÃ§Ã£o por produto, estÃ¡gio e engajamento.
- [ ] RecuperaÃ§Ã£o de checkout abandonado conforme consentimento.
- [ ] RecuperaÃ§Ã£o de alunos inativos, recompra, ofertas complementares e renovaÃ§Ã£o.
- [ ] Painel de receita, conversÃ£o, reembolso, entrega e retenÃ§Ã£o.
- [ ] Fluxos n8n versionados, se mantidos como camada externa.

## SeguranÃ§a, operaÃ§Ã£o e qualidade

- [x] ProteÃ§Ã£o administrativa do catÃ¡logo por CATALOG_ADMIN_API_KEY.
- [x] ProteÃ§Ã£o de endpoints internos por INTERNAL_API_KEY.
- [x] Segredos por variÃ¡veis de ambiente; .env nÃ£o deve ser versionado.
- [x] Testes automatizados de serviÃ§os, polÃ­ticas, webhooks, triagem, repositÃ³rios e controllers; cobertura global medida e validada.
- [ ] Rate limiting, monitoramento, alertas e retenÃ§Ã£o de dados.
- [ ] Testes de concorrÃªncia, falhas externas, retries e recuperaÃ§Ã£o de worker.
- [x] Backup e procedimento de restore testado.
- [ ] HomologaÃ§Ã£o de seguranÃ§a antes de expor a API publicamente.

## CritÃ©rios de aceite do MVP

1. Compra confirmada concede um Ãºnico acesso elegÃ­vel.
2. Webhooks duplicados ou fora de ordem nÃ£o duplicam pedidos, acessos ou entregas.
3. Pagamento pendente, cancelado, reembolsado ou contestado nÃ£o concede acesso novo.
4. Links MFIT vÃªm do protocolo associado ao item comprado, nunca da IA.
5. Falha no WhatsApp mantÃ©m entrega rastreÃ¡vel para retry sem alterar pagamento.
6. Cliente pode pedir atendimento humano e interromper mensagens automatizadas.
7. MudanÃ§as financeiras, de acesso e atendimento sÃ£o auditÃ¡veis.
8. Segredos nunca aparecem em logs, cÃ³digo-fonte ou browser.
9. AutomaÃ§Ã£o nÃ£o responde questÃµes clÃ­nicas nem envia mensagens fora da janela sem template aprovado.
10. Checkout e envio real permanecem desabilitados atÃ© homologaÃ§Ã£o.

## Fora do MVP

- Aplicativo mobile prÃ³prio.
- Editor, montagem ou prescriÃ§Ã£o automÃ¡tica de treinos.
- SincronizaÃ§Ã£o MFIT sem API oficial disponÃ­vel.
- Dashboard administrativo complexo.
- Multiempresa, franquias, white-label e billing SaaS.
- Agente autÃ´nomo que altera treino ou toma decisÃµes clÃ­nicas.

## Estado operacional conhecido

- CHECKOUT_ENABLED=false.
- Webhook e envio Meta ainda nÃ£o configurados em produÃ§Ã£o.
- Banco principal de desenvolvimento e banco isolado treinador_ruan_test estÃ£o atualizados com 21 migrations. ProduÃ§Ã£o nÃ£o foi migrada.
- Worker depende de agendador externo e ainda nÃ£o estÃ¡ operacional.
- NÃ£o hÃ¡ confirmaÃ§Ã£o de deploy, commit ou push.

## Atualizaï¿½ï¿½o tï¿½cnica ï¿½ 23/11/2026 (estado local mais recente)

Esta seï¿½ï¿½o prevalece sobre observaï¿½ï¿½es operacionais anteriores deste arquivo quando houver divergï¿½ncia:

- [x] Migrations locais 20261123200000_whatsapp_outbox e 20261123210000_stripe_subscription_access_risk_block aplicadas; prisma migrate status indicou schema atualizado.
- [x] Bloqueio persistente por reembolso integral/contestaï¿½ï¿½es e alerta Radar; sincronizaï¿½ï¿½es posteriores nï¿½o restauram acesso bloqueado.
- [x] Catï¿½logo legado e desafios MFIT validam HTTPS, domï¿½nio oficial desafio.mfitpersonal.com.br, sem credenciais embutidas ou porta customizada.
- [x] Outbox distingue falhas permanentes (FAILED) de falhas transitï¿½rias; protege reuso de idempotency key apï¿½s alteraï¿½ï¿½o de telefone.
- [x] Health readiness em GET /api/v1/health/ready executa verificaï¿½ï¿½o PostgreSQL.
- [x] Gate local: ESLint, 64 testes unitï¿½rios, 2 E2E, build, Prisma validate e diff check aprovados.
- [ ] Homologaï¿½ï¿½o Stripe e Meta em ambiente de teste permanece pendente.
- [ ] Worker/agendador, monitoramento, rate limiting de borda, polï¿½tica de retenï¿½ï¿½o e restore testado permanecem pendentes.
- [ ] Checkout segue desabilitado (CHECKOUT_ENABLED=false); sem deploy, commit ou push confirmado.

## AtualizaÃ§Ã£o tÃ©cnica â€” 24/11/2026

Esta atualizaÃ§Ã£o substitui os nÃºmeros de testes/cobertura e os estados de migration registrados nas seÃ§Ãµes anteriores.

### Implementado e validado localmente

- Migrations 20261123200000_whatsapp_outbox e 20261123210000_stripe_subscription_access_risk_block aplicadas; prisma migrate status confirmou o banco operacional local atualizado.
- Banco treinador_ruan_test separado, com as migrations aplicadas e testes PostgreSQL executados sem resÃ­duos em webhook_events.
- Checkout: testes de criaÃ§Ã£o de sessÃ£o, pagamento Ãºnico/recorrente, normalizaÃ§Ã£o de cliente, validaÃ§Ã£o de URLs, produto indisponÃ­vel e cancelamento de pedido em falhas Stripe.
- Stripe: deduplicaÃ§Ã£o, transaÃ§Ã£o/rollback, assinatura, checkout, faturas, perÃ­odo pago, reembolso parcial/integral, disputa e bloqueio Radar com revogaÃ§Ã£o imediata de acessos.
- Acesso Clube/Premium: assinatura com accessBlockedAt nÃ£o consegue iniciar novo acesso; sincronizaÃ§Ãµes posteriores nÃ£o reativam entitlements bloqueados.
- WhatsApp: HMAC, limites de payload, parsing, duplicidade, opt-out, handoff, janela de atendimento, retry, dead-letter, recuperaÃ§Ã£o de lease e sanitizaÃ§Ã£o de token.
- Conversas: mensagens inbound antigas nÃ£o fazem lastInboundAt, lastMessageAt, lastIntent ou whatsappMarketingOptOutAt retrocederem.
- OperaÃ§Ãµes de takeover/resume e seus registros de auditoria executados na mesma transaÃ§Ã£o.
- MFIT: seleÃ§Ã£o de protocolo rejeita links legados com host incorreto, credenciais embutidas ou porta customizada.
- Versionamento: cÃ¡lculo do prÃ³ximo nÃºmero dentro de transaÃ§Ã£o serializÃ¡vel.
- Testes de repositÃ³rios Prisma, controllers e guards administrativos/internos.

### MediÃ§Ã£o automatizada mais recente

- Jest (sem habilitar a suÃ­te PostgreSQL opcional): 200 testes aprovados, 2 testes de integraÃ§Ã£o ignorados por configuraÃ§Ã£o; 28 suÃ­tes aprovadas.
- Cobertura: 84,64% statements; 87,26% linhas; 79,49% branches; 91,58% funÃ§Ãµes.
- CheckoutService: 100% statements/linhas/funÃ§Ãµes.
- ConversationOrchestratorService: 100% statements/linhas/funÃ§Ãµes.
- WhatsAppOutboxService: 95,45% statements e 96,29% linhas.
- CatalogService: 93,67% statements e 95,65% linhas.
- Triage repository Prisma: 94% statements e 93,61% linhas.
- StripeWebhookService: 79,91% statements e 85,92% linhas.
- A execuÃ§Ã£o completa npm run validate com integraÃ§Ã£o PostgreSQL habilitada deve continuar sendo o gate final apÃ³s qualquer alteraÃ§Ã£o adicional.

### Ainda pendente para concluir o MVP

- Homologar Stripe com chaves de teste, eventos reais de webhook e cenÃ¡rios de reenvio/ordem de eventos.
- Homologar Meta WhatsApp em HTTPS com nÃºmero, token, App Secret, templates e callbacks de entrega.
- Configurar e monitorar worker/agendador da outbox; testar 429/5xx/timeouts e duplicidade externa em ambiente Meta.
- Implementar rate limiting/WAF de borda e monitoramento/alertas.
- Concluir biblioteca editorial, ofertas comerciais e conteÃºdo inicial do Clube/Premium.
- Conectar provedor de IA, base de conhecimento aprovada e onboarding automatizado.
- Publicar polÃ­ticas LGPD, retenÃ§Ã£o/exclusÃ£o e documentos comerciais.
- Executar restore de backup, revisÃ£o de seguranÃ§a, deploy/rollback e aprovaÃ§Ã£o operacional.
- Checkout permanece desabilitado (CHECKOUT_ENABLED=false); nenhuma cobranÃ§a, mensagem real ou publicaÃ§Ã£o foi executada nesta etapa.

Progresso ponderado do backlog em 24/11/2026: 30 concluidos, 5 parciais e 29 abertos (total 64). Criterio: concluido=1, parcial=0,5, aberto=0; conclusao ponderada=50,8%. Este indicador mede o escopo do backlog, nao cobertura de testes nem prontidao de producao.

## AtualizaÃ§Ã£o tÃ©cnica â€” 24/11/2026 (continuaÃ§Ã£o WhatsApp)

- [x] Callbacks Meta sent/delivered/read/failed processados com assinatura HMAC existente, correlaÃ§Ã£o por providerMessageId, proteÃ§Ã£o contra eventos atrasados e preservaÃ§Ã£o dos metadados da outbox.
- [x] Limite de 100 itens aplicado Ã  soma de mensagens inbound e callbacks de status por payload.
- [x] Script `scripts/process-whatsapp-outbox.ps1` preparado para execuÃ§Ã£o pelo Agendador de Tarefas do Windows; exige chave via variÃ¡vel de ambiente e HTTPS para endpoints remotos.
- [ ] Criar e monitorar a tarefa agendada no ambiente de homologaÃ§Ã£o; validar a operaÃ§Ã£o com credenciais Meta de teste.
- [x] Gate local apÃ³s as alteraÃ§Ãµes: lint e build aprovados; 205 testes Jest aprovados, 2 ignorados por configuraÃ§Ã£o; 3 testes E2E aprovados; Prisma validate aprovado.
- Nenhuma tarefa agendada foi ativada, nenhum webhook pÃºblico foi configurado e nenhuma mensagem real foi enviada.

- [x] AtualizaÃ§Ã£o concorrente de callbacks protegida por compare-and-swap e retry curto para cobrir o intervalo entre a resposta da Meta e o commit local do `wamid`.
- [x] Inbox durÃ¡vel para callbacks Meta desconhecidos: persistÃªncia idempotente em `webhook_events`, retenÃ§Ã£o de Ã³rfÃ£os com `processedAt=null` e reconciliaÃ§Ã£o apÃ³s persistÃªncia do `wamid` via worker da outbox.
- [ ] Ativar e monitorar o worker externo em homologaÃ§Ã£o; sem agendador ativo, eventos Ã³rfÃ£os ficam armazenados e aguardam a prÃ³xima execuÃ§Ã£o de `processBatch`.

## AtualizaÃ§Ã£o tÃ©cnica â€” 24/11/2026 (n8n local)

- [x] n8n Community local instalado no Docker Desktop, publicado somente em 127.0.0.1:5678, com volume persistente e encryption key local.
- [x] API NestJS configurada para escutar na interface do host e INTERNAL_API_KEY forte gerada no ambiente local; chave nÃ£o versionada e .env continua ignorado pelo Git.
- [x] Regra de firewall Windows criada para restringir a porta 3000 Ã s sub-redes Docker usadas pelo n8n.
- [x] ComunicaÃ§Ã£o n8n â†’ API confirmada com resposta 401 para chave invÃ¡lida (prova de conectividade e validaÃ§Ã£o do guard sem executar processamento).
- [x] Readiness real da API e PostgreSQL validada em GET /api/v1/health/ready (HTTP 200).
- [x] Workflow Treinador Ruan - WhatsApp Outbox Worker criado com Schedule Trigger a cada minuto, POST autenticado e retry limitado; permanece inativo para evitar envio acidental.
- [x] Workflow Treinador Ruan - API Health Monitor criado com Schedule Trigger a cada cinco minutos e GET de readiness; permanece inativo.
- [x] Script scripts/start-local-stack.ps1 criado para iniciar API compilada e n8n local com validaÃ§Ã£o de readiness, sem ativar workflows.
- [ ] Validar no editor n8n o valor/header da credencial HTTP Header Auth por teste seguro; nÃ£o executar o POST de processamento enquanto houver mensagens reais na fila.
- [ ] Criar procedimento de inicializaÃ§Ã£o no logon e monitoramento de processo para operaÃ§Ã£o contÃ­nua local.
- [ ] Homologar WhatsApp com credenciais Meta de teste, fila controlada e destinatÃ¡rio de teste antes de ativar o worker.
- [ ] Implementar alertas, backup/restore automatizado do volume n8n e polÃ­tica de retenÃ§Ã£o.

## AtualizaÃ§Ã£o tÃ©cnica â€” 24/11/2026 (hardening local)

- [x] PostgreSQL do projeto restrito a 127.0.0.1:5432; removida publicaÃ§Ã£o em todas as interfaces IPv4/IPv6.
- [x] Container PostgreSQL recriado e healthcheck healthy; API readiness HTTP 200 e dependÃªncia PostgreSQL ok.
- [x] Script opcional de registro/remoÃ§Ã£o da tarefa de inicializaÃ§Ã£o no logon criado; nÃ£o registrado nem executado.
- [ ] Validar inicializaÃ§Ã£o automÃ¡tica apÃ³s logon/reboot em sessÃ£o controlada.
- ObservaÃ§Ã£o: n8n continua em 127.0.0.1:5678; API usa firewall para permitir acesso somente Ã s sub-redes Docker configuradas.

## AtualizaÃ§Ã£o tÃ©cnica â€” 24/11/2026 (backup e recuperaÃ§Ã£o local)

- [x] Script de backup PostgreSQL custom format + volume persistente n8n com manifesto SHA-256 e ACL restrita.
- [x] RetenÃ§Ã£o configurÃ¡vel de backups locais (padrÃ£o 14 dias); diretÃ³rio backups/local ignorado pelo Git.
- [x] Backup executado com sucesso: PostgreSQL dump e arquivo do volume n8n gerados.
- [x] Integridade SHA-256 validada para ambos os arquivos.
- [x] Restore PostgreSQL testado em banco temporÃ¡rio isolado: 22 tabelas restauradas; banco temporÃ¡rio removido apÃ³s validaÃ§Ã£o.
- [x] Arquivo do volume n8n validado com leitura integral do tar.
- [ ] Preservar N8N_ENCRYPTION_KEY em gerenciador de segredos e testar restauraÃ§Ã£o funcional completa do n8n em volume isolado.
- [ ] Programar execuÃ§Ã£o recorrente do backup e cÃ³pia externa protegida (nÃ£o configurada nesta etapa).

## AtualizaÃ§Ã£o tÃ©cnica â€” 24/11/2026 (proteÃ§Ã£o da chave e agendamento de backup)

- [x] Backup passou a incluir cÃ³pia DPAPI da N8N_ENCRYPTION_KEY, vinculada Ã  conta Windows e mÃ¡quina atuais; conteÃºdo nunca Ã© exibido.
- [x] Script de restauraÃ§Ã£o DPAPI criado e testado; chave restaurada no .env.local e validada somente por presenÃ§a/tamanho.
- [x] Backup atualizado executado com manifesto contendo SHA-256 dos trÃªs artefatos.
- [x] Restore PostgreSQL em banco isolado repetido: 22 tabelas restauradas e banco temporÃ¡rio removido.
- [x] Script opcional de agendamento diÃ¡rio criado (03:15 por padrÃ£o), com instalaÃ§Ã£o/remoÃ§Ã£o explÃ­citas.
- [ ] Registrar a tarefa diÃ¡ria apÃ³s aprovaÃ§Ã£o operacional e configurar cÃ³pia externa cifrada da chave/backup.
- [x] Banco n8n restaurado em SQLite isolado; segunda instancia n8n inicializada, health endpoint aprovado e credencial descriptografada com a chave DPAPI correspondente. Arquivos temporarios removidos.

## AtualizaÃ§Ã£o tÃ©cnica â€” 24/11/2026 (restore n8n isolado)

- [x] scripts/verify-local-backup.ps1 agora extrai o arquivo n8n em diretÃ³rio temporÃ¡rio isolado e valida SQLite (PRAGMA quick_check), tabelas essenciais, presenÃ§a dos dois workflows locais e estado inativo.
- [x] VerificaÃ§Ã£o confirma presenÃ§a de payload criptografado de credenciais sem consultar nem exibir valores secretos.
- [x] VerificaÃ§Ã£o estrutural do backup 20261124-094901 concluÃ­da; backup supersedido apÃ³s correÃ§Ã£o da chave DPAPI. Backup vÃ¡lido e completo mais recente: 20261124-110625.
- [x] Backup n8n extraÃ­do em diretÃ³rio isolado, SQLite Ã­ntegro, workflows inativos, boot de segunda instÃ¢ncia isolada e descriptografia real da credencial validados com a chave DPAPI correspondente.
- Nenhum workflow foi ativado ou executado; nenhum envio Meta foi realizado.

## AtualizaÃ§Ã£o tÃ©cnica â€” 24/11/2026 (chave n8n e restore verificÃ¡vel)

- [x] Corrigida a interpolaÃ§Ã£o N8N_ENCRYPTION_KEY no docker-compose.local.yml; removida a barra invertida indevida sem alterar a chave efetiva jÃ¡ carregada pelo container.
- [x] Chave efetiva preservada durante recriaÃ§Ã£o controlada do container; comparaÃ§Ã£o SHA-256 confirmou igualdade antes/depois e n8n voltou a healthy.
- [x] VerificaÃ§Ã£o do backup agora compara a chave DPAPI do prÃ³prio backup, a chave do .env.local e a chave carregada pelo container sem revelar valores.
- [x] VerificaÃ§Ã£o usa o CLI oficial do n8n para descriptografar a credencial do banco restaurado em caminho SQLite isolado; valida estrutura e remove o arquivo temporÃ¡rio sensÃ­vel.
- [x] Backup atualizado 20261124-110625: SHA-256 dos trÃªs artefatos vÃ¡lido; PostgreSQL restaurado em banco temporÃ¡rio com 22 tabelas; SQLite Ã­ntegro; dois workflows inativos; uma credencial descriptografada com sucesso.
- [x] Script de backup agora aborta se a chave configurada divergir da chave carregada pelo n8n e remove diretÃ³rio parcial em caso de falha.
- [x] Backup supersedido com chave DPAPI divergente foi rejeitado antes do boot n8n; banco temporÃ¡rio e portas de restore foram liberados.
- Nenhum workflow ativado ou executado; nenhum envio Meta ou cobranÃ§a realizado.

## AtualizaÃ§Ã£o tÃ©cnica â€” 24/11/2026 (boot isolado do n8n)

- [x] scripts/verify-local-backup.ps1 inicia uma segunda instÃ¢ncia n8n usando somente o SQLite extraÃ­do do backup, diretÃ³rio de usuÃ¡rio separado e portas internas temporÃ¡rias (17891/17892), sem publicar portas no host.
- [x] VerificaÃ§Ã£o bloqueia o boot isolado se qualquer workflow do backup estiver ativo.
- [x] Health endpoint da instÃ¢ncia restaurada respondeu com sucesso; CLI exportou e descriptografou a credencial restaurada sem exibir valores.
- [x] Processo temporÃ¡rio, banco extraÃ­do, logs e arquivo com dados descriptografados removidos pelo bloco finally.
- Nenhum workflow foi ativado, nenhum envio Meta executado e a instÃ¢ncia n8n operacional permaneceu healthy.

## Atualizacao tecnica â€” 24/11/2026 (validacao de ambiente e seguranca)

- [x] Validacao centralizada de configuracao no startup: ambiente, porta, host, URL PostgreSQL, chaves internas/administrativas, Stripe, Meta e URLs HTTPS do checkout.
- [x] Testes unitarios para configuracoes validas/inseguras, pares de credenciais, flags, ambiente de producao e formatos de identificadores externos.
- [x] Runbook `docs/SECURITY_OPERATIONS.md` com superficie de rede, webhooks, abuso de checkout, privacidade, incidentes e recuperacao.
- [x] Risco de sobrescrita de dados de cadastros existentes mitigado: o checkout reutiliza o cadastro por telefone sem alterar perfil ou consentimentos; onboarding posterior valida token HMAC e remetente no WhatsApp.
- [ ] Rate limiting/WAF distribuido e homologacao real do token HMAC com a Meta ainda precisam ser concluÃ­dos antes de expor checkout.
- [x] Matriz de seguranca da API criada em `docs/API_SECURITY_MATRIX.md`, com inventario de autenticacao e limites de exposicao das rotas atuais.

## AtualizaÃ§Ã£o tÃ©cnica â€” 24/11/2026 (integridade de vÃ­nculo Stripe)

- [x] AssociaÃ§Ã£o de cliente Stripe ao cadastro local protegida contra sobrescrita de um `stripeCustomerId` jÃ¡ vinculado a outra conta.
- [x] AtualizaÃ§Ã£o do vÃ­nculo usa compare-and-set no banco (`updateMany` com condiÃ§Ã£o explÃ­cita) e relÃª o registro para confirmar o resultado apÃ³s concorrÃªncia.
- [x] Fluxo de conclusÃ£o de checkout reutiliza a mesma rotina segura de associaÃ§Ã£o; conflitos falham de forma recuperÃ¡vel para reconciliaÃ§Ã£o, sem trocar a identidade financeira do cliente.
- [x] Testes cobrem vÃ­nculo inicial, idempotÃªncia do vÃ­nculo existente e rejeiÃ§Ã£o de conflito entre clientes Stripe.
- Nota: nÃ£o habilita checkout; homologaÃ§Ã£o Meta do token HMAC, rate limiting/WAF e homologaÃ§Ã£o Stripe continuam bloqueadores.

## AtualizaÃ§Ã£o tÃ©cnica â€” 24/11/2026 (integridade de vÃ­nculo Stripe)

- [x] AssociaÃ§Ã£o de cliente Stripe ao cadastro local protegida contra sobrescrita de um `stripeCustomerId` jÃ¡ vinculado a outra conta.
- [x] AtualizaÃ§Ã£o do vÃ­nculo usa compare-and-set no banco (`updateMany` com condiÃ§Ã£o explÃ­cita) e relÃª o registro para confirmar o resultado apÃ³s concorrÃªncia.
- [x] Fluxo de conclusÃ£o de checkout reutiliza a mesma rotina segura de associaÃ§Ã£o; conflitos falham de forma recuperÃ¡vel para reconciliaÃ§Ã£o, sem trocar a identidade financeira do cliente.
- [x] Testes cobrem vÃ­nculo inicial, idempotÃªncia do vÃ­nculo existente e rejeiÃ§Ã£o de conflito entre clientes Stripe.
- Nota: nÃ£o habilita checkout; homologaÃ§Ã£o Meta do token HMAC, rate limiting/WAF e homologaÃ§Ã£o Stripe continuam bloqueadores.

## AtualizaÃ§Ã£o tÃ©cnica â€” 24/11/2026 (concorrÃªncia de vÃ­nculo Stripe)

- [x] Teste de corrida entre webhooks: quando outro processo vincula primeiro um `stripeCustomerId` diferente, o segundo evento falha de forma recuperÃ¡vel e nÃ£o sobrescreve a associaÃ§Ã£o.
- [x] Teste para cliente local inexistente; o serviÃ§o retorna ausÃªncia de vÃ­nculo sem tentar gravar.
- [x] Gate completo apÃ³s os novos cenÃ¡rios: 231 testes Jest aprovados, 2 ignorados, 3 E2E aprovados, lint/build/Prisma validate aprovados.
- [x] Cobertura atualizada: 85,09% statements, 80,93% branches, 91,34% functions e 87,90% lines; serviÃ§o Stripe em 80,75% statements.
- ObservaÃ§Ã£o: o percentual ponderado do backlog principal permanece 50,8%; testes e documentaÃ§Ã£o adicionais nÃ£o alteraram o nÃºmero de entregÃ¡veis concluÃ­dos no checklist principal.

## AtualizaÃ§Ã£o tÃ©cnica â€” 24/11/2026 (idempotÃªncia Stripe)

- [x] Tratamento de `P2002` nÃ£o presume mais que qualquer conflito de unicidade seja webhook duplicado.
- [x] ApÃ³s conflito, o serviÃ§o consulta fora da transaÃ§Ã£o o identificador composto exato (`provider=stripe` + `providerEventId`); sÃ³ confirma duplicidade quando o evento jÃ¡ foi efetivamente persistido.
- [x] Testes cobrem concorrÃªncia de entrega duplicada e conflito de unicidade sem evento Stripe persistido, preservando a falha original para retry/diagnÃ³stico.
- [x] Testes focados do Stripe (40 cenÃ¡rios), ESLint e build passaram apÃ³s a alteraÃ§Ã£o.

- Gate completo apÃ³s hardening da idempotÃªncia Stripe: 233 testes Jest aprovados, 2 ignorados, 3 E2E aprovados; lint, build e Prisma validate aprovados.
- Cobertura consolidada: 85,31% statements, 81,19% branches, 91,34% functions e 88,12% lines. StripeWebhookService: 82,15% statements, 72,41% branches, 100% functions e 87,73% lines.

## RepriorizaÃ§Ã£o de lanÃ§amento â€” 24/11/2026

**Escopo vigente:** Stripe + Treino Essencial (R$ 27,90, pagamento Ãºnico) + prazo acelerado. Clube e Premium estÃ£o fora do caminho crÃ­tico.

- [x] Checkout e catÃ¡logo pÃºblico limitados ao cÃ³digo TREINO-ESSENCIAL.
- [x] Checkout reutiliza cadastro existente sem sobrescrever nome, e-mail ou consentimentos; onboarding WhatsApp pÃ³s-pagamento valida token HMAC e telefone remetente, sem OTP. `Idempotency-Key` UUID v4 e fingerprint HMAC impedem pedidos duplicados em retries e payload divergente.
- [x] RegressÃ£o automatizada para escopo do produto e telefone existente.
- [x] Gate completo apÃ³s as alteraÃ§Ãµes: lint, 235 testes Jest aprovados (2 ignorados), 3 E2E, build e Prisma validate.
- [ ] Confirmar Price ID do Essencial em Stripe TEST e homologar checkout/webhook; nenhuma chave live.
- [ ] Publicar de forma controlada as versÃµes v1 aprovadas e criar os vÃ­nculos de acesso do Essencial.
- [ ] Definir e validar matriz de triagem para objetivo, local, nÃ­vel/experiÃªncia e disponibilidade.
- [ ] Homologar o token HMAC de onboarding com remetente vinculado ao pedido na Meta; nÃ£o exigir OTP no fluxo pÃ³s-pagamento.
- [ ] Rate limiting/WAF, antifraude e monitoramento antes de exposiÃ§Ã£o pÃºblica.
- [ ] Validar entrega MFIT e procedimento manual de suporte/reembolso.
- [ ] Aprovar termos, privacidade, consentimentos e retenÃ§Ã£o.
- [ ] Manter CHECKOUT_ENABLED=false atÃ© autorizaÃ§Ã£o explÃ­cita do responsÃ¡vel.

**DiagnÃ³stico de catÃ¡logo local:** 16 protocolos revisados como APPROVED e com URL MFIT preenchida; contudo, os 16 protocolos e suas versÃµes v1 estÃ£o em DRAFT, sem versÃ£o atual publicada. O produto Essencial tambÃ©m estÃ¡ DRAFT e nÃ£o possui vÃ­nculos ProductProtocolAccess. A prontidÃ£o comercial nÃ£o deve ser calculada como concluÃ­da apenas pela existÃªncia de cadastro ou Price ID.

## Auditoria da matriz do Essencial â€” 24/11/2026

- [x] Matriz de 16 protocolos criada em `docs/ESSENTIAL_PROTOCOL_MATRIX.md`, com objetivo, local, divisÃ£o, perfil, trilha, estado da versÃ£o v1 e link MFIT.
- [x] Confirmado no banco: 16/16 versÃµes v1 com revisÃ£o APPROVED e URL MFIT HTTPS; 0/16 publicadas/atuais; 0/16 protocolos legados ACTIVE; 0 vÃ­nculos ProductProtocol para o Essencial.
- [x] Identificada divergÃªncia documental: HPA-008 estÃ¡ APPROVED no banco, mas `docs/DECISIONS.md` ainda exige revisÃ£o tÃ©cnica; HPA-009 tambÃ©m tem conferÃªncia tÃ©cnica adicional documentada.
- [x] Identificado gap de escopo: ADR-006 exige experiÃªncia e disponibilidade semanal, mas o DTO/polÃ­tica atual sÃ³ recebem objetivo, local e divisÃ£o opcional.
- [ ] Reconciliar aprovaÃ§Ã£o de HPA-008 e observaÃ§Ã£o tÃ©cnica de HPA-009 antes de incluÃ­-los em qualquer publicaÃ§Ã£o.
- [ ] Definir opÃ§Ãµes e regras determinÃ­sticas para experiÃªncia e disponibilidade; nÃ£o inferir frequÃªncia semanal a partir da divisÃ£o ABC/ABCD/ABCDE.
- [ ] Atualizar triagem, persistÃªncia e testes apÃ³s aprovaÃ§Ã£o da matriz de decisÃ£o.
- [ ] Publicar apenas os protocolos explicitamente aprovados para a oferta Essencial e associÃ¡-los ao produto.

## AtualizaÃ§Ã£o tÃ©cnica â€” triagem e auditoria individual dos protocolos (24/11/2026)

- [x] DTO/domÃ­nio/persistÃªncia agora coletam, validam e armazenam `experience` e `weeklyAvailability`, alÃ©m de objetivo/local e divisÃ£o opcional.
- [x] PolÃ­tica de seleÃ§Ã£o fail-closed: enquanto os metadados de elegibilidade por protocolo nÃ£o estiverem completos, a submissÃ£o permanece `AWAITING_PROTOCOL`, sem protocolo selecionado e sem concessÃ£o de acesso.
- [x] Matriz individual atualizada em `docs/ESSENTIAL_PROTOCOL_MATRIX.md` para os 16 protocolos, separando classificaÃ§Ã£o de experiÃªncia sustentada pelas fontes e disponibilidade semanal ainda nÃ£o verificada.
- [x] ReconciliaÃ§Ã£o documental: a confirmaÃ§Ã£o do treinador registrada em 23/11/2026 informa revisÃ£o tÃ©cnica concluÃ­da e aprovaÃ§Ã£o das 16 versÃµes v1; a divergÃªncia antiga de HPA-008/HPA-009 fica registrada como histÃ³rico, nÃ£o como status atual.
- [ ] Conferir no material autenticado MFIT a frequÃªncia semanal explÃ­cita de cada protocolo e registrar evidÃªncia por cÃ³digo.
- [ ] Definir regra para experiÃªncia INTERMEDIATE e perfil mÃ­nimo de CAS-001; nÃ£o hÃ¡ classificaÃ§Ã£o explÃ­cita nas fontes atuais.
- [ ] SÃ³ depois aprovar a matriz final e habilitar seleÃ§Ã£o determinÃ­stica, publicaÃ§Ã£o e vÃ­nculo ao produto mediante autorizaÃ§Ã£o operacional.
- Gate completo apÃ³s a implementaÃ§Ã£o da triagem: lint, 242 testes Jest aprovados, 2 ignorados, 3 E2E aprovados, build NestJS e Prisma validate aprovados.
- O progresso ponderado principal do backlog permanece 50,8%; esta atualizaÃ§Ã£o nÃ£o altera a contagem-base de entregÃ¡veis.

## EvidÃªncia dos 16 PDFs MFIT recebidos â€” 24/11/2026

- [x] Os 16 links foram baixados com sucesso e tiveram o texto extraÃ­do para auditoria; matriz atualizada em `docs/ESSENTIAL_PROTOCOL_MATRIX.md`.
- [x] FrequÃªncia semanal explÃ­cita: NÃƒO INFORMADA em todos os 16 PDFs. A contagem de sessÃµes por arquivo foi registrada separadamente e nÃ£o Ã© convertida em dias/semana.
- [x] RÃ³tulos observados: EMG-001 a EMG-003 = Iniciante; HPA-001 a HPA-006 = AdaptaÃ§Ã£o; HPA-007, HPA-008, HPA-010, HPA-011 e HPA-012 = AvanÃ§ado; HPA-009 = IntermediÃ¡rio apesar do tÃ­tulo AvanÃ§ado; CAS-001 = IntermediÃ¡rio.
- [x] DivergÃªncia HPA-009 registrada para decisÃ£o do treinador; a categoria AdaptaÃ§Ã£o nÃ£o Ã© automaticamente convertida em BEGINNER.
- [ ] Definir se AdaptaÃ§Ã£o equivale a BEGINNER ou exige categoria prÃ³pria; confirmar a classificaÃ§Ã£o final de HPA-009.
- [ ] Definir regra de frequÃªncia semanal por protocolo a partir da prescriÃ§Ã£o do treinador. NÃ£o hÃ¡ suporte nos PDFs para preencher a disponibilidade.
- A triagem continua fail-closed em AWAITING_PROTOCOL; sem seleÃ§Ã£o e sem concessÃ£o de acesso atÃ© essas decisÃµes.

### AtualizaÃ§Ã£o â€” matriz tÃ©cnica dos protocolos (24/11/2026)

- [x] ClassificaÃ§Ã£o tÃ©cnica proposta e aplicada como metadado derivado no catÃ¡logo para os 16 protocolos.
- [x] SeparaÃ§Ã£o entre nÃ­vel tÃ©cnico, divisÃ£o/quantidade de sessÃµes e frequÃªncia semanal.
- [x] FunÃ§Ã£o de rotaÃ§Ã£o cÃ­clica para 2â€“6 dias, exigindo nÃºmero exato de dias.
- [ ] Homologar regra de recuperaÃ§Ã£o para Fullbody e validar a distribuiÃ§Ã£o com o treinador antes de habilitar seleÃ§Ã£o automÃ¡tica.
- [ ] Confirmar visualmente a divergÃªncia de subtÃ­tulo de EMG-003 antes de publicaÃ§Ã£o.

A seleÃ§Ã£o continua bloqueada e nenhum acesso foi concedido.

### FrequÃªncia exata e seguranÃ§a Fullbody â€” 24/11/2026

- [x] Substituir disponibilidade semanal categÃ³rica por `trainingDays` (2â€“6 dias exatos).
- [x] Persistir dias exatos na triagem e na auditoria.
- [x] Bloquear Fullbody na seleÃ§Ã£o automÃ¡tica atÃ© homologar recuperaÃ§Ã£o.
- [ ] Definir e aprovar protocolo de recuperaÃ§Ã£o para Fullbody e repetiÃ§Ã£o de sessÃµes por divisÃ£o.
- [ ] Reavaliar habilitaÃ§Ã£o da seleÃ§Ã£o automÃ¡tica somente apÃ³s homologaÃ§Ã£o e testes de integraÃ§Ã£o.

## AtualizaÃ§Ã£o tÃ©cnica â€” idempotÃªncia HTTP e confiabilidade operacional (25/11/2026)

- [x] Exigir Idempotency-Key UUID v4 em POST /checkout/sessions.
- [x] Persistir chave Ãºnica e fingerprint HMAC-SHA256 do payload no pedido, com separaÃ§Ã£o de domÃ­nio e segredo do checkout.
- [x] Recuperar a mesma Stripe Session em retries; rejeitar payload diferente com 409 e tratar sessÃ£o expirada com 410.
- [x] Manter pedido PENDING quando Stripe ou persistÃªncia local falhar, permitindo recuperaÃ§Ã£o com a mesma chave sem criar outra tentativa.
- [x] Atualizar frontend para preservar chave em retries, gerar outra quando o payload muda e limpar estado ao concluir ou expirar checkout.
- [x] Recuperar processamento de IA em webhook duplicado; evitar nova chamada OpenAI quando jÃ¡ existe resposta na outbox.
- [x] Limitar histÃ³rico e base de conhecimento enviados ao modelo, validar a mensagem inbound referenciada e sanitizar erros do provedor.
- [x] Auditar alteraÃ§Ãµes da base de conhecimento WhatsApp na mesma transaÃ§Ã£o serializÃ¡vel.
- [x] CI com PostgreSQL efÃªmero, deploy de migrations e teste de integraÃ§Ã£o para unicidade da chave de checkout.
- [ ] Implementar rate limiting/WAF distribuÃ­do, homologar Stripe TEST e Meta, revisar antifraude e concluir compra/entrega ponta a ponta.
- [ ] Manter CHECKOUT_ENABLED=false atÃ© aprovaÃ§Ã£o comercial e operacional explÃ­cita.

## Current CRM and AI implementation - 25/11/2026

- Implemented: landing-page lead capture, UTM/fbclid attribution, explicit marketing consent, checkout lead association and paid conversion status.
- Implemented: internal CRM list/status endpoints, Commercial/Support/Onboarding/Retention routing and verified order/access context.
- Implemented: persistent AI usage ledger with cached token counts, model-specific estimated cost and protected provider aggregation.
- Test database treinador_ruan_test is up to date at 23 migrations. Development database treinador_ruan has two additive CRM/AI migrations pending; production remains untouched.
- Pending: admin CRM UI, live provider/Meta homologation, official WhatsApp number, privacy/legal approval, production migration and controlled release.

## EvoluÃ§Ã£o dos trÃªs planos â€” especificaÃ§Ã£o pÃ³s-MVP (26/11/2026)

A especificaÃ§Ã£o de produto, jornada, arquitetura, eventos, indicadores, seguranÃ§a e rollout estÃ¡ em `docs/THREE_PLAN_LIFECYCLE_SPEC.md`.

**NÃ£o altera a prioridade vigente:** o primeiro lanÃ§amento continua restrito ao Treino Essencial. Clube e Consultoria Premium permanecem bloqueados atÃ© prontidÃ£o real da entrega e aprovaÃ§Ã£o comercial/operacional.

### P0 â€” lanÃ§amento atual

- [ ] Resolver blockers de publicaÃ§Ã£o e elegibilidade do catÃ¡logo Essencial conforme `docs/RELEASE_GATE.md`; nÃ£o publicar/ativar automaticamente.
- [ ] Homologar CAS-001 e critÃ©rios tÃ©cnicos pendentes com o treinador.
- [ ] Concluir gates de Stripe TEST, seguranÃ§a, jurÃ­dico, consentimento e entrega ponta a ponta.
- [ ] Manter checkout desabilitado atÃ© autorizaÃ§Ã£o explÃ­cita.

### P1 â€” preparaÃ§Ã£o do Clube (pÃ³s-MVP)

- [ ] Preparar biblioteca inicial e calendÃ¡rio editorial revisado.
- [ ] Validar ciclo de assinatura, inadimplÃªncia, cancelamento, reembolso e acesso por perÃ­odo pago.
- [ ] Implementar publicaÃ§Ã£o de conteÃºdo e comunicaÃ§Ã£o editorial apÃ³s auditoria dos modelos existentes.

### P1 â€” preparaÃ§Ã£o da Consultoria Premium (pÃ³s-MVP)

- [ ] Definir capacidade, agenda, roteiro de avaliaÃ§Ã£o, SLA e processo de suporte.
- [ ] Implementar check-in semanal com fila de revisÃ£o humana.
- [ ] Implementar reavaliaÃ§Ã£o de oito semanas e controle de ajuste mensal.
- [ ] Definir relatÃ³rio mensal apenas apÃ³s aprovaÃ§Ã£o do escopo comercial.

### P2 â€” retenÃ§Ã£o e otimizaÃ§Ã£o

- [ ] Avaliar mÃ©tricas de engajamento sem dados clÃ­nicos.
- [ ] Implementar recomendaÃ§Ã£o contextual de upgrade com consentimento e opÃ§Ã£o de recusa.
- [ ] Implementar recuperaÃ§Ã£o de pagamento/renovaÃ§Ã£o baseada exclusivamente em eventos confirmados.

As tarefas pÃ³s-MVP nÃ£o autorizam criar telas, dashboards complexos, microserviÃ§os, ativar produtos ou iniciar cobranÃ§a antes da validaÃ§Ã£o comercial do lanÃ§amento atual.

## AtualizaÃ§Ã£o consolidada de execuÃ§Ã£o â€” 27/11/2026

Esta seÃ§Ã£o prevalece sobre observaÃ§Ãµes anteriores de status operacional quando houver divergÃªncia:

- [x] 16 protocolos legados ACTIVE/APPROVED; 16 versÃµes PUBLISHED/APPROVED/CURRENT e 16 associaÃ§Ãµes de sÃ©ries verificadas. O produto TREINO-ESSENCIAL permanece DRAFT por decisÃ£o operacional; preflight read-only apresenta somente o blocker intencional `ESSENTIAL_PRODUCT_NOT_ACTIVE`.
- [x] Token HMAC de triagem pÃ³s-pagamento, formulÃ¡rio pÃºblico, rate limit, validaÃ§Ã£o de pedido PAID e matcher determinÃ­stico implementados; atribuiÃ§Ã£o, acesso e Journey sÃ£o transacionais.
- [x] Stripe Sandbox CLI autorizada somente em modo test; Product/Price de homologaÃ§Ã£o criados. Ainda falta vincular Price ao banco de teste, configurar secrets locais, webhook endpoint e executar cenÃ¡rios de checkout.
- [x] Gateway de IA, roteador de agentes, ferramentas com allowlist, qualificaÃ§Ã£o comercial determinÃ­stica, sincronizaÃ§Ã£o CRM e ledger de custo implementados no cÃ³digo.
- [x] Outbox, validaÃ§Ã£o de opt-in/out, janela Meta, retry/dead-letter e callbacks de entrega implementados. Os workers de envio continuam desabilitados por padrÃ£o e a Meta externa nÃ£o foi homologada.
- [x] Fila inbound com retry/backoff/jitter, alertas, sanitizaÃ§Ã£o de erros e encerramento gracioso; callbacks Meta com tolerÃ¢ncia de clock skew de cinco minutos.
- [x] Helmet protege arquivos estÃ¡ticos; pÃ¡gina pÃ³s-checkout valida respostas e restringe links externos a `https://wa.me`.
- [~] Continuidade comercial apÃ³s revisÃ£o de saÃºde precisa ser concluÃ­da usando somente dados nÃ£o clÃ­nicos sanitizados; conteÃºdo clÃ­nico nÃ£o pode ser encaminhado a provider IA.
- [ ] Configurar e executar homologaÃ§Ã£o ponta a ponta Stripe Sandbox, incluindo order PAID, Journey, triagem, entitlement e recuperaÃ§Ã£o.
- [ ] Integrar entrega MFIT ao fluxo apÃ³s triagem, condicionada a consentimento e janela/template Meta aplicÃ¡vel.
- [ ] Configurar Meta Sandbox e homologar inbound, envio, callbacks, opt-out, retries e falhas.
- [ ] Finalizar reembolsos/recuperaÃ§Ã£o, retenÃ§Ã£o, WAF/rate limiting de borda, observabilidade externa, RPO/RTO, revisÃ£o jurÃ­dica e checklist de release.

ValidaÃ§Ã£o completa de 27/11/2026: `npm run validate` aprovado; 654 testes Jest passaram, 16 foram ignorados; 6 testes E2E passaram; Prettier, ESLint, build NestJS, Prisma validate, JavaScript syntax e diff check aprovados. Checkout continua disabled; nenhuma operaÃ§Ã£o Live, migration, deploy, commit ou mensagem real executada.

## Health handoff classifier update - 27/11/2026

- [x] Extend deterministic handoff signals for additional explicit medical-condition and postpartum disclosures.
- [x] Cover explicit denials for the newly recognized conditions with regression tests.
- [x] Keep clinical content outside the AI-provider context; positive signals continue to require human review.
- [ ] Validate classifier coverage with approved real-world, non-identifying test scenarios before external homologation.

- [x] AI tool-enabled fallback now shares a single 25-second end-to-end deadline instead of restarting a full timeout for each provider.

## Meta CAPI and worker lifecycle hardening - 27/11/2026

- [x] Require explicit `events_received > 0` confirmation before marking Meta Purchase or lead events as sent.
- [x] Exclude upstream Meta response bodies from logs and persisted error text.
- [x] Re-check current customer consent immediately before Meta lead-event delivery.
- [x] Make lead-event SENT/RETRY transitions conditional on the row remaining PROCESSING, preserving concurrent opt-out cancellation.
- [x] Await active Meta lead-event and operations-alert evaluation cycles during graceful shutdown.
- [ ] Validate opt-out behavior and event deduplication under concurrent PostgreSQL workers in the isolated integration environment.

- [x] Extend Stripe webhook queue error sanitization to Bearer, access/refresh tokens, client secrets and authorization headers.

ValidaÃ§Ã£o adicional de 27/11/2026 apÃ³s hardening do WhatsApp Outbox: `npm run validate` aprovado; 664 testes Jest passaram, 16 foram ignorados; E2E 6/6; Prettier, ESLint, build NestJS e Prisma validate aprovados. O retry do Outbox agora usa backoff exponencial com jitter determinÃ­stico por mensagem, limitado a uma hora; erros persistidos redigem credenciais adicionais.

AtualizaÃ§Ã£o de 27/11/2026 â€” isolamento do contexto clÃ­nico:

- [x] Bloquear mensagens inbound com sinais de saÃºde combinados a pedido humano antes de chamar IA.
- [x] Filtrar histÃ³rico por conteÃºdo e intenÃ§Ã£o, impedindo que mensagens clÃ­nicas classificadas incorretamente entrem no contexto do modelo.
- [x] Projetar qualificaÃ§Ã£o comercial via allowlist de enums; omitir marcadores de revisÃ£o de saÃºde e campos desconhecidos/livres do prompt.
- [x] Cobertura de regressÃ£o para intenÃ§Ã£o mista, histÃ³rico contaminado e retomada apÃ³s handoff humano.
- [ ] Homologar Meta Sandbox e validar cenÃ¡rios controlados com revisÃ£o humana; sem envio real nesta etapa.

ValidaÃ§Ã£o completa de 27/11/2026 apÃ³s isolamento de contexto clÃ­nico: `npm run validate` exit 0; Jest 667 aprovados / 16 ignorados (68 suÃ­tes aprovadas, 4 ignoradas); E2E 6/6; Prettier, ESLint, NestJS build e Prisma validate aprovados.


## IntegraÃ§Ã£o seletiva do Arsenal IA â€” 29/11/2026

- [x] NÃ£o importar workflows n8n brutos nem criar CRM, memÃ³ria, checkout ou motor de atendimento duplicados; NestJS/Prisma continuam como fonte de verdade.
- [x] Stripe Checkout expirado vinculado a lead cria tarefa interna idempotente de recuperaÃ§Ã£o, com revisÃ£o humana e sem envio automÃ¡tico.
- [x] Compra confirmada pelo webhook Stripe converte o lead e cancela follow-ups pendentes desse lead.
- [x] RelatÃ³rio administrativo somente leitura em GET /api/v1/admin/reports/weekly?days=7; janela de 1 a 90 dias, receitas agrupadas por moeda, recuperaÃ§Ã£o, mensagens e uso da IA.
- [ ] Adicionar interface administrativa ao relatÃ³rio semanal e visualizaÃ§Ã£o da fila de recuperaÃ§Ã£o.
- [ ] Implementar histÃ³rico e fluxo de check-ins/pÃ³s-venda #6/#8/#29 com consentimento, opt-out, frequÃªncia e revisÃ£o humana; nÃ£o inferir frequÃªncia de treino sem integraÃ§Ã£o MFIT oficial.
- [ ] Evoluir Ruan IA com RAG sobre conhecimento aprovado e dataset de avaliaÃ§Ã£o.
- [ ] Homologar integraÃ§Ã£o Instagram #11 com APIs oficiais Meta, credenciais e permissÃµes.
- [ ] Especificar programa de indicaÃ§Ã£o #9 somente apÃ³s validar conversÃ£o, atribuiÃ§Ã£o e benefÃ­cio.
- [ ] Avaliar agenda #2 somente para Consultoria Premium apÃ³s regras de disponibilidade, timezone, conflitos, reagendamento e cancelamento.

Limites mantidos: CHECKOUT_ENABLED=false; workers WhatsApp/Stripe/Meta desabilitados; nenhuma mensagem outbound real; nenhum fluxo n8n importado ou ativado; sem deploy, commit ou push. Ver docs/ARSENAL_AUTOMATION_INTEGRATION.md para o mapeamento e as decisÃµes de seguranÃ§a.
