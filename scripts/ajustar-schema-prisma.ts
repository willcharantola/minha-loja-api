/**
 * Corrige o prisma/schema.prisma depois da introspecção (`prisma db pull`).
 * Executado automaticamente por `npm run prisma:pull`.
 *
 * Por quê: o índice único PARCIAL `uq_imagem_principal` (no máximo uma imagem principal por
 * produto) é introspectado como `@unique` em `imagem_produto.id_produto`. Com isso o Prisma
 * passa a tratar produto -> imagens como 1:1, quando na verdade é 1:N. Removemos o atributo
 * do schema do Prisma; a regra continua garantida pelo banco.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const CAMINHO = resolve(import.meta.dirname, '..', 'prisma', 'schema.prisma');
const CABECALHO =
  '// Gerado por introspecção (`npm run prisma:pull`) a partir do banco criado pelos arquivos de\n' +
  '// database/. NÃO edite os modelos à mão: altere o banco com um novo arquivo SQL numerado e rode\n' +
  '// a introspecção de novo. Ajustes automáticos: scripts/ajustar-schema-prisma.ts\n\n';

let schema = readFileSync(CAMINHO, 'utf8').replace(/\r\n/g, '\n');

const indiceParcial = /(id_produto\s+Int)\s+@unique\(map: "uq_imagem_principal", where: raw\("principal"\)\)/;
schema = schema.replace(indiceParcial, '$1');

const relacaoUmParaUm = /(\n\s+imagem_produto\s+)imagem_produto\?/;
schema = schema.replace(relacaoUmParaUm, '$1imagem_produto[]');

if (!/imagem_produto\s+imagem_produto\[\]/.test(schema)) {
  console.error(
    '[ajustar-schema-prisma] Não encontrei a relação produto -> imagem_produto. Revise o script.',
  );
  process.exit(1);
}

if (!schema.startsWith('// Gerado por introspecção')) schema = CABECALHO + schema;

writeFileSync(CAMINHO, schema);
console.log('[ajustar-schema-prisma] schema.prisma ajustado.');
