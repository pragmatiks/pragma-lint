/**
 * Unit tests for the `animated-properties` rule.
 *
 * @packageDocumentation
 */
import { RuleTester } from "eslint";
import tseslint from "typescript-eslint";
import { expect, it } from "vitest";

import { parseStylesheetDeclarations } from "../../../../../../src/eslint-config/next/frontend/css-declarations.js";
import type { DesignSystemView } from "../../../../../../src/eslint-config/next/frontend/design-system.js";
import { createAnimatedPropertiesRule } from "../../../../../../src/eslint-config/next/frontend/rules/animated-properties.js";

const TRANSITION_TIMING =
  "transition-timing-function: var(--tw-ease, var(--default-transition-timing-function)); transition-duration: var(--tw-duration, var(--default-transition-duration));";

/**
 * The CSS Tailwind 4 compiles for each class token the cases use.
 */
const COMPILED: Readonly<Record<string, string>> = {
  "transition-all": `.transition-all { transition-property: all; ${TRANSITION_TIMING} }`,
  transition: `.transition { transition-property: color, background-color, border-color, outline-color, text-decoration-color, fill, stroke, --tw-gradient-from, --tw-gradient-via, --tw-gradient-to, opacity, box-shadow, transform, translate, scale, rotate, filter, -webkit-backdrop-filter, backdrop-filter, display, content-visibility, overlay, pointer-events; ${TRANSITION_TIMING} }`,
  "transition-colors": `.transition-colors { transition-property: color, background-color, border-color, outline-color, text-decoration-color, fill, stroke, --tw-gradient-from, --tw-gradient-via, --tw-gradient-to; ${TRANSITION_TIMING} }`,
  "transition-opacity": `.transition-opacity { transition-property: opacity; ${TRANSITION_TIMING} }`,
  "transition-transform": `.transition-transform { transition-property: transform, translate, scale, rotate; ${TRANSITION_TIMING} }`,
  "transition-[height]": String.raw`.transition-\[height\] { transition-property: height; ${TRANSITION_TIMING} }`,
  "transition-[opacity,transform]": String.raw`.transition-\[opacity\,transform\] { transition-property: opacity,transform; ${TRANSITION_TIMING} }`,
  "transition-(--motion-properties)": String.raw`.transition-\(--motion-properties\) { transition-property: var(--motion-properties); ${TRANSITION_TIMING} }`,
  "animate-grow": ".animate-grow { animation: var(--animate-grow); }",
  "animate-spin": ".animate-spin { animation: var(--animate-spin); }",
  "animate-pulse": ".animate-pulse { animation: var(--animate-pulse); }",
  "[transition:width_1s]": String.raw`.\[transition\:width_1s\] { transition: width 1s; }`,
};

const THEME: Readonly<Record<string, string>> = {
  "--animate-grow": "grow 1s ease-out",
  "--animate-spin": "spin 1s linear infinite",
  "--animate-pulse": "pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite",
};

const KEYFRAMES: Readonly<Record<string, readonly string[]>> = {
  grow: ["width"],
  spin: ["transform"],
  pulse: ["opacity"],
};

const TAILWIND_VIEW: DesignSystemView = {
  declarationsOf: (token) => {
    const css = COMPILED[token];
    return css === undefined ? undefined : parseStylesheetDeclarations(css);
  },
  candidatesOf: () => [],
  keyframeProperties: (name) => KEYFRAMES[name],
  isDefaultThemeVariable: () => false,
  themeValue: (variableName) => THEME[variableName],
};

/**
 * Builds the error a source animating a layout property gives.
 *
 * @param source - The class token, style property or motion key the message names.
 * @param property - The layout property.
 * @returns The expected error.
 */
function layout(source: string, property: string): RuleTester.TestCaseError {
  return { messageId: "layout", data: { source, property } };
}

/**
 * Builds the error of another motion message.
 *
 * @param messageId - `all`, `implicitAll` or `unverifiable`.
 * @param source - The class token or style property the message names.
 * @returns The expected errors.
 */
function motion(
  messageId: "all" | "implicitAll" | "unverifiable",
  source: string,
): RuleTester.TestCaseError[] {
  return [{ messageId, data: { source, property: "" } }];
}

const MOTION_IMPORT = `import { motion } from "motion/react";`;

const CASES: Parameters<RuleTester["run"]>[2] = {
  valid: [
    `const a = <div className="transition" />;`,
    `const a = <div className="transition-colors transition-opacity transition-transform" />;`,
    `const a = <div className="transition-[opacity,transform]" />;`,
    `const a = <div className="animate-spin animate-pulse" />;`,
    `const a = <div style={{ transition: "opacity 0.2s" }} />;`,
    `const a = <div style={{ transition: "none" }} />;`,
    `const a = <div style={{ transition: "inherit" }} />;`,
    `const a = <div style={{ transition: "opacity var(--duration) ease" }} />;`,
    `const a = <div style={{ transition: "--progress 1s" }} />;`,
    `${MOTION_IMPORT} const a = <motion.div whileHover={{ opacity: 1, scale: 1.05 }} />;`,
  ],
  invalid: [
    {
      code: `const a = <div className="transition-all" />;`,
      errors: motion("all", "transition-all"),
    },
    {
      code: `const a = <div className="transition-[height]" />;`,
      errors: [layout("transition-[height]", "height")],
    },
    {
      code: `const a = <div className="transition-(--motion-properties)" />;`,
      errors: motion("unverifiable", "transition-(--motion-properties)"),
    },
    {
      code: `const a = <div className="animate-grow" />;`,
      errors: [layout("animate-grow", "width")],
    },
    {
      code: `const a = <div className="[transition:width_1s]" />;`,
      errors: [layout("[transition:width_1s]", "width")],
    },
    {
      code: "const a = <div className={`transition-[height] ${String(Date.now())}`} />;",
      errors: [layout("transition-[height]", "height")],
    },
    {
      code: `const a = <div style={{ transition: "all 0.2s" }} />;`,
      errors: motion("all", "transition"),
    },
    {
      code: `const a = <div style={{ WebkitTransition: "all 1s" }} />;`,
      errors: motion("all", "-webkit-transition"),
    },
    {
      code: `const a = <div style={{ transition: "1s" }} />;`,
      errors: motion("implicitAll", "transition"),
    },
    {
      code: `const a = <div style={{ transition: "var(--transition)" }} />;`,
      errors: motion("unverifiable", "transition"),
    },
    {
      code: `const a = <div style={{ transition: "width 1s" }} />;`,
      errors: [layout("transition", "width")],
    },
    {
      code: `const a = <div style={{ transition: "opacity 1s, height 1s" }} />;`,
      errors: [layout("transition", "height")],
    },
    {
      code: `const a = <div style={{ transitionProperty: "height" }} />;`,
      errors: [layout("transition-property", "height")],
    },
    {
      code: `const a = <div style={{ transition: open ? "width 1s" : "none" }} />;`,
      errors: [layout("transition", "width")],
    },
    {
      code: `${MOTION_IMPORT} const a = <motion.div animate={{ height: 0 }} whileHover={{ width: 10, opacity: 1 }} />;`,
      errors: [layout("height", "height"), layout("width", "width")],
    },
    {
      code: `${MOTION_IMPORT} const a = <motion.div variants={{ open: { height: "auto" }, closed: { height: 0 } }} />;`,
      errors: [layout("height", "height"), layout("height", "height")],
    },
    {
      code: `${MOTION_IMPORT} const a = <motion.div animate={open ? { height: "auto" } : { height: 0 }} />;`,
      errors: [layout("height", "height"), layout("height", "height")],
    },
  ],
};

it("flags class tokens, inline styles and motion keys that animate layout or unnamed properties", () => {
  const rule = createAnimatedPropertiesRule(TAILWIND_VIEW);
  const tester = new RuleTester({
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
  });
  expect(() => tester.run("animated-properties", rule, CASES)).not.toThrow();
});
