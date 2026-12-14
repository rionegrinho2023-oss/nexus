/** Vitrine viral: só admin com 2 etapas grava; usuário vê só publicados; clique conta 1x por pessoa por dia. */
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";

const root = join(__dirname, "..", "..");
let db: PGlite;
const A = "00000000-0000-4000-8000-00000000000a";
const B = "00000000-0000-4000-8000-00000000000b";
const ADMIN = "00000000-0000-4000-8000-0000000000ad";
const SHOP = "https://shop.tiktok.com/view/product/123";
let pub = "";
let draft = "";

async function as<T = Record<string, unknown>>(role: "anon" | "authenticated", uid: string | null, sql: string, params: unknown[] = [], aal = "aal2") {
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

const insert = (uid: string, videoId: string, published: boolean, aal = "aal2") =>
  as<{ id: string }>(
    "authenticated",
    uid,
    `insert into public.viral_videos (tiktok_video_id, author_handle, title, shop_url, is_published) values ($1, 'loja', 'Vídeo', $2, $3) returning id`,
    [videoId, SHOP, published],
    aal,
  );

beforeAll(async () => {
  db = new PGlite();
  await db.exec(readFileSync(join(__dirname, "supabase-stub.sql"), "utf8"));
  const dir = join(root, "supabase", "migrations");
  for (const f of readdirSync(dir).sort()) await db.exec(readFileSync(join(dir, f), "utf8"));
  await db.query(`insert into auth.users (id, email) values ($1, 'a@t.com'), ($2, 'b@t.com'), ($3, 'adm@t.com')`, [A, B, ADMIN]);
  await db.query(`update public.user_roles set role = 'admin' where user_id = $1`, [ADMIN]);
}, 60_000);

describe("vitrine viral", () => {
  it("só admin com 2 etapas cadastra; usuário comum e admin sem código não", async () => {
    expect(await errorOf(insert(A, "11111111", true))).toBeTruthy();
    expect(await errorOf(insert(ADMIN, "11111111", true, "aal1"))).toBeTruthy();
    pub = (await insert(ADMIN, "11111111", true))[0].id;
    draft = (await insert(ADMIN, "22222222", false))[0].id;
    expect(await errorOf(insert(ADMIN, "11111111", true))).toContain("duplicate");
    const logs = await db.query(`select count(*)::int n from public.admin_logs where target_type = 'viral_videos'`);
    expect((logs.rows[0] as { n: number }).n).toBe(2);
  });

  it("recusa número de vídeo, @ e link da loja inválidos", async () => {
    for (const [id, handle, url] of [
      ["abc", "loja", SHOP],
      ["33333333", "lo ja", SHOP],
      ["33333333", "loja", "http://x.com"],
      ["33333333", "loja", "javascript:alert(1)"],
    ]) {
      expect(
        await errorOf(
          as("authenticated", ADMIN, `insert into public.viral_videos (tiktok_video_id, author_handle, title, shop_url) values ($1, $2, 'x', $3)`, [id, handle, url]),
        ),
      ).toBeTruthy();
    }
  });

  it("usuário vê só publicados e não altera nem apaga", async () => {
    const rows = await as<{ id: string }>("authenticated", A, `select id from public.viral_videos`);
    expect(rows.map((r) => r.id)).toEqual([pub]);
    expect(await as("authenticated", A, `update public.viral_videos set title = 'x' returning id`)).toEqual([]);
    expect(await as("authenticated", A, `delete from public.viral_videos returning id`)).toEqual([]);
    expect(await errorOf(as("anon", null, `select id from public.viral_videos`))).toBeTruthy();
  });

  it("clique devolve o link da loja e conta uma vez por pessoa por dia", async () => {
    expect(await as("authenticated", A, `select public.record_viral_click($1) url`, [pub])).toEqual([{ url: SHOP }]);
    await as("authenticated", A, `select public.record_viral_click($1)`, [pub]);
    await as("authenticated", B, `select public.record_viral_click($1)`, [pub]);
    expect(await as("authenticated", A, `select public.record_viral_click($1) url`, [draft])).toEqual([{ url: null }]);
    const rank = await as<{ video_id: string; clicks: string }>("authenticated", A, `select * from public.viral_ranking(30)`);
    expect(rank.map((r) => [r.video_id, Number(r.clicks)])).toEqual([[pub, 2]]);
  });

  it("cliente não lê nem grava cliques direto; anon não chama as funções", async () => {
    expect(await errorOf(as("authenticated", A, `select * from public.viral_video_clicks`))).toBeTruthy();
    expect(await errorOf(as("authenticated", A, `insert into public.viral_video_clicks (video_id, user_id) values ($1, $2)`, [pub, A]))).toBeTruthy();
    expect(await errorOf(as("anon", null, `select public.record_viral_click($1)`, [pub]))).toBeTruthy();
    expect(await errorOf(as("anon", null, `select * from public.viral_ranking(30)`))).toBeTruthy();
  });
});
