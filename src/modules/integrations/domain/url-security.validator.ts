import { BadRequestException } from '@nestjs/common';
import { isIP } from 'node:net';

export interface UrlValidationOptions {
  fieldName?: string;
  allowHttpInDev?: boolean;
  nodeEnv?: string;
  allowedHostnames?: readonly string[];
}

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'metadata.google.internal',
  'metadata.goog',
  'metadata',
  'instance-data',
  'kubernetes.default',
  'kubernetes.default.svc',
]);

const BLOCKED_TLD_SUFFIXES = [
  '.localhost',
  '.local',
  '.internal',
  '.lan',
  '.home',
  '.corp',
  '.localdomain',
  '.intranet',
];

export function validateExternalEndpointUrl(
  rawUrl: string,
  options: UrlValidationOptions = {},
): string {
  const label = options.fieldName ?? 'URL';
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    throw new BadRequestException(`${label} é obrigatória.`);
  }

  const trimmed = rawUrl.trim();
  if (trimmed.length > 2048) {
    throw new BadRequestException(
      `${label} excede o tamanho máximo de 2048 caracteres.`,
    );
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new BadRequestException(`${label} possui formato inválido.`);
  }

  if (parsed.username || parsed.password) {
    throw new BadRequestException(
      `${label} não pode conter credenciais embutidas (userinfo).`,
    );
  }

  const allowHttp =
    options.allowHttpInDev === true &&
    options.nodeEnv !== undefined &&
    options.nodeEnv !== 'production';

  if (
    parsed.protocol !== 'https:' &&
    !(allowHttp && parsed.protocol === 'http:')
  ) {
    throw new BadRequestException(
      `${label} deve utilizar protocolo seguro HTTPS.`,
    );
  }

  const rawHostname = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!rawHostname) {
    throw new BadRequestException(`${label} deve conter um hostname válido.`);
  }

  if (BLOCKED_HOSTNAMES.has(rawHostname)) {
    throw new BadRequestException(
      `Proteção SSRF: ${label} aponta para um host interno ou de metadados bloqueado.`,
    );
  }

  if (
    BLOCKED_TLD_SUFFIXES.some(
      (suffix) =>
        rawHostname === suffix.slice(1) || rawHostname.endsWith(suffix),
    )
  ) {
    throw new BadRequestException(
      `Proteção SSRF: ${label} aponta para domínio de rede interna não permitido.`,
    );
  }

  if (/^(0x[0-9a-f]+|0[0-7]+|\d+)$/i.test(rawHostname)) {
    throw new BadRequestException(
      `Proteção SSRF: ${label} utiliza representação numérica de IP não permitida.`,
    );
  }

  const ipVersion = isIP(rawHostname);
  if (ipVersion === 4) {
    if (isBlockedIpv4(rawHostname)) {
      throw new BadRequestException(
        `Proteção SSRF: ${label} aponta para endereço IPv4 privado, loopback ou metadata bloqueado.`,
      );
    }
  } else if (ipVersion === 6) {
    if (isBlockedIpv6(rawHostname)) {
      throw new BadRequestException(
        `Proteção SSRF: ${label} aponta para endereço IPv6 privado, loopback ou metadata bloqueado.`,
      );
    }
  }

  if (
    options.allowedHostnames &&
    options.allowedHostnames.length > 0 &&
    !options.allowedHostnames.some(
      (allowed) => rawHostname === allowed.toLowerCase(),
    )
  ) {
    throw new BadRequestException(
      `${label} deve pertencer a um dos domínios homologados (${options.allowedHostnames.join(', ')}).`,
    );
  }

  return parsed.toString();
}

function isBlockedIpv4(ip: string): boolean {
  const parts = ip.split('.').map((part) => Number(part));
  if (
    parts.length !== 4 ||
    parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)
  ) {
    return true;
  }
  const [a, b, c] = parts;

  // 0.0.0.0/8 (current network)
  if (a === 0) return true;
  // 10.0.0.0/8 (private RFC 1918)
  if (a === 10) return true;
  // 100.64.0.0/10 (Carrier-Grade NAT & Alibaba Cloud metadata 100.100.100.200)
  if (a === 100 && b >= 64 && b <= 127) return true;
  // 127.0.0.0/8 (loopback)
  if (a === 127) return true;
  // 169.254.0.0/16 (link-local & AWS/GCP/Azure IMDS 169.254.169.254)
  if (a === 169 && b === 254) return true;
  // 172.16.0.0/12 (private RFC 1918)
  if (a === 172 && b >= 16 && b <= 31) return true;
  // 192.0.0.0/24 and 192.0.2.0/24 (TEST-NET-1)
  if (a === 192 && b === 0 && (c === 0 || c === 2)) return true;
  // 192.168.0.0/16 (private RFC 1918)
  if (a === 192 && b === 168) return true;
  // 198.18.0.0/15 (benchmarking) and 198.51.100.0/24 (TEST-NET-2)
  if (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100)))
    return true;
  // 203.0.113.0/24 (TEST-NET-3)
  if (a === 203 && b === 0 && c === 113) return true;
  // 224.0.0.0/4 (multicast) and 240.0.0.0/4 (reserved/broadcast)
  if (a >= 224) return true;

  return false;
}

function isBlockedIpv6(ip: string): boolean {
  const normalized = ip.toLowerCase();
  if (normalized === '::' || normalized === '::1') return true;
  // Unique Local Addresses fc00::/7 (fc00:: - fdff::, includes AWS IMDSv2 fd00:ec2::254)
  if (/^f[cd][0-9a-f]{0,2}:/i.test(normalized)) return true;
  // Link-local fe80::/10
  if (/^fe[89ab][0-9a-f]:/i.test(normalized)) return true;
  // Multicast ff00::/8
  if (normalized.startsWith('ff')) return true;

  // IPv4-mapped IPv6 ::ffff:x.x.x.x or ::ffff:xxxx:xxxx
  if (normalized.startsWith('::ffff:')) {
    const tail = normalized.slice('::ffff:'.length);
    if (isIP(tail) === 4) {
      return isBlockedIpv4(tail);
    }
    const hexMatch = tail.match(/^([0-9a-f]{1,4}):([0-9a-f]{1,4})$/i);
    if (hexMatch) {
      const high = parseInt(hexMatch[1], 16);
      const low = parseInt(hexMatch[2], 16);
      const ipv4 = `${(high >> 8) & 0xff}.${high & 0xff}.${(low >> 8) & 0xff}.${low & 0xff}`;
      return isBlockedIpv4(ipv4);
    }
    return true;
  }

  return false;
}
