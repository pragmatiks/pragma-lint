/**
 * Unit tests for the `viewport-units` rule.
 *
 * @packageDocumentation
 */
import { RuleTester } from "eslint";
import tseslint from "typescript-eslint";
import { expect, it } from "vitest";

import { parseStylesheetDeclarations } from "../../../../../../src/eslint-config/next/frontend/css-declarations.js";
import type { DesignSystemView } from "../../../../../../src/eslint-config/next/frontend/design-system.js";
import { createViewportUnitsRule } from "../../../../../../src/eslint-config/next/frontend/rules/viewport-units.js";

/**
 * The CSS Tailwind 4 compiles for each class token the cases use.
 */
const COMPILED: Readonly<Record<string, string>> = {
  "h-screen": ".h-screen { height: 100vh; }",
  "min-h-screen": ".min-h-screen { min-height: 100vh; }",
  "h-dvh": ".h-dvh { height: 100dvh; }",
  "min-h-svh": ".min-h-svh { min-height: 100svh; }",
  "h-[calc(100vh-4rem)]": String.raw`.h-\[calc\(100vh-4rem\)\] { height: calc(100vh - 4rem); }`,
  "w-screen": ".w-screen { width: 100vw; }",
};

const TAILWIND_VIEW: DesignSystemView = {
  declarationsOf: (token) => {
    const css = COMPILED[token];
    return css === undefined ? undefined : parseStylesheetDeclarations(css);
  },
  candidatesOf: () => [],
  keyframeProperties: () => {},
  isDefaultThemeVariable: () => false,
  themeValue: () => {},
};

/**
 * Builds the error a source using `vh` gives.
 *
 * @param source - The class token or inline style value the message names.
 * @returns The expected errors.
 */
function vhUnit(source: string): RuleTester.TestCaseError[] {
  return [{ messageId: "vhUnit", data: { source } }];
}

const CASES: Parameters<RuleTester["run"]>[2] = {
  valid: [
    `const a = <div className="h-dvh min-h-svh" />;`,
    `const a = <div className="w-screen" />;`,
    `const a = <div style={{ height: "100dvh" }} />;`,
  ],
  invalid: [
    {
      code: `const a = <div className="h-screen" />;`,
      errors: vhUnit("h-screen"),
    },
    {
      code: `const a = <div className="min-h-screen" />;`,
      errors: vhUnit("min-h-screen"),
    },
    {
      code: `const a = <div className="h-[calc(100vh-4rem)]" />;`,
      errors: vhUnit("h-[calc(100vh-4rem)]"),
    },
    {
      code: "const a = <div className={`h-screen w-screen ${String(Date.now())}`} />;",
      errors: vhUnit("h-screen"),
    },
    {
      code: `const a = <div style={{ height: "100vh" }} />;`,
      errors: vhUnit("100vh"),
    },
    {
      code: "const a = <div style={{ height: `100vh` }} />;",
      errors: vhUnit("100vh"),
    },
    {
      code: `const a = <div style={{ minHeight: "var(--full-height, 100vh)" }} />;`,
      errors: vhUnit("var(--full-height, 100vh)"),
    },
  ],
};

it("flags class tokens and inline styles that use vh", () => {
  const rule = createViewportUnitsRule(TAILWIND_VIEW);
  const tester = new RuleTester({
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
  });
  expect(() => tester.run("viewport-units", rule, CASES)).not.toThrow();
});
