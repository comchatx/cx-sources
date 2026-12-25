import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent";
import { afterEach, expect, it, vi } from "vitest";
import load, { Book, changes, keyOf, READERS, WHOSE, type Helper, type Json, type Line, type Reader, type Row } from "../extensions/changes.js";
import { scratch } from "./pi.js";

const START = Date.parse("2026-12-25T10:00:00.000Z"), MINUTE = 60_000, HOUR = 60 * MINUTE;
const iso = (at: number): string => new Date(at).toISOString();
const row = (over: Partial<Row> = {}): Row => ({ kind: "price", on: { type: "listing", name: "KETTLE" }, to: 24.5, how: "sent", ...over });

/** A tenant's tree with one source, `shop`, whose record's body lists its changes as rows. */
const world = (over: Partial<Reader> = {}, who: (id: string | null) => "cx" | Helper | undefined = () => "cx") => {
  const tree = scratch(), book = new Book(join(tree, "board", "me", "store-changes"));
  const clock = { now: START }, cx = vi.fn(async (_args: readonly string[]): Promise<unknown> => undefined);
  const reader: Reader = {
    source: "shop", kinds: ["price"],
    read: ({ record }) => (record["body"] === null ? [] : JSON.parse((record["body"] as { text: string }).text) as Row[]),
    open: (lines) => lines.filter((line) => line.how === "sent"), ask: async () => new Map(), ...over,
  };
  const leave = (name: string, at: number, rows: readonly Row[] | null, more: Json = {}): string => {
    const path = `raw/shop/${iso(at).slice(0, 10)}/${name}.ask.json`;
    mkdirSync(dirname(join(tree, path)), { recursive: true });
    writeFileSync(join(tree, path), JSON.stringify({ source: "shop", body: rows === null ? null : { text: JSON.stringify(rows) }, fetched_at: iso(at), bytes: null, file: null, session_id: "talk-1", ...more }));
    return path;
  };
  const begin = () => changes(tree, book, [reader], { now: () => clock.now, cx, who });
  const lines = (): Line[] => book.files().flatMap((file) => book.read(file));
  return { tree, book, clock, cx, leave, begin, lines };
};

it("keeps a line for each change of a new record, once, also over a start of cx, and the first moment of each kind", async () => {
  const w = world();
  w.leave("before", START - 1, [row()]);
  const round = w.begin();
  const path = w.leave("a", START + MINUTE, [row(), row({ kind: "minimum", to: null })]);
  await round(); await round();
  await w.begin()();
  expect(w.lines()).toEqual([
    { at: iso(START + MINUTE), run: "talk-1", by: "cx", ...row(), receipt: path, n: 0 },
    { at: iso(START + MINUTE), run: "talk-1", by: "cx", ...row({ kind: "minimum", to: null }), receipt: path, n: 1 },
  ]);
  w.clock.now += HOUR;
  w.begin();
  expect(w.book.since()).toEqual({ price: iso(START) });
});

it("reads neither a record without a conversation, as a read's and an older computer's are, nor another person's, and reads one cut short once it is whole", async () => {
  const w = world({}, (id) => (id === "theirs" ? undefined : "cx"));
  const round = w.begin();
  w.leave("a-read", START + 1, [row()], { session_id: undefined });
  w.leave("b-theirs", START + 1, [row()], { session_id: "theirs" });
  const path = w.leave("c-cut", START + 1, [row()]);
  const whole = readFileSync(join(w.tree, path), "utf8");
  // Files here are written by the real clock.
  w.clock.now = Date.now();
  writeFileSync(join(w.tree, path), whole.slice(0, 40));
  await round();
  expect(w.lines()).toEqual([]);
  writeFileSync(join(w.tree, path), whole);
  await round();
  expect(w.lines().map((line) => line.receipt)).toEqual([path]);
});

it("asks for a change still open 15 minutes after it, then each hour for a day, and mends its line in place", async () => {
  const ask = vi.fn(async (_lines: readonly Line[]) => new Map<Line, Partial<Row>>());
  const w = world({ ask });
  const round = w.begin();
  w.leave("a", START, [row(), row({ on: { type: "listing", name: "MUG" } })]);
  await round();
  const at = async (minutes: number) => { w.clock.now = START + minutes * MINUTE; await round(); return ask.mock.calls.length; };
  expect([await at(14), await at(15), await at(60), await at(74), await at(75)]).toEqual([0, 1, 1, 1, 2]);
  ask.mockImplementationOnce(async (lines) => new Map([[lines[0]!, { how: undefined }], [lines[1]!, { how: "refused", why: "Too low" }]]));
  await at(135);
  expect(w.lines().map(({ on, how, why, asked }) => [on.name, how, why, asked])).toEqual([["KETTLE", undefined, undefined, iso(START + 135 * MINUTE)], ["MUG", "refused", "Too low", iso(START + 135 * MINUTE)]]);
  expect(await at(400)).toBe(3);
  w.leave("b", START + 400 * MINUTE, [row()]);
  await round();
  expect(await at(400 + 24 * 60)).toBe(3);
});

it("asks nothing again at a start of cx before its time, also where the asking failed", async () => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  const ask = vi.fn(async () => { throw new Error("no answer"); }), w = world({ ask }), round = w.begin();
  w.leave("a", START, [row()]);
  w.clock.now = START + 16 * MINUTE;
  await round(); await round();
  await w.begin()();
  expect(ask).toHaveBeenCalledTimes(1);
  w.clock.now += HOUR;
  await w.begin()();
  expect(ask).toHaveBeenCalledTimes(2);
});

it("writes a quiet source's change once, over any start of cx and in whichever of its month's files it stands", async () => {
  const w = world(), october = Date.parse("2026-10-05T10:00:00.000Z"), long = "x".repeat(2_500_000);
  w.clock.now = october - 1;
  await w.begin()();
  w.leave("a", october, [row({ why: long })]);
  w.leave("b", october + 1, [row({ why: long })]);
  await w.begin()();
  const other = (at: string): Line => ({ ...row(), at, run: null, by: "cx", receipt: `raw/other/${at}`, n: 0 });
  w.book.add([other("2026-11-01T10:00:00.000Z")]); w.book.add([other("2026-12-01T10:00:00.000Z")]);
  expect(w.book.files("2026-10")).toHaveLength(2);
  await w.begin()(); await w.begin()();
  expect(w.lines()).toHaveLength(4);
});

it("reads new records in the order they were made, whatever their files are called, each with the lines before it", async () => {
  const past: unknown[] = [], w = world({ read: ({ record }, tools) => { past.push(tools.past.length); return JSON.parse((record["body"] as { text: string }).text) as Row[]; } }), round = w.begin();
  w.leave("a-last", START + 2, [row({ to: 3 })]); w.leave("z-first", START + 1, [row({ to: 2 })]);
  await round();
  expect(w.lines().map(({ to }) => to)).toEqual([2, 3]);
  expect(past).toEqual([0, 1]);
});

it("asks at once where the source answers at once, and only then each hour", async () => {
  const ask = vi.fn(async () => new Map()), w = world({ first: 0, ask }), round = w.begin();
  w.leave("a", START, [row()]);
  await round();
  expect(ask).toHaveBeenCalledTimes(1);
  w.clock.now += HOUR - 1;
  await round();
  expect(ask).toHaveBeenCalledTimes(1);
  w.clock.now += 1;
  await round();
  expect(ask).toHaveBeenCalledTimes(2);
});

it("a fault in one source's reading is told and stops neither the other source nor the next round", async () => {
  const told = vi.spyOn(console, "error").mockImplementation(() => undefined);
  const w = world({ ask: async () => { throw new Error("no answer"); } });
  const round = w.begin();
  w.leave("a", START, [row()]);
  w.clock.now = START + 20 * MINUTE;
  await round();
  w.leave("b", START + 20 * MINUTE, [row()]);
  await round();
  expect(w.lines()).toHaveLength(2);
  expect(told).toHaveBeenCalledWith("cx-sources: shop: no answer");
  told.mockRestore();
});

it("begins a month's next file before one is past what the page takes, and reads the newest first", () => {
  const w = world(), long = "x".repeat(1_500_000);
  const line = (at: string, n: number): Line => ({ at, run: null, by: "cx", ...row({ why: long }), receipt: "raw/shop/a", n });
  mkdirSync(w.book.dir, { recursive: true });
  for (const n of [0, 1, 2, 3, 4]) w.book.add([line("2026-12-25T10:00:00.000Z", n)]);
  w.book.add([line("2027-01-01T00:00:00.000Z", 5)]);
  expect(w.book.files()).toEqual(["2027-01.jsonl", "2026-12-3.jsonl", "2026-12-2.jsonl", "2026-12.jsonl"]);
  expect(w.book.files().map((file) => w.book.read(file).map(({ n }) => n))).toEqual([[5], [4], [2, 3], [0, 1]]);
  w.book.mend(Date.parse("2027-01-01T01:00:00.000Z"), new Map([[keyOf({ receipt: "raw/shop/a", n: 1 }), { why: "short" }]]));
  expect(w.book.read("2026-12.jsonl").map(({ why }) => why!.length)).toEqual([long.length, 5]);
});

it("hands a package what was read within the hour before a change, the newest first, a reply written over since as none", async () => {
  const seen: unknown[] = [];
  const w = world({ read: ({ record }, tools) => { seen.push([...tools.recent(record["fetched_at"] as string)].map((one) => [one.path.split("/").at(-1), one.reply()])); return []; } });
  const reply = (name: string, text: string, bytes = text.length) => { writeFileSync(join(w.tree, name), text); return { file: join(w.tree, name), bytes, session_id: undefined }; };
  const round = w.begin();
  w.leave("0800-old", START - 2 * HOUR, null, reply("old", "1"));
  w.leave("0930-read", START - HOUR / 2, null, reply("read", "2"));
  w.leave("0945-over", START - HOUR / 4, null, reply("over", "333", 1));
  w.leave("0100-named-early", START - HOUR / 3, null, reply("early", "5"));
  w.leave("1001-as-it-was-sent", START + MINUTE, null, reply("same", "6"));
  w.leave("1001-change", START + MINUTE, []);
  w.leave("1002-later", START + 2 * MINUTE, null, reply("later", "4"));
  await round();
  expect(seen).toEqual([[["0945-over.ask.json", undefined], ["0100-named-early.ask.json", 5], ["0930-read.ask.json", 2]]]);
});

it("asks through `cx raw` and keeps no file of the answer", async () => {
  let got: unknown;
  const w = world({ read: async (_receipt, tools) => { got = await tools.cx(["--method", "POST"], { a: 1 }); return []; } });
  let out = "";
  w.cx.mockImplementation(async (args) => {
    out = args.at(-1)!;
    expect(args.slice(0, 4)).toEqual(["raw", "shop", "--method", "POST"]);
    expect(JSON.parse(readFileSync(args[args.indexOf("--body") + 1]!, "utf8"))).toEqual({ a: 1 });
    writeFileSync(out, '{"ok":true}');
  });
  w.leave("a", START, []);
  await w.begin()();
  expect(got).toEqual({ ok: true });
  expect(() => readdirSync(dirname(out))).toThrow();
});

afterEach(() => { vi.unstubAllEnvs(); });
/** The extension on a bus of its own, as pi loads it beside the packages that answer it. */
const loaded = (cwd: string, answers: Readonly<Record<string, (data: never) => void>>) => {
  const handlers = new Map<string, (event: unknown, ctx: unknown) => void>();
  load({ on: (name: string, handler: never) => { handlers.set(name, handler); }, events: { emit: (channel: string, data: never) => { answers[channel]?.(data); }, on: () => () => undefined }, exec: vi.fn() } as unknown as ExtensionAPI);
  const ctx = { cwd, sessionManager: { getSessionId: () => "now", getSessionDir: () => join(cwd, "sessions") } } as unknown as ExtensionContext;
  return { start: () => handlers.get("session_start")?.({}, ctx), stop: () => handlers.get("session_shutdown")?.({}, ctx) };
};
const shop: Reader = { source: "shop", kinds: ["price"], read: () => [row()], open: () => [], ask: async () => new Map() };
const withReader = { [READERS]: ({ add }: { add: (reader: Reader) => void }) => { add(shop); } };

it("makes no folder on the board where no package reads changes, and does nothing in a helper's process", () => {
  const w = world();
  mkdirSync(join(w.tree, "board", "me"), { recursive: true });
  vi.stubEnv("CMX_TENANT_ROOT", w.tree);
  loaded(w.tree, {}).start();
  vi.stubEnv("PI_SUBAGENT_CHILD", "1");
  loaded(w.tree, withReader).start();
  expect(readdirSync(join(w.tree, "board", "me"))).toEqual([]);
});

it.each([
  ["own", ["cx", "cx", { agent: "ads" }]], ["member-1", ["cx", { agent: "ads" }]],
])("says who made a change on the computer of %s: a helper by its conversation, and among several people only this person's cx", async (person, by) => {
  const w = world();
  mkdirSync(join(w.tree, "board", "me"), { recursive: true });
  mkdirSync(join(w.tree, "sessions"));
  writeFileSync(join(w.tree, "sessions", "2026_mine.jsonl"), "");
  vi.stubEnv("CMX_TENANT_ROOT", w.tree); vi.stubEnv("CX_PERSON", person);
  const at = Date.now() + HOUR;
  w.leave("a", at, [], { session_id: "mine" }); w.leave("b", at, [], { session_id: "theirs" }); w.leave("c", at, [], { session_id: "helper" });
  const session = loaded(w.tree, { ...withReader, [WHOSE]: ({ id, is }: { id: string; is: (one: unknown) => void }) => { if (id === "helper") is({ agent: "ads" }); } });
  session.start();
  await vi.waitFor(() => { expect(w.lines()).toHaveLength(by.length); });
  session.stop();
  expect(w.lines().map((line) => line.by)).toEqual(by);
});
