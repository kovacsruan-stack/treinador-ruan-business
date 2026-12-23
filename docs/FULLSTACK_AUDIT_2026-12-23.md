# Auditoria fullstack — 23/12/2026

Escopo: backend, frontend, automação, segurança/LGPD, testes/CI, observabilidade e deploy. Consultas ao ChatGPT e ao Gemini foram feitas com as evidências abaixo; as recomendações foram filtradas pelo código e pelas decisões já documentadas do projeto. Sem contato com leads reais, sem merge e sem deploy nesta etapa.

## Evidências
- Backend NestJS 11 + Prisma + PostgreSQL; módulos: access-control, admin, billing, checkout, customers, integrations, leads, operations-alerts, student-retention, subscriptions, triage, whatsapp-access.
- Bootstrap: Helmet, CORS por ambiente, ValidationPipe com whitelist, filtro global de exceções, shutdown hooks e rate-limit em memória (Map) só para `POST /leads`.
- Frontend estático em `public/` (dezenas de páginas, JS inline/minificado), `api/` e `middleware.js` na Vercel.
- CI Node 24: `npm ci`, Prisma generate, format:check, lint, testes, e2e, build e `npm audit --audit-level=high`.
- `format:check` falhava por arquivos novos e por assets públicos pré-existentes; HTML público com atributos sem aspas não é parseado pelo Prettier.
- Dependabot, secret scanning, push protection, code scanning e reporte privado estavam desligados; foram ativados em 23/12/2026 e surgiram 6 alertas para triagem.
- `innerHTML` em `public/comecar/index.html` interpolava o nome digitado (self-XSS); corrigido para `textContent`/`createElement` nesta branch.
- Automação pós-trial MFIT: PR draft #70, dry-run por padrão, tarefa interna idempotente D+1/D+3/D+7, sem envio e sem presumir uso/conclusão do trial (não há API MFIT confirmada).

## P0 — antes de produção/escala
1. Triar os 6 alertas de segurança e manter Dependabot/secret scanning/push protection ligados; ativar code scanning (CodeQL) com workflow versionado.
2. Eliminar `innerHTML` com dado do usuário/externo no frontend (usar `textContent`); revisar assets que montam HTML com avaliações/dados dinâmicos.
3. Autorização por recurso em rotas administrativas/financeiras (não só autenticação/chave interna), com testes negativos (401/403/404 sem vazar existência).
4. Idempotência e transação em checkout/billing/webhooks/automação: chave única, máquina de estados, replay de webhook sem duplicar cobrança, acesso ou mensagem.
5. Rate-limit distribuído/persistente para rotas públicas e de autenticação; o Map em memória não protege múltiplas instâncias/serverless.
6. CI verde de ponta a ponta: separar format de `src/test` e de `public/`, corrigir HTML inválido para o Prettier ou excluir `public/` do check com justificativa; nunca mascarar falha removendo o gate.

## P1 — próximo ciclo
- Backend: DTOs/contratos versionados, paginação/filtros com limite, índices para consultas quentes, timeouts/retry com backoff em integrações, outbox para efeitos externos.
- Frontend: CSP/headers na Vercel, acessibilidade (foco, labels, contraste), performance (imagens, JS inline), SEO/OG consistentes e teste de smoke das páginas críticas (`/goal/`, `/comecar/`).
- Automação: scheduler só após homologação dry-run; kill-switch, janela comercial, opt-out revalidado no envio, métricas por etapa e alerta de fila travada.
- LGPD: minimização em logs, retenção/expurgo, exportação/exclusão, registro de consentimento e revisão de dados de saúde/treino coletados.
- Testes: cobertura de fluxos críticos (lead→trial→follow-up, checkout, webhook, opt-out), e2e com banco efêmero, testes de contrato das integrações e regressão de XSS.
- Observabilidade: logs estruturados com correlation-id, métricas de erro/latência/fila, alertas acionáveis e runbook de incidente/rollback.

## P2 — evolução
- Consolidar páginas estáticas duplicadas, design system, tipagem compartilhada front/back, cache/CDN, filas dedicadas e dashboards de conversão por etapa do funil.

## O que não fazer
- Não enviar mensagem automática pós-trial antes de homologar consentimento, opt-out, horário e parada por resposta/conversão/perda.
- Não inventar evento de conclusão MFIT sem API/webhook confirmado.
- Não desligar gates de CI/segurança para “passar” o PR; corrigir a causa ou registrar exceção temporária com dono e prazo.
- Não logar segredo, token, telefone/e-mail completos ou dado de saúde.

## Critérios de aceite
- [ ] CI verde (format, lint, unit, e2e, build, audit) ou exceção documentada e datada.
- [ ] Alertas de segurança triados; nenhum crítico/alto sem dono e prazo.
- [ ] Sem `innerHTML` com dado não confiável; teste manual com nome contendo markup não executa script.
- [ ] Pós-trial em dry-run validado com lead fictício; repetição não duplica tarefa; opt-out/terminal bloqueiam.
- [ ] Rollback e kill-switch documentados antes de qualquer disparo real.
