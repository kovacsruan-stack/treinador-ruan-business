# Versionamento e trilhas de protocolos

## Regras comerciais

- Clube Treinador Ruan: acesso por trilhas (trackKey) e etapas ordenadas (sequence). A próxima etapa é liberada quando a etapa atual é concluída.
- Consultoria Premium: protocolos atribuídos manualmente pelo treinador. A atribuição não migra automaticamente.
- Treino Essencial: mantém a triagem existente; a atribuição de versão ao cliente deve ocorrer no fluxo de entrega do produto.
- Toda versão precisa estar aprovada e publicada antes de ser atribuída.
- Ao publicar uma nova versão, somente acessos ativos do Clube marcados autoUpdate=true migram automaticamente. O acesso anterior é preservado como SUPERSEDED.
- Nenhum link MFIT é exposto por esta API sem um acesso de cliente ativo.

## Trilhas iniciais

| Track key              | Protocolos        | Sequência |
| ---------------------- | ----------------- | --------- |
| WEIGHT_LOSS_BEGINNER   | EMG-001 a EMG-003 | 1 a 3     |
| HYPERTROPHY_ADAPTATION | HPA-001 a HPA-006 | 1 a 6     |
| HYPERTROPHY_ADVANCED   | HPA-007 a HPA-012 | 1 a 6     |
| HOME_GENERAL           | CAS-001           | 1         |

O migration converte os 16 protocolos existentes em séries e versões 1, preservando as linhas antigas como referência de compatibilidade. Todas as versões iniciais permanecem em DRAFT/PENDING; não há publicação implícita.

## API administrativa

Estas rotas não exigem login ou cadastro de cliente. São operações de gestão protegidas por `CatalogAdminGuard`, com chave dedicada no header `x-catalog-admin-key` e comparação em tempo constante. Configure `CATALOG_ADMIN_API_KEY` com pelo menos 32 caracteres aleatórios. Não reutilize a chave em clientes ou aplicações públicas.

- GET /admin/catalog/protocol-series
- POST /admin/catalog/protocol-series/:seriesId/versions
- PATCH /admin/catalog/protocol-versions/:versionId/review
- POST /admin/catalog/protocol-versions/:versionId/publish
- POST /admin/catalog/customers/:customerId/club-tracks/:trackKey/start
- POST /admin/catalog/club-access/:accessId/complete
- POST /admin/catalog/customers/:customerId/premium-access/:versionId
- GET /admin/catalog/customers/:customerId/protocol-access

### Fluxo de publicação

1. Criar uma versão nova em rascunho com link MFIT HTTPS oficial.
2. Revisar o treino e marcar reviewStatus=APPROVED.
3. Publicar a versão.
4. O sistema define a versão corrente da série e atualiza, em transação, os acessos ativos do Clube com migração automática.
5. A versão anterior continua registrada e os acessos antigos ficam no histórico.

### Progressão do Clube

A primeira etapa de uma trilha é iniciada por start. Ao concluir a etapa atual, complete libera a próxima etapa publicada da mesma trilha. Se a próxima etapa ainda não estiver publicada, a conclusão é registrada e a liberação fica pendente até existir uma versão publicada.

### Premium

O endpoint de atribuição valida uma assinatura Premium ativa e só permite atribuir a versão corrente, publicada e aprovada. autoUpdate=false, preservando o controle individual do treinador.

## Observações operacionais

- Não habilitar checkout enquanto produtos e protocolos não forem revisados e ativados explicitamente.
- As rotas administrativas exigem `CATALOG_ADMIN_API_KEY`; mantenha a chave em secret manager e restrinja o acesso por rede/reverse proxy.
- A integração MFIT continua baseada em links fornecidos pelo treinador; não pressupõe API oficial ou sincronização com a plataforma MFIT.

## Triagem do Treino Essencial

- `POST /api/v1/triage/essential/orders/:orderId`
- Corpo: `objective`, `trainingLocation` e `preferredSplit` opcional.
- O backend valida UUID, enumerações, pedido pago e presença do produto `TREINO-ESSENCIAL`.
- A submissão é única por pedido. Repetição com as mesmas respostas retorna o registro existente; respostas divergentes geram conflito.
- A seleção considera somente protocolos ativos, aprovados, vinculados ao produto e com link HTTPS. Se não houver correspondência, a triagem fica `AWAITING_PROTOCOL` para análise humana.
- O endpoint retorna o código do protocolo, nunca o link MFIT. A entrega do link permanece separada e condicionada à autorização de acesso.

A rota de triagem é interna e exige `x-internal-api-key`, validada por `InternalApiKeyGuard` com comparação em tempo constante. Configure `INTERNAL_API_KEY` com pelo menos 32 caracteres aleatórios. Não exponha essa chave em navegador, landing page ou aplicativo cliente; o formulário deve passar por backend confiável.

## Links MFIT oficiais cadastrados

Os 16 links fornecidos pelo treinador foram conferidos no banco de dados em Protocol.mfitAccessUrl e na versão inicial correspondente em ProtocolVersion.mfitAccessUrl. Todos usam o domínio oficial desafio.mfitpersonal.com.br.

| Código  | Identificação no catálogo                       | Link MFIT                                        |
| ------- | ----------------------------------------------- | ------------------------------------------------ |
| EMG-001 | Emagrecimento - Iniciante - ABC 1               | https://desafio.mfitpersonal.com.br/desafio/14ns |
| EMG-002 | Emagrecimento - Iniciante - Ant + Post 1        | https://desafio.mfitpersonal.com.br/desafio/14nt |
| EMG-003 | Condicionamento Físico - Iniciante - Fullbody 1 | https://desafio.mfitpersonal.com.br/desafio/14nu |
| HPA-001 | Hipertrofia - Adaptação - ABC 1                 | https://desafio.mfitpersonal.com.br/desafio/14nv |
| HPA-002 | Hipertrofia - Adaptação - ABCD 1                | https://desafio.mfitpersonal.com.br/desafio/14nw |
| HPA-003 | Hipertrofia - Adaptação - ABCDE 1               | https://desafio.mfitpersonal.com.br/desafio/14nx |
| HPA-004 | Hipertrofia - Adaptação - Ant + Post 1          | https://desafio.mfitpersonal.com.br/desafio/14ny |
| HPA-005 | Hipertrofia - Adaptação - Fullbody 1            | https://desafio.mfitpersonal.com.br/desafio/14nz |
| HPA-006 | Hipertrofia - Adaptação - Sup + Inf 1           | https://desafio.mfitpersonal.com.br/desafio/14o0 |
| HPA-007 | Hipertrofia - Avançado - ABC 1                  | https://desafio.mfitpersonal.com.br/desafio/14o1 |
| HPA-008 | Hipertrofia - Avançado - ABCD 1                 | https://desafio.mfitpersonal.com.br/desafio/14o2 |
| HPA-009 | Hipertrofia - Avançado - ABCDE 1                | https://desafio.mfitpersonal.com.br/desafio/14o3 |
| HPA-010 | Hipertrofia - Avançado - Ant + Post 1           | https://desafio.mfitpersonal.com.br/desafio/14o4 |
| HPA-011 | Hipertrofia - Avançado - Fullbody 1             | https://desafio.mfitpersonal.com.br/desafio/14o5 |
| HPA-012 | Hipertrofia - Avançado - Sup + Inf 1            | https://desafio.mfitpersonal.com.br/desafio/14o6 |
| CAS-001 | Treino em Casa 1                                | https://desafio.mfitpersonal.com.br/desafio/14o7 |

### Integridade e limites

- O cadastro dos links não significa que os protocolos estejam aprovados ou publicados.
- Todos os 16 protocolos e versões V1 continuam em DRAFT / PENDING até revisão explícita.
- HPA-008 permanece pendente de revisão técnica.
- EMG-003 é classificado no sistema como CONDITIONING (condicionamento físico).
- Não editar exercícios, séries, repetições ou estrutura dos treinos diretamente no MFIT. O sistema Treinador Ruan apenas referencia os links oficiais fornecidos.

## Revisão técnica confirmada

Em 23/11/2026, o treinador confirmou que a revisão técnica dos 16 protocolos foi concluída e que todos estão corretos. Os registros Protocol e ProtocolVersion V1 foram marcados como APPROVED, com auditoria individual. A publicação não foi executada: todas as versões permanecem em DRAFT até a decisão operacional de publicar. Os links MFIT permanecem inalterados.


## Atualização da triagem do Essencial — 24/11/2026

O corpo atual da triagem exige `objective`, `trainingLocation`, `experience` e `weeklyAvailability`; `preferredSplit` continua opcional. Experiência aceita `BEGINNER`, `INTERMEDIATE` e `ADVANCED`. Disponibilidade aceita `TWO_DAYS`, `THREE_DAYS`, `FOUR_DAYS` e `FIVE_OR_MORE_DAYS`. Os dois novos campos são validados no DTO/domínio e persistidos com os metadados de auditoria.

A matriz por protocolo está em `docs/ESSENTIAL_PROTOCOL_MATRIX.md`. A seleção não pode derivar dias semanais a partir de ABC/ABCD/ABCDE. Até que a frequência mínima de cada protocolo seja confirmada no material MFIT e haja regra aprovada para INTERMEDIATE e CAS-001, o repositório registra `AWAITING_PROTOCOL`, sem protocolo selecionado e sem concessão de acesso. A regra anterior de seleção por objetivo/local/divisão não deve ser usada isoladamente para conceder acesso no Essencial.


## Classificação técnica e frequência — revisão de 24/11/2026

A matriz técnica dos 16 PDFs está em docs/ESSENTIAL_PROTOCOL_MATRIX.md. O catálogo expõe nível técnico (BEGINNER, INTERMEDIATE, ADVANCED) e quantidade de sessões por código, mantendo trainingSplit separado. O nível técnico é uma avaliação dos exercícios, volume, intervalos e métodos do PDF; não substitui a avaliação individual.

A divisão (ABC, ABCD, ABCDE, Fullbody, Anterior/Posterior, Superior/Inferior) descreve sessões distintas. Ela não determina a frequência semanal. A triagem coleta disponibilidade em dias por semana separadamente. A rotação cíclica pode repetir sessões em semanas com mais dias do que sessões, mas exige o número exato de dias (2–6); FIVE_OR_MORE_DAYS não permite inferir cinco ou seis. Fullbody exige regra própria de recuperação e não é repetido automaticamente.

A classificação foi adicionada como metadado derivado por código no catálogo, sem migração de banco. A seleção do Treino Essencial continua bloqueada em AWAITING_PROTOCOL; nenhum acesso é concedido com base apenas nessa matriz.


### Frequência exata e bloqueio Fullbody — 24/11/2026

O contrato da triagem usa `trainingDays` inteiro (2–6), em substituição ao bucket ambíguo `FIVE_OR_MORE_DAYS`. O valor é armazenado em `answers` e na auditoria. Isso apenas captura disponibilidade: não define uma prescrição semanal. A seleção automática exclui protocolos `FULL_BODY` até homologação explícita da regra de recuperação. A triagem permanece em espera e nenhum acesso é liberado.
