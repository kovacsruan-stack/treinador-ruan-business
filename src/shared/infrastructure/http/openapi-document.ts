import { RequestMethod, type INestApplication } from '@nestjs/common';
import {
  GUARDS_METADATA,
  METHOD_METADATA,
  PATH_METADATA,
} from '@nestjs/common/constants';
import { ModulesContainer } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import type {
  OpenAPIObject,
  OperationObject,
  ParameterObject,
} from '@nestjs/swagger';
import { createLoopbackOnlyMiddleware } from '../../presentation/http/loopback-request';

/** Swagger UI and raw document are served outside the `api/v1` prefix. */
export const OPENAPI_UI_PATH = 'api/docs';
export const OPENAPI_JSON_PATH = 'api/docs-json';

export const OPENAPI_SECURITY = {
  internalApiKey: 'internal-api-key',
  catalogAdminKey: 'catalog-admin-key',
  adminRole: 'admin-role',
} as const;

const HTTP_METHODS = [
  'get',
  'post',
  'put',
  'patch',
  'delete',
  'head',
  'options',
] as const;

const TAG_RULES: ReadonlyArray<readonly [RegExp, string]> = [
  [/^\/health/, 'Saúde'],
  [/^\/admin\/catalog/, 'Catálogo — administração'],
  [/^\/admin/, 'Painel administrativo (somente local)'],
  [/^\/(products|protocols)/, 'Catálogo — administração'],
  [/^\/checkout/, 'Checkout'],
  [/^\/internal\/leads/, 'Leads — interno'],
  [/^\/leads/, 'Leads'],
  [/^\/internal\/whatsapp/, 'WhatsApp — interno'],
  [/^\/marketing\/meta/, 'Meta Marketing'],
  [/^\/triage/, 'Triagem'],
  [/^\/webhooks\/stripe/, 'Webhooks — Stripe'],
  [/^\/webhooks\/whatsapp/, 'Webhooks — WhatsApp'],
];

/**
 * Docs are on by default outside production. In production they are served
 * only when OPENAPI_DOCS_ENABLED=true; in every environment access is limited
 * to direct loopback connections (same policy as the admin panel).
 */
export function isOpenApiDocsEnabled(
  nodeEnv: string | undefined,
  flag: string | undefined,
): boolean {
  if (flag === 'true') return true;
  if (flag === 'false') return false;
  return (nodeEnv ?? 'development') !== 'production';
}

export function toOpenApiPath(...segments: string[]): string {
  const joined =
    '/' +
    segments
      .map((segment) => segment.replace(/^\/+|\/+$/g, ''))
      .filter(Boolean)
      .join('/');
  return joined.replace(/:([A-Za-z0-9_]+)/g, '{$1}');
}

/** Map of `METHOD /path` to the guard class names protecting that route. */
export type RouteGuardIndex = Map<string, string[]>;

export function routeKey(method: string, path: string): string {
  return method.toUpperCase() + ' ' + path;
}

function asPathList(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(String);
  if (typeof value === 'string') return [value];
  return [''];
}

function guardNames(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((guard: unknown) => {
      if (typeof guard === 'function') return guard.name;
      if (guard && typeof guard === 'object') return guard.constructor.name;
      return '';
    })
    .filter(Boolean);
}

/**
 * Reads the real guard metadata of every registered controller so the
 * document's security requirements can never drift from the enforced ones.
 */
export function collectRouteGuards(
  app: INestApplication,
  globalPrefix: string,
): RouteGuardIndex {
  const index: RouteGuardIndex = new Map();
  const container = app.get(ModulesContainer, { strict: false });

  for (const moduleRef of container.values()) {
    for (const wrapper of moduleRef.controllers.values()) {
      const metatype = wrapper.metatype as
        | (abstract new (...args: never[]) => unknown)
        | null
        | undefined;
      if (typeof metatype !== 'function') continue;

      const basePaths = asPathList(
        Reflect.getMetadata(PATH_METADATA, metatype) as unknown,
      );
      const classGuards = guardNames(
        Reflect.getMetadata(GUARDS_METADATA, metatype) as unknown,
      );
      const prototype = metatype.prototype as Record<string, unknown>;

      for (const property of Object.getOwnPropertyNames(prototype)) {
        if (property === 'constructor') continue;
        const handler = prototype[property];
        if (typeof handler !== 'function') continue;
        const method = Reflect.getMetadata(METHOD_METADATA, handler) as
          | RequestMethod
          | undefined;
        if (method === undefined) continue;

        const handlerGuards = guardNames(
          Reflect.getMetadata(GUARDS_METADATA, handler) as unknown,
        );
        const methodName = RequestMethod[method];
        for (const base of basePaths) {
          for (const path of asPathList(
            Reflect.getMetadata(PATH_METADATA, handler) as unknown,
          )) {
            index.set(
              routeKey(methodName, toOpenApiPath(globalPrefix, base, path)),
              [...classGuards, ...handlerGuards],
            );
          }
        }
      }
    }
  }
  return index;
}

function addResponse(
  operation: OperationObject,
  status: string,
  description: string,
): void {
  if (operation.responses[status]) return;
  operation.responses[status] = {
    description,
    content: {
      'application/json': {
        schema: { $ref: '#/components/schemas/ErrorResponse' },
      },
    },
  };
}

function addHeaderParameter(
  operation: OperationObject,
  name: string,
  description: string,
): void {
  const parameters = (operation.parameters ?? []) as ParameterObject[];
  if (parameters.some((item) => item.in === 'header' && item.name === name)) {
    return;
  }
  parameters.push({
    name,
    in: 'header',
    required: true,
    description,
    schema: { type: 'string' },
  });
  operation.parameters = parameters;
}

function addSecurity(operation: OperationObject, scheme: string): void {
  const security = operation.security ?? [];
  if (!security.some((requirement) => scheme in requirement)) {
    security.push({ [scheme]: [] });
  }
  operation.security = security;
}

export function enrichOpenApiDocument(
  document: OpenAPIObject,
  guardIndex: RouteGuardIndex,
  globalPrefix: string,
): OpenAPIObject {
  const prefixPath = toOpenApiPath(globalPrefix);
  document.components = document.components ?? {};
  document.components.schemas = {
    ...(document.components.schemas ?? {}),
    ErrorResponse: {
      type: 'object',
      required: ['statusCode', 'message'],
      properties: {
        statusCode: { type: 'integer', example: 400 },
        message: {
          oneOf: [
            { type: 'string' },
            { type: 'array', items: { type: 'string' } },
          ],
        },
        error: { type: 'string', example: 'Bad Request' },
      },
    },
  };
  for (const [path, pathItem] of Object.entries(document.paths)) {
    const relative = path.startsWith(prefixPath)
      ? path.slice(prefixPath.length) || '/'
      : path;
    const tag =
      TAG_RULES.find(([pattern]) => pattern.test(relative))?.[1] ?? 'Outros';

    for (const method of HTTP_METHODS) {
      const operation = pathItem[method];
      if (!operation) continue;
      operation.responses = operation.responses ?? {};
      operation.tags = [tag];

      const guards = guardIndex.get(routeKey(method, path)) ?? [];
      if (guards.includes('InternalApiKeyGuard')) {
        addSecurity(operation, OPENAPI_SECURITY.internalApiKey);
        addResponse(operation, '401', 'Chave interna ausente ou inválida.');
      }
      if (guards.includes('CatalogAdminGuard')) {
        addSecurity(operation, OPENAPI_SECURITY.catalogAdminKey);
        addResponse(
          operation,
          '401',
          'Chave administrativa do catálogo ausente ou inválida.',
        );
      }
      if (guards.includes('AdminRbacGuard')) {
        addSecurity(operation, OPENAPI_SECURITY.adminRole);
      }
      if (
        guards.includes('AdminLocalAccessGuard') ||
        guards.includes('AdminRbacGuard')
      ) {
        addResponse(
          operation,
          '403',
          'Acesso negado: somente conexões locais diretas e perfil RBAC suficiente.',
        );
      }
      if (guards.includes('DistributedRateLimitGuard')) {
        addResponse(
          operation,
          '429',
          'Limite de requisições excedido (cabeçalhos RateLimit-* e Retry-After).',
        );
      }
      if (method === 'post' || method === 'put' || method === 'patch') {
        addResponse(
          operation,
          '400',
          'Payload inválido (validação estrita com whitelist e forbidNonWhitelisted).',
        );
      }
      if (relative.startsWith('/webhooks/stripe') && method === 'post') {
        addHeaderParameter(
          operation,
          'stripe-signature',
          'Assinatura HMAC do Stripe, verificada com STRIPE_WEBHOOK_SECRET e tolerância de timestamp contra replay.',
        );
      }
      if (relative.startsWith('/webhooks/whatsapp') && method === 'post') {
        addHeaderParameter(
          operation,
          'x-hub-signature-256',
          'Assinatura HMAC-SHA256 da Meta, verificada com META_APP_SECRET.',
        );
      }
    }
  }
  return document;
}

export function buildOpenApiDocument(
  app: INestApplication,
  globalPrefix: string,
): OpenAPIObject {
  const config = new DocumentBuilder()
    .setTitle('Treinador Ruan Business API')
    .setDescription(
      'API REST da plataforma Treinador Ruan Business. Rotas públicas são consumidas pelas páginas servidas na mesma origem; rotas internas exigem x-internal-api-key (integrações servidor-a-servidor como n8n); o painel administrativo aceita somente conexões locais diretas. Nenhum segredo é retornado pelas respostas.',
    )
    .setVersion('v1')
    .addApiKey(
      { type: 'apiKey', in: 'header', name: 'x-internal-api-key' },
      OPENAPI_SECURITY.internalApiKey,
    )
    .addApiKey(
      { type: 'apiKey', in: 'header', name: 'x-catalog-admin-key' },
      OPENAPI_SECURITY.catalogAdminKey,
    )
    .addApiKey(
      {
        type: 'apiKey',
        in: 'header',
        name: 'x-admin-role',
        description:
          'Perfil RBAC do painel local: VIEWER, AUDITOR, OPERATOR, ADMIN ou SUPER_ADMIN.',
      },
      OPENAPI_SECURITY.adminRole,
    )
    .build();

  const document = SwaggerModule.createDocument(app, config);
  return enrichOpenApiDocument(
    document,
    collectRouteGuards(app, globalPrefix),
    globalPrefix,
  );
}

export function setupOpenApiDocumentation(
  app: INestApplication,
  globalPrefix: string,
): void {
  const localOnly = createLoopbackOnlyMiddleware(
    'A documentação da API aceita somente conexões locais diretas.',
  );
  app.use('/' + OPENAPI_UI_PATH, localOnly);
  app.use('/' + OPENAPI_JSON_PATH, localOnly);

  SwaggerModule.setup(
    OPENAPI_UI_PATH,
    app,
    () => buildOpenApiDocument(app, globalPrefix),
    {
      useGlobalPrefix: false,
      jsonDocumentUrl: OPENAPI_JSON_PATH,
      raw: ['json'],
      customSiteTitle: 'Treinador Ruan Business â€” API',
      // Never persist API keys typed into the UI in localStorage.
      swaggerOptions: { persistAuthorization: false },
    },
  );
}
