// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { createBroadcastStore } from "./core.js";

class FakeChannel {
  static channels = new Map<string, Set<FakeChannel>>();
  onmessage: ((event: MessageEvent) => void) | null = null;
  constructor(public name: string) {
    FakeChannel.channels.set(name, new Set(FakeChannel.channels.get(name)).add(this));
  }
  postMessage(data: unknown) {
    for (const channel of FakeChannel.channels.get(this.name) ?? [])
      if (channel !== this) queueMicrotask(() => channel.onmessage?.({ data } as MessageEvent));
  }
  close() {
    FakeChannel.channels.get(this.name)?.delete(this);
  }
}

describe("server rendering", () => {
  afterEach(() => {
    FakeChannel.channels.clear();
    vi.unstubAllGlobals();
  });

  it("never joins a channel without a client global, even when BroadcastChannel exists", async () => {
    // Node, Deno and Bun all expose BroadcastChannel; per-request stores must stay isolated.
    expect(typeof globalThis.window).toBe("undefined");
    vi.stubGlobal("BroadcastChannel", FakeChannel);

    const request = createBroadcastStore("ssr-isolation", { count: 1 });
    const otherRequest = createBroadcastStore("ssr-isolation", { count: 0 });
    request.setState({ count: 9 });
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(FakeChannel.channels.size).toBe(0);
    expect(otherRequest.getState()).toEqual({ count: 0 });
    expect(request.getState()).toEqual({ count: 9 });
    request.destroy();
    otherRequest.destroy();
  });
});
