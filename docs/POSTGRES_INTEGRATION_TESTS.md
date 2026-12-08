# Testes de integração PostgreSQL

## Objetivo

Validar comportamentos que dependem de constraints, transações e operações atômicas reais do PostgreSQL, sem tocar no banco de desenvolvimento ou em produção.

## Proteção do ambiente

O runner scripts/run-postgres-integration-tests.js aceita exclusivamente:

- Host localhost ou 127.0.0.1
- Porta 5432
- Banco treinador_ruan_test

Qualquer outro destino é recusado antes de iniciar o Jest. Não remova nem flexibilize essa validação.

## Execução local

1. Inicie PostgreSQL local.
2. Garanta que o banco isolado treinador_ruan_test exista.
3. Aponte DATABASE_URL para esse banco isolado.
4. Aplique somente as migrations desse banco de teste com npx prisma migrate deploy.
5. Execute npm run test:integration.

O script habilita RUN_DB_INTEGRATION_TESTS internamente e executa os arquivos de integração registrados no runner.

## Cobertura atual

- Persistência de evento Stripe exatamente uma vez e replay idempotente.
- Lead follow-up e consentimento: criação idempotente, canal explícito, fila serializável, conclusão, cancelamento após conversão e revogação WhatsApp PARAR no ledger.
- Rollback de webhook quando a sincronização da assinatura falha.
- Unicidade da chave de idempotência do checkout e persistência do fingerprint.
- Rate limiting distribuído PostgreSQL: incremento atômico entre requisições, limite e resposta HTTP 429.
- Limpeza dos registros criados pelos testes.

## CI

O workflow cria PostgreSQL 16 efêmero, aplica todas as migrations e executa a mesma suíte de integração. O banco do CI é descartável.

## Regras

- Nunca apontar os testes para o banco treinador_ruan de desenvolvimento.
- Nunca apontar os testes para banco remoto, homologação ou produção.
- Não executar migrate reset em banco compartilhado.
- Se a validação de host/porta/nome falhar, corrigir a configuração do banco isolado; não contornar o guard do runner.
