/**
 * Cria o banco executando, em ordem, os arquivos numerados de database/ com o psql.
 *
 * Uso:
 *   npm run db:init                       -> executa todos os arquivos (01, 02, 03...)
 *   npm run db:init -- --a-partir-de=03   -> executa só do arquivo 03 em diante
 *
 * Variáveis (lidas do .env): DATABASE_URL_MASTER, DB_SENHA_API, DB_SENHA_ADMIN
 * e, opcionalmente, PSQL_PATH (caminho completo do psql, se ele não estiver no PATH).
 *
 * Roda direto no Node (>= 22.18), sem compilação: `node scripts/db-init.ts`.
 */
import 'dotenv/config';
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

const PASTA_DATABASE = resolve(import.meta.dirname, '..', 'database');

function falhar(mensagem: string): never {
  console.error(`\n[db:init] ${mensagem}\n`);
  process.exit(1);
}

function variavelObrigatoria(nome: string): string {
  const valor = process.env[nome]?.trim();
  if (!valor) falhar(`A variável ${nome} não está definida no .env.`);
  return valor;
}

function psqlFunciona(caminho: string): boolean {
  const r = spawnSync(caminho, ['--version'], { encoding: 'utf8' });
  return r.status === 0;
}

/** Procura o psql: PSQL_PATH -> PATH -> instalações padrão do PostgreSQL no Windows. */
function encontrarPsql(): string {
  const configurado = process.env.PSQL_PATH?.trim();
  if (configurado) {
    if (!psqlFunciona(configurado)) falhar(`PSQL_PATH aponta para um psql inválido: ${configurado}`);
    return configurado;
  }
  if (psqlFunciona('psql')) return 'psql';

  if (process.platform === 'win32') {
    const base = join(process.env.ProgramFiles ?? 'C:\\Program Files', 'PostgreSQL');
    if (existsSync(base)) {
      const versoes = readdirSync(base)
        .filter((v) => /^\d+(\.\d+)?$/.test(v))
        .sort((a, b) => Number(b) - Number(a));
      for (const versao of versoes) {
        const candidato = join(base, versao, 'bin', 'psql.exe');
        if (existsSync(candidato) && psqlFunciona(candidato)) return candidato;
      }
    }
  }
  falhar(
    'Não encontrei o psql. Instale o cliente do PostgreSQL ou informe o caminho em PSQL_PATH ' +
      '(ex.: C:\\Program Files\\PostgreSQL\\17\\bin\\psql.exe).',
  );
}

function lerArgumentoAPartirDe(): number {
  const arg = process.argv.find((a) => a.startsWith('--a-partir-de='));
  if (!arg) return 0;
  const numero = Number(arg.split('=')[1]);
  if (!Number.isInteger(numero) || numero < 0) falhar(`Valor inválido em ${arg}.`);
  return numero;
}

function main(): void {
  const urlMaster = variavelObrigatoria('DATABASE_URL_MASTER');
  const senhaApi = variavelObrigatoria('DB_SENHA_API');
  const senhaAdmin = variavelObrigatoria('DB_SENHA_ADMIN');
  const aPartirDe = lerArgumentoAPartirDe();
  const psql = encontrarPsql();

  const arquivos = readdirSync(PASTA_DATABASE)
    .filter((nome) => /^\d+_.+\.sql$/i.test(nome))
    .filter((nome) => Number.parseInt(nome, 10) >= aPartirDe)
    .sort((a, b) => Number.parseInt(a, 10) - Number.parseInt(b, 10));

  if (arquivos.length === 0) falhar('Nenhum arquivo .sql para executar.');

  console.log(`[db:init] psql: ${psql}`);
  for (const arquivo of arquivos) {
    console.log(`[db:init] Executando ${arquivo}...`);
    const resultado = spawnSync(
      psql,
      [
        urlMaster,
        '--no-psqlrc',
        '--quiet',
        '-v',
        'ON_ERROR_STOP=1',
        '-v',
        `senha_api=${senhaApi}`,
        '-v',
        `senha_admin=${senhaAdmin}`,
        '-f',
        join(PASTA_DATABASE, arquivo),
      ],
      {
        stdio: 'inherit',
        // Os arquivos são UTF-8; sem isto o psql do Windows usa a página de código do console
        // e grava acentos errados ("CrÃ©dito").
        env: { ...process.env, PGCLIENTENCODING: 'UTF8' },
      },
    );
    if (resultado.error) falhar(`Erro ao executar o psql: ${resultado.error.message}`);
    if (resultado.status !== 0) falhar(`Falha em ${arquivo}. Nada depois dele foi executado.`);
  }
  console.log('[db:init] Banco criado com sucesso.');
}

main();
