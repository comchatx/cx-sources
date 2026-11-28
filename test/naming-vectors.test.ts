import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { describe, expect, it } from "vitest";
import { cut, land } from "../extensions/land.js";
import { scratch } from "./pi.js";

/** The naming vectors computed by ComChatX's raw door, kept here as they came, so both sides name a kept reply by one rule. */
const vectors = JSON.parse(readFileSync(new URL("./naming-vectors.json", import.meta.url), "utf8")) as {
  readonly record_suffix: string;
  readonly cut: readonly { readonly words: string; readonly cut: string }[];
  readonly raw: readonly { readonly at: string; readonly words: readonly string[]; readonly digest_input: string; readonly h8: string; readonly expected: { readonly day: string; readonly name: string } }[];
  readonly mcp: readonly {
    readonly at: string; readonly source: string; readonly tool: string; readonly arguments: Record<string, unknown>;
    readonly digest_input: string; readonly h8: string; readonly expected_by_the_raw_door_rule: { readonly day: string; readonly name: string };
  }[];
  readonly next_names: { readonly tries: readonly string[] };
  readonly keys: { readonly mcp: readonly string[] };
};

const h8 = (input: string) => createHash("sha256").update(input).digest("hex").slice(0, 8);
type Handler = (event: unknown, ctx: { cwd: string }) => Promise<unknown>;

/** One MCP answer through the extension as pi holds it, on the vector's clock, with the steward's list naming its source. */
async function kept(at: string, source: string, tool: string, input: Record<string, unknown>, times = 1) {
  const home = scratch();
  const agent = join(home, "agent");
  const tree = join(home, "tenant");
  for (const directory of [agent, tree]) mkdirSync(directory);
  writeFileSync(join(agent, "mcp.json"), JSON.stringify({ mcpServers: { [source]: { url: `http://127.0.0.1:1/mcp/${source}` } } }));
  let on: Handler | undefined;
  land({ now: () => new Date(at), agentDir: () => agent })({ on: (_: string, handle: Handler) => { on = handle; } } as unknown as ExtensionAPI);
  for (let n = 0; n < times; n += 1) {
    await on!({
      type: "tool_result", toolName: `mcp__${source}__${tool}`, toolCallId: "c", input, details: { server: source, tool },
      content: [{ type: "text", text: "{}" }], structuredContent: { content: [{ type: "text", text: "{}" }] }, isError: false,
    }, { cwd: tree });
  }
  return join(tree, "raw", source);
}

describe("the raw door's naming vectors", () => {
  it.each(vectors.cut)("cuts $words as the raw door does", ({ words, cut: expected }) => {
    expect(cut(words)).toBe(expected);
  });

  it.each(vectors.raw)("names a raw reply at $at as the raw door does", ({ at, words, digest_input, h8: hash, expected }) => {
    expect(h8(digest_input)).toBe(hash);
    expect(at.slice(0, 10)).toBe(expected.day);
    expect(`${at.slice(11, 19).replaceAll(":", "")}Z-${cut(words.join("-"))}-${hash}`).toBe(expected.name);
  });

  it.each(vectors.mcp)("keeps $source's $tool at $at under the raw door's name", async ({ at, source, tool, arguments: input, digest_input, h8: hash, expected_by_the_raw_door_rule: expected }) => {
    expect(JSON.stringify({ source, tool, arguments: input })).toBe(digest_input);
    expect(h8(digest_input)).toBe(hash);
    const place = await kept(at, source, tool, input);
    expect(readdirSync(place)).toEqual([expected.day]);
    expect(readdirSync(join(place, expected.day)).sort()).toEqual([expected.name, `${expected.name}${vectors.record_suffix}`]);
  });

  it("takes the same tries after a taken name, and its record holds the MCP record's keys in their order", async () => {
    const { at, source, tool, arguments: input, expected_by_the_raw_door_rule: expected } = vectors.mcp[0]!;
    const day = join(await kept(at, source, tool, input, vectors.next_names.tries.length), expected.day);
    const answers = readdirSync(day).filter((file) => !file.endsWith(vectors.record_suffix)).sort();
    expect(answers).toEqual(vectors.next_names.tries.map((suffix) => `${expected.name}${suffix}`).sort());
    const record = JSON.parse(readFileSync(join(day, `${expected.name}${vectors.record_suffix}`), "utf8")) as Record<string, unknown>;
    expect(Object.keys(record)).toEqual(vectors.keys.mcp);
  });
});
