# Auditoria de dose e recuperação por sessão — protocolos com sobreposição

**Data:** 26/11/2026  
**Status:** auditoria documental concluída para HPA-002, HPA-003, HPA-008 e HPA-009; nenhum protocolo liberado para agenda automática.  
**Fontes:** `docs/MFIT_EXERCISE_INVENTORY.md`, `src/modules/catalog/domain/exercise-muscle-taxonomy.ts`, `src/modules/catalog/domain/protocol-session-muscle-map.ts` e `docs/MUSCLE_VOLUME_POLICY.md`.

## 1. Método e limites

- Foram cruzados os exercícios de cada página do inventário com a taxonomia `COACH_APPROVED` e os grupos do mapa de sessão.
- Os números abaixo são séries prescritas explícitas por grupo, separando exposição direta e indireta. Não são séries efetivas, dose ótima, estímulo hipertrófico ou medida de recuperação.
- Prescrições “cada perna”, “cada lado” ou “cada braço” permanecem com o número de séries declarado; não foram duplicadas.
- Prescrições no formato “N repetições; T s” foram interpretadas como N séries de T segundos, conforme confirmação expressa do treinador em 27/11/2026.
- Intervalo de 60 s entre exercícios/séries não é intervalo de recuperação entre sessões.
- Não foram inferidos RIR/RPE, proximidade da falha, carga efetiva, dias entre sessões ou intervalo mínimo de descanso.

## 2. HPA-002 — ABCD

| Sessão               | CORE direto documentado | Exposição de trapézio relevante | Evidência                                                              |
| -------------------- | ----------------------: | ------------------------------: | ---------------------------------------------------------------------- |
| A — Peito + Tríceps  |      Não contabilizável |                               — | Prancha: “3 repetições; 40 s”, 3 séries de 40 s             |
| B — Costas + Bíceps  |                3 séries |                     6 indiretas | Infra 3×15; puxada aberta 3 + remada máquina 3 com trapézio secundário |
| C — Ombro + Trapézio |                3 séries |                       3 diretas | Oblíquo unilateral 3×15; encolhimento 3×15                             |
| D — Inferiores       |                3 séries |                               — | Supra solo 3×20                                                        |

**Transição que exige revisão:** B→C compartilha trapézio: 6 séries indiretas na sessão B e 3 séries diretas na C. A dose está documentada, mas não existe critério aprovado para converter essa exposição em intervalo de recuperação.

**CORE:** há 9 séries diretas explicitamente contabilizáveis em B, C e D; a sessão A contém isometria ambígua e impede afirmar um total completo do ciclo.

**Decisão:** `REVIEW_REQUIRED`. Não emitir agenda.

## 3. HPA-003 — ABCDE

| Sessão               | CORE direto documentado | Exposição relevante adicional                 | Evidência                                                                         |
| -------------------- | ----------------------: | --------------------------------------------- | --------------------------------------------------------------------------------- |
| A — Peito            |      Não contabilizável | —                                             | Prancha: “3 repetições; 40 s”, 3 séries de 40 s                        |
| B — Inferiores       |                3 séries | —                                             | Supra solo 3×20                                                                   |
| C — Costas           |                3 séries | 9 indiretas de trapézio                       | Infra 3×15; puxada aberta 3, remada máquina 3 e serrote 3 com trapézio secundário |
| D — Ombro + Trapézio |                3 séries | 3 indiretas de tríceps; 3 diretas de trapézio | Oblíquo unilateral 3×15; desenvolvimento 3 com tríceps secundário; encolhimento 3 |
| E — Bíceps + Tríceps |                3 séries | 6 diretas de tríceps                          | Bicicleta 3×15; tríceps francês 3 + tríceps invertido 3                           |

**Transições que exigem revisão:**

- C→D: trapézio, com 9 séries indiretas em C e 3 diretas em D.
- D→E: tríceps, com 3 séries indiretas em D e 6 diretas em E.

**CORE:** 12 séries diretas explícitas em B–E; a isometria da sessão A não pode ser contada como séries sem esclarecimento da fonte.

**Decisão:** `REVIEW_REQUIRED`. Não emitir agenda.

## 4. HPA-008 — ABCD

| Sessão                            | CORE direto documentado | Doses dos grupos envolvidos nas sobreposições                                | Evidência                                                                                                                                                |
| --------------------------------- | ----------------------: | ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A — Peito + Tríceps               |      Não contabilizável | Ombros: 6 séries indiretas nos dois supinos                                  | Prancha: “3 repetições; 40 s”, 3 séries de 40 s                                                                                               |
| B — Costas + Bíceps               |                3 séries | —                                                                            | Infra 3×15                                                                                                                                               |
| C — Inferiores Anteriores + Ombro |                3 séries | Quadríceps: 15 diretas; glúteos: 3 diretas + 8 indiretas; ombros: 12 diretas | Supra 3×20; agachamento sumô 3, leg press 45 4, leg press horizontal 4, extensora unilateral 4; Arnold 3, frontal halteres 3, frontal polia 3, lateral 3 |
| D — Inferiores Posterior + Ombro  |                3 séries | Quadríceps: 4 diretas; glúteos: 12 diretas; ombros: 9 diretas                | Canivete 3×20; búlgaro 4, stiff 4, elevação de quadril unilateral 4; desenvolvimento 3, crucifixo inverso 3, remada alta com corda 3                     |

**Transições que exigem revisão:**

- C→D: quadríceps (15 diretas em C e 4 diretas no exercício búlgaro em D), glúteos (3 diretas + 8 indiretas em C e 12 diretas em D) e ombros (12 diretas em C e 9 diretas em D).
- D→A, fechamento do ciclo: ombros, com 9 séries diretas em D e 6 indiretas nos supinos da sessão A.

O mapa de sessão classifica alguns desses grupos como secundários pelo título da página; a análise por exercício preserva a classificação individual aprovada. Não se deve substituir uma classificação pela outra sem registrar a camada analisada.

**CORE:** 9 séries diretas explícitas em B–D; a isometria da sessão A permanece não contabilizável.

**Decisão:** `REVIEW_REQUIRED`. Não emitir agenda.

## 5. HPA-009 — ABCDE e sessão funcional Fullbody

| Sessão                     | CORE direto | CORE indireto | Evidência                                                                                                                                            |
| -------------------------- | ----------: | ------------: | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| A — Inferiores + Core      |   10 séries |     18 séries | Prancha 4 + dead bug 3 + perdigueiro 3; agachamento 5 + passada 4 + elevação de quadril 5 + stiff 4 com CORE secundário                              |
| B — Peito e Tríceps + HIIT |           0 |             0 | Sem exercício CORE classificado na lista desta sessão                                                                                                |
| C — Costas e Bíceps + Core |   12 séries |             0 | Pallof 4 + oblíquo 4 + rodinha 4                                                                                                                     |
| D — Ombros + Core + HIIT   |   12 séries |             0 | Prancha invertida 4 + prancha lateral 4 + tesoura 4                                                                                                  |
| E — Full Body Funcional    |   12 séries |     12 séries | Infra paralelas 4 + oblíquo barra fixa 4 + prancha dinâmica 4; agachamento com desenvolvimento 4 + afundo com salto 4 + flexão 4 com CORE secundário |

**Transições que exigem revisão:**

- C→D: CORE primário nas duas sessões, com 12 séries diretas documentadas em cada uma.
- D→E e E→A: o marcador `FULL_BODY` exige revisão própria da sessão funcional, sem converter a sessão em soma fictícia de grupos isolados.

**Bloqueio adicional de completude:** `Levantamento Terra` consta com 5×6–8, mas a taxonomia aprovada mantém seus grupos primários/secundários vazios porque a fonte não identifica a variação. Por ser exercício da categoria `RESISTANCE`, a política de volume bloqueia o cálculo completo da sessão E. Não atribuir grupos por suposição. Swing e burpee estão classificados como `FUNCTIONAL`; corrida estacionária como `CARDIO`, portanto não entram no volume resistido.

**Decisão:** `REVIEW_REQUIRED` por sobreposição CORE primária e sessão Fullbody funcional. O volume descritivo parcial acima não autoriza agenda nem avaliação de recuperação.

## 6. Resultado consolidado

| Protocolo | Achado principal                                                                    | Bloqueio atual                                                                      |
| --------- | ----------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| HPA-002   | Trapézio B→C; CORE presente em todas as sessões, uma isometria ambígua              | Revisão de dose e recuperação; sem regra aprovada                                   |
| HPA-003   | Trapézio C→D; tríceps D→E; CORE presente em todas as sessões, uma isometria ambígua | Revisão de dose e recuperação; sem regra aprovada                                   |
| HPA-008   | Quadríceps, glúteos e ombros C→D; ombros D→A; uma isometria ambígua                 | Revisão de dose e recuperação; sem regra aprovada                                   |
| HPA-009   | CORE C→D; sessão E Fullbody; levantamento terra sem grupos                          | Revisão profissional Fullbody e classificação incompleta bloqueiam cálculo completo |

Nenhum dos quatro protocolos pode avançar para distribuição semanal automática com os critérios atuais. Isso não significa que os treinos sejam inadequados; significa que os dados disponíveis e as regras aprovadas ainda não autorizam uma decisão automática de recuperação.

## 7. Próximos passos seguros

1. Manter `schedule=null` e `REVIEW_REQUIRED` para os quatro protocolos.
2. Não criar intervalos mínimos nem converter séries prescritas em séries efetivas.
3. Aplicar a interpretação confirmada: “N repetições; T s” corresponde a N séries de T segundos.
4. Manter `Levantamento Terra` sem grupos até que a variação seja identificada e aprovada.
5. Estender o mesmo cruzamento de dose CORE aos demais protocolos não-Fullbody antes de qualquer liberação.

## 8. Extensão da auditoria CORE — demais protocolos não-Fullbody

A contagem abaixo usa a mesma regra: séries explícitas em exercícios CORE como exposição direta; exercícios resistidos aprovados com CORE secundário como exposição indireta. “3 repetições; 40 s”, “4 repetições; 50 s” e “3 repetições; 30 s” correspondem, respectivamente, a 3, 4 e 3 séries com a duração indicada.

| Protocolo | Sessão                     | CORE direto | CORE indireto | Pendência documental                                                                                                                                                                         |
| --------- | -------------------------- | ----------: | ------------: | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| EMG-001   | A — Peito/Tríceps/Ombro    |           6 |             0 | Prancha: 3 séries de 40 s                                                                                                                                                 |
| EMG-001   | B — Costas/Bíceps/Trapézio |           6 |             0 | Prancha: 3 séries de 40 s                                                                                                                                                 |
| EMG-001   | C — Inferiores             |           3 |             6 | Panturrilha sem séries/repetições legíveis bloqueia cálculo completo da sessão                                                                                                               |
| EMG-002   | Anteriores                 |           0 |             0 | Prancha: 3 séries de 40 s                                                                                                                                                 |
| EMG-002   | Posteriores                |           3 |             3 | Elevação de quadril 3 séries com CORE secundário                                                                                                                                             |
| HPA-001   | A — Peito/Tríceps/Ombro    |           0 |             0 | Prancha: 3 séries de 40 s                                                                                                                                                 |
| HPA-001   | B — Inferiores             |           3 |             3 | Agachamento livre 3 séries com CORE secundário                                                                                                                                               |
| HPA-001   | C — Costas/Bíceps/Trapézio |           3 |             0 | —                                                                                                                                                                                            |
| HPA-004   | Anteriores                 |           0 |             0 | Prancha: 3 séries de 40 s                                                                                                                                                 |
| HPA-004   | Posteriores                |           3 |             3 | Elevação de quadril 3 séries com CORE secundário                                                                                                                                             |
| HPA-006   | Superiores                 |           0 |             0 | Prancha: 3 séries de 40 s                                                                                                                                                 |
| HPA-006   | Inferiores                 |           3 |             3 | Agachamento livre 3 séries com CORE secundário                                                                                                                                               |
| HPA-007   | A — Peito/Tríceps/Ombro    |           8 |             0 | Prancha: 4 séries de 60 s; infra 4 + oblíquo 4 séries                                                                                                                     |
| HPA-007   | B — Costas/Bíceps/Trapézio |           4 |             0 | Infra 4 séries                                                                                                                                                                               |
| HPA-007   | C — Inferiores             |           4 |            16 | Prancha: 4 séries de 60 s; supra 4; agachamentos 4+4, elevação de quadril 4 e passada 4 com CORE secundário                                                               |
| HPA-010   | Anteriores                 |           0 |             4 | Prancha, infra e agachamento isométrico descritos em repetições/tempo, sem séries explícitas; agachamento livre com barra 4 séries com CORE secundário                                       |
| HPA-010   | Posteriores                |           8 |             4 | Supra 4 + oblíquo 4; stiff 4 séries com CORE secundário                                                                                                                                      |
| HPA-012   | Superiores                 |           0 |             0 | Prancha: 4 séries de 50 s                                                                                                                                                 |
| HPA-012   | Inferiores                 |           4 |             8 | Supra 4; agachamento livre com barra 4 + agachamento livre 4 com CORE secundário; parede isométrica: 4 séries de 50 s; panturrilha sem séries/repetições legíveis bloqueia cálculo completo |
| CAS-001   | A — Pernas/Glúteos         |           0 |             0 | Abdominal supra 3 repetições/30 s; exercícios compostos também sem séries explícitas                                                                                                         |
| CAS-001   | B — Peito/Tríceps          |           0 |             0 | Escalador e bicicleta: 3 repetições/30 s cada, sem séries explícitas                                                                                                                         |
| CAS-001   | C — Costas/Bíceps          |           0 |             0 | Prancha 3 repetições/40 s; sem séries explícitas                                                                                                                                             |
| CAS-001   | D — Pernas/Glúteos         |           0 |             0 | Oblíquo alternado 3 repetições/30 s; sem séries explícitas                                                                                                                                   |
| CAS-001   | E — Ombro/Cardio           |           0 |             0 | Canivete 3 repetições/30 s; sem séries explícitas                                                                                                                                            |

### Leitura desta extensão

- EMG-001, EMG-002, HPA-001, HPA-004, HPA-006, HPA-007, HPA-010 e HPA-012 possuem algumas séries CORE diretas/indiretas legíveis, mas isso não autoriza concluir recuperação adequada ou liberar agenda.
- CAS-001 passa a ter séries identificáveis nas entradas em que a ficha informa “N repetições; T s”: N séries de T segundos. A interpretação não supre dados ausentes em exercícios sem duração explícita.
- EMG-001 C e HPA-012 Inferiores têm exercício resistido com séries/repetições ausentes/ilegíveis; pela política de volume, o cálculo completo da sessão permanece `BLOCKED`.
- HPA-007 possui exposição indireta CORE documentada em C, mas o intervalo real entre C e a próxima sessão do ciclo não é conhecido; o ciclo e a disponibilidade semanal não podem ser transformados em recuperação presumida.
- As contagens desta seção são locais por sessão e grupo; não devem ser somadas como séries únicas nem usadas para estabelecer limites universais.

**Conclusão da extensão:** a auditoria documental de dose CORE foi estendida aos demais protocolos não-Fullbody. Nenhum protocolo recebe liberação automática: faltam critérios profissionais de recuperação e, em alguns casos, a própria prescrição de séries está ambígua ou incompleta.

## 9. Reconciliação completa das 45 sessões — 26/11/2026

Esta seção substitui qualquer leitura parcial das tabelas anteriores. Os 455 itens do inventário foram reconciliados com a taxonomia aprovada: 16 protocolos, 45 sessões, 122 nomes de exercícios distintos e 122 entradas na taxonomia. Todos os 122 nomes de origem encontram classificação aprovada; os dois exercícios ambíguos continuam aprovados sem grupos musculares.

A contagem abaixo é uma extração **descritiva e parcial** de CORE por sessão. Só considera séries explicitamente informadas como N×... ou N séries; não converte “N repetições; tempo” em séries, não multiplica prescrições “cada lado/perna” e não soma séries de grupos diferentes. Quando a coluna de pendências não está vazia, os números de CORE são parciais e a sessão não está liberada para cálculo completo de volume. Mesmo sem pendência documental de contagem CORE, a tabela não avalia recuperação.

| Protocolo | Sessão | Nome da sessão                             | CORE direto (séries) | CORE indireto (séries) | Pendência de completude                                                                                                                                                                                                                                                                                                       |
| --------- | -----: | ------------------------------------------ | -------------------: | ---------------------: | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| EMG-001   |      1 | Peito + Tríceps + Ombro                    |                    6 |                      0 | PARCIAL — Abdominal Prancha Isométrica (3 séries de 40 s)                                                                                                                                                                                                                                                                |
| EMG-001   |      2 | Costas + Bíceps + Trapézio                 |                    6 |                      0 | PARCIAL — Abdominal Prancha Isométrica (3 séries de 40 s)                                                                                                                                                                                                                                                                |
| EMG-001   |      3 | Inferiores                                 |                    3 |                      6 | PARCIAL — Panturrilha no Leg Press Horizontal (3 séries de 40 s)                                                                                                                                                                                                                                                         |
| EMG-002   |      1 | Anteriores                                 |                    0 |                      0 | PARCIAL — Abdominal Prancha Isométrica (3 séries de 40 s)                                                                                                                                                                                                                                                                |
| EMG-002   |      2 | Posteriores                                |                    3 |                      3 | Sem bloqueio documental para a contagem CORE                                                                                                                                                                                                                                                                                  |
| EMG-003   |      1 | Fullbody                                   |                    3 |                      0 | PARCIAL — Abdominal Prancha Isométrica (3 séries de 40 s)                                                                                                                                                                                                                                                                |
| HPA-001   |      1 | Peito + Tríceps + Ombro                    |                    0 |                      0 | PARCIAL — Abdominal Prancha Isométrica (3 séries de 40 s)                                                                                                                                                                                                                                                                |
| HPA-001   |      2 | Inferiores                                 |                    3 |                      3 | Sem bloqueio documental para a contagem CORE                                                                                                                                                                                                                                                                                  |
| HPA-001   |      3 | Costas + Bíceps + Trapézio                 |                    3 |                      0 | Sem bloqueio documental para a contagem CORE                                                                                                                                                                                                                                                                                  |
| HPA-002   |      1 | Peito + Tríceps                            |                    0 |                      0 | PARCIAL — Abdominal Prancha Isométrica (3 séries de 40 s)                                                                                                                                                                                                                                                                |
| HPA-002   |      2 | Costas + Bíceps                            |                    3 |                      0 | Sem bloqueio documental para a contagem CORE                                                                                                                                                                                                                                                                                  |
| HPA-002   |      3 | Ombro + Trapézio                           |                    3 |                      0 | Sem bloqueio documental para a contagem CORE                                                                                                                                                                                                                                                                                  |
| HPA-002   |      4 | Inferiores                                 |                    3 |                      3 | Sem bloqueio documental para a contagem CORE                                                                                                                                                                                                                                                                                  |
| HPA-003   |      1 | Peito                                      |                    0 |                      0 | PARCIAL — Abdominal Prancha Isométrica (3 séries de 40 s)                                                                                                                                                                                                                                                                |
| HPA-003   |      2 | Inferiores                                 |                    3 |                      3 | Sem bloqueio documental para a contagem CORE                                                                                                                                                                                                                                                                                  |
| HPA-003   |      3 | Costas                                     |                    3 |                      0 | Sem bloqueio documental para a contagem CORE                                                                                                                                                                                                                                                                                  |
| HPA-003   |      4 | Ombro + Trapézio                           |                    3 |                      0 | Sem bloqueio documental para a contagem CORE                                                                                                                                                                                                                                                                                  |
| HPA-003   |      5 | Bíceps + Tríceps                           |                    3 |                      0 | Sem bloqueio documental para a contagem CORE                                                                                                                                                                                                                                                                                  |
| HPA-004   |      1 | Anteriores                                 |                    0 |                      0 | PARCIAL — Abdominal Prancha Isométrica (3 séries de 40 s)                                                                                                                                                                                                                                                                |
| HPA-004   |      2 | Posteriores                                |                    3 |                      0 | Sem bloqueio documental para a contagem CORE                                                                                                                                                                                                                                                                                  |
| HPA-005   |      1 | Fullbody                                   |                    0 |                      0 | PARCIAL — Abdominal Prancha Isométrica (3 séries de 40 s)                                                                                                                                                                                                                                                                |
| HPA-006   |      1 | Superiores                                 |                    0 |                      0 | PARCIAL — Abdominal Prancha Isométrica (3 séries de 40 s)                                                                                                                                                                                                                                                                |
| HPA-006   |      2 | Inferiores                                 |                    3 |                      3 | Sem bloqueio documental para a contagem CORE                                                                                                                                                                                                                                                                                  |
| HPA-007   |      1 | Peito + Tríceps + Ombro                    |                    8 |                      0 | PARCIAL — Abdominal Prancha Isométrica (3 séries de 40 s)                                                                                                                                                                                                                                                                |
| HPA-007   |      2 | Costas + Bíceps + Trapézio                 |                    4 |                      0 | Sem bloqueio documental para a contagem CORE                                                                                                                                                                                                                                                                                  |
| HPA-007   |      3 | Inferiores                                 |                    4 |                     16 | PARCIAL — Abdominal Prancha Isométrica (3 séries de 40 s)                                                                                                                                                                                                                                                                |
| HPA-008   |      1 | Peito + Tríceps                            |                    0 |                      0 | PARCIAL — Abdominal Prancha Isométrica (3 séries de 40 s)                                                                                                                                                                                                                                                                |
| HPA-008   |      2 | Costas + Bíceps                            |                    3 |                      0 | Sem bloqueio documental para a contagem CORE                                                                                                                                                                                                                                                                                  |
| HPA-008   |      3 | Inferiores Anteriores + Ombro              |                    3 |                      0 | Sem bloqueio documental para a contagem CORE                                                                                                                                                                                                                                                                                  |
| HPA-008   |      4 | Inferiores Posterior + Ombro               |                    3 |                     12 | Sem bloqueio documental para a contagem CORE                                                                                                                                                                                                                                                                                  |
| HPA-009   |      1 | Inferiores: Glúteos e Quadríceps + Core    |                   10 |                     18 | Sem bloqueio documental para a contagem CORE                                                                                                                                                                                                                                                                                  |
| HPA-009   |      2 | Superiores: Peito e Tríceps + HIIT Curto   |                    0 |                      0 | Sem bloqueio documental para a contagem CORE                                                                                                                                                                                                                                                                                  |
| HPA-009   |      3 | Superiores: Costas e Bíceps + Core (Rota)  |                   12 |                      0 | Sem bloqueio documental para a contagem CORE                                                                                                                                                                                                                                                                                  |
| HPA-009   |      4 | Superiores: Ombros + Core + HIIT           |                   12 |                      0 | Sem bloqueio documental para a contagem CORE                                                                                                                                                                                                                                                                                  |
| HPA-009   |      5 | Full Body Funcional: Potência & Metabólico |                   12 |                     12 | PARCIAL — Levantamento Terra (grupos musculares não definidos)                                                                                                                                                                                                                                                                |
| HPA-010   |      1 | Anteriores                                 |                    0 |                      4 | PARCIAL — Agachamento Isométrico na Parede (3 séries de 40 s); Abdominal Prancha Isométrica (3 séries de 40 s); Abdominal Infra com as Pernas Flexionadas (3 séries de 40 s)                                                                                                                                   |
| HPA-010   |      2 | Posteriores                                |                    8 |                      4 | Sem bloqueio documental para a contagem CORE                                                                                                                                                                                                                                                                                  |
| HPA-011   |      1 | Fullbody                                   |                    4 |                      4 | PARCIAL — Abdominal Prancha Isométrica (3 séries de 40 s)                                                                                                                                                                                                                                                                |
| HPA-012   |      1 | Superiores                                 |                    0 |                      0 | PARCIAL — Abdominal Prancha Isométrica (3 séries de 40 s)                                                                                                                                                                                                                                                                |
| HPA-012   |      2 | Inferiores                                 |                    4 |                      8 | PARCIAL — Agachamento Isométrico na Parede (3 séries de 40 s)                                                                                                                                                                                                                                                            |
| CAS-001   |      1 | Pernas e Glúteos                           |                    0 |                      0 | PARCIAL — Agachamento Livre (3 séries de 40 s); Afundo (3 séries de 40 s); Ativação de Glúteo com Elevação Pélvica (3 séries de 40 s); Panturrilha inclinada na parede (3 séries de 40 s); Abdominal Supra Solo (3 séries de 40 s)                                                                   |
| CAS-001   |      2 | Peito e Tríceps                            |                    0 |                      0 | PARCIAL — Flexão de Braços (3 séries de 40 s); Flexão de Braço (Pegada Fechada) (3 séries de 40 s); Tríceps Mergulho na Cadeira (3 séries de 40 s); Tríceps na parede (3 séries de 40 s); Abdominal Escalador (3 séries de 40 s); Abdominal Bicicleta (3 séries de 40 s)                        |
| CAS-001   |      3 | Costas e Bíceps                            |                    0 |                      0 | PARCIAL — Pullover na Cadeira com Carga (3 séries de 40 s); Remada Alta com Carga (3 séries de 40 s); Remada Curvada com Carga (Pegada Neutra) (3 séries de 40 s); Rosca Direta (3 séries de 40 s); Rosca Direta Unilateral (3 séries de 40 s); Abdominal Prancha Isométrica (3 séries de 40 s) |
| CAS-001   |      4 | Pernas e Glúteos (ênfase em posterior)     |                    0 |                      0 | PARCIAL — Stiff com Carga (3 séries de 40 s); Elevação de Quadril Unilateral (3 séries de 40 s); Afundo (3 séries de 40 s); Panturrilha inclinada na parede (3 séries de 40 s); Abdominal Oblíquo Alternado (3 séries de 40 s)                                                                       |
| CAS-001   |      5 | Ombro e Cardio                             |                    0 |                      0 | PARCIAL — Elevação Frontal com Carga (3 séries de 40 s); Elevação Lateral com Carga (3 séries de 40 s); Desenvolvimento com Carga (3 séries de 40 s); Abdominal Canivete Alternado (3 séries de 40 s)                                                                                                     |

### Retificações resultantes da reconciliação

- HPA-002: sessão D contém **3 séries diretas + 3 indiretas** de CORE; as sessões B e C têm 3 séries diretas cada. A sessão A permanece parcial por prancha sem número explícito de séries.
- HPA-003: sessão B contém **3 séries diretas + 3 indiretas** de CORE; C, D e E têm 3 séries diretas cada. A sessão A permanece parcial por prancha sem número explícito de séries.
- HPA-008: sessão D contém **3 séries diretas + 12 indiretas** de CORE; B e C têm 3 séries diretas cada. A sessão A permanece parcial por prancha sem número explícito de séries.
- HPA-009: A=10 diretas +18 indiretas; C=12 diretas; D=12 diretas; E=12 diretas +12 indiretas. O levantamento terra da sessão E continua bloqueando o cálculo completo porque possui 5×6–8, mas não tem grupos musculares aprovados.
- EMG-001 C mantém 3 diretas +6 indiretas de CORE, mas a panturrilha sem séries legíveis bloqueia o cálculo completo da sessão.
- HPA-010 A contém 4 séries indiretas explícitas; pranchas, infra e agachamento isométrico permanecem sem número explícito de séries. HPA-012 B contém 4 diretas +8 indiretas; agachamento isométrico não é contado como série.
- Fullbody: EMG-003 tem 3 séries diretas de CORE, HPA-005 tem prancha sem séries explícitas, HPA-011 tem 4 diretas +4 indiretas, e HPA-009 E tem 12 diretas +12 indiretas com bloqueio de classificação do terra.

**Resultado:** a reconciliação corrige a omissão das exposições indiretas nas sessões HPA-002 D, HPA-003 B e HPA-008 D, e torna visíveis as 45 sessões. Nenhuma classificação anatômica, série, repetição, carga ou intervalo foi inventado. Os protocolos divididos continuam REVIEW_REQUIRED e sem agenda automática; as regras Fullbody previamente aprovadas permanecem restrições de distribuição, não prova de recuperação individual.

## 10. Transições com dose CORE e sobreposições já identificadas

Esta seção complementa os achados de grupos não-CORE das seções 2–5. As doses são contagens prescritas documentadas por sessão; “indireta” significa grupo secundário na taxonomia do exercício. Não representa dose efetiva ou recomendação de descanso.

| Protocolo | Transição      | Exposição CORE na sessão anterior | Exposição CORE na sessão seguinte | Observação                                                                          |
| --------- | -------------- | --------------------------------- | --------------------------------- | ----------------------------------------------------------------------------------- |
| EMG-001   | A→B            | 6 diretas                         | 6 diretas                         | CORE explícito nas duas sessões; prancha ambígua em ambas                           |
| EMG-001   | B→C            | 6 diretas                         | 3 diretas + 6 indiretas           | CORE explícito nas duas sessões; panturrilha C incompleta bloqueia volume total     |
| EMG-001   | C→A (reinício) | 3 diretas + 6 indiretas           | 6 diretas                         | A transição final→inicial também precisa ser considerada                            |
| HPA-002   | B→C            | 3 diretas                         | 3 diretas                         | Além disso, trapézio: B=6 indiretas; C=3 diretas                                    |
| HPA-002   | C→D            | 3 diretas                         | 3 diretas + 3 indiretas           | A exposição indireta CORE de D vem de agachamento e elevação de quadril             |
| HPA-003   | B→C            | 3 diretas + 3 indiretas           | 3 diretas                         | CORE aparece em ambas as sessões                                                    |
| HPA-003   | C→D            | 3 diretas                         | 3 diretas                         | Além disso, trapézio: C=9 indiretas; D=3 diretas                                    |
| HPA-003   | D→E            | 3 diretas                         | 3 diretas                         | Além disso, tríceps: D=3 indiretas; E=6 diretas                                     |
| HPA-008   | B→C            | 3 diretas                         | 3 diretas                         | CORE explícito em ambas                                                             |
| HPA-008   | C→D            | 3 diretas                         | 3 diretas + 12 indiretas          | Quadríceps, glúteos e ombros também têm exposições sobrepostas descritas na seção 4 |
| HPA-008   | D→A (reinício) | 3 diretas + 12 indiretas          | Não contabilizável                | Ombros D=9 diretas e A=6 indiretas; prancha A sem séries explícitas                 |
| HPA-009   | C→D            | 12 diretas                        | 12 diretas                        | CORE primário nas duas sessões; revisão específica necessária                       |
| HPA-009   | D→E            | 12 diretas                        | 12 diretas + 12 indiretas         | Sessão E é Fullbody funcional e exige revisão própria                               |
| HPA-009   | E→A (reinício) | 12 diretas + 12 indiretas         | 10 diretas + 18 indiretas         | Sessão E Fullbody; Levantamento Terra sem grupos aprovados                          |

A matriz de transições não cria intervalo mínimo. Ela torna explícita a evidência para revisão humana. O motor de distribuição continua fail-closed: `REVIEW_REQUIRED` e `schedule=null` para protocolos divididos.

## 11. Retificação da interpretação de séries por duração — 27/11/2026

O treinador confirmou expressamente que “N repetições; T segundos” significa **N séries com duração de T segundos cada**. Exemplos: 3 repetições; 40 s = 3 séries de 40 segundos; 4 repetições; 50 s = 4 séries de 50 segundos; 3 repetições; 30 s = 3 séries de 30 segundos.

A fonte original foi preservada literalmente no inventário. Foram adicionados campos estruturados interpretedSetCount, interpretedSetDurationSeconds e interpretationBasis somente às entradas com número de repetições e duração explícitos. A interpretação não altera o intervalo declarado, não converte duração em repetições dinâmicas e não cria séries para itens sem duração explícita.

**Importante:** as tabelas históricas das seções 2–10 foram elaboradas antes desta confirmação. Onde ainda constarem totais CORE ou marcações de “não contabilizável” que dependiam dessa ambiguidade, esses totais devem ser considerados superados e precisam de recálculo por sessão antes de serem usados como resultado final. Esta retificação remove a pendência sem inferir grupos musculares para Levantamento Terra ou Remada Alta com Carga, nem altera as decisões REVIEW_REQUIRED e schedule=null.
