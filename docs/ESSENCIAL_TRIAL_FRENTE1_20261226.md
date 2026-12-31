# Frente 1 Essencial gratuita — homologacao 26/12/2026

Regras: sem logout, live, campanha, gasto, ping novo, checkout antes do trial, WhatsApp real sem texto aprovado, duplicar cadastro ou expor segredo.

## 1 E-mail trial
Estado verificado: api/lead.js ja tem Resend, mas so notifica LEAD_NOTIFY_EMAIL; nao envia ao participante. Resposta 201 nao inclui delivery; duplicado 409 nao inclui trialUrl; frontend nao consome trialUrl/copiar link. Vercel do projeto so tem LEAD_WEBHOOK_URL e LEAD_WEBHOOK_SECRET (valores nao lidos); sem RESEND_API_KEY/BREVO_API_KEY/LEAD_FROM_EMAIL. Sem dominio proprio (so *.vercel.app), logo SPF/DKIM/DMARC proprios impossiveis agora.

| Provedor | Gratis | Limite | Cartao | Dominio/SPF/DKIM/DMARC | API Vercel/Render |
|---|---|---|---|---|---|
| Brevo | sim, permanente, branding | 300/dia (~9.000/mes), transacional incluso | nao no gratis | remetente unico verificado ou dominio autenticado SPF/DKIM; DMARC no DNS proprio | API HTTPS/SMTP |
| Resend | sim | 3.000/mes, 100/dia, 3 dominios | nao no gratis | exige dominio verificado DKIM/SPF; onboarding@resend.dev so p/ dono da conta; DMARC no DNS | API HTTPS/SMTP, ja codificado |
| Mailjet | sim, branding | 6.000/mes, 200/dia | nao (pagina: No credit card required) | dominio/remetente verificado, SPF/DKIM; DMARC proprio | API/SMTP |
| SendGrid | so trial 60 dias | 100/dia no trial; depois pago | nao no trial | Single Sender ou Domain Authentication SPF/DKIM; DMARC proprio | API/SMTP |
| Amazon SES | nao permanente p/ este uso | pay-as-you-go US$0,10/1.000 a la carte + dados | conta AWS exige pagamento | identidade/dominio DKIM/SPF/DMARC; sandbox ate aprovacao | API/SMTP, IAM |
| Gmail SMTP | conta existente | 500 destinatarios/dia (conta comum) | nao | SPF/DKIM/DMARC do Google, nao dominio proprio sem Workspace | SMTP exige senha de app/OAuth (segredo novo), risco reputacao/conta |

Recomendacao agora: Brevo gratis (maior limite diario, transacional, remetente unico sem dominio proprio). Apos dominio proprio: Resend (ja codificado) ou Brevo autenticado. Bloqueio exato: criar conta/chave Brevo ou Resend gera segredo novo; pela regra, nao gerar/expor. Ruan deve criar a chave e colar direto na Vercel (Production+Preview): BREVO_API_KEY ou RESEND_API_KEY, LEAD_FROM_EMAIL verificado, LEAD_NOTIFY_EMAIL. Manter na tela: link do trial + botao Copiar link mesmo se e-mail falhar/ausente (delivery.trialUrl em 201 e 409 duplicado).
Fontes oficiais: resend.com/pricing; brevo.com/pricing/see-all-features; mailjet.com/pricing; twilio.com/en-us/products/marketing-campaigns/pricing; aws.amazon.com/pt/ses/pricing; support.google.com/mail/answer/22839.

## 2 Cruzamento MFIT
Prova 26/12: painel MFIT logado (user.mfitpersonal.com.br), busca ruangko@muse.ai em Ativos e Inativos = Nenhum aluno encontrado. Logo participante existe no cadastro site/backend (informado 07:17), ainda nao e aluno MFIT; nao duplicar. Backend homologacao Render treinador-ruan-api-homologacao deployed; logs nao expoem e-mail. Cruzamento idempotente: normalizar e-mail lowercase/trim e telefone E.164; buscar lead existente por e-mail OU telefone; se achar, registrar entrada trialStartedAt/fonte sem novo lead/aluno; se MFIT nao achar, fila manual pos-triagem (sem API MFIT confirmada no repo: docs/POST_TRIAL_HOMOLOGATION.md). Chave: mfit-cross:{emailHash}:{trialStartedAt}.

## 3 Mensagem 24h PT/EN (dry-run, nao enviada)
Gatilho D+1 10:00 America/Sao_Paulo via LeadFollowUp existente, dryRun=true padrao; sem preco de site; parar se opt-out/convertido/perdido/pendente. So liberar link de treino Essencial/Consultoria apos confirmacao de informações e onboarding.
PT: Ola, {nome}! Como foi seu treino de teste? Se quiser continuar, posso te apresentar o Essencial ou a Consultoria e confirmar suas informações e onboarding antes de liberar o link do treino respectivo. Prefere Essencial ou Consultoria? Responda SAIR para nao receber.
EN: Hi, {name}! How was your trial workout? If you would like to continue, I can introduce Essential or Coaching and confirm your information and onboarding before releasing the respective training link. Do you prefer Essential or Coaching? Reply STOP to opt out.

## 4 Ajuste 24h Essencial/Consultoria (dry-run homologacao, sem envio real)
Mensagem 24h PT/EN acima ajustada: oferecer Essencial ou Consultoria, confirmar informações e onboarding primeiro e so depois liberar o link respectivo do treino escolhido. Nenhum link Essencial/Consultoria na mensagem 24h. Sem preco, sem WhatsApp, sem bio, sem CREF. Gatilho D+1 10:00 America/Sao_Paulo, dryRun=true, uma vez por lead, parar se opt-out/convertido/perdido/pendente. Aguardando aprovacao final do Ruan antes de qualquer envio real.

## Pendencias p/ liberar
1 chave Brevo/Resend colada pelo Ruan na Vercel; 2 remetente verificado; 3 aprovar texto PT/EN; 4 merge/deploy fora desta homologacao; 5 teste unico com ruangko@muse.ai sem novo cadastro.
