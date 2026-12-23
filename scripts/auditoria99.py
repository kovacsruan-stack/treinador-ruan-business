import os,re,glob,json
# backend lead
os.makedirs('api',exist_ok=True)
open('api/lead.js','w').write('''export default async function handler(req,res){if(req.method!=="POST")return res.status(405).json({error:"method"});const d=req.body||{};if(!d.nome||!/.+@.+\..+/.test(d.email||"")||!d.whats||!d.maior||!d.consent)return res.status(400).json({error:"invalid"});const lead={...d,ts:new Date().toISOString(),source:"goal"};if(process.env.LEAD_WEBHOOK_URL){await fetch(process.env.LEAD_WEBHOOK_URL,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(lead)}).catch(()=>{})}return res.status(202).json({ok:true,id:Date.now()})}''')
# home metodo prova faq login
p='public/index.html';t=open(p).read()
sec='''<section class="wrap" id="metodo"><h2>Como funciona o método</h2><div class="cards"><article class="card"><h3>1. Objetivo</h3><p>Responda o onboarding em 1 minuto.</p></article><article class="card"><h3>2. Trial MFIT</h3><p>Teste 1 dia grátis no app, sem preço antes.</p></article><article class="card"><h3>3. Constância</h3><p>Treino, receitas e acompanhamento pelo WhatsApp.</p></article></div></section><section class="wrap" id="prova"><h2>Conheça o Ruan</h2><video controls preload="metadata" poster="/assets/01-hero-APROVADO.webp" style="width:100%;border-radius:16px"><source src="/assets/ruan-trajetoria-landing.mp4" type="video/mp4"></video><p>212 receitas, 17 bônus gratuitos e trial de 1 dia. Depoimentos só com autorização real do aluno.</p></section><section class="wrap" id="faq"><h2>Perguntas frequentes</h2><details><summary>Preciso de senha no site?</summary><p>Não. No site só nome, email e WhatsApp. A senha é criada depois no MFIT com o mesmo email.</p></details><details><summary>Quando vejo o preço?</summary><p>Depois do trial grátis de 1 dia, pelo WhatsApp.</p></details><details><summary>Posso treinar em casa?</summary><p>Sim, há opções para casa e academia.</p></details><p><a class="btn" data-ev="login_mfit" href="https://desafio.mfitpersonal.com.br/desafio/157r">Entrar / criar conta no MFIT</a></p></section>'''
if 'id="metodo"' not in t: t=t.replace('<script src="/assets/menu-final.js?v=11" defer></script></body>',sec+'</body>')
open(p,'w').write(t)
# resources filtro
p='public/resources/index.html';t=open(p).read()
if 'id="bq"' not in t:
 t=t.replace('<div class="cards">','<p><input id="bq" type="search" placeholder="Buscar bônus" data-ev="bonus_busca"></p><div class="cards" id="bgrid">',1)
 t=t.replace('</body>','<script>document.getElementById("bq").oninput=function(){var q=this.value.toLowerCase();document.querySelectorAll("#bgrid .card").forEach(function(e){e.style.display=e.textContent.toLowerCase().indexOf(q)>=0?"":"none"})}</script></body>')
 open(p,'w').write(t)
# goal resumo personalizado
p='public/goal/index.html';t=open(p).read()
if 'id="resumo"' not in t: t=t.replace('Seu trial grátis de 1 dia está reservado','Seu trial grátis de 1 dia está reservado</h2><p id="resumo"></p><h2>');t=t.replace('document.getElementById("res").hidden=false','document.getElementById("resumo").textContent="Objetivo: "+d.objetivo+" · Nível: "+d.nivel+" · Local: "+d.local+" · Dias: "+d.dias+" · Barreira: "+d.barreira+" · Dor/lesão: "+d.dor;document.getElementById("res").hidden=false');open(p,'w').write(t)
# tutorial video capa
p='public/tutorial-app/index.html';t=open(p).read()
if '<video' not in t: t=t.replace('<ol>','<video controls preload="metadata" poster="/assets/02-academia-APROVADO.webp" style="width:100%;border-radius:16px"><source src="/assets/consultoria-promocional-web.mp4" type="video/mp4"></video><ol>');open(p,'w').write(t)
# SEO schema receitas
for p in glob.glob('public/recipes/*/index.html'):
 t=open(p).read();title=re.search(r'<title>([^<]+)</title>',t)
 if 'application/ld+json' not in t and title:
  name=title.group(1).split('|')[0].strip()
  schema={'@context':'https://schema.org','@type':'Recipe','name':name,'recipeCategory':'Receita','inLanguage':'pt-BR'}
  t=t.replace('</head>',f'<link rel="canonical"><meta property="og:title" content="{name}"><script type="application/ld+json">{json.dumps(schema,ensure_ascii=False)}</script></head>')
  open(p,'w').write(t)
# mobile css
open('public/assets/site99.css','a').write('@media(max-width:640px){.top{flex-wrap:wrap}.top nav a{margin-left:8px;font-size:14px}.cards{grid-template-columns:1fr}h1{font-size:32px}.btn{width:100%;text-align:center;margin:6px 0}}')
# imagens unicas aprovacao doc
open('docs/imagens-unicas-aprovacao.md','w').write('# Imagens únicas — aprovação\n\nInventário: 212 receitas usam imagens aprovadas (alimentação, omelete, salmão). Gerar equivalentes foto real mesma pose/composição por coleção e aprovar original x criada antes de publicar. Não usar imagem não aprovada.\n')
print('a99_done')
