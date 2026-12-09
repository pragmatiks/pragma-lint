/**
 * Unit tests for the `no-embedded-style` rule.
 *
 * @packageDocumentation
 */
import { RuleTester } from "eslint";
import tseslint from "typescript-eslint";
import { expect, it } from "vitest";

import { noEmbeddedStyleRule } from "../../../../../../src/eslint-config/next/frontend/rules/no-embedded-style.js";

const CASES: Parameters<RuleTester["run"]>[2] = {
  valid: [
    `const a = <div style={{ color: "var(--text)" }} />;`,
    `const a = <Style />;`,
  ],
  invalid: [
    {
      code: `const a = <style>{".a { color: red }"}</style>;`,
      errors: [{ messageId: "embedded" }],
    },
  ],
};

it("flags JSX style elements", () => {
  const tester = new RuleTester({
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
  });
  expect(() =>
    tester.run("no-embedded-style", noEmbeddedStyleRule, CASES),
  ).not.toThrow();
});
