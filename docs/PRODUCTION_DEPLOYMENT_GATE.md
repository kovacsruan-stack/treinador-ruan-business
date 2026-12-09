# Gate de publicação — Treinador Ruan Business

## Estado verificado

- Frontend permanece publicado na Vercel; este gate não altera o projeto existente.
- Banco Supabase treinador-ruan-business-db, região sa-east-1, PostgreSQL 17.
- 34 migrations aplicadas; 33 tabelas no schema public.
- RLS habilitado nas 33 tabelas. Sem policies públicas, anon e authenticated não recebem acesso às tabelas por padrão.
- Backend NestJS 11 com adaptador Express e Prisma 6.
- Bootstrap atual abre servidor HTTP (app.listen) e não exporta handler serverless.
- Prisma Client usa engine Node; não está configurado para Cloudflare Workers.
- Existem workers com setInterval; eles não devem rodar como processos persistentes dentro de funções serverless/Workers.
- O .env local usa banco local; não é configuração válida para o provedor remoto.
- Checkout Stripe e workers externos devem permanecer desativados até homologação.

## Decisão de arquitetura

Não publicar o NestJS atual diretamente como Cloudflare Worker. O runtime não é equivalente a um processo Node persistente. A combinação atual de Nest Express, Prisma Client/engine e workers com timers exige adaptação arquitetural.

A opção de menor risco é executar NestJS em runtime Node.js compatível com funções serverless ou container e manter Supabase como PostgreSQL. A Vercel pode ser avaliada para uma função Node no mesmo projeto, mas antes é necessário confirmar Root Directory, framework/build settings e limites do plano. Não alterar a configuração do frontend publicado sem essa confirmação.

Cloudflare Workers pode continuar como camada edge/proxy ou receber uma API reescrita especificamente para Workers, com acesso ao banco por driver compatível e processamento assíncrono externo. Isso não é deploy direto do backend atual.

## Variáveis necessárias no ambiente remoto

Obrigatórias:
- NODE_ENV=production
- DATABASE_URL apontando para Supabase, com TLS e pool adequado ao runtime escolhido.
- INTERNAL_API_KEY com pelo menos 32 caracteres aleatórios.

Manter inicialmente:
- CHECKOUT_ENABLED=false
- STRIPE_WEBHOOK_WORKER_ENABLED=false
- WHATSAPP_INBOUND_WORKER_ENABLED=false
- WHATSAPP_OUTBOX_WORKER_ENABLED=false
- META_LEAD_EVENTS_WORKER_ENABLED=false
- WHATSAPP_DELIVERY_STATUS_WORKER_ENABLED=false

Nunca usar service_role no browser. Credenciais administrativas, strings PostgreSQL e segredos Stripe/Meta/IA devem existir apenas no ambiente server-side.

## Verificações locais

Executar npm run preflight:production, npm run build, npx prisma validate, npm run lint, npm test -- --runInBand e npm run test:e2e -- --runInBand.

O preflight valida presença/formato sem imprimir valores secretos. Deve ser executado com variáveis do provedor configuradas; não requer colocar credenciais no repositório.

## Bloqueios antes de produção

1. Escolher e confirmar runtime Node final.
2. Configurar connection string Supabase adequada ao runtime, sem expor credenciais.
3. Testar Prisma, leitura e escrita com transação de teste reversível.
4. Definir acesso server-side; não abrir policies RLS amplas.
5. Adaptar workers para filas/cron externos ou serviço persistente.
6. Homologar webhooks com payload bruto e assinatura Stripe/Meta.
7. Configurar secrets no provedor e testar endpoints de saúde.
8. Só então publicar e apontar o frontend para a URL da API.

## Segurança operacional

- Não executar migrations automaticamente no cold start.
- Não habilitar checkout, WhatsApp ou eventos Meta sem homologação e autorização.
- Não substituir o .env local nem alterar credenciais locais durante configuração remota.
- Não fazer commit, push ou deploy como parte deste gate.

## Escopo autorizado atual — 30/11/2026

O gate de release mais recente (docs/RELEASE_GATE.md) registra a decisão do proprietário de manter o projeto local, sem Git remote, deploy público ou infraestrutura paga até comprovar viabilidade comercial. Essa decisão prevalece sobre qualquer checklist genérico de publicação neste documento.

Portanto:
- Não publicar a API nem alterar o projeto Vercel neste ciclo.
- Não criar Worker Cloudflare, serviço pago ou endpoint público.
- O Supabase Free foi provisionado e protegido com RLS, mas a aplicação local ainda usa o banco indicado pelo .env local; a conexão remota não foi trocada nem homologada.
- As migrações locais pendentes devem ser comparadas com as 34 aplicadas no Supabase antes de qualquer sincronização futura.
- A próxima entrega autorizada é validar a execução local e os fluxos sintéticos sem mensagens externas, preservando Stripe Live, checkout e workers externos desativados.