import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const origins = [
  ...(process.env.WEB_ORIGINS ?? 'http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000')
    .split(',')
    .map((origin) => origin.trim()),
  process.env.FRONTEND_URL,
].filter(Boolean);

app.enableCors({
  origin: origins,
  credentials: true,
});
  await app.listen(process.env.PORT ?? 3000);
}

void bootstrap().catch((error: unknown) => {
  console.error('API startup failed:', error);
  process.exitCode = 1;
});