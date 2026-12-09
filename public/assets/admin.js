const metricsRoot = document.querySelector('#metrics');
const leadsBody = document.querySelector('#leads-body');
const feedback = document.querySelector('#dashboard-feedback');
const statusFilter = document.querySelector('#status-filter');
const queueFilter = document.querySelector('#queue-filter');
const queueStatusFilter = document.querySelector('#queue-status-filter');
const queueBody = document.querySelector('#queue-jobs-body');
const queueFeedback = document.querySelector('#queue-feedback');
const inboxBody = document.querySelector('#inbox-conversations-body');
const inboxFeedback = document.querySelector('#inbox-feedback');
const inboxStatusFilter = document.querySelector('#inbox-status-filter');
const inboxSearch = document.querySelector('#inbox-search');
const followUpsBody = document.querySelector('#follow-ups-body');
const followUpFeedback = document.querySelector('#follow-up-feedback');
const followUpForm = document.querySelector('#follow-up-form');
const followUpLeadSelect = document.querySelector('#follow-up-lead');
let selectedConversationId = null;
let selectedConversationStatus = null;

const statusLabels = {
  NEW: 'Novo',
  CONTACTED: 'Contatado',
  QUALIFIED: 'Qualificado',
  CONVERTED: 'Convertido',
  LOST: 'Perdido',
};

async function api(path, options = {}) {
  const response = await fetch('/api/v1/admin/' + path, {
    ...options,
    credentials: 'same-origin',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      data.message || 'NÃ£o foi possÃ­vel concluir a operaÃ§Ã£o.',
    );
  }
  return data;
}

function metric(label, value) {
  const card = document.createElement('article');
  card.className = 'metric';
  const name = document.createElement('span');
  name.textContent = label;
  const number = document.createElement('strong');
  number.textContent = String(value);
  card.append(name, number);
  return card;
}

function renderMetrics(summary) {
  metricsRoot.replaceChildren(metric('Total de leads', summary.total || 0));
  for (const status of Object.keys(statusLabels)) {
    const row = (summary.byStatus || []).find((item) => item.status === status);
    metricsRoot.append(metric(statusLabels[status], row ? row._count._all : 0));
  }
}

function safeText(value) {
  return typeof value === 'string' && value.trim() ? value : 'â€”';
}

function renderLeads(leads) {
  leadsBody.replaceChildren();
  if (!leads.length) {
    const row = document.createElement('tr');
    const cell = document.createElement('td');
    cell.colSpan = 8;
    cell.textContent = 'Nenhum contato encontrado.';
    row.append(cell);
    leadsBody.append(row);
    return;
  }

  for (const lead of leads) {
    const row = document.createElement('tr');
    const contact = document.createElement('td');
    const name = document.createElement('strong');
    name.textContent = safeText(lead.name);
    const detail = document.createElement('small');
    detail.textContent =
      [lead.email, lead.phoneE164].filter(Boolean).join(' Â· ') ||
      'Sem contato informado';
    const qualification = lead.qualificationData || {};
    const profileFields = [
      qualification.goal,
      qualification.modality,
      qualification.frequency,
      qualification.availability,
    ].filter(Boolean);
    if (profileFields.length) {
      const profile = document.createElement('small');
      profile.textContent = 'Perfil: ' + profileFields.join(' Â· ');
      contact.append(name, detail, profile);
    } else {
      contact.append(name, detail);
    }

    const score = document.createElement('td');
    score.textContent = String(lead.scoring?.score ?? 0) + '/100';
    const queue = document.createElement('td');
    const queueLabels = {
      HUMAN_REVIEW: 'Revis?o humana',
      READY: 'Pronto',
      NURTURE: 'Nutri??o',
    };
    queue.textContent = queueLabels[lead.scoring?.queue] || 'Nutri??o';

    const source = document.createElement('td');
    source.textContent = safeText(lead.utmSource || lead.source);
    const campaign = document.createElement('td');
    campaign.textContent = safeText(lead.campaign);
    const created = document.createElement('td');
    created.textContent = new Intl.DateTimeFormat('pt-BR', {
      dateStyle: 'short',
      timeStyle: 'short',
    }).format(new Date(lead.createdAt));

    const status = document.createElement('td');
    const select = document.createElement('select');
    select.setAttribute('aria-label', 'Status de ' + lead.name);
    for (const [value, label] of Object.entries(statusLabels)) {
      const option = document.createElement('option');
      option.value = value;
      option.textContent = label;
      select.append(option);
    }
    select.value = lead.status;
    select.addEventListener('change', async () => {
      const previousStatus = lead.status;
      select.disabled = true;
      feedback.textContent = '';
      try {
        await api('crm/leads/' + encodeURIComponent(lead.id) + '/status', {
          method: 'PATCH',
          body: JSON.stringify({ status: select.value }),
        });
        feedback.style.color = 'var(--gold)';
        feedback.textContent = 'Status atualizado e auditado.';
        await loadDashboard();
      } catch (error) {
        select.value = previousStatus;
        feedback.style.color = 'var(--danger)';
        feedback.textContent =
          error instanceof Error ? error.message : 'Falha ao atualizar o lead.';
      } finally {
        select.disabled = false;
      }
    });
    status.append(select);

    const consent = document.createElement('td');
    const consentStatus = lead.marketingConsent?.status || 'NOT_RECORDED';
    consent.textContent =
      consentStatus === 'GRANTED'
        ? 'Opt-in geral (sem canal)'
        : consentStatus === 'REVOKED'
          ? 'Revogado'
          : 'Sem opt-in';
    if (consentStatus === 'GRANTED') {
      const revoke = document.createElement('button');
      revoke.type = 'button';
      revoke.className = 'button button-quiet';
      revoke.textContent = 'Revogar';
      revoke.addEventListener('click', async () => {
        if (
          !window.confirm(
            'Registrar a revogaÃ§Ã£o do consentimento de marketing deste lead?',
          )
        )
          return;
        revoke.disabled = true;
        try {
          await api(
            'crm/leads/' +
              encodeURIComponent(lead.id) +
              '/consent/marketing/revoke',
            { method: 'POST' },
          );
          feedback.textContent = 'RevogaÃ§Ã£o registrada na auditoria.';
          await loadDashboard();
        } catch (error) {
          feedback.textContent =
            error instanceof Error
              ? error.message
              : 'Falha ao revogar consentimento.';
        } finally {
          revoke.disabled = false;
        }
      });
      consent.append(document.createElement('br'), revoke);
    }

    row.append(
      contact,
      score,
      queue,
      source,
      campaign,
      created,
      status,
      consent,
    );
    leadsBody.append(row);
  }
}

const conversationStatusLabels = {
  BOT_ACTIVE: 'IA ativa',
  HUMAN_PENDING: 'Aguardando atendente',
  HUMAN_ACTIVE: 'Atendimento humano',
  BOT_PAUSED: 'IA pausada',
  CLOSED: 'Encerrada',
};

function formatDate(value) {
  if (!value) return 'â€”';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'â€”';
  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(date);
}

function renderConversationMessages(messages) {
  const root = document.querySelector('#conversation-messages');
  root.replaceChildren();
  if (!messages.length) {
    const empty = document.createElement('p');
    empty.className = 'muted';
    empty.textContent = 'Nenhuma mensagem registrada.';
    root.append(empty);
    return;
  }
  for (const message of messages) {
    const item = document.createElement('article');
    item.className =
      'conversation-message ' +
      (message.direction === 'OUTBOUND' ? 'outbound' : 'inbound');
    const meta = document.createElement('small');
    meta.textContent =
      (message.direction === 'OUTBOUND' ? 'Treinador Ruan' : 'Cliente') +
      ' Â· ' +
      formatDate(message.occurredAt) +
      (message.intent ? ' Â· ' + message.intent : '');
    const body = document.createElement('p');
    body.textContent = safeText(message.body);
    item.append(meta, body);
    root.append(item);
  }
  root.scrollTop = root.scrollHeight;
}

async function openConversation(conversation) {
  selectedConversationId = conversation.id;
  selectedConversationStatus = conversation.status;
  document.querySelector('#human-reply-send').disabled =
    conversation.status !== 'HUMAN_ACTIVE';
  document.querySelector('#conversation-title').textContent = safeText(
    conversation.customer?.phoneE164,
  );
  document.querySelector('#conversation-status').textContent =
    conversationStatusLabels[conversation.status] || conversation.status;
  const root = document.querySelector('#conversation-messages');
  root.textContent = 'Carregando histÃ³rico...';
  try {
    const messages = await api(
      'whatsapp/conversations/' +
        encodeURIComponent(conversation.id) +
        '/messages',
    );
    if (selectedConversationId !== conversation.id) return;
    renderConversationMessages(messages);
  } catch (error) {
    root.textContent =
      error instanceof Error ? error.message : 'Falha ao carregar histÃ³rico.';
  }
}

function renderInbox(conversations) {
  inboxBody.replaceChildren();
  if (!conversations.length) {
    const row = document.createElement('tr');
    const cell = document.createElement('td');
    cell.colSpan = 5;
    cell.textContent = 'Nenhuma conversa encontrada.';
    row.append(cell);
    inboxBody.append(row);
    return;
  }
  for (const conversation of conversations) {
    const row = document.createElement('tr');
    if (conversation.id === selectedConversationId)
      row.className = 'selected-row';
    const contact = document.createElement('td');
    const phone = document.createElement('strong');
    phone.textContent = safeText(conversation.customer?.phoneE164);
    const preview = document.createElement('small');
    const lastMessage = conversation.messages?.[0];
    preview.textContent = lastMessage
      ? safeText(lastMessage.body).slice(0, 90)
      : 'Sem mensagens';
    contact.append(phone, preview);
    const status = document.createElement('td');
    status.textContent =
      conversationStatusLabels[conversation.status] || conversation.status;
    const lastAt = document.createElement('td');
    lastAt.textContent = formatDate(conversation.lastMessageAt);
    const assigned = document.createElement('td');
    assigned.textContent = conversation.humanAssignedTo || 'NÃ£o atribuÃ­da';
    const action = document.createElement('td');
    const selectButton = document.createElement('button');
    selectButton.type = 'button';
    selectButton.className = 'button button-quiet';
    selectButton.textContent = 'Abrir';
    selectButton.addEventListener('click', () =>
      openConversation(conversation),
    );
    action.append(selectButton);
    if (conversation.status !== 'CLOSED') {
      const control = document.createElement('button');
      control.type = 'button';
      control.className = 'button button-quiet inbox-action';
      const takingOver = conversation.status !== 'HUMAN_ACTIVE';
      control.textContent = takingOver ? 'Assumir' : 'Retomar IA';
      control.addEventListener('click', async () => {
        if (
          !takingOver &&
          !window.confirm(
            'Retomar a automaÃ§Ã£o? A IA voltarÃ¡ a responder novas mensagens.',
          )
        )
          return;
        control.disabled = true;
        inboxFeedback.textContent = '';
        try {
          await api(
            'whatsapp/conversations/' +
              encodeURIComponent(conversation.id) +
              (takingOver ? '/takeover' : '/resume'),
            { method: 'POST' },
          );
          inboxFeedback.textContent = takingOver
            ? 'Conversa assumida. A IA foi pausada.'
            : 'AutomaÃ§Ã£o retomada.';
          await loadInbox();
          if (selectedConversationId === conversation.id)
            await openConversation({
              ...conversation,
              status: takingOver ? 'HUMAN_ACTIVE' : 'BOT_ACTIVE',
            });
        } catch (error) {
          inboxFeedback.textContent =
            error instanceof Error
              ? error.message
              : 'Falha ao alterar atendimento.';
        } finally {
          control.disabled = false;
        }
      });
      action.append(control);
    }
    row.append(contact, status, lastAt, assigned, action);
    inboxBody.append(row);
  }
}

async function loadInbox() {
  inboxFeedback.textContent = '';
  const params = new URLSearchParams();
  if (inboxStatusFilter.value) params.set('status', inboxStatusFilter.value);
  if (inboxSearch.value.trim()) params.set('q', inboxSearch.value.trim());
  const suffix = params.toString() ? '?' + params.toString() : '';
  const conversations = await api('whatsapp/conversations' + suffix);
  renderInbox(conversations);
}

function renderProviders(providers) {
  const root = document.querySelector('#providers');
  root.replaceChildren();
  const entries = [
    ...(providers.primary ? [providers.primary] : []),
    ...(Array.isArray(providers.fallbacks) ? providers.fallbacks : []),
  ];

  if (!entries.length) {
    root.textContent = 'Nenhum provedor configurado.';
    return;
  }

  for (const provider of entries) {
    const card = document.createElement('article');
    card.className = 'provider';
    const name = document.createElement('strong');
    name.textContent = safeText(provider.provider);
    const model = document.createElement('small');
    model.textContent = safeText(provider.model);
    const credential = document.createElement('small');
    const configured = Boolean(provider.credentialConfigured);
    credential.className = configured ? 'ready' : 'disabled';
    credential.textContent = configured
      ? 'Credencial configurada'
      : 'Sem credencial';
    const state = document.createElement('small');
    state.textContent = provider.enabled ? 'Ativo' : 'Desabilitado';
    const circuit = document.createElement('small');
    const circuitState = provider.circuit?.state || 'CLOSED';
    circuit.textContent =
      'Circuito: ' +
      circuitState +
      (provider.circuit?.failures
        ? ' Â· falhas consecutivas: ' + provider.circuit.failures
        : '') +
      (provider.circuit?.lastLatencyMs !== null &&
      provider.circuit?.lastLatencyMs !== undefined
        ? ' Â· Ãºltima latÃªncia: ' + provider.circuit.lastLatencyMs + ' ms'
        : '');
    circuit.className = circuitState === 'OPEN' ? 'disabled' : 'muted';
    card.append(name, model, credential, state, circuit);
    root.append(card);
  }

  const policy = document.createElement('p');
  policy.className = 'muted';
  policy.textContent = providers.fallbackPolicy?.active
    ? 'Fallbacks autorizados e habilitados.'
    : 'Fallbacks desabilitados; nenhuma ativaÃ§Ã£o automÃ¡tica.';
  root.append(policy);
}

function renderQualification(data) {
  const root = document.querySelector('#qualification-metrics');
  root.replaceChildren();
  const labels = {
    DISCOVERY: 'Descoberta',
    PROFILE: 'Perfil',
    SCHEDULING: 'Disponibilidade',
    READY: 'QualificaÃ§Ã£o completa',
  };
  for (const stage of Object.keys(labels)) {
    const entry = (data.stages || []).find(
      (item) => item.qualificationStage === stage,
    );
    root.append(metric(labels[stage], entry?._count?._all || 0));
  }
  root.append(metric('Conversas totais', data.totalConversations || 0));
  root.append(metric('Leads qualificados', data.qualifiedLeads || 0));
}

function renderUsage(usage) {
  const root = document.querySelector('#ai-usage');
  const totals = usage.totals || {};
  const sums = totals._sum || {};
  const cost = Number(sums.estimatedCostUsd || 0);
  root.replaceChildren();

  const summary = document.createElement('p');
  summary.textContent =
    'Chamadas: ' +
    Number(totals._count?._all || 0) +
    ' Â· Tokens de entrada: ' +
    Number(sums.inputTokens || 0) +
    ' Â· Tokens em cache: ' +
    Number(sums.cachedInputTokens || 0) +
    ' Â· Tokens de saÃ­da: ' +
    Number(sums.outputTokens || 0);

  const estimate = document.createElement('p');
  estimate.append('Custo estimado: ');
  const amount = document.createElement('strong');
  amount.textContent = new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'USD',
  }).format(cost);
  estimate.append(amount);
  root.append(summary, estimate);
}

function renderOperationsObservability(data) {
  const root = document.querySelector('#operations-metrics');
  const feedback = document.querySelector('#operations-feedback');
  const http = data.http || {};
  const service = data.service || {};
  const orders = data.orders || {};
  const triage = data.triage || {};
  const deliveries = data.deliveries || {};
  const outbox = deliveries.whatsappOutbox || {};
  const inbound = deliveries.whatsappInbound || {};
  const webhooks = deliveries.stripeWebhooks || {};
  const meta = deliveries.metaEvents || {};
  const ai = data.ai || {};
  const formatPercent = (value) =>
    new Intl.NumberFormat('pt-BR', {
      style: 'percent',
      maximumFractionDigits: 2,
    }).format(Number(value || 0));
  const formatDuration = (value) =>
    Number(value || 0) < 1000
      ? `${Number(value || 0).toFixed(0)} ms`
      : `${(Number(value || 0) / 1000).toFixed(2)} s`;
  root.replaceChildren(
    metric(
      'Uptime',
      `${Math.floor(Number(service.uptimeSeconds || 0) / 3600)} h`,
    ),
    metric('Requisições HTTP · 5 min', http.requests || 0),
    metric('Taxa de erro HTTP', formatPercent(http.errorRate)),
    metric('Latência média', formatDuration(http.averageLatencyMs)),
    metric('Pedidos pagos sem jornada', orders.paidWithoutJourney || 0),
    metric('Triagens paradas +24h', triage.staleOver24h || 0),
    metric(
      'Outbox DEAD/FAILED',
      (outbox.counts?.DEAD || 0) + (outbox.counts?.FAILED || 0),
    ),
    metric('Entrada WhatsApp DEAD', inbound.counts?.DEAD || 0),
    metric('Webhooks Stripe DEAD', webhooks['stripe.DEAD'] || 0),
    metric('Webhooks órfãos · amostra', webhooks.orphanInRecentSample || 0),
    metric(
      'Divergências Stripe · 7 dias',
      deliveries.financialMismatchesLast7Days || 0,
    ),
    metric('Eventos Meta FAILED', meta.FAILED || 0),
    metric('Chamadas IA · 30 dias', ai.requests || 0),
    metric(
      'Custo IA estimado · USD',
      Number(ai.estimatedCostUsd || 0).toFixed(4),
    ),
  );
  feedback.textContent = `Última coleta: ${new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(data.sampledAt))} · Latência máxima ${formatDuration(http.maxLatencyMs)} · ${Number(ai.inputTokens || 0) + Number(ai.outputTokens || 0)} tokens`;

  const alertsRoot = document.querySelector('#operations-alerts');
  const alertCount = document.querySelector('#operations-alert-count');
  const alerts = Array.isArray(data.alerts) ? data.alerts : [];
  alertsRoot.replaceChildren();
  alertCount.textContent = `${alerts.length} exceções ativas`;
  if (!alerts.length) {
    const empty = document.createElement('p');
    empty.className = 'muted';
    empty.textContent = 'Nenhuma exceção operacional ativa.';
    alertsRoot.append(empty);
    return;
  }
  for (const alert of alerts) {
    const item = document.createElement('article');
    item.className =
      'queue-alert ' + (alert.severity === 'critical' ? 'critical' : 'warning');
    const heading = document.createElement('strong');
    heading.textContent = alert.title;
    const description = document.createElement('p');
    description.textContent = `${alert.description} Ocorrências: ${alert.count}.`;
    const metaLine = document.createElement('span');
    metaLine.textContent = `Correlação: ${safeText(alert.correlationId)} · ${new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(alert.lastUpdatedAt))}`;
    item.append(heading, description, metaLine);
    if (alert.acknowledged) {
      const acknowledged = document.createElement('span');
      acknowledged.textContent = 'Reconhecido';
      item.append(acknowledged);
    } else {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'button button-quiet';
      button.textContent = 'Reconhecer';
      button.addEventListener('click', async () => {
        button.disabled = true;
        try {
          await api(
            'operations/alerts/' +
              encodeURIComponent(alert.key) +
              '/acknowledge',
            { method: 'POST' },
          );
          await loadOperationsObservability();
        } catch (error) {
          document.querySelector('#operations-feedback').textContent =
            error instanceof Error
              ? error.message
              : 'Falha ao reconhecer alerta.';
          button.disabled = false;
        }
      });
      item.append(button);
    }
    alertsRoot.append(item);
  }
}

async function loadOperationsObservability() {
  const feedback = document.querySelector('#operations-feedback');
  try {
    const data = await api('operations/observability');
    renderOperationsObservability(data);
  } catch (error) {
    feedback.textContent =
      error instanceof Error
        ? error.message
        : 'Falha ao consultar observabilidade.';
  }
}
function renderQueueSummary(summary) {
  const root = document.querySelector('#queue-metrics');
  root.replaceChildren();
  const labels = {
    PENDING: 'Pendentes',
    PROCESSING: 'Processando',
    DEAD: 'Falhas definitivas',
    COMPLETED: 'ConcluÃ­dos',
  };
  for (const [status, label] of Object.entries(labels))
    root.append(metric(label, summary.counts?.[status] || 0));
}

function renderQueueJobs(jobs) {
  queueBody.replaceChildren();
  if (!jobs.length) {
    const row = document.createElement('tr');
    const cell = document.createElement('td');
    cell.colSpan = 5;
    cell.textContent = 'Nenhum job encontrado.';
    row.append(cell);
    queueBody.append(row);
    return;
  }
  for (const job of jobs) {
    const row = document.createElement('tr');
    const status = document.createElement('td');
    status.textContent = job.status;
    const received = document.createElement('td');
    received.textContent = new Intl.DateTimeFormat('pt-BR', {
      dateStyle: 'short',
      timeStyle: 'short',
    }).format(new Date(job.message?.occurredAt || job.createdAt));
    const attempts = document.createElement('td');
    attempts.textContent = String(job.attempts);
    const error = document.createElement('td');
    error.textContent = safeText(job.lastError);
    error.className = 'queue-error';
    const action = document.createElement('td');
    if (job.status === 'DEAD') {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'button button-quiet';
      button.textContent = 'Reprocessar';
      button.addEventListener('click', async () => {
        if (
          !window.confirm(
            'Reprocessar este job? A IA poderÃ¡ gerar uma nova resposta.',
          )
        )
          return;
        button.disabled = true;
        queueFeedback.textContent = '';
        try {
          await api(
            'whatsapp/queue/jobs/' + encodeURIComponent(job.id) + '/replay',
            { method: 'PATCH' },
          );
          queueFeedback.textContent =
            'Job reenfileirado e aÃ§Ã£o registrada na auditoria.';
          await loadQueue();
        } catch (error) {
          queueFeedback.textContent =
            error instanceof Error
              ? error.message
              : 'Falha ao reprocessar job.';
        } finally {
          button.disabled = false;
        }
      });
      action.append(button);
    } else action.textContent = 'â€”';
    row.append(status, received, attempts, error, action);
    queueBody.append(row);
  }
}

function renderQueueAlerts(alerts) {
  const root = document.querySelector('#queue-alerts');
  const count = document.querySelector('#queue-alert-count');
  root.replaceChildren();
  count.textContent =
    alerts.length === 1 ? '1 alerta ativo' : `${alerts.length} alertas ativos`;
  if (!alerts.length) {
    const empty = document.createElement('p');
    empty.className = 'muted';
    empty.textContent =
      'Nenhum alerta ativo. A fila estÃ¡ dentro dos limites monitorados.';
    root.append(empty);
    return;
  }
  for (const alert of alerts) {
    const item = document.createElement('article');
    item.className =
      'queue-alert ' +
      (alert.metadata?.severity === 'CRITICAL' ? 'critical' : 'warning');
    const heading = document.createElement('strong');
    heading.textContent = alert.metadata?.title || alert.key;
    const description = document.createElement('p');
    description.textContent =
      alert.metadata?.description || 'Verifique a operaÃ§Ã£o da fila.';
    const meta = document.createElement('span');
    meta.textContent = `${alert.metadata?.severity === 'CRITICAL' ? 'CrÃ­tico' : 'AtenÃ§Ã£o'} Â· ${new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(alert.createdAt))}`;
    item.append(heading, description, meta);
    if (alert.acknowledged) {
      const acknowledged = document.createElement('span');
      acknowledged.className = 'muted';
      acknowledged.textContent = 'Reconhecido';
      item.append(acknowledged);
    } else {
      const acknowledge = document.createElement('button');
      acknowledge.type = 'button';
      acknowledge.textContent = 'Reconhecer alerta';
      acknowledge.addEventListener('click', async () => {
        acknowledge.disabled = true;
        try {
          await api(
            'whatsapp/queue/alerts/' +
              encodeURIComponent(alert.key) +
              '/acknowledge',
            { method: 'POST' },
          );
          await loadQueue();
        } catch (error) {
          queueFeedback.textContent = error.message;
          acknowledge.disabled = false;
        }
      });
      item.append(acknowledge);
    }
    root.append(item);
  }
}

async function loadQueue() {
  queueFeedback.textContent = '';
  const filter = queueStatusFilter.value;
  const [summary, jobs, alerts] = await Promise.all([
    api('whatsapp/queue/summary'),
    api(
      'whatsapp/queue/jobs' +
        (filter ? '?status=' + encodeURIComponent(filter) : ''),
    ),
    api('whatsapp/queue/alerts'),
  ]);
  renderQueueSummary(summary);
  renderQueueJobs(jobs);
  renderQueueAlerts(alerts);
}

document
  .querySelector('#human-reply-form')
  .addEventListener('submit', async (event) => {
    event.preventDefault();
    if (
      !selectedConversationId ||
      selectedConversationStatus !== 'HUMAN_ACTIVE'
    ) {
      inboxFeedback.textContent =
        'Assuma a conversa antes de enviar uma resposta.';
      return;
    }
    const field = document.querySelector('#human-reply-message');
    const button = document.querySelector('#human-reply-send');
    const message = field.value.trim();
    if (!message) return;
    button.disabled = true;
    inboxFeedback.textContent = '';
    try {
      const conversationId = selectedConversationId;
      await api(
        'whatsapp/conversations/' +
          encodeURIComponent(conversationId) +
          '/replies',
        {
          method: 'POST',
          body: JSON.stringify({
            message,
            idempotencyKey: crypto.randomUUID(),
          }),
        },
      );
      field.value = '';
      inboxFeedback.textContent =
        'Resposta adicionada Ã  fila de envio. O worker farÃ¡ o processamento.';
      await loadInbox();
      const latest = await api(
        'whatsapp/conversations/' +
          encodeURIComponent(conversationId) +
          '/messages',
      );
      if (selectedConversationId === conversationId)
        renderConversationMessages(latest);
    } catch (error) {
      inboxFeedback.textContent =
        error instanceof Error
          ? error.message
          : 'Falha ao enfileirar resposta.';
    } finally {
      button.disabled = selectedConversationStatus !== 'HUMAN_ACTIVE';
    }
  });

function showError(error) {
  feedback.style.color = 'var(--danger)';
  feedback.textContent =
    error instanceof Error ? error.message : 'Falha ao carregar o CRM.';
}

let eventCursor = null;
function renderEvents(events, append = false) {
  const root = document.querySelector('#event-log');
  if (!append) root.replaceChildren();
  if (!events.length && !append) {
    const empty = document.createElement('p');
    empty.className = 'muted';
    empty.textContent = 'Nenhum evento registrado.';
    root.append(empty);
    return;
  }
  for (const event of events) {
    const item = document.createElement('article');
    item.className = 'event-log-item';
    const heading = document.createElement('strong');
    heading.textContent = safeText(event.action);
    const detail = document.createElement('span');
    detail.textContent = [
      event.entityType,
      event.entityId,
      event.actorType,
      event.actorId,
    ]
      .map(safeText)
      .join(' ? ');
    const date = document.createElement('time');
    date.dateTime = event.createdAt;
    date.textContent = formatDate(event.createdAt);
    item.append(heading, detail, date);
    root.append(item);
  }
}
async function loadEvents(append = false) {
  const feedback = document.querySelector('#events-feedback');
  const more = document.querySelector('#events-more');
  feedback.textContent = '';
  if (!append) eventCursor = null;
  const query = new URLSearchParams({ limit: '50' });
  if (append && eventCursor) query.set('cursor', eventCursor);
  try {
    const result = await api('events?' + query.toString());
    renderEvents(result.items || [], append);
    eventCursor = result.nextCursor || null;
    more.hidden = !result.hasMore;
  } catch (error) {
    feedback.textContent =
      error instanceof Error ? error.message : 'Falha ao carregar eventos.';
  }
}

function populateFollowUpLeadOptions(leads) {
  followUpLeadSelect.replaceChildren();
  const placeholder = document.createElement('option');
  placeholder.value = '';
  placeholder.textContent = 'Selecione um lead com canal escolhido';
  followUpLeadSelect.append(placeholder);

  for (const lead of leads) {
    if (!lead.contactChannel || ['CONVERTED', 'LOST'].includes(lead.status))
      continue;
    const option = document.createElement('option');
    option.value = lead.id;
    option.textContent = safeText(lead.name) + ' Â· ' + lead.contactChannel;
    followUpLeadSelect.append(option);
  }
}

function renderFollowUps(items) {
  followUpsBody.replaceChildren();
  if (!items.length) {
    const row = document.createElement('tr');
    const cell = document.createElement('td');
    cell.colSpan = 5;
    cell.textContent = 'Nenhum follow-up pendente.';
    row.append(cell);
    followUpsBody.append(row);
    return;
  }

  for (const item of items) {
    const row = document.createElement('tr');
    const lead = document.createElement('td');
    lead.textContent = safeText(item.lead?.name);
    const channel = document.createElement('td');
    channel.textContent = item.channel;
    const scheduled = document.createElement('td');
    scheduled.textContent = formatDate(item.scheduledAt);
    const note = document.createElement('td');
    note.textContent = safeText(item.note);
    const actions = document.createElement('td');
    const rescheduleInput = document.createElement('input');
    rescheduleInput.type = 'datetime-local';
    rescheduleInput.setAttribute('aria-label', 'Nova data do follow-up');
    const currentDate = new Date(item.scheduledAt);
    const localDate = new Date(
      currentDate.getTime() - currentDate.getTimezoneOffset() * 60_000,
    );
    rescheduleInput.value = localDate.toISOString().slice(0, 16);
    const rescheduleButton = document.createElement('button');
    rescheduleButton.type = 'button';
    rescheduleButton.className = 'button button-quiet';
    rescheduleButton.textContent = 'Reagendar';
    rescheduleButton.addEventListener('click', async () => {
      if (!rescheduleInput.value) return;
      rescheduleButton.disabled = true;
      followUpFeedback.textContent = '';
      try {
        await api('crm/follow-ups/' + encodeURIComponent(item.id), {
          method: 'PATCH',
          body: JSON.stringify({
            status: 'PENDING',
            scheduledAt: new Date(rescheduleInput.value).toISOString(),
          }),
        });
        followUpFeedback.textContent = 'Follow-up reagendado e auditado.';
        await loadFollowUps();
      } catch (error) {
        followUpFeedback.textContent =
          error instanceof Error
            ? error.message
            : 'Falha ao reagendar follow-up.';
      } finally {
        rescheduleButton.disabled = false;
      }
    });
    actions.append(rescheduleInput, rescheduleButton);

    for (const [status, label] of [
      ['COMPLETED', 'Concluir'],
      ['CANCELED', 'Cancelar'],
    ]) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'button button-quiet';
      button.textContent = label;
      button.addEventListener('click', async () => {
        button.disabled = true;
        followUpFeedback.textContent = '';
        try {
          await api('crm/follow-ups/' + encodeURIComponent(item.id), {
            method: 'PATCH',
            body: JSON.stringify({ status }),
          });
          followUpFeedback.textContent =
            status === 'COMPLETED'
              ? 'Follow-up concluÃ­do e auditado.'
              : 'Follow-up cancelado e auditado.';
          await loadFollowUps();
        } catch (error) {
          followUpFeedback.textContent =
            error instanceof Error
              ? error.message
              : 'Falha ao atualizar follow-up.';
        } finally {
          button.disabled = false;
        }
      });
      actions.append(button);
    }

    row.append(lead, channel, scheduled, note, actions);
    followUpsBody.append(row);
  }
}

async function loadFollowUps() {
  followUpFeedback.textContent = '';
  const items = await api('crm/follow-ups');
  renderFollowUps(items);
}

followUpForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const leadId = followUpLeadSelect.value;
  const scheduledValue = document.querySelector('#follow-up-date').value;
  const note = document.querySelector('#follow-up-note').value.trim();
  if (!leadId || !scheduledValue) return;
  const submit = followUpForm.querySelector('button[type="submit"]');
  submit.disabled = true;
  followUpFeedback.textContent = '';
  try {
    await api('crm/leads/' + encodeURIComponent(leadId) + '/follow-ups', {
      method: 'POST',
      body: JSON.stringify({
        scheduledAt: new Date(scheduledValue).toISOString(),
        note: note || undefined,
      }),
    });
    followUpForm.reset();
    followUpFeedback.textContent = 'Follow-up agendado e auditado.';
    await loadFollowUps();
  } catch (error) {
    followUpFeedback.textContent =
      error instanceof Error ? error.message : 'Falha ao agendar follow-up.';
  } finally {
    submit.disabled = false;
  }
});

document
  .querySelector('#follow-ups-refresh')
  .addEventListener('click', () => loadFollowUps());

async function loadDashboard() {
  feedback.textContent = '';
  const params = new URLSearchParams();
  if (statusFilter.value) params.set('status', statusFilter.value);
  if (queueFilter?.value) params.set('queue', queueFilter.value);
  const query = params.toString() ? '?' + params.toString() : '';
  const [summary, leads] = await Promise.all([
    api('crm/summary'),
    api('crm/leads' + query),
  ]);

  renderMetrics(summary);
  renderLeads(leads);
  populateFollowUpLeadOptions(leads);
  try {
    await loadFollowUps();
  } catch (error) {
    followUpFeedback.textContent =
      error instanceof Error ? error.message : 'Falha ao carregar follow-ups.';
  }
  await loadEvents(false);
  await loadOperationsObservability();
  try {
    await loadInbox();
  } catch (error) {
    inboxFeedback.textContent =
      error instanceof Error ? error.message : 'Falha ao consultar inbox.';
  }
  try {
    await loadQueue();
  } catch (error) {
    queueFeedback.textContent =
      error instanceof Error ? error.message : 'Falha ao consultar fila.';
  }

  const aiFeedback = document.querySelector('#ai-feedback');
  try {
    const [providers, usage, qualification] = await Promise.all([
      api('ai/providers'),
      api('ai/usage?days=30'),
      api('ai/qualification'),
    ]);
    renderProviders(providers);
    renderUsage(usage);
    renderQualification(qualification);
    aiFeedback.textContent = '';
  } catch (error) {
    document.querySelector('#providers').textContent =
      'InformaÃ§Ãµes dos provedores indisponÃ­veis.';
    document.querySelector('#ai-usage').textContent =
      'O CRM continua disponÃ­vel. Verifique a configuraÃ§Ã£o do banco e as migrations de consumo de IA.';
    aiFeedback.textContent =
      error instanceof Error
        ? error.message
        : 'Falha ao consultar consumo de IA.';
  }
}

document
  .querySelector('#events-refresh')
  .addEventListener('click', () => loadEvents(false));
document
  .querySelector('#events-more')
  .addEventListener('click', () => loadEvents(true));

document
  .querySelector('#operations-refresh')
  .addEventListener('click', () => loadOperationsObservability());
document.querySelector('#refresh').addEventListener('click', () => {
  loadDashboard().catch(showError);
  loadStudentRetention().catch(() => {});
});

statusFilter.addEventListener('change', () => {
  loadDashboard().catch(showError);
});
queueFilter?.addEventListener('change', () => {
  loadDashboard().catch(showError);
});

queueStatusFilter.addEventListener('change', () => {
  loadQueue().catch((error) => {
    queueFeedback.textContent =
      error instanceof Error ? error.message : 'Falha ao consultar fila.';
  });
});
document.querySelector('#inbox-refresh').addEventListener('click', () => {
  loadInbox().catch((error) => {
    inboxFeedback.textContent =
      error instanceof Error ? error.message : 'Falha ao atualizar inbox.';
  });
});
inboxStatusFilter.addEventListener('change', () =>
  loadInbox().catch((error) => {
    inboxFeedback.textContent =
      error instanceof Error ? error.message : 'Falha ao filtrar inbox.';
  }),
);
inboxSearch.addEventListener('keydown', (event) => {
  if (event.key === 'Enter')
    loadInbox().catch((error) => {
      inboxFeedback.textContent =
        error instanceof Error ? error.message : 'Falha ao buscar conversa.';
    });
});
document.querySelector('#queue-refresh').addEventListener('click', () => {
  loadQueue().catch((error) => {
    queueFeedback.textContent =
      error instanceof Error ? error.message : 'Falha ao consultar fila.';
  });
});

void loadDashboard().catch(showError);

// ============================================================================
// EVOLUÇÃO ENTERPRISE: INFRAESTRUTURA, INTEGRAÇÕES, GOVERNANÇA IA, OUTBOX E LGPD
// ============================================================================

function getActiveTenantId() {
  const input = document.querySelector('#tenant-selector');
  const raw = input ? input.value.trim().toLowerCase() : 'default';
  return /^[a-z0-9][a-z0-9_-]{1,62}$/.test(raw) ? raw : 'default';
}

const lifecycleLabels = {
  NOT_CONFIGURED: 'Não Configurado',
  PENDING_CREDENTIAL: 'Pendente de Credencial',
  CONFIGURED: 'Configurado (Não Testado)',
  TESTED: 'Testado',
  CONNECTED: 'Conectado',
  HOMOLOGATED: 'Homologado',
  ACTIVE_IN_PRODUCTION: 'Ativo em Produção',
};

function renderGatePills(maturity) {
  const container = document.createElement('div');
  container.className = 'gate-pills';
  const gates = [
    ['Configurado', Boolean(maturity?.configured)],
    ['Testado', Boolean(maturity?.tested)],
    ['Conectado', Boolean(maturity?.connected)],
    ['Homologado', Boolean(maturity?.homologated)],
    ['Produção', Boolean(maturity?.activeInProduction)],
  ];
  for (const [label, isActive] of gates) {
    const pill = document.createElement('span');
    pill.className = 'gate-pill' + (isActive ? ' active' : '');
    pill.textContent = (isActive ? '✓ ' : '○ ') + label;
    container.append(pill);
  }
  return container;
}

function populateAiFormFromIntegration(item) {
  const setVal = (id, val) => {
    const el = document.querySelector(id);
    if (el) el.value = val ?? '';
  };
  setVal('#ai-prov-key', item.providerKey);
  setVal('#ai-prov-name', item.displayName);
  setVal('#ai-prov-adapter', item.adapterType);
  setVal('#ai-prov-apikey', '');
  setVal('#ai-prov-baseurl', item.config?.baseUrl || '');
  setVal('#ai-prov-model', item.config?.defaultModel || '');
  setVal(
    '#ai-prov-models',
    Array.isArray(item.config?.availableModels)
      ? item.config.availableModels.join(', ')
      : '',
  );
  setVal('#ai-prov-priority', item.priority ?? 1);
  setVal('#ai-prov-timeout', item.operationalParams?.timeoutMs ?? 8000);
  setVal(
    '#ai-prov-rpm',
    item.operationalParams?.rateLimitRequestsPerMinute ?? 60,
  );
  setVal('#ai-prov-tpm', item.operationalParams?.tokenLimitPerMinute ?? 120000);
  setVal(
    '#ai-prov-cost-in',
    item.operationalParams?.estimatedInputCostUsdPerMillion ?? 0,
  );
  setVal(
    '#ai-prov-cost-out',
    item.operationalParams?.estimatedOutputCostUsdPerMillion ?? 0,
  );
  const enabledEl = document.querySelector('#ai-prov-enabled');
  if (enabledEl) enabledEl.checked = Boolean(item.isEnabled);
  const fallbackEl = document.querySelector('#ai-prov-fallback');
  if (fallbackEl)
    fallbackEl.checked = Boolean(item.operationalParams?.fallbackEnabled);
  const dsEl = document.querySelector('#ai-prov-datasharing');
  if (dsEl) dsEl.checked = Boolean(item.operationalParams?.dataSharingApproved);
}

function renderAiProviderCards(integrations) {
  const root = document.querySelector('#ai-providers-cards');
  if (!root) return;
  root.replaceChildren();
  const aiItems = integrations.filter((i) => i.category === 'AI');

  for (const item of aiItems) {
    const card = document.createElement('article');
    card.className = 'provider-card' + (item.isPrimary ? ' primary' : '');

    const title = document.createElement('strong');
    title.textContent =
      item.displayName + (item.isPrimary ? ' ★ PRINCIPAL' : '');

    const meta = document.createElement('small');
    meta.className = 'muted';
    meta.textContent = `ID: ${item.providerKey} · Protocolo: ${item.adapterType} · Prioridade: ${item.priority}`;

    const modelLine = document.createElement('small');
    modelLine.textContent = `Modelo: ${safeText(String(item.config?.defaultModel || ''))}`;

    const maskVal = item.secretMasks?.apiKey;
    const maskLine = document.createElement('small');
    maskLine.textContent = maskVal
      ? `API Key: ${maskVal}`
      : 'API Key: Pendente de credencial';
    maskLine.style.color = maskVal ? '#8fd6a2' : '#e4c178';

    const statusLine = document.createElement('small');
    statusLine.textContent = `Estágio: ${lifecycleLabels[item.lifecycleStatus] || item.lifecycleStatus}`;

    const actions = document.createElement('div');
    actions.className = 'provider-card-actions';

    const testBtn = document.createElement('button');
    testBtn.type = 'button';
    testBtn.className = 'button button-quiet';
    testBtn.textContent = 'Testar conexão';
    testBtn.addEventListener('click', () =>
      runIntegrationTest('AI', item.providerKey),
    );

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'button button-quiet';
    editBtn.textContent = 'Editar';
    editBtn.addEventListener('click', () => {
      populateAiFormFromIntegration(item);
      document
        .querySelector('#ai-provider-form')
        ?.scrollIntoView({ behavior: 'smooth' });
    });

    actions.append(testBtn, editBtn);

    if (!item.isPrimary) {
      const primaryBtn = document.createElement('button');
      primaryBtn.type = 'button';
      primaryBtn.className = 'button button-quiet';
      primaryBtn.textContent = 'Definir principal';
      primaryBtn.addEventListener('click', async () => {
        try {
          await api(
            'integrations/ai/' +
              encodeURIComponent(item.providerKey) +
              '/set-primary',
            {
              method: 'POST',
              body: JSON.stringify({ tenantId: getActiveTenantId() }),
            },
          );
          await loadInfrastructureAndIntegrations();
        } catch (error) {
          showHubFeedback(
            error instanceof Error
              ? error.message
              : 'Falha ao definir provedor principal.',
            true,
          );
        }
      });
      actions.append(primaryBtn);
    }

    const removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.className = 'button button-quiet';
    removeBtn.textContent = item.isBuiltIn ? 'Limpar Chave' : 'Remover';
    removeBtn.addEventListener('click', async () => {
      if (
        !window.confirm(
          `Confirmar remoção/limpeza do provedor ${item.displayName}?`,
        )
      )
        return;
      try {
        await api(
          `integrations/AI/${encodeURIComponent(item.providerKey)}?tenantId=${encodeURIComponent(getActiveTenantId())}`,
          { method: 'DELETE' },
        );
        showHubFeedback(
          `Provedor ${item.providerKey} removido/resetado com sucesso.`,
          false,
        );
        await loadInfrastructureAndIntegrations();
      } catch (error) {
        showHubFeedback(
          error instanceof Error ? error.message : 'Falha ao remover provedor.',
          true,
        );
      }
    });
    actions.append(removeBtn);

    card.append(
      title,
      meta,
      modelLine,
      maskLine,
      statusLine,
      renderGatePills(item.maturity),
      actions,
    );
    root.append(card);
  }
}

function showHubFeedback(message, isError = false) {
  const el = document.querySelector('#credentials-hub-feedback');
  if (!el) return;
  el.style.color = isError ? 'var(--danger)' : 'var(--gold)';
  el.textContent = message;
}

async function runIntegrationTest(category, providerKey, testScope = 'all') {
  try {
    showHubFeedback(
      `Executando teste seguro em ${category}/${providerKey}...`,
      false,
    );
    const response = await api(
      `integrations/${encodeURIComponent(category)}/${encodeURIComponent(providerKey)}/test`,
      {
        method: 'POST',
        body: JSON.stringify({
          tenantId: getActiveTenantId(),
          testScope,
          dryRunOnly: true,
        }),
      },
    );
    const res = response.result || {};
    showHubFeedback(
      `[${category}/${providerKey}] ${res.status}: ${res.message} (${res.latencyMs ?? 0} ms)`,
      !res.passed,
    );
    await loadInfrastructureAndIntegrations();
    return res;
  } catch (error) {
    showHubFeedback(
      error instanceof Error ? error.message : 'Falha no teste de conexão.',
      true,
    );
    return null;
  }
}

function renderInfrastructureTable(summary) {
  const badge = document.querySelector('#vault-status-badge');
  if (badge) {
    badge.className =
      'status-badge ' + (summary.masterKeyConfigured ? 'ok' : 'warn');
    badge.textContent = summary.masterKeyConfigured
      ? `Cofre AES-256-GCM Ativo (${summary.activeKeyVersion})`
      : 'Chave Mestra Ausente (CREDENTIALS_MASTER_KEY pendente)';
  }

  const metricsRoot = document.querySelector('#infra-maturity-metrics');
  if (metricsRoot && summary.maturitySummary) {
    const m = summary.maturitySummary;
    metricsRoot.replaceChildren(
      metric('Total de Integrações', m.total || 0),
      metric('Configuradas', m.configured || 0),
      metric('Testadas', m.tested || 0),
      metric('Conectadas', m.connected || 0),
      metric('Homologadas', m.homologated || 0),
      metric('Ativas em Produção', m.activeInProduction || 0),
      metric('Aguardando Credencial', m.pendingCredentials || 0),
    );
  }

  const tbody = document.querySelector('#infra-integrations-body');
  if (!tbody) return;
  tbody.replaceChildren();

  const items = Array.isArray(summary.integrations) ? summary.integrations : [];
  if (!items.length) {
    const row = document.createElement('tr');
    const cell = document.createElement('td');
    cell.colSpan = 8;
    cell.textContent = 'Nenhuma integração registrada.';
    row.append(cell);
    tbody.append(row);
    return;
  }

  for (const item of items) {
    const row = document.createElement('tr');

    const nameCell = document.createElement('td');
    const strong = document.createElement('strong');
    strong.textContent = item.displayName;
    const sub = document.createElement('small');
    sub.textContent = `${item.providerKey} (${item.adapterType})`;
    nameCell.append(strong, sub);

    const catCell = document.createElement('td');
    catCell.textContent = item.category;

    const stageCell = document.createElement('td');
    const stageBadge = document.createElement('span');
    const isOk =
      item.lifecycleStatus === 'CONNECTED' ||
      item.lifecycleStatus === 'TESTED' ||
      item.lifecycleStatus === 'HOMOLOGATED' ||
      item.lifecycleStatus === 'ACTIVE_IN_PRODUCTION';
    const isWarn = item.lifecycleStatus === 'CONFIGURED';
    stageBadge.className =
      'status-badge ' + (isOk ? 'ok' : isWarn ? 'warn' : 'err');
    stageBadge.textContent =
      lifecycleLabels[item.lifecycleStatus] || item.lifecycleStatus;
    stageCell.append(stageBadge);

    const gatesCell = document.createElement('td');
    gatesCell.append(renderGatePills(item.maturity));

    const masksCell = document.createElement('td');
    const maskEntries = Object.entries(item.secretMasks || {});
    if (maskEntries.length > 0) {
      for (const [field, mask] of maskEntries) {
        const line = document.createElement('small');
        line.textContent = `${field}: ${mask}`;
        masksCell.append(line);
      }
    } else {
      const pending = document.createElement('small');
      pending.textContent =
        item.missingSecretFields?.length > 0
          ? `Falta: ${item.missingSecretFields.join(', ')}`
          : 'Nenhuma credencial salva';
      masksCell.append(pending);
    }

    const testCell = document.createElement('td');
    if (item.lastTestedAt) {
      const tStatus = document.createElement('strong');
      tStatus.textContent = `${item.lastTestStatus} (${item.lastTestLatencyMs ?? 0} ms)`;
      const tDate = document.createElement('small');
      tDate.textContent = formatDate(item.lastTestedAt);
      testCell.append(tStatus, tDate);
    } else {
      testCell.textContent = 'Não testado';
    }

    const verCell = document.createElement('td');
    verCell.textContent = `v${item.version}`;

    const actionsCell = document.createElement('td');
    const testBtn = document.createElement('button');
    testBtn.type = 'button';
    testBtn.className = 'button button-quiet';
    testBtn.textContent = 'Testar';
    testBtn.addEventListener('click', () =>
      runIntegrationTest(item.category, item.providerKey),
    );
    actionsCell.append(testBtn);

    if (item.version > 1) {
      const rollbackBtn = document.createElement('button');
      rollbackBtn.type = 'button';
      rollbackBtn.className = 'button button-quiet inbox-action';
      rollbackBtn.textContent = `Rollback v${item.version - 1}`;
      rollbackBtn.addEventListener('click', async () => {
        if (
          !window.confirm(
            `Restaurar ${item.displayName} para a versão v${item.version - 1}?`,
          )
        )
          return;
        try {
          await api(
            `integrations/${encodeURIComponent(item.category)}/${encodeURIComponent(item.providerKey)}/rollback`,
            {
              method: 'POST',
              body: JSON.stringify({
                tenantId: getActiveTenantId(),
                targetVersion: item.version - 1,
              }),
            },
          );
          showHubFeedback(
            `Rollback de ${item.displayName} para v${item.version - 1} concluído.`,
            false,
          );
          await loadInfrastructureAndIntegrations();
        } catch (error) {
          showHubFeedback(
            error instanceof Error ? error.message : 'Falha no rollback.',
            true,
          );
        }
      });
      actionsCell.append(rollbackBtn);
    }

    row.append(
      nameCell,
      catCell,
      stageCell,
      gatesCell,
      masksCell,
      testCell,
      verCell,
      actionsCell,
    );
    tbody.append(row);
  }
}

async function loadInfrastructureAndIntegrations() {
  try {
    const tenantId = getActiveTenantId();
    const summary = await api(
      'integrations/summary?tenantId=' + encodeURIComponent(tenantId),
    );
    renderInfrastructureTable(summary);
    renderAiProviderCards(summary.integrations || []);
  } catch (error) {
    showHubFeedback(
      error instanceof Error
        ? error.message
        : 'Falha ao carregar configurações de integrações.',
      true,
    );
  }
}

async function loadAiGovernance() {
  const root = document.querySelector('#ai-governance-metrics');
  if (!root) return;
  try {
    const gov = await api('ai/governance');
    const ks = gov.killSwitch || {};
    const usage = gov.usage || {};
    const budgets = gov.budgets || {};
    root.replaceChildren(
      metric(
        'Kill Switch Financeiro',
        ks.active ? 'ATIVO (PAUSADO)' : 'NORMAL',
      ),
      metric('Gasto Diário (USD)', Number(usage.dailySpendUsd || 0).toFixed(4)),
      metric(
        'Orçamento Diário Restante',
        `$${Number(usage.dailyBudgetRemainingUsd ?? budgets.dailyBudgetUsd ?? 0).toFixed(2)}`,
      ),
      metric(
        'Orçamento Mensal Restante',
        `$${Number(usage.monthlyBudgetRemainingUsd ?? budgets.monthlyBudgetUsd ?? 0).toFixed(2)}`,
      ),
      metric('Tokens Hoje', usage.totalTokensToday || 0),
    );
  } catch {
    // Non-fatal if endpoint unavailable
  }
}

async function loadAmbiguousOutbox() {
  const tbody = document.querySelector('#ambiguous-outbox-body');
  if (!tbody) return;
  try {
    const items = await api('whatsapp/outbox/ambiguous');
    tbody.replaceChildren();
    if (!Array.isArray(items) || items.length === 0) {
      const row = document.createElement('tr');
      const cell = document.createElement('td');
      cell.colSpan = 5;
      cell.textContent = 'Nenhuma entrega ambígua pendente de reconciliação.';
      row.append(cell);
      tbody.append(row);
      return;
    }
    for (const item of items) {
      const row = document.createElement('tr');
      const idCell = document.createElement('td');
      idCell.textContent = item.id;
      const originCell = document.createElement('td');
      originCell.textContent = item.origin;
      const attemptsCell = document.createElement('td');
      attemptsCell.textContent = String(item.attempts);
      const lockedCell = document.createElement('td');
      lockedCell.textContent = formatDate(item.lockedAt);
      const actionCell = document.createElement('td');

      const retryBtn = document.createElement('button');
      retryBtn.type = 'button';
      retryBtn.className = 'button button-quiet';
      retryBtn.textContent = 'Autorizar Reenvio';
      retryBtn.addEventListener('click', async () => {
        const reason = window.prompt(
          'Confirme que a Meta NÃO recebeu esta mensagem e informe o motivo da reconciliação:',
          'Verificado nos logs que a requisição falhou antes do envio.',
        );
        if (!reason) return;
        await api(`whatsapp/outbox/${encodeURIComponent(item.id)}/reconcile`, {
          method: 'POST',
          body: JSON.stringify({ resolution: 'RETRY', reason }),
        });
        await loadAmbiguousOutbox();
        await loadQueue();
      });

      const cancelBtn = document.createElement('button');
      cancelBtn.type = 'button';
      cancelBtn.className = 'button button-quiet inbox-action';
      cancelBtn.textContent = 'Cancelar Entrega';
      cancelBtn.addEventListener('click', async () => {
        const reason = window.prompt(
          'Informe o motivo do cancelamento definitivo da entrega ambígua:',
          'Cancelado por segurança para evitar duplicidade.',
        );
        if (!reason) return;
        await api(`whatsapp/outbox/${encodeURIComponent(item.id)}/reconcile`, {
          method: 'POST',
          body: JSON.stringify({ resolution: 'CANCEL', reason }),
        });
        await loadAmbiguousOutbox();
        await loadQueue();
      });

      actionCell.append(retryBtn, cancelBtn);
      row.append(idCell, originCell, attemptsCell, lockedCell, actionCell);
      tbody.append(row);
    }
  } catch {
    // Non-fatal
  }
}

async function loadCustomersAndFinancial() {
  const customersBody = document.querySelector('#customers-body');
  if (customersBody) {
    try {
      const customers = await api('customers');
      customersBody.replaceChildren();
      if (!Array.isArray(customers) || customers.length === 0) {
        const row = document.createElement('tr');
        const cell = document.createElement('td');
        cell.colSpan = 6;
        cell.textContent = 'Nenhum cliente cadastrado.';
        row.append(cell);
        customersBody.append(row);
      } else {
        for (const c of customers) {
          const row = document.createElement('tr');
          const nameCell = document.createElement('td');
          const strong = document.createElement('strong');
          strong.textContent = safeText(c.name);
          const sub = document.createElement('small');
          sub.textContent = c.email || c.id;
          nameCell.append(strong, sub);

          const phoneCell = document.createElement('td');
          phoneCell.textContent = safeText(c.phoneE164);

          const optInCell = document.createElement('td');
          optInCell.textContent = c.whatsappOptInAt
            ? formatDate(c.whatsappOptInAt)
            : 'Não';

          const mktCell = document.createElement('td');
          mktCell.textContent = c.whatsappMarketingOptOutAt
            ? 'Opt-out registrado'
            : c.whatsappMarketingConsentAt
              ? 'Opt-in ativo'
              : 'Sem opt-in';

          const metaCell = document.createElement('td');
          metaCell.textContent = c.metaMarketingOptOutAt
            ? 'Opt-out'
            : c.metaMarketingConsentAt
              ? 'Consentido'
              : 'Ausente';

          const countCell = document.createElement('td');
          countCell.textContent = `${c._count?.orders ?? 0} pedido(s) · ${c._count?.protocolAccesses ?? 0} acesso(s)`;

          row.append(
            nameCell,
            phoneCell,
            optInCell,
            mktCell,
            metaCell,
            countCell,
          );
          customersBody.append(row);
        }
      }
    } catch {
      // Ignore
    }
  }

  const finRoot = document.querySelector('#financial-metrics');
  if (finRoot) {
    try {
      const fin = await api('financial/summary');
      finRoot.replaceChildren(
        metric('Pedidos Pagos', fin.paidOrdersCount || 0),
        metric(
          'Receita Confirmada (BRL)',
          `R$ ${fin.paidRevenueTotal || '0.00'}`,
        ),
        metric('Pedidos Pendentes', fin.ordersByStatus?.PENDING || 0),
        metric('Reembolsos', fin.ordersByStatus?.REFUNDED || 0),
        metric('Chargebacks', fin.ordersByStatus?.CHARGEBACK || 0),
      );
    } catch {
      // Ignore
    }
  }
}

async function loadLgpdPolicy() {
  const root = document.querySelector('#lgpd-policy-summary');
  if (!root) return;
  try {
    const policy = await api('lgpd/policy');
    root.replaceChildren();
    const line1 = document.createElement('p');
    line1.textContent = `Versão da Política: ${policy.policyVersion} · Retenção de Webhooks: ${policy.retentionPolicy?.webhookEventsDays} dias · Retenção Fiscal: ${policy.retentionPolicy?.fiscalOrdersYears} anos`;
    const line2 = document.createElement('p');
    line2.textContent = `Proteção de Dados Sensíveis de Saúde (Art. 11 LGPD): Bloqueio externo ativo · Fallback IA Gratuito: ${policy.externalSharingControls?.freeAiFallbackEnabled && policy.externalSharingControls?.freeAiDataSharingApproved ? 'Autorizado' : 'Bloqueado'}`;
    root.append(line1, line2);
  } catch {
    // Ignore
  }
}

// Event Listeners for Enterprise Forms
document
  .querySelector('#infra-refresh')
  ?.addEventListener('click', () => loadInfrastructureAndIntegrations());

document
  .querySelector('#customers-refresh')
  ?.addEventListener('click', () => loadCustomersAndFinancial());

document
  .querySelector('#rotate-credentials-btn')
  ?.addEventListener('click', async () => {
    if (
      !window.confirm(
        'Rotacionar todas as credenciais criptografadas deste tenant para a versão ativa da chave mestra (CREDENTIALS_ACTIVE_KEY_VERSION)?',
      )
    )
      return;
    try {
      const res = await api('integrations/credentials/rotate', {
        method: 'POST',
        body: JSON.stringify({ tenantId: getActiveTenantId() }),
      });
      showHubFeedback(
        `Rotação AES-256-GCM concluída: ${res.integrationsRotated} integrações e ${res.fieldsRotated} segredos re-criptografados para ${res.activeKeyVersion}.`,
        false,
      );
      await loadInfrastructureAndIntegrations();
    } catch (error) {
      showHubFeedback(
        error instanceof Error
          ? error.message
          : 'Falha ao rotacionar chaves criptográficas.',
        true,
      );
    }
  });

document
  .querySelector('#ai-provider-form')
  ?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const providerKey = document
      .querySelector('#ai-prov-key')
      .value.trim()
      .toLowerCase();
    const displayName = document.querySelector('#ai-prov-name').value.trim();
    const adapterType = document.querySelector('#ai-prov-adapter').value;
    const apiKey = document.querySelector('#ai-prov-apikey').value.trim();
    const baseUrl = document.querySelector('#ai-prov-baseurl').value.trim();
    const defaultModel = document.querySelector('#ai-prov-model').value.trim();
    const modelsRaw = document.querySelector('#ai-prov-models').value.trim();
    const availableModels = modelsRaw
      ? modelsRaw
          .split(',')
          .map((m) => m.trim())
          .filter(Boolean)
      : [defaultModel];
    const priority = Number(
      document.querySelector('#ai-prov-priority').value || 1,
    );
    const timeoutMs = Number(
      document.querySelector('#ai-prov-timeout').value || 8000,
    );
    const rateLimitRequestsPerMinute = Number(
      document.querySelector('#ai-prov-rpm').value || 60,
    );
    const tokenLimitPerMinute = Number(
      document.querySelector('#ai-prov-tpm').value || 120000,
    );
    const estimatedInputCostUsdPerMillion = Number(
      document.querySelector('#ai-prov-cost-in').value || 0,
    );
    const estimatedOutputCostUsdPerMillion = Number(
      document.querySelector('#ai-prov-cost-out').value || 0,
    );
    const isEnabled = document.querySelector('#ai-prov-enabled').checked;
    const fallbackEnabled = document.querySelector('#ai-prov-fallback').checked;
    const dataSharingApproved = document.querySelector(
      '#ai-prov-datasharing',
    ).checked;

    try {
      await api('integrations', {
        method: 'POST',
        body: JSON.stringify({
          tenantId: getActiveTenantId(),
          category: 'AI',
          providerKey,
          displayName,
          adapterType,
          config: { baseUrl, defaultModel, availableModels },
          operationalParams: {
            timeoutMs,
            rateLimitRequestsPerMinute,
            tokenLimitPerMinute,
            estimatedInputCostUsdPerMillion,
            estimatedOutputCostUsdPerMillion,
            fallbackEnabled,
            dataSharingApproved,
          },
          ...(apiKey ? { secrets: { apiKey } } : {}),
          isEnabled,
          priority,
        }),
      });
      document.querySelector('#ai-prov-apikey').value = '';
      showHubFeedback(
        `Provedor de IA '${displayName}' salvo e versionado sem redeploy.`,
        false,
      );
      await loadInfrastructureAndIntegrations();
    } catch (error) {
      showHubFeedback(
        error instanceof Error
          ? error.message
          : 'Falha ao salvar provedor de IA.',
        true,
      );
    }
  });

document.querySelector('#ai-prov-test-btn')?.addEventListener('click', () => {
  const key =
    document.querySelector('#ai-prov-key')?.value.trim().toLowerCase() ||
    'openai';
  void runIntegrationTest('AI', key);
});

document
  .querySelector('#meta-config-form')
  ?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const secrets = {};
    const appSecret = document.querySelector('#meta-app-secret').value.trim();
    const accessToken = document
      .querySelector('#meta-access-token')
      .value.trim();
    const verifyToken = document
      .querySelector('#meta-verify-token')
      .value.trim();
    const capiToken = document.querySelector('#meta-capi-token').value.trim();
    if (appSecret) secrets.metaAppSecret = appSecret;
    if (accessToken) secrets.accessToken = accessToken;
    if (verifyToken) secrets.webhookVerifyToken = verifyToken;
    if (capiToken) secrets.conversionsApiAccessToken = capiToken;

    try {
      await api('integrations', {
        method: 'POST',
        body: JSON.stringify({
          tenantId: getActiveTenantId(),
          category: 'META',
          providerKey: 'meta_whatsapp',
          config: {
            metaAppId: document.querySelector('#meta-app-id').value.trim(),
            whatsappBusinessAccountId: document
              .querySelector('#meta-waba-id')
              .value.trim(),
            phoneNumberId: document
              .querySelector('#meta-phone-id')
              .value.trim(),
            metaPixelId: document.querySelector('#meta-pixel-id').value.trim(),
            metaDatasetId: document
              .querySelector('#meta-dataset-id')
              .value.trim(),
            graphApiVersion: document
              .querySelector('#meta-graph-version')
              .value.trim(),
            conversionsApiVersion: document
              .querySelector('#meta-capi-version')
              .value.trim(),
            testEventCode: document
              .querySelector('#meta-test-code')
              .value.trim(),
          },
          ...(Object.keys(secrets).length > 0 ? { secrets } : {}),
        }),
      });
      document.querySelector('#meta-app-secret').value = '';
      document.querySelector('#meta-access-token').value = '';
      document.querySelector('#meta-verify-token').value = '';
      document.querySelector('#meta-capi-token').value = '';
      showHubFeedback(
        'Configuração Meta & WhatsApp salva e auditada com sucesso.',
        false,
      );
      await loadInfrastructureAndIntegrations();
    } catch (error) {
      showHubFeedback(
        error instanceof Error
          ? error.message
          : 'Falha ao salvar configuração Meta.',
        true,
      );
    }
  });

for (const btn of document.querySelectorAll('.meta-test-btn')) {
  btn.addEventListener('click', async () => {
    const scope = btn.getAttribute('data-scope') || 'all';
    const fb = document.querySelector('#meta-test-feedback');
    const res = await runIntegrationTest('META', 'meta_whatsapp', scope);
    if (fb && res) {
      fb.textContent = `[Escopo: ${scope}] ${res.message}`;
    }
  });
}

document
  .querySelector('#stripe-config-form')
  ?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const secrets = {};
    const sk = document.querySelector('#stripe-sk').value.trim();
    const whsec = document.querySelector('#stripe-whsec').value.trim();
    if (sk) secrets.secretKey = sk;
    if (whsec) secrets.webhookSecret = whsec;

    try {
      await api('integrations', {
        method: 'POST',
        body: JSON.stringify({
          tenantId: getActiveTenantId(),
          category: 'STRIPE',
          providerKey: 'stripe',
          config: {
            environment: document.querySelector('#stripe-environment').value,
            publishableKey: document.querySelector('#stripe-pk').value.trim(),
            currency: document.querySelector('#stripe-currency').value.trim(),
            checkoutMode: document.querySelector('#stripe-checkout-mode').value,
            returnUrlSuccess: document
              .querySelector('#stripe-success-url')
              .value.trim(),
            returnUrlCancel: document
              .querySelector('#stripe-cancel-url')
              .value.trim(),
          },
          operationalParams: {
            checkoutEnabled: false,
          },
          confirmEnvironmentSwitch: document.querySelector(
            '#stripe-confirm-env-switch',
          ).checked,
          ...(Object.keys(secrets).length > 0 ? { secrets } : {}),
        }),
      });
      document.querySelector('#stripe-sk').value = '';
      document.querySelector('#stripe-whsec').value = '';
      showHubFeedback(
        'Configuração Stripe salva (Checkout mantido desativado até homologação).',
        false,
      );
      await loadInfrastructureAndIntegrations();
    } catch (error) {
      showHubFeedback(
        error instanceof Error
          ? error.message
          : 'Falha ao salvar configuração Stripe.',
        true,
      );
    }
  });

document
  .querySelector('#stripe-test-btn')
  ?.addEventListener('click', async () => {
    const fb = document.querySelector('#stripe-test-feedback');
    const res = await runIntegrationTest('STRIPE', 'stripe');
    if (fb && res) fb.textContent = res.message;
  });

document
  .querySelector('#n8n-config-form')
  ?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const [category, providerKey] = document
      .querySelector('#ext-integration-select')
      .value.split(':');
    const baseUrl = document.querySelector('#ext-base-url').value.trim();
    const apiKey = document.querySelector('#ext-api-key').value.trim();
    const secondary = document
      .querySelector('#ext-secondary-field')
      .value.trim();

    const config = {};
    if (baseUrl) {
      config.baseUrl = baseUrl;
      config.endpoint = baseUrl;
      config.host = baseUrl;
    }
    if (secondary) {
      if (category === 'N8N') {
        config.webhookUrls = { leadQualification: secondary };
      } else {
        config.measurementId = secondary;
        config.fromEmail = secondary;
        config.bucket = secondary;
        config.projectId = secondary;
      }
    }

    const secrets = {};
    if (apiKey) {
      secrets.apiKey = apiKey;
      secrets.password = apiKey;
      secrets.secretAccessKey = apiKey;
      secrets.privateKey = apiKey;
      secrets.apiSecret = apiKey;
      secrets.authToken = apiKey;
    }

    try {
      await api('integrations', {
        method: 'POST',
        body: JSON.stringify({
          tenantId: getActiveTenantId(),
          category,
          providerKey,
          config,
          ...(Object.keys(secrets).length > 0 ? { secrets } : {}),
        }),
      });
      document.querySelector('#ext-api-key').value = '';
      showHubFeedback(
        `Integração ${category}/${providerKey} salva com segurança.`,
        false,
      );
      await loadInfrastructureAndIntegrations();
    } catch (error) {
      showHubFeedback(
        error instanceof Error ? error.message : 'Falha ao salvar integração.',
        true,
      );
    }
  });

document.querySelector('#ext-test-btn')?.addEventListener('click', async () => {
  const [category, providerKey] = document
    .querySelector('#ext-integration-select')
    .value.split(':');
  const fb = document.querySelector('#ext-test-feedback');
  const res = await runIntegrationTest(category, providerKey);
  if (fb && res) fb.textContent = res.message;
});

document
  .querySelector('#ai-killswitch-toggle')
  ?.addEventListener('click', async () => {
    try {
      const gov = await api('ai/governance');
      const currentlyActive = Boolean(gov?.killSwitch?.active);
      const nextState = !currentlyActive;
      if (
        nextState &&
        !window.confirm(
          'Ativar o Kill Switch Financeiro? Todas as chamadas de IA serão pausadas imediatamente.',
        )
      )
        return;
      await api('ai/governance/kill-switch', {
        method: 'POST',
        body: JSON.stringify({
          active: nextState,
          reason: nextState
            ? 'Acionado manualmente pelo painel administrativo'
            : 'Desativado pelo administrador',
        }),
      });
      await loadAiGovernance();
      const providers = await api('ai/providers');
      renderProviders(providers);
    } catch (error) {
      const fb = document.querySelector('#ai-feedback');
      if (fb)
        fb.textContent =
          error instanceof Error
            ? error.message
            : 'Falha ao alternar Kill Switch.';
    }
  });

document
  .querySelector('#lgpd-retention-dryrun-btn')
  ?.addEventListener('click', async () => {
    const fb = document.querySelector('#lgpd-feedback');
    try {
      const res = await api('lgpd/retention/run', {
        method: 'POST',
        body: JSON.stringify({ dryRun: true }),
      });
      if (fb) {
        fb.textContent = `Simulação de retenção (Dry-Run): ${res.expiredRateLimitBuckets} buckets de rate-limit e ${res.expiredProcessedWebhooks} webhooks expirados elegíveis para expurgo.`;
      }
    } catch (error) {
      if (fb)
        fb.textContent =
          error instanceof Error ? error.message : 'Falha na simulação LGPD.';
    }
  });

document
  .querySelector('#lgpd-export-btn')
  ?.addEventListener('click', async () => {
    const fb = document.querySelector('#lgpd-feedback');
    const customerId = document.querySelector('#lgpd-customer-id').value.trim();
    const leadId = document.querySelector('#lgpd-lead-id').value.trim();
    const phoneE164 = document.querySelector('#lgpd-phone').value.trim();
    try {
      const res = await api('lgpd/export', {
        method: 'POST',
        body: JSON.stringify({
          ...(customerId ? { customerId } : {}),
          ...(leadId ? { leadId } : {}),
          ...(phoneE164 ? { phoneE164 } : {}),
        }),
      });
      if (fb) {
        fb.textContent = `Pacote de portabilidade LGPD exportado e auditado (Hash: ${res.subjectReferenceHash}).`;
      }
    } catch (error) {
      if (fb)
        fb.textContent =
          error instanceof Error ? error.message : 'Falha ao exportar dados.';
    }
  });

document
  .querySelector('#lgpd-anonymize-btn')
  ?.addEventListener('click', async () => {
    const fb = document.querySelector('#lgpd-feedback');
    const customerId = document.querySelector('#lgpd-customer-id').value.trim();
    const leadId = document.querySelector('#lgpd-lead-id').value.trim();
    const reason = document.querySelector('#lgpd-reason').value.trim();
    if (
      !window.confirm(
        'Confirmar anonimização irreversível dos dados pessoais deste titular conforme Art. 18 da LGPD?',
      )
    )
      return;
    try {
      const res = await api('lgpd/anonymize', {
        method: 'POST',
        body: JSON.stringify({
          ...(customerId ? { customerId } : {}),
          ...(leadId ? { leadId } : {}),
          reason,
        }),
      });
      if (fb) {
        fb.textContent = `Titular ${res.actionExecuted} com sucesso (Hash: ${res.subjectReferenceHash}, Pedidos fiscais preservados: ${res.preservedFiscalOrders}).`;
      }
      await loadDashboard();
      await loadCustomersAndFinancial();
    } catch (error) {
      if (fb)
        fb.textContent =
          error instanceof Error
            ? error.message
            : 'Falha na anonimização LGPD.';
    }
  });

void loadInfrastructureAndIntegrations();
void loadAiGovernance();
void loadAmbiguousOutbox();
void loadCustomersAndFinancial();
void loadLgpdPolicy();

async function loadStudentRetention() {
  const metricsRoot = document.querySelector('#retention-metrics-cards');
  const badge = document.querySelector('#retention-status-badge');
  const tbody = document.querySelector('#retention-checkins-body');
  const fb = document.querySelector('#retention-feedback');
  if (!tbody) return;

  try {
    if (badge) badge.textContent = 'Carregando métricas...';

    // 1. Load metrics
    const metrics = await api('retention/metrics');
    if (badge) {
      badge.className =
        'status-badge ' + (metrics.attentionRequiredCount > 0 ? 'warn' : 'ok');
      badge.textContent = `${metrics.overallResponseRatePercent}% Resposta Global · ${metrics.attentionRequiredCount} Alertas`;
    }

    if (metricsRoot) {
      metricsRoot.replaceChildren(
        metric('Total Check-ins', metrics.totalCheckIns || 0),
        metric(
          'Taxa Resposta Global',
          `${metrics.overallResponseRatePercent || 0}%`,
        ),
        metric('Atenção Prioritária', metrics.attentionRequiredCount || 0),
        metric(
          'Oportunidades Retenção',
          metrics.retentionOpportunitiesCount || 0,
        ),
        metric(
          'Dia 7 Onboarding',
          `${metrics.byType?.DAY_7_ONBOARDING?.responded || 0}/${metrics.byType?.DAY_7_ONBOARDING?.sent || 0}`,
        ),
        metric(
          'Dia 15 Satisfação',
          `${metrics.byType?.DAY_15_SATISFACTION?.responded || 0}/${metrics.byType?.DAY_15_SATISFACTION?.sent || 0}`,
        ),
        metric(
          'Dia 30 Retenção',
          `${metrics.byType?.DAY_30_RETENTION?.responded || 0}/${metrics.byType?.DAY_30_RETENTION?.sent || 0}`,
        ),
      );
    }

    // 2. Load check-ins with filters
    const statusVal = document.querySelector('#retention-filter-status')?.value;
    const typeVal = document.querySelector('#retention-filter-type')?.value;
    const categoryVal = document.querySelector(
      '#retention-filter-category',
    )?.value;

    const query = new URLSearchParams();
    if (statusVal) query.set('status', statusVal);
    if (typeVal) query.set('type', typeVal);
    if (categoryVal) query.set('feedbackCategory', categoryVal);

    const listRes = await api(
      'retention/check-ins' + (query.toString() ? '?' + query.toString() : ''),
    );
    const items = listRes.items || [];

    tbody.replaceChildren();
    if (!items.length) {
      const emptyRow = document.createElement('tr');
      const emptyCell = document.createElement('td');
      emptyCell.colSpan = 8;
      emptyCell.textContent =
        'Nenhum check-in de retenção encontrado para os filtros selecionados.';
      emptyRow.append(emptyCell);
      tbody.append(emptyRow);
      return;
    }

    const typeLabels = {
      DAY_7_ONBOARDING: 'Dia 7 · Onboarding',
      DAY_15_SATISFACTION: 'Dia 15 · Satisfação',
      DAY_30_RETENTION: 'Dia 30 · Retenção',
      DAY_45_PROGRESS: 'Dia 45 · Evolução',
      DAY_60_PROGRESS: 'Dia 60 · Ajustes',
      DAY_90_RENEWAL: 'Dia 90 · Renovação',
    };

    const categoryLabels = {
      SATISFIED: { label: 'Satisfeito', cls: 'ok' },
      NEEDS_SUPPORT: { label: 'Precisa Suporte', cls: 'warn' },
      ACCESS_ISSUE: { label: 'Problema Acesso', cls: 'warn' },
      TRAINING_QUESTION: { label: 'Dúvida Treino', cls: '' },
      LOW_ENGAGEMENT: { label: 'Baixo Engajamento', cls: 'warn' },
      DISSATISFIED: { label: 'Insatisfeito', cls: 'err' },
      REFUND_REQUEST: { label: 'Reembolso', cls: 'err' },
      CANCEL_REQUEST: { label: 'Cancelamento', cls: 'err' },
      HUMAN_REQUEST: { label: 'Pedido Humano', cls: 'warn' },
      UNKNOWN: { label: 'Outro', cls: '' },
    };

    for (const item of items) {
      const row = document.createElement('tr');

      // 1. Aluno / Contato
      const studentCell = document.createElement('td');
      const studentName = document.createElement('strong');
      studentName.textContent = item.customer?.name || 'Aluno';
      const studentContact = document.createElement('small');
      studentContact.textContent =
        [item.customer?.phoneE164, item.customer?.email]
          .filter(Boolean)
          .join(' · ') || 'Sem contato';
      studentCell.append(
        studentName,
        document.createElement('br'),
        studentContact,
      );

      // 2. Tipo
      const typeCell = document.createElement('td');
      typeCell.textContent = typeLabels[item.type] || item.type;

      // 3. Status
      const statusCell = document.createElement('td');
      const statusBadge = document.createElement('span');
      const isOkStatus =
        item.status === 'SENT' ||
        item.status === 'RESPONDED' ||
        item.status === 'COMPLETED';
      const isWarnStatus = item.status === 'READY';
      const isErrStatus =
        item.status === 'CANCELED' || item.status === 'FAILED';
      statusBadge.className =
        'status-badge ' +
        (isOkStatus ? 'ok' : isWarnStatus ? 'warn' : isErrStatus ? 'err' : '');
      statusBadge.textContent = item.status;
      statusCell.append(statusBadge);

      // 4. Agendado Para
      const scheduledCell = document.createElement('td');
      scheduledCell.textContent = item.scheduledFor
        ? new Date(item.scheduledFor).toLocaleString('pt-BR')
        : '—';

      // 5. Respondido Em
      const respondedCell = document.createElement('td');
      respondedCell.textContent = item.respondedAt
        ? new Date(item.respondedAt).toLocaleString('pt-BR')
        : '—';

      // 6. Feedback & Resumo
      const feedbackCell = document.createElement('td');
      if (item.feedbackCategory) {
        const catConfig = categoryLabels[item.feedbackCategory] || {
          label: item.feedbackCategory,
          cls: '',
        };
        const catBadge = document.createElement('span');
        catBadge.className = 'status-badge ' + catConfig.cls;
        catBadge.textContent = catConfig.label;
        feedbackCell.append(catBadge);
        if (item.feedbackSummary) {
          const summaryText = document.createElement('small');
          summaryText.textContent = item.feedbackSummary;
          feedbackCell.append(document.createElement('br'), summaryText);
        }
      } else {
        feedbackCell.textContent = '—';
      }

      // 7. Notas internas
      const notesCell = document.createElement('td');
      notesCell.textContent = item.internalNotes || '—';

      // 8. Ações
      const actionsCell = document.createElement('td');
      actionsCell.style.display = 'flex';
      actionsCell.style.gap = '6px';
      actionsCell.style.flexWrap = 'wrap';

      // Assumir Atendimento (Human Takeover)
      const takeoverBtn = document.createElement('button');
      takeoverBtn.className = 'button button-quiet';
      takeoverBtn.type = 'button';
      takeoverBtn.textContent = 'Assumir';
      takeoverBtn.title =
        'Pausar IA e transferir conversa deste aluno para atendimento humano';
      takeoverBtn.addEventListener('click', async () => {
        if (
          !window.confirm(
            'Assumir conversa deste aluno e pausar automação do bot?',
          )
        )
          return;
        try {
          await api(`retention/check-ins/${item.id}`, {
            method: 'PATCH',
            body: JSON.stringify({
              takeover: true,
              internalNotes:
                'Atendimento assumido manualmente pela equipe no painel.',
            }),
          });
          if (fb) fb.textContent = 'Atendimento assumido com sucesso!';
          await loadStudentRetention();
        } catch (e) {
          if (fb)
            fb.textContent =
              'Erro ao assumir atendimento: ' +
              (e instanceof Error ? e.message : String(e));
        }
      });
      actionsCell.append(takeoverBtn);

      // Status advance actions
      if (item.status === 'SCHEDULED') {
        const readyBtn = document.createElement('button');
        readyBtn.className = 'button button-quiet';
        readyBtn.type = 'button';
        readyBtn.textContent = 'Pronto';
        readyBtn.title = 'Marcar como pronto para envio';
        readyBtn.addEventListener('click', async () => {
          try {
            await api(`retention/check-ins/${item.id}`, {
              method: 'PATCH',
              body: JSON.stringify({ status: 'READY' }),
            });
            await loadStudentRetention();
          } catch (e) {
            if (fb)
              fb.textContent =
                'Erro: ' + (e instanceof Error ? e.message : String(e));
          }
        });
        actionsCell.append(readyBtn);
      }

      if (item.status === 'RESPONDED') {
        const completeBtn = document.createElement('button');
        completeBtn.className = 'button button-quiet';
        completeBtn.type = 'button';
        completeBtn.textContent = 'Concluir';
        completeBtn.title = 'Marcar check-in como concluído';
        completeBtn.addEventListener('click', async () => {
          try {
            await api(`retention/check-ins/${item.id}`, {
              method: 'PATCH',
              body: JSON.stringify({ status: 'COMPLETED' }),
            });
            await loadStudentRetention();
          } catch (e) {
            if (fb)
              fb.textContent =
                'Erro: ' + (e instanceof Error ? e.message : String(e));
          }
        });
        actionsCell.append(completeBtn);
      }

      row.append(
        studentCell,
        typeCell,
        statusCell,
        scheduledCell,
        respondedCell,
        feedbackCell,
        notesCell,
        actionsCell,
      );
      tbody.append(row);
    }
  } catch (err) {
    if (fb)
      fb.textContent =
        'Falha ao carregar retenção: ' +
        (err instanceof Error ? err.message : String(err));
  }
}

document
  .querySelector('#retention-refresh')
  ?.addEventListener('click', () => loadStudentRetention());
document
  .querySelector('#retention-filter-apply')
  ?.addEventListener('click', () => loadStudentRetention());
document
  .querySelector('#retention-filter-status')
  ?.addEventListener('change', () => loadStudentRetention());
document
  .querySelector('#retention-filter-type')
  ?.addEventListener('change', () => loadStudentRetention());
document
  .querySelector('#retention-filter-category')
  ?.addEventListener('change', () => loadStudentRetention());

void loadStudentRetention();
