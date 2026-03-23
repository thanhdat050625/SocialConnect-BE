import 'reflect-metadata';
import { RequestMethod, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ENV_VARS } from './constants/env.constants';
import { HttpExceptionFilter } from './core/common/filters/http-exception.filter';
import { LoggingInterceptor } from './core/common/interceptors/logging.interceptor';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  // Keep compatibility with FE route GET /videos while other APIs stay under /api.
  app.setGlobalPrefix('api', {
    exclude: [{ path: 'videos', method: RequestMethod.GET }],
  });
  app.enableCors();
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalFilters(new HttpExceptionFilter());
  app.useGlobalInterceptors(new LoggingInterceptor());
  // await app.listen(Number(process.env[ENV_VARS.PORT] ?? 3000));
  // await app.listen(Number(process.env[ENV_VARS.PORT]) || 3000, '0.0.0.0');
  await app.listen(Number(process.env[ENV_VARS.PORT]) || 3000, '0.0.0.0');
}
bootstrap();
