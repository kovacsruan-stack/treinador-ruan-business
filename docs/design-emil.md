# Design Emil — diagnóstico
Genérico: hero sem demonstração, botões sem press state, cards estáticos, easing padrão.
| Antes | Depois | Por quê |
|---|---|---|
| CTA estático | scale .97 ao pressionar, hover lift só hover-capable | feedback imediato sem distrair |
| Método só texto | tabs Objetivo/Trial/Constância 240ms cubic-bezier(.23,1,.32,1) origin top-left | demonstrar, não descrever |
| Animação genérica | só transform/opacity, reduced-motion desliga | performance e acessibilidade |
Preservados textos, preços/trial e CTAs /goal/.
