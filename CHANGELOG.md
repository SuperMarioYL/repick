# Changelog

## [0.3.0] — 2026-10-27

Quiet correctness release — no new command or flag. It makes the shipped v0.2.0 loop honest: the primary-locale docs catch up to the product, the CLI reports bad trace input cleanly, and the version surfaces are finally single-sourced.

- **fix: `record` reports schema-invalid traces cleanly** — a trace line that parsed as JSON but failed the adapter schema threw a `ZodError` whose `.message` is a multi-line JSON issues dump, so `record` printed 29 lines of raw library JSON (`repick: [ { "code": "invalid_type", ... } ]`). Both adapters now rethrow the first violation as `claude-code: invalid entry on line N: resolved: Required` — the same one-line style the JSON-parse path already used.
- **fix: README.en.md catches up from v0.1.0** — the English README (the primary locale) still advertised `v0.1.0`, `Bun ≥ 1.1`, the pre-v0.2.0 flat ledger path `.repick/<runId>.jsonl`, a demo table without the `W/L` column, and the false claim that `retune` and `gate` "print roadmap messages only". All three READMEs now describe the shipped CLI, and the roadmap no longer lists the shipped m2 as planned.
- **quality: one version source** — the MCP gate server identity hardcoded `version: "0.2.0"` and no test read it, so it could drift forever. The version now lives only in `src/version.ts` (imported by the CLI and the gate) and the lockstep test asserts it against `VERSION`, `package.json`, `web/site.json`, the CHANGELOG header, the gate server identity and the version badge in all three READMEs.
- **fix: the live site matches the CLI** — `web/site.json` declared `Bun 1.1+` against its own `Bun 1.4+` footer, and the demo artifacts (`docs/demo-results.json`, `web/assets/demo-results.json`) still carried the v0.1.0 capture: the flat `./.repick/run-A.jsonl` path, an A/B table without `W/L`, and the pre-m2 `retune`/`gate` stubs. Both are regenerated from the v0.3.0 CLI.

## [0.2.0] — 2026-09-19

- **m2 retune loop** — `repick retune <baseline> <candidate>` now derives a `ToolAvailabilityConfig` from the A/B verdicts (blocked tools + the `ab:<run>:<run>` evidence pointer), honors `--block` / `--allow` manual overrides, and writes `.repick/retune.json` (`--dry-run` prints it). `repick gate` serves it over MCP stdio (`check_tool` / `list_availability`) so the agent consults the gate before tool use; `record` stamps the run's `available_tools` with the active config so `ab` renders a **Retune effect** before/after delta row per blocked tool.
- **fix: CI green again** — `ci.yml` pinned Bun 1.1 but the lockfile is `lockfileVersion: 2` (Bun ≥1.2), so every CI run since v0.1.0 failed at `bun install --frozen-lockfile` with `InvalidLockfileVersion`. CI now pins 1.4 (1.2.x cannot parse the lockfile either — verified: CI run 35382531157 on Bun 1.2.23 still failed); `engines.bun` and the README install floor moved to 1.4+ to match what the lockfile actually requires.
- **fix: the "Losing tool" flag now ranks by lost tasks** — `flagLosingTool` sorted losers by picks, so a 1-loss/50-pick tool could steal the headline from a 3-loss/3-pick tool; it now sorts by losses (ties → picks), matching its documented contract, and the tool table gains a W/L column.
- **fix: runs live at `.repick/runs/<id>.jsonl` as documented** — v0.1.0 wrote `.repick/<id>.jsonl` while `config.ts` documented and `init` scaffolded `runs/`; writes now use the documented layout and reads fall back to the v0.1.0 flat path so existing ledgers keep loading.
- **quality: version lockstep** — `VERSION`, `package.json`, the CLI `--version` string, and `web/site.json` are now tied together (plus the CHANGELOG header) by a regression test.

## [0.1.0] — 2026-09-04

- Initial release: `record` (Claude Code + Codex trace ingest), the JSONL ToolDecision ledger, `ab` outcome-graded comparison with the losing-tool flag, `list`, `init`.
