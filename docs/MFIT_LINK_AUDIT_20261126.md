# Auditoria dos links MFIT e do bloqueio do Treino Essencial

**Data:** 26/11/2026  
**Ambiente:** banco configurado no projeto `treinador-ruan-business`  
**Modo:** somente leitura (`findUnique` / `findMany`)  
**Escritas no banco:** 0  
**Links completos:** não foram exibidos nem alterados; comparação feita por presença, host e fingerprint SHA-256 truncado.

## 1. Conclusão executiva

**Os links MFIT estão cadastrados.** A auditoria encontrou 16 URLs preenchidas nos registros legados `Protocol.mfitAccessUrl`, 16 URLs preenchidas em `ProtocolVersion.mfitAccessUrl` e 16 URLs preenchidas nas versões das 16 séries. Todas usam HTTPS no host permitido `desafio.mfitpersonal.com.br`. Para cada protocolo, a URL da versão corresponde à URL legada (fingerprints iguais); os 16 fingerprints observados são distintos.

O bloqueio não é falta de cadastro das URLs. O bloqueio está na **associação do catálogo ao produto Treino Essencial e na elegibilidade/publicação das versões**.

## 2. Evidências do banco

| Verificação                                                 | Resultado |
| ----------------------------------------------------------- | --------: |
| Protocolos legados                                          |        16 |
| Protocolos com URL MFIT preenchida e host permitido         |     16/16 |
| Versões com URL MFIT preenchida e host permitido            |     16/16 |
| Séries cadastradas                                          |        16 |
| Versões das séries com URL MFIT preenchida e host permitido |     16/16 |
| Séries associadas ao `TREINO-ESSENCIAL`                     |      0/16 |
| Séries associadas ao `CLUBE-TREINADOR-RUAN`                 |     16/16 |
| Versões `PUBLISHED + APPROVED + isCurrent`                  |      0/16 |
| Protocolos legados `ACTIVE + APPROVED`                      |      0/16 |

O produto `TREINO-ESSENCIAL` está `DRAFT`, sem vínculos em `ProductProtocol` e sem vínculos em `ProductProtocolAccess`. As 16 séries estão atualmente associadas ao produto `CLUBE-TREINADOR-RUAN`, não ao Treino Essencial.

As 16 versões estão em `DRAFT`, `APPROVED` e `isCurrent = false`. A revisão (`APPROVED`) não equivale à publicação: o matcher e o repositório de triagem exigem versão `PUBLISHED`, aprovada e atual.

## 3. Integridade das URLs

- Campo legado `Protocol.mfitAccessUrl`: 16/16 preenchidos e aceitos pela validação de host.
- Campo canônico de versão `ProtocolVersion.mfitAccessUrl`: 16/16 preenchidos e aceitos pela validação de host.
- Os fingerprints de cada versão coincidem com os do respectivo protocolo legado, indicando que o valor foi espelhado sem divergência entre esses dois registros.
- Não foi necessário cadastrar, corrigir, copiar, regenerar ou sobrescrever nenhum link.
- A auditoria validou estrutura, HTTPS e host permitido; não realizou abertura/autenticação dos links dentro da plataforma MFIT. Portanto, não afirma que cada destino ainda esteja ativo ou que o conteúdo do treino esteja correto no MFIT.

## 4. Causa exata dos bloqueios do preflight

O preflight executado retornou 35 blockers:

1. `ESSENTIAL_PRODUCT_NOT_ACTIVE`: produto ainda está `DRAFT` (1).
2. `ESSENTIAL_HAS_NO_PROTOCOLS`: nenhum protocolo legado ou série está associado ao Treino Essencial (1).
3. `LEGACY_SPLIT_MISMATCH`: `CAS-001` tem `trainingSplit = ABC` no banco, enquanto a classificação técnica do código declara `ABCDE` (1).
4. `LEGACY_PROTOCOL_NOT_ACTIVE_AND_APPROVED`: os 16 protocolos legados permanecem `DRAFT` (16).
5. `PROTOCOL_WITHOUT_SINGLE_ELIGIBLE_VERSION`: as 16 versões não estão publicadas nem marcadas como atuais (16).

**Importante sobre o diagnóstico anterior:** a mensagem `PROTOCOL_WITHOUT_SINGLE_ELIGIBLE_VERSION` combina em uma única condição o estado da versão, a flag `isCurrent` e a validade da URL. Como as 16 URLs estão presentes e passam pela validação de host, neste snapshot o motivo real desse conjunto de 16 blockers é `status = DRAFT` e `isCurrent = false`, não ausência de link. O script atual pode produzir uma mensagem ambígua e deve ser refinado futuramente para separar `VERSION_NOT_PUBLISHED_OR_CURRENT` de `VERSION_MFIT_URL_MISSING_OR_UNSAFE`.

## 5. Por que a triagem não encontra protocolo hoje

O método `PrismaEssentialTriageRepository.tryAutoAssign` consulta `ProductProtocolAccess` usando o `productId` do item comprado. Para o Treino Essencial, essa consulta retorna zero séries porque não existe associação do produto. Mesmo que essa associação existisse, a consulta filtra as versões para `PUBLISHED`, `APPROVED` e `isCurrent = true`; hoje nenhuma das 16 versões satisfaz esse filtro.

Assim, o fluxo de triagem pós-pagamento está implementado no código, mas o catálogo atual não oferece candidatos elegíveis para uma atribuição automática. A resposta segura do matcher é manter a triagem aguardando revisão, sem conceder acesso arbitrário.

## 6. Próximas ações — sem execução automática

1. Definir quais das 16 séries/protocolos devem fazer parte do produto Treino Essencial. Não copiar automaticamente todas as séries do Clube: são produtos e escopos comerciais distintos.
2. Revisar a divergência técnica de `CAS-001` (`ABC` versus `ABCDE`) e confirmar o valor correto com base no conteúdo real do protocolo.
3. Homologar os protocolos e suas versões; somente após aprovação explícita, usar o fluxo de versionamento/publicação existente para marcar a versão vigente e publicada.
4. Criar a associação `TREINO-ESSENCIAL → séries aprovadas` em `ProductProtocolAccess`, preservando as associações atuais do Clube.
5. Executar novamente o preflight e testes de integração da triagem; confirmar que o matcher retorna exatamente um protocolo para cenários válidos e encaminha ambiguidades para revisão humana.
6. Só depois avaliar ativação comercial do produto e liberação de checkout, com os gates de pagamento, preço e entrega.

Nenhuma dessas ações de escrita, publicação ou ativação foi executada nesta auditoria.

## 7. Arquivos e código inspecionados

- `scripts/audit-essential-catalog.ts` — preflight de catálogo, executado em dry-run.
- `prisma/schema.prisma` — relações `Product`, `Protocol`, `ProtocolSeries`, `ProtocolVersion`, `ProductProtocolAccess` e `ProductProtocol`.
- `src/modules/triage/infrastructure/prisma-essential-triage.repository.ts` — submissão pós-pagamento e consulta de séries elegíveis.
- `src/modules/triage/domain/essential-protocol-matcher.ts` — regras de seleção determinística e validação de URL MFIT.

## Atualização — associação ao Treino Essencial (26/11/2026)

Após confirmação do responsável pelo produto de que todos os protocolos existentes pertencem ao Treino Essencial, foram associados os 16 registros de `ProtocolSeries` ao produto `TREINO-ESSENCIAL` por meio de `ProductProtocolAccess`.

- Inseridos: 16 vínculos.
- Total verificado no Treino Essencial: 16 séries.
- Códigos: CAS-001, EMG-001 a EMG-003 e HPA-001 a HPA-012.
- Associações existentes do `CLUBE-TREINADOR-RUAN`: preservadas (16).
- `requiredPreviousCompletion`: false nos novos vínculos, mantendo a regra de acesso sem progressão obrigatória.
- Produto permaneceu em `DRAFT`.
- Nenhuma versão foi publicada ou marcada como atual.
- Nenhum protocolo legado foi ativado.
- Nenhum link MFIT foi alterado.

### Validação após a associação

O preflight foi reexecutado em modo somente leitura. Resultado: 16 séries vinculadas; 51 blockers restantes. O blocker de ausência de protocolos foi eliminado. Permanecem os impedimentos de publicação/versão elegível, a divergência de divisão do CAS-001 (ABC no banco vs. ABCDE na classificação) e a necessidade de ativação comercial explícita do produto.

A mensagem do preflight que agrega publicação, versão atual e URL deve ser interpretada com a auditoria anterior: as URLs MFIT estão cadastradas e passaram pela validação estrutural de HTTPS/host permitido; o impedimento atual é o estado `DRAFT` e `isCurrent=false`, não ausência de link.

Testes focados executados após a associação:

- `prisma-essential-triage.assignment.spec.ts`
- `prisma-essential-triage.repository.spec.ts`
- `essential-protocol-matcher.spec.ts`

Resultado: 3 suítes aprovadas, 21 testes aprovados.

A associação foi a única alteração de dados. Não houve publicação, ativação, mudança de URLs, migração, deploy ou reinicialização da API.

## Revalidação P0 — 26/11/2026

Foi executado novamente `npm run catalog:essential:preflight` em `READ_ONLY_DRY_RUN`. Resultado: `TREINO-ESSENCIAL` permanece `DRAFT`, 16 séries vinculadas, 16 ProtocolVersion em `DRAFT/APPROVED/NOT_CURRENT`, zero publicação e zero escrita no banco. O preflight retornou exit code 2 e 51 blockers:

- 1 `ESSENTIAL_PRODUCT_NOT_ACTIVE`;
- 16 `SERIES_WITHOUT_SINGLE_PUBLISHED_VERSION`;
- 16 `LEGACY_PROTOCOL_NOT_ACTIVE_AND_APPROVED`;
- 16 `PROTOCOL_WITHOUT_SINGLE_ELIGIBLE_VERSION`;
- 1 `CLASSIFICATION_SPLIT_MISMATCH` e 1 `LEGACY_SPLIT_MISMATCH`, ambos referentes ao CAS-001.

A auditoria do mapa de sessões confirmou 16/16 protocolos com quantidade de sessões correspondente à classificação técnica e `reviewRequired=false` em todas as sessões mapeadas. Isso confirma consistência estrutural do mapa, não homologação profissional do conteúdo real dos treinos.

Testes direcionados executados: `prisma-essential-triage.assignment.spec.ts`, `prisma-essential-triage.repository.spec.ts`, `essential-protocol-matcher.spec.ts`, `protocol-classification.spec.ts`, `protocol-session-muscle-map.spec.ts` e `protocol-versioning.lifecycle.spec.ts`. Resultado: 6 suítes aprovadas, 52 testes aprovados.

Nenhuma alteração de banco, publicação de versão, ativação de protocolo/produto, mudança de link MFIT, habilitação de checkout, migração, deploy ou reinicialização de API foi realizada nesta revalidação.

### Decisão profissional pendente — CAS-001

- Banco / protocolo legado: `trainingSplit = ABC`.
- Classificação técnica / série / mapa de sessões: `trainingSplit = ABCDE`, com cinco sessões A–E.
- O conteúdo real do treino e a aprovação do treinador precisam determinar o valor canônico. Até essa confirmação, o CAS-001 não pode ser publicado nem selecionado para entrega automática.

### Próxima sequência segura

1. Homologar o conteúdo real de cada protocolo e a matriz de objetivo/local/nível/frequência, sem inferir frequência semanal pelo rótulo ABC/ABCD/ABCDE.
2. Confirmar explicitamente se CAS-001 deve ser ABC ou ABCDE e alinhar os metadados relacionados somente após essa decisão.
3. Executar a prévia de publicação com IDs de versões selecionadas e confirmar zero blockers por versão.
4. Após aprovação explícita, publicar versões elegíveis pelo serviço de versionamento existente, em transações auditáveis; não executar publicação em lote sem seleção aprovada.
5. Reexecutar preflight e testes de integração. Ativação comercial do produto e checkout permanecem decisões separadas.

### Revalidação P0 — decisão e alinhamento CAS-001 (2026-11-26)

O responsável técnico/profissional confirmou explicitamente `ABCDE` como divisão correta do CAS-001, com cinco sessões A–E. A decisão foi aplicada em transação Prisma com isolamento `Serializable`, usando precondições de identidade e estado para impedir alteração concorrente/inadvertida:

- `Protocol(CAS-001).trainingSplit`: `ABC` → `ABCDE`.
- `ProtocolSeries(CAS-001).trainingSplit`: `ABC` → `ABCDE`.
- A versão 1 permanece `DRAFT`, `APPROVED`, `isCurrent=false`; nenhum status de publicação foi alterado.
- Protocolo legado permanece `DRAFT` e `APPROVED`.
- Nenhuma URL MFIT, associação de produto, preço, produto, checkout ou acesso de cliente foi alterado nesta etapa.

Verificação pós-transação confirmou ambos os metadados como `ABCDE`. O mapa técnico já possuía cinco sessões A–E, portanto não precisou de alteração.

#### Preflight após alinhamento

`npm run catalog:essential:preflight` executado em modo `READ_ONLY_DRY_RUN`: **49 blockers**, sem warnings. Foram removidos os dois blockers de divergência de divisão (`CLASSIFICATION_SPLIT_MISMATCH` e `LEGACY_SPLIT_MISMATCH`). Permanecem:

- 1 `ESSENTIAL_PRODUCT_NOT_ACTIVE` — produto continua `DRAFT` por decisão explícita.
- 16 `SERIES_WITHOUT_SINGLE_PUBLISHED_VERSION` — versões permanecem `DRAFT/APPROVED/NOT_CURRENT`.
- 16 `LEGACY_PROTOCOL_NOT_ACTIVE_AND_APPROVED` — protocolos legados continuam `DRAFT`.
- 16 `PROTOCOL_WITHOUT_SINGLE_ELIGIBLE_VERSION` — nenhuma versão publicada/current elegível.

**Segurança do escopo:** não houve publicação de versão, ativação de protocolo/produto, habilitação de checkout, migração, deploy ou reinicialização da API. A homologação P0 de metadados do CAS-001 foi concluída; homologação integral de conteúdo e publicação dos 16 protocolos ainda não está concluída.

> **Nota de atualização:** os itens históricos acima refletem o snapshot anterior à decisão do responsável. A associação das 16 séries ao Treino Essencial e a decisão CAS-001 = `ABCDE` foram concluídas posteriormente; consultar a seção “Revalidação P0 — decisão e alinhamento CAS-001” ao final deste documento para o estado vigente. Os blockers de publicação/ativação continuam deliberadamente abertos.
