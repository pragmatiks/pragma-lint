/**
 * Unit tests for `pragmatiksUnitTestConfig`.
 *
 * @packageDocumentation
 */
import { Linter } from "eslint";
import { expect, it } from "vitest";

import { pragmatiksUnitTestConfig } from "../../../../src/eslint-config/unit-test/index.js";

const UNIT_FILE = "tests/unit/decision.test.ts";

/**
 * One source, the path it is linted as, and the rule ids the config reports on it.
 */
type BanCase = readonly [
  name: string,
  code: string,
  filename: string,
  ruleIds: readonly string[],
];

const BAN_CASES: readonly BanCase[] = [
  ["vi.mock", 'vi.mock("./module");', UNIT_FILE, ["no-restricted-properties"]],
  [
    "vi.useFakeTimers",
    "vi.useFakeTimers();",
    UNIT_FILE,
    ["no-restricted-properties"],
  ],
  ["msw", 'import { http } from "msw";', UNIT_FILE, ["no-restricted-imports"]],
  [
    "msw subpath",
    'import { setupServer } from "msw/node";',
    UNIT_FILE,
    ["no-restricted-imports"],
  ],
  [
    "node:fs",
    'import { readFile } from "node:fs/promises";',
    UNIT_FILE,
    ["no-restricted-imports"],
  ],
  [
    "child_process",
    'import { exec } from "child_process";',
    UNIT_FILE,
    ["no-restricted-imports"],
  ],
  ["fetch", 'fetch("/api");', UNIT_FILE, ["no-restricted-globals"]],
  ["process", "process.env.HOME;", UNIT_FILE, ["no-restricted-globals"]],
  [
    "node:process",
    'import { env } from "node:process";',
    UNIT_FILE,
    ["no-restricted-imports"],
  ],
  [
    "dns",
    'import { lookup } from "node:dns";',
    UNIT_FILE,
    ["no-restricted-imports"],
  ],
  [
    "globalThis.fetch",
    'globalThis.fetch("/api");',
    UNIT_FILE,
    ["no-restricted-properties"],
  ],
  [
    "window.fetch",
    'window.fetch("/api");',
    UNIT_FILE,
    ["no-restricted-properties"],
  ],
  [
    "require node:fs",
    'require("node:fs");',
    UNIT_FILE,
    ["no-restricted-syntax"],
  ],
  [
    "require fs/promises",
    'require("fs/promises");',
    UNIT_FILE,
    ["no-restricted-syntax"],
  ],
  ["import() fs", 'await import("fs");', UNIT_FILE, ["no-restricted-syntax"]],
  [
    "import() msw subpath",
    'await import("msw/node");',
    UNIT_FILE,
    ["no-restricted-syntax"],
  ],
  [
    "require() and import() of other modules",
    'require("./decision");\nawait import("./decision");',
    UNIT_FILE,
    [],
  ],
  [
    "a Next ban, which only the Next unit-test config adds",
    'import { X } from "lucide-react";\nReact.forwardRef(() => null);',
    UNIT_FILE,
    [],
  ],
  [
    "a pure assertion",
    'import { expect } from "vitest";\nexpect(1 + 1).toBe(2);',
    UNIT_FILE,
    [],
  ],
  [
    "a mock and fetch outside tests/unit",
    'vi.mock("./module");\nfetch("/api");',
    "tests/integration/flow.test.ts",
    [],
  ],
];

it("bans mocks, msw, Node I/O and network globals in tests/unit, and nothing else", () => {
  const linter = new Linter({ configType: "flat" });
  const config = [{ files: ["**/*.ts"] }, pragmatiksUnitTestConfig()];
  const reported = BAN_CASES.map(([name, code, filename]) => [
    name,
    linter.verify(code, config, { filename }).map((message) => message.ruleId),
  ]);
  expect(reported).toEqual(
    BAN_CASES.map((banCase) => [banCase[0], banCase[3]]),
  );
});
