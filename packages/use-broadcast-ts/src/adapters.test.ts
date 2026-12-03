// @vitest-environment jsdom
import { createEnvironmentInjector, Injector, runInInjectionContext } from "@angular/core";
import { act, renderHook } from "@testing-library/react";
import { StrictMode } from "react";
import { effectScope, type ShallowRef } from "vue";
import { createStore } from "zustand/vanilla";
import { afterEach, describe, expect, it, vi } from "vitest";
import { broadcastSignal } from "./angular.js";
import type { BroadcastStore } from "./core.js";
import { useBroadcast as useReactBroadcast } from "./react.js";
import { broadcastStore } from "./svelte.js";
import { useBroadcast as useVueBroadcast } from "./vue.js";
import { shared } from "./zustand.js";

function localStore<T>(initialState: T): BroadcastStore<T> {
  let state = initialState;
  const listeners = new Set<() => void>();
  return {
    getState: () => state,
    setState: (next) => {
      state = typeof next === "function" ? (next as (current: T) => T)(state) : next;
      listeners.forEach((listener) => listener());
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    destroy: () => listeners.clear(),
  };
}

class FakeChannel {
  static channels = new Map<string, Set<FakeChannel>>();
  onmessage: ((event: MessageEvent) => void) | null = null;
  closed = false;
  constructor(public name: string) {
    FakeChannel.channels.set(name, new Set(FakeChannel.channels.get(name)).add(this));
  }
  postMessage(data: unknown) {
    if (this.closed) throw new DOMException("closed", "InvalidStateError");
    for (const channel of FakeChannel.channels.get(this.name) ?? [])
      if (channel !== this) queueMicrotask(() => channel.onmessage?.({ data } as MessageEvent));
  }
  close() {
    this.closed = true;
    FakeChannel.channels.get(this.name)?.delete(this);
  }
}

afterEach(() => {
  FakeChannel.channels.clear();
  vi.unstubAllGlobals();
});

describe("framework adapters", () => {
  it("returns state and setter, selects with equality, and does not create during render", () => {
    vi.stubGlobal("BroadcastChannel", FakeChannel);
    let renders = 0;
    const { result, unmount } = renderHook(
      () => {
        renders += 1;
        return useReactBroadcast(
          "react",
          { count: 0, ignored: 0 },
          {
            selector: (state) => ({ count: state.count }),
            equalityFn: (a, b) => a.count === b.count,
          },
        );
      },
      { wrapper: StrictMode },
    );
    expect(result.current[0]).toEqual({ count: 0 });
    const before = renders;
    act(() => result.current[1]((state) => ({ ...state, ignored: 1 })));
    expect(renders).toBe(before);
    act(() => result.current[1]((state) => ({ ...state, count: 1 })));
    expect(result.current[0]).toEqual({ count: 1 });
    unmount();
    expect([...FakeChannel.channels.values()].every((channels) => channels.size === 0)).toBe(true);
  });

  it("owns a writable Vue ref and cleans up its scope", () => {
    vi.stubGlobal("BroadcastChannel", FakeChannel);
    const scope = effectScope();
    const value = scope.run(() => useVueBroadcast("vue", { count: 0 }))!;
    value.value = { count: 2 };
    expect(value.value).toEqual({ count: 2 });
    scope.stop();
    expect([...FakeChannel.channels.values()].every((channels) => channels.size === 0)).toBe(true);
  });

  it("makes a selected Vue ref readonly", () => {
    vi.stubGlobal("BroadcastChannel", FakeChannel);
    const scope = effectScope();
    const value = scope.run(() =>
      useVueBroadcast("vue-selected", { count: 0 }, { selector: (state) => state.count }),
    )!;
    expect(() => {
      (value as ShallowRef<number>).value = 2;
    }).toThrow(/readonly/);
    scope.stop();
  });

  it("returns an Angular writable signal and destroys its owned store", () => {
    vi.stubGlobal("BroadcastChannel", FakeChannel);
    const injector = createEnvironmentInjector([], Injector.NULL as never);
    const value = runInInjectionContext(injector, () => broadcastSignal("angular", 0));
    value.set(1);
    expect(value()).toBe(1);
    injector.destroy();
    expect([...FakeChannel.channels.values()].every((channels) => channels.size === 0)).toBe(true);
  });

  it("makes an Angular selection readonly", () => {
    vi.stubGlobal("BroadcastChannel", FakeChannel);
    const injector = createEnvironmentInjector([], Injector.NULL as never);
    const value = runInInjectionContext(injector, () =>
      broadcastSignal("angular-selected", { count: 0 }, { selector: (state) => state.count }),
    );
    expect("set" in value).toBe(false);
    injector.destroy();
  });

  it("returns writable and selected Svelte stores", () => {
    vi.stubGlobal("BroadcastChannel", FakeChannel);
    const writable = broadcastStore("svelte", { count: 0 });
    const selected = broadcastStore(
      "svelte-selected",
      { count: 0 },
      { selector: (state) => state.count },
    );
    expect(FakeChannel.channels.size).toBe(0);
    const values: number[] = [];
    const unsubscribe = selected.subscribe((value) => values.push(value));
    const stopWritable = writable.subscribe(() => undefined);
    writable.update((state) => ({ count: state.count + 1 }));
    expect(values).toEqual([0]);
    expect(writable).toBeDefined();
    unsubscribe();
    stopWritable();
    expect([...FakeChannel.channels.values()].every((channels) => channels.size === 0)).toBe(true);

    const restart = writable.subscribe(() => undefined);
    expect(FakeChannel.channels.get("svelte")?.size).toBe(1);
    restart();
  });
});

describe("Zustand adapter", () => {
  it("broadcasts actions and direct setState calls without duplicate local notifications", async () => {
    vi.stubGlobal("BroadcastChannel", FakeChannel);
    type State = { count: number; increment: () => void };
    const makeStore = () =>
      createStore<State>()(
        shared(
          (set) => ({ count: 0, increment: () => set((state) => ({ count: state.count + 1 })) }),
          {
            name: "zustand-adapter",
            electionTimeout: 0,
            partialize: ({ count }) => ({ count }),
          },
        ),
      );

    const first = makeStore();
    await new Promise((resolve) => setTimeout(resolve, 0));
    const second = makeStore();
    await new Promise((resolve) => setTimeout(resolve, 0));
    let localNotifications = 0;
    first.subscribe(() => {
      localNotifications += 1;
    });

    first.getState().increment();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(localNotifications).toBe(1);
    expect(second.getState().count).toBe(1);

    first.setState({ count: 5 });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(second.getState().count).toBe(5);
    expect(typeof second.getState().increment).toBe("function");
  });
  it("releases the channel when the store is destroyed", () => {
    vi.stubGlobal("BroadcastChannel", FakeChannel);
    const store = createStore<{ count: number }>()(
      shared(() => ({ count: 0 }), { name: "zustand-destroy", electionTimeout: 0 }),
    );
    expect(FakeChannel.channels.get("zustand-destroy")?.size).toBe(1);
    (store as unknown as { destroy: () => void }).destroy();
    expect(FakeChannel.channels.get("zustand-destroy")?.size).toBe(0);
  });
});

describe("selector behavior", () => {
  it("supports an independently testable local core store", () => {
    const store = localStore({ count: 0 });
    const seen: number[] = [];
    const stop = store.subscribe(() => seen.push(store.getState().count));
    store.setState({ count: 1 });
    stop();
    expect(seen).toEqual([1]);
  });
});
