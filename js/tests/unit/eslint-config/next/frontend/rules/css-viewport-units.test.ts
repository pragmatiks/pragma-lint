/**
 * Unit tests for the `css-viewport-units` rule.
 *
 * @packageDocumentation
 */
import css from "@eslint/css";
import { type Rule, RuleTester } from "eslint";
import { expect, it } from "vitest";

import { cssViewportUnitsRule } from "../../../../../../src/eslint-config/next/frontend/rules/css-viewport-units.js";

/**
 * Builds the one error the rule reports on a `vh` length.
 *
 * @param source - The flagged value as written.
 * @returns The expected errors.
 */
function vhUnit(source: string): RuleTester.TestCaseError[] {
  return [{ messageId: "vhUnit", data: { source } }];
}

const CASES: Parameters<RuleTester["run"]>[2] = {
  valid: [
    `.a { height: 100dvh; width: 100vw; }`,
    `.a { min-height: 100svh; max-height: 100lvh; }`,
    `.a { content: "100vh"; }`,
  ],
  invalid: [
    { code: `.a { height: 100vh; }`, errors: vhUnit("height") },
    { code: `.a { height: 100VH; }`, errors: vhUnit("height") },
    {
      code: `.a { min-height: var(--full-height, 100vh); }`,
      errors: vhUnit("min-height"),
    },
    {
      code: `:root { --full-height: 100vh; }`,
      errors: vhUnit("--full-height"),
    },
    {
      code: `@layer components { .a { height: calc(100vh - 4rem); } }`,
      errors: vhUnit("height"),
    },
    {
      code: `@property --full-height { syntax: "<length>"; inherits: false; initial-value: 100vh; }`,
      errors: vhUnit("initial-value"),
    },
  ],
};

it("flags declarations whose value uses the vh unit", () => {
  const tester = new RuleTester({
    plugins: { css },
    language: "css/css",
    languageOptions: { tolerant: true },
  });
  expect(() =>
    tester.run(
      "css-viewport-units",
      cssViewportUnitsRule as unknown as Rule.RuleModule,
      CASES,
    ),
  ).not.toThrow();
});
