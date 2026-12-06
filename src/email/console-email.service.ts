import { Injectable, Logger } from '@nestjs/common';
import { DadosCodigoRecuperacao, EmailService } from './email.service.js';

/** Implementação de desenvolvimento: não envia nada, só registra o conteúdo no log da API. */
@Injectable()
export class ConsoleEmailService extends EmailService {
  private readonly logger = new Logger('E-mail (simulado)');

  enviarCodigoRecuperacao({ para, codigo, validadeMinutos }: DadosCodigoRecuperacao): Promise<void> {
    this.logger.log(
      `Para: ${para} | Código de recuperação de senha: ${codigo} (válido por ${validadeMinutos} min)`,
    );
    return Promise.resolve();
  }
}
