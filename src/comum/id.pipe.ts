import { NotFoundException, PipeTransform } from '@nestjs/common';

const MAIOR_INTEIRO_DO_BANCO = 2_147_483_647;

/**
 * ID numérico da URL (:id). Um ID que não é número (ou fora do intervalo de `integer`) não pode
 * existir, então responde 404, como um ID que não é do usuário.
 */
export class IdPipe implements PipeTransform<string, number> {
  transform(valor: string): number {
    if (!/^\d{1,10}$/.test(valor)) throw new NotFoundException('Não encontrado.');
    const id = Number(valor);
    if (id < 1 || id > MAIOR_INTEIRO_DO_BANCO) throw new NotFoundException('Não encontrado.');
    return id;
  }
}
