import type { StateCreator, StoreMutatorIdentifier } from "zustand/vanilla";
import { createBroadcastStore, type BroadcastOptions } from "./core.js";

export type SharedOptions<T, P = T> = BroadcastOptions<T, P> & { name: string };
export type Shared = <
  T,
  P = T,
  Mps extends [StoreMutatorIdentifier, unknown][] = [],
  Mcs extends [StoreMutatorIdentifier, unknown][] = [],
>(
  creator: StateCreator<T, Mps, Mcs>,
  options: SharedOptions<T, P>,
) => StateCreator<T, Mps, Mcs>;

export const shared: Shared = ((
  creator: StateCreator<unknown, [], []>,
  options: SharedOptions<unknown>,
) =>
  (set, get, store) => {
    let bridge: ReturnType<typeof createBroadcastStore<unknown>> | undefined;
    let broadcastingLocal = false;

    const broadcastCurrentState = () => {
      if (!bridge) return;
      broadcastingLocal = true;
      try {
        bridge.setState(get());
      } finally {
        broadcastingLocal = false;
      }
    };

    const localSet = (...args: [unknown, boolean?]) => {
      (set as (partial: unknown, replace?: boolean) => void)(...args);
      broadcastCurrentState();
    };

    const initial = creator(localSet as never, get as never, store as never);
    bridge = createBroadcastStore(options.name, initial, options);
    const unsubscribe = bridge.subscribe(() => {
      if (broadcastingLocal) return;
      (set as (partial: unknown) => void)(bridge!.getState());
    });
    store.setState = localSet as typeof store.setState;

    // Zustand 5 dropped `destroy()`, so the middleware provides one: without it an
    // SSR factory, an HMR reload or a re-created test store leaks an open channel.
    const disposable = store as { destroy?: () => void };
    const inner = disposable.destroy;
    disposable.destroy = () => {
      unsubscribe();
      bridge?.destroy();
      bridge = undefined;
      inner?.call(store);
    };
    return initial;
  }) as Shared;

export type { BroadcastOptions } from "./core.js";
