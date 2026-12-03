import { test, expect, describe, beforeEach, afterEach } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { appendDecisions, readRun, listRuns, writeRun } from "../src/ledger/store";
import { writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import type { ToolDecision } from "../src/ingest/schema";

function mkDecision(
  runId: string,
  sig: string,
  tool: string,
  resolved: boolean,
  secs: number,
): ToolDecision {
  return {
    run_id: runId,
    agent: "claude-code",
    task_sig: sig,
    step_idx: 0,
    tool,
    arg_summary: "",
    available_tools: ["grep", "ripgrep"],
    outcome: { resolved, secs, tokens: 100, retried: false, fallback: null },
  };
}

describe("ledger store", () => {
  let dir: string;

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), "repick-test-"));
  });

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  test("append then read round-trips decisions", async () => {
    const decisions = [
      mkDecision("run-A", "refactor-auth-module", "grep", true, 12),
      mkDecision("run-A", "find-dead-code", "grep", false, 20),
    ];
    await appendDecisions(dir, "run-A", decisions);
    const run = await readRun(dir, "run-A");
    expect(run.run_id).toBe("run-A");
    expect(run.agent).toBe("claude-code");
    expect(run.decisions).toHaveLength(2);
    expect(run.decisions[0].tool).toBe("grep");
  });

  test("append is streaming-safe (extends an existing run)", async () => {
    await appendDecisions(dir, "run-A", [
      mkDecision("run-A", "task-a", "grep", true, 5),
    ]);
    await appendDecisions(dir, "run-A", [
      mkDecision("run-A", "task-b", "grep", true, 6),
    ]);
    const run = await readRun(dir, "run-A");
    expect(run.decisions).toHaveLength(2);
  });

  test("readRun throws on a missing run", async () => {
    await expect(readRun(dir, "nope")).rejects.toThrow(/run not found/);
  });

  test("reports an invalid ledger line as a one-line error, not a Zod dump", async () => {
    // a ledger written by an older/mistaken producer (empty task_sig)
    await writeRun(dir, "bad", [
      { ...mkDecision("bad", "t", "grep", true, 1), task_sig: "" },
    ]);
    let err: Error | null = null;
    try {
      await readRun(dir, "bad");
    } catch (e) {
      err = e as Error;
    }
    expect(err?.message).toMatch(/^invalid decision in bad on line 1: task_sig: /);
    expect(err?.message).not.toContain("\n");
  });

  test("listRuns lists recorded runs sorted, without extension", async () => {
    await appendDecisions(dir, "run-B", [
      mkDecision("run-B", "t", "grep", true, 1),
    ]);
    await appendDecisions(dir, "run-A", [
      mkDecision("run-A", "t", "grep", true, 1),
    ]);
    expect(await listRuns(dir)).toEqual(["run-A", "run-B"]);
  });


  test("runs land under runs/ and a v0.1.0 flat file still loads", async () => {
    await appendDecisions(dir, "run-A", [
      mkDecision("run-A", "task-a", "grep", true, 5),
    ]);
    // new layout: .repick/runs/<id>.jsonl
    expect(existsSync(join(dir, "runs", "run-A.jsonl"))).toBe(true);
    expect(existsSync(join(dir, "run-A.jsonl"))).toBe(false);
    // legacy fallback: a flat v0.1.0 file is still readable
    await writeFile(
      join(dir, "run-old.jsonl"),
      JSON.stringify(mkDecision("run-old", "task-o", "grep", true, 5)) + "\n",
      "utf8",
    );
    const legacy = await readRun(dir, "run-old");
    expect(legacy.run_id).toBe("run-old");
    // listRuns sees both layouts
    expect(await listRuns(dir)).toEqual(["run-A", "run-old"]);
  });

  test("writeRun overwrites the run instead of appending", async () => {
    await writeRun(dir, "run-A", [
      mkDecision("run-A", "task-a", "grep", true, 5),
    ]);
    await writeRun(dir, "run-A", [
      mkDecision("run-A", "task-z", "grep", true, 7),
    ]);
    const run = await readRun(dir, "run-A");
    expect(run.decisions).toHaveLength(1);
    expect(run.decisions[0].task_sig).toBe("task-z");
  });
});
