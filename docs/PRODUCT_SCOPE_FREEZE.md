# DECISÃO DE ESCOPO OBRIGATÓRIA — PRODUTO DIGITAL COM ENTREGA PELO WHATSAPP

**Status:** decisão explícita do responsável pelo produto; vigente a partir de 30/11/2026.  
**Precedência:** esta decisão prevalece sobre backlog, roadmap, visão, planos comerciais e documentos anteriores que proponham funcionalidades fora do fluxo essencial. Nenhum chat novo deve reabrir ou ampliar este escopo sem pedido explícito do responsável.

## Objetivo único da fase atual

Colocar à venda o produto digital aprovado e garantir que cada comprador receba corretamente o que comprou. O projeto NÃO é um SaaS, não é um produto para vender a terceiros e não deve ser desenvolvido como uma plataforma ampla. É uma operação enxuta de venda e entrega dos produtos digitais do Treinador Ruan.

**Fluxo principal obrigatório:**

1. Cliente acessa a landing page e escolhe o produto que estiver efetivamente liberado para venda.
2. Cliente informa os dados mínimos necessários e realiza o pagamento pelo checkout existente.
3. O backend confirma o pagamento por evento Stripe assinado; redirecionamento do navegador ou comprovante enviado pelo cliente nunca comprovam pagamento.
4. O pedido é associado ao comprador e ao produto corretos.
5. O sistema inicia a jornada de entrega pelo WhatsApp, com consentimento e validação do número conforme as regras existentes.
6. Quando aplicável, o Treino Essencial passa pela triagem pós-compra determinística já definida; o backend seleciona somente protocolo aprovado e elegível, usando o vínculo e link MFIT já cadastrados.
7. O comprador recebe pelo WhatsApp o acesso correto ao MFIT e o material de orientação/instruções correspondente (incluindo o PDF quando aplicável).
8. O sistema registra tentativas, confirmação/estado de entrega, falhas e permite reprocessamento seguro ou atendimento humano.

**Resultado esperado:** cliente paga → pagamento é confirmado → pedido é identificado → produto correto é preparado → WhatsApp entrega acesso e instruções → falhas podem ser recuperadas sem duplicar concessões ou envios.

## Escopo permitido — somente o necessário para essa operação

- Landing page e CTA/checkout já existentes, apenas correções diretamente necessárias à conversão e à compra.
- Stripe em modo de teste para homologação, webhook assinado, idempotência, reconciliação de pedidos, estados de pagamento e reembolso.
- Cadastro mínimo do comprador e vínculo correto entre telefone, cliente, pedido e produto.
- Jornada WhatsApp pós-compra, link de início de conversa, validação de remetente, consentimento, templates aprovados quando exigidos pela janela da Meta e handoff humano.
- Triagem do Treino Essencial já definida, seleção determinística de protocolo aprovado e uso do cadastro MFIT existente.
- Entrega de link MFIT e arquivos/instruções corretos pelo WhatsApp.
- Outbox/worker, retries limitados, idempotência, dead-letter, registro de status e mecanismo simples de recuperação de falhas.
- Segurança, privacidade, logs, monitoramento e backup mínimos que protejam compra, dados e entrega.
- Testes unitários, integração e E2E focados na jornada completa de compra e entrega.
- Documentação operacional curta para configurar, testar, liberar e recuperar a entrega.

## Fora do escopo — não construir agora

Não iniciar, ampliar ou priorizar sem autorização expressa:

- SaaS, multiempresa, multi-tenant, white-label ou produto para terceiros.
- Login, autenticação por senha, contas de usuário ou portal de acesso próprio. **O responsável declarou explicitamente que não quer login.**
- Aplicativo mobile próprio, área do aluno própria ou substituto do MFIT.
- Dashboard sofisticado, BI, analytics avançado, relatórios complexos ou painéis administrativos que não sejam essenciais à operação.
- CRM independente, lead scoring sofisticado, automações comerciais avançadas, agentes adicionais ou arquitetura de agentes complexa.
- Assinaturas, planos recorrentes, Clube, Consultoria Premium, upsell, retenção automatizada ou novos produtos enquanto não houver validação comercial explícita. Só vender ofertas já aprovadas e realmente prontas; nesta fase, o Treino Essencial é a referência principal.
- Gamificação, comunidade, agenda, gestão de equipe, gestão de academia ou recursos para personal trainers terceiros.
- Novos motores de treino, editores, prescrições ou repositórios paralelos de protocolos e links MFIT.
- Microserviços, migração de stack, n8n ou novas integrações se não forem indispensáveis para concluir e operar a entrega.
- Refatorações amplas, otimizações especulativas, infraestrutura de escala futura ou qualquer tarefa que não remova um bloqueio real da compra/entrega.

## Regra de priorização obrigatória

Antes de iniciar qualquer tarefa, responder:

1. Isso é necessário para receber uma compra, confirmar o pagamento, entregar o produto comprado ou recuperar uma falha de entrega?
2. É um requisito real de segurança, privacidade ou conformidade para esse fluxo?
3. Existe uma funcionalidade ou módulo que já resolve isso e pode ser reutilizado?

Só executar se a resposta a 1 ou 2 for sim e a solução não duplicar algo existente. Reutilizar o que já existe; não criar módulos, telas, tabelas, serviços ou integrações por antecipação. Se não for necessário agora, registrar como ADIADO — FORA DO ESCOPO ATUAL, sem implementação.

## Ordem de execução

**P0 — Fechar entrega:** auditar o fluxo real existente; confirmar Stripe → pedido PAID → vínculo comprador/telefone → WhatsApp → triagem (quando aplicável) → link MFIT/material PDF → registro de entrega. Corrigir apenas lacunas comprovadas.

**P0 — Falhas e proteção:** garantir assinatura de webhook, idempotência, prevenção de envio antes do pagamento, consentimento, proteção de dados, retry sem duplicidade e recuperação de mensagens com falha.

**P0 — Homologar:** simular compra aprovada, pendente, recusada, reembolso, webhook repetido/fora de ordem, comprador sem WhatsApp configurado, mensagem fora da janela/template necessário, envio falho e reprocessamento. Usar ambiente de teste e destinatários controlados.

**P1 — Preparar liberação:** configurar credenciais e templates reais somente com autorização, verificar material e links, executar um teste controlado e documentar operação/recuperação.

**Depois de vender:** somente dados reais de vendas, suporte e falhas podem justificar a próxima melhoria. Não antecipar recursos hipotéticos.

## Restrições permanentes de execução

- Não implementar login ou autenticação por senha.
- Não alterar o Jarvis.
- Não publicar, fazer deploy, abrir checkout real, cobrar, enviar mensagens reais ou ativar workers externos sem autorização explícita.
- Não executar migrações, alterar dados/configurações remotas, grants ou políticas do Supabase sem autorização.
- Não modificar segredos ou arquivos .env.
- Fazer backup único e verificável antes de editar arquivos existentes; não sobrescrever backups.
- Preservar o trabalho local e as alterações preexistentes; não executar reset, checkout, clean, stash, commit ou push.
- Preferir blocos grandes e coesos: implementar, testar e validar o fluxo completo antes de relatar.
- Ao trocar de chat, ler primeiro este documento, docs/PROJECT_SCOPE.md, docs/CONTINUITY_STATE.md e docs/POST_PURCHASE_WHATSAPP_ONBOARDING.md. Esta decisão deve ser tratada como contexto obrigatório.

## Critério de conclusão

O escopo desta fase só está concluído quando uma compra de teste confirmada gera exatamente um pedido correto e uma entrega correta pelo WhatsApp, com o link/material certo, sem liberação para pedido não pago, sem duplicidade e com falhas recuperáveis. Não exigir dashboard, SaaS, login ou funcionalidades futuras para declarar concluído este objetivo.
