// Converte as páginas estáticas de public/ em templates importáveis do
// Elementor gratuito (um .json por página) + manifesto de importação.
// Uso: node wordpress-elementor/gerar-templates.mjs
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const origem = join(raiz, 'public');
const destino = join(raiz, 'wordpress-elementor', 'gerados');
const pastaTemplates = join(destino, 'templates');
const BASE = 'https://treinador-ruan-business.vercel.app';

function listarHtml(dir) {
  const saida = [];
  for (const nome of readdirSync(dir)) {
    const caminho = join(dir, nome);
    if (statSync(caminho).isDirectory()) saida.push(...listarHtml(caminho));
    else if (nome.endsWith('.html')) saida.push(caminho);
  }
  return saida;
}

function decodificar(texto) {
  return texto
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&nbsp;/gi, ' ')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&amp;/gi, '&');
}

function textoPuro(html) {
  return decodificar(html.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

function atributo(attrs, nome) {
  const m = attrs.match(new RegExp(nome + '\\s*=\\s*(?:"([^"]*)"|' + "'([^']*)'" + '|([^\\s>]+))', 'i'));
  return m ? decodificar(m[1] ?? m[2] ?? m[3] ?? '') : '';
}

function urlAbsoluta(url, slug) {
  if (!url || /^(https?:|mailto:|tel:|#)/i.test(url)) return url;
  if (url.startsWith('/')) return BASE + url;
  const base = slug === 'inicio' ? '/' : '/' + slug + '/';
  return new URL(url, BASE + base).href;
}

// Mantém só links e ênfase; remove classes, handlers e scripts embutidos.
function limparInterno(html, slug) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<a\b([^>]*)>/gi, (_, attrs) => {
      const href = atributo(attrs, 'href');
      return href ? '<a href="' + urlAbsoluta(href, slug).replace(/"/g, '%22') + '">' : '<a>';
    })
    .replace(/<(\/?)(strong|em|b|i|br|a)\b[^>]*>/gi, '<$1$2>')
    .replace(/<\/?(?!a>|strong>|em>|b>|i>|br>)[a-z][^>]*>/gi, ' ')
    .replace(/[ \t]+/g, ' ')
    .trim();
}

let contador = 0;
function idElemento(semente) {
  contador += 1;
  let hash = 5381;
  const texto = semente + ':' + contador;
  for (let i = 0; i < texto.length; i += 1) hash = ((hash << 5) + hash + texto.charCodeAt(i)) >>> 0;
  return hash.toString(16).padStart(7, '0').slice(0, 7);
}

function widget(slug, tipo, settings) {
  return { id: idElemento(slug + tipo), elType: 'widget', settings, elements: [], widgetType: tipo };
}

function extrairWidgets(html, slug, titulo) {
  const main = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i);
  let corpo = main ? main[1] : html;
  if (!main) {
    corpo = corpo
      .replace(/<head[\s\S]*?<\/head>/gi, '')
      .replace(/<header[\s\S]*?<\/header>/gi, '')
      .replace(/<footer[\s\S]*?<\/footer>/gi, '')
      .replace(/<nav[\s\S]*?<\/nav>/gi, '');
  }
  corpo = corpo.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '');
  const widgets = [];
  const padrao = /<(h[1-6]|p|li|blockquote)\b[^>]*>([\s\S]*?)<\/\1>|<img\b([^>]*)>|<a\b([^>]*\bclass\s*=\s*(?:"[^"]*(?:btn|button|cta)[^"]*"|'[^']*(?:btn|button|cta)[^']*')[^>]*)>([\s\S]*?)<\/a>/gi;
  let m;
  while ((m = padrao.exec(corpo)) !== null) {
    if (m[3] !== undefined) {
      const src = urlAbsoluta(atributo(m[3], 'src'), slug);
      if (src) widgets.push(widget(slug, 'image', { image: { url: src, id: '' }, image_size: 'full', caption: atributo(m[3], 'alt') }));
    } else if (m[4] !== undefined) {
      const texto = textoPuro(m[5]);
      const href = urlAbsoluta(atributo(m[4], 'href'), slug);
      if (texto && href) widgets.push(widget(slug, 'button', { text: texto, link: { url: href, is_external: '', nofollow: '' }, align: 'left' }));
    } else if (/^h[1-6]$/.test(m[1])) {
      const texto = textoPuro(m[2]);
      if (texto) widgets.push(widget(slug, 'heading', { title: texto, header_size: m[1], align: 'left' }));
    } else {
      const interno = limparInterno(m[2], slug);
      if (textoPuro(interno)) {
        const prefixo = m[1] === 'li' ? '• ' : '';
        widgets.push(widget(slug, 'text-editor', { editor: '<p>' + prefixo + interno + '</p>' }));
      }
    }
  }
  if (widgets.length === 0) {
    widgets.push(widget(slug, 'heading', { title: titulo, header_size: 'h1', align: 'left' }));
    widgets.push(widget(slug, 'text-editor', { editor: '<p>Conteúdo a preencher no Elementor (nenhum bloco foi extraído automaticamente desta página).</p>' }));
  }
  return widgets;
}

function slugDaPagina(relativo) {
  const partes = relativo.split(sep);
  const arquivo = partes.pop().replace(/\.html$/, '');
  if (arquivo !== 'index') partes.push(arquivo);
  return partes.length ? partes.join('/') : 'inicio';
}

if (!existsSync(origem)) throw new Error('Pasta public/ não encontrada: ' + origem);
rmSync(destino, { recursive: true, force: true });
mkdirSync(pastaTemplates, { recursive: true });

const manifesto = [];
for (const arquivo of listarHtml(origem).sort()) {
  const relativo = relative(origem, arquivo);
  const html = readFileSync(arquivo, 'utf8');
  const slug = slugDaPagina(relativo);
  const tituloBruto = textoPuro((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || slug);
  const titulo = tituloBruto.split('|')[0].trim() || slug;
  const meta = html.match(/<meta\b[^>]*name\s*=\s*["']?description["']?[^>]*>/i);
  const descricao = meta ? atributo(meta[0], 'content') : '';
  contador = 0;
  const widgets = extrairWidgets(html, slug, titulo);
  const template = {
    content: [{
      id: idElemento(slug + 'section'),
      elType: 'section',
      settings: { layout: 'boxed', gap: 'default' },
      elements: [{
        id: idElemento(slug + 'column'),
        elType: 'column',
        settings: { _column_size: 100, _inline_size: null },
        elements: widgets,
        isInner: false,
      }],
      isInner: false,
    }],
    page_settings: {},
    version: '0.4',
    title: titulo,
    type: 'page',
  };
  const nomeArquivo = slug.replace(/\//g, '__') + '.json';
  writeFileSync(join(pastaTemplates, nomeArquivo), JSON.stringify(template, null, 2) + '\n');
  const dinamica = /^(app|admin|checkout|login|dashboard|api)(-|\/|$)/.test(slug);
  manifesto.push({
    titulo,
    slug,
    origem: 'public/' + relativo.split(sep).join('/'),
    template: 'templates/' + nomeArquivo,
    descricao,
    widgets: widgets.length,
    status: dinamica ? 'revisar-dinamico' : 'importar',
  });
}

manifesto.sort((a, b) => (a.slug === 'inicio' ? -1 : b.slug === 'inicio' ? 1 : a.slug.localeCompare(b.slug)));
writeFileSync(join(destino, 'manifesto.json'), JSON.stringify(manifesto, null, 2) + '\n');
const csv = ['titulo;slug;origem;template;widgets;status']
  .concat(manifesto.map((p) => [p.titulo, p.slug, p.origem, p.template, p.widgets, p.status]
    .map((v) => '"' + String(v).replace(/"/g, '""') + '"').join(';')))
  .join('\n');
writeFileSync(join(destino, 'manifesto.csv'), '\ufeff' + csv + '\n');
const dinamicas = manifesto.filter((p) => p.status !== 'importar').length;
console.log('Templates gerados: ' + manifesto.length + ' em wordpress-elementor/gerados/templates/');
console.log('Páginas dinâmicas para revisar (não migrar como conteúdo): ' + dinamicas);
console.log('Manifesto: wordpress-elementor/gerados/manifesto.csv');
