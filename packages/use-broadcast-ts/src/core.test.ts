// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { createBroadcastStore } from "./core.js";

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

describe("createBroadcastStore", () => {
  afterEach(() => {
    FakeChannel.channels.clear();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });
  it("synchronizes and hydrates with native structured clone values", async () => {
    vi.stubGlobal("BroadcastChannel", FakeChannel);
    const first = createBroadcastStore("test", { count: 1, date: new Date(0) });
    await new Promise((resolve) => setTimeout(resolve, 0));
    const second = createBroadcastStore("test", { count: 0, date: new Date(1) });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(second.getState().count).toBe(1);
    first.setState((state) => ({ ...state, count: 2 }));
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(second.getState().count).toBe(2);
    first.destroy();
    second.destroy();
  });
  it("supports initializeOnly and partialize", async () => {
    vi.stubGlobal("BroadcastChannel", FakeChannel);
    const source = createBroadcastStore(
      "once",
      { count: 4, secret: "x" },
      { partialize: ({ count }) => ({ count }) },
    );
    const target = createBroadcastStore(
      "once",
      { count: 0, secret: "keep" },
      { initializeOnly: true, partialize: (state) => ({ count: state.count }) },
    );
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(target.getState()).toEqual({ count: 4, secret: "keep" });
    source.setState({ count: 7, secret: "y" });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(target.getState().count).toBe(4);
    source.destroy();
    target.destroy();
  });
  it("uses Zustand-compatible merge argument ordering", async () => {
    vi.stubGlobal("BroadcastChannel", FakeChannel);
    const merge = vi.fn(
      (received: { count: number }, current: { count: number; local: string }) => ({
        ...current,
        count: received.count,
        local: `${current.local}:merged`,
      }),
    );
    const source = createBroadcastStore("merge", { count: 3 });
    const target = createBroadcastStore(
      "merge",
      { count: 0, local: "kept" },
      { merge, partialize: ({ count }) => ({ count }) },
    );
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(merge).toHaveBeenCalledWith({ count: 3 }, { count: 0, local: "kept" });
    expect(target.getState()).toEqual({ count: 3, local: "kept:merged" });
    source.destroy();
    target.destroy();
  });
  it("surfaces DataCloneError while keeping local state usable", () => {
    vi.stubGlobal("BroadcastChannel", FakeChannel);
    const store = createBroadcastStore("clone", { value: 0 });
    const channel = [...FakeChannel.channels.get("clone")!][0];
    vi.spyOn(channel, "postMessage").mockImplementation(() => {
      throw new DOMException("cannot clone", "DataCloneError");
    });
    expect(() => store.setState({ value: () => 1 } as unknown as { value: number })).toThrowError(
      /cannot clone/,
    );
    expect(typeof store.getState().value).toBe("function");
    store.destroy();
  });
  it("falls back quietly without BroadcastChannel", () => {
    vi.stubGlobal("BroadcastChannel", undefined);
    const store = createBroadcastStore("ssr", 1);
    store.setState(2);
    expect(store.getState()).toBe(2);
    store.destroy();
  });
  it("ignores unversioned v2 messages", () => {
    vi.stubGlobal("BroadcastChannel", FakeChannel);
    const store = createBroadcastStore("legacy", { count: 0 });
    const channel = [...FakeChannel.channels.get("legacy")!][0];
    channel.onmessage?.({ data: { action: "change", state: { count: 99 } } } as MessageEvent);
    channel.onmessage?.({
      data: { version: 3, type: "state", peerId: "malformed" },
    } as MessageEvent);
    expect(store.getState().count).toBe(0);
    store.destroy();
  });
  it("keeps local updates safe after the browser closes the channel", () => {
    vi.stubGlobal("BroadcastChannel", FakeChannel);
    const store = createBroadcastStore("closed", 0);
    const channel = [...FakeChannel.channels.get("closed")!][0];
    channel.close();
    expect(() => store.setState(1)).not.toThrow();
    expect(store.getState()).toBe(1);
    store.destroy();
  });
  it("waits for electionTimeout before declaring a new channel leader", () => {
    vi.useFakeTimers();
    vi.stubGlobal("BroadcastChannel", FakeChannel);
    const leaders: (string | null)[] = [];
    const store = createBroadcastStore("timeout", 0, {
      electionTimeout: 25,
      onLeaderChange: (leader) => leaders.push(leader),
    });
    expect(leaders).toEqual([]);
    vi.advanceTimersByTime(24);
    expect(leaders).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(leaders).toHaveLength(1);
    expect(leaders[0]).not.toBeNull();
    store.destroy();
  });
  it("elects an incumbent and promotes the remaining peer on handoff", async () => {
    vi.stubGlobal("BroadcastChannel", FakeChannel);
    const firstLeaders: (string | null)[] = [];
    const secondLeaders: (string | null)[] = [];
    const secondRosters: string[][] = [];
    const first = createBroadcastStore("handoff", 1, {
      electionTimeout: 5,
      onLeaderChange: (id) => firstLeaders.push(id),
    });
    const second = createBroadcastStore("handoff", 2, {
      electionTimeout: 5,
      onLeaderChange: (id) => secondLeaders.push(id),
      onPeersChange: (ids) => secondRosters.push([...ids]),
    });
    await new Promise((resolve) => setTimeout(resolve, 15));
    expect(firstLeaders.some(Boolean)).toBe(true);
    expect(secondLeaders.some(Boolean)).toBe(true);
    first.destroy();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(secondLeaders.at(-1)).not.toBeNull();
    expect(secondRosters.at(-1)).toEqual([]);
    second.destroy();
  });
  it("shares the complete roster and converges after a three-peer handoff", async () => {
    vi.stubGlobal("BroadcastChannel", FakeChannel);
    const leaders = [[], [], []] as (string | null)[][];
    const rosters: string[][][] = [[], [], []];
    const stores = [0, 1, 2].map((index) =>
      createBroadcastStore("roster", index, {
        electionTimeout: 5,
        onLeaderChange: (id) => leaders[index].push(id),
        onPeersChange: (ids) => rosters[index].push([...ids]),
      }),
    );
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(rosters.every((entries) => entries.some((ids) => ids.length === 2))).toBe(true);
    stores[0].destroy();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(leaders[1].at(-1)).toBe(leaders[2].at(-1));
    stores[1].destroy();
    stores[2].destroy();
  });

  it("does not resurrect a departed peer relayed by a stale roster", () => {
    vi.stubGlobal("BroadcastChannel", FakeChannel);
    const rosters: string[][] = [];
    const store = createBroadcastStore("tombstone", 0, {
      electionTimeout: 5,
      onPeersChange: (ids) => rosters.push([...ids]),
    });
    const channel = [...FakeChannel.channels.get("tombstone")!][0];
    const deliver = (data: unknown) => channel.onmessage?.({ data } as MessageEvent);
    deliver({ version: 3, type: "hello", peerId: "ghost", startedAt: 0 });
    expect(rosters.at(-1)).toEqual(["ghost"]);
    deliver({ version: 3, type: "goodbye", peerId: "ghost" });
    expect(rosters.at(-1)).toEqual([]);
    deliver({
      version: 3,
      type: "state",
      peerId: "other",
      startedAt: 1,
      roster: [
        ["ghost", 0],
        ["other", 1],
      ],
      state: 0,
    });
    expect(rosters.at(-1)).toEqual(["other"]);
    store.destroy();
  });
  it("closes a channel that can no longer post", () => {
    vi.stubGlobal("BroadcastChannel", FakeChannel);
    const store = createBroadcastStore("broken", 0);
    const channel = [...FakeChannel.channels.get("broken")!][0];
    vi.spyOn(channel, "postMessage").mockImplementation(() => {
      throw new DOMException("closed", "InvalidStateError");
    });
    store.setState(1);
    expect(channel.closed).toBe(true);
    expect(store.getState()).toBe(1);
    store.destroy();
  });
  it("leaves and rejoins the channel around a bfcache restore", async () => {
    vi.stubGlobal("BroadcastChannel", FakeChannel);
    const store = createBroadcastStore("bfcache", 0, { electionTimeout: 5 });
    const observer = new FakeChannel("bfcache");
    const seen: { type: string; peerId: string }[] = [];
    observer.onmessage = (event) => seen.push(event.data as { type: string; peerId: string });
    const transition = (type: string) =>
      window.dispatchEvent(Object.assign(new Event(type), { persisted: true }));

    transition("pagehide");
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(seen.at(-1)?.type).toBe("goodbye");

    transition("pageshow");
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(seen.at(-1)?.type).toBe("hello");
    expect(seen.at(-1)?.peerId).toBe(seen.at(-2)?.peerId);
    observer.close();
    store.destroy();
  });
});
