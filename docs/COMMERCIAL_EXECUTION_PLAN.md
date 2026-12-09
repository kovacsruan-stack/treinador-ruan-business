> **DECISÃO DE ESCOPO VIGENTE (30/11/2026):** este projeto é uma operação enxuta para vender produtos digitais e entregar o produto comprado pelo WhatsApp após confirmação do pagamento. Não é SaaS e não deve ganhar funcionalidades especulativas. Não implementar login. Priorizar exclusivamente checkout/Stripe, pedido pago, vínculo comprador-produto, WhatsApp, triagem Essencial quando aplicável, acesso MFIT/material, idempotência, recuperação de falhas e homologação ponta a ponta. O que não for necessário à venda/entrega fica adiado. A decisão completa e obrigatória está em [docs/PRODUCT_SCOPE_FREEZE.md](PRODUCT_SCOPE_FREEZE.md) e prevalece sobre roadmaps/backlogs anteriores.
># Treinador Ruan Business â€” foco comercial

## DecisÃ£o vigente

**Congelar novas funcionalidades de aplicativo e priorizar validaÃ§Ã£o comercial.** O projeto nÃ£o serÃ¡ expandido como um app de treino. O objetivo imediato Ã© vender produtos digitais, receber pagamentos, entregar o acesso correto pelo MFIT e automatizar o atendimento pelo WhatsApp.

Esta decisÃ£o preserva a API e os mÃ³dulos jÃ¡ implementados. Congelamento significa nÃ£o iniciar novas telas, dashboards, editor de treinos, app mobile ou abstraÃ§Ãµes sem impacto direto na venda.

## CatÃ¡logo comercial vigente â€” Brasil

A vitrine principal terÃ¡ **somente trÃªs ofertas**. EvoluÃ§Ã£o e Combo Completo deixam de ser ofertas principais e nÃ£o devem ser publicados ou cadastrados como produtos ativos enquanto nÃ£o houver escopo aprovado.

| Oferta               |     PreÃ§o | CobranÃ§a | Posicionamento                                                    |
| -------------------- | --------: | -------- | ----------------------------------------------------------------- |
| Treino Essencial     |  R$ 27,90 | Ãšnica    | Entrada: seleÃ§Ã£o orientada de um protocolo existente              |
| Clube Treinador Ruan |  R$ 39,90 | Mensal   | Continuidade: biblioteca e conteÃºdo recorrente                    |
| Consultoria Premium  | R$ 197,00 | Mensal   | ServiÃ§o profissional com planejamento individual e acompanhamento |

ReferÃªncias jÃ¡ definidas para Portugal: Essencial â‚¬ 7,90 e Clube â‚¬ 14,90/mÃªs. O preÃ§o da Consultoria Premium em Portugal permanece **pendente de definiÃ§Ã£o**. NÃ£o converter automaticamente o preÃ§o brasileiro nem publicar valor sem aprovaÃ§Ã£o.

### 1. Treino Essencial â€” R$ 27,90

- Pagamento Ãºnico.
- ApÃ³s confirmaÃ§Ã£o do pagamento, atendimento pelo WhatsApp para identificar objetivo, local de treino, experiÃªncia e disponibilidade semanal.
- SeleÃ§Ã£o determinÃ­stica de **um** protocolo existente, adequado Ã s respostas e previamente validado pelo treinador.
- Entrega do acesso pelo MFIT.
- OrientaÃ§Ãµes iniciais para acesso e utilizaÃ§Ã£o.

NÃ£o inclui prescriÃ§Ã£o individual, alteraÃ§Ãµes personalizadas do protocolo ou acompanhamento contÃ­nuo. A comunicaÃ§Ã£o comercial deve apresentar o benefÃ­cio de receber uma opÃ§Ã£o adequada ao perfil, sem afirmar que o protocolo foi criado exclusivamente para o comprador.

### 2. Clube Treinador Ruan â€” R$ 39,90/mÃªs

- Acesso enquanto a assinatura estiver ativa Ã  biblioteca de materiais e treinamentos incluÃ­dos no Clube.
- Um conteÃºdo educativo ou tÃ©cnico por semana (meta operacional: quatro por mÃªs).
- Um desafio ou atividade temÃ¡tica por mÃªs.
- Pelo menos um novo material ou atualizaÃ§Ã£o da biblioteca por mÃªs, conforme calendÃ¡rio editorial.
- ConteÃºdos de orientaÃ§Ã£o geral sobre execuÃ§Ã£o, organizaÃ§Ã£o e consistÃªncia do treinamento.
- Acesso aos canais/comunidade exclusivos somente quando estiverem implementados e disponÃ­veis.

O Clube nÃ£o inclui avaliaÃ§Ã£o individual, criaÃ§Ã£o de treino exclusivo, ajustes de prescriÃ§Ã£o ou suporte individual ilimitado. NÃ£o anunciar grupo, materiais ou benefÃ­cios antes de estarem publicados e operacionais.

### 3. Consultoria Premium â€” R$ 197,00/mÃªs

- AvaliaÃ§Ã£o inicial individual conduzida pelo Treinador Ruan.
- Levantamento de objetivos, histÃ³rico de treinamento, rotina, equipamentos disponÃ­veis e limitaÃ§Ãµes relevantes.
- Planejamento e prescriÃ§Ã£o individualizados.
- OrganizaÃ§Ã£o e entrega do treinamento pelo MFIT.
- Um check-in de acompanhamento por semana.
- AtÃ© um ajuste programado do planejamento por mÃªs, alÃ©m de correÃ§Ãµes necessÃ¡rias identificadas no acompanhamento.
- ReavaliaÃ§Ã£o estruturada a cada oito semanas.
- Suporte individual pelo WhatsApp de segunda a sexta-feira, com prazo de resposta de atÃ© dois dias Ãºteis.

O serviÃ§o depende da atuaÃ§Ã£o profissional do treinador. NÃ£o inclui atendimento 24 horas, respostas imediatas, prescriÃ§Ã£o nutricional, diagnÃ³stico ou tratamento de condiÃ§Ãµes clÃ­nicas. SituaÃ§Ãµes que exijam avaliaÃ§Ã£o de saÃºde devem ser encaminhadas ao profissional habilitado adequado.

### Regras de apresentaÃ§Ã£o na landing page

- Exibir as trÃªs ofertas como os Ãºnicos planos principais.
- Comparar claramente compra Ãºnica, assinatura de conteÃºdo e acompanhamento individual.
- NÃ£o usar â€œpersonalizadoâ€ para descrever o Essencial ou o Clube.
- NÃ£o prometer benefÃ­cios do Clube ainda nÃ£o publicados.
- Explicar no Premium o que significa acompanhamento, frequÃªncia de check-ins, prazo de resposta e limite de ajustes.
- Exibir preÃ§o, moeda, periodicidade, renovaÃ§Ã£o e regras de cancelamento antes do checkout.

### Estado de validaÃ§Ã£o das entregas

O repositÃ³rio contÃ©m 16 protocolos cadastrados, mas o inventÃ¡rio tÃ©cnico anterior identificou protocolos em rascunho e sem links MFIT. Os nomes dos protocolos, isoladamente, nÃ£o comprovam seu conteÃºdo, nÃ­vel, divisÃ£o, adequaÃ§Ã£o ou qualidade.

Antes de vender o Essencial, revisar o conteÃºdo real de cada protocolo, classificar objetivo/local/nÃ­vel/frequÃªncia com validaÃ§Ã£o do treinador, configurar o link MFIT verdadeiro e ativar somente os protocolos aprovados. NÃ£o liberar automaticamente protocolo em rascunho ou sem link.

O Clube precisa ter a biblioteca inicial e o calendÃ¡rio editorial preparados antes da cobranÃ§a recorrente. A Consultoria Premium precisa ter formulÃ¡rio/roteiro de avaliaÃ§Ã£o, processo de prescriÃ§Ã£o, agenda de check-ins e canal de suporte definidos antes de abrir vagas.

1. **Produtos digitais:** programas de treinamento com escopo, pÃºblico, conteÃºdo, preÃ§o, suporte e protocolo MFIT definidos.
2. **Checkout:** pagamento avulso primeiro; assinatura somente depois de validar a oferta recorrente.
3. **Triagem e entrega:** apÃ³s a compra do Essencial, Ruan IA coleta respostas curtas (objetivo, local de treino, experiÃªncia e disponibilidade). A API aplica regras determinÃ­sticas para selecionar um protocolo existente elegÃ­vel, valida que estÃ¡ ativo e tem link MFIT configurado, registra a escolha e solicita o envio. A IA nÃ£o inventa nem escolhe livremente links.
4. **Ruan IA:** atendimento comercial no WhatsApp, qualificaÃ§Ã£o, apresentaÃ§Ã£o de ofertas cadastradas, dÃºvidas frequentes e encaminhamento humano.
5. **n8n:** orquestra eventos e integraÃ§Ãµes. NÃ£o decide pagamento, preÃ§o ou permissÃ£o de acesso.
6. **MFIT:** permanece como plataforma oficial de cadastro, prescriÃ§Ã£o e entrega dos treinos.

## SequÃªncia de execuÃ§Ã£o

### Etapa 1 â€” Preparar as trÃªs ofertas (bloqueia a publicaÃ§Ã£o)

- [ ] Validar escopo, materiais, preÃ§o, polÃ­tica de cancelamento/reembolso e suporte das trÃªs ofertas conforme ADR-007.
- [ ] Mapear os protocolos existentes por objetivo, local de treino e nÃ­vel/experiÃªncia, com validaÃ§Ã£o do treinador; nÃ£o criar treinos novos.
- [ ] Cadastrar e validar os links reais de convite MFIT dos protocolos que poderÃ£o ser entregues.
- [ ] Preparar a biblioteca inicial e o calendÃ¡rio editorial do Clube.
- [ ] Preparar o processo operacional da Consultoria Premium: avaliaÃ§Ã£o, prescriÃ§Ã£o, check-ins, ajustes, reavaliaÃ§Ã£o e suporte.
- [ ] Preparar landing page com as trÃªs ofertas, preÃ§os, periodicidade, benefÃ­cios e limites claros.
- [ ] Definir canal de aquisiÃ§Ã£o inicial e mÃ©tricas de validaÃ§Ã£o.

**CritÃ©rio para avanÃ§ar:** cada oferta anunciada possui entrega real, preÃ§o e condiÃ§Ãµes claros, e pode ser comprada e cumprida sem improvisaÃ§Ã£o.

### Etapa 2 â€” Compra e entrega

- [ ] Configurar checkout em modo de teste.
- [ ] Criar pedido no backend antes de redirecionar o cliente.
- [ ] Associar a sessÃ£o ao cliente local usando identificador criado no servidor.
- [ ] Validar webhook assinado, idempotÃªncia, estados de pagamento e reembolsos.
- [ ] Implementar triagem curta pÃ³s-compra e seleÃ§Ã£o determinÃ­stica de protocolo elegÃ­vel.
- [ ] Implementar concessÃ£o/outbox de entrega com retry.
- [ ] Testar compra aprovada, pendente, falha, duplicidade, reembolso e evento fora de ordem.

**CritÃ©rio para avanÃ§ar:** uma compra confirmada libera exatamente uma entrega; nenhuma compra nÃ£o paga libera acesso.

### Etapa 3 â€” Atendimento comercial

- [ ] Conectar WhatsApp Business Cloud API.
- [ ] Versionar prompt, catÃ¡logo, perguntas de triagem e base de respostas aprovadas da Ruan IA.
- [ ] Encaminhar para atendimento humano quando houver dor, lesÃ£o, condiÃ§Ã£o/limitaÃ§Ã£o relevante ou respostas incompatÃ­veis com os protocolos disponÃ­veis.
- [ ] Implementar qualificaÃ§Ã£o e recomendaÃ§Ã£o limitada aos produtos ativos.
- [ ] Criar handoff humano e opt-out.
- [ ] Integrar n8n somente apÃ³s os contratos de evento estarem definidos.

**CritÃ©rio para avanÃ§ar:** lead consegue descobrir a oferta, tirar dÃºvidas, comprar e receber orientaÃ§Ã£o sem o agente inventar preÃ§o, link ou benefÃ­cio.

### Etapa 4 â€” ValidaÃ§Ã£o de mercado

- [ ] LanÃ§ar para um grupo pequeno.
- [ ] Medir leads, conversas qualificadas, cliques no checkout, conversÃ£o, custo por compra, reembolso e falhas de entrega.
- [ ] Ajustar oferta e comunicaÃ§Ã£o antes de ampliar anÃºncios.
- [ ] SÃ³ criar assinatura/clube apÃ³s sinais de demanda e retenÃ§Ã£o.

## MÃ©tricas mÃ­nimas

- Leads recebidos.
- Conversas qualificadas.
- Cliques/aberturas de checkout.
- Compras aprovadas e taxa de conversÃ£o.
- Receita bruta e lÃ­quida apÃ³s taxas/reembolsos.
- Custo de aquisiÃ§Ã£o por compra.
- Entregas concluÃ­das e falhas.
- Reembolsos, chargebacks e cancelamentos.

NÃ£o definir metas numÃ©ricas sem baseline real de trÃ¡fego, audiÃªncia, preÃ§o e orÃ§amento.

## Regras de escopo

**Fazer agora:** oferta, checkout, pagamento, entrega MFIT, WhatsApp, Ruan IA, automaÃ§Ã£o e observabilidade mÃ­nima.

**Congelar:** app mobile prÃ³prio, editor/prescriÃ§Ã£o de treinos, dashboard complexo, gamificaÃ§Ã£o, multiempresa, franquias, white-label e funcionalidades administrativas sem impacto na operaÃ§Ã£o comercial.

**Regra de priorizaÃ§Ã£o:** uma tarefa sÃ³ entra no ciclo se reduzir atrito de compra/entrega/atendimento, aumentar conversÃ£o/receita ou reduzir risco operacional/legal. Caso contrÃ¡rio, vai para depois da validaÃ§Ã£o.

## Estado tÃ©cnico e limites

A API local jÃ¡ possui catÃ¡logo, protocolos, integraÃ§Ã£o de webhook Stripe e regras de acesso WhatsApp em cÃ³digo, com testes locais registrados anteriormente. Isso **nÃ£o** significa que a operaÃ§Ã£o esteja pronta para vender: checkout de ponta a ponta, entrega/outbox, WhatsApp Cloud API, workflows n8n, oferta e links MFIT reais ainda precisam ser concluÃ­dos e validados.

Nenhuma cobranÃ§a real, publicaÃ§Ã£o de webhook em produÃ§Ã£o ou campanha paga deve ser ativada antes dos testes ponta a ponta e da aprovaÃ§Ã£o explÃ­cita do responsÃ¡vel.

## AtualizaÃ§Ã£o de execuÃ§Ã£o tÃ©cnica â€” 23/11/2026

O backend local agora possui criaÃ§Ã£o de Checkout Session Stripe controlada por CHECKOUT_ENABLED, webhooks e sincronizaÃ§Ã£o de pedidos/assinaturas, triagem persistida do Essencial, outbox de envio WhatsApp e validaÃ§Ãµes locais automatizadas. Isso reduz o trabalho de implementaÃ§Ã£o, mas nÃ£o libera a operaÃ§Ã£o comercial. Ainda faltam homologaÃ§Ã£o externa Stripe/Meta, worker de envio, revisÃ£o de termos e polÃ­ticas, conteÃºdo/entrega inicial do Clube e processo operacional Premium. CHECKOUT_ENABLED permanece explicitamente false no ambiente local.

## Bloqueios de seguranca antes da abertura de vendas â€” 24/11/2026

- Checkout continua desabilitado. O onboarding WhatsApp pos-pagamento usa token HMAC vinculado ao pedido/telefone e validacao do remetente; nao e OTP nem prova de posse antes do pagamento. Cadastros existentes nao podem ter perfil ou consentimentos sobrescritos pelo checkout publico.
- Implementar rate limiting/WAF distribuido, monitoramento de abuso e regras antifraude para criacao de sessoes.
- Homologar Stripe em modo de teste, incluindo duplicidade, eventos fora de ordem, falhas assincronas, reembolso integral/parcial, disputa e fraude.
- Homologar WhatsApp com numero e destinatarios de teste; validar opt-out, handoff, janela de 24 horas, retry e dead-letter.
- Aprovar termos, privacidade, consentimentos, cancelamento, reembolso e retencao antes de liberar cobrancas.

A conclusao tecnica local nao equivale a autorizacao comercial nem a prontidao de producao.

## Replanejamento aprovado â€” lanÃ§amento rÃ¡pido do Treino Essencial (24/11/2026)

**DecisÃµes do responsÃ¡vel:** Stripe como meio de recebimento; somente Treino Essencial no primeiro lanÃ§amento; execuÃ§Ã£o em ritmo acelerado. Esta decisÃ£o nÃ£o autoriza cobranÃ§a real, envio real de mensagens, publicaÃ§Ã£o ou deploy.

### Escopo congelado do primeiro lanÃ§amento

- Produto Ãºnico: Treino Essencial, R$ 27,90, pagamento Ãºnico em BRL.
- NÃ£o exibir nem aceitar Clube ou Consultoria Premium nesta fase.
- Stripe Checkout deve ser homologado primeiro em modo de teste.
- WhatsApp real e automaÃ§Ãµes externas ficam fora do caminho crÃ­tico; entrega pode ser acompanhada manualmente apÃ³s pagamento confirmado, com registro auditÃ¡vel.
- Checkout permanece desabilitado no ambiente local atÃ© autorizaÃ§Ã£o expressa e conclusÃ£o dos bloqueadores.

### SequÃªncia tÃ©cnica prioritÃ¡ria

1. **P0 â€” Oferta e entrega real:** validar o escopo comercial; conferir os 16 protocolos, links MFIT e critÃ©rios de seleÃ§Ã£o; publicar somente versÃµes aprovadas apÃ³s decisÃ£o operacional; associar os protocolos elegÃ­veis ao produto Essencial; executar triagem e concessÃ£o de acesso ponta a ponta.
2. **P0 â€” Stripe em teste:** confirmar Price ID de teste e modo da chave sem expor segredo; configurar URLs de teste; validar Checkout Session, webhook assinado, idempotÃªncia, pagamento aprovado/pendente/falha, reembolso e disputa. Nenhuma chave live.
3. **P0 â€” Identidade e abuso:** homologar o token HMAC pos-pagamento com verificacao do remetente WhatsApp; preservar dados de cadastros existentes; implementar rate limiting/WAF e protecao de abuso antes de abrir checkout publico.
4. **P0 â€” OperaÃ§Ã£o mÃ­nima:** procedimento manual de entrega, suporte, reembolso e conciliaÃ§Ã£o; termos, privacidade, consentimento transacional separado de marketing.
5. **P1 â€” AtivaÃ§Ã£o controlada:** somente apÃ³s homologaÃ§Ã£o, checklist de produÃ§Ã£o e autorizaÃ§Ã£o explÃ­cita, preparar abertura gradual. NÃ£o ativar automaticamente.

### EvidÃªncia local observada em 24/11/2026

- Produto TREINO-ESSENCIAL: R$ 27,90, BRL, pagamento Ãºnico, status DRAFT; existe Stripe Price ID cadastrado, mas a presenÃ§a do identificador nÃ£o comprova que pertenÃ§a ao modo de teste nem que esteja homologado.
- Existem 16 protocolos. Todos os 16 registros consultados tÃªm revisÃ£o APPROVED e URL MFIT preenchida; porÃ©m todos os 16 protocolos e suas versÃµes v1 permanecem DRAFT, com isCurrent=false.
- NÃ£o hÃ¡ versÃ£o publicada/aprovada/atual com link MFIT elegÃ­vel no momento da consulta.
- NÃ£o hÃ¡ associaÃ§Ã£o de acesso de sÃ©rie/protocolo ao produto Essencial (ProductProtocolAccess=0).
- Checkout continua CHECKOUT_ENABLED=false.
- A API de checkout foi restringida ao produto TREINO-ESSENCIAL; a listagem pÃºblica tambÃ©m filtra esse cÃ³digo.
- O checkout reutiliza cadastros existentes pelo telefone, mas usa `update: {}` e nao altera nome, e-mail ou consentimentos antes da validacao do remetente no onboarding WhatsApp pos-pagamento.
- ValidaÃ§Ã£o apÃ³s essas mudanÃ§as: lint aprovado; 235 testes Jest aprovados, 2 ignorados; 3 testes E2E aprovados; build NestJS aprovado; Prisma validate aprovado.

### PrÃ³xima entrega obrigatÃ³ria

Fechar a matriz de seleÃ§Ã£o do Essencial (objetivo Ã— local Ã— nÃ­vel/experiÃªncia Ã— disponibilidade), mapear somente versÃµes reais e aprovadas, e executar a publicaÃ§Ã£o controlada dessas versÃµes e seus vÃ­nculos de acesso. NÃ£o presumir que a revisÃ£o APPROVED, por si sÃ³, jÃ¡ autoriza a publicaÃ§Ã£o.

## Matriz de entrega do Essencial â€” auditoria 24/11/2026

- Matriz completa dos 16 protocolos documentada em `docs/ESSENTIAL_PROTOCOL_MATRIX.md`.
- O banco marca todas as versÃµes v1 como APPROVED, mas nenhuma estÃ¡ PUBLISHED/isCurrent e nenhum protocolo legado estÃ¡ ACTIVE. O produto Essencial nÃ£o possui vÃ­nculos ProductProtocol.
- DivergÃªncia editorial a resolver: HPA-008 segue marcado como pendente de revisÃ£o tÃ©cnica em `docs/DECISIONS.md`; HPA-009 tem observaÃ§Ã£o tÃ©cnica pendente sobre volume, recuperaÃ§Ã£o e HIIT, embora o banco marque ambos como APPROVED.
- ADR-006 exige triagem de objetivo, local, experiÃªncia e disponibilidade semanal. O DTO e a polÃ­tica atuais sÃ³ implementam objetivo, local e divisÃ£o preferida opcional. A seleÃ§Ã£o nÃ£o deve inferir frequÃªncia semanal pela divisÃ£o ABC/ABCD/ABCDE.
- PrÃ³xima implementaÃ§Ã£o depende da aprovaÃ§Ã£o da matriz determinÃ­stica de experiÃªncia/disponibilidade e da reconciliaÃ§Ã£o tÃ©cnica de HPA-008/HPA-009. Nenhuma versÃ£o ou associaÃ§Ã£o de produto foi publicada nesta auditoria.

## AtualizaÃ§Ã£o da auditoria de protocolos e triagem â€” 24/11/2026

A matriz individual dos 16 protocolos estÃ¡ em `docs/ESSENTIAL_PROTOCOL_MATRIX.md`. A classificaÃ§Ã£o sustentada pelas fontes Ã©: EMG-001 a EMG-003 como iniciante (tÃ­tulo explÃ­cito); HPA-001 a HPA-006 como perfil de adaptaÃ§Ã£o (regra operacional proposta como BEGINNER); HPA-007 a HPA-012 como avanÃ§ado (mÃ©todos avanÃ§ados classificados pelo treinador); CAS-001 e INTERMEDIATE permanecem sem regra mÃ­nima documentada.

A disponibilidade semanal continua sem evidÃªncia explÃ­cita por protocolo. NÃ£o converter ABC/ABCD/ABCDE em dias por semana. Os links MFIT nÃ£o ficaram acessÃ­veis pela consulta externa, entÃ£o a frequÃªncia precisa ser conferida no material autenticado antes de qualquer regra de seleÃ§Ã£o. A triagem jÃ¡ persiste experiÃªncia e disponibilidade, mas permanece fail-closed em `AWAITING_PROTOCOL`, sem conceder acesso.

O registro de decisÃµes confirma que o treinador concluiu a revisÃ£o tÃ©cnica dos 16 protocolos em 23/11/2026 e marcou as versÃµes v1 como APPROVED. Isso nÃ£o publica versÃµes nem cria vÃ­nculos ao produto. Checkout segue desabilitado e nÃ£o houve ativaÃ§Ã£o, cobranÃ§a ou envio real.

## EvidÃªncia dos 16 PDFs MFIT recebidos â€” 24/11/2026

- [x] Os 16 links foram baixados com sucesso e tiveram o texto extraÃ­do para auditoria; matriz atualizada em `docs/ESSENTIAL_PROTOCOL_MATRIX.md`.
- [x] FrequÃªncia semanal explÃ­cita: NÃƒO INFORMADA em todos os 16 PDFs. A contagem de sessÃµes por arquivo foi registrada separadamente e nÃ£o Ã© convertida em dias/semana.
- [x] RÃ³tulos observados: EMG-001 a EMG-003 = Iniciante; HPA-001 a HPA-006 = AdaptaÃ§Ã£o; HPA-007, HPA-008, HPA-010, HPA-011 e HPA-012 = AvanÃ§ado; HPA-009 = IntermediÃ¡rio apesar do tÃ­tulo AvanÃ§ado; CAS-001 = IntermediÃ¡rio.
- [x] DivergÃªncia HPA-009 registrada para decisÃ£o do treinador; a categoria AdaptaÃ§Ã£o nÃ£o Ã© automaticamente convertida em BEGINNER.
- [ ] Definir se AdaptaÃ§Ã£o equivale a BEGINNER ou exige categoria prÃ³pria; confirmar a classificaÃ§Ã£o final de HPA-009.
- [ ] Definir regra de frequÃªncia semanal por protocolo a partir da prescriÃ§Ã£o do treinador. NÃ£o hÃ¡ suporte nos PDFs para preencher a disponibilidade.
- A triagem continua fail-closed em AWAITING_PROTOCOL; sem seleÃ§Ã£o e sem concessÃ£o de acesso atÃ© essas decisÃµes.

### Matriz do Treino Essencial â€” 24/11/2026

A matriz tÃ©cnica dos 16 protocolos foi aplicada ao catÃ¡logo como metadado derivado. O nÃ­vel tÃ©cnico nÃ£o Ã© inferido do tÃ­tulo do protocolo; a divisÃ£o identifica sessÃµes distintas e nÃ£o frequÃªncia semanal. A distribuiÃ§Ã£o cÃ­clica permite repetir ABC em semanas de 4â€“6 dias, mas depende do nÃºmero exato de dias e de recuperaÃ§Ã£o adequada. Fullbody exige regra prÃ³pria. A triagem permanece em espera humana, sem liberar protocolo ou acesso, atÃ© homologaÃ§Ã£o das regras de recuperaÃ§Ã£o e seleÃ§Ã£o.

## Fluxo administrativo de entrega manual do Treino Essencial â€” 24/11/2026

A API agora oferece uma fila interna de triagens pendentes e atribuiÃ§Ã£o manual de protocolo publicado:

- `GET /api/v1/triage/essential/pending` lista atÃ© 100 triagens em `AWAITING_PROTOCOL`, em ordem de criaÃ§Ã£o, com respostas e contato operacional do comprador.
- `PATCH /api/v1/triage/essential/orders/:orderId/protocol` recebe `{"protocolCode":"EMG-003"}` e atribui o protocolo apÃ³s validar pedido pago do Treino Essencial, triagem existente, protocolo legado ACTIVE/APPROVED, versÃ£o atual PUBLISHED/APPROVED e URL MFIT HTTPS em domÃ­nio permitido.
- A concessÃ£o de `CustomerProtocolAccess`, atualizaÃ§Ã£o da triagem e log de auditoria acontecem na mesma transaÃ§Ã£o serializÃ¡vel.
- A rota permanece protegida por `InternalApiKeyGuard`; nÃ£o expor a chave no navegador nem publicar a rota fora de rede administrativa.
- Reenvio idempotente do mesmo protocolo retorna a atribuiÃ§Ã£o existente; tentativa de trocar protocolo apÃ³s MATCHED gera conflito.

Isso habilita revisÃ£o e entrega manual auditÃ¡vel, mas nÃ£o ativa produtos, nÃ£o publica versÃµes, nÃ£o cria vÃ­nculos de catÃ¡logo e nÃ£o libera checkout. A seleÃ§Ã£o automÃ¡tica continua desabilitada.

## Hardening de checkout e IA â€” 25/11/2026

O checkout agora exige Idempotency-Key UUID v4 e persiste um fingerprint HMAC do payload. Reenvios com a mesma chave recuperam a mesma Stripe Session; alteraÃ§Ãµes no payload recebem conflito, sessÃµes expiradas permitem nova tentativa e falhas transitÃ³rias mantÃªm o pedido recuperÃ¡vel. A pÃ¡gina de compra mantÃ©m a chave durante retries sem armazenar os dados pessoais do formulÃ¡rio em session storage.

O fluxo de WhatsApp tambÃ©m foi endurecido: retries de webhook recuperam o processamento da IA, respostas jÃ¡ enfileiradas nÃ£o geram nova chamada ao modelo, contexto/knowledge tÃªm limites e a base de conhecimento registra auditoria transacional. CI passa a validar migrations e integraÃ§Ã£o PostgreSQL.

Essas entregas reduzem duplicidade e risco operacional, mas nÃ£o autorizam vendas. CHECKOUT_ENABLED=false permanece obrigatÃ³rio atÃ© rate limiting/WAF, homologaÃ§Ã£o Stripe TEST e Meta, catÃ¡logo elegÃ­vel publicado com aprovaÃ§Ã£o, entrega MFIT validada e revisÃ£o jurÃ­dica/operacional.

## AtualizaÃ§Ã£o comercial â€” Treino Essencial aprovado â€” 29/11/2026

O responsÃ¡vel confirmou que o Treino Essencial jÃ¡ estava aprovado para produÃ§Ã£o e autorizou a sincronizaÃ§Ã£o do catÃ¡logo e a abertura do checkout quando as integraÃ§Ãµes estiverem prontas. O produto local foi ativado em 29/11/2026; o preÃ§o R$ 27,90 (pagamento Ãºnico BRL), os 16 vÃ­nculos e os 16 protocolos elegÃ­veis foram preservados. O preflight agora retorna zero bloqueios de catÃ¡logo.

A abertura de cobranÃ§as ainda nÃ£o foi realizada: os Product/Price IDs persistidos nÃ£o existem nas contas Stripe Live/Test verificadas, as chaves Stripe Live e webhook signing secret nÃ£o estÃ£o configuradas no .env, a aplicaÃ§Ã£o permanece em loopback e o worker de webhook estÃ¡ desligado. CHECKOUT_ENABLED=false permanece como proteÃ§Ã£o. NÃ£o usar Payment Link externo estÃ¡tico para contornar o fluxo idempotente de pedido e confirmaÃ§Ã£o local.

PrÃ³ximas condiÃ§Ãµes tÃ©cnicas: confirmar o tratamento de Stripe Tax; criar/localizar Product e Price Live para R$ 27,90; configurar Secret Key e Webhook Secret por canal seguro; publicar endpoint webhook HTTPS; habilitar e homologar webhook worker; executar compra controlada com confirmaÃ§Ã£o de pagamento e jornada de entrega. O escopo comercial segue exclusivo do Treino Essencial.
## Treino Essencial â€” Stripe Live catalog sync (29/11/2026)

- Confirmed sale price: R$ 27,90 final displayed amount, one-time BRL charge.
- Stripe Live Product/Price created and linked to local catalog; taxes and Stripe Tax automation intentionally out of scope for this launch step.
- No public purchase URL is released yet. Checkout stays disabled until public API/webhook deployment, restricted-key Payment Links write validation, webhook secret installation and full payment reconciliation are complete.


## ExecuÃ§Ã£o Local-First â€” decisÃ£o de 29/11/2026

O responsÃ¡vel decidiu validar a procura e a operaÃ§Ã£o antes de investir em hospedagem pÃºblica. A landing page estÃ¡ sendo trabalhada em outra conversa e nÃ£o deve ser duplicada neste ciclo.

Foco deste workspace:
- CRM e acompanhamento de leads local.
- Evolution API e webhook inbound local, sem envio outbound.
- QualificaÃ§Ã£o comercial por IA com fallback externo desativado atÃ© aprovaÃ§Ã£o de compartilhamento.
- SimulaÃ§Ãµes locais do fluxo de pedido, pagamento, triagem e entrega sem cobranÃ§as reais.
- MediÃ§Ã£o de custo, conversÃ£o e esforÃ§o operacional antes de qualquer produÃ§Ã£o.

A oferta Treino Essencial permanece R$ 27,90, pagamento Ãºnico. O produto/preÃ§o Stripe Live jÃ¡ foram sincronizados, mas nÃ£o hÃ¡ link pÃºblico, checkout aberto ou cobranÃ§a habilitada.
