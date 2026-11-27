# Estado de continuidade — Treinador Ruan Business

**Atualizado em:** 26/11/2026  
**Repositório:** `D:\GitHub\treinador-ruan-business`  
**Host:** `RUAN-NOTE` (`host_72086462cb7b9abc`)  
**Contexto SentinelX:** `sentinelx_context_sxc_8A71E74N`  
**Branch observada:** `main`  
**Git:** o diretório não possui referência `HEAD` resolvível; `git status --short` apresenta os diretórios/arquivos do projeto como não rastreados (`??`). Não inicializar, limpar, adicionar, commitar ou reescrever Git sem instrução explícita.

## Regra de retomada

Antes de qualquer trabalho futuro:

1. Retomar o contexto SentinelX acima e conferir a revisão mais recente.
2. Consultar este arquivo e `docs/RELEASE_GATE.md`, `docs/MFIT_LINK_AUDIT_20261126.md` e `docs/EXERCISE_TAXONOMY_AUDIT.md`.
3. Revalidar banco, preflight e testes relevantes antes de qualquer escrita.
4. Não repetir auditorias já concluídas; atualizar este arquivo e o contexto SentinelX ao final de cada etapa.
5. Não inferir decisões profissionais/comerciais nem transformar `reviewRequired=false` do mapa de sessões em aprovação da taxonomia de exercícios.

## Decisões confirmadas

- Todos os 16 protocolos pertencem ao escopo de `TREINO-ESSENCIAL`.
- Todas as 16 séries estão associadas ao Treino Essencial por `ProductProtocolAccess`; as 16 associações do Clube foram preservadas.
- `CAS-001` tem divisão canônica `ABCDE`, cinco sessões A–E. O responsável confirmou explicitamente em 26/11/2026.
- O metadado `Protocol(CAS-001).trainingSplit` e `ProtocolSeries(CAS-001).trainingSplit` foi alinhado de `ABC` para `ABCDE` em transação Prisma `Serializable`, com precondições e verificação pós-escrita.
- O produto Treino Essencial deve permanecer `DRAFT`; não ativar produto nem checkout nesta homologação.
- Não publicar versões nem ativar protocolos legados sem autorização específica e homologação integral.

## Estado atual verificado

### Catálogo e links

- 16/16 protocolos legados e 16/16 versões têm URL MFIT cadastrada.
- URLs passam na validação estrutural de HTTPS/host permitido (`desafio.mfitpersonal.com.br`). Não foi realizada autenticação dentro do MFIT; não afirmar que destinos estão ativos ou conteúdo online está correto.
- 16/16 séries ligadas ao Treino Essencial; associações anteriores do Clube preservadas.
- 16 protocolos legados: `DRAFT / APPROVED`.
- 16 versões: `DRAFT / APPROVED / isCurrent=false`.
- Produto `TREINO-ESSENCIAL`: `DRAFT`.
- Último preflight read-only: **49 blockers**, 0 warnings. Composição: 1 produto não ativo, 16 séries sem versão publicada/current, 16 protocolos legados não ativos e 16 protocolos sem versão elegível. Os dois blockers de divergência CAS-001 foram eliminados.

### Conteúdo MFIT e taxonomia

- Os 16 PDFs fonte existem em `data/mfit-source/01.pdf` a `16.pdf`.
- `docs/MFIT_EXERCISE_INVENTORY.md` registra 455 ocorrências em 45 sessões e 122 nomes distintos de exercícios.
- Cobertura nominal da taxonomia: 122/122; zero nomes sem correspondência; zero duplicatas normalizadas.
- Taxonomia atual: 122/122 entradas `COACH_APPROVED`, `reviewRequired=false`, ap?s aprova??o expl?cita do treinador em 26/11/2026.
- Dois movimentos continuam intencionalmente sem grupos musculares por insuficiência de descrição: `Levantamento Terra` e `Remada Alta com Carga`. As variantes `Remada Alta na Polia Baixa com Corda` e `Remada Alta na Polia Baixa com Barra Reta` foram aprovadas explicitamente e permanecem classificadas.
- Os 16 mapas de sessão estão homologados documentalmente (`reviewRequired=false`), totalizando 45 sessões. Isso não aprova automaticamente a taxonomia exercício-a-exercício, cálculo de volume, intensidade, recuperação ou frequência semanal.
- Inventário registra 1 ocorrência sem série/repetição legível: `Panturrilha no Leg Press Horizontal`, PDF 01 / EMG-001. Por decisão do treinador em 26/11/2026, desconsiderar o campo de carga `0 kg` (não é carga prescrita). Séries/repetições continuam pendentes e não devem ser inferidas.
- 66 itens têm intervalo registrado de 10 s e anotação de exercício combinado. Preservar os itens individualmente; não inferir que sejam séries independentes nem reinterpretar o intervalo sem evidência.

### Decisão confirmada — EMG-003 (26/11/2026)

O treinador confirmou a classificação combinada: **objetivo principal Condicionamento Físico (`CONDITIONING`) e objetivo secundário Emagrecimento (`WEIGHT_LOSS`)**, mantendo Iniciante e Fullbody. Nome canônico em `Protocol`, `ProtocolSeries` e `ProtocolVersion`: `Condicionamento Físico e Emagrecimento - Iniciante - Fullbody 1`. A descrição de `Protocol` e `ProtocolVersion` registra explicitamente a hierarquia dos objetivos. O campo `ProtocolSeries.objective` permanece `CONDITIONING`; `trackKey=WEIGHT_LOSS_BEGINNER` foi preservado como agrupamento comercial existente. O PDF e o inventário permanecem fiéis ao título de origem Emagrecimento.

Atualização persistida em transação Serializable com precondições de IDs, nomes e status. Nenhum status de protocolo/versão, aprovação, vínculo de produto, URL MFIT ou checkout foi alterado. `EMG-003` continua `DRAFT`, sua versão continua `DRAFT` e `isCurrent=false`. O schema atual não possui campo de objetivo secundário; por isso, ele fica documentado no nome/descrição sem introduzir migração ou enum novo.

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

## Restrições operacionais

- Não editar `.env`, segredos ou credenciais.
- Não ativar produto, checkout, protocolos ou versões.
- Não executar migrações, deploy, reinicialização de API, mensagens externas, commit/push ou operações Git destrutivas sem autorização específica.
- Não alterar URLs MFIT nem recriar links existentes.
- Não inferir carga, esforço, proximidade da falha, séries equivalentes, volume ou recuperação ausentes nos PDFs.
- Estender os módulos e serviços existentes; não duplicar CRM, agentes, outbox ou fluxo de triagem.

## Auditoria de elegibilidade do release — 26/11/2026

- Revalidação read-only do banco: `TREINO-ESSENCIAL` permanece `DRAFT`, cobrança `ONE_TIME`, moeda `BRL`, preço `27.90`; Stripe Price ID está presente (valor não exposto). Não houve alteração comercial.
- Os 16 registros `Protocol` estão `DRAFT / APPROVED`; as 16 versões estão `DRAFT / APPROVED / isCurrent=false`. As 16 URLs de versão passam apenas na validação estrutural HTTPS/host permitido; autenticação e conteúdo de destino MFIT não foram verificados.
- Os 49 blockers do preflight são explicados por esses estados: 1 produto não ativo, 16 séries sem versão publicada/current, 16 protocolos legados não ativos e 16 protocolos sem versão elegível.
- O matcher exige exatamente uma versão `PUBLISHED / APPROVED / isCurrent=true`, URL MFIT estruturalmente segura, metadados consistentes, mapa aprovado e distribuição semanal `APPROVED_WITH_RESTRICTIONS`. Se não houver correspondência única, mantém `AWAITING_REVIEW`; não concede protocolo.
- A taxonomia está aprovada em 122/122 entradas. `Levantamento Terra` e `Remada Alta com Carga` permanecem sem grupos por falta de detalhe na fonte; isso não equivale a falha da taxonomia nem autoriza inferência.
- Nenhuma escrita no banco, publicação, ativação, checkout, migration, deploy ou operação Git foi executada nesta auditoria. Preflight: `READ_ONLY_DRY_RUN`, 49 blockers, 0 warnings, `databaseWrites=0`.
- Validação prévia preservada da etapa anterior: build, ESLint, Prettier e 65 testes de domínio aprovados. Esta rodada foi de auditoria read-only, sem mudança de código executável.

### Próxima ação segura

Solicitar autorização separada para uma homologação profissional/comercial de publicação dos protocolos e ativação do produto. Antes de qualquer publicação, executar preview por protocolo selecionado e validar o conteúdo real no MFIT. Checkout continua desabilitado até aprovação comercial/legal e verificação em Stripe test mode.

## Pol�tica-base de distribui��o aprovada � 27/11/2026

- O treinador aprovou a ordem original dos ciclos ABC/ABCD/ABCDE e altern�ncia Superior/Inferior e Anterior/Posterior.
- N�o repetir automaticamente sess�es para preencher dias excedentes; se a disponibilidade for menor que o n�mero de sess�es, a continuidade depende do progresso real do aluno. N�o automatizar continuidade entre semanas sem persistir o cursor/progresso.
- Revis�o humana obrigat�ria quando grupos musculares se sobrep�em entre sess�es adjacentes. Aus�ncia de interse��o n�o comprova recupera��o.
- N�o foi definido intervalo m�nimo de recupera��o para essas divis�es. Portanto, `evaluateWeeklyDistribution` mant�m `REVIEW_REQUIRED`, `schedule=null` e n�o libera sele��o autom�tica para os protocolos n�o-Fullbody.
- C�digo retorna `overlappingGroups` e motivo `SESSION_OVERLAP_REQUIRES_COACH_REVIEW` quando h� interse��o; sem interse��o, exige aprova��o espec�fica de recupera��o. Fullbody permanece inalterado.
- Valida��o ap�s altera��o: 24/24 testes direcionados passaram; `npm run lint` e `npm run build` passaram. Nenhuma escrita DB, publica��o, ativa��o, checkout, migration, deploy ou opera��o Git.

## Auditoria do ciclo completo � 27/11/2026

- A fun��o `getAdjacentSessionOverlaps` agora considera a transi��o final->inicial do ciclo e marca sess�es `FULL_BODY` com sentinel espec�fico.
- Tabela de resultados para 13 protocolos n�o-Fullbody adicionada em `docs/ESSENTIAL_PROTOCOL_MATRIX.md`.
- Todos os 13 mostram CORE secund�rio em transi��es; HPA-002, HPA-003 e HPA-008 tamb�m t�m sobreposi��es n�o-CORE; HPA-009 inclui sess�o funcional `FULL_BODY`.
- Interse��o no mapa � somente sinal de revis�o, n�o prova de fadiga, dose ou recupera��o inadequada. Nenhum intervalo de descanso foi inferido. Todos continuam `REVIEW_REQUIRED`, `schedule=null`.
- Novos testes cobrem transi��o final->inicial (HPA-003) e sess�o FULL_BODY funcional (HPA-009). Su�te da pol�tica: 17/17 testes aprovados. Valida��o integral pendente nesta revis�o.

## Decisão aprovada: sobreposição primária vs. secundária — 27/11/2026

- Grupo compartilhado primário nas duas sessões: revisão profissional específica de recuperação.
- Grupo compartilhado com pelo menos uma classificação secundária: revisão da dose/exercícios, sem descanso automático.
- Sessão `FULL_BODY`: sinalização independente para revisão profissional.
- A política agora retorna `overlappingGroups` (primários), `secondaryOverlapGroups` (secundários) e `fullBodySessionOverlap` (booleano), com motivos específicos.
- Testes direcionados: 19/19 aprovados após atualizar expectativas com base nos mapas homologados. Validação integral pendente.
- Todos os protocolos divididos continuam `REVIEW_REQUIRED`, sem agenda; nenhuma recuperação mínima foi inventada.

## Separa��o de sobreposi��o prim�ria/secund�ria aprovada � 27/11/2026

- Decis�o do treinador: sobreposi��o prim�ria em ambas as sess�es exige revis�o profissional de recupera��o; sobreposi��o secund�ria exige revis�o da dose dos exerc�cios, sem descanso autom�tico equivalente.
- `WeeklyDistributionDecision` distingue `overlappingGroups`, `secondaryOverlapGroups` e `fullBodySessionOverlap`.
- Raz�es distintas: `PRIMARY_SESSION_OVERLAP_REQUIRES_RECOVERY_REVIEW`, `SECONDARY_SESSION_OVERLAP_REQUIRES_DOSE_REVIEW`, `FULL_BODY_SESSION_REQUIRES_COACH_REVIEW`.
- Auditoria detalhada e tabela por protocolo em `docs/ESSENTIAL_PROTOCOL_MATRIX.md`.
- Todos os 13 protocolos continuam `REVIEW_REQUIRED`, `schedule=null`; n�o inferir intervalo m�nimo nem ativar distribui��o autom�tica.

## Decisao do treinador � distin��o de sobreposi��o prim�ria e secund�ria (27/11/2026)

O treinador aprovou separar a an�lise de sobreposi��o muscular conforme o papel do grupo em cada sess�o adjacente:

- **Prim�ria:** se o grupo compartilhado estiver classificado como prim�rio em pelo menos uma das duas sess�es, registrar em `overlappingGroups` e exigir revis�o espec�fica de recupera��o (`PRIMARY_SESSION_OVERLAP_REQUIRES_RECOVERY_REVIEW`). Isso n�o define intervalo m�nimo nem libera agenda.
- **Secund�ria:** somente quando o grupo compartilhado estiver classificado como secund�rio nas duas sess�es, registrar em `secondaryOverlapGroups` e exigir revis�o da dose/exerc�cios (`SECONDARY_SESSION_OVERLAP_REQUIRES_DOSE_REVIEW`). N�o impor descanso automaticamente nem tratar como est�mulo prim�rio equivalente.
- **Sess�o ampla Fullbody:** quando o marcador `FULL_BODY` estiver presente em uma transi��o, encaminhar para revis�o pr�pria (`FULL_BODY_SESSION_REQUIRES_COACH_REVIEW`), sem misturar esse marcador com grupos musculares isolados.

A regra avalia tamb�m a transi��o final->inicial do ciclo. Todas as decis�es permanecem `REVIEW_REQUIRED`, com `schedule=null`, at� aprova��o de crit�rios de recupera��o por protocolo. Nenhuma frequ�ncia/intervalo foi inferida.

Implementa��o em `src/modules/catalog/domain/weekly-distribution.policy.ts`; testes cobrem CORE secund�rio, grupos prim�rios, coexist�ncia de grupos prim�rios/secund�rios e sess�o Fullbody funcional. Teste direcionado: 18/18 aprovado. Lint/build em valida��o separada nesta revis�o.

## Auditoria de dose por sessão — 27/11/2026

- Criado `docs/PROTOCOL_RECOVERY_DOSE_AUDIT.md` cruzando inventário MFIT, taxonomia aprovada e mapas de sessão para HPA-002, HPA-003, HPA-008 e HPA-009.
- HPA-002: trapézio B→C (6 séries indiretas em B, 3 diretas em C); CORE explícito 3 séries em B/C/D; prancha da sessão A descrita como “3 repetições; 40 s”, não convertida em séries.
- HPA-003: trapézio C→D (9 indiretas em C, 3 diretas em D); tríceps D→E (3 indiretas em D, 6 diretas em E); CORE explícito 3 séries em B/C/D/E; isometria A não contabilizável.
- HPA-008: C→D com quadríceps, glúteos e ombros; D→A com ombros. Doses documentadas no relatório por exercício. CORE explícito 3 séries em B/C/D; isometria A não contabilizável.
- HPA-009: CORE direto A=10, C=12, D=12, E=12 séries; indireto A=18 e E=12. C→D compartilha CORE primário; D→E e E→A exigem revisão da sessão funcional `FULL_BODY`.
- HPA-009 / sessão E continua com cálculo completo bloqueado porque `Levantamento Terra` tem 5×6–8, mas grupos vazios na taxonomia aprovada; não inferir variante ou músculos. `FUNCTIONAL` e `CARDIO` permanecem fora do volume resistido.
- Nenhum intervalo mínimo, recuperação, séries efetivas ou dose ótima foi inferido. HPA-002/003/008/009 continuam `REVIEW_REQUIRED`, `schedule=null`.
- Próxima etapa: estender a auditoria da dose CORE aos demais protocolos não-Fullbody. Nenhuma alteração de banco, publicação, ativação, checkout, migration, deploy, restart, envio externo ou operação Git.

## Extensão da auditoria CORE — 27/11/2026

- A auditoria documental foi estendida aos demais protocolos não-Fullbody em `docs/PROTOCOL_RECOVERY_DOSE_AUDIT.md`, com contagem CORE direta/indireta por sessão.
- EMG-001: A=6 diretas, B=6, C=3 diretas + 6 indiretas; prancha A/B sem séries explícitas; panturrilha C ilegível bloqueia cálculo completo.
- EMG-002: Anteriores sem CORE contável por prancha ambígua; Posteriores=3 diretas + 3 indiretas.
- HPA-001: A com prancha ambígua; B=3 diretas + 3 indiretas; C=3 diretas.
- HPA-004: Anteriores com prancha ambígua; Posteriores=3 diretas + 3 indiretas.
- HPA-006: Superiores com prancha ambígua; Inferiores=3 diretas + 3 indiretas.
- HPA-007: A=8 diretas, B=4 diretas, C=4 diretas + 16 indiretas; pranchas A/C não contabilizáveis como séries.
- HPA-010: Anteriores=4 indiretas e CORE direto ambíguo; Posteriores=8 diretas + 4 indiretas.
- HPA-012: Superiores com prancha ambígua; Inferiores=4 diretas + 8 indiretas, com panturrilha ilegível bloqueando cálculo completo.
- CAS-001: A–E sem séries CORE contáveis; os exercícios estão registrados como repetições + duração, sem número explícito de séries.
- Contagem é descritiva, não mede séries efetivas nem recuperação. Nenhum intervalo foi inferido; todos os protocolos não-Fullbody continuam bloqueados para agenda automática.

## Reconciliação completa do inventário e auditoria das 45 sessões (26/11/2026)

- Inventário JSON reconciliado com a taxonomia: 16 protocolos, 45 sessões, 455 ocorrências, 122 nomes distintos; todos os 122 nomes resolvem para classificação `COACH_APPROVED`.
- `data/mfit-source/exercise-inventory.json`: extractionStatus atualizado para `SOURCE_REVIEWED_COACH_APPROVED`; 455 ocorrências sincronizadas para `classificationStatus=COACH_APPROVED`; resumo agora informa 122 nomes distintos/aprovados. Isso não corrige lacunas da prescrição nem grupos vazios dos dois exercícios ambíguos.
- `docs/PROTOCOL_RECOVERY_DOSE_AUDIT.md`: seção de reconciliação programática das 45 sessões, CORE direto/indireto e bloqueios por exercício. Retificações: HPA-002 D=3 diretas+3 indiretas; HPA-003 B=3+3; HPA-008 D=3+12. HPA-009 E=12+12, com levantamento terra sem grupos. Fullbody EMG-003, HPA-005, HPA-011 e HPA-009 E incluídos.
- `exercise-muscle-taxonomy.spec.ts`: novo teste de integridade para 455 ocorrências, 122 nomes e correspondência integral com a taxonomia aprovada.
- Nenhuma série foi inferida a partir de “repetições + duração”; nenhum lado/perna foi duplicado; os 10 segundos de exercícios combinados não alteram contagem. As contagens CORE da auditoria são parciais quando há pendência e não são dose efetiva/recuperação.
- HPA-002/003/008/009 continuam `REVIEW_REQUIRED`; todos os protocolos divididos permanecem sem agenda automática. Não inventar intervalos de recuperação. Fullbody mantém somente as restrições previamente aprovadas.
- Nenhuma escrita DB, publicação, ativação, checkout, migration, deploy, restart, envio externo ou operação Git.
27/11/2026: confirma��o de que N repeti��es; T segundos representa N s�ries de T segundos. Invent�rio registra interpreta��o estruturada, preservando a origem. Totais CORE anteriores afetados precisam de rec�lculo; protocolos permanecem REVIEW_REQUIRED e sem agenda autom�tica.

## WhatsApp AI - deterministic health-review handoff (2026-11-27)

- `src/modules/whatsapp-access/application/whatsapp-ai.service.ts` now persists `qualificationStage=REVIEW_REQUIRED`, `status=HUMAN_PENDING`, and `automationEnabled=false` when commercial qualification detects `HEALTH_REVIEW_REQUIRED`.
- Processing returns before prompt construction or provider invocation. No automated reply is generated or queued, including when the initial message classifier labeled the inbound message `GENERAL`.
- New leads remain `NEW`; existing lead statuses are not downgraded.
- Regression coverage in `whatsapp-ai.service.spec.ts` verifies the handoff and absence of provider/outbox calls.
- Validation: 63 suites passed, 4 skipped; 562 tests passed, 16 skipped. Global ESLint, targeted Prettier check, and production build passed.
- No direct database writes, migrations, deployment, restart, outbound message, commercial activation, or Git operation.
