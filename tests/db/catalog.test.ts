/** Testes do catálogo (Fase 3): leitura, favoritos, links de afiliado e auditoria. */
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";

const root = join(__dirname, "..", "..");
let db: PGlite;
const A = "00000000-0000-4000-8000-00000000000a";
const B = "00000000-0000-4000-8000-00000000000b";
const ADMIN = "00000000-0000-4000-8000-0000000000ad";
let published = "";
let draft = "";

async function as<T = Record<string, unknown>>(role: "anon" | "authenticated" | "service_role", uid: string | null, sql: string, params: unknown[] = []) {
  return db.transaction(async (tx) => {
    await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [uid ?? ""]);
    await tx.exec(`set local role ${role}`);
    return (await tx.query<T>(sql, params)).rows;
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
  await db.query(`insert into auth.users (id, email) values ($1, 'a@t.com'), ($2, 'b@t.com'), ($3, 'adm@t.com')`, [A, B, ADMIN]);
  await db.query(`update public.user_roles set role = 'admin' where user_id = $1`, [ADMIN]);
  // Admin cria produtos pelo próprio papel (como o painel faz).
  const [p1] = await as<{ id: string }>(
    "authenticated",
    ADMIN,
    `insert into public.products (slug, name, price_cents, commission_cents, source_platform, is_published)
     values ('fone', 'Fone', 10000, 1000, 'Shopee', true) returning id`,
  );
  const [p2] = await as<{ id: string }>(
    "authenticated",
    ADMIN,
    `insert into public.products (slug, name, price_cents, commission_cents, source_platform)
     values ('rascunho', 'Rascunho', 5000, 500, 'Hotmart') returning id`,
  );
  published = p1.id;
  draft = p2.id;
  await as("authenticated", ADMIN, `insert into public.videos (product_id, title, video_url) values ($1, 'Vídeo 1', 'https://exemplo.com/v.mp4'), ($2, 'Vídeo oculto', null)`, [published, draft]);
}, 60_000);

describe("catálogo", () => {
  it("usuário vê só produtos e vídeos publicados", async () => {
    const products = await as<{ slug: string }>("authenticated", A, `select slug from public.products`);
    expect(products.map((p) => p.slug)).toEqual(["fone"]);
    const videos = await as<{ title: string }>("authenticated", A, `select title from public.videos`);
    expect(videos.map((v) => v.title)).toEqual(["Vídeo 1"]);
  });

  it("visitante não lê produtos", async () => {
    await fails(as("anon", null, `select * from public.products`), /permission denied/);
  });

  it("usuário não cria, edita nem apaga produto", async () => {
    await fails(as("authenticated", A, `insert into public.products (slug, name, price_cents, commission_cents, source_platform, is_published) values ('x', 'x', 1, 0, 'x', true)`));
    const upd = await as("authenticated", A, `update public.products set price_cents = 1 where id = $1 returning id`, [published]);
    expect(upd).toHaveLength(0);
    const del = await as("authenticated", A, `delete from public.products where id = $1 returning id`, [published]);
    expect(del).toHaveLength(0);
  });

  it("recusa comissão maior que o preço e links sem https", async () => {
    await fails(as("authenticated", ADMIN, `update public.products set commission_cents = 20000 where id = $1`, [published]));
    await fails(as("authenticated", ADMIN, `update public.products set image_url = 'http://x.com/a.png' where id = $1`, [published]));
    await fails(as("authenticated", ADMIN, `update public.videos set video_url = 'javascript:alert(1)' where product_id = $1`, [published]));
  });
});

describe("favoritos", () => {
  it("favorita produto publicado e o contador sobe", async () => {
    await as("authenticated", A, `insert into public.favorites (user_id, product_id) values ($1, $2)`, [A, published]);
    await as("authenticated", B, `insert into public.favorites (user_id, product_id) values ($1, $2)`, [B, published]);
    const [p] = await as<{ favorites_count: number }>("authenticated", A, `select favorites_count from public.products where id = $1`, [published]);
    expect(p.favorites_count).toBe(2);
  });

  it("não favorita rascunho nem em nome de outro", async () => {
    await fails(as("authenticated", A, `insert into public.favorites (user_id, product_id) values ($1, $2)`, [A, draft]));
    await fails(as("authenticated", A, `insert into public.favorites (user_id, product_id) values ($1, $2)`, [B, published]));
  });

  it("vê e apaga só os próprios favoritos", async () => {
    expect(await as("authenticated", A, `select * from public.favorites`)).toHaveLength(1);
    const del = await as("authenticated", A, `delete from public.favorites where user_id = $1 returning product_id`, [B]);
    expect(del).toHaveLength(0);
    await as("authenticated", A, `delete from public.favorites where user_id = $1`, [A]);
    const [p] = await as<{ favorites_count: number }>("authenticated", B, `select favorites_count from public.products where id = $1`, [published]);
    expect(p.favorites_count).toBe(1);
  });
});

describe("links de afiliado", () => {
  it("salva link https no próprio nome e troca só a URL", async () => {
    await as("authenticated", A, `insert into public.affiliate_links (user_id, product_id, url) values ($1, $2, 'https://go.exemplo.com/a')`, [A, published]);
    await as("authenticated", A, `update public.affiliate_links set url = 'https://go.exemplo.com/b' where user_id = $1`, [A]);
    await fails(as("authenticated", A, `update public.affiliate_links set user_id = $1 where user_id = $2`, [B, A]), /permission denied/);
  });

  it("recusa http, rascunho e link de outro usuário", async () => {
    await fails(as("authenticated", B, `insert into public.affiliate_links (user_id, product_id, url) values ($1, $2, 'http://x.com')`, [B, published]));
    await fails(as("authenticated", B, `insert into public.affiliate_links (user_id, product_id, url) values ($1, $2, 'https://x.com')`, [B, draft]));
    expect(await as("authenticated", B, `select * from public.affiliate_links`)).toHaveLength(0);
  });
});

describe("auditoria do catálogo", () => {
  it("registra criação e edição de produto, mas não mudança de contador", async () => {
    const logs = await as<{ action: string; target_type: string; admin_id: string }>(
      "authenticated",
      ADMIN,
      `select action, target_type, admin_id from public.admin_logs where target_type = 'products' order by id`,
    );
    expect(logs.filter((l) => l.action === "insert")).toHaveLength(2);
    expect(logs.every((l) => l.admin_id === ADMIN)).toBe(true);
    // favoritos acima mudaram favorites_count e não geraram log de update
    expect(logs.filter((l) => l.action === "update")).toHaveLength(0);
    await as("authenticated", ADMIN, `update public.products set name = 'Fone novo' where id = $1`, [published]);
    const [last] = await as<{ action: string; details: { changed: string[] } }>(
      "authenticated",
      ADMIN,
      `select action, details from public.admin_logs order by id desc limit 1`,
    );
    expect(last.action).toBe("update");
    expect(last.details.changed).toEqual(["name"]);
  });
});

describe("seed demonstrativo", () => {
  it("cria produtos marcados como demo e pode rodar duas vezes", async () => {
    const seed = readFileSync(join(root, "supabase", "seed", "produtos-demo.sql"), "utf8");
    await db.exec(seed);
    await db.exec(seed);
    const rows = await as<{ n: number; demo: number }>("authenticated", A, `select count(*)::int n, count(*) filter (where is_demo)::int demo from public.products where slug like 'demo-%'`);
    expect(rows[0]).toEqual({ n: 6, demo: 6 });
  });
});
