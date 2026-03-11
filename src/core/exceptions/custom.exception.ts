/* eslint-disable prettier/prettier */
import { HttpException, HttpStatus } from '@nestjs/common';

export class CustomException extends HttpException {
  constructor(
    status: HttpStatus,
    errorCode: string,
    message: string,
  ) {
    super({ errorCode, message }, status);
  }
}
