import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { STATUS_CODES } from 'node:http';
import type { Response } from 'express';

/** Formato único de erro da API. */
export interface RespostaErro {
  statusCode: number;
  message: string;
  erros?: ErroCampo[];
}

export interface ErroCampo {
  campo: string;
  mensagens: string[];
}

const MENSAGENS_PADRAO: Record<number, string> = {
  400: 'Requisição inválida.',
  401: 'Você precisa entrar na sua conta.',
  403: 'Você não tem permissão para fazer isso.',
  404: 'Não encontrado.',
  405: 'Método não permitido.',
  409: 'Conflito com dados existentes.',
  413: 'O arquivo enviado é grande demais.',
  415: 'Tipo de arquivo não suportado.',
  422: 'Não foi possível processar os dados enviados.',
  429: 'Muitas tentativas. Aguarde um pouco e tente novamente.',
  500: 'Ocorreu um erro inesperado. Tente novamente em instantes.',
  503: 'Serviço temporariamente indisponível.',
};

function mensagemPadrao(status: number): string {
  return MENSAGENS_PADRAO[status] ?? MENSAGENS_PADRAO[status >= 500 ? 500 : 400];
}

/** Mensagens geradas pelo próprio Nest/Express, em inglês, que trocamos pela padrão. */
function ehMensagemInternaEmIngles(mensagem: string, status: number): boolean {
  return (
    mensagem === STATUS_CODES[status] ||
    /^Cannot (GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS) /.test(mensagem) ||
    mensagem.startsWith('ThrottlerException') ||
    mensagem.startsWith('Unexpected token') ||
    mensagem.endsWith('is not valid JSON')
  );
}

interface ErroPrisma {
  code: string;
}

function ehErroPrisma(e: unknown): e is ErroPrisma {
  return (
    typeof e === 'object' &&
    e !== null &&
    'code' in e &&
    typeof (e as ErroPrisma).code === 'string' &&
    /^P\d{4}$/.test((e as ErroPrisma).code)
  );
}

@Catch()
export class FiltroExcecoes implements ExceptionFilter {
  private readonly logger = new Logger(FiltroExcecoes.name);

  catch(excecao: unknown, host: ArgumentsHost): void {
    const resposta = host.switchToHttp().getResponse<Response>();
    const corpo = this.montarCorpo(excecao);
    resposta.status(corpo.statusCode).json(corpo);
  }

  private montarCorpo(excecao: unknown): RespostaErro {
    if (excecao instanceof HttpException) {
      const statusCode = excecao.getStatus();
      const conteudo = excecao.getResponse();
      let message: string;
      let erros: ErroCampo[] | undefined;

      if (typeof conteudo === 'string') {
        message = conteudo;
      } else {
        const obj = conteudo as { message?: unknown; erros?: ErroCampo[] };
        message = Array.isArray(obj.message)
          ? obj.message.join(' ')
          : typeof obj.message === 'string'
            ? obj.message
            : '';
        erros = obj.erros;
      }

      if (!message || ehMensagemInternaEmIngles(message, statusCode)) {
        message = mensagemPadrao(statusCode);
      }
      return erros ? { statusCode, message, erros } : { statusCode, message };
    }

    if (ehErroPrisma(excecao)) {
      if (excecao.code === 'P2002') {
        return { statusCode: HttpStatus.CONFLICT, message: 'Já existe um registro com esses dados.' };
      }
      if (excecao.code === 'P2025') {
        return { statusCode: HttpStatus.NOT_FOUND, message: mensagemPadrao(404) };
      }
    }

    this.logger.error(excecao instanceof Error ? excecao.stack : String(excecao));
    return { statusCode: HttpStatus.INTERNAL_SERVER_ERROR, message: mensagemPadrao(500) };
  }
}
