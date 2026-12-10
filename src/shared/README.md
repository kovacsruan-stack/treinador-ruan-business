# Camada compartilhada / Shared layer

## Português (Brasil)

Agrupa abstrações reutilizadas por diferentes módulos, organizadas em `domain/`, `infrastructure/` e `presentation/`. Inclui erros de aplicação, configuração, HTTP, observabilidade, Prisma, rate limiting, decorators, guards e middleware; mudanças aqui podem afetar todo o backend.

- `domain/`: tipos e regras independentes de frameworks ou provedores.
- `infrastructure/`: adaptadores para banco, serviços externos e recursos técnicos.
- `presentation/`: componentes e contratos de apresentação/HTTP compartilhados.

Mantenha dependências apontando para dentro, evite dependências do domínio em NestJS/Prisma e não transforme esta pasta em um local genérico para qualquer código compartilhado. Use contratos pequenos, erros sem dados sensíveis, logs estruturados com correlação e rate limiting distribuído quando houver múltiplas instâncias. Guards devem ser aplicados explicitamente e testados.

## English

Groups abstractions reused across modules, organized under `domain/`, `infrastructure/`, and `presentation/`. It includes application errors, configuration, HTTP, observability, Prisma, rate limiting, decorators, guards, and middleware; changes here may affect the entire backend.

- `domain/`: types and rules independent from frameworks or providers.
- `infrastructure/`: adapters for databases, external services, and technical resources.
- `presentation/`: shared presentation/HTTP components and contracts.

Keep dependencies pointing inward, avoid framework/Prisma dependencies in the domain, and do not turn this directory into a generic dumping ground for arbitrary shared code. Use small contracts, errors without sensitive data, structured logs with correlation IDs, and distributed rate limiting for multi-instance deployments. Apply and test guards explicitly.
