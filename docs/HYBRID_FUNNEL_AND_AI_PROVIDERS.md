# Funil WhatsApp-first e provedores de IA

## Decisão de produto vigente

O funil oficial é **anúncio → landing page → WhatsApp com IA → recomendação/oferta → checkout → pagamento confirmado → onboarding/triagem quando aplicável → entrega → pós-venda → recompra/upsell**. O WhatsApp com IA é o canal central de aquisição, vendas e relacionamento; não é um botão opcional secundário.

A landing page deve usar o WhatsApp como CTA primário, preservando contexto de campanha e atribuição de origem. Checkout continua sendo uma etapa do fluxo, mas não substitui a conversa comercial como entrada padrão. Registros internos de leads e conversas servem à operação do funil; não constituem um produto CRM independente.

Para o Treino Essencial, a decisão é **triagem pós-compra**: somente após confirmação autenticada do pagamento a IA conduz a coleta de respostas; o backend seleciona um protocolo elegível de forma determinística e entrega o link MFIT já cadastrado na versão aprovada. Os links MFIT existentes devem ser preservados e auditados, nunca solicitados para novo cadastro por padrão. A IA não escolhe URLs nem concede acesso.

O backend é autoridade para preço, pedido, pagamento, elegibilidade, protocolo e concessão de acesso. Webhooks, triagem, entrega e mensagens devem ser idempotentes e auditáveis. Exceções ou ausência de correspondência única geram handoff humano.

## Arquitetura atual implementada

- AiProviderGateway abstrai o acesso aos provedores e mantém OpenAI como primeira opção.
- Provedores alternativos: Gemini API, Groq e OpenRouter.
- Os três provedores alternativos usam a interface REST compatível com Chat Completions.
- A ordem atual de contingência é Gemini → Groq → OpenRouter.
- O gateway mede latência e lê tokens de entrada/saída retornados pelo provedor.
- O WhatsAppAiService continua responsável por contexto, base de conhecimento publicada, exclusão de mensagens classificadas como saúde/lesão, idempotência e enfileiramento da resposta.
- A resposta continua passando pela outbox existente. O gateway não envia mensagens diretamente.
- Nenhuma ferramenta financeira, pedido ou consentimento é alterado pela IA.

## Configuração

As chaves são exclusivamente server-side. Nunca inserir credenciais no JavaScript público, HTML, repositório ou logs.

    OPENAI_API_KEY=
    OPENAI_MODEL=

    GEMINI_API_KEY=
    GEMINI_MODEL=gemini-3.5-flash-lite

    GROQ_API_KEY=
    GROQ_MODEL=

    OPENROUTER_API_KEY=
    OPENROUTER_MODEL=

    AI_FREE_PROVIDER_FALLBACK_ENABLED=false
    AI_FREE_PROVIDER_DATA_SHARING_APPROVED=false

Os fallbacks gratuitos ficam desabilitados por padrão. Para habilitá-los, é obrigatório configurar as duas flags como true, além da chave e do identificador do modelo de cada provedor que será utilizado. A validação de ambiente rejeita fallback habilitado sem aprovação explícita de compartilhamento.

Não se deve ativar o compartilhamento antes de avaliar os termos, retenção, uso de dados para melhoria de modelos e condições de tratamento de cada provedor. As cotas gratuitas são limitadas, podem mudar e não oferecem SLA de produção. Não tratar “gratuito” como capacidade garantida.

Referências dos endpoints:

- OpenAI Responses: https://developers.openai.com/api/docs/guides/text
- Gemini OpenAI compatibility: https://ai.google.dev/gemini-api/docs/openai
- Groq OpenAI compatibility: https://console.groq.com/docs/openai
- OpenRouter API: https://openrouter.ai/docs/api-reference/overview
- OpenRouter free plan: https://openrouter.ai/pricing/

## Privacidade e segurança

- Não encaminhar mensagens classificadas como HEALTH_OR_INJURY para nenhum provedor.
- A base de conhecimento deve conter apenas material aprovado/publicado.
- O contexto da conversa e o conteúdo da base permanecem limitados por tamanho.
- Os provedores gratuitos só recebem conteúdo se o fallback estiver explicitamente habilitado e a aprovação de compartilhamento também estiver habilitada.
- Não incluir telefone, e-mail, dados de pagamento, tokens de onboarding ou identificadores de cliente no prompt.
- O OpenAI Responses request usa store: false.
- O log de uso contém somente provedor, modelo, tokens e latência; não inclui conteúdo da conversa.
- O envio ao WhatsApp continua protegido por outbox e chave de idempotência.
- A indisponibilidade de todos os provedores resulta em erro controlado; não gera resposta inventada nem altera o checkout.

## Funil híbrido e atribuição

1. Anúncios apontam para a landing page.
2. O checkout direto permanece disponível e independente da IA.
3. O botão “Prefiro tirar dúvidas no WhatsApp” é opcional e só aparece com número público configurado.
4. O link usa uma mensagem inicial contextualizada e não expõe credenciais.
5. A mensagem recebida entra pelo webhook assinado da Meta e pelo orquestrador atual.
6. O cliente/conversa é criado ou recuperado pelo telefone E.164.
7. A IA responde pela outbox.
8. A compra só é considerada concluída após confirmação do Stripe e persistência local do pedido como pago.

A atribuição completa entre sessão anônima da landing page, clique no WhatsApp e compra ainda requer um identificador de campanha/lead persistido no backend. Não inferir conversão a partir de clique ou conversa.

## Pendências para produção

- Obter e configurar as chaves dos três provedores alternativos e escolher modelos gratuitos atualmente disponíveis.
- Revisar termos e privacidade de cada plano gratuito antes de habilitar fallback.
- Homologar qualidade das respostas em português brasileiro com conjunto de casos comerciais.
- Implementar persistência de uso/custo por execução (atualmente há log estruturado com tokens e latência).
- Implementar CRM de leads e atribuição de ponta a ponta, sem duplicar Customer/Order/conversas existentes.
- Homologar número oficial e credenciais da Meta.
- Testar fallback com chaves de teste/ambiente controlado; não executar chamadas reais durante build e testes unitários.
- Validar o funil com campanhas de baixo orçamento antes de escalar.
- Checkout continua desativado até cumprir os bloqueios de catálogo, jurídico, Stripe e entrega.

## CRM e atribui??o de campanhas

- A Landing Page oferece um formul?rio de orienta??o opcional; nome ? obrigat?rio e e-mail ou telefone E.164 ? necess?rio.
- O endpoint p?blico POST /api/v1/leads ? limitado por IP, valida os campos no backend e aceita um submissionKey UUID para idempot?ncia.
- UTM source, medium, campaign, content, term e landing path s?o armazenados para atribui??o. O fbclid s? ? armazenado quando o visitante aceita cookies de marketing.
- Consentimento de marketing ? opcional e s? recebe timestamp quando o visitante marca a caixa. A captura do contato, por si s?, n?o autoriza campanhas.
- O ID do lead fica apenas na sessionStorage do navegador e ? enviado ao checkout. O backend s? associa o lead ao pedido quando e-mail ou telefone coincidem.
- O Stripe s? marca o lead como CONVERTED ap?s receber e validar a confirma??o de pagamento.
- Endpoints internos protegidos por INTERNAL_API_KEY: GET /api/v1/internal/leads, PATCH /api/v1/internal/leads/:id/status e GET /api/v1/internal/whatsapp/ai-usage?days=30.
- O ledger armazena provedor, modelo, tokens totais, tokens em cache, lat?ncia e custo estimado. A precifica??o prioriza taxas espec?ficas do modelo e usa taxa gen?rica do provedor apenas como fallback; sem taxa verificada, o custo fica null.

## Agentes especializados

| Agente                  | Regra de roteamento                         | Responsabilidade                                                   |
| ----------------------- | ------------------------------------------- | ------------------------------------------------------------------ |
| Comercial               | Lead sem pedido pago                        | Qualificar necessidade e apresentar ofertas publicadas sem press?o |
| Suporte                 | Inten??o de cobran?a/acesso                 | Consultar dados verific?veis e encaminhar diverg?ncias             |
| Onboarding              | Comprador com pagamento nos ?ltimos 14 dias | Ativa??o, entrega e primeira utiliza??o                            |
| Relacionamento/Reten??o | Comprador com pagamento h? mais de 14 dias  | Ades?o, satisfa??o e continuidade sem campanhas n?o consentidas    |

Sa?de/les?o e pedido de atendimento humano continuam sendo bloqueios/handoff anteriores ao roteamento; n?o s?o enviados a nenhum agente ou provedor.

## Limites e termos dos planos gratuitos (verificados em 25/11/2026)

- Gemini Developer API: gemini-3.8-flash oferece tokens de entrada e sa?da sem cobran?a no Free tier. O Google informa que conte?do enviado pelo Free tier pode ser usado para melhorar produtos; no plano pago, o conte?do n?o ? usado para essa finalidade. N?o enviar dados pessoais/sens?veis pelo Free tier sem aprova??o jur?dica e de privacidade.
- Groq: openai/gpt-oss-20b est? listado entre os modelos suportados. O plano gratuito possui limites por organiza??o e modelo; o Developer tier ? pay-as-you-go e os pre?os do modelo podem ser cobrados. Conferir o plano e a tela de limites da conta antes de ativar. N?o considerar o endpoint Groq como gratuito ilimitado.
- OpenRouter: openrouter/free seleciona modelos gratuitos dispon?veis. O plano gratuito tem limite divulgado de 50 requisi??es por dia e 20 por minuto para variantes gratuitas; limites e modelos dispon?veis mudam. Tentativas com erro tamb?m podem consumir cota.
- Os nomes de modelos padr?o no .env.example s?o sugest?es verificadas nesta data, n?o garantia de disponibilidade permanente. A chave de cada provedor continua obrigat?ria.
- Os provedores gratuitos s?o conting?ncia de capacidade, n?o garantia de disponibilidade, privacidade equivalente ou qualidade equivalente ? OpenAI. O fallback continua desligado por padr?o.

Fontes oficiais:

- Gemini pricing: https://ai.google.dev/gemini-api/docs/pricing
- Groq supported models: https://console.groq.com/docs/models
- Groq rate limits: https://console.groq.com/docs/rate-limits
- Groq billing FAQs: https://console.groq.com/docs/billing-faqs
- OpenRouter free models: https://openrouter.ai/collections/free-models
- OpenRouter pricing: https://openrouter.ai/pricing

## Modelo OpenAI e estimativa de custo

- O ambiente local foi configurado para GPT-6 Luna, op??o de menor custo da fam?lia atual para conversas de alto volume. A taxa Standard configurada ? US$ 0,10 por milh?o de tokens de entrada, US$ 0,01 por milh?o de tokens de entrada em cache e US$ 0,50 por milh?o de tokens de sa?da. Batch/Flex t?m pre?os diferentes, mas n?o s?o usados por esta integra??o.
- O c?lculo usa tokens de entrada em cache reportados pelo endpoint Responses quando dispon?veis. Se o provedor n?o informar cache, o ledger registra zero tokens em cache. A rota interna GET /api/v1/internal/whatsapp/ai-providers exp?e somente estado de configura??o e elegibilidade, nunca chaves. Ela ? protegida por INTERNAL_API_KEY.
- Taxas s?o armazenadas como configura??o por modelo e devem ser revistas quando o modelo ou o pre?o mudar. O ledger ? uma estimativa, n?o substitui a fatura do provedor.

Fontes oficiais consultadas em 25/11/2026:

- OpenAI GPT-6 Luna e pre?os: https://developers.openai.com/api/docs/models/gpt-6-luna e https://developers.openai.com/api/docs/pricing
- Gemini pricing/free tier: https://ai.google.dev/gemini-api/docs/pricing
- Groq models e free-plan limits: https://console.groq.com/docs/models e https://console.groq.com/docs/rate-limits
- OpenRouter free models/limits: https://openrouter.ai/collections/free-models
