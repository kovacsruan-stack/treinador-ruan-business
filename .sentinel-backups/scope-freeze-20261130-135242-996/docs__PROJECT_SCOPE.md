# Treinador Ruan Business — Escopo Mestre do Projeto

**Status:** baseline de produto e arquitetura aprovado  
**Atualizado:** 26/11/2026  
**Regra de precedência:** este documento consolida o escopo vigente. ADRs registram decisões específicas; documentos operacionais e backlog devem permanecer compatíveis com este escopo. Em caso de conflito, não reabrir uma decisão silenciosamente: registrar a divergência e solicitar decisão explícita.

## 1. Definição do produto

O Treinador Ruan Business é um sistema de aquisição, conversão, entrega digital e relacionamento com clientes para os produtos do Treinador Ruan. Seu trabalho principal é transformar tráfego pago em conversas comerciais no WhatsApp, converter interessados em compradores, entregar o produto digital correto e sustentar o pós-venda.

**Não é:**

- uma plataforma comercial/CRM para terceiros ou gestão de academias;
- um construtor de treinos ou editor de exercícios;
- uma plataforma substituta do MFIT;
- um sistema de gestão de equipe, agenda de academia ou prescrição clínica.

Registros internos de leads, clientes, pedidos, pagamentos, consentimentos e conversas são componentes operacionais necessários ao funil; isso não transforma o produto em um CRM independente.

## 2. Jornada oficial e obrigatória

**Tráfego pago → Landing page → WhatsApp com IA → recomendação/oferta → checkout → pagamento confirmado → onboarding/triagem quando aplicável → entrega do produto → suporte e pós-venda → recompra/upsell.**

- A landing page tem o WhatsApp como CTA primário e caminho principal de conversão.
- O WhatsApp com IA é parte central da experiência comercial, não um canal opcional secundário.
- Checkout e pagamento são executados por integração confiável; a IA nunca confirma pagamento por texto, comprovante enviado ou inferência.
- A atribuição de campanha deve acompanhar o lead até a compra sempre que houver consentimento e identificadores disponíveis.
- A API própria é autoridade para catálogo, preço, pedido, pagamento, elegibilidade e concessão de acesso.

## 3. Papel da IA — FULL

A IA atua ao longo do ciclo de vida do cliente:

1. **Pré-venda:** responder dúvidas, entender a necessidade, explicar ofertas aprovadas, recomendar o produto adequado, tratar objeções e conduzir ao checkout.
2. **Onboarding e entrega:** orientar os próximos passos, conduzir triagem pós-compra quando exigida pelo produto e comunicar o resultado validado pelo backend.
3. **Suporte:** consultar informações autorizadas de pedido e acesso, responder dúvidas com base aprovada e encaminhar exceções para atendimento humano.
4. **Pós-venda e relacionamento:** acompanhar a experiência, realizar follow-ups permitidos e respeitar consentimento, janela de atendimento, frequência e opt-out.
5. **Promoções e upsell:** apresentar ofertas complementares somente quando aprovadas, elegíveis e permitidas pelo consentimento e pelas regras comerciais.

A IA conversa e coleta informações; não altera preço, não confirma pagamento, não cria links, não concede acesso, não inventa produto/protocolo e não substitui decisão profissional. Regras críticas permanecem determinísticas no backend. Handoff humano deve estar disponível.

## 4. Treino Essencial — decisão fechada de entrega

**Modelo aprovado: triagem pós-compra.** Não substituir por link único fixo nem por seleção definitiva pré-compra sem nova decisão explícita.

1. O cliente compra o produto Treino Essencial.
2. O sistema aguarda confirmação autenticada do pagamento.
3. Após a confirmação, inicia a triagem pelo WhatsApp.
4. As respostas são persistidas e avaliadas pelas regras de elegibilidade já definidas.
5. O backend seleciona exatamente um protocolo elegível, ou encaminha para revisão humana quando não houver correspondência única e segura.
6. O acesso é concedido e o link correspondente é enviado ao cliente.

A triagem não cria um treino novo nem promete prescrição individualizada. Ela seleciona, entre os protocolos existentes e aprovados, o mais compatível com as respostas coletadas.

## 5. MFIT — cadastro existente, preservar

O MFIT permanece como plataforma oficial de cadastro, prescrição e entrega dos treinos. **Os links MFIT já foram cadastrados anteriormente pelo responsável pelo projeto. Não solicitar novo cadastro, não substituir, não regenerar e não sobrescrever esses links como parte do plano padrão.**

A arquitetura deve reutilizar o mapeamento já existente no catálogo: produto → protocolo elegível → versão vigente/aprovada → link MFIT cadastrado. A associação e a URL devem ser lidas da fonte de dados existente; não duplicar URLs em campos paralelos nem permitir que a IA escolha ou produza URLs.

O trabalho técnico pendente, quando aplicável, é somente auditar a integridade do cadastro existente, validar associação, domínio HTTPS, estado de publicação/revisão e correspondência com a triagem. Se um relatório indicar ausência de link, primeiro investigar se a consulta está lendo a tabela, versão, ambiente ou associação correta. Não concluir que o usuário precisa cadastrar novamente.

A entrega deve ser idempotente, auditável e recuperável. O sistema não envia acesso antes do pagamento confirmado e não envia protocolo sem elegibilidade validada.

## 6. Limites de escopo e arquitetura

- Manter o monólito modular NestJS + PostgreSQL/Prisma no MVP; não criar microserviços sem justificativa operacional.
- Reutilizar catálogo, checkout, Stripe, webhooks, leads/atribuição, conversas WhatsApp, outbox, gateway de IA, triagem e controle de acesso existentes.
- Não criar um segundo CRM, catálogo, checkout, mecanismo de pagamento, motor de treinos ou repositório de links MFIT.
- A API é a autoridade de negócio. n8n ou automações externas podem orquestrar tarefas, mas não têm autoridade financeira ou de acesso.
- OpenAI é provedor primário conforme configuração aprovada; fallbacks Gemini/Groq/OpenRouter permanecem sujeitos a credenciais, limites, revisão de privacidade/compartilhamento e flags explícitas. Não habilitar provedores gratuitos automaticamente.
- Mensagens proativas dependem de consentimento, templates aprovados quando fora da janela de atendimento e mecanismos de opt-out.
- Dados de saúde/lesão não devem ser encaminhados aos provedores de IA; situações clínicas ou de risco são encaminhadas ao atendimento humano.

## 7. Sequência de implementação

1. **Consolidar baseline:** manter este escopo como referência e corrigir documentos conflitantes.
2. **Auditar o que já existe:** confirmar fluxo de lead/atribuição, CTA da landing, WhatsApp IA, checkout, webhook, triagem, matcher, mapeamento MFIT e entrega. Reaproveitar módulos existentes.
3. **Fechar jornada de aquisição:** landing page com WhatsApp como CTA principal, contexto da campanha e correlação segura do lead.
4. **Fechar jornada comercial:** IA FULL com catálogo/ofertas aprovadas, ferramentas limitadas e handoff humano.
5. **Fechar pagamento:** checkout e webhook assinado, idempotência, reconciliação e estados de pedido.
6. **Fechar Treino Essencial:** pagamento confirmado → triagem → seleção determinística → validação do mapeamento MFIT existente → concessão e envio idempotentes.
7. **Fechar pós-venda:** suporte, acompanhamento, consentimento, opt-out, follow-up e upsell de ofertas aprovadas.
8. **Instrumentar o funil:** campanha, visita, clique/conversa WhatsApp, checkout, pagamento, triagem concluída, protocolo entregue, suporte e recompra; medir conversão, CAC, ROAS, ticket médio e falhas.
9. **Homologar e liberar gradualmente:** testes unitários, integração e E2E; validação de segurança, privacidade, catálogo, pagamentos, Meta/WhatsApp, observabilidade e rollback.

## 8. Critérios de aceite do fluxo Essencial

- Nenhuma triagem começa antes de pagamento confirmado.
- A submissão é vinculada ao pedido e cliente corretos.
- Respostas incompletas, incompatíveis ou sem match único não geram entrega automática.
- Somente protocolo associado ao produto e versão vigente, publicada e aprovada podem ser entregues.
- O link MFIT existente é preservado e usado sem alteração.
- Webhook repetido, retry de mensagem ou reprocessamento não duplica concessão nem entrega.
- O cliente consegue recuperar o acesso e solicitar atendimento humano.
- Toda seleção, concessão e tentativa de envio tem trilha de auditoria.

## 9. Estado e disciplina de execução

Documentação e código encontrados no repositório já contêm decisões ADR sobre Essencial e triagem, além de serviço e matcher de triagem. Isso é evidência de implementação parcial, não prova isolada de que o fluxo esteja homologado em produção.

Relatórios de preflight devem separar claramente: (a) link cadastrado; (b) associação produto/protocolo; (c) versão atual; (d) revisão/aprovação; (e) publicação; (f) elegibilidade da triagem. Um bloqueio em uma dessas etapas não deve ser descrito genericamente como “links não cadastrados”.

Nenhuma migração, escrita no banco principal, alteração de credenciais, envio real, ativação de checkout, publicação de catálogo ou deploy ocorre sem autorização específica e gates de segurança aprovados.

## 10. Documentos subordinados

- `DECISIONS.md`: ADRs e decisões específicas, incluindo ADR-005/006/009 sobre o Essencial e a triagem.
- `ARCHITECTURE.md`: módulos, limites e invariantes técnicos.
- `COMMERCIAL_EXECUTION_PLAN.md`: ofertas liberadas, preços e gates comerciais.
- `HYBRID_FUNNEL_AND_AI_PROVIDERS.md`: aquisição WhatsApp-first e política de provedores.
- `POST_PURCHASE_WHATSAPP_ONBOARDING.md`: onboarding, triagem e entrega.
- `MVP_BACKLOG.md` e `PROJECT_PROGRESS.md`: execução e estado verificável, sem redefinir o produto.
- `MFIT_LINK_AUDIT_20261126.md`: auditoria somente leitura confirmando 16/16 links MFIT cadastrados; bloqueio atual é associação ao Treino Essencial e elegibilidade/publicação, não novo cadastro.
- RELEASE_CHECKLIST.md e RELEASE_GATE.md: condições de homologação e liberação.
