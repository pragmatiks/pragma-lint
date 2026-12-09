interface Order {
  total: number;
}

// ruleid: pra-srp-and-or-name-js
function processOrSave(value: string): string {
  return value;
}

// ruleid: pra-srp-and-or-name-js
export function validateAndStore<T>(record: T): T {
  return record;
}

// ruleid: pra-srp-and-or-name-js
export async function loadOrCreate(key: string): Promise<string> {
  return key;
}

// ruleid: pra-srp-and-or-name-js
const formatAndPrint = (order: Order): string => String(order.total);

// ruleid: pra-srp-and-or-name-js
export const parseAndValidate = (input: string): number => Number(input);

// ok: pra-srp-and-or-name-js
function OrderProcessor(order: Order): Order {
  return order;
}

// ok: pra-srp-and-or-name-js
export function Android<T>(value: T): T {
  return value;
}

// ok: pra-srp-and-or-name-js
async function Coordinator(order: Order): Promise<number> {
  return order.total;
}

// ok: pra-srp-and-or-name-js
function OrFilter(value: string): string {
  return value;
}

// ok: pra-srp-and-or-name-js
export const Operator = (order: Order): Order => order;
