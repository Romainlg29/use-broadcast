import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";
import { createBroadcastStore, type BroadcastOptions, type BroadcastStore } from "./core.js";

export type UseBroadcastReactOptions<T, P = T, S = T> = BroadcastOptions<T, P> & {
  selector?: (state: T) => S;
  equalityFn?: (left: S, right: S) => boolean;
};

type LocalBridge<T> = {
  state: T;
  store: BroadcastStore<T> | null;
  listeners: Set<() => void>;
};

export function useBroadcast<T>(
  name: string,
  initialState: T,
): [T, (next: T | ((current: T) => T)) => void];
export function useBroadcast<T, P = T, S = T>(
  name: string,
  initialState: T,
  options?: UseBroadcastReactOptions<T, P, S>,
): [S, (next: T | ((current: T) => T)) => void];
export function useBroadcast<T, P = T, S = T>(
  name: string,
  initialState: T,
  options: UseBroadcastReactOptions<T, P, S> = {},
): [S, (next: T | ((current: T) => T)) => void] {
  const bridgeRef = useRef<LocalBridge<T> | null>(null);
  if (!bridgeRef.current) {
    bridgeRef.current = { state: initialState, store: null, listeners: new Set() };
  }
  const bridge = bridgeRef.current;
  const optionsRef = useRef(options);
  optionsRef.current = options;
  const selectedRef = useRef<{ state: T; value: S; selector: (state: T) => S } | null>(null);

  const subscribe = useCallback(
    (listener: () => void) => {
      bridge.listeners.add(listener);
      return () => bridge.listeners.delete(listener);
    },
    [bridge],
  );
  const getSnapshot = useCallback(() => {
    const selector = optionsRef.current.selector ?? ((state: T) => state as unknown as S);
    const equalityFn = optionsRef.current.equalityFn ?? Object.is;
    const previous = selectedRef.current;
    if (previous && previous.selector === selector && Object.is(previous.state, bridge.state)) {
      return previous.value;
    }
    const next = selector(bridge.state);
    if (previous && equalityFn(previous.value, next)) {
      selectedRef.current = { state: bridge.state, value: previous.value, selector };
      return previous.value;
    }
    selectedRef.current = { state: bridge.state, value: next, selector };
    return next;
  }, [bridge]);
  const selected = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  useEffect(() => {
    const currentOptions = optionsRef.current;
    let active = true;
    const store = createBroadcastStore(name, bridge.state, {
      ...currentOptions,
      onLeaderChange: (leaderId) => {
        if (active) optionsRef.current.onLeaderChange?.(leaderId);
      },
      onPeersChange: (peerIds) => {
        if (active) optionsRef.current.onPeersChange?.(peerIds);
      },
    });
    bridge.store = store;
    const unsubscribe = store.subscribe(() => {
      bridge.state = store.getState();
      bridge.listeners.forEach((listener) => listener());
    });
    return () => {
      active = false;
      unsubscribe();
      store.destroy();
      if (bridge.store === store) bridge.store = null;
    };
  }, [bridge, name]);

  const setState = useCallback(
    (next: T | ((current: T) => T)) => {
      if (bridge.store) {
        bridge.store.setState(next);
        return;
      }
      bridge.state = typeof next === "function" ? (next as (current: T) => T)(bridge.state) : next;
      bridge.listeners.forEach((listener) => listener());
    },
    [bridge],
  );

  return [selected, setState];
}
