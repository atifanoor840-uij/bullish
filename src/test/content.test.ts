import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { guides, programPages, type ContentPage } from "@/lib/content";
import { getPlan } from "@/lib/site-data";

const pages: ContentPage[] = [...Object.values(programPages), ...guides];
const text = (p: ContentPage) => JSON.stringify(p);

describe("content pages", () => {
  it("never ships an unconfirmed fact", () => {
    for (const p of pages) expect(text(p)).not.toMatch(/VERIFY|TODO/i);
  });

  it("states the same targets and drawdown as the pricing rules", () => {
    for (const p of Object.values(programPages)) {
      const rules = p.sections[0]!.list!.join("\n");
      for (const o of getPlan(p.plan, 100000).objectives)
        if (o.pct) expect(rules).toContain(`${o.pct}%`);
    }
  });

  it("lists every page in the sitemap once and only links to known content pages", () => {
    const sitemap = readFileSync("public/sitemap.xml", "utf8");
    const paths = pages.map((p) => p.path);
    for (const p of pages) {
      expect(sitemap.split(`https://www.bullish4ex.site${p.path}</loc>`)).toHaveLength(2);
      for (const l of p.related) if (l.href.startsWith("/guides/")) expect(paths).toContain(l.href);
    }
  });
});
