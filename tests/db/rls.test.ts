/**
 * Testes de segurança do banco (RLS, papéis e créditos) usando PGlite
 * (Postgres em WASM) com um stub mínimo do Supabase.
 */
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";

const root = join(__dirname, "..", "..");
let db: PGlite;
const A = "00000000-0000-4000-8000-00000000000a";
const B = "00000000-0000-4000-8000-00000000000b";
const ADMIN = "00000000-0000-4000-8000-0000000000ad";

/** Executa SQL como um papel/usuário específico, dentro de uma transação isolada. */
async function as<T = Record<string, unknown>>(role: "anon" | "authenticated" | "service_role", uid: string | null, sql: string, params: unknown[] = []) {
  return db.transaction(async (tx) => {
    await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [uid ?? ""]);
    await tx.exec(`set local role ${role}`);
    const res = await tx.query<T>(sql, params);
    return res.rows;
  });
}

async function fails(p: Promise<unknown>, pattern?: RegExp) {
  let err: unknown;
  try {
    await p;
  } catch (e) {
    err = e;
  }
  expect(err, "esperava erro").toBeTruthy();
  if (pattern) expect(String((err as Error).message)).toMatch(pattern);
}

beforeAll(async () => {
  db = new PGlite();
  await db.exec(readFileSync(join(__dirname, "supabase-stub.sql"), "utf8"));
  const dir = join(root, "supabase", "migrations");
  for (const f of readdirSync(dir).sort()) await db.exec(readFileSync(join(dir, f), "utf8"));
  await db.query(
    `insert into auth.users (id, email, raw_user_meta_data) values
      ($1, 'a@teste.com', '{"full_name":"Ana","plan_intent":"pro","role":"admin"}'),
      ($2, 'b@teste.com', '{"full_name":"Bruno","plan_intent":"hacker"}'),
      ($3, 'adm@teste.com', '{"full_name":"Admin"}')`,
    [A, B, ADMIN],
  );
  await db.query(`update public.user_roles set role = 'admin' where user_id = $1`, [ADMIN]);
  await db.query(`insert into public.projects (user_id, name) values ($1, 'Projeto da Ana'), ($2, 'Projeto do Bruno')`, [A, B]);
}, 60_000);

describe("cadastro", () => {
  it("cria perfil, papel 'user' e carteira zerada; ignora 'role' enviado pelo cliente", async () => {
    const rows = await db.query<{ full_name: string; plan_intent: string | null; role: string; balance: number }>(
      `select p.full_name, p.plan_intent, r.role, c.balance from public.profiles p
         join public.user_roles r on r.user_id = p.id join public.credits c on c.user_id = p.id where p.id = $1`,
      [A],
    );
    expect(rows.rows[0]).toEqual({ full_name: "Ana", plan_intent: "pro", role: "user", balance: 0 });
  });

  it("descarta plano inválido", async () => {
    const r = await db.query<{ plan_intent: string | null }>(`select plan_intent from public.profiles where id = $1`, [B]);
    expect(r.rows[0].plan_intent).toBeNull();
  });
});

describe("isolamento entre usuários", () => {
  it("usuário só vê os próprios projetos", async () => {
    const rows = await as<{ name: string }>("authenticated", A, `select name from public.projects`);
    expect(rows.map((r) => r.name)).toEqual(["Projeto da Ana"]);
  });

  it("não consegue criar projeto em nome de outro", async () => {
    await fails(as("authenticated", A, `insert into public.projects (user_id, name) values ($1, 'x')`, [B]), /row-level security/);
  });

  it("não consegue apagar nem editar projeto de outro", async () => {
    await as("authenticated", A, `delete from public.projects where user_id = $1`, [B]);
    await as("authenticated", A, `update public.projects set name = 'invadido' where user_id = $1`, [B]);
    const r = await db.query<{ name: string }>(`select name from public.projects where user_id = $1`, [B]);
    expect(r.rows[0].name).toBe("Projeto do Bruno");
  });

  it("cria e apaga o próprio projeto (fluxo da tela Projetos)", async () => {
    const [p] = await as<{ id: string }>("authenticated", A, `insert into public.projects (user_id, name) values ($1, 'Novo') returning id`, [A]);
    const del = await as("authenticated", A, `delete from public.projects where id = $1 and user_id = $2 returning id`, [p.id, A]);
    expect(del).toHaveLength(1);
  });

  it("só vê o próprio perfil", async () => {
    const rows = await as("authenticated", A, `select id from public.profiles`);
    expect(rows).toHaveLength(1);
  });

  it("visitante (anon) não lê perfis, projetos nem créditos", async () => {
    await fails(as("anon", null, `select * from public.profiles`), /permission denied/);
    await fails(as("anon", null, `select * from public.projects`), /permission denied/);
    await fails(as("anon", null, `select * from public.credits`), /permission denied/);
  });

  it("visitante lê planos e categorias", async () => {
    expect(await as("anon", null, `select id from public.plans`)).toHaveLength(2);
    expect(await as("anon", null, `select id from public.categories`)).toHaveLength(8);
  });
});

describe("escalada de privilégio", () => {
  it("usuário não consegue se promover a admin", async () => {
    await fails(as("authenticated", A, `update public.user_roles set role = 'admin' where user_id = $1`, [A]), /permission denied/);
    await fails(as("authenticated", A, `insert into public.user_roles (user_id, role) values ($1, 'admin')`, [A]), /permission denied/);
    const r = await as<{ is_admin: boolean }>("authenticated", A, `select public.is_admin() as is_admin`);
    expect(r[0].is_admin).toBe(false);
  });

  it("usuário só edita nome e avatar do perfil (não o plano)", async () => {
    await as("authenticated", A, `update public.profiles set full_name = 'Ana Maria' where id = $1`, [A]);
    await fails(as("authenticated", A, `update public.profiles set plan_intent = 'plus' where id = $1`, [A]), /permission denied/);
  });

  it("usuário não mexe no próprio saldo nem em assinaturas", async () => {
    await fails(as("authenticated", A, `update public.credits set balance = 9999 where user_id = $1`, [A]), /permission denied/);
    await fails(as("authenticated", A, `insert into public.subscriptions (user_id, plan_id, status) values ($1, 'plus', 'active')`, [A]), /permission denied/);
    await fails(as("authenticated", A, `select public.grant_credits($1, 100, 'grant', 'x', 'chave-123456')`, [A]), /permission denied/);
  });

  it("funções de admin recusam usuário comum", async () => {
    await fails(as("authenticated", A, `select * from public.admin_list_users()`), /forbidden/);
    await fails(as("authenticated", A, `select public.admin_overview()`), /forbidden/);
    await fails(as("authenticated", A, `select public.admin_set_role($1, 'admin')`, [A]), /forbidden/);
  });

  it("usuário não insere evento como se viesse de integração", async () => {
    await fails(
      as("authenticated", A, `insert into public.analytics_events (user_id, event_type, source) values ($1, 'click', 'integration')`, [A]),
      /row-level security/,
    );
    await as("authenticated", A, `insert into public.analytics_events (user_id, event_type, source) values ($1, 'click', 'manual')`, [A]);
  });
});

describe("admin", () => {
  it("lista usuários e vê indicadores", async () => {
    const users = await as<{ email: string }>("authenticated", ADMIN, `select email from public.admin_list_users()`);
    expect(users).toHaveLength(3);
    const ov = await as<{ o: { users: number } }>("authenticated", ADMIN, `select public.admin_overview() as o`);
    expect(ov[0].o.users).toBe(3);
  });

  it("muda papel com registro em log, mas não o próprio", async () => {
    await as("authenticated", ADMIN, `select public.admin_set_role($1, 'admin')`, [B]);
    const logs = await as<{ action: string }>("authenticated", ADMIN, `select action from public.admin_logs`);
    expect(logs.map((l) => l.action)).toContain("set_role");
    await fails(as("authenticated", ADMIN, `select public.admin_set_role($1, 'user')`, [ADMIN]), /cannot_change_own_role/);
    await as("authenticated", ADMIN, `select public.admin_set_role($1, 'user')`, [B]);
  });

  it("nem o admin apaga ou edita o registro de ações", async () => {
    const before = await as<{ n: number }>("authenticated", ADMIN, `select count(*)::int as n from public.admin_logs`);
    await fails(as("authenticated", ADMIN, `delete from public.admin_logs`));
    await fails(as("authenticated", ADMIN, `update public.admin_logs set action = 'x'`));
    await fails(as("authenticated", ADMIN, `insert into public.admin_logs (action) values ('falso')`));
    const after = await as<{ n: number }>("authenticated", ADMIN, `select count(*)::int as n from public.admin_logs`);
    expect(after[0].n).toBe(before[0].n);
  });

  it("usuário comum não lê logs de admin", async () => {
    expect(await as("authenticated", A, `select * from public.admin_logs`)).toHaveLength(0);
  });
});

describe("créditos", () => {
  it("nunca fica negativo", async () => {
    await fails(as("authenticated", A, `select public.consume_credits(1, 'teste', 'sem-saldo-001')`), /insufficient_credits/);
  });

  it("recarga pelo servidor e consumo idempotente", async () => {
    await as("service_role", null, `select public.grant_credits($1, 10, 'grant', 'boas-vindas', 'grant-0000001')`, [A]);
    // Mesma chave duas vezes: cobra uma vez só.
    const r1 = await as<{ b: number }>("authenticated", A, `select public.consume_credits(3, 'geracao', 'op-000000001') as b`);
    const r2 = await as<{ b: number }>("authenticated", A, `select public.consume_credits(3, 'geracao', 'op-000000001') as b`);
    expect(r1[0].b).toBe(7);
    expect(r2[0].b).toBe(7);
    const bal = await as<{ balance: number }>("authenticated", A, `select balance from public.credits`);
    expect(bal[0].balance).toBe(7);
    await fails(as("authenticated", A, `select public.consume_credits(8, 'geracao', 'op-000000002')`), /insufficient_credits/);
  });

  it("recarga repetida com a mesma chave não duplica", async () => {
    await as("service_role", null, `select public.grant_credits($1, 10, 'grant', 'boas-vindas', 'grant-0000001')`, [A]);
    const bal = await db.query<{ balance: number }>(`select balance from public.credits where user_id = $1`, [A]);
    expect(bal.rows[0].balance).toBe(7);
  });
});
