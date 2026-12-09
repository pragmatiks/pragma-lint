/**
 * Vitest configuration of the unit and integration test layers, picked by `--mode`.
 *
 * @packageDocumentation
 */
import { defineConfig } from "vitest/config";

/**
 * One test layer's files, setup and limits.
 */
interface TestLayer {
  /** The test files of the layer. */
  readonly include: string[];
  /** The setup files every test file of the layer runs first. */
  readonly setupFiles: string[];
  /** The longest one test may take, in milliseconds. */
  readonly testTimeout: number;
  /** The longest one `beforeAll` or `afterAll` hook may take, in milliseconds. */
  readonly hookTimeout: number;
  /** The longest the whole run may take, in milliseconds. */
  readonly ceilingMilliseconds: number;
}

/**
 * The test layers keyed by the `--mode` that runs them.
 */
const TEST_LAYERS: Readonly<Record<string, TestLayer>> = {
  unit: {
    include: ["tests/unit/**/*.test.ts"],
    setupFiles: ["./vitest.setup.ts", "./vitest.unit.setup.ts"],
    testTimeout: 1000,
    hookTimeout: 1000,
    ceilingMilliseconds: 30_000,
  },
  integration: {
    include: ["tests/integration/**/*.test.ts"],
    setupFiles: ["./vitest.setup.ts"],
    testTimeout: 60_000,
    hookTimeout: 60_000,
    ceilingMilliseconds: 120_000,
  },
};

/**
 * Finds the test layer a mode runs.
 *
 * @param mode - The Vite mode, `unit` or `integration`.
 * @returns The layer.
 * @throws Error when the mode names no layer, so a bare `vitest run` fails instead of running
 *   both layers under one ceiling.
 */
function findTestLayer(mode: string): TestLayer {
  const layer = TEST_LAYERS[mode];
  if (!layer) {
    throw new Error(
      `Run one test layer: vitest run --mode ${Object.keys(TEST_LAYERS).join(" or --mode ")}; "${mode}" is not one.`,
    );
  }
  return layer;
}

/**
 * Test configuration of the layer named by `vitest run --mode <layer>`; throws for any other mode.
 */
export default defineConfig(({ mode }) => {
  const layer = findTestLayer(mode);
  return {
    test: {
      environment: "node",
      include: layer.include,
      setupFiles: layer.setupFiles,
      testTimeout: layer.testTimeout,
      hookTimeout: layer.hookTimeout,
      sequence: { shuffle: false },
      reporters: [
        "default",
        "./vitest-redundancy-reporter.ts",
        [
          "./vitest-run-ceiling-reporter.ts",
          { ceilingMilliseconds: layer.ceilingMilliseconds },
        ],
      ],
      coverage: {
        enabled: true,
        provider: "istanbul",
        include: ["src/**/*.ts"],
        reporter: [],
        reportsDirectory: `coverage/${mode}`,
      },
    },
  };
});
