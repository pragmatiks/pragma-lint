/**
 * Unit tests for the `color-tokens` rule.
 *
 * @packageDocumentation
 */
import { RuleTester } from "eslint";
import tseslint from "typescript-eslint";
import { expect, it } from "vitest";

import { parseStylesheetDeclarations } from "../../../../../../src/eslint-config/next/frontend/css-declarations.js";
import type {
  ClassCandidate,
  DesignSystemView,
} from "../../../../../../src/eslint-config/next/frontend/design-system.js";
import { createColorTokensRule } from "../../../../../../src/eslint-config/next/frontend/rules/color-tokens.js";

/**
 * What Tailwind 4 gives for one class token: its compiled CSS and its parses.
 */
interface CompiledToken {
  readonly css: string;
  readonly candidates: readonly ClassCandidate[];
}

/**
 * Builds one Tailwind parse of a class token.
 *
 * @param utility - The utility root, or the property of an arbitrary property.
 * @param fields - The fields that differ from a plain unprefixed utility without a value.
 * @returns The parse.
 */
function candidate(
  utility: string,
  fields: Partial<ClassCandidate> = {},
): ClassCandidate {
  return {
    utility,
    arbitraryProperty: false,
    variants: [],
    important: false,
    valueKind: "none",
    value: undefined,
    modifierKind: "none",
    arbitraryInputs: [],
    ...fields,
  };
}

/**
 * Builds the parse of a utility with an arbitrary value.
 *
 * @param utility - The utility root.
 * @param value - The arbitrary value as Tailwind prints it.
 * @returns The parse.
 */
function arbitrary(utility: string, value: string): ClassCandidate {
  return candidate(utility, {
    valueKind: "arbitrary",
    value,
    arbitraryInputs: [value],
  });
}

/**
 * Builds the parse of an arbitrary property.
 *
 * @param property - The CSS property.
 * @param value - The arbitrary value as Tailwind prints it.
 * @returns The parse.
 */
function arbitraryProperty(property: string, value: string): ClassCandidate {
  return candidate(property, {
    arbitraryProperty: true,
    valueKind: "arbitrary",
    value,
    arbitraryInputs: [value],
  });
}

/**
 * Builds the parse of a utility with a theme value.
 *
 * @param utility - The utility root.
 * @param value - The theme value name.
 * @returns The parse.
 */
function named(utility: string, value: string): ClassCandidate {
  return candidate(utility, { valueKind: "named", value });
}

/**
 * The CSS and parses Tailwind 4 gives for each class token the cases use, with a theme that sets
 * `--color-black`, `--color-white` and `--color-brand`, an `@theme inline` `--color-danger` that
 * aliases `--color-red-500`, and a `tone-*` utility that sets `color: var(--color-blue-500)`.
 */
const TOKENS: Readonly<Record<string, CompiledToken>> = {
  "bg-[#fff]": {
    css: String.raw`.bg-\[\#fff\] { background-color: #fff; }`,
    candidates: [arbitrary("bg", "#fff")],
  },
  "text-[red]": {
    css: String.raw`.text-\[red\] { color: red; }`,
    candidates: [arbitrary("text", "red")],
  },
  "bg-[rgb(0_0_0/0.5)]": {
    css: String.raw`.bg-\[rgb\(0_0_0\/0\.5\)\] { background-color: rgb(0 0 0/0.5); }`,
    candidates: [arbitrary("bg", "rgb(0 0 0/0.5)")],
  },
  "bg-[rgb(var(--r)_var(--g)_var(--b)/0.5)]": {
    css: String.raw`.bg-\[rgb\(var\(--r\)_var\(--g\)_var\(--b\)\/0\.5\)\] { background-color: rgb(var(--r) var(--g) var(--b)/0.5); }`,
    candidates: [arbitrary("bg", "rgb(var(--r) var(--g) var(--b)/0.5)")],
  },
  "bg-[rgb(var(--r)_var(--g)_var(--b)/var(--alpha))]": {
    css: String.raw`.bg-\[rgb\(var\(--r\)_var\(--g\)_var\(--b\)\/var\(--alpha\)\)\] { background-color: rgb(var(--r) var(--g) var(--b)/var(--alpha)); }`,
    candidates: [
      arbitrary("bg", "rgb(var(--r) var(--g) var(--b)/var(--alpha))"),
    ],
  },
  "bg-[oklch(from_var(--brand)_l_c_h)]": {
    css: String.raw`.bg-\[oklch\(from_var\(--brand\)_l_c_h\)\] { background-color: oklch(from var(--brand) l c h); }`,
    candidates: [arbitrary("bg", "oklch(from var(--brand) l c h)")],
  },
  "bg-[oklch(from_var(--brand)_calc(l*0.8)_c_h)]": {
    css: String.raw`.bg-\[oklch\(from_var\(--brand\)_calc\(l\*0\.8\)_c_h\)\] { background-color: oklch(from var(--brand) calc(l * 0.8) c h); }`,
    candidates: [arbitrary("bg", "oklch(from var(--brand) calc(l * 0.8) c h)")],
  },
  "bg-[oklch(from_var(--brand)_l_c_h/0.5)]": {
    css: String.raw`.bg-\[oklch\(from_var\(--brand\)_l_c_h\/0\.5\)\] { background-color: oklch(from var(--brand) l c h/0.5); }`,
    candidates: [arbitrary("bg", "oklch(from var(--brand) l c h/0.5)")],
  },
  "bg-[color-mix(in_oklab,var(--brand),transparent)]": {
    css: String.raw`.bg-\[color-mix\(in_oklab\,var\(--brand\)\,transparent\)\] { background-color: color-mix(in oklab,var(--brand),transparent); }`,
    candidates: [
      arbitrary("bg", "color-mix(in oklab,var(--brand),transparent)"),
    ],
  },
  "bg-[color-mix(in_oklab,var(--brand)_40%,#000)]": {
    css: String.raw`.bg-\[color-mix\(in_oklab\,var\(--brand\)_40\%\,\#000\)\] { background-color: color-mix(in oklab,var(--brand) 40%,#000); }`,
    candidates: [arbitrary("bg", "color-mix(in oklab,var(--brand) 40%,#000)")],
  },
  "bg-[var(--surface,#fff)]": {
    css: String.raw`.bg-\[var\(--surface\,\#fff\)\] { background-color: var(--surface,#fff); }`,
    candidates: [arbitrary("bg", "var(--surface,#fff)")],
  },
  "content-['Red']": {
    css: String.raw`.content-\[\'Red\'\] { --tw-content: 'Red'; content: var(--tw-content); }`,
    candidates: [arbitrary("content", "'Red'")],
  },
  "animate-[red_1s]": {
    css: String.raw`.animate-\[red_1s\] { animation: red 1s; }`,
    candidates: [arbitrary("animate", "red 1s")],
  },
  "[grid-area:red]": {
    css: String.raw`.\[grid-area\:red\] { grid-area: red; }`,
    candidates: [arbitraryProperty("grid-area", "red")],
  },
  "[view-transition-name:blue]": {
    css: String.raw`.\[view-transition-name\:blue\] { view-transition-name: blue; }`,
    candidates: [arbitraryProperty("view-transition-name", "blue")],
  },
  "[grid-area:var(--area,red)]": {
    css: String.raw`.\[grid-area\:var\(--area\,red\)\] { grid-area: var(--area,red); }`,
    candidates: [arbitraryProperty("grid-area", "var(--area,red)")],
  },
  "[font-family:var(--font,red)]": {
    css: String.raw`.\[font-family\:var\(--font\,red\)\] { font-family: var(--font,red); }`,
    candidates: [arbitraryProperty("font-family", "var(--font,red)")],
  },
  "bg-brand/50": {
    css: String.raw`.bg-brand\/50 { background-color: color-mix(in oklab, var(--color-brand) 50%, transparent); }`,
    candidates: [
      candidate("bg", {
        valueKind: "named",
        value: "brand",
        modifierKind: "named",
      }),
    ],
  },
  "text-white": {
    css: ".text-white { color: var(--color-white); }",
    candidates: [named("text", "white")],
  },
  "border-black": {
    css: ".border-black { border-color: var(--color-black); }",
    candidates: [named("border", "black")],
  },
  "bg-transparent": {
    css: ".bg-transparent { background-color: transparent; }",
    candidates: [named("bg", "transparent")],
  },
  "text-current": {
    css: ".text-current { color: currentcolor; }",
    candidates: [named("text", "current")],
  },
  border: {
    css: ".border { border-style: var(--tw-border-style); border-width: 1px; }",
    candidates: [candidate("border")],
  },
  "shadow-md": {
    css: ".shadow-md { --tw-shadow: 0 4px 6px -1px var(--tw-shadow-color, rgb(0 0 0 / 0.1)), 0 2px 4px -2px var(--tw-shadow-color, rgb(0 0 0 / 0.1)); box-shadow: var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow); }",
    candidates: [named("shadow", "md")],
  },
  "ring-1": {
    css: ".ring-1 { --tw-ring-shadow: var(--tw-ring-inset,) 0 0 0 calc(1px + var(--tw-ring-offset-width)) var(--tw-ring-color, currentcolor); box-shadow: var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow); }",
    candidates: [named("ring", "1")],
  },
  "bg-amber-500": {
    css: ".bg-amber-500 { background-color: var(--color-amber-500); }",
    candidates: [named("bg", "amber-500")],
  },
  "hover:bg-amber-500": {
    css: String.raw`@media (hover: hover) { .hover\:bg-amber-500:hover { background-color: var(--color-amber-500); } }`,
    candidates: [
      candidate("bg", {
        variants: ["hover"],
        valueKind: "named",
        value: "amber-500",
      }),
    ],
  },
  "bg-danger": {
    css: ".bg-danger { background-color: var(--color-red-500); }",
    candidates: [named("bg", "danger")],
  },
  "tone-brand": {
    css: ".tone-brand { background-color: var(--color-brand); color: var(--color-blue-500); }",
    candidates: [named("tone", "brand")],
  },
  "tone-danger": {
    css: ".tone-danger { background-color: var(--color-red-500); color: var(--color-blue-500); }",
    candidates: [named("tone", "danger")],
  },
};

const DEFAULT_THEME: Readonly<Record<string, string>> = {
  "--color-amber-500": "oklch(76.9% 0.188 70.08)",
  "--color-red-500": "oklch(63.7% 0.237 25.331)",
  "--color-blue-500": "oklch(62.3% 0.214 259.815)",
};

const PROJECT_THEME: Readonly<Record<string, string>> = {
  "--color-black": "oklch(0.2 0 0)",
  "--color-white": "oklch(0.99 0 0)",
  "--color-brand": "oklch(0.6 0.1 20)",
  "--color-danger": "var(--color-red-500)",
};

const TAILWIND_VIEW: DesignSystemView = {
  declarationsOf: (token) => {
    const compiled = TOKENS[token];
    return compiled === undefined
      ? undefined
      : parseStylesheetDeclarations(compiled.css);
  },
  candidatesOf: (token) => TOKENS[token]?.candidates ?? [],
  keyframeProperties: () => {},
  isDefaultThemeVariable: (variableName) => variableName in DEFAULT_THEME,
  themeValue: (variableName) =>
    PROJECT_THEME[variableName] ?? DEFAULT_THEME[variableName],
};

/**
 * Builds the error a class token writing a color literal gives.
 *
 * @param source - The class token.
 * @returns The expected errors.
 */
function literal(source: string): RuleTester.TestCaseError[] {
  return [{ messageId: "literal", data: { source } }];
}

/**
 * Builds the error a reference to a default-palette color gives.
 *
 * @param source - The class token or inline style property.
 * @param variable - The default-palette variable.
 * @returns The expected error.
 */
function defaultPalette(
  source: string,
  variable: string,
): RuleTester.TestCaseError {
  return { messageId: "defaultPalette", data: { source, variable } };
}

/**
 * Builds a module that renders one `div` with the given classes.
 *
 * @param classes - The `className` value.
 * @returns The source.
 */
function classed(classes: string): string {
  return `const a = <div className="${classes}" />;`;
}

const CASES: Parameters<RuleTester["run"]>[2] = {
  valid: [
    classed("bg-[rgb(var(--r)_var(--g)_var(--b)/var(--alpha))]"),
    classed("bg-[oklch(from_var(--brand)_l_c_h)]"),
    classed("bg-[color-mix(in_oklab,var(--brand),transparent)]"),
    classed("content-['Red']"),
    classed("bg-brand/50 text-white border-black"),
    classed("bg-transparent text-current border"),
    classed("shadow-md ring-1"),
    classed("[grid-area:red]"),
    classed("animate-[red_1s]"),
    classed("[view-transition-name:blue]"),
    classed("[grid-area:var(--area,red)]"),
    classed("[font-family:var(--font,red)]"),
    classed("bg-danger"),
    `const a = <div style={{ color: "var(--color-brand)" }} />;`,
    `const a = <div style={{ color: tone }} />;`,
  ],
  invalid: [
    { code: classed("bg-[#fff]"), errors: literal("bg-[#fff]") },
    { code: classed("text-[red]"), errors: literal("text-[red]") },
    {
      code: classed("bg-[rgb(0_0_0/0.5)]"),
      errors: literal("bg-[rgb(0_0_0/0.5)]"),
    },
    {
      code: classed("bg-[rgb(var(--r)_var(--g)_var(--b)/0.5)]"),
      errors: literal("bg-[rgb(var(--r)_var(--g)_var(--b)/0.5)]"),
    },
    {
      code: classed("bg-[oklch(from_var(--brand)_calc(l*0.8)_c_h)]"),
      errors: literal("bg-[oklch(from_var(--brand)_calc(l*0.8)_c_h)]"),
    },
    {
      code: classed("bg-[oklch(from_var(--brand)_l_c_h/0.5)]"),
      errors: literal("bg-[oklch(from_var(--brand)_l_c_h/0.5)]"),
    },
    {
      code: classed("bg-[color-mix(in_oklab,var(--brand)_40%,#000)]"),
      errors: literal("bg-[color-mix(in_oklab,var(--brand)_40%,#000)]"),
    },
    {
      code: classed("bg-[var(--surface,#fff)]"),
      errors: literal("bg-[var(--surface,#fff)]"),
    },
    {
      code: classed("bg-amber-500"),
      errors: [defaultPalette("bg-amber-500", "--color-amber-500")],
    },
    {
      code: classed("bg-amber-500 hover:bg-amber-500"),
      errors: [
        defaultPalette("bg-amber-500", "--color-amber-500"),
        defaultPalette("hover:bg-amber-500", "--color-amber-500"),
      ],
    },
    {
      code: classed("tone-brand"),
      errors: [defaultPalette("tone-brand", "--color-blue-500")],
    },
    {
      code: classed("tone-danger"),
      errors: [defaultPalette("tone-danger", "--color-blue-500")],
    },
    {
      code: `const a = <div style={{ color: "var(--color-amber-500)" }} />;`,
      errors: [defaultPalette("color", "--color-amber-500")],
    },
    {
      code: `const a = <div style={{ color: "var(--text, var(--color-amber-500))" }} />;`,
      errors: [defaultPalette("color", "--color-amber-500")],
    },
  ],
};

it("flags class tokens and inline styles that write color literals or default-palette colors", () => {
  const rule = createColorTokensRule(TAILWIND_VIEW);
  const tester = new RuleTester({
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
  });
  expect(() => tester.run("color-tokens", rule, CASES)).not.toThrow();
});
