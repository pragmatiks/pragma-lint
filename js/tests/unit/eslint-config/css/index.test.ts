/**
 * Unit tests for `pragmatiksCssConfig`.
 *
 * @packageDocumentation
 */
import { Linter } from "eslint";
import { expect, it } from "vitest";

import { pragmatiksCssConfig } from "../../../../src/eslint-config/css/index.js";

/**
 * One file, its source, and the rule ids the config reports on it.
 */
type StylesheetCase = readonly [
  filename: string,
  code: string,
  ruleIds: readonly string[],
];

const STYLESHEET_CASES: readonly StylesheetCase[] = [
  [
    "app/globals.css",
    "/* explains */\n.a { color: red; }",
    ["pragmatiks-comments/css-no-comments"],
  ],
  ["app/globals.css", ".a { color red; }", []],
];

it("bans comments in stylesheets, which it parses tolerantly", () => {
  const linter = new Linter({ configType: "flat" });
  const config = [pragmatiksCssConfig()];
  const reported = STYLESHEET_CASES.map(([filename, code]) => [
    filename,
    linter.verify(code, config, { filename }).map((message) => message.ruleId),
  ]);
  expect(reported).toEqual(
    STYLESHEET_CASES.map(([filename, , ruleIds]) => [filename, ruleIds]),
  );
});
