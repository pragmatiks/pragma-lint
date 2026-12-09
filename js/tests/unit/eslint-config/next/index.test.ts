/**
 * Unit tests for `pragmatiksNextUnitTestConfig`.
 *
 * @packageDocumentation
 */
import { Linter } from "eslint";
import { expect, it } from "vitest";

import { pragmatiksNextUnitTestConfig } from "../../../../src/eslint-config/next/index.js";

/**
 * One source and the rule ids the config reports on it in a unit test file.
 */
type BanCase = readonly [
  name: string,
  code: string,
  ruleIds: readonly string[],
];

const BAN_CASES: readonly BanCase[] = [
  [
    "a forwardRef import",
    'import { forwardRef } from "react";',
    ["no-restricted-imports"],
  ],
  [
    "a second icon family",
    'import { X } from "lucide-react";',
    ["no-restricted-imports"],
  ],
  [
    "React.forwardRef",
    "React.forwardRef(() => null);",
    ["no-restricted-properties"],
  ],
  [
    "three dots in a string",
    'const label = "Saving...";',
    ["no-restricted-syntax"],
  ],
  ["require of node:fs", 'require("node:fs");', ["no-restricted-syntax"]],
  ["vi.mock", 'vi.mock("./module");', ["no-restricted-properties"]],
];

it("keeps the Next import, property and syntax bans beside the unit-test bans", () => {
  const linter = new Linter({ configType: "flat" });
  const config = [{ files: ["**/*.ts"] }, pragmatiksNextUnitTestConfig()];
  const reported = BAN_CASES.map(([name, code]) => [
    name,
    linter
      .verify(code, config, { filename: "tests/unit/decision.test.ts" })
      .map((message) => message.ruleId),
  ]);
  expect(reported).toEqual(
    BAN_CASES.map(([name, , ruleIds]) => [name, ruleIds]),
  );
});
