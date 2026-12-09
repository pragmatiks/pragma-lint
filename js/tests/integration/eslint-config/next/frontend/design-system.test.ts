/**
 * Integration tests for `loadDesignSystem` over throwaway projects that install Tailwind.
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
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterAll, expect, it } from "vitest";

import {
  type DesignSystemView,
  loadDesignSystem,
} from "../../../../../src/eslint-config/next/frontend/design-system.js";

/**
 * A project, and what `loadDesignSystem` gives for it: a summary of the view, or the error
 * message.
 */
type LoadCase = readonly [
  name: string,
  stylesheet: string,
  postcssVersion: string | undefined,
  expected: unknown,
];

const STYLESHEET = `@import "tailwindcss";

@theme {
  --color-brand: oklch(0.6 0.1 20);
  --z-index-top: 99;

  @keyframes grow {
    to {
      width: 10rem;
    }
  }
}
`;

const LOAD_CASES: readonly LoadCase[] = [
  [
    "project stylesheet",
    STYLESHEET,
    "4.3.3",
    {
      zIndex: ["60"],
      amberIsDefault: true,
      brandIsDefault: false,
      growProperties: ["width"],
      topValue: "99",
      candidates: [
        {
          utility: "bg",
          arbitraryProperty: false,
          variants: ["hover"],
          important: false,
          valueKind: "named",
          value: "brand",
          modifierKind: "named",
          arbitraryInputs: [],
        },
      ],
    },
  ],
  [
    "mismatched Tailwind versions",
    STYLESHEET,
    "4.3.2",
    expect.stringMatching(
      /need one Tailwind version; found .*"@tailwindcss\/postcss":"4\.3\.2"/,
    ),
  ],
  [
    "missing @tailwindcss/postcss",
    STYLESHEET,
    undefined,
    expect.stringMatching(
      /@tailwindcss\/postcss cannot be resolved from .+\. To fix it, install @tailwindcss\/postcss at ~4\.3\.3 in the app root\./,
    ),
  ],
];

const require = createRequire(import.meta.url);

const temporaryRoots: string[] = [];

afterAll(() => {
  for (const root of temporaryRoots) {
    rmSync(root, { recursive: true, force: true });
  }
});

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
 * Creates a project in a temporary directory with Tailwind linked from this package's
 * dependencies, a stub `@tailwindcss/postcss`, and `app/globals.css`; the file's `afterAll`
 * removes it.
 *
 * @param stylesheet - The content of `app/globals.css`.
 * @param postcssVersion - The version the stub `@tailwindcss/postcss` reports, or `undefined` to
 *   leave it uninstalled.
 * @returns The project root.
 */
function createProject(
  stylesheet: string,
  postcssVersion: string | undefined,
): string {
  const root = mkdtempSync(path.join(tmpdir(), "pragmatiks-design-system-"));
  temporaryRoots.push(root);
  const modules = path.join(root, "node_modules");
  mkdirSync(path.join(root, "app"));
  mkdirSync(modules);
  symlinkSync(
    findPackageDirectory(require.resolve("@tailwindcss/node"), "tailwindcss"),
    path.join(modules, "tailwindcss"),
    "dir",
  );
  if (postcssVersion !== undefined) {
    const postcss = path.join(modules, "@tailwindcss", "postcss");
    mkdirSync(postcss, { recursive: true });
    writeFileSync(
      path.join(postcss, "package.json"),
      JSON.stringify({
        name: "@tailwindcss/postcss",
        version: postcssVersion,
        main: "index.js",
      }),
    );
    writeFileSync(path.join(postcss, "index.js"), "module.exports = {};\n");
  }
  writeFileSync(
    path.join(root, "package.json"),
    JSON.stringify({ name: "fixture-app", private: true, type: "module" }),
  );
  writeFileSync(path.join(root, "app", "globals.css"), stylesheet);
  return root;
}

/**
 * Reads the parts of a view the frontend rules depend on.
 *
 * @param view - A loaded design system view.
 * @returns What the view gives for a fixed set of tokens and theme variables.
 */
function summarize(view: DesignSystemView): unknown {
  return {
    zIndex: view.declarationsOf("z-60")?.map((declaration) => declaration.text),
    amberIsDefault: view.isDefaultThemeVariable("--color-amber-500"),
    brandIsDefault: view.isDefaultThemeVariable("--color-brand"),
    growProperties: view.keyframeProperties("grow"),
    topValue: view.themeValue("--z-index-top"),
    candidates: view.candidatesOf("hover:bg-brand/50"),
  };
}

it("loads the project's Tailwind design system, and refuses a project whose Tailwind packages it cannot use", async () => {
  const outcomes = await Promise.all(
    LOAD_CASES.map(([, stylesheet, postcssVersion]) =>
      loadDesignSystem({
        rootDir: createProject(stylesheet, postcssVersion),
        tailwindStylesheet: "app/globals.css",
      }).then(summarize, String),
    ),
  );

  expect(
    outcomes.map((outcome, index) => [LOAD_CASES[index]?.[0], outcome]),
  ).toEqual(LOAD_CASES.map((loadCase) => [loadCase[0], loadCase[3]]));
});
