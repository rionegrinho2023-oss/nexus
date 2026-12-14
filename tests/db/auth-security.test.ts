/** Checklist de segurança: admin só com 2 etapas, registro de eventos e limite de tentativas. */
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";

const root = join(__dirname, "..", "..");
let db: PGlite;
const A = "00000000-0000-4000-8000-00000000000a";
const ADMIN = "00000000-0000-4000-8000-0000000000ad";
const KEY = `login_ip:${"a".repeat(64)}`;

async function as<T = Record<string, unknown>>(role: "anon" | "authenticated" | "service_role", uid: string | null, sql: string, params: unknown[] = [], aal = "aal2") {
  return db.transaction(async (tx) => {
    await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [uid ?? ""]);
    await tx.query(`select set_config('request.jwt.claim.aal', $1, true)`, [aal]);
    await tx.exec(`set local role ${role}`);
    return (await tx.query<T>(sql, params)).rows;
  });
}

async function errorOf(p: Promise<unknown>) {
  try {
    await p;
  } catch (e) {
    return (e as Error).message;
  }
  return null;
}

beforeAll(async () => {
  db = new PGlite();
  await db.exec(readFileSync(join(__dirname, "supabase-stub.sql"), "utf8"));
  const dir = join(root, "supabase", "migrations");
  for (const f of readdirSync(dir).sort()) await db.exec(readFileSync(join(dir, f), "utf8"));
  await db.query(`insert into auth.users (id, email) values ($1, 'a@t.com'), ($2, 'adm@t.com')`, [A, ADMIN]);
  await db.query(`update public.user_roles set role = 'admin' where user_id = $1`, [ADMIN]);
}, 60_000);

describe("admin exige verificação em duas etapas", () => {
  it("papel de admin sem 2 etapas não vale como admin", async () => {
    expect(await as("authenticated", ADMIN, `select public.is_admin() v`, [], "aal1")).toEqual([{ v: false }]);
    expect(await as("authenticated", ADMIN, `select public.is_admin() v`, [], "aal2")).toEqual([{ v: true }]);
    expect(await as("authenticated", ADMIN, `select public.has_admin_role() v`, [], "aal1")).toEqual([{ v: true }]);
    expect(await as("authenticated", A, `select public.has_admin_role() v`)).toEqual([{ v: false }]);
  });

  it("funções de admin recusam sessão sem 2 etapas", async () => {
    expect(await errorOf(as("authenticated", ADMIN, `select public.admin_adjust_credits($1, 5, 'teste')`, [A], "aal1"))).toBeTruthy();
    expect(await errorOf(as("authenticated", ADMIN, `select public.admin_adjust_credits($1, 5, 'teste')`, [A], "aal2"))).toBeNull();
  });

  it("dados de admin somem sem 2 etapas", async () => {
    expect((await as("authenticated", ADMIN, `select id from public.admin_logs`, [], "aal1")).length).toBe(0);
    expect((await as("authenticated", ADMIN, `select id from public.admin_logs`, [], "aal2")).length).toBeGreaterThan(0);
  });
});

describe("registro de eventos de segurança", () => {
  it("só o servidor grava; cada um vê o seu; admin vê tudo", async () => {
    await as("service_role", null, `select public.record_security_event($1, 'login.success', '1.2.3.4', 'ua')`, [A]);
    await as("service_role", null, `select public.record_security_event(null, 'login.failure', '5.6.7.8', 'ua')`);
    expect(await errorOf(as("authenticated", A, `select public.record_security_event($1, 'login.success', 'x', 'y')`, [A]))).toBeTruthy();
    expect(await errorOf(as("authenticated", A, `insert into public.security_events (user_id, event) values ($1, 'logout')`, [A]))).toBeTruthy();
    expect(await errorOf(as("authenticated", A, `delete from public.security_events`))).toBeTruthy();
    expect((await as("authenticated", A, `select event from public.security_events`)).map((r) => r.event)).toEqual(["login.success"]);
    expect((await as("authenticated", ADMIN, `select id from public.security_events`, [], "aal2")).length).toBe(2);
    expect((await as("authenticated", ADMIN, `select id from public.security_events where user_id is null`, [], "aal1")).length).toBe(0);
    expect(await errorOf(as("anon", null, `select id from public.security_events`))).toBeTruthy();
  });

  it("evento desconhecido é recusado", async () => {
    expect(await errorOf(as("service_role", null, `select public.record_security_event(null, 'qualquer', null, null)`))).toBeTruthy();
  });
});

describe("limite de tentativas", () => {
  it("bloqueia depois do limite e só o servidor consulta", async () => {
    const hit = () => as<{ ok: boolean }>("service_role", null, `select public.hit_rate_limit($1, 3, 900) ok`, [KEY]).then((r) => r[0].ok);
    expect([await hit(), await hit(), await hit(), await hit()]).toEqual([true, true, true, false]);
    expect(await errorOf(as("authenticated", A, `select public.hit_rate_limit($1, 3, 900)`, [KEY]))).toBeTruthy();
    expect(await errorOf(as("authenticated", A, `select * from public.auth_rate_limits`))).toBeTruthy();
  });

  it("janela vencida zera o contador", async () => {
    await db.query(`update public.auth_rate_limits set window_start = now() - interval '1 hour' where key = $1`, [KEY]);
    expect(await as("service_role", null, `select public.hit_rate_limit($1, 3, 900) ok`, [KEY])).toEqual([{ ok: true }]);
  });

  it("chave precisa vir com hash (nada de e-mail em texto)", async () => {
    expect(await errorOf(as("service_role", null, `select public.hit_rate_limit('login_email:fulano@x.com', 3, 900)`))).toBeTruthy();
  });

  it("conferir a senha atual é só para quem está logado", async () => {
    expect(await errorOf(as("anon", null, `select public.verify_current_password('x')`))).toBeTruthy();
    const can = await db.query<{ ok: boolean }>(`select has_function_privilege('authenticated', 'public.verify_current_password(text)', 'execute') ok`);
    expect(can.rows[0].ok).toBe(true);
  });
});
