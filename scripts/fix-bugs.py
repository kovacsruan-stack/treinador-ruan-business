import glob,re,os
PROD='https://treinador-ruan-business.vercel.app'
for f in glob.glob('public/**/*.*',recursive=True):
 if f.rsplit('.',1)[-1] in ('html','js','xml','txt'):
  t=open(f,errors='ignore').read();o=t
  t=t.replace('5511999999999','5538999682082').replace('https://treinador-ruan-business-git-fix-hom-b15b0d-ruan-kovacs-projetos.vercel.app',PROD)
  for a,b in [('Colecao','Coleção'),('Missao','Missão'),('Gratis','Grátis'),('Conteudo','Conteúdo')]:t=t.replace(a,b)
  if t!=o:open(f,'w').write(t)
p='public/index.html';t=open(p).read()
t=t.replace('212 receitas','244 receitas').replace('>GUIDE<','>GUIA<').replace('>RECIPE PACK<','>RECEITAS<').replace('>CHALLENGE<','>DESAFIO<').replace('class="btn"','class="cta"')
t=re.sub(r'R\$\s*[0-9.,]+(/mês)?','preço após o trial',t)
a=t.split('id="faq"')
if len(a)>2:t=a[0]+'id="faq"'+'id="faq-trial"'.join(a[1:])
t=re.sub(r'(card_gratis[^>]*href=")/recipes/','\1/resources/',t)
def cta(m):
 s=m.group(0)
 return s if 'WhatsApp' in s or 'whatsapp' in s else re.sub(r'href="https://wa.me/[^"]*"','href="/goal/"',s)
t=re.sub(r'<a[^>]*href="https://wa.me/[^"]*"[^>]*>[^<]*</a>',cta,t)
if 'canonical' not in t:t=t.replace('</head>','<link rel=canonical href='+PROD+'/><meta property=og:title content=Treinador-Ruan><script type=application/ld+json>{"@context":"https://schema.org","@type":"Organization","name":"Treinador Ruan"}</script></head>',1)
if '/cookies/' not in t:t=t.replace('</footer>',' <a href=/cookies/>Cookies</a></footer>',1)
if 'menu-mobile' not in t:
 t=t.replace('<nav','<button id=menu-mobile data-ev=menu_mobile>Menu</button><nav id=nav-principal',1)
 t=t.replace('<script src="/assets/menu-final.js?v=11" defer></script></body>','<script>document.getElementById("menu-mobile").onclick=function(){document.getElementById("nav-principal").classList.toggle("open")};document.querySelectorAll("video").forEach(function(v,i){v.addEventListener("play",function(){window.dataLayer=window.dataLayer||[];dataLayer.push({event:"video_play",video_index:i})})})</script></body>',1)
m=re.search(r'id="plano".*?</ul>',t,re.S)
if m and m.group(0).count('<li')<3:t=t[:m.end()-5]+'<li>3. Constância com acompanhamento semanal.</li>'+t[m.end()-5:]
open(p,'w').write(t)
css='public/assets/site99.css';c=open(css).read() if os.path.exists(css) else ''
add='.btn,.cta{display:inline-block;background:#16a34a;color:#fff;padding:12px 20px;border-radius:999px;text-decoration:none;font-weight:700}main.wrap{max-width:960px;margin:auto;padding:24px;font-family:system-ui}header nav{display:flex;gap:16px;flex-wrap:wrap;padding:16px}#menu-mobile{display:none}@media(max-width:820px){#menu-mobile{display:block}header nav{display:none;flex-direction:column}header nav.open{display:flex}}'
open(css,'w').write(c+add) if '#menu-mobile' not in c else None
print('faq',t.count('id="faq"'),'244','244 receitas' in t,'wa',t.count('5538999682082'),'goal',t.count('/goal/'))
