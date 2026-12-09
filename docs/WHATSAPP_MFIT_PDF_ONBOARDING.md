# Registro de continuidade — Envio do guia PDF após link do MFIT

**Última atualização:** 28/11/2026  
**Projeto:** Treinador Ruan Business  
**Repositório:** `D:\GitHub\treinador-ruan-business`

## Objetivo
Após a confirmação válida do pagamento e a validação da elegibilidade do aluno, enviar pelo WhatsApp, nesta ordem:
1. Mensagem com o link individual do treino no MFIT.
2. O PDF público de instruções de acesso do aluno, como documento anexado pela API oficial do WhatsApp.

O PDF é igual para todos os alunos. O usuário confirmou que não há problema se o documento público for compartilhado/vazar. O link do treino continua individual e não deve ser exposto publicamente.

## Documento de origem
- Arquivo original: `Informativo da área do aluno.pdf` (nome apresentado no upload com acentuação).
- Tamanho observado: aproximadamente 4,45 MB.
- Conteúdo revisado: cadastro e acesso ao MFIT Personal; acesso ao treino; localização dos treinos prescritos; início e finalização da sessão; edição de cargas e uso do cronômetro; exercícios concluídos e evolução.
- Observação do material: em determinada situação, o link direto do treino pode dispensar login, senha e instalação do aplicativo.
- Cópia de trabalho previamente materializada nesta sessão: `/mnt/data/files/Informativo da área do aluno.pdf`.
- O PDF ainda NÃO foi copiado para o repositório/host nem publicado.

## Arquitetura identificada
- Backend NestJS + TypeScript + Prisma + PostgreSQL.
- `src/bootstrap/configure-application.ts` configura arquivos estáticos a partir de `public/`.
- Caminho público planejado para o arquivo: `public/assets/guia-acesso-aluno.pdf`.
- URL planejada: `https://<dominio-do-backend>/assets/guia-acesso-aluno.pdf`.
- O domínio real ainda precisa ser confirmado; não divulgar a URL como ativa antes da publicação e validação HTTPS.
- Existe implementação de Outbox em `src/modules/whatsapp-access/application/whatsapp-outbox.service.ts`, atualmente orientada a mensagens de texto.
- A integração Meta existente envia `type: text`; será necessário suportar `type: document` com link HTTPS público e nome de arquivo.
- O fluxo de confirmação do pagamento está no módulo de Stripe Webhooks; precisa ser reavaliado para conectar a sequência à Outbox sem fazer chamadas síncronas à Meta no webhook.

## Requisitos de implementação
- Enfileirar a mensagem do link MFIT e, em seguida, o documento PDF.
- Garantir ordenação por aluno/conversa, sem permitir que o documento ultrapasse a mensagem do link.
- Usar chaves de idempotência distintas e estáveis para impedir duplicações em retries/webhooks repetidos.
- Manter consentimento WhatsApp, opt-out, estado da conversa e regras da janela de atendimento de 24 horas. Fora da janela, usar apenas template aprovado quando aplicável; não contornar políticas da Meta.
- Usar Outbox/worker para entrega assíncrona, com retry, classificação de erros e auditoria.
- Não incluir dados pessoais no PDF público.
- Não confiar em comprovante enviado por chat como confirmação de pagamento; usar evento de pagamento validado e estado comercial do backend.

## Testes necessários
- Teste unitário do payload Meta `document` (link, filename e caption, se utilizada).
- Teste da sequência MFIT antes do PDF.
- Testes de idempotência para eventos repetidos e retries.
- Testes de consentimento, opt-out e janela de 24 horas.
- Testes de falhas transitórias/permanentes e reprocessamento.
- Teste de integração com cliente HTTP mockado; não realizar envio real durante a suíte.

## Estado confirmado em 28/11/2026
- PDF localizado e conteúdo anteriormente inspecionado.
- Servidor estático `public/` identificado.
- Outbox de WhatsApp existente; envio de documento ainda não implementado.
- Integração pós-pagamento com o documento ainda não implementada.
- Testes específicos ainda pendentes.
- PDF não copiado para `public/assets/`.
- Nenhuma publicação/deploy realizada para esta funcionalidade.
- Nenhuma mensagem real enviada por esta funcionalidade.

## Guardrails operacionais — obrigatórios
- Preservar todas as alterações existentes no repositório. O Git estava muito sujo, com arquivos rastreados modificados e arquivos untracked; nunca executar reset, clean, stash, checkout destrutivo ou sobrescrever arquivos existentes.
- Revalidar `git status` e HEAD antes de cada alteração.
- Não exibir `.env`, tokens, segredos, senhas ou dados sensíveis.
- Não executar migrations no banco de produção `treinador_ruan`.
- Não fazer cobranças, mensagens reais, deploy, reiniciar aplicação ou ativar workers sem autorização específica.
- Manter as proteções comerciais: `CHECKOUT_ENABLED=false`, `AI_FREE_PROVIDER_FALLBACK_ENABLED=false`, `AI_FREE_PROVIDER_DATA_SHARING_APPROVED=false`; workers de WhatsApp inbound/outbound/delivery, Stripe webhook e Meta Lead Events permanecem desativados.
- Não alterar preços nem criar produtos comerciais.

## Próximos passos
1. Revalidar branch, HEAD e `git status`; preservar integralmente as mudanças existentes.
2. Ler integralmente Outbox service, worker, módulo, schema Prisma e testes atuais; ler o fluxo de confirmação do Stripe.
3. Transferir o PDF original para o host Windows por mecanismo de transferência suportado e verificar hash/tamanho; não simular a cópia.
4. Implementar suporte a documento na Outbox/Meta e a sequência pós-pagamento com idempotência.
5. Criar/ajustar testes automatizados sem chamadas reais.
6. Executar build e testes relevantes; não rodar migration em banco de produção.
7. Confirmar domínio público, validar a URL HTTPS e o download do PDF após publicação autorizada.
8. Só ativar worker e fazer teste real controlado mediante autorização explícita.

## Contexto técnico histórico
- Host SentinelX: `RUAN-NOTE` (`host_72086462cb7b9abc`).
- Branch/HEAD observados em auditoria anterior: `main` / `e0c9608a394af1b405f7d536bc4025ef6854d201`. São referências históricas e devem ser revalidadas antes de qualquer ação.
- PostgreSQL de produção: container `treinador-ruan-postgres`, DB `treinador_ruan`, porta local `127.0.0.1:5432`. Testes anteriores foram executados em DB isolado `treinador_ruan_test`; migrations foram aplicadas somente nesse banco de teste e o container de produção foi restaurado saudável.
- Testes de integração anteriores: 16 testes, 4 suítes passaram. Esse resultado é histórico, não substitui nova execução.

## Atualização de implementação — 28/11/2026
- Schema Prisma estendido com `messageType`, `mediaUrl` e `mediaFilename` no modelo `WhatsAppOutbox`.
- Criada migration `prisma/migrations/20261128130000_whatsapp_outbox_documents/migration.sql`, com constraint para coerência entre texto e documento.
- Serviço Outbox recebeu extensão inicial para aceitar metadados de documento e montar payload Meta `document`.
- `prisma validate` passou após a extensão.
- `prisma generate` NÃO concluiu: Windows retornou EPERM ao substituir `node_modules/.prisma/client/query_engine-windows.dll.node`, provavelmente arquivo em uso pela aplicação. A aplicação não foi interrompida.
- `tsc --noEmit` falhou por diversos erros preexistentes em testes/arquivos fora deste escopo (mocks tipados, DTOs, OpenAPI), e não constitui validação limpa da mudança.
- Prettier foi executado no serviço; conferir saída da execução. Ainda faltam revisar selects/claims tipados e atualizar testes específicos para documento antes de considerar a feature pronta.
- A migration NÃO foi aplicada em nenhum banco. Não houve envio real, deploy ou ativação de worker.

## Atualização de validação — 28/11/2026 (sessão de continuidade)

- Corrigidos os testes de enqueue de documento e idempotência da Outbox; suíte focada: **2 suítes aprovadas, 20 testes aprovados**.
- Suíte unitária completa: **70 suítes aprovadas, 4 ignoradas; 758 testes aprovados, 16 ignorados**.
- Corrigido import incompatível com a versão instalada do `@nestjs/swagger` em `src/shared/infrastructure/http/openapi-document.ts`, substituindo import interno não resolvido pelo export público do pacote.
- Build NestJS: **aprovado** após correção.
- `prisma validate`: aprovado.
- `git diff --check`: aprovado.
- Lint global ainda falha com 12 erros em 5 arquivos (formatação em arquivos de integrações/IA, regras de tipos nos testes de documento e asserções no OpenAPI); não declarar lint aprovado.
- A cópia do PDF no host Windows foi tentada, mas o processo excedeu o timeout durante a leitura/cópia do arquivo iCloud. Nova verificação confirmou que `public/assets/guia-acesso-aluno.pdf` ainda não existe. Não houve publicação nem link público validado.
- Nenhuma migration foi aplicada; nenhum worker foi ativado; nenhuma mensagem real foi enviada; nenhum deploy ou reinício foi realizado nesta sessão.

### Pendências técnicas específicas
1. Transferir o PDF para o host por mecanismo confiável após garantir que o arquivo esteja baixado localmente, e validar tamanho/hash.
2. Confirmar domínio público HTTPS antes de configurar a URL do documento.
3. Implementar e testar a ordenação MFIT → PDF no evento pós-pagamento. A Outbox atual ordena por `createdAt`, mas ainda não possui dependência explícita entre mensagens; não enfileirar as duas mensagens sem uma garantia transacional/ordering por conversa.
4. Ajustar os 12 erros atuais de lint e executar novamente lint/build/testes.
5. Validar a migration em banco de teste isolado e regenerar Prisma Client em janela segura (a geração anterior falhou por arquivo DLL em uso); nunca aplicar no banco `treinador_ruan` sem autorização.
6. Executar integração Meta simulada e homologação de ponta a ponta; ativação de workers e envio real continuam dependentes de autorização e configuração do número Meta.
