import { describe, expect, it } from "vitest";
import { MAX_IMPORT_JSON_ITEMS, parseImportJson } from "@/lib/viral/import-json";
import { extractTikTokVideo } from "@/lib/viral/tiktok";

describe("parseImportJson", () => {
  it("lista de links", () => {
    const r = parseImportJson('["https://vm.tiktok.com/a", " ", "https://www.tiktok.com/video/7716973581699124500"]');
    expect("rows" in r && r.rows.map((x) => x.video)).toEqual(["https://vm.tiktok.com/a", "https://www.tiktok.com/video/7716973581699124500"]);
    expect("skipped" in r && r.skipped).toEqual(["Item 2: vazio."]);
  });

  it("objetos com shop null, produto, nome e preço", () => {
    const r = parseImportJson(
      JSON.stringify([
        { video: "https://x/1", shop: null },
        { link: "https://x/2", produto: "https://vm.tiktok.com/p", nome: "Fone", preco: 49.9 },
        { shop: "https://vm.tiktok.com/p" },
        42,
      ]),
    );
    if (!("rows" in r)) throw new Error("esperava linhas");
    expect(r.rows).toEqual([
      { video: "https://x/1", product: "", name: "", price: "" },
      { video: "https://x/2", product: "https://vm.tiktok.com/p", name: "Fone", price: "49.9" },
    ]);
    expect(r.skipped).toEqual(["Item 3: falta o link do vídeo.", "Item 4: formato não reconhecido."]);
  });

  it("objeto com a lista dentro", () => {
    const r = parseImportJson('{"videos": [{"video": "https://x/1"}]}');
    expect("rows" in r && r.rows).toHaveLength(1);
  });

  it("recusa JSON quebrado, vazio, grande demais e itens demais", () => {
    expect(parseImportJson("[{")).toHaveProperty("error");
    expect(parseImportJson("[]")).toHaveProperty("error");
    expect(parseImportJson('"oi"')).toHaveProperty("error");
    expect(parseImportJson(JSON.stringify(Array(MAX_IMPORT_JSON_ITEMS + 1).fill("https://x")))).toHaveProperty("error");
    expect(parseImportJson(JSON.stringify(Array(51).fill("https://x")), 50)).toHaveProperty("error");
    expect(parseImportJson(" ".repeat(200_001))).toHaveProperty("error");
  });

  it("aceita o BOM do Windows no começo", () => {
    expect(parseImportJson('﻿["https://x/1"]')).toHaveProperty("rows");
  });
});

describe("link /video/ID sem o @", () => {
  it("lê o número do vídeo", () => {
    expect(extractTikTokVideo("https://www.tiktok.com/video/7716973581699124500")).toEqual({ videoId: "7716973581699124500", handle: null });
    expect(extractTikTokVideo("https://www.tiktok.com/video/7716973581699124500?is_from_webapp=1")).toEqual({ videoId: "7716973581699124500", handle: null });
    expect(extractTikTokVideo("https://evil.com/video/7716973581699124500")).toBeNull();
  });
});
