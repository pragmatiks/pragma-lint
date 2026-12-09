/**
 * Unit tests for the `css-no-apply` rule.
 *
 * @packageDocumentation
 */
import css from "@eslint/css";
import { type Rule, RuleTester } from "eslint";
import { expect, it } from "vitest";

import { cssNoApplyRule } from "../../../../../../src/eslint-config/next/frontend/rules/css-no-apply.js";

const CASES: Parameters<RuleTester["run"]>[2] = {
  valid: [
    `.a { color: var(--text); }`,
    `@media (width >= 40rem) { .a { color: var(--text); } }`,
  ],
  invalid: [
    { code: `.a { @apply px-2; }`, errors: [{ messageId: "apply" }] },
    { code: `.a { @APPLY bg-brand; }`, errors: [{ messageId: "apply" }] },
  ],
};

it("flags @apply in any letter case", () => {
  const tester = new RuleTester({
    plugins: { css },
    language: "css/css",
    languageOptions: { tolerant: true },
  });
  expect(() =>
    tester.run(
      "css-no-apply",
      cssNoApplyRule as unknown as Rule.RuleModule,
      CASES,
    ),
  ).not.toThrow();
});
