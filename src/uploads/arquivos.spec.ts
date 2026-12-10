import { BadRequestException } from '@nestjs/common';
import type { StorageService } from '../storage/storage.service.js';
import { conteudoConfereComTipo, FinalidadeArquivo } from './arquivos.js';
import { ArquivosService } from './arquivos.service.js';

const BASE = 'http://localhost:3001/uploads/';
const storage = {
  chaveDaUrl: (url: string) => (url.startsWith(BASE) ? url.slice(BASE.length) : null),
  remover: vi.fn().mockResolvedValue(undefined),
};
const servico = new ArquivosService(storage as unknown as StorageService);

describe('conteudoConfereComTipo', () => {
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]);
  const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0]);
  const webp = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBPVP8 ')]);
  const html = Buffer.from('<html><script>alert(1)</script></html>');

  it('reconhece a assinatura de cada formato', () => {
    expect(conteudoConfereComTipo(png, 'image/png')).toBe(true);
    expect(conteudoConfereComTipo(jpg, 'image/jpeg')).toBe(true);
    expect(conteudoConfereComTipo(webp, 'image/webp')).toBe(true);
  });

  it('recusa conteúdo que não é do tipo declarado', () => {
    expect(conteudoConfereComTipo(html, 'image/png')).toBe(false);
    expect(conteudoConfereComTipo(jpg, 'image/png')).toBe(false);
    expect(conteudoConfereComTipo(png, 'image/webp')).toBe(false);
  });
});

describe('ArquivosService', () => {
  it('gera chaves na pasta do negócio, com a extensão do tipo', () => {
    expect(servico.novaChave(7, FinalidadeArquivo.Produto, 'image/webp')).toMatch(
      /^negocios\/7\/produtos\/[0-9a-f-]{36}\.webp$/,
    );
    expect(servico.novaChave(7, FinalidadeArquivo.Logo, 'image/png')).toMatch(/^negocios\/7\/logo\/.+\.png$/);
  });

  it('aceita só URLs nossas, da pasta certa do próprio negócio', () => {
    const ok = `${BASE}negocios/7/produtos/a.jpg`;
    expect(servico.validarUrl(ok, 7, FinalidadeArquivo.Produto, 'url_imagem')).toBe(ok);

    const invalidas = [
      `${BASE}negocios/8/produtos/a.jpg`, // outro negócio
      `${BASE}negocios/7/logo/a.jpg`, // outra pasta
      `${BASE}negocios/7/produtos/sub/a.jpg`, // subpasta
      'https://site-qualquer.com/negocios/7/produtos/a.jpg', // fora do armazenamento
    ];
    for (const url of invalidas) {
      expect(() => servico.validarUrl(url, 7, FinalidadeArquivo.Produto, 'url_imagem')).toThrow(
        BadRequestException,
      );
    }
  });

  it('remove só arquivos nossos e não falha se o armazenamento falhar', async () => {
    storage.remover.mockRejectedValueOnce(new Error('fora do ar'));
    await expect(servico.removerPorUrl(`${BASE}negocios/7/logo/a.png`)).resolves.toBeUndefined();
    await servico.removerPorUrl('https://outro.com/x.png');
    await servico.removerPorUrl(null);
    expect(storage.remover).toHaveBeenCalledTimes(1);
  });
});
