/**
 * Unit tests for the `no-comments` rule.
 *
 * @packageDocumentation
 */
import { RuleTester } from "eslint";
import tseslint from "typescript-eslint";
import { expect, it } from "vitest";

import { noCommentsRule } from "../../../../src/eslint-config/rules/no-comments.js";

const COMMENT: RuleTester.TestCaseError[] = [{ messageId: "comment" }];

const CASES: Parameters<RuleTester["run"]>[2] = {
  valid: [
    "/** The answer. */\nconst a = 1;",
    "/**\n * Globs such as src/** and a /* opener stay.\n */\nconst a = 1;",
    "#!/usr/bin/env node\nconst a = 1;",
    "// eslint-disable-next-line no-console\nconsole.log(1);",
    "// eslint-disable-next-line no-console, @typescript-eslint/no-explicit-any\nconsole.log(1);",
    "/*eslint-disable no-console*/\nconst a = 1;",
    "/* global window, document */\nconst a = 1;",
    "/* exported a */\nconst a = 1;",
    '/// <reference types="node" />\nconst a = 1;',
    "// @ts-expect-error\nconst a: number = 'x';",
    "const a = <div>{/** note */}</div>;",
  ],
  invalid: [
    { code: "// explains\nconst a = 1;", errors: COMMENT },
    { code: "const a = 1; // WHY: x", errors: COMMENT },
    { code: "/* explains */\nconst a = 1;", errors: COMMENT },
    { code: "/**/\nconst a = 1;", errors: COMMENT },
    { code: "// TODO(PRA-1): later\nconst a = 1;", errors: COMMENT },
    {
      code: "// eslint-disable-next-line no-console -- WHY: debug\nconsole.log(1);",
      errors: COMMENT,
    },
    { code: "// prettier-ignore\nconst a = [1,2];", errors: COMMENT },
    {
      code: "// @ts-expect-error wrong type\nconst a: number = 'x';",
      errors: COMMENT,
    },
    { code: "// @ts-nocheck\nconst a = 1;", errors: COMMENT },
    { code: "const a = <div>{/* note */}</div>;", errors: COMMENT },
  ],
};

it("allows only JSDoc, a line-1 shebang and bare tool directives", () => {
  const tester = new RuleTester({
    plugins: { "@typescript-eslint": tseslint.plugin },
    linterOptions: { reportUnusedDisableDirectives: "off" },
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
  });
  expect(() => tester.run("no-comments", noCommentsRule, CASES)).not.toThrow();
});
