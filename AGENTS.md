# Instruções obrigatórias para agentes — Treinador Ruan Business

Antes de planejar, alterar ou sugerir trabalho neste repositório, leia integralmente:

1. docs/PRODUCT_SCOPE_FREEZE.md
2. docs/PROJECT_SCOPE.md
3. docs/CONTINUITY_STATE.md
4. docs/POST_PURCHASE_WHATSAPP_ONBOARDING.md

## Objetivo atual

Este repositório atende uma operação enxuta de venda de produtos digitais do Treinador Ruan. A prioridade é concluir e homologar a entrega correta pelo WhatsApp após a confirmação do pagamento. Não tratar o projeto como SaaS ou plataforma para terceiros.

## Prioridade única

Compra → confirmação Stripe por webhook assinado → pedido PAID → associação comprador/telefone/produto → WhatsApp → triagem determinística quando aplicável → link MFIT existente e material de instrução → registro de entrega e recuperação de falhas.

## Não construir sem pedido explícito

- Login, senha, sessões ou portal de usuário.
- SaaS, multi-tenant, white-label ou multiempresa.
- App próprio, área do aluno ou substituto do MFIT.
- Dashboards sofisticados, BI ou CRM independente.
- Novos planos, assinaturas, upsell, retenção ou funcionalidades comerciais hipotéticas.
- Agentes extras, microserviços, novos motores de treino, integrações ou refatorações sem impacto comprovado na compra/entrega.

## Regra para aceitar uma tarefa

Só executar se for diretamente necessária para vender, receber/confirmar pagamento, entregar o produto comprado, recuperar falha de entrega ou atender requisito real de segurança/privacidade desse fluxo. Reutilizar módulos e dados existentes. Se não passar nesse critério, classificar como adiado e não implementar.

## Restrições operacionais

- Não alterar Jarvis.
- Não publicar, fazer deploy, ativar checkout real, efetuar cobranças ou enviar mensagens reais sem autorização explícita.
- Não executar migrações ou modificar dados/configurações remotas sem autorização explícita.
- Não alterar .env, segredos, chaves ou credenciais.
- Fazer backup antes de editar arquivos existentes.
- Preservar todas as alterações locais; não executar git reset, checkout, clean, stash, commit ou push.
- Não alegar que entrega está concluída sem homologar a jornada ponta a ponta.
- Trabalhar em blocos grandes e coesos, com testes focados no fluxo de compra e entrega.

Em caso de conflito, docs/PRODUCT_SCOPE_FREEZE.md é a fonte de verdade e prevalece sobre roadmaps e backlogs antigos. Só o responsável pode alterar esta decisão.
