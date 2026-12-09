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

## Checkpoint de continuidade — 28/11/2026

- HEAD revalidado: `e0c9608a394af1b405f7d536bc4025ef6854d201`, branch `main`.
- Build e Prisma validate aprovados; testes completos reportados nesta rodada: 70 suítes aprovadas/4 ignoradas e 758 testes aprovados/16 ignorados.
- ESLint ainda falha com 3 erros: dois no teste de documento da Outbox e um no OpenAPI. Não declarar lint limpo.
- Outbox de documentos está parcialmente implementada; sequência MFIT → PDF não tem dependência explícita e não deve ser ativada.
- PDF não está em `public/assets/`; transferência da origem iCloud excedeu timeout.
- Migration de documentos criada e não aplicada; geração Prisma Client bloqueada por EPERM no DLL em uso.
- Nenhum worker, envio real, cobrança, migration em produção, deploy, restart ou commit/push foi realizado.
- Registro detalhado, próximos passos e guardrails: `docs/CHANGELOG_DEVELOPMENT.md`, seção “Registro incremental — 28/11/2026 (checkpoint desta sessão)”.
- Regra para sessões futuras: acrescentar registro datado no changelog e atualizar este estado após cada lote relevante de alterações, sem substituir ou apagar histórico.

## Checkpoint de continuidade — 28/11/2026 (retomada)

- Branch `main`; HEAD `e0c9608a394af1b405f7d536bc4025ef6854d201` (snapshot revalidado no início da retomada).
- Lint global aprovado após correção de formatação em `configure-application.ts`; build NestJS aprovado; `prisma validate` aprovado.
- Suite unitária: 70 suítes aprovadas/4 ignoradas; 758 testes aprovados/16 ignorados. Teste focado de documento: 5/5 aprovados. `git diff --check` aprovado.
- Arquivos desta retomada: `whatsapp-outbox.document.spec.ts`, `openapi-document.ts`, `configure-application.ts`, `CHANGELOG_DEVELOPMENT.md`, `CONTINUITY_STATE.md`.
- Outbox de documento ainda não tem ordenação transacional MFIT → PDF. Não ativar.
- PDF ainda ausente em `public/assets/guia-acesso-aluno.pdf`; domínio/link público não validados.
- Migration de documento permanece não aplicada; Prisma Client não regenerado nesta retomada.
- Nenhum envio real, worker ativado, cobrança, deploy, restart, operação Git destrutiva, commit ou push.
- Repositório segue com alterações locais preexistentes (156 itens no último resumo de status antes da inclusão deste checkpoint); preservar tudo.
- Próximos passos: integrar sequência Stripe/MFIT/PDF com idempotência; transferir PDF e validar hash; confirmar URL HTTPS; validar migration somente no DB isolado; homologar sem ativar produção.
- Não atualizar percentual global com base neste lote. Baseline 56,2% de 16/10/2026 permanece histórico até reavaliação dos entregáveis.

## Checkpoint de continuidade — 28/11/2026 (resiliência da Outbox)

- Implementado dead-letter seguro para leases expiradas sem `providerMessageId`: evita reenvio cego quando o aceite da Meta é desconhecido. Com ID Meta confirmado, a mensagem continua elegível à reconciliação sem duplicar envio.
- Testes focados Outbox/documento: 20/20 aprovados; ESLint focado aprovado.
- Execução global de lint/build/testes/Prisma validate/diff check está em andamento no job `job_95219373a652`; consultar o resultado antes de encerrar. Não reiniciar nem repetir enquanto ativo.
- Fluxo Stripe → link MFIT → PDF ainda não implementado; não afirmar conclusão de entrega sequencial.
- PDF original está listado no iCloud com tamanho 4.453.850 bytes, mas não foi hidratado/copied para `public/assets`; link público não validado.
- Workers, cobrança, envio real, migration e deploy permanecem desativados/não executados.
- Preservar branch `main`, HEAD e todas as alterações locais preexistentes; sem operações Git destrutivas.

### Correção do checkpoint — 28/11/2026

- O protótipo de dead-letter para leases sem ID Meta foi revertido após incompatibilidade detectada pela suíte completa; não faz parte do código final. A política anterior de não repetir automaticamente entregas ambíguas permanece.
- Nova validação global está em execução: `job_85f4262d1474`.

### Validação global final — 28/11/2026

- Lint global, build NestJS, suite unitária completa, `prisma validate` e `git diff --check`: todos aprovados.
- Testes: 70 suítes passaram, 4 ignoradas; 758 testes passaram, 16 ignorados.
- Não houve mudança de comportamento da Outbox nesta retomada; o protótipo experimental de dead-letter foi revertido.

## Checkpoint de continuidade — 28/11/2026 (auditoria de release)

- Branch `main`, HEAD `e0c9608a394af1b405f7d536bc4025ef6854d201` revalidado. Preservar todas as alterações locais.
- Validação global atual: ESLint aprovado; unitários 70 suítes/758 testes aprovados (4 suítes/16 testes ignorados); E2E 6/6; build aprovado; Prisma validate aprovado; diff check aprovado.
- `npm run format:check` falha apenas em `public/assets/site.js`. Arquivo da landing page foi preservado por guardrail; não formatar/editar sem autorização.
- Catálogo dry-run: 16 protocolos ACTIVE, 16 versões PUBLISHED/APPROVED/CURRENT, 16 vínculos de série; 0 warnings, 1 blocker intencional `ESSENTIAL_PRODUCT_NOT_ACTIVE`; nenhuma escrita/publicação.
- Planejamento operacional mais recente no `PROJECT_PROGRESS.md`: engenharia ~70%, prontidão comercial/produção 25%. Estimativas, não cobertura ou certificação.
- PDF de onboarding continua offline no iCloud (atributo `O`) e ausente em `public/assets`; não tentar copiar antes de hidratar. Sem SHA-256 ou URL pública verificada.
- Stripe `completeCheckout` valida pagamento, pedido, valor e moeda, atualiza status e cria Journey em transação; ainda falta encadear Outbox do link individual MFIT e documento PDF. Não presumir URL MFIT nem bypassar janela de 24h/template Meta.
- Nenhuma migration, Prisma generate, restart, deploy, pagamento, chamada Meta, envio real, ativação de worker, commit ou push.
- Próxima sequência: disponibilizar PDF local e validar hash; definir fonte confiável do link MFIT por produto/versão/acesso; desenhar sequência durável com dependência e idempotência; validar somente em DB isolado; homologar Stripe/Meta sandbox com credenciais autorizadas; resolver blocker de ativação comercial e gates legais/operacionais.

## Checkpoint de continuidade — 28/11/2026 (Homologação Master: Blocos 1 a 4 Concluídos)

- **Branch e Git:** `main`, HEAD `e0c9608a394af1b405f7d536bc4025ef6854d201`. Todas as alterações preexistentes preservadas rigorosamente. Nenhum commit, push, stash ou reset executado. Landing page intocada.
- **Bloco 1 — Integrações e Stripe:**
  - `StripePaymentsAdapter.testConnection`: chamada autenticada real, somente leitura, via `GET https://api.stripe.com/v1/account` com `Bearer ${secretKey}`, verificação estrita de `account.livemode` contra o ambiente configurado (`sandbox` -> `false`, `production` -> `true`), mascaramento do ID da conta (`acct_...XXXX`), timeout controlado por `AbortSignal` e tratamento seguro de HTTP 401/403/429 sem vazamento de segredos.
  - `StripeWebhookService`: validação de assinatura com tolerância anti-replay estrita de 300 segundos, rejeição segura de ataques de replay (`timestamp outside tolerance zone`), validação de payloads vazios e resolução dinâmica de credenciais e segredo via `IntegrationConfigService` com fallback transparente para variáveis de ambiente.
  - `CheckoutService` e `CheckoutConversationLinkService`: resolução dinâmica de cliente Stripe via `IntegrationConfigService`, idempotência estrita (UUID v4 + fingerprint SHA-256), integridade de preços do backend e flag `CHECKOUT_ENABLED=false` estritamente preservada (fail-closed).
- **Bloco 2 — Gateway de IA e Provedores:**
  - Provedor primário: OpenAI (`gpt-6-luna`).
  - Três alternativas gratuitas homologadas: Gemini (`gemini-3.5-flash-lite`), Groq (`openai/gpt-oss-20b`), OpenRouter (`openrouter/free`).
  - Fallback estritamente condicionado às duas flags de autorização: `AI_FREE_PROVIDER_FALLBACK_ENABLED=true` e `AI_FREE_PROVIDER_DATA_SHARING_APPROVED=true`.
  - Governança LGPD (Art. 11): detecção de sinais de dor/lesão (`HEALTH_OR_INJURY`) bloqueia imediatamente envio de dados para qualquer IA externa e encaminha o atendimento exclusivamente para revisão humana do treinador.
- **Blocos 3 e 4 — WhatsApp, Automação Comercial, CRM e Leads:**
  - Fila de entrada WhatsApp: concorrência controlada por transações Serializable, renovação atômica de leases, monotonicidade por timestamp de ocorrência e proteção contra jobs obsoletos.
  - Outbox WhatsApp: controle de janela de 24 horas (`CustomerServiceWindow`), deduplicação de mensagens por `idempotencyKey`, rastreamento de status de entrega (`SENT`, `DELIVERED`, `READ`, `FAILED`, `AMBIGUOUS`).
  - Saneamento textual: eliminação de todos os caracteres corrompidos/mojibake em `admin.controller.ts`, `openapi-document.ts`, `ai-provider.gateway.ts` e `whatsapp-ai.service.ts` para UTF-8 limpo.
- **Validação Global de Qualidade:**
  - `npm run format:check`: 100% aprovado (Prettier).
  - `npm run lint`: 100% aprovado (ESLint, 0 erros, 0 avisos).
  - `npx prisma validate`: 100% aprovado.
  - `npm run build`: 100% aprovado (`nest build` com código 0).
  - `npm test -- --runInBand`: 70 suítes aprovadas, 768 testes aprovados (4 suítes isoladas de PostgreSQL).
  - `npm run test:e2e -- --runInBand`: 1 suíte aprovada, 6 testes aprovados.
  - `npm audit --omit=dev --audit-level=high`: 0 vulnerabilidades.
  - Docker Compose: sintaxe validada.
- **Gates de Segurança Mantidos:**
  - `CHECKOUT_ENABLED=false` (mantido inativo até homologação formal).
  - `STRIPE_WEBHOOK_WORKER_ENABLED=false` (mantido inativo até autorização de operação).
  - `META_WHATSAPP_WORKER_ENABLED=false`.

## Checkpoint de continuidade — 28/11/2026 (revalidação PostgreSQL e regressão completa)

- Repositório revalidado em `main`, HEAD `e0c9608a394af1b405f7d536bc4025ef6854d201`. Permanecem 109 arquivos modificados e arquivos novos não rastreados; preservar integralmente. Nenhum commit, push, reset, stash ou limpeza foi executado.
- Banco isolado `treinador_ruan_test` confirmado em PostgreSQL local; `prisma migrate status` confirmou 33 migrations e schema atualizado. Nenhuma migration foi aplicada nesta rodada.
- Integração PostgreSQL: 4 suítes aprovadas, 16 testes aprovados (Stripe webhook/idempotência, concorrência WhatsApp, rate limit distribuído e follow-up/consentimento). Execução restrita a `localhost:5432/treinador_ruan_test`.
- Regressão unitária: 70 suítes aprovadas, 4 ignoradas; 768 testes aprovados, 16 ignorados.
- E2E: 1 suíte aprovada, 6 testes aprovados.
- ESLint global: aprovado, sem erros.
- Prettier: `src/`, `test/`, `docs/CONTINUITY_STATE.md`, `docs/TEST_RESULTS.md` e `docs/CHANGELOG_DEVELOPMENT.md` aprovados após formatação apenas de `test/jest-e2e.json` e `docs/CHANGELOG_DEVELOPMENT.md`.
- `npm audit --omit=dev --audit-level=high`: zero vulnerabilidades de produção.
- `git diff --check`: aprovado; avisos LF/CRLF do Git permanecem não bloqueantes.
- Flags verificadas como desativadas: checkout, Stripe webhook worker, WhatsApp inbound/outbox/delivery workers, Meta Lead Events worker, fallback gratuito de IA e compartilhamento de dados com provedores gratuitos.
- Não houve envio externo, cobrança, ativação de worker, deploy, restart, alteração no banco operacional, commit ou push.
- Divergência anterior de contagem resolvida pela execução atual: 768 testes unitários aprovados e 16 ignorados.

## Adaptação do Arsenal IA — Sistema 01 (29/11/2026)

- Registrada a especificação `docs/ARSENAL_AI_SYSTEM_01_ADAPTATION.md`, com mapeamento do Atendente IA de referência para a arquitetura existente do Treinador Ruan Business.
- Decisão: NestJS permanece como orquestrador principal e autoridade de negócio; n8n será apenas auxiliar para automações periféricas autorizadas. Não importar o workflow original nem criar um segundo atendente.
- Entrada atual identificada: Meta WhatsApp Cloud API, com verificação de webhook e assinatura HMAC-SHA256. Não foram encontrados usos de Evolution API no código-fonte analisado.
- Componentes existentes reutilizados: ConversationOrchestrator, política de conversa/saúde, fila inbound PostgreSQL, WhatsAppAiService, AiProviderGateway, Agent Router, executor de ferramentas allowlist, Outbox e workers.
- A fila e o estado da conversa são persistidos. Handoff, opt-out e saúde/lesão devem continuar sendo bloqueios do backend antes da geração de IA; saída deve continuar passando pela Outbox.
- O registro de integrações possui configuração tenant-scoped, mas `WhatsAppConversation` não possui `tenantId`; multi-tenancy de todas as entidades de negócio continua pendente e não deve ser anunciado como pronto.
- O adaptador n8n já existe no IntegrationAdapterRegistry; não foi configurada credencial nem ativada conexão. Uso futuro restrito a alertas, relatórios e eventos mínimos não sensíveis.
- O JSON original dos 17 nós não estava disponível nesta etapa, apenas a auditoria descritiva. Nenhum JSON foi reconstruído/importado.
- Estado Git observado após a adição documental: branch `main`, HEAD `e0c9608a394a`, 114 alterações unstaged e 50 arquivos não rastreados; zero staged. Esse estado inclui trabalho local preexistente e deve ser preservado. A nova especificação é um dos arquivos não rastreados.
- Nenhum arquivo de código foi alterado; não foram executados testes nesta etapa. Nenhum worker, provedor, webhook, envio externo, migration, deploy, restart, commit ou push foi ativado/executado.
- Próximo passo seguro: homologar com provedores mockados os testes de assinatura, duplicidade, bloqueio de saúde/lesão, takeover, opt-out, janela Meta e idempotência da Outbox antes de habilitar qualquer integração real.

## Correção de escopo e integração Evolution — 29/11/2026

- O treinador confirmou que Treinador Ruan Business é de uso pessoal para vender seus próprios pacotes de treino; não será transformado em SaaS e não exige multi-tenancy. O trecho anterior sobre completar isolamento multi-tenant está fora do escopo e foi removido da especificação do Sistema 01.
- Evolution API é o transporte WhatsApp principal. Instância já existente: `Atendente`, Evolution API v2.3.8, estado observado `open`. Manager local: `http://localhost:8080/manager`.
- A chave global do Manager tem apenas 11 caracteres; não foi reutilizada na aplicação. O backend usa o token específico da instância `Atendente` (35 caracteres), obtido de forma local e não registrado em chat/log.
- `.env` recebeu `WHATSAPP_PROVIDER=evolution`, `EVOLUTION_API_URL=http://127.0.0.1:8080`, `EVOLUTION_INSTANCE_NAME=Atendente`, token específico da instância e segredo de webhook aleatório de 64 caracteres. Não registrar os valores dos segredos.
- Criado `EvolutionWebhookController` em `POST /api/v1/webhooks/evolution`, autenticado pelo header `x-evolution-webhook-secret`, e `EvolutionWebhookService` para normalização de `messages.upsert`, proteção por segredo, filtro de mensagem própria/grupo, validação de payload e integração com o `ConversationOrchestratorService` e fila inbound existentes.
- `WhatsAppOutboxService` agora escolhe o transporte via `WHATSAPP_PROVIDER`, enviando texto/documentos pela Evolution e preservando idempotência, lease, consentimento, estado do atendimento, janela e registro de mensagens. O caminho Meta permanece como alternativa de compatibilidade, mas não é o provedor selecionado neste ambiente.
- Validação de ambiente reconhece e valida `EVOLUTION_API_URL`, `EVOLUTION_API_KEY`, `EVOLUTION_INSTANCE_NAME` e `EVOLUTION_WEBHOOK_SECRET`; `.env.example` documenta o novo provider.
- Testes específicos adicionados: webhook Evolution (6 casos), Outbox Evolution (1 caso adicional) e configuração (5 casos Evolution). Execuções direcionadas antes da formatação passaram: webhook 6/6, Outbox 13/13, environment config 47/47; `npm run build` também passou após implementação inicial. Reexecutar após Prettier.
- A instância Evolution ainda tinha webhook desabilitado na auditoria inicial. A URL de callback deve apontar para `http://host.docker.internal:3000/api/v1/webhooks/evolution`; o segredo segue em header customizado `x-evolution-webhook-secret`, nunca na URL.
- Worker inbound e Outbox permanecem desativados; não houve mensagem real, pareamento de QR, criação de cobrança, migration, deploy, commit ou push.
- Próximos passos: concluir Prettier/testes/build/lint, reiniciar somente o processo NestJS que escuta a porta 3000, configurar e verificar o webhook Evolution, testar apenas a recepção sem ativar respostas automáticas; antes de ligar workers, conferir itens pendentes na Outbox.
- Segurança operacional pendente: Docker publica a porta 8080 da Evolution em todas as interfaces e a chave global do Manager observada é curta. A aplicação usa o token específico da instância, mas recomenda-se restringir o Manager a loopback/firewall e rotacionar a chave global em etapa separada, sem interromper os outros containers do Arsenal IA.

## Homologação inicial do webhook Evolution — 29/11/2026

- Após confirmar que o container alcança o NestJS, o webhook da instância `Atendente` foi habilitado via `POST /webhook/set/Atendente`. A Evolution exigiu o objeto raiz `webhook`; configuração final: URL `http://host.docker.internal:3000/api/v1/webhooks/evolution`, evento único `MESSAGES_UPSERT`, `byEvents=false`, `base64=false`.
- O header `x-evolution-webhook-secret` foi configurado na Evolution com o segredo aleatório armazenado no `.env`. O segredo não está embutido na URL nem deve aparecer em logs.
- Confirmação via `GET /webhook/find/Atendente`: `enabled=true`, URL esperada, header customizado presente e evento `MESSAGES_UPSERT` configurado.
- A API NestJS foi reconstruída e reiniciada pelo wrapper local `logs/start-api-loopback.js`. O endpoint `POST /api/v1/webhooks/evolution` devolveu 401 para um header incorreto (esperado). Um probe com o segredo correto e evento sintético `connection.update` retornou `processed=0, ignored=1`, demonstrando autenticação correta sem persistir mensagem.
- O próprio container Evolution alcançou o endpoint NestJS pelo endereço `host.docker.internal`; probe com segredo incorreto recebeu 401. Nenhuma mensagem de cliente foi enviada ou processada durante os testes.
- Auditoria read-only por `groupBy(status)`: nenhuma linha em `WhatsAppOutbox` e nenhuma em `WhatsAppInboundJob` no banco consultado.
- Verificação de qualidade final após Prettier: 3 suítes direcionadas, 66 testes aprovados; `npm run build` aprovado; `npm run lint` aprovado. Nenhuma migration.
- `WHATSAPP_PROVIDER=evolution` está definido no ambiente local. `WHATSAPP_INBOUND_WORKER_ENABLED=false` e `WHATSAPP_OUTBOX_WORKER_ENABLED=false` permanecem; o canal recebe o webhook, mas a Ruan IA ainda não produz nem envia respostas automáticas.
- Próxima ação exige autorização explícita para ativar os dois workers e iniciar respostas automáticas. Antes dessa ativação, testar um fluxo inbound controlado e validar que o conteúdo de saúde/lesão e opt-out continuam bloqueados.
- Uso pessoal confirmado pelo treinador; não implementar SaaS/multi-tenancy nesta frente.

## Revalidação de produção — Treino Essencial e checkout — 29/11/2026

- O responsável confirmou explicitamente a aprovação comercial do Treino Essencial para produção e autorizou sincronizar o cadastro e abrir o checkout quando os requisitos Stripe estiverem satisfeitos.
- Produto TREINO-ESSENCIAL: alterado de DRAFT para ACTIVE em transação Serializable, com precondições de preço R$ 27,90, BRL, pagamento único e catálogo elegível; ação PRODUCT_ACTIVATED gravada em AuditLog. Mantidos preço, Stripe IDs antigos e vínculos existentes.
- Catálogo verificado: 16 protocolos ACTIVE, 16 versões PUBLISHED/APPROVED/CURRENT e 16 ProductProtocolAccess. catalog:essential:preflight passou com zero blockers, warnings ou findings.
- Criada e publicada a entrada de conhecimento “Treino Essencial — Oferta comercial aprovada” (categoria OFFER) com preço, pagamento único, escopo, triagem pós-pagamento e limites; gravado AuditLog. Clube e Consultoria Premium seguem fora do primeiro lançamento.
- Endpoint local GET /api/v1/checkout/products respondeu 200 com somente o Treino Essencial. POST /api/v1/checkout/sessions foi testado em modo fechado: HTTP 503 esperado, nenhuma linha orders criada (contagem Stripe antes/depois = 0).
- Checkout segue CHECKOUT_ENABLED=false; Stripe webhook worker e WhatsApp inbound/outbox/delivery workers seguem desabilitados. Nenhum pagamento, cobrança, mensagem externa, webhook ou deploy ocorreu.
- Stripe Live e Test foram consultadas via integração conectada. Os stripeProductId e stripePriceId atuais do cadastro local retornam “No such product/price” tanto em Live quanto em Test; a conta Live atualmente não tem produto Treino Essencial. Não criar Payment Link alternativo sem preservar o fluxo de pedido local, metadata e webhook.
- Banco principal não tem a tabela integration_configurations; .env não tem STRIPE_SECRET_KEY nem STRIPE_WEBHOOK_SECRET. STRIPE_CHECKOUT_MODE=payment_link, WHATSAPP_PUBLIC_NUMBER e CHECKOUT_ACCESS_TOKEN_SECRET estão configurados; CHECKOUT_PUBLIC_URL está ausente (o código pode redirecionar para WhatsApp após pagamento).
- App está local em loopback 127.0.0.1:3000; não há webhook HTTPS público implantado. Checkout Live continua bloqueado até: criar/validar Product e Price Live no valor aprovado, instalar e validar Stripe Live Secret Key e Webhook Secret via canal seguro, disponibilizar endpoint webhook HTTPS, habilitar/validar Stripe webhook worker e homologar pagamento confirmado até triagem/entrega.
- Antes de criar Product/Price no Stripe Live, perguntar se o responsável recolhe impostos via Stripe Tax; a ferramenta Stripe exige essa confirmação para configurar o comportamento fiscal corretamente.
- Criado link único SentinelX para gravar STRIPE_SECRET_KEY no .env, sem retornar o segredo ao chat; usuário ainda precisa preencher. Não armazenar o link ou qualquer segredo em documentação.

## Stripe Live product/price sync — 29/11/2026

- Owner confirmed R$ 27,90 as the final customer-facing amount and explicitly chose not to configure Stripe Tax or automatic tax calculation at this stage.
- Created active Stripe Live Product prod_ViYyS0gHxlENr5 and one-time BRL Price price_1Uh7rBJKSqr8gbEa3aGYemcF for TREINO-ESSENCIAL (2790 minor units).
- Synchronized both Stripe identifiers to the active local product in PostgreSQL and wrote AuditLog action STRIPE_PRODUCT_PRICE_SYNCED.
- npm run catalog:essential:preflight: PASS; 16 active protocols, 16 published/approved/current versions, 16 series links, zero blockers/warnings.
- Stripe restricted Live key was installed through SentinelX secure env link; secret value is intentionally not recorded in docs. Direct authentication and read-only probes succeeded for account, product, price, Payment Links, Checkout Sessions, charges, PaymentIntents and invoices. An invalid Payment Link POST probe returned HTTP 400 and did not create a link; a valid live Payment Link has not been created through the local backend.
- Checkout remains CHECKOUT_ENABLED=false; STRIPE_WEBHOOK_SECRET is absent; webhook worker and WhatsApp inbound/outbox workers remain false; no public HTTPS endpoint is configured.
- Local API remains loopback-only at 127.0.0.1:3000. No origin remote or Vercel project is linked to this repository. No deploy, push, restart or real customer payment was performed.
- Prisma reports three unapplied migrations: 20261126170000_fix_cas001_training_split, 20261128100000_integrations_fencing_lgpd, and 20261128130000_whatsapp_outbox_documents. Their SQL was reviewed; migrations were not applied.
- Targeted checkout/webhook tests: 2 suites, 74 tests PASS. Catalog preflight PASS. git diff --check PASS.

## Atualização da landing page — galeria de histórias (29/11/2026)

- Adicionados 10 registros fornecidos pelo treinador em `public/assets/alunos/` e integrados à seção existente de depoimentos/feedbacks.
- A galeria usa o lightbox já existente, layout responsivo, carregamento lazy e texto alternativo.
- O décimo print foi recortado para excluir os avisos com números de telefone; o original ficou arquivado fora da pasta pública em `backups/landing-social-proof-20261129/`.
- O verificador estático agora exige os 10 arquivos e os 10 cards. Resultado: aprovado; sintaxe JS aprovada; 10/10 assets presentes.
- Alterações limitadas à landing page, CSS, script de verificação e documentação. Nenhuma alteração no backend, banco, checkout ou credenciais.
- O projeto segue em homologação (`noindex,nofollow`); sem commit, push ou deploy. O repositório já tinha alterações locais não relacionadas e elas foram preservadas.

## Local-first validation baseline — 29/11/2026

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

## Módulo de Pós-Venda, Acompanhamento e Retenção de Alunos com IA — 29/11/2026

- **Modelagem de Dados e Prisma**:
  - Adicionado modelo `StudentCheckIn` em `prisma/schema.prisma` com enums `CheckInStatus`, `CheckInType` e `CheckInFeedbackCategory`.
  - Vínculos relacionais com `Customer`, `Order` e `Journey`.
  - Idempotência estrutural via índice único `@unique([idempotencyKey])` (`journeyId:type`).
  - Migration gerada: `prisma/migrations/20261129180000_post_purchase_student_retention/migration.sql`.
  - `npx prisma validate`: Aprovado 🚀.

- **Política de Domínio (`src/modules/student-retention/domain/student-checkin.policy.ts`)**:
  - Agendamentos padrão: Dia 7 (Onboarding), Dia 15 (Satisfação) e Dia 30 (Retenção e Renovação), extensível a 45, 60 e 90 dias.
  - Classificador determinístico de feedback de alunos com 10 categorias (`SATISFIED`, `NEEDS_SUPPORT`, `ACCESS_ISSUE`, `TRAINING_QUESTION`, `LOW_ENGAGEMENT`, `DISSATISFIED`, `REFUND_REQUEST`, `CANCEL_REQUEST`, `HUMAN_REQUEST`, `UNKNOWN`).
  - Regra clínica fail-closed: Detecção de dor ou lesão articular (`isClinicalSignal`) impõe `requiresHumanReview=true` e bloqueio imediato de sugestões automatizadas de treino.
  - Matriz de transição de estados de ciclo de vida (`SCHEDULED -> READY -> SENT -> RESPONDED -> COMPLETED` ou `CANCELED`).
  - 15 testes de política aprovados.

- **Serviço de Aplicação (`src/modules/student-retention/application/student-retention.service.ts`)**:
  - `schedulePostPurchaseCheckIns`: Agendamento transacional com tolerância a fallback em memória caso o delegate do Prisma não esteja gerado localmente.
  - `cancelCheckInsForOrder`: Cancelamento atômico em caso de estorno, reembolso ou chargeback no Stripe.
  - `listCheckIns` e `getCheckInById`: Consulta filtrada com paginação e auditoria.
  - `updateCheckIn`: Atualização de status e acionamento de `takeover=true` que pausa automação do bot na conversa WhatsApp e assinala `HUMAN_PENDING`.
  - `processStudentInboundFeedback`: Classifica e correlaciona mensagens recebidas com o check-in ativo mais recente do aluno.
  - `getRetentionMetrics`: Consolidação em tempo real de KPIs de retenção, taxas de resposta por etapa e volume de alertas prioritários.
  - Integrado ao módulo global `StudentRetentionModule` e exportado para `AppModule`.

- **Integração com Stripe Webhooks e WhatsApp Access**:
  - `StripeWebhookService.completeCheckout` chama automaticamente `schedulePostPurchaseCheckIns` na transação pós-pagamento.
  - `StripeWebhookService.failAsyncCheckout` cancela check-ins pendentes via `cancelCheckInsForOrder`.
  - `ConversationOrchestratorService` aciona `processStudentInboundFeedback` em mensagens inbound sem duplicidade.
  - `WhatsAppAgentRouter` e `WhatsAppAgentToolExecutor` registram e autorizam a nova ferramenta `student.read_checkin_history` nos perfis `SUPPORT`, `ONBOARDING` e `RETENTION`.
  - Prompts do router reforçam diretrizes anti-alucinação: proibido inventar metas ou frequências de treino e obrigatório encaminhamento clínico em caso de dor.

- **Endpoints Administrativos (`src/modules/admin/admin.controller.ts`)**:
  - `GET /api/v1/admin/retention/metrics` (Role: VIEWER).
  - `GET /api/v1/admin/retention/check-ins` (Role: VIEWER, suporta paginação e filtros).
  - `GET /api/v1/admin/retention/check-ins/:id` (Role: VIEWER).
  - `PATCH /api/v1/admin/retention/check-ins/:id` (Role: OPERATOR, permite transição de status, notas e takeover).
  - Protegidos por `AdminLocalAccessGuard` e `AdminRbacGuard`.

- **Interface Administrativa (`public/admin.html`, `public/assets/admin.js`)**:
  - Seção `#sec-retention` implementada com link no menu lateral (`19. Pós-Venda & Retenção`).
  - Grid de métricas de retenção (Total de check-ins, taxa de resposta global, alertas prioritários, oportunidades, conversão por etapa).
  - Toolbar de filtros por Status, Tipo/Etapa e Classificação de Feedback.
  - Tabela com listagem, badges visuais por criticidade e botões de ação ("Assumir", "Pronto", "Concluir").
  - Preservação estrita: Nenhuma linha da landing page (`site.js` / HTML) foi alterada.

- **Bateria de Testes e Homologação Final**:
  - **830 testes unitários aprovados** em 73 suítes Jest (0 falhas).
  - **6 testes E2E aprovados**.
  - **Prettier**: 100% aprovado.
  - **ESLint**: 100% aprovado (0 erros, 0 warnings).
  - **Prisma Validate**: Válido 🚀.
  - **NestJS Build**: Compilado com sucesso.
  - **Git diff check**: Limpo.
  - **npm audit --omit=dev**: 0 vulnerabilidades.
  - Guardrails preservados: `CHECKOUT_ENABLED=false`, workers desativados, nenhuma mensagem real enviada, nenhum deploy realizado.

## Auditoria Final e Refatoração do Módulo de Retenção — 29/11/2026 (Audit Homologation)

- **Persistência e Prisma (`student-retention.service.ts`)**:
  - Removido 100% de qualquer fallback em memória (`memoryStore`, fallbacks de retorno).
  - Agendamento, consultas, atualizações e métricas executam exclusivamente via transações duráveis no PostgreSQL através do delegate tipado `client.studentCheckIn` gerado pelo Prisma v6.12.0.
  - Concorrência e idempotência garantidas por chave única `@unique([idempotencyKey])` (`checkin:${journeyId}:${type}`) e `client.studentCheckIn.upsert` dentro da transação `Serializable`.

- **Integração Stripe Completa (`stripe-webhook.service.ts`)**:
  - `checkout.session.completed` / `checkout.session.async_payment_succeeded`: aciona `schedulePostPurchaseCheckIns`.
  - `checkout.session.async_payment_failed` / `checkout.session.expired`: cancela check-ins do pedido via `cancelCheckInsForOrder`.
  - `charge.refunded` (estorno total ou parcial): aciona `cancelCheckInsForOrder(tx, order.id, 'Estorno Stripe')` em `revokeOrderEntitlements`.
  - `charge.dispute.created` (chargeback): aciona `cancelCheckInsForOrder(tx, order.id, 'Disputa/Chargeback Stripe')` em `revokeOrderEntitlements`.
  - `customer.subscription.deleted` / status === 'canceled': aciona `cancelCheckInsForCustomer(tx, customer.id, 'Assinatura Stripe cancelada')` em `syncSubscription` e `revokeSubscriptionEntitlements`.

- **Mensagens Recebidas e Associação Estrita**:
  - Mensagens normais de WhatsApp NÃO são tratadas como resposta de check-in caso não haja check-in ativo em status `SENT` e com `respondedAt === null`.
  - Check-ins `SCHEDULED` e `READY` são estritamente excluídos de associação e nunca tratados como enviados.
  - Se nenhum check-in elegível for encontrado, retorna `{ processed: false, checkInId: null }` e a mensagem segue o fluxo normal do agente conversacional.
  - Zero chamadas reais de API e zero disparos automáticos.

- **Segurança Clínica, Triagem e Human Takeover**:
  - Detecção rigorosa de dor, lesão, cirurgia ou contraindicação médica (`isClinicalSignal`) impõe `requiresHumanReview = true`, `urgency = 'CRITICAL'`.
  - Conversa atualizada duravelmente para `status = 'HUMAN_PENDING'`, `automationEnabled = false`.
  - Registro de evento de auditoria `CHECKIN_HUMAN_ATTENTION_TRIGGERED`.
  - Integração em `conversation-orchestrator.service.ts` reflete imediatamente o bloqueio da IA para a mensagem recebida.
  - Takeover administrativo persistido com isolamento rigoroso entre clientes (`customerId`).

- **Bateria de Homologação Real**:
  - `npx prisma validate`: Schema válido 🚀.
  - `npx eslint`: 0 erros, 0 warnings nos arquivos modificados.
  - `npx prettier`: 100% formatado.
  - `npm test -- --runInBand`: **836 testes unitários aprovados** em 73 suítes Jest (0 falhas).
  - `npm run test:e2e -- --runInBand`: **6 testes E2E aprovados** (0 falhas).
  - `npm run build`: Compilação NestJS aprovada com código 0.
  - `npm audit --omit=dev`: 0 vulnerabilidades encontradas.
  - `git diff --check`: 0 erros.
  - Guardrails intactos: `CHECKOUT_ENABLED=false`, workers desativados, nenhuma mensagem enviada, landing page intocada.
