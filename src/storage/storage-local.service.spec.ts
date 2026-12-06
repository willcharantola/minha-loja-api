import { ConfigService } from '@nestjs/config';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PASTA_UPLOADS, StorageLocalService } from './storage-local.service.js';
import { validarChave } from './storage.service.js';

const config = new ConfigService({ API_URL: 'http://localhost:3001/' });
const storage = new StorageLocalService(config as never);
const PREFIXO_TESTE = 'negocios/teste-unitario';

describe('validarChave', () => {
  it.each(['negocios/1/produtos/abc.webp', 'negocios/10/logo/x_y-z.png'])('aceita %s', (chave) => {
    expect(() => validarChave(chave)).not.toThrow();
  });

  it.each(['../segredo', 'negocios/../../etc', '/absoluta', 'com espaço.png', 'a\\b', 'negocios//x'])(
    'recusa %s',
    (chave) => {
      expect(() => validarChave(chave)).toThrow();
    },
  );
});

describe('StorageLocalService', () => {
  afterAll(async () => {
    await storage.removerPorPrefixo(PREFIXO_TESTE);
  });

  it('monta URL pública e recupera a chave a partir dela', () => {
    const url = storage.urlPublica('negocios/1/logo/a.png');
    expect(url).toBe('http://localhost:3001/uploads/negocios/1/logo/a.png');
    expect(storage.chaveDaUrl(url)).toBe('negocios/1/logo/a.png');
    expect(storage.chaveDaUrl('https://outro.com/uploads/x.png')).toBeNull();
  });

  it('devolve instruções de envio pela própria API', async () => {
    const instrucoes = await storage.prepararUpload('negocios/1/logo/a.png', 'image/png');
    expect(instrucoes).toMatchObject({
      driver: 'local',
      metodo: 'PUT',
      incluirCredenciais: true,
      urlUpload: 'http://localhost:3001/api/uploads/local/negocios/1/logo/a.png',
      headers: { 'Content-Type': 'image/png' },
    });
  });

  it('grava, remove e remove por prefixo', async () => {
    const chave = `${PREFIXO_TESTE}/produtos/foto.png`;
    await storage.salvar(chave, Buffer.from('conteudo'));
    const caminho = join(PASTA_UPLOADS, chave);
    expect(readFileSync(caminho, 'utf8')).toBe('conteudo');

    await storage.removerPorPrefixo(PREFIXO_TESTE);
    expect(existsSync(caminho)).toBe(false);
  });
});
