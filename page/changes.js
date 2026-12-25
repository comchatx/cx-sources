/*
 * What cx and its helpers changed through a source, a line an act: when, who, what, and from what to what. One part, `<cx-sources-changes>`, the whole
 * of the board's tab `store-changes`, which each Amazon package declares with a page of a few lines (`comchatx.parts` hands this file out).
 *
 * It reads the files of the page's own tab, which `extensions/changes.ts` writes: `<YYYY-MM>.jsonl`, `<YYYY-MM>-2.jsonl` and on, a line a change (its
 * type `Line`), and `since.json`, the first moment of each kind. It writes nothing and calls nothing.
 */
(() => {
  "use strict";
  const PART = "cx-sources-changes";
  const { h, icon } = window.Kit, board = window.cxBoard;
  /** Changes of one kind, made in one conversation, each within this long of the one before, are one act. The conversation alone does not tell: a helper has
   *  one for good. */
  const ACT_MS = 10 * 60e3;
  /** An act of up to this many changes stands as its lines, which hide nothing; a larger one is one line that opens. */
  const FEW = 3;
  /** How many lines a page opens with, and how many more a press of 「显示更多」 brings; and how many an act opens with, before 「查看其余 N 项」. */
  const PAGE_ROWS = 20, MORE_ROWS = 50, ACT_ROWS = 10;

  const CSS = `
  /* The room of a line's time, which carries its day where no heading does, and of its name. */
  .kit-page > ${PART} { width: 100%; max-width: 66rem; margin-inline: auto; }
  ${PART} { display: block; container-type: inline-size; --sc-when: 3.25rem; --sc-who: 8.5rem; }
  ${PART}[data-dated] { --sc-when: 9.75rem; }
  .sc-day + .sc-day { margin-top: var(--space-5); }
  .sc-day > .bp-head { margin: 0 0 var(--space-3); }
  .sc-list, .sc-each { margin: 0; padding: 0; list-style: none; }
  .sc-day > .sc-list { padding: 0 var(--space-5); border: 1px solid var(--line); border-radius: var(--radius); background: var(--raised); }
  .sc-list > li + li { border-top: 1px solid var(--line); }
  /* A line: what was changed and its two values, over when, who and where. */
  .sc-row { display: grid; grid-template-columns: minmax(6rem, 1fr) auto; column-gap: var(--space-5); row-gap: var(--space-1); align-items: baseline; padding: var(--space-4) 0; color: var(--ink); font-size: var(--size-small); line-height: var(--leading-small); }
  .sc-what { grid-area: 1 / 1; min-width: 0; overflow-wrap: anywhere; }
  .sc-pair { grid-area: 1 / 2; justify-self: end; text-align: end; font-variant-numeric: tabular-nums; }
  .sc-pair > span, .sc-gist, .sc-how > span { white-space: nowrap; }
  .sc-under { grid-area: 2 / 1 / auto / -1; display: flex; flex-wrap: wrap; column-gap: var(--space-5); min-width: 0; color: var(--quiet); }
  .sc-row:has(> .sc-how, > .sc-start) > .sc-under { grid-column: 1; }
  .sc-when { font-variant-numeric: tabular-nums; white-space: nowrap; }
  .sc-who { display: flex; align-items: baseline; min-width: 0; }
  .sc-where { min-width: 0; overflow-wrap: anywhere; }
  .sc-how { grid-area: 2 / 2; justify-self: end; color: var(--quiet); white-space: nowrap; }
  /* What a new one starts at, under the word that says it is new; where no such word stands, and in an act, whose line says it, on the line itself, as how it stands is where it has no value. The name above takes the room that
     only the lower line needs. */
  .sc-start { grid-area: 2 / 2 / auto / -1; justify-self: end; white-space: nowrap; font-variant-numeric: tabular-nums; }
  .sc-each .sc-start, :where(.sc-row:not(:has(> .sc-pair))) > .sc-start, :where(.sc-each .sc-row:not(:has(> .sc-pair, > .sc-start))) > .sc-how { grid-area: 1 / 2; }
  .sc-row:where(:has(> .sc-pair):has(> .sc-start)) { grid-template-columns: minmax(6rem, 1fr) auto auto; }
  :where(.sc-row:has(> .sc-pair):has(> .sc-start)) > .sc-what { grid-area: 1 / 1 / auto / 3; }
  :where(.sc-row:has(> .sc-pair):has(> .sc-start)) > .sc-pair { grid-area: 1 / 3; }
  .sc-why { grid-area: 3 / 1 / auto / -1; color: var(--quiet); overflow-wrap: anywhere; }
  .sc-row:not(:has(> .sc-under)) > .sc-why { grid-area: 2 / 1; }
  /* It goes to the next line whole: 关键词 does not part after 关键. */
  .sc-kind { display: inline-block; max-width: 100%; color: var(--quiet); }
  .sc-hold { white-space: nowrap; }
  /* Drawn, not written: a line quoted to cx, copied or read aloud says 从 and 更改为. The space without a width lets the new value go under a long one. */
  .sc-arrow { margin-inline: var(--space-3); color: var(--quiet); }
  .sc-arrow::before { content: "\u2192\u200B"; }
  /* A value or a name nobody had read, one sent and not seen in force yet, and one Amazon refused: each in quiet words, the refused one struck. */
  :is(.sc-from, .sc-title)[data-none], .sc-row[data-how="sent"] :is(.sc-to, .sc-gist, .sc-start) { color: var(--quiet); }
  .sc-row[data-how="refused"] .sc-to { color: var(--quiet); text-decoration: line-through; }
  .sc-row[data-how="refused"] .sc-how, .sc-bad { color: var(--bad); }
  /* Who did it: cx's figure, or a helper's in its face's two colours, as a task's row on 后台任务 names who runs it. */
  .sc-mark { flex: none; display: inline-block; height: var(--size-small); aspect-ratio: 113 / 77; align-self: start; margin-block-start: calc((var(--leading-small) - 1) / 2 * var(--size-small)); margin-inline-end: var(--space-2); }
  .sc-mark > svg { display: block; width: 100%; height: 100%; }
  .sc-mark[data-who="helper"] > svg { --cx-forest: var(--a); --cx-forest-shade: var(--a); --cx-sand: var(--b); --cx-sand-shade: var(--b); }
  .sc-name { min-width: 0; overflow-wrap: anywhere; }
  :root, [data-theme="light"] {
    --helper-lake: #2B85AA; --helper-plum: #792F67; --helper-lilac: #9478C4; --helper-cobalt: #274893; --helper-jade: #0D844C; --helper-rust: #6F2A00; --helper-mauve: #846375; --helper-rose: #C1628A; --helper-olive: #848F1E;
  }
  [data-theme="dark"] {
    --helper-lake: #66B6DB; --helper-plum: #AF609A; --helper-lilac: #C0AAEC; --helper-cobalt: #5077CA; --helper-jade: #72D699; --helper-rust: #B66946; --helper-mauve: #A7919C; --helper-rose: #FF99C2; --helper-olive: #A2AE44;
  }
  /* An act of many: its line is the press that opens each, the whole width of the list under a pointer. */
  .sc-act, .sc-more { width: calc(100% + 2 * var(--space-4)); margin-inline: calc(var(--space-4) * -1); border: none; border-radius: var(--radius-small); background: none; font: inherit; text-align: start; cursor: pointer; }
  .sc-act { padding-inline: var(--space-4); font-size: var(--size-small); line-height: var(--leading-small); }
  .sc-act:hover:not(:disabled), .sc-more:hover:not(:disabled) { background: var(--float-hover); }
  :is(.sc-act, .sc-more):focus-visible { outline: 2px solid var(--act); outline-offset: -2px; }
  div.sc-row:focus-visible { outline: 2px solid var(--act); outline-offset: 2px; border-radius: var(--radius-small); }
  .sc-act .icon { width: var(--size-small); height: var(--size-small); margin-inline-start: var(--space-2); vertical-align: -0.125em; color: var(--quiet); fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
  .sc-act[aria-expanded="true"] .icon { transform: rotate(90deg); }
  .sc-each { padding: 0 0 var(--space-4) var(--space-6); }
  .sc-each .sc-row { padding: var(--space-2) 0; }
  .sc-more { display: block; padding: var(--space-3) var(--space-4); color: var(--quiet); font-size: var(--size-small); line-height: var(--leading-small); }
  .sc-more:hover:not(:disabled) { color: var(--ink); }
  .sc-foot, .sc-none { margin: var(--space-5) 0 0; color: var(--quiet); font-size: var(--size-small); line-height: var(--leading-small); }
  /* The field that searches, in the Inbox's form (its .t-find). The mark that empties it looks as on main's plugins page (.pl-search), the browser's own being
     blue; it is drawn and not cut out, so that a finger has a line's height to press: a phone has no Escape. */
  .sc-find { display: flex; max-width: 40rem; margin: 0 0 var(--space-5); }
  .sc-find > .entry-field { flex: 1 1 auto; min-width: 0; }
  .sc-find > .entry-field::-webkit-search-cancel-button { appearance: none; width: 1.75rem; height: 1lh; margin-right: -0.35rem; cursor: pointer; background: linear-gradient(45deg, transparent 41%, var(--ink) 43% 57%, transparent 59%) center / 0.65rem 0.65rem no-repeat, linear-gradient(-45deg, transparent 41%, var(--ink) 43% 57%, transparent 59%) center / 0.65rem 0.65rem no-repeat; }
  .sc-unseen { position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; overflow: hidden; clip-path: inset(50%); white-space: nowrap; border: 0; }
  /* With the room, one line: when, who, what, the two values about one arrow down the whole list, how it stands, and where. */
  @container (min-width: 56rem) {
    .sc-row { grid-template-columns: var(--sc-when) var(--sc-who) minmax(0, 7fr) minmax(5rem, auto) 1.75rem minmax(4.5rem, auto) 7.5rem minmax(0, 6fr); column-gap: 0; }
    .sc-row > .sc-under { display: contents; }
    .sc-when { grid-area: 1 / 1; color: var(--quiet); }
    .sc-who { grid-area: 1 / 2; padding-inline-end: var(--space-5); }
    .sc-what { grid-area: 1 / 3; padding-inline-end: var(--space-5); }
    .sc-pair { grid-area: 1 / 4 / auto / 7; justify-self: stretch; display: grid; grid-template-columns: subgrid; }
    .sc-pair > .sc-arrow { margin: 0; text-align: center; }
    .sc-pair > .sc-to { padding-inline-end: var(--space-4); text-align: start; }
    .sc-pair.sc-gist { display: block; text-align: start; }
    .sc-how { grid-area: 1 / 7; justify-self: start; white-space: normal; }
    .sc-start, .sc-each .sc-start { grid-area: 1 / 6 / auto / 8; justify-self: start; }
    .sc-where { grid-area: 1 / 8; color: var(--quiet); }
    .sc-why, .sc-row:not(:has(> .sc-under)) > .sc-why { grid-area: 2 / 3 / auto / -1; }
    .sc-each { padding: 0 0 var(--space-4); }
    .sc-each .sc-more { padding-inline-start: calc(var(--sc-when) + var(--sc-who) + var(--space-4)); }
  }
  @media (pointer: coarse) { .sc-act, .sc-more { min-height: 2.75rem; } .sc-act { align-content: center; } }
  `;

  const WORDS = {
    zh: {
      today: "今天", yesterday: "昨天",
      kind: { price: "价格", minimum: "最低价", maximum: "最高价", sale: "促销价", business: "企业商品价格", bid: "竞价", budget: "每日预算", state: "状态", other: "其他广告设置" },
      value: { enabled: "已启用", paused: "已暂停", archived: "已存档" },
      match: { exact: "精准匹配", phrase: "词组匹配", broad: "广泛匹配", negativeExact: "否定精准匹配", negativePhrase: "否定词组匹配" },
      thing: { listing: "商品", keyword: "关键词", negative: "否定关键词", target: "投放目标", ad: "广告", group: "广告组", campaign: "广告活动", negativeTarget: "否定投放目标", other: "广告组合" },
      many: (n, thing) => `${n} 个${thing}`, stateOf: (thing) => `${thing}状态`, nameless: (thing) => `未知${thing}`, id: (id) => `编号 ${id}`,
      unknown: "未知", unset: "未设置", made: "已添加", changed: "已更改", sent: "已提交", refused: "未通过",
      mean: (words) => `平均 ${words}`, ways: (up, down) => `${up} 个调高，${down} 个调低`, ones: { sent: (n) => `${n} 个已提交`, refused: (n) => `${n} 个未通过` },
      rest: (n) => `查看其余 ${n} 项`, more: "显示更多", search: "搜索", none: (q) => `没有与“${q}”匹配的更改。`,
      // Which changes too: the name says whose they are, not what of the store's is kept.
      since: (day) => `${day ?? "今天"}开始记录价格和广告的更改`,
      empty: "cx 和帮手更改价格或广告后，会列在这里。",
      // For a screen reader, before each of the two values: 「从 $24.50 更改为 $23.99」, 「原来的值未知，更改为 $21.99」.
      from: "从 ", to: " 更改为 ", unread: "原来的值", unreadTo: "，更改为 ",
    },
    en: {
      today: "Today", yesterday: "Yesterday",
      kind: { price: "price", minimum: "minimum price", maximum: "maximum price", sale: "sale price", business: "business price", bid: "bid", budget: "daily budget", state: "status", other: "other ad settings" },
      value: { enabled: "Enabled", paused: "Paused", archived: "Archived" },
      match: { exact: "Exact match", phrase: "Phrase match", broad: "Broad match", negativeExact: "Negative exact", negativePhrase: "Negative phrase" },
      thing: { listing: "listing", keyword: "keyword", negative: "negative keyword", target: "target", ad: "ad", group: "ad group", campaign: "campaign", negativeTarget: "negative target", other: "portfolio" },
      many: (n, thing) => `${n} ${thing}s`, stateOf: (thing) => `${thing} status`, nameless: (thing) => `Unknown ${thing}`, id: (id) => `ID ${id}`,
      unknown: "Unknown", unset: "Not set", made: "Added", changed: "Changed", sent: "Submitted", refused: "Not accepted",
      mean: (words) => `${words} on average`, ways: (up, down) => `${up} raised, ${down} lowered`, ones: { sent: (n) => `${n} submitted`, refused: (n) => `${n} not accepted` },
      rest: (n) => `View ${n} more`, more: "Show more", search: "Search", none: (q) => `No changes match “${q}”.`,
      since: (day) => `Price and ad changes recorded ${day === undefined ? "from today" : `since ${day}`}`,
      empty: "Price and ad changes made by cx and its helpers are listed here.",
      from: "from ", to: " to ", unread: "old value ", unreadTo: ", changed to ",
    },
  };

  const zh = () => window.Kit.lang === "zh";
  const w = () => (zh() ? WORDS.zh : WORDS.en);
  const ON = "M9.5 6l6 6l-6 6";

  // ---- Who: cx, or a helper by its name and its face's two colours. From here to `markOf` word for word cx-schedule's `page/task-row.js`, which a test holds ----
  const RING = ["lake", "rust", "sand", "lilac", "cobalt", "olive", "mauve", "forest", "jade", "plum", "rose"];
  const OWN = new Set(["forest", "sand"]);
  const PAIRS = [];
  for (let round = 0; round < RING.length - 1; round++) for (let at = 0; at < RING.length; at++) {
    const left = RING[at], right = RING[(at + 1 + round) % RING.length];
    if (!(OWN.has(left) && OWN.has(right))) PAIRS.push([left, right]);
  }
  const token = (name) => (OWN.has(name) ? `var(--cx-${name})` : `var(--helper-${name})`);
  const pair = (n) => PAIRS[((n % PAIRS.length) + PAIRS.length) % PAIRS.length];
  /** cx's figure as the board hands it, still and without its hands, one copy a mark; none where the board hands no figure. */
  let still, marks = 0;
  function figure() {
    const Cx = window.CxCharacter;
    if (Cx === undefined) return undefined;
    still ??= Cx.mount(document.createElement("div"), { size: Cx.MARK_W, state: "ready", motion: "still" }).element;
    const drawn = still.cloneNode(true);
    drawn.querySelector(".cx-hands")?.remove();
    const own = `-who${++marks}`;
    for (const named of drawn.querySelectorAll("[id]")) named.id += own;
    for (const user of drawn.querySelectorAll("[mask], [clip-path]")) for (const key of ["mask", "clip-path"]) {
      const ref = user.getAttribute(key);
      if (ref !== null) user.setAttribute(key, ref.replace(/url\(#([^)]+)\)/, `url(#$1${own})`));
    }
    const box = Cx.BODY_BOX;
    drawn.setAttribute("viewBox", `${box.x} ${box.y} ${box.w} ${box.h}`);
    drawn.removeAttribute("width"); drawn.removeAttribute("height"); drawn.removeAttribute("style");
    drawn.setAttribute("aria-hidden", "true"); drawn.setAttribute("focusable", "false");
    return drawn;
  }
  function markOf(by) {
    const drawn = figure();
    if (drawn === undefined) return undefined;
    const mark = h("span", { class: "sc-mark", "data-who": by === "cx" ? "cx" : "helper" }, drawn);
    if (by !== "cx") { const [left, right] = pair(by.face); mark.style.setProperty("--a", token(left)); mark.style.setProperty("--b", token(right)); }
    return mark;
  }
  /** A helper made for the seller has one name, one a package brings a name in each language. */
  const nameOf = (by) => (by === "cx" ? "cx" : typeof by.title === "string" ? by.title : (zh() ? by.title?.zh : by.title?.en) ?? by.agent);

  // ---- Days, times, amounts, in the words main and the other pages have for them ----
  const two = (n) => String(n).padStart(2, "0");
  const clock = (ms) => { const at = new Date(ms); return `${two(at.getHours())}:${two(at.getMinutes())}`; };
  const dayKey = (ms) => { const at = new Date(ms); return `${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())}`; };
  const shifted = (days) => { const at = new Date(); at.setDate(at.getDate() + days); return dayKey(at.getTime()); };
  /** Each formatter is made once: a search words every line there is. */
  const formats = new Map();
  function worded(Kind, options, value, last = value) {
    const lang = zh() ? "zh-CN" : "en-US", key = `${Kind.name} ${lang} ${JSON.stringify(options)}`;
    if (!formats.has(key)) formats.set(key, new Kind(lang, options));
    return last === value ? formats.get(key).format(value) : formats.get(key).formatRange(value, last);
  }
  const plainDay = (ms, more) => worded(Intl.DateTimeFormat, { month: zh() ? "long" : "short", day: "numeric", ...(new Date(ms).getFullYear() === new Date().getFullYear() ? {} : { year: "numeric" }), ...more }, ms);
  /** A day as main's days.ts names it: 今天, 昨天, 「9月14日 周一」. */
  function dayName(ms) {
    if (dayKey(ms) === shifted(0)) return w().today;
    if (dayKey(ms) === shifted(-1)) return w().yesterday;
    return zh() ? `${plainDay(ms)} ${worded(Intl.DateTimeFormat, { weekday: "short" }, ms)}` : plainDay(ms, { weekday: "short" });
  }
  const rowTime = (ms) => (dayKey(ms) === shifted(0) ? clock(ms) : `${dayName(ms)}${zh() ? " " : ", "}${clock(ms)}`);
  /** The yen's own sign is the yuan's too, so in Chinese it says which. A number whose money the line does not name stands bare. */
  const money = (value, currency, last = value) => currency === undefined ? (last === value ? `${value}` : `${value} – ${last}`) : worded(Intl.NumberFormat, { style: "currency", currency, currencyDisplay: zh() && currency === "JPY" ? "symbol" : "narrowSymbol" }, value, last);
  const SHORT = { AE: "阿联酋", SA: "沙特" };
  /** A marketplace is named by its country, which the line carries; one whose country it does not, by its identifier. */
  function marketName({ market, country }) {
    try { return zh() ? `${SHORT[country] ?? new Intl.DisplayNames(["zh"], { type: "region" }).of(country)}站` : new Intl.DisplayNames(["en"], { type: "region" }).of(country); } catch { return market; }
  }
  const said = (one, value) => (value === undefined ? w().unknown : value === null ? w().unset : typeof value === "number" ? money(value, one.currency) : w().value[value] ?? String(value));
  /** A setting whose values nobody could read: that it changed is all that is known. */
  const isBare = (one) => one.kind === "other" && one.from === undefined && one.to === undefined;
  const isMade = (one) => one.kind === "made", isCampaign = (one) => isMade(one) && one.on.type === "campaign";
  /** What a new one starts at: a campaign at its daily budget, a keyword, a target or an ad group at its bid. */
  const startKind = (one) => w().kind[isCampaign(one) ? "budget" : "bid"];
  /** What kind of thing it is; nothing for one a later package writes and this page has no word for. */
  const thingName = (one) => (Object.hasOwn(w().thing, one.on.type) ? w().thing[one.on.type] : undefined);
  /** Amazon is sent a keyword's number and not its words: where nobody could get them, the line says so, and the number stands in its place's words. */
  const titleOf = (one) => one.on.name ?? (thingName(one) === undefined ? w().unknown : w().nameless(thingName(one)));
  /** What was changed of it. A new one is what it is; an ad goes by its listing's name, so its state says whose it is. */
  const kindOf = (one) => (isMade(one) ? thingName(one) : one.kind === "state" && ["ad", "group"].includes(one.on.type) ? w().stateOf(w().thing[one.on.type]) : w().kind[one.kind]);

  // ---- The record, read once a page and again when the board says its files changed; the acts made of it ----
  /** A page may have only so many asks out at once, its other parts' among them: the months are read one after another, the newest first, each drawn as it comes. */
  const MONTH = /^(\d{4}-\d{2})(?:-(\d+))?\.jsonl$/, AGAIN_MS = 3000;
  const months = new Map(), redraws = new Set();
  /** The newest first: the later month, and in a month the file begun later. */
  const newer = (a, b) => { const [, am, an = 1] = MONTH.exec(a.file), [, bm, bn = 1] = MONTH.exec(b.file); return am === bm ? bn - an : am < bm ? 1 : -1; };
  let all = [], since, isRead = false, changed = false, turn = 0;
  /** A line cut short, its computer switched off as it was written, is passed over: the rest of the month is still there to show. */
  const linesOf = (text) => text.split("\n").flatMap((line) => { try { const one = JSON.parse(line), at = Date.parse(one.at); return Number.isNaN(at) || typeof one.on?.type !== "string" ? [] : [{ ...one, at }]; } catch { return []; } });
  async function read() {
    const mine = ++turn, isLast = () => mine === turn;
    try {
      const files = await board.list(), listed = files.filter((one) => MONTH.test(one.file)).sort(newer);
      // Each kind has its first moment; what is told is when the record began.
      if (files.some((one) => one.file === "since.json")) since = Math.min(...Object.values(JSON.parse(await board.read("since.json"))).map(Date.parse));
      for (const { file, modified } of listed) {
        if (months.get(file)?.modified === modified) continue;
        const lines = linesOf(await board.read(file));
        if (!isLast()) return;
        months.set(file, { modified, lines });
        tell(listed);
      }
      if (isLast()) { changed = false; tell(listed); }
    } catch (error) {
      // With cx's computer off nothing is asked by the clock: the board says that files changed when it comes on, and where that word comes first, once more.
      if (!isLast() || (error?.message === "box_not_running" && !changed)) return;
      changed = false;
      setTimeout(() => { if (isLast()) void read(); }, AGAIN_MS);
    }
  }
  function tell(listed) {
    // A kind a later package writes, which this page has no words for yet, is passed over.
    all = listed.flatMap(({ file }) => months.get(file)?.lines ?? []).filter((one) => isMade(one) || Object.hasOwn(w().kind, one.kind)).sort((a, b) => b.at - a.at);
    isRead = true;
    for (const draw of redraws) draw();
  }
  /** What one act is made of: one conversation's changes of one kind to one kind of thing; of those paused and those enabled, each their own. */
  const sortOf = (one) => [one.run, one.kind, one.on.type, one.kind === "state" && one.to].join(" ");
  const alone = (one) => ({ sort: sortOf(one), kind: one.kind, type: one.on.type, by: one.by, at: one.at, each: [one] });
  const thingOf = ({ store, market, on }) => [store, market, on.type, on.campaignId ?? on.campaign, on.match, on.id ?? on.name].join("\n");
  const homeOf = ({ run, store, market, on }, campaign = on.campaignId ?? on.campaign) => ["made", run, store, market, campaign].join("\n");
  /** Newest first, each act the changes made one after another; a thing changed again begins another act, so that an act counts each once. What is made in
   *  a new campaign as it is made is part of making it. */
  function actsOf(changes) {
    const acts = [], latest = new Map(), begun = new Map(changes.filter(isCampaign).map((one) => [homeOf(one, one.on.id ?? one.on.name), one.at]));
    for (const one of [...changes].reverse()) {
      const home = homeOf(one, isCampaign(one) ? one.on.id ?? one.on.name : undefined), isPart = isMade(one) && one.at - begun.get(home) >= 0 && one.at - begun.get(home) <= ACT_MS;
      const sort = isPart ? home : sortOf(one), act = latest.get(sort), thing = thingOf(one);
      if (act !== undefined && one.at - act.at <= ACT_MS && !act.things.has(thing)) { act.each.push(one); act.at = one.at; act.things.add(thing); continue; }
      const next = { ...alone(one), sort, things: new Set([thing]) };
      latest.set(sort, next);
      acts.push(next);
    }
    return acts.reverse().map((act) => ({ ...act, each: act.each.reverse() })).sort((a, b) => b.at - a.at);
  }
  /** The campaign an act made with all that went into it, whose line is the act's. */
  const headOf = (act) => (act.each.length > 1 ? act.each.find(isCampaign) : undefined);
  const knows = (one) => typeof one.from === "number" && one.from > 0 && typeof one.to === "number";
  const isBad = (one) => one.how === "refused", isSent = (one) => one.how === "sent", isWord = (one) => isMade(one) || isBare(one);
  /** How far a change went, up or down; one whose old value is not known counts as none. */
  const farOf = (one) => (knows(one) ? Math.abs(one.to / one.from - 1) : 0);
  /** How far they went, on average. */
  function shareOf(changes) {
    const share = changes.reduce((sum, one) => sum + one.to / one.from - 1, 0) / changes.length;
    return new Intl.NumberFormat("en-US", { style: "percent", signDisplay: "exceptZero", maximumFractionDigits: Math.abs(share) < 0.01 ? 1 : 0 }).format(share).replace("-", "−");
  }
  /** Where a change stands: its store and its marketplace, each where the list holds more than one, then a keyword's match and campaign, or its number at
   *  Amazon where its name is not known. */
  const placeOf = (one, { stores, markets }) => [stores > 1 && (one.storeName ?? one.store), markets > 1 && marketName(one), one.on.match && w().match[one.on.match], one.on.campaign, one.on.name === undefined && one.on.id !== undefined && w().id(one.on.id)].filter(Boolean).join(" · ");
  const valuesOf = (one) => (isMade(one) ? [one.how ? "" : w().made, ...(typeof one.to === "number" ? [startKind(one), money(one.to, one.currency)] : [])] : isBare(one) ? [one.how ? "" : w().changed] : [said(one, one.from), said(one, one.to)]);
  /** What a typed word is looked for in: all that a change's line prints, its day too, and its ASIN. */
  let texts = new WeakMap();
  function textOf(one) {
    if (!texts.has(one)) texts.set(one, [titleOf(one), kindOf(one), ...valuesOf(one), w()[one.how], one.why, placeOf(one, { stores: 2, markets: 2 }), nameOf(one.by), dayName(one.at), plainDay(one.at), clock(one.at), one.on.asin].join(" ").toLowerCase());
    return texts.get(one);
  }

  // ---- A line: one change, or an act of many that opens. `view` is what one placed part shows (viewOf) ----
  const whoOf = (one) => h("span", { class: "sc-who" }, markOf(one.by), h("span", { class: "sc-name", dir: "auto" }, nameOf(one.by)));
  const timeOf = (view, one) => h("span", { class: "sc-when" }, view.isDated ? rowTime(one.at) : clock(one.at));
  const whereOf = (words) => words !== "" && h("span", { class: "sc-where", dir: "auto" }, words);
  const unseen = (words) => h("span", { class: "sc-unseen" }, words);
  /** A line's parts with a space between them, which a grid does not draw: words selected and quoted to cx ran a price into its time, $27.4811:05. */
  const spaced = (...parts) => parts.flat().filter(Boolean).flatMap((part, k) => (k === 0 ? [part] : [" ", part]));
  /** A drag over more than one part of a line takes the whole line, and every line up to the one it ends on: a line's parts do not stand on the screen as they do in
   *  the page, and from its time to its end the name and the two values were left out of what is quoted to cx. Words inside one part stay as they were taken. */
  function wholeLines() {
    const held = document.getSelection(), ends = [held.anchorNode, held.focusNode].map((node) => (node?.nodeType === 1 ? node : node?.parentElement)?.closest("div.sc-row > :not(.sc-under), div.sc-row > .sc-under > *"));
    if (ends.some((one) => !one) || ends[0] === ends[1]) return;
    const rows = ends.map((one) => one.closest(".sc-row")), isUp = (rows[0].compareDocumentPosition(rows[1]) & window.Node.DOCUMENT_POSITION_PRECEDING) !== 0, [first, last] = isUp ? rows.reverse() : rows;
    held.setBaseAndExtent(first, 0, last, last.childNodes.length);
  }
  function pairOf(one) { // Added and Changed are said of what Amazon has confirmed; one refused, or not answered yet, says that alone.
    if (isWord(one)) return one.how === undefined && h("span", { class: "sc-pair sc-gist" }, h("span", { class: "sc-to" }, isMade(one) ? w().made : w().changed));
    const isUnread = one.from === undefined;
    return h("span", { class: "sc-pair" },
      h("span", { class: "sc-from", "data-none": isUnread || one.from === null }, unseen(isUnread ? w().unread : w().from), said(one, one.from)),
      h("span", { class: "sc-arrow", "aria-hidden": "true" }),
      h("span", { class: "sc-to" }, unseen(isUnread ? w().unreadTo : w().to), said(one, one.to)));
  }
  /** What new ones start at; the lowest and the highest of many, so that one set far too high shows before a press. */
  function startOf(changes) {
    const made = changes.filter((one) => isMade(one) && !isBad(one) && typeof one.to === "number"), [first] = made, amounts = made.map((one) => one.to);
    if (first === undefined || made.some((one) => one.currency !== first.currency)) return undefined;
    return h("span", { class: "sc-start" }, h("span", { class: "sc-kind" }, startKind(first)), " ", money(Math.min(...amounts), first.currency, Math.max(...amounts)));
  }
  /** How a change stands, which a reader hears right after its new value, and Amazon's own reason. */
  const endOf = (one) => [one.how !== undefined && h("span", { class: "sc-how" }, w()[one.how]), one.why !== undefined && h("span", { class: "sc-why", dir: "auto" }, one.why)];
  /** What an act's line tells of: its campaign, or all of it where Amazon answered all alike; else those confirmed, and where a word alone tells of them and none is, those sent. */
  function leadOf({ each }, head) {
    const [done, sent, bad] = [undefined, "sent", "refused"].map((how) => each.filter((one) => one.how === how));
    return head ? [head] : [done, sent, bad].find((some) => some.length === each.length || (some.length > 0 && each.every(isWord))) ?? done;
  }
  /** What those came to: the two values where all have the same, how far on average where all went one way, else how many went each; nothing where an old value is not known. */
  function gistOf({ kind }, lead) {
    const [first] = lead, up = lead.filter((one) => one.to > one.from).length;
    if (first === undefined || isBad(first)) return undefined;
    if (isMade(first) || lead.every((one) => ["from", "to", "currency"].every((key) => one[key] === first[key]))) return pairOf(first);
    return kind !== "state" && lead.every(knows) && h("span", { class: "sc-pair sc-gist" }, up > 0 && up < lead.length ? w().ways(up, lead.length - up) : w().mean(shareOf(lead)));
  }
  /** How those stand, and how many of the act stand otherwise: sent and not seen in force yet, or refused. */
  function howOf({ each }, [{ how: own } = {}]) {
    const count = (how) => each.filter((one) => one.how === how).length, ways = [own, ...["sent", "refused"].filter((how) => how !== own && count(how) > 0)].filter(Boolean);
    return ways.length > 0 && h("span", { class: "sc-how" }, ways.flatMap((how, k) => [k > 0 && " · ", h("span", { class: how === "refused" && "sc-bad" }, how === own ? w()[how] : w().ones[how](count(how)))]).filter(Boolean));
  }
  /** A press that brings more lines in place. */
  const moreKey = (key, words, press) => h("button", { type: "button", class: "sc-more", "data-key": key, onclick: press }, words);
  const flip = (open, key) => { if (!open.delete(key)) open.add(key); };

  const titled = (one) => h("span", { class: "sc-title", dir: "auto", "data-none": one.on.name === undefined }, titleOf(one));
  /** One change's line; under the act that holds it, without when and who, nor what kind it is, where it stands and that it was sent where all of them share it:
   *  the act's own line says so. */
  function rowOf(view, one, { inAct = false, placed = false, sent = false, kind = kindOf(one) } = {}) {
    const where = whereOf(!placed ? placeOf(one, view.among) : ""), under = [!inAct && timeOf(view, one), !inAct && whoOf(one), where].filter(Boolean);
    return h("div", { class: "sc-row", "data-how": one.how },
      spaced(h("span", { class: "sc-what" }, titled(one), kind && [" ", h("span", { class: "sc-kind" }, kind)]),
        !(inAct && isMade(one)) && pairOf(one), startOf([one]), endOf(sent ? {} : one), under.length > 0 && h("span", { class: "sc-under" }, spaced(under))));
  }
  /** In a new campaign: its ad group, the listings it advertises, then what it is shown for; of each the highest bid first. */
  const PARTS = ["group", "ad", "keyword", "target", "negative", "negativeTarget"], partOf = (one) => PARTS.indexOf(one.on.type);
  const byStart = (a, b) => partOf(a) - partOf(b) || (b.to ?? 0) - (a.to ?? 0), byFar = (a, b) => farOf(b) - farOf(a);
  /** What an act of many opens to: those Amazon refused, then those that went furthest, so that one gone wrong stands at the head; ten at once, then a press for the rest. */
  function eachOf(view, act, key, placed) {
    const head = headOf(act), held = act.each.filter((one) => one !== head), good = held.filter((one) => !isBad(one)).sort(act.kind === "made" ? byStart : byFar);
    const rows = [...held.filter(isBad), ...good], all = `${key} all`, shown = view.open.has(all) ? rows : rows.slice(0, ACT_ROWS), shared = { inAct: true, placed, sent: act.each.every(isSent) };
    // In a campaign each says what it is, a keyword by its match.
    const kind = (one) => (head === undefined ? "" : w().match[one.on.match] ?? kindOf(one));
    return h("ul", { class: "sc-each" }, spaced(shown.map((one) => h("li", {}, rowOf(view, one, { ...shared, kind: kind(one) })))),
      rows.length > shown.length && h("li", {}, moreKey(all, w().rest(rows.length - shown.length), () => { view.open.add(all); view.draw(key, ACT_ROWS); })));
  }
  function actOf(view, act) {
    // By its first change, so that an act opened while cx still adds to it stays open.
    const key = `${act.sort} ${act.each.at(-1).at}`, isOpen = view.open.has(key), head = headOf(act), lead = leadOf(act, head), how = howOf(act, lead);
    const places = new Set((head === undefined ? act.each : [head]).map((one) => placeOf(one, view.among))), place = places.size === 1 ? [...places][0] : "";
    const [what, kind] = head !== undefined ? [titled(head), kindOf(head)] : [w().many(lead.length > 0 && act.each.every(isWord) ? lead.length : act.each.length, w().thing[act.type]), act.kind === "made" ? "" : w().kind[act.kind]];
    return [
      h("button", { type: "button", class: "sc-row sc-act", "data-key": key, "data-how": lead.length > 0 && isSent(lead[0]) && "sent", "aria-expanded": String(isOpen), onclick: () => { flip(view.open, key); view.open.delete(`${key} all`); view.draw(key); } },
        spaced(h("span", { class: "sc-what" }, what, kind && " ", h("span", { class: "sc-hold" }, kind && h("span", { class: "sc-kind" }, kind), icon(ON))),
          gistOf(act, lead), how || startOf(head === undefined ? act.each : [head]),
          h("span", { class: "sc-under" }, spaced(timeOf(view, act), whoOf(act), whereOf(place))))),
      isOpen && eachOf(view, act, key, head !== undefined || place !== "")];
  }
  const listOf = (view, acts, more) => h("ul", { class: "sc-list" }, spaced(acts.map((act) => h("li", {}, act.each.length === 1 ? rowOf(view, act.each[0]) : actOf(view, act))), more && h("li", {}, more)));
  // ---- The placed part ----
  function viewOf(host) {
    const view = { host, isDated: false, among: { stores: 1, markets: 1 }, query: "", open: new Set(), most: PAGE_ROWS, body: h("div", {}) };
    view.draw = (key, row) => drawn(view, key, row);
    // The field is made once, and stays as the lines under it are drawn again; its own words follow the language.
    const field = h("input", { type: "search", class: "entry-field", autocomplete: "off", spellcheck: "false",
      oninput: () => { view.query = field.value.trim(); view.most = PAGE_ROWS; view.draw(); } });
    view.find = h("div", { class: "sc-find" }, field);
    view.name = () => { for (const key of ["aria-label", "placeholder"]) field.setAttribute(key, w().search); };
    host.append(view.body);
    return view;
  }
  /** The lines: each act, a small one as its changes, as one of things without a word is; under words searched for, each change found, since what is looked for is a listing or a keyword:
   *  those that have the words side by side as typed, else those that have them all. */
  function linesIn(view, held) {
    const typed = view.query.toLowerCase(), words = typed.split(/\s+/);
    if (typed === "") return actsOf(held).flatMap((act) => ((act.each.length <= FEW && headOf(act) === undefined) || thingName(act.each[0]) === undefined ? act.each.map(alone) : [act])).sort((a, b) => b.at - a.at);
    const whole = held.filter((one) => textOf(one).includes(typed));
    return (whole.length > 0 ? whole : held.filter((one) => words.every((word) => textOf(one).includes(word)))).map(alone);
  }
  /** The page itself: a card of lines a day, then since when it is kept; one card for what a search found. */
  function wholeOf(view, held, shown, more) {
    if (held.length === 0) return [h("p", { class: "board-empty" }, w().empty)];
    if (view.query !== "") return shown.length === 0 ? [h("p", { class: "sc-none" }, w().none(view.query))] : [h("section", { class: "sc-day" }, listOf(view, shown)), more].filter(Boolean);
    const days = [...new Set(shown.map((act) => dayKey(act.at)))].map((day) => shown.filter((act) => dayKey(act.at) === day));
    return [...days.map((day) => h("section", { class: "sc-day", "aria-label": dayName(day[0].at) }, h("h2", { class: "bp-head" }, dayName(day[0].at)), listOf(view, day))),
      more ?? (since === undefined ? undefined : h("p", { class: "sc-foot" }, w().since(dayKey(since) === shifted(0) ? undefined : plainDay(since))))].filter(Boolean);
  }
  function drawn(view, key, row) {
    const kept = view.body.contains(document.activeElement) && row === undefined ? document.activeElement.dataset.key : undefined, count = (name) => new Set(all.map((one) => one[name])).size;
    view.among = { stores: count("store"), markets: count("market") };
    view.isDated = view.query !== "";
    view.host.toggleAttribute("data-dated", view.isDated);
    const lines = linesIn(view, all), shown = lines.slice(0, view.most);
    const more = lines.length > shown.length ? moreKey("more", w().more, () => { const at = view.most; view.most += MORE_ROWS; view.draw(undefined, at); }) : undefined;
    view.name();
    if (lines.length > PAGE_ROWS && !view.find.isConnected) view.host.prepend(view.find);
    view.body.replaceChildren(...wholeOf(view, all, shown, more));
    focusOn(view, key ?? kept, row);
  }
  /** The keyboard after a press: on the line that was pressed, or on the first of the lines the press brought. A redraw that no press made leaves it where it was. */
  function focusOn({ body }, key, row) {
    const pressed = key === undefined ? undefined : [...body.querySelectorAll("[data-key]")].find((one) => one.dataset.key === key);
    if (row === undefined) { pressed?.focus({ preventScroll: true }); return; }
    const lines = pressed === undefined ? body.querySelectorAll(".sc-list > li") : pressed.nextElementSibling.children, to = lines[row]?.firstElementChild;
    if (to?.tagName === "DIV") to.tabIndex = -1;
    to?.focus({ preventScroll: true });
  }
  board?.on("files", () => { changed = true; void read(); });
  board?.on("context", () => { texts = new WeakMap(); if (isRead) for (const draw of redraws) draw(); });

  document.addEventListener("pointerup", wholeLines);
  if (window.customElements.get(PART) !== undefined) return;
  document.head.append(h("style", { id: `${PART}-style` }, CSS));
  window.customElements.define(PART, class extends window.HTMLElement {
    connectedCallback() {
      if (this.dataset.drawn !== undefined || board === undefined) return;
      this.dataset.drawn = "";
      const view = viewOf(this);
      redraws.add(() => view.draw());
      if (isRead) view.draw(); else if (turn === 0) void read();
    }
  });
})();
