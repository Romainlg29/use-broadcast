import { DestroyRef, inject, signal, type Signal, type WritableSignal } from "@angular/core";
import { createBroadcastStore, type BroadcastOptions } from "./core.js";

export type BroadcastSignalOptions<T, P = T, S = T> = BroadcastOptions<T, P> & {
  selector?: (state: T) => S;
  equalityFn?: (left: S, right: S) => boolean;
};

export function broadcastSignal<T>(name: string, initialState: T): WritableSignal<T>;
export function broadcastSignal<T, P = T>(
  name: string,
  initialState: T,
  options?: BroadcastSignalOptions<T, P, T> & { selector?: undefined },
): WritableSignal<T>;
export function broadcastSignal<T, P = T, S = T>(
  name: string,
  initialState: T,
  options: BroadcastSignalOptions<T, P, S> & { selector: (state: T) => S },
): Signal<S>;
export function broadcastSignal<T, P = T, S = T>(
  name: string,
  initialState: T,
  options: BroadcastSignalOptions<T, P, S> = {},
): WritableSignal<T> | Signal<S> {
  const destroyRef = inject(DestroyRef);
  const selector = options.selector ?? ((state: T) => state as unknown as S);
  const equalityFn = options.equalityFn ?? Object.is;
  const store = createBroadcastStore(name, initialState, options);
  const selected = signal(selector(store.getState()));
  const writeSelected = selected.set.bind(selected);
  const unsubscribe = store.subscribe(() => {
    const next = selector(store.getState());
    if (!equalityFn(selected(), next)) writeSelected(next);
  });
  destroyRef.onDestroy(() => {
    unsubscribe();
    store.destroy();
  });

  if (options.selector) return selected.asReadonly();

  const result = selected as unknown as WritableSignal<T>;
  result.set = (next: T) => store.setState(next);
  result.update = (updater: (current: T) => T) => store.setState(updater);
  return result;
}
