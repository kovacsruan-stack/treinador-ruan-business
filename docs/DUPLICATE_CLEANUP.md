# Auditoria de duplicatas — Treinador Ruan Business

## Imagens

`public/assets/ruan-hero-arms-crossed.png` e `public/assets/ruan-portrait.png` têm conteúdo binário idêntico. Os nomes indicam possíveis usos semânticos diferentes (hero e retrato). Antes de escolher um nome canônico, rastrear referências em templates, HTML, CSS, scripts e páginas.

## Decisão

Preservar os dois caminhos até concluir o rastreamento. Nenhum arquivo removido.

## Limpeza física aplicada — imagem redundante

`public/assets/ruan-hero-arms-crossed.png` e `public/assets/ruan-portrait.png` tinham o mesmo blob. A varredura das páginas HTML públicas, folhas CSS, scripts JavaScript, páginas administrativas e páginas legais não encontrou referências ao nome `ruan-hero-arms-crossed.png`. O site utiliza outras imagens específicas para o hero, incluindo `ruan-hero-wide.jpeg` e `ruan-hero-cutout.png`.

Removido: `public/assets/ruan-hero-arms-crossed.png`.
Mantido: `public/assets/ruan-portrait.png` como cópia canônica disponível para uso futuro.

A remoção elimina um arquivo redundante sem alterar as referências ativas. A validação de CI pós-commit deve ser consultada antes de declarar a mudança validada em runtime.
