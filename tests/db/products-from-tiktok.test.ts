/** Produto automático do vídeo: preço e comissão podem ficar vazios, mas assim não publica. */
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";

const root = join(__dirname, "..", "..");
let db: PGlite;
const A = "00000000-0000-4000-8000-00000000000a";
const ADMIN = "00000000-0000-4000-8000-0000000000ad";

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
  await db.query(`insert into auth.users (id, email) values ($1, 'a@t.com'), ($2, 'adm@t.com')`, [A, ADMIN]);
  await db.query(`update public.user_roles set role = 'admin' where user_id = $1`, [ADMIN]);
}, 60_000);

const draftSql = `insert into public.products (slug, name, source_platform, source_tiktok_video_id, needs_review, is_published)
  values ($1, 'Kit de pincéis', 'TikTok Shop', $2, true, false) returning id, price_cents, commission_cents, needs_review`;

describe("produto vindo do vídeo do TikTok", () => {
  it("admin cria rascunho sem preço e sem comissão (campos ficam vazios)", async () => {
    const [p] = await as<{ id: string; price_cents: number | null; commission_cents: number | null; needs_review: boolean }>("authenticated", ADMIN, draftSql, ["kit-pinceis-11111111", "7300000000011111111"]);
    expect(p.price_cents).toBeNull();
    expect(p.commission_cents).toBeNull();
    expect(p.needs_review).toBe(true);
  });

  it("não deixa publicar sem preço ou sem comissão", async () => {
    const [p] = await as<{ id: string }>("authenticated", ADMIN, draftSql, ["kit-pinceis-22222222", "7300000000022222222"]);
    expect(await errorOf(as("authenticated", ADMIN, `update public.products set is_published = true where id = $1`, [p.id]))).toContain("products_published_has_price");
    expect(await errorOf(as("authenticated", ADMIN, `update public.products set price_cents = 5000, is_published = true where id = $1`, [p.id]))).toContain("products_published_has_price");
    const ok = await as("authenticated", ADMIN, `update public.products set price_cents = 5000, commission_cents = 750, is_published = true, needs_review = false where id = $1 returning id`, [p.id]);
    expect(ok).toHaveLength(1);
  });

  it("produto do TikTok com link do produto publica sem preço e sem comissão", async () => {
    const [p] = await as<{ id: string }>("authenticated", ADMIN, draftSql, ["kit-pinceis-55555555", "7300000000055555555"]);
    const ok = await as("authenticated", ADMIN, `update public.products set affiliate_program_url = 'https://vm.tiktok.com/ZMabc/', is_published = true where id = $1 returning id`, [p.id]);
    expect(ok).toHaveLength(1);
    const seen = await as("authenticated", A, `select price_cents, commission_cents from public.products where id = $1`, [p.id]);
    expect(seen).toEqual([{ price_cents: null, commission_cents: null }]);
  });

  it("produto comum com link mas sem preço continua sem poder publicar", async () => {
    expect(
      await errorOf(
        as("authenticated", ADMIN, `insert into public.products (slug, name, source_platform, affiliate_program_url, is_published) values ('manual-x', 'Manual', 'Shopee', 'https://shopee.com.br/x', true)`),
      ),
    ).toContain("products_published_has_price");
  });

  it("o mesmo vídeo não cria dois produtos", async () => {
    await as("authenticated", ADMIN, draftSql, ["kit-pinceis-33333333", "7300000000033333333"]);
    expect(await errorOf(as("authenticated", ADMIN, draftSql, ["kit-pinceis-33333333-b", "7300000000033333333"]))).toContain("duplicate");
  });

  it("número do vídeo precisa ser só dígitos", async () => {
    expect(await errorOf(as("authenticated", ADMIN, draftSql, ["kit-x", "abc"]))).toContain("source_tiktok_video_id");
  });

  it("comissão maior que o preço continua proibida", async () => {
    const [p] = await as<{ id: string }>("authenticated", ADMIN, draftSql, ["kit-pinceis-44444444", "7300000000044444444"]);
    expect(await errorOf(as("authenticated", ADMIN, `update public.products set price_cents = 100, commission_cents = 200 where id = $1`, [p.id]))).toContain("products_commission_lte_price");
  });

  it("usuário comum não cria produto nem vê rascunho", async () => {
    expect(await errorOf(as("authenticated", A, draftSql, ["kit-u", "7300000000055555555"]))).not.toBeNull();
    const rows = await as("authenticated", A, `select id from public.products where needs_review and not is_published`);
    expect(rows).toHaveLength(0);
  });
});
