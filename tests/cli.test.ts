import { test, expect, describe, beforeEach, afterEach } from "bun:test";
import { mkdtemp, rm, writeFile, readFile } from "node:fs/promises";
import { mkdirSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { appendDecisions } from "../src/ledger/store";
import type { ToolDecision } from "../src/ingest/schema";

/**
 * The CLI's own contract: what it claims on stdout must be true on disk, and a
 * flag it accepts must take effect. These cases spawn the real entry point
 * because the guarantees live in the action wiring, not in a library function.
 */

const cli = join(import.meta.dir, "..", "src", "cli.ts");

function run(dir: string, args: string[]) {
  const proc = Bun.spawnSync([process.execPath, cli, ...args], { cwd: dir });
  return {
    code: proc.exitCode,
    stdout: proc.stdout.toString(),
    stderr: proc.stderr.toString(),
  };
}

function decision(runId: string, sig: string, tool: string, secs: number): ToolDecision {
  return {
    run_id: runId,
    agent: "claude-code",
    task_sig: sig,
    step_idx: 0,
    tool,
    arg_summary: "",
    available_tools: ["grep", "ripgrep"],
    outcome: { resolved: true, secs, tokens: 100, retried: false, fallback: null },
  };
}

describe("record", () => {
  let dir: string;

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), "repick-cli-"));
    mkdirSync(join(dir, ".repick", "runs"), { recursive: true });
  });

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  test("fails an empty trace instead of naming a run file it never writes", async () => {
    await writeFile(join(dir, "empty.jsonl"), "", "utf8");
    const res = run(dir, ["record", "empty-run", "-t", "empty.jsonl"]);
    expect(res.code).toBe(1);
    expect(res.stderr).toContain("no tool decisions");
    expect(res.stdout).not.toContain("recorded");
    expect(existsSync(join(dir, ".repick", "runs", "empty-run.jsonl"))).toBe(false);
  });
});

describe("retune", () => {
  let dir: string;
  let ledger: string;

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), "repick-cli-"));
    ledger = join(dir, ".repick");
    await appendDecisions(ledger, "A", [decision("A", "refactor auth", "grep", 20)]);
    await appendDecisions(ledger, "B", [decision("B", "refactor auth", "ripgrep", 8)]);
  });

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  test("writes an explicit --allow even when it empties the block set", async () => {
    const first = run(dir, ["retune", "A", "B"]);
    expect(first.code).toBe(0);
    const configPath = join(dir, ".repick", "retune.json");
    expect(JSON.parse(await readFile(configPath, "utf8")).blocked).toEqual(["grep"]);

    const second = run(dir, ["retune", "A", "B", "--allow", "grep"]);
    expect(second.code).toBe(0);
    expect(second.stdout).not.toContain("nothing to retune");
    const config = JSON.parse(await readFile(configPath, "utf8"));
    expect(config.blocked).toEqual([]);
    expect(config.allowed).toEqual(["grep"]);
  });

  test("still no-ops when there is no evidence and no manual input", async () => {
    await appendDecisions(ledger, "same", [decision("same", "t", "grep", 10)]);
    const res = run(dir, ["retune", "same", "same"]);
    expect(res.code).toBe(0);
    expect(res.stdout).toContain("nothing to retune");
    expect(existsSync(join(dir, ".repick", "retune.json"))).toBe(false);
  });
});
