/**
 * Unit tests for the `css-parsed-fully` rule.
 *
 * @packageDocumentation
 */
import css from "@eslint/css";
import { type Rule, RuleTester } from "eslint";
import { expect, it } from "vitest";

import { cssParsedFullyRule } from "../../../../../../src/eslint-config/next/frontend/rules/css-parsed-fully.js";

const CASES: Parameters<RuleTester["run"]>[2] = {
  valid: [
    `.a { color: var(--text); &:hover { opacity: 0.5; } }`,
    `@custom-variant dark (&:where(.dark, .dark *));`,
    `@utility glass { & { color: var(--text); } &:hover { opacity: 0.5; } }`,
    `:root { --data: {"a":1}; }`,
    `@theme { --animate-grow: grow 1s; } @theme { @keyframes grow { to { width: 10rem; } } }`,
  ],
  invalid: [
    {
      code: `@utility glass {
  color: var(--text);
  &:hover { opacity: 0.5; }
  opacity: 1;
}`,
      errors: [
        { messageId: "swallowed", line: 2 },
        { messageId: "unparsed", line: 4 },
      ],
    },
    {
      code: `@utility glass { outline: none; &:hover { opacity: 0.5; } }`,
      errors: [{ messageId: "swallowed" }],
    },
    {
      code: `@theme { --animate-grow: grow 1s; @keyframes grow { to { width: 10rem; } } }`,
      errors: [{ messageId: "swallowed" }],
    },
  ],
};

it("flags block content the stylesheet parser could not parse", () => {
  const tester = new RuleTester({
    plugins: { css },
    language: "css/css",
    languageOptions: { tolerant: true },
  });
  expect(() =>
    tester.run(
      "css-parsed-fully",
      cssParsedFullyRule as unknown as Rule.RuleModule,
      CASES,
    ),
  ).not.toThrow();
});
