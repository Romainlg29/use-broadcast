# Zustand

Install Zustand 5 and import the middleware from its isolated entry point:

```bash
pnpm add use-broadcast-ts zustand
```

```ts
import { create } from "zustand";
import { shared } from "use-broadcast-ts/zustand";

type CounterState = {
  count: number;
  increment(): void;
};

export const useCounter = create<CounterState>()(
  shared(
    (set) => ({
      count: 0,
      increment: () => set((state) => ({ count: state.count + 1 })),
    }),
    {
      name: "counter",
      partialize: ({ count }) => ({ count }),
    },
  ),
);
```

The `name` is required. Both actions using the middleware's `set` and direct `store.setState` calls broadcast without duplicate local notifications.

Zustand actions are functions and cannot be structured-cloned. Use `partialize` to send only data fields. Remote partial state shallow-merges by default, preserving local actions. A custom `merge` receives `(receivedState, currentState)`, matching the persist middleware.

All core options—`partialize`, `merge`, `electionTimeout`, `initializeOnly`, `onLeaderChange`, and `onPeersChange`—can be passed next to `name`.

Zustand 5 removed `store.destroy()`, so the middleware adds one back: calling `destroy()` on the vanilla store (or on `useCounter.destroy()` for a React store) closes the channel and removes its listeners. Call it when a store is disposed for good — a per-request SSR factory, an HMR reload, or a store re-created between tests — otherwise the store lives for the page and no cleanup is needed.
