/**
 * Unit tests for the `css-animated-properties` rule.
 *
 * @packageDocumentation
 */
import css from "@eslint/css";
import { lexer } from "@eslint/css-tree";
import { type Rule, RuleTester } from "eslint";
import { expect, it } from "vitest";

import { LAYOUT_PROPERTIES } from "../../../../../../src/eslint-config/next/frontend/concepts/motion.js";
import type { DesignSystemView } from "../../../../../../src/eslint-config/next/frontend/design-system.js";
import { createCssAnimatedPropertiesRule } from "../../../../../../src/eslint-config/next/frontend/rules/css-animated-properties.js";

/**
 * Properties matching `LAYOUT_NAME_PATTERNS` that only repaint, so they are deliberately absent from
 * `LAYOUT_PROPERTIES`.
 */
const NON_LAYOUT_PROPERTIES: ReadonlySet<string> = new Set([
  "column-rule",
  "column-rule-color",
  "column-rule-style",
  "column-rule-width",
  "font-palette",
  "font-smooth",
  "outline-width",
  "stroke-width",
  "border-image-width",
  "mask-border-width",
]);

/**
 * Name patterns of css-tree properties that must be flagged as layout unless listed in
 * `NON_LAYOUT_PROPERTIES`.
 */
const LAYOUT_NAME_PATTERNS: readonly RegExp[] = [
  /^(?:min-|max-)?(?:width|height|block-size|inline-size)$/,
  /^inset/,
  /^(?:top|right|bottom|left)$/,
  /^margin/,
  /^padding/,
  /^border(?:-(?:top|right|bottom|left|block|inline|start|end|width))*$/,
  /gap$/,
  /^grid/,
  /^flex/,
  /^font/,
  /^column/,
  /^(?:line-height|letter-spacing|word-spacing|text-indent|tab-size|aspect-ratio)$/,
  /-(?:width|height)$/,
];

const LAYOUT_NAMES = [
  ...new Set([
    ...LAYOUT_PROPERTIES,
    ...Object.keys(lexer.properties).filter(
      (name) =>
        !name.startsWith("-") &&
        LAYOUT_NAME_PATTERNS.some((pattern) => pattern.test(name)),
    ),
  ]),
]
  .filter((name) => !NON_LAYOUT_PROPERTIES.has(name))
  .toSorted();

const REDUCED_MOTION = `@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
  }
}
`;

const THEME: Readonly<Record<string, string>> = {
  "--animate-grow": "grow 1s ease-out",
  "--animate-fade": "fade 1s",
};

const KEYFRAMES: Readonly<Record<string, readonly string[]>> = {
  grow: ["width"],
  fade: ["opacity"],
};

const MOTION_VIEW: DesignSystemView = {
  declarationsOf: () => {},
  candidatesOf: () => [],
  keyframeProperties: (name) => KEYFRAMES[name],
  isDefaultThemeVariable: () => false,
  themeValue: (variableName) => THEME[variableName],
};

/**
 * Builds the error the rule reports on an animated layout property.
 *
 * @param source - The flagged value as written.
 * @param property - The layout property it animates.
 * @returns The expected error.
 */
function layout(source: string, property: string): RuleTester.TestCaseError {
  return { messageId: "layout", data: { source, property } };
}

const CASES: Parameters<RuleTester["run"]>[2] = {
  valid: [
    `.a { transition: opacity 1s, transform 1s ease; }`,
    `.a { transition: none; }`,
    `.a { transition: inherit; }`,
    `.a { transition: var(--ease) opacity 1s; }`,
    `.a { transition-property: --glow; }`,
    `@keyframes fade { to { opacity: 1; } }`,
    `.a { animation: fade 1s; }`,
    `.a { animation: var(--animate-fade); }`,
    `.a { animation: unknown 1s; }`,
    REDUCED_MOTION,
    `.a { transition-property: ${[...NON_LAYOUT_PROPERTIES].join(", ")}; }`,
  ],
  invalid: [
    { code: `.a { transition: all 1s; }`, errors: [{ messageId: "all" }] },
    { code: `.a { transition: 1s; }`, errors: [{ messageId: "implicitAll" }] },
    {
      code: `.a { transition: var(--motion); }`,
      errors: [{ messageId: "unverifiable" }],
    },
    {
      code: `.a { transition-property: var(--motion-properties); }`,
      errors: [{ messageId: "unverifiable" }],
    },
    {
      code: `.a { transition-property: colour; }`,
      errors: [{ messageId: "unverifiable" }],
    },
    {
      code: `.a { transition-property: height; }`,
      errors: [layout("transition-property", "height")],
    },
    {
      code: `.a { -webkit-transition: margin 1s; }`,
      errors: [layout("-webkit-transition", "margin")],
    },
    {
      code: `@keyframes grow { to { width: 10rem; } }`,
      errors: [layout("width", "width")],
    },
    {
      code: `.a { animation: grow 1s; }`,
      errors: [layout("animation", "width")],
    },
    {
      code: `.a { animation-name: "grow"; }`,
      errors: [layout("animation-name", "width")],
    },
    {
      code: `.a { animation: var(--animate-grow); }`,
      errors: [layout("animation", "width")],
    },
    {
      code: `.a { transition-property: ${LAYOUT_NAMES.join(", ")}; }`,
      errors: LAYOUT_NAMES.map((name) => layout("transition-property", name)),
    },
  ],
};

it("flags motion that animates all, layout or unverifiable properties", () => {
  const rule = createCssAnimatedPropertiesRule(
    MOTION_VIEW,
  ) as unknown as Rule.RuleModule;
  const tester = new RuleTester({
    plugins: { css },
    language: "css/css",
    languageOptions: { tolerant: true },
  });
  expect(() =>
    tester.run("css-animated-properties", rule, CASES),
  ).not.toThrow();
});
