# EMG-003 ? decis?o de classifica??o

**Data:** 26/11/2026  
**Status:** confirmada pelo treinador

## Classifica??o aprovada

- Objetivo principal: Condicionamento F?sico (`CONDITIONING`).
- Objetivo secund?rio: Emagrecimento (`WEIGHT_LOSS`).
- N?vel: Iniciante.
- Divis?o: Fullbody, uma sess?o/ciclo.
- Nome can?nico: `Condicionamento F?sico e Emagrecimento - Iniciante - Fullbody 1`.

## Persist?ncia

`Protocol`, `ProtocolSeries` e `ProtocolVersion` foram alinhados no nome. `Protocol.objective` e `ProtocolSeries.objective` permanecem `CONDITIONING`; `ProtocolSeries.trackKey=WEIGHT_LOSS_BEGINNER` foi preservado como agrupamento comercial. A descri??o de `Protocol` e `ProtocolVersion` explicita a hierarquia dos objetivos. O schema n?o possui campo pr?prio para objetivo secund?rio; n?o foi criada migra??o.

## Integridade e limites

A atualiza??o foi executada em transa??o Serializable com valida??o pr?via dos IDs, nomes e status esperados. O PDF e o invent?rio de origem n?o foram alterados. Status de protocolo e vers?o permanecem `DRAFT`; `isCurrent=false`; produto e checkout permanecem desativados. Nenhuma URL MFIT, associa??o de produto, sess?o ou exerc?cio foi alterado.
