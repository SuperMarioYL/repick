import { test, expect } from "bun:test";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

/** Version surfaces must move in lockstep. src/version.ts is the single
 *  source; it must equal VERSION, package.json.version, web/site.json
 *  implementation_version and the version badge in every README, the gate MCP
 *  server must derive its identity from it, and the CHANGELOG must carry a
 *  header for it. */
test("version surfaces are in lockstep", async () => {
  const root = join(import.meta.dir, "..");
  const versionFile = (await readFile(join(root, "VERSION"), "utf8")).trim();
  const pkg = JSON.parse(await readFile(join(root, "package.json"), "utf8"));
  expect(pkg.version).toBe(versionFile);

  const source = await readFile(join(root, "src", "version.ts"), "utf8");
  const m = source.match(/^export const VERSION = "(.+)";$/m);
  expect(m?.[1]).toBe(versionFile);

  const site = JSON.parse(await readFile(join(root, "web", "site.json"), "utf8"));
  expect(site.meta.implementation_version).toBe(versionFile);

  // The gate reports this version to every MCP client in the initialize
  // handshake — it must derive it, never restate it.
  const gate = await readFile(join(root, "src", "retune", "gate.ts"), "utf8");
  expect(gate).toContain("version: VERSION");

  for (const readme of ["README.md", "README.zh-CN.md", "README.en.md"]) {
    const text = await readFile(join(root, readme), "utf8");
    expect(text).toContain(`\`v${versionFile}\``);
  }

  const changelog = await readFile(join(root, "CHANGELOG.md"), "utf8");
  expect(changelog).toMatch(new RegExp(`^## \\[${versionFile}\\]`, "m"));
});
