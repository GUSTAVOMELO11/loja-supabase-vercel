import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import postgres from 'postgres';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const identity = JSON.parse(await fs.readFile(path.join(root, 'standalone/identity.json'), 'utf8'));
const protectedHosts = JSON.parse(await fs.readFile(path.join(root, 'standalone/protected-backends.json'), 'utf8'));
const adoptTemplate = process.argv.includes('--adopt-base-template');
if (!process.argv.includes('--apply')) throw new Error('Use npm run db:setup somente no projeto NOVO e vazio.');
const target = new URL(process.env.SUPABASE_URL || 'https://missing.invalid');
const ref = target.hostname.match(/^([a-z0-9]+)\.supabase\.co$/)?.[1];
if (!ref || protectedHosts.includes(target.hostname)) throw new Error('SUPABASE_URL deve identificar o projeto NOVO. A loja original é bloqueada.');
const connection = new URL(process.env.DATABASE_URL || 'postgres://missing.invalid');
const username = decodeURIComponent(connection.username);
if (!(connection.hostname === `db.${ref}.supabase.co` || (connection.hostname.endsWith('.pooler.supabase.com') && username === `postgres.${ref}`))) throw new Error('DATABASE_URL deve pertencer ao mesmo projeto Supabase NOVO.');
const db = postgres(connection.href, { ssl: 'require', max: 1, prepare: false, connect_timeout: 15 });
try {
  await db.begin(async sql => {
    await sql`SELECT pg_advisory_xact_lock(hashtext('standalone-shop-bootstrap'))`;
    const existing = await sql`SELECT tablename FROM pg_tables WHERE schemaname='public' ORDER BY tablename`;
    const adopting = existing.length > 0;
    if (adopting) {
      if (!process.argv.includes('--adopt-empty-schema') && !adoptTemplate) throw new Error('O banco já contém estrutura. Revise a base antes de usar --adopt-empty-schema ou --adopt-base-template.');
      const baseFiles = (await fs.readdir(path.join(root, 'drizzle/migrations'))).filter(f => /^000[0-7]_.*\.sql$/.test(f));
      const expected = new Set();
      for (const file of baseFiles) {
        const body = await fs.readFile(path.join(root, 'drizzle/migrations', file), 'utf8');
        for (const match of body.matchAll(/CREATE TABLE(?: IF NOT EXISTS)? public\.(\w+)/gi)) expected.add(match[1]);
      }
      if (existing.length !== expected.size || existing.some(t => !expected.has(t.tablename))) throw new Error('Estrutura existente diferente da base esperada: instalação recusada.');
      for (const table of existing) {
        const quoted = '"public"."' + table.tablename.replaceAll('"', '""') + '"';
        const count = await sql.unsafe('SELECT count(*)::int AS n FROM ' + quoted);
        if (adoptTemplate && table.tablename === 'user_roles') continue;
        if (adoptTemplate && table.tablename === 'internal_job_tokens' && count[0].n <= 1) continue;
        if (adoptTemplate && table.tablename === 'store_settings') {
          const stores = await sql`SELECT id,slug FROM public.store_settings`;
          if (stores.length <= 1 && stores.every(s => s.id === identity.store_id && s.slug === identity.store_slug)) continue;
        }
        if (count[0].n !== 0) throw new Error('Instalação recusada: há dados no projeto. Nenhuma linha será apagada.');
      }
    }
    await sql.unsafe('CREATE SCHEMA IF NOT EXISTS extensions; CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;');
    const directory = path.join(root, 'drizzle/migrations');
    const files = (await fs.readdir(directory)).filter(f => /^\d+_.*\.sql$/.test(f)).sort();
    for (const file of files) {
      if (adopting && Number(file.slice(0, 4)) < 8) continue;
      let body = await fs.readFile(path.join(directory, file), 'utf8');
      if (adopting && file.startsWith('0008_')) body = body.replace('CREATE FUNCTION', 'CREATE OR REPLACE FUNCTION').replace('CREATE TRIGGER', 'CREATE OR REPLACE TRIGGER');
      await sql.unsafe(body);
    }
    await sql.unsafe(await fs.readFile(path.join(root, 'standalone/security.sql'), 'utf8'));
    const checkout = { payment_methods: { pix: { enabled: false }, card: { enabled: false, provider: 'none' } } };
    // A validated base store is already the root; never create a second one.
    const inserted = await sql`INSERT INTO public.store_settings(id,slug,name,is_default,active,verified,sold_count,checkout,header,home)
      SELECT ${identity.store_id},${identity.store_slug},${identity.initial_store_name},true,false,false,0,${sql.json(checkout)},${sql.json({model:'premium'})},${sql.json({})}
      WHERE NOT EXISTS (SELECT 1 FROM public.store_settings WHERE id=${identity.store_id})
      RETURNING id`;
    console.log(`Estrutura criada no projeto novo ${ref}; ${inserted.length ? 'loja vazia e inativa criada' : 'loja inicial preservada'}, sem configurar pagamentos ou automações.`);
  });
} finally { await db.end(); }
