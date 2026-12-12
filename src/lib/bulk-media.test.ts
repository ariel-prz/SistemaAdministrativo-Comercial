import { describe, expect, it } from "vitest";
import { fileSlug, planBulkVideos } from "./bulk-media";

const products = new Map([
  ["copa-mix", { id: 4, name: "Copa Mix" }],
  ["sanduches", { id: 9, name: "Sánduches" }],
]);
const f = (name: string, type: string) => ({ name, type });

describe("fileSlug", () => {
  it("normaliza nombre de archivo al slug del producto", () => {
    expect(fileSlug("Copa Mix.MP4")).toBe("copa-mix");
    expect(fileSlug("Sánduches.webp")).toBe("sanduches");
    expect(fileSlug(".mp4")).toBe("");
  });
});

describe("planBulkVideos", () => {
  it("empareja video, póster y producto; reporta los videos sin producto", () => {
    const plan = planBulkVideos(
      [f("copa-mix.mp4", "video/mp4"), f("copa-mix.webp", "image/webp"), f("sanduches.mp4", "video/mp4"), f("mocaccino.mp4", "video/mp4")],
      products,
    );
    expect(plan.matches.map((m) => [m.slug, m.productId, m.poster?.name ?? null])).toEqual([
      ["copa-mix", 4, "copa-mix.webp"],
      ["sanduches", 9, null],
    ]);
    expect(plan.unmatched).toEqual(["mocaccino"]);
  });

  it("prefiere MP4 sobre WEBM e ignora otros tipos", () => {
    const plan = planBulkVideos([f("copa-mix.webm", "video/webm"), f("copa-mix.mp4", "video/mp4"), f("copa-mix.txt", "text/plain")], products);
    expect(plan.matches[0].video.type).toBe("video/mp4");
    expect(plan.matches[0].poster).toBeNull();
  });

  it("sin archivos no hay nada que subir", () => {
    expect(planBulkVideos([], products)).toEqual({ matches: [], unmatched: [] });
  });
});
