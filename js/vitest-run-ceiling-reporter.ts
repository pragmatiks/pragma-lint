/**
 * Fails a test run that takes longer than its layer's ceiling.
 *
 * @packageDocumentation
 */
import type { Reporter } from "vitest/node";

/**
 * The reporter's options, given as the second element of its `reporters` entry.
 */
export interface RunCeilingOptions {
  /** The longest the whole run may take, in milliseconds. */
  readonly ceilingMilliseconds: number;
}

/**
 * Fails the run when it takes longer than the ceiling it is given.
 */
export default class RunCeilingReporter implements Reporter {
  /** The longest the whole run may take, in milliseconds. */
  readonly ceilingMilliseconds: number;

  /** When the run started, from `performance.now()`. */
  startedAt = 0;

  /**
   * Builds the reporter.
   *
   * @param options - The run's ceiling.
   */
  constructor(options: RunCeilingOptions) {
    this.ceilingMilliseconds = options.ceilingMilliseconds;
  }

  /**
   * Records when the run starts.
   */
  onTestRunStart(): void {
    this.startedAt = performance.now();
  }

  /**
   * Fails the run when it took longer than the ceiling.
   */
  onTestRunEnd(): void {
    const elapsed = performance.now() - this.startedAt;
    if (elapsed > this.ceilingMilliseconds) {
      console.error(
        `The run took ${String(Math.round(elapsed))} ms, over its ${String(this.ceilingMilliseconds)} ms ceiling.`,
      );
      process.exitCode = 1;
    }
  }
}
