import { readable, writable, type Readable, type Updater, type Writable } from "svelte/store";
import { createBroadcastStore, type BroadcastOptions, type BroadcastStore } from "./core.js";

export type BroadcastStoreOptions<T, P = T, S = T> = BroadcastOptions<T, P> & {
  selector?: (state: T) => S;
  equalityFn?: (left: S, right: S) => boolean;
};

export function broadcastStore<T>(name: string, initialState: T): Writable<T>;
export function broadcastStore<T, P = T>(
  name: string,
  initialState: T,
  options?: BroadcastStoreOptions<T, P, T> & { selector?: undefined },
): Writable<T>;
export function broadcastStore<T, P = T, S = T>(
  name: string,
  initialState: T,
  options: BroadcastStoreOptions<T, P, S> & { selector: (state: T) => S },
): Readable<S>;
export function broadcastStore<T, P = T, S = T>(
  name: string,
  initialState: T,
  options: BroadcastStoreOptions<T, P, S> = {},
): Writable<T> | Readable<S> {
  const selector = options.selector;
  const equalityFn = options.equalityFn ?? Object.is;
  let currentState = initialState;
  let bridge: BroadcastStore<T> | null = null;

  if (selector) {
    let currentSelection = selector(currentState);
    return readable(currentSelection, (set) => {
      bridge = createBroadcastStore(name, currentState, options);
      const unsubscribe = bridge.subscribe(() => {
        currentState = bridge!.getState();
        const next = selector(currentState);
        if (!equalityFn(currentSelection, next)) {
          currentSelection = next;
          set(next);
        }
      });
      return () => {
        unsubscribe();
        bridge?.destroy();
        bridge = null;
      };
    });
  }

  const local = writable(currentState, (set) => {
    bridge = createBroadcastStore(name, currentState, options);
    const unsubscribe = bridge.subscribe(() => {
      currentState = bridge!.getState();
      set(currentState);
    });
    return () => {
      unsubscribe();
      bridge?.destroy();
      bridge = null;
    };
  });
  return {
    subscribe: local.subscribe,
    set: (value: T) => {
      currentState = value;
      if (bridge) bridge.setState(value);
      else local.set(value);
    },
    update: (updater: Updater<T>) => {
      currentState = updater(currentState);
      if (bridge) bridge.setState(currentState);
      else local.set(currentState);
    },
  };
}
