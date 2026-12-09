# Inicialização da aplicação / Application bootstrap

## Português (Brasil)
Contém a configuração de inicialização do NestJS, incluindo a preparação da aplicação HTTP e a aplicação de políticas transversais antes de registrar os módulos.

Alterações aqui podem afetar CORS, headers, validação, autenticação, interceptors, filtros, pipes e comportamento global da API. Mantenha configuração explícita, teste os efeitos em ambiente isolado e evite duplicar lógica já presente em módulos.

## English
Contains NestJS startup configuration, including HTTP application setup and cross-cutting policies applied before modules are registered.

Changes here may affect CORS, headers, validation, authentication, interceptors, filters, pipes, and global API behavior. Keep configuration explicit, test it in an isolated environment, and avoid duplicating logic already owned by modules.
