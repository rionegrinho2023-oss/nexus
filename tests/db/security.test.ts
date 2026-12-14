/** Fase 6: auditoria automática do banco. Falha se alguma regra de segurança for afrouxada. */
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";

const root = join(__dirname, "..", "..");
let db: PGlite;
const A = "00000000-0000-4000-8000-00000000000a";
const B = "00000000-0000-4000-8000-00000000000b";

const rows = async <T>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows;

async function as<T = Record<string, unknown>>(uid: string, sql: string, params: unknown[] = []) {
  return db.transaction(async (tx) => {
    await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [uid]);
    await tx.exec(`set local role authenticated`);
    return (await tx.query<T>(sql, params)).rows;
  });
}

async function errorOf(p: Promise<unknown>) {
  try {
    await p;
  } catch (e) {
    return e as Error;
  }
  return null;
}

beforeAll(async () => {
  db = new PGlite();
  await db.exec(readFileSync(join(__dirname, "supabase-stub.sql"), "utf8"));
  const dir = join(root, "supabase", "migrations");
  for (const f of readdirSync(dir).sort()) await db.exec(readFileSync(join(dir, f), "utf8"));
  await db.query(`insert into auth.users (id, email) values ($1, 'a@t.com'), ($2, 'b@t.com')`, [A, B]);
}, 60_000);

describe("auditoria do banco", () => {
  it("todas as tabelas têm RLS ligado", async () => {
    const off = await rows<{ relname: string }>(
      `select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
        where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity`,
    );
    expect(off).toEqual([]);
  });

  it("visitante só lê categorias e planos", async () => {
    const grants = await rows<{ table_name: string; p: string }>(
      `select table_name, string_agg(privilege_type, ',' order by privilege_type) p
         from information_schema.role_table_grants where grantee = 'anon' and table_schema = 'public' group by 1 order by 1`,
    );
    expect(grants).toEqual([
      { table_name: "categories", p: "SELECT" },
      { table_name: "plans", p: "SELECT" },
    ]);
  });

  it("visitante só executa a função do link rastreável", async () => {
    const fns = await rows<{ proname: string }>(
      `select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'execute') order by 1`,
    );
    expect(fns.map((f) => f.proname)).toEqual(["record_link_click"]);
  });

  it("nenhuma função security definer fica sem search_path fixo", async () => {
    const bad = await rows(
      `select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'public' and p.prosecdef
          and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')`,
    );
    expect(bad).toEqual([]);
  });

  it("cliente nunca tem TRUNCATE, TRIGGER ou REFERENCES", async () => {
    const bad = await rows(
      `select grantee, table_name, privilege_type from information_schema.role_table_grants
        where table_schema = 'public' and grantee in ('anon', 'authenticated')
          and privilege_type in ('TRUNCATE', 'TRIGGER', 'REFERENCES')`,
    );
    expect(bad).toEqual([]);
  });

  it("tabelas de dinheiro e papéis não são graváveis pelo usuário", async () => {
    const bad = await rows(
      `select table_name, privilege_type from information_schema.role_table_grants
        where table_schema = 'public' and grantee = 'authenticated'
          and privilege_type in ('INSERT', 'UPDATE', 'DELETE')
          and table_name in ('credits', 'credit_transactions', 'subscriptions', 'payments', 'user_roles', 'admin_logs',
                             'billing_customers', 'stripe_events', 'credit_allowance_log')`,
    );
    expect(bad).toEqual([]);
  });

  it("funções internas de créditos não são chamáveis pelo usuário", async () => {
    const fns = await rows<{ proname: string; ok: boolean }>(
      `select p.proname, has_function_privilege('authenticated', p.oid, 'execute') ok from pg_proc p
        join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'public' and p.proname in ('grant_credits', 'apply_plan_allowance', 'enforce_user_quota')`,
    );
    expect(fns.length).toBeGreaterThan(0);
    for (const f of fns) expect(f.ok, f.proname).toBe(false);
  });
});

describe("limites por usuário", () => {
  it("bloqueia o 201º projeto, sem afetar outro usuário", async () => {
    await db.query(`insert into public.projects (user_id, name) select $1, 'p' || g from generate_series(1, 200) g`, [A]);
    const err = await errorOf(as(A, `insert into public.projects (user_id, name) values ($1, 'extra')`, [A]));
    expect(err?.message).toContain("quota_exceeded");
    await as(B, `insert into public.projects (user_id, name) values ($1, 'ok')`, [B]);
  });

  it("campanha não pode apontar para projeto de outro usuário", async () => {
    const [{ id }] = await as<{ id: string }>(B, `select id from public.projects where user_id = $1 limit 1`, [B]);
    const err = await errorOf(as(A, `insert into public.campaigns (user_id, project_id, name) values ($1, $2, 'x')`, [A, id]));
    expect(err).toBeTruthy();
    await as(B, `insert into public.campaigns (user_id, project_id, name) values ($1, $2, 'minha')`, [B, id]);
  });
});
