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
