import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ServeStaticModule } from '@nestjs/serve-static';
import { validateEnv } from './config/env.js';
import { InvoicesModule } from './invoices/invoices.module.js';
import { SystemModule } from './system/system.module.js';

const frontendDist = join(import.meta.dirname, '..', '..', 'frontend', 'dist');

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '../.env'],
      validate: validateEnv,
    }),
    ...(existsSync(frontendDist)
      ? [
          ServeStaticModule.forRoot({
            rootPath: frontendDist,
            exclude: /^\/api(\/|$)/,
          }),
        ]
      : []),
    InvoicesModule,
    SystemModule,
  ],
})
export class AppModule {}
