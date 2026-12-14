/** Testes da Fase 5: créditos do plano, ajuste do admin, links rastreáveis, Analytics, Radar e Laboratório. */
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

async function fails(p: Promise<unknown>) {
  let err: unknown;
  try {
    await p;
  } catch (e) {
    err = e;
  }
  expect(err, "esperava erro").toBeTruthy();
}

const balance = async (uid: string) =>
  (await db.query<{ balance: number }>(`select balance from public.credits where user_id = $1`, [uid])).rows[0].balance;

beforeAll(async () => {
  db = new PGlite();
  await db.exec(readFileSync(join(__dirname, "supabase-stub.sql"), "utf8"));
  const dir = join(root, "supabase", "migrations");
  for (const f of readdirSync(dir).sort()) await db.exec(readFileSync(join(dir, f), "utf8"));
  await db.query(`insert into auth.users (id, email) values ($1, 'a@t.com'), ($2, 'b@t.com'), ($3, 'adm@t.com')`, [A, B, ADMIN]);
  await db.query(`update public.user_roles set role = 'admin' where user_id = $1`, [ADMIN]);
  const rows = await db.query<{ id: string }>(
    `insert into public.products (slug, name, price_cents, commission_cents, source_platform, is_published)
     values ('fone', 'Fone', 10000, 1000, 'Shopee', true), ('rascunho', 'Rascunho', 5000, 500, 'Hotmart', false) returning id`,
  );
  [published, draft] = rows.rows.map((r) => r.id);
}, 60_000);

describe("créditos do plano", () => {
  it("completa o saldo até o limite do plano e não repete a mesma fatura", async () => {
    expect(await as<{ b: number }>("service_role", null, `select public.apply_plan_allowance($1, 10, 'Plano PRO', 'invoice:in_1') b`, [A])).toEqual([{ b: 10 }]);
    expect(await as<{ b: number }>("service_role", null, `select public.apply_plan_allowance($1, 10, 'Plano PRO', 'invoice:in_1') b`, [A])).toEqual([{ b: 10 }]);
    // Usou 3 vídeos; no mês seguinte volta para 10 (não acumula 17).
    await as("authenticated", A, `select public.consume_credits(3, 'Vídeo', 'video:teste-1')`);
    expect(await balance(A)).toBe(7);
    await as("service_role", null, `select public.apply_plan_allowance($1, 10, 'Plano PRO', 'invoice:in_2')`, [A]);
    expect(await balance(A)).toBe(10);
    // Saldo acima do limite: não tira nada.
    await as("service_role", null, `select public.apply_plan_allowance($1, 5, 'Plano', 'invoice:in_3')`, [A]);
    expect(await balance(A)).toBe(10);
  });

  it("usuário e visitante não recarregam créditos", async () => {
    await fails(as("authenticated", A, `select public.apply_plan_allowance($1, 999, 'x', 'invoice:hack1')`, [A]));
    await fails(as("anon", null, `select public.apply_plan_allowance($1, 999, 'x', 'invoice:hack2')`, [A]));
    await fails(as("authenticated", A, `select * from public.billing_customers`));
    await fails(as("authenticated", A, `select * from public.stripe_events`));
    expect(await balance(A)).toBe(10);
  });

  it("consumo nunca deixa saldo negativo", async () => {
    await fails(as("authenticated", B, `select public.consume_credits(1, 'Vídeo', 'video:sem-saldo')`));
    expect(await balance(B)).toBe(0);
  });
});

describe("ajuste de créditos pelo admin", () => {
  it("admin adiciona e remove com motivo, registra no log e não deixa negativo", async () => {
    await as("authenticated", ADMIN, `select public.admin_adjust_credits($1, 5, 'Bônus de teste')`, [B]);
    expect(await balance(B)).toBe(5);
    await as("authenticated", ADMIN, `select public.admin_adjust_credits($1, -2, 'Correção')`, [B]);
    expect(await balance(B)).toBe(3);
    await fails(as("authenticated", ADMIN, `select public.admin_adjust_credits($1, -10, 'Demais')`, [B]));
    await fails(as("authenticated", ADMIN, `select public.admin_adjust_credits($1, 5, '')`, [B]));
    const logs = await db.query(`select * from public.admin_logs where action = 'credits.adjust'`);
    expect(logs.rows).toHaveLength(2);
  });

  it("usuário comum não ajusta créditos", async () => {
    await fails(as("authenticated", B, `select public.admin_adjust_credits($1, 100, 'eu mesmo')`, [B]));
    expect(await balance(B)).toBe(3);
  });
});

describe("links rastreáveis", () => {
  it("cria link só em produto publicado e para si", async () => {
    await as("authenticated", A, `insert into public.tracking_links (code, user_id, product_id, destination_url) values ('AAAAAAAAA1', $1, $2, 'https://loja.com/a')`, [A, published]);
    await fails(as("authenticated", A, `insert into public.tracking_links (code, user_id, product_id, destination_url) values ('AAAAAAAAA2', $1, $2, 'https://loja.com/a')`, [A, draft]));
    await fails(as("authenticated", A, `insert into public.tracking_links (code, user_id, product_id, destination_url) values ('AAAAAAAAA3', $1, $2, 'https://loja.com/a')`, [B, published]));
    await fails(as("authenticated", A, `insert into public.tracking_links (code, user_id, product_id, destination_url) values ('AAAAAAAAA4', $1, $2, 'http://loja.com/a')`, [A, published]));
    expect(await as("authenticated", B, `select * from public.tracking_links`)).toHaveLength(0);
    // Destino não pode ser trocado depois (evita virar redirecionador).
    await fails(as("authenticated", A, `update public.tracking_links set destination_url = 'https://outro.com'`));
  });

  it("visitante registra clique e recebe o destino; código errado ou link inativo não", async () => {
    const [r] = await as<{ url: string | null }>("anon", null, `select public.record_link_click('AAAAAAAAA1') url`);
    expect(r.url).toBe("https://loja.com/a");
    expect((await as<{ url: string | null }>("anon", null, `select public.record_link_click('naoexiste1') url`))[0].url).toBeNull();
    expect((await as<{ url: string | null }>("anon", null, `select public.record_link_click('x'' or 1=1') url`))[0].url).toBeNull();
    await as("authenticated", A, `update public.tracking_links set is_active = false where code = 'AAAAAAAAA1'`);
    expect((await as<{ url: string | null }>("anon", null, `select public.record_link_click('AAAAAAAAA1') url`))[0].url).toBeNull();
    await as("authenticated", A, `update public.tracking_links set is_active = true where code = 'AAAAAAAAA1'`);
    await as("anon", null, `select public.record_link_click('AAAAAAAAA1')`);
    // Robô de pré-visualização: recebe o destino, mas não conta.
    expect((await as<{ url: string }>("anon", null, `select public.record_link_click('AAAAAAAAA1', false) url`))[0].url).toBe("https://loja.com/a");
    // Visitante não lê eventos nem links.
    await fails(as("anon", null, `select * from public.analytics_events`));
    await fails(as("anon", null, `select * from public.tracking_links`));
  });

  it("limita cliques contados por minuto", async () => {
    await as("authenticated", B, `insert into public.tracking_links (code, user_id, product_id, destination_url) values ('BBBBBBBBB1', $1, $2, 'https://loja.com/b')`, [B, published]);
    for (let i = 0; i < 125; i++) await as("anon", null, `select public.record_link_click('BBBBBBBBB1')`);
    const [{ n }] = (await db.query<{ n: number }>(`select count(*)::int n from public.analytics_events e join public.tracking_links l on l.id = e.tracking_link_id where l.code = 'BBBBBBBBB1'`)).rows;
    expect(n).toBe(120);
  });
});

describe("Analytics", () => {
  it("vendas manuais só no próprio nome e sem fingir integração", async () => {
    await as("authenticated", A, `insert into public.analytics_events (user_id, product_id, event_type, quantity, value_cents) values ($1, $2, 'conversion', 2, 2000)`, [A, published]);
    await fails(as("authenticated", A, `insert into public.analytics_events (user_id, event_type) values ($1, 'conversion')`, [B]));
    await fails(as("authenticated", A, `insert into public.analytics_events (user_id, event_type, source) values ($1, 'click', 'integration')`, [A]));
    await fails(as("authenticated", A, `insert into public.analytics_events (user_id, product_id, event_type) values ($1, $2, 'conversion')`, [A, draft]));
    await fails(as("authenticated", A, `insert into public.analytics_events (user_id, event_type, occurred_at) values ($1, 'conversion', now() + interval '10 days')`, [A]));
  });

  it("resumo diário e por produto só com dados do próprio usuário", async () => {
    const daily = await as<{ clicks: number; conversions: number; revenue_cents: number }>("authenticated", A, `select clicks::int, conversions::int, revenue_cents::int from public.analytics_daily(7)`);
    expect(daily.reduce((s, d) => s + d.clicks, 0)).toBe(2);
    expect(daily.reduce((s, d) => s + d.conversions, 0)).toBe(2);
    expect(daily.reduce((s, d) => s + d.revenue_cents, 0)).toBe(2000);
    const byProduct = await as<{ clicks: number }>("authenticated", B, `select clicks::int from public.analytics_by_product(30)`);
    expect(byProduct[0].clicks).toBe(120);
    const links = await as<{ clicks: number }>("authenticated", A, `select clicks::int from public.link_click_counts()`);
    expect(links[0].clicks).toBe(2);
    await fails(as("anon", null, `select * from public.analytics_daily(7)`));
  });

  it("Radar soma por produto publicado e exige login", async () => {
    const radar = await as<{ product_id: string; clicks: number; promoters: number }>("authenticated", A, `select product_id, clicks::int, promoters::int from public.radar_products(7)`);
    expect(radar).toHaveLength(1);
    expect(radar[0]).toMatchObject({ product_id: published, clicks: 122, promoters: 2 });
    await fails(as("anon", null, `select * from public.radar_products(7)`));
  });
});

describe("Laboratório", () => {
  it("teste e variações isolados por usuário, com resultado por variação", async () => {
    const [t] = await as<{ id: string }>("authenticated", A, `insert into public.creative_tests (user_id, product_id, name) values ($1, $2, 'Teste de legenda') returning id`, [A, published]);
    await fails(as("authenticated", A, `insert into public.creative_tests (user_id, product_id, name) values ($1, $2, 'Rascunho')`, [A, draft]));
    const [v1] = await as<{ id: string }>("authenticated", A, `insert into public.creative_assets (user_id, test_id, product_id, title, kind, body) values ($1, $2, $3, 'A', 'texto', 'Texto A') returning id`, [A, t.id, published]);
    await fails(as("authenticated", B, `insert into public.creative_assets (user_id, test_id, title, kind) values ($1, $2, 'Intruso', 'texto')`, [B, t.id]));
    await fails(as("authenticated", B, `insert into public.tracking_links (code, user_id, product_id, creative_asset_id, destination_url) values ('CCCCCCCCC9', $1, $2, $3, 'https://x.com')`, [B, published, v1.id]));
    await as("authenticated", A, `insert into public.tracking_links (code, user_id, product_id, creative_asset_id, destination_url) values ('CCCCCCCCC1', $1, $2, $3, 'https://loja.com/a')`, [A, published, v1.id]);
    await as("anon", null, `select public.record_link_click('CCCCCCCCC1')`);
    await as("authenticated", A, `insert into public.analytics_events (user_id, product_id, creative_asset_id, event_type, value_cents) values ($1, $2, $3, 'conversion', 1500)`, [A, published, v1.id]);
    await fails(as("authenticated", B, `insert into public.analytics_events (user_id, creative_asset_id, event_type) values ($1, $2, 'conversion')`, [B, v1.id]));
    const res = await as<{ clicks: number; conversions: number; revenue_cents: number }>("authenticated", A, `select clicks::int, conversions::int, revenue_cents::int from public.analytics_by_creative($1)`, [t.id]);
    expect(res).toEqual([{ clicks: 1, conversions: 1, revenue_cents: 1500 }]);
    expect(await as("authenticated", B, `select * from public.analytics_by_creative($1)`, [t.id])).toHaveLength(0);
    expect(await as("authenticated", B, `select * from public.creative_tests`)).toHaveLength(0);
  });
});
