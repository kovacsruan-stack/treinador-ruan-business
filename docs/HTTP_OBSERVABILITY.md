# Observabilidade HTTP

A API emite um log JSON por resposta concluída com `requestId`, método, prefixo estático do roteador, status HTTP e duração em milissegundos. O identificador é devolvido no cabeçalho `x-request-id` para correlação com suporte e logs de aplicação.

- IDs recebidos do gateway são preservados somente quando contêm de 1 a 64 caracteres alfanuméricos, ponto, sublinhado ou hífen; valores inválidos são substituídos por UUID.
- O middleware não registra corpo, query string, IP, cookies, headers de autenticação, telefone, e-mail, dados de triagem ou payloads de provedores.
- Respostas 4xx são registradas como warning; 5xx como error; demais respostas como log informativo.
- `GET /api/v1/health/live` verifica apenas se o processo HTTP está respondendo e é apropriado para liveness.
- `GET /api/v1/health/ready` continua verificando PostgreSQL e deve ficar restrito às probes internas do ambiente.

## Limites

A correlação HTTP não substitui tracing distribuído, métricas ou alertas. O rate limiting/WAF deve continuar na borda e distribuído entre réplicas. Não confiar em `x-request-id` para autenticação ou autorização.
