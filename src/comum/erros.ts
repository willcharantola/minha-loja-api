import { BadRequestException, ConflictException, HttpException } from '@nestjs/common';

type ExcecaoComCorpo = new (corpo: object) => HttpException;

/** Erro ligado a um campo do formulário: o front mostra a mensagem embaixo do campo. */
export function erroDeCampo(
  campo: string,
  mensagem: string,
  Excecao: ExcecaoComCorpo = BadRequestException,
): HttpException {
  return new Excecao({ message: mensagem, erros: [{ campo, mensagens: [mensagem] }] });
}

export const conflitoDeCampo = (campo: string, mensagem: string) =>
  erroDeCampo(campo, mensagem, ConflictException);
