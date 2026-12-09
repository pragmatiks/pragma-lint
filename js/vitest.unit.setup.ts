/**
 * Replaces the network globals with ones that throw, so a unit test fails on any network I/O.
 *
 * @packageDocumentation
 */

/**
 * Network globals a unit test must never reach.
 */
const NETWORK_GLOBALS = [
  "fetch",
  "XMLHttpRequest",
  "WebSocket",
  "EventSource",
] as const;

/**
 * Replaces a network global with one that throws.
 *
 * @param name - The global's name.
 */
function blockNetworkGlobal(name: (typeof NETWORK_GLOBALS)[number]): void {
  Object.defineProperty(globalThis, name, {
    configurable: false,
    value: () => {
      throw new Error(
        `Unit tests perform no I/O: ${name} is unavailable; test the pure decision instead.`,
      );
    },
  });
}

for (const name of NETWORK_GLOBALS) {
  blockNetworkGlobal(name);
}
