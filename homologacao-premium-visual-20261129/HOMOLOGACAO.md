# Homologação visual premium — Treinador Ruan

Data: 29/11/2026  
Ambiente: RUAN-NOTE  
Status: visual-only / não publicado

## Acesso

- URL local no computador RUAN-NOTE: http://127.0.0.1:4174/
- Diretório servido: `public/`
- Pasta de homologação: `D:\GitHub\treinador-ruan-business\homologacao-premium-visual-20261129`

## Escopo aplicado

- Camada visual premium em preto grafite, verde esmeralda e dourado champagne.
- Refinamento do cabeçalho, hero, CTAs, faixas de diferenciais, cards de vídeo, oferta, depoimentos, galeria, FAQ e rodapé.
- Ajustes responsivos para mobile e desktop.
- Melhorias de foco visível e respeito a `prefers-reduced-motion`.
- CSS adicionado ao final de `public/assets/site.css`; markup e JavaScript foram preservados.
- Cache-busting do CSS no HTML da homologação.

## Integridade e limites

- A versão original em `public/` não foi alterada nesta etapa.
- Backup pré-alteração: `backups\premium-visual-prechange-20261129`.
- `site.js` permanece idêntico ao original (SHA-256 conferido).
- O HTML original também foi preservado; apenas o HTML dentro da homologação recebeu a nova versão de cache do CSS.
- O CSS da homologação passou por verificação de balanceamento de chaves.
- HTML, CSS, JavaScript e imagem principal responderam HTTP 200 no servidor local.
- O preview é estático: chamadas a `/api` e fluxos reais de checkout/lead dependem do backend e não devem ser considerados homologados por esta visualização.

## Próxima etapa

Revisar a apresentação em telas reais de 390px, 430px, tablet e desktop. Após aprovação visual, planejar a aplicação seletiva dos arquivos CSS/HTML no projeto original, com nova comparação de hashes e validação funcional. Não publicar sem autorização específica.


## Ajuste de escala desktop — 29/11/2026

- Expandida a largura de conteúdo em viewports a partir de 1200px: máximo de 1500px, com margens laterais fluidas.
- Hero desktop ampliado: coluna de texto até 760px, título responsivo até 80px e texto de apoio até 19px.
- Navegação desktop e CTAs receberam escala tipográfica maior.
- Seções de resultados, depoimentos/carrossel, feedbacks, avaliações, FAQ e CTA final deixaram de ficar limitadas a 720px e podem ocupar até 1320px.
- Ajustes aplicados à fonte principal (public/) e à cópia isolada do preview premium (homologacao-premium-visual-20261129/public/).
- Cache-busting do CSS atualizado para 20261129-desktop-wide-layout-r1.
- Verificação estática, sintaxe do JavaScript, git diff --check e respostas HTTP do preview aprovadas.
- Captura visual headless em 1670x900 confirmou a escala desktop e o enquadramento superior da foto.
- As regras de desktop começam em 1200px; a media query mobile existente não foi alterada nesta etapa.
- Pendência identificada durante conferência mobile: em 390px, a palavra “ACOMPANHAMENTO” ultrapassa a largura disponível no hero. É um ajuste mobile separado e não foi alterado nesta etapa.
