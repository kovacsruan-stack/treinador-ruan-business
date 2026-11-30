# Política de cálculo de volume muscular — v1 (descritivo)

**Status:** regra técnica implementada como cálculo descritivo; não autoriza prescrição, ajuste de treino ou publicação de protocolos.  
**Escopo:** contagem de séries prescritas por grupo muscular a partir da taxonomia aprovada e de dados de séries legíveis na fonte.

## 1. Conceitos

- **Série direta:** série de exercício cujo grupo consta em `primaryGroups` na taxonomia aprovada. Cada série prescrita é contabilizada integralmente para cada grupo primário declarado.
- **Exposição indireta:** série cujo grupo consta em `secondaryGroups`. É exibida separadamente e não é convertida em fração de série.
- **Volume prescrito:** quantidade de séries registrada na ficha. Não equivale automaticamente a série efetiva, estímulo hipertrófico, proximidade da falha ou dose individual adequada.
- **Grupo muscular:** unidade anatômica da taxonomia. `FULL_BODY` é marcador de divisão/sessão, não grupo anatômico para somatório.

## 2. Regra de contagem

1. Para cada exercício elegível, ler o número de séries explicitamente prescrito.
2. Somar `prescribedSets` em `directSets` para cada grupo primário aprovado.
3. Somar o mesmo `prescribedSets` em `indirectSets` para cada grupo secundário aprovado.
4. Não aplicar coeficiente automático (por exemplo, 0,5) às séries indiretas. Manter direta e indireta em colunas distintas para evitar falsa precisão e dupla interpretação.
5. Um exercício com mais de um grupo primário recebe o número integral de séries em cada grupo primário indicado. Os totais são por músculo e não devem ser somados entre músculos como se fossem séries únicas do treino.
6. Exercícios compostos são contabilizados conforme os grupos já aprovados na taxonomia; não inferir novos sinergistas.

## 3. Elegibilidade e exclusões

- Categorias `RESISTANCE` e `CORE` entram na contagem de séries prescritas.
- `CARDIO`, `FUNCTIONAL`, `MOBILITY` e `STRETCHING` ficam fora do volume de séries resistidas; devem ter métricas próprias (tempo, distância, duração ou repetições) quando disponíveis.
- Cada exercício em circuito, bi-set, superset ou alternância permanece uma linha independente. O intervalo curto (inclusive 10 s) não funde duas prescrições em uma única série e não autoriza multiplicar ou dividir séries.
- Isometrias entram somente quando a fonte informa número de séries/bouts; a duração deve permanecer como atributo separado. Repetições ou tempo isolados não podem ser convertidos em número de séries.
- Aquecimento só pode ser excluído se a fonte o identificar como aquecimento; não deduzir isso pelo nome ou posição.

## 4. Bloqueios obrigatórios

O resultado completo fica `BLOCKED` (sem totais parciais publicados) se qualquer exercício elegível tiver:

- número de séries ausente, ilegível, zero ou não inteiro;
- classificação sem aprovação explícita ou com revisão pendente;
- grupos primários e secundários vazios;
- grupo `FULL_BODY`, duplicidade de grupo ou sobreposição entre primários e secundários.

Não converter `0 kg` em carga prescrita. O campo de carga não altera a contagem de séries e, no caso da panturrilha EMG-001, foi explicitamente desconsiderado pelo treinador. A série/repetição ausente continua sendo bloqueio.

## 5. O que esta política NÃO calcula

Não calcula séries efetivas, tonelagem, volume relativo por massa corporal, intensidade, RIR/RPE, proximidade da falha, estímulo por amplitude, fadiga, recuperação, sobreposição temporal, frequência semanal, dose ótima ou prontidão para nova sessão. Esses cálculos exigem dados e regras profissionais adicionais. Também não gera calendário ou prescrição.

## 6. Exemplo de leitura

Três séries de supino com `CHEST` primário e `TRICEPS`/`SHOULDERS` secundários produzem:

| Grupo   | Séries diretas | Exposição indireta |
| ------- | -------------: | -----------------: |
| Peito   |              3 |                  0 |
| Tríceps |              0 |                  3 |
| Ombros  |              0 |                  3 |

Se houver também duas séries diretas de tríceps isolado, tríceps passa a 2 diretas + 3 indiretas; não se transforma automaticamente em 3,5 ou 5 séries efetivas.

## 7. Implementação

- `src/modules/catalog/domain/muscle-volume.policy.ts`: cálculo puro, sem I/O, persistência ou efeitos colaterais.
- `src/modules/catalog/domain/muscle-volume.policy.spec.ts`: testes de contagem, exclusão, bloqueios e exercícios combinados.
- A função retorna `READY` apenas quando todos os exercícios elegíveis são válidos. Se algum falhar, retorna `BLOCKED` e `totals=[]`.
- Esta implementação não foi ligada ao fluxo comercial, à triagem, à geração de agenda ou à publicação.
