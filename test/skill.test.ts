import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";

const ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));
const skill = readFileSync(join(ROOT, "skills", "cx-sources", "SKILL.md"), "utf8");

it("says where the seller sees a source's price and this month's spend, in the page's own words, and that no command here reads them", () => {
  expect(skill).toContain("「按 {price} 从你的余额扣费。」 / \"Paid from your balance at {price}.\"");
  expect(skill).toContain("「本月 {amount}」 / \"{amount} this month\"");
  expect(skill).toContain("「{name}：本月 {amount}」 / \"{name}: {amount} this month\"");
  expect(skill).toContain("no command on this computer reads them");
});

it("offers no template asking for each source's price and this month's spend", () => {
  const prompts = (JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")) as { comchatx: { prompts: Record<string, unknown> } }).comchatx.prompts;
  expect(Object.keys(prompts)).toEqual(["cost-first"]);
  expect(existsSync(join(ROOT, "prompts", "data-costs.md"))).toBe(false);
});

it("reads a paid answer that did not land by its record, and never asks again for it", () => {
  expect(skill).toContain("read the paid answer with `cx raw <source> --record <id>`, the record id its receipt names");
  expect(skill).not.toContain("repeat the ask unchanged");
});
