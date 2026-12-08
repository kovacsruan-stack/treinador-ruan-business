import {
  BadRequestException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  createCipheriv,
  createDecipheriv,
  hkdfSync,
  randomBytes,
} from 'node:crypto';

export interface EncryptedSecretEnvelope {
  algorithm: 'aes-256-gcm';
  keyVersion: string;
  iv: string;
  authTag: string;
  ciphertext: string;
  updatedAt: string;
}

export interface SecretRotationResult {
  rotatedFields: number;
  previousKeyVersions: string[];
  activeKeyVersion: string;
  encryptedSecrets: Record<string, EncryptedSecretEnvelope>;
}

const KEY_VERSION_PATTERN = /^v[1-9]\d{0,3}$/;
const MIN_RAW_KEY_LENGTH = 32;

@Injectable()
export class CredentialCryptoService {
  constructor(private readonly config: ConfigService) {}

  isMasterKeyConfigured(): boolean {
    const activeVersion = this.getActiveKeyVersion();
    return this.resolveRawKeyForVersion(activeVersion) !== null;
  }

  getActiveKeyVersion(): string {
    const configured = this.config
      .get<string>('CREDENTIALS_ACTIVE_KEY_VERSION')
      ?.trim();
    if (configured && KEY_VERSION_PATTERN.test(configured)) {
      return configured;
    }
    return 'v1';
  }

  getConfiguredKeyVersions(): string[] {
    const versions: string[] = [];
    for (let index = 1; index <= 20; index += 1) {
      const version = `v${index}`;
      if (this.resolveRawKeyForVersion(version) !== null) {
        versions.push(version);
      }
    }
    return versions;
  }

  encryptSecret(
    plaintext: string,
    context: {
      tenantId: string;
      category: string;
      providerKey: string;
      fieldName: string;
    },
  ): EncryptedSecretEnvelope {
    const trimmed = plaintext.trim();
    if (!trimmed) {
      throw new BadRequestException(
        'O valor da credencial não pode ser vazio.',
      );
    }

    const keyVersion = this.getActiveKeyVersion();
    const derivedKey = this.requireDerivedKey(keyVersion);
    const iv = randomBytes(12);
    const aad = this.buildAad(context, keyVersion);

    const cipher = createCipheriv('aes-256-gcm', derivedKey, iv, {
      authTagLength: 16,
    });
    cipher.setAAD(aad);

    const encrypted = Buffer.concat([
      cipher.update(trimmed, 'utf8'),
      cipher.final(),
    ]);
    const authTag = cipher.getAuthTag();

    return {
      algorithm: 'aes-256-gcm',
      keyVersion,
      iv: iv.toString('base64'),
      authTag: authTag.toString('base64'),
      ciphertext: encrypted.toString('base64'),
      updatedAt: new Date().toISOString(),
    };
  }

  decryptSecret(
    envelope: EncryptedSecretEnvelope,
    context: {
      tenantId: string;
      category: string;
      providerKey: string;
      fieldName: string;
    },
  ): string {
    if (
      !envelope ||
      envelope.algorithm !== 'aes-256-gcm' ||
      typeof envelope.keyVersion !== 'string' ||
      typeof envelope.iv !== 'string' ||
      typeof envelope.authTag !== 'string' ||
      typeof envelope.ciphertext !== 'string'
    ) {
      throw new BadRequestException('Envelope criptográfico inválido.');
    }

    const derivedKey = this.requireDerivedKey(envelope.keyVersion);
    const iv = Buffer.from(envelope.iv, 'base64');
    const authTag = Buffer.from(envelope.authTag, 'base64');
    const ciphertext = Buffer.from(envelope.ciphertext, 'base64');

    if (iv.length !== 12 || authTag.length !== 16 || ciphertext.length === 0) {
      throw new BadRequestException(
        'Parâmetros de autenticação AES-256-GCM inválidos.',
      );
    }

    const aad = this.buildAad(context, envelope.keyVersion);
    try {
      const decipher = createDecipheriv('aes-256-gcm', derivedKey, iv, {
        authTagLength: 16,
      });
      decipher.setAAD(aad);
      decipher.setAuthTag(authTag);
      const decrypted = Buffer.concat([
        decipher.update(ciphertext),
        decipher.final(),
      ]);
      return decrypted.toString('utf8');
    } catch {
      throw new BadRequestException(
        'Falha na verificação de integridade ou descriptografia da credencial.',
      );
    }
  }

  rotateSecretsMap(
    encryptedSecrets: Record<string, EncryptedSecretEnvelope>,
    context: {
      tenantId: string;
      category: string;
      providerKey: string;
    },
  ): SecretRotationResult {
    const activeKeyVersion = this.getActiveKeyVersion();
    this.requireDerivedKey(activeKeyVersion);

    const nextSecrets: Record<string, EncryptedSecretEnvelope> = {};
    const previousVersions = new Set<string>();
    let rotatedFields = 0;

    for (const [fieldName, envelope] of Object.entries(encryptedSecrets)) {
      if (!envelope || typeof envelope !== 'object') continue;
      previousVersions.add(envelope.keyVersion);
      const plaintext = this.decryptSecret(envelope, {
        ...context,
        fieldName,
      });
      nextSecrets[fieldName] = this.encryptSecret(plaintext, {
        ...context,
        fieldName,
      });
      if (envelope.keyVersion !== activeKeyVersion) {
        rotatedFields += 1;
      } else {
        // Re-encrypting with fresh IV on explicit rotation also counts as rotated
        rotatedFields += 1;
      }
    }

    return {
      rotatedFields,
      previousKeyVersions: Array.from(previousVersions),
      activeKeyVersion,
      encryptedSecrets: nextSecrets,
    };
  }

  maskSecret(value: string): string {
    const trimmed = value.trim();
    if (!trimmed) return '';
    if (trimmed.length < 8) {
      return '********';
    }

    const knownPrefixMatch = trimmed.match(
      /^(sk-proj-|sk-live-|sk-test-|sk-|pk_live_|pk_test_|rk_live_|rk_test_|whsec_|gsk_|AIza|EAA)/,
    );
    const suffix = trimmed.slice(-4);
    if (knownPrefixMatch) {
      const prefix = knownPrefixMatch[1];
      if (trimmed.length > prefix.length + 6) {
        return `${prefix}****${suffix}`;
      }
    }

    const genericPrefix = trimmed.slice(0, 3);
    if (/^[A-Za-z0-9_-]{3}$/.test(genericPrefix) && trimmed.length >= 12) {
      return `${genericPrefix}****${suffix}`;
    }
    return `****${suffix}`;
  }

  private buildAad(
    context: {
      tenantId: string;
      category: string;
      providerKey: string;
      fieldName: string;
    },
    keyVersion: string,
  ): Buffer {
    return Buffer.from(
      [
        'treinador-ruan-cred-v1',
        context.tenantId,
        context.category,
        context.providerKey,
        context.fieldName,
        keyVersion,
      ].join(':'),
      'utf8',
    );
  }

  private requireDerivedKey(keyVersion: string): Buffer {
    if (!KEY_VERSION_PATTERN.test(keyVersion)) {
      throw new BadRequestException(
        `Versão de chave criptográfica inválida: ${keyVersion}.`,
      );
    }

    const rawKey = this.resolveRawKeyForVersion(keyVersion);
    if (!rawKey) {
      throw new ServiceUnavailableException(
        'Armazenamento de credenciais bloqueado: nenhuma chave mestra (' +
          `CREDENTIALS_MASTER_KEY_${keyVersion.toUpperCase()} ou CREDENTIALS_MASTER_KEY` +
          ') está configurada fora do banco de dados. ' +
          "Instruções: gere uma chave segura de 32 bytes (ex.: node -e \"console.log(require('crypto').randomBytes(32).toString('hex'))\") " +
          'e defina CREDENTIALS_MASTER_KEY no ambiente ou Secret Manager antes de salvar credenciais.',
      );
    }

    const derived = hkdfSync(
      'sha256',
      Buffer.from(rawKey, 'utf8'),
      Buffer.from('treinador-ruan-business:credential-vault:salt:v1', 'utf8'),
      Buffer.from(`aes-256-gcm:${keyVersion}`, 'utf8'),
      32,
    );
    return Buffer.from(derived);
  }

  private resolveRawKeyForVersion(keyVersion: string): string | null {
    const versionedEnvName = `CREDENTIALS_MASTER_KEY_${keyVersion.toUpperCase()}`;
    const versionedValue = this.config.get<string>(versionedEnvName)?.trim();
    if (versionedValue) {
      if (versionedValue.length < MIN_RAW_KEY_LENGTH) {
        throw new ServiceUnavailableException(
          `Chave mestra ${versionedEnvName} inválida: deve possuir no mínimo ${MIN_RAW_KEY_LENGTH} caracteres de alta entropia.`,
        );
      }
      return versionedValue;
    }

    if (keyVersion === 'v1') {
      const primaryValue = this.config
        .get<string>('CREDENTIALS_MASTER_KEY')
        ?.trim();
      if (primaryValue) {
        if (primaryValue.length < MIN_RAW_KEY_LENGTH) {
          throw new ServiceUnavailableException(
            `Chave mestra CREDENTIALS_MASTER_KEY inválida: deve possuir no mínimo ${MIN_RAW_KEY_LENGTH} caracteres de alta entropia.`,
          );
        }
        return primaryValue;
      }
    }

    return null;
  }
}
