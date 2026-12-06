import { escolherSlugLivre, FORMATO_SLUG, gerarSlugBase, TAMANHO_MAXIMO_SLUG } from './slug.js';

describe('gerarSlugBase', () => {
  it.each([
    ['Thethê Forminhas', 'thethe-forminhas'],
    ['  Doces & Salgados da Vó  ', 'doces-salgados-da-vo'],
    ['Açaí  Ç---Ñ', 'acai-c-n'],
    ['!!!', 'loja'],
    ['ÁÉÍÓÚ 123', 'aeiou-123'],
  ])('%s -> %s', (texto, esperado) => {
    expect(gerarSlugBase(texto)).toBe(esperado);
  });

  it('respeita o formato do banco e deixa espaço para sufixo', () => {
    const slug = gerarSlugBase('Uma empresa com um nome muito muito muito muito comprido demais');
    expect(slug).toMatch(FORMATO_SLUG);
    expect(slug.length).toBeLessThanOrEqual(44);
  });
});

describe('escolherSlugLivre', () => {
  it('usa a base quando está livre', () => {
    expect(escolherSlugLivre('doces', [])).toBe('doces');
  });

  it('adiciona -2, -3... quando já existe', () => {
    expect(escolherSlugLivre('doces', ['doces'])).toBe('doces-2');
    expect(escolherSlugLivre('doces', ['doces', 'doces-2', 'doces-3'])).toBe('doces-4');
  });

  it('não escolhe slug reservado', () => {
    expect(escolherSlugLivre('admin', [])).toBe('admin-2');
    expect(escolherSlugLivre('app', ['app-2'])).toBe('app-3');
  });

  it('nunca passa do tamanho da coluna', () => {
    const base = 'a'.repeat(44);
    expect(escolherSlugLivre(base, [base]).length).toBeLessThanOrEqual(TAMANHO_MAXIMO_SLUG);
  });
});
