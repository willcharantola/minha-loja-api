export interface DadosCodigoRecuperacao {
  para: string;
  nome: string;
  codigo: string;
  validadeMinutos: number;
}

/**
 * Envio de e-mails. O serviço real (Amazon SES, Resend...) ainda não foi definido;
 * por enquanto a implementação é ConsoleEmailService.
 */
export abstract class EmailService {
  abstract enviarCodigoRecuperacao(dados: DadosCodigoRecuperacao): Promise<void>;
}
