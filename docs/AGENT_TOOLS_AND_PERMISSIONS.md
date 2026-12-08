# Agentes, ferramentas e permissÃµes â€” Macrobloco 7

## Objetivo

Separar as responsabilidades dos quatro agentes existentes e aplicar privilÃ©gio mÃ­nimo no contexto consultado pelo backend. O modelo de linguagem nÃ£o recebe acesso direto ao PostgreSQL nem credenciais de ferramentas.

## Ferramentas registradas

| Ferramenta                  | Finalidade                                                                   | Tipo    |
| --------------------------- | ---------------------------------------------------------------------------- | ------- |
| knowledge.read_published    | Ler somente conhecimento publicado                                           | Leitura |
| customer.read_order_summary | Consultar status, data de pagamento e itens do pedido do cliente da conversa | Leitura |
| customer.read_access_status | Consultar status e validade do acesso do cliente da conversa                 | Leitura |

## Matriz de permissÃµes

| Agente     | Conhecimento publicado | Resumo do pedido | Status de acesso |
| ---------- | ---------------------: | ---------------: | ---------------: |
| COMMERCIAL |                    Sim |              Não |              Não |
| SUPPORT    |                    Sim |              Sim |              Sim |
| ONBOARDING |                    Sim |              Sim |              Sim |
| RETENTION  |                    Sim |              Sim |              Não |

Qualificação e sincronização CRM são ações determinísticas do backend e não ferramentas invocáveis pelo modelo. O roteamento continua determinístico: cobrança/acesso tem prioridade para SUPPORT; comprador com pagamento nos últimos 14 dias vai para ONBOARDING; compradores anteriores vão para RETENTION; sem pedido pago, o fluxo segue para COMMERCIAL.

## Controles

- A allowlist Ã© definida no backend por papel; nÃ£o Ã© aceita do prompt, do cliente ou do provedor.
- A resoluÃ§Ã£o de papel usa somente o timestamp mÃ­nimo do Ãºltimo pedido pago.
- Consultas de pedido e acesso sÃ£o executadas somente depois do roteamento e somente quando permitidas.
- O resumo do pedido nÃ£o envia valor total nem moeda ao modelo; apenas status, data de pagamento e itens.
- IDs usados nas consultas sÃ£o derivados da conversa autenticada no webhook, nunca fornecidos pelo modelo.
- O modelo não executa SQL nem escolhe ferramentas arbitrárias: só pode solicitar nomes explicitamente apresentados pelo backend na allowlist do agente.
- Ferramentas com efeito de escrita ficam limitadas ao fluxo comercial determinÃ­stico; nÃ£o existem ferramentas de cobranÃ§a, reembolso, alteraÃ§Ã£o de pedido, liberaÃ§Ã£o de acesso ou envio direto de mensagens.
- Mensagens classificadas como saÃºde/lesÃ£o e solicitaÃ§Ãµes de atendimento humano continuam fora do pipeline de IA.
- Conhecimento publicado permanece dado nÃ£o confiÃ¡vel e nÃ£o pode sobrescrever polÃ­ticas do sistema.

## Execução nativa de ferramentas

O gateway executa function calling nativo com o endpoint OpenAI Responses e com os provedores compatíveis com Chat Completions habilitados na política de compartilhamento de dados. O ciclo é limitado a quatro chamadas de ferramenta e cinco turnos de geração, com timeout total de 25 segundos por resposta.

- O backend envia ao provedor somente as definições presentes na allowlist do agente roteado.
- Os nomes expostos ao modelo usam identificadores compatíveis (knowledge_read_published, customer_read_order_summary, customer_read_access_status) e são mapeados para nomes internos no backend.
- Argumentos são JSON estrito e devem ser objetos vazios; não há parâmetros de ID de cliente, consulta, SQL ou campos arbitrários.
- O executor deriva o cliente do contexto autenticado da conversa e aplica o filtro de customerId em todas as consultas de cliente.
- As ferramentas atuais são somente de leitura. Qualificação e sincronização CRM continuam determinísticas e fora do catálogo de function calling.
- Respostas de ferramentas são limitadas a 6.000 caracteres, erros internos são sanitizados e não expõem stack trace ou credenciais ao modelo.
- Function calling não habilita armazenamento de conversas no provedor: a chamada OpenAI mantém store: false.
- Fallbacks externos continuam condicionados às duas flags de aprovação de compartilhamento já existentes.

## Testes

- Matriz de permissÃµes para os quatro agentes.
- Garantia de que COMMERCIAL nÃ£o consulta resumo do pedido nem status de acesso.
- RegressÃ£o de suporte e onboarding com contexto verificado.
- Testes unitÃ¡rios nÃ£o fazem chamadas reais aos provedores.
