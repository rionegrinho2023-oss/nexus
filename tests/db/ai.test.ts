/** Testes da Fase 4: limite diário da IA, histórico do Studio e campanhas. */
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";

const root = join(__dirname, "..", "..");
let db: PGlite;
const A = "00000000-0000-4000-8000-00000000000a";
const B = "00000000-0000-4000-8000-00000000000b";
const ADMIN = "00000000-0000-4000-8000-0000000000ad";

async function as<T = Record<string, unknown>>(role: "anon" | "authenticated", uid: string | null, sql: string, params: unknown[] = []) {
  return db.transaction(async (tx) => {
    await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [uid ?? ""]);
    await tx.exec(`set local role ${role}`);
    return (await tx.query<T>(sql, params)).rows;
  });
}

async function fails(p: Promise<unknown>) {
  let err: unknown;
  try {
    await p;
  } catch (e) {
    err = e;
  }
  expect(err, "esperava erro").toBeTruthy();
}

beforeAll(async () => {
  db = new PGlite();
  await db.exec(readFileSync(join(__dirname, "supabase-stub.sql"), "utf8"));
  const dir = join(root, "supabase", "migrations");
  for (const f of readdirSync(dir).sort()) await db.exec(readFileSync(join(dir, f), "utf8"));
  await db.query(`insert into auth.users (id, email) values ($1, 'a@t.com'), ($2, 'b@t.com'), ($3, 'adm@t.com')`, [A, B, ADMIN]);
  await db.query(`update public.user_roles set role = 'admin' where user_id = $1`, [ADMIN]);
}, 60_000);

describe("limite da IA", () => {
  it("conta o uso e bloqueia ao passar de 30 por dia", async () => {
    const first = await as<{ allowed: boolean; used: number; daily_limit: number }>("authenticated", A, `select * from public.ai_take_quota('studio')`);
    expect(first[0]).toEqual({ allowed: true, used: 1, daily_limit: 30 });
    for (let i = 0; i < 29; i++) await as("authenticated", A, `select * from public.ai_take_quota('autopilot')`);
    const blocked = await as<{ allowed: boolean; used: number }>("authenticated", A, `select * from public.ai_take_quota('studio')`);
    expect(blocked[0]).toMatchObject({ allowed: false, used: 30 });
    // Outro usuário não é afetado.
    const other = await as<{ allowed: boolean }>("authenticated", B, `select * from public.ai_take_quota('studio')`);
    expect(other[0].allowed).toBe(true);
  });

  it("usuário não grava nem apaga o próprio uso direto", async () => {
    await fails(as("authenticated", A, `insert into public.ai_usage (user_id, kind) values ($1, 'studio')`, [A]));
    await as("authenticated", A, `delete from public.ai_usage where user_id = $1`, [A]);
    const [{ n }] = await db.query<{ n: number }>(`select count(*)::int n from public.ai_usage where user_id = $1`, [A]).then((r) => r.rows);
    expect(n).toBe(30);
  });

  it("só admin usa a IA do cadastro de produtos; anônimo não usa nada", async () => {
    await fails(as("authenticated", B, `select * from public.ai_take_quota('produto')`));
    const adm = await as<{ allowed: boolean; daily_limit: number }>("authenticated", ADMIN, `select * from public.ai_take_quota('produto')`);
    expect(adm[0]).toMatchObject({ allowed: true, daily_limit: 200 });
    await fails(as("anon", null, `select * from public.ai_take_quota('studio')`));
    await fails(as("authenticated", B, `select * from public.ai_take_quota('outro')`));
  });
});

describe("histórico e campanhas", () => {
  it("cada usuário vê e apaga só o próprio histórico", async () => {
    await as("authenticated", A, `insert into public.ai_generations (user_id, kind, output) values ($1, 'legenda', '{"t":"oi"}')`, [A]);
    await fails(as("authenticated", B, `insert into public.ai_generations (user_id, kind) values ($1, 'legenda')`, [A]));
    expect(await as("authenticated", B, `select * from public.ai_generations`)).toHaveLength(0);
    expect(await as("authenticated", A, `select * from public.ai_generations`)).toHaveLength(1);
    await as("authenticated", B, `delete from public.ai_generations`);
    expect(await as("authenticated", A, `select * from public.ai_generations`)).toHaveLength(1);
    await fails(as("authenticated", A, `update public.ai_generations set kind = 'x'`));
    expect(await as("anon", null, `select * from public.ai_generations`).catch(() => [])).toHaveLength(0);
  });

  it("campanha recusa conteúdo grande demais", async () => {
    const big = JSON.stringify({ x: "a".repeat(70000) });
    await fails(as("authenticated", A, `insert into public.campaigns (user_id, name, content) values ($1, 'C', $2::jsonb)`, [A, big]));
    const ok = await as("authenticated", A, `insert into public.campaigns (user_id, name, content) values ($1, 'C', '{"dias":[]}') returning id`, [A]);
    expect(ok).toHaveLength(1);
    expect(await as("authenticated", B, `select * from public.campaigns`)).toHaveLength(0);
  });
});
