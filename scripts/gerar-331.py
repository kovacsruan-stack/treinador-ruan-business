import os,glob,json
P='public'
BASE='https://treinador-ruan-business-git-fix-hom-b15b0d-ruan-kovacs-projetos.vercel.app'
imgs=sorted(glob.glob(P+'/assets/*APROVADO*')+glob.glob(P+'/assets/*omelete*')) or [P+'/assets/01-hero-APROVADO.webp']
imgs=['/'+os.path.relpath(x,P) for x in imgs]
def page(path,title,body,ev='page331'):
 d=os.path.join(P,path);os.makedirs(d,exist_ok=True)
 h=f'<!doctype html><html lang=pt-BR><head><meta charset=utf-8><title>{title} | Treinador Ruan</title><link rel=canonical href={BASE}/{path}/><link rel=stylesheet href=/assets/site99.css></head><body><header><nav><a href=/mission/>Missao</a> <a href=/recipes/>Receitas</a> <a href=/support/>Suporte</a> <a href=/resources/>Gratis</a> <a href=/work/>Trabalhe</a> <a data-ev={ev}_goal href=/goal/>Comecar gratis</a></nav></header><main class=wrap><h1>{title}</h1>{body}<p><a data-ev={ev}_trial href=/goal/>Trial MFIT de 1 dia</a> <a data-ev={ev}_whatsapp href=https://wa.me/5511999999999>WhatsApp</a> <button data-ev={ev}_download onclick=window.print()>Baixar PDF</button></p></main><footer><a href=/terms/>Termos</a> <a href=/privacy/>Privacidade</a> <a href=/cookies/>Cookies</a> <a href=/sitemap.xml>Sitemap</a></footer><script src=/assets/i18n99.js></script><script src=/assets/site99.js?v=11></script><script src="/assets/menu-final.js?v=11" defer></script></body></html>'
 open(os.path.join(d,'index.html'),'w').write(h)
prot=['Frango','Ovos','Atum','Tofu','Carne','Salmao','Grao','Iogurte']
base=['com arroz','com batata-doce','com macarrao','com quinoa']
n=0
for pt in prot:
 for bt in base:
  n+=1;title=pt+' '+bt
  body='<h2>Ingredientes</h2><ul><li>150 g</li><li>azeite sal ervas</li></ul><h2>Modo de preparo</h2><ol><li>Prepare.</li><li>Cozinhe.</li><li>Sirva.</li></ol>'
  page('recipes/receita-extra-%02d'%n,title,body,'recipe_extra')
recipes=sorted(os.path.basename(os.path.dirname(x)) for x in glob.glob(P+'/recipes/*/index.html'))
cols=['principais','cafe-da-manha','ate-30-minutos','familia','vegetariana','fakeaway','15-minutos','one-pan','smoothies','sopas']
for i,c in enumerate(cols):
 links=''.join('<li><a href=/recipes/'+r+'/>'+r+'</a></li>' for r in recipes[i::10][:24])
 page('recipes/colecao-'+c,'Colecao '+c,'<ul>'+links+'</ul>','colecao')
for pg in range(2,19):
 links=''.join('<li><a href=/recipes/'+r+'/>'+r+'</a></li>' for r in recipes[(pg-1)*12:pg*12])
 page('recipes/pagina-'+str(pg),'Receitas pagina '+str(pg),'<ul>'+links+'</ul>','pagina')
others='app app-treinos app-alimentacao app-progresso planos plano-essencial plano-consultoria faq cookies lgpd privacidade-preferencias contato sobre metodo prova-social depoimentos trial como-funciona suporte-faq suporte-conta suporte-app suporte-pagamento trabalhe-vagas trabalhe-parcerias missao-valores missao-equipe guia-iniciante desafios'.split()
for slug in others:
 page(slug,slug.replace('-',' ').title(),'<p>Conteudo proprio, sem blog. Trial MFIT 1 dia primeiro.</p>','other')
urls=sorted(glob.glob(P+'/**/index.html',recursive=True))
locs=[BASE+'/' if os.path.relpath(os.path.dirname(u),P)=='.' else BASE+'/'+os.path.relpath(os.path.dirname(u),P)+'/' for u in urls]
open(P+'/sitemap.xml','w').write(chr(10).join(['<urlset>']+['<url><loc>'+x+'</loc></url>' for x in locs]+['</urlset>']))
open(P+'/robots.txt','w').write('User-agent: *'+chr(10)+'Allow: /'+chr(10)+'Sitemap: '+BASE+'/sitemap.xml'+chr(10))
rec=len(glob.glob(P+'/recipes/**/index.html',recursive=True))
print('recipes',rec,'other',len(urls)-rec,'index',len(urls),'plus_sitemap',len(urls)+1)
