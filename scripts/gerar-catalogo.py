import os,re,json,unicodedata
def slug(s):
 s=unicodedata.normalize('NFKD',s).encode('ascii','ignore').decode().lower()
 return re.sub(r'[^a-z0-9]+','-',s).strip('-')
IMG=['/assets/03-alimentacao-APROVADO.webp','/assets/browser-download-20261222T174705.007090992Z-20-Omelete_recheado_com_frango_e_queijo.png','/assets/browser-download-20261222T170841.378262011Z-10-Salm_o_Grelhado_com_Legumes_e_Salada.png','/assets/02-academia-APROVADO.webp']
I18N={}
def page(path,title,desc,img,body,ev):
 os.makedirs(os.path.dirname(path),exist_ok=True)
 h='<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+title+' | Treinador Ruan</title><meta name="description" content="'+desc+'"><link rel="stylesheet" href="/assets/site99.css"></head><body><header class="top"><a class="logo" href="/">Treinador Ruan<span>PROTOCOLO ESSENCIAL</span></a><nav><a href="/mission/">Missão</a><a href="/recipes/">Receitas</a><a href="/resources/">Grátis</a><a href="/support/">Suporte</a><a class="btn" href="/goal/" data-ev="comecar_gratis">Começar grátis</a></nav></header><main class="wrap article"><p class="crumb"><a href="/">Início</a> / '+title+'</p><h1>'+title+'</h1><p>'+desc+'</p><img src="'+img+'" alt="'+title+'" style="width:100%;border-radius:16px">'+body+'<p class="actions"><button class="btn" data-ev="'+ev+'_download" onclick="window.print()">Baixar / imprimir PDF</button> <a class="btn" data-ev="'+ev+'_whatsapp" href="https://wa.me/5511999999999?text='+title+'">Receber no WhatsApp</a></p></main><footer class="wrap">Treinador Ruan · <a href="/recipes/">Receitas</a> · <a href="/resources/">Grátis</a> · <a href="/goal/">Começar grátis</a></footer><script src="/assets/i18n99.js"></script><script src="/assets/site99.js"></script></body></html>'
 open(path,'w').write(h)
BONUS=[
('plano-semana-simples','Plano de semana simples','Simple week plan','Organize treinos e refeições da semana sem complicar.'),
('lista-compras-proteica','Lista de compras proteica','High-protein shopping list','Compre o essencial para receitas práticas da semana.'),
('treino-casa-20-min','Treino em casa de 20 minutos','20-minute home workout','Sessão curta, sem equipamento, para dias corridos.'),
('mobilidade-manha','Mobilidade da manhã','Morning mobility','Sequência leve para começar o dia se mexendo.'),
('sono-e-recuperacao','Sono e recuperação','Sleep and recovery','Hábitos simples para descansar e evoluir.'),
('hidratacao-diaria','Hidratação diária','Daily hydration','Guia prático para beber água ao longo do dia.'),
('cafe-da-manha-rapido','Café da manhã rápido','Quick breakfast guide','Ideias próprias para manhãs sem tempo.'),
('lanches-proteicos','Lanches proteicos','High-protein snacks','Opções práticas entre refeições.'),
('jantar-leve-guia','Guia de jantar leve','Light dinner guide','Monte jantares leves e satisfatórios.'),
('progressao-carga','Progressão de carga','Load progression','Avance com segurança semana a semana.'),
('diario-constancia','Diário de constância','Consistency journal','Registre treino, sono e energia em 1 minuto.')
]
for i,(s,t,te,d) in enumerate(BONUS):
 I18N[t]=te;I18N[d]=te
 body='<h2>O que você recebe</h2><ul><li>Passo a passo simples</li><li>Checklist imprimível</li><li>Versão em inglês</li><li>Suporte pelo WhatsApp</li></ul><h2>Como usar</h2><p>Baixe, siga por 7 dias e marque cada dia concluído.</p>'
 page(f'public/resources/{s}/index.html',t,d,IMG[i%len(IMG)],body,'bonus_'+s)
PROT=[('frango','chicken','150g de peito de frango','150g chicken breast'),('atum','tuna','1 lata de atum','1 can of tuna'),('ovos','eggs','3 ovos','3 eggs'),('carne moída','ground beef','150g de carne moída magra','150g lean ground beef'),('salmão','salmon','1 filé de salmão','1 salmon fillet'),('iogurte grego','Greek yogurt','170g de iogurte grego','170g Greek yogurt'),('queijo cottage','cottage cheese','150g de queijo cottage','150g cottage cheese'),('tofu','tofu','150g de tofu firme','150g firm tofu'),('lentilha','lentils','1 xícara de lentilha cozida','1 cup cooked lentils'),('grão-de-bico','chickpeas','1 xícara de grão-de-bico cozido','1 cup cooked chickpeas')]
BASE=[('arroz integral','brown rice','1 xícara de arroz integral cozido','1 cup cooked brown rice'),('batata-doce','sweet potato','1 batata-doce média','1 medium sweet potato'),('macarrão integral','whole-wheat pasta','150g de macarrão integral cozido','150g cooked whole-wheat pasta'),('aveia','oats','1/2 xícara de aveia','1/2 cup oats'),('pão integral','whole-wheat bread','2 fatias de pão integral','2 slices whole-wheat bread'),('quinoa','quinoa','1 xícara de quinoa cozida','1 cup cooked quinoa'),('tapioca','tapioca','4 colheres de goma de tapioca','4 tablespoons tapioca starch'),('folhas verdes','leafy greens','2 xícaras de folhas verdes','2 cups leafy greens')]
VEG=[('brócolis','broccoli'),('cenoura','carrot'),('abobrinha','zucchini'),('tomate','tomato'),('espinafre','spinach'),('pimentão','bell pepper'),('couve-flor','cauliflower'),('vagem','green beans')]
CATS=[('principais','Prato principal','Main dish'),('cafe-da-manha','Café da manhã','Breakfast'),('ate-30-min','Até 30 minutos','Under 30 minutes'),('familia','Família','Family'),('vegetariana','Vegetariana','Vegetarian'),('fakeaway','Fakeaway','Fakeaway'),('15-min','15 minutos','15 minutes'),('one-pan','One pan','One pan'),('smoothies','Smoothies','Smoothies'),('sopas','Sopas','Soups')]
cards=[];n=0
for ci,(cat,catpt,caten) in enumerate(CATS):
 I18N[catpt]=caten
 for k in range(20):
  p=PROT[(k+ci)%len(PROT)];b=BASE[(k*3+ci)%len(BASE)];v=VEG[(k*5+ci)%len(VEG)];n+=1
  if cat=='smoothies': title=f'Smoothie de {p[0]} com {v[0]} {n}';title_en=f'{p[1].title()} smoothie with {v[1]} {n}'
  elif cat=='sopas': title=f'Sopa de {p[0]} com {v[0]} {n}';title_en=f'{p[1].title()} soup with {v[1]} {n}'
  elif cat=='cafe-da-manha': title=f'Café da manhã de {p[0]} com {b[0]} {n}';title_en=f'{p[1].title()} breakfast with {b[1]} {n}'
  else: title=f'{p[0].title()} com {b[0]} e {v[0]} {n}';title_en=f'{p[1].title()} with {b[1]} and {v[1]} {n}'
  s=slug(title);mins=[15,20,25,30][k%4] if cat not in ('15-min',) else 15
  desc=f'Receita própria {catpt.lower()}, prática e proteica, pronta em {mins} minutos.'
  I18N[title]=title_en;I18N[desc]=f'Our own {caten.lower()} recipe, practical and high in protein, ready in {mins} minutes.';I18N[p[2]]=p[3];I18N[b[2]]=b[3];I18N[f'1 xícara de {v[0]}']=f'1 cup {v[1]}'
  body=f'<p class="tag">{catpt} · {mins} min</p><h2>Ingredientes</h2><ul><li>{p[2]}</li><li>{b[2]}</li><li>1 xícara de {v[0]}</li><li>Sal, pimenta e azeite a gosto</li></ul><h2>Modo de preparo</h2><ol><li>Prepare {p[0]} e tempere com sal e pimenta.</li><li>Cozinhe {b[0]} conforme a embalagem.</li><li>Refogue {v[0]} no azeite por 3 minutos.</li><li>Junte tudo, ajuste o tempero e sirva.</li></ol>'
  I18N[f'Prepare {p[0]} e tempere com sal e pimenta.']=f'Prepare the {p[1]} and season with salt and pepper.';I18N[f'Cozinhe {b[0]} conforme a embalagem.']=f'Cook the {b[1]} according to the package.';I18N[f'Refogue {v[0]} no azeite por 3 minutos.']=f'Sauté the {v[1]} in olive oil for 3 minutes.'
  page(f'public/recipes/{s}/index.html',title,desc,IMG[n%3],body,'receita_'+s)
  cards.append((cat,title,desc,s,IMG[n%3],mins))
print('recipes_generated',n)
# catalogo receitas busca filtro paginacao
rcards=''.join([f'<a class="card" data-cat="{c}" data-title="{t.lower()}" href="/recipes/{s}/" data-ev="receita_card"><img src="{im}" alt="{t}"><h3>{t}</h3><p>{d}</p><span class="tag">{mins} min</span></a>' for c,t,d,s,im,mins in cards])
opts=''.join([f'<option value="{c}">{pt} (20)</option>' for c,pt,en in CATS])
rbody=f'<p><input id="q" type="search" placeholder="Buscar receita" data-ev="receita_busca"> <select id="cat" data-ev="receita_filtro"><option value="">Todas as coleções (200)</option>{opts}</select></p><div class="cards" id="grid">{rcards}</div><p><button class="btn" id="prev" data-ev="receita_pagina">Anterior</button> <span id="pg"></span> <button class="btn" id="next" data-ev="receita_pagina">Próxima</button></p><script>var p=0,per=12,els=[].slice.call(document.querySelectorAll(".card"));function show(){{var q=document.getElementById("q").value.toLowerCase(),c=document.getElementById("cat").value,f=els.filter(function(e){{return(!c||e.dataset.cat==c)&&e.dataset.title.indexOf(q)>=0}});els.forEach(function(e){{e.style.display="none"}});f.slice(p*per,p*per+per).forEach(function(e){{e.style.display=""}});document.getElementById("pg").textContent=(p+1)+" / "+Math.max(1,Math.ceil(f.length/per))+" · "+f.length+" receitas"}}document.getElementById("q").oninput=function(){{p=0;show()}};document.getElementById("cat").onchange=function(){{p=0;show()}};document.getElementById("prev").onclick=function(){{if(p>0)p--;show()}};document.getElementById("next").onclick=function(){{p++;show()}};show();</script>'
page('public/recipes/index.html','Receitas','200 receitas próprias em 10 coleções, com busca, filtro e paginação.',IMG[0],rbody,'receitas')
I18N['200 receitas próprias em 10 coleções, com busca, filtro e paginação.']='200 original recipes in 10 collections, with search, filters and pagination.'
# resources 17
bcards=''.join([f'<a class="card" href="/resources/{s}/" data-ev="bonus_card"><img src="{IMG[i%len(IMG)]}" alt="{t}"><h3>{t}</h3><p>{d}</p><span class="tag">Grátis</span></a>' for i,(s,t,te,d) in enumerate(BONUS)])
old=open('public/resources/index.html').read()
if 'plano-semana-simples' not in old: open('public/resources/index.html','w').write(old.replace('</main>',f'<section class="wrap"><h2>17 bônus gratuitos</h2><div class="cards">{bcards}</div></section></main>'))
I18N['17 bônus gratuitos']='17 free bonuses'
# onboarding goal equivalente proprio
qs=[('objetivo','Qual objetivo é mais importante para você?',['Emagrecer','Ganhar massa','Ter mais energia','Criar constância']),('nivel','Qual seu nível hoje?',['Iniciante','Intermediário','Avançado']),('local','Onde você vai treinar?',['Em casa','Academia','Casa e academia']),('dias','Quantos dias por semana?',['2 dias','3 dias','4 dias','5 ou mais']),('barreira','O que mais te trava hoje?',['Falta de tempo','Alimentação','Motivação','Não saber por onde começar']),('dor','Você tem dor ou lesão?',['Não','Sim, leve','Sim, em tratamento'])]
form=''.join([f'<fieldset><legend>{q}</legend>'+''.join([f'<label><input type="radio" name="{k}" value="{o}" required> {o}</label>' for o in opts])+'</fieldset>' for k,q,opts in qs])
obody=f'<form id="goal">{form}<fieldset><legend>Seus dados para o trial grátis</legend><label>Nome <input name="nome" required autocomplete="name"></label><label>Email <input name="email" type="email" required autocomplete="email"></label><label>WhatsApp <input name="whats" type="tel" required autocomplete="tel"></label><label><input type="checkbox" name="maior" required> Tenho 18 anos ou mais</label><label><input type="checkbox" name="consent" required> Aceito receber o resumo e contato pelo WhatsApp/email</label></fieldset><button class="btn" data-ev="goal_submit">Começar trial grátis de 1 dia no MFIT</button></form><div id="res" hidden><h2>Seu trial grátis de 1 dia está reservado</h2><p>Primeiro você testa no MFIT. Preços Essencial/Consultoria só depois do trial, pelo WhatsApp, sem checkout inseguro.</p><a class="btn" id="wa" data-ev="goal_whatsapp">Enviar resumo no WhatsApp</a></div><script>var f=document.getElementById("goal");function save(){{localStorage.setItem("goal",JSON.stringify(Object.fromEntries(new FormData(f))))}}f.onchange=save;try{{var old=JSON.parse(localStorage.getItem("goal")||"{{}}");Object.keys(old).forEach(function(k){{var e=f.elements[k];if(e)e.value=old[k]}})}}catch(e){{}}f.onsubmit=function(ev){{ev.preventDefault();save();var d=Object.fromEntries(new FormData(f));fetch("/api/lead",{{method:"POST",headers:{{"content-type":"application/json"}},body:JSON.stringify(d)}}).catch(function(){{}});document.getElementById("wa").href="https://wa.me/5511999999999?text="+encodeURIComponent("Trial MFIT 1 dia - "+JSON.stringify(d));document.getElementById("res").hidden=false;if(window.gtag)gtag("event","goal_trial")}};</script>'
page('public/goal/index.html','Começar grátis','Responda em 1 minuto, capture seu trial grátis de 1 dia no MFIT e receba o resumo no WhatsApp. Sem senha e sem preço antes do trial.',IMG[3],obody,'goal')
I18N['Começar grátis']='Start free'
with open('public/assets/i18n99.js','a') as fh: fh.write('Object.assign(window.I18N,'+json.dumps(I18N,ensure_ascii=False)+');')
print('i18n_entries',len(I18N))
