import 'dotenv/config';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { neon } from '@neondatabase/serverless';

async function main() {
  const appUrl = process.env.DATABASE_URL;
  const migrationUrl = process.env.MIGRATION_DATABASE_URL || appUrl;
  if (!appUrl || !migrationUrl) throw new Error('Configure DATABASE_URL e a conexão direta em MIGRATION_DATABASE_URL.');
  const application = new URL(appUrl);
  const migration = new URL(migrationUrl);
  if (migration.hostname.includes('-pooler')) throw new Error('A migração exige uma conexão direta, sem -pooler.');
  if (application.hostname.replace('-pooler.', '.') !== migration.hostname || application.pathname !== migration.pathname) {
    throw new Error('A conexão de migração não corresponde ao banco configurado para a aplicação.');
  }
  const script = await readFile(resolve('scripts/migrations/20261202_sessoes_e_vinculos.sql'), 'utf8');
  const statements = script.replace(/--[^\n]*/g, '').split(';').map(value => value.trim()).filter(Boolean);
  const sql = neon(migrationUrl);
  await sql.transaction(statements.map(statement => sql(statement)));
  console.log('Migração de sessões e vínculos aplicada com sucesso.');
}

main().catch(error => { console.error('Falha na migração:', error.message); process.exitCode = 1; });
