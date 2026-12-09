/**
 * Unit tests for the `css-no-comments` rule.
 *
 * @packageDocumentation
 */
import css from "@eslint/css";
import { type Rule, RuleTester } from "eslint";
import { expect, it } from "vitest";

import { cssNoCommentsRule } from "../../../../src/eslint-config/rules/css-no-comments.js";

const CASES: Parameters<RuleTester["run"]>[2] = {
  valid: [
    ".a { color: red; }",
    "/* eslint-disable css/no-important */\n.a { color: red; }",
  ],
  invalid: [
    {
      code: "/* explains */\n.a { color: red; }",
      errors: [{ messageId: "comment" }],
    },
    {
      code: ".a { color: red; /* WHY: x */ }",
      errors: [{ messageId: "comment" }],
    },
  ],
};

it("allows only bare ESLint directives in stylesheets", () => {
  const tester = new RuleTester({
    plugins: { css },
    language: "css/css",
    linterOptions: { reportUnusedDisableDirectives: "off" },
  });
  expect(() =>
    tester.run(
      "css-no-comments",
      cssNoCommentsRule as unknown as Rule.RuleModule,
      CASES,
    ),
  ).not.toThrow();
});
