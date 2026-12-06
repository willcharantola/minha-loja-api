import { Global, Module } from '@nestjs/common';
import { ConsoleEmailService } from './console-email.service.js';
import { EmailService } from './email.service.js';

/** Injete `EmailService`. Para trocar de provedor, troque apenas o useClass abaixo. */
@Global()
@Module({
  providers: [{ provide: EmailService, useClass: ConsoleEmailService }],
  exports: [EmailService],
})
export class EmailModule {}
