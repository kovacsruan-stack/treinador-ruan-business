# n8n Local — Treinador Ruan Business

Esta configuração é gratuita e destinada a desenvolvimento/homologação no Windows com Docker Desktop.

## Acesso
http://localhost:5678

A porta é publicada somente em 127.0.0.1. Não é acessível pela rede local nem pela internet.

## Instalação
1. Copie .env.local.example para .env.local.
2. Gere uma chave exclusiva com PowerShell:
   [System.Convert]::ToHexString([System.Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
3. Cole o valor em N8N_ENCRYPTION_KEY no arquivo .env.local.
4. Inicie com os comandos:
   docker compose --env-file .env.local -f docker-compose.local.yml config --quiet
   docker compose --env-file .env.local -f docker-compose.local.yml pull
   docker compose --env-file .env.local -f docker-compose.local.yml up -d
   docker compose --env-file .env.local -f docker-compose.local.yml ps
5. Abra http://localhost:5678 e crie o usuário proprietário.

## Persistência e backup
Workflows, credenciais e banco SQLite ficam no volume Docker n8n_local_data.
Faça backup periódico do volume e guarde a N8N_ENCRYPTION_KEY separadamente. Não apague o volume ao atualizar ou reiniciar.

## Limitações desta fase
- Não recebe webhooks públicos da Meta.
- Não deve ser usado para operação 24/7 ou automações que dependam do computador ligado.
- O workflow WhatsApp Outbox Worker está criado, mas permanece inativo. Não ativar até homologar Meta em ambiente de teste, revisar a fila e aprovar operação controlada.
- O endpoint interno exige x-internal-api-key; o backend continua sendo a autoridade de negócio.
- A API NestJS escuta em 0.0.0.0:3000 para permitir acesso do container n8n via host.docker.internal. A regra de firewall limita a entrada às sub-redes Docker configuradas; não exponha a porta por roteador ou rede pública.
- A chave INTERNAL_API_KEY fica somente no .env do backend (ignorado pelo Git) e na credencial HTTP Header Auth do n8n. Nunca registre nem compartilhe o valor.
- Para acesso externo, webhooks públicos e operação contínua, migrar para VPS Linux ou outro host dedicado com HTTPS e firewall.

## Workflows preparados
- Treinador Ruan - WhatsApp Outbox Worker: Schedule Trigger a cada minuto, POST autenticado para a outbox, retry limitado; permanece inativo porque pode enviar mensagens reais.
- Treinador Ruan - API Health Monitor: Schedule Trigger a cada cinco minutos, GET de readiness (API + PostgreSQL); permanece inativo até validar política de operação.

## Inicialização local
Execute powershell -ExecutionPolicy Bypass -File scripts/start-local-stack.ps1 na raiz do projeto. O script verifica a chave interna sem exibi-la, inicia a API compilada se necessário, sobe o n8n e consulta readiness. Ele não ativa workflows.

Para iniciar automaticamente no logon do usuário atual, registre a tarefa (opcional):
powershell -ExecutionPolicy Bypass -File scripts/register-local-startup-task.ps1 -Install
Para remover:
powershell -ExecutionPolicy Bypass -File scripts/register-local-startup-task.ps1 -Uninstall
A tarefa usa execução interativa sem privilégios elevados e não ativa workflows. O registro não foi executado automaticamente.

## Comandos
Parar: docker compose --env-file .env.local -f docker-compose.local.yml down
Iniciar: docker compose --env-file .env.local -f docker-compose.local.yml up -d
Logs: docker compose --env-file .env.local -f docker-compose.local.yml logs -f n8n
Estado: docker compose --env-file .env.local -f docker-compose.local.yml ps

Não use down -v: isso remove o volume e apaga os dados persistidos.


## Chave de criptografia n8n
A variavel N8N_ENCRYPTION_KEY no .env.local deve corresponder exatamente a chave efetiva carregada pelo container. O docker-compose.local.yml usa interpolacao direta da variavel; nao coloque barra invertida antes de \${N8N_ENCRYPTION_KEY}. Nao altere a chave de uma instalacao com credenciais existentes: isso impede a descriptografia dos dados ja persistidos. O script de backup valida a impressao SHA-256 da chave local contra a chave do container e cancela a operacao em caso de divergencia.
Nesta instalacao existente, o valor da chave local preserva um caractere literal inicial usado quando os dados foram criptografados. Nao remova esse caractere, nao regenere a chave e nao normalize o valor sem um plano de migracao de credenciais.
## Backup local de dados
Crie um backup do PostgreSQL e do volume n8n:
powershell -ExecutionPolicy Bypass -File scripts/backup-local-data.ps1
O script gera dump customizado PostgreSQL, arquivo do volume n8n, manifesto SHA-256, chave n8n protegida com DPAPI e ACL restrita ao usuário atual e Administradores. Retenção padrão: 14 dias (configurável por -RetentionDays). Os backups ficam em backups/local, ignorado pelo Git. A chave DPAPI só pode ser recuperada pela mesma conta Windows na mesma máquina.
Valide integridade e restauracao em ambiente isolado:
powershell -ExecutionPolicy Bypass -File scripts/verify-local-backup.ps1 -BackupDirectory "backups/local/AAAAMMDD-HHMMSS"
A verificacao compara hashes, restaura o PostgreSQL em banco temporario, extrai o SQLite n8n, exige workflows inativos, confere a chave DPAPI e a chave carregada pelo container, inicia uma segunda instancia n8n em portas internas temporarias e valida o health endpoint e a descriptografia real das credenciais. Nenhuma porta e publicada no host. Processo, logs, banco extraido e arquivo temporario com dados descriptografados sao removidos ao final; os dados operacionais nao sao sobrescritos.
A chave DPAPI pode ser restaurada sem exibir seu conteúdo com: powershell -ExecutionPolicy Bypass -File scripts/restore-n8n-encryption-key.ps1 -BackupDirectory "backups/local/AAAAMMDD-HHMMSS". Mantenha também cópia externa da N8N_ENCRYPTION_KEY em gerenciador de segredos, pois DPAPI depende da conta e máquina originais. Sem a chave, credenciais n8n não podem ser descriptografadas. Proteja os backups como dados sensíveis.
## Agendamento diário de backup (opcional)
Registrar uma tarefa diária às 03:15:
powershell -ExecutionPolicy Bypass -File scripts/register-local-backup-task.ps1 -Install
Alterar horário com -Hour 2 -Minute 30. Remover com -Uninstall.
A tarefa executa com o usuário atual e não eleva privilégios. Ela não foi registrada automaticamente; a execução depende do usuário conectado para DPAPI.
