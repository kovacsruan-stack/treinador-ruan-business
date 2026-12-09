> **DECISÃO DE ESCOPO VIGENTE (30/11/2026):** este projeto é uma operação enxuta para vender produtos digitais e entregar o produto comprado pelo WhatsApp após confirmação do pagamento. Não é SaaS e não deve ganhar funcionalidades especulativas. Não implementar login. Priorizar exclusivamente checkout/Stripe, pedido pago, vínculo comprador-produto, WhatsApp, triagem Essencial quando aplicável, acesso MFIT/material, idempotência, recuperação de falhas e homologação ponta a ponta. O que não for necessário à venda/entrega fica adiado. A decisão completa e obrigatória está em [docs/PRODUCT_SCOPE_FREEZE.md](PRODUCT_SCOPE_FREEZE.md) e prevalece sobre roadmaps/backlogs anteriores.
># Personal Trainer Ruan IA — visão do produto

## Objetivo

Transformar o Treinador Ruan em uma operação digital de vendas e atendimento pelo WhatsApp, com uma IA capaz de conduzir o cliente desde a descoberta do produto até a compra, entrega, suporte e acompanhamento. O MVP deve gerar vendas reais antes de ampliar funcionalidades.

## Princípios

1. Receita e experiência do aluno antes de funcionalidades administrativas.
2. MFIT é a fonte oficial de prescrição, cadastro e entrega dos treinos. Não duplicar editor, histórico ou execução de treinos nesta plataforma.
3. A API própria é a fonte de verdade para catálogo, clientes, pedidos, pagamentos, direitos de acesso e eventos.
4. n8n orquestra integrações e rotinas; regras críticas de negócio e autorização permanecem na API.
5. A IA conversa e recomenda somente dentro de conteúdo, ofertas e políticas aprovados.
6. Pagamento, entrega e mensagens devem ser idempotentes, auditáveis e recuperáveis.
7. Atendimento humano deve ser possível a qualquer momento.

## Jornada completa

1. Descoberta: lead inicia conversa no WhatsApp ou chega por campanha/link.
2. Qualificação: Ruan IA entende objetivo, experiência, disponibilidade, limitações declaradas e intenção de compra sem fazer diagnóstico clínico.
3. Oferta: apresenta apenas produtos ativos, preços e condições cadastrados.
4. Checkout: cria ou apresenta checkout do provedor configurado.
5. Confirmação: webhook autenticado e idempotente atualiza pedido e pagamento.
6. Entrega: API verifica pedido pago, item adquirido, protocolo ativo e link MFIT configurado; registra concessão e solicita envio.
7. Onboarding: IA orienta cadastro e primeiro acesso no MFIT.
8. Acompanhamento: check-ins autorizados, suporte, dúvidas gerais sobre o produto e identificação de necessidade de atendimento humano.
9. Retenção: recuperação de clientes inativos, renovação e ofertas complementares com consentimento e regras de frequência.

## Limites da IA

- Não diagnosticar lesões ou doenças, prescrever tratamento ou substituir avaliação profissional.
- Não alterar treinos dentro do MFIT nem afirmar que sincronizou dados que não recebeu.
- Não inventar preços, links, bônus, resultados garantidos ou disponibilidade.
- Não liberar acesso sem autorização confirmada pela API.
- Encaminhar sinais de risco, dor aguda, sintomas relevantes, reclamações sensíveis e solicitações fora da base aprovada para atendimento humano.

## Aprendizado contínuo — Ruan Intelligence

A operação deve melhorar com evidências de atendimentos, tentativas de venda e resultados do funil. Eventos estruturados, métricas agregadas, avaliação de qualidade, análise de objeções e experimentos controlados alimentam propostas de melhoria. Nenhuma mudança de prompt, conteúdo, oferta ou política é publicada sem aprovação, versionamento e rollback. Não treinar automaticamente com transcrições reais nem usar dados de saúde/lesão ou pagamento no pipeline analítico. Ver docs/RUAN_INTELLIGENCE_LEARNING.md e ADR-013.
