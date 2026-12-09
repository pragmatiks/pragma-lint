/**
 * Unit tests for the `z-index` rule.
 *
 * @packageDocumentation
 */
import { RuleTester } from "eslint";
import tseslint from "typescript-eslint";
import { expect, it } from "vitest";

import { parseStylesheetDeclarations } from "../../../../../../src/eslint-config/next/frontend/css-declarations.js";
import type { DesignSystemView } from "../../../../../../src/eslint-config/next/frontend/design-system.js";
import { createZIndexRule } from "../../../../../../src/eslint-config/next/frontend/rules/z-index.js";

/**
 * The CSS Tailwind 4 compiles for each class token the cases use, with a theme that sets
 * `--z-index-top: 99`.
 */
const COMPILED: Readonly<Record<string, string>> = {
  "z-60": ".z-60 { z-index: 60; }",
  "z-50": ".z-50 { z-index: 50; }",
  "-z-10": ".-z-10 { z-index: calc(10 * -1); }",
  "z-[100]": String.raw`.z-\[100\] { z-index: 100; }`,
  "z-auto": ".z-auto { z-index: auto; }",
  "!z-60": String.raw`.\!z-60 { z-index: 60 !important; }`,
  "z-(--layer-overlay)": String.raw`.z-\(--layer-overlay\) { z-index: var(--layer-overlay); }`,
  "z-top": ".z-top { z-index: var(--z-index-top); }",
  "z-[var(--layer-overlay,99)]": String.raw`.z-\[var\(--layer-overlay\,99\)\] { z-index: var(--layer-overlay,99); }`,
};

const THEME: Readonly<Record<string, string>> = { "--z-index-top": "99" };

const TAILWIND_VIEW: DesignSystemView = {
  declarationsOf: (token) => {
    const css = COMPILED[token];
    return css === undefined ? undefined : parseStylesheetDeclarations(css);
  },
  candidatesOf: () => [],
  keyframeProperties: () => {},
  isDefaultThemeVariable: () => false,
  themeValue: (variableName) => THEME[variableName],
};

/**
 * Builds the error a source above the cap gives.
 *
 * @param source - The class token or inline style value the message names.
 * @returns The expected errors.
 */
function exceeds(source: string): RuleTester.TestCaseError[] {
  return [{ messageId: "exceeds", data: { source } }];
}

const CASES: Parameters<RuleTester["run"]>[2] = {
  valid: [
    `const a = <div className="z-50" />;`,
    `const a = <div className="-z-10" />;`,
    `const a = <div className="z-auto" />;`,
    `const a = <div className="z-(--layer-overlay)" />;`,
    `const a = <div className="unknown-token" />;`,
    `const a = <div style={{ zIndex: 10 }} />;`,
    `const a = <div style={{ zIndex: "var(--layer-overlay)" }} />;`,
    `const a = <div style={{ zIndex: level }} />;`,
  ],
  invalid: [
    { code: `const a = <div className="z-60" />;`, errors: exceeds("z-60") },
    {
      code: `const a = <div className="z-[100]" />;`,
      errors: exceeds("z-[100]"),
    },
    { code: `const a = <div className="!z-60" />;`, errors: exceeds("!z-60") },
    { code: `const a = <div className="z-top" />;`, errors: exceeds("z-top") },
    {
      code: `const a = <div className="z-[var(--layer-overlay,99)]" />;`,
      errors: exceeds("z-[var(--layer-overlay,99)]"),
    },
    {
      code: `const a = <div style={{ zIndex: 60 }} />;`,
      errors: exceeds("60"),
    },
    {
      code: `const a = <div style={{ zIndex: "var(--z-index-top)" }} />;`,
      errors: exceeds("var(--z-index-top)"),
    },
  ],
};

it("flags class tokens and inline styles whose z-index exceeds the cap", () => {
  const rule = createZIndexRule(TAILWIND_VIEW);
  const tester = new RuleTester({
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
  });
  expect(() => tester.run("z-index", rule, CASES)).not.toThrow();
});
