# P0 do site + skills de design (2026-12-23)
Decisões aplicadas: preço US$ 29.90/mês, trial de 1 dia, funil único em `/comecar` (`/goal` redireciona para lá).
Vídeo assistido: https://youtu.be/pxmjzR4HfQo — skill Gemini Frontend Design do Google.
Skills pesquisadas e instaladas em `.agents/skills/` (com licença):
- `gemini-frontend-design` (google-gemini/demolab, Apache-2.0): direção visual própria, anti-slop, tipografia e ritmo editorial.
- `frontend-design` (anthropics/skills): hierarquia, composição e refinamento visual.
- `web-design-guidelines` (vercel-labs/agent-skills): acessibilidade, foco visível, alvos de toque, movimento reduzido, imagens e CLS.
Aplicado no site: emojis removidos da home, foco visível, `prefers-reduced-motion`, alvos ≥44px, banner de cookies com aceitar/recusar (script `site.js` agora é carregado), imagens WebP responsivas com dimensões, hero com preload+fetchpriority (LCP), demais imagens lazy, hubs `/receitas.html` e `/materiais.html` ligados no menu, âncoras corrigidas, cache imutável das imagens otimizadas.
Pendente fora do código: confirmar no Stripe que o Price ID configurado em produção é US$ 29.90/mês; o trial de 1 dia foi incluído em `subscription_data.trial_period_days` no checkout.
