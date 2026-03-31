import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { Response } from 'express';

@Catch(HttpException)
export class HttpExceptionFilter implements ExceptionFilter {
  catch(exception: HttpException, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const status = exception.getStatus();
    const exceptionResponse = exception.getResponse() as unknown;

    if (
      typeof exceptionResponse === 'object' &&
      exceptionResponse !== null &&
      'success' in exceptionResponse &&
      (exceptionResponse as { success?: boolean }).success === false &&
      'error' in exceptionResponse
    ) {
      response.status(status).json(exceptionResponse);
      return;
    }

    const defaultMessage = exception.message || 'Unexpected error';
    const message =
      typeof exceptionResponse === 'string'
        ? exceptionResponse
        : Array.isArray((exceptionResponse as { message?: unknown })?.message)
          ? String(
              (exceptionResponse as { message?: unknown[] }).message?.[0] ??
                defaultMessage,
            )
          : String(
              (exceptionResponse as { message?: unknown })?.message ??
                defaultMessage,
            );

    response.status(status).json({
      success: false,
      code:
        status === HttpStatus.BAD_REQUEST ? 'VALIDATION_ERROR' : 'SYSTEM_ERROR',
      message,
      error: {
        code:
          status === HttpStatus.BAD_REQUEST
            ? 'VALIDATION_ERROR'
            : 'SYSTEM_ERROR',
        message,
      },
    });
  }
}
