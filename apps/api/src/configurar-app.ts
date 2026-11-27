import { INestApplication } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';

/** Foto de perfil: JPEG já reduzido no navegador. Acima disso → 413. */
export const LIMITE_FOTO = '200kb';

/** Configuração comum ao main.ts e aos testes e2e. */
export function configurarApp(app: INestApplication): void {
  app.use(cookieParser());
  // Só a foto de perfil manda image/jpeg; JSON segue com o parser padrão.
  (app as NestExpressApplication).useBodyParser('raw', {
    type: 'image/jpeg',
    limit: LIMITE_FOTO,
  });
}
