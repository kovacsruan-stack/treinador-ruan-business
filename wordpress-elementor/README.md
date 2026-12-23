# Site Treinador Ruan — edição local em WordPress + Elementor (gratuito)

Pacote para editar o site inteiro localmente no **LocalWP** com **Elementor gratuito** e exportar o resultado. O site atual continua sendo a fonte: as páginas estáticas em `public/` são convertidas em templates Elementor editáveis (um `.json` por página), sem apagar nem alterar o site em produção.

## O que este pacote faz

- `gerar-templates.mjs` — conversor sem dependências (só Node.js). Varre `public/**/*.html`, extrai título, descrição, títulos (h1–h6), parágrafos, listas, imagens e links, e gera widgets nativos e gratuitos do Elementor (Título, Editor de texto, Imagem, Botão).
- Saída em `wordpress-elementor/gerados/`:
  - `templates/*.json` — um template importável por página;
  - `manifesto.json` e `manifesto.csv` — mapa página de origem → slug no WordPress → arquivo do template, com avisos de revisão.
- O workflow `.github/workflows/wordpress-elementor.yml` roda o conversor no GitHub e publica a pasta `gerados/` como artefato baixável, para quem não quer rodar Node localmente.

## 1. Gerar os templates

Opção A — pelo GitHub: abra **Actions → WordPress Elementor (templates exportáveis) → Run workflow** (ou baixe o artefato de uma execução do PR) e descompacte `wordpress-elementor-templates`.

Opção B — localmente, na raiz do repositório (Node 18+):

```bash
node wordpress-elementor/gerar-templates.mjs
```

## 2. Criar o WordPress local (LocalWP gratuito)

1. Instale o **LocalWP** (localwp.com) e crie um site novo, ex.: `treinador-ruan-local` (ambiente Preferred, usuário/senha só seus — não reutilize senhas de produção).
2. Inicie o site e abra o **WP Admin**.
3. Em **Configurações → Geral**: idioma Português do Brasil, título do site e fuso `America/Sao_Paulo`.
4. Em **Configurações → Links permanentes**: escolha **Nome do post** (URLs iguais aos slugs do manifesto).
5. Em **Aparência → Temas**: instale e ative **Hello Elementor** (gratuito, leve).
6. Em **Plugins → Adicionar novo**: instale e ative **Elementor** (versão gratuita; não é preciso o Pro).

## 3. Importar e montar as páginas

Repita para cada linha do `manifesto.csv` (comece pela página inicial e pelas páginas principais; receitas e páginas em inglês podem vir depois):

1. **Templates → Modelos salvos → Importar modelos** e selecione o `.json` da página.
2. **Páginas → Adicionar nova**: título igual ao do manifesto e slug igual ao campo `slug` (para a inicial, crie a página `Início`).
3. **Editar com Elementor** → ícone de pasta (Adicionar modelo) → **Meus modelos** → **Inserir** o template importado.
4. Ajuste textos, imagens e botões visualmente; confira tablet/celular no modo responsivo do Elementor.
5. Publique a página.

Depois: **Configurações → Leitura → Sua página inicial exibe: Uma página estática** → selecione `Início`. Monte o menu em **Aparência → Menus** (o Elementor gratuito não cria cabeçalho/rodapé globais; use o menu do tema Hello Elementor).

## 4. Exportar (o que guardar/compartilhar)

- **Uma página/template:** Templates → Modelos salvos → Exportar modelo (gera `.json` importável em qualquer WordPress com Elementor).
- **Conteúdo do site:** Ferramentas → Exportar → Todo o conteúdo (gera XML do WordPress).
- **Site local inteiro:** no LocalWP, clique com o botão direito no site → **Export** (gera `.zip` com arquivos + banco, reimportável no LocalWP).
- Guarde os `.json` exportados junto ao repositório (ex.: `wordpress-elementor/exportados/`) para versionar as edições visuais.

## Limites honestos desta conversão

- É uma **base editável**, não uma cópia pixel a pixel: o visual fino (cores, espaçamentos, animações do CSS/JS atual) é refeito no Elementor a partir dos textos, imagens e links extraídos.
- Fluxos dinâmicos (área do aluno `app*`, admin, checkout, login, APIs) **não viram WordPress**: o manifesto marca essas páginas como `revisar-dinamico`. Elas continuam no sistema atual; no WordPress local entram só como página de conteúdo/link, se fizer sentido.
- Imagens são referenciadas pela URL atual do site; para um pacote 100% offline, baixe-as para a Biblioteca de mídia do WordPress e troque nos widgets de imagem.
- Pixels/analytics precisam ser reconectados manualmente; formulários usam o Fluent Forms da stack (seção 5), sem plugin de WhatsApp (widgets/botões já trazem os links extraídos).

## Checklist de conferência

- [ ] Todas as páginas do manifesto criadas com o slug certo (ou marcadas como fora de escopo)
- [ ] Página inicial definida e menu montado
- [ ] Links internos apontando para os slugs locais, sem 404
- [ ] Responsivo conferido nas páginas principais
- [ ] Exportação feita (templates `.json` + XML + zip do LocalWP) e guardada no repositório

## 5. Stack de plugins (enxuta, gratuita, sem WhatsApp)

Além do Elementor, o pacote instala só estes plugins gratuitos do WordPress.org — nenhum plugin de WhatsApp e nenhuma versão Pro:

| Plugin | Slug | Para quê |
| --- | --- | --- |
| Elementor | `elementor` | Construtor de páginas |
| Rank Math SEO | `seo-by-rank-math` | SEO |
| Site Kit by Google | `google-site-kit` | Analytics e Search Console |
| Complianz | `complianz-gdpr` | Consentimento de cookies/LGPD |
| Wordfence Security | `wordfence` | Segurança |
| UpdraftPlus | `updraftplus` | Backup |
| Fluent Forms | `fluentform` | Formulários |
| ShortPixel Image Optimizer | `shortpixel-image-optimiser` | Otimização de imagens |

Instalação de uma vez, com WP-CLI (shell do LocalWP ou da hospedagem), na raiz do repositório:

```bash
bash wordpress-elementor/instalar-plugins.sh /caminho/do/wordpress
```

O script instala e ativa os oito plugins e o tema Hello Elementor. Sem WP-CLI, instale cada slug em **Plugins → Adicionar novo** e ative.

Depois de instalar, conclua manualmente (contas e chaves não ficam no repositório): assistentes do Rank Math, do Complianz (LGPD) e do Wordfence; conexão da conta Google no Site Kit; chave de API gratuita do ShortPixel; destino remoto e agendamento do UpdraftPlus; e o formulário de contato no Fluent Forms.
