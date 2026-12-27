/** Shared UI state. `fn` is a registry filled in main.js so modules can call each other without circular imports. */
export const ctx = { G: null, np: 4, edit: null, revealed: false, lastRound: 0, fn: {} };
