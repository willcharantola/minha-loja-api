import { BadRequestException, ValidationError, ValidationPipe } from '@nestjs/common';
import type { ErroCampo } from './filtro-excecoes.filter.js';

function achatarErros(erros: ValidationError[], prefixo = ''): ErroCampo[] {
  return erros.flatMap((erro) => {
    const campo = prefixo ? `${prefixo}.${erro.property}` : erro.property;
    const proprios: ErroCampo[] = erro.constraints
      ? [
          {
            campo,
            mensagens: Object.entries(erro.constraints).map(([regra, mensagem]) =>
              regra === 'whitelistValidation' ? 'Campo não permitido.' : mensagem,
            ),
          },
        ]
      : [];
    return [...proprios, ...achatarErros(erro.children ?? [], campo)];
  });
}

/**
 * ValidationPipe global. As mensagens vêm dos decorators dos DTOs (escritas em português)
 * e são devolvidas no formato { statusCode, message, erros: [{ campo, mensagens }] }.
 */
export function criarValidacaoPipe(): ValidationPipe {
  return new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    validationError: { target: false, value: false },
    exceptionFactory: (erros) =>
      new BadRequestException({
        message: 'Verifique os dados informados.',
        erros: achatarErros(erros),
      }),
  });
}
