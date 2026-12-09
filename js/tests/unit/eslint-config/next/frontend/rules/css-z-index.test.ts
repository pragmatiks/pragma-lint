/**
 * Unit tests for the `css-z-index` rule.
 *
 * @packageDocumentation
 */
import css from "@eslint/css";
import { type Rule, RuleTester } from "eslint";
import { expect, it } from "vitest";

import type { DesignSystemView } from "../../../../../../src/eslint-config/next/frontend/design-system.js";
import { createCssZIndexRule } from "../../../../../../src/eslint-config/next/frontend/rules/css-z-index.js";

const THEME: Readonly<Record<string, string>> = {
  "--z-index-low": "10",
  "--z-index-top": "99",
  "--z-index-loop": "var(--z-index-loop)",
};

const THEME_VIEW: DesignSystemView = {
  declarationsOf: () => {},
  candidatesOf: () => [],
  keyframeProperties: () => {},
  isDefaultThemeVariable: () => false,
  themeValue: (variableName) => THEME[variableName],
};

const CASES: Parameters<RuleTester["run"]>[2] = {
  valid: [
    `.a { z-index: 50; }`,
    `.a { z-index: -1; }`,
    `.a { z-index: auto; }`,
    `.a { color: red; }`,
    `.a { z-index: var(--layer); }`,
    `.a { z-index: var(--z-index-low); }`,
    `.a { z-index: var(--layer, 10); }`,
    `.a { z-index: calc(5 * 10); }`,
  ],
  invalid: [
    {
      code: `.a { z-index: 51; }`,
      errors: [{ messageId: "exceeds", data: { source: "51" } }],
    },
    {
      code: `.a { z-index: calc(6 * 10); }`,
      errors: [{ messageId: "exceeds" }],
    },
    {
      code: `.a { z-index: calc(5 + 10); }`,
      errors: [{ messageId: "exceeds" }],
    },
    { code: `.a { z-index: inherit; }`, errors: [{ messageId: "exceeds" }] },
    { code: `.a { z-index: 1 2; }`, errors: [{ messageId: "exceeds" }] },
    {
      code: `.a { z-index: var(--z-index-top); }`,
      errors: [{ messageId: "exceeds" }],
    },
    {
      code: `.a { z-index: var(--layer, 99); }`,
      errors: [{ messageId: "exceeds" }],
    },
    {
      code: `.a { z-index: var(--z-index-loop); }`,
      errors: [{ messageId: "exceeds" }],
    },
  ],
};

it("flags z-index values above the cap or unverifiable, resolving var() through the theme", () => {
  const rule = createCssZIndexRule(THEME_VIEW) as unknown as Rule.RuleModule;
  const tester = new RuleTester({
    plugins: { css },
    language: "css/css",
    languageOptions: { tolerant: true },
  });
  expect(() => tester.run("css-z-index", rule, CASES)).not.toThrow();
});
