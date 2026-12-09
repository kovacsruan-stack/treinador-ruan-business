> **DECISÃO DE ESCOPO VIGENTE (30/11/2026):** este projeto é uma operação enxuta para vender produtos digitais e entregar o produto comprado pelo WhatsApp após confirmação do pagamento. Não é SaaS e não deve ganhar funcionalidades especulativas. Não implementar login. Priorizar exclusivamente checkout/Stripe, pedido pago, vínculo comprador-produto, WhatsApp, triagem Essencial quando aplicável, acesso MFIT/material, idempotência, recuperação de falhas e homologação ponta a ponta. O que não for necessário à venda/entrega fica adiado. A decisão completa e obrigatória está em [docs/PRODUCT_SCOPE_FREEZE.md](PRODUCT_SCOPE_FREEZE.md) e prevalece sobre roadmaps/backlogs anteriores.
># DecisÃƒÂµes de produto e arquitetura

## ADR-001 Ã¢â‚¬â€ MFIT permanece como plataforma de treino

Status: aceito.

A plataforma prÃƒÂ³pria nÃƒÂ£o mantÃƒÂ©m editor nem histÃƒÂ³rico de exercÃƒÂ­cios. O protocolo comercial aponta para um link HTTPS de acesso MFIT. Isso evita duplicidade e reduz escopo. NÃƒÂ£o presumir existÃƒÂªncia de API MFIT.

## ADR-002 Ã¢â‚¬â€ MonÃƒÂ³lito modular no MVP

Status: aceito.

Manter NestJS e PostgreSQL em um ÃƒÂºnico deploy com mÃƒÂ³dulos de domÃƒÂ­nio isolados. Evitar microserviÃƒÂ§os antes de existir necessidade operacional comprovada.

## ADR-003 Ã¢â‚¬â€ Backend ÃƒÂ© autoridade de pagamento e acesso

Status: aceito.

IA e n8n nÃƒÂ£o podem marcar pedidos como pagos nem liberar links por conta prÃƒÂ³pria. A API sÃƒÂ³ concede acesso apÃƒÂ³s evento autenticado e transiÃƒÂ§ÃƒÂ£o vÃƒÂ¡lida.

## ADR-004 Ã¢â‚¬â€ IA completa em fases

Status: aceito.

A visÃƒÂ£o inclui vendas, onboarding, suporte, check-ins e retenÃƒÂ§ÃƒÂ£o. A primeira entrega ÃƒÂ© a jornada comercial completa e confiÃƒÂ¡vel; recursos de acompanhamento entram depois que a venda e entrega estiverem funcionando.

## DecisÃƒÂ£o pendente Ã¢â‚¬â€ checkout

Escolher provedor com base em taxas, suporte a webhook assinado, reembolso/chargeback, split/afiliados se necessÃƒÂ¡rios, API e facilidade de operaÃƒÂ§ÃƒÂ£o no Brasil. NÃƒÂ£o implementar adaptador especÃƒÂ­fico antes da escolha.

## ADR-005 Ã¢â‚¬â€ Essencial ÃƒÂ© um plano de treino existente

Status: aceito.

O produto Essencial custa R$ 27,90 no Brasil e dÃƒÂ¡ acesso a um ÃƒÂºnico plano pronto do acervo. ApÃƒÂ³s a compra, uma triagem curta no WhatsApp identifica objetivo, local de treino, experiÃƒÂªncia e disponibilidade; regras determinÃƒÂ­sticas no backend selecionam um protocolo existente elegÃƒÂ­vel. NÃƒÂ£o criar novo programa nem alterar o preÃƒÂ§o. O protocolo sÃƒÂ³ pode ser entregue se estiver ativo e possuir link real de convite MFIT. A estrutura comercial anterior permanece: EvoluÃƒÂ§ÃƒÂ£o R$ 47,90; Combo Completo R$ 67,90; Clube R$ 39,90/mÃƒÂªs; Portugal Ã¢â€šÂ¬ 7,90, Ã¢â€šÂ¬ 12,90, Ã¢â€šÂ¬ 17,90 e Ã¢â€šÂ¬ 14,90/mÃƒÂªs, respectivamente. NÃƒÂ£o propor alteraÃƒÂ§ÃƒÂµes de preÃƒÂ§o sem solicitaÃƒÂ§ÃƒÂ£o expressa.

## ADR-006 Ã¢â‚¬â€ Essencial com triagem pÃƒÂ³s-compra e entrega direcionada

Status: aceito.

O Essencial continua sendo um ÃƒÂºnico produto comercial por R$ 27,90, mas nÃƒÂ£o fica preso a um ÃƒÂºnico protocolo. Depois da confirmaÃƒÂ§ÃƒÂ£o do pagamento, a Ruan IA conduz uma triagem breve pelo WhatsApp. Perguntas mÃƒÂ­nimas: objetivo principal (ex.: emagrecimento ou hipertrofia), local de treino (casa ou academia), experiÃƒÂªncia e disponibilidade semanal. O backend aplica uma matriz de decisÃƒÂ£o determinÃƒÂ­stica para selecionar somente um dos protocolos jÃƒÂ¡ cadastrados, ativos e com link MFIT vÃƒÂ¡lido.

A IA coleta respostas e explica o resultado; nÃƒÂ£o escolhe URLs, nÃƒÂ£o inventa protocolos e nÃƒÂ£o altera o treino. A seleÃƒÂ§ÃƒÂ£o e a autorizaÃƒÂ§ÃƒÂ£o pertencem ao backend. Se houver relato de dor, lesÃƒÂ£o, condiÃƒÂ§ÃƒÂ£o de saÃƒÂºde, restriÃƒÂ§ÃƒÂ£o relevante, resposta incompatÃƒÂ­vel ou ausÃƒÂªncia de protocolo adequado, interromper a seleÃƒÂ§ÃƒÂ£o automÃƒÂ¡tica e encaminhar para atendimento humano. NÃƒÂ£o coletar dados clÃƒÂ­nicos alÃƒÂ©m do estritamente necessÃƒÂ¡rio.

O acesso sÃƒÂ³ ÃƒÂ© liberado depois da confirmaÃƒÂ§ÃƒÂ£o do pagamento. A triagem e a entrega devem ser idempotentes, auditÃƒÂ¡veis e permitir reprocessamento sem duplicar concessÃƒÂµes ou mensagens. O produto Essencial nÃƒÂ£o promete prescriÃƒÂ§ÃƒÂ£o individualizada: oferece o protocolo pronto mais adequado entre os disponÃƒÂ­veis, com base nas respostas.

## ADR-007 Ã¢â‚¬â€ CatÃƒÂ¡logo pÃƒÂºblico com trÃƒÂªs ofertas e escopos definidos

Status: aceito.

A landing page e a vitrine principal terÃƒÂ£o somente trÃƒÂªs ofertas para reduzir fricÃƒÂ§ÃƒÂ£o de escolha:

1. **Treino Essencial Ã¢â‚¬â€ R$ 27,90, pagamento ÃƒÂºnico:** triagem curta apÃƒÂ³s confirmaÃƒÂ§ÃƒÂ£o do pagamento e seleÃƒÂ§ÃƒÂ£o orientada de um protocolo existente, previamente validado e elegÃƒÂ­vel. NÃƒÂ£o ÃƒÂ© prescriÃƒÂ§ÃƒÂ£o individual.
2. **Clube Treinador Ruan Ã¢â‚¬â€ R$ 39,90/mÃƒÂªs:** acesso recorrente ÃƒÂ  biblioteca do Clube, um conteÃƒÂºdo educativo/tÃƒÂ©cnico por semana, um desafio mensal e pelo menos um novo material ou atualizaÃƒÂ§ÃƒÂ£o por mÃƒÂªs. NÃƒÂ£o inclui prescriÃƒÂ§ÃƒÂ£o individual nem suporte individual ilimitado.
3. **Consultoria Premium Ã¢â‚¬â€ R$ 197,00/mÃƒÂªs:** avaliaÃƒÂ§ÃƒÂ£o individual, planejamento e prescriÃƒÂ§ÃƒÂ£o personalizados, entrega pelo MFIT, um check-in semanal, atÃƒÂ© um ajuste programado por mÃƒÂªs, reavaliaÃƒÂ§ÃƒÂ£o a cada oito semanas e suporte WhatsApp de segunda a sexta, com prazo de resposta de atÃƒÂ© dois dias ÃƒÂºteis.

A Consultoria Premium exige atuaÃƒÂ§ÃƒÂ£o direta do Treinador Ruan. NÃƒÂ£o inclui atendimento 24 horas, prescriÃƒÂ§ÃƒÂ£o nutricional, diagnÃƒÂ³stico ou tratamento clÃƒÂ­nico.

EvoluÃƒÂ§ÃƒÂ£o (R$ 47,90) e Combo Completo (R$ 67,90) deixam de ser ofertas principais/publicadas. Permanecem apenas como referÃƒÂªncias histÃƒÂ³ricas, sem cadastro ativo ou divulgaÃƒÂ§ÃƒÂ£o atÃƒÂ© que seus escopos sejam novamente aprovados.

Para Portugal, mantÃƒÂªm-se como referÃƒÂªncias anteriores Essencial Ã¢â€šÂ¬ 7,90 e Clube Ã¢â€šÂ¬ 14,90/mÃƒÂªs. O preÃƒÂ§o portuguÃƒÂªs da Consultoria Premium estÃƒÂ¡ pendente; nÃƒÂ£o converter automaticamente o preÃƒÂ§o brasileiro.

A comunicaÃƒÂ§ÃƒÂ£o deve descrever com transparÃƒÂªncia a natureza da entrega: o Essencial seleciona um protocolo existente adequado ÃƒÂ s respostas; o Clube oferece conteÃƒÂºdo recorrente; o Premium oferece trabalho profissional individualizado. A experiÃƒÂªncia de atendimento deve manter a identidade comercial do Treinador Ruan, sem alegaÃƒÂ§ÃƒÂµes falsas sobre como o atendimento ÃƒÂ© operado.

A publicaÃƒÂ§ÃƒÂ£o e a cobranÃƒÂ§a de cada oferta dependem da disponibilidade real dos materiais e processos descritos. Protocolos sÃƒÂ³ podem ser entregues apÃƒÂ³s validaÃƒÂ§ÃƒÂ£o do conteÃƒÂºdo, ativaÃƒÂ§ÃƒÂ£o e configuraÃƒÂ§ÃƒÂ£o de link MFIT vÃƒÂ¡lido.

## ClassificaÃƒÂ§ÃƒÂ£o tÃƒÂ©cnica dos 16 protocolos (revisÃƒÂ£o de 23/11/2026)

A classificaÃƒÂ§ÃƒÂ£o comercial/tÃƒÂ©cnica ÃƒÂ© baseada no tÃƒÂ­tulo do protocolo, nos exercÃƒÂ­cios, na divisÃƒÂ£o semanal apresentada, no volume, nos intervalos, nos mÃƒÂ©todos e no equipamento necessÃƒÂ¡rio. Categorias internas do MFIT nÃƒÂ£o sÃƒÂ£o usadas como critÃƒÂ©rio. A classificaÃƒÂ§ÃƒÂ£o nÃƒÂ£o substitui avaliaÃƒÂ§ÃƒÂ£o individual e nÃƒÂ£o define frequÃƒÂªncia semanal quando ela nÃƒÂ£o estÃƒÂ¡ explicitamente documentada.

| CÃƒÂ³digo | Objetivo                | Local    | DivisÃƒÂ£o           | MÃƒÂ©todo predominante                                          | Perfil de prescriÃƒÂ§ÃƒÂ£o                                  | RevisÃƒÂ£o                        |
| ------- | ----------------------- | -------- | ------------------ | ------------------------------------------------------------- | ------------------------------------------------------- | ------------------------------- |
| EMG-001 | Emagrecimento           | Academia | ABC                | Misto (resistÃƒÂªncia + cardio intercalado)                     | PadrÃƒÂ£o                                                 | Pendente                        |
| EMG-002 | Emagrecimento           | Academia | Anterior/posterior | Misto (resistÃƒÂªncia + cardio intercalado)                     | PadrÃƒÂ£o                                                 | Pendente                        |
| EMG-003 | Condicionamento fÃƒÂ­sico | Academia | Fullbody           | Misto (resistÃƒÂªncia + cardio intercalado e final)             | PadrÃƒÂ£o                                                 | Pendente                        |
| HPA-001 | Hipertrofia             | Academia | ABC                | Tradicional                                                   | AdaptaÃƒÂ§ÃƒÂ£o                                             | Pendente                        |
| HPA-002 | Hipertrofia             | Academia | ABCD               | Tradicional                                                   | AdaptaÃƒÂ§ÃƒÂ£o                                             | Pendente                        |
| HPA-003 | Hipertrofia             | Academia | ABCDE              | Tradicional                                                   | AdaptaÃƒÂ§ÃƒÂ£o                                             | Pendente                        |
| HPA-004 | Hipertrofia             | Academia | Anterior/posterior | Tradicional                                                   | AdaptaÃƒÂ§ÃƒÂ£o                                             | Pendente                        |
| HPA-005 | Hipertrofia             | Academia | Fullbody           | Tradicional                                                   | AdaptaÃƒÂ§ÃƒÂ£o                                             | Pendente                        |
| HPA-006 | Hipertrofia             | Academia | Superior/inferior  | Tradicional                                                   | AdaptaÃƒÂ§ÃƒÂ£o                                             | Pendente                        |
| HPA-007 | Hipertrofia             | Academia | ABC                | Bi-set/supersÃƒÂ©rie e combinaÃƒÂ§ÃƒÂµes                            | MÃƒÂ©todos avanÃƒÂ§ados                                     | Pendente                        |
| HPA-008 | Hipertrofia             | Academia | ABCD               | Tradicional, com diferenciaÃƒÂ§ÃƒÂ£o avanÃƒÂ§ada insuficiente       | MÃƒÂ©todos avanÃƒÂ§ados (mantido por decisÃƒÂ£o do treinador) | **Pendente: revisÃƒÂ£o tÃƒÂ©cnica** |
| HPA-009 | Hipertrofia             | Academia | ABCDE              | MÃƒÂ©todos avanÃƒÂ§ados, cadÃƒÂªncia, isometria, alto volume e HIIT | MÃƒÂ©todos avanÃƒÂ§ados                                     | Pendente                        |
| HPA-010 | Hipertrofia             | Academia | Anterior/posterior | CombinaÃƒÂ§ÃƒÂµes e isometrias                                    | MÃƒÂ©todos avanÃƒÂ§ados                                     | Pendente                        |
| HPA-011 | Hipertrofia             | Academia | Fullbody           | CombinaÃƒÂ§ÃƒÂµes e isometrias                                    | MÃƒÂ©todos avanÃƒÂ§ados                                     | Pendente                        |
| HPA-012 | Hipertrofia             | Academia | Superior/inferior  | SupersÃƒÂ©ries e isometrias                                     | MÃƒÂ©todos avanÃƒÂ§ados                                     | Pendente                        |
| CAS-001 | Condicionamento fÃƒÂ­sico | Casa     | ABC                | Circuito/tempo e peso corporal ou carga improvisada           | PadrÃƒÂ£o                                                 | Pendente                        |

### ObservaÃƒÂ§ÃƒÂµes de validaÃƒÂ§ÃƒÂ£o

- HPA-008 mantÃƒÂ©m a classificaÃƒÂ§ÃƒÂ£o avanÃƒÂ§ada conforme decisÃƒÂ£o do treinador, mas nÃƒÂ£o deve ser apresentado como tecnicamente revisado ou aprovado. O conteÃƒÂºdo observado se aproxima de uma divisÃƒÂ£o tradicional 3x15 com intervalos de 60 segundos e precisa de revisÃƒÂ£o para confirmar a diferenciaÃƒÂ§ÃƒÂ£o prometida.
- EMG-003 ÃƒÂ© classificado como condicionamento fÃƒÂ­sico por decisÃƒÂ£o do treinador. A sessÃƒÂ£o observada combina movimentos resistidos de corpo inteiro e blocos de esteira; nÃƒÂ£o ÃƒÂ© um protocolo exclusivamente aerÃƒÂ³bio.
- HPA-009 merece conferÃƒÂªncia de volume total, recuperaÃƒÂ§ÃƒÂ£o entre sessÃƒÂµes e tolerÃƒÂ¢ncia ao HIIT antes de aprovaÃƒÂ§ÃƒÂ£o.
- A divisÃƒÂ£o ABC/ABCD/ABCDE representa a organizaÃƒÂ§ÃƒÂ£o das sessÃƒÂµes no material, nÃƒÂ£o uma frequÃƒÂªncia semanal garantida. A frequÃƒÂªncia fica fora do cadastro atÃƒÂ© confirmaÃƒÂ§ÃƒÂ£o explÃƒÂ­cita.
- Todos os protocolos permanecem em revisÃƒÂ£o pendente e em status DRAFT. Nenhum link MFIT foi alterado e nenhum treino foi editado.

## SeleÃƒÂ§ÃƒÂ£o determinÃƒÂ­stica de protocolo (23/11/2026)

Implementado no `CatalogService` o caso de uso `selectEligibleProtocol(criteria)`, com consulta dedicada no repositÃƒÂ³rio Prisma. A seleÃƒÂ§ÃƒÂ£o exige correspondÃƒÂªncia de objetivo e local, aceita divisÃƒÂ£o e perfil de prescriÃƒÂ§ÃƒÂ£o opcionais, e considera elegÃƒÂ­vel somente protocolo com `status=ACTIVE`, `reviewStatus=APPROVED` e `mfitAccessUrl` HTTPS. O repositÃƒÂ³rio ordena por cÃƒÂ³digo ascendente para garantir resultado estÃƒÂ¡vel; se nenhum protocolo corresponder, a operaÃƒÂ§ÃƒÂ£o falha de forma explÃƒÂ­cita e nÃƒÂ£o faz fallback para protocolos em rascunho ou pendentes.

O caso de uso permanece interno ao mÃƒÂ³dulo, sem rota HTTP pÃƒÂºblica nesta etapa, pois o projeto ainda nÃƒÂ£o possui autenticaÃƒÂ§ÃƒÂ£o/autorizaÃƒÂ§ÃƒÂ£o administrativa e o endpoint nÃƒÂ£o deve expor links de acesso MFIT. A exposiÃƒÂ§ÃƒÂ£o via API serÃƒÂ¡ feita apÃƒÂ³s implementar controle de acesso e definir os campos da triagem comercial. NÃƒÂ£o hÃƒÂ¡ critÃƒÂ©rio de frequÃƒÂªncia ou nÃƒÂ­vel de experiÃƒÂªncia no algoritmo porque esses dados ainda nÃƒÂ£o estÃƒÂ£o validados no cadastro.

## ADR-008 Ã¢â‚¬â€ Modelo de cobranÃƒÂ§a dos produtos

Status: aceito.

O catÃƒÂ¡logo diferencia `ONE_TIME` de `RECURRING`. Produtos recorrentes tambÃƒÂ©m informam `billingInterval`; nesta etapa o intervalo suportado ÃƒÂ© `MONTHLY`. A consistÃƒÂªncia ÃƒÂ© garantida no banco: compra ÃƒÂºnica exige intervalo nulo e recorrÃƒÂªncia exige intervalo preenchido. Isso evita inferir recorrÃƒÂªncia apenas pelo preÃƒÂ§o ou nome do produto e fornece base explÃƒÂ­cita para futura integraÃƒÂ§ÃƒÂ£o com preÃƒÂ§os do provedor de pagamento.

O seed inicial cadastra trÃƒÂªs ofertas com cÃƒÂ³digos estÃƒÂ¡veis e operaÃƒÂ§ÃƒÂ£o idempotente: `TREINO-ESSENCIAL` (R$ 27,90, compra ÃƒÂºnica), `CLUBE-TREINADOR-RUAN` (R$ 39,90/mÃƒÂªs) e `CONSULTORIA-PREMIUM` (R$ 197,00/mÃƒÂªs). Todos permanecem `DRAFT`. Nenhum protocolo ÃƒÂ© associado atÃƒÂ© a revisÃƒÂ£o tÃƒÂ©cnica, aprovaÃƒÂ§ÃƒÂ£o e configuraÃƒÂ§ÃƒÂ£o de link MFIT vÃƒÂ¡lido. O seed nÃƒÂ£o cria preÃƒÂ§os/planos no Stripe, sessÃƒÂµes de checkout ou permissÃƒÂµes de acesso.

## ADR-009 â€” Triagem mÃ­nima do Treino Essencial

Status: aceito para a camada de domÃ­nio/aplicaÃ§Ã£o.

A triagem mÃ­nima coleta somente objetivo (`ProtocolObjective`), local de treino (`TrainingLocation`) e divisÃ£o preferida opcional (`TrainingSplit`). A divisÃ£o Ã© preferÃªncia, nÃ£o frequÃªncia semanal nem indicador de experiÃªncia. O fluxo nÃ£o pergunta nem infere nÃ­vel de experiÃªncia, lesÃµes, doenÃ§as ou condiÃ§Ãµes clÃ­nicas. `PrescriptionProfile` permanece sob classificaÃ§Ã£o/revisÃ£o tÃ©cnica do protocolo e nunca Ã© escolhido pelo cliente.

`toProtocolSelectionCriteria` valida novamente os enums em runtime e converte as respostas diretamente em `ProtocolSelectionCriteria`. `EssentialTriageService` delega ao seletor determinÃ­stico existente, que sÃ³ considera protocolos ativos, aprovados e com URL HTTPS.

Limites deliberados desta entrega: ainda nÃ£o existe endpoint HTTP, persistÃªncia de respostas ou orquestraÃ§Ã£o com pedido pago. A exposiÃ§Ã£o pÃºblica fica bloqueada atÃ© implementar autenticaÃ§Ã£o/autorizaÃ§Ã£o e validar que o pedido do cliente estÃ¡ pago e contÃ©m o produto Treino Essencial. Nenhum link MFIT Ã© retornado por rota pÃºblica nesta etapa.

## ADR-010 - Persistencia da triagem do Treino Essencial

Status: implementado na camada de persistencia e aplicacao; exposicao HTTP pendente.

Cada pedido pago contendo o snapshot do produto `TREINO-ESSENCIAL` pode possuir uma unica submissao de triagem, garantida por restricao UNIQUE em `order_id`. A submissao armazena somente objetivo, local e divisao preferida opcional. A camada de persistencia revalida o estado do pedido e o produto comprado, seleciona apenas protocolos associados ao produto e que estejam `ACTIVE`, `APPROVED` e com URL HTTPS. A ordenacao por codigo torna a escolha deterministica.

Quando nao existe protocolo elegivel, as respostas sao preservadas com status `AWAITING_PROTOCOL`; quando existe, o status e `MATCHED` e o identificador do protocolo e armazenado. O link MFIT nao faz parte do retorno do caso de uso. A gravacao da submissao e do evento de auditoria ocorre na mesma transacao serializavel. Reenvios com as mesmas respostas retornam a submissao existente; respostas divergentes para o mesmo pedido geram conflito.

A rota HTTP permanece deliberadamente ausente. Antes de expor a funcionalidade, e obrigatorio implementar autenticacao/autorizacao e validar a identidade do titular do pedido. Nenhum protocolo esta atualmente associado ao produto no catalogo; portanto, nenhuma selecao pode ser concluida ate que associacoes e revisoes sejam aprovadas. Nenhum treino ou link MFIT foi alterado.

## Seguranca administrativa

A autenticacao por token administrativo foi removida por decisao de produto. Os endpoints de catalogo nao exigem credencial na aplicacao e devem permanecer restritos a ambiente/rede administrativa; nao publicar a API diretamente na internet enquanto nao houver uma estrategia de acesso adequada. A triagem de clientes continua sem rota HTTP. O webhook Stripe mantem validacao propria de assinatura.

## ADR-011 - Checkout pÃºblico e ativaÃ§Ã£o de pedidos

Status: implementado na API; integraÃ§Ã£o externa e publicaÃ§Ã£o comercial pendentes.

A API expÃµe `GET /api/v1/checkout/products` apenas para produtos `ACTIVE` e `POST /api/v1/checkout/sessions` para iniciar o Stripe Checkout. O pedido e o snapshot do produto sÃ£o persistidos antes da criaÃ§Ã£o da sessÃ£o. A sessÃ£o recebe metadados com os identificadores locais do pedido e cliente; o preÃ§o Ã© calculado a partir do catÃ¡logo no servidor, nunca confiado ao navegador. Produtos recorrentes usam Checkout `subscription` com recorrÃªncia mensal; compra avulsa usa `payment`.

A compra exige telefone E.164 e consentimento explÃ­cito para mensagens transacionais no WhatsApp. Consentimento de marketing Ã© separado e opcional. O retorno do checkout nÃ£o concede acesso: somente webhook Stripe com assinatura vÃ¡lida e estado de pagamento confirmado marca o pedido como pago, cria a jornada pendente e registra auditoria. Eventos duplicados permanecem protegidos pela chave Ãºnica do provedor.

A API ainda nÃ£o envia mensagens WhatsApp nem libera links MFIT. Produtos permanecem em DRAFT atÃ© aprovaÃ§Ã£o comercial/conteÃºdo. Credenciais Stripe e URLs pÃºblicas precisam ser configuradas por ambiente. A landing page e a integraÃ§Ã£o WhatsApp sÃ£o entregas seguintes.

## Aditivo de decisÃ£o â€” experiÃªncia, disponibilidade e elegibilidade do Essencial (24/11/2026)

Este aditivo atualiza os trechos anteriores de ADR-009/ADR-010 que descreviam somente objetivo, local e divisÃ£o opcional. A triagem implementada agora exige `experience` (`BEGINNER`, `INTERMEDIATE`, `ADVANCED`) e `weeklyAvailability` (`TWO_DAYS`, `THREE_DAYS`, `FOUR_DAYS`, `FIVE_OR_MORE_DAYS`), valida os enums e persiste ambos os campos na resposta e na auditoria.

A matriz individual estÃ¡ em `docs/ESSENTIAL_PROTOCOL_MATRIX.md`. Com base nas classificaÃ§Ãµes documentadas: EMG-001 a EMG-003 sÃ£o iniciantes pelo tÃ­tulo; HPA-001 a HPA-006 pertencem ao perfil de adaptaÃ§Ã£o, adotado como BEGINNER para triagem; HPA-007 a HPA-012 sÃ£o avanÃ§ados conforme a classificaÃ§Ã£o de mÃ©todos do treinador. CAS-001 nÃ£o tem experiÃªncia mÃ­nima explicitada. Nenhum protocolo tem frequÃªncia semanal mÃ­nima comprovada nas fontes consultadas. INTERMEDIATE tambÃ©m nÃ£o tem associaÃ§Ã£o aprovada a um protocolo especÃ­fico.

A confirmaÃ§Ã£o do treinador registrada em 23/11/2026 informa que a revisÃ£o tÃ©cnica dos 16 protocolos foi concluÃ­da e que Protocol e ProtocolVersion v1 foram marcados APPROVED. Isso substitui a indicaÃ§Ã£o histÃ³rica de pendÃªncia para HPA-008/HPA-009, sem alterar o fato de que todas as versÃµes continuam DRAFT e nÃ£o publicadas.

A implementaÃ§Ã£o permanece deliberadamente fail-closed: atÃ© que a frequÃªncia semanal seja conferida no material MFIT e que CAS-001/INTERMEDIATE tenham regra explÃ­cita, a triagem persiste `AWAITING_PROTOCOL`, sem selecionar protocolo e sem conceder acesso. NÃ£o inferir frequÃªncia a partir de ABC/ABCD/ABCDE. A consulta externa nÃ£o conseguiu abrir os links MFIT; a verificaÃ§Ã£o da frequÃªncia exige acesso autenticado do treinador.

## EvidÃªncia complementar dos PDFs MFIT â€” 24/11/2026

Os 16 PDFs enviados pelo treinador foram baixados e analisados. A matriz com nome de rotina, quantidade de sessÃµes, rÃ³tulo de experiÃªncia e disponibilidade semanal estÃ¡ em docs/ESSENTIAL_PROTOCOL_MATRIX.md. Nenhum PDF informa frequÃªncia semanal explÃ­cita; a quantidade de sessÃµes distintas no documento nÃ£o deve ser convertida em dias por semana.

Os rÃ³tulos efetivamente exibidos sÃ£o: EMG-001 a EMG-003 Iniciante; HPA-001 a HPA-006 AdaptaÃ§Ã£o; HPA-007 e HPA-008 AvanÃ§ado; HPA-009 IntermediÃ¡rio (apesar do tÃ­tulo AvanÃ§ado); HPA-010 a HPA-012 AvanÃ§ado; CAS-001 IntermediÃ¡rio. Portanto, a polÃ­tica anterior de tratar HPA-001 a HPA-006 como BEGINNER nÃ£o estÃ¡ confirmada pelo PDF e deve aguardar decisÃ£o do treinador. AdaptaÃ§Ã£o pode exigir categoria prÃ³pria. A classificaÃ§Ã£o de HPA-009 tambÃ©m requer confirmaÃ§Ã£o.

AtÃ© resolver essas classificaÃ§Ãµes e definir frequÃªncia semanal mÃ­nima por protocolo, a seleÃ§Ã£o automÃ¡tica permanece desabilitada/fail-closed e nÃ£o concede acesso.

## RevisÃ£o da matriz de protocolos â€” 24/11/2026

A classificaÃ§Ã£o tÃ©cnica dos 16 PDFs foi consolidada em docs/ESSENTIAL_PROTOCOL_MATRIX.md. A implementaÃ§Ã£o mantÃ©m separados nÃ­vel tÃ©cnico, divisÃ£o/sessÃµes e disponibilidade semanal. ABC pode ser distribuÃ­do em 3, 4, 5 ou 6 dias por rotaÃ§Ã£o cÃ­clica; a divisÃ£o nÃ£o equivale Ã  frequÃªncia. A disponibilidade FIVE_OR_MORE_DAYS nÃ£o distingue cinco de seis dias, portanto o agendador requer a quantidade exata. Fullbody nÃ£o recebe repetiÃ§Ã£o automÃ¡tica. A triagem permanece fail-closed, sem seleÃ§Ã£o ou concessÃ£o de acesso.

## FrequÃªncia semanal exata e Fullbody â€” 24/11/2026

A triagem recebe `trainingDays` inteiro entre 2 e 6, eliminando o bucket FIVE_OR_MORE_DAYS. Disponibilidade semanal nÃ£o autoriza repetiÃ§Ã£o automÃ¡tica. FULL_BODY fica fora da seleÃ§Ã£o automÃ¡tica atÃ© validaÃ§Ã£o da regra de recuperaÃ§Ã£o; a triagem permanece fail-closed.

## ADR-012 â€” Voz comercial em primeira pessoa e identidade do atendimento

Status: aceito com limite de transparÃªncia.

A experiÃªncia conversacional deve manter a voz comercial do Treinador Ruan: portuguÃªs brasileiro natural, pessoal, consistente com a marca e redigido em primeira pessoa quando apropriado. O atendimento nÃ£o deve se apresentar espontaneamente como IA, bot, robÃ´, ChatGPT ou assistente virtual, nem inserir explicaÃ§Ãµes tÃ©cnicas sobre a automaÃ§Ã£o em mensagens comuns. A conversa deve soar como o atendimento oficial do Treinador Ruan, sem linguagem mecÃ¢nica.

Esse padrÃ£o de voz nÃ£o autoriza falsidade ou personificaÃ§Ã£o enganosa. O sistema nÃ£o pode afirmar que Ã© Ruan, que Ã© uma pessoa humana, que realizou pessoalmente uma avaliaÃ§Ã£o ou aÃ§Ã£o que nÃ£o realizou, nem inventar experiÃªncias, decisÃµes ou promessas em nome do treinador. Se o cliente perguntar diretamente quem ou o que estÃ¡ respondendo, ou se uma obrigaÃ§Ã£o legal/regulatÃ³ria exigir informaÃ§Ã£o, responder de forma breve, verdadeira e nÃ£o evasiva, sem alegar ser humano. Quando for necessÃ¡ria atuaÃ§Ã£o real do treinador, informar que o caso serÃ¡ encaminhado para verificaÃ§Ã£o pessoal e sÃ³ confirmar retorno ou aÃ§Ã£o depois de sua realizaÃ§Ã£o.

Exemplos de voz:

- â€œVou te ajudar com isso. Primeiro, me conta qual Ã© seu objetivo.â€
- â€œVou conferir essa informaÃ§Ã£o e te retorno assim que tiver a confirmaÃ§Ã£o.â€ (usar somente quando houver fluxo real de encaminhamento/retorno)
- Em pergunta direta sobre a natureza do atendimento: esclarecer com honestidade que se trata de atendimento automatizado em nome do Treinador Ruan, sem fingir identidade humana.

CritÃ©rios de aceite:

1. NÃ£o divulgar espontaneamente a tecnologia ou automaÃ§Ã£o em mensagens rotineiras.
2. Usar a voz e a primeira pessoa da marca, sem afirmar ser o prÃ³prio Ruan ou uma pessoa humana.
3. NÃ£o inventar que o treinador revisou, avaliou, aprovou, respondeu ou executou algo.
4. Responder com transparÃªncia quando perguntado diretamente ou quando exigido por lei/regulamento.
5. Encaminhar casos que dependam de decisÃ£o/atuaÃ§Ã£o profissional real e nÃ£o prometer retorno sem mecanismo operacional.
6. Manter pagamento, elegibilidade, seleÃ§Ã£o de protocolo e concessÃ£o de acesso sob autoridade do backend.

## ADR-013 â€” Aprendizado contÃ­nuo baseado em evidÃªncias e experimentos

Status: aceito como direÃ§Ã£o de produto; implementaÃ§Ã£o incremental pendente.

A Ruan IA deve evoluir junto com os atendimentos e resultados comerciais, identificando padrÃµes de dÃºvidas, objeÃ§Ãµes, abandono, conversÃ£o, qualidade de resposta e entrega. O aprendizado serÃ¡ implementado por eventos estruturados, mÃ©tricas agregadas, avaliaÃ§Ãµes versionadas, experimentos controlados e propostas de melhoria aprovadas.

NÃ£o realizar treinamento automÃ¡tico/irrestrito do modelo com transcriÃ§Ãµes reais, nem permitir que a IA altere autonomamente prompts, preÃ§os, ofertas, protocolos, critÃ©rios de elegibilidade, mensagens ou polÃ­ticas. AlteraÃ§Ãµes de comportamento exigem evidÃªncia, versÃ£o, aprovaÃ§Ã£o autorizada, monitoramento e rollback. Dados de saÃºde/lesÃ£o, pagamento, segredos e informaÃ§Ãµes sensÃ­veis nÃ£o entram no pipeline analÃ­tico/IA. OtimizaÃ§Ã£o deve equilibrar conversÃ£o com reclamaÃ§Ãµes, reembolsos, chargebacks, opt-out, handoff e falhas de entrega.

A arquitetura detalhada, contratos de eventos, mÃ©tricas, avaliaÃ§Ã£o, experimentaÃ§Ã£o, governanÃ§a e fases estÃ£o em docs/RUAN_INTELLIGENCE_LEARNING.md. O primeiro escopo continua limitado ao Treino Essencial; esta decisÃ£o nÃ£o autoriza checkout, campanha ou mensagem real.

### EMG-003 ? classificaÃ§Ã£o combinada confirmada (26/11/2026)

- DecisÃ£o explÃ­cita do treinador: objetivo principal **Condicionamento FÃ­sico** (`CONDITIONING`); objetivo secundÃ¡rio **Emagrecimento** (`WEIGHT_LOSS`). NÃ­vel Iniciante e divisÃ£o Fullbody permanecem.
- Nome canÃ´nico: `Condicionamento FÃ­sico e Emagrecimento - Iniciante - Fullbody 1`.
- `Protocol.objective` e `ProtocolSeries.objective` permanecem `CONDITIONING`; `ProtocolSeries.trackKey=WEIGHT_LOSS_BEGINNER` permanece como agrupamento comercial, sem ser confundido com o objetivo principal.
- `Protocol`, `ProtocolSeries` e `ProtocolVersion` tiveram seus nomes alinhados; a descriÃ§Ã£o de `Protocol`/`ProtocolVersion` registra a hierarquia dos objetivos. O schema atual nÃ£o tem atributo de objetivo secundÃ¡rio; nenhuma migraÃ§Ã£o foi criada.
- PDF 03 e inventÃ¡rio de origem nÃ£o foram alterados. Protocol/versÃ£o continuam `DRAFT`, `isCurrent=false`; produto e checkout continuam inativos.

### AprovaÃ§Ã£o global da taxonomia de exercÃ­cios (26/11/2026)

- O treinador aprovou explicitamente as 120 classifica??es pendentes. O cat?logo passa a ter 122/122 entradas COACH_APPROVED, com reviewRequired=false.
- A aprova??o se refere ? taxonomia (categoria e grupos registrados), n?o a regras de volume, intensidade, recupera??o, frequ?ncia ou publica??o.
- Levantamento Terra e Remada Alta com Carga permanecem sem grupos prim?rios/secund?rios, pois a fonte n?o especifica varia??o/execu??o suficiente; a aprova??o n?o autoriza inferir m?sculos.
- A pend?ncia de s?ries/repeti??es de Panturrilha no Leg Press Horizontal permanece aberta.
- Altera??o feita no c?digo-fonte e testes, sem muta??o no banco, publica??o, ativa??o de produto ou checkout.

## Decisao â€” campo de carga da panturrilha EMG-001 (26/11/2026)

O treinador determinou desconsiderar a carga registrada como   kg em Panturrilha no Leg Press Horizontal, PDF 01 / EMG-001. Esse valor nao deve ser tratado como carga prescrita nem utilizado em calculos. A pendencia de series/repeticoes ilegiveis permanece; nao preencher por inferencia.

## Regra tÃ©cnica v1 â€” cÃ¡lculo descritivo de volume muscular (26/11/2026)

Foi criada `docs/MUSCLE_VOLUME_POLICY.md` e implementada a funÃ§Ã£o pura `calculatePrescribedMuscleVolume` em `src/modules/catalog/domain/muscle-volume.policy.ts`, com testes dedicados. A regra conta sÃ©ries prescritas separando `directSets` (grupos primÃ¡rios) e `indirectSets` (grupos secundÃ¡rios), sem coeficiente fracionÃ¡rio automÃ¡tico. Grupos mÃºltiplos aprovados recebem a contagem integral por mÃºsculo; os totais nÃ£o sÃ£o aditivos entre mÃºsculos. CARDIO/FUNCTIONAL/MOBILITY/STRETCHING sÃ£o excluÃ­dos do volume resistido. ExercÃ­cios combinados permanecem linhas separadas.

O cÃ¡lculo bloqueia o resultado inteiro quando sÃ©ries estÃ£o ausentes/ilegÃ­veis/invalidas, a classificaÃ§Ã£o nÃ£o estÃ¡ aprovada, o mapeamento muscular estÃ¡ vazio ou contÃ©m FULL_BODY/duplicidade/sobreposiÃ§Ã£o. O campo 0 kg da panturrilha EMG-001 permanece desconsiderado por decisÃ£o do treinador; a falta de sÃ©ries continua bloqueando o cÃ¡lculo. Esta Ã© uma mÃ©trica descritiva de sÃ©ries prescritas, nÃ£o de sÃ©ries efetivas, hipertrofia, intensidade ou dose Ã³tima. NÃ£o foi conectada a geraÃ§Ã£o de agenda, prescriÃ§Ã£o, triagem, banco ou publicaÃ§Ã£o.

ValidaÃ§Ã£o: 2 suÃ­tes/16 testes direcionados passaram e `npm run build` passou. A regra nÃ£o altera o estado DRAFT de protocolos/produto nem os gates de checkout.

## Decisao do treinador - equivalencia de Adaptacao na triagem (26/11/2026)

O treinador confirmou que o rotulo AdaptaÃ§Ã£o dos protocolos HPA-001 a HPA-006 equivale a BEGINNER exclusivamente para compatibilidade da selecao do Treino Essencial. O seletor reconhece essa equivalencia somente para os codigos HPA-001..HPA-006 quando o perfil de prescricao registrado for ADAPTATION; nesses casos, aceita experiencia BEGINNER e nao aceita INTERMEDIATE/ADVANCED. A classificacao tecnica original do catalogo, o perfil ADAPTATION, os nomes, exercicios, sessoes e demais metadados permanecem inalterados. Em particular, HPA-003 e HPA-005 continuam com nivel tecnico INTERMEDIATE no catalogo, embora o rotulo de origem AdaptaÃ§Ã£o seja mapeado para BEGINNER apenas na triagem. Esta regra nao supera os gates de publicacao, aprovacao, mapa de sessoes, frequencia/recuperacao, URL MFIT ou ambiguidade.

## Decisï¿½o do treinador ï¿½ polï¿½tica-base de distribuiï¿½ï¿½o semanal (27/11/2026)

O treinador aprovou a polï¿½tica-base para ABC, ABCD, ABCDE, Superior/Inferior e Anterior/Posterior: preservar a ordem original das sessï¿½es; nï¿½o repetir sessï¿½es automaticamente para preencher dias excedentes; quando houver menos dias disponï¿½veis do que sessï¿½es distintas, a continuidade depende do progresso real do aluno; Superior/Inferior e Anterior/Posterior mantï¿½m alternï¿½ncia sem repetir a mesma sessï¿½o em dias consecutivos.

A aprovaï¿½ï¿½o nï¿½o define intervalo mï¿½nimo de recuperaï¿½ï¿½o em dias/horas. Qualquer grupo muscular compartilhado entre sessï¿½es adjacentes exige revisï¿½o humana; a ausï¿½ncia de interseï¿½ï¿½o nï¿½o comprova recuperaï¿½ï¿½o suficiente. Atï¿½ existir regra de recuperaï¿½ï¿½o aprovada por protocolo, o motor permanece `REVIEW_REQUIRED`, sem gerar agenda ou liberar seleï¿½ï¿½o. A continuidade entre semanas tambï¿½m nï¿½o serï¿½ automatizada atï¿½ existir estado persistido de progresso do ciclo. Fullbody mantï¿½m sua polï¿½tica previamente aprovada, sem alteraï¿½ï¿½o.

Implementaï¿½ï¿½o tï¿½cnica: `evaluateWeeklyDistribution` identifica e retorna os grupos sobrepostos em `overlappingGroups`, com motivo `SESSION_OVERLAP_REQUIRES_COACH_REVIEW`; quando nï¿½o hï¿½ sobreposiï¿½ï¿½o, continua exigindo aprovaï¿½ï¿½o especï¿½fica de recuperaï¿½ï¿½o. O campo `schedule` permanece `null`. Testes direcionados: 24/24; ESLint e build aprovados. Nenhuma escrita no banco, publicaï¿½ï¿½o, ativaï¿½ï¿½o ou checkout.

## Auditoria do ciclo completo e transiï¿½ï¿½o de reinï¿½cio ï¿½ 27/11/2026

A detecï¿½ï¿½o de sobreposiï¿½ï¿½o passou a avaliar tambï¿½m a transiï¿½ï¿½o da ï¿½ltima sessï¿½o para a primeira sessï¿½o do ciclo, pois o ciclo ï¿½ repetitivo. Sessï¿½o com marcador `FULL_BODY` gera sinalizaï¿½ï¿½o especï¿½fica `FULL_BODY`. A tabela completa dos 13 protocolos e grupos compartilhados foi registrada em `docs/ESSENTIAL_PROTOCOL_MATRIX.md`.

Resultado: todos os 13 mapas nï¿½o-Fullbody possuem ao menos interseï¿½ï¿½o CORE secundï¿½ria; HPA-002, HPA-003 e HPA-008 tambï¿½m apresentam interseï¿½ï¿½es nï¿½o-CORE; HPA-009 contï¿½m sessï¿½o funcional `FULL_BODY`. Interseï¿½ï¿½o de mapa nï¿½o comprova dose, fadiga ou recuperaï¿½ï¿½o insuficiente. CORE secundï¿½rio exige revisï¿½o da dose dos exercï¿½cios abdominais; nï¿½o deve ser tratado automaticamente como estï¿½mulo primï¿½rio equivalente. Todos seguem `REVIEW_REQUIRED` sem agenda atï¿½ aprovaï¿½ï¿½o profissional especï¿½fica.

## DecisÃ£o do treinador â€” distinÃ§Ã£o entre sobreposiÃ§Ã£o primÃ¡ria, secundÃ¡ria e Fullbody (27/11/2026)

Aprovado pelo treinador:

1. Grupo compartilhado classificado como primÃ¡rio nas duas sessÃµes adjacentes: encaminhar para revisÃ£o especÃ­fica de recuperaÃ§Ã£o.
2. Grupo compartilhado classificado como secundÃ¡rio em pelo menos uma das sessÃµes: encaminhar para revisÃ£o da dose/exercÃ­cios; nÃ£o impor automaticamente intervalo adicional.
3. Marcador de sessÃ£o `FULL_BODY`: encaminhar para revisÃ£o prÃ³pria, separado de grupos musculares individuais.
4. Quando coexistirem categorias, registrar cada uma separadamente. A prioridade do motivo Ã© Fullbody, primÃ¡ria, secundÃ¡ria e polÃ­tica geral pendente.

Implementado em `src/modules/catalog/domain/weekly-distribution.policy.ts`: `overlappingGroups` contÃ©m apenas grupos primÃ¡rios nas duas sessÃµes; `secondaryOverlapGroups` contÃ©m grupos compartilhados com pelo menos uma classificaÃ§Ã£o secundÃ¡ria; `fullBodySessionOverlap` indica a presenÃ§a de sessÃ£o ampla adjacente. Motivos especÃ­ficos: `PRIMARY_SESSION_OVERLAP_REQUIRES_RECOVERY_REVIEW`, `SECONDARY_SESSION_OVERLAP_REQUIRES_DOSE_REVIEW` e `FULL_BODY_SESSION_REQUIRES_COACH_REVIEW`. Nenhuma categoria libera agenda: status continua `REVIEW_REQUIRED`, `schedule=null`.

Matriz detalhada dos 13 protocolos em `docs/ESSENTIAL_PROTOCOL_MATRIX.md`. NÃ£o foram definidos intervalos mÃ­nimos nem critÃ©rios de recuperaÃ§Ã£o por protocolo.

## Decisï¿½o do treinador ï¿½ separaï¿½ï¿½o entre sobreposiï¿½ï¿½o primï¿½ria e secundï¿½ria (27/11/2026)

O treinador aprovou separar a sobreposiï¿½ï¿½o de grupos primï¿½rios da sobreposiï¿½ï¿½o de grupos secundï¿½rios:

- Primï¿½rio em ambas as sessï¿½es adjacentes: `PRIMARY_SESSION_OVERLAP_REQUIRES_RECOVERY_REVIEW`, com grupos em `overlappingGroups`.
- Presente em ambas, mas secundï¿½rio em pelo menos uma sessï¿½o: `SECONDARY_SESSION_OVERLAP_REQUIRES_DOSE_REVIEW`, com grupos em `secondaryOverlapGroups`; revisar exercï¿½cios, sï¿½ries e duraï¿½ï¿½o sem impor automaticamente descanso equivalente ï¿½ sobreposiï¿½ï¿½o primï¿½ria.
- Sessï¿½o marcada `FULL_BODY` adjacente a outra: `FULL_BODY_SESSION_REQUIRES_COACH_REVIEW`, `fullBodySessionOverlap=true`, exigindo revisï¿½o especï¿½fica.

A classificaï¿½ï¿½o nï¿½o presume dose efetiva, fadiga, recuperaï¿½ï¿½o insuficiente, coeficientes fracionï¿½rios ou intervalos mï¿½nimos. Mesmo os casos somente secundï¿½rios continuam sem agenda automï¿½tica atï¿½ aprovaï¿½ï¿½o especï¿½fica da polï¿½tica de recuperaï¿½ï¿½o. Resultado dos 13 protocolos registrado em `docs/ESSENTIAL_PROTOCOL_MATRIX.md`.

## Decisao do treinador ï¿½ distinï¿½ï¿½o de sobreposiï¿½ï¿½o primï¿½ria e secundï¿½ria (27/11/2026)

O treinador aprovou separar a anï¿½lise de sobreposiï¿½ï¿½o muscular conforme o papel do grupo em cada sessï¿½o adjacente:

- **Primï¿½ria:** se o grupo compartilhado estiver classificado como primï¿½rio em pelo menos uma das duas sessï¿½es, registrar em `overlappingGroups` e exigir revisï¿½o especï¿½fica de recuperaï¿½ï¿½o (`PRIMARY_SESSION_OVERLAP_REQUIRES_RECOVERY_REVIEW`). Isso nï¿½o define intervalo mï¿½nimo nem libera agenda.
- **Secundï¿½ria:** somente quando o grupo compartilhado estiver classificado como secundï¿½rio nas duas sessï¿½es, registrar em `secondaryOverlapGroups` e exigir revisï¿½o da dose/exercï¿½cios (`SECONDARY_SESSION_OVERLAP_REQUIRES_DOSE_REVIEW`). Nï¿½o impor descanso automaticamente nem tratar como estï¿½mulo primï¿½rio equivalente.
- **Sessï¿½o ampla Fullbody:** quando o marcador `FULL_BODY` estiver presente em uma transiï¿½ï¿½o, encaminhar para revisï¿½o prï¿½pria (`FULL_BODY_SESSION_REQUIRES_COACH_REVIEW`), sem misturar esse marcador com grupos musculares isolados.

A regra avalia tambï¿½m a transiï¿½ï¿½o final->inicial do ciclo. Todas as decisï¿½es permanecem `REVIEW_REQUIRED`, com `schedule=null`, atï¿½ aprovaï¿½ï¿½o de critï¿½rios de recuperaï¿½ï¿½o por protocolo. Nenhuma frequï¿½ncia/intervalo foi inferida.

Implementaï¿½ï¿½o em `src/modules/catalog/domain/weekly-distribution.policy.ts`; testes cobrem CORE secundï¿½rio, grupos primï¿½rios, coexistï¿½ncia de grupos primï¿½rios/secundï¿½rios e sessï¿½o Fullbody funcional. Teste direcionado: 18/18 aprovado. Lint/build em validaï¿½ï¿½o separada nesta revisï¿½o.

## RetificaÃ§Ã£o â€” reconciliaÃ§Ã£o da taxonomia e auditoria de dose (26/11/2026)

A decisÃ£o anterior registrou a aprovaÃ§Ã£o das 120 classificaÃ§Ãµes que estavam pendentes. A reconciliaÃ§Ã£o posterior do inventÃ¡rio encontrou 122 nomes distintos de exercÃ­cios, todos com correspondÃªncia para as 122 entradas da taxonomia e todos aprovados. O inventÃ¡rio possui 455 ocorrÃªncias distribuÃ­das em 16 protocolos e 45 sessÃµes; o arquivo JSON foi atualizado para refletir `SOURCE_REVIEWED_COACH_APPROVED` e `classificationStatus=COACH_APPROVED` nas 455 ocorrÃªncias.

A aprovaÃ§Ã£o nÃ£o preenche prescriÃ§Ãµes ausentes, nÃ£o converte repetiÃ§Ãµes associadas a tempo em sÃ©ries e nÃ£o autoriza inferir grupos musculares. `Levantamento Terra` e `Remada Alta com Carga` continuam aprovados com grupos primÃ¡rios/secundÃ¡rios vazios, conforme decisÃ£o anterior.

A reconciliaÃ§Ã£o de CORE direto/indireto por sessÃ£o estÃ¡ em `docs/PROTOCOL_RECOVERY_DOSE_AUDIT.md`. CorreÃ§Ãµes de dose que devem ser consideradas: HPA-002 sessÃ£o D=3 diretas+3 indiretas; HPA-003 sessÃ£o B=3+3; HPA-008 sessÃ£o D=3+12; HPA-009 sessÃ£o E=12+12. A contagem parcial nÃ£o representa volume completo quando hÃ¡ bloqueios documentais e nÃ£o mede recuperaÃ§Ã£o.

Todos os protocolos divididos permanecem `REVIEW_REQUIRED`, sem agenda automÃ¡tica. NÃ£o foram definidos intervalos mÃ­nimos. Nenhuma publicaÃ§Ã£o, ativaÃ§Ã£o, alteraÃ§Ã£o de banco, migration ou checkout foi autorizada por esta retificaÃ§Ã£o.
Retificaï¿½ï¿½o 27/11/2026: o treinador confirmou que N repetiï¿½ï¿½es; T segundos significa N sï¿½ries de T segundos. Inventï¿½rio estruturado com interpretedSetCount, interpretedSetDurationSeconds e interpretationBasis, preservando a transcriï¿½ï¿½o. Totais CORE anteriores afetados ficam superados atï¿½ recï¿½lculo por sessï¿½o. Levantamento Terra e Remada Alta com Carga permanecem sem mapeamento anatï¿½mico.
