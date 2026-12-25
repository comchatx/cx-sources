// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, expect, it, vi } from "vitest";

const ROOT = process.cwd();
const PART = readFileSync(join(ROOT, "page", "changes.js"), "utf8");
const borrowed = (...path: string[]): string => readFileSync(join(ROOT, "node_modules", "@comchatx", ...path), "utf8");
new Function(borrowed("cx-board", "kit", "kit.js"))();

/** An element's name is taken once a window, so each page placed here has a name of its own; what the part does is the same. */
let placed = 0;
type Files = Record<string, string>;
function open(files: Files, locale = "zh") {
  const name = `cx-sources-changes-${++placed}`, hearing: Record<string, (() => void)[]> = {}, refused: { code?: string } = {};
  const later = async <T,>(value: () => T): Promise<T> => { await new Promise((done) => setTimeout(done, 1)); if (refused.code) throw new Error(refused.code); return value(); };
  const board = {
    context: { locale }, on: (of: string, listener: () => void) => { (hearing[of] ??= []).push(listener); },
    list: vi.fn(() => later(() => Object.entries(files).map(([file, raw]) => ({ file, modified: [...raw].reduce((sum, one) => (sum * 31 + one.codePointAt(0)!) % 1_000_003, 7), size: raw.length })))),
    read: vi.fn((file: string) => later(() => { if (files[file] === undefined) throw new Error("no_file"); return files[file]; })),
  };
  document.documentElement.dataset["locale"] = locale;
  document.body.className = "kit";
  Object.defineProperty(window, "cxBoard", { configurable: true, value: board });
  document.body.innerHTML = `<div class="kit-page" id="page"><${name}></${name}></div>`;
  new Function(PART.replace('PART = "cx-sources-changes"', `PART = "${name}"`))();
  return { files, board, refused, tell: async (of: string) => { for (const one of hearing[of] ?? []) one(); await settle(); } };
}
afterEach(() => { document.body.replaceChildren(); });
const settle = async (): Promise<void> => { for (let n = 0; n < 20; n += 1) await new Promise((done) => setTimeout(done, 2)); };

const two = (n: number): string => String(n).padStart(2, "0");
/** A moment of today, `minutes` after noon by the reader's clock, or of `days` before. */
const at = (minutes: number, days = 0): string => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - days); return new Date(d.getTime() + minutes * 60_000).toISOString(); };
type Line = Record<string, unknown>;
let receipts = 0;
const line = (over: Line = {}): Line => ({ at: at(0), run: "r1", by: "cx", kind: "price", on: { type: "listing", name: "MUG", asin: "B000000001" }, store: "A3EXAMPLE", storeName: "Example Shop", market: "ATVPDKIKX0DER", country: "US", currency: "USD", from: 24.5, to: 23.99, receipt: `raw/a/${++receipts}`, n: 0, ...over });
const bid = (n: number, over: Line = {}): Line => line({ kind: "bid", on: { type: "keyword", id: `${n}`, name: `kettle ${n}`, match: "exact", campaign: "Kettles", campaignId: "77" }, from: 1, to: 1.1, at: at(n), ...over });
const month = (when = at(0)): string => when.slice(0, 7);
const SINCE = { "since.json": JSON.stringify({ price: at(0, 40), bid: at(0, 3) }) };
/** The record's files of these lines, each in its UTC month's. */
const record = (...lines: Line[]): Files => { const made: Files = { ...SINCE }; for (const one of lines) { const file = `${month(String(one["at"]))}.jsonl`; made[file] = `${made[file] ?? ""}${JSON.stringify(one)}\n`; } return made; };
/** The lines as they are read aloud or quoted. */
const rows = (): string[] => [...document.querySelectorAll<HTMLElement>(".sc-list > li")].map((one) => one.textContent.replace(/\s+/g, " ").trim());

it("draws a change as one sentence: what, from what to what, when, by whom; and the day the record began", async () => {
  open(record(line(), line({ at: at(5), by: { agent: "buy-box", title: { zh: "Buy Box 帮手", en: "Buy Box helper" }, face: 3 }, from: undefined, on: { type: "listing", name: "TRAY" } }), line({ at: at(20), kind: "minimum", from: null, to: 20 })));
  await settle();
  expect(rows()).toEqual(["MUG 最低价 从 未设置 更改为 $20.00 12:20 cx", "TRAY 价格 原来的值未知，更改为 $23.99 12:05 Buy Box 帮手", "MUG 价格 从 $24.50 更改为 $23.99 12:00 cx"]);
  expect(document.querySelector(".bp-head")!.textContent).toBe("今天");
  // Of the kinds' first moments, the earliest.
  const began = new Date(at(0, 40));
  expect(document.querySelector(".sc-foot")!.textContent).toContain(`${began.getMonth() + 1}月${began.getDate()}日开始记录价格和广告的更改`);
  open(record(line({ by: { agent: "x", title: "Price helper", face: 1 }, how: "refused", why: "Price is under the minimum." })), "en");
  await settle();
  expect(rows()).toEqual(["MUG price from $24.50 to $23.99 Not accepted Price is under the minimum. 12:00 Price helper"]);
});

it("with nothing recorded, and before the record's folder is made, says what will stand here", async () => {
  for (const files of [{}, SINCE]) {
    open(files);
    await settle();
    expect(document.getElementById("page")!.textContent.trim()).toBe("cx 和帮手更改价格或广告后，会列在这里。");
  }
});

it("four changes and more of one act are one row, which opens to each; three stand as they are, each at its own time; a gap over ten minutes ends an act", async () => {
  open(record(bid(1), bid(2), bid(3)));
  await settle();
  expect(rows()).toHaveLength(3);
  open(record(bid(1), bid(2), bid(3), bid(4, { how: "refused", why: "No." })));
  await settle();
  expect(rows()).toEqual(["4 个关键词 竞价 从 $1.00 更改为 $1.10 1 个未通过 12:04 cx 精准匹配 · Kettles"]);
  document.querySelector<HTMLButtonElement>(".sc-act")!.click();
  expect([...document.querySelectorAll(".sc-each .sc-title")].map((one) => one.textContent)).toEqual(["kettle 4", "kettle 1", "kettle 2", "kettle 3"].sort((a, b) => (a === "kettle 4" ? -1 : b === "kettle 4" ? 1 : b.localeCompare(a))));
  expect(document.activeElement).toBe(document.querySelector(".sc-act"));
  open(record(bid(1), bid(2), line({ at: at(2.5) }), bid(3), bid(14)));
  await settle();
  expect([...document.querySelectorAll(".sc-title")].map((one) => one.textContent)).toEqual(["kettle 14", "kettle 3", "MUG", "kettle 2", "kettle 1"]);
});

it("a campaign and what is made in it are one row, by the campaign's number, also where two have one name", async () => {
  const made = (type: string, id: string, over: Line = {}): Line => line({ kind: "made", from: undefined, to: undefined, on: { type, id, name: id, ...over } });
  const home = (id: string) => [made("campaign", id, { name: "Spring" }), made("group", `g${id}`, { campaign: "Spring", campaignId: id }), made("keyword", `k${id}`, { campaign: "Spring", campaignId: id, match: "exact" })];
  open(record(...home("7"), ...home("8")));
  await settle();
  expect(rows()).toEqual(["Spring 广告活动 已添加 12:00 cx", "Spring 广告活动 已添加 12:00 cx"]);
});

it("已添加 and 已更改 are said of what Amazon has confirmed, and in one row those sent and those refused are counted for themselves; an ad setting nobody drew, one end known, and a portfolio with no name", async () => {
  const other = (over: Line, on: Line = { type: "campaign", id: "77", name: "Kettles" }): Line => line({ kind: "other", on, from: undefined, to: undefined, currency: undefined, ...over }), four = (run: string, hows: string, of: (n: number, over: Line) => Line): Line[] => [...hows].map((how, n) => of(n, { run, at: at(n - 60 * Number(run)), how: { s: "sent", r: "refused" }[how] })), set = (n: number, over: Line) => other(over, { type: "campaign", id: `${n}`, name: `C${n}` }), word = (n: number, over: Line) => bid(n, { kind: "made", from: undefined, to: 1.2, ...over }), raise = (n: number, over: Line) => bid(n, { to: 1.1 + n, ...over });
  open(record(other({ at: at(1) }), other({ at: at(12), to: 20, currency: "USD" }), other({ at: at(24), how: "refused", why: "No." }), other({ at: at(36), how: "sent" }), other({ at: at(48) }, { type: "other", id: "5" })));
  await settle();
  expect(rows()).toEqual(["未知广告组合 其他广告设置 已更改 12:48 cx 编号 5", "Kettles 其他广告设置 已提交 12:36 cx", "Kettles 其他广告设置 未通过 No. 12:24 cx", "Kettles 其他广告设置 原来的值未知，更改为 $20.00 12:12 cx", "Kettles 其他广告设置 已更改 12:01 cx"]);
  open(record(...four("0", "sddd", set), ...four("1", "sssr", word), ...four("2", "ddsr", word), ...four("3", "rrrr", word), ...four("4", "ddsr", raise), ...four("5", "sssr", raise), ...four("6", "ssss", raise), ...four("7", "s", word), ...four("8", "r", word)));
  await settle();
  expect(rows().map((one) => one.replace(/ \d\d:\d\d cx.*/, ""))).toEqual(["3 个广告活动 其他广告设置 已更改 1 个已提交", "3 个关键词 已提交 · 1 个未通过", "2 个关键词 已添加 1 个已提交 · 1 个未通过", "4 个关键词 未通过", "4 个关键词 竞价 平均 +60% 1 个已提交 · 1 个未通过", "4 个关键词 竞价 3 个已提交 · 1 个未通过", "4 个关键词 竞价 平均 +160% 已提交", "kettle 0 关键词 竞价 $1.20 已提交", "kettle 0 关键词 未通过"]);
});

it("a number whose money is not named stands bare, a value that is a word is no money, and a thing or a kind of a later package takes no other line with it", async () => {
  open(record(line({ at: at(1), currency: undefined }), line({ at: at(12), kind: "state", on: { type: "keyword", name: "red" }, from: "enabled", to: "paused" }), line({ at: at(24), kind: "state", on: { type: "keyword", name: "blue" }, from: "enabled", to: "LEARNING" }),
    line({ at: at(36), kind: "made", on: { type: "audience", name: "Buyers" }, from: undefined, to: undefined }), line({ at: at(48), kind: "bid", on: { type: "negativeTarget", id: "9" } }), line({ kind: "toString" }), line({ kind: "colour" })));
  await settle();
  expect(rows()).toEqual(["未知否定投放目标 竞价 从 $24.50 更改为 $23.99 12:48 cx 编号 9", "Buyers 已添加 12:36 cx", "blue 状态 从 已启用 更改为 LEARNING 12:24 cx", "red 状态 从 已启用 更改为 已暂停 12:12 cx", "MUG 价格 从 24.5 更改为 23.99 12:01 cx"]);
  expect(document.body.textContent).not.toContain("undefined");
  // Many of a thing with no word are not counted as anything: each stands as its line.
  open(record(...[1, 2, 3, 4].map((n) => line({ at: at(n), kind: "made", on: { type: "audience", name: `B${n}` }, from: undefined, to: undefined }))));
  await settle();
  expect(rows()).toHaveLength(4);
});

it("every kind and thing the two Amazon packages write has its words in each language", async () => {
  for (const [locale, words] of [["zh", ["价格", "最低价", "最高价", "促销价", "企业商品价格"]], ["en", ["price", "minimum price", "maximum price", "sale price", "business price"]]] as const) {
    open(record(...["price", "minimum", "maximum", "sale", "business"].map((kind, k) => line({ kind, at: at(60 - 11 * k) }))), locale);
    await settle();
    expect([...document.querySelectorAll(".sc-kind")].map((one) => one.textContent)).toEqual(words);
  }
});

it("a store and a marketplace are named where the list holds more than one, by the country the line carries, else by its identifier", async () => {
  open(record(line({ at: at(1) }), line({ at: at(12), store: "B", storeName: "Other Shop", market: "A1VC38T7YXB528", country: "JP", currency: "JPY", from: 2000, to: 1900 }), line({ at: at(24), market: "ANEWMARKET", country: undefined })));
  await settle();
  expect(rows().map((one) => one.replace(/^.*cx /, ""))).toEqual(["Example Shop · ANEWMARKET", "Other Shop · 日本站", "Example Shop · 美国站"]);
});

it("reads a month's later files first and both; a line cut short, and one that is no change, are passed over", async () => {
  const files = record(line({ at: at(1), on: { type: "listing", name: "ONE" } })), first = `${month()}.jsonl`;
  files[`${month()}-2.jsonl`] = `null\n[1]\n${JSON.stringify(line({ at: at(2), on: { type: "listing", name: "TWO" } }))}\n${JSON.stringify(line({ at: "soon" }))}\n{"at":"${at(3)}","ki`;
  files[`${month()}-10.jsonl`] = `${JSON.stringify(line({ at: at(30), on: { type: "listing", name: "TEN" } }))}\n`;
  const { board } = open(files);
  await settle();
  expect(board.read.mock.calls.map(([file]) => file)).toEqual(["since.json", `${month()}-10.jsonl`, `${month()}-2.jsonl`, first]);
  expect([...document.querySelectorAll(".sc-title")].map((one) => one.textContent)).toEqual(["TEN", "TWO", "ONE"]);
});

it("a file changed is read again alone, and what is open or typed stays; the search finds by day, name and value", async () => {
  const lines = Array.from({ length: 24 }, (_, k) => line({ at: at(-k, k % 3), run: `r${k}`, on: { type: "listing", name: `SKU-${two(k)}` } })), { files, board, tell } = open(record(...lines));
  await settle();
  const field = document.querySelector<HTMLInputElement>(".sc-find input")!;
  field.value = "sku-07"; field.dispatchEvent(new Event("input"));
  expect([...document.querySelectorAll(".sc-title")].map((one) => one.textContent)).toEqual(["SKU-07"]);
  board.read.mockClear();
  const file = `${month()}.jsonl`;
  files[file] = `${files[file] ?? ""}${JSON.stringify(line({ at: at(40), on: { type: "listing", name: "SKU-07-B" } }))}\n`; await tell("files");
  expect(board.read.mock.calls.map(([one]) => one)).toEqual(["since.json", file]);
  expect([field.isConnected, field.value, [...document.querySelectorAll(".sc-title")].map((one) => one.textContent)]).toEqual([true, "sku-07", ["SKU-07-B", "SKU-07"]]);
  field.value = "nowhere"; field.dispatchEvent(new Event("input"));
  expect(document.querySelector(".sc-none")!.textContent).toBe("没有与“nowhere”匹配的更改。");
});

it("past twenty lines, 显示更多 brings the rest, the keyboard on the first of them", async () => {
  open(record(...Array.from({ length: 24 }, (_, k) => line({ at: at(k), run: `r${k}`, on: { type: "listing", name: `SKU-${two(k)}` } }))));
  await settle();
  expect(document.querySelectorAll(".sc-list > li .sc-title")).toHaveLength(20);
  document.querySelector<HTMLButtonElement>(".sc-more")!.click();
  expect([document.querySelectorAll(".sc-list > li .sc-title").length, document.querySelector(".sc-more"), document.activeElement?.querySelector(".sc-title")?.textContent]).toEqual([24, null, "SKU-03"]);
});

it("with cx's computer off nothing is asked by the clock; another refusal is asked again; the board's word that files changed brings a reading", async () => {
  const { board, refused, tell } = open(record(line()));
  refused.code = "box_not_running";
  await new Promise((done) => setTimeout(done, 3300));
  expect(board.list).toHaveBeenCalledTimes(1);
  refused.code = "busy"; await tell("files");
  expect(board.list).toHaveBeenCalledTimes(2);
  delete refused.code; await new Promise((done) => setTimeout(done, 3300));
  expect([board.list.mock.calls.length, rows().length]).toEqual([3, 1]);
}, 15_000);

it("the helpers' marks and tints are cx-schedule's, word for word", () => {
  const theirs = borrowed("cx-schedule", "page", "task-row.js"), between = (text: string, from: string, to: string): string => text.slice(text.indexOf(from), text.indexOf(to, text.indexOf(from)));
  const ours = between(PART, "  const RING = [", "  function markOf(");
  expect(ours.length).toBeGreaterThan(1500);
  expect(theirs).toContain(ours);
  expect(theirs).toContain(between(PART, '  :root, [data-theme="light"] {', "  /* An act of many"));
});

it("is handed to pages by the name the Amazon packages place, one that begins with this package's", () => {
  const field = (JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")) as { name: string; comchatx: { parts: Record<string, string>; board?: unknown } });
  expect(field.comchatx.parts).toEqual({ "cx-sources-changes": "page/changes.js" });
  // The tab is the Amazon packages' to declare: a seller of Keepa alone has none, and needs no board.
  expect(field.comchatx.board).toBeUndefined();
  expect(PART).toContain('PART = "cx-sources-changes"');
});
