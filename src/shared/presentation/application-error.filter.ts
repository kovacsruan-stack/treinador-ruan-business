import { ArgumentsHost, Catch, ExceptionFilter } from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import { ApplicationError } from '../domain/application-error';

@Catch(ApplicationError)
export class ApplicationErrorFilter implements ExceptionFilter {
  constructor(private readonly httpAdapterHost: HttpAdapterHost) {}

  catch(exception: ApplicationError, host: ArgumentsHost): void {
    const { httpAdapter } = this.httpAdapterHost;
    const ctx = host.switchToHttp();
    httpAdapter.reply(
      ctx.getResponse(),
      {
        statusCode: exception.statusCode,
        error: exception.errorCode,
        message: exception.message,
      },
      exception.statusCode,
    );
  }
}
