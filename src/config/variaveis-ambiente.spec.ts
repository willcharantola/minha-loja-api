import { DriverStorage, validarVariaveisAmbiente } from './variaveis-ambiente.js';

const MINIMO = { DATABASE_URL: 'postgresql://x', JWT_SECRET: 'x'.repeat(32) };

describe('validarVariaveisAmbiente', () => {
  it('aplica valores padrão e converte tipos', () => {
    const v = validarVariaveisAmbiente({ ...MINIMO, PORT: '4000' });
    expect(v.PORT).toBe(4000);
    expect(v.STORAGE_DRIVER).toBe(DriverStorage.Local);
    expect(v.WEB_URL).toBe('http://localhost:3000');
  });

  it('exige DATABASE_URL', () => {
    expect(() => validarVariaveisAmbiente({ JWT_SECRET: MINIMO.JWT_SECRET })).toThrow(/DATABASE_URL/);
  });

  it('trata variável vazia como ausente', () => {
    expect(() => validarVariaveisAmbiente({ ...MINIMO, DATABASE_URL: '' })).toThrow(/DATABASE_URL/);
  });

  it('exige JWT_SECRET longo', () => {
    expect(() => validarVariaveisAmbiente({ ...MINIMO, JWT_SECRET: 'curto' })).toThrow(/32 caracteres/);
  });

  it('exige as variáveis do S3 quando STORAGE_DRIVER=s3', () => {
    expect(() => validarVariaveisAmbiente({ ...MINIMO, STORAGE_DRIVER: 's3' })).toThrow(/S3_BUCKET/);
  });
});
