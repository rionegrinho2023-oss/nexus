/** Vitrine viral: métricas só com fonte e data; insight só o servidor grava; cota 'vitrine'. */
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";

const root = join(__dirname, "..", "..");
let db: PGlite;
const A = "00000000-0000-4000-8000-00000000000a";
const ADMIN = "00000000-0000-4000-8000-0000000000ad";
let pub = "";
let draft = "";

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
  const ins = `insert into public.viral_videos (tiktok_video_id, author_handle, title, is_published) values ($1, 'loja', 'Vídeo', $2) returning id`;
  pub = (await as<{ id: string }>("authenticated", ADMIN, ins, ["11111111", true]))[0].id;
  draft = (await as<{ id: string }>("authenticated", ADMIN, ins, ["22222222", false]))[0].id;
}, 60_000);

describe("métricas reais", () => {
  it("número sem fonte e data é recusado", async () => {
    expect(await errorOf(as("authenticated", ADMIN, `update public.viral_videos set sales_count = 2600 where id = $1`, [pub]))).toContain("viral_videos_metrics_need_source");
    expect(await errorOf(as("authenticated", ADMIN, `update public.viral_videos set sales_count = -1, metrics_source = 'Kalodata', metrics_collected_on = '2026-12-01' where id = $1`, [pub]))).toBeTruthy();
    await as("authenticated", ADMIN, `update public.viral_videos set sales_count = 2600, views_count = 6800000, metrics_source = 'Kalodata', metrics_collected_on = '2026-12-01', transcript = 'Olha isso' where id = $1`, [pub]);
    const rows = await as<{ sales_count: string }>("authenticated", A, `select sales_count from public.viral_videos where id = $1`, [pub]);
    expect(Number(rows[0].sales_count)).toBe(2600);
  });

  it("usuário comum não altera métricas", async () => {
    const rows = await as("authenticated", A, `update public.viral_videos set views_count = 1 where id = $1 returning id`, [pub]);
    expect(rows).toHaveLength(0);
  });
});

describe("capa do vídeo", () => {
  it("aceita só https", async () => {
    expect(await errorOf(as("authenticated", ADMIN, `update public.viral_videos set thumbnail_url = 'http://x.com/a.jpg' where id = $1`, [pub]))).toBeTruthy();
    expect(await errorOf(as("authenticated", ADMIN, `update public.viral_videos set thumbnail_url = 'javascript:alert(1)' where id = $1`, [pub]))).toBeTruthy();
    await as("authenticated", ADMIN, `update public.viral_videos set thumbnail_url = 'https://p16.tiktokcdn.com/a.jpg' where id = $1`, [pub]);
  });
});

describe("insight viral guardado", () => {
  it("usuário e admin pelo app não gravam; só o servidor", async () => {
    const content = JSON.stringify({ resumo: "x" });
    const sql = `insert into public.viral_video_insights (video_id, content, video_updated_at) values ($1, $2::jsonb, now())`;
    expect(await errorOf(as("authenticated", A, sql, [pub, content]))).toBeTruthy();
    expect(await errorOf(as("authenticated", ADMIN, sql, [pub, content]))).toBeTruthy();
    expect(await errorOf(as("anon", null, `select * from public.viral_video_insights`))).toBeTruthy();
    await as("service_role", null, sql, [pub, content]);
    await as("service_role", null, sql, [draft, content]);
  });

  it("usuário lê só o insight de vídeo publicado; admin lê todos", async () => {
    const mine = await as<{ video_id: string }>("authenticated", A, `select video_id from public.viral_video_insights`);
    expect(mine.map((r) => r.video_id)).toEqual([pub]);
    const adm = await as("authenticated", ADMIN, `select video_id from public.viral_video_insights`);
    expect(adm).toHaveLength(2);
  });

  it("apagar o vídeo apaga o insight", async () => {
    await as("authenticated", ADMIN, `delete from public.viral_videos where id = $1`, [draft]);
    const left = await as("service_role", null, `select video_id from public.viral_video_insights`);
    expect(left).toHaveLength(1);
  });
});

describe("cota da IA", () => {
  it("aceita o tipo 'vitrine'", async () => {
    const r = await as<{ allowed: boolean; used: number }>("authenticated", A, `select * from public.ai_take_quota('vitrine')`);
    expect(r[0].allowed).toBe(true);
    expect(r[0].used).toBe(1);
  });
});

describe("feito com IA", () => {
  it("começa desmarcado, só o admin marca e o filtro acha", async () => {
    const id = (await as<{ id: string }>("authenticated", ADMIN, `insert into public.viral_videos (tiktok_video_id, author_handle, title, is_published) values ('33333333', 'loja', 'IA', true) returning id`))[0].id;
    const before = await as<{ made_with_ai: boolean }>("authenticated", A, `select made_with_ai from public.viral_videos where id = $1`, [id]);
    expect(before[0].made_with_ai).toBe(false);
    await as("authenticated", A, `update public.viral_videos set made_with_ai = true where id = $1`, [id]);
    const still = await as<{ made_with_ai: boolean }>("authenticated", A, `select made_with_ai from public.viral_videos where id = $1`, [id]);
    expect(still[0].made_with_ai).toBe(false);
    await as("authenticated", ADMIN, `update public.viral_videos set made_with_ai = true where id = $1`, [id]);
    const found = await as<{ id: string }>("authenticated", A, `select id from public.viral_videos where is_published and made_with_ai`);
    expect(found.map((r) => r.id)).toEqual([id]);
  });
});
