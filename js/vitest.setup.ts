/**
 * Records the statements and branch outcomes each test covers, for the redundancy reporter.
 *
 * @packageDocumentation
 */
import { afterEach, beforeEach } from "vitest";

declare module "vitest" {
  interface TaskMeta {
    coverageUnits?: string[];
  }
}

/**
 * Istanbul hit counters of one instrumented file.
 */
interface FileCoverage {
  /** Hits per statement id. */
  s: Record<string, number>;
  /** Hits per branch id, one count per outcome. */
  b: Record<string, number[]>;
}

/**
 * Global under which the istanbul provider keeps every instrumented file's counters.
 */
const COVERAGE_STORE_KEY = "__VITEST_COVERAGE__";

/**
 * Reads the istanbul counters of every instrumented file loaded in this worker.
 *
 * @returns Each file path with its counters; empty when coverage is off.
 */
function extractCoverageStore(): Record<string, FileCoverage> {
  const store = (globalThis as Record<string, unknown>)[COVERAGE_STORE_KEY] as
    | Record<string, FileCoverage>
    | undefined;
  return store ?? {};
}

/**
 * Zeroes every statement and branch counter, so the next test's hits are its own.
 */
function resetCoverageCounters(): void {
  for (const file of Object.values(extractCoverageStore())) {
    for (const key of Object.keys(file.s)) {
      file.s[key] = 0;
    }
    for (const [key, outcomes] of Object.entries(file.b)) {
      file.b[key] = outcomes.map(() => 0);
    }
  }
}

/**
 * Lists the statements and branch outcomes hit since the last reset.
 *
 * @returns One `<file>:s:<id>` unit per hit statement and one `<file>:b:<id>:<outcome>` unit per
 *   hit branch outcome.
 */
function collectCoverageUnits(): string[] {
  return Object.entries(extractCoverageStore()).flatMap(([path, file]) => [
    ...Object.entries(file.s)
      .filter(([, hits]) => hits > 0)
      .map(([id]) => `${path}:s:${id}`),
    ...Object.entries(file.b).flatMap(([id, outcomes]) =>
      outcomes.flatMap((hits, outcome) =>
        hits > 0 ? [`${path}:b:${id}:${String(outcome)}`] : [],
      ),
    ),
  ]);
}

beforeEach(() => {
  resetCoverageCounters();
});

afterEach(({ task }) => {
  task.meta.coverageUnits = collectCoverageUnits();
});
