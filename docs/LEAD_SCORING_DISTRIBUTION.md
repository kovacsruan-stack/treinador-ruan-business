# Lead scoring e distribuição — macrobloco 5

## Objetivo

Organizar o CRM por completude de qualificação comercial explícita, expondo filas operacionais para priorização sem inferir intenção de compra ou usar dados sensíveis.

## Política v1

- Fonte única: campos já persistidos em Lead.qualificationData pelo agente COMMERCIAL: goal, modality, experience, frequency, availability e obstacle.
- Score = campos preenchidos / 6 × 100, arredondado para inteiro. A política é versionada como qualification-completeness-v1.
- READY: seis campos preenchidos e status CRM QUALIFIED; NURTURE: qualificação parcial ou inexistente; HUMAN_REVIEW: HEALTH_REVIEW_REQUIRED, independentemente do score.
- CONVERTED permanece fora da prospecção e não é rebaixado.
- Leads de landing page sem qualificação comercial permanecem com score zero. UTM, campanha, origem e consentimento não aumentam score.
- Dados de saúde/lesão não são usados como sinal positivo de venda; o sinal apenas encaminha para revisão humana.

## Distribuição

- API administrativa local expõe scoring com score, banda, fila, campos faltantes, justificativa e versão da política.
- Filtros disponíveis: HUMAN_REVIEW, READY e NURTURE; ordenação por score decrescente e, em empate, cadastro mais recente.
- O painel CRM mostra score e fila, com filtro de fila.
- Esta versão distribui leads em filas de trabalho, não atribui automaticamente a pessoas. Não há cadastro/escala de operadores comerciais aprovado no modelo atual; criar responsáveis fictícios ou round-robin sem roster real seria incorreto.

## Arquitetura e segurança

- Cálculo puro no domínio, sem chamadas de IA, escrita em banco ou side effects.
- Score é derivado na leitura e não persiste snapshots inconsistentes.
- A consulta continua limitada a 100 registros, mantendo o limite atual do CRM.
- Rotas internas continuam protegidas por InternalApiKeyGuard e painel por AdminLocalAccessGuard; nenhuma autenticação nova foi criada.

## Testes

- Cobertura de score completo/parcial, ausência de qualificação, sinal de revisão humana, lead convertido e payload malformado.
- Testes de controller cobrem enriquecimento, validação de fila e ordenação.

## Pendências explícitas antes de distribuição por responsável

- Aprovar roster de atendentes, capacidade, horários e regras de atribuição/round-robin.
- Definir SLA, reatribuição, férias/indisponibilidade e auditoria de mudança de responsável.
- Validar score contra conversões reais antes de usar como probabilidade comercial; a versão atual mede completude, não propensão de compra.
