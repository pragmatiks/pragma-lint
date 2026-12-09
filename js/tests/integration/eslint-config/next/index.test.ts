/**
 * Integration tests for `pragmatiksNextConfig` over a throwaway Next project: how it composes with
 * the Next presets, that every rule it adds is wired, and how it refuses presets it cannot compose.
 *
 * The entry under test is imported dynamically, after the test that proves importing it does not
 * load `@tailwindcss/node`.
 *
 * @packageDocumentation
 */
import {
  mkdirSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { createRequire, registerHooks } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

import { ESLint, type Linter } from "eslint";
import tseslint from "typescript-eslint";
import { afterAll, beforeAll, expect, it } from "vitest";

import { PRAGMATIKS_LINT_FILES } from "../../../../src/eslint-config/index.js";
import type * as NextEntry from "../../../../src/eslint-config/next/index.js";

/**
 * A fixture file, its source, a rule, and how many messages the rule reports on it.
 */
type LintCase = readonly [
  file: string,
  code: string,
  rule: string,
  count: number,
];

/**
 * A way to break the presets' one `jsx-a11y` object, and the error it gives.
 */
type PresetCase = readonly [
  name: string,
  replace: (config: Linter.Config) => Linter.Config[],
  error: RegExp,
];

const NEXT_ENTRY = "../../../../src/eslint-config/next/index.js";
const NEXT_BABEL_PARSER = "next/dist/compiled/babel/eslint-parser";
const ACCESSIBILITY_PLUGIN = "jsx-a11y";
const ANY_PRAGMATIKS_RULE = "any pragmatiks rule";
const P1 = "focus-visible:outline-hidden focus-visible:ring-2";

const STYLESHEET = `@import "tailwindcss";

@theme {
  --color-black: oklch(0.2 0 0);
  --color-white: oklch(0.99 0 0);
  --color-brand: oklch(0.6 0.1 20);
  --animate-grow: grow 1s ease-out;
  --z-index-top: 99;

  @keyframes grow {
    to {
      width: 10rem;
    }
  }
}

@theme inline {
  --color-focus: oklch(0.5 0.2 200);
  --color-danger: var(--color-red-500);
}

@utility tone-* {
  background-color: --value(--color-*);
  color: var(--color-blue-500);
}
`;

const REDUCED_MOTION = `@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    animation-duration: 0.01ms !important;
    transition-duration: 0.01ms !important;
  }
}
`;

/**
 * Builds a module whose `Fixture` component returns the given JSX.
 *
 * @param jsx - The JSX the component returns.
 * @param before - Source placed above the component, such as imports or helpers.
 * @returns The fixture source.
 */
function buildComponent(jsx: string, before = ""): string {
  return `${before}
export function Fixture() {
  return ${jsx};
}
`;
}

/**
 * Builds a component that renders one `div` with the given inline style properties.
 *
 * @param style - The inline style object's properties, such as `height: "100vh"`.
 * @returns The fixture source.
 */
function buildStyledElement(style: string): string {
  return buildComponent(`<div style={{ ${style} }} />`);
}

/**
 * Builds a component that renders one button with the given classes.
 *
 * @param classes - The `className` value.
 * @returns The fixture source.
 */
function buildButton(classes: string): string {
  return buildComponent(
    `<button type="button" className="${classes}">Save</button>`,
  );
}

const JSX_CASES: readonly (readonly [
  code: string,
  rule: string,
  count: number,
])[] = [
  [buildStyledElement(`outline: "none"`), "pragmatiks/focus-styling", 1],
  [
    buildStyledElement(`transition: "all 0.2s"`),
    "pragmatiks/animated-properties",
    1,
  ],
  [buildStyledElement(`height: "100vh"`), "pragmatiks/viewport-units", 1],
  [buildStyledElement(`zIndex: "var(--z-index-top)"`), "pragmatiks/z-index", 1],
  [
    buildStyledElement(`color: "var(--color-amber-500)"`),
    "pragmatiks/color-tokens",
    1,
  ],
  [
    buildStyledElement(`color: "var(--color-brand)"`),
    "pragmatiks/color-tokens",
    0,
  ],
  [buildComponent(`<input />`), "pragmatiks/form-control-has-label", 1],
  [
    buildComponent(`<style>{"a { color: red }"}</style>`),
    "pragmatiks/no-embedded-style",
    1,
  ],
  [
    buildComponent(`<p>{/* note */}Saved</p>`),
    "pragmatiks-comments/no-comments",
    1,
  ],
  [buildButton(P1), "pragmatiks/focus-styling", 0],
  [
    buildButton(`${P1} focus-visible:ring-focus`),
    "pragmatiks/focus-styling",
    0,
  ],
  [buildButton("focus-visible:outline-hidden"), "pragmatiks/focus-styling", 1],
  [
    buildButton(`${P1} focus-visible:ring-amber-500`),
    "pragmatiks/focus-styling",
    1,
  ],
  [buildButton("transition-all"), "pragmatiks/animated-properties", 1],
  [buildButton("animate-grow"), "pragmatiks/animated-properties", 1],
  [
    buildButton("animate-spin animate-pulse"),
    "pragmatiks/animated-properties",
    0,
  ],
  [buildButton("h-screen"), "pragmatiks/viewport-units", 1],
  [buildButton("h-dvh min-h-svh"), "pragmatiks/viewport-units", 0],
  [buildButton("z-60"), "pragmatiks/z-index", 1],
  [buildButton("z-top"), "pragmatiks/z-index", 1],
  [buildButton("z-50"), "pragmatiks/z-index", 0],
  [buildButton("bg-amber-500"), "pragmatiks/color-tokens", 1],
  [
    buildButton("bg-brand/50 text-white border-black"),
    "pragmatiks/color-tokens",
    0,
  ],
  [buildButton("bg-danger"), "pragmatiks/color-tokens", 0],
  [buildButton("tone-brand"), "pragmatiks/color-tokens", 1],
  [
    buildComponent(
      `<><label htmlFor="shade">Shade</label><select id="shade" /></>`,
    ),
    "jsx-a11y/control-has-associated-label",
    0,
  ],
  [
    buildComponent(`<button type="button" />`),
    "jsx-a11y/control-has-associated-label",
    1,
  ],
  [buildComponent(`<p>Loading...</p>`), "no-restricted-syntax", 1],
  [`export const label = "Saving...";\n`, "no-restricted-syntax", 1],
  [
    "export const label = `Saving ${String(1)} files...`;\n",
    "no-restricted-syntax",
    1,
  ],
  [
    buildComponent(`<a href="https://example.com/compare/a...b">Diff</a>`),
    "no-restricted-syntax",
    0,
  ],
  [buildComponent(`<p>Loading…</p>`), "no-restricted-syntax", 0],
  [
    buildComponent(
      `<input aria-label="Code" onPaste={(event) => event.preventDefault()} />`,
    ),
    "no-restricted-syntax",
    1,
  ],
  [
    `export const viewport = { userScalable: false, maximumScale: 1 };\n`,
    "no-restricted-syntax",
    2,
  ],
  [
    `export const viewport = { "userScalable": false, "maximumScale": 1 };\n`,
    "no-restricted-syntax",
    2,
  ],
  [
    buildComponent(
      `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter" />`,
    ),
    "no-restricted-syntax",
    1,
  ],
  [
    buildComponent(`<p>Lorem ipsum dolor sit amet</p>`),
    "no-restricted-syntax",
    1,
  ],
  [
    `import { forwardRef } from "react";\nexport const wrap = forwardRef;\n`,
    "no-restricted-imports",
    1,
  ],
  [
    `import { Check } from "lucide-react";\nexport const icon = Check;\n`,
    "no-restricted-imports",
    1,
  ],
  [
    `import { Check } from "@phosphor-icons/react";\nexport const icon = Check;\n`,
    "no-restricted-imports",
    0,
  ],
  [
    `import { FaBeer } from "react-icons/fa";\nexport const icon = FaBeer;\n`,
    "no-restricted-imports",
    1,
  ],
  [
    `import React from "react";\nexport const wrap = React.forwardRef;\n`,
    "no-restricted-properties",
    1,
  ],
  [`export function warn() {\n  alert("Saved");\n}\n`, "no-alert", 1],
  [buildComponent(`<img src="/logo.png" />`), "jsx-a11y/alt-text", 1],
  [
    buildComponent(`<input aria-label="Search" autoFocus />`),
    "jsx-a11y/no-autofocus",
    1,
  ],
  [
    buildComponent(
      `<Search autoFocus />`,
      `function Search(props: { autoFocus: boolean }) {\n  return props.autoFocus;\n}`,
    ),
    "jsx-a11y/no-autofocus",
    0,
  ],
  [
    `export function Fixture({ count }: { count: number }) {\n  return <div>{count && <span>items</span>}</div>;\n}\n`,
    "react-x/no-leaked-conditional-rendering",
    1,
  ],
  [
    `export function clear(onChange: (value: unknown) => void) {\n  onChange(undefined);\n}\n`,
    "unicorn/no-useless-undefined",
    0,
  ],
  [
    `export function reset(): undefined {\n  return undefined;\n}\n`,
    "unicorn/no-useless-undefined",
    1,
  ],
];

const CSS_CASES: readonly (readonly [
  code: string,
  rule: string,
  count: number,
])[] = [
  [
    `.button:focus-visible { outline: 2px solid var(--focus-ring); outline-offset: 2px; }`,
    "pragmatiks/css-focus-styling",
    0,
  ],
  [
    `.a:focus-visible { outline: 2px solid #fff; }`,
    "pragmatiks/css-focus-styling",
    1,
  ],
  [`.a { transition: all 1s; }`, "pragmatiks/css-animated-properties", 1],
  [`.a { animation: grow 1s; }`, "pragmatiks/css-animated-properties", 1],
  [`.a { height: 100vh; }`, "pragmatiks/css-viewport-units", 1],
  [`.a { z-index: var(--z-index-top); }`, "pragmatiks/css-z-index", 1],
  [`.a { color: var(--color-amber-500); }`, "pragmatiks/css-color-tokens", 1],
  [`.a { color: var(--color-brand); }`, "pragmatiks/css-color-tokens", 0],
  [`.a { @apply bg-brand; }`, "pragmatiks/css-no-apply", 1],
  [
    `@utility glass {\n  outline: none;\n  &:hover { opacity: 0.5; }\n}\n`,
    "pragmatiks/css-parsed-fully",
    1,
  ],
  [
    `/* explains */\n.a { color: var(--color-brand); }`,
    "pragmatiks-comments/css-no-comments",
    1,
  ],
  [REDUCED_MOTION, ANY_PRAGMATIKS_RULE, 0],
];

const IMAGE = `export const Logo = () => <img src="/logo.png" />;\n`;

const LINT_CASES: readonly LintCase[] = [
  ...JSX_CASES.map(
    ([code, rule, count], index): LintCase => [
      `app/fixture-${String(index)}.tsx`,
      code,
      rule,
      count,
    ],
  ),
  ...CSS_CASES.map(
    ([code, rule, count], index): LintCase => [
      `app/fixture-${String(index)}.css`,
      code,
      rule,
      count,
    ],
  ),
  [
    "app/snake_case_name.ts",
    `export const value = 1;\n`,
    "unicorn/filename-case",
    1,
  ],
  [
    "app/SaveButton.tsx",
    `export const value = 1;\n`,
    "unicorn/filename-case",
    0,
  ],
  ["components/Logo.jsx", IMAGE, "jsx-a11y/alt-text", 1],
  ["scripts/logo.mjs", IMAGE, "jsx-a11y/alt-text", 1],
  [
    "scripts/build.cjs",
    `const db = 1;\nmodule.exports = db;\n`,
    "unicorn/prevent-abbreviations",
    1,
  ],
];

const IGNORED_PATHS: readonly (readonly [string, boolean])[] = [
  ["out/page.tsx", true],
  [".next/server/page.js", true],
  ["next-env.d.ts", true],
  ["app/page.tsx", false],
];

const PRESET_CASES: readonly PresetCase[] = [
  [
    "no jsx-a11y object",
    () => [],
    /expects exactly one Next config object that registers jsx-a11y with files; found 0\. To fix it, pass \[\.\.\.nextVitals, \.\.\.nextTs\] from eslint-config-next\./,
  ],
  [
    "two jsx-a11y objects",
    (config) => [config, { ...config, name: "copy" }],
    /expects exactly one Next config object that registers jsx-a11y with files; found 2\./,
  ],
  [
    "a jsx-a11y object without files",
    (config) => [{ ...config, files: undefined }],
    /expects exactly one Next config object that registers jsx-a11y with files/,
  ],
  [
    "a jsx-a11y plugin without a flat recommended preset",
    (config) => [
      { ...config, plugins: { ...config.plugins, [ACCESSIBILITY_PLUGIN]: {} } },
    ],
    /jsx-a11y has no flat recommended preset with jsx-a11y\/control-has-associated-label options\. To fix it, pass \[\.\.\.nextVitals, \.\.\.nextTs\] from eslint-config-next\./,
  ],
];

const require = createRequire(import.meta.url);

let root = "";
let parserStub: { deregister: () => void } | undefined;

/**
 * Finds the root directory of a package as resolved from a file.
 *
 * @param fromFile - The file to resolve from.
 * @param name - The package name.
 * @returns The nearest ancestor of the resolved entry named after the package's last path segment.
 * @throws Error When no ancestor of the resolved entry has that name.
 */
function findPackageDirectory(fromFile: string, name: string): string {
  const directoryName = name.split("/").at(-1);
  let directory = path.dirname(createRequire(fromFile).resolve(name));
  while (path.basename(directory) !== directoryName) {
    const parent = path.dirname(directory);
    if (parent === directory) {
      throw new Error(
        `No directory named ${String(directoryName)} holds ${name}`,
      );
    }
    directory = parent;
  }
  return directory;
}

/**
 * Writes a file, creating its directory.
 *
 * @param file - The absolute path of the file.
 * @param content - The file content.
 * @returns The path.
 */
function writeFixture(file: string, content: string): string {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, content);
  return file;
}

/**
 * Creates a Next project in a temporary directory with Tailwind linked from this package's
 * dependencies, a stub `@tailwindcss/postcss`, a `tsconfig.json`, and `app/globals.css`.
 *
 * @returns The project root.
 */
function createProject(): string {
  const project = mkdtempSync(path.join(tmpdir(), "pragmatiks-next-"));
  const postcss = path.join(project, "node_modules", "@tailwindcss", "postcss");
  writeFixture(
    path.join(postcss, "package.json"),
    JSON.stringify({
      name: "@tailwindcss/postcss",
      version: "4.3.3",
      main: "index.js",
    }),
  );
  writeFixture(path.join(postcss, "index.js"), "module.exports = {};\n");
  symlinkSync(
    findPackageDirectory(require.resolve("@tailwindcss/node"), "tailwindcss"),
    path.join(project, "node_modules", "tailwindcss"),
    "dir",
  );
  writeFixture(
    path.join(project, "package.json"),
    JSON.stringify({ name: "fixture-app", private: true, type: "module" }),
  );
  writeFixture(
    path.join(project, "tsconfig.json"),
    JSON.stringify({
      compilerOptions: {
        target: "ES2022",
        module: "ESNext",
        moduleResolution: "Bundler",
        jsx: "preserve",
        strict: true,
      },
      include: ["**/*.ts", "**/*.tsx"],
    }),
  );
  writeFixture(path.join(project, "app", "globals.css"), STYLESHEET);
  return project;
}

/**
 * Resolves `next/dist/compiled/babel/eslint-parser`, which `eslint-config-next` loads from the
 * `next` package that this package does not install, to the typescript-eslint parser.
 *
 * @returns The registered hooks.
 */
function registerParserStub(): { deregister: () => void } {
  const typescriptParser = require.resolve("@typescript-eslint/parser", {
    paths: [require.resolve("typescript-eslint")],
  });
  return registerHooks({
    resolve(specifier, context, nextResolve) {
      return specifier === NEXT_BABEL_PARSER
        ? {
            url: pathToFileURL(typescriptParser).href,
            format: "commonjs",
            shortCircuit: true,
          }
        : nextResolve(specifier, context);
    },
  });
}

/**
 * Loads the `eslint-config-next` core-web-vitals and typescript presets.
 *
 * @returns The preset objects, in that order.
 */
async function loadNextPresets(): Promise<Linter.Config[]> {
  const [{ default: vitals }, { default: typescript }] = await Promise.all([
    import("eslint-config-next/core-web-vitals"),
    import("eslint-config-next/typescript"),
  ]);
  return [...vitals, ...typescript] as Linter.Config[];
}

/**
 * Builds the config under test for the fixture project.
 *
 * @param presets - The Next presets to compose.
 * @returns The composed flat config.
 */
async function buildNextConfig(
  presets: readonly Linter.Config[],
): Promise<Linter.Config[]> {
  const { pragmatiksNextConfig } = (await import(
    NEXT_ENTRY
  )) as typeof NextEntry;
  return pragmatiksNextConfig(presets, {
    rootDir: root,
    tailwindStylesheet: "app/globals.css",
  });
}

/**
 * Counts the messages of a rule.
 *
 * @param messages - The lint messages of one file.
 * @param rule - A full rule ID, or `ANY_PRAGMATIKS_RULE` to count every `pragmatiks/` rule.
 * @returns The number of matching messages.
 */
function countRuleMessages(
  messages: readonly Linter.LintMessage[],
  rule: string,
): number {
  return messages.filter((message) =>
    rule === ANY_PRAGMATIKS_RULE
      ? (message.ruleId ?? "").startsWith("pragmatiks/")
      : message.ruleId === rule,
  ).length;
}

beforeAll(() => {
  root = createProject();
  for (const [file, code] of LINT_CASES) {
    writeFixture(path.join(root, file), code);
  }
  parserStub = registerParserStub();
});

afterAll(() => {
  parserStub?.deregister();
  rmSync(root, { recursive: true, force: true });
});

it("imports without loading @tailwindcss/node", async () => {
  const hooks = registerHooks({
    resolve(specifier, context, nextResolve) {
      const resolved = nextResolve(specifier, context);
      if (resolved.url.includes("/@tailwindcss/node/")) {
        throw new Error("@tailwindcss/node is not installed");
      }
      return resolved;
    },
  });
  try {
    const [tailwind, entry] = await Promise.allSettled([
      Promise.resolve().then(() => require("@tailwindcss/node") as unknown),
      import(NEXT_ENTRY),
    ]);

    expect([tailwind.status, entry]).toEqual([
      "rejected",
      {
        status: "fulfilled",
        value: expect.objectContaining({
          pragmatiksNextConfig: expect.any(Function),
        }),
      },
    ]);
  } finally {
    hooks.deregister();
  }
});

it("composes with the Next presets and wires every rule it adds into the files it scopes", async () => {
  const config = await buildNextConfig(await loadNextPresets());
  const eslint = new ESLint({
    cwd: root,
    overrideConfigFile: true,
    overrideConfig: config,
  });
  const results = await eslint.lintFiles(
    LINT_CASES.map(([file]) => path.join(root, file)),
  );
  const messagesByFile = new Map(
    results.map((result) => [result.filePath, result.messages]),
  );
  const ignored = await Promise.all(
    IGNORED_PATHS.map(([file]) => eslint.isPathIgnored(path.join(root, file))),
  );
  const parserConfig = config.findLast(
    (entry) => entry.languageOptions?.parser !== undefined,
  );

  expect({
    vitalsFiles: config.find((entry) => entry.name === "next/core-web-vitals")
      ?.files,
    ignoreOnly: config.find((entry) => entry.ignores?.includes("out/**")),
    parserFiles: parserConfig?.files,
    parser: parserConfig?.languageOptions?.parser,
    ignored,
  }).toEqual({
    vitalsFiles: ["**/*.{js,jsx,mjs,ts,tsx,mts,cts}"],
    ignoreOnly: {
      ignores: [".next/**", "out/**", "build/**", "next-env.d.ts"],
    },
    parserFiles: PRAGMATIKS_LINT_FILES,
    parser: tseslint.parser,
    ignored: IGNORED_PATHS.map(([, isIgnored]) => isIgnored),
  });
  expect(
    LINT_CASES.map(([file, , rule]) => {
      const messages = messagesByFile.get(path.join(root, file)) ?? [];
      return [
        file,
        rule,
        messages.filter((message) => message.fatal).length,
        countRuleMessages(messages, rule),
      ];
    }),
  ).toEqual(LINT_CASES.map(([file, , rule, count]) => [file, rule, 0, count]));
});

it("refuses presets without exactly one jsx-a11y object that has files and a flat recommended preset", async () => {
  const presets = await loadNextPresets();
  const outcomes = await Promise.all(
    PRESET_CASES.map(([, replace]) =>
      buildNextConfig(
        presets.flatMap((config) =>
          config.plugins?.[ACCESSIBILITY_PLUGIN] === undefined
            ? [config]
            : replace(config),
        ),
      ).then(() => "composed", String),
    ),
  );

  expect(
    outcomes.map((outcome, index) => [PRESET_CASES[index]?.[0], outcome]),
  ).toEqual(
    PRESET_CASES.map(([name, , error]) => [name, expect.stringMatching(error)]),
  );
});
