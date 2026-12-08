# Infraestrutura n8n — Treinador Ruan Business

Stack preparada para VPS Linux dedicada:
- n8n com versão fixada;
- PostgreSQL exclusivo para workflows, credenciais e execuções;
- Caddy como reverse proxy com TLS automático;
- PostgreSQL e porta interna do n8n sem publicação direta;
- rede interna isolada para o banco;
- volumes persistentes e retenção limitada do histórico.

## Topologia
Internet -> Caddy :80/:443 -> n8n :5678
n8n -> PostgreSQL :5432 (rede Docker interna)
n8n -> APIs externas via HTTPS

O PostgreSQL não publica portas no host. O n8n não acessa o banco operacional do Treinador Ruan Business.

## Requisitos
- VPS Linux LTS (Ubuntu 24.04 LTS ou Debian 12/13);
- 2 vCPU, 4 GB RAM e 80 GB SSD como ponto inicial;
- IP público estático e subdomínio dedicado;
- Docker Engine e Docker Compose v2;
- firewall: liberar somente SSH restrito ao IP administrativo, TCP 80 e TCP 443;
- backups criptografados fora da VPS.

## Preparação
1. Instale Docker Engine e Docker Compose.
2. Copie esta pasta para /opt/treinador-ruan-n8n.
3. Crie o DNS A/AAAA do subdomínio apontando para o IP da VPS.
4. Copie .env.example para .env.
5. Gere segredos independentes no servidor para POSTGRES_PASSWORD e N8N_ENCRYPTION_KEY.
6. Restrinja permissões: chmod 600 .env.
7. Confirme que o firewall permite 80/443.
8. Valide e inicie: docker compose config --quiet; docker compose pull; docker compose up -d.
9. Acesse o domínio HTTPS e crie o usuário proprietário com senha forte e MFA, se disponível.
10. Cadastre credenciais somente no Credentials Manager do n8n.

## Backups

Instale age e rclone no servidor, configure o destino remoto no rclone e defina BACKUP_AGE_RECIPIENT (chave pública age) e BACKUP_REMOTE (destino remoto rclone). Execute ./backup-postgres.sh diariamente por systemd timer/cron. Guarde a chave privada age fora da VPS. Teste a restauração em ambiente separado antes de produção.

## Gerar segredos
No Linux, execute no próprio servidor e não compartilhe os valores:
openssl rand -hex 32
openssl rand -hex 32
Use um valor para POSTGRES_PASSWORD e outro para N8N_ENCRYPTION_KEY.
Perder a chave de criptografia impede descriptografar credenciais salvas. Não a altere sem planejar migração e backup.

## Operação e segurança
- Não publique as portas 5678 ou 5432.
- Não exponha o Docker socket.
- Não use a tag latest; atualize N8N_VERSION deliberadamente após homologação e backup.
- Configure backup diário criptografado com cópia fora da VPS e teste restauração periodicamente. O script backup-postgres.sh exige age e rclone, criptografa o dump PostgreSQL e falha se o envio remoto não concluir. Guarde N8N_ENCRYPTION_KEY em um cofre de segredos separado do backup; sem ela as credenciais exportadas do banco não podem ser descriptografadas. Configure retenção e versionamento no storage remoto.
- Monitore healthchecks, espaço em disco, memória, falhas de workflow e fila/outbox no backend.
- Não registre tokens, payloads completos do WhatsApp ou dados pessoais nos logs.
- O editor fica acessível por HTTPS e protegido pela autenticação nativa do n8n. Adicione Cloudflare Access ou VPN como camada adicional.
- A Meta continua enviando webhooks diretamente ao NestJS, que valida assinatura e persiste eventos. Não passe o webhook público da Meta pelo n8n.
- O workflow da outbox chamará somente POST /api/v1/internal/whatsapp/outbox/process com o header x-internal-api-key, protegido pelo InternalApiKeyGuard. O controller processa lotes de 20 e retorna contadores claimed, sent, retrying, failed e dead. A chave deve ser guardada como credencial HTTP Header Auth no n8n, nunca em texto do workflow. O backend permanece responsável por idempotência, retries, estados e reconciliação. O main.ts usa HOST=127.0.0.1 por padrão; para integração entre hosts, publique a API somente por VPN/rede privada ou reverse proxy HTTPS com firewall restrito ao IP/VPN do n8n. Não exponha a API de administração diretamente à internet.

## Primeiro workflow previsto
Schedule Trigger (1 min) -> HTTP Request autenticado -> endpoint interno NestJS da outbox -> log de contadores.
O endpoint e o contrato devem ser confirmados no código da API antes de importar ou ativar o workflow.

## Limites desta preparação
Esta pasta não cria VPS, DNS, firewall, credenciais, workflows ativos nem conexão com a API. Esses passos dependem do provisionamento e da confirmação do domínio e endpoint interno.

