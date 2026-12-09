/**
 * Integration tests for `pragmatiksConfig` over files on disk.
 *
 * @packageDocumentation
 */
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { ESLint } from "eslint";
import sonarjs from "eslint-plugin-sonarjs";
import unicorn from "eslint-plugin-unicorn";
import tseslint from "typescript-eslint";
import { afterAll, beforeAll, expect, it } from "vitest";

import { pragmatiksCssConfig } from "../../../src/eslint-config/css/index.js";
import { pragmatiksConfig } from "../../../src/eslint-config/index.js";

/**
 * One file, its source, a rule, and how many messages the rule reports on it.
 */
type LintCase = readonly [
  file: string,
  code: string,
  rule: string,
  count: number,
];

const ABBREVIATIONS = "unicorn/prevent-abbreviations";
const BAN_TS_COMMENT = "@typescript-eslint/ban-ts-comment";

const LINT_CASES: readonly LintCase[] = [
  [
    "abbreviation.ts",
    "export function compute(db: string): string {\n  return db;\n}\n",
    ABBREVIATIONS,
    1,
  ],
  [
    "allowed.ts",
    "export function compute(database: string, id: string, url: URL, props: object, ref: object, e: Event): unknown[] {\n  return [database, id, url, props, ref, e];\n}\n",
    ABBREVIATIONS,
    0,
  ],
  [
    "python-only.ts",
    "export function compute(...args: string[]): string[] {\n  return args;\n}\n",
    ABBREVIATIONS,
    1,
  ],
  [
    "expect-error.ts",
    "// @ts-expect-error\nexport const a: number = 'x';\n",
    BAN_TS_COMMENT,
    0,
  ],
  [
    "ignore.ts",
    "// @ts-ignore\nexport const a: number = 'x';\n",
    BAN_TS_COMMENT,
    1,
  ],
];

const PRIMARY_RULES = {
  complexity: [2, 10],
  "max-lines-per-function": [
    2,
    { max: 50, skipBlankLines: true, skipComments: true },
  ],
  "max-statements": [2, 15],
  "max-depth": [2, 4],
  "max-params": [2, 4],
  "pragmatiks-comments/no-comments": [2],
};

const PRESET_RULES = Object.keys({
  ...sonarjs.configs?.recommended?.rules,
  ...unicorn.configs.recommended.rules,
});

let workspace = "";

beforeAll(() => {
  workspace = mkdtempSync(path.join(tmpdir(), "pragmatiks-lint-"));
  for (const [file, code] of LINT_CASES) {
    writeFileSync(path.join(workspace, file), code);
  }
  writeFileSync(path.join(workspace, "globals.css"), ".a { color: red; }\n");
});

afterAll(() => {
  rmSync(workspace, { recursive: true, force: true });
});

/**
 * Creates an `ESLint` instance over the temporary workspace.
 *
 * @param overrideConfig - The flat config to lint with.
 * @returns An `ESLint` that ignores any config file on disk.
 */
function createEslint(overrideConfig: ESLint.Options["overrideConfig"]) {
  return new ESLint({
    cwd: workspace,
    overrideConfigFile: true,
    overrideConfig,
  });
}

it("lints JavaScript and TypeScript files with the documented parser, presets, rules and settings, and leaves other languages alone", async () => {
  const eslint = createEslint([...pragmatiksConfig(), pragmatiksCssConfig()]);
  const typescript = await eslint.calculateConfigForFile(
    path.join(workspace, "allowed.ts"),
  );
  const stylesheet = await eslint.calculateConfigForFile(
    path.join(workspace, "globals.css"),
  );
  const cssOnly = await createEslint([
    pragmatiksCssConfig(),
  ]).calculateConfigForFile(path.join(workspace, "globals.css"));
  const results = await eslint.lintFiles(
    LINT_CASES.map(([file]) => path.join(workspace, file)),
  );

  expect({
    parser: typescript?.languageOptions?.parser,
    missingPresetRules: PRESET_RULES.filter(
      (rule) => !(rule in (typescript?.rules ?? {})),
    ),
    primaryRules: Object.fromEntries(
      Object.keys(PRIMARY_RULES).map((rule) => [
        rule,
        typescript?.rules?.[rule],
      ]),
    ),
    settings: typescript?.settings?.pragmatiksLint,
    stylesheetRules: stylesheet?.rules,
  }).toEqual({
    parser: tseslint.parser,
    missingPresetRules: [],
    primaryRules: PRIMARY_RULES,
    settings: {
      semgrepRulesDirectory: path.resolve(
        import.meta.dirname,
        "../../../src/semgrep-rules",
      ),
    },
    stylesheetRules: cssOnly?.rules,
  });
  expect(
    results.map((result, index) => [
      LINT_CASES[index]?.[0],
      result.messages.filter((message) => message.fatal).length,
      result.messages.filter(
        (message) => message.ruleId === LINT_CASES[index]?.[2],
      ).length,
    ]),
  ).toEqual(LINT_CASES.map((lintCase) => [lintCase[0], 0, lintCase[3]]));
});
