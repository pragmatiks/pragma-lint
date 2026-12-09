/**
 * Unit tests for the `focus-styling` rule.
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
import { createFocusStylingRule } from "../../../../../../src/eslint-config/next/frontend/rules/focus-styling.js";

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
 * Builds the parse of a `focus-visible:` utility with a theme value.
 *
 * @param utility - The utility root.
 * @param value - The theme value name.
 * @returns The parse.
 */
function focusVisible(utility: string, value: string): ClassCandidate {
  return candidate(utility, {
    variants: ["focus-visible"],
    valueKind: "named",
    value,
  });
}

/**
 * Builds the parse of an arbitrary property.
 *
 * @param property - The CSS property.
 * @param value - The arbitrary value as Tailwind prints it.
 * @param important - Whether the token carries `!`.
 * @returns The parse.
 */
function arbitraryProperty(
  property: string,
  value: string,
  important = false,
): ClassCandidate {
  return candidate(property, {
    arbitraryProperty: true,
    important,
    valueKind: "arbitrary",
    value,
    arbitraryInputs: [value],
  });
}

const RING_SHADOW =
  "box-shadow: var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow)";

/**
 * The CSS and parses Tailwind 4 gives for each class token the cases use, with a theme that sets
 * `--color-black` and `--color-brand` and an `@theme inline` `--color-focus`.
 */
const TOKENS: Readonly<Record<string, CompiledToken>> = {
  "focus-visible:outline-hidden": {
    css: String.raw`.focus-visible\:outline-hidden:focus-visible { --tw-outline-style: none; outline-style: none; @media (forced-colors: active) { outline: 2px solid transparent; outline-offset: 2px; } }`,
    candidates: [
      candidate("outline-hidden", { variants: ["focus-visible"] }),
      focusVisible("outline", "hidden"),
    ],
  },
  "focus-visible:ring-2": {
    css: String.raw`.focus-visible\:ring-2:focus-visible { --tw-ring-shadow: var(--tw-ring-inset,) 0 0 0 calc(2px + var(--tw-ring-offset-width)) var(--tw-ring-color, currentcolor); ${RING_SHADOW}; }`,
    candidates: [focusVisible("ring", "2")],
  },
  "focus-visible:ring-4": {
    css: String.raw`.focus-visible\:ring-4:focus-visible { --tw-ring-shadow: var(--tw-ring-inset,) 0 0 0 calc(4px + var(--tw-ring-offset-width)) var(--tw-ring-color, currentcolor); ${RING_SHADOW}; }`,
    candidates: [focusVisible("ring", "4")],
  },
  "focus-visible:ring": {
    css: String.raw`.focus-visible\:ring:focus-visible { --tw-ring-shadow: var(--tw-ring-inset,) 0 0 0 calc(1px + var(--tw-ring-offset-width)) var(--tw-ring-color, currentcolor); ${RING_SHADOW}; }`,
    candidates: [candidate("ring", { variants: ["focus-visible"] })],
  },
  "focus-visible:!ring-2": {
    css: String.raw`.focus-visible\:\!ring-2:focus-visible { --tw-ring-shadow: var(--tw-ring-inset,) 0 0 0 calc(2px + var(--tw-ring-offset-width)) var(--tw-ring-color, currentcolor) !important; ${RING_SHADOW} !important; }`,
    candidates: [
      candidate("ring", {
        variants: ["focus-visible"],
        important: true,
        valueKind: "named",
        value: "2",
      }),
    ],
  },
  "focus-visible:inset-ring-2": {
    css: String.raw`.focus-visible\:inset-ring-2:focus-visible { --tw-inset-ring-shadow: inset 0 0 0 2px var(--tw-inset-ring-color, currentcolor); ${RING_SHADOW}; }`,
    candidates: [
      focusVisible("inset-ring", "2"),
      focusVisible("inset", "ring-2"),
    ],
  },
  "focus-visible:ring-brand": {
    css: String.raw`.focus-visible\:ring-brand:focus-visible { --tw-ring-color: var(--color-brand); }`,
    candidates: [focusVisible("ring", "brand")],
  },
  "focus-visible:ring-focus": {
    css: String.raw`.focus-visible\:ring-focus:focus-visible { --tw-ring-color: oklch(0.5 0.2 200); }`,
    candidates: [focusVisible("ring", "focus")],
  },
  "focus-visible:ring-(--focus-ring)": {
    css: String.raw`.focus-visible\:ring-\(--focus-ring\):focus-visible { --tw-ring-color: var(--focus-ring); }`,
    candidates: [
      candidate("ring", {
        variants: ["focus-visible"],
        valueKind: "arbitrary",
        value: "var(--focus-ring)",
        arbitraryInputs: ["var(--focus-ring)"],
      }),
    ],
  },
  "focus-visible:ring-[var(--focus-ring)]": {
    css: String.raw`.focus-visible\:ring-\[var\(--focus-ring\)\]:focus-visible { --tw-ring-color: var(--focus-ring); }`,
    candidates: [
      candidate("ring", {
        variants: ["focus-visible"],
        valueKind: "arbitrary",
        value: "var(--focus-ring)",
        arbitraryInputs: ["var(--focus-ring)"],
      }),
    ],
  },
  "focus-visible:ring-amber-500": {
    css: String.raw`.focus-visible\:ring-amber-500:focus-visible { --tw-ring-color: var(--color-amber-500); }`,
    candidates: [focusVisible("ring", "amber-500")],
  },
  "focus-visible:ring-current/0": {
    css: String.raw`.focus-visible\:ring-current\/0:focus-visible { --tw-ring-color: color-mix(in oklab, currentcolor 0%, transparent); }`,
    candidates: [
      candidate("ring", {
        variants: ["focus-visible"],
        valueKind: "named",
        value: "current",
        modifierKind: "named",
      }),
    ],
  },
  "focus-visible:ring-brand/50": {
    css: String.raw`.focus-visible\:ring-brand\/50:focus-visible { --tw-ring-color: color-mix(in oklab, var(--color-brand) 50%, transparent); }`,
    candidates: [
      candidate("ring", {
        variants: ["focus-visible"],
        valueKind: "named",
        value: "brand",
        modifierKind: "named",
      }),
    ],
  },
  "focus-visible:ring-offset-0": {
    css: String.raw`.focus-visible\:ring-offset-0:focus-visible { --tw-ring-offset-width: 0px; --tw-ring-offset-shadow: var(--tw-ring-inset,) 0 0 0 var(--tw-ring-offset-width) var(--tw-ring-offset-color); }`,
    candidates: [
      focusVisible("ring-offset", "0"),
      focusVisible("ring", "offset-0"),
    ],
  },
  "focus-visible:ring-offset-2": {
    css: String.raw`.focus-visible\:ring-offset-2:focus-visible { --tw-ring-offset-width: 2px; --tw-ring-offset-shadow: var(--tw-ring-inset,) 0 0 0 var(--tw-ring-offset-width) var(--tw-ring-offset-color); }`,
    candidates: [
      focusVisible("ring-offset", "2"),
      focusVisible("ring", "offset-2"),
    ],
  },
  "focus-visible:ring-offset-[-2px]": {
    css: String.raw`.focus-visible\:ring-offset-\[-2px\]:focus-visible { --tw-ring-offset-width: -2px; --tw-ring-offset-shadow: var(--tw-ring-inset,) 0 0 0 var(--tw-ring-offset-width) var(--tw-ring-offset-color); }`,
    candidates: [
      candidate("ring-offset", {
        variants: ["focus-visible"],
        valueKind: "arbitrary",
        value: "-2px",
        arbitraryInputs: ["-2px"],
      }),
    ],
  },
  "focus-visible:ring-offset-black": {
    css: String.raw`.focus-visible\:ring-offset-black:focus-visible { --tw-ring-offset-color: var(--color-black); }`,
    candidates: [
      focusVisible("ring-offset", "black"),
      focusVisible("ring", "offset-black"),
    ],
  },
  "focus-visible:ring-offset-brand": {
    css: String.raw`.focus-visible\:ring-offset-brand:focus-visible { --tw-ring-offset-color: var(--color-brand); }`,
    candidates: [
      focusVisible("ring-offset", "brand"),
      focusVisible("ring", "offset-brand"),
    ],
  },
  "hover:focus-visible:outline-hidden": {
    css: String.raw`@media (hover: hover) { .hover\:focus-visible\:outline-hidden:hover:focus-visible { --tw-outline-style: none; outline-style: none; @media (forced-colors: active) { outline: 2px solid transparent; outline-offset: 2px; } } }`,
    candidates: [
      candidate("outline-hidden", { variants: ["focus-visible", "hover"] }),
      candidate("outline", {
        variants: ["focus-visible", "hover"],
        valueKind: "named",
        value: "hidden",
      }),
    ],
  },
  "focus:outline-hidden": {
    css: String.raw`.focus\:outline-hidden:focus { --tw-outline-style: none; outline-style: none; @media (forced-colors: active) { outline: 2px solid transparent; outline-offset: 2px; } }`,
    candidates: [
      candidate("outline-hidden", { variants: ["focus"] }),
      candidate("outline", {
        variants: ["focus"],
        valueKind: "named",
        value: "hidden",
      }),
    ],
  },
  "focus:ring-2": {
    css: String.raw`.focus\:ring-2:focus { --tw-ring-shadow: var(--tw-ring-inset,) 0 0 0 calc(2px + var(--tw-ring-offset-width)) var(--tw-ring-color, currentcolor); ${RING_SHADOW}; }`,
    candidates: [
      candidate("ring", {
        variants: ["focus"],
        valueKind: "named",
        value: "2",
      }),
    ],
  },
  "focus-within:underline": {
    css: String.raw`.focus-within\:underline:focus-within { text-decoration-line: underline; }`,
    candidates: [candidate("underline", { variants: ["focus-within"] })],
  },
  "[&:focus-visible]:underline": {
    css: String.raw`.\[\&\:focus-visible\]\:underline:focus-visible { text-decoration-line: underline; }`,
    candidates: [candidate("underline", { variants: ["[&:focus-visible]"] })],
  },
  outline: {
    css: ".outline { outline-style: var(--tw-outline-style); outline-width: 1px; }",
    candidates: [candidate("outline")],
  },
  "outline-none": {
    css: ".outline-none { --tw-outline-style: none; outline-style: none; }",
    candidates: [
      candidate("outline-none"),
      candidate("outline", { valueKind: "named", value: "none" }),
    ],
  },
  "outline-2": {
    css: ".outline-2 { outline-style: var(--tw-outline-style); outline-width: 2px; }",
    candidates: [candidate("outline", { valueKind: "named", value: "2" })],
  },
  "outline-brand": {
    css: ".outline-brand { outline-color: var(--color-brand); }",
    candidates: [candidate("outline", { valueKind: "named", value: "brand" })],
  },
  "forced-color-adjust-none": {
    css: ".forced-color-adjust-none { forced-color-adjust: none; }",
    candidates: [candidate("forced-color-adjust-none")],
  },
  "ring-1": {
    css: `.ring-1 { --tw-ring-shadow: var(--tw-ring-inset,) 0 0 0 calc(1px + var(--tw-ring-offset-width)) var(--tw-ring-color, currentcolor); ${RING_SHADOW}; }`,
    candidates: [candidate("ring", { valueKind: "named", value: "1" })],
  },
  "ring-2": {
    css: `.ring-2 { --tw-ring-shadow: var(--tw-ring-inset,) 0 0 0 calc(2px + var(--tw-ring-offset-width)) var(--tw-ring-color, currentcolor); ${RING_SHADOW}; }`,
    candidates: [candidate("ring", { valueKind: "named", value: "2" })],
  },
  "[box-shadow:none]": {
    css: String.raw`.\[box-shadow\:none\] { box-shadow: none; }`,
    candidates: [arbitraryProperty("box-shadow", "none")],
  },
  "[box-shadow:none]!": {
    css: String.raw`.\[box-shadow\:none\]\! { box-shadow: none !important; }`,
    candidates: [arbitraryProperty("box-shadow", "none", true)],
  },
  "[--tw-shadow:none]": {
    css: String.raw`.\[--tw-shadow\:none\] { --tw-shadow: none; }`,
    candidates: [arbitraryProperty("--tw-shadow", "none")],
  },
  "[all:unset]": {
    css: String.raw`.\[all\:unset\] { all: unset; }`,
    candidates: [arbitraryProperty("all", "unset")],
  },
  "shadow-[none]": {
    css: String.raw`.shadow-\[none\] { --tw-shadow: none; ${RING_SHADOW}; }`,
    candidates: [
      candidate("shadow", {
        valueKind: "arbitrary",
        value: "none",
        arbitraryInputs: ["none"],
      }),
    ],
  },
  "!shadow-sm": {
    css: String.raw`.\!shadow-sm { --tw-shadow: 0 1px 3px 0 var(--tw-shadow-color, rgb(0 0 0 / 0.1)), 0 1px 2px -1px var(--tw-shadow-color, rgb(0 0 0 / 0.1)) !important; ${RING_SHADOW} !important; }`,
    candidates: [
      candidate("shadow", { important: true, valueKind: "named", value: "sm" }),
    ],
  },
  "shadow-none": {
    css: `.shadow-none { --tw-shadow: 0 0 #0000; ${RING_SHADOW}; }`,
    candidates: [candidate("shadow", { valueKind: "named", value: "none" })],
  },
  "shadow-md": {
    css: `.shadow-md { --tw-shadow: 0 4px 6px -1px var(--tw-shadow-color, rgb(0 0 0 / 0.1)), 0 2px 4px -2px var(--tw-shadow-color, rgb(0 0 0 / 0.1)); ${RING_SHADOW}; }`,
    candidates: [candidate("shadow", { valueKind: "named", value: "md" })],
  },
  "shadow-brand": {
    css: ".shadow-brand { --tw-shadow-color: color-mix(in oklab, var(--color-brand) var(--tw-shadow-alpha), transparent); }",
    candidates: [candidate("shadow", { valueKind: "named", value: "brand" })],
  },
  "rounded-md": {
    css: ".rounded-md { border-radius: var(--radius-md); }",
    candidates: [candidate("rounded", { valueKind: "named", value: "md" })],
  },
  "bg-brand": {
    css: ".bg-brand { background-color: var(--color-brand); }",
    candidates: [candidate("bg", { valueKind: "named", value: "brand" })],
  },
  "px-2": {
    css: ".px-2 { padding-inline: calc(var(--spacing) * 2); }",
    candidates: [candidate("px", { valueKind: "named", value: "2" })],
  },
  "text-white": {
    css: ".text-white { color: var(--color-white); }",
    candidates: [candidate("text", { valueKind: "named", value: "white" })],
  },
};

const DEFAULT_THEME: Readonly<Record<string, string>> = {
  "--color-amber-500": "oklch(76.9% 0.188 70.08)",
};

const PROJECT_THEME: Readonly<Record<string, string>> = {
  "--color-black": "oklch(0.2 0 0)",
  "--color-white": "oklch(0.99 0 0)",
  "--color-brand": "oklch(0.6 0.1 20)",
  "--color-focus": "oklch(0.5 0.2 200)",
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

const P1 = "focus-visible:outline-hidden focus-visible:ring-2";
const RING_WIDTH = "focus-visible:ring or focus-visible:ring-<n>";
const NO_P1 = `missing or repeated: focus-visible:outline-hidden, ${RING_WIDTH}`;
const MOTION_IMPORT = `import { motion } from "motion/react";`;

/**
 * Builds the error a class group with focus styling outside P1 gives.
 *
 * @param problems - The tokens outside P1 and the P1 parts missing or repeated, as the message
 *   lists them.
 * @returns The expected errors.
 */
function classGroup(problems: string): RuleTester.TestCaseError[] {
  return [{ messageId: "classGroup", data: { problems } }];
}

/**
 * Builds the error an inline style, a `whileFocus` key or a `.style` write that changes the focus
 * indicator gives.
 *
 * @param messageId - `inlineStyle`, `whileFocus` or `assignment`.
 * @param property - The kebab-case CSS property.
 * @returns The expected errors.
 */
function styled(
  messageId: "inlineStyle" | "whileFocus" | "assignment",
  property: string,
): RuleTester.TestCaseError[] {
  return [{ messageId, data: { property } }];
}

/**
 * Builds the error a handler that styles the focus indicator gives.
 *
 * @param attribute - The handler attribute.
 * @returns The expected errors.
 */
function handler(attribute: string): RuleTester.TestCaseError[] {
  return [{ messageId: "handler", data: { attribute } }];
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

/**
 * Builds a module that renders one `div` with the given inline style properties.
 *
 * @param style - The properties of the `style` object.
 * @returns The source.
 */
function inline(style: string): string {
  return `const a = <div style={{ ${style} }} />;`;
}

/**
 * Builds a module that renders one P1 `button` with the given extra attribute.
 *
 * @param attribute - The extra JSX attribute.
 * @returns The source.
 */
function p1Button(attribute: string): string {
  return `const a = <button type="button" className="${P1}" ${attribute}>Save</button>;`;
}

/**
 * Builds a module that renders one `motion.button` with the given attributes.
 *
 * @param attributes - The JSX attributes.
 * @returns The source.
 */
function motionButton(attributes: string): string {
  return `${MOTION_IMPORT} const a = <motion.button type="button" ${attributes}>Save</motion.button>;`;
}

const PAINT = `function paint(event: { currentTarget: HTMLElement }) { event.currentTarget.style.boxShadow = "none"; }`;

const CASES: Parameters<RuleTester["run"]>[2] = {
  valid: [
    classed(P1),
    classed(
      `${P1} focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-black`,
    ),
    classed(`${P1} focus-visible:ring-(--focus-ring)`),
    classed(
      "focus-visible:outline-hidden focus-visible:ring focus-visible:ring-[var(--focus-ring)]",
    ),
    classed(`${P1} focus-visible:ring-focus`),
    classed(`${P1} focus-visible:ring-offset-0`),
    classed(
      `${P1} focus-visible:ring-offset-0 focus-visible:ring-offset-brand`,
    ),
    classed("!shadow-sm"),
    classed("shadow-none"),
    classed("shadow-md shadow-brand"),
    classed("rounded-md bg-brand px-2 text-white"),
    inline(`boxShadow: "0 0 0 1px var(--edge)"`),
    `const a = <div onMouseEnter={(event) => { event.currentTarget.style.boxShadow = "none"; }} />;`,
    motionButton(
      `variants={{ hovered: { boxShadow: "0 0 0 2px var(--focus-ring)" } }} whileHover="hovered"`,
    ),
    motionButton(`whileHover={{ boxShadow: "0 0 0 2px var(--focus-ring)" }}`),
    `const a = <Button variant="outline" />;`,
  ],
  invalid: [
    {
      code: classed(
        `${P1} focus-visible:ring-brand focus-visible:ring-offset-2`,
      ),
      errors: classGroup(
        "missing or repeated: a ring offset color only alongside focus-visible:ring-offset-<n> (required when above 0)",
      ),
    },
    {
      code: classed("ring-2 focus-visible:outline-hidden"),
      errors: classGroup(`not P1: ring-2; missing or repeated: ${RING_WIDTH}`),
    },
    {
      code: classed("focus-visible:outline-hidden"),
      errors: classGroup(`missing or repeated: ${RING_WIDTH}`),
    },
    {
      code: classed("outline-none"),
      errors: classGroup(`not P1: outline-none; ${NO_P1}`),
    },
    {
      code: classed("focus:outline-hidden focus:ring-2"),
      errors: classGroup(`not P1: focus:outline-hidden focus:ring-2; ${NO_P1}`),
    },
    {
      code: classed("focus-within:underline"),
      errors: classGroup(`not P1: focus-within:underline; ${NO_P1}`),
    },
    {
      code: classed("forced-color-adjust-none"),
      errors: classGroup(`not P1: forced-color-adjust-none; ${NO_P1}`),
    },
    {
      code: classed(`${P1} focus-visible:ring-amber-500`),
      errors: classGroup("not P1: focus-visible:ring-amber-500"),
    },
    {
      code: classed(`${P1} focus-visible:ring-current/0`),
      errors: classGroup("not P1: focus-visible:ring-current/0"),
    },
    {
      code: classed(`${P1} focus-visible:ring-brand/50`),
      errors: classGroup("not P1: focus-visible:ring-brand/50"),
    },
    {
      code: classed(`${P1} focus-visible:ring-offset-[-2px]`),
      errors: classGroup("not P1: focus-visible:ring-offset-[-2px]"),
    },
    {
      code: classed("focus-visible:outline-hidden focus-visible:inset-ring-2"),
      errors: classGroup(
        `not P1: focus-visible:inset-ring-2; missing or repeated: ${RING_WIDTH}`,
      ),
    },
    {
      code: classed(`${P1} focus-visible:ring-4`),
      errors: classGroup(`missing or repeated: ${RING_WIDTH}`),
    },
    {
      code: classed("focus-visible:outline-hidden focus-visible:!ring-2"),
      errors: classGroup(
        `not P1: focus-visible:!ring-2; missing or repeated: ${RING_WIDTH}`,
      ),
    },
    {
      code: classed("hover:focus-visible:outline-hidden focus-visible:ring-2"),
      errors: classGroup(
        "not P1: hover:focus-visible:outline-hidden; missing or repeated: focus-visible:outline-hidden",
      ),
    },
    {
      code: classed("ring-1"),
      errors: classGroup(`not P1: ring-1; ${NO_P1}`),
    },
    {
      code: classed("[box-shadow:none]"),
      errors: classGroup(`not P1: [box-shadow:none]; ${NO_P1}`),
    },
    {
      code: classed("[box-shadow:none]!"),
      errors: classGroup(`not P1: [box-shadow:none]!; ${NO_P1}`),
    },
    {
      code: classed("shadow-[none]"),
      errors: classGroup(`not P1: shadow-[none]; ${NO_P1}`),
    },
    {
      code: classed("[--tw-shadow:none]"),
      errors: classGroup(`not P1: [--tw-shadow:none]; ${NO_P1}`),
    },
    {
      code: classed("[all:unset]"),
      errors: classGroup(`not P1: [all:unset]; ${NO_P1}`),
    },
    {
      code: classed("[&:focus-visible]:underline"),
      errors: classGroup(`not P1: [&:focus-visible]:underline; ${NO_P1}`),
    },
    {
      code: classed("outline-2 outline-brand"),
      errors: classGroup(`not P1: outline-2 outline-brand; ${NO_P1}`),
    },
    {
      code: `const cn = (...values: unknown[]) => String(values); const a = <div className={cn({ "outline-none": active })} />;`,
      errors: classGroup(`not P1: outline-none; ${NO_P1}`),
    },
    {
      code: inline(`outline: "none"`),
      errors: styled("inlineStyle", "outline"),
    },
    {
      code: inline(`"--tw-ring-shadow": "none"`),
      errors: styled("inlineStyle", "--tw-ring-shadow"),
    },
    {
      code: inline(`forcedColorAdjust: "none"`),
      errors: styled("inlineStyle", "forced-color-adjust"),
    },
    {
      code: inline(`"--tw-shadow": "none"`),
      errors: styled("inlineStyle", "--tw-shadow"),
    },
    {
      code: inline("outline: String(Date.now())"),
      errors: styled("inlineStyle", "outline"),
    },
    {
      code: inline(`outline: open ? "none" : "0"`),
      errors: styled("inlineStyle", "outline"),
    },
    {
      code: `const a = <div style={{ outline: "none" } as const} />;`,
      errors: styled("inlineStyle", "outline"),
    },
    {
      code: `const a = <div style={open ? { outline: "none" } : undefined} />;`,
      errors: styled("inlineStyle", "outline"),
    },
    {
      code: p1Button(`style={{ boxShadow: "none" }}`),
      errors: styled("inlineStyle", "box-shadow"),
    },
    {
      code: p1Button(`style={{ WebkitBoxShadow: "none" }}`),
      errors: styled("inlineStyle", "-webkit-box-shadow"),
    },
    {
      code: `const a = <input aria-label="Name" onFocus={(event) => { event.currentTarget.style.borderColor = "var(--edge)"; }} />;`,
      errors: handler("onFocus"),
    },
    {
      code: `function handleFocus(event: { currentTarget: HTMLElement }) { event.currentTarget.style.outline = "none"; } const a = <button type="button" onFocus={handleFocus}>Save</button>;`,
      errors: handler("onFocus"),
    },
    {
      code: `const toggle = (event: { currentTarget: HTMLElement }) => { event.currentTarget.style.opacity = "1"; }; const a = <button type="button" onFocus={toggle} onBlur={toggle}>Save</button>;`,
      errors: handler("onFocus"),
    },
    {
      code: `const a = <div onFocusCapture={(event) => { event.currentTarget.style.opacity = "1"; }} />;`,
      errors: handler("onFocusCapture"),
    },
    {
      code: `import { useCallback } from "react"; const handleEnter = useCallback((event: { currentTarget: HTMLElement }) => { event.currentTarget.style.boxShadow = "none"; }, []); ${p1Button("onMouseEnter={handleEnter}")}`,
      errors: handler("onMouseEnter"),
    },
    {
      code: p1Button(
        `onMouseEnter={(event) => { event.currentTarget.style.boxShadow = "none"; }}`,
      ),
      errors: handler("onMouseEnter"),
    },
    {
      code: `import { useCallback } from "react"; ${PAINT} const handleEnter = useCallback(paint, []); ${p1Button("onMouseEnter={handleEnter}")}`,
      errors: handler("onMouseEnter"),
    },
    {
      code: `${PAINT} ${p1Button("onMouseEnter={(event) => paint(event)}")}`,
      errors: handler("onMouseEnter"),
    },
    {
      code: `function track(value: string) { return value.length; } ${p1Button('onMouseEnter={(event) => track(event.currentTarget.style.boxShadow = "none")}')}`,
      errors: handler("onMouseEnter"),
    },
    {
      code: `function noop(value: string) {} ${p1Button('onMouseEnter={(event) => noop(event.currentTarget.style.boxShadow = "none")}')}`,
      errors: handler("onMouseEnter"),
    },
    {
      code: `export function hide(element: HTMLElement) { element.style.outline = "none"; }`,
      errors: styled("assignment", "outline"),
    },
    {
      code: `export function reset(element: HTMLElement) { element.style.forcedColorAdjust = "none"; }`,
      errors: styled("assignment", "forced-color-adjust"),
    },
    {
      code: `const a = <button type="button" onClick={(event) => { event.currentTarget.style.outlineColor = "red"; }}>Save</button>;`,
      errors: styled("assignment", "outline-color"),
    },
    {
      code: motionButton(`whileFocus={{ outline: "none" }}`),
      errors: styled("whileFocus", "outline"),
    },
    {
      code: motionButton(
        `whileFocus={{ boxShadow: "0 0 0 2px var(--focus-ring)" }}`,
      ),
      errors: styled("whileFocus", "box-shadow"),
    },
    {
      code: motionButton("whileFocus={{ scale: 1.05 }}"),
      errors: styled("whileFocus", "scale"),
    },
    {
      code: motionButton(
        "whileFocus={{ scale: 1.05, transition: { duration: 0.2 } }}",
      ),
      errors: styled("whileFocus", "scale"),
    },
    {
      code: motionButton(`whileFocus={{ "--tw-shadow": "none" }}`),
      errors: styled("whileFocus", "--tw-shadow"),
    },
    {
      code: motionButton(
        `variants={{ focused: { boxShadow: "0 0 0 2px var(--focus-ring)" } }} whileFocus="focused"`,
      ),
      errors: styled("whileFocus", "box-shadow"),
    },
    {
      code: motionButton(
        `variants={{ rest: { scale: 1 }, focused: { scale: 1.05 } }} whileFocus={["focused"]}`,
      ),
      errors: styled("whileFocus", "scale"),
    },
    {
      code: motionButton(
        `variants={{ focused: { boxShadow: "0 0 0 2px red" } }} whileFocus={on ? "focused" : undefined}`,
      ),
      errors: styled("whileFocus", "box-shadow"),
    },
    {
      code: motionButton(
        `variants={{ focused: { boxShadow: "0 0 0 2px red" } }} whileFocus={"focused" as const}`,
      ),
      errors: styled("whileFocus", "box-shadow"),
    },
    {
      code: motionButton(
        `variants={{ focused: { boxShadow: "0 0 0 2px red" } }} whileFocus={["focused"] as const}`,
      ),
      errors: styled("whileFocus", "box-shadow"),
    },
  ],
};

it("allows only the P1 focus pattern in class groups, inline styles, motion props and handlers", () => {
  const rule = createFocusStylingRule(TAILWIND_VIEW);
  const tester = new RuleTester({
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
  });
  expect(() => tester.run("focus-styling", rule, CASES)).not.toThrow();
});
