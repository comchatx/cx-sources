import { mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent";

/** cx-sources asks with `{ add }` which packages read changes; each answers at once with its `Reader`. */
export const READERS = "cx-sources:change-readers:v1";
/** Asked with `{ id, is }`, whose the conversation `id` is: a package that keeps helpers answers at once with the helper's facts. */
export const WHOSE = "cx-sources:whose-conversation:v1";
/** The folder of the seller's board the page reads, named as the tab the Amazon packages declare. */
export const TAB = "store-changes";

const MINUTE = 60_000, HOUR = 60 * MINUTE, DAY = 24 * HOUR;
/** How often new records are looked for, and when a change's outcome is asked for: first, then each `AGAIN`, up to `LAST` after it. */
const LOOK = 15_000, FIRST = 15 * MINUTE, AGAIN = HOUR, LAST = DAY;
/** The page takes a file of 5 MB at most; a month's next file begins before that, with room for a file's lines to grow by their reasons. */
const ROOM = 4 * 1024 * 1024;

export type Json = { readonly [key: string]: unknown };
export type Helper = { readonly agent: string; readonly title: unknown; readonly face: number };
/** What a source's package says of one change. A value is left out where nobody read it and `null` where there was none. */
export type Row = {
  readonly kind: string; readonly on: { readonly type: string; readonly name?: string; readonly id?: string } & Json;
  readonly store?: string; readonly storeName?: string; readonly market?: string; readonly country?: string; readonly currency?: string;
  readonly from?: unknown; readonly to?: unknown;
  /** `sent` until it is seen in force, `refused` with the source's own words; left out once it is in force. */
  readonly how?: "sent" | "refused" | undefined; readonly why?: string;
};
/** A line of the record: the change, when, in which conversation and by whom, and the `n`th change of the record `receipt` names. */
export type Line = Row & { readonly at: string; readonly run: string | null; readonly by: "cx" | Helper; readonly receipt: string; readonly n: number;
  /** When the source was last asked about it, so that a start of cx asks nothing before its time. */
  readonly asked?: string };
/** A record `cx raw` left, by its path under the tenant's tree, and the reply it names, where that is still there. */
export type Receipt = { readonly path: string; readonly record: Json; readonly reply: () => unknown };
export type Tools = {
  /** `cx raw <source> …`, its reply read and kept nowhere; nothing where it failed. */
  readonly cx: (args: readonly string[], body?: unknown) => Promise<unknown>;
  /** What was fetched from a source within the hour before `at`, the newest first. */
  readonly recent: (at: string) => Iterable<Receipt>;
  /** The record a line came from: whom the call was sent to, and for which account. */
  readonly record: (line: Line) => Json;
  /** The lines kept already in the newest two files, for a name or a value they hold. */
  readonly past: readonly Line[];
};
export type Reader = {
  readonly source: string; readonly kinds: readonly string[];
  /** The changes a record holds, in the order they were sent; none for a call that changes nothing. */
  readonly read: (receipt: Receipt, tools: Tools) => Promise<readonly Row[]> | readonly Row[];
  /** How long after a change its source is first asked about it, where that is not a quarter of an hour. */
  readonly first?: number;
  /** Of the last day's lines, those something is still to be asked for. */
  readonly open: (lines: readonly Line[]) => readonly Line[];
  /** What the source answered for them: for a line, what its fields are now. */
  readonly ask: (lines: readonly Line[], tools: Tools) => Promise<ReadonlyMap<Line, Partial<Row>>>;
};

const object = (value: unknown): value is Json => typeof value === "object" && value !== null && !Array.isArray(value);
const parsed = (file: string): unknown => { try { return JSON.parse(readFileSync(file, "utf8")) as unknown; } catch { return undefined; } };
const names = (dir: string): string[] => { try { return readdirSync(dir); } catch { return []; } };
/** Whole beside its name, then over it: the page never reads half a file. */
const replace = (file: string, text: string): void => { writeFileSync(`${file}.new`, text); renameSync(`${file}.new`, file); };

/** The record on the seller's board: `since.json`, the first moment of each kind, and a file a month, `2026-12.jsonl`, `2026-12-2.jsonl` and on. */
export class Book {
  readonly dir: string;
  constructor(dir: string) { this.dir = dir; }
  /** The files of a month, or of all, the newest first. */
  files(month?: string): string[] {
    const part = (name: string): [string, number] => [name.slice(0, 7), Number(/^\d{4}-\d{2}-(\d+)\./.exec(name)?.[1] ?? 1)];
    return names(this.dir).filter((name) => /^\d{4}-\d{2}(-\d+)?\.jsonl$/.test(name) && (month === undefined || name.startsWith(month)))
      .sort((a, b) => { const [am, an] = part(a), [bm, bn] = part(b); return am === bm ? bn - an : am < bm ? 1 : -1; });
  }
  read(file: string): Line[] {
    let text = "";
    try { text = readFileSync(join(this.dir, file), "utf8"); } catch { return []; }
    return text.split("\n").flatMap((line) => { try { return line === "" ? [] : [JSON.parse(line) as Line]; } catch { return []; } });
  }
  add(lines: readonly Line[]): void {
    for (const month of new Set(lines.map((line) => line.at.slice(0, 7)))) {
      const text = lines.filter((line) => line.at.startsWith(month)).map((line) => `${JSON.stringify(line)}\n`).join("");
      const [last] = this.files(month);
      const full = last !== undefined && statSync(join(this.dir, last)).size + Buffer.byteLength(text) > ROOM;
      const file = last === undefined ? `${month}.jsonl` : full ? `${month}-${this.files(month).length + 1}.jsonl` : last;
      replace(join(this.dir, file), (last === file ? readFileSync(join(this.dir, file), "utf8") : "") + text);
    }
  }
  /** The last day's lines, by the files that hold them. */
  open(now: number): { readonly file: string; readonly lines: Line[] }[] {
    const months = new Set([now, now - LAST].map((at) => new Date(at).toISOString().slice(0, 7)));
    return [...months].flatMap((month) => this.files(month)).map((file) => ({ file, lines: this.read(file) }));
  }
  /** Each line given, with what is now known of it, in its own place. */
  mend(now: number, found: ReadonlyMap<string, Partial<Line>>): void {
    for (const { file, lines } of this.open(now)) {
      if (lines.some((line) => found.has(keyOf(line)))) replace(join(this.dir, file), lines.map((line) => `${JSON.stringify({ ...line, ...found.get(keyOf(line)) })}\n`).join(""));
    }
  }
  since(): Record<string, string> { const value = parsed(join(this.dir, "since.json")); return object(value) ? value as Record<string, string> : {}; }
  begin(kinds: readonly string[], now: number): void {
    const since = this.since(), missing = kinds.filter((kind) => since[kind] === undefined);
    if (missing.length > 0) replace(join(this.dir, "since.json"), `${JSON.stringify({ ...since, ...Object.fromEntries(missing.map((kind) => [kind, new Date(now).toISOString()])) })}\n`);
  }
}
export const keyOf = (line: Pick<Line, "receipt" | "n">): string => `${line.receipt} ${line.n}`;

export type Ports = {
  readonly now: () => number;
  readonly cx: (args: readonly string[]) => Promise<unknown>;
  /** Who made a conversation's changes; nothing for one that is another person's. */
  readonly who: (id: string | null) => "cx" | Helper | undefined;
};

/** Reads new records into lines and asks for what is still open, one round at a time; `tree` holds `raw/`, `book` the lines. */
export function changes(tree: string, book: Book, readers: readonly Reader[], ports: Ports): () => Promise<void> {
  const seen = new Set<string>(), months = new Set<string>();
  mkdirSync(book.dir, { recursive: true });
  book.begin(readers.flatMap((one) => one.kinds), ports.now());
  /** Whether a record of that moment stands in the book, in whichever of its month's files. */
  const isKept = (path: string, at: string): boolean => {
    const month = at.slice(0, 7);
    if (!months.has(month)) { months.add(month); for (const file of book.files(month)) for (const line of book.read(file)) seen.add(line.receipt); }
    return seen.has(path);
  };

  const receipt = (path: string): Receipt | undefined => {
    const record = parsed(join(tree, path));
    if (!object(record)) return undefined;
    return { path, record, reply: () => {
      if (typeof record["file"] !== "string") return undefined;
      const file = record["file"].startsWith("/") ? record["file"] : join(tree, path, "..", record["file"]);
      // A file cx named may have been written over since: it is the reply only at the reply's size.
      try { return statSync(file).size === record["bytes"] ? parsed(file) : undefined; } catch { return undefined; }
    } };
  };
  const days = (source: string): string[] => names(join(tree, "raw", source)).filter((one) => /^\d{4}-\d{2}-\d{2}$/.test(one)).sort().slice(-2);
  const records = (source: string): string[] => days(source).flatMap((day) => names(join(tree, "raw", source, day)).filter((one) => one.endsWith(".ask.json")).sort().map((one) => `raw/${source}/${day}/${one}`));
  // One pass over the new records reads each reply once, however many of them it is looked through for.
  const toolsFor = (source: string, replies = new Map<string, unknown>(), receipts = new Map<string, Receipt | undefined>(), kept: { past?: readonly Line[] } = {}): Tools => ({
    get past() { return (kept.past ??= book.files().slice(0, 2).flatMap((file) => book.read(file))); },
    record: (line) => receipt(line.receipt)?.record ?? {},
    recent: function* (at) {
      for (const path of records(source)) if (!receipts.has(path)) receipts.set(path, receipt(path));
      const when = (one: Receipt): number => Date.parse(String(one.record["fetched_at"]));
      for (const one of [...receipts.values()].filter((one) => one !== undefined).filter((one) => when(one) < Date.parse(at) && when(one) >= Date.parse(at) - HOUR).sort((a, b) => when(b) - when(a))) {
        const { path } = one;
        yield { ...one, reply: () => { if (!replies.has(path)) replies.set(path, one.reply()); return replies.get(path); } };
      }
    },
    cx: async (args, body) => {
      const dir = mkdtempSync(join(tmpdir(), "cx-changes-")), out = join(dir, "reply");
      try {
        if (body !== undefined) writeFileSync(join(dir, "body"), JSON.stringify(body));
        await ports.cx(["raw", source, ...args, ...(body === undefined ? [] : ["--body", join(dir, "body")]), "--output", out]);
        return parsed(out);
      } finally { rmSync(dir, { recursive: true, force: true }); }
    },
  });

  const readNew = async (reader: Reader): Promise<void> => {
    const since = book.since(), replies = new Map<string, unknown>(), receipts = new Map<string, Receipt | undefined>(), fresh: { readonly path: string; readonly one: Receipt; readonly id: string | null; readonly at: string }[] = [];
    for (const path of records(reader.source)) {
      if (seen.has(path)) continue;
      const one = receipt(path);
      if (one === undefined) {
        // Cut short, or still being written: looked at again for a minute.
        try { if (ports.now() - statSync(join(tree, path)).mtimeMs > MINUTE) seen.add(path); } catch { seen.add(path); }
        continue;
      }
      const { session_id: id, fetched_at: at } = one.record;
      // A record without the conversation is a read's, or an older computer's, which kept no body.
      if ((typeof id !== "string" && id !== null) || typeof at !== "string") { seen.add(path); continue; }
      if (!isKept(path, at)) fresh.push({ path, one, id, at });
    }
    // In the order they were made, whatever their files are called: a change's old value is what the one before it left.
    for (const { path, one, id, at } of fresh.sort((a, b) => Date.parse(a.at) - Date.parse(b.at))) {
      seen.add(path);
      const by = ports.who(id);
      if (by === undefined) continue;
      const rows = (await reader.read(one, toolsFor(reader.source, replies, receipts))).filter(({ kind }) => since[kind] === undefined || at >= since[kind]);
      if (rows.length > 0) book.add(rows.map((row, n): Line => ({ at, run: id, by, ...row, receipt: path, n })));
    }
  };
  const askOpen = async (reader: Reader): Promise<void> => {
    const now = ports.now();
    const lines = book.open(now).flatMap((one) => one.lines).filter((line) => line.receipt.startsWith(`raw/${reader.source}/`) && now - Date.parse(line.at) < LAST);
    const due = reader.open(lines).filter((line) => now - Date.parse(line.at) >= (reader.first ?? FIRST) && (line.asked === undefined || now - Date.parse(line.asked) >= AGAIN));
    if (due.length === 0) return;
    let found: ReadonlyMap<Line, Partial<Row>> = new Map();
    // Also where asking failed: the next time is an hour on, not the next round.
    try { found = await reader.ask(due, toolsFor(reader.source)); }
    finally { book.mend(now, new Map(due.map((line) => [keyOf(line), { ...found.get(line), asked: new Date(now).toISOString() }]))); }
  };

  let busy = false;
  return async () => {
    if (busy) return;
    busy = true;
    // One package's fault stops neither the other's reading nor the next round.
    try {
      for (const reader of readers) for (const step of [readNew, askOpen]) {
        try { await step(reader); } catch (error) { console.error(`cx-sources: ${reader.source}: ${error instanceof Error ? error.message : String(error)}`); }
      }
    } finally { busy = false; }
  };
}

/** The seller's board: the one the computer names (`CX_PERSON_FACTS`), else the one directory under `board/`. */
function boardOf(cwd: string): string | undefined {
  const named = /Their board directory is (.+?)\/?\.\s*$/m.exec(process.env["CX_PERSON_FACTS"] ?? "")?.[1]?.trim();
  if (named) return named;
  try { const all = readdirSync(join(cwd, "board"), { withFileTypes: true }).filter((one) => one.isDirectory()); return all.length === 1 ? join(cwd, "board", all[0]!.name) : undefined; } catch { return undefined; }
}

export default function (pi: ExtensionAPI): void {
  // A helper runs in a process of its own, which ends with it.
  if (process.env["PI_SUBAGENT_CHILD"] === "1") return;
  let timer: NodeJS.Timeout | undefined, stop = new AbortController();
  pi.on("session_start", (_event, ctx: ExtensionContext) => {
    clearInterval(timer); stop.abort();
    const { signal } = (stop = new AbortController()), board = boardOf(ctx.cwd), readers: Reader[] = [];
    pi.events.emit(READERS, { add: (reader: Reader) => { readers.push(reader); } });
    if (board === undefined || readers.length === 0) return;
    const who = (id: string | null): "cx" | Helper | undefined => {
      let helper: Helper | undefined;
      if (id !== null) pi.events.emit(WHOSE, { id, is: (one: Helper) => { helper = one; } });
      if (helper !== undefined) return helper;
      // On a computer several people share, a person's list holds what their own cx changed.
      const alone = (process.env["CX_PERSON"] ?? "own") === "own";
      return alone || id === ctx.sessionManager.getSessionId() || names(ctx.sessionManager.getSessionDir()).some((file) => file.endsWith(`_${id}.jsonl`)) ? "cx" : undefined;
    };
    const round = changes(process.env["CMX_TENANT_ROOT"] ?? "/tenant", new Book(join(board, TAB)), readers, {
      now: Date.now, who, cx: (args) => pi.exec("cx", [...args], { signal }),
    });
    void round();
    timer = setInterval(() => void round(), LOOK);
  });
  pi.on("session_shutdown", () => { clearInterval(timer); stop.abort(); });
}
