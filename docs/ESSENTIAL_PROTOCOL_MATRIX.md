# Matriz técnica de protocolos — Treino Essencial

**Revisão técnica:** 24/11/2026  
**Fontes primárias:** 16 PDFs MFIT fornecidos pelo treinador.  
**Regra:** o nível é uma avaliação técnica do conteúdo; a divisão identifica sessões diferentes; a frequência é independente e configurável.

## Classificação aplicada ao catálogo

| Código  | Objetivo                | Divisão            | Sessões | Nível técnico recomendado | Fundamentação resumida                                                                          |
| ------- | ----------------------- | ------------------ | ------: | ------------------------- | ----------------------------------------------------------------------------------------------- |
| EMG-001 | Emagrecimento           | ABC                |       3 | Iniciante                 | Máquinas, 3x15, exercícios básicos e cardio intercalado.                                        |
| EMG-002 | Emagrecimento           | Anterior/Posterior |       2 | Iniciante                 | Predomínio de máquinas, 3x15 e execução convencional.                                           |
| EMG-003 | Emagrecimento           | Fullbody           |       1 | Iniciante                 | Movimentos básicos, 3x15 e estrutura simples de corpo inteiro.                                  |
| HPA-001 | Hipertrofia             | ABC                |       3 | Iniciante                 | Exercícios convencionais, 3x15, intervalos regulares e sem intensificadores.                    |
| HPA-002 | Hipertrofia             | ABCD               |       4 | Iniciante                 | Exercícios tradicionais, volume moderado e sem métodos avançados consistentes.                  |
| HPA-003 | Hipertrofia             | ABCDE              |       5 | Intermediário             | Maior segmentação muscular e volume acumulado.                                                  |
| HPA-004 | Hipertrofia             | Anterior/Posterior |       2 | Iniciante                 | Exercícios básicos, séries convencionais e baixa complexidade técnica.                          |
| HPA-005 | Hipertrofia             | Fullbody           |       1 | Intermediário             | Sessão extensa, com muitos grupos musculares e volume total considerável.                       |
| HPA-006 | Hipertrofia             | Superior/Inferior  |       2 | Iniciante                 | Exercícios tradicionais, 3x15 e organização simples em duas sessões.                            |
| HPA-007 | Hipertrofia             | ABC                |       3 | Avançado                  | Bi-sets, intervalos curtos, séries de 4, rosca 21 e isometrias.                                 |
| HPA-008 | Hipertrofia             | ABCD               |       4 | Intermediário             | Volume elevado e exercícios unilaterais, sem intensificadores consistentes em todas as sessões. |
| HPA-009 | Hipertrofia             | ABCDE              |       5 | Avançado                  | Rest-pause, drop set, falha, cadências, sprints, saltos e potência.                             |
| HPA-010 | Hipertrofia             | Anterior/Posterior |       2 | Avançado                  | Bi-sets, isometrias, intervalos curtos e exigência de execução.                                 |
| HPA-011 | Hipertrofia             | Fullbody           |       1 | Intermediário             | Volume elevado, superséries e isometrias, com estrutura relativamente convencional.             |
| HPA-012 | Hipertrofia             | Superior/Inferior  |       2 | Avançado                  | Séries de 4, bi-sets, isometrias e maior exigência de recuperação.                              |
| CAS-001 | Condicionamento em casa | ABCDE              |       5 | Intermediário             | Circuitos cronometrados, exercícios com carga, burpees e condicionamento.                       |

### Divergências e decisões técnicas

- HPA-009 recebe classificação técnica Avançado, embora o PDF mostre rótulo intermediário em suas sessões. A combinação de métodos intensificadores, falha, HIIT e movimentos explosivos sustenta a classificação técnica proposta; manter revisão humana antes de liberar a seleção.
- HPA-008 é classificado como Intermediário pelo conteúdo, não pelo título.
- HPA-001 a HPA-006 usam a expressão “Adaptação” no PDF. O catálogo armazena nível técnico recomendado independente do perfil de prescrição ADAPTATION. Não apagar nem reinterpretar o perfil de prescrição original.
- HPA-003 e HPA-005 são classificados como intermediários pelo volume e segmentação, apesar do rótulo Adaptação.
- EMG-003: por decisão confirmada do treinador em 26/11/2026, Condicionamento Físico é o objetivo principal e Emagrecimento o secundário. Nome canônico: `Condicionamento Físico e Emagrecimento - Iniciante - Fullbody 1`. O título original do PDF continua preservado no inventário de fonte.
- A classificação é uma avaliação do material, não substitui avaliação individual. Carga real, proximidade da falha, histórico e recuperação não são documentados de forma suficiente nos PDFs.

## Divisão não é frequência semanal

A quantidade de sessões no catálogo representa quantos treinos distintos compõem o ciclo. Não determina quantos dias por semana a pessoa deve treinar.

Exemplo ABC:

| Frequência | Distribuição ilustrativa |
| ---------: | ------------------------ |
|     3 dias | A / B / C                |
|     4 dias | A / B / C / A            |
|     5 dias | A / B / C / A / B        |
|     6 dias | A / B / C / A / B / C    |

A sequência continua no ciclo seguinte. O mesmo princípio de rotação pode ser aplicado a ABCD e ABCDE. A repetição deve respeitar volume por grupo muscular, recuperação e tolerância; a tabela é apenas um exemplo de rotação, não uma prescrição automática.

Fullbody é um caso diferente: uma única sessão cadastrada não autoriza repeti-la automaticamente em todos os dias disponíveis. A frequência e a recuperação exigem regra específica e avaliação de adequação.

## Implementação

- O catálogo expõe technicalLevel e sessionCount derivados de uma matriz tipada por código de protocolo.
- trainingSplit permanece campo independente, já existente no catálogo.
- A triagem converte experiência em nível técnico e mantém disponibilidade semanal como dado separado.
- createWeeklySplitSchedule(sessionCount, trainingDays) gera rotação cíclica de sessões para uma quantidade exata de dias entre 2 e 6; não tenta adivinhar se FIVE_OR_MORE_DAYS significa cinco ou seis.
- O agendador não escolhe protocolos Fullbody automaticamente.
- A submissão da triagem permanece AWAITING_PROTOCOL, sem protocolo selecionado e sem concessão de acesso. O seletor ainda não foi liberado para clientes.
- Nenhum treino, link MFIT, status de publicação ou associação de produto foi alterado.

## Captura exata da frequência e proteção Fullbody — 24/11/2026

A triagem passa a receber `trainingDays` como inteiro obrigatório entre 2 e 6. O antigo bucket `FIVE_OR_MORE_DAYS` foi removido do contrato para não confundir cinco com seis dias. O número exato é persistido nas respostas normalizadas e no log de auditoria.

A captura da frequência não equivale à autorização para distribuir sessões. O catálogo exclui `FULL_BODY` da seleção automática enquanto a regra de recuperação não estiver homologada. Nenhuma repetição de sessão é prescrita automaticamente por esta mudança. A triagem continua em `AWAITING_PROTOCOL` e sem concessão de acesso.

## Motor de distribuição semanal (fail-closed)

O motor `evaluateWeeklyDistribution` valida consistência entre divisão, quantidade de sessões distintas e disponibilidade semanal, mas não gera uma agenda enquanto não existir mapeamento validado dos grupos musculares por sessão e regra de recuperação aprovada. Fullbody retorna `BLOCKED`; as demais divisões retornam `REVIEW_REQUIRED`. Em ambos os casos `schedule` permanece `null`, portanto disponibilidade não é convertida em prescrição.

Para liberar geração futura, será necessário cadastrar por sessão os grupos musculares primários/secundários, volume e intensidade, sobreposições relevantes e intervalo mínimo de recuperação aprovado pelo treinador. Até essa homologação, a seleção automática continua sem produzir uma distribuição semanal.

## Mapeamento das 16 fontes MFIT - 24/11/2026

Os títulos das sessões e os grupos musculares primários/secundários identificados nos 16 PDFs agora estão registrados em `src/modules/catalog/domain/protocol-session-muscle-map.ts`. A matriz legível, com a divisão de cada protocolo, páginas de origem, ressalvas e pendências de homologação, está em `docs/MFIT_SESSION_MUSCLE_MAPPING.md`.

O mapeamento é rastreável por URL e página. Grupos secundários representam análise técnica dos exercícios, não necessariamente rótulos literais do PDF. Os 16 mapas de sess�o est�o homologados (`reviewRequired: false`), conforme `docs/MFIT_SESSION_MUSCLE_MAPPING.md`. Essa homologa��o n�o aprova automaticamente volume, intensidade, sobreposi��o ou recupera��o; a distribui��o continua sujeita a revis�o espec�fica. Fullbody segue sua pol�tica pr�pria aprovada.

## Inventário exercício por exercício — 24/11/2026

A leitura visual dos 16 PDFs foi concluída. O inventário de exercícios, séries, repetições, tempos, intervalos, métodos e observações está em `docs/MFIT_EXERCISE_INVENTORY.md`, separado por PDF, página e sessão. O catálogo de classificação técnica inicial está em `src/modules/catalog/domain/exercise-muscle-taxonomy.ts`.

A taxonomia exerc�cio-a-exerc�cio foi aprovada em 122/122 entradas. Dois exerc�cios permanecem sem grupos por insufici�ncia da descri��o-fonte. A aprova��o da taxonomia n�o homologa s�ries efetivas, intensidade, sobreposi��o ou recupera��o; o motor semanal continua sem emitir agenda.

## Política Fullbody aprovada — 24/11/2026

O Fullbody foi liberado para elegibilidade no catálogo com uma restrição obrigatória: deve haver pelo menos um dia completo de descanso entre duas sessões. Treinos em dias consecutivos não são permitidos.

- Frequência disponível de 2 a 4 dias: até a quantidade de dias disponíveis, respeitando o descanso.
- Frequência disponível de 5 ou 6 dias: limite de 4 sessões Fullbody na semana.
- A disponibilidade declarada não pode sobrescrever o limite de quatro sessões.
- A orientação de descanso deve acompanhar a prescrição do protocolo.

A política `evaluateWeeklyDistribution` retorna `APPROVED_WITH_RESTRICTIONS`, informa `maxWeeklySessions` e inclui a instrução textual de recuperação. A agenda permanece `null`: esta mudança aprova a elegibilidade e a regra de recuperação, mas não cria um calendário semanal automaticamente.

## Correção de metadados CAS-001 — 26/11/2026

A fonte PDF 16 contém cinco sessões distintas (ABCDE). A classificação tipada já registra ABCDE/5, mas a migration inicial de classificação persistiu ABC em `protocols`, propagando o mesmo valor para `protocol_series`. Foi preparada migration corretiva idempotente em `20261126170000_fix_cas001_training_split`; ela permanece pendente de execução autorizada. O mapa muscular CAS-001 foi homologado separadamente. Nenhuma agenda semanal foi liberada.

### Equivalencia de Adaptação na selecao (decisao do treinador, 26/11/2026)

Para a triagem do Treino Essencial, o rotulo de origem Adaptação em HPA-001 a HPA-006 e aceito como experiencia BEGINNER exclusivamente no seletor. Isso nao reclassifica o nivel tecnico do catalogo: HPA-003 e HPA-005 permanecem INTERMEDIATE na matriz, e o perfil de prescricao ADAPTATION permanece preservado. A regra so se aplica aos seis codigos indicados e nao libera protocolos que falhem nos demais criterios de elegibilidade.

## Pol�tica-base de distribui��o aprovada pelo treinador � 27/11/2026

O treinador aprovou a seguinte pol�tica-base para ABC, ABCD, ABCDE, Superior/Inferior e Anterior/Posterior:

- Preservar a ordem original das sess�es do protocolo.
- Se a disponibilidade semanal for menor que a quantidade de sess�es distintas, n�o reiniciar nem reordenar o ciclo para preencher a semana; a continuidade depende do progresso real do aluno.
- Se a disponibilidade semanal for maior que a quantidade de sess�es distintas, n�o repetir sess�es automaticamente para ocupar os dias excedentes.
- Superior/Inferior e Anterior/Posterior mant�m altern�ncia entre suas duas sess�es; n�o repetir a mesma sess�o em dias consecutivos.
- Qualquer sobreposi��o muscular identificada entre sess�es adjacentes exige revis�o humana. A aus�ncia de sobreposi��o identificada n�o comprova recupera��o adequada.
- Enquanto n�o houver crit�rio de recupera��o espec�fico e aprovado para o protocolo, a distribui��o permanece `REVIEW_REQUIRED` e nenhuma agenda � emitida.

A aprova��o n�o define intervalo m�nimo em horas/dias para as divis�es acima, n�o aprova volume efetivo ou intensidade e n�o autoriza repeti��o semanal autom�tica. O estado de progress�o do ciclo tamb�m precisa ser persistido antes de automatizar a continuidade entre semanas. A regra Fullbody previamente aprovada permanece independente e inalterada.

## Auditoria de sobreposi��o do ciclo completo � 27/11/2026

A fun��o de sobreposi��o agora avalia todas as transi��es adjacentes do ciclo, inclusive a �ltima sess�o para a primeira na reinicializa��o do ciclo. Sess�es classificadas como `FULL_BODY` s�o sinalizadas separadamente, pois o marcador representa trabalho corporal amplo e n�o � compar�vel a um grupo muscular isolado.

Resultado calculado a partir dos 13 mapas homologados n�o-Fullbody:

| Protocolo | Divis�o            | Grupos compartilhados em pelo menos uma transi��o do ciclo |
| --------- | ------------------ | ---------------------------------------------------------- |
| EMG-001   | ABC                | CORE (secund�rio)                                          |
| EMG-002   | Anterior/Posterior | CORE (secund�rio)                                          |
| HPA-001   | ABC                | CORE (secund�rio)                                          |
| HPA-002   | ABCD               | CORE (secund�rio), TRAPEZIUS                               |
| HPA-003   | ABCDE              | CORE (secund�rio), TRAPEZIUS, TRICEPS                      |
| HPA-004   | Anterior/Posterior | CORE (secund�rio)                                          |
| HPA-006   | Superior/Inferior  | CORE (secund�rio)                                          |
| HPA-007   | ABC                | CORE (secund�rio)                                          |
| HPA-008   | ABCD               | CORE (secund�rio), GLUTES, QUADRICEPS, SHOULDERS           |
| HPA-009   | ABCDE              | CORE, TRAPEZIUS, FULL_BODY (sess�o funcional ampla)        |
| HPA-010   | Anterior/Posterior | CORE (secund�rio)                                          |
| HPA-012   | Superior/Inferior  | CORE (secund�rio)                                          |
| CAS-001   | ABCDE              | CORE (secund�rio)                                          |

**Interpreta��o obrigat�ria:** o relat�rio mostra interse��o de grupos no mapa, n�o prova que houve dose efetiva equivalente, fadiga residual ou recupera��o insuficiente. CORE aparece como secund�rio em muitas sess�es por exerc�cios abdominais; isso exige leitura do invent�rio de exerc�cios e da dose real, n�o deve ser interpretado como motivo autom�tico para impor descanso igual ao de um grupo prim�rio. As sobreposi��es n�o-CORE de HPA-002, HPA-003 e HPA-008 e a sess�o `FULL_BODY` do HPA-009 exigem an�lise espec�fica por sess�o/exerc�cio.

A detec��o � um gate conservador de revis�o, n�o uma prescri��o de intervalo. Nenhum intervalo m�nimo de recupera��o foi inferido. Todos os 13 protocolos continuam `REVIEW_REQUIRED`; `schedule` permanece `null`.

## Classificação de sobreposição primária e secundária — decisão do treinador (27/11/2026)

Decisão aprovada: grupos compartilhados são separados conforme a classificação em cada uma das duas sessões adjacentes do ciclo:

- **Sobreposição primária:** o grupo aparece como `primaryGroups` nas duas sessões. Exige revisão profissional específica de recuperação.
- **Sobreposição secundária:** o grupo aparece em ambas as sessões, mas em pelo menos uma delas está classificado como secundário. Exige revisão da dose/exercícios; não gera automaticamente intervalo de descanso.
- **Sessão `FULL_BODY`:** marcador amplo tratado separadamente e encaminhado para revisão profissional, sem converter o marcador em uma lista fictícia de grupos musculares.
- Se houver mais de uma categoria no mesmo protocolo, todas são retornadas separadamente. A prioridade do motivo é `FULL_BODY`, depois sobreposição primária, depois secundária e, por fim, política de recuperação ainda pendente.

| Protocolo | Sobreposição primária | Sobreposição secundária             | Sessão Fullbody ampla |
| --------- | --------------------- | ----------------------------------- | --------------------- |
| EMG-001   | —                     | CORE                                | Não                   |
| EMG-002   | —                     | CORE                                | Não                   |
| HPA-001   | —                     | CORE                                | Não                   |
| HPA-002   | —                     | CORE, TRAPEZIUS                     | Não                   |
| HPA-003   | —                     | CORE, TRAPEZIUS, TRICEPS            | Não                   |
| HPA-004   | —                     | CORE                                | Não                   |
| HPA-006   | —                     | CORE                                | Não                   |
| HPA-007   | —                     | CORE                                | Não                   |
| HPA-008   | SHOULDERS             | CORE, GLUTES, QUADRICEPS, SHOULDERS | Não                   |
| HPA-009   | CORE                  | TRAPEZIUS                           | Sim                   |
| HPA-010   | —                     | CORE                                | Não                   |
| HPA-012   | —                     | CORE                                | Não                   |
| CAS-001   | —                     | CORE                                | Não                   |

A presença do mesmo grupo em ambas as listas do relatório pode ocorrer em transições diferentes do ciclo: por exemplo, HPA-008 tem ombros como primário em uma transição e secundário em outra. As categorias são conjuntos de evidências agregadas ao longo do ciclo, não uma alegação de que todas as ocorrências são da mesma transição.

A classificação é baseada nos mapas aprovados e não mede séries efetivas, esforço, fadiga, dor, prontidão ou recuperação fisiológica. Não define intervalo mínimo e não autoriza gerar agenda. Os 13 protocolos permanecem `REVIEW_REQUIRED` e `schedule=null` até que os critérios de recuperação específicos sejam aprovados.

## Classifica��o de sobreposi��es por tipo � decis�o do treinador (27/11/2026)

O treinador aprovou distinguir grupos prim�rios de grupos secund�rios na an�lise de sess�es adjacentes. A classifica��o � feita por par de sess�es ao longo do ciclo completo, inclusive a transi��o final->inicial:

- `overlappingGroups`: grupos classificados como prim�rios em ambas as sess�es adjacentes. Exigem revis�o profissional de recupera��o.
- `secondaryOverlapGroups`: grupos presentes em ambas as sess�es, mas classificados como secund�rios em pelo menos uma delas. Exigem revis�o da dose dos exerc�cios envolvidos; n�o geram automaticamente uma exig�ncia de descanso equivalente � sobreposi��o prim�ria.
- `fullBodySessionOverlap`: indica uma sess�o marcada `FULL_BODY` adjacente a outra sess�o. Exige revis�o profissional espec�fica, sem inferir equival�ncia de volume ou recupera��o.

| Protocolo | Sobreposi��o prim�ria | Sobreposi��o secund�ria             | Sess�o Fullbody ampla |
| --------- | --------------------- | ----------------------------------- | --------------------- |
| EMG-001   | �                     | CORE                                | N�o                   |
| EMG-002   | �                     | CORE                                | N�o                   |
| HPA-001   | �                     | CORE                                | N�o                   |
| HPA-002   | �                     | CORE, TRAPEZIUS                     | N�o                   |
| HPA-003   | �                     | CORE, TRAPEZIUS, TRICEPS            | N�o                   |
| HPA-004   | �                     | CORE                                | N�o                   |
| HPA-006   | �                     | CORE                                | N�o                   |
| HPA-007   | �                     | CORE                                | N�o                   |
| HPA-008   | SHOULDERS             | CORE, GLUTES, QUADRICEPS, SHOULDERS | N�o                   |
| HPA-009   | CORE                  | TRAPEZIUS                           | Sim                   |
| HPA-010   | �                     | CORE                                | N�o                   |
| HPA-012   | �                     | CORE                                | N�o                   |
| CAS-001   | �                     | CORE                                | N�o                   |

A presen�a do mesmo grupo em `overlappingGroups` e `secondaryOverlapGroups` significa que o grupo aparece como prim�rio em pelo menos uma transi��o e com participa��o secund�ria em outra. Isso ocorre em HPA-008 para SHOULDERS. A uni�o de grupos � informativa e n�o representa contagem de s�ries.

**Interpreta��o:** a classifica��o secund�ria orienta a revis�o dos exerc�cios, s�ries e dura��o efetivamente documentados. N�o cria coeficiente de volume, descanso m�nimo ou decis�o autom�tica. A sobreposi��o prim�ria indica necessidade de an�lise de recupera��o, n�o prova que a recupera��o seja insuficiente. A presen�a de sess�o Fullbody ampla sempre exige revis�o pr�pria.

Todos os 13 protocolos continuam `REVIEW_REQUIRED`; `schedule` permanece `null` at� aprova��o espec�fica da pol�tica de recupera��o. Nenhum intervalo foi inferido.

## Reclassifica��o das sobreposi��es ap�s aprova��o do treinador � 27/11/2026

A classifica��o abaixo usa a regra aprovada: um grupo compartilhado � prim�rio se estiver marcado como prim�rio em pelo menos uma das sess�es adjacentes; � secund�rio somente quando est� marcado como secund�rio nas duas sess�es. O marcador FULL_BODY � reportado separadamente.

| Protocolo | Sobreposi��o prim�ria         | Sobreposi��o secund�ria | Marcador Fullbody |
| --------- | ----------------------------- | ----------------------- | ----------------- |
| EMG-001   | �                             | CORE                    | �                 |
| EMG-002   | �                             | CORE                    | �                 |
| HPA-001   | �                             | CORE                    | �                 |
| HPA-002   | TRAPEZIUS                     | CORE                    | �                 |
| HPA-003   | TRAPEZIUS, TRICEPS            | CORE                    | �                 |
| HPA-004   | �                             | CORE                    | �                 |
| HPA-006   | �                             | CORE                    | �                 |
| HPA-007   | �                             | CORE                    | �                 |
| HPA-008   | GLUTES, QUADRICEPS, SHOULDERS | CORE                    | �                 |
| HPA-009   | CORE                          | TRAPEZIUS               | Sim               |
| HPA-010   | �                             | CORE                    | �                 |
| HPA-012   | �                             | CORE                    | �                 |
| CAS-001   | �                             | CORE                    | �                 |

Todos os protocolos permanecem `REVIEW_REQUIRED` e `schedule=null`. O motivo agora distingue revis�o de dose secund�ria, revis�o de recupera��o por sobreposi��o prim�ria e revis�o espec�fica de sess�o Fullbody. A aus�ncia de sobreposi��o ainda n�o autoriza agenda: continua necess�ria aprova��o de recupera��o por protocolo.
