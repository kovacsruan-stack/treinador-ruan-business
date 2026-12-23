(function(){function run(){try{
var path=location.pathname,home=(path==='/'||path==='/index.html');
function txt(e){return (e.textContent||'').replace(/\s+/g,' ').trim()}
function secs(){return [].slice.call(document.querySelectorAll('section')).filter(function(s){return !s.parentElement.closest('section')})}
function byH(re){return secs().filter(function(s){var h=s.querySelector('h1,h2');return h&&re.test(txt(h))})}
/* WhatsApp visível fora; campo do onboarding fica */
document.querySelectorAll('a,button').forEach(function(e){var h=e.getAttribute('href')||'';if(/wa\.me|whatsapp/i.test(h)||/^whatsapp$/i.test(txt(e))||/falar no whatsapp|chamar no whatsapp|whatsapp/i.test(txt(e))&&e.tagName==='A')e.remove()});
document.querySelectorAll('li,p,span,div').forEach(function(e){if(e.children.length===0&&/whatsapp/i.test(txt(e))&&!e.closest('label,form'))e.remove()});
/* Instagram com ícone */
document.querySelectorAll('a[href*="instagram"]').forEach(function(a){if(!a.querySelector('svg'))a.insertAdjacentHTML('afterbegin','<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="vertical-align:-3px;margin-right:6px"><rect x="2" y="2" width="20" height="20" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor"/></svg>')});
if(!home)return;
/* FAQ principal e mini fora */
var faq=byH(/perguntas frequentes/i)[0]||byH(/dúvidas frequentes/i)[0];
secs().forEach(function(s){if(s!==faq&&/responda 6 passos/i.test(txt(s))&&!/comece sua jornada/i.test(txt(s)))s.remove()});
if(faq){faq.id='duvidas'}
/* Resultados = Acompanhamento internacional */
var res=document.getElementById('testimonials')||byH(/acompanhamento internacional/i)[0];
if(res&&!document.getElementById('resultados')){var an=document.createElement('span');an.id='resultados';res.prepend(an)}
/* feedbacks novos na mesma grade, sem seção nova */
var fb=['/assets/feedback/relato-feedback-whatsapp-10.jpg','/assets/feedback/relato-transformacao-01.jpg','/assets/feedback/whatsapp-feedback-evolucao.jpg'];
document.querySelectorAll('img').forEach(function(i){if(fb.some(function(f){return (i.getAttribute('src')||'').indexOf(f)>-1})&&res&&!res.contains(i)){var s=i.closest('section');if(s&&s!==res&&/resultados/i.test(txt(s)))s.remove();else i.remove()}});
if(res){var grid=res.querySelector('[class*="grid"]')||res;var cards=[].slice.call(grid.children).filter(function(c){return c.querySelector&&c.querySelector('img')});
fb.forEach(function(src){if(res.querySelector('img[src="'+src+'"]'))return;var wrap=document.createElement('div');if(cards[0])wrap.className=cards[0].className;wrap.setAttribute('data-feedback-novo','1');var im=document.createElement('img');im.src=src;im.alt='Feedback de aluno';im.loading='lazy';im.style.cssText='width:100%;height:100%;min-height:260px;object-fit:cover;border-radius:16px;display:block;cursor:zoom-in';im.onclick=function(){if(im.requestFullscreen)im.requestFullscreen()};wrap.appendChild(im);grid.appendChild(wrap)})}
/* seção Resultados duplicada fora */
byH(/^resultados$/i).forEach(function(s){if(s!==res)s.remove()});
/* Comida deliciosa: celular panquecas mirtilo na mão */
var comida=byH(/comida deliciosa/i)[0];
if(comida){var im=comida.querySelector('img');if(im){im.src='https://chatgpt.com/backend-api/public_content/m_6b2bd00859f08191b89f6657099947ba?ts=20810&p=fs&cid=1&sig=9e4b1aae5f09bc5e2bc9dfd9daa4d9c1b9e4dc8ef5c5d07c3c51f8a4d27f4e13&v=0';im.alt='Mão segurando celular com panquecas e mirtilos sobre a mesa';im.style.cssText='width:100%;max-width:560px;aspect-ratio:4/5;object-fit:cover;border-radius:24px;display:block;margin:0 auto'}}
/* Materiais: um Abrir Todos dentro, após cards */
var mat=byH(/materiais gratuitos/i)[0];
byH(/materiais gratuitos/i).slice(1).forEach(function(s){s.remove()});
var abrir=[].slice.call(document.querySelectorAll('a,button')).filter(function(e){return /abrir todos/i.test(txt(e))});
abrir.forEach(function(e){if(!mat||!mat.contains(e))e.remove()});
if(mat){var dentro=[].slice.call(mat.querySelectorAll('a,button')).filter(function(e){return /abrir todos/i.test(txt(e))});dentro.slice(1).forEach(function(e){e.remove()});var btn=dentro[0];if(!btn){btn=document.createElement('a');btn.textContent='Abrir Todos';btn.href='/resources/';btn.style.cssText='display:inline-block;background:#16a34a;color:#fff;padding:14px 28px;border-radius:999px;font-weight:700;text-decoration:none'}btn.href='/resources/';var box=document.createElement('div');box.style.cssText='text-align:center;margin-top:28px';box.appendChild(btn);mat.appendChild(box)}
/* Comece jornada: uma, verde claro, antes do FAQ */
var jornada=byH(/comece sua jornada/i);jornada.slice(1).forEach(function(s){s.remove()});
if(jornada[0]){jornada[0].style.background='#dcfce7';jornada[0].style.color='#111';if(faq&&faq.parentNode)faq.parentNode.insertBefore(jornada[0],faq)}
/* duplicados por título */
var seen={};secs().forEach(function(s){var h=s.querySelector('h2');if(!h)return;var t=txt(h).toLowerCase();if(seen[t])s.remove();else seen[t]=1});
/* menus destinos */
var dest={'como funciona':'/#como-funciona','resultados':'/#resultados','receitas':'/recipes/','materiais gratuitos':'/resources/','dúvidas':'/#duvidas','teste grátis':'/comecar/'};
document.querySelectorAll('header a,nav a,footer a').forEach(function(a){var k=txt(a).toLowerCase();if(dest[k])a.href=dest[k]});
}catch(e){}}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',run);else run();
setTimeout(run,900);})();
