# Treinador Ruan Business — foco comercial

## Decisão vigente

**Congelar novas funcionalidades de aplicativo e priorizar validação comercial.** O projeto não será expandido como um app de treino. O objetivo imediato é vender produtos digitais, receber pagamentos, entregar o acesso correto pelo MFIT e automatizar o atendimento pelo WhatsApp.

Esta decisão preserva a API e os módulos já implementados. Congelamento significa não iniciar novas telas, dashboards, editor de treinos, app mobile ou abstrações sem impacto direto na venda.

## Catálogo comercial vigente — Brasil

A vitrine principal terá **somente três ofertas**. Evolução e Combo Completo deixam de ser ofertas principais e não devem ser publicados ou cadastrados como produtos ativos enquanto não houver escopo aprovado.

| Oferta               |     Preço | Cobrança | Posicionamento                                                    |
| -------------------- | --------: | -------- | ----------------------------------------------------------------- |
| Treino Essencial     |  R$ 27,90 | Única    | Entrada: seleção orientada de um protocolo existente              |
| Clube Treinador Ruan |  R$ 39,90 | Mensal   | Continuidade: biblioteca e conteúdo recorrente                    |
| Consultoria Premium  | R$ 197,00 | Mensal   | Serviço profissional com planejamento individual e acompanhamento |

Referências já definidas para Portugal: Essencial € 7,90 e Clube € 14,90/mês. O preço da Consultoria Premium em Portugal permanece **pendente de definição**. Não converter automaticamente o preço brasileiro nem publicar valor sem aprovação.

### 1. Treino Essencial — R$ 27,90

- Pagamento único.
- Após confirmação do pagamento, atendimento pelo WhatsApp para identificar objetivo, local de treino, experiência e disponibilidade semanal.
- Seleção determinística de **um** protocolo existente, adequado às respostas e previamente validado pelo treinador.
- Entrega do acesso pelo MFIT.
- Orientações iniciais para acesso e utilização.

Não inclui prescrição individual, alterações personalizadas do protocolo ou acompanhamento contínuo. A comunicação comercial deve apresentar o benefício de receber uma opção adequada ao perfil, sem afirmar que o protocolo foi criado exclusivamente para o comprador.

### 2. Clube Treinador Ruan — R$ 39,90/mês

- Acesso enquanto a assinatura estiver ativa à biblioteca de materiais e treinamentos incluídos no Clube.
- Um conteúdo educativo ou técnico por semana (meta operacional: quatro por mês).
- Um desafio ou atividade temática por mês.
- Pelo menos um novo material ou atualização da biblioteca por mês, conforme calendário editorial.
- Conteúdos de orientação geral sobre execução, organização e consistência do treinamento.
- Acesso aos canais/comunidade exclusivos somente quando estiverem implementados e disponíveis.

O Clube não inclui avaliação individual, criação de treino exclusivo, ajustes de prescrição ou suporte individual ilimitado. Não anunciar grupo, materiais ou benefícios antes de estarem publicados e operacionais.

### 3. Consultoria Premium — R$ 197,00/mês

- Avaliação inicial individual conduzida pelo Treinador Ruan.
- Levantamento de objetivos, histórico de treinamento, rotina, equipamentos disponíveis e limitações relevantes.
- Planejamento e prescrição individualizados.
- Organização e entrega do treinamento pelo MFIT.
- Um check-in de acompanhamento por semana.
- Até um ajuste programado do planejamento por mês, além de correções necessárias identificadas no acompanhamento.
- Reavaliação estruturada a cada oito semanas.
- Suporte individual pelo WhatsApp de segunda a sexta-feira, com prazo de resposta de até dois dias úteis.

O serviço depende da atuação profissional do treinador. Não inclui atendimento 24 horas, respostas imediatas, prescrição nutricional, diagnóstico ou tratamento de condições clínicas. Situações que exijam avaliação de saúde devem ser encaminhadas ao profissional habilitado adequado.

### Regras de apresentação na landing page

- Exibir as três ofertas como os únicos planos principais.
- Comparar claramente compra única, assinatura de conteúdo e acompanhamento individual.
- Não usar “personalizado” para descrever o Essencial ou o Clube.
- Não prometer benefícios do Clube ainda não publicados.
- Explicar no Premium o que significa acompanhamento, frequência de check-ins, prazo de resposta e limite de ajustes.
- Exibir preço, moeda, periodicidade, renovação e regras de cancelamento antes do checkout.

### Estado de validação das entregas

O repositório contém 16 protocolos cadastrados, mas o inventário técnico anterior identificou protocolos em rascunho e sem links MFIT. Os nomes dos protocolos, isoladamente, não comprovam seu conteúdo, nível, divisão, adequação ou qualidade.

Antes de vender o Essencial, revisar o conteúdo real de cada protocolo, classificar objetivo/local/nível/frequência com validação do treinador, configurar o link MFIT verdadeiro e ativar somente os protocolos aprovados. Não liberar automaticamente protocolo em rascunho ou sem link.

O Clube precisa ter a biblioteca inicial e o calendário editorial preparados antes da cobrança recorrente. A Consultoria Premium precisa ter formulário/roteiro de avaliação, processo de prescrição, agenda de check-ins e canal de suporte definidos antes de abrir vagas.

1. **Produtos digitais:** programas de treinamento com escopo, público, conteúdo, preço, suporte e protocolo MFIT definidos.
2. **Checkout:** pagamento avulso primeiro; assinatura somente depois de validar a oferta recorrente.
3. **Triagem e entrega:** após a compra do Essencial, Ruan IA coleta respostas curtas (objetivo, local de treino, experiência e disponibilidade). A API aplica regras determinísticas para selecionar um protocolo existente elegível, valida que está ativo e tem link MFIT configurado, registra a escolha e solicita o envio. A IA não inventa nem escolhe livremente links.
4. **Ruan IA:** atendimento comercial no WhatsApp, qualificação, apresentação de ofertas cadastradas, dúvidas frequentes e encaminhamento humano.
5. **n8n:** orquestra eventos e integrações. Não decide pagamento, preço ou permissão de acesso.
6. **MFIT:** permanece como plataforma oficial de cadastro, prescrição e entrega dos treinos.

## Sequência de execução

### Etapa 1 — Preparar as três ofertas (bloqueia a publicação)

- [ ] Validar escopo, materiais, preço, política de cancelamento/reembolso e suporte das três ofertas conforme ADR-007.
- [ ] Mapear os protocolos existentes por objetivo, local de treino e nível/experiência, com validação do treinador; não criar treinos novos.
- [ ] Cadastrar e validar os links reais de convite MFIT dos protocolos que poderão ser entregues.
- [ ] Preparar a biblioteca inicial e o calendário editorial do Clube.
- [ ] Preparar o processo operacional da Consultoria Premium: avaliação, prescrição, check-ins, ajustes, reavaliação e suporte.
- [ ] Preparar landing page com as três ofertas, preços, periodicidade, benefícios e limites claros.
- [ ] Definir canal de aquisição inicial e métricas de validação.

**Critério para avançar:** cada oferta anunciada possui entrega real, preço e condições claros, e pode ser comprada e cumprida sem improvisação.

### Etapa 2 — Compra e entrega

- [ ] Configurar checkout em modo de teste.
- [ ] Criar pedido no backend antes de redirecionar o cliente.
- [ ] Associar a sessão ao cliente local usando identificador criado no servidor.
- [ ] Validar webhook assinado, idempotência, estados de pagamento e reembolsos.
- [ ] Implementar triagem curta pós-compra e seleção determinística de protocolo elegível.
- [ ] Implementar concessão/outbox de entrega com retry.
- [ ] Testar compra aprovada, pendente, falha, duplicidade, reembolso e evento fora de ordem.

**Critério para avançar:** uma compra confirmada libera exatamente uma entrega; nenhuma compra não paga libera acesso.

### Etapa 3 — Atendimento comercial

- [ ] Conectar WhatsApp Business Cloud API.
- [ ] Versionar prompt, catálogo, perguntas de triagem e base de respostas aprovadas da Ruan IA.
- [ ] Encaminhar para atendimento humano quando houver dor, lesão, condição/limitação relevante ou respostas incompatíveis com os protocolos disponíveis.
- [ ] Implementar qualificação e recomendação limitada aos produtos ativos.
- [ ] Criar handoff humano e opt-out.
- [ ] Integrar n8n somente após os contratos de evento estarem definidos.

**Critério para avançar:** lead consegue descobrir a oferta, tirar dúvidas, comprar e receber orientação sem o agente inventar preço, link ou benefício.

### Etapa 4 — Validação de mercado

- [ ] Lançar para um grupo pequeno.
- [ ] Medir leads, conversas qualificadas, cliques no checkout, conversão, custo por compra, reembolso e falhas de entrega.
- [ ] Ajustar oferta e comunicação antes de ampliar anúncios.
- [ ] Só criar assinatura/clube após sinais de demanda e retenção.

## Métricas mínimas

- Leads recebidos.
- Conversas qualificadas.
- Cliques/aberturas de checkout.
- Compras aprovadas e taxa de conversão.
- Receita bruta e líquida após taxas/reembolsos.
- Custo de aquisição por compra.
- Entregas concluídas e falhas.
- Reembolsos, chargebacks e cancelamentos.

Não definir metas numéricas sem baseline real de tráfego, audiência, preço e orçamento.

## Regras de escopo

**Fazer agora:** oferta, checkout, pagamento, entrega MFIT, WhatsApp, Ruan IA, automação e observabilidade mínima.

**Congelar:** app mobile próprio, editor/prescrição de treinos, dashboard complexo, gamificação, multiempresa, franquias, white-label e funcionalidades administrativas sem impacto na operação comercial.

**Regra de priorização:** uma tarefa só entra no ciclo se reduzir atrito de compra/entrega/atendimento, aumentar conversão/receita ou reduzir risco operacional/legal. Caso contrário, vai para depois da validação.

## Estado técnico e limites

A API local já possui catálogo, protocolos, integração de webhook Stripe e regras de acesso WhatsApp em código, com testes locais registrados anteriormente. Isso **não** significa que a operação esteja pronta para vender: checkout de ponta a ponta, entrega/outbox, WhatsApp Cloud API, workflows n8n, oferta e links MFIT reais ainda precisam ser concluídos e validados.

Nenhuma cobrança real, publicação de webhook em produção ou campanha paga deve ser ativada antes dos testes ponta a ponta e da aprovação explícita do responsável.

## Atualização de execução técnica — 23/11/2026

O backend local agora possui criação de Checkout Session Stripe controlada por CHECKOUT_ENABLED, webhooks e sincronização de pedidos/assinaturas, triagem persistida do Essencial, outbox de envio WhatsApp e validações locais automatizadas. Isso reduz o trabalho de implementação, mas não libera a operação comercial. Ainda faltam homologação externa Stripe/Meta, worker de envio, revisão de termos e políticas, conteúdo/entrega inicial do Clube e processo operacional Premium. CHECKOUT_ENABLED permanece explicitamente false no ambiente local.

## Bloqueios de seguranca antes da abertura de vendas — 24/11/2026

- Checkout continua desabilitado. O onboarding WhatsApp pos-pagamento usa token HMAC vinculado ao pedido/telefone e validacao do remetente; nao e OTP nem prova de posse antes do pagamento. Cadastros existentes nao podem ter perfil ou consentimentos sobrescritos pelo checkout publico.
- Implementar rate limiting/WAF distribuido, monitoramento de abuso e regras antifraude para criacao de sessoes.
- Homologar Stripe em modo de teste, incluindo duplicidade, eventos fora de ordem, falhas assincronas, reembolso integral/parcial, disputa e fraude.
- Homologar WhatsApp com numero e destinatarios de teste; validar opt-out, handoff, janela de 24 horas, retry e dead-letter.
- Aprovar termos, privacidade, consentimentos, cancelamento, reembolso e retencao antes de liberar cobrancas.

A conclusao tecnica local nao equivale a autorizacao comercial nem a prontidao de producao.

## Replanejamento aprovado — lançamento rápido do Treino Essencial (24/11/2026)

**Decisões do responsável:** Stripe como meio de recebimento; somente Treino Essencial no primeiro lançamento; execução em ritmo acelerado. Esta decisão não autoriza cobrança real, envio real de mensagens, publicação ou deploy.

### Escopo congelado do primeiro lançamento

- Produto único: Treino Essencial, R$ 27,90, pagamento único em BRL.
- Não exibir nem aceitar Clube ou Consultoria Premium nesta fase.
- Stripe Checkout deve ser homologado primeiro em modo de teste.
- WhatsApp real e automações externas ficam fora do caminho crítico; entrega pode ser acompanhada manualmente após pagamento confirmado, com registro auditável.
- Checkout permanece desabilitado no ambiente local até autorização expressa e conclusão dos bloqueadores.

### Sequência técnica prioritária

1. **P0 — Oferta e entrega real:** validar o escopo comercial; conferir os 16 protocolos, links MFIT e critérios de seleção; publicar somente versões aprovadas após decisão operacional; associar os protocolos elegíveis ao produto Essencial; executar triagem e concessão de acesso ponta a ponta.
2. **P0 — Stripe em teste:** confirmar Price ID de teste e modo da chave sem expor segredo; configurar URLs de teste; validar Checkout Session, webhook assinado, idempotência, pagamento aprovado/pendente/falha, reembolso e disputa. Nenhuma chave live.
3. **P0 — Identidade e abuso:** homologar o token HMAC pos-pagamento com verificacao do remetente WhatsApp; preservar dados de cadastros existentes; implementar rate limiting/WAF e protecao de abuso antes de abrir checkout publico.
4. **P0 — Operação mínima:** procedimento manual de entrega, suporte, reembolso e conciliação; termos, privacidade, consentimento transacional separado de marketing.
5. **P1 — Ativação controlada:** somente após homologação, checklist de produção e autorização explícita, preparar abertura gradual. Não ativar automaticamente.

### Evidência local observada em 24/11/2026

- Produto TREINO-ESSENCIAL: R$ 27,90, BRL, pagamento único, status DRAFT; existe Stripe Price ID cadastrado, mas a presença do identificador não comprova que pertença ao modo de teste nem que esteja homologado.
- Existem 16 protocolos. Todos os 16 registros consultados têm revisão APPROVED e URL MFIT preenchida; porém todos os 16 protocolos e suas versões v1 permanecem DRAFT, com isCurrent=false.
- Não há versão publicada/aprovada/atual com link MFIT elegível no momento da consulta.
- Não há associação de acesso de série/protocolo ao produto Essencial (ProductProtocolAccess=0).
- Checkout continua CHECKOUT_ENABLED=false.
- A API de checkout foi restringida ao produto TREINO-ESSENCIAL; a listagem pública também filtra esse código.
- O checkout reutiliza cadastros existentes pelo telefone, mas usa `update: {}` e nao altera nome, e-mail ou consentimentos antes da validacao do remetente no onboarding WhatsApp pos-pagamento.
- Validação após essas mudanças: lint aprovado; 235 testes Jest aprovados, 2 ignorados; 3 testes E2E aprovados; build NestJS aprovado; Prisma validate aprovado.

### Próxima entrega obrigatória

Fechar a matriz de seleção do Essencial (objetivo × local × nível/experiência × disponibilidade), mapear somente versões reais e aprovadas, e executar a publicação controlada dessas versões e seus vínculos de acesso. Não presumir que a revisão APPROVED, por si só, já autoriza a publicação.

## Matriz de entrega do Essencial — auditoria 24/11/2026

- Matriz completa dos 16 protocolos documentada em `docs/ESSENTIAL_PROTOCOL_MATRIX.md`.
- O banco marca todas as versões v1 como APPROVED, mas nenhuma está PUBLISHED/isCurrent e nenhum protocolo legado está ACTIVE. O produto Essencial não possui vínculos ProductProtocol.
- Divergência editorial a resolver: HPA-008 segue marcado como pendente de revisão técnica em `docs/DECISIONS.md`; HPA-009 tem observação técnica pendente sobre volume, recuperação e HIIT, embora o banco marque ambos como APPROVED.
- ADR-006 exige triagem de objetivo, local, experiência e disponibilidade semanal. O DTO e a política atuais só implementam objetivo, local e divisão preferida opcional. A seleção não deve inferir frequência semanal pela divisão ABC/ABCD/ABCDE.
- Próxima implementação depende da aprovação da matriz determinística de experiência/disponibilidade e da reconciliação técnica de HPA-008/HPA-009. Nenhuma versão ou associação de produto foi publicada nesta auditoria.

## Atualização da auditoria de protocolos e triagem — 24/11/2026

A matriz individual dos 16 protocolos está em `docs/ESSENTIAL_PROTOCOL_MATRIX.md`. A classificação sustentada pelas fontes é: EMG-001 a EMG-003 como iniciante (título explícito); HPA-001 a HPA-006 como perfil de adaptação (regra operacional proposta como BEGINNER); HPA-007 a HPA-012 como avançado (métodos avançados classificados pelo treinador); CAS-001 e INTERMEDIATE permanecem sem regra mínima documentada.

A disponibilidade semanal continua sem evidência explícita por protocolo. Não converter ABC/ABCD/ABCDE em dias por semana. Os links MFIT não ficaram acessíveis pela consulta externa, então a frequência precisa ser conferida no material autenticado antes de qualquer regra de seleção. A triagem já persiste experiência e disponibilidade, mas permanece fail-closed em `AWAITING_PROTOCOL`, sem conceder acesso.

O registro de decisões confirma que o treinador concluiu a revisão técnica dos 16 protocolos em 23/11/2026 e marcou as versões v1 como APPROVED. Isso não publica versões nem cria vínculos ao produto. Checkout segue desabilitado e não houve ativação, cobrança ou envio real.

## Evidência dos 16 PDFs MFIT recebidos — 24/11/2026

- [x] Os 16 links foram baixados com sucesso e tiveram o texto extraído para auditoria; matriz atualizada em `docs/ESSENTIAL_PROTOCOL_MATRIX.md`.
- [x] Frequência semanal explícita: NÃO INFORMADA em todos os 16 PDFs. A contagem de sessões por arquivo foi registrada separadamente e não é convertida em dias/semana.
- [x] Rótulos observados: EMG-001 a EMG-003 = Iniciante; HPA-001 a HPA-006 = Adaptação; HPA-007, HPA-008, HPA-010, HPA-011 e HPA-012 = Avançado; HPA-009 = Intermediário apesar do título Avançado; CAS-001 = Intermediário.
- [x] Divergência HPA-009 registrada para decisão do treinador; a categoria Adaptação não é automaticamente convertida em BEGINNER.
- [ ] Definir se Adaptação equivale a BEGINNER ou exige categoria própria; confirmar a classificação final de HPA-009.
- [ ] Definir regra de frequência semanal por protocolo a partir da prescrição do treinador. Não há suporte nos PDFs para preencher a disponibilidade.
- A triagem continua fail-closed em AWAITING_PROTOCOL; sem seleção e sem concessão de acesso até essas decisões.

### Matriz do Treino Essencial — 24/11/2026

A matriz técnica dos 16 protocolos foi aplicada ao catálogo como metadado derivado. O nível técnico não é inferido do título do protocolo; a divisão identifica sessões distintas e não frequência semanal. A distribuição cíclica permite repetir ABC em semanas de 4–6 dias, mas depende do número exato de dias e de recuperação adequada. Fullbody exige regra própria. A triagem permanece em espera humana, sem liberar protocolo ou acesso, até homologação das regras de recuperação e seleção.

## Fluxo administrativo de entrega manual do Treino Essencial — 24/11/2026

A API agora oferece uma fila interna de triagens pendentes e atribuição manual de protocolo publicado:

- `GET /api/v1/triage/essential/pending` lista até 100 triagens em `AWAITING_PROTOCOL`, em ordem de criação, com respostas e contato operacional do comprador.
- `PATCH /api/v1/triage/essential/orders/:orderId/protocol` recebe `{"protocolCode":"EMG-003"}` e atribui o protocolo após validar pedido pago do Treino Essencial, triagem existente, protocolo legado ACTIVE/APPROVED, versão atual PUBLISHED/APPROVED e URL MFIT HTTPS em domínio permitido.
- A concessão de `CustomerProtocolAccess`, atualização da triagem e log de auditoria acontecem na mesma transação serializável.
- A rota permanece protegida por `InternalApiKeyGuard`; não expor a chave no navegador nem publicar a rota fora de rede administrativa.
- Reenvio idempotente do mesmo protocolo retorna a atribuição existente; tentativa de trocar protocolo após MATCHED gera conflito.

Isso habilita revisão e entrega manual auditável, mas não ativa produtos, não publica versões, não cria vínculos de catálogo e não libera checkout. A seleção automática continua desabilitada.

## Hardening de checkout e IA — 25/11/2026

O checkout agora exige Idempotency-Key UUID v4 e persiste um fingerprint HMAC do payload. Reenvios com a mesma chave recuperam a mesma Stripe Session; alterações no payload recebem conflito, sessões expiradas permitem nova tentativa e falhas transitórias mantêm o pedido recuperável. A página de compra mantém a chave durante retries sem armazenar os dados pessoais do formulário em session storage.

O fluxo de WhatsApp também foi endurecido: retries de webhook recuperam o processamento da IA, respostas já enfileiradas não geram nova chamada ao modelo, contexto/knowledge têm limites e a base de conhecimento registra auditoria transacional. CI passa a validar migrations e integração PostgreSQL.

Essas entregas reduzem duplicidade e risco operacional, mas não autorizam vendas. CHECKOUT_ENABLED=false permanece obrigatório até rate limiting/WAF, homologação Stripe TEST e Meta, catálogo elegível publicado com aprovação, entrega MFIT validada e revisão jurídica/operacional.

## Atualização comercial — Treino Essencial aprovado — 29/11/2026

O responsável confirmou que o Treino Essencial já estava aprovado para produção e autorizou a sincronização do catálogo e a abertura do checkout quando as integrações estiverem prontas. O produto local foi ativado em 29/11/2026; o preço R$ 27,90 (pagamento único BRL), os 16 vínculos e os 16 protocolos elegíveis foram preservados. O preflight agora retorna zero bloqueios de catálogo.

A abertura de cobranças ainda não foi realizada: os Product/Price IDs persistidos não existem nas contas Stripe Live/Test verificadas, as chaves Stripe Live e webhook signing secret não estão configuradas no .env, a aplicação permanece em loopback e o worker de webhook está desligado. CHECKOUT_ENABLED=false permanece como proteção. Não usar Payment Link externo estático para contornar o fluxo idempotente de pedido e confirmação local.

Próximas condições técnicas: confirmar o tratamento de Stripe Tax; criar/localizar Product e Price Live para R$ 27,90; configurar Secret Key e Webhook Secret por canal seguro; publicar endpoint webhook HTTPS; habilitar e homologar webhook worker; executar compra controlada com confirmação de pagamento e jornada de entrega. O escopo comercial segue exclusivo do Treino Essencial.
## Treino Essencial — Stripe Live catalog sync (29/11/2026)

- Confirmed sale price: R$ 27,90 final displayed amount, one-time BRL charge.
- Stripe Live Product/Price created and linked to local catalog; taxes and Stripe Tax automation intentionally out of scope for this launch step.
- No public purchase URL is released yet. Checkout stays disabled until public API/webhook deployment, restricted-key Payment Links write validation, webhook secret installation and full payment reconciliation are complete.


## Execução Local-First — decisão de 29/11/2026

O responsável decidiu validar a procura e a operação antes de investir em hospedagem pública. A landing page está sendo trabalhada em outra conversa e não deve ser duplicada neste ciclo.

Foco deste workspace:
- CRM e acompanhamento de leads local.
- Evolution API e webhook inbound local, sem envio outbound.
- Qualificação comercial por IA com fallback externo desativado até aprovação de compartilhamento.
- Simulações locais do fluxo de pedido, pagamento, triagem e entrega sem cobranças reais.
- Medição de custo, conversão e esforço operacional antes de qualquer produção.

A oferta Treino Essencial permanece R$ 27,90, pagamento único. O produto/preço Stripe Live já foram sincronizados, mas não há link público, checkout aberto ou cobrança habilitada.
