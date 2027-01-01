(() => {
  const rkLang = (() => {
    try {
      const q = new URLSearchParams(location.search).get('lang');
      if (q === 'en' || q === 'pt') return q;
      const v = localStorage.getItem('rk_lang_override');
      if (v === 'en' || v === 'pt') return v;
      const m = document.cookie.match(/(?:^|; )rk_lang=(pt|en)(?:;|$)/);
      if (m) return m[1];
    } catch {}
    return document.documentElement.lang === 'en' ? 'en' : 'pt';
  })();
  const t = (pt, en) => (rkLang === 'en' ? en : pt);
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
    title.textContent = t(
      'Não foi possível localizar sua compra',
      'We could not find your purchase',
    );
    message.textContent = t(
      'Volte à página de compra ou entre em contato com nosso suporte.',
      'Return to the purchase page or contact our support.',
    );
    status.textContent = t(
      'Referência de pagamento inválida.',
      'Invalid payment reference.',
    );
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
      status.textContent = t(
        'Estamos aguardando a confirmação do pagamento. Nova tentativa em instantes…',
        'We are waiting for payment confirmation. Retrying shortly…',
      );
      window.setTimeout(confirmPurchase, delayMs);
      return;
    }

    title.textContent = t('Pagamento em processamento', 'Payment processing');
    message.textContent = t(
      'Não foi possível confirmar automaticamente neste momento. Sua compra não foi cancelada. Não faça uma nova compra; atualize esta página em alguns instantes ou fale com nosso suporte.',
      'We could not confirm automatically right now. Your purchase was not cancelled. Do not buy again; refresh this page shortly or contact our support.',
    );
    status.textContent =
      error instanceof Error
        ? error.message
        : t('Confirmação ainda pendente.', 'Confirmation still pending.');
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
      retryOrFinish(
        new Error(
          t('Falha temporária de conexão.', 'Temporary connection failure.'),
        ),
      );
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
        retryOrFinish(
          new Error(
            t(
              'Resposta temporariamente inválida.',
              'Temporarily invalid response.',
            ),
          ),
        );
      } else {
        title.textContent = t(
          'Não foi possível confirmar sua compra',
          'We could not confirm your purchase',
        );
        message.textContent = t(
          'Entre em contato com nosso suporte para verificar o pagamento.',
          'Contact our support to check the payment.',
        );
        status.textContent = t(
          'Resposta inválida do serviço de confirmação.',
          'Invalid response from the confirmation service.',
        );
      }
      return;
    }

    if (!response.ok) {
      if (retryableStatus(response.status)) {
        retryOrFinish(
          new Error(
            t(
              'Serviço temporariamente indisponível.',
              'Service temporarily unavailable.',
            ),
          ),
        );
        return;
      }
      title.textContent = t(
        'Não foi possível confirmar sua compra',
        'We could not confirm your purchase',
      );
      message.textContent =
        result.message ||
        t(
          'Entre em contato com nosso suporte para verificar o pagamento.',
          'Contact our support to check the payment.',
        );
      status.textContent = t(
        'Não foi possível validar esta referência.',
        'We could not validate this reference.',
      );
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
      title.textContent = t(
        'Sua compra foi confirmada!',
        'Your purchase is confirmed!',
      );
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
        link.textContent = t('Continuar pelo WhatsApp', 'Continue on WhatsApp');
        link.hidden = false;
        message.textContent = hasTriageToken
          ? t(
              'Pagamento confirmado! Responda ao questionário inicial abaixo e, se desejar, continue seu atendimento pelo WhatsApp.',
              'Payment confirmed! Answer the initial questionnaire below and, if you wish, continue your support on WhatsApp.',
            )
          : t(
              'Pagamento confirmado! Você já pode continuar seu atendimento pelo WhatsApp.',
              'Payment confirmed! You can now continue your support on WhatsApp.',
            );
        status.textContent = t(
          'Pagamento confirmado. Atendimento disponível.',
          'Payment confirmed. Support available.',
        );
      } else {
        message.textContent = hasTriageToken
          ? t(
              'Seu pagamento foi confirmado. Preencha o questionário inicial abaixo. O canal de WhatsApp está temporariamente indisponível.',
              'Your payment is confirmed. Fill in the initial questionnaire below. The WhatsApp channel is temporarily unavailable.',
            )
          : t(
              'Seu pagamento foi confirmado, mas nosso canal de atendimento está temporariamente indisponível. Não faça uma nova compra.',
              'Your payment is confirmed, but our support channel is temporarily unavailable. Do not buy again.',
            );
        status.textContent = t(
          'Pagamento confirmado. Atendimento temporariamente indisponível.',
          'Payment confirmed. Support temporarily unavailable.',
        );
      }
      return;
    }

    if (result.status === 'PROCESSING' || result.status === 'PENDING') {
      retryOrFinish(
        new Error(
          t(
            'A confirmação final ainda está pendente.',
            'Final confirmation is still pending.',
          ),
        ),
      );
      return;
    }

    title.textContent = t(
      'Não foi possível confirmar sua compra',
      'We could not confirm your purchase',
    );
    message.textContent = t(
      'O status do pagamento não pôde ser reconhecido. Entre em contato com nosso suporte antes de tentar uma nova compra.',
      'The payment status could not be recognised. Contact our support before trying to buy again.',
    );
    status.textContent = t(
      'Status de pagamento inesperado.',
      'Unexpected payment status.',
    );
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
    triageResult.textContent = t(
      'Enviando suas respostas com segurança…',
      'Sending your answers securely…',
    );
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
        throw new Error(
          t(
            'Resposta inválida do serviço de avaliação.',
            'Invalid response from the assessment service.',
          ),
        );
      }
      if (!response.ok) {
        throw new Error(
          response.status === 401
            ? t(
                'Este link expirou. Entre em contato com nosso suporte.',
                'This link has expired. Contact our support.',
              )
            : result.message ||
                t(
                  'Não foi possível enviar suas respostas agora.',
                  'We could not send your answers right now.',
                ),
        );
      }
      triageResult.textContent =
        result.status === 'MATCHED'
          ? t(
              'Respostas recebidas e protocolo selecionado. Você receberá as orientações de acesso ao seu treino por aqui e pelo WhatsApp assim que o cadastro for confirmado.',
              'Answers received and protocol selected. You will receive access instructions for your training here and on WhatsApp as soon as your registration is confirmed.',
            )
          : t(
              'Respostas recebidas. Nossa equipe fará a revisão antes de liberar seu protocolo.',
              'Answers received. Our team will review before releasing your protocol.',
            );
      triageForm.querySelectorAll('select, button').forEach((field) => {
        field.disabled = true;
      });
    } catch (error) {
      triageResult.textContent =
        error instanceof Error
          ? error.message
          : t('Falha ao enviar as respostas.', 'Failed to send your answers.');
      submitButton.disabled = false;
    }
  });

  void confirmPurchase();
})();
