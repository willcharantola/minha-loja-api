import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DriverStorage, type VariaveisAmbiente } from '../config/variaveis-ambiente.js';
import { StorageLocalService } from './storage-local.service.js';
import { StorageS3Service } from './storage-s3.service.js';
import { StorageService } from './storage.service.js';

/** Injete `StorageService`; o driver concreto é escolhido por STORAGE_DRIVER. */
@Global()
@Module({
  providers: [
    {
      provide: StorageService,
      inject: [ConfigService],
      useFactory: (config: ConfigService<VariaveisAmbiente, true>): StorageService =>
        config.get('STORAGE_DRIVER', { infer: true }) === DriverStorage.S3
          ? new StorageS3Service(config)
          : new StorageLocalService(config),
    },
  ],
  exports: [StorageService],
})
export class StorageModule {}
