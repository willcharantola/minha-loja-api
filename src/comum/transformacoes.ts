import { Transform } from 'class-transformer';

/** Tira espaços das pontas de strings. */
export const aparar = () =>
  Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value));

/** Tira espaços das pontas e transforma texto vazio em null (para campos opcionais que podem ser limpos). */
export const apararOuNulo = () =>
  Transform(({ value }: { value: unknown }) => {
    if (typeof value !== 'string') return value;
    const texto = value.trim();
    return texto === '' ? null : texto;
  });

/** Valor em reais vindo como string: "18.90". Até 8 dígitos inteiros (decimal(10,2)). */
export const FORMATO_DINHEIRO = /^\d{1,8}(\.\d{1,2})?$/;

/** "18.9" -> "18.90" (o Prisma devolve Decimal; a API sempre responde com 2 casas). */
export function dinheiro(valor: { toFixed(casas: number): string } | null): string | null {
  return valor === null ? null : valor.toFixed(2);
}
