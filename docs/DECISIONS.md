# DecisÃµes de produto e arquitetura

## ADR-001 â€” MFIT permanece como plataforma de treino

Status: aceito.

A plataforma prÃ³pria nÃ£o mantÃ©m editor nem histÃ³rico de exercÃ­cios. O protocolo comercial aponta para um link HTTPS de acesso MFIT. Isso evita duplicidade e reduz escopo. NÃ£o presumir existÃªncia de API MFIT.

## ADR-002 â€” MonÃ³lito modular no MVP

Status: aceito.

Manter NestJS e PostgreSQL em um Ãºnico deploy com mÃ³dulos de domÃ­nio isolados. Evitar microserviÃ§os antes de existir necessidade operacional comprovada.

## ADR-003 â€” Backend Ã© autoridade de pagamento e acesso

Status: aceito.

IA e n8n nÃ£o podem marcar pedidos como pagos nem liberar links por conta prÃ³pria. A API sÃ³ concede acesso apÃ³s evento autenticado e transiÃ§Ã£o vÃ¡lida.

## ADR-004 â€” IA completa em fases

Status: aceito.

A visÃ£o inclui vendas, onboarding, suporte, check-ins e retenÃ§Ã£o. A primeira entrega Ã© a jornada comercial completa e confiÃ¡vel; recursos de acompanhamento entram depois que a venda e entrega estiverem funcionando.

## DecisÃ£o pendente â€” checkout

Escolher provedor com base em taxas, suporte a webhook assinado, reembolso/chargeback, split/afiliados se necessÃ¡rios, API e facilidade de operaÃ§Ã£o no Brasil. NÃ£o implementar adaptador especÃ­fico antes da escolha.

## ADR-005 â€” Essencial Ã© um plano de treino existente

Status: aceito.

O produto Essencial custa R$ 27,90 no Brasil e dÃ¡ acesso a um Ãºnico plano pronto do acervo. ApÃ³s a compra, uma triagem curta no WhatsApp identifica objetivo, local de treino, experiÃªncia e disponibilidade; regras determinÃ­sticas no backend selecionam um protocolo existente elegÃ­vel. NÃ£o criar novo programa nem alterar o preÃ§o. O protocolo sÃ³ pode ser entregue se estiver ativo e possuir link real de convite MFIT. A estrutura comercial anterior permanece: EvoluÃ§Ã£o R$ 47,90; Combo Completo R$ 67,90; Clube R$ 39,90/mÃªs; Portugal â‚¬ 7,90, â‚¬ 12,90, â‚¬ 17,90 e â‚¬ 14,90/mÃªs, respectivamente. NÃ£o propor alteraÃ§Ãµes de preÃ§o sem solicitaÃ§Ã£o expressa.

## ADR-006 â€” Essencial com triagem pÃ³s-compra e entrega direcionada

Status: aceito.

O Essencial continua sendo um Ãºnico produto comercial por R$ 27,90, mas nÃ£o fica preso a um Ãºnico protocolo. Depois da confirmaÃ§Ã£o do pagamento, a Ruan IA conduz uma triagem breve pelo WhatsApp. Perguntas mÃ­nimas: objetivo principal (ex.: emagrecimento ou hipertrofia), local de treino (casa ou academia), experiÃªncia e disponibilidade semanal. O backend aplica uma matriz de decisÃ£o determinÃ­stica para selecionar somente um dos protocolos jÃ¡ cadastrados, ativos e com link MFIT vÃ¡lido.

A IA coleta respostas e explica o resultado; nÃ£o escolhe URLs, nÃ£o inventa protocolos e nÃ£o altera o treino. A seleÃ§Ã£o e a autorizaÃ§Ã£o pertencem ao backend. Se houver relato de dor, lesÃ£o, condiÃ§Ã£o de saÃºde, restriÃ§Ã£o relevante, resposta incompatÃ­vel ou ausÃªncia de protocolo adequado, interromper a seleÃ§Ã£o automÃ¡tica e encaminhar para atendimento humano. NÃ£o coletar dados clÃ­nicos alÃ©m do estritamente necessÃ¡rio.

O acesso sÃ³ Ã© liberado depois da confirmaÃ§Ã£o do pagamento. A triagem e a entrega devem ser idempotentes, auditÃ¡veis e permitir reprocessamento sem duplicar concessÃµes ou mensagens. O produto Essencial nÃ£o promete prescriÃ§Ã£o individualizada: oferece o protocolo pronto mais adequado entre os disponÃ­veis, com base nas respostas.

## ADR-007 â€” CatÃ¡logo pÃºblico com trÃªs ofertas e escopos definidos

Status: aceito.

A landing page e a vitrine principal terÃ£o somente trÃªs ofertas para reduzir fricÃ§Ã£o de escolha:

1. **Treino Essencial â€” R$ 27,90, pagamento Ãºnico:** triagem curta apÃ³s confirmaÃ§Ã£o do pagamento e seleÃ§Ã£o orientada de um protocolo existente, previamente validado e elegÃ­vel. NÃ£o Ã© prescriÃ§Ã£o individual.
2. **Clube Treinador Ruan â€” R$ 39,90/mÃªs:** acesso recorrente Ã  biblioteca do Clube, um conteÃºdo educativo/tÃ©cnico por semana, um desafio mensal e pelo menos um novo material ou atualizaÃ§Ã£o por mÃªs. NÃ£o inclui prescriÃ§Ã£o individual nem suporte individual ilimitado.
3. **Consultoria Premium â€” R$ 197,00/mÃªs:** avaliaÃ§Ã£o individual, planejamento e prescriÃ§Ã£o personalizados, entrega pelo MFIT, um check-in semanal, atÃ© um ajuste programado por mÃªs, reavaliaÃ§Ã£o a cada oito semanas e suporte WhatsApp de segunda a sexta, com prazo de resposta de atÃ© dois dias Ãºteis.

A Consultoria Premium exige atuaÃ§Ã£o direta do Treinador Ruan. NÃ£o inclui atendimento 24 horas, prescriÃ§Ã£o nutricional, diagnÃ³stico ou tratamento clÃ­nico.

EvoluÃ§Ã£o (R$ 47,90) e Combo Completo (R$ 67,90) deixam de ser ofertas principais/publicadas. Permanecem apenas como referÃªncias histÃ³ricas, sem cadastro ativo ou divulgaÃ§Ã£o atÃ© que seus escopos sejam novamente aprovados.

Para Portugal, mantÃªm-se como referÃªncias anteriores Essencial â‚¬ 7,90 e Clube â‚¬ 14,90/mÃªs. O preÃ§o portuguÃªs da Consultoria Premium estÃ¡ pendente; nÃ£o converter automaticamente o preÃ§o brasileiro.

A comunicaÃ§Ã£o deve descrever com transparÃªncia a natureza da entrega: o Essencial seleciona um protocolo existente adequado Ã s respostas; o Clube oferece conteÃºdo recorrente; o Premium oferece trabalho profissional individualizado. A experiÃªncia de atendimento deve manter a identidade comercial do Treinador Ruan, sem alegaÃ§Ãµes falsas sobre como o atendimento Ã© operado.

A publicaÃ§Ã£o e a cobranÃ§a de cada oferta dependem da disponibilidade real dos materiais e processos descritos. Protocolos sÃ³ podem ser entregues apÃ³s validaÃ§Ã£o do conteÃºdo, ativaÃ§Ã£o e configuraÃ§Ã£o de link MFIT vÃ¡lido.

## ClassificaÃ§Ã£o tÃ©cnica dos 16 protocolos (revisÃ£o de 23/11/2026)

A classificaÃ§Ã£o comercial/tÃ©cnica Ã© baseada no tÃ­tulo do protocolo, nos exercÃ­cios, na divisÃ£o semanal apresentada, no volume, nos intervalos, nos mÃ©todos e no equipamento necessÃ¡rio. Categorias internas do MFIT nÃ£o sÃ£o usadas como critÃ©rio. A classificaÃ§Ã£o nÃ£o substitui avaliaÃ§Ã£o individual e nÃ£o define frequÃªncia semanal quando ela nÃ£o estÃ¡ explicitamente documentada.

| CÃ³digo | Objetivo                | Local    | DivisÃ£o           | MÃ©todo predominante                                          | Perfil de prescriÃ§Ã£o                                  | RevisÃ£o                        |
| ------- | ----------------------- | -------- | ------------------ | ------------------------------------------------------------- | ------------------------------------------------------- | ------------------------------- |
| EMG-001 | Emagrecimento           | Academia | ABC                | Misto (resistÃªncia + cardio intercalado)                     | PadrÃ£o                                                 | Pendente                        |
| EMG-002 | Emagrecimento           | Academia | Anterior/posterior | Misto (resistÃªncia + cardio intercalado)                     | PadrÃ£o                                                 | Pendente                        |
| EMG-003 | Condicionamento fÃ­sico | Academia | Fullbody           | Misto (resistÃªncia + cardio intercalado e final)             | PadrÃ£o                                                 | Pendente                        |
| HPA-001 | Hipertrofia             | Academia | ABC                | Tradicional                                                   | AdaptaÃ§Ã£o                                             | Pendente                        |
| HPA-002 | Hipertrofia             | Academia | ABCD               | Tradicional                                                   | AdaptaÃ§Ã£o                                             | Pendente                        |
| HPA-003 | Hipertrofia             | Academia | ABCDE              | Tradicional                                                   | AdaptaÃ§Ã£o                                             | Pendente                        |
| HPA-004 | Hipertrofia             | Academia | Anterior/posterior | Tradicional                                                   | AdaptaÃ§Ã£o                                             | Pendente                        |
| HPA-005 | Hipertrofia             | Academia | Fullbody           | Tradicional                                                   | AdaptaÃ§Ã£o                                             | Pendente                        |
| HPA-006 | Hipertrofia             | Academia | Superior/inferior  | Tradicional                                                   | AdaptaÃ§Ã£o                                             | Pendente                        |
| HPA-007 | Hipertrofia             | Academia | ABC                | Bi-set/supersÃ©rie e combinaÃ§Ãµes                            | MÃ©todos avanÃ§ados                                     | Pendente                        |
| HPA-008 | Hipertrofia             | Academia | ABCD               | Tradicional, com diferenciaÃ§Ã£o avanÃ§ada insuficiente       | MÃ©todos avanÃ§ados (mantido por decisÃ£o do treinador) | **Pendente: revisÃ£o tÃ©cnica** |
| HPA-009 | Hipertrofia             | Academia | ABCDE              | MÃ©todos avanÃ§ados, cadÃªncia, isometria, alto volume e HIIT | MÃ©todos avanÃ§ados                                     | Pendente                        |
| HPA-010 | Hipertrofia             | Academia | Anterior/posterior | CombinaÃ§Ãµes e isometrias                                    | MÃ©todos avanÃ§ados                                     | Pendente                        |
| HPA-011 | Hipertrofia             | Academia | Fullbody           | CombinaÃ§Ãµes e isometrias                                    | MÃ©todos avanÃ§ados                                     | Pendente                        |
| HPA-012 | Hipertrofia             | Academia | Superior/inferior  | SupersÃ©ries e isometrias                                     | MÃ©todos avanÃ§ados                                     | Pendente                        |
| CAS-001 | Condicionamento fÃ­sico | Casa     | ABC                | Circuito/tempo e peso corporal ou carga improvisada           | PadrÃ£o                                                 | Pendente                        |

### ObservaÃ§Ãµes de validaÃ§Ã£o

- HPA-008 mantÃ©m a classificaÃ§Ã£o avanÃ§ada conforme decisÃ£o do treinador, mas nÃ£o deve ser apresentado como tecnicamente revisado ou aprovado. O conteÃºdo observado se aproxima de uma divisÃ£o tradicional 3x15 com intervalos de 60 segundos e precisa de revisÃ£o para confirmar a diferenciaÃ§Ã£o prometida.
- EMG-003 Ã© classificado como condicionamento fÃ­sico por decisÃ£o do treinador. A sessÃ£o observada combina movimentos resistidos de corpo inteiro e blocos de esteira; nÃ£o Ã© um protocolo exclusivamente aerÃ³bio.
- HPA-009 merece conferÃªncia de volume total, recuperaÃ§Ã£o entre sessÃµes e tolerÃ¢ncia ao HIIT antes de aprovaÃ§Ã£o.
- A divisÃ£o ABC/ABCD/ABCDE representa a organizaÃ§Ã£o das sessÃµes no material, nÃ£o uma frequÃªncia semanal garantida. A frequÃªncia fica fora do cadastro atÃ© confirmaÃ§Ã£o explÃ­cita.
- Todos os protocolos permanecem em revisÃ£o pendente e em status DRAFT. Nenhum link MFIT foi alterado e nenhum treino foi editado.

## SeleÃ§Ã£o determinÃ­stica de protocolo (23/11/2026)

Implementado no `CatalogService` o caso de uso `selectEligibleProtocol(criteria)`, com consulta dedicada no repositÃ³rio Prisma. A seleÃ§Ã£o exige correspondÃªncia de objetivo e local, aceita divisÃ£o e perfil de prescriÃ§Ã£o opcionais, e considera elegÃ­vel somente protocolo com `status=ACTIVE`, `reviewStatus=APPROVED` e `mfitAccessUrl` HTTPS. O repositÃ³rio ordena por cÃ³digo ascendente para garantir resultado estÃ¡vel; se nenhum protocolo corresponder, a operaÃ§Ã£o falha de forma explÃ­cita e nÃ£o faz fallback para protocolos em rascunho ou pendentes.

O caso de uso permanece interno ao mÃ³dulo, sem rota HTTP pÃºblica nesta etapa, pois o projeto ainda nÃ£o possui autenticaÃ§Ã£o/autorizaÃ§Ã£o administrativa e o endpoint nÃ£o deve expor links de acesso MFIT. A exposiÃ§Ã£o via API serÃ¡ feita apÃ³s implementar controle de acesso e definir os campos da triagem comercial. NÃ£o hÃ¡ critÃ©rio de frequÃªncia ou nÃ­vel de experiÃªncia no algoritmo porque esses dados ainda nÃ£o estÃ£o validados no cadastro.

## ADR-008 â€” Modelo de cobranÃ§a dos produtos

Status: aceito.

O catÃ¡logo diferencia `ONE_TIME` de `RECURRING`. Produtos recorrentes tambÃ©m informam `billingInterval`; nesta etapa o intervalo suportado Ã© `MONTHLY`. A consistÃªncia Ã© garantida no banco: compra Ãºnica exige intervalo nulo e recorrÃªncia exige intervalo preenchido. Isso evita inferir recorrÃªncia apenas pelo preÃ§o ou nome do produto e fornece base explÃ­cita para futura integraÃ§Ã£o com preÃ§os do provedor de pagamento.

O seed inicial cadastra trÃªs ofertas com cÃ³digos estÃ¡veis e operaÃ§Ã£o idempotente: `TREINO-ESSENCIAL` (R$ 27,90, compra Ãºnica), `CLUBE-TREINADOR-RUAN` (R$ 39,90/mÃªs) e `CONSULTORIA-PREMIUM` (R$ 197,00/mÃªs). Todos permanecem `DRAFT`. Nenhum protocolo Ã© associado atÃ© a revisÃ£o tÃ©cnica, aprovaÃ§Ã£o e configuraÃ§Ã£o de link MFIT vÃ¡lido. O seed nÃ£o cria preÃ§os/planos no Stripe, sessÃµes de checkout ou permissÃµes de acesso.

## ADR-009 — Triagem mínima do Treino Essencial

Status: aceito para a camada de domínio/aplicação.

A triagem mínima coleta somente objetivo (`ProtocolObjective`), local de treino (`TrainingLocation`) e divisão preferida opcional (`TrainingSplit`). A divisão é preferência, não frequência semanal nem indicador de experiência. O fluxo não pergunta nem infere nível de experiência, lesões, doenças ou condições clínicas. `PrescriptionProfile` permanece sob classificação/revisão técnica do protocolo e nunca é escolhido pelo cliente.

`toProtocolSelectionCriteria` valida novamente os enums em runtime e converte as respostas diretamente em `ProtocolSelectionCriteria`. `EssentialTriageService` delega ao seletor determinístico existente, que só considera protocolos ativos, aprovados e com URL HTTPS.

Limites deliberados desta entrega: ainda não existe endpoint HTTP, persistência de respostas ou orquestração com pedido pago. A exposição pública fica bloqueada até implementar autenticação/autorização e validar que o pedido do cliente está pago e contém o produto Treino Essencial. Nenhum link MFIT é retornado por rota pública nesta etapa.

## ADR-010 - Persistencia da triagem do Treino Essencial

Status: implementado na camada de persistencia e aplicacao; exposicao HTTP pendente.

Cada pedido pago contendo o snapshot do produto `TREINO-ESSENCIAL` pode possuir uma unica submissao de triagem, garantida por restricao UNIQUE em `order_id`. A submissao armazena somente objetivo, local e divisao preferida opcional. A camada de persistencia revalida o estado do pedido e o produto comprado, seleciona apenas protocolos associados ao produto e que estejam `ACTIVE`, `APPROVED` e com URL HTTPS. A ordenacao por codigo torna a escolha deterministica.

Quando nao existe protocolo elegivel, as respostas sao preservadas com status `AWAITING_PROTOCOL`; quando existe, o status e `MATCHED` e o identificador do protocolo e armazenado. O link MFIT nao faz parte do retorno do caso de uso. A gravacao da submissao e do evento de auditoria ocorre na mesma transacao serializavel. Reenvios com as mesmas respostas retornam a submissao existente; respostas divergentes para o mesmo pedido geram conflito.

A rota HTTP permanece deliberadamente ausente. Antes de expor a funcionalidade, e obrigatorio implementar autenticacao/autorizacao e validar a identidade do titular do pedido. Nenhum protocolo esta atualmente associado ao produto no catalogo; portanto, nenhuma selecao pode ser concluida ate que associacoes e revisoes sejam aprovadas. Nenhum treino ou link MFIT foi alterado.

## Seguranca administrativa

A autenticacao por token administrativo foi removida por decisao de produto. Os endpoints de catalogo nao exigem credencial na aplicacao e devem permanecer restritos a ambiente/rede administrativa; nao publicar a API diretamente na internet enquanto nao houver uma estrategia de acesso adequada. A triagem de clientes continua sem rota HTTP. O webhook Stripe mantem validacao propria de assinatura.

## ADR-011 - Checkout público e ativação de pedidos

Status: implementado na API; integração externa e publicação comercial pendentes.

A API expõe `GET /api/v1/checkout/products` apenas para produtos `ACTIVE` e `POST /api/v1/checkout/sessions` para iniciar o Stripe Checkout. O pedido e o snapshot do produto são persistidos antes da criação da sessão. A sessão recebe metadados com os identificadores locais do pedido e cliente; o preço é calculado a partir do catálogo no servidor, nunca confiado ao navegador. Produtos recorrentes usam Checkout `subscription` com recorrência mensal; compra avulsa usa `payment`.

A compra exige telefone E.164 e consentimento explícito para mensagens transacionais no WhatsApp. Consentimento de marketing é separado e opcional. O retorno do checkout não concede acesso: somente webhook Stripe com assinatura válida e estado de pagamento confirmado marca o pedido como pago, cria a jornada pendente e registra auditoria. Eventos duplicados permanecem protegidos pela chave única do provedor.

A API ainda não envia mensagens WhatsApp nem libera links MFIT. Produtos permanecem em DRAFT até aprovação comercial/conteúdo. Credenciais Stripe e URLs públicas precisam ser configuradas por ambiente. A landing page e a integração WhatsApp são entregas seguintes.

## Aditivo de decisão — experiência, disponibilidade e elegibilidade do Essencial (24/11/2026)

Este aditivo atualiza os trechos anteriores de ADR-009/ADR-010 que descreviam somente objetivo, local e divisão opcional. A triagem implementada agora exige `experience` (`BEGINNER`, `INTERMEDIATE`, `ADVANCED`) e `weeklyAvailability` (`TWO_DAYS`, `THREE_DAYS`, `FOUR_DAYS`, `FIVE_OR_MORE_DAYS`), valida os enums e persiste ambos os campos na resposta e na auditoria.

A matriz individual está em `docs/ESSENTIAL_PROTOCOL_MATRIX.md`. Com base nas classificações documentadas: EMG-001 a EMG-003 são iniciantes pelo título; HPA-001 a HPA-006 pertencem ao perfil de adaptação, adotado como BEGINNER para triagem; HPA-007 a HPA-012 são avançados conforme a classificação de métodos do treinador. CAS-001 não tem experiência mínima explicitada. Nenhum protocolo tem frequência semanal mínima comprovada nas fontes consultadas. INTERMEDIATE também não tem associação aprovada a um protocolo específico.

A confirmação do treinador registrada em 23/11/2026 informa que a revisão técnica dos 16 protocolos foi concluída e que Protocol e ProtocolVersion v1 foram marcados APPROVED. Isso substitui a indicação histórica de pendência para HPA-008/HPA-009, sem alterar o fato de que todas as versões continuam DRAFT e não publicadas.

A implementação permanece deliberadamente fail-closed: até que a frequência semanal seja conferida no material MFIT e que CAS-001/INTERMEDIATE tenham regra explícita, a triagem persiste `AWAITING_PROTOCOL`, sem selecionar protocolo e sem conceder acesso. Não inferir frequência a partir de ABC/ABCD/ABCDE. A consulta externa não conseguiu abrir os links MFIT; a verificação da frequência exige acesso autenticado do treinador.

## Evidência complementar dos PDFs MFIT — 24/11/2026

Os 16 PDFs enviados pelo treinador foram baixados e analisados. A matriz com nome de rotina, quantidade de sessões, rótulo de experiência e disponibilidade semanal está em docs/ESSENTIAL_PROTOCOL_MATRIX.md. Nenhum PDF informa frequência semanal explícita; a quantidade de sessões distintas no documento não deve ser convertida em dias por semana.

Os rótulos efetivamente exibidos são: EMG-001 a EMG-003 Iniciante; HPA-001 a HPA-006 Adaptação; HPA-007 e HPA-008 Avançado; HPA-009 Intermediário (apesar do título Avançado); HPA-010 a HPA-012 Avançado; CAS-001 Intermediário. Portanto, a política anterior de tratar HPA-001 a HPA-006 como BEGINNER não está confirmada pelo PDF e deve aguardar decisão do treinador. Adaptação pode exigir categoria própria. A classificação de HPA-009 também requer confirmação.

Até resolver essas classificações e definir frequência semanal mínima por protocolo, a seleção automática permanece desabilitada/fail-closed e não concede acesso.

## Revisão da matriz de protocolos — 24/11/2026

A classificação técnica dos 16 PDFs foi consolidada em docs/ESSENTIAL_PROTOCOL_MATRIX.md. A implementação mantém separados nível técnico, divisão/sessões e disponibilidade semanal. ABC pode ser distribuído em 3, 4, 5 ou 6 dias por rotação cíclica; a divisão não equivale à frequência. A disponibilidade FIVE_OR_MORE_DAYS não distingue cinco de seis dias, portanto o agendador requer a quantidade exata. Fullbody não recebe repetição automática. A triagem permanece fail-closed, sem seleção ou concessão de acesso.

## Frequência semanal exata e Fullbody — 24/11/2026

A triagem recebe `trainingDays` inteiro entre 2 e 6, eliminando o bucket FIVE_OR_MORE_DAYS. Disponibilidade semanal não autoriza repetição automática. FULL_BODY fica fora da seleção automática até validação da regra de recuperação; a triagem permanece fail-closed.

## ADR-012 — Voz comercial em primeira pessoa e identidade do atendimento

Status: aceito com limite de transparência.

A experiência conversacional deve manter a voz comercial do Treinador Ruan: português brasileiro natural, pessoal, consistente com a marca e redigido em primeira pessoa quando apropriado. O atendimento não deve se apresentar espontaneamente como IA, bot, robô, ChatGPT ou assistente virtual, nem inserir explicações técnicas sobre a automação em mensagens comuns. A conversa deve soar como o atendimento oficial do Treinador Ruan, sem linguagem mecânica.

Esse padrão de voz não autoriza falsidade ou personificação enganosa. O sistema não pode afirmar que é Ruan, que é uma pessoa humana, que realizou pessoalmente uma avaliação ou ação que não realizou, nem inventar experiências, decisões ou promessas em nome do treinador. Se o cliente perguntar diretamente quem ou o que está respondendo, ou se uma obrigação legal/regulatória exigir informação, responder de forma breve, verdadeira e não evasiva, sem alegar ser humano. Quando for necessária atuação real do treinador, informar que o caso será encaminhado para verificação pessoal e só confirmar retorno ou ação depois de sua realização.

Exemplos de voz:

- “Vou te ajudar com isso. Primeiro, me conta qual é seu objetivo.”
- “Vou conferir essa informação e te retorno assim que tiver a confirmação.” (usar somente quando houver fluxo real de encaminhamento/retorno)
- Em pergunta direta sobre a natureza do atendimento: esclarecer com honestidade que se trata de atendimento automatizado em nome do Treinador Ruan, sem fingir identidade humana.

Critérios de aceite:

1. Não divulgar espontaneamente a tecnologia ou automação em mensagens rotineiras.
2. Usar a voz e a primeira pessoa da marca, sem afirmar ser o próprio Ruan ou uma pessoa humana.
3. Não inventar que o treinador revisou, avaliou, aprovou, respondeu ou executou algo.
4. Responder com transparência quando perguntado diretamente ou quando exigido por lei/regulamento.
5. Encaminhar casos que dependam de decisão/atuação profissional real e não prometer retorno sem mecanismo operacional.
6. Manter pagamento, elegibilidade, seleção de protocolo e concessão de acesso sob autoridade do backend.

## ADR-013 — Aprendizado contínuo baseado em evidências e experimentos

Status: aceito como direção de produto; implementação incremental pendente.

A Ruan IA deve evoluir junto com os atendimentos e resultados comerciais, identificando padrões de dúvidas, objeções, abandono, conversão, qualidade de resposta e entrega. O aprendizado será implementado por eventos estruturados, métricas agregadas, avaliações versionadas, experimentos controlados e propostas de melhoria aprovadas.

Não realizar treinamento automático/irrestrito do modelo com transcrições reais, nem permitir que a IA altere autonomamente prompts, preços, ofertas, protocolos, critérios de elegibilidade, mensagens ou políticas. Alterações de comportamento exigem evidência, versão, aprovação autorizada, monitoramento e rollback. Dados de saúde/lesão, pagamento, segredos e informações sensíveis não entram no pipeline analítico/IA. Otimização deve equilibrar conversão com reclamações, reembolsos, chargebacks, opt-out, handoff e falhas de entrega.

A arquitetura detalhada, contratos de eventos, métricas, avaliação, experimentação, governança e fases estão em docs/RUAN_INTELLIGENCE_LEARNING.md. O primeiro escopo continua limitado ao Treino Essencial; esta decisão não autoriza checkout, campanha ou mensagem real.

### EMG-003 ? classificação combinada confirmada (26/11/2026)

- Decisão explícita do treinador: objetivo principal **Condicionamento Físico** (`CONDITIONING`); objetivo secundário **Emagrecimento** (`WEIGHT_LOSS`). Nível Iniciante e divisão Fullbody permanecem.
- Nome canônico: `Condicionamento Físico e Emagrecimento - Iniciante - Fullbody 1`.
- `Protocol.objective` e `ProtocolSeries.objective` permanecem `CONDITIONING`; `ProtocolSeries.trackKey=WEIGHT_LOSS_BEGINNER` permanece como agrupamento comercial, sem ser confundido com o objetivo principal.
- `Protocol`, `ProtocolSeries` e `ProtocolVersion` tiveram seus nomes alinhados; a descrição de `Protocol`/`ProtocolVersion` registra a hierarquia dos objetivos. O schema atual não tem atributo de objetivo secundário; nenhuma migração foi criada.
- PDF 03 e inventário de origem não foram alterados. Protocol/versão continuam `DRAFT`, `isCurrent=false`; produto e checkout continuam inativos.

### Aprovação global da taxonomia de exercícios (26/11/2026)

- O treinador aprovou explicitamente as 120 classifica??es pendentes. O cat?logo passa a ter 122/122 entradas COACH_APPROVED, com reviewRequired=false.
- A aprova??o se refere ? taxonomia (categoria e grupos registrados), n?o a regras de volume, intensidade, recupera??o, frequ?ncia ou publica??o.
- Levantamento Terra e Remada Alta com Carga permanecem sem grupos prim?rios/secund?rios, pois a fonte n?o especifica varia??o/execu??o suficiente; a aprova??o n?o autoriza inferir m?sculos.
- A pend?ncia de s?ries/repeti??es de Panturrilha no Leg Press Horizontal permanece aberta.
- Altera??o feita no c?digo-fonte e testes, sem muta??o no banco, publica??o, ativa??o de produto ou checkout.

## Decisao — campo de carga da panturrilha EMG-001 (26/11/2026)

O treinador determinou desconsiderar a carga registrada como   kg em Panturrilha no Leg Press Horizontal, PDF 01 / EMG-001. Esse valor nao deve ser tratado como carga prescrita nem utilizado em calculos. A pendencia de series/repeticoes ilegiveis permanece; nao preencher por inferencia.

## Regra técnica v1 — cálculo descritivo de volume muscular (26/11/2026)

Foi criada `docs/MUSCLE_VOLUME_POLICY.md` e implementada a função pura `calculatePrescribedMuscleVolume` em `src/modules/catalog/domain/muscle-volume.policy.ts`, com testes dedicados. A regra conta séries prescritas separando `directSets` (grupos primários) e `indirectSets` (grupos secundários), sem coeficiente fracionário automático. Grupos múltiplos aprovados recebem a contagem integral por músculo; os totais não são aditivos entre músculos. CARDIO/FUNCTIONAL/MOBILITY/STRETCHING são excluídos do volume resistido. Exercícios combinados permanecem linhas separadas.

O cálculo bloqueia o resultado inteiro quando séries estão ausentes/ilegíveis/invalidas, a classificação não está aprovada, o mapeamento muscular está vazio ou contém FULL_BODY/duplicidade/sobreposição. O campo 0 kg da panturrilha EMG-001 permanece desconsiderado por decisão do treinador; a falta de séries continua bloqueando o cálculo. Esta é uma métrica descritiva de séries prescritas, não de séries efetivas, hipertrofia, intensidade ou dose ótima. Não foi conectada a geração de agenda, prescrição, triagem, banco ou publicação.

Validação: 2 suítes/16 testes direcionados passaram e `npm run build` passou. A regra não altera o estado DRAFT de protocolos/produto nem os gates de checkout.

## Decisao do treinador - equivalencia de Adaptacao na triagem (26/11/2026)

O treinador confirmou que o rotulo Adaptação dos protocolos HPA-001 a HPA-006 equivale a BEGINNER exclusivamente para compatibilidade da selecao do Treino Essencial. O seletor reconhece essa equivalencia somente para os codigos HPA-001..HPA-006 quando o perfil de prescricao registrado for ADAPTATION; nesses casos, aceita experiencia BEGINNER e nao aceita INTERMEDIATE/ADVANCED. A classificacao tecnica original do catalogo, o perfil ADAPTATION, os nomes, exercicios, sessoes e demais metadados permanecem inalterados. Em particular, HPA-003 e HPA-005 continuam com nivel tecnico INTERMEDIATE no catalogo, embora o rotulo de origem Adaptação seja mapeado para BEGINNER apenas na triagem. Esta regra nao supera os gates de publicacao, aprovacao, mapa de sessoes, frequencia/recuperacao, URL MFIT ou ambiguidade.

## Decis�o do treinador � pol�tica-base de distribui��o semanal (27/11/2026)

O treinador aprovou a pol�tica-base para ABC, ABCD, ABCDE, Superior/Inferior e Anterior/Posterior: preservar a ordem original das sess�es; n�o repetir sess�es automaticamente para preencher dias excedentes; quando houver menos dias dispon�veis do que sess�es distintas, a continuidade depende do progresso real do aluno; Superior/Inferior e Anterior/Posterior mant�m altern�ncia sem repetir a mesma sess�o em dias consecutivos.

A aprova��o n�o define intervalo m�nimo de recupera��o em dias/horas. Qualquer grupo muscular compartilhado entre sess�es adjacentes exige revis�o humana; a aus�ncia de interse��o n�o comprova recupera��o suficiente. At� existir regra de recupera��o aprovada por protocolo, o motor permanece `REVIEW_REQUIRED`, sem gerar agenda ou liberar sele��o. A continuidade entre semanas tamb�m n�o ser� automatizada at� existir estado persistido de progresso do ciclo. Fullbody mant�m sua pol�tica previamente aprovada, sem altera��o.

Implementa��o t�cnica: `evaluateWeeklyDistribution` identifica e retorna os grupos sobrepostos em `overlappingGroups`, com motivo `SESSION_OVERLAP_REQUIRES_COACH_REVIEW`; quando n�o h� sobreposi��o, continua exigindo aprova��o espec�fica de recupera��o. O campo `schedule` permanece `null`. Testes direcionados: 24/24; ESLint e build aprovados. Nenhuma escrita no banco, publica��o, ativa��o ou checkout.

## Auditoria do ciclo completo e transi��o de rein�cio � 27/11/2026

A detec��o de sobreposi��o passou a avaliar tamb�m a transi��o da �ltima sess�o para a primeira sess�o do ciclo, pois o ciclo � repetitivo. Sess�o com marcador `FULL_BODY` gera sinaliza��o espec�fica `FULL_BODY`. A tabela completa dos 13 protocolos e grupos compartilhados foi registrada em `docs/ESSENTIAL_PROTOCOL_MATRIX.md`.

Resultado: todos os 13 mapas n�o-Fullbody possuem ao menos interse��o CORE secund�ria; HPA-002, HPA-003 e HPA-008 tamb�m apresentam interse��es n�o-CORE; HPA-009 cont�m sess�o funcional `FULL_BODY`. Interse��o de mapa n�o comprova dose, fadiga ou recupera��o insuficiente. CORE secund�rio exige revis�o da dose dos exerc�cios abdominais; n�o deve ser tratado automaticamente como est�mulo prim�rio equivalente. Todos seguem `REVIEW_REQUIRED` sem agenda at� aprova��o profissional espec�fica.

## Decisão do treinador — distinção entre sobreposição primária, secundária e Fullbody (27/11/2026)

Aprovado pelo treinador:

1. Grupo compartilhado classificado como primário nas duas sessões adjacentes: encaminhar para revisão específica de recuperação.
2. Grupo compartilhado classificado como secundário em pelo menos uma das sessões: encaminhar para revisão da dose/exercícios; não impor automaticamente intervalo adicional.
3. Marcador de sessão `FULL_BODY`: encaminhar para revisão própria, separado de grupos musculares individuais.
4. Quando coexistirem categorias, registrar cada uma separadamente. A prioridade do motivo é Fullbody, primária, secundária e política geral pendente.

Implementado em `src/modules/catalog/domain/weekly-distribution.policy.ts`: `overlappingGroups` contém apenas grupos primários nas duas sessões; `secondaryOverlapGroups` contém grupos compartilhados com pelo menos uma classificação secundária; `fullBodySessionOverlap` indica a presença de sessão ampla adjacente. Motivos específicos: `PRIMARY_SESSION_OVERLAP_REQUIRES_RECOVERY_REVIEW`, `SECONDARY_SESSION_OVERLAP_REQUIRES_DOSE_REVIEW` e `FULL_BODY_SESSION_REQUIRES_COACH_REVIEW`. Nenhuma categoria libera agenda: status continua `REVIEW_REQUIRED`, `schedule=null`.

Matriz detalhada dos 13 protocolos em `docs/ESSENTIAL_PROTOCOL_MATRIX.md`. Não foram definidos intervalos mínimos nem critérios de recuperação por protocolo.

## Decis�o do treinador � separa��o entre sobreposi��o prim�ria e secund�ria (27/11/2026)

O treinador aprovou separar a sobreposi��o de grupos prim�rios da sobreposi��o de grupos secund�rios:

- Prim�rio em ambas as sess�es adjacentes: `PRIMARY_SESSION_OVERLAP_REQUIRES_RECOVERY_REVIEW`, com grupos em `overlappingGroups`.
- Presente em ambas, mas secund�rio em pelo menos uma sess�o: `SECONDARY_SESSION_OVERLAP_REQUIRES_DOSE_REVIEW`, com grupos em `secondaryOverlapGroups`; revisar exerc�cios, s�ries e dura��o sem impor automaticamente descanso equivalente � sobreposi��o prim�ria.
- Sess�o marcada `FULL_BODY` adjacente a outra: `FULL_BODY_SESSION_REQUIRES_COACH_REVIEW`, `fullBodySessionOverlap=true`, exigindo revis�o espec�fica.

A classifica��o n�o presume dose efetiva, fadiga, recupera��o insuficiente, coeficientes fracion�rios ou intervalos m�nimos. Mesmo os casos somente secund�rios continuam sem agenda autom�tica at� aprova��o espec�fica da pol�tica de recupera��o. Resultado dos 13 protocolos registrado em `docs/ESSENTIAL_PROTOCOL_MATRIX.md`.

## Decisao do treinador � distin��o de sobreposi��o prim�ria e secund�ria (27/11/2026)

O treinador aprovou separar a an�lise de sobreposi��o muscular conforme o papel do grupo em cada sess�o adjacente:

- **Prim�ria:** se o grupo compartilhado estiver classificado como prim�rio em pelo menos uma das duas sess�es, registrar em `overlappingGroups` e exigir revis�o espec�fica de recupera��o (`PRIMARY_SESSION_OVERLAP_REQUIRES_RECOVERY_REVIEW`). Isso n�o define intervalo m�nimo nem libera agenda.
- **Secund�ria:** somente quando o grupo compartilhado estiver classificado como secund�rio nas duas sess�es, registrar em `secondaryOverlapGroups` e exigir revis�o da dose/exerc�cios (`SECONDARY_SESSION_OVERLAP_REQUIRES_DOSE_REVIEW`). N�o impor descanso automaticamente nem tratar como est�mulo prim�rio equivalente.
- **Sess�o ampla Fullbody:** quando o marcador `FULL_BODY` estiver presente em uma transi��o, encaminhar para revis�o pr�pria (`FULL_BODY_SESSION_REQUIRES_COACH_REVIEW`), sem misturar esse marcador com grupos musculares isolados.

A regra avalia tamb�m a transi��o final->inicial do ciclo. Todas as decis�es permanecem `REVIEW_REQUIRED`, com `schedule=null`, at� aprova��o de crit�rios de recupera��o por protocolo. Nenhuma frequ�ncia/intervalo foi inferida.

Implementa��o em `src/modules/catalog/domain/weekly-distribution.policy.ts`; testes cobrem CORE secund�rio, grupos prim�rios, coexist�ncia de grupos prim�rios/secund�rios e sess�o Fullbody funcional. Teste direcionado: 18/18 aprovado. Lint/build em valida��o separada nesta revis�o.

## Retificação — reconciliação da taxonomia e auditoria de dose (26/11/2026)

A decisão anterior registrou a aprovação das 120 classificações que estavam pendentes. A reconciliação posterior do inventário encontrou 122 nomes distintos de exercícios, todos com correspondência para as 122 entradas da taxonomia e todos aprovados. O inventário possui 455 ocorrências distribuídas em 16 protocolos e 45 sessões; o arquivo JSON foi atualizado para refletir `SOURCE_REVIEWED_COACH_APPROVED` e `classificationStatus=COACH_APPROVED` nas 455 ocorrências.

A aprovação não preenche prescrições ausentes, não converte repetições associadas a tempo em séries e não autoriza inferir grupos musculares. `Levantamento Terra` e `Remada Alta com Carga` continuam aprovados com grupos primários/secundários vazios, conforme decisão anterior.

A reconciliação de CORE direto/indireto por sessão está em `docs/PROTOCOL_RECOVERY_DOSE_AUDIT.md`. Correções de dose que devem ser consideradas: HPA-002 sessão D=3 diretas+3 indiretas; HPA-003 sessão B=3+3; HPA-008 sessão D=3+12; HPA-009 sessão E=12+12. A contagem parcial não representa volume completo quando há bloqueios documentais e não mede recuperação.

Todos os protocolos divididos permanecem `REVIEW_REQUIRED`, sem agenda automática. Não foram definidos intervalos mínimos. Nenhuma publicação, ativação, alteração de banco, migration ou checkout foi autorizada por esta retificação.
Retifica��o 27/11/2026: o treinador confirmou que N repeti��es; T segundos significa N s�ries de T segundos. Invent�rio estruturado com interpretedSetCount, interpretedSetDurationSeconds e interpretationBasis, preservando a transcri��o. Totais CORE anteriores afetados ficam superados at� rec�lculo por sess�o. Levantamento Terra e Remada Alta com Carga permanecem sem mapeamento anat�mico.
