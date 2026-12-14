/** Permissões explícitas: funcionam mesmo sem a liberação automática de tabelas do Supabase. */
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";

const root = join(__dirname, "..", "..");
let db: PGlite;
const A = "00000000-0000-4000-8000-00000000000a";

async function as<T = Record<string, unknown>>(role: "anon" | "authenticated" | "service_role", uid: string | null, sql: string, params: unknown[] = []) {
  return db.transaction(async (tx) => {
    await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [uid ?? ""]);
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
  await db.query(`insert into auth.users (id, email, raw_user_meta_data) values ($1, 'a@t.com', '{"full_name":"Rio"}')`, [A]);
}, 60_000);

describe("permissões da API", () => {
  it("usuário logado lê o próprio perfil com o nome do cadastro", async () => {
    const rows = await as<{ full_name: string }>("authenticated", A, `select full_name from public.profiles where id = $1`, [A]);
    expect(rows[0].full_name).toBe("Rio");
  });

  it("vitrine com produto e categoria ligados carrega para o usuário", async () => {
    const rows = await as("authenticated", A, `
      select v.id, p.name, c.slug from public.viral_videos v
        left join public.products p on p.id = v.product_id
        left join public.categories c on c.id = v.category_id`);
    expect(Array.isArray(rows)).toBe(true);
  });

  it("restrições continuam: usuário não mexe em créditos nem no próprio papel", async () => {
    expect(await errorOf(as("authenticated", A, `update public.credits set balance = 999 where user_id = $1`, [A]))).toContain("permission denied");
    expect(await errorOf(as("authenticated", A, `update public.user_roles set role = 'admin' where user_id = $1`, [A]))).toContain("permission denied");
    expect(await errorOf(as("authenticated", A, `select * from public.auth_rate_limits`))).toContain("permission denied");
  });

  it("visitante sem login não lê produtos nem perfis", async () => {
    expect(await errorOf(as("anon", null, `select id from public.products`))).toContain("permission denied");
    expect(await errorOf(as("anon", null, `select id from public.profiles`))).toContain("permission denied");
    expect(await as("anon", null, `select id from public.plans`)).toBeTruthy();
  });

  it("servidor (chave secreta) usa as funções e tabelas internas", async () => {
    const r = await as<{ ok: boolean }>("service_role", null, `select public.hit_rate_limit('login_ip:' || repeat('a', 64), 5, 60) as ok`);
    expect(r[0].ok).toBe(true);
    expect(await as("service_role", null, `select count(*) from public.auth_rate_limits`)).toHaveLength(1);
  });
});
