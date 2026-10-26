/**
 * The single source of the version string.
 *
 * Every surface that reports a version derives it from here: the CLI's
 * `--version` (src/cli.ts) and the MCP gate server identity
 * (src/retune/gate.ts). tests/lockstep.test.ts pins this constant to VERSION,
 * package.json, web/site.json, the CHANGELOG header and the README badges, so a
 * release bumps this file and the surfaces it must agree with — nothing else
 * restates the number.
 */
export const VERSION = "0.3.0";
