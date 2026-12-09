# Hospedagem gratuita com Oracle Cloud Always Free

## Arquitetura
- Oracle Cloud Always Free: VM Linux ARM64 dentro da cota gratuita.
- Docker Compose: NestJS, PostgreSQL e Caddy.
- Caddy: HTTPS automático por Let's Encrypt.
- Mesmo domínio: / serve public/ e /api/* encaminha para NestJS.
- PostgreSQL sem porta pública e com volume persistente.

## Pré-requisitos
1. Criar conta Oracle Cloud Free Tier e selecionar região com capacidade Always Free.
2. Criar VM Ampere A1 Always Free com Ubuntu ARM64, sem ultrapassar 2 OCPUs e 12 GB de RAM.
3. Reservar IP público e liberar TCP 80 e 443. Não abrir 5432 nem 3000.
4. Registrar subdomínio gratuito no DuckDNS e apontá-lo para o IP público da VM.
5. Instalar Docker Engine e Docker Compose na VM.
6. Clonar o repositório na VM. Nunca enviar .env local ou credenciais de desenvolvimento.

## Configuração
Criar .env.production a partir de .env.production.example.
Gerar segredos diferentes com openssl rand -hex 32 para POSTGRES_PASSWORD e INTERNAL_API_KEY.
Preencher SITE_DOMAIN com o DuckDNS já apontado para o IP público.

O Compose monta DATABASE_URL para o serviço db na rede privada. A porta PostgreSQL não é publicada.
Revisar as variáveis obrigatórias em src/shared/infrastructure/config/environment.validation.ts.
Manter checkout e workers externos desativados durante a primeira implantação.

## Build e migração inicial
Na VM, na raiz do projeto:

    docker compose --env-file .env.production -f docker-compose.production.yml build
    docker compose --env-file .env.production -f docker-compose.production.yml run --rm migrate
    docker compose --env-file .env.production -f docker-compose.production.yml up -d

A migração aplica somente arquivos versionados em prisma/migrations. Fazer backup antes de migrations em qualquer banco com dados existentes.

## Verificação
    docker compose --env-file .env.production -f docker-compose.production.yml ps
    docker compose --env-file .env.production -f docker-compose.production.yml logs --tail=100 app web

Testar:
- https://SEU_DOMINIO/
- https://SEU_DOMINIO/api/v1/health/live
- https://SEU_DOMINIO/api/v1/health/ready

A rota ready deve confirmar a conexão com PostgreSQL.

## Operação segura
- Não habilitar checkout antes de configurar URLs HTTPS, Stripe e webhook público.
- Não usar chaves Stripe LIVE durante homologação.
- O código atual valida NODE_ENV=production exigindo chave Stripe LIVE quando uma chave Stripe é informada. Portanto, não inserir sk_test_ no ambiente production sem alteração explícita da política e testes. Checkout permanece desativado.
- Workers de WhatsApp, Meta e envios externos permanecem desligados.
- Criar backups regulares do PostgreSQL e testar restauração.
- Atualizar VM e imagens Docker periodicamente.

## Limitações do Always Free
A criação da VM depende de capacidade regional. Oracle exige verificação da conta com cartão. Instâncias Always Free ociosas podem ser recuperadas conforme política de utilização da Oracle. Recursos fora dos limites Always Free podem gerar cobrança. Não migrar para Pay As You Go nem provisionar recursos pagos se a meta for custo zero.
