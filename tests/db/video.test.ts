/** Vídeo de IA: desconta 1 crédito, devolve uma única vez se falhar e só o servidor muda o status. */
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";

const root = join(__dirname, "..", "..");
let db: PGlite;
const A = "00000000-0000-4000-8000-00000000000a";
const B = "00000000-0000-4000-8000-00000000000b";
const IMG = "https://cdn.exemplo.com/foto.jpg";
let product = "";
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

const balance = async (uid: string) =>
  (await db.query<{ balance: number }>(`select balance from public.credits where user_id = $1`, [uid])).rows[0].balance;

const start = (uid: string, productId: string | null = product, image = IMG, prompt = "Câmera girando", duration = 5) =>
  as<{ id: string }>("authenticated", uid, `select public.start_video_generation($1, $2, $3, $4) id`, [productId, image, prompt, duration]).then((r) => r[0].id);

beforeAll(async () => {
  db = new PGlite();
  await db.exec(readFileSync(join(__dirname, "supabase-stub.sql"), "utf8"));
  const dir = join(root, "supabase", "migrations");
  for (const f of readdirSync(dir).sort()) await db.exec(readFileSync(join(dir, f), "utf8"));
  await db.query(`insert into auth.users (id, email) values ($1, 'a@t.com'), ($2, 'b@t.com')`, [A, B]);
  const rows = await db.query<{ id: string }>(
    `insert into public.products (slug, name, price_cents, commission_cents, source_platform, is_published)
     values ('fone', 'Fone', 10000, 1000, 'Shopee', true), ('rascunho', 'Rascunho', 5000, 500, 'Hotmart', false) returning id`,
  );
  [product, draft] = rows.rows.map((r) => r.id);
  await as("service_role", null, `select public.apply_plan_allowance($1, 2, 'Plano', 'invoice:v1')`, [A]);
}, 60_000);

describe("vídeo de IA", () => {
  it("desconta 1 crédito por vídeo e nunca deixa o saldo negativo", async () => {
    const id1 = await start(A);
    const id2 = await start(A);
    expect(id1).not.toBe(id2);
    expect(await balance(A)).toBe(0);
    expect(await errorOf(start(A))).toContain("insufficient_credits");
    expect(await balance(A)).toBe(0);
    expect(await errorOf(start(B))).toContain("insufficient_credits");
  });

  it("valida produto, imagem, texto e duração", async () => {
    await as("service_role", null, `select public.apply_plan_allowance($1, 5, 'Plano', 'invoice:v2')`, [B]);
    expect(await errorOf(start(B, draft))).toContain("product_not_found");
    expect(await errorOf(start(B, null, "http://x.com/a.jpg"))).toContain("invalid_image");
    expect(await errorOf(start(B, null, IMG, "a"))).toContain("invalid_prompt");
    expect(await errorOf(start(B, null, IMG, "Câmera", 7))).toContain("invalid_duration");
    expect(await errorOf(as("anon", null, `select public.start_video_generation(null, $1, 'abc', 5)`, [IMG]))).toBeTruthy();
    expect(await balance(B)).toBe(5);
  });

  it("aceita no máximo 3 vídeos em produção por pessoa", async () => {
    await start(B, null);
    await start(B, null);
    await start(B, null);
    expect(await errorOf(start(B, null))).toContain("too_many_pending");
    expect(await balance(B)).toBe(2);
  });

  it("usuário não muda o status nem pega crédito de volta sozinho", async () => {
    const [{ id }] = await db.query<{ id: string }>(`select id from public.video_generations where user_id = $1 limit 1`, [A]).then((r) => r.rows);
    for (const sql of [
      `select public.fail_video_generation($1, 'x')`,
      `select public.complete_video_generation($1, 'x')`,
      `select public.mark_video_submitted($1, 'r', 'https://queue.fal.run/s', 'https://queue.fal.run/r')`,
    ]) {
      expect(await errorOf(as("authenticated", A, sql, [id]))).toBeTruthy();
    }
    expect(await errorOf(as("authenticated", A, `update public.video_generations set status = 'done' where id = $1`, [id]))).toBeTruthy();
    expect(await errorOf(as("authenticated", A, `insert into public.video_generations (user_id, prompt, image_url, duration_seconds) values ($1, 'abc', $2, 5)`, [A, IMG]))).toBeTruthy();
    expect(await balance(A)).toBe(0);
  });

  it("dono vê os próprios vídeos, mas não os endereços internos do provedor", async () => {
    expect((await as("authenticated", A, `select id from public.video_generations`)).length).toBe(2);
    expect((await as("authenticated", B, `select id from public.video_generations where user_id = $1`, [A])).length).toBe(0);
    expect(await errorOf(as("authenticated", A, `select provider_status_url from public.video_generations`))).toBeTruthy();
  });

  it("falha devolve o crédito uma única vez", async () => {
    const [{ id }] = (await db.query<{ id: string }>(`select id from public.video_generations where user_id = $1 order by created_at limit 1`, [A])).rows;
    expect(await as("service_role", null, `select public.fail_video_generation($1, 'Erro do provedor') ok`, [id])).toEqual([{ ok: true }]);
    expect(await as("service_role", null, `select public.fail_video_generation($1, 'De novo') ok`, [id])).toEqual([{ ok: false }]);
    expect(await as("service_role", null, `select public.complete_video_generation($1, 'x') ok`, [id])).toEqual([{ ok: false }]);
    expect(await balance(A)).toBe(1);
    const refunds = await db.query(`select 1 from public.credit_transactions where idempotency_key = $1`, [`video_refund:${id}`]);
    expect(refunds.rows.length).toBe(1);
  });

  it("vídeo pronto não pode ser marcado como falho depois (sem crédito extra)", async () => {
    const [{ id }] = (
      await db.query<{ id: string }>(`select id from public.video_generations where user_id = $1 and status = 'queued' limit 1`, [A])
    ).rows;
    expect(await as("service_role", null, `select public.mark_video_submitted($1, 'req', 'https://queue.fal.run/s', 'https://queue.fal.run/r') ok`, [id])).toEqual([{ ok: true }]);
    expect(await as("service_role", null, `select public.complete_video_generation($1, $2) ok`, [id, `${A}/${id}.mp4`])).toEqual([{ ok: true }]);
    expect(await as("service_role", null, `select public.fail_video_generation($1, 'tarde') ok`, [id])).toEqual([{ ok: false }]);
    expect(await balance(A)).toBe(1);
  });

  it("caminho do arquivo pronto precisa ser do próprio dono", async () => {
    const id = await start(A, null);
    expect(await errorOf(as("service_role", null, `select public.complete_video_generation($1, '../../etc/passwd')`, [id]))).toBeTruthy();
  });
});
