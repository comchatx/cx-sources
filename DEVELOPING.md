# Developing cx-sources

## Install

```bash
pi install npm:cx-sources
```

## The record of changes

`extensions/changes.ts` keeps, in `store-changes/` on the seller's board, what cx and its helpers changed through a source. It writes; the page only reads.

- **Files:** `since.json`, the first moment of each kind; a file a month, a line a change: `2026-12.jsonl`, and, where it would pass 4 MiB, `2026-12-2.jsonl` and on. A line's form is the type `Line`. It is mended in its place, and the file replaced whole.
- **Where a change comes from:** the record `cx raw` leaves for every call that may change something (`<name>.ask.json`, with the body sent and the conversation). A line names it in `receipt`.
- **What a change looks like is the source's package's to say.** At `session_start` this package emits `cx-sources:change-readers:v1` with `{ add }`; a package that knows a source calls `add(reader)` before it returns, with a `Reader`: which kinds it knows, how it reads a record, which lines are still open, and what the source answers for them. It listens from its extension's own load, so the order the two load in does not matter.
- **Who made it:** `cx-sources:whose-conversation:v1` is emitted with `{ id, is }`; the package that keeps helpers calls `is({ agent, title, face })`. No answer means cx, or, on a computer several people share, nobody whose list this is.
- **When:** new records are looked for every 15 seconds in cx's own process. An open line is asked about 15 minutes after its change, or after the reader's own `first`, then each hour, for a day, `asked` on the line saying when last; what fell due while the computer was off is asked at its next start.

- **The page is the part `<cx-sources-changes>`**, `page/changes.js`, handed out by `comchatx.parts`. It draws the files of the tab it stands on, so only the page of the tab `store-changes` places it; each Amazon package declares that tab, and this package needs no board. It uses the board's kit (`Kit.h`, `Kit.icon`). Four changes or more of one conversation and kind, none over ten minutes after the one before, are one row; so is a campaign with what is made in it. A kind it has no words for is passed over, so a reader's new kind needs its words here first.
- **The helpers' marks are cx-schedule's code, copied**, and `test/changes.dom.test.ts` holds the copy to the pinned cx-schedule word for word.

Known, with no code for it:

- A computer still on an image from before `cx raw` kept the body leaves records no line is made of, until it is next switched on.
- After a start the two newest days that hold records are read again, so a record left unread before them is not taken up.
