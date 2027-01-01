(() => {
  const title = document.getElementById('title');
  const message = document.getElementById('message');
  const status = document.getElementById('status');
  const link = document.getElementById('whatsapp-link');
  const triageForm = document.getElementById('triage-form');
  const triageToken = document.getElementById('triage-token');
  const triageResult = document.getElementById('triage-result');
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
  const retryableStatus = (status) =>
    status === 408 || status === 425 || status === 429 || status >= 500;

  function getSafeWhatsAppUrl(value) {
    if (typeof value !== 'string' || value.length > 2048) return null;
    try {
      const url = new URL(value);
      if (
        url.protocol !== 'https:' ||
        url.hostname !== 'wa.me' ||
        url.username ||
        url.password ||
        !/^\/\d{8,15}$/.test(url.pathname) ||
        !url.searchParams.get('text')
      ) {
        return null;
      }
      return url.href;
    } catch {
      return null;
    }
  }

  function retryOrFinish(error) {
    attempts += 1;
    if (attempts < maxAttempts) {
      const delayMs = Math.min(2000 * 2 ** (attempts - 1), 10000);
      status.textContent =
        'Estamos aguardando a confirmação do pagamento. Nova tentativa em instantes…';
      window.setTimeout(confirmPurchase, delayMs);
      return;
    }

    title.textContent = 'Pagamento em processamento';
    message.textContent =
      'Não foi possível confirmar automaticamente neste momento. Sua compra não foi cancelada. Não faça uma nova compra; atualize esta página em alguns instantes ou fale com nosso suporte.';
    status.textContent =
      error instanceof Error ? error.message : 'Confirmação ainda pendente.';
  }

  async function confirmPurchase() {
    let response;
    try {
      response = await fetch(
        `/api/v1/checkout/confirmation?session_id=${encodeURIComponent(sessionId)}`,
        {
          headers: { Accept: 'application/json' },
          credentials: 'same-origin',
          cache: 'no-store',
        },
      );
    } catch {
      retryOrFinish(new Error('Falha temporária de conexão.'));
      return;
    }

    let result;
    try {
      result = await response.json();
      if (!result || typeof result !== 'object' || Array.isArray(result)) {
        throw new TypeError('Invalid confirmation response shape.');
      }
    } catch {
      if (response.ok || retryableStatus(response.status)) {
        retryOrFinish(new Error('Resposta temporariamente inválida.'));
      } else {
        title.textContent = 'Não foi possível confirmar sua compra';
        message.textContent =
          'Entre em contato com nosso suporte para verificar o pagamento.';
        status.textContent = 'Resposta inválida do serviço de confirmação.';
      }
      return;
    }

    if (!response.ok) {
      if (retryableStatus(response.status)) {
        retryOrFinish(new Error('Serviço temporariamente indisponível.'));
        return;
      }
      title.textContent = 'Não foi possível confirmar sua compra';
      message.textContent =
        result.message ||
        'Entre em contato com nosso suporte para verificar o pagamento.';
      status.textContent = 'Não foi possível validar esta referência.';
      return;
    }

    if (result.status === 'PAID') {
      if (
        window.rkTrackConversion &&
        typeof result.purchaseEventId === 'string' &&
        result.purchaseEventId &&
        typeof result.value === 'number' &&
        result.value > 0 &&
        typeof result.currency === 'string' &&
        result.currency
      )
        window.rkTrackConversion('purchase', {
          transaction_id: sessionId,
          event_id: result.purchaseEventId,
          currency: result.currency,
          value: result.value,
        });
      title.textContent = 'Sua compra foi confirmada!';
      const hasTriageToken =
        typeof result.triageToken === 'string' &&
        result.triageToken.length >= 40;
      if (hasTriageToken) {
        triageToken.value = result.triageToken;
        triageForm.hidden = false;
      }
      const whatsappUrl = getSafeWhatsAppUrl(result.whatsappUrl);
      if (whatsappUrl && result.channelStatus === 'AVAILABLE') {
        link.href = whatsappUrl;
        link.textContent = 'Continuar pelo WhatsApp';
        link.hidden = false;
        message.textContent = hasTriageToken
          ? 'Pagamento confirmado! Responda ao questionário inicial abaixo e, se desejar, continue seu atendimento pelo WhatsApp.'
          : 'Pagamento confirmado! Você já pode continuar seu atendimento pelo WhatsApp.';
        status.textContent = 'Pagamento confirmado. Atendimento disponível.';
      } else {
        message.textContent = hasTriageToken
          ? 'Seu pagamento foi confirmado. Preencha o questionário inicial abaixo. O canal de WhatsApp está temporariamente indisponível.'
          : 'Seu pagamento foi confirmado, mas nosso canal de atendimento está temporariamente indisponível. Não faça uma nova compra.';
        status.textContent =
          'Pagamento confirmado. Atendimento temporariamente indisponível.';
      }
      return;
    }

    if (result.status === 'PROCESSING' || result.status === 'PENDING') {
      retryOrFinish(new Error('A confirmação final ainda está pendente.'));
      return;
    }

    title.textContent = 'Não foi possível confirmar sua compra';
    message.textContent =
      'O status do pagamento não pôde ser reconhecido. Entre em contato com nosso suporte antes de tentar uma nova compra.';
    status.textContent = 'Status de pagamento inesperado.';
  }

  triageForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const submitButton = triageForm.querySelector('button[type="submit"]');
    const formData = new FormData(triageForm);
    const payload = {
      token: String(formData.get('token') || ''),
      objective: String(formData.get('objective') || ''),
      trainingLocation: String(formData.get('trainingLocation') || ''),
      experience: String(formData.get('experience') || ''),
      trainingDays: Number(formData.get('trainingDays')),
      ...(formData.get('preferredSplit')
        ? { preferredSplit: String(formData.get('preferredSplit')) }
        : {}),
    };

    submitButton.disabled = true;
    triageResult.textContent = 'Enviando suas respostas com segurança…';
    try {
      const response = await fetch('/api/v1/triage/essential/public', {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        credentials: 'same-origin',
        cache: 'no-store',
        body: JSON.stringify(payload),
      });
      const result = await response.json().catch(() => null);
      if (!result || typeof result !== 'object' || Array.isArray(result)) {
        throw new Error('Resposta inválida do serviço de avaliação.');
      }
      if (!response.ok) {
        throw new Error(
          response.status === 401
            ? 'Este link expirou. Entre em contato com nosso suporte.'
            : result.message || 'Não foi possível enviar suas respostas agora.',
        );
      }
      triageResult.textContent =
        result.status === 'MATCHED'
          ? 'Respostas recebidas e protocolo selecionado. Você receberá as orientações de acesso ao seu treino por aqui e pelo WhatsApp assim que o cadastro for confirmado.'
          : 'Respostas recebidas. Nossa equipe fará a revisão antes de liberar seu protocolo.';
      triageForm.querySelectorAll('select, button').forEach((field) => {
        field.disabled = true;
      });
    } catch (error) {
      triageResult.textContent =
        error instanceof Error
          ? error.message
          : 'Falha ao enviar as respostas.';
      submitButton.disabled = false;
    }
  });

  void confirmPurchase();
})();
