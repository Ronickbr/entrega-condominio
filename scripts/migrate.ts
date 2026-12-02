import 'dotenv/config';
import { neon } from '@neondatabase/serverless';
import fs from 'fs';
import path from 'path';

async function runMigrations() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    console.error('❌ DATABASE_URL não configurada no .env');
    process.exit(1);
  }
  const sql = neon(databaseUrl);
  try {
    const schemaPath = path.join(__dirname, '01-schema.sql');
    let schema = fs.readFileSync(schemaPath, 'utf-8');
    // remover comentários de linha simples
    schema = schema.replace(/--[^\n]*/g, '');
    // split por ; mas respeitar $$ ... $$
    const parts: string[] = [];
    let buf = '';
    let inDollar = false;
    let dollarTag = '';
    for (let i = 0; i < schema.length; i++) {
      const ch = schema[i];
      if (!inDollar && schema.startsWith('$$', i)) {
        inDollar = true;
        buf += '$$';
        i += 1;
        continue;
      }
      if (inDollar) {
        buf += ch;
        if (schema.startsWith('$$', i)) {
          inDollar = false;
          i += 1;
        }
        continue;
      }
      if (ch === ';') {
        const t = buf.trim();
        if (t.length > 0) parts.push(t);
        buf = '';
      } else {
        buf += ch;
      }
    }
    const last = buf.trim();
    if (last.length > 0) parts.push(last);

    console.log(`📦 Executando ${parts.length} statements...`);
    let ok = 0, fail = 0;
    for (let i = 0; i < parts.length; i++) {
      try {
        await sql(parts[i]);
        ok++;
      } catch (err: any) {
        const m = err?.message || String(err);
        if (m.includes('already exists') || m.includes('duplicate') || err?.code === '42710') {
          console.log(`⚠️  ${i + 1} já existe`);
        } else {
          fail++;
          console.error(`❌ Erro ${i + 1}:`, m.substring(0, 160));
        }
      }
    }
    console.log(`✅ ${ok} ok, ❌ ${fail} falhas`);
    if (fail > 0) {
      process.exitCode = 1;
      console.error('Migração concluída com falhas; revise os erros antes de continuar.');
    } else {
      console.log('🎉 Migração concluída!');
    }
  } catch (error: any) {
    console.error('❌ Erro na migração:', error.message || error);
    process.exit(1);
  }
}
runMigrations();
