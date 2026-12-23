# MVP comercial — backlog priorizado

**Atualizado em:** 24/11/2026

Legenda: [x] implementado e validado localmente; [~] implementado parcialmente ou aguardando integração/validação operacional; [ ] pendente. Implementação local não significa integração em produção.

## P0 — vender e entregar com segurança

### Catálogo e protocolos

- [x] Catalogar e classificar inicialmente os 16 protocolos.
- [~] Versionamento, revisão, publicação controlada, trilhas do Clube e atribuição Premium.
- [x] Revisão técnica dos 16 protocolos confirmada pelo treinador; todos aprovados no cadastro. EMG-003 classificado como condicionamento físico. Treinos MFIT preservados.
- [x] Cadastrar e conferir os 16 links MFIT definitivos em Protocol e ProtocolVersion; revisão técnica confirmada e aprovada. [~] Publicar versões de forma controlada após decisão operacional.
- [ ] Preparar biblioteca inicial e calendário editorial do Clube.
- [ ] Validar as três ofertas públicas: Essencial, Clube e Consultoria Premium.

### Checkout, pagamento e acesso

- [x] Landing page responsiva servida pela aplicação NestJS.
- [x] Catálogo público exibe somente produtos ativos/publicados.
- [x] Sessão Stripe Checkout com preço do banco, cliente, pedido e snapshot dos itens.
- [x] Suporte de código a pagamento único e assinatura mensal.
- [x] Webhook Stripe com validação de assinatura, vínculo da sessão ao pedido, pedido pago, jornada pendente, auditoria e cancelamento de sessões expiradas/falhas assíncronas.
- [x] Checkout desabilitado por padrão (CHECKOUT_ENABLED=false).
- [~] Triagem do Treino Essencial vinculada a pedido pago, com idempotência e auditoria; concessão transacional de acesso à versão MFIT vigente, publicada e aprovada implementada; falta validar entrega ponta a ponta.
- [ ] Configurar credenciais e preços reais Stripe, URLs públicas e ambiente de produção.
- [ ] Definir termos, privacidade, cancelamento, reembolso e consentimentos.
- [~] Revogação de acesso do Treino Essencial em reembolso integral/contestação e sincronização de acessos Clube/Premium implementadas. Bloqueio persistente de assinatura após reembolso integral/contestação adicionado ao schema e migration 20261123210000_stripe_subscription_access_risk_block; migration aplicada e conferida localmente. Falta validação ponta a ponta com Stripe.
- [x] Implementar onboarding WhatsApp pos-pagamento com token HMAC de 48 horas vinculado ao pedido e ao telefone; o remetente precisa corresponder ao telefone do pedido. Nao e OTP nem prova de posse antes do pagamento. O checkout preserva dados/consentimentos de cadastros existentes.
- [ ] Executar testes ponta a ponta de checkout, webhook, acesso e entrega.

### WhatsApp e atendimento

- [x] Persistência de conversas e mensagens com estados de automação e atendimento humano.
- [x] Orquestração inbound com telefone E.164, classificação de intenção e deduplicação.
- [x] Cadastro de lead como contato CRM, sem criar login nem conceder acesso.
- [x] Opt-out, pausa da automação, handoff humano e retomada explícita com auditoria.
- [x] Webhook Meta com challenge GET e assinatura HMAC SHA-256; mensagens de texto.
- [x] Outbox com idempotência, controle concorrente, recuperação de lease, retry limitado e adaptador Meta Graph API.
- [x] Callbacks Meta de status sent/delivered/read/failed, com idempotência lógica e proteção contra regressão de estado.
- [x] Endpoint interno de processamento protegido por INTERNAL_API_KEY.
- [x] Migration 20261123200000_whatsapp_outbox aplicada e conferida no banco local; o banco operacional de desenvolvimento e o banco isolado de testes permanecem separados.
- [ ] Configurar app, número, token e webhook oficiais da Meta; homologar.
- [~] Script PowerShell para acionar a outbox preparado; ainda falta criar tarefa agendada, configurar conta de serviço e monitorar falhas no ambiente.
- [ ] Implementar templates aprovados, status de entrega e rate limiting.
- [~] Timestamps inbound/opt-out monotônicos e auditoria de takeover transacional implementados; semântica at-least-once do provedor e concorrência externa de envio ainda exigem homologação.
- [ ] Criar painel interno seguro para atendimento humano.

## P1 — Personal Trainer IA

- [x] Prompt builder com identidade Treinador Ruan, transparência sobre IA, limites de segurança e proteção contra prompt injection.
- [ ] Conectar provedor de IA com segredo protegido, timeout, limites e observabilidade.
- [ ] Implementar base de conhecimento comercial versionada e aprovada.
- [ ] Usar contexto verificado do backend; IA não pode inventar preço, pagamento, acesso ou link MFIT.
- [ ] Conectar respostas aprovadas à outbox com validação e bloqueio por opt-out/handoff.
- [ ] Implementar onboarding pós-compra e instruções do MFIT.
- [ ] Implementar perfil mínimo, consentimento e minimização de dados.
- [ ] Implementar check-ins consentidos, com limites de frequência e interrupção após resposta.
- [ ] Encaminhar dor, lesão, sintomas, reclamações e questões clínicas para atendimento humano.

## P2 — retenção e otimização

- [ ] Check-ins em 7/15/30 dias, até três tentativas e interrupção após resposta.
- [ ] Segmentação por produto, estágio e engajamento.
- [ ] Recuperação de checkout abandonado conforme consentimento.
- [ ] Recuperação de alunos inativos, recompra, ofertas complementares e renovação.
- [ ] Painel de receita, conversão, reembolso, entrega e retenção.
- [ ] Fluxos n8n versionados, se mantidos como camada externa.

## Segurança, operação e qualidade

- [x] Proteção administrativa do catálogo por CATALOG_ADMIN_API_KEY.
- [x] Proteção de endpoints internos por INTERNAL_API_KEY.
- [x] Segredos por variáveis de ambiente; .env não deve ser versionado.
- [x] Testes automatizados de serviços, políticas, webhooks, triagem, repositórios e controllers; cobertura global medida e validada.
- [ ] Rate limiting, monitoramento, alertas e retenção de dados.
- [ ] Testes de concorrência, falhas externas, retries e recuperação de worker.
- [x] Backup e procedimento de restore testado.
- [ ] Homologação de segurança antes de expor a API publicamente.

## Critérios de aceite do MVP

1. Compra confirmada concede um único acesso elegível.
2. Webhooks duplicados ou fora de ordem não duplicam pedidos, acessos ou entregas.
3. Pagamento pendente, cancelado, reembolsado ou contestado não concede acesso novo.
4. Links MFIT vêm do protocolo associado ao item comprado, nunca da IA.
5. Falha no WhatsApp mantém entrega rastreável para retry sem alterar pagamento.
6. Cliente pode pedir atendimento humano e interromper mensagens automatizadas.
7. Mudanças financeiras, de acesso e atendimento são auditáveis.
8. Segredos nunca aparecem em logs, código-fonte ou browser.
9. Automação não responde questões clínicas nem envia mensagens fora da janela sem template aprovado.
10. Checkout e envio real permanecem desabilitados até homologação.

## Fora do MVP

- Aplicativo mobile próprio.
- Editor, montagem ou prescrição automática de treinos.
- Sincronização MFIT sem API oficial disponível.
- Dashboard administrativo complexo.
- Multiempresa, franquias, white-label e billing SaaS.
- Agente autônomo que altera treino ou toma decisões clínicas.

## Estado operacional conhecido

- CHECKOUT_ENABLED=false.
- Webhook e envio Meta ainda não configurados em produção.
- Banco principal de desenvolvimento e banco isolado treinador_ruan_test estão atualizados com 21 migrations. Produção não foi migrada.
- Worker depende de agendador externo e ainda não está operacional.
- Não há confirmação de deploy, commit ou push.

## Atualiza��o t�cnica � 23/11/2026 (estado local mais recente)

Esta se��o prevalece sobre observa��es operacionais anteriores deste arquivo quando houver diverg�ncia:

- [x] Migrations locais 20261123200000_whatsapp_outbox e 20261123210000_stripe_subscription_access_risk_block aplicadas; prisma migrate status indicou schema atualizado.
- [x] Bloqueio persistente por reembolso integral/contesta��es e alerta Radar; sincroniza��es posteriores n�o restauram acesso bloqueado.
- [x] Cat�logo legado e treinos de teste no MFIT validam HTTPS, dom�nio oficial desafio.mfitpersonal.com.br, sem credenciais embutidas ou porta customizada.
- [x] Outbox distingue falhas permanentes (FAILED) de falhas transit�rias; protege reuso de idempotency key ap�s altera��o de telefone.
- [x] Health readiness em GET /api/v1/health/ready executa verifica��o PostgreSQL.
- [x] Gate local: ESLint, 64 testes unit�rios, 2 E2E, build, Prisma validate e diff check aprovados.
- [ ] Homologa��o Stripe e Meta em ambiente de teste permanece pendente.
- [ ] Worker/agendador, monitoramento, rate limiting de borda, pol�tica de reten��o e restore testado permanecem pendentes.
- [ ] Checkout segue desabilitado (CHECKOUT_ENABLED=false); sem deploy, commit ou push confirmado.

## Atualização técnica — 24/11/2026

Esta atualização substitui os números de testes/cobertura e os estados de migration registrados nas seções anteriores.

### Implementado e validado localmente

- Migrations 20261123200000_whatsapp_outbox e 20261123210000_stripe_subscription_access_risk_block aplicadas; prisma migrate status confirmou o banco operacional local atualizado.
- Banco treinador_ruan_test separado, com as migrations aplicadas e testes PostgreSQL executados sem resíduos em webhook_events.
- Checkout: testes de criação de sessão, pagamento único/recorrente, normalização de cliente, validação de URLs, produto indisponível e cancelamento de pedido em falhas Stripe.
- Stripe: deduplicação, transação/rollback, assinatura, checkout, faturas, período pago, reembolso parcial/integral, disputa e bloqueio Radar com revogação imediata de acessos.
- Acesso Clube/Premium: assinatura com accessBlockedAt não consegue iniciar novo acesso; sincronizações posteriores não reativam entitlements bloqueados.
- WhatsApp: HMAC, limites de payload, parsing, duplicidade, opt-out, handoff, janela de atendimento, retry, dead-letter, recuperação de lease e sanitização de token.
- Conversas: mensagens inbound antigas não fazem lastInboundAt, lastMessageAt, lastIntent ou whatsappMarketingOptOutAt retrocederem.
- Operações de takeover/resume e seus registros de auditoria executados na mesma transação.
- MFIT: seleção de protocolo rejeita links legados com host incorreto, credenciais embutidas ou porta customizada.
- Versionamento: cálculo do próximo número dentro de transação serializável.
- Testes de repositórios Prisma, controllers e guards administrativos/internos.

### Medição automatizada mais recente

- Jest (sem habilitar a suíte PostgreSQL opcional): 200 testes aprovados, 2 testes de integração ignorados por configuração; 28 suítes aprovadas.
- Cobertura: 84,64% statements; 87,26% linhas; 79,49% branches; 91,58% funções.
- CheckoutService: 100% statements/linhas/funções.
- ConversationOrchestratorService: 100% statements/linhas/funções.
- WhatsAppOutboxService: 95,45% statements e 96,29% linhas.
- CatalogService: 93,67% statements e 95,65% linhas.
- Triage repository Prisma: 94% statements e 93,61% linhas.
- StripeWebhookService: 79,91% statements e 85,92% linhas.
- A execução completa npm run validate com integração PostgreSQL habilitada deve continuar sendo o gate final após qualquer alteração adicional.

### Ainda pendente para concluir o MVP

- Homologar Stripe com chaves de teste, eventos reais de webhook e cenários de reenvio/ordem de eventos.
- Homologar Meta WhatsApp em HTTPS com número, token, App Secret, templates e callbacks de entrega.
- Configurar e monitorar worker/agendador da outbox; testar 429/5xx/timeouts e duplicidade externa em ambiente Meta.
- Implementar rate limiting/WAF de borda e monitoramento/alertas.
- Concluir biblioteca editorial, ofertas comerciais e conteúdo inicial do Clube/Premium.
- Conectar provedor de IA, base de conhecimento aprovada e onboarding automatizado.
- Publicar políticas LGPD, retenção/exclusão e documentos comerciais.
- Executar restore de backup, revisão de segurança, deploy/rollback e aprovação operacional.
- Checkout permanece desabilitado (CHECKOUT_ENABLED=false); nenhuma cobrança, mensagem real ou publicação foi executada nesta etapa.

Progresso ponderado do backlog em 24/11/2026: 30 concluidos, 5 parciais e 29 abertos (total 64). Criterio: concluido=1, parcial=0,5, aberto=0; conclusao ponderada=50,8%. Este indicador mede o escopo do backlog, nao cobertura de testes nem prontidao de producao.

## Atualização técnica — 24/11/2026 (continuação WhatsApp)

- [x] Callbacks Meta sent/delivered/read/failed processados com assinatura HMAC existente, correlação por providerMessageId, proteção contra eventos atrasados e preservação dos metadados da outbox.
- [x] Limite de 100 itens aplicado à soma de mensagens inbound e callbacks de status por payload.
- [x] Script `scripts/process-whatsapp-outbox.ps1` preparado para execução pelo Agendador de Tarefas do Windows; exige chave via variável de ambiente e HTTPS para endpoints remotos.
- [ ] Criar e monitorar a tarefa agendada no ambiente de homologação; validar a operação com credenciais Meta de teste.
- [x] Gate local após as alterações: lint e build aprovados; 205 testes Jest aprovados, 2 ignorados por configuração; 3 testes E2E aprovados; Prisma validate aprovado.
- Nenhuma tarefa agendada foi ativada, nenhum webhook público foi configurado e nenhuma mensagem real foi enviada.

- [x] Atualização concorrente de callbacks protegida por compare-and-swap e retry curto para cobrir o intervalo entre a resposta da Meta e o commit local do `wamid`.
- [x] Inbox durável para callbacks Meta desconhecidos: persistência idempotente em `webhook_events`, retenção de órfãos com `processedAt=null` e reconciliação após persistência do `wamid` via worker da outbox.
- [ ] Ativar e monitorar o worker externo em homologação; sem agendador ativo, eventos órfãos ficam armazenados e aguardam a próxima execução de `processBatch`.

## Atualização técnica — 24/11/2026 (n8n local)

- [x] n8n Community local instalado no Docker Desktop, publicado somente em 127.0.0.1:5678, com volume persistente e encryption key local.
- [x] API NestJS configurada para escutar na interface do host e INTERNAL_API_KEY forte gerada no ambiente local; chave não versionada e .env continua ignorado pelo Git.
- [x] Regra de firewall Windows criada para restringir a porta 3000 às sub-redes Docker usadas pelo n8n.
- [x] Comunicação n8n → API confirmada com resposta 401 para chave inválida (prova de conectividade e validação do guard sem executar processamento).
- [x] Readiness real da API e PostgreSQL validada em GET /api/v1/health/ready (HTTP 200).
- [x] Workflow Treinador Ruan - WhatsApp Outbox Worker criado com Schedule Trigger a cada minuto, POST autenticado e retry limitado; permanece inativo para evitar envio acidental.
- [x] Workflow Treinador Ruan - API Health Monitor criado com Schedule Trigger a cada cinco minutos e GET de readiness; permanece inativo.
- [x] Script scripts/start-local-stack.ps1 criado para iniciar API compilada e n8n local com validação de readiness, sem ativar workflows.
- [ ] Validar no editor n8n o valor/header da credencial HTTP Header Auth por teste seguro; não executar o POST de processamento enquanto houver mensagens reais na fila.
- [ ] Criar procedimento de inicialização no logon e monitoramento de processo para operação contínua local.
- [ ] Homologar WhatsApp com credenciais Meta de teste, fila controlada e destinatário de teste antes de ativar o worker.
- [ ] Implementar alertas, backup/restore automatizado do volume n8n e política de retenção.

## Atualização técnica — 24/11/2026 (hardening local)

- [x] PostgreSQL do projeto restrito a 127.0.0.1:5432; removida publicação em todas as interfaces IPv4/IPv6.
- [x] Container PostgreSQL recriado e healthcheck healthy; API readiness HTTP 200 e dependência PostgreSQL ok.
- [x] Script opcional de registro/remoção da tarefa de inicialização no logon criado; não registrado nem executado.
- [ ] Validar inicialização automática após logon/reboot em sessão controlada.
- Observação: n8n continua em 127.0.0.1:5678; API usa firewall para permitir acesso somente às sub-redes Docker configuradas.

## Atualização técnica — 24/11/2026 (backup e recuperação local)

- [x] Script de backup PostgreSQL custom format + volume persistente n8n com manifesto SHA-256 e ACL restrita.
- [x] Retenção configurável de backups locais (padrão 14 dias); diretório backups/local ignorado pelo Git.
- [x] Backup executado com sucesso: PostgreSQL dump e arquivo do volume n8n gerados.
- [x] Integridade SHA-256 validada para ambos os arquivos.
- [x] Restore PostgreSQL testado em banco temporário isolado: 22 tabelas restauradas; banco temporário removido após validação.
- [x] Arquivo do volume n8n validado com leitura integral do tar.
- [ ] Preservar N8N_ENCRYPTION_KEY em gerenciador de segredos e testar restauração funcional completa do n8n em volume isolado.
- [ ] Programar execução recorrente do backup e cópia externa protegida (não configurada nesta etapa).

## Atualização técnica — 24/11/2026 (proteção da chave e agendamento de backup)

- [x] Backup passou a incluir cópia DPAPI da N8N_ENCRYPTION_KEY, vinculada à conta Windows e máquina atuais; conteúdo nunca é exibido.
- [x] Script de restauração DPAPI criado e testado; chave restaurada no .env.local e validada somente por presença/tamanho.
- [x] Backup atualizado executado com manifesto contendo SHA-256 dos três artefatos.
- [x] Restore PostgreSQL em banco isolado repetido: 22 tabelas restauradas e banco temporário removido.
- [x] Script opcional de agendamento diário criado (03:15 por padrão), com instalação/remoção explícitas.
- [ ] Registrar a tarefa diária após aprovação operacional e configurar cópia externa cifrada da chave/backup.
- [x] Banco n8n restaurado em SQLite isolado; segunda instancia n8n inicializada, health endpoint aprovado e credencial descriptografada com a chave DPAPI correspondente. Arquivos temporarios removidos.

## Atualização técnica — 24/11/2026 (restore n8n isolado)

- [x] scripts/verify-local-backup.ps1 agora extrai o arquivo n8n em diretório temporário isolado e valida SQLite (PRAGMA quick_check), tabelas essenciais, presença dos dois workflows locais e estado inativo.
- [x] Verificação confirma presença de payload criptografado de credenciais sem consultar nem exibir valores secretos.
- [x] Verificação estrutural do backup 20261124-094901 concluída; backup supersedido após correção da chave DPAPI. Backup válido e completo mais recente: 20261124-110625.
- [x] Backup n8n extraído em diretório isolado, SQLite íntegro, workflows inativos, boot de segunda instância isolada e descriptografia real da credencial validados com a chave DPAPI correspondente.
- Nenhum workflow foi ativado ou executado; nenhum envio Meta foi realizado.

## Atualização técnica — 24/11/2026 (chave n8n e restore verificável)

- [x] Corrigida a interpolação N8N_ENCRYPTION_KEY no docker-compose.local.yml; removida a barra invertida indevida sem alterar a chave efetiva já carregada pelo container.
- [x] Chave efetiva preservada durante recriação controlada do container; comparação SHA-256 confirmou igualdade antes/depois e n8n voltou a healthy.
- [x] Verificação do backup agora compara a chave DPAPI do próprio backup, a chave do .env.local e a chave carregada pelo container sem revelar valores.
- [x] Verificação usa o CLI oficial do n8n para descriptografar a credencial do banco restaurado em caminho SQLite isolado; valida estrutura e remove o arquivo temporário sensível.
- [x] Backup atualizado 20261124-110625: SHA-256 dos três artefatos válido; PostgreSQL restaurado em banco temporário com 22 tabelas; SQLite íntegro; dois workflows inativos; uma credencial descriptografada com sucesso.
- [x] Script de backup agora aborta se a chave configurada divergir da chave carregada pelo n8n e remove diretório parcial em caso de falha.
- [x] Backup supersedido com chave DPAPI divergente foi rejeitado antes do boot n8n; banco temporário e portas de restore foram liberados.
- Nenhum workflow ativado ou executado; nenhum envio Meta ou cobrança realizado.

## Atualização técnica — 24/11/2026 (boot isolado do n8n)

- [x] scripts/verify-local-backup.ps1 inicia uma segunda instância n8n usando somente o SQLite extraído do backup, diretório de usuário separado e portas internas temporárias (17891/17892), sem publicar portas no host.
- [x] Verificação bloqueia o boot isolado se qualquer workflow do backup estiver ativo.
- [x] Health endpoint da instância restaurada respondeu com sucesso; CLI exportou e descriptografou a credencial restaurada sem exibir valores.
- [x] Processo temporário, banco extraído, logs e arquivo com dados descriptografados removidos pelo bloco finally.
- Nenhum workflow foi ativado, nenhum envio Meta executado e a instância n8n operacional permaneceu healthy.

## Atualizacao tecnica — 24/11/2026 (validacao de ambiente e seguranca)

- [x] Validacao centralizada de configuracao no startup: ambiente, porta, host, URL PostgreSQL, chaves internas/administrativas, Stripe, Meta e URLs HTTPS do checkout.
- [x] Testes unitarios para configuracoes validas/inseguras, pares de credenciais, flags, ambiente de producao e formatos de identificadores externos.
- [x] Runbook `docs/SECURITY_OPERATIONS.md` com superficie de rede, webhooks, abuso de checkout, privacidade, incidentes e recuperacao.
- [x] Risco de sobrescrita de dados de cadastros existentes mitigado: o checkout reutiliza o cadastro por telefone sem alterar perfil ou consentimentos; onboarding posterior valida token HMAC e remetente no WhatsApp.
- [ ] Rate limiting/WAF distribuido e homologacao real do token HMAC com a Meta ainda precisam ser concluídos antes de expor checkout.
- [x] Matriz de seguranca da API criada em `docs/API_SECURITY_MATRIX.md`, com inventario de autenticacao e limites de exposicao das rotas atuais.

## Atualização técnica — 24/11/2026 (integridade de vínculo Stripe)

- [x] Associação de cliente Stripe ao cadastro local protegida contra sobrescrita de um `stripeCustomerId` já vinculado a outra conta.
- [x] Atualização do vínculo usa compare-and-set no banco (`updateMany` com condição explícita) e relê o registro para confirmar o resultado após concorrência.
- [x] Fluxo de conclusão de checkout reutiliza a mesma rotina segura de associação; conflitos falham de forma recuperável para reconciliação, sem trocar a identidade financeira do cliente.
- [x] Testes cobrem vínculo inicial, idempotência do vínculo existente e rejeição de conflito entre clientes Stripe.
- Nota: não habilita checkout; homologação Meta do token HMAC, rate limiting/WAF e homologação Stripe continuam bloqueadores.

## Atualização técnica — 24/11/2026 (integridade de vínculo Stripe)

- [x] Associação de cliente Stripe ao cadastro local protegida contra sobrescrita de um `stripeCustomerId` já vinculado a outra conta.
- [x] Atualização do vínculo usa compare-and-set no banco (`updateMany` com condição explícita) e relê o registro para confirmar o resultado após concorrência.
- [x] Fluxo de conclusão de checkout reutiliza a mesma rotina segura de associação; conflitos falham de forma recuperável para reconciliação, sem trocar a identidade financeira do cliente.
- [x] Testes cobrem vínculo inicial, idempotência do vínculo existente e rejeição de conflito entre clientes Stripe.
- Nota: não habilita checkout; homologação Meta do token HMAC, rate limiting/WAF e homologação Stripe continuam bloqueadores.

## Atualização técnica — 24/11/2026 (concorrência de vínculo Stripe)

- [x] Teste de corrida entre webhooks: quando outro processo vincula primeiro um `stripeCustomerId` diferente, o segundo evento falha de forma recuperável e não sobrescreve a associação.
- [x] Teste para cliente local inexistente; o serviço retorna ausência de vínculo sem tentar gravar.
- [x] Gate completo após os novos cenários: 231 testes Jest aprovados, 2 ignorados, 3 E2E aprovados, lint/build/Prisma validate aprovados.
- [x] Cobertura atualizada: 85,09% statements, 80,93% branches, 91,34% functions e 87,90% lines; serviço Stripe em 80,75% statements.
- Observação: o percentual ponderado do backlog principal permanece 50,8%; testes e documentação adicionais não alteraram o número de entregáveis concluídos no checklist principal.

## Atualização técnica — 24/11/2026 (idempotência Stripe)

- [x] Tratamento de `P2002` não presume mais que qualquer conflito de unicidade seja webhook duplicado.
- [x] Após conflito, o serviço consulta fora da transação o identificador composto exato (`provider=stripe` + `providerEventId`); só confirma duplicidade quando o evento já foi efetivamente persistido.
- [x] Testes cobrem concorrência de entrega duplicada e conflito de unicidade sem evento Stripe persistido, preservando a falha original para retry/diagnóstico.
- [x] Testes focados do Stripe (40 cenários), ESLint e build passaram após a alteração.

- Gate completo após hardening da idempotência Stripe: 233 testes Jest aprovados, 2 ignorados, 3 E2E aprovados; lint, build e Prisma validate aprovados.
- Cobertura consolidada: 85,31% statements, 81,19% branches, 91,34% functions e 88,12% lines. StripeWebhookService: 82,15% statements, 72,41% branches, 100% functions e 87,73% lines.

## Repriorização de lançamento — 24/11/2026

**Escopo vigente:** Stripe + Treino Essencial (R$ 27,90, pagamento único) + prazo acelerado. Clube e Premium estão fora do caminho crítico.

- [x] Checkout e catálogo público limitados ao código TREINO-ESSENCIAL.
- [x] Checkout reutiliza cadastro existente sem sobrescrever nome, e-mail ou consentimentos; onboarding WhatsApp pós-pagamento valida token HMAC e telefone remetente, sem OTP. `Idempotency-Key` UUID v4 e fingerprint HMAC impedem pedidos duplicados em retries e payload divergente.
- [x] Regressão automatizada para escopo do produto e telefone existente.
- [x] Gate completo após as alterações: lint, 235 testes Jest aprovados (2 ignorados), 3 E2E, build e Prisma validate.
- [ ] Confirmar Price ID do Essencial em Stripe TEST e homologar checkout/webhook; nenhuma chave live.
- [ ] Publicar de forma controlada as versões v1 aprovadas e criar os vínculos de acesso do Essencial.
- [ ] Definir e validar matriz de triagem para objetivo, local, nível/experiência e disponibilidade.
- [ ] Homologar o token HMAC de onboarding com remetente vinculado ao pedido na Meta; não exigir OTP no fluxo pós-pagamento.
- [ ] Rate limiting/WAF, antifraude e monitoramento antes de exposição pública.
- [ ] Validar entrega MFIT e procedimento manual de suporte/reembolso.
- [ ] Aprovar termos, privacidade, consentimentos e retenção.
- [ ] Manter CHECKOUT_ENABLED=false até autorização explícita do responsável.

**Diagnóstico de catálogo local:** 16 protocolos revisados como APPROVED e com URL MFIT preenchida; contudo, os 16 protocolos e suas versões v1 estão em DRAFT, sem versão atual publicada. O produto Essencial também está DRAFT e não possui vínculos ProductProtocolAccess. A prontidão comercial não deve ser calculada como concluída apenas pela existência de cadastro ou Price ID.

## Auditoria da matriz do Essencial — 24/11/2026

- [x] Matriz de 16 protocolos criada em `docs/ESSENTIAL_PROTOCOL_MATRIX.md`, com objetivo, local, divisão, perfil, trilha, estado da versão v1 e link MFIT.
- [x] Confirmado no banco: 16/16 versões v1 com revisão APPROVED e URL MFIT HTTPS; 0/16 publicadas/atuais; 0/16 protocolos legados ACTIVE; 0 vínculos ProductProtocol para o Essencial.
- [x] Identificada divergência documental: HPA-008 está APPROVED no banco, mas `docs/DECISIONS.md` ainda exige revisão técnica; HPA-009 também tem conferência técnica adicional documentada.
- [x] Identificado gap de escopo: ADR-006 exige experiência e disponibilidade semanal, mas o DTO/política atual só recebem objetivo, local e divisão opcional.
- [ ] Reconciliar aprovação de HPA-008 e observação técnica de HPA-009 antes de incluí-los em qualquer publicação.
- [ ] Definir opções e regras determinísticas para experiência e disponibilidade; não inferir frequência semanal a partir da divisão ABC/ABCD/ABCDE.
- [ ] Atualizar triagem, persistência e testes após aprovação da matriz de decisão.
- [ ] Publicar apenas os protocolos explicitamente aprovados para a oferta Essencial e associá-los ao produto.

## Atualização técnica — triagem e auditoria individual dos protocolos (24/11/2026)

- [x] DTO/domínio/persistência agora coletam, validam e armazenam `experience` e `weeklyAvailability`, além de objetivo/local e divisão opcional.
- [x] Política de seleção fail-closed: enquanto os metadados de elegibilidade por protocolo não estiverem completos, a submissão permanece `AWAITING_PROTOCOL`, sem protocolo selecionado e sem concessão de acesso.
- [x] Matriz individual atualizada em `docs/ESSENTIAL_PROTOCOL_MATRIX.md` para os 16 protocolos, separando classificação de experiência sustentada pelas fontes e disponibilidade semanal ainda não verificada.
- [x] Reconciliação documental: a confirmação do treinador registrada em 23/11/2026 informa revisão técnica concluída e aprovação das 16 versões v1; a divergência antiga de HPA-008/HPA-009 fica registrada como histórico, não como status atual.
- [ ] Conferir no material autenticado MFIT a frequência semanal explícita de cada protocolo e registrar evidência por código.
- [ ] Definir regra para experiência INTERMEDIATE e perfil mínimo de CAS-001; não há classificação explícita nas fontes atuais.
- [ ] Só depois aprovar a matriz final e habilitar seleção determinística, publicação e vínculo ao produto mediante autorização operacional.
- Gate completo após a implementação da triagem: lint, 242 testes Jest aprovados, 2 ignorados, 3 E2E aprovados, build NestJS e Prisma validate aprovados.
- O progresso ponderado principal do backlog permanece 50,8%; esta atualização não altera a contagem-base de entregáveis.

## Evidência dos 16 PDFs MFIT recebidos — 24/11/2026

- [x] Os 16 links foram baixados com sucesso e tiveram o texto extraído para auditoria; matriz atualizada em `docs/ESSENTIAL_PROTOCOL_MATRIX.md`.
- [x] Frequência semanal explícita: NÃO INFORMADA em todos os 16 PDFs. A contagem de sessões por arquivo foi registrada separadamente e não é convertida em dias/semana.
- [x] Rótulos observados: EMG-001 a EMG-003 = Iniciante; HPA-001 a HPA-006 = Adaptação; HPA-007, HPA-008, HPA-010, HPA-011 e HPA-012 = Avançado; HPA-009 = Intermediário apesar do título Avançado; CAS-001 = Intermediário.
- [x] Divergência HPA-009 registrada para decisão do treinador; a categoria Adaptação não é automaticamente convertida em BEGINNER.
- [ ] Definir se Adaptação equivale a BEGINNER ou exige categoria própria; confirmar a classificação final de HPA-009.
- [ ] Definir regra de frequência semanal por protocolo a partir da prescrição do treinador. Não há suporte nos PDFs para preencher a disponibilidade.
- A triagem continua fail-closed em AWAITING_PROTOCOL; sem seleção e sem concessão de acesso até essas decisões.

### Atualização — matriz técnica dos protocolos (24/11/2026)

- [x] Classificação técnica proposta e aplicada como metadado derivado no catálogo para os 16 protocolos.
- [x] Separação entre nível técnico, divisão/quantidade de sessões e frequência semanal.
- [x] Função de rotação cíclica para 2–6 dias, exigindo número exato de dias.
- [ ] Homologar regra de recuperação para Fullbody e validar a distribuição com o treinador antes de habilitar seleção automática.
- [ ] Confirmar visualmente a divergência de subtítulo de EMG-003 antes de publicação.

A seleção continua bloqueada e nenhum acesso foi concedido.

### Frequência exata e segurança Fullbody — 24/11/2026

- [x] Substituir disponibilidade semanal categórica por `trainingDays` (2–6 dias exatos).
- [x] Persistir dias exatos na triagem e na auditoria.
- [x] Bloquear Fullbody na seleção automática até homologar recuperação.
- [ ] Definir e aprovar protocolo de recuperação para Fullbody e repetição de sessões por divisão.
- [ ] Reavaliar habilitação da seleção automática somente após homologação e testes de integração.

## Atualização técnica — idempotência HTTP e confiabilidade operacional (25/11/2026)

- [x] Exigir Idempotency-Key UUID v4 em POST /checkout/sessions.
- [x] Persistir chave única e fingerprint HMAC-SHA256 do payload no pedido, com separação de domínio e segredo do checkout.
- [x] Recuperar a mesma Stripe Session em retries; rejeitar payload diferente com 409 e tratar sessão expirada com 410.
- [x] Manter pedido PENDING quando Stripe ou persistência local falhar, permitindo recuperação com a mesma chave sem criar outra tentativa.
- [x] Atualizar frontend para preservar chave em retries, gerar outra quando o payload muda e limpar estado ao concluir ou expirar checkout.
- [x] Recuperar processamento de IA em webhook duplicado; evitar nova chamada OpenAI quando já existe resposta na outbox.
- [x] Limitar histórico e base de conhecimento enviados ao modelo, validar a mensagem inbound referenciada e sanitizar erros do provedor.
- [x] Auditar alterações da base de conhecimento WhatsApp na mesma transação serializável.
- [x] CI com PostgreSQL efêmero, deploy de migrations e teste de integração para unicidade da chave de checkout.
- [ ] Implementar rate limiting/WAF distribuído, homologar Stripe TEST e Meta, revisar antifraude e concluir compra/entrega ponta a ponta.
- [ ] Manter CHECKOUT_ENABLED=false até aprovação comercial e operacional explícita.

## Current CRM and AI implementation - 25/11/2026

- Implemented: landing-page lead capture, UTM/fbclid attribution, explicit marketing consent, checkout lead association and paid conversion status.
- Implemented: internal CRM list/status endpoints, Commercial/Support/Onboarding/Retention routing and verified order/access context.
- Implemented: persistent AI usage ledger with cached token counts, model-specific estimated cost and protected provider aggregation.
- Test database treinador_ruan_test is up to date at 23 migrations. Development database treinador_ruan has two additive CRM/AI migrations pending; production remains untouched.
- Pending: admin CRM UI, live provider/Meta homologation, official WhatsApp number, privacy/legal approval, production migration and controlled release.

## Evolução dos três planos — especificação pós-MVP (26/11/2026)

A especificação de produto, jornada, arquitetura, eventos, indicadores, segurança e rollout está em `docs/THREE_PLAN_LIFECYCLE_SPEC.md`.

**Não altera a prioridade vigente:** o primeiro lançamento continua restrito ao Treino Essencial. Clube e Consultoria Premium permanecem bloqueados até prontidão real da entrega e aprovação comercial/operacional.

### P0 — lançamento atual

- [ ] Resolver blockers de publicação e elegibilidade do catálogo Essencial conforme `docs/RELEASE_GATE.md`; não publicar/ativar automaticamente.
- [ ] Homologar CAS-001 e critérios técnicos pendentes com o treinador.
- [ ] Concluir gates de Stripe TEST, segurança, jurídico, consentimento e entrega ponta a ponta.
- [ ] Manter checkout desabilitado até autorização explícita.

### P1 — preparação do Clube (pós-MVP)

- [ ] Preparar biblioteca inicial e calendário editorial revisado.
- [ ] Validar ciclo de assinatura, inadimplência, cancelamento, reembolso e acesso por período pago.
- [ ] Implementar publicação de conteúdo e comunicação editorial após auditoria dos modelos existentes.

### P1 — preparação da Consultoria Premium (pós-MVP)

- [ ] Definir capacidade, agenda, roteiro de avaliação, SLA e processo de suporte.
- [ ] Implementar check-in semanal com fila de revisão humana.
- [ ] Implementar reavaliação de oito semanas e controle de ajuste mensal.
- [ ] Definir relatório mensal apenas após aprovação do escopo comercial.

### P2 — retenção e otimização

- [ ] Avaliar métricas de engajamento sem dados clínicos.
- [ ] Implementar recomendação contextual de upgrade com consentimento e opção de recusa.
- [ ] Implementar recuperação de pagamento/renovação baseada exclusivamente em eventos confirmados.

As tarefas pós-MVP não autorizam criar telas, dashboards complexos, microserviços, ativar produtos ou iniciar cobrança antes da validação comercial do lançamento atual.

## Atualização consolidada de execução — 27/11/2026

Esta seção prevalece sobre observações anteriores de status operacional quando houver divergência:

- [x] 16 protocolos legados ACTIVE/APPROVED; 16 versões PUBLISHED/APPROVED/CURRENT e 16 associações de séries verificadas. O produto TREINO-ESSENCIAL permanece DRAFT por decisão operacional; preflight read-only apresenta somente o blocker intencional `ESSENTIAL_PRODUCT_NOT_ACTIVE`.
- [x] Token HMAC de triagem pós-pagamento, formulário público, rate limit, validação de pedido PAID e matcher determinístico implementados; atribuição, acesso e Journey são transacionais.
- [x] Stripe Sandbox CLI autorizada somente em modo test; Product/Price de homologação criados. Ainda falta vincular Price ao banco de teste, configurar secrets locais, webhook endpoint e executar cenários de checkout.
- [x] Gateway de IA, roteador de agentes, ferramentas com allowlist, qualificação comercial determinística, sincronização CRM e ledger de custo implementados no código.
- [x] Outbox, validação de opt-in/out, janela Meta, retry/dead-letter e callbacks de entrega implementados. Os workers de envio continuam desabilitados por padrão e a Meta externa não foi homologada.
- [x] Fila inbound com retry/backoff/jitter, alertas, sanitização de erros e encerramento gracioso; callbacks Meta com tolerância de clock skew de cinco minutos.
- [x] Helmet protege arquivos estáticos; página pós-checkout valida respostas e restringe links externos a `https://wa.me`.
- [~] Continuidade comercial após revisão de saúde precisa ser concluída usando somente dados não clínicos sanitizados; conteúdo clínico não pode ser encaminhado a provider IA.
- [ ] Configurar e executar homologação ponta a ponta Stripe Sandbox, incluindo order PAID, Journey, triagem, entitlement e recuperação.
- [ ] Integrar entrega MFIT ao fluxo após triagem, condicionada a consentimento e janela/template Meta aplicável.
- [ ] Configurar Meta Sandbox e homologar inbound, envio, callbacks, opt-out, retries e falhas.
- [ ] Finalizar reembolsos/recuperação, retenção, WAF/rate limiting de borda, observabilidade externa, RPO/RTO, revisão jurídica e checklist de release.

Validação completa de 27/11/2026: `npm run validate` aprovado; 654 testes Jest passaram, 16 foram ignorados; 6 testes E2E passaram; Prettier, ESLint, build NestJS, Prisma validate, JavaScript syntax e diff check aprovados. Checkout continua disabled; nenhuma operação Live, migration, deploy, commit ou mensagem real executada.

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

Validação adicional de 27/11/2026 após hardening do WhatsApp Outbox: `npm run validate` aprovado; 664 testes Jest passaram, 16 foram ignorados; E2E 6/6; Prettier, ESLint, build NestJS e Prisma validate aprovados. O retry do Outbox agora usa backoff exponencial com jitter determinístico por mensagem, limitado a uma hora; erros persistidos redigem credenciais adicionais.

Atualização de 27/11/2026 — isolamento do contexto clínico:

- [x] Bloquear mensagens inbound com sinais de saúde combinados a pedido humano antes de chamar IA.
- [x] Filtrar histórico por conteúdo e intenção, impedindo que mensagens clínicas classificadas incorretamente entrem no contexto do modelo.
- [x] Projetar qualificação comercial via allowlist de enums; omitir marcadores de revisão de saúde e campos desconhecidos/livres do prompt.
- [x] Cobertura de regressão para intenção mista, histórico contaminado e retomada após handoff humano.
- [ ] Homologar Meta Sandbox e validar cenários controlados com revisão humana; sem envio real nesta etapa.

Validação completa de 27/11/2026 após isolamento de contexto clínico: `npm run validate` exit 0; Jest 667 aprovados / 16 ignorados (68 suítes aprovadas, 4 ignoradas); E2E 6/6; Prettier, ESLint, NestJS build e Prisma validate aprovados.


## Integração seletiva do Arsenal IA — 29/11/2026

- [x] Não importar workflows n8n brutos nem criar CRM, memória, checkout ou motor de atendimento duplicados; NestJS/Prisma continuam como fonte de verdade.
- [x] Stripe Checkout expirado vinculado a lead cria tarefa interna idempotente de recuperação, com revisão humana e sem envio automático.
- [x] Compra confirmada pelo webhook Stripe converte o lead e cancela follow-ups pendentes desse lead.
- [x] Relatório administrativo somente leitura em GET /api/v1/admin/reports/weekly?days=7; janela de 1 a 90 dias, receitas agrupadas por moeda, recuperação, mensagens e uso da IA.
- [ ] Adicionar interface administrativa ao relatório semanal e visualização da fila de recuperação.
- [ ] Implementar histórico e fluxo de check-ins/pós-venda #6/#8/#29 com consentimento, opt-out, frequência e revisão humana; não inferir frequência de treino sem integração MFIT oficial.
- [ ] Evoluir Ruan IA com RAG sobre conhecimento aprovado e dataset de avaliação.
- [ ] Homologar integração Instagram #11 com APIs oficiais Meta, credenciais e permissões.
- [ ] Especificar programa de indicação #9 somente após validar conversão, atribuição e benefício.
- [ ] Avaliar agenda #2 somente para Consultoria Premium após regras de disponibilidade, timezone, conflitos, reagendamento e cancelamento.

Limites mantidos: CHECKOUT_ENABLED=false; workers WhatsApp/Stripe/Meta desabilitados; nenhuma mensagem outbound real; nenhum fluxo n8n importado ou ativado; sem deploy, commit ou push. Ver docs/ARSENAL_AUTOMATION_INTEGRATION.md para o mapeamento e as decisões de segurança.
