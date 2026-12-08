# Draft de privacidade e conformidade — Treinador Ruan Business

Status: RASCUNHO INTERNO — NÃO PUBLICAR SEM REVISÃO JURÍDICA E APROVAÇÃO DO RESPONSÁVEL PELO NEGÓCIO.

Data da revisão técnica: 25/11/2026  
Produto no escopo inicial: TREINO-ESSENCIAL, compra única.

## 1. Objetivo e limites

Este documento organiza os tratamentos de dados identificados na implementação atual para apoiar a elaboração dos Termos de Uso, Aviso de Privacidade, política de cancelamento/reembolso e registros de consentimento. Não substitui parecer jurídico, avaliação de legítimo interesse, relatório de impacto ou validação da operação real.

## 2. Dados identificados no fluxo

| Categoria                               | Exemplos técnicos                                                                      | Finalidade operacional                                                         |
| --------------------------------------- | -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Identificação e contato                 | Nome, telefone E.164 e e-mail opcional                                                 | Criar pedido, identificar cadastro e iniciar atendimento solicitado            |
| Compra e pagamento                      | Produto, valor, moeda, IDs Stripe, estado do pedido, eventos financeiros               | Processar pagamento, conciliar pedido, reembolso e disputa                     |
| Atendimento                             | IDs de conversa/mensagem, conteúdo enviado pelo cliente, estado de automação e handoff | Responder solicitações, manter histórico e permitir atendimento humano         |
| Dados de saúde potencialmente sensíveis | Relatos espontâneos de dor, lesão, condição ou limitação física em mensagens           | Identificar situações que exigem bloqueio da automação e encaminhamento humano |
| Dados técnicos                          | Request ID, user-agent limitado, timestamps e status HTTP                              | Segurança, diagnóstico e prevenção de falhas                                   |
| Atribuição de marketing                 | Cookies/click IDs e eventos de navegação/compra                                        | Mensuração de campanhas somente após consentimento de marketing                |

## 3. Terceiros e compartilhamentos técnicos identificados

- Stripe: checkout, processamento e eventos de pagamento. Confirmar entidade contratante, região de processamento, subprocessadores e termos aplicáveis.
- Meta WhatsApp Business Platform: transporte de mensagens, webhooks e estados de entrega. Confirmar WABA, número, permissões, política de templates e condições de tratamento.
- OpenAI API: geração de respostas a mensagens elegíveis. O código usa store=false, mas isso não substitui revisão dos termos, configuração da conta, política de retenção e avaliação jurídica.
- Hospedagem, banco, observabilidade e backups: preencher fornecedores, regiões, operadores e subprocessadores reais antes de publicar.

Não presumir que store=false significa ausência de retenção em todos os sistemas do fornecedor. Validar documentação e contrato vigente de cada fornecedor.

## 4. Consentimento e escolhas

- O consentimento para mensagens transacionais de WhatsApp é separado do consentimento de marketing.
- O consentimento de marketing não pode ser presumido a partir da compra ou do consentimento transacional.
- Cookies/pixel Meta só devem ser ativados após escolha afirmativa; rejeição deve impedir inicialização e remover cookies relacionados quando possível.
- O opt-out deve interromper automações de marketing e seguir o fluxo operacional documentado.
- Registrar versão do aviso, finalidade, origem, data/hora e alteração/revogação do consentimento.
- A redação final precisa explicar a diferença entre mensagens transacionais, atendimento solicitado e comunicações promocionais.

## 5. Dados de saúde e segurança da IA

- Mensagens podem conter dados pessoais sensíveis espontaneamente, mesmo sem solicitação.
- A política de conversa classifica mensagens relacionadas a saúde/lesão para bloqueio de automação.
- O serviço de IA não deve encaminhar mensagens classificadas como saúde/lesão ao modelo.
- O histórico enviado ao modelo exclui mensagens classificadas como saúde/lesão e possui limite de quantidade/caracteres.
- Não usar relatos clínicos para Meta Pixel, CAPI, públicos, campanhas ou segmentação.
- Definir base legal específica, necessidade, minimização, retenção, controle de acesso e procedimento de atendimento humano antes de produção.
- Testar falsos negativos da classificação de saúde/lesão com casos sintéticos e revisão humana.

## 6. Segurança e direitos do titular — pendências

Antes da publicação, preencher e aprovar:

- Identificação jurídica do controlador, CNPJ/CPF empresarial aplicável e canal de contato.
- Encarregado/DPO ou canal formal para solicitações de privacidade.
- Finalidades e bases legais por operação, incluindo dados sensíveis.
- Prazo de retenção por categoria e critérios de descarte/anonimização.
- Processo de acesso, correção, portabilidade quando aplicável, oposição, revogação e exclusão.
- Processo para pedidos envolvendo dados armazenados por Stripe, Meta, OpenAI e provedores de infraestrutura.
- Transferências internacionais, regiões de armazenamento e salvaguardas contratuais.
- Procedimento de incidente, avaliação de risco, comunicação e evidências.
- Política de menores de idade e critérios de atendimento. Não assumir que consentimento do responsável está implementado.

## 7. Retenção — proposta para discussão, não configuração vigente

| Categoria                         | Proposta inicial                                                   | Aprovação necessária   |
| --------------------------------- | ------------------------------------------------------------------ | ---------------------- |
| Pedido, pagamento, nota e disputa | Conforme obrigações legais/contábeis e defesa de direitos          | Jurídico/contabilidade |
| Conversas de suporte              | Menor prazo compatível com suporte, auditoria e defesa de direitos | Jurídico/negócio       |
| Mensagens com dados de saúde      | Minimização e prazo restrito, com acesso limitado                  | Jurídico/privacidade   |
| Logs técnicos                     | Janela curta, sem payloads ou segredos                             | Segurança/operação     |
| Cookies e atribuição              | Conforme consentimento e política de cookies                       | Jurídico/marketing     |
| Backups                           | Prazo definido, criptografia, teste de restauração e expiração     | Operação/segurança     |

Nenhum prazo desta tabela está implementado como política automática de retenção.

## 8. Bloqueios de lançamento

- [ ] Revisão jurídica do Aviso de Privacidade e Termos de Uso.
- [ ] Aprovar bases legais por finalidade e tratamento de dados sensíveis.
- [ ] Aprovar política de cookies e consentimento de marketing.
- [ ] Aprovar cancelamento, reembolso e atendimento ao consumidor.
- [ ] Identificar controlador, canal de privacidade e fornecedores reais.
- [ ] Definir retenção, descarte, backups e resposta a solicitações dos titulares.
- [ ] Validar transferências internacionais e contratos dos fornecedores.
- [ ] Homologar classificação de mensagens clínicas e fluxo de handoff humano.
- [ ] Realizar revisão de segurança e privacidade antes de habilitar checkout.

## 9. Referências técnicas internas

- docs/SECURITY_OPERATIONS.md
- docs/API_SECURITY_MATRIX.md
- docs/POST_PURCHASE_WHATSAPP_ONBOARDING.md
- docs/META_ADS_TRACKING.md
- docs/WHATSAPP_CONVERSATION.md
- docs/RELEASE_CHECKLIST.md
