> **DECISÃO DE ESCOPO VIGENTE (30/11/2026):** este projeto é uma operação enxuta para vender produtos digitais e entregar o produto comprado pelo WhatsApp após confirmação do pagamento. Não é SaaS e não deve ganhar funcionalidades especulativas. Não implementar login. Priorizar exclusivamente checkout/Stripe, pedido pago, vínculo comprador-produto, WhatsApp, triagem Essencial quando aplicável, acesso MFIT/material, idempotência, recuperação de falhas e homologação ponta a ponta. O que não for necessário à venda/entrega fica adiado. A decisão completa e obrigatória está em [docs/PRODUCT_SCOPE_FREEZE.md](PRODUCT_SCOPE_FREEZE.md) e prevalece sobre roadmaps/backlogs anteriores.
># Treinador Ruan Business â€” Escopo Mestre do Projeto

**Status:** baseline de produto e arquitetura aprovado  
**Atualizado:** 26/11/2026  
**Regra de precedÃªncia:** este documento consolida o escopo vigente. ADRs registram decisÃµes especÃ­ficas; documentos operacionais e backlog devem permanecer compatÃ­veis com este escopo. Em caso de conflito, nÃ£o reabrir uma decisÃ£o silenciosamente: registrar a divergÃªncia e solicitar decisÃ£o explÃ­cita.

## 1. DefiniÃ§Ã£o do produto

O Treinador Ruan Business Ã© um sistema de aquisiÃ§Ã£o, conversÃ£o, entrega digital e relacionamento com clientes para os produtos do Treinador Ruan. Seu trabalho principal Ã© transformar trÃ¡fego pago em conversas comerciais no WhatsApp, converter interessados em compradores, entregar o produto digital correto e sustentar o pÃ³s-venda.

**NÃ£o Ã©:**

- uma plataforma comercial/CRM para terceiros ou gestÃ£o de academias;
- um construtor de treinos ou editor de exercÃ­cios;
- uma plataforma substituta do MFIT;
- um sistema de gestÃ£o de equipe, agenda de academia ou prescriÃ§Ã£o clÃ­nica.

Registros internos de leads, clientes, pedidos, pagamentos, consentimentos e conversas sÃ£o componentes operacionais necessÃ¡rios ao funil; isso nÃ£o transforma o produto em um CRM independente.

## 2. Jornada oficial e obrigatÃ³ria

**TrÃ¡fego pago â†’ Landing page â†’ WhatsApp com IA â†’ recomendaÃ§Ã£o/oferta â†’ checkout â†’ pagamento confirmado â†’ onboarding/triagem quando aplicÃ¡vel â†’ entrega do produto â†’ suporte e pÃ³s-venda â†’ recompra/upsell.**

- A landing page tem o WhatsApp como CTA primÃ¡rio e caminho principal de conversÃ£o.
- O WhatsApp com IA Ã© parte central da experiÃªncia comercial, nÃ£o um canal opcional secundÃ¡rio.
- Checkout e pagamento sÃ£o executados por integraÃ§Ã£o confiÃ¡vel; a IA nunca confirma pagamento por texto, comprovante enviado ou inferÃªncia.
- A atribuiÃ§Ã£o de campanha deve acompanhar o lead atÃ© a compra sempre que houver consentimento e identificadores disponÃ­veis.
- A API prÃ³pria Ã© autoridade para catÃ¡logo, preÃ§o, pedido, pagamento, elegibilidade e concessÃ£o de acesso.

## 3. Papel da IA â€” FULL

A IA atua ao longo do ciclo de vida do cliente:

1. **PrÃ©-venda:** responder dÃºvidas, entender a necessidade, explicar ofertas aprovadas, recomendar o produto adequado, tratar objeÃ§Ãµes e conduzir ao checkout.
2. **Onboarding e entrega:** orientar os prÃ³ximos passos, conduzir triagem pÃ³s-compra quando exigida pelo produto e comunicar o resultado validado pelo backend.
3. **Suporte:** consultar informaÃ§Ãµes autorizadas de pedido e acesso, responder dÃºvidas com base aprovada e encaminhar exceÃ§Ãµes para atendimento humano.
4. **PÃ³s-venda e relacionamento:** acompanhar a experiÃªncia, realizar follow-ups permitidos e respeitar consentimento, janela de atendimento, frequÃªncia e opt-out.
5. **PromoÃ§Ãµes e upsell:** apresentar ofertas complementares somente quando aprovadas, elegÃ­veis e permitidas pelo consentimento e pelas regras comerciais.

A IA conversa e coleta informaÃ§Ãµes; nÃ£o altera preÃ§o, nÃ£o confirma pagamento, nÃ£o cria links, nÃ£o concede acesso, nÃ£o inventa produto/protocolo e nÃ£o substitui decisÃ£o profissional. Regras crÃ­ticas permanecem determinÃ­sticas no backend. Handoff humano deve estar disponÃ­vel.

## 4. Treino Essencial â€” decisÃ£o fechada de entrega

**Modelo aprovado: triagem pÃ³s-compra.** NÃ£o substituir por link Ãºnico fixo nem por seleÃ§Ã£o definitiva prÃ©-compra sem nova decisÃ£o explÃ­cita.

1. O cliente compra o produto Treino Essencial.
2. O sistema aguarda confirmaÃ§Ã£o autenticada do pagamento.
3. ApÃ³s a confirmaÃ§Ã£o, inicia a triagem pelo WhatsApp.
4. As respostas sÃ£o persistidas e avaliadas pelas regras de elegibilidade jÃ¡ definidas.
5. O backend seleciona exatamente um protocolo elegÃ­vel, ou encaminha para revisÃ£o humana quando nÃ£o houver correspondÃªncia Ãºnica e segura.
6. O acesso Ã© concedido e o link correspondente Ã© enviado ao cliente.

A triagem nÃ£o cria um treino novo nem promete prescriÃ§Ã£o individualizada. Ela seleciona, entre os protocolos existentes e aprovados, o mais compatÃ­vel com as respostas coletadas.

## 5. MFIT â€” cadastro existente, preservar

O MFIT permanece como plataforma oficial de cadastro, prescriÃ§Ã£o e entrega dos treinos. **Os links MFIT jÃ¡ foram cadastrados anteriormente pelo responsÃ¡vel pelo projeto. NÃ£o solicitar novo cadastro, nÃ£o substituir, nÃ£o regenerar e nÃ£o sobrescrever esses links como parte do plano padrÃ£o.**

A arquitetura deve reutilizar o mapeamento jÃ¡ existente no catÃ¡logo: produto â†’ protocolo elegÃ­vel â†’ versÃ£o vigente/aprovada â†’ link MFIT cadastrado. A associaÃ§Ã£o e a URL devem ser lidas da fonte de dados existente; nÃ£o duplicar URLs em campos paralelos nem permitir que a IA escolha ou produza URLs.

O trabalho tÃ©cnico pendente, quando aplicÃ¡vel, Ã© somente auditar a integridade do cadastro existente, validar associaÃ§Ã£o, domÃ­nio HTTPS, estado de publicaÃ§Ã£o/revisÃ£o e correspondÃªncia com a triagem. Se um relatÃ³rio indicar ausÃªncia de link, primeiro investigar se a consulta estÃ¡ lendo a tabela, versÃ£o, ambiente ou associaÃ§Ã£o correta. NÃ£o concluir que o usuÃ¡rio precisa cadastrar novamente.

A entrega deve ser idempotente, auditÃ¡vel e recuperÃ¡vel. O sistema nÃ£o envia acesso antes do pagamento confirmado e nÃ£o envia protocolo sem elegibilidade validada.

## 6. Limites de escopo e arquitetura

- Manter o monÃ³lito modular NestJS + PostgreSQL/Prisma no MVP; nÃ£o criar microserviÃ§os sem justificativa operacional.
- Reutilizar catÃ¡logo, checkout, Stripe, webhooks, leads/atribuiÃ§Ã£o, conversas WhatsApp, outbox, gateway de IA, triagem e controle de acesso existentes.
- NÃ£o criar um segundo CRM, catÃ¡logo, checkout, mecanismo de pagamento, motor de treinos ou repositÃ³rio de links MFIT.
- A API Ã© a autoridade de negÃ³cio. n8n ou automaÃ§Ãµes externas podem orquestrar tarefas, mas nÃ£o tÃªm autoridade financeira ou de acesso.
- OpenAI Ã© provedor primÃ¡rio conforme configuraÃ§Ã£o aprovada; fallbacks Gemini/Groq/OpenRouter permanecem sujeitos a credenciais, limites, revisÃ£o de privacidade/compartilhamento e flags explÃ­citas. NÃ£o habilitar provedores gratuitos automaticamente.
- Mensagens proativas dependem de consentimento, templates aprovados quando fora da janela de atendimento e mecanismos de opt-out.
- Dados de saÃºde/lesÃ£o nÃ£o devem ser encaminhados aos provedores de IA; situaÃ§Ãµes clÃ­nicas ou de risco sÃ£o encaminhadas ao atendimento humano.

## 7. SequÃªncia de implementaÃ§Ã£o

1. **Consolidar baseline:** manter este escopo como referÃªncia e corrigir documentos conflitantes.
2. **Auditar o que jÃ¡ existe:** confirmar fluxo de lead/atribuiÃ§Ã£o, CTA da landing, WhatsApp IA, checkout, webhook, triagem, matcher, mapeamento MFIT e entrega. Reaproveitar mÃ³dulos existentes.
3. **Fechar jornada de aquisiÃ§Ã£o:** landing page com WhatsApp como CTA principal, contexto da campanha e correlaÃ§Ã£o segura do lead.
4. **Fechar jornada comercial:** IA FULL com catÃ¡logo/ofertas aprovadas, ferramentas limitadas e handoff humano.
5. **Fechar pagamento:** checkout e webhook assinado, idempotÃªncia, reconciliaÃ§Ã£o e estados de pedido.
6. **Fechar Treino Essencial:** pagamento confirmado â†’ triagem â†’ seleÃ§Ã£o determinÃ­stica â†’ validaÃ§Ã£o do mapeamento MFIT existente â†’ concessÃ£o e envio idempotentes.
7. **Fechar pÃ³s-venda:** suporte, acompanhamento, consentimento, opt-out, follow-up e upsell de ofertas aprovadas.
8. **Instrumentar o funil:** campanha, visita, clique/conversa WhatsApp, checkout, pagamento, triagem concluÃ­da, protocolo entregue, suporte e recompra; medir conversÃ£o, CAC, ROAS, ticket mÃ©dio e falhas.
9. **Homologar e liberar gradualmente:** testes unitÃ¡rios, integraÃ§Ã£o e E2E; validaÃ§Ã£o de seguranÃ§a, privacidade, catÃ¡logo, pagamentos, Meta/WhatsApp, observabilidade e rollback.

## 8. CritÃ©rios de aceite do fluxo Essencial

- Nenhuma triagem comeÃ§a antes de pagamento confirmado.
- A submissÃ£o Ã© vinculada ao pedido e cliente corretos.
- Respostas incompletas, incompatÃ­veis ou sem match Ãºnico nÃ£o geram entrega automÃ¡tica.
- Somente protocolo associado ao produto e versÃ£o vigente, publicada e aprovada podem ser entregues.
- O link MFIT existente Ã© preservado e usado sem alteraÃ§Ã£o.
- Webhook repetido, retry de mensagem ou reprocessamento nÃ£o duplica concessÃ£o nem entrega.
- O cliente consegue recuperar o acesso e solicitar atendimento humano.
- Toda seleÃ§Ã£o, concessÃ£o e tentativa de envio tem trilha de auditoria.

## 9. Estado e disciplina de execuÃ§Ã£o

DocumentaÃ§Ã£o e cÃ³digo encontrados no repositÃ³rio jÃ¡ contÃªm decisÃµes ADR sobre Essencial e triagem, alÃ©m de serviÃ§o e matcher de triagem. Isso Ã© evidÃªncia de implementaÃ§Ã£o parcial, nÃ£o prova isolada de que o fluxo esteja homologado em produÃ§Ã£o.

RelatÃ³rios de preflight devem separar claramente: (a) link cadastrado; (b) associaÃ§Ã£o produto/protocolo; (c) versÃ£o atual; (d) revisÃ£o/aprovaÃ§Ã£o; (e) publicaÃ§Ã£o; (f) elegibilidade da triagem. Um bloqueio em uma dessas etapas nÃ£o deve ser descrito genericamente como â€œlinks nÃ£o cadastradosâ€.

Nenhuma migraÃ§Ã£o, escrita no banco principal, alteraÃ§Ã£o de credenciais, envio real, ativaÃ§Ã£o de checkout, publicaÃ§Ã£o de catÃ¡logo ou deploy ocorre sem autorizaÃ§Ã£o especÃ­fica e gates de seguranÃ§a aprovados.

## 10. Documentos subordinados

- `DECISIONS.md`: ADRs e decisÃµes especÃ­ficas, incluindo ADR-005/006/009 sobre o Essencial e a triagem.
- `ARCHITECTURE.md`: mÃ³dulos, limites e invariantes tÃ©cnicos.
- `COMMERCIAL_EXECUTION_PLAN.md`: ofertas liberadas, preÃ§os e gates comerciais.
- `HYBRID_FUNNEL_AND_AI_PROVIDERS.md`: aquisiÃ§Ã£o WhatsApp-first e polÃ­tica de provedores.
- `POST_PURCHASE_WHATSAPP_ONBOARDING.md`: onboarding, triagem e entrega.
- `MVP_BACKLOG.md` e `PROJECT_PROGRESS.md`: execuÃ§Ã£o e estado verificÃ¡vel, sem redefinir o produto.
- `MFIT_LINK_AUDIT_20261126.md`: auditoria somente leitura confirmando 16/16 links MFIT cadastrados; bloqueio atual Ã© associaÃ§Ã£o ao Treino Essencial e elegibilidade/publicaÃ§Ã£o, nÃ£o novo cadastro.
- RELEASE_CHECKLIST.md e RELEASE_GATE.md: condiÃ§Ãµes de homologaÃ§Ã£o e liberaÃ§Ã£o.
