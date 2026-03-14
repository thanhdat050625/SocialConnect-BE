import { HttpException, HttpStatus } from '@nestjs/common';

export class CustomException extends HttpException {
  constructor(statusCode: HttpStatus, code: string, message: string) {
    super(
      {
        success: false,
        code,
        message,
        error: { code, message },
      },
      statusCode,
    );
  }
}
