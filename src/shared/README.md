# Shared platform components

## Português (Brasil)
Componentes transversais reutilizados pelos módulos: erros de aplicação, configuração, HTTP, observabilidade, Prisma, rate limiting, decorators, guards e middleware. Mudanças aqui podem afetar todo o backend.

Use contratos pequenos, erros sem dados sensíveis, logs estruturados com correlação e rate limiting distribuído quando houver múltiplas instâncias. Guards devem ser aplicados explicitamente e testados.

## English
Cross-cutting components reused by modules: application errors, configuration, HTTP, observability, Prisma, rate limiting, decorators, guards, and middleware. Changes here may affect the entire backend.

Use small contracts, errors without sensitive data, structured logs with correlation IDs, and distributed rate limiting for multi-instance deployments. Apply and test guards explicitly.
