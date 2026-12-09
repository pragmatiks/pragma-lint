/**
 * Fails a test run when a test covers nothing the run's other tests do not.
 *
 * @packageDocumentation
 */
import path from "node:path";

import type { Reporter, TestCase, TestModule } from "vitest/node";

/**
 * Picks the tests whose deletion, all together, keeps the run's coverage union.
 *
 * Tests are visited fewest units first, then by test id, and a test is flagged, and set aside,
 * when every unit it covers is still covered by another test not yet set aside. The verdict
 * depends only on each test's units and id, never on execution order.
 *
 * @param testUnits - Each test id with the statements and branch outcomes it hit.
 * @returns The flagged test ids, sorted.
 */
function computeRedundantTests(
  testUnits: Map<string, ReadonlySet<string>>,
): string[] {
  const counts = new Map<string, number>();
  for (const units of testUnits.values()) {
    for (const unit of units) {
      counts.set(unit, (counts.get(unit) ?? 0) + 1);
    }
  }

  const order = [...testUnits.keys()]
    .toSorted()
    .toSorted(
      (left, right) =>
        (testUnits.get(left)?.size ?? 0) - (testUnits.get(right)?.size ?? 0),
    );

  const flagged: string[] = [];
  for (const testId of order) {
    const units = testUnits.get(testId) ?? new Set<string>();
    if ([...units].every((unit) => (counts.get(unit) ?? 0) >= 2)) {
      flagged.push(testId);
      for (const unit of units) {
        counts.set(unit, (counts.get(unit) ?? 0) - 1);
      }
    }
  }
  return flagged.toSorted();
}

/**
 * Builds a test's id from its file and full name.
 *
 * @param testCase - The test.
 * @returns `<file relative to the package> > <full name>`.
 */
function formatTestId(testCase: TestCase): string {
  return `${path.relative(process.cwd(), testCase.module.moduleId)} > ${testCase.fullName}`;
}

/**
 * Fails the run when a test covers nothing the run's other tests do not.
 *
 * Requires istanbul coverage and `vitest.setup.ts`; the run also fails when no passed test carries
 * coverage units.
 *
 * Note: istanbul counts statements and branch outcomes, so cases that differ only inside one branch
 * outcome (two values reaching the same `case`) are one unit: fold them into one table test.
 */
export default class RedundancyReporter implements Reporter {
  /**
   * Checks every passed test's coverage units once the run ends.
   *
   * @param testModules - The run's test files.
   */
  onTestRunEnd(testModules: ReadonlyArray<TestModule>): void {
    const testUnits = new Map<string, ReadonlySet<string>>();
    for (const testModule of testModules) {
      for (const testCase of testModule.children.allTests("passed")) {
        testUnits.set(
          formatTestId(testCase),
          new Set(testCase.meta().coverageUnits),
        );
      }
    }

    if ([...testUnits.values()].every((units) => units.size === 0)) {
      console.error(
        "No passed test carries coverage units; run with istanbul coverage and vitest.setup.ts.",
      );
      process.exitCode = 1;
      return;
    }

    for (const testId of computeRedundantTests(testUnits)) {
      console.error(
        `${testId}: covers nothing the kept tests do not; deleting every flagged test keeps the coverage`,
      );
      process.exitCode = 1;
    }
  }
}
