import { ValidationPipe } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import { join } from 'node:path';
import {
  buildCorsOptions,
  createCorsPreflightGuard,
  parseCorsAllowedOrigins,
} from '../shared/infrastructure/http/cors-policy';
import {
  isOpenApiDocsEnabled,
  setupOpenApiDocumentation,
} from '../shared/infrastructure/http/openapi-document';
import { RequestContextMiddleware } from '../shared/presentation/middleware/request-context.middleware';

export const API_GLOBAL_PREFIX = 'api/v1';

export interface HttpBootstrapOptions {
  nodeEnv: string;
  trustProxyHops: number;
  corsAllowedOrigins: string[];
  corsAllowCredentials: boolean;
  openApiDocsEnabled: boolean;
}

interface ConfigReader {
  get<T = string>(key: string): T | undefined;
}

export function resolveHttpBootstrapOptions(
  config: ConfigReader,
): HttpBootstrapOptions {
  const nodeEnv = config.get<string>('NODE_ENV') ?? 'development';
  return {
    nodeEnv,
    trustProxyHops: Number(config.get<string>('TRUST_PROXY_HOPS') ?? 0),
    corsAllowedOrigins: parseCorsAllowedOrigins(
      config.get<string>('CORS_ALLOWED_ORIGINS'),
      nodeEnv,
    ),
    corsAllowCredentials:
      config.get<string>('CORS_ALLOW_CREDENTIALS') === 'true',
    openApiDocsEnabled: isOpenApiDocsEnabled(
      nodeEnv,
      config.get<string>('OPENAPI_DOCS_ENABLED'),
    ),
  };
}

/**
 * Single HTTP pipeline shared by `main.ts` and the e2e suite, so tests
 * exercise exactly the middleware order used in runtime.
 */
export function configureApplication(
  app: NestExpressApplication,
  options: HttpBootstrapOptions,
): void {
  app.set('trust proxy', options.trustProxyHops);
  app.setGlobalPrefix(API_GLOBAL_PREFIX);
  // Security headers must run before static assets so HTML, JS and CSS
  // receive the same protections as API responses. Local HTTP previews (for
  // example, Safari on a phone over Wi-Fi) must not upgrade assets to HTTPS.
  // Keep the upgrade directive enabled in production, where HTTPS is required.
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          upgradeInsecureRequests: options.nodeEnv === 'production' ? [] : null,
        },
      },
    }),
  );
  app.use(createCorsPreflightGuard(options.corsAllowedOrigins));
  app.enableCors(
    buildCorsOptions(options.corsAllowedOrigins, options.corsAllowCredentials),
  );
  app.useStaticAssets(join(process.cwd(), 'public'));
  const requestContextMiddleware = new RequestContextMiddleware();
  app.use(requestContextMiddleware.use.bind(requestContextMiddleware));
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: false },
    }),
  );
  if (options.openApiDocsEnabled) {
    setupOpenApiDocumentation(app, API_GLOBAL_PREFIX);
  }
}
