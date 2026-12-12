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

it("reads a paid answer that did not land by the record its receipt names, which buys nothing, and says when there is none", () => {
  expect(skill).toContain("Where its receipt names a record id, `cx raw <source> --record <id>` reads the reply the gate kept of it and buys nothing");
  // The receipt's own words where the gate kept no record, and the gate's refusal for an id it holds none for (comchatx src/cx/receipt.ts, src/gate/refusals.ts).
  expect(skill).toContain("where the receipt says `reply not kept` the gate kept nothing to read, and an id the gate holds no record for is refused `raw_record_unknown`");
  expect(skill).not.toContain("repeat the ask unchanged");
});
