# Auditoria da taxonomia de exercícios — 26/11/2026

## Escopo e método

- Fonte canônica: `docs/MFIT_EXERCISE_INVENTORY.md`, extraído e conferido contra os 16 PDFs locais.
- Foram identificadas 455 ocorrências de exercícios e 122 nomes-fonte distintos após normalização de acentos e caixa.
- Antes desta etapa, 18 nomes distintos não possuíam correspondência exata na taxonomia.
- Os 18 nomes foram adicionados ao catálogo com o nome original da fonte; a cobertura resultante é 122/122 nomes.
- A correspondência é por nome normalizado (acentos/caixa), sem converter variantes técnicas diferentes em aliases automáticos.

## Novas entradas adicionadas nesta primeira rodada

| Exercício da fonte                            | Classificação proposta                         | Estado                                          |
| --------------------------------------------- | ---------------------------------------------- | ----------------------------------------------- |
| Remada Baixa na Polia Baixa (Pegada Neutra)   | Costas primário; bíceps/trapézio secundários   | Revisão do treinador pendente                   |
| Abdominal Oblíquo Unilateral                  | CORE                                           | Revisão do treinador pendente                   |
| Rosca Alternada Banco Inclinado               | Bíceps                                         | Revisão do treinador pendente                   |
| Remada Alta na Polia Baixa com Corda          | Sem grupos atribuídos                          | Pendente: execução/ênfase não especificada      |
| Elevação de Quadril apoiando banco nas costas | Glúteos primário; posteriores/CORE secundários | Revisão do treinador pendente                   |
| Perdigueiro Alternado                         | CORE                                           | Revisão do treinador pendente                   |
| Rosca Direta Barra Reta                       | Bíceps                                         | Revisão do treinador pendente                   |
| Levantamento Terra                            | Sem grupos atribuídos                          | Pendente: variação/base não especificada        |
| Agachamento Isométrico na Parede              | Quadríceps primário; glúteos/CORE secundários  | Revisão do treinador pendente                   |
| Tríceps na Polia com Barra Reta               | Tríceps                                        | Revisão do treinador pendente                   |
| Remada Curvada com Halteres (Pegada Neutra)   | Costas primário; bíceps/trapézio secundários   | Revisão do treinador pendente                   |
| Ativação de Glúteo com Elevação Pélvica       | Glúteos primário; posteriores/CORE secundários | Revisão do treinador pendente                   |
| Remada Alta com Carga                         | Sem grupos atribuídos                          | Pendente: implemento/execução não especificados |
| Rosca Direta                                  | Bíceps                                         | Revisão do treinador pendente                   |
| Rosca Direta Unilateral                       | Bíceps                                         | Revisão do treinador pendente                   |
| Elevação Frontal com Carga                    | Ombros                                         | Revisão do treinador pendente                   |
| Elevação Lateral com Carga                    | Ombros                                         | Revisão do treinador pendente                   |
| Desenvolvimento com Carga                     | Ombros primário; tríceps secundário            | Revisão do treinador pendente                   |

## Regras de segurança da classificação

1. Todas as entradas permanecem com `reviewRequired: true` e `classificationBasis: COACH_RULE_PROPOSAL`. Nenhuma classificação foi declarada aprovada pelo treinador.
2. Exercícios sem detalhes suficientes permanecem com grupos vazios; não entram em contagem de volume até decisão explícita.
3. Exercícios combinados continuam sendo itens independentes do inventário. Não somar séries de dois exercícios registrados em sequência como se fossem um único exercício.
4. Cardio, mobilidade e alongamento permanecem separados de séries de resistência.
5. Não calcular séries equivalentes, volume semanal, sobreposição, intensidade ou recuperação a partir desta taxonomia preliminar.
6. A presença de um nome na taxonomia não comprova execução, amplitude, técnica, carga ou intenção do exercício.

## Validação automatizada

- Cobertura nominal: 122/122 nomes distintos do inventário.
- Ocorrências da fonte: 455.
- Nomes sem correspondência após a inclusão: 0.
- Testes da taxonomia: 7/7 aprovados.
- Os três exercícios ambíguos (remada alta com corda, levantamento terra e remada alta com carga) são testados para permanecer sem grupos atribuídos.

## Próxima revisão

A próxima rodada deve revisar as entradas já existentes, começando por exercícios compostos e variações de remada/agachamento/terra, e então registrar aprovação explícita ou manter pendência por exercício. Somente classificações aprovadas pelo treinador poderão ser consideradas em cálculos de volume.

### Validação global após a primeira rodada

- `npm run validate`: exit code 0.
- Prettier e ESLint aprovados.
- 545 testes unitários aprovados, 16 ignorados; 5 testes E2E aprovados.
- Build NestJS e Prisma validate aprovados.
- Health live/ready HTTP 200; API ativa PID 59556, sem restart.
- Nenhuma migration, escrita DB, publicação ou deploy executado.

## Segunda rodada — revisão técnica das classificações existentes

### Resultado da inspeção de arquitetura

- O tipo `MuscleGroup` disponível é amplo: CHEST, TRICEPS, SHOULDERS, BACK, BICEPS, TRAPEZIUS, QUADRICEPS, HAMSTRINGS, GLUTES, CALVES, CORE e FULL_BODY.
- A busca estática no diretório `src` não encontrou consumidores de runtime para `getExerciseMuscleClassification` ou `EXERCISE_MUSCLE_TAXONOMY` fora dos próprios arquivos de domínio/teste. Portanto, a taxonomia ainda não alimenta o cálculo de volume ou outra regra de produção.
- Não foram alteradas classificações nesta rodada. As propostas abaixo precisam de decisão do treinador e de semântica formal para o que significa grupo secundário.

### Pontos que exigem revisão do treinador

| Exercícios / família                         | Risco identificado                                                                                                                                                    | Encaminhamento                                                                                                  |
| -------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Agachamento livre, com barra, sumô e búlgaro | Posteriores de coxa aparecem como secundários de forma genérica; a participação dinâmica e a contribuição para hipertrofia não são equivalentes em todas as variações | Reavaliar a inclusão de HAMSTRINGS; considerar profundidade, base, inclinação do tronco e intenção do movimento |
| Leg Press Horizontal e Leg Press 45          | HAMSTRINGS está marcado como secundário sem informação de posicionamento dos pés ou amplitude                                                                         | Não assumir participação relevante dos posteriores apenas pelo nome do exercício                                |
| Passadas e afundos                           | HAMSTRINGS aparece como secundário em variações com execução não detalhada                                                                                            | Revisar se deve permanecer como sinergista ou ser excluído da classificação                                     |
| Elevação de quadril / hip thrust             | HAMSTRINGS está como secundário em algumas variações; sua contribuição depende, entre outros fatores, da posição dos pés e do ângulo do joelho                        | Manter como proposta pendente; exigir critério consistente entre variantes                                      |
| Pullover na Cadeira com Carga                | BACK primário e CHEST secundário podem variar conforme trajetória, amplitude e intenção técnica; o nome não descreve esses detalhes                                   | Manter pendente de confirmação da execução usada na ficha                                                       |
| Remada Alta na Polia Baixa com Barra Reta    | Ombros e trapézio foram propostos como primários; a ênfase depende da trajetória e da técnica                                                                         | Solicitar confirmação da execução antes de considerar grupos para volume                                        |
| Remadas e puxadas                            | BACK primário é uma categoria ampla; biceps/trapezius secundários variam com pegada, trajetória do cotovelo e ação escapular                                          | Preservar a classificação como proposta, sem inferir equivalência de estímulo                                   |
| Agachamento com Desenvolvimento com Halteres | Combina padrão de membros inferiores e desenvolvimento acima da cabeça                                                                                                | A classificação multigrupo é coerente como hipótese, mas precisa de validação do treinador                      |

### Ambiguidades preservadas

Continuam sem grupos atribuídos:

- `Remada Alta na Polia Baixa com Corda`
- `Levantamento Terra`
- `Remada Alta com Carga`

O nome isolado não define suficientemente a variação, a trajetória ou a intenção técnica. Não completar essas classificações por inferência.

### Decisões de segurança e próximos passos

1. Nenhuma classificação foi aprovada ou alterada nesta rodada.
2. Todas as entradas permanecem `reviewRequired: true` e `classificationBasis: COACH_RULE_PROPOSAL`.
3. A taxonomia não possui consumidor de runtime identificado no código atual; antes de integrá-la a volume, deve existir contrato explícito para grupos primários, secundários e critérios de contagem.
4. Não tratar grupo secundário como fração automática de série nem inferir séries equivalentes, intensidade, recuperação ou frequência semanal.
5. Próxima etapa: validação exercício a exercício pelo treinador, começando pelos itens sinalizados nesta tabela; registrar decisão, justificativa e evidência antes de qualquer aprovação.

## Terceira rodada — isoladores, membros superiores, CORE e condicionamento

### Classificações com boa coerência nominal, ainda não aprovadas

- Supinos e crucifixos: CHEST como alvo principal; sinergia de tríceps/ombros nos movimentos de empurrar.
- Roscas: BICEPS como alvo principal; variações martelo preservadas no mesmo grupo amplo porque o catálogo atual não separa braquial e braquiorradial.
- Extensora/flexora e panturrilhas: grupo principal compatível com o nome do equipamento/movimento.
- Encolhimentos: TRAPEZIUS como alvo principal.
- Abdominais, pranchas e Pallof Press: CORE como grupo principal, sem atribuir grupos adicionais apenas por estabilização.
- Mobilidade, alongamento e esteira: categorias separadas de resistência, sem grupos musculares para contagem de séries de hipertrofia.

### Pontos que exigem validação

| Exercício / família                                         | Questão técnica                                                                                                                       | Encaminhamento                                                                                            |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Elevação Frontal com Halteres                               | CHEST aparece como secundário; a contribuição do peitoral não deve ser presumida como estímulo relevante                              | Confirmar se CHEST deve ser removido dos grupos secundários                                               |
| Tríceps Paralelas no Gráviton e Tríceps Mergulho na Cadeira | A participação de peitoral e ombros depende da inclinação do tronco, amplitude e estratégia de execução                               | Manter pendente e validar a técnica efetivamente usada                                                    |
| Tríceps na parede                                           | O nome não define claramente posição corporal, trajetória ou variação                                                                 | Solicitar descrição/foto da execução antes de confirmar                                                   |
| Face Pull e Crucifixo Inverso                               | SHOULDERS, TRAPEZIUS e BACK são grupos amplos; a contribuição muda com rotação externa, retração escapular e trajetória dos cotovelos | Não converter os grupos secundários em volume equivalente sem critério aprovado                           |
| Abdominal com Rodinha e Pranchas                            | Ombros e musculatura dorsal podem estabilizar, mas isso não significa automaticamente volume direto desses grupos                     | Preservar CORE como classificação principal; não adicionar sinergistas por mera estabilização             |
| Abdominal Escalador                                         | Pode combinar demanda de CORE e condicionamento cardiovascular                                                                        | Confirmar se a categoria CORE atende ao uso pretendido ou se precisa de categoria funcional específica    |
| Corda Naval Unilateral, Burpee e Swing Kettlebell           | Estão em FUNCTIONAL sem grupos musculares atribuídos                                                                                  | Tratar como exposição de condicionamento separada; não misturar automaticamente com séries de hipertrofia |

### Conclusão da rodada

As classificações isoladoras são, em geral, coerentes com os nomes, mas continuam propostas. Os itens listados acima exigem validação da execução real e da semântica que o produto pretende dar a grupo secundário. Nenhuma entrada foi aprovada ou modificada nesta rodada.

## Matriz individual de aprovação — 50 exercícios com grupos secundários ou primários indefinidos

Esta matriz foi extraída diretamente de `EXERCISE_MUSCLE_TAXONOMY`. Os grupos abaixo são as propostas atuais do código, não decisões aprovadas. A coluna de decisão permanece pendente para preenchimento pelo treinador. A ausência de grupos (`—`) é intencional nos três exercícios sem descrição suficiente.

| Exercício (nome-fonte)                                      | Primários propostos   | Secundários propostos    | Decisão do treinador            |
| ----------------------------------------------------------- | --------------------- | ------------------------ | ------------------------------- |
| Supino Máquina (Pegada Pronada)                             | CHEST                 | TRICEPS, SHOULDERS       | Pendente                        |
| Supino Inclinado com Halteres                               | CHEST                 | TRICEPS, SHOULDERS       | Pendente                        |
| Supino Reto com Halteres                                    | CHEST                 | TRICEPS, SHOULDERS       | Pendente                        |
| Supino Reto com Barra Reta                                  | CHEST                 | TRICEPS, SHOULDERS       | Pendente                        |
| Flexão de Braços                                            | CHEST                 | TRICEPS, SHOULDERS, CORE | Pendente                        |
| Flexão de Braço (Pegada Fechada)                            | TRICEPS               | CHEST, SHOULDERS         | Pendente                        |
| Tríceps Paralelas no Gráviton                               | TRICEPS               | CHEST, SHOULDERS         | Pendente                        |
| Tríceps Mergulho na Cadeira                                 | TRICEPS               | CHEST, SHOULDERS         | Pendente                        |
| Tríceps na parede                                           | TRICEPS               | CHEST, SHOULDERS         | Pendente                        |
| Puxada Aberta Barra reta                                    | BACK                  | BICEPS, TRAPEZIUS        | Pendente                        |
| Puxada Fechada barra reta                                   | BACK                  | BICEPS                   | Pendente                        |
| Puxada Neutra triângulo                                     | BACK                  | BICEPS                   | Pendente                        |
| Pulldown Barra Aberta                                       | BACK                  | BICEPS                   | Pendente                        |
| Remada Máquina (Pegada Neutra)                              | BACK                  | BICEPS, TRAPEZIUS        | Pendente                        |
| Remada Baixa na Polia Baixa (Pegada Supinada)               | BACK                  | BICEPS                   | Pendente                        |
| Remada Unilateral com Halteres no Banco Inclinado (Serrote) | BACK                  | BICEPS, TRAPEZIUS        | Pendente                        |
| Remada Curvada com Barra Reta (Pegada Pronada)              | BACK                  | BICEPS, TRAPEZIUS        | Pendente                        |
| Remada Curvada com Carga (Pegada Neutra)                    | BACK                  | BICEPS, TRAPEZIUS        | Pendente                        |
| Pullover na Cadeira com Carga                               | BACK                  | CHEST                    | Pendente                        |
| Desenvolvimento com Halteres Sentado                        | SHOULDERS             | TRICEPS                  | Pendente                        |
| Desenvolvimento Arnold Sentado                              | SHOULDERS             | TRICEPS                  | Pendente                        |
| Desenvolvimento Barra Reta                                  | SHOULDERS             | TRICEPS                  | Pendente                        |
| Elevação Frontal com Halteres                               | SHOULDERS             | CHEST                    | Pendente                        |
| Face Pull                                                   | SHOULDERS             | TRAPEZIUS, BACK          | Pendente                        |
| Crucifixo Inverso no Banco Inclinado                        | SHOULDERS             | BACK                     | Pendente                        |
| Agachamento Livre                                           | QUADRICEPS            | GLUTES, HAMSTRINGS, CORE | Pendente                        |
| Agachamento Livre com Barra                                 | QUADRICEPS            | GLUTES, HAMSTRINGS, CORE | Pendente                        |
| Agachamento Sumô com Barra                                  | QUADRICEPS, GLUTES    | HAMSTRINGS               | Pendente                        |
| Agachamento Búlgaro                                         | QUADRICEPS, GLUTES    | HAMSTRINGS, CORE         | Pendente                        |
| Agachamento com Desenvolvimento com Halteres                | QUADRICEPS, SHOULDERS | GLUTES, TRICEPS, CORE    | Pendente                        |
| Leg Press Horizontal                                        | QUADRICEPS            | GLUTES, HAMSTRINGS       | Pendente                        |
| Leg Press 45                                                | QUADRICEPS            | GLUTES, HAMSTRINGS       | Pendente                        |
| Stiff com Halteres                                          | HAMSTRINGS, GLUTES    | BACK, CORE               | Pendente                        |
| Stiff na Polia (Pés Apoiados na Anilha)                     | HAMSTRINGS, GLUTES    | BACK, CORE               | Pendente                        |
| Stiff com Carga                                             | HAMSTRINGS, GLUTES    | BACK, CORE               | Pendente                        |
| Elevação de Quadril                                         | GLUTES                | HAMSTRINGS, CORE         | Pendente                        |
| Elevação de Quadril Unilateral                              | GLUTES                | HAMSTRINGS, CORE         | Pendente                        |
| Passada com Halteres                                        | QUADRICEPS, GLUTES    | HAMSTRINGS, CORE         | Pendente                        |
| Passada em Avanço com Halteres                              | QUADRICEPS, GLUTES    | HAMSTRINGS, CORE         | Pendente                        |
| Afundo                                                      | QUADRICEPS, GLUTES    | HAMSTRINGS, CORE         | Pendente                        |
| Afundo Alternado com Salto                                  | QUADRICEPS, GLUTES    | HAMSTRINGS, CORE         | Pendente                        |
| Remada Baixa na Polia Baixa (Pegada Neutra)                 | BACK                  | BICEPS, TRAPEZIUS        | Pendente                        |
| Remada Alta na Polia Baixa com Corda                        | —                     | —                        | Pendente — descrever execução   |
| Elevação de Quadril apoiando banco nas costas               | GLUTES                | HAMSTRINGS, CORE         | Pendente                        |
| Levantamento Terra                                          | —                     | —                        | Pendente — especificar variação |
| Agachamento Isométrico na Parede                            | QUADRICEPS            | GLUTES, CORE             | Pendente                        |
| Remada Curvada com Halteres (Pegada Neutra)                 | BACK                  | BICEPS, TRAPEZIUS        | Pendente                        |
| Ativação de Glúteo com Elevação Pélvica                     | GLUTES                | HAMSTRINGS, CORE         | Pendente                        |
| Remada Alta com Carga                                       | —                     | —                        | Pendente — descrever execução   |
| Desenvolvimento com Carga                                   | SHOULDERS             | TRICEPS                  | Pendente                        |

### Regras para preencher a decisão

- **Aprovar:** manter exatamente os grupos propostos, com justificativa técnica registrada.
- **Ajustar:** informar os grupos primários/secundários finais e registrar o motivo.
- **Rejeitar secundário:** remover o grupo secundário quando for apenas estabilização incidental ou não representar o critério de classificação definido.
- **Pedir detalhe:** manter sem grupos até obter vídeo, foto ou descrição objetiva da execução.
- **Não aplicável:** reservar para exercícios de condicionamento, mobilidade e alongamento, que não devem ser forçados a uma classificação de séries de hipertrofia.

Nenhuma linha desta matriz altera o código ou libera contagem. A aprovação exige decisão explícita do treinador e atualização rastreável da taxonomia/testes.

## Matriz individual complementar - 72 exercicios de grupo unico e categorias especificas

Esta matriz complementa a matriz de 50 itens acima e cobre as 72 entradas restantes da taxonomia. Grupos e categorias sao propostas atuais do codigo, nao aprovacoes. Mesmo os exercicios com um unico grupo permanecem pendentes de decisao do treinador.

| Exercicio (nome-fonte)                           | Categoria  | Classificacao proposta                                 | Decisao do treinador |
| ------------------------------------------------ | ---------- | ------------------------------------------------------ | -------------------- |
| Crucifixo com Halteres                           | RESISTANCE | Primario: CHEST                                        | Pendente             |
| Crucifixo na Polia Média                         | RESISTANCE | Primario: CHEST                                        | Pendente             |
| Tríceps Invertido na Polia com Barra             | RESISTANCE | Primario: TRICEPS                                      | Pendente             |
| Tríceps Francês com Halteres                     | RESISTANCE | Primario: TRICEPS                                      | Pendente             |
| Tríceps Coice com Halteres                       | RESISTANCE | Primario: TRICEPS                                      | Pendente             |
| Tríceps Unilateral na Polia Alta (Pegada Neutra) | RESISTANCE | Primario: TRICEPS                                      | Pendente             |
| Rosca Direta com Halteres                        | RESISTANCE | Primario: BICEPS                                       | Pendente             |
| Rosca Direta na Polia (Barra Reta)               | RESISTANCE | Primario: BICEPS                                       | Pendente             |
| Rosca Martelo com Halteres                       | RESISTANCE | Primario: BICEPS                                       | Pendente             |
| Rosca Martelo Alternada com Halteres             | RESISTANCE | Primario: BICEPS                                       | Pendente             |
| Rosca Direta 21 na Polia Baixa                   | RESISTANCE | Primario: BICEPS                                       | Pendente             |
| Rosca Direta 21 com Halteres                     | RESISTANCE | Primario: BICEPS                                       | Pendente             |
| Rosca Concentrada                                | RESISTANCE | Primario: BICEPS                                       | Pendente             |
| Elevação Lateral com Halteres                    | RESISTANCE | Primario: SHOULDERS                                    | Pendente             |
| Elevação Frontal na Polia com Corda              | RESISTANCE | Primario: SHOULDERS                                    | Pendente             |
| Elevação Lateral Sentado com Halteres            | RESISTANCE | Primario: SHOULDERS                                    | Pendente             |
| Encolhimento de Ombros com Barra na Polia        | RESISTANCE | Primario: TRAPEZIUS                                    | Pendente             |
| Encolhimento de Ombros com Halteres              | RESISTANCE | Primario: TRAPEZIUS                                    | Pendente             |
| Remada Alta na Polia Baixa com Barra Reta        | RESISTANCE | Primario: SHOULDERS, TRAPEZIUS                         | Pendente             |
| Cadeira Extensora                                | RESISTANCE | Primario: QUADRICEPS                                   | Pendente             |
| Cadeira Extensora Unilateral                     | RESISTANCE | Primario: QUADRICEPS                                   | Pendente             |
| Cadeira Flexora                                  | RESISTANCE | Primario: HAMSTRINGS                                   | Pendente             |
| Cadeira Flexora Unilateral                       | RESISTANCE | Primario: HAMSTRINGS                                   | Pendente             |
| Flexão de Joelhos com Caneleiras                 | RESISTANCE | Primario: HAMSTRINGS                                   | Pendente             |
| Abdução de Quadril Máquina                       | RESISTANCE | Primario: GLUTES                                       | Pendente             |
| Panturrilha no Step                              | RESISTANCE | Primario: CALVES                                       | Pendente             |
| Panturrilha no Leg Press Horizontal              | RESISTANCE | Primario: CALVES                                       | Pendente             |
| Panturrilha no Leg Press 45                      | RESISTANCE | Primario: CALVES                                       | Pendente             |
| Panturrilha inclinada na parede                  | RESISTANCE | Primario: CALVES                                       | Pendente             |
| Abdominal Prancha Isométrica                     | CORE       | CORE (categoria especifica)                            | Pendente             |
| Abdominal Supra Solo                             | CORE       | CORE (categoria especifica)                            | Pendente             |
| Abdominal Infra com as Pernas Flexionadas        | CORE       | CORE (categoria especifica)                            | Pendente             |
| Abdominal Canivete Alternado                     | CORE       | CORE (categoria especifica)                            | Pendente             |
| Abdominal Oblíquo pernas elevada                 | CORE       | CORE (categoria especifica)                            | Pendente             |
| Abdominal Oblíquo Alternado                      | CORE       | CORE (categoria especifica)                            | Pendente             |
| Abdominal Bicicleta                              | CORE       | CORE (categoria especifica)                            | Pendente             |
| Abdominal Dead Bug                               | CORE       | CORE (categoria especifica)                            | Pendente             |
| Abdominal Escalador                              | CORE       | CORE (categoria especifica)                            | Pendente             |
| Abdominal com Rodinha Solo com Apoio             | CORE       | CORE (categoria especifica)                            | Pendente             |
| Abdominal Tesoura                                | CORE       | CORE (categoria especifica)                            | Pendente             |
| Abdominal Oblíquo Barra Fixa                     | CORE       | CORE (categoria especifica)                            | Pendente             |
| Abdominal Infra Paralelas com Pernas Estendidas  | CORE       | CORE (categoria especifica)                            | Pendente             |
| Pallof Press                                     | CORE       | CORE (categoria especifica)                            | Pendente             |
| Prancha Invertida                                | CORE       | CORE (categoria especifica)                            | Pendente             |
| Prancha Isométrica Lateral Baixa                 | CORE       | CORE (categoria especifica)                            | Pendente             |
| Prancha Dinâmica                                 | CORE       | CORE (categoria especifica)                            | Pendente             |
| Esteira com inclinação                           | CARDIO     | CARDIO - fora da contagem de series de hipertrofia     | Pendente             |
| Esteira Sprint                                   | CARDIO     | CARDIO - fora da contagem de series de hipertrofia     | Pendente             |
| Corrida Estacionária                             | CARDIO     | CARDIO - fora da contagem de series de hipertrofia     | Pendente             |
| Corda Naval Unilateral                           | FUNCTIONAL | FUNCTIONAL - fora da contagem de series de hipertrofia | Pendente             |
| Burpee                                           | FUNCTIONAL | FUNCTIONAL - fora da contagem de series de hipertrofia | Pendente             |
| Swing Kettlebell                                 | FUNCTIONAL | FUNCTIONAL - fora da contagem de series de hipertrofia | Pendente             |
| Mobilidade de Ombro I                            | MOBILITY   | MOBILITY - fora da contagem de series de hipertrofia   | Pendente             |
| Mobilidade de Escápula I                         | MOBILITY   | MOBILITY - fora da contagem de series de hipertrofia   | Pendente             |
| Mobilidade de Escápula IX                        | MOBILITY   | MOBILITY - fora da contagem de series de hipertrofia   | Pendente             |
| Mobilidade de Quadril Dinâmico                   | MOBILITY   | MOBILITY - fora da contagem de series de hipertrofia   | Pendente             |
| Alongamento de Peitoral Espaldar                 | STRETCHING | STRETCHING - fora da contagem de series de hipertrofia | Pendente             |
| Alongamento Dorsal Espaldar II                   | STRETCHING | STRETCHING - fora da contagem de series de hipertrofia | Pendente             |
| Alongamento de Quadríceps I                      | STRETCHING | STRETCHING - fora da contagem de series de hipertrofia | Pendente             |
| Alongamento de Posterior I                       | STRETCHING | STRETCHING - fora da contagem de series de hipertrofia | Pendente             |
| Alongamento de Peitoral e Ombros                 | STRETCHING | STRETCHING - fora da contagem de series de hipertrofia | Pendente             |
| Alongamento de Dorsais I                         | STRETCHING | STRETCHING - fora da contagem de series de hipertrofia | Pendente             |
| Alongamento de Ombros                            | STRETCHING | STRETCHING - fora da contagem de series de hipertrofia | Pendente             |
| Abdominal Oblíquo Unilateral                     | CORE       | CORE (categoria especifica)                            | Pendente             |
| Rosca Alternada Banco Inclinado                  | RESISTANCE | Primario: BICEPS                                       | Pendente             |
| Perdigueiro Alternado                            | CORE       | CORE (categoria especifica)                            | Pendente             |
| Rosca Direta Barra Reta                          | RESISTANCE | Primario: BICEPS                                       | Pendente             |
| Tríceps na Polia com Barra Reta                  | RESISTANCE | Primario: TRICEPS                                      | Pendente             |
| Rosca Direta                                     | RESISTANCE | Primario: BICEPS                                       | Pendente             |
| Rosca Direta Unilateral                          | RESISTANCE | Primario: BICEPS                                       | Pendente             |
| Elevação Frontal com Carga                       | RESISTANCE | Primario: SHOULDERS                                    | Pendente             |
| Elevação Lateral com Carga                       | RESISTANCE | Primario: SHOULDERS                                    | Pendente             |

### Criterio de revisao

- **RESISTANCE:** confirmar o grupo primario e se o nome/variacao descreve suficientemente a execucao.
- **CORE:** confirmar a categoria CORE sem converter estabilizacao incidental em grupos musculares adicionais.
- **CARDIO, FUNCTIONAL, MOBILITY e STRETCHING:** confirmar a categoria e manter fora da contagem de series de hipertrofia, salvo regra de produto explicitamente definida e aprovada.
- **Todos os 72 itens:** a coluna de decisao permanece pendente; nenhuma classificacao foi homologada por esta extracao.

A matriz totaliza 122/122 exercicios-fonte: 50 itens na matriz anterior e 72 nesta matriz complementar. A aprovacao deve ser explicita, rastreavel e independente da homologacao dos mapas de sessao.

## Pesquisa externa dos tres exercicios sem classificacao (26/11/2026)

A pesquisa externa ajuda a reduzir a ambiguidade, mas nao substitui a confirmacao da execucao presente nos PDFs. Nenhuma classificacao foi aplicada ao codigo nesta etapa.

### Remada Alta na Polia Baixa com Corda

- Correspondencia provavel: cable upright row / rope upright row, desde que a corda seja puxada verticalmente junto ao tronco, com cotovelos conduzindo o movimento.
- Grupos provaveis: primarios deltoide lateral e trapezio superior; assistentes deltoide anterior e flexores do cotovelo (incluindo biceps).
- Confianca: alta para essa execucao; validar por imagem ou video do exercicio-fonte.
- Referencias: PureGym, "Cable Upright Row" (https://www.puregym.com/exercises/arms-and-shoulders/upright-rows/cable-upright-row/); WorkoutCard, "Wide Rope Cable Upright Row" (https://workoutcard.com/library/cable-upright-row); estudo de movimentos de puxada, Journal of Functional Morphology and Kinesiology (https://www.mdpi.com/2411-5142/2/3/33).

### Levantamento Terra

- O nome isolado nao define a variacao: convencional, sumo, romeno, pernas estendidas e trap bar possuem demandas diferentes.
- Para o convencional, fontes de referencia apontam extensao de quadril e joelho; gluteo maximo e quadriceps como motores principais, isquiotibiais/adutores como sinergistas e eretores da espinha/CORE como estabilizadores. A ativacao relativa muda entre variantes.
- Decisao: manter sem classificacao ate confirmar a variante do inventario; nao converter estabilizacao isometrica automaticamente em serie direta de hipertrofia.
- Referencias: ACE Fitness, "How to Deadlift" (https://www.acefitness.org/continuing-education/prosource/september-2015/5579/technique-series-how-to-deadlift/); revisao sistematica de EMG, PLOS ONE (https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0229507); repositorio UNESP, "Analise da atividade muscular em diferentes tipos de levantamento terra" (https://repositorio.unesp.br/entities/publication/dd3ba335-9348-42d9-94b0-a8f3c4f283c9).

### Remada Alta com Carga

- Correspondencia provavel: upright row com barra, halteres ou kettlebell, se a carga for elevada verticalmente junto ao corpo com cotovelos conduzindo o movimento.
- Grupos provaveis: primarios deltoide lateral e trapezio superior; assistentes deltoide anterior e biceps/braquial.
- Confianca: media-alta para o padrao de remada vertical; o equipamento e a tecnica nao estao especificados no nome-fonte.
- Referencias: Training.fit, "Remada alta com halteres" (https://training.fit/pt-br/exercicio/remada-alta-com-halteres/); Hercules Gym, "Remada alta com barra" (https://www.hercules-gym.com/pt/exercises/barbell-upright-rows); UOL VivaBem, "Remada alta com kettlebell" (https://www.uol.com.br/vivabem/noticias/redacao/2019/06/19/remada-alta-com-kettlebell-como-fazer-o-movimento-eficiente-para-os-ombros.htm).

### Limites e decisao

- As classificacoes acima sao hipoteses fundamentadas na literatura e em descricoes de execucao, nao aprovacao do treinador.
- A remada alta com corda e a remada alta com carga podem compartilhar grupos provaveis, mas nao devem ser consolidadas como equivalentes sem verificar trajetoria, implemento, pegada e amplitude.
- O levantamento terra permanece sem grupos ate identificar a variante exata.
- Nao alterar taxonomia, nao liberar calculo de volume e manter reviewRequired: true ate decisao explicita do treinador.

## Cruzamento com 16 fichas adicionais do MFIT (26/11/2026)

Os 16 PDFs adicionais foram baixados e o texto foi extraído. A extração não retornou figuras/imagens nem permitiu validar visualmente a trajetória dos movimentos.

- PDF 11 (e85pojbmkge.pdf), rotina Hipertrofia-Avançado-ABCD 2, bloco Inferiores Posterior + Ombro: Remada Alta na Polia Baixa com Corda, 3x15. O pegador corda está confirmado pelo nome; a trajetória vertical ainda não foi vista.
- PDF 12 (aqgqd5n1uw5.pdf), rotina Hipertrofia-Avançado-ABCDE 2, bloco Superiores: Ombros + Core + HIIT: Remada Alta na Polia Baixa com Barra Reta, 4x10-12. O implemento barra reta está confirmado pelo nome; não consolidar automaticamente com a versão de corda sem confirmar execução.
- PDF 16 (qh4yjof0xsm.pdf), rotina Treino em Casa, bloco Costas e Biceps: Remada Alta com Carga, 3 séries por 30s. Implemento e trajetória não especificados.
- PDF 12, bloco Full Body Funcional: Potência & Metabólico: Levantamento Terra, 5x6-8. Variante não especificada (convencional, sumô, romeno, pernas estendidas ou trap bar).

Conclusão: a corda e a barra reta reduzem a ambiguidade do equipamento nas duas remadas da polia, mas não comprovam o padrão cinemático. Remada Alta com Carga continua sem implemento definido e Levantamento Terra continua sem variante definida. Manter todas as linhas pendentes, sem alterar taxonomia, sem reviewRequired:false e sem cálculo de volume. Os outros 12 PDFs foram cruzados e não acrescentaram evidência específica para esses quatro nomes.

## Aprovação explícita do treinador — remadas altas na polia (26/11/2026)

O treinador confirmou explicitamente a manutenção das classificações propostas para as duas variantes abaixo. Esta decisão substitui o estado pendente registrado nas seções históricas anteriores e na matriz inicial.

| Exercício                                 | Grupos primários no modelo                                                                    | Grupo secundário no modelo | Estado                  |
| ----------------------------------------- | --------------------------------------------------------------------------------------------- | -------------------------- | ----------------------- |
| Remada Alta na Polia Baixa com Corda      | SHOULDERS (ênfase proposta: deltoide lateral), TRAPEZIUS (ênfase proposta: trapézio superior) | BICEPS                     | Aprovado pelo treinador |
| Remada Alta na Polia Baixa com Barra Reta | SHOULDERS (ênfase proposta: deltoide lateral), TRAPEZIUS (ênfase proposta: trapézio superior) | BICEPS                     | Aprovado pelo treinador |

**Limite do modelo atual:** `MuscleGroup` possui `SHOULDERS` e não separa deltoide lateral de anterior. Por isso, a ênfase anatômica aprovada fica registrada neste documento, enquanto o código usa o grupo amplo `SHOULDERS`. O deltoide anterior não foi duplicado como grupo secundário, pois isso colidiria com o mesmo grupo amplo. O bíceps é o único grupo secundário representável sem duplicidade.

No código, as duas entradas agora usam `classificationBasis: 'COACH_APPROVED'` e `reviewRequired: false`. Isso representa somente a aprovação destas duas classificações, não a aprovação global da taxonomia nem a liberação de cálculo de volume. `Remada Alta com Carga` e `Levantamento Terra` permanecem sem grupos atribuídos e com revisão pendente.

A aprovação de classificação muscular não aprova mapas de sessão, equivalência de séries, critérios de volume, intensidade, recuperação, sobreposição ou frequência. A taxonomia continua sem consumidor de runtime identificado; qualquer integração futura exige contrato semântico e validação próprios.

## Quarta rodada — cobertura e qualidade do inventário (26/11/2026)

Auditoria automatizada de `docs/MFIT_EXERCISE_INVENTORY.md`, `data/mfit-source/01.pdf` a `16.pdf` e `EXERCISE_MUSCLE_TAXONOMY`:

- Os 16 PDFs fonte estão presentes localmente.
- Inventário: 455 ocorrências em 45 sessões e 122 nomes distintos.
- Taxonomia: 122 entradas, cobertura 122/122, sem nomes ausentes ou duplicatas após normalização.
- Estado: 2 entradas `COACH_APPROVED`; 120 entradas `COACH_RULE_PROPOSAL` com `reviewRequired=true`. Nenhuma aprovação adicional foi inferida nesta rodada.
- Permanecem sem grupos, intencionalmente, `Remada Alta na Polia Baixa com Corda`, `Levantamento Terra` e `Remada Alta com Carga`, pois o nome-fonte não define a execução/ênfase com segurança.
- Inventário contém uma ocorrência sem série/repetição legível: `Panturrilha no Leg Press Horizontal`, PDF 01 / EMG-001. Decisão de 26/11/2026: desconsiderar o campo `0 kg`, pois não representa carga prescrita. Não preencher séries/repetições por inferência.
- Foram encontrados 66 itens com intervalo de 10 s e anotação de exercício combinado. Preservar a estrutura original e não somar exercícios combinados como séries equivalentes sem regra aprovada.

### Inconsistência de metadados identificada — EMG-003

O PDF 03 e o JSON de inventário indicam `Emagrecimento / Iniciante / Fullbody`; a matriz técnica também classifica o objetivo como Emagrecimento. No banco, `Protocol` e `ProtocolVersion` estão nomeados como `Condicionamento Físico - Iniciante - Fullbody 1` e o objetivo está `CONDITIONING`, enquanto `ProtocolSeries.name` está como `Emagrecimento - Iniciante - Fullbody 1`. Esta divergência não foi corrigida: requer decisão explícita do treinador, pois altera objetivo/classificação do produto e não é apenas cosmética.

### Conclusão desta rodada

A cobertura nominal do inventário está completa. A homologação dos mapas de sessões já estava concluída e não foi repetida. A homologação exercício-a-exercício permanece parcial: 120/122 entradas ainda aguardam decisão explícita do treinador. A taxonomia não deve alimentar cálculo de volume ou agenda semanal até haver contrato de grupos primários/secundários e aprovação de intensidade/recuperação.

## Aprovação global da taxonomia pelo treinador (26/11/2026)

O treinador confirmou explicitamente que est? tudo aprovado, em resposta ? pend?ncia de revis?o das 120 classifica??es restantes. A aprova??o foi aplicada ?s 120 entradas COACH_RULE_PROPOSAL, elevando a taxonomia para **122/122 entradas COACH_APPROVED e reviewRequired=false**. As duas classifica??es aprovadas anteriormente foram preservadas.

A aprova??o valida as categorias e os grupos musculares atualmente registrados no cat?logo. N?o foram inventados grupos para nomes cuja descri??o-fonte n?o permite identifica??o segura: Levantamento Terra e Remada Alta com Carga permanecem com primaryGroups=[] e secondaryGroups=[], agora com aprova??o expl?cita da aus?ncia de atribui??o. A remada alta na polia com corda j? possui classifica??o aprovada anteriormente e permanece inalterada.

A ocorrencia Panturrilha no Leg Press Horizontal do PDF 01 continua com series/repeticoes ilegiveis; por decisao do treinador, o campo de carga 0 kg deve ser desconsiderado e nao representa carga prescrita. Nao inferir series ou repeticoes.

Implementa??o: as tr?s f?bricas resistance, core e conditioning agora geram COACH_APPROVED e reviewRequired=false. Teste atualizado para exigir 122 entradas, todas aprovadas, preservando nomes amb?guos sem grupos. Valida??o: 7 su?tes direcionadas, 60 testes aprovados. Nenhuma escrita no banco de dados foi realizada nesta etapa.
