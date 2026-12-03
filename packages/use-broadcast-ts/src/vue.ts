import { customRef, getCurrentScope, onScopeDispose, type ShallowRef } from "vue";
import { createBroadcastStore, type BroadcastOptions } from "./core.js";

export type UseBroadcastVueOptions<T, P = T, S = T> = BroadcastOptions<T, P> & {
  selector?: (state: T) => S;
  equalityFn?: (left: S, right: S) => boolean;
};

export function useBroadcast<T>(name: string, initialState: T): ShallowRef<T>;
export function useBroadcast<T, P = T, S = T>(
  name: string,
  initialState: T,
  options: UseBroadcastVueOptions<T, P, S> & { selector: (state: T) => S },
): Readonly<ShallowRef<S>>;
export function useBroadcast<T, P = T, S = T>(
  name: string,
  initialState: T,
  options: UseBroadcastVueOptions<T, P, S> = {},
): ShallowRef<S> {
  if (!getCurrentScope()) {
    throw new Error("useBroadcast must be called within an active Vue effect scope");
  }
  const selector = options.selector ?? ((state: T) => state as unknown as S);
  const equalityFn = options.equalityFn ?? Object.is;
  const store = createBroadcastStore(name, initialState, options);
  let selected = selector(store.getState());
  let notify: (() => void) | undefined;
  const ref = customRef<S>((track, trigger) => {
    notify = trigger;
    return {
      get: () => {
        track();
        return selected;
      },
      set: (next) => {
        if (options.selector) throw new TypeError("A selected broadcast ref is readonly");
        store.setState(next as unknown as T);
      },
    };
  });
  const unsubscribe = store.subscribe(() => {
    const next = selector(store.getState());
    if (!equalityFn(selected, next)) {
      selected = next;
      notify?.();
    }
  });
  onScopeDispose(() => {
    unsubscribe();
    store.destroy();
  });
  return ref;
}
