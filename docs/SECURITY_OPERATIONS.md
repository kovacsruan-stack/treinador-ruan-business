# Seguranca e operacao - Treinador Ruan Business

## Escopo e premissas

Este documento descreve os controles locais e os requisitos para uma exposicao publica futura. A API ainda nao esta homologada para producao. Checkout deve permanecer desabilitado e os workflows de envio WhatsApp devem permanecer inativos ate a aprovacao formal da homologacao.

## Configuracao e segredos

- Nunca versionar `.env`, `infra/n8n/.env.local`, dumps, backups ou exports de credenciais.
- Usar segredos diferentes para `INTERNAL_API_KEY` e `CATALOG_ADMIN_API_KEY`, cada um com pelo menos 32 caracteres aleatorios.
- Configurar `STRIPE_SECRET_KEY` e `STRIPE_WEBHOOK_SECRET` em conjunto. Usar exclusivamente chaves `sk_test_`/`rk_test_` e segredo de endpoint de teste durante homologacao.
- Configurar `META_APP_SECRET` e `META_WHATSAPP_VERIFY_TOKEN` em conjunto; o token de verificacao deve ser aleatorio e nao reutilizado.
- Nao imprimir variaveis secretas em logs, diagnosticos, tickets ou conversas.
- Rotacionar credenciais apos suspeita de exposicao, revogando primeiro a credencial antiga e validando a nova em ambiente isolado.
- A validacao de ambiente falha no startup para portas/URLs invalidas, chaves fracas, pares de credenciais incompletos e tentativa de habilitar checkout sem Stripe e URLs HTTPS.

## Superficie de rede

### Desenvolvimento local

- PostgreSQL deve permanecer publicado apenas em `127.0.0.1:5432`.
- n8n local deve permanecer publicado apenas em `127.0.0.1:5678`.
- A API pode escutar em `0.0.0.0` quando necessario para acesso entre containers Docker, mas a regra de firewall do Windows deve restringir a porta 3000 as sub-redes Docker autorizadas.
- Nao publicar portas do banco, n8n, broker ou ferramentas administrativas na internet.

### Futuro ambiente publico

- Terminar TLS em proxy reverso/WAF gerenciado e encaminhar para a API por rede privada.
- O checkout possui rate limiting distribuido por IP/rota persistido no PostgreSQL, com contadores atomicos e limites especificos para produtos, confirmacao e criacao de sessao. Manter WAF/rate limiting adicional na borda e estender politicas a webhooks e demais rotas publicas; a camada da aplicacao nao substitui protecao de rede.
- Definir limites de conexao, timeout de leitura/escrita, tamanho maximo de corpo e protecao contra slow clients no proxy.
- Configurar `trust proxy` somente para os hops conhecidos. Nao confiar em `X-Forwarded-For` enviado diretamente por clientes.
- Restringir acesso administrativo por VPN/allowlist de IP, alem da chave administrativa. Nao expor a chave em frontend, query string ou URL.
- Permitir apenas HTTPS publico; configurar HSTS no proxy quando todos os dominios estiverem prontos para HTTPS.
- Manter PostgreSQL em rede privada, com usuario de aplicacao de privilegio minimo, backups criptografados e acesso operacional auditado.

## Webhooks e integracoes

- Stripe: validar assinatura no corpo bruto; usar segredo especifico do endpoint e modo (test/live); deduplicar por provedor + event ID; verificar pedido/sessao local antes de alterar estado financeiro.
- Meta: validar `X-Hub-Signature-256` sobre o corpo bruto e o challenge de verificacao; limitar tamanho e quantidade de itens; manter idempotencia por ID externo. Mensagens acima de 4096 caracteres sao descartadas antes de persistir no CRM.
- Responder sucesso apenas depois da persistencia duravel dos efeitos do evento. Falhas transitórias devem permitir retry pelo provedor sem duplicar efeitos.
- Nunca tratar payload externo como fonte de preco, permissao, identidade local ou autorizacao administrativa.
- Nao ativar workers ou enviar mensagens reais sem credenciais de teste, destinatarios controlados e aprovacao explicita.

## Checkout e protecao contra abuso

- `CHECKOUT_ENABLED=false` e o estado padrao e esperado no ambiente local atual.
- Antes de habilitar, validar catalogo, precos Stripe, URLs HTTPS, termos, privacidade, cancelamento e reembolso.
- O endpoint publico exige `Idempotency-Key` UUID v4. A chave e um fingerprint HMAC-SHA-256 do payload (com segredo do servidor) persistido no pedido; retries com a mesma chave/payload recuperam a mesma Stripe Session, enquanto payload divergente retorna conflito. O limiter PostgreSQL por IP protege produtos, confirmacao e criacao de sessao; WAF de borda e demais rotas publicas ainda precisam de politica.
- O checkout publico nao deve sobrescrever nome, e-mail, consentimentos ou opt-out de um cadastro preexistente: o `upsert` usa `update: {}` para registros existentes. A associacao do pedido pelo telefone permanece uma correlacao, nao autenticacao previa. O onboarding posterior usa token HMAC de 48 horas vinculado ao pedido/telefone e exige remetente correspondente antes de encaminhar a mensagem a IA.
- Nao considerar o consentimento informado no formulario como prova suficiente de identidade do titular do telefone. O token pos-pagamento libera somente o onboarding WhatsApp para o remetente correspondente; qualquer fluxo futuro de alteracao de dados pessoais ou consulta de pedidos precisa de autenticacao apropriada.
- Nunca conceder acesso com base no retorno do navegador; somente eventos Stripe assinados e correlacionados ao pedido local podem confirmar pagamento.

## Privacidade e LGPD - requisitos operacionais

- Coletar somente dados necessarios para compra, entrega e atendimento.
- Separar consentimento transacional de consentimento de marketing. Registrar origem, instante e versao do texto de consentimento antes de iniciar campanhas.
- Respeitar opt-out e handoff humano antes de enfileirar e imediatamente antes do envio.
- Definir prazo de retencao por categoria (cadastro, pedido, auditoria, conversas, webhooks e logs) antes de producao; nao manter payload bruto de webhook por conveniencia.
- Disponibilizar processo autenticado para acesso, correcao, exportacao e exclusao/anonimizacao quando legalmente aplicavel, preservando registros que precisem ser mantidos por obrigacao legal.
- Restringir acesso a conversas e triagens; evitar registrar texto integral de mensagens ou dados potencialmente sensiveis em logs tecnicos.
- Tratar historico, links, documentos e base de conhecimento como dados nao confiaveis para a IA. Tentativas de prompt injection nao podem alterar identidade, politicas, limites de seguranca ou solicitar segredos; revisar conteudo publicado antes de liberar.
- Formalizar controlador, operadores, bases legais, contratos com provedores e canal de solicitacoes do titular antes de abrir vendas.

## Observabilidade e resposta a incidentes

- Centralizar logs estruturados com `requestId`/correlation ID, rota, status HTTP, duracao e identificadores internos nao sensiveis.
- Nunca registrar tokens, headers de autenticacao, assinatura de webhook, dados completos de cartao, payload bruto ou conteudo sensivel de triagem.
- Monitorar taxa de 4xx/5xx, latencia, falhas de webhook, idade e tamanho da outbox, retries, dead-letter, falhas de entrega e disponibilidade do PostgreSQL.
- Criar alertas para aumento de 401/403/429, eventos Stripe sem correlacao, outbox em estado DEAD, atraso do worker, falhas de backup e indisponibilidade de readiness.
- Em suspeita de incidente: restringir trafego, preservar logs de auditoria, revogar/rotacionar segredos afetados, avaliar impacto e titulares, documentar linha do tempo e seguir o plano formal de resposta/notificacao.

## Backup e recuperacao

- Executar backup automatizado com retencao definida, criptografia e ACL restrita.
- Verificar hashes e realizar restauracao periodica em ambiente isolado; backup sem restore testado nao e evidencia suficiente.
- Preservar a chave de criptografia n8n junto do backup usando protecao DPAPI da mesma maquina/usuario ou mecanismo equivalente de custodia. Nao regenerar a chave de uma base n8n existente.
- Confirmar integridade PostgreSQL, SQLite n8n, descriptografia de credenciais e estado inativo dos workflows durante o teste de restore.
- Registrar RPO/RTO aprovados pelo negocio e medir o tempo real de recuperacao.

## Checklist de liberacao

- [x] Rate limiting PostgreSQL testado nas rotas de produtos, confirmacao e criacao de checkout.\n- [ ] WAF de borda e politicas para triagem/demais rotas publicas configurados; webhooks devem aceitar retries legitimos.
- [ ] TLS, proxy confiavel, limites de payload e firewall revisados.
- [ ] Credenciais de teste homologadas; credenciais live segregadas em secret manager.
- [x] Onboarding WhatsApp com token HMAC vinculado ao pedido pago e verificacao do telefone remetente implementado; homologacao Meta real pendente.
- [ ] Definir autenticacao previa caso sejam expostas alteracoes de perfil ou consulta de pedidos antes do onboarding.
- [x] Inventario tecnico preliminar de dados e fornecedores documentado em docs/LEGAL_COMPLIANCE_DRAFT.md.
- [ ] Politica de privacidade, bases legais, consentimentos e retencao aprovados por revisao juridica.
- [ ] Alertas, dashboards, on-call e procedimento de incidentes definidos.
- [ ] Backup/restore com RPO/RTO documentados e teste recente aprovado.
- [ ] Deploy, rollback, migrations e estrategia de compatibilidade revisados.
- [ ] Nenhuma vulnerabilidade critica/alta aberta; revisao de seguranca independente concluida.
- [ ] Responsavel pelo negocio aprovou explicitamente a liberacao.

## Correlação de requisições

O middleware HTTP adiciona x-request-id e gera logs JSON de conclusão sem registrar dados pessoais ou segredos. O identificador serve somente para correlação operacional, nunca como credencial. Consulte docs/HTTP_OBSERVABILITY.md para detalhes e limitações. O limiter PostgreSQL protege as rotas de checkout; WAF e politicas adicionais continuam obrigatorios no proxy de borda.

## Runbooks e observabilidade consolidada

Consulte [OPERATIONS_RUNBOOKS.md](./OPERATIONS_RUNBOOKS.md) para endpoints locais, limiares de alertas, procedimento de incidente, reprocessamento seguro e gates de retenção/backup. Alertas externos permanecem desabilitados até aprovação de destino e credenciais.

