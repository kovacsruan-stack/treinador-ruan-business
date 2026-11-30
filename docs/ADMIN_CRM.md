# Painel administrativo CRM

O painel fica disponível em `http://127.0.0.1:3000/admin.html` e foi projetado para uso individual na máquina local, sem formulário de login, senha ou cookie de sessão.

## Modelo de acesso

- Todos os endpoints `/api/v1/admin/*` usam `AdminLocalAccessGuard`.
- O guard aceita somente conexões loopback (`127.0.0.1` ou `::1`) e hosts locais (`localhost`, `127.0.0.1` ou `[::1]`).
- Requisições encaminhadas por proxy são recusadas, assim como hosts externos, origens diferentes e navegação marcada como cross-site. A validação do Host também reduz o risco de DNS rebinding.
- O ambiente local atual usa `HOST=0.0.0.0` para manter a API acessível na rede; isso não libera os endpoints administrativos, que continuam restritos a conexões loopback.
- Acesse o painel exclusivamente por `http://127.0.0.1:3000/admin.html`. Não use o IP da rede local, domínio público ou endereço de proxy.
- Não publique `/admin.html` nem `/api/v1/admin/*` por reverse proxy, túnel público, CDN ou encaminhamento de porta. Se o produto for implantado em um host público, o acesso administrativo deverá ser bloqueado na infraestrutura ou protegido por VPN/controle de acesso antes de chegar à aplicação.
- As respostas administrativas usam `Cache-Control: no-store`.
- `INTERNAL_API_KEY` e credenciais de provedores continuam exclusivamente no servidor; não são enviadas ao navegador.

## Funcionalidades

- Indicadores e filtros do CRM.
- Atualização do status dos leads.
- Registro de auditoria na mesma transação da alteração.
- Disponibilidade de credenciais dos provedores e consumo estimado de IA.
- Configurações de provedores somente leitura.

## Limites operacionais

O painel não altera configurações de provedores, checkout, Stripe ou Meta. Checkout, fallbacks gratuitos e compartilhamento de dados permanecem desabilitados até aprovação explícita.
