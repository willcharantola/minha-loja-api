import 'dotenv/config';
import { defineConfig } from 'prisma/config';

// O Prisma CLI só é usado para introspecção (`prisma db pull`) e geração do client.
// A introspecção usa o usuário master, porque o usuário da API (minhaloja_api) não enxerga
// todas as tabelas (ex.: sistema.administrador). Não usamos `prisma migrate`: os arquivos
// em database/ são a fonte da verdade.
export default defineConfig({
  schema: 'prisma/schema.prisma',
  datasource: {
    url: process.env['DATABASE_URL_MASTER'] ?? process.env['DATABASE_URL'],
  },
});
