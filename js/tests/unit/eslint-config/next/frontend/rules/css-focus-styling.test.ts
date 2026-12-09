/**
 * Unit tests for the `css-focus-styling` rule.
 *
 * @packageDocumentation
 */
import css from "@eslint/css";
import { type Rule, RuleTester } from "eslint";
import { expect, it } from "vitest";

import { cssFocusStylingRule } from "../../../../../../src/eslint-config/next/frontend/rules/css-focus-styling.js";

const REACT_FLOW_C1 = `.react-flow-nacre .react-flow__node.selectable:focus-visible,
.react-flow-nacre .react-flow__edge.selectable:focus-visible {
  outline: 2px solid var(--nacre-rose);
  outline-offset: 2px;
}
`;

const FOCUS_RULE = [{ messageId: "focusRule" }];

/**
 * Builds the one error the rule reports on a declaration that can hide the focus indicator outside
 * a C1 focus rule.
 *
 * @param property - The flagged property.
 * @returns The expected errors.
 */
function focusDeclaration(property: string): RuleTester.TestCaseError[] {
  return [{ messageId: "focusDeclaration", data: { property } }];
}

const CASES: Parameters<RuleTester["run"]>[2] = {
  valid: [
    `.button:focus-visible { outline: 2px solid var(--focus-ring); outline-offset: 2px; }`,
    REACT_FLOW_C1,
    `.link:focus-visible { outline: medium solid var(--focus-ring); }`,
    `.a { @variant focus-visible { outline: 2px solid var(--ring); outline-offset: 2px; } }`,
    `@utility focus-ring { @variant focus-visible { outline: 2px solid var(--focus-ring); } }`,
    `@layer components { .a { box-shadow: 0 0 0 1px var(--edge); } }`,
    `@layer base { .a { box-shadow: none; } }`,
    `@layer theme { .a { box-shadow: 0 1px 2px var(--shadow); } }`,
    `.a { box-shadow: var(--tw-ring-offset-shadow), var(--tw-ring-shadow), 0 0 0 1px var(--edge); }`,
    `.a { --tw-shadow: 0 1px 2px var(--shadow); }`,
    `.a { --tw-shadow: var(--edge); }`,
    `.a { color: var(--text); }`,
  ],
  invalid: [
    {
      code: `.a:focus-visible, .b:focus { outline: 2px solid var(--focus-ring); }`,
      errors: FOCUS_RULE,
    },
    {
      code: `.a:focus-visible { outline: 2px solid var(--focus-ring) !important; }`,
      errors: FOCUS_RULE,
    },
    {
      code: `.a:focus-visible { outline: 0 solid var(--focus-ring); }`,
      errors: FOCUS_RULE,
    },
    {
      code: `.a:focus-visible { outline: 2px solid #fff; }`,
      errors: FOCUS_RULE,
    },
    {
      code: `.a:focus-visible { outline: 2px dashed var(--focus-ring); }`,
      errors: FOCUS_RULE,
    },
    {
      code: `.a:focus-visible { outline: 2px solid var(--focus-ring); color: var(--text); }`,
      errors: FOCUS_RULE,
    },
    {
      code: `.a:focus-visible { outline: 2px solid var(--ring); outline: 3px solid var(--ring); }`,
      errors: FOCUS_RULE,
    },
    {
      code: `.a:focus-visible { outline: 2px solid var(--ring); outline-offset: 2px; outline-offset: 4px; }`,
      errors: FOCUS_RULE,
    },
    {
      code: `.a:focus-visible { outline-offset: 2px; }`,
      errors: FOCUS_RULE,
    },
    {
      code: `.a:focus { outline: 2px solid var(--focus-ring); }`,
      errors: FOCUS_RULE,
    },
    {
      code: `.a:focus-within { outline: 2px solid var(--ring); }`,
      errors: FOCUS_RULE,
    },
    { code: `.a:focus-visible { outline: none; }`, errors: FOCUS_RULE },
    {
      code: `.a:focus-visible { outline: 2s solid var(--ring); }`,
      errors: FOCUS_RULE,
    },
    {
      code: `.a { @variant focus-visible { outline: none; } }`,
      errors: FOCUS_RULE,
    },
    { code: `.a { outline: none; }`, errors: focusDeclaration("outline") },
    {
      code: `.a { outline-color: var(--ring); }`,
      errors: focusDeclaration("outline-color"),
    },
    { code: `.a { all: unset; }`, errors: focusDeclaration("all") },
    {
      code: `.a { forced-color-adjust: none; }`,
      errors: focusDeclaration("forced-color-adjust"),
    },
    {
      code: `.a { --tw-ring-color: var(--brand); }`,
      errors: focusDeclaration("--tw-ring-color"),
    },
    {
      code: `.a { --tw-inset-ring-shadow: none; }`,
      errors: focusDeclaration("--tw-inset-ring-shadow"),
    },
    {
      code: `.a { box-shadow: 0 0 0 1px var(--edge); }`,
      errors: focusDeclaration("box-shadow"),
    },
    {
      code: `@layer utilities { .a { box-shadow: none; } }`,
      errors: focusDeclaration("box-shadow"),
    },
    {
      code: `@layer components { @keyframes pulse { to { box-shadow: 0 0 4px var(--edge); } } }`,
      errors: focusDeclaration("box-shadow"),
    },
    {
      code: `@layer components { .a { box-shadow: none !important; } }`,
      errors: focusDeclaration("box-shadow"),
    },
    {
      code: `.a { box-shadow: var(--tw-ring-shadow), 0 0 0 1px var(--edge); }`,
      errors: focusDeclaration("box-shadow"),
    },
    {
      code: `.a { -webkit-box-shadow: 0 0 0 1px var(--edge); }`,
      errors: focusDeclaration("-webkit-box-shadow"),
    },
    {
      code: `@layer components { .a { --tw-shadow: none; } }`,
      errors: focusDeclaration("--tw-shadow"),
    },
    {
      code: `.a { --tw-inset-shadow: inherit; }`,
      errors: focusDeclaration("--tw-inset-shadow"),
    },
    {
      code: `.a { --tw-shadow: red; }`,
      errors: focusDeclaration("--tw-shadow"),
    },
    {
      code: `@media (width >= 40rem) { @layer utilities { .a { outline: none; } } }`,
      errors: focusDeclaration("outline"),
    },
  ],
};

it("allows only C1 focus rules and flags focus styling outside them", () => {
  const tester = new RuleTester({
    plugins: { css },
    language: "css/css",
    languageOptions: { tolerant: true },
  });
  expect(() =>
    tester.run(
      "css-focus-styling",
      cssFocusStylingRule as unknown as Rule.RuleModule,
      CASES,
    ),
  ).not.toThrow();
});
