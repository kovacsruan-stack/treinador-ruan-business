# Meta CRM + WhatsApp Conversions API

## Sem Pixel ativo

A Conversions API for Business Messaging usa o dataset associado à WhatsApp Business Account (WABA). O Pixel de site não é necessário para esses eventos. O evento é enviado para /{META_CAPI_DATASET_ID}/events.

## Eventos enviados

- LeadSubmitted: primeira mensagem inbound originada de anúncio Click-to-WhatsApp, desde que exista ctwa_clid e consentimento Meta.
- QualifiedLead: transição explícita de qualificação no CRM, somente para contatos com ctwa_clid e consentimento Meta.
- Purchase: pedido Stripe confirmado como pago, quando o cliente possui ctwa_clid e consentimento Meta. O evento é inserido na mesma transação do pagamento e inclui valor e moeda.
- Purchase: evento do checkout web continua separado no fluxo Stripe/website; não deve ser rotulado como conversão ocorrida no WhatsApp.

Para eventos de WhatsApp, o payload inclui action_source=business_messaging, messaging_channel=whatsapp, user_data.whatsapp_business_account_id e user_data.ctwa_clid. Eventos de conversas orgânicas sem ctwa_clid não são enviados neste fluxo de atribuição de anúncios.

## Consentimento e privacidade

O consentimento Meta é separado do opt-in de marketing do WhatsApp. A revogação bloqueia eventos pendentes. A origem do consentimento e a versão do aviso são auditadas. Nenhum texto de mensagem, dado de saúde, lesão ou medida corporal é enviado. Não enviamos e-mail ou telefone nesta integração de CTWA: o click ID é o identificador de atribuição.

Endpoints internos (header x-internal-api-key):

- PATCH /api/v1/marketing/meta/customers/:customerId/consent body { "consent": true|false, "source": "WHATSAPP_CHAT|WEBSITE|CRM", "policyVersion": "2026-01" }
- POST /api/v1/marketing/meta/customers/:customerId/qualified-lead

A fila meta_lead_events é persistida no PostgreSQL, processada em lotes de até 20 a cada 15 segundos, com idempotência por chave de negócio (cliente/etapa ou pedido/compra), backoff exponencial e até 8 tentativas.

## Variáveis

- META_CAPI_DATASET_ID: ID do dataset associado à WABA.
- META_WHATSAPP_BUSINESS_ACCOUNT_ID: ID numérico da WABA.
- META_CONVERSIONS_API_ACCESS_TOKEN: token com permissões whatsapp_business_management e whatsapp_business_manage_events (a primeira para obter/criar o dataset; a segunda para enviar eventos).
- META_CONVERSIONS_API_VERSION: versão Graph API, padrão v27.0.
- META_TEST_EVENT_CODE: opcional, para validar em Test Events.
