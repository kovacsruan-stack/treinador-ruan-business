#!/usr/bin/env bash
# Stack enxuta e gratuita de plugins do pacote WordPress + Elementor.
# Sem plugin de WhatsApp e sem versoes Pro.
#
# Uso (com WP-CLI disponivel, ex.: shell do LocalWP ou da hospedagem):
#   bash wordpress-elementor/instalar-plugins.sh [caminho-do-wordpress]
# Sem argumento, usa o diretorio atual como raiz do WordPress.
set -euo pipefail

WP_PATH="${1:-.}"

if ! command -v wp >/dev/null 2>&1; then
  echo "WP-CLI (wp) nao encontrado. Instale o WP-CLI ou instale os plugins pelo wp-admin (ver README.md)." >&2
  exit 1
fi

# Slugs oficiais do WordPress.org, na ordem de instalacao:
#   elementor                    - construtor de paginas (gratuito)
#   seo-by-rank-math             - Rank Math SEO
#   google-site-kit              - Site Kit by Google (Analytics/Search Console)
#   complianz-gdpr               - Complianz (consentimento/LGPD)
#   wordfence                    - Wordfence Security
#   updraftplus                  - UpdraftPlus (backup)
#   fluentform                   - Fluent Forms (formularios)
#   shortpixel-image-optimiser   - ShortPixel (otimizacao de imagens)
PLUGINS=(
  elementor
  seo-by-rank-math
  google-site-kit
  complianz-gdpr
  wordfence
  updraftplus
  fluentform
  shortpixel-image-optimiser
)

wp --path="$WP_PATH" plugin install "${PLUGINS[@]}" --activate

# Tema leve que acompanha o pacote (nao e plugin, mas faz parte da base).
wp --path="$WP_PATH" theme install hello-elementor --activate

echo "Stack instalada e ativada. Proximos passos manuais (contas/chaves nao ficam no repo):"
echo " - Rank Math, Complianz e Wordfence: concluir os assistentes de configuracao;"
echo " - Site Kit: conectar a conta Google; ShortPixel: informar a chave de API gratuita;"
echo " - UpdraftPlus: configurar destino remoto e agendamento; Fluent Forms: criar o formulario de contato."
