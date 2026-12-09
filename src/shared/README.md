# Camada compartilhada / Shared layer

## Português (Brasil)
Agrupa abstrações reutilizadas por diferentes módulos, organizadas em `domain/`, `infrastructure/` e `presentation/`.

- `domain/`: tipos e regras que não dependem de frameworks ou provedores.
- `infrastructure/`: adaptadores para banco, serviços externos e recursos técnicos.
- `presentation/`: componentes e contratos de apresentação/HTTP compartilhados.

Mantenha dependências apontando para dentro, evite dependências do domínio em NestJS/Prisma e não transforme esta pasta em um local genérico para qualquer código compartilhado.

## English
Groups abstractions reused across modules, organized under `domain/`, `infrastructure/`, and `presentation/`.

- `domain/`: types and rules independent from frameworks or providers.
- `infrastructure/`: adapters for databases, external services, and technical resources.
- `presentation/`: shared presentation/HTTP components and contracts.

Keep dependencies pointing inward, avoid framework/Prisma dependencies in the domain, and do not turn this directory into a generic dumping ground for arbitrary shared code.
