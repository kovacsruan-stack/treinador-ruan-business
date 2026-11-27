(() => {
  const title = document.getElementById('title');
  const message = document.getElementById('message');
  const status = document.getElementById('status');
  const link = document.getElementById('whatsapp-link');
  try {
    window.sessionStorage.removeItem('tr_checkout_idempotency_v1');
    window.sessionStorage.removeItem('tr_checkout_fingerprint_v1');
    window.sessionStorage.removeItem('tr_checkout_fingerprint_salt_v1');
  } catch {
    // Session storage may be unavailable in privacy-restricted browsers.
  }
  const sessionId = new URLSearchParams(window.location.search).get(
    'session_id',
  );
  if (!sessionId || !/^cs_(test|live)_[A-Za-z0-9]+$/.test(sessionId)) {
    title.textContent = 'Não foi possível localizar sua compra';
    message.textContent =
      'Volte à página de compra ou entre em contato com nosso suporte.';
    status.textContent = 'Referência de pagamento inválida.';
    return;
  }
  let attempts = 0;
  const maxAttempts = 15;
  async function confirmPurchase() {
    try {
      const response = await fetch(
        `/api/v1/checkout/confirmation?session_id=${encodeURIComponent(sessionId)}`,
        {
          headers: { Accept: 'application/json' },
          credentials: 'same-origin',
          cache: 'no-store',
        },
      );
      const result = await response.json();
      if (!response.ok)
        throw new Error(
          result.message || 'Não foi possível confirmar o pagamento.',
        );
      if (result.status === 'PAID') {
        title.textContent = 'Sua compra foi confirmada!';
        if (
          typeof result.whatsappUrl === 'string' &&
          result.channelStatus === 'AVAILABLE'
        ) {
          message.textContent =
            'Tudo certo! Clique no botão abaixo para iniciar seu atendimento com a IA do Treinador Ruan. Não precisa criar senha nem informar código.';
          link.href = result.whatsappUrl;
          link.hidden = false;
          status.textContent = 'Pagamento confirmado. Atendimento disponível.';
        } else {
          message.textContent =
            'Seu pagamento foi confirmado, mas nosso canal de atendimento está em configuração. Não faça uma nova compra. Aguarde a liberação do atendimento.';
          status.textContent =
            'Pagamento confirmado. Atendimento temporariamente indisponível.';
        }
        return;
      }
      attempts += 1;
      if (attempts < maxAttempts) {
        status.textContent =
          'Pagamento recebido pelo provedor. Finalizando a liberação…';
        window.setTimeout(confirmPurchase, 2000);
        return;
      }
      title.textContent = 'Pagamento em processamento';
      message.textContent =
        'Seu pagamento pode levar alguns instantes para ser sincronizado. Atualize esta página em breve. Se o valor já foi cobrado e o acesso não aparecer, fale com nosso suporte.';
      status.textContent = 'Ainda não recebemos a confirmação final.';
    } catch (error) {
      title.textContent = 'Estamos com dificuldade para confirmar';
      message.textContent =
        'Sua compra não foi cancelada por isso. Atualize esta página em alguns instantes ou entre em contato com nosso suporte.';
      status.textContent =
        error instanceof Error ? error.message : 'Falha temporária.';
    }
  }
  void confirmPurchase();
})();
