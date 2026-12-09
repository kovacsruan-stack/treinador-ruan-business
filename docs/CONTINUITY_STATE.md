> **DECISÃO DE ESCOPO VIGENTE (30/11/2026):** este projeto é uma operação enxuta para vender produtos digitais e entregar o produto comprado pelo WhatsApp após confirmação do pagamento. Não é SaaS e não deve ganhar funcionalidades especulativas. Não implementar login. Priorizar exclusivamente checkout/Stripe, pedido pago, vínculo comprador-produto, WhatsApp, triagem Essencial quando aplicável, acesso MFIT/material, idempotência, recuperação de falhas e homologação ponta a ponta. O que não for necessário à venda/entrega fica adiado. A decisão completa e obrigatória está em [docs/PRODUCT_SCOPE_FREEZE.md](PRODUCT_SCOPE_FREEZE.md) e prevalece sobre roadmaps/backlogs anteriores.
># Estado de continuidade â€” Treinador Ruan Business

**Atualizado em:** 26/11/2026
**RepositÃ³rio:** `D:\GitHub\treinador-ruan-business`
**Host:** `RUAN-NOTE` (`host_72086462cb7b9abc`)
**Contexto SentinelX:** `sentinelx_context_sxc_8A71E74N`
**Branch observada:** `main`
**Git:** o diretÃ³rio nÃ£o possui referÃªncia `HEAD` resolvÃ­vel; `git status --short` apresenta os diretÃ³rios/arquivos do projeto como nÃ£o rastreados (`??`). NÃ£o inicializar, limpar, adicionar, commitar ou reescrever Git sem instruÃ§Ã£o explÃ­cita.

## Regra de retomada

Antes de qualquer trabalho futuro:

1. Retomar o contexto SentinelX acima e conferir a revisÃ£o mais recente.
2. Consultar este arquivo e `docs/RELEASE_GATE.md`, `docs/MFIT_LINK_AUDIT_20261126.md` e `docs/EXERCISE_TAXONOMY_AUDIT.md`.
3. Revalidar banco, preflight e testes relevantes antes de qualquer escrita.
4. NÃ£o repetir auditorias jÃ¡ concluÃ­das; atualizar este arquivo e o contexto SentinelX ao final de cada etapa.
5. NÃ£o inferir decisÃµes profissionais/comerciais nem transformar `reviewRequired=false` do mapa de sessÃµes em aprovaÃ§Ã£o da taxonomia de exercÃ­cios.

## DecisÃµes confirmadas

- Todos os 16 protocolos pertencem ao escopo de `TREINO-ESSENCIAL`.
- Todas as 16 sÃ©ries estÃ£o associadas ao Treino Essencial por `ProductProtocolAccess`; as 16 associaÃ§Ãµes do Clube foram preservadas.
- `CAS-001` tem divisÃ£o canÃ´nica `ABCDE`, cinco sessÃµes Aâ€“E. O responsÃ¡vel confirmou explicitamente em 26/11/2026.
- O metadado `Protocol(CAS-001).trainingSplit` e `ProtocolSeries(CAS-001).trainingSplit` foi alinhado de `ABC` para `ABCDE` em transaÃ§Ã£o Prisma `Serializable`, com precondiÃ§Ãµes e verificaÃ§Ã£o pÃ³s-escrita.
- O produto Treino Essencial deve permanecer `DRAFT`; nÃ£o ativar produto nem checkout nesta homologaÃ§Ã£o.
- NÃ£o publicar versÃµes nem ativar protocolos legados sem autorizaÃ§Ã£o especÃ­fica e homologaÃ§Ã£o integral.

## Estado atual verificado

### CatÃ¡logo e links

- 16/16 protocolos legados e 16/16 versÃµes tÃªm URL MFIT cadastrada.
- URLs passam na validaÃ§Ã£o estrutural de HTTPS/host permitido (`desafio.mfitpersonal.com.br`). NÃ£o foi realizada autenticaÃ§Ã£o dentro do MFIT; nÃ£o afirmar que destinos estÃ£o ativos ou conteÃºdo online estÃ¡ correto.
- 16/16 sÃ©ries ligadas ao Treino Essencial; associaÃ§Ãµes anteriores do Clube preservadas.
- 16 protocolos legados: `DRAFT / APPROVED`.
- 16 versÃµes: `DRAFT / APPROVED / isCurrent=false`.
- Produto `TREINO-ESSENCIAL`: `DRAFT`.
- Ãšltimo preflight read-only: **49 blockers**, 0 warnings. ComposiÃ§Ã£o: 1 produto nÃ£o ativo, 16 sÃ©ries sem versÃ£o publicada/current, 16 protocolos legados nÃ£o ativos e 16 protocolos sem versÃ£o elegÃ­vel. Os dois blockers de divergÃªncia CAS-001 foram eliminados.

### ConteÃºdo MFIT e taxonomia

- Os 16 PDFs fonte existem em `data/mfit-source/01.pdf` a `16.pdf`.
- `docs/MFIT_EXERCISE_INVENTORY.md` registra 455 ocorrÃªncias em 45 sessÃµes e 122 nomes distintos de exercÃ­cios.
- Cobertura nominal da taxonomia: 122/122; zero nomes sem correspondÃªncia; zero duplicatas normalizadas.
- Taxonomia atual: 122/122 entradas `COACH_APPROVED`, `reviewRequired=false`, ap?s aprova??o expl?cita do treinador em 26/11/2026.
- Dois movimentos continuam intencionalmente sem grupos musculares por insuficiÃªncia de descriÃ§Ã£o: `Levantamento Terra` e `Remada Alta com Carga`. As variantes `Remada Alta na Polia Baixa com Corda` e `Remada Alta na Polia Baixa com Barra Reta` foram aprovadas explicitamente e permanecem classificadas.
- Os 16 mapas de sessÃ£o estÃ£o homologados documentalmente (`reviewRequired=false`), totalizando 45 sessÃµes. Isso nÃ£o aprova automaticamente a taxonomia exercÃ­cio-a-exercÃ­cio, cÃ¡lculo de volume, intensidade, recuperaÃ§Ã£o ou frequÃªncia semanal.
- InventÃ¡rio registra 1 ocorrÃªncia sem sÃ©rie/repetiÃ§Ã£o legÃ­vel: `Panturrilha no Leg Press Horizontal`, PDF 01 / EMG-001. Por decisÃ£o do treinador em 26/11/2026, desconsiderar o campo de carga `0 kg` (nÃ£o Ã© carga prescrita). SÃ©ries/repetiÃ§Ãµes continuam pendentes e nÃ£o devem ser inferidas.
- 66 itens tÃªm intervalo registrado de 10 s e anotaÃ§Ã£o de exercÃ­cio combinado. Preservar os itens individualmente; nÃ£o inferir que sejam sÃ©ries independentes nem reinterpretar o intervalo sem evidÃªncia.

### DecisÃ£o confirmada â€” EMG-003 (26/11/2026)

O treinador confirmou a classificaÃ§Ã£o combinada: **objetivo principal Condicionamento FÃ­sico (`CONDITIONING`) e objetivo secundÃ¡rio Emagrecimento (`WEIGHT_LOSS`)**, mantendo Iniciante e Fullbody. Nome canÃ´nico em `Protocol`, `ProtocolSeries` e `ProtocolVersion`: `Condicionamento FÃ­sico e Emagrecimento - Iniciante - Fullbody 1`. A descriÃ§Ã£o de `Protocol` e `ProtocolVersion` registra explicitamente a hierarquia dos objetivos. O campo `ProtocolSeries.objective` permanece `CONDITIONING`; `trackKey=WEIGHT_LOSS_BEGINNER` foi preservado como agrupamento comercial existente. O PDF e o inventÃ¡rio permanecem fiÃ©is ao tÃ­tulo de origem Emagrecimento.

AtualizaÃ§Ã£o persistida em transaÃ§Ã£o Serializable com precondiÃ§Ãµes de IDs, nomes e status. Nenhum status de protocolo/versÃ£o, aprovaÃ§Ã£o, vÃ­nculo de produto, URL MFIT ou checkout foi alterado. `EMG-003` continua `DRAFT`, sua versÃ£o continua `DRAFT` e `isCurrent=false`. O schema atual nÃ£o possui campo de objetivo secundÃ¡rio; por isso, ele fica documentado no nome/descriÃ§Ã£o sem introduzir migraÃ§Ã£o ou enum novo.

## Testes e verifica??es recentes

- Em 26/11/2026, ap?s a decis?o EMG-003 e a aprova??o da taxonomia: **7 su?tes direcionadas e 60 testes aprovados**.
- Preflight `READ_ONLY_DRY_RUN`: **49 blockers**, 0 warnings; `publicationPerformed=false` e `databaseWrites=0`. A aprova??o da taxonomia n?o remove os gates de produto, vers?es e protocolos em DRAFT.
- A aprova??o das 120 classifica??es foi aplicada no c?digo-fonte e validada pelos testes; nenhuma escrita no banco foi realizada.
- Atualiza??es CAS-001 e EMG-003 foram escritas em transa??es Serializable com precondi??es e verifica??es p?s-escrita; nenhuma alterou estados de publica??o.

## Pr?xima sequ?ncia ? sem repetir etapas conclu?das

1. Resolver a aus?ncia de s?rie/repeti??o da panturrilha no PDF 01 consultando a fonte original; n?o completar por infer?ncia.
2. Definir formalmente a sem?ntica de grupos prim?rios/secund?rios e o m?todo de contagem de s?ries antes de calcular volume.
3. Homologar separadamente intensidade, sobreposi??o, recupera??o e regras de frequ?ncia semanal. N?o gerar agenda automaticamente.
4. Ap?s homologa??o profissional de cada protocolo, executar preview de publica??o por IDs selecionados. Publica??o, ativa??o de produto e checkout s?o gates separados e exigem autoriza??o expl?cita.

## RestriÃ§Ãµes operacionais

- NÃ£o editar `.env`, segredos ou credenciais.
- NÃ£o ativar produto, checkout, protocolos ou versÃµes.
- NÃ£o executar migraÃ§Ãµes, deploy, reinicializaÃ§Ã£o de API, mensagens externas, commit/push ou operaÃ§Ãµes Git destrutivas sem autorizaÃ§Ã£o especÃ­fica.
- NÃ£o alterar URLs MFIT nem recriar links existentes.
- NÃ£o inferir carga, esforÃ§o, proximidade da falha, sÃ©ries equivalentes, volume ou recuperaÃ§Ã£o ausentes nos PDFs.
- Estender os mÃ³dulos e serviÃ§os existentes; nÃ£o duplicar CRM, agentes, outbox ou fluxo de triagem.

## Auditoria de elegibilidade do release â€” 26/11/2026

- RevalidaÃ§Ã£o read-only do banco: `TREINO-ESSENCIAL` permanece `DRAFT`, cobranÃ§a `ONE_TIME`, moeda `BRL`, preÃ§o `27.90`; Stripe Price ID estÃ¡ presente (valor nÃ£o exposto). NÃ£o houve alteraÃ§Ã£o comercial.
- Os 16 registros `Protocol` estÃ£o `DRAFT / APPROVED`; as 16 versÃµes estÃ£o `DRAFT / APPROVED / isCurrent=false`. As 16 URLs de versÃ£o passam apenas na validaÃ§Ã£o estrutural HTTPS/host permitido; autenticaÃ§Ã£o e conteÃºdo de destino MFIT nÃ£o foram verificados.
- Os 49 blockers do preflight sÃ£o explicados por esses estados: 1 produto nÃ£o ativo, 16 sÃ©ries sem versÃ£o publicada/current, 16 protocolos legados nÃ£o ativos e 16 protocolos sem versÃ£o elegÃ­vel.
- O matcher exige exatamente uma versÃ£o `PUBLISHED / APPROVED / isCurrent=true`, URL MFIT estruturalmente segura, metadados consistentes, mapa aprovado e distribuiÃ§Ã£o semanal `APPROVED_WITH_RESTRICTIONS`. Se nÃ£o houver correspondÃªncia Ãºnica, mantÃ©m `AWAITING_REVIEW`; nÃ£o concede protocolo.
- A taxonomia estÃ¡ aprovada em 122/122 entradas. `Levantamento Terra` e `Remada Alta com Carga` permanecem sem grupos por falta de detalhe na fonte; isso nÃ£o equivale a falha da taxonomia nem autoriza inferÃªncia.
- Nenhuma escrita no banco, publicaÃ§Ã£o, ativaÃ§Ã£o, checkout, migration, deploy ou operaÃ§Ã£o Git foi executada nesta auditoria. Preflight: `READ_ONLY_DRY_RUN`, 49 blockers, 0 warnings, `databaseWrites=0`.
- ValidaÃ§Ã£o prÃ©via preservada da etapa anterior: build, ESLint, Prettier e 65 testes de domÃ­nio aprovados. Esta rodada foi de auditoria read-only, sem mudanÃ§a de cÃ³digo executÃ¡vel.

### PrÃ³xima aÃ§Ã£o segura

Solicitar autorizaÃ§Ã£o separada para uma homologaÃ§Ã£o profissional/comercial de publicaÃ§Ã£o dos protocolos e ativaÃ§Ã£o do produto. Antes de qualquer publicaÃ§Ã£o, executar preview por protocolo selecionado e validar o conteÃºdo real no MFIT. Checkout continua desabilitado atÃ© aprovaÃ§Ã£o comercial/legal e verificaÃ§Ã£o em Stripe test mode.

## Polï¿½tica-base de distribuiï¿½ï¿½o aprovada ï¿½ 27/11/2026

- O treinador aprovou a ordem original dos ciclos ABC/ABCD/ABCDE e alternï¿½ncia Superior/Inferior e Anterior/Posterior.
- Nï¿½o repetir automaticamente sessï¿½es para preencher dias excedentes; se a disponibilidade for menor que o nï¿½mero de sessï¿½es, a continuidade depende do progresso real do aluno. Nï¿½o automatizar continuidade entre semanas sem persistir o cursor/progresso.
- Revisï¿½o humana obrigatï¿½ria quando grupos musculares se sobrepï¿½em entre sessï¿½es adjacentes. Ausï¿½ncia de interseï¿½ï¿½o nï¿½o comprova recuperaï¿½ï¿½o.
- Nï¿½o foi definido intervalo mï¿½nimo de recuperaï¿½ï¿½o para essas divisï¿½es. Portanto, `evaluateWeeklyDistribution` mantï¿½m `REVIEW_REQUIRED`, `schedule=null` e nï¿½o libera seleï¿½ï¿½o automï¿½tica para os protocolos nï¿½o-Fullbody.
- Cï¿½digo retorna `overlappingGroups` e motivo `SESSION_OVERLAP_REQUIRES_COACH_REVIEW` quando hï¿½ interseï¿½ï¿½o; sem interseï¿½ï¿½o, exige aprovaï¿½ï¿½o especï¿½fica de recuperaï¿½ï¿½o. Fullbody permanece inalterado.
- Validaï¿½ï¿½o apï¿½s alteraï¿½ï¿½o: 24/24 testes direcionados passaram; `npm run lint` e `npm run build` passaram. Nenhuma escrita DB, publicaï¿½ï¿½o, ativaï¿½ï¿½o, checkout, migration, deploy ou operaï¿½ï¿½o Git.

## Auditoria do ciclo completo ï¿½ 27/11/2026

- A funï¿½ï¿½o `getAdjacentSessionOverlaps` agora considera a transiï¿½ï¿½o final->inicial do ciclo e marca sessï¿½es `FULL_BODY` com sentinel especï¿½fico.
- Tabela de resultados para 13 protocolos nï¿½o-Fullbody adicionada em `docs/ESSENTIAL_PROTOCOL_MATRIX.md`.
- Todos os 13 mostram CORE secundï¿½rio em transiï¿½ï¿½es; HPA-002, HPA-003 e HPA-008 tambï¿½m tï¿½m sobreposiï¿½ï¿½es nï¿½o-CORE; HPA-009 inclui sessï¿½o funcional `FULL_BODY`.
- Interseï¿½ï¿½o no mapa ï¿½ somente sinal de revisï¿½o, nï¿½o prova de fadiga, dose ou recuperaï¿½ï¿½o inadequada. Nenhum intervalo de descanso foi inferido. Todos continuam `REVIEW_REQUIRED`, `schedule=null`.
- Novos testes cobrem transiï¿½ï¿½o final->inicial (HPA-003) e sessï¿½o FULL_BODY funcional (HPA-009). Suï¿½te da polï¿½tica: 17/17 testes aprovados. Validaï¿½ï¿½o integral pendente nesta revisï¿½o.

## DecisÃ£o aprovada: sobreposiÃ§Ã£o primÃ¡ria vs. secundÃ¡ria â€” 27/11/2026

- Grupo compartilhado primÃ¡rio nas duas sessÃµes: revisÃ£o profissional especÃ­fica de recuperaÃ§Ã£o.
- Grupo compartilhado com pelo menos uma classificaÃ§Ã£o secundÃ¡ria: revisÃ£o da dose/exercÃ­cios, sem descanso automÃ¡tico.
- SessÃ£o `FULL_BODY`: sinalizaÃ§Ã£o independente para revisÃ£o profissional.
- A polÃ­tica agora retorna `overlappingGroups` (primÃ¡rios), `secondaryOverlapGroups` (secundÃ¡rios) e `fullBodySessionOverlap` (booleano), com motivos especÃ­ficos.
- Testes direcionados: 19/19 aprovados apÃ³s atualizar expectativas com base nos mapas homologados. ValidaÃ§Ã£o integral pendente.
- Todos os protocolos divididos continuam `REVIEW_REQUIRED`, sem agenda; nenhuma recuperaÃ§Ã£o mÃ­nima foi inventada.

## Separaï¿½ï¿½o de sobreposiï¿½ï¿½o primï¿½ria/secundï¿½ria aprovada ï¿½ 27/11/2026

- Decisï¿½o do treinador: sobreposiï¿½ï¿½o primï¿½ria em ambas as sessï¿½es exige revisï¿½o profissional de recuperaï¿½ï¿½o; sobreposiï¿½ï¿½o secundï¿½ria exige revisï¿½o da dose dos exercï¿½cios, sem descanso automï¿½tico equivalente.
- `WeeklyDistributionDecision` distingue `overlappingGroups`, `secondaryOverlapGroups` e `fullBodySessionOverlap`.
- Razï¿½es distintas: `PRIMARY_SESSION_OVERLAP_REQUIRES_RECOVERY_REVIEW`, `SECONDARY_SESSION_OVERLAP_REQUIRES_DOSE_REVIEW`, `FULL_BODY_SESSION_REQUIRES_COACH_REVIEW`.
- Auditoria detalhada e tabela por protocolo em `docs/ESSENTIAL_PROTOCOL_MATRIX.md`.
- Todos os 13 protocolos continuam `REVIEW_REQUIRED`, `schedule=null`; nï¿½o inferir intervalo mï¿½nimo nem ativar distribuiï¿½ï¿½o automï¿½tica.

## Decisao do treinador ï¿½ distinï¿½ï¿½o de sobreposiï¿½ï¿½o primï¿½ria e secundï¿½ria (27/11/2026)

O treinador aprovou separar a anï¿½lise de sobreposiï¿½ï¿½o muscular conforme o papel do grupo em cada sessï¿½o adjacente:

- **Primï¿½ria:** se o grupo compartilhado estiver classificado como primï¿½rio em pelo menos uma das duas sessï¿½es, registrar em `overlappingGroups` e exigir revisï¿½o especï¿½fica de recuperaï¿½ï¿½o (`PRIMARY_SESSION_OVERLAP_REQUIRES_RECOVERY_REVIEW`). Isso nï¿½o define intervalo mï¿½nimo nem libera agenda.
- **Secundï¿½ria:** somente quando o grupo compartilhado estiver classificado como secundï¿½rio nas duas sessï¿½es, registrar em `secondaryOverlapGroups` e exigir revisï¿½o da dose/exercï¿½cios (`SECONDARY_SESSION_OVERLAP_REQUIRES_DOSE_REVIEW`). Nï¿½o impor descanso automaticamente nem tratar como estï¿½mulo primï¿½rio equivalente.
- **Sessï¿½o ampla Fullbody:** quando o marcador `FULL_BODY` estiver presente em uma transiï¿½ï¿½o, encaminhar para revisï¿½o prï¿½pria (`FULL_BODY_SESSION_REQUIRES_COACH_REVIEW`), sem misturar esse marcador com grupos musculares isolados.

A regra avalia tambï¿½m a transiï¿½ï¿½o final->inicial do ciclo. Todas as decisï¿½es permanecem `REVIEW_REQUIRED`, com `schedule=null`, atï¿½ aprovaï¿½ï¿½o de critï¿½rios de recuperaï¿½ï¿½o por protocolo. Nenhuma frequï¿½ncia/intervalo foi inferida.

Implementaï¿½ï¿½o em `src/modules/catalog/domain/weekly-distribution.policy.ts`; testes cobrem CORE secundï¿½rio, grupos primï¿½rios, coexistï¿½ncia de grupos primï¿½rios/secundï¿½rios e sessï¿½o Fullbody funcional. Teste direcionado: 18/18 aprovado. Lint/build em validaï¿½ï¿½o separada nesta revisï¿½o.

## Auditoria de dose por sessÃ£o â€” 27/11/2026

- Criado `docs/PROTOCOL_RECOVERY_DOSE_AUDIT.md` cruzando inventÃ¡rio MFIT, taxonomia aprovada e mapas de sessÃ£o para HPA-002, HPA-003, HPA-008 e HPA-009.
- HPA-002: trapÃ©zio Bâ†’C (6 sÃ©ries indiretas em B, 3 diretas em C); CORE explÃ­cito 3 sÃ©ries em B/C/D; prancha da sessÃ£o A descrita como â€œ3 repetiÃ§Ãµes; 40 sâ€, nÃ£o convertida em sÃ©ries.
- HPA-003: trapÃ©zio Câ†’D (9 indiretas em C, 3 diretas em D); trÃ­ceps Dâ†’E (3 indiretas em D, 6 diretas em E); CORE explÃ­cito 3 sÃ©ries em B/C/D/E; isometria A nÃ£o contabilizÃ¡vel.
- HPA-008: Câ†’D com quadrÃ­ceps, glÃºteos e ombros; Dâ†’A com ombros. Doses documentadas no relatÃ³rio por exercÃ­cio. CORE explÃ­cito 3 sÃ©ries em B/C/D; isometria A nÃ£o contabilizÃ¡vel.
- HPA-009: CORE direto A=10, C=12, D=12, E=12 sÃ©ries; indireto A=18 e E=12. Câ†’D compartilha CORE primÃ¡rio; Dâ†’E e Eâ†’A exigem revisÃ£o da sessÃ£o funcional `FULL_BODY`.
- HPA-009 / sessÃ£o E continua com cÃ¡lculo completo bloqueado porque `Levantamento Terra` tem 5Ã—6â€“8, mas grupos vazios na taxonomia aprovada; nÃ£o inferir variante ou mÃºsculos. `FUNCTIONAL` e `CARDIO` permanecem fora do volume resistido.
- Nenhum intervalo mÃ­nimo, recuperaÃ§Ã£o, sÃ©ries efetivas ou dose Ã³tima foi inferido. HPA-002/003/008/009 continuam `REVIEW_REQUIRED`, `schedule=null`.
- PrÃ³xima etapa: estender a auditoria da dose CORE aos demais protocolos nÃ£o-Fullbody. Nenhuma alteraÃ§Ã£o de banco, publicaÃ§Ã£o, ativaÃ§Ã£o, checkout, migration, deploy, restart, envio externo ou operaÃ§Ã£o Git.

## ExtensÃ£o da auditoria CORE â€” 27/11/2026

- A auditoria documental foi estendida aos demais protocolos nÃ£o-Fullbody em `docs/PROTOCOL_RECOVERY_DOSE_AUDIT.md`, com contagem CORE direta/indireta por sessÃ£o.
- EMG-001: A=6 diretas, B=6, C=3 diretas + 6 indiretas; prancha A/B sem sÃ©ries explÃ­citas; panturrilha C ilegÃ­vel bloqueia cÃ¡lculo completo.
- EMG-002: Anteriores sem CORE contÃ¡vel por prancha ambÃ­gua; Posteriores=3 diretas + 3 indiretas.
- HPA-001: A com prancha ambÃ­gua; B=3 diretas + 3 indiretas; C=3 diretas.
- HPA-004: Anteriores com prancha ambÃ­gua; Posteriores=3 diretas + 3 indiretas.
- HPA-006: Superiores com prancha ambÃ­gua; Inferiores=3 diretas + 3 indiretas.
- HPA-007: A=8 diretas, B=4 diretas, C=4 diretas + 16 indiretas; pranchas A/C nÃ£o contabilizÃ¡veis como sÃ©ries.
- HPA-010: Anteriores=4 indiretas e CORE direto ambÃ­guo; Posteriores=8 diretas + 4 indiretas.
- HPA-012: Superiores com prancha ambÃ­gua; Inferiores=4 diretas + 8 indiretas, com panturrilha ilegÃ­vel bloqueando cÃ¡lculo completo.
- CAS-001: Aâ€“E sem sÃ©ries CORE contÃ¡veis; os exercÃ­cios estÃ£o registrados como repetiÃ§Ãµes + duraÃ§Ã£o, sem nÃºmero explÃ­cito de sÃ©ries.
- Contagem Ã© descritiva, nÃ£o mede sÃ©ries efetivas nem recuperaÃ§Ã£o. Nenhum intervalo foi inferido; todos os protocolos nÃ£o-Fullbody continuam bloqueados para agenda automÃ¡tica.

## ReconciliaÃ§Ã£o completa do inventÃ¡rio e auditoria das 45 sessÃµes (26/11/2026)

- InventÃ¡rio JSON reconciliado com a taxonomia: 16 protocolos, 45 sessÃµes, 455 ocorrÃªncias, 122 nomes distintos; todos os 122 nomes resolvem para classificaÃ§Ã£o `COACH_APPROVED`.
- `data/mfit-source/exercise-inventory.json`: extractionStatus atualizado para `SOURCE_REVIEWED_COACH_APPROVED`; 455 ocorrÃªncias sincronizadas para `classificationStatus=COACH_APPROVED`; resumo agora informa 122 nomes distintos/aprovados. Isso nÃ£o corrige lacunas da prescriÃ§Ã£o nem grupos vazios dos dois exercÃ­cios ambÃ­guos.
- `docs/PROTOCOL_RECOVERY_DOSE_AUDIT.md`: seÃ§Ã£o de reconciliaÃ§Ã£o programÃ¡tica das 45 sessÃµes, CORE direto/indireto e bloqueios por exercÃ­cio. RetificaÃ§Ãµes: HPA-002 D=3 diretas+3 indiretas; HPA-003 B=3+3; HPA-008 D=3+12. HPA-009 E=12+12, com levantamento terra sem grupos. Fullbody EMG-003, HPA-005, HPA-011 e HPA-009 E incluÃ­dos.
- `exercise-muscle-taxonomy.spec.ts`: novo teste de integridade para 455 ocorrÃªncias, 122 nomes e correspondÃªncia integral com a taxonomia aprovada.
- Nenhuma sÃ©rie foi inferida a partir de â€œrepetiÃ§Ãµes + duraÃ§Ã£oâ€; nenhum lado/perna foi duplicado; os 10 segundos de exercÃ­cios combinados nÃ£o alteram contagem. As contagens CORE da auditoria sÃ£o parciais quando hÃ¡ pendÃªncia e nÃ£o sÃ£o dose efetiva/recuperaÃ§Ã£o.
- HPA-002/003/008/009 continuam `REVIEW_REQUIRED`; todos os protocolos divididos permanecem sem agenda automÃ¡tica. NÃ£o inventar intervalos de recuperaÃ§Ã£o. Fullbody mantÃ©m somente as restriÃ§Ãµes previamente aprovadas.
- Nenhuma escrita DB, publicaÃ§Ã£o, ativaÃ§Ã£o, checkout, migration, deploy, restart, envio externo ou operaÃ§Ã£o Git.
  27/11/2026: confirmaï¿½ï¿½o de que N repetiï¿½ï¿½es; T segundos representa N sï¿½ries de T segundos. Inventï¿½rio registra interpretaï¿½ï¿½o estruturada, preservando a origem. Totais CORE anteriores afetados precisam de recï¿½lculo; protocolos permanecem REVIEW_REQUIRED e sem agenda automï¿½tica.

## WhatsApp AI - deterministic health-review handoff (2026-11-27)

- `src/modules/whatsapp-access/application/whatsapp-ai.service.ts` now persists `qualificationStage=REVIEW_REQUIRED`, `status=HUMAN_PENDING`, and `automationEnabled=false` when commercial qualification detects `HEALTH_REVIEW_REQUIRED`.
- Processing returns before prompt construction or provider invocation. No automated reply is generated or queued, including when the initial message classifier labeled the inbound message `GENERAL`.
- New leads remain `NEW`; existing lead statuses are not downgraded.
- Regression coverage in `whatsapp-ai.service.spec.ts` verifies the handoff and absence of provider/outbox calls.
- Validation: 63 suites passed, 4 skipped; 562 tests passed, 16 skipped. Global ESLint, targeted Prettier check, and production build passed.
- No direct database writes, migrations, deployment, restart, outbound message, commercial activation, or Git operation.

## Checkpoint de continuidade â€” 28/11/2026

- HEAD revalidado: `e0c9608a394af1b405f7d536bc4025ef6854d201`, branch `main`.
- Build e Prisma validate aprovados; testes completos reportados nesta rodada: 70 suÃ­tes aprovadas/4 ignoradas e 758 testes aprovados/16 ignorados.
- ESLint ainda falha com 3 erros: dois no teste de documento da Outbox e um no OpenAPI. NÃ£o declarar lint limpo.
- Outbox de documentos estÃ¡ parcialmente implementada; sequÃªncia MFIT â†’ PDF nÃ£o tem dependÃªncia explÃ­cita e nÃ£o deve ser ativada.
- PDF nÃ£o estÃ¡ em `public/assets/`; transferÃªncia da origem iCloud excedeu timeout.
- Migration de documentos criada e nÃ£o aplicada; geraÃ§Ã£o Prisma Client bloqueada por EPERM no DLL em uso.
- Nenhum worker, envio real, cobranÃ§a, migration em produÃ§Ã£o, deploy, restart ou commit/push foi realizado.
- Registro detalhado, prÃ³ximos passos e guardrails: `docs/CHANGELOG_DEVELOPMENT.md`, seÃ§Ã£o â€œRegistro incremental â€” 28/11/2026 (checkpoint desta sessÃ£o)â€.
- Regra para sessÃµes futuras: acrescentar registro datado no changelog e atualizar este estado apÃ³s cada lote relevante de alteraÃ§Ãµes, sem substituir ou apagar histÃ³rico.

## Checkpoint de continuidade â€” 28/11/2026 (retomada)

- Branch `main`; HEAD `e0c9608a394af1b405f7d536bc4025ef6854d201` (snapshot revalidado no inÃ­cio da retomada).
- Lint global aprovado apÃ³s correÃ§Ã£o de formataÃ§Ã£o em `configure-application.ts`; build NestJS aprovado; `prisma validate` aprovado.
- Suite unitÃ¡ria: 70 suÃ­tes aprovadas/4 ignoradas; 758 testes aprovados/16 ignorados. Teste focado de documento: 5/5 aprovados. `git diff --check` aprovado.
- Arquivos desta retomada: `whatsapp-outbox.document.spec.ts`, `openapi-document.ts`, `configure-application.ts`, `CHANGELOG_DEVELOPMENT.md`, `CONTINUITY_STATE.md`.
- Outbox de documento ainda nÃ£o tem ordenaÃ§Ã£o transacional MFIT â†’ PDF. NÃ£o ativar.
- PDF ainda ausente em `public/assets/guia-acesso-aluno.pdf`; domÃ­nio/link pÃºblico nÃ£o validados.
- Migration de documento permanece nÃ£o aplicada; Prisma Client nÃ£o regenerado nesta retomada.
- Nenhum envio real, worker ativado, cobranÃ§a, deploy, restart, operaÃ§Ã£o Git destrutiva, commit ou push.
- RepositÃ³rio segue com alteraÃ§Ãµes locais preexistentes (156 itens no Ãºltimo resumo de status antes da inclusÃ£o deste checkpoint); preservar tudo.
- PrÃ³ximos passos: integrar sequÃªncia Stripe/MFIT/PDF com idempotÃªncia; transferir PDF e validar hash; confirmar URL HTTPS; validar migration somente no DB isolado; homologar sem ativar produÃ§Ã£o.
- NÃ£o atualizar percentual global com base neste lote. Baseline 56,2% de 16/10/2026 permanece histÃ³rico atÃ© reavaliaÃ§Ã£o dos entregÃ¡veis.

## Checkpoint de continuidade â€” 28/11/2026 (resiliÃªncia da Outbox)

- Implementado dead-letter seguro para leases expiradas sem `providerMessageId`: evita reenvio cego quando o aceite da Meta Ã© desconhecido. Com ID Meta confirmado, a mensagem continua elegÃ­vel Ã  reconciliaÃ§Ã£o sem duplicar envio.
- Testes focados Outbox/documento: 20/20 aprovados; ESLint focado aprovado.
- ExecuÃ§Ã£o global de lint/build/testes/Prisma validate/diff check estÃ¡ em andamento no job `job_95219373a652`; consultar o resultado antes de encerrar. NÃ£o reiniciar nem repetir enquanto ativo.
- Fluxo Stripe â†’ link MFIT â†’ PDF ainda nÃ£o implementado; nÃ£o afirmar conclusÃ£o de entrega sequencial.
- PDF original estÃ¡ listado no iCloud com tamanho 4.453.850 bytes, mas nÃ£o foi hidratado/copied para `public/assets`; link pÃºblico nÃ£o validado.
- Workers, cobranÃ§a, envio real, migration e deploy permanecem desativados/nÃ£o executados.
- Preservar branch `main`, HEAD e todas as alteraÃ§Ãµes locais preexistentes; sem operaÃ§Ãµes Git destrutivas.

### CorreÃ§Ã£o do checkpoint â€” 28/11/2026

- O protÃ³tipo de dead-letter para leases sem ID Meta foi revertido apÃ³s incompatibilidade detectada pela suÃ­te completa; nÃ£o faz parte do cÃ³digo final. A polÃ­tica anterior de nÃ£o repetir automaticamente entregas ambÃ­guas permanece.
- Nova validaÃ§Ã£o global estÃ¡ em execuÃ§Ã£o: `job_85f4262d1474`.

### ValidaÃ§Ã£o global final â€” 28/11/2026

- Lint global, build NestJS, suite unitÃ¡ria completa, `prisma validate` e `git diff --check`: todos aprovados.
- Testes: 70 suÃ­tes passaram, 4 ignoradas; 758 testes passaram, 16 ignorados.
- NÃ£o houve mudanÃ§a de comportamento da Outbox nesta retomada; o protÃ³tipo experimental de dead-letter foi revertido.

## Checkpoint de continuidade â€” 28/11/2026 (auditoria de release)

- Branch `main`, HEAD `e0c9608a394af1b405f7d536bc4025ef6854d201` revalidado. Preservar todas as alteraÃ§Ãµes locais.
- ValidaÃ§Ã£o global atual: ESLint aprovado; unitÃ¡rios 70 suÃ­tes/758 testes aprovados (4 suÃ­tes/16 testes ignorados); E2E 6/6; build aprovado; Prisma validate aprovado; diff check aprovado.
- `npm run format:check` falha apenas em `public/assets/site.js`. Arquivo da landing page foi preservado por guardrail; nÃ£o formatar/editar sem autorizaÃ§Ã£o.
- CatÃ¡logo dry-run: 16 protocolos ACTIVE, 16 versÃµes PUBLISHED/APPROVED/CURRENT, 16 vÃ­nculos de sÃ©rie; 0 warnings, 1 blocker intencional `ESSENTIAL_PRODUCT_NOT_ACTIVE`; nenhuma escrita/publicaÃ§Ã£o.
- Planejamento operacional mais recente no `PROJECT_PROGRESS.md`: engenharia ~70%, prontidÃ£o comercial/produÃ§Ã£o 25%. Estimativas, nÃ£o cobertura ou certificaÃ§Ã£o.
- PDF de onboarding continua offline no iCloud (atributo `O`) e ausente em `public/assets`; nÃ£o tentar copiar antes de hidratar. Sem SHA-256 ou URL pÃºblica verificada.
- Stripe `completeCheckout` valida pagamento, pedido, valor e moeda, atualiza status e cria Journey em transaÃ§Ã£o; ainda falta encadear Outbox do link individual MFIT e documento PDF. NÃ£o presumir URL MFIT nem bypassar janela de 24h/template Meta.
- Nenhuma migration, Prisma generate, restart, deploy, pagamento, chamada Meta, envio real, ativaÃ§Ã£o de worker, commit ou push.
- PrÃ³xima sequÃªncia: disponibilizar PDF local e validar hash; definir fonte confiÃ¡vel do link MFIT por produto/versÃ£o/acesso; desenhar sequÃªncia durÃ¡vel com dependÃªncia e idempotÃªncia; validar somente em DB isolado; homologar Stripe/Meta sandbox com credenciais autorizadas; resolver blocker de ativaÃ§Ã£o comercial e gates legais/operacionais.

## Checkpoint de continuidade â€” 28/11/2026 (HomologaÃ§Ã£o Master: Blocos 1 a 4 ConcluÃ­dos)

- **Branch e Git:** `main`, HEAD `e0c9608a394af1b405f7d536bc4025ef6854d201`. Todas as alteraÃ§Ãµes preexistentes preservadas rigorosamente. Nenhum commit, push, stash ou reset executado. Landing page intocada.
- **Bloco 1 â€” IntegraÃ§Ãµes e Stripe:**
  - `StripePaymentsAdapter.testConnection`: chamada autenticada real, somente leitura, via `GET https://api.stripe.com/v1/account` com `Bearer ${secretKey}`, verificaÃ§Ã£o estrita de `account.livemode` contra o ambiente configurado (`sandbox` -> `false`, `production` -> `true`), mascaramento do ID da conta (`acct_...XXXX`), timeout controlado por `AbortSignal` e tratamento seguro de HTTP 401/403/429 sem vazamento de segredos.
  - `StripeWebhookService`: validaÃ§Ã£o de assinatura com tolerÃ¢ncia anti-replay estrita de 300 segundos, rejeiÃ§Ã£o segura de ataques de replay (`timestamp outside tolerance zone`), validaÃ§Ã£o de payloads vazios e resoluÃ§Ã£o dinÃ¢mica de credenciais e segredo via `IntegrationConfigService` com fallback transparente para variÃ¡veis de ambiente.
  - `CheckoutService` e `CheckoutConversationLinkService`: resoluÃ§Ã£o dinÃ¢mica de cliente Stripe via `IntegrationConfigService`, idempotÃªncia estrita (UUID v4 + fingerprint SHA-256), integridade de preÃ§os do backend e flag `CHECKOUT_ENABLED=false` estritamente preservada (fail-closed).
- **Bloco 2 â€” Gateway de IA e Provedores:**
  - Provedor primÃ¡rio: OpenAI (`gpt-6-luna`).
  - TrÃªs alternativas gratuitas homologadas: Gemini (`gemini-3.5-flash-lite`), Groq (`openai/gpt-oss-20b`), OpenRouter (`openrouter/free`).
  - Fallback estritamente condicionado Ã s duas flags de autorizaÃ§Ã£o: `AI_FREE_PROVIDER_FALLBACK_ENABLED=true` e `AI_FREE_PROVIDER_DATA_SHARING_APPROVED=true`.
  - GovernanÃ§a LGPD (Art. 11): detecÃ§Ã£o de sinais de dor/lesÃ£o (`HEALTH_OR_INJURY`) bloqueia imediatamente envio de dados para qualquer IA externa e encaminha o atendimento exclusivamente para revisÃ£o humana do treinador.
- **Blocos 3 e 4 â€” WhatsApp, AutomaÃ§Ã£o Comercial, CRM e Leads:**
  - Fila de entrada WhatsApp: concorrÃªncia controlada por transaÃ§Ãµes Serializable, renovaÃ§Ã£o atÃ´mica de leases, monotonicidade por timestamp de ocorrÃªncia e proteÃ§Ã£o contra jobs obsoletos.
  - Outbox WhatsApp: controle de janela de 24 horas (`CustomerServiceWindow`), deduplicaÃ§Ã£o de mensagens por `idempotencyKey`, rastreamento de status de entrega (`SENT`, `DELIVERED`, `READ`, `FAILED`, `AMBIGUOUS`).
  - Saneamento textual: eliminaÃ§Ã£o de todos os caracteres corrompidos/mojibake em `admin.controller.ts`, `openapi-document.ts`, `ai-provider.gateway.ts` e `whatsapp-ai.service.ts` para UTF-8 limpo.
- **ValidaÃ§Ã£o Global de Qualidade:**
  - `npm run format:check`: 100% aprovado (Prettier).
  - `npm run lint`: 100% aprovado (ESLint, 0 erros, 0 avisos).
  - `npx prisma validate`: 100% aprovado.
  - `npm run build`: 100% aprovado (`nest build` com cÃ³digo 0).
  - `npm test -- --runInBand`: 70 suÃ­tes aprovadas, 768 testes aprovados (4 suÃ­tes isoladas de PostgreSQL).
  - `npm run test:e2e -- --runInBand`: 1 suÃ­te aprovada, 6 testes aprovados.
  - `npm audit --omit=dev --audit-level=high`: 0 vulnerabilidades.
  - Docker Compose: sintaxe validada.
- **Gates de SeguranÃ§a Mantidos:**
  - `CHECKOUT_ENABLED=false` (mantido inativo atÃ© homologaÃ§Ã£o formal).
  - `STRIPE_WEBHOOK_WORKER_ENABLED=false` (mantido inativo atÃ© autorizaÃ§Ã£o de operaÃ§Ã£o).
  - `META_WHATSAPP_WORKER_ENABLED=false`.

## Checkpoint de continuidade â€” 28/11/2026 (revalidaÃ§Ã£o PostgreSQL e regressÃ£o completa)

- RepositÃ³rio revalidado em `main`, HEAD `e0c9608a394af1b405f7d536bc4025ef6854d201`. Permanecem 109 arquivos modificados e arquivos novos nÃ£o rastreados; preservar integralmente. Nenhum commit, push, reset, stash ou limpeza foi executado.
- Banco isolado `treinador_ruan_test` confirmado em PostgreSQL local; `prisma migrate status` confirmou 33 migrations e schema atualizado. Nenhuma migration foi aplicada nesta rodada.
- IntegraÃ§Ã£o PostgreSQL: 4 suÃ­tes aprovadas, 16 testes aprovados (Stripe webhook/idempotÃªncia, concorrÃªncia WhatsApp, rate limit distribuÃ­do e follow-up/consentimento). ExecuÃ§Ã£o restrita a `localhost:5432/treinador_ruan_test`.
- RegressÃ£o unitÃ¡ria: 70 suÃ­tes aprovadas, 4 ignoradas; 768 testes aprovados, 16 ignorados.
- E2E: 1 suÃ­te aprovada, 6 testes aprovados.
- ESLint global: aprovado, sem erros.
- Prettier: `src/`, `test/`, `docs/CONTINUITY_STATE.md`, `docs/TEST_RESULTS.md` e `docs/CHANGELOG_DEVELOPMENT.md` aprovados apÃ³s formataÃ§Ã£o apenas de `test/jest-e2e.json` e `docs/CHANGELOG_DEVELOPMENT.md`.
- `npm audit --omit=dev --audit-level=high`: zero vulnerabilidades de produÃ§Ã£o.
- `git diff --check`: aprovado; avisos LF/CRLF do Git permanecem nÃ£o bloqueantes.
- Flags verificadas como desativadas: checkout, Stripe webhook worker, WhatsApp inbound/outbox/delivery workers, Meta Lead Events worker, fallback gratuito de IA e compartilhamento de dados com provedores gratuitos.
- NÃ£o houve envio externo, cobranÃ§a, ativaÃ§Ã£o de worker, deploy, restart, alteraÃ§Ã£o no banco operacional, commit ou push.
- DivergÃªncia anterior de contagem resolvida pela execuÃ§Ã£o atual: 768 testes unitÃ¡rios aprovados e 16 ignorados.

## AdaptaÃ§Ã£o do Arsenal IA â€” Sistema 01 (29/11/2026)

- Registrada a especificaÃ§Ã£o `docs/ARSENAL_AI_SYSTEM_01_ADAPTATION.md`, com mapeamento do Atendente IA de referÃªncia para a arquitetura existente do Treinador Ruan Business.
- DecisÃ£o: NestJS permanece como orquestrador principal e autoridade de negÃ³cio; n8n serÃ¡ apenas auxiliar para automaÃ§Ãµes perifÃ©ricas autorizadas. NÃ£o importar o workflow original nem criar um segundo atendente.
- Entrada atual identificada: Meta WhatsApp Cloud API, com verificaÃ§Ã£o de webhook e assinatura HMAC-SHA256. NÃ£o foram encontrados usos de Evolution API no cÃ³digo-fonte analisado.
- Componentes existentes reutilizados: ConversationOrchestrator, polÃ­tica de conversa/saÃºde, fila inbound PostgreSQL, WhatsAppAiService, AiProviderGateway, Agent Router, executor de ferramentas allowlist, Outbox e workers.
- A fila e o estado da conversa sÃ£o persistidos. Handoff, opt-out e saÃºde/lesÃ£o devem continuar sendo bloqueios do backend antes da geraÃ§Ã£o de IA; saÃ­da deve continuar passando pela Outbox.
- O registro de integraÃ§Ãµes possui configuraÃ§Ã£o tenant-scoped, mas `WhatsAppConversation` nÃ£o possui `tenantId`; multi-tenancy de todas as entidades de negÃ³cio continua pendente e nÃ£o deve ser anunciado como pronto.
- O adaptador n8n jÃ¡ existe no IntegrationAdapterRegistry; nÃ£o foi configurada credencial nem ativada conexÃ£o. Uso futuro restrito a alertas, relatÃ³rios e eventos mÃ­nimos nÃ£o sensÃ­veis.
- O JSON original dos 17 nÃ³s nÃ£o estava disponÃ­vel nesta etapa, apenas a auditoria descritiva. Nenhum JSON foi reconstruÃ­do/importado.
- Estado Git observado apÃ³s a adiÃ§Ã£o documental: branch `main`, HEAD `e0c9608a394a`, 114 alteraÃ§Ãµes unstaged e 50 arquivos nÃ£o rastreados; zero staged. Esse estado inclui trabalho local preexistente e deve ser preservado. A nova especificaÃ§Ã£o Ã© um dos arquivos nÃ£o rastreados.
- Nenhum arquivo de cÃ³digo foi alterado; nÃ£o foram executados testes nesta etapa. Nenhum worker, provedor, webhook, envio externo, migration, deploy, restart, commit ou push foi ativado/executado.
- PrÃ³ximo passo seguro: homologar com provedores mockados os testes de assinatura, duplicidade, bloqueio de saÃºde/lesÃ£o, takeover, opt-out, janela Meta e idempotÃªncia da Outbox antes de habilitar qualquer integraÃ§Ã£o real.

## CorreÃ§Ã£o de escopo e integraÃ§Ã£o Evolution â€” 29/11/2026

- O treinador confirmou que Treinador Ruan Business Ã© de uso pessoal para vender seus prÃ³prios pacotes de treino; nÃ£o serÃ¡ transformado em SaaS e nÃ£o exige multi-tenancy. O trecho anterior sobre completar isolamento multi-tenant estÃ¡ fora do escopo e foi removido da especificaÃ§Ã£o do Sistema 01.
- Evolution API Ã© o transporte WhatsApp principal. InstÃ¢ncia jÃ¡ existente: `Atendente`, Evolution API v2.3.8, estado observado `open`. Manager local: `http://localhost:8080/manager`.
- A chave global do Manager tem apenas 11 caracteres; nÃ£o foi reutilizada na aplicaÃ§Ã£o. O backend usa o token especÃ­fico da instÃ¢ncia `Atendente` (35 caracteres), obtido de forma local e nÃ£o registrado em chat/log.
- `.env` recebeu `WHATSAPP_PROVIDER=evolution`, `EVOLUTION_API_URL=http://127.0.0.1:8080`, `EVOLUTION_INSTANCE_NAME=Atendente`, token especÃ­fico da instÃ¢ncia e segredo de webhook aleatÃ³rio de 64 caracteres. NÃ£o registrar os valores dos segredos.
- Criado `EvolutionWebhookController` em `POST /api/v1/webhooks/evolution`, autenticado pelo header `x-evolution-webhook-secret`, e `EvolutionWebhookService` para normalizaÃ§Ã£o de `messages.upsert`, proteÃ§Ã£o por segredo, filtro de mensagem prÃ³pria/grupo, validaÃ§Ã£o de payload e integraÃ§Ã£o com o `ConversationOrchestratorService` e fila inbound existentes.
- `WhatsAppOutboxService` agora escolhe o transporte via `WHATSAPP_PROVIDER`, enviando texto/documentos pela Evolution e preservando idempotÃªncia, lease, consentimento, estado do atendimento, janela e registro de mensagens. O caminho Meta permanece como alternativa de compatibilidade, mas nÃ£o Ã© o provedor selecionado neste ambiente.
- ValidaÃ§Ã£o de ambiente reconhece e valida `EVOLUTION_API_URL`, `EVOLUTION_API_KEY`, `EVOLUTION_INSTANCE_NAME` e `EVOLUTION_WEBHOOK_SECRET`; `.env.example` documenta o novo provider.
- Testes especÃ­ficos adicionados: webhook Evolution (6 casos), Outbox Evolution (1 caso adicional) e configuraÃ§Ã£o (5 casos Evolution). ExecuÃ§Ãµes direcionadas antes da formataÃ§Ã£o passaram: webhook 6/6, Outbox 13/13, environment config 47/47; `npm run build` tambÃ©m passou apÃ³s implementaÃ§Ã£o inicial. Reexecutar apÃ³s Prettier.
- A instÃ¢ncia Evolution ainda tinha webhook desabilitado na auditoria inicial. A URL de callback deve apontar para `http://host.docker.internal:3000/api/v1/webhooks/evolution`; o segredo segue em header customizado `x-evolution-webhook-secret`, nunca na URL.
- Worker inbound e Outbox permanecem desativados; nÃ£o houve mensagem real, pareamento de QR, criaÃ§Ã£o de cobranÃ§a, migration, deploy, commit ou push.
- PrÃ³ximos passos: concluir Prettier/testes/build/lint, reiniciar somente o processo NestJS que escuta a porta 3000, configurar e verificar o webhook Evolution, testar apenas a recepÃ§Ã£o sem ativar respostas automÃ¡ticas; antes de ligar workers, conferir itens pendentes na Outbox.
- SeguranÃ§a operacional pendente: Docker publica a porta 8080 da Evolution em todas as interfaces e a chave global do Manager observada Ã© curta. A aplicaÃ§Ã£o usa o token especÃ­fico da instÃ¢ncia, mas recomenda-se restringir o Manager a loopback/firewall e rotacionar a chave global em etapa separada, sem interromper os outros containers do Arsenal IA.

## HomologaÃ§Ã£o inicial do webhook Evolution â€” 29/11/2026

- ApÃ³s confirmar que o container alcanÃ§a o NestJS, o webhook da instÃ¢ncia `Atendente` foi habilitado via `POST /webhook/set/Atendente`. A Evolution exigiu o objeto raiz `webhook`; configuraÃ§Ã£o final: URL `http://host.docker.internal:3000/api/v1/webhooks/evolution`, evento Ãºnico `MESSAGES_UPSERT`, `byEvents=false`, `base64=false`.
- O header `x-evolution-webhook-secret` foi configurado na Evolution com o segredo aleatÃ³rio armazenado no `.env`. O segredo nÃ£o estÃ¡ embutido na URL nem deve aparecer em logs.
- ConfirmaÃ§Ã£o via `GET /webhook/find/Atendente`: `enabled=true`, URL esperada, header customizado presente e evento `MESSAGES_UPSERT` configurado.
- A API NestJS foi reconstruÃ­da e reiniciada pelo wrapper local `logs/start-api-loopback.js`. O endpoint `POST /api/v1/webhooks/evolution` devolveu 401 para um header incorreto (esperado). Um probe com o segredo correto e evento sintÃ©tico `connection.update` retornou `processed=0, ignored=1`, demonstrando autenticaÃ§Ã£o correta sem persistir mensagem.
- O prÃ³prio container Evolution alcanÃ§ou o endpoint NestJS pelo endereÃ§o `host.docker.internal`; probe com segredo incorreto recebeu 401. Nenhuma mensagem de cliente foi enviada ou processada durante os testes.
- Auditoria read-only por `groupBy(status)`: nenhuma linha em `WhatsAppOutbox` e nenhuma em `WhatsAppInboundJob` no banco consultado.
- VerificaÃ§Ã£o de qualidade final apÃ³s Prettier: 3 suÃ­tes direcionadas, 66 testes aprovados; `npm run build` aprovado; `npm run lint` aprovado. Nenhuma migration.
- `WHATSAPP_PROVIDER=evolution` estÃ¡ definido no ambiente local. `WHATSAPP_INBOUND_WORKER_ENABLED=false` e `WHATSAPP_OUTBOX_WORKER_ENABLED=false` permanecem; o canal recebe o webhook, mas a Ruan IA ainda nÃ£o produz nem envia respostas automÃ¡ticas.
- PrÃ³xima aÃ§Ã£o exige autorizaÃ§Ã£o explÃ­cita para ativar os dois workers e iniciar respostas automÃ¡ticas. Antes dessa ativaÃ§Ã£o, testar um fluxo inbound controlado e validar que o conteÃºdo de saÃºde/lesÃ£o e opt-out continuam bloqueados.
- Uso pessoal confirmado pelo treinador; nÃ£o implementar SaaS/multi-tenancy nesta frente.

## RevalidaÃ§Ã£o de produÃ§Ã£o â€” Treino Essencial e checkout â€” 29/11/2026

- O responsÃ¡vel confirmou explicitamente a aprovaÃ§Ã£o comercial do Treino Essencial para produÃ§Ã£o e autorizou sincronizar o cadastro e abrir o checkout quando os requisitos Stripe estiverem satisfeitos.
- Produto TREINO-ESSENCIAL: alterado de DRAFT para ACTIVE em transaÃ§Ã£o Serializable, com precondiÃ§Ãµes de preÃ§o R$ 27,90, BRL, pagamento Ãºnico e catÃ¡logo elegÃ­vel; aÃ§Ã£o PRODUCT_ACTIVATED gravada em AuditLog. Mantidos preÃ§o, Stripe IDs antigos e vÃ­nculos existentes.
- CatÃ¡logo verificado: 16 protocolos ACTIVE, 16 versÃµes PUBLISHED/APPROVED/CURRENT e 16 ProductProtocolAccess. catalog:essential:preflight passou com zero blockers, warnings ou findings.
- Criada e publicada a entrada de conhecimento â€œTreino Essencial â€” Oferta comercial aprovadaâ€ (categoria OFFER) com preÃ§o, pagamento Ãºnico, escopo, triagem pÃ³s-pagamento e limites; gravado AuditLog. Clube e Consultoria Premium seguem fora do primeiro lanÃ§amento.
- Endpoint local GET /api/v1/checkout/products respondeu 200 com somente o Treino Essencial. POST /api/v1/checkout/sessions foi testado em modo fechado: HTTP 503 esperado, nenhuma linha orders criada (contagem Stripe antes/depois = 0).
- Checkout segue CHECKOUT_ENABLED=false; Stripe webhook worker e WhatsApp inbound/outbox/delivery workers seguem desabilitados. Nenhum pagamento, cobranÃ§a, mensagem externa, webhook ou deploy ocorreu.
- Stripe Live e Test foram consultadas via integraÃ§Ã£o conectada. Os stripeProductId e stripePriceId atuais do cadastro local retornam â€œNo such product/priceâ€ tanto em Live quanto em Test; a conta Live atualmente nÃ£o tem produto Treino Essencial. NÃ£o criar Payment Link alternativo sem preservar o fluxo de pedido local, metadata e webhook.
- Banco principal nÃ£o tem a tabela integration_configurations; .env nÃ£o tem STRIPE_SECRET_KEY nem STRIPE_WEBHOOK_SECRET. STRIPE_CHECKOUT_MODE=payment_link, WHATSAPP_PUBLIC_NUMBER e CHECKOUT_ACCESS_TOKEN_SECRET estÃ£o configurados; CHECKOUT_PUBLIC_URL estÃ¡ ausente (o cÃ³digo pode redirecionar para WhatsApp apÃ³s pagamento).
- App estÃ¡ local em loopback 127.0.0.1:3000; nÃ£o hÃ¡ webhook HTTPS pÃºblico implantado. Checkout Live continua bloqueado atÃ©: criar/validar Product e Price Live no valor aprovado, instalar e validar Stripe Live Secret Key e Webhook Secret via canal seguro, disponibilizar endpoint webhook HTTPS, habilitar/validar Stripe webhook worker e homologar pagamento confirmado atÃ© triagem/entrega.
- Antes de criar Product/Price no Stripe Live, perguntar se o responsÃ¡vel recolhe impostos via Stripe Tax; a ferramenta Stripe exige essa confirmaÃ§Ã£o para configurar o comportamento fiscal corretamente.
- Criado link Ãºnico SentinelX para gravar STRIPE_SECRET_KEY no .env, sem retornar o segredo ao chat; usuÃ¡rio ainda precisa preencher. NÃ£o armazenar o link ou qualquer segredo em documentaÃ§Ã£o.

## Stripe Live product/price sync â€” 29/11/2026

- Owner confirmed R$ 27,90 as the final customer-facing amount and explicitly chose not to configure Stripe Tax or automatic tax calculation at this stage.
- Created active Stripe Live Product prod_ViYyS0gHxlENr5 and one-time BRL Price price_1Uh7rBJKSqr8gbEa3aGYemcF for TREINO-ESSENCIAL (2790 minor units).
- Synchronized both Stripe identifiers to the active local product in PostgreSQL and wrote AuditLog action STRIPE_PRODUCT_PRICE_SYNCED.
- npm run catalog:essential:preflight: PASS; 16 active protocols, 16 published/approved/current versions, 16 series links, zero blockers/warnings.
- Stripe restricted Live key was installed through SentinelX secure env link; secret value is intentionally not recorded in docs. Direct authentication and read-only probes succeeded for account, product, price, Payment Links, Checkout Sessions, charges, PaymentIntents and invoices. An invalid Payment Link POST probe returned HTTP 400 and did not create a link; a valid live Payment Link has not been created through the local backend.
- Checkout remains CHECKOUT_ENABLED=false; STRIPE_WEBHOOK_SECRET is absent; webhook worker and WhatsApp inbound/outbox workers remain false; no public HTTPS endpoint is configured.
- Local API remains loopback-only at 127.0.0.1:3000. No origin remote or Vercel project is linked to this repository. No deploy, push, restart or real customer payment was performed.
- Prisma reports three unapplied migrations: 20261126170000_fix_cas001_training_split, 20261128100000_integrations_fencing_lgpd, and 20261128130000_whatsapp_outbox_documents. Their SQL was reviewed; migrations were not applied.
- Targeted checkout/webhook tests: 2 suites, 74 tests PASS. Catalog preflight PASS. git diff --check PASS.

## AtualizaÃ§Ã£o da landing page â€” galeria de histÃ³rias (29/11/2026)

- Adicionados 10 registros fornecidos pelo treinador em `public/assets/alunos/` e integrados Ã  seÃ§Ã£o existente de depoimentos/feedbacks.
- A galeria usa o lightbox jÃ¡ existente, layout responsivo, carregamento lazy e texto alternativo.
- O dÃ©cimo print foi recortado para excluir os avisos com nÃºmeros de telefone; o original ficou arquivado fora da pasta pÃºblica em `backups/landing-social-proof-20261129/`.
- O verificador estÃ¡tico agora exige os 10 arquivos e os 10 cards. Resultado: aprovado; sintaxe JS aprovada; 10/10 assets presentes.
- AlteraÃ§Ãµes limitadas Ã  landing page, CSS, script de verificaÃ§Ã£o e documentaÃ§Ã£o. Nenhuma alteraÃ§Ã£o no backend, banco, checkout ou credenciais.
- O projeto segue em homologaÃ§Ã£o (`noindex,nofollow`); sem commit, push ou deploy. O repositÃ³rio jÃ¡ tinha alteraÃ§Ãµes locais nÃ£o relacionadas e elas foram preservadas.

## Local-first validation baseline â€” 29/11/2026

- Owner reaffirmed the project remains local until commercial viability is demonstrated. Do not create a GitHub remote, deploy, provision public infrastructure, or duplicate the landing page; the landing page is being developed in a separate conversation.
- Local API health and readiness return OK at 127.0.0.1:3000.
- Evolution API 2.3.8 instance Atendente is open; webhook is enabled for MESSAGES_UPSERT and targets the local API callback. No outbound WhatsApp messages were sent.
- Main local DB baseline before test activity contained zero leads, customers, orders, triage submissions, WhatsApp conversations, inbound jobs, outbox rows, and Stripe webhook events.
- CRM summary returned HTTP 200 with total=0; WhatsApp queue dead-letter count=0.
- AI primary is OpenAI (gpt-6-luna). Gemini, Groq and OpenRouter fallbacks are configured but remain disabled because the fallback policy and external data-sharing approval are false. Keep them disabled unless the owner explicitly approves data sharing.
- Full validation passed in an isolated test process environment: 71 Jest suites passed, 4 skipped; 783 tests passed, 16 skipped; E2E 6/6 passed; Prettier, ESLint, Nest build and Prisma validation passed. The local .env was not changed for this test run.
- Focused CRM/triage/AI/WhatsApp validation: 39 suites, 380 tests passed.
- PostgreSQL integration validation on localhost:5432/treinador_ruan_test: 4 suites, 16 tests passed. Test DB has all 33 migrations.
- Main local DB backup created and archive validated at D:\LocalBackups\TreinadorRuanBusiness\treinador_ruan_pre_migrations_20261129_104213.dump (120,668 bytes; SHA-256 1A32A44738005B990C32DCE85EDFD187B9513C6B39C38583E35F66F321372008).
- Applied the three pending migrations to the local treinador_ruan DB: 20261126170000_fix_cas001_training_split, 20261128100000_integrations_fencing_lgpd, 20261128130000_whatsapp_outbox_documents. Prisma migrate status now reports all 33 migrations current.
- Catalog preflight still reports 16 active protocols, 16 published/approved/current versions, 16 series links and zero blockers/warnings.
- Checkout, Stripe webhook worker, WhatsApp inbound/outbox workers, Meta Lead Events worker and Meta delivery-status worker remain disabled. No real payment, external message, public deployment, push or restart occurred.
- Important local restart caveat: the Stripe Live restricted key remains in the project .env. The app validation deliberately rejects live Stripe credentials when NODE_ENV is not production. Full tests passed using an isolated process environment with Stripe variables empty; .env was left untouched. Before restarting the development API, move the Live key out of the active development environment or configure test-mode credentials. Never weaken the environment mode validation or use a Live key for local test checkout.

## MÃ³dulo de PÃ³s-Venda, Acompanhamento e RetenÃ§Ã£o de Alunos com IA â€” 29/11/2026

- **Modelagem de Dados e Prisma**:
  - Adicionado modelo `StudentCheckIn` em `prisma/schema.prisma` com enums `CheckInStatus`, `CheckInType` e `CheckInFeedbackCategory`.
  - VÃ­nculos relacionais com `Customer`, `Order` e `Journey`.
  - IdempotÃªncia estrutural via Ã­ndice Ãºnico `@unique([idempotencyKey])` (`journeyId:type`).
  - Migration gerada: `prisma/migrations/20261129180000_post_purchase_student_retention/migration.sql`.
  - `npx prisma validate`: Aprovado ðŸš€.

- **PolÃ­tica de DomÃ­nio (`src/modules/student-retention/domain/student-checkin.policy.ts`)**:
  - Agendamentos padrÃ£o: Dia 7 (Onboarding), Dia 15 (SatisfaÃ§Ã£o) e Dia 30 (RetenÃ§Ã£o e RenovaÃ§Ã£o), extensÃ­vel a 45, 60 e 90 dias.
  - Classificador determinÃ­stico de feedback de alunos com 10 categorias (`SATISFIED`, `NEEDS_SUPPORT`, `ACCESS_ISSUE`, `TRAINING_QUESTION`, `LOW_ENGAGEMENT`, `DISSATISFIED`, `REFUND_REQUEST`, `CANCEL_REQUEST`, `HUMAN_REQUEST`, `UNKNOWN`).
  - Regra clÃ­nica fail-closed: DetecÃ§Ã£o de dor ou lesÃ£o articular (`isClinicalSignal`) impÃµe `requiresHumanReview=true` e bloqueio imediato de sugestÃµes automatizadas de treino.
  - Matriz de transiÃ§Ã£o de estados de ciclo de vida (`SCHEDULED -> READY -> SENT -> RESPONDED -> COMPLETED` ou `CANCELED`).
  - 15 testes de polÃ­tica aprovados.

- **ServiÃ§o de AplicaÃ§Ã£o (`src/modules/student-retention/application/student-retention.service.ts`)**:
  - `schedulePostPurchaseCheckIns`: Agendamento transacional com tolerÃ¢ncia a fallback em memÃ³ria caso o delegate do Prisma nÃ£o esteja gerado localmente.
  - `cancelCheckInsForOrder`: Cancelamento atÃ´mico em caso de estorno, reembolso ou chargeback no Stripe.
  - `listCheckIns` e `getCheckInById`: Consulta filtrada com paginaÃ§Ã£o e auditoria.
  - `updateCheckIn`: AtualizaÃ§Ã£o de status e acionamento de `takeover=true` que pausa automaÃ§Ã£o do bot na conversa WhatsApp e assinala `HUMAN_PENDING`.
  - `processStudentInboundFeedback`: Classifica e correlaciona mensagens recebidas com o check-in ativo mais recente do aluno.
  - `getRetentionMetrics`: ConsolidaÃ§Ã£o em tempo real de KPIs de retenÃ§Ã£o, taxas de resposta por etapa e volume de alertas prioritÃ¡rios.
  - Integrado ao mÃ³dulo global `StudentRetentionModule` e exportado para `AppModule`.

- **IntegraÃ§Ã£o com Stripe Webhooks e WhatsApp Access**:
  - `StripeWebhookService.completeCheckout` chama automaticamente `schedulePostPurchaseCheckIns` na transaÃ§Ã£o pÃ³s-pagamento.
  - `StripeWebhookService.failAsyncCheckout` cancela check-ins pendentes via `cancelCheckInsForOrder`.
  - `ConversationOrchestratorService` aciona `processStudentInboundFeedback` em mensagens inbound sem duplicidade.
  - `WhatsAppAgentRouter` e `WhatsAppAgentToolExecutor` registram e autorizam a nova ferramenta `student.read_checkin_history` nos perfis `SUPPORT`, `ONBOARDING` e `RETENTION`.
  - Prompts do router reforÃ§am diretrizes anti-alucinaÃ§Ã£o: proibido inventar metas ou frequÃªncias de treino e obrigatÃ³rio encaminhamento clÃ­nico em caso de dor.

- **Endpoints Administrativos (`src/modules/admin/admin.controller.ts`)**:
  - `GET /api/v1/admin/retention/metrics` (Role: VIEWER).
  - `GET /api/v1/admin/retention/check-ins` (Role: VIEWER, suporta paginaÃ§Ã£o e filtros).
  - `GET /api/v1/admin/retention/check-ins/:id` (Role: VIEWER).
  - `PATCH /api/v1/admin/retention/check-ins/:id` (Role: OPERATOR, permite transiÃ§Ã£o de status, notas e takeover).
  - Protegidos por `AdminLocalAccessGuard` e `AdminRbacGuard`.

- **Interface Administrativa (`public/admin.html`, `public/assets/admin.js`)**:
  - SeÃ§Ã£o `#sec-retention` implementada com link no menu lateral (`19. PÃ³s-Venda & RetenÃ§Ã£o`).
  - Grid de mÃ©tricas de retenÃ§Ã£o (Total de check-ins, taxa de resposta global, alertas prioritÃ¡rios, oportunidades, conversÃ£o por etapa).
  - Toolbar de filtros por Status, Tipo/Etapa e ClassificaÃ§Ã£o de Feedback.
  - Tabela com listagem, badges visuais por criticidade e botÃµes de aÃ§Ã£o ("Assumir", "Pronto", "Concluir").
  - PreservaÃ§Ã£o estrita: Nenhuma linha da landing page (`site.js` / HTML) foi alterada.

- **Bateria de Testes e HomologaÃ§Ã£o Final**:
  - **830 testes unitÃ¡rios aprovados** em 73 suÃ­tes Jest (0 falhas).
  - **6 testes E2E aprovados**.
  - **Prettier**: 100% aprovado.
  - **ESLint**: 100% aprovado (0 erros, 0 warnings).
  - **Prisma Validate**: VÃ¡lido ðŸš€.
  - **NestJS Build**: Compilado com sucesso.
  - **Git diff check**: Limpo.
  - **npm audit --omit=dev**: 0 vulnerabilidades.
  - Guardrails preservados: `CHECKOUT_ENABLED=false`, workers desativados, nenhuma mensagem real enviada, nenhum deploy realizado.

## Auditoria Final e RefatoraÃ§Ã£o do MÃ³dulo de RetenÃ§Ã£o â€” 29/11/2026 (Audit Homologation)

- **PersistÃªncia e Prisma (`student-retention.service.ts`)**:
  - Removido 100% de qualquer fallback em memÃ³ria (`memoryStore`, fallbacks de retorno).
  - Agendamento, consultas, atualizaÃ§Ãµes e mÃ©tricas executam exclusivamente via transaÃ§Ãµes durÃ¡veis no PostgreSQL atravÃ©s do delegate tipado `client.studentCheckIn` gerado pelo Prisma v6.12.0.
  - ConcorrÃªncia e idempotÃªncia garantidas por chave Ãºnica `@unique([idempotencyKey])` (`checkin:${journeyId}:${type}`) e `client.studentCheckIn.upsert` dentro da transaÃ§Ã£o `Serializable`.

- **IntegraÃ§Ã£o Stripe Completa (`stripe-webhook.service.ts`)**:
  - `checkout.session.completed` / `checkout.session.async_payment_succeeded`: aciona `schedulePostPurchaseCheckIns`.
  - `checkout.session.async_payment_failed` / `checkout.session.expired`: cancela check-ins do pedido via `cancelCheckInsForOrder`.
  - `charge.refunded` (estorno total ou parcial): aciona `cancelCheckInsForOrder(tx, order.id, 'Estorno Stripe')` em `revokeOrderEntitlements`.
  - `charge.dispute.created` (chargeback): aciona `cancelCheckInsForOrder(tx, order.id, 'Disputa/Chargeback Stripe')` em `revokeOrderEntitlements`.
  - `customer.subscription.deleted` / status === 'canceled': aciona `cancelCheckInsForCustomer(tx, customer.id, 'Assinatura Stripe cancelada')` em `syncSubscription` e `revokeSubscriptionEntitlements`.

- **Mensagens Recebidas e AssociaÃ§Ã£o Estrita**:
  - Mensagens normais de WhatsApp NÃƒO sÃ£o tratadas como resposta de check-in caso nÃ£o haja check-in ativo em status `SENT` e com `respondedAt === null`.
  - Check-ins `SCHEDULED` e `READY` sÃ£o estritamente excluÃ­dos de associaÃ§Ã£o e nunca tratados como enviados.
  - Se nenhum check-in elegÃ­vel for encontrado, retorna `{ processed: false, checkInId: null }` e a mensagem segue o fluxo normal do agente conversacional.
  - Zero chamadas reais de API e zero disparos automÃ¡ticos.

- **SeguranÃ§a ClÃ­nica, Triagem e Human Takeover**:
  - DetecÃ§Ã£o rigorosa de dor, lesÃ£o, cirurgia ou contraindicaÃ§Ã£o mÃ©dica (`isClinicalSignal`) impÃµe `requiresHumanReview = true`, `urgency = 'CRITICAL'`.
  - Conversa atualizada duravelmente para `status = 'HUMAN_PENDING'`, `automationEnabled = false`.
  - Registro de evento de auditoria `CHECKIN_HUMAN_ATTENTION_TRIGGERED`.
  - IntegraÃ§Ã£o em `conversation-orchestrator.service.ts` reflete imediatamente o bloqueio da IA para a mensagem recebida.
  - Takeover administrativo persistido com isolamento rigoroso entre clientes (`customerId`).

- **Bateria de HomologaÃ§Ã£o Real**:
  - `npx prisma validate`: Schema vÃ¡lido ðŸš€.
  - `npx eslint`: 0 erros, 0 warnings nos arquivos modificados.
  - `npx prettier`: 100% formatado.
  - `npm test -- --runInBand`: **836 testes unitÃ¡rios aprovados** em 73 suÃ­tes Jest (0 falhas).
  - `npm run test:e2e -- --runInBand`: **6 testes E2E aprovados** (0 falhas).
  - `npm run build`: CompilaÃ§Ã£o NestJS aprovada com cÃ³digo 0.
  - `npm audit --omit=dev`: 0 vulnerabilidades encontradas.
  - `git diff --check`: 0 erros.
  - Guardrails intactos: `CHECKOUT_ENABLED=false`, workers desativados, nenhuma mensagem enviada, landing page intocada.
