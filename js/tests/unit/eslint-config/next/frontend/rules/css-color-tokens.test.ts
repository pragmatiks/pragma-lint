/**
 * Unit tests for the `css-color-tokens` rule.
 *
 * @packageDocumentation
 */
import css from "@eslint/css";
import { type Rule, RuleTester } from "eslint";
import { expect, it } from "vitest";

import type { DesignSystemView } from "../../../../../../src/eslint-config/next/frontend/design-system.js";
import { createCssColorTokensRule } from "../../../../../../src/eslint-config/next/frontend/rules/css-color-tokens.js";

const DEFAULT_THEME_VARIABLES: ReadonlySet<string> = new Set([
  "--color-amber-500",
  "--color-red-500",
  "--spacing-4",
]);

const PALETTE_VIEW: DesignSystemView = {
  declarationsOf: () => {},
  candidatesOf: () => [],
  keyframeProperties: () => {},
  isDefaultThemeVariable: (variableName) =>
    DEFAULT_THEME_VARIABLES.has(variableName),
  themeValue: () => {},
};

/**
 * Builds the one error the rule reports on a default palette color.
 *
 * @param source - The flagged value as written.
 * @param variable - The default palette variable it uses.
 * @returns The expected errors.
 */
function defaultPalette(
  source: string,
  variable: string,
): RuleTester.TestCaseError[] {
  return [{ messageId: "defaultPalette", data: { source, variable } }];
}

const CASES: Parameters<RuleTester["run"]>[2] = {
  valid: [
    `.a { color: var(--color-brand); }`,
    `.a { margin: var(--spacing-4); }`,
    `@theme { --color-danger: var(--color-red-500); }`,
    `@theme inline { --color-surface: var(--color-amber-500); }`,
  ],
  invalid: [
    {
      code: `.a { color: var(--color-amber-500); }`,
      errors: defaultPalette("color", "--color-amber-500"),
    },
    {
      code: `.a { color: var(--text, var(--color-amber-500)); }`,
      errors: defaultPalette("color", "--color-amber-500"),
    },
    {
      code: `.a { color: theme(--color-red-500); }`,
      errors: defaultPalette("color", "--color-red-500"),
    },
    {
      code: `.a { border-color: --theme(--color-red-500); }`,
      errors: defaultPalette("border-color", "--color-red-500"),
    },
    {
      code: `.a { background: linear-gradient(var(--color-red-500), var(--color-red-500)); }`,
      errors: defaultPalette("background", "--color-red-500"),
    },
    {
      code: `:root { --color-danger: var(--color-red-500); }`,
      errors: defaultPalette("--color-danger", "--color-red-500"),
    },
  ],
};

it("flags stylesheet values that use Tailwind's default palette outside @theme", () => {
  const rule = createCssColorTokensRule(
    PALETTE_VIEW,
  ) as unknown as Rule.RuleModule;
  const tester = new RuleTester({
    plugins: { css },
    language: "css/css",
    languageOptions: { tolerant: true },
  });
  expect(() => tester.run("css-color-tokens", rule, CASES)).not.toThrow();
});
