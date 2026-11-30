import {
  PrismaClient,
  ProtocolVersionStatus,
  ProtocolReviewStatus,
} from '@prisma/client';
import { getProtocolClassification } from '../src/modules/catalog/domain/protocol-classification';
import { getProtocolSessionMuscleMap } from '../src/modules/catalog/domain/protocol-session-muscle-map';

const prisma = new PrismaClient();
const REQUIRED_PRODUCT_CODE = 'TREINO-ESSENCIAL';
const ALLOWED_MFIT_HOSTS = new Set([
  'desafio.mfitpersonal.com.br',
  'secureupload.mfitpersonal.com.br',
]);

type Finding = {
  severity: 'BLOCKER' | 'WARNING' | 'INFO';
  code: string;
  message: string;
  subject?: string;
};

function isSafeMfitUrl(value: string | null | undefined): boolean {
  if (!value) return false;
  try {
    const url = new URL(value);
    return (
      url.protocol === 'https:' &&
      ALLOWED_MFIT_HOSTS.has(url.hostname.toLowerCase()) &&
      !url.username &&
      !url.password &&
      !url.port
    );
  } catch {
    return false;
  }
}

async function main(): Promise<void> {
  const findings: Finding[] = [];
  const product = await prisma.product.findUnique({
    where: { code: REQUIRED_PRODUCT_CODE },
    include: {
      protocols: { include: { protocol: true } },
      seriesAccess: {
        include: {
          series: {
            include: {
              versions: {
                orderBy: { version: 'desc' },
                select: {
                  id: true,
                  version: true,
                  status: true,
                  reviewStatus: true,
                  isCurrent: true,
                  mfitAccessUrl: true,
                  legacyProtocol: {
                    select: { code: true, trainingSplit: true },
                  },
                },
              },
            },
          },
        },
      },
    },
  });

  if (!product) {
    findings.push({
      severity: 'BLOCKER',
      code: 'ESSENTIAL_PRODUCT_MISSING',
      message: 'Produto Treino Essencial não encontrado.',
    });
  } else {
    if (product.status !== 'ACTIVE') {
      findings.push({
        severity: 'BLOCKER',
        code: 'ESSENTIAL_PRODUCT_NOT_ACTIVE',
        message:
          'Produto está em ' +
          product.status +
          '; precisa de ativação comercial explícita.',
        subject: product.code,
      });
    }
    if (product.billingType !== 'ONE_TIME') {
      findings.push({
        severity: 'BLOCKER',
        code: 'ESSENTIAL_BILLING_TYPE_INVALID',
        message:
          'O Treino Essencial precisa usar cobrança única no lançamento inicial.',
        subject: product.code,
      });
    }
    if (product.currency.trim().toUpperCase() !== 'BRL') {
      findings.push({
        severity: 'BLOCKER',
        code: 'ESSENTIAL_CURRENCY_INVALID',
        message: 'A moeda do Treino Essencial precisa ser BRL.',
        subject: product.code,
      });
    }
    if (!product.stripePriceId) {
      findings.push({
        severity: 'BLOCKER',
        code: 'ESSENTIAL_STRIPE_PRICE_MISSING',
        message:
          'O produto ainda não possui um Price ID Stripe vinculado para homologação.',
        subject: product.code,
      });
    }
    if (product.price.lessThanOrEqualTo(0)) {
      findings.push({
        severity: 'BLOCKER',
        code: 'ESSENTIAL_INVALID_PRICE',
        message: 'Preço precisa ser maior que zero.',
        subject: product.code,
      });
    }
    if (product.protocols.length === 0 && product.seriesAccess.length === 0) {
      findings.push({
        severity: 'BLOCKER',
        code: 'ESSENTIAL_HAS_NO_PROTOCOLS',
        message:
          'Nenhum protocolo ou trilha está vinculado ao Treino Essencial.',
        subject: product.code,
      });
    }
    if (product.protocols.length > 0) {
      findings.push({
        severity: 'WARNING',
        code: 'LEGACY_PROTOCOL_LINKS_PRESENT',
        message:
          'Vínculos legados ProductProtocol precisam ser revisados; o fluxo atual de acesso usa versões.',
        subject: product.code,
      });
    }

    for (const access of product.seriesAccess) {
      const versions = access.series.versions;
      const currentPublished = versions.filter(
        (version) =>
          version.isCurrent &&
          version.status === ProtocolVersionStatus.PUBLISHED &&
          version.reviewStatus === ProtocolReviewStatus.APPROVED &&
          isSafeMfitUrl(version.mfitAccessUrl),
      );
      if (currentPublished.length !== 1) {
        findings.push({
          severity: 'BLOCKER',
          code: 'SERIES_WITHOUT_SINGLE_PUBLISHED_VERSION',
          message:
            'Série ' +
            access.series.code +
            ' não possui exatamente uma versão atual, publicada, aprovada e com URL MFIT segura.',
          subject: access.series.code,
        });
      }
      const legacy = versions.find((version) => version.legacyProtocol);
      const classification = getProtocolClassification(access.series.code);
      const sessionMap = getProtocolSessionMuscleMap(access.series.code);
      if (!classification || !sessionMap) {
        findings.push({
          severity: 'BLOCKER',
          code: 'PROTOCOL_METADATA_MISSING',
          message: 'Classificação técnica ou mapa de sessões ausente.',
          subject: access.series.code,
        });
        continue;
      }
      if (
        legacy?.legacyProtocol?.trainingSplit &&
        legacy.legacyProtocol.trainingSplit !== classification.trainingSplit
      ) {
        findings.push({
          severity: 'BLOCKER',
          code: 'CLASSIFICATION_SPLIT_MISMATCH',
          message:
            'Banco (' +
            legacy.legacyProtocol.trainingSplit +
            ') diverge da classificação (' +
            classification.trainingSplit +
            ').',
          subject: access.series.code,
        });
      }
      if (sessionMap.trainingSplit !== classification.trainingSplit) {
        findings.push({
          severity: 'BLOCKER',
          code: 'SESSION_MAP_SPLIT_MISMATCH',
          message:
            'Mapa (' +
            sessionMap.trainingSplit +
            ') diverge da classificação (' +
            classification.trainingSplit +
            ').',
          subject: access.series.code,
        });
      }
      if (sessionMap.sessions.length !== classification.sessionCount) {
        findings.push({
          severity: 'BLOCKER',
          code: 'SESSION_COUNT_MISMATCH',
          message:
            'Mapa tem ' +
            sessionMap.sessions.length +
            ' sessões; classificação declara ' +
            classification.sessionCount +
            '.',
          subject: access.series.code,
        });
      }
      if (sessionMap.sessions.some((session) => session.reviewRequired)) {
        findings.push({
          severity: 'WARNING',
          code: 'SESSION_MAPPING_REQUIRES_COACH_REVIEW',
          message:
            'Mapeamento muscular ainda exige homologação antes de distribuição semanal automática.',
          subject: access.series.code,
        });
      }
    }
  }

  const allProtocols = await prisma.protocol.findMany({
    orderBy: { code: 'asc' },
    select: {
      code: true,
      status: true,
      reviewStatus: true,
      trainingSplit: true,
      mfitAccessUrl: true,
      versions: {
        select: {
          status: true,
          reviewStatus: true,
          isCurrent: true,
          mfitAccessUrl: true,
        },
      },
    },
  });

  for (const protocol of allProtocols) {
    const classification = getProtocolClassification(protocol.code);
    const map = getProtocolSessionMuscleMap(protocol.code);
    if (!classification || !map) {
      findings.push({
        severity: 'BLOCKER',
        code: 'LEGACY_PROTOCOL_METADATA_MISSING',
        message: 'Protocolo não possui classificação ou mapa de sessões.',
        subject: protocol.code,
      });
      continue;
    }
    if (
      protocol.trainingSplit &&
      protocol.trainingSplit !== classification.trainingSplit
    ) {
      findings.push({
        severity: 'BLOCKER',
        code: 'LEGACY_SPLIT_MISMATCH',
        message:
          'Banco (' +
          protocol.trainingSplit +
          ') diverge da classificação (' +
          classification.trainingSplit +
          ').',
        subject: protocol.code,
      });
    }
    if (map.trainingSplit !== classification.trainingSplit) {
      findings.push({
        severity: 'BLOCKER',
        code: 'MAP_SPLIT_MISMATCH',
        message:
          'Mapa (' +
          map.trainingSplit +
          ') diverge da classificação (' +
          classification.trainingSplit +
          ').',
        subject: protocol.code,
      });
    }
    if (map.sessions.length !== classification.sessionCount) {
      findings.push({
        severity: 'BLOCKER',
        code: 'MAP_SESSION_COUNT_MISMATCH',
        message:
          'Mapa tem ' +
          map.sessions.length +
          ' sessões; classificação declara ' +
          classification.sessionCount +
          '.',
        subject: protocol.code,
      });
    }
    if (protocol.status !== 'ACTIVE' || protocol.reviewStatus !== 'APPROVED') {
      findings.push({
        severity: 'BLOCKER',
        code: 'LEGACY_PROTOCOL_NOT_ACTIVE_AND_APPROVED',
        message: 'Protocolo legado não está ativo e aprovado.',
        subject: protocol.code,
      });
    }
    const eligibleVersions = protocol.versions.filter(
      (version) =>
        version.status === ProtocolVersionStatus.PUBLISHED &&
        version.reviewStatus === ProtocolReviewStatus.APPROVED &&
        version.isCurrent &&
        isSafeMfitUrl(version.mfitAccessUrl),
    );
    if (eligibleVersions.length !== 1) {
      findings.push({
        severity: 'BLOCKER',
        code: 'PROTOCOL_WITHOUT_SINGLE_ELIGIBLE_VERSION',
        message:
          'Protocolo não possui exatamente uma versão atual, publicada, aprovada e com URL MFIT segura.',
        subject: protocol.code,
      });
    }
    if (map.sessions.some((session) => session.reviewRequired)) {
      findings.push({
        severity: 'WARNING',
        code: 'PROTOCOL_SESSION_MAP_NOT_HOMOLOGATED',
        message: 'Mapa muscular contém sessões pendentes de homologação.',
        subject: protocol.code,
      });
    }
    if (!isSafeMfitUrl(protocol.mfitAccessUrl)) {
      findings.push({
        severity: 'WARNING',
        code: 'LEGACY_MFIT_URL_INVALID',
        message: 'URL MFIT legada ausente ou fora do domínio HTTPS permitido.',
        subject: protocol.code,
      });
    }
  }

  const summary = {
    mode: 'READ_ONLY_DRY_RUN',
    product: product
      ? {
          code: product.code,
          status: product.status,
          linkedLegacyProtocols: product.protocols.length,
          linkedSeries: product.seriesAccess.length,
        }
      : null,
    protocolCount: allProtocols.length,
    protocolStatusCounts: allProtocols.reduce<Record<string, number>>(
      (acc, protocol) => {
        acc[protocol.status] = (acc[protocol.status] ?? 0) + 1;
        return acc;
      },
      {},
    ),
    versionStatusCounts: allProtocols
      .flatMap((protocol) => protocol.versions)
      .reduce<Record<string, number>>((acc, version) => {
        const key =
          version.status +
          '/' +
          version.reviewStatus +
          '/' +
          (version.isCurrent ? 'CURRENT' : 'NOT_CURRENT');
        acc[key] = (acc[key] ?? 0) + 1;
        return acc;
      }, {}),
    findings,
    totals: {
      blockers: findings.filter((item) => item.severity === 'BLOCKER').length,
      warnings: findings.filter((item) => item.severity === 'WARNING').length,
      info: findings.filter((item) => item.severity === 'INFO').length,
    },
    publicationPerformed: false,
    databaseWrites: 0,
  };

  process.stdout.write(JSON.stringify(summary, null, 2) + '\n');
  if (summary.totals.blockers > 0) process.exitCode = 2;
}

main()
  .catch((error: unknown) => {
    const message =
      error instanceof Error ? error.message : 'Erro desconhecido';
    process.stderr.write('Preflight falhou: ' + message + '\n');
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
