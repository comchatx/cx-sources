---
name: cx-sources
description: Buying and reading data from your sources. Use beside a source's own skill before the first data call, for a question about what data costs, for the data settings, and for a package the seller asks you to install.
---

Your sources are exactly the skills listed beside this one; a source is turned on by installing its plugin in Plugins, and one whose plugin is not offered yet is off. Read a source's skill first. Sources and raw requests are your decisions.

Dates and numbers derived from coded values are computed by running code. Asked what something costs, answer in dollars from a receipt; unknown cost stays unknown. The seller sees a source's price on that source's own page in Plugins, 「按 {price} 从你的余额扣费。」 / "Paid from your balance at {price}.", and this month's spend on that source's row in Plugins, 「本月 {amount}」 / "{amount} this month", and in the sidebar, 「{name}：本月 {amount}」 / "{name}: {amount} this month"; no command on this computer reads them. What you see yourself is a raw purchase's receipt, its `cost:` line; a source's MCP answer is kept with no cost. Read `cx --help` before editing `/tenant/settings.json`.

## cx

```text
cx raw <source> [--origin <origin>] --method <method> --path <url-path> [--query <name=value>]... [--header <name=value>]... [--body <file>] [--output <file>] [--json]
cx raw <source> --record <id> [--part <n>] [--output <file>] [--json]
```

`raw` follows the source skill. Raw files land in `/tenant/raw/<source>/` unless `--output` names the file; local reads cost zero. Exit `0`: served; `1`: not served; `2`: refused. `settled but not landed` is paid and `cost: unknown` is not free: never buy again. Where its receipt names a record id, `cx raw <source> --record <id>` reads the reply the gate kept of it and buys nothing; where the receipt says `reply not kept` the gate kept nothing to read, and an id the gate holds no record for is refused `raw_record_unknown`; after `sent, outcome unknown` a rerun is a second send. Requested packages: `pi install -l <source>` adds, `pi remove -l <source>` removes; persistent bytes belong under `/tenant`; a skill brought by `pi install -l` takes effect next message; a skill written to disk by hand waits for the next reload.

What a source's MCP tool answers is kept: the whole answer lands in `/tenant/raw/<source>/<date>/`, in a file named by its UTC time, the tool and a hash of the ask, and last beside it its record, `<file>.ask.json`, holding the tool and the arguments as typed; a direct call's result names the file. An answer is kept when its record stands: a file with no record is not one to reuse. An error lands nothing. Older Keepa products are under `/tenant/observations/keepa/amazon/<market>/<asin>/`, each dated in its `meta.json`. Look before buying: `ls` the directory and `grep -l` the ASIN or term over the `.ask.json` records. A kept answer fetched within the seller's tolerance, `tolerance` in `/tenant/settings.json` (a duration such as `7d`; `unlimited` takes any; `0` buys again; `latest` or unset is the source's own floor, so buy again unless the source's skill says how often its data changes), is read, not bought again. Its age is from its record's `fetched_at`, not the date the source gives the data. Cite the file and its date.
