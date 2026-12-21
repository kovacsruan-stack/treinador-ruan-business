import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../../../shared/infrastructure/prisma/prisma.service';
import {
  CredentialCryptoService,
  type EncryptedSecretEnvelope,
} from '../domain/credential-crypto.service';
import {
  IntegrationAdapterRegistry,
  type IntegrationCategory,
  type IntegrationLifecycleStatus,
  type IntegrationTestResult,
} from '../domain/integration-adapter.registry';
import { AI_PROVIDER_DEFAULT_MODELS } from '../../whatsapp-access/domain/ai-provider-defaults';

export interface IntegrationMaturityFlags {
  configured: boolean;
  connected: boolean;
  tested: boolean;
  homologated: boolean;
  activeInProduction: boolean;
}

export interface IntegrationPublicView {
  id: string;
  tenantId: string;
  category: IntegrationCategory;
  providerKey: string;
  displayName: string;
  adapterType: string;
  isBuiltIn: boolean;
  config: Record<string, unknown>;
  operationalParams: Record<string, unknown>;
  secretMasks: Record<string, string>;
  configuredSecretFields: string[];
  missingSecretFields: string[];
  keyVersion: string | null;
  isEnabled: boolean;
  isPrimary: boolean;
  priority: number;
  lifecycleStatus: IntegrationLifecycleStatus;
  maturity: IntegrationMaturityFlags;
  lastTestedAt: string | null;
  lastTestStatus: string | null;
  lastTestLatencyMs: number | null;
  lastTestMessage: string | null;
  lastSyncedAt: string | null;
  version: number;
  updatedBy: string;
  updatedAt: string;
}

export interface IntegrationRevisionView {
  version: number;
  tenantId: string;
  category: IntegrationCategory;
  providerKey: string;
  config: Record<string, unknown>;
  operationalParams: Record<string, unknown>;
  secretMasks: Record<string, string>;
  keyVersion: string | null;
  isEnabled: boolean;
  isPrimary: boolean;
  priority: number;
  lifecycleStatus: IntegrationLifecycleStatus;
  changeReason: string | null;
  changedBy: string;
  createdAt: string;
}

export interface UpsertIntegrationInput {
  tenantId?: string;
  category: IntegrationCategory;
  providerKey: string;
  displayName?: string;
  adapterType?: string;
  config?: Record<string, unknown>;
  operationalParams?: Record<string, unknown>;
  secrets?: Record<string, string>;
  isEnabled?: boolean;
  isPrimary?: boolean;
  priority?: number;
  homologated?: boolean;
  expectedVersion?: number;
  confirmEnvironmentSwitch?: boolean;
  testBeforeActivate?: boolean;
  changeReason?: string;
  actorId?: string;
}

interface InternalIntegrationRecord {
  id: string;
  tenantId: string;
  category: IntegrationCategory;
  providerKey: string;
  displayName: string;
  adapterType: string;
  isBuiltIn: boolean;
  config: Record<string, unknown>;
  operationalParams: Record<string, unknown>;
  encryptedSecrets: Record<string, EncryptedSecretEnvelope>;
  secretMasks: Record<string, string>;
  envFallbackSecrets: Record<string, boolean>;
  keyVersion: string | null;
  isEnabled: boolean;
  isPrimary: boolean;
  priority: number;
  lifecycleStatus: IntegrationLifecycleStatus;
  lastTestedAt: Date | null;
  lastTestStatus: string | null;
  lastTestLatencyMs: number | null;
  lastTestMessage: string | null;
  lastSyncedAt: Date | null;
  version: number;
  updatedBy: string;
  createdAt: Date;
  updatedAt: Date;
}

const TENANT_ID_REGEX = /^[a-z0-9][a-z0-9_-]{1,62}$/;
const PROVIDER_KEY_REGEX = /^[a-z0-9][a-z0-9_-]{1,62}$/;
const CACHE_TTL_MS = 30_000;

const BUILT_IN_PROVIDERS: ReadonlySet<string> = new Set([
  'AI:openai',
  'AI:gemini',
  'AI:groq',
  'AI:openrouter',
  'AI:openai-compatible',
  'META:meta_whatsapp',
  'STRIPE:stripe',
  'N8N:n8n',
  'SMTP:smtp',
  'EMAIL_SERVICE:email_service',
  'S3_STORAGE:s3_storage',
  'GOOGLE_APIS:google_apis',
  'ANALYTICS:analytics',
  'MONITORING:monitoring',
]);

@Injectable()
export class IntegrationConfigService {
  private readonly logger = new Logger(IntegrationConfigService.name);
  private readonly memoryStore = new Map<string, InternalIntegrationRecord>();
  private readonly revisionStore = new Map<string, IntegrationRevisionView[]>();
  private readonly cache = new Map<
    string,
    { expiresAt: number; items: IntegrationPublicView[] }
  >();

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly crypto: CredentialCryptoService,
    private readonly registry: IntegrationAdapterRegistry,
  ) {}

  normalizeTenantId(tenantId?: string): string {
    const candidate = (tenantId ?? 'default').trim().toLowerCase();
    if (!TENANT_ID_REGEX.test(candidate)) {
      throw new BadRequestException(
        'Identificador de tenant inválido. Use 2 a 63 caracteres alfanuméricos minúsculos, hífen ou underscore.',
      );
    }
    return candidate;
  }

  normalizeProviderKey(providerKey: string): string {
    const candidate = (providerKey ?? '').trim().toLowerCase();
    if (!PROVIDER_KEY_REGEX.test(candidate)) {
      throw new BadRequestException(
        'Identificador do provedor inválido. Use 2 a 63 caracteres alfanuméricos minúsculos, hífen ou underscore.',
      );
    }
    return candidate;
  }

  invalidateCache(tenantId?: string): void {
    if (!tenantId) {
      this.cache.clear();
      return;
    }
    const normalized = this.normalizeTenantId(tenantId);
    for (const key of this.cache.keys()) {
      if (key.startsWith(`${normalized}:`)) {
        this.cache.delete(key);
      }
    }
  }

  async listIntegrations(
    tenantId?: string,
    category?: IntegrationCategory,
  ): Promise<IntegrationPublicView[]> {
    const normalizedTenant = this.normalizeTenantId(tenantId);
    const cacheKey = `${normalizedTenant}:${category ?? 'ALL'}`;
    const cached = this.cache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.items;
    }

    await this.ensureTenantSeeded(normalizedTenant);
    const allForTenant = Array.from(this.memoryStore.values())
      .filter(
        (item) =>
          item.tenantId === normalizedTenant &&
          (!category || item.category === category),
      )
      .sort(
        (left, right) =>
          left.priority - right.priority ||
          left.providerKey.localeCompare(right.providerKey),
      )
      .map((record) => this.toPublicView(record));

    this.cache.set(cacheKey, {
      expiresAt: Date.now() + CACHE_TTL_MS,
      items: allForTenant,
    });
    return allForTenant;
  }

  async getIntegration(
    tenantId: string | undefined,
    category: IntegrationCategory,
    providerKey: string,
  ): Promise<IntegrationPublicView> {
    const normalizedTenant = this.normalizeTenantId(tenantId);
    const normalizedKey = this.normalizeProviderKey(providerKey);
    await this.ensureTenantSeeded(normalizedTenant);
    const record = this.memoryStore.get(
      this.recordKey(normalizedTenant, category, normalizedKey),
    );
    if (!record) {
      throw new NotFoundException(
        `Integração ${category}/${normalizedKey} não encontrada para o tenant ${normalizedTenant}.`,
      );
    }
    return this.toPublicView(record);
  }

  async resolveRuntimeIntegration(
    tenantId: string | undefined,
    category: IntegrationCategory,
    providerKey: string,
  ): Promise<{
    view: IntegrationPublicView;
    decryptedSecrets: Record<string, string>;
  }> {
    const normalizedTenant = this.normalizeTenantId(tenantId);
    const normalizedKey = this.normalizeProviderKey(providerKey);
    await this.ensureTenantSeeded(normalizedTenant);
    const record = this.memoryStore.get(
      this.recordKey(normalizedTenant, category, normalizedKey),
    );
    if (!record) {
      throw new NotFoundException(
        `Integração ${category}/${normalizedKey} não encontrada.`,
      );
    }
    return {
      view: this.toPublicView(record),
      decryptedSecrets: this.decryptRecordSecrets(record),
    };
  }

  async upsertIntegration(
    input: UpsertIntegrationInput,
  ): Promise<IntegrationPublicView> {
    const tenantId = this.normalizeTenantId(input.tenantId);
    const providerKey = this.normalizeProviderKey(input.providerKey);
    const category = input.category;
    await this.ensureTenantSeeded(tenantId);

    const storeKey = this.recordKey(tenantId, category, providerKey);
    const existing = this.memoryStore.get(storeKey);

    if (
      input.expectedVersion !== undefined &&
      existing &&
      existing.version !== input.expectedVersion
    ) {
      throw new ConflictException(
        `Conflito de concorrência: versão esperada ${input.expectedVersion}, versão atual ${existing.version}. Recarregue as configurações.`,
      );
    }

    const adapterType =
      input.adapterType?.trim() ||
      existing?.adapterType ||
      this.defaultAdapterForCategory(category, providerKey);
    const adapter = this.registry.getAdapter(adapterType);

    if (!existing && !adapter.descriptor.supportsDynamicRegistration) {
      throw new BadRequestException(
        `A categoria ${category} (${adapterType}) não suporta criação de múltiplas instâncias dinâmicas.`,
      );
    }

    const nextConfig: Record<string, unknown> = {
      ...(existing?.config ?? {}),
      ...(input.config ?? {}),
    };
    const nextOperationalParams: Record<string, unknown> = {
      ...(existing?.operationalParams ?? {}),
      ...(input.operationalParams ?? {}),
    };

    if (
      category === 'STRIPE' &&
      nextOperationalParams.checkoutEnabled === true &&
      input.homologated !== true &&
      existing?.operationalParams?.homologated !== true
    ) {
      throw new BadRequestException(
        'O checkout Stripe deve permanecer desativado até a conclusão formal da homologação.',
      );
    }

    if (input.homologated !== undefined) {
      nextOperationalParams.homologated = Boolean(input.homologated);
    }

    const nextEncryptedSecrets: Record<string, EncryptedSecretEnvelope> = {
      ...(existing?.encryptedSecrets ?? {}),
    };
    const nextSecretMasks: Record<string, string> = {
      ...(existing?.secretMasks ?? {}),
    };
    const nextEnvFallbackSecrets: Record<string, boolean> = {
      ...(existing?.envFallbackSecrets ?? {}),
    };
    let nextKeyVersion = existing?.keyVersion ?? null;
    const changedSecretFields: string[] = [];

    if (input.secrets && typeof input.secrets === 'object') {
      for (const [fieldName, rawValue] of Object.entries(input.secrets)) {
        if (rawValue === undefined || rawValue === null) continue;
        const trimmed = String(rawValue).trim();
        if (!trimmed) continue;

        const envelope = this.crypto.encryptSecret(trimmed, {
          tenantId,
          category,
          providerKey,
          fieldName,
        });
        nextEncryptedSecrets[fieldName] = envelope;
        nextSecretMasks[fieldName] = this.crypto.maskSecret(trimmed);
        nextKeyVersion = envelope.keyVersion;
        changedSecretFields.push(fieldName);
      }
    }

    const configuredSecretSet = new Set<string>([
      ...Object.keys(nextEncryptedSecrets),
      ...Object.entries(nextEnvFallbackSecrets)
        .filter(([, present]) => present)
        .map(([field]) => field),
    ]);

    adapter.validate({
      providerKey,
      config: nextConfig,
      operationalParams: nextOperationalParams,
      secretFieldsConfigured: configuredSecretSet,
      previousConfig: existing?.config,
      confirmEnvironmentSwitch: input.confirmEnvironmentSwitch,
    });

    const isEnabled =
      input.isEnabled !== undefined
        ? Boolean(input.isEnabled)
        : (existing?.isEnabled ?? false);
    const isPrimary =
      input.isPrimary !== undefined
        ? Boolean(input.isPrimary)
        : (existing?.isPrimary ?? false);
    const priority =
      input.priority !== undefined
        ? Math.max(1, Math.min(1000, Math.trunc(Number(input.priority))))
        : (existing?.priority ?? 100);

    const now = new Date();
    const nextVersion = existing ? existing.version + 1 : 1;
    const actorId = input.actorId?.trim() || 'local-admin';

    const candidateRecord: InternalIntegrationRecord = {
      id: existing?.id ?? randomUUID(),
      tenantId,
      category,
      providerKey,
      displayName:
        input.displayName?.trim() ||
        existing?.displayName ||
        `${category} (${providerKey})`,
      adapterType,
      isBuiltIn: BUILT_IN_PROVIDERS.has(`${category}:${providerKey}`),
      config: nextConfig,
      operationalParams: nextOperationalParams,
      encryptedSecrets: nextEncryptedSecrets,
      secretMasks: nextSecretMasks,
      envFallbackSecrets: nextEnvFallbackSecrets,
      keyVersion: nextKeyVersion,
      isEnabled,
      isPrimary,
      priority,
      lifecycleStatus: existing?.lifecycleStatus ?? 'NOT_CONFIGURED',
      lastTestedAt:
        changedSecretFields.length > 0
          ? null
          : (existing?.lastTestedAt ?? null),
      lastTestStatus:
        changedSecretFields.length > 0
          ? null
          : (existing?.lastTestStatus ?? null),
      lastTestLatencyMs:
        changedSecretFields.length > 0
          ? null
          : (existing?.lastTestLatencyMs ?? null),
      lastTestMessage:
        changedSecretFields.length > 0
          ? null
          : (existing?.lastTestMessage ?? null),
      lastSyncedAt: now,
      version: nextVersion,
      updatedBy: actorId,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };

    if (input.testBeforeActivate === true) {
      const testResult = await adapter.testConnection({
        providerKey,
        config: candidateRecord.config,
        operationalParams: candidateRecord.operationalParams,
        decryptedSecrets: this.decryptRecordSecrets(candidateRecord),
        dryRunOnly: true,
      });
      candidateRecord.lastTestedAt = new Date(testResult.testedAt);
      candidateRecord.lastTestStatus = testResult.status;
      candidateRecord.lastTestLatencyMs = testResult.latencyMs;
      candidateRecord.lastTestMessage = testResult.message;

      if (!testResult.passed && isEnabled) {
        throw new BadRequestException(
          `Não foi possível ativar a integração ${providerKey}: o teste pré-ativação falhou (${testResult.message}).`,
        );
      }
    }

    candidateRecord.lifecycleStatus =
      this.computeLifecycleStatus(candidateRecord);

    if (isPrimary && category === 'AI') {
      for (const other of this.memoryStore.values()) {
        if (
          other.tenantId === tenantId &&
          other.category === 'AI' &&
          other.providerKey !== providerKey &&
          other.isPrimary
        ) {
          other.isPrimary = false;
          if (other.priority === 1) other.priority = 2;
        }
      }
    }

    this.memoryStore.set(storeKey, candidateRecord);
    this.appendRevision(
      candidateRecord,
      input.changeReason ??
        (existing ? 'Atualização de configuração' : 'Cadastro inicial'),
      actorId,
    );
    this.invalidateCache(tenantId);

    await this.persistAuditAndState(
      candidateRecord,
      existing ? 'INTEGRATION_CONFIG_UPDATED' : 'INTEGRATION_CONFIG_CREATED',
      actorId,
      {
        version: candidateRecord.version,
        changedSecretFields,
        changedConfigKeys: Object.keys(input.config ?? {}),
        isEnabled: candidateRecord.isEnabled,
        lifecycleStatus: candidateRecord.lifecycleStatus,
      },
    );

    return this.toPublicView(candidateRecord);
  }

  async setPrimaryAiProvider(
    tenantId: string | undefined,
    providerKey: string,
    actorId = 'local-admin',
  ): Promise<IntegrationPublicView> {
    const normalizedTenant = this.normalizeTenantId(tenantId);
    const normalizedKey = this.normalizeProviderKey(providerKey);
    await this.ensureTenantSeeded(normalizedTenant);

    const targetKey = this.recordKey(normalizedTenant, 'AI', normalizedKey);
    const target = this.memoryStore.get(targetKey);
    if (!target) {
      throw new NotFoundException(
        `Provedor de IA '${normalizedKey}' não encontrado.`,
      );
    }

    let orderCounter = 2;
    for (const record of this.memoryStore.values()) {
      if (record.tenantId === normalizedTenant && record.category === 'AI') {
        if (record.providerKey === normalizedKey) {
          record.isPrimary = true;
          record.priority = 1;
          record.version += 1;
          record.updatedBy = actorId;
          record.updatedAt = new Date();
        } else {
          record.isPrimary = false;
          if (record.priority <= 1) {
            record.priority = orderCounter;
            orderCounter += 1;
          }
        }
      }
    }

    this.appendRevision(
      target,
      'Definido como provedor principal de IA',
      actorId,
    );
    this.invalidateCache(normalizedTenant);

    await this.persistAuditAndState(
      target,
      'AI_PROVIDER_SET_PRIMARY',
      actorId,
      {
        providerKey: normalizedKey,
        version: target.version,
      },
    );

    return this.toPublicView(target);
  }

  async removeIntegration(
    tenantId: string | undefined,
    category: IntegrationCategory,
    providerKey: string,
    actorId = 'local-admin',
  ): Promise<{ removed: true; providerKey: string; resetToDefault: boolean }> {
    const normalizedTenant = this.normalizeTenantId(tenantId);
    const normalizedKey = this.normalizeProviderKey(providerKey);
    await this.ensureTenantSeeded(normalizedTenant);

    const storeKey = this.recordKey(normalizedTenant, category, normalizedKey);
    const existing = this.memoryStore.get(storeKey);
    if (!existing) {
      throw new NotFoundException(
        `Integração ${category}/${normalizedKey} não encontrada.`,
      );
    }

    if (existing.isBuiltIn) {
      // Built-in providers clear stored custom credentials and disable override
      existing.encryptedSecrets = {};
      existing.secretMasks = {};
      existing.envFallbackSecrets = {};
      existing.isEnabled = false;
      existing.lastTestedAt = null;
      existing.lastTestStatus = null;
      existing.lastTestMessage = 'Credenciais removidas pelo administrador.';
      existing.version += 1;
      existing.updatedBy = actorId;
      existing.updatedAt = new Date();
      existing.lifecycleStatus = this.computeLifecycleStatus(existing);
      this.appendRevision(existing, 'Remoção de credenciais e reset', actorId);
      this.invalidateCache(normalizedTenant);
      await this.persistAuditAndState(
        existing,
        'INTEGRATION_CREDENTIALS_REMOVED',
        actorId,
        { version: existing.version },
      );
      return {
        removed: true,
        providerKey: normalizedKey,
        resetToDefault: true,
      };
    }

    this.memoryStore.delete(storeKey);
    this.invalidateCache(normalizedTenant);
    await this.persistAuditAndState(
      existing,
      'INTEGRATION_PROVIDER_DELETED',
      actorId,
      { version: existing.version },
    );
    return {
      removed: true,
      providerKey: normalizedKey,
      resetToDefault: false,
    };
  }

  async testIntegration(
    tenantId: string | undefined,
    category: IntegrationCategory,
    providerKey: string,
    options: {
      testScope?: string;
      dryRunOnly?: boolean;
      actorId?: string;
    } = {},
  ): Promise<{
    integration: IntegrationPublicView;
    result: IntegrationTestResult;
  }> {
    const normalizedTenant = this.normalizeTenantId(tenantId);
    const normalizedKey = this.normalizeProviderKey(providerKey);
    await this.ensureTenantSeeded(normalizedTenant);

    const storeKey = this.recordKey(normalizedTenant, category, normalizedKey);
    const record = this.memoryStore.get(storeKey);
    if (!record) {
      throw new NotFoundException(
        `Integração ${category}/${normalizedKey} não encontrada.`,
      );
    }

    const adapter = this.registry.getAdapter(record.adapterType);
    const decryptedSecrets = this.decryptRecordSecrets(record);
    const result = await adapter.testConnection({
      providerKey: record.providerKey,
      config: record.config,
      operationalParams: record.operationalParams,
      decryptedSecrets,
      testScope: options.testScope,
      dryRunOnly: options.dryRunOnly ?? true,
    });

    record.lastTestedAt = new Date(result.testedAt);
    record.lastTestStatus = result.status;
    record.lastTestLatencyMs = result.latencyMs;
    record.lastTestMessage = result.message;
    record.lastSyncedAt = new Date();
    record.lifecycleStatus = this.computeLifecycleStatus(record);

    this.invalidateCache(normalizedTenant);
    await this.persistAuditAndState(
      record,
      'INTEGRATION_CONNECTION_TESTED',
      options.actorId ?? 'local-admin',
      {
        status: result.status,
        passed: result.passed,
        latencyMs: result.latencyMs,
        testScope: options.testScope ?? 'all',
        lifecycleStatus: record.lifecycleStatus,
      },
    );

    return {
      integration: this.toPublicView(record),
      result,
    };
  }

  async listRevisions(
    tenantId: string | undefined,
    category: IntegrationCategory,
    providerKey: string,
  ): Promise<IntegrationRevisionView[]> {
    const normalizedTenant = this.normalizeTenantId(tenantId);
    const normalizedKey = this.normalizeProviderKey(providerKey);
    await this.ensureTenantSeeded(normalizedTenant);

    const storeKey = this.recordKey(normalizedTenant, category, normalizedKey);
    return [...(this.revisionStore.get(storeKey) ?? [])].sort(
      (a, b) => b.version - a.version,
    );
  }

  async rollbackToVersion(
    tenantId: string | undefined,
    category: IntegrationCategory,
    providerKey: string,
    targetVersion: number,
    actorId = 'local-admin',
  ): Promise<IntegrationPublicView> {
    const normalizedTenant = this.normalizeTenantId(tenantId);
    const normalizedKey = this.normalizeProviderKey(providerKey);
    await this.ensureTenantSeeded(normalizedTenant);

    const storeKey = this.recordKey(normalizedTenant, category, normalizedKey);
    const current = this.memoryStore.get(storeKey);
    if (!current) {
      throw new NotFoundException(
        `Integração ${category}/${normalizedKey} não encontrada.`,
      );
    }

    const revisions = this.revisionStore.get(storeKey) ?? [];
    const target = revisions.find((rev) => rev.version === targetVersion);
    if (!target) {
      throw new NotFoundException(
        `Versão ${targetVersion} não encontrada no histórico de ${category}/${normalizedKey}.`,
      );
    }

    current.config = structuredClone(target.config);
    current.operationalParams = structuredClone(target.operationalParams);
    current.isEnabled = target.isEnabled;
    current.isPrimary = target.isPrimary;
    current.priority = target.priority;
    current.version += 1;
    current.updatedBy = actorId;
    current.updatedAt = new Date();
    current.lifecycleStatus = this.computeLifecycleStatus(current);

    this.appendRevision(
      current,
      `Rollback para a versão ${targetVersion}`,
      actorId,
    );
    this.invalidateCache(normalizedTenant);

    await this.persistAuditAndState(
      current,
      'INTEGRATION_CONFIG_ROLLED_BACK',
      actorId,
      {
        restoredFromVersion: targetVersion,
        newVersion: current.version,
      },
    );

    return this.toPublicView(current);
  }

  async rotateTenantCredentials(
    tenantId?: string,
    actorId = 'local-admin',
  ): Promise<{
    tenantId: string;
    activeKeyVersion: string;
    integrationsRotated: number;
    fieldsRotated: number;
  }> {
    const normalizedTenant = this.normalizeTenantId(tenantId);
    await this.ensureTenantSeeded(normalizedTenant);

    const activeKeyVersion = this.crypto.getActiveKeyVersion();
    let integrationsRotated = 0;
    let fieldsRotated = 0;

    for (const record of this.memoryStore.values()) {
      if (record.tenantId !== normalizedTenant) continue;
      if (Object.keys(record.encryptedSecrets).length === 0) continue;

      const rotated = this.crypto.rotateSecretsMap(record.encryptedSecrets, {
        tenantId: record.tenantId,
        category: record.category,
        providerKey: record.providerKey,
      });

      record.encryptedSecrets = rotated.encryptedSecrets;
      record.keyVersion = rotated.activeKeyVersion;
      record.version += 1;
      record.updatedBy = actorId;
      record.updatedAt = new Date();

      this.appendRevision(
        record,
        `Rotação criptográfica de chaves para ${activeKeyVersion}`,
        actorId,
      );
      integrationsRotated += 1;
      fieldsRotated += rotated.rotatedFields;

      await this.persistAuditAndState(
        record,
        'INTEGRATION_CREDENTIALS_ROTATED',
        actorId,
        {
          previousKeyVersions: rotated.previousKeyVersions,
          activeKeyVersion: rotated.activeKeyVersion,
          rotatedFields: rotated.rotatedFields,
          version: record.version,
        },
      );
    }

    this.invalidateCache(normalizedTenant);
    return {
      tenantId: normalizedTenant,
      activeKeyVersion,
      integrationsRotated,
      fieldsRotated,
    };
  }

  async getInfrastructureSummary(tenantId?: string): Promise<{
    tenantId: string;
    masterKeyConfigured: boolean;
    activeKeyVersion: string;
    configuredKeyVersions: string[];
    countsByLifecycle: Record<IntegrationLifecycleStatus, number>;
    maturitySummary: {
      total: number;
      configured: number;
      connected: number;
      tested: number;
      homologated: number;
      activeInProduction: number;
      pendingCredentials: number;
    };
    integrations: IntegrationPublicView[];
  }> {
    const normalizedTenant = this.normalizeTenantId(tenantId);
    const integrations = await this.listIntegrations(normalizedTenant);

    const countsByLifecycle: Record<IntegrationLifecycleStatus, number> = {
      NOT_CONFIGURED: 0,
      PENDING_CREDENTIAL: 0,
      CONFIGURED: 0,
      TESTED: 0,
      CONNECTED: 0,
      HOMOLOGATED: 0,
      ACTIVE_IN_PRODUCTION: 0,
    };

    for (const item of integrations) {
      countsByLifecycle[item.lifecycleStatus] =
        (countsByLifecycle[item.lifecycleStatus] ?? 0) + 1;
    }

    return {
      tenantId: normalizedTenant,
      masterKeyConfigured: this.crypto.isMasterKeyConfigured(),
      activeKeyVersion: this.crypto.getActiveKeyVersion(),
      configuredKeyVersions: this.crypto.getConfiguredKeyVersions(),
      countsByLifecycle,
      maturitySummary: {
        total: integrations.length,
        configured: integrations.filter((i) => i.maturity.configured).length,
        connected: integrations.filter((i) => i.maturity.connected).length,
        tested: integrations.filter((i) => i.maturity.tested).length,
        homologated: integrations.filter((i) => i.maturity.homologated).length,
        activeInProduction: integrations.filter(
          (i) => i.maturity.activeInProduction,
        ).length,
        pendingCredentials: integrations.filter(
          (i) => i.missingSecretFields.length > 0,
        ).length,
      },
      integrations,
    };
  }

  private computeLifecycleStatus(
    record: InternalIntegrationRecord,
  ): IntegrationLifecycleStatus {
    const adapter = this.registry.getAdapter(record.adapterType);
    const configuredSecrets = this.getConfiguredSecretFields(record);
    const missingRequiredSecrets =
      adapter.descriptor.requiredSecretFields.filter(
        (field) => !configuredSecrets.includes(field),
      );
    const missingRequiredConfig =
      adapter.descriptor.requiredConfigFields.filter((field) => {
        const val = record.config[field];
        return (
          val === undefined ||
          val === null ||
          (typeof val === 'string' && val.trim() === '')
        );
      });

    if (missingRequiredConfig.length > 0 && configuredSecrets.length === 0) {
      return 'NOT_CONFIGURED';
    }
    if (missingRequiredSecrets.length > 0) {
      return 'PENDING_CREDENTIAL';
    }

    // Critical requirement (Section 9):
    // Never mark a service as CONNECTED or TESTED merely because it has an API Key saved.
    if (record.lastTestStatus !== 'PASSED') {
      return 'CONFIGURED';
    }

    const homologated = Boolean(record.operationalParams.homologated);
    const nodeEnv = this.config.get<string>('NODE_ENV') ?? 'development';

    if (homologated && record.isEnabled && nodeEnv === 'production') {
      return 'ACTIVE_IN_PRODUCTION';
    }
    if (homologated) {
      return 'HOMOLOGATED';
    }
    if (record.isEnabled) {
      return 'CONNECTED';
    }
    return 'TESTED';
  }

  private getConfiguredSecretFields(
    record: InternalIntegrationRecord,
  ): string[] {
    const fields = new Set<string>(Object.keys(record.encryptedSecrets));
    for (const [field, present] of Object.entries(record.envFallbackSecrets)) {
      if (present) fields.add(field);
    }
    return Array.from(fields);
  }

  private toPublicView(
    record: InternalIntegrationRecord,
  ): IntegrationPublicView {
    const adapter = this.registry.getAdapter(record.adapterType);
    const configuredSecretFields = this.getConfiguredSecretFields(record);
    const missingSecretFields = adapter.descriptor.requiredSecretFields.filter(
      (field) => !configuredSecretFields.includes(field),
    );
    const lifecycleStatus = this.computeLifecycleStatus(record);

    const configured =
      missingSecretFields.length === 0 &&
      adapter.descriptor.requiredConfigFields.every((f) => {
        const val = record.config[f];
        return (
          val !== undefined &&
          val !== null &&
          (typeof val !== 'string' || val.trim() !== '')
        );
      });
    const tested = record.lastTestStatus === 'PASSED';
    const connected = configured && tested && record.isEnabled;
    const homologated = tested && Boolean(record.operationalParams.homologated);
    const activeInProduction =
      homologated &&
      record.isEnabled &&
      (this.config.get<string>('NODE_ENV') ?? 'development') === 'production';

    return {
      id: record.id,
      tenantId: record.tenantId,
      category: record.category,
      providerKey: record.providerKey,
      displayName: record.displayName,
      adapterType: record.adapterType,
      isBuiltIn: record.isBuiltIn,
      config: structuredClone(record.config),
      operationalParams: structuredClone(record.operationalParams),
      secretMasks: { ...record.secretMasks },
      configuredSecretFields,
      missingSecretFields,
      keyVersion: record.keyVersion,
      isEnabled: record.isEnabled,
      isPrimary: record.isPrimary,
      priority: record.priority,
      lifecycleStatus,
      maturity: {
        configured,
        connected,
        tested,
        homologated,
        activeInProduction,
      },
      lastTestedAt: record.lastTestedAt
        ? record.lastTestedAt.toISOString()
        : null,
      lastTestStatus: record.lastTestStatus,
      lastTestLatencyMs: record.lastTestLatencyMs,
      lastTestMessage: record.lastTestMessage,
      lastSyncedAt: record.lastSyncedAt
        ? record.lastSyncedAt.toISOString()
        : null,
      version: record.version,
      updatedBy: record.updatedBy,
      updatedAt: record.updatedAt.toISOString(),
    };
  }

  private decryptRecordSecrets(
    record: InternalIntegrationRecord,
  ): Record<string, string> {
    const result: Record<string, string> = {};

    // First populate from environment fallback for default tenant
    if (record.tenantId === 'default') {
      const envSecrets = this.readEnvFallbackSecrets(
        record.category,
        record.providerKey,
      );
      for (const [k, v] of Object.entries(envSecrets)) {
        if (v) result[k] = v;
      }
    }

    // Dynamic encrypted secrets override environment defaults
    for (const [fieldName, envelope] of Object.entries(
      record.encryptedSecrets,
    )) {
      result[fieldName] = this.crypto.decryptSecret(envelope, {
        tenantId: record.tenantId,
        category: record.category,
        providerKey: record.providerKey,
        fieldName,
      });
    }

    return result;
  }

  private appendRevision(
    record: InternalIntegrationRecord,
    changeReason: string,
    changedBy: string,
  ): void {
    const storeKey = this.recordKey(
      record.tenantId,
      record.category,
      record.providerKey,
    );
    const list = this.revisionStore.get(storeKey) ?? [];
    list.push({
      version: record.version,
      tenantId: record.tenantId,
      category: record.category,
      providerKey: record.providerKey,
      config: structuredClone(record.config),
      operationalParams: structuredClone(record.operationalParams),
      secretMasks: { ...record.secretMasks },
      keyVersion: record.keyVersion,
      isEnabled: record.isEnabled,
      isPrimary: record.isPrimary,
      priority: record.priority,
      lifecycleStatus: record.lifecycleStatus,
      changeReason,
      changedBy,
      createdAt: new Date().toISOString(),
    });
    this.revisionStore.set(storeKey, list);
  }

  private async persistAuditAndState(
    record: InternalIntegrationRecord,
    action: string,
    actorId: string,
    metadata: Record<string, unknown>,
  ): Promise<void> {
    if (!this.prisma?.auditLog?.create) return;
    try {
      await this.prisma.auditLog.create({
        data: {
          actorType: 'STAFF',
          actorId,
          action,
          entityType: 'IntegrationConfiguration',
          entityId: `${record.tenantId}:${record.category}:${record.providerKey}`,
          metadata: {
            tenantId: record.tenantId,
            category: record.category,
            providerKey: record.providerKey,
            ...metadata,
          },
        },
      });
    } catch {
      this.logger.warn(
        `Unable to persist integration audit log for ${record.category}/${record.providerKey}.`,
      );
    }
  }

  private recordKey(
    tenantId: string,
    category: IntegrationCategory,
    providerKey: string,
  ): string {
    return `${tenantId}:${category}:${providerKey}`;
  }

  private defaultAdapterForCategory(
    category: IntegrationCategory,
    providerKey: string,
  ): string {
    switch (category) {
      case 'AI':
        return providerKey === 'openai'
          ? 'openai-responses'
          : 'openai-chat-completions';
      case 'META':
        return 'meta-cloud';
      case 'STRIPE':
        return 'stripe-payments';
      case 'N8N':
        return 'n8n-orchestrator';
      case 'SMTP':
        return 'smtp-transport';
      case 'EMAIL_SERVICE':
        return 'email-http';
      case 'S3_STORAGE':
        return 's3-compatible';
      case 'GOOGLE_APIS':
        return 'google-service-account';
      case 'ANALYTICS':
        return 'analytics-collector';
      case 'MONITORING':
        return 'monitoring-telemetry';
      default:
        return 'openai-chat-completions';
    }
  }

  private readEnvFallbackSecrets(
    category: IntegrationCategory,
    providerKey: string,
  ): Record<string, string> {
    const read = (key: string) => this.config.get<string>(key)?.trim() ?? '';
    if (category === 'AI') {
      if (providerKey === 'openai') return { apiKey: read('OPENAI_API_KEY') };
      if (providerKey === 'gemini') return { apiKey: read('GEMINI_API_KEY') };
      if (providerKey === 'groq') return { apiKey: read('GROQ_API_KEY') };
      if (providerKey === 'openrouter')
        return { apiKey: read('OPENROUTER_API_KEY') };
      return {};
    }
    if (category === 'META' && providerKey === 'meta_whatsapp') {
      return {
        accessToken: read('META_WHATSAPP_ACCESS_TOKEN'),
        metaAppSecret: read('META_APP_SECRET'),
        webhookVerifyToken: read('META_WHATSAPP_VERIFY_TOKEN'),
        conversionsApiAccessToken: read('META_CONVERSIONS_API_ACCESS_TOKEN'),
      };
    }
    if (category === 'STRIPE' && providerKey === 'stripe') {
      return {
        secretKey: read('STRIPE_SECRET_KEY'),
        webhookSecret: read('STRIPE_WEBHOOK_SECRET'),
      };
    }
    return {};
  }

  private async ensureTenantSeeded(tenantId: string): Promise<void> {
    await Promise.resolve();
    const openAiKey = this.recordKey(tenantId, 'AI', 'openai');
    if (this.memoryStore.has(openAiKey)) return;

    const now = new Date();
    const isDefaultTenant = tenantId === 'default';
    const readEnv = (key: string) =>
      isDefaultTenant ? (this.config.get<string>(key)?.trim() ?? '') : '';

    const fallbackEnabled =
      readEnv('AI_FREE_PROVIDER_FALLBACK_ENABLED') === 'true';
    const dataSharingApproved =
      readEnv('AI_FREE_PROVIDER_DATA_SHARING_APPROVED') === 'true';

    const seedItem = (item: {
      category: IntegrationCategory;
      providerKey: string;
      displayName: string;
      adapterType: string;
      config: Record<string, unknown>;
      operationalParams: Record<string, unknown>;
      isEnabled: boolean;
      isPrimary: boolean;
      priority: number;
    }) => {
      const envSecrets = isDefaultTenant
        ? this.readEnvFallbackSecrets(item.category, item.providerKey)
        : {};
      const secretMasks: Record<string, string> = {};
      const envFallbackSecrets: Record<string, boolean> = {};
      for (const [field, val] of Object.entries(envSecrets)) {
        if (val) {
          secretMasks[field] = this.crypto.maskSecret(val);
          envFallbackSecrets[field] = true;
        }
      }

      const record: InternalIntegrationRecord = {
        id: randomUUID(),
        tenantId,
        category: item.category,
        providerKey: item.providerKey,
        displayName: item.displayName,
        adapterType: item.adapterType,
        isBuiltIn: true,
        config: item.config,
        operationalParams: item.operationalParams,
        encryptedSecrets: {},
        secretMasks,
        envFallbackSecrets,
        keyVersion: null,
        isEnabled: item.isEnabled,
        isPrimary: item.isPrimary,
        priority: item.priority,
        lifecycleStatus: 'NOT_CONFIGURED',
        lastTestedAt: null,
        lastTestStatus: null,
        lastTestLatencyMs: null,
        lastTestMessage: null,
        lastSyncedAt: now,
        version: 1,
        updatedBy: 'system-bootstrap',
        createdAt: now,
        updatedAt: now,
      };
      record.lifecycleStatus = this.computeLifecycleStatus(record);
      this.memoryStore.set(
        this.recordKey(tenantId, item.category, item.providerKey),
        record,
      );
      this.appendRevision(
        record,
        'Seed inicial do catálogo',
        'system-bootstrap',
      );
    };

    seedItem({
      category: 'AI',
      providerKey: 'openai',
      displayName: 'OpenAI (Principal / Responses API)',
      adapterType: 'openai-responses',
      config: {
        baseUrl: 'https://api.openai.com/v1/responses',
        defaultModel:
          readEnv('OPENAI_MODEL') || AI_PROVIDER_DEFAULT_MODELS.openai,
        availableModels: ['gpt-6-luna', 'gpt-4.1', 'gpt-4.1-mini'],
      },
      operationalParams: {
        timeoutMs: 8000,
        rateLimitRequestsPerMinute: 120,
        tokenLimitPerMinute: 250000,
        estimatedInputCostUsdPerMillion: Number(
          readEnv('AI_COST_OPENAI_GPT_6_LUNA_INPUT_USD_PER_MILLION') || 0.1,
        ),
        estimatedCachedInputCostUsdPerMillion: Number(
          readEnv('AI_COST_OPENAI_GPT_6_LUNA_CACHED_INPUT_USD_PER_MILLION') ||
            0.01,
        ),
        estimatedOutputCostUsdPerMillion: Number(
          readEnv('AI_COST_OPENAI_GPT_6_LUNA_OUTPUT_USD_PER_MILLION') || 0.5,
        ),
        dailyBudgetUsd: 15,
        monthlyBudgetUsd: 300,
        fallbackEnabled: true,
        dataSharingApproved: true,
      },
      isEnabled: Boolean(readEnv('OPENAI_API_KEY')),
      isPrimary: true,
      priority: 1,
    });

    seedItem({
      category: 'AI',
      providerKey: 'gemini',
      displayName: 'Google Gemini (Fallback Gratuito 1)',
      adapterType: 'openai-chat-completions',
      config: {
        baseUrl:
          'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
        defaultModel:
          readEnv('GEMINI_MODEL') || AI_PROVIDER_DEFAULT_MODELS.gemini,
        availableModels: [
          'gemini-3.5-flash-lite',
          'gemini-3.1-flash-lite',
          'gemini-3.5-flash',
          'gemini-3.8-flash',
        ],
      },
      operationalParams: {
        timeoutMs: 8000,
        rateLimitRequestsPerMinute: 60,
        tokenLimitPerMinute: 150000,
        estimatedInputCostUsdPerMillion: 0,
        estimatedOutputCostUsdPerMillion: 0,
        dailyBudgetUsd: 0,
        monthlyBudgetUsd: 0,
        fallbackEnabled,
        dataSharingApproved,
      },
      isEnabled:
        fallbackEnabled &&
        dataSharingApproved &&
        Boolean(readEnv('GEMINI_API_KEY')),
      isPrimary: false,
      priority: 2,
    });

    seedItem({
      category: 'AI',
      providerKey: 'groq',
      displayName: 'Groq Cloud (Fallback Gratuito 2)',
      adapterType: 'openai-chat-completions',
      config: {
        baseUrl: 'https://api.groq.com/openai/v1/chat/completions',
        defaultModel: readEnv('GROQ_MODEL') || AI_PROVIDER_DEFAULT_MODELS.groq,
        availableModels: ['openai/gpt-oss-20b', 'llama-3.3-70b-versatile'],
      },
      operationalParams: {
        timeoutMs: 8000,
        rateLimitRequestsPerMinute: 30,
        tokenLimitPerMinute: 100000,
        estimatedInputCostUsdPerMillion: 0,
        estimatedOutputCostUsdPerMillion: 0,
        dailyBudgetUsd: 0,
        monthlyBudgetUsd: 0,
        fallbackEnabled,
        dataSharingApproved,
      },
      isEnabled:
        fallbackEnabled &&
        dataSharingApproved &&
        Boolean(readEnv('GROQ_API_KEY')),
      isPrimary: false,
      priority: 3,
    });

    seedItem({
      category: 'AI',
      providerKey: 'openrouter',
      displayName: 'OpenRouter (Fallback Gratuito 3)',
      adapterType: 'openai-chat-completions',
      config: {
        baseUrl: 'https://openrouter.ai/api/v1/chat/completions',
        defaultModel:
          readEnv('OPENROUTER_MODEL') || AI_PROVIDER_DEFAULT_MODELS.openrouter,
        availableModels: ['openrouter/free'],
      },
      operationalParams: {
        timeoutMs: 8000,
        rateLimitRequestsPerMinute: 30,
        tokenLimitPerMinute: 100000,
        estimatedInputCostUsdPerMillion: 0,
        estimatedOutputCostUsdPerMillion: 0,
        dailyBudgetUsd: 0,
        monthlyBudgetUsd: 0,
        fallbackEnabled,
        dataSharingApproved,
      },
      isEnabled:
        fallbackEnabled &&
        dataSharingApproved &&
        Boolean(readEnv('OPENROUTER_API_KEY')),
      isPrimary: false,
      priority: 4,
    });

    seedItem({
      category: 'AI',
      providerKey: 'openai-compatible',
      displayName: 'Provedor OpenAI-Compatible Customizado',
      adapterType: 'openai-chat-completions',
      config: {
        baseUrl: 'https://api.together.xyz/v1/chat/completions',
        defaultModel: 'meta-llama/Llama-3.3-70B-Instruct-Turbo',
        availableModels: ['meta-llama/Llama-3.3-70B-Instruct-Turbo'],
      },
      operationalParams: {
        timeoutMs: 8000,
        rateLimitRequestsPerMinute: 60,
        tokenLimitPerMinute: 120000,
        estimatedInputCostUsdPerMillion: 0.2,
        estimatedOutputCostUsdPerMillion: 0.6,
        dailyBudgetUsd: 5,
        monthlyBudgetUsd: 100,
        fallbackEnabled: false,
        dataSharingApproved: false,
      },
      isEnabled: false,
      isPrimary: false,
      priority: 5,
    });

    seedItem({
      category: 'META',
      providerKey: 'meta_whatsapp',
      displayName: 'Meta WhatsApp Cloud API, Marketing & Conversions API',
      adapterType: 'meta-cloud',
      config: {
        metaAppId: readEnv('META_APP_ID') || '',
        whatsappBusinessAccountId:
          readEnv('META_WHATSAPP_BUSINESS_ACCOUNT_ID') || '',
        phoneNumberId: readEnv('META_WHATSAPP_PHONE_NUMBER_ID') || '',
        metaPixelId: readEnv('META_PIXEL_ID') || '',
        metaDatasetId: readEnv('META_CAPI_DATASET_ID') || '',
        graphApiVersion: readEnv('META_GRAPH_API_VERSION') || 'v23.0',
        conversionsApiVersion:
          readEnv('META_CONVERSIONS_API_VERSION') || 'v27.0',
        testEventCode: readEnv('META_TEST_EVENT_CODE') || '',
        publicSiteUrl: readEnv('PUBLIC_SITE_URL') || 'https://seudominio.com',
        whatsappPublicNumber: readEnv('WHATSAPP_PUBLIC_NUMBER') || '',
        eventsConfig: {
          enableLeadSubmitted: true,
          enableQualifiedLead: true,
          enablePurchase: true,
          dryRunTestMode: true,
        },
      },
      operationalParams: {
        inboundWorkerEnabled:
          readEnv('WHATSAPP_INBOUND_WORKER_ENABLED') === 'true',
        outboxWorkerEnabled:
          readEnv('WHATSAPP_OUTBOX_WORKER_ENABLED') === 'true',
        leadEventsWorkerEnabled:
          readEnv('META_LEAD_EVENTS_WORKER_ENABLED') === 'true',
        deliveryStatusWorkerEnabled:
          readEnv('WHATSAPP_DELIVERY_STATUS_WORKER_ENABLED') === 'true',
        homologated: false,
      },
      isEnabled: Boolean(
        readEnv('META_WHATSAPP_ACCESS_TOKEN') &&
          readEnv('META_WHATSAPP_PHONE_NUMBER_ID'),
      ),
      isPrimary: true,
      priority: 1,
    });

    seedItem({
      category: 'STRIPE',
      providerKey: 'stripe',
      displayName: 'Stripe Checkout, Payment Links & Webhooks',
      adapterType: 'stripe-payments',
      config: {
        publishableKey: readEnv('STRIPE_PUBLISHABLE_KEY') || '',
        environment:
          readEnv('NODE_ENV') === 'production' ? 'production' : 'sandbox',
        currency: 'BRL',
        checkoutMode: readEnv('STRIPE_CHECKOUT_MODE') || 'payment_link',
        returnUrlSuccess:
          readEnv('CHECKOUT_SUCCESS_URL') ||
          'https://seudominio.com/checkout-success.html',
        returnUrlCancel:
          readEnv('CHECKOUT_CANCEL_URL') ||
          'https://seudominio.com/checkout-cancelado',
        publicCheckoutUrl: readEnv('CHECKOUT_PUBLIC_URL') || '',
      },
      operationalParams: {
        checkoutEnabled: false,
        webhookWorkerEnabled:
          readEnv('STRIPE_WEBHOOK_WORKER_ENABLED') === 'true',
        homologated: false,
      },
      isEnabled: Boolean(
        readEnv('STRIPE_SECRET_KEY') && readEnv('STRIPE_WEBHOOK_SECRET'),
      ),
      isPrimary: true,
      priority: 1,
    });

    seedItem({
      category: 'N8N',
      providerKey: 'n8n',
      displayName: 'n8n Workflow Orchestrator',
      adapterType: 'n8n-orchestrator',
      config: {
        baseUrl: '',
        authHeaderName: 'X-N8N-API-KEY',
        webhookUrls: {
          leadQualification: '',
          followUp: '',
          alerts: '',
          onboarding: '',
        },
      },
      operationalParams: {
        timeoutMs: 10000,
        homologated: false,
      },
      isEnabled: false,
      isPrimary: true,
      priority: 1,
    });

    seedItem({
      category: 'SMTP',
      providerKey: 'smtp',
      displayName: 'Servidor SMTP Transacional',
      adapterType: 'smtp-transport',
      config: {
        host: '',
        port: 587,
        secure: true,
        user: '',
        fromEmail: '',
        fromName: 'Treinador Ruan',
      },
      operationalParams: { homologated: false },
      isEnabled: false,
      isPrimary: true,
      priority: 10,
    });

    seedItem({
      category: 'EMAIL_SERVICE',
      providerKey: 'email_service',
      displayName: 'Serviço de E-mail HTTP (Resend / SendGrid)',
      adapterType: 'email-http',
      config: {
        provider: 'resend',
        baseUrl: 'https://api.resend.com',
        fromEmail: '',
      },
      operationalParams: { homologated: false },
      isEnabled: false,
      isPrimary: false,
      priority: 11,
    });

    seedItem({
      category: 'S3_STORAGE',
      providerKey: 's3_storage',
      displayName: 'Storage S3-Compatible (Backups & Mídia)',
      adapterType: 's3-compatible',
      config: {
        endpoint: '',
        region: 'auto',
        bucket: '',
        accessKeyId: '',
        forcePathStyle: false,
      },
      operationalParams: { homologated: false },
      isEnabled: false,
      isPrimary: true,
      priority: 12,
    });

    seedItem({
      category: 'GOOGLE_APIS',
      providerKey: 'google_apis',
      displayName: 'Google Cloud & Workspace APIs',
      adapterType: 'google-service-account',
      config: {
        projectId: '',
        clientEmail: '',
        scopes: ['https://www.googleapis.com/auth/calendar.readonly'],
      },
      operationalParams: { homologated: false },
      isEnabled: false,
      isPrimary: true,
      priority: 13,
    });

    seedItem({
      category: 'ANALYTICS',
      providerKey: 'analytics',
      displayName: 'Analytics de Produto (GA4 / PostHog)',
      adapterType: 'analytics-collector',
      config: {
        provider: 'ga4',
        endpoint: 'https://www.google-analytics.com/mp/collect',
        measurementId: '',
      },
      operationalParams: { homologated: false },
      isEnabled: false,
      isPrimary: true,
      priority: 14,
    });

    seedItem({
      category: 'MONITORING',
      providerKey: 'monitoring',
      displayName: 'Monitoramento & Observabilidade Externa (Sentry / OTLP)',
      adapterType: 'monitoring-telemetry',
      config: {
        provider: 'otlp',
        endpoint: '',
        environment: readEnv('NODE_ENV') || 'development',
      },
      operationalParams: { homologated: false },
      isEnabled: false,
      isPrimary: true,
      priority: 15,
    });
  }
}
