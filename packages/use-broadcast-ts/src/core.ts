export interface BroadcastStore<T> {
  getState(): T;
  setState(next: T | ((current: T) => T)): void;
  subscribe(listener: () => void): () => void;
  destroy(): void;
}

export interface BroadcastOptions<T, P = T> {
  partialize?: (state: T) => P;
  merge?: (receivedState: P, currentState: T) => T;
  electionTimeout?: number;
  initializeOnly?: boolean;
  onLeaderChange?: (leaderId: string | null) => void;
  onPeersChange?: (peerIds: readonly string[]) => void;
}

type Envelope<P> =
  | { version: 3; type: "hello"; peerId: string; startedAt: number }
  | {
      version: 3;
      type: "state";
      peerId: string;
      startedAt: number;
      roster: readonly [string, number][];
      state: P;
    }
  | { version: 3; type: "goodbye"; peerId: string };

const VERSION = 3 as const;
// Departed peers are remembered so a stale roster cannot resurrect them. Peer ids
// are per-instance UUIDs, so a bounded window of tombstones is always enough.
const TOMBSTONE_LIMIT = 256;

function peerId(): string {
  const crypto = globalThis.crypto;
  if (crypto?.randomUUID) return crypto.randomUUID();
  if (crypto?.getRandomValues) {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
  }
  return `${Date.now()}-${Math.random()}`;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== "object") return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function defaultMerge<P, T>(receivedState: P, currentState: T): T {
  return isPlainObject(receivedState) && isPlainObject(currentState)
    ? ({ ...currentState, ...receivedState } as T)
    : (receivedState as unknown as T);
}

function supportsBroadcastChannel(): boolean {
  // Node, Deno and Bun all ship BroadcastChannel, so the constructor alone is not
  // enough: on a server every per-request store would join the same named channel
  // and leak one request's state into another request's rendered HTML.
  const isClient =
    typeof globalThis.window !== "undefined" ||
    typeof (globalThis as { WorkerGlobalScope?: unknown }).WorkerGlobalScope !== "undefined";
  return isClient && typeof globalThis.BroadcastChannel === "function";
}

function isEnvelope<P>(value: unknown): value is Envelope<P> {
  if (!isPlainObject(value) || value.version !== VERSION || typeof value.peerId !== "string") {
    return false;
  }
  if (value.type === "goodbye") return true;
  if (value.type === "hello") {
    return typeof value.startedAt === "number" && Number.isFinite(value.startedAt);
  }
  if (
    value.type !== "state" ||
    typeof value.startedAt !== "number" ||
    !Number.isFinite(value.startedAt) ||
    !Array.isArray(value.roster)
  ) {
    return false;
  }
  return value.roster.every(
    (entry) =>
      Array.isArray(entry) &&
      entry.length === 2 &&
      typeof entry[0] === "string" &&
      typeof entry[1] === "number" &&
      Number.isFinite(entry[1]),
  );
}

/** Create a local store that synchronizes through a versioned v3 BroadcastChannel. */
export function createBroadcastStore<T, P = T>(
  name: string,
  initialState: T,
  options: BroadcastOptions<T, P> = {},
): BroadcastStore<T> {
  let currentState = initialState;
  const listeners = new Set<() => void>();
  const peers = new Map<string, number>();
  const departed = new Set<string>();
  const id = peerId();
  // High-resolution birth ordering makes a newly opened page a newcomer even
  // when both pages are created within the same millisecond.
  const startedAt =
    (globalThis.performance?.timeOrigin ?? Date.now()) +
    (globalThis.performance?.now?.() ?? Math.random());
  const subscribers = () => listeners.forEach((listener) => listener());
  let leaderId: string | null = null;
  let destroyed = false;
  let electionReady = false;
  let hydrated = false;
  let electionTimer: ReturnType<typeof setTimeout> | undefined;
  let channel: BroadcastChannel | undefined;

  const notifyPeers = () => options.onPeersChange?.([...peers.keys()].sort());
  const setLeader = (next: string | null) => {
    if (leaderId === next) return;
    leaderId = next;
    options.onLeaderChange?.(next);
  };
  const leaderCandidate = () => {
    const candidates = [...peers.entries(), [id, startedAt] as const];
    candidates.sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0]));
    return candidates[0]?.[0] ?? null;
  };
  const elect = () => {
    if (!electionReady && leaderId === null) return;
    setLeader(leaderCandidate());
  };
  const bury = (peer: string) => {
    departed.delete(peer);
    departed.add(peer);
    if (departed.size > TOMBSTONE_LIMIT) {
      departed.delete(departed.values().next().value as string);
    }
  };
  // `direct` marks a peer that just spoke for itself; only relayed roster entries
  // are filtered by tombstones, so a restored page can always re-announce itself.
  const markPeer = (peer: string, peerStartedAt: number, direct = false) => {
    if (peer === id) return;
    if (direct) departed.delete(peer);
    else if (departed.has(peer)) return;
    if (peers.has(peer)) return;
    peers.set(peer, peerStartedAt);
    notifyPeers();
    elect();
  };
  const dropChannel = () => {
    // A half-broken channel left open keeps applying remote state it can never
    // answer, and would outlive destroy().
    try {
      channel?.close();
    } catch {
      /* already closed */
    }
    channel = undefined;
  };
  const post = (message: Envelope<P>) => {
    if (destroyed || !channel) return;
    try {
      channel.postMessage(message);
    } catch (error) {
      // Closed/unloading channels are explicitly safe; clone errors are API errors.
      if (
        typeof DOMException !== "undefined" &&
        error instanceof DOMException &&
        error.name === "DataCloneError"
      )
        throw error;
      if ((error as { name?: string })?.name === "DataCloneError") throw error;
      dropChannel();
    }
  };
  const snapshot = (): P =>
    options.partialize ? options.partialize(currentState) : (currentState as unknown as P);
  const roster = (): readonly [string, number][] => [...peers.entries(), [id, startedAt]];
  const sendState = () =>
    post({
      version: VERSION,
      type: "state",
      peerId: id,
      startedAt,
      roster: roster(),
      state: snapshot(),
    });
  const apply = (received: P) => {
    if (options.initializeOnly && hydrated) return;
    const next = options.merge
      ? options.merge(received, currentState)
      : defaultMerge(received, currentState);
    if (options.initializeOnly) hydrated = true;
    if (Object.is(next, currentState)) return;
    currentState = next;
    hydrated = true;
    subscribers();
  };
  const handleMessage = (event: MessageEvent<Envelope<P>>) => {
    const message = event.data;
    if (!isEnvelope<P>(message) || message.peerId === id) return;
    if (message.type === "hello") {
      markPeer(message.peerId, message.startedAt, true);
      // Only the elected incumbent answers hydration requests. Ties are resolved by UUID.
      if (leaderCandidate() === id) sendState();
    } else if (message.type === "state") {
      markPeer(message.peerId, message.startedAt, true);
      for (const [rosterPeerId, rosterStartedAt] of message.roster) {
        markPeer(rosterPeerId, rosterStartedAt);
      }
      electionReady = true;
      elect();
      apply(message.state);
    } else if (message.type === "goodbye") {
      bury(message.peerId);
      peers.delete(message.peerId);
      notifyPeers();
      elect();
    }
  };
  const connect = () => {
    if (destroyed || channel || !supportsBroadcastChannel()) return;
    channel = new globalThis.BroadcastChannel(name);
    channel.onmessage = handleMessage;
  };
  const announce = () => {
    post({ version: VERSION, type: "hello", peerId: id, startedAt });
    if (electionTimer) clearTimeout(electionTimer);
    electionTimer = setTimeout(() => {
      electionReady = true;
      elect();
      if (leaderId === id) sendState();
    }, options.electionTimeout ?? 100);
  };

  if (supportsBroadcastChannel()) {
    connect();
    announce();
  } else {
    // SSR and older runtimes retain fully functional local-store semantics.
    electionReady = true;
    setLeader(id);
  }

  const sayGoodbye = () => {
    if (!destroyed) {
      try {
        post({ version: VERSION, type: "goodbye", peerId: id });
      } catch {
        /* teardown */
      }
    }
  };
  // A frozen (bfcache) page runs no script, so it leaves every roster on hide and
  // rejoins from scratch on restore instead of lingering as an unreachable leader.
  const handlePageShow = (event: Event) => {
    if (destroyed || !(event as PageTransitionEvent).persisted) return;
    peers.clear();
    notifyPeers();
    electionReady = false;
    connect();
    announce();
  };
  if (typeof globalThis.addEventListener === "function") {
    globalThis.addEventListener("pagehide", sayGoodbye);
    globalThis.addEventListener("beforeunload", sayGoodbye);
    globalThis.addEventListener("pageshow", handlePageShow);
  }

  return {
    getState: () => currentState,
    setState: (next) => {
      if (destroyed) return;
      const value = typeof next === "function" ? (next as (current: T) => T)(currentState) : next;
      currentState = value;
      subscribers();
      if (!options.initializeOnly) sendState();
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    destroy: () => {
      if (destroyed) return;
      if (electionTimer) clearTimeout(electionTimer);
      try {
        if (channel)
          channel.postMessage({ version: VERSION, type: "goodbye", peerId: id } as Envelope<P>);
      } catch {
        /* teardown */
      }
      destroyed = true;
      dropChannel();
      if (typeof globalThis.removeEventListener === "function") {
        globalThis.removeEventListener("pagehide", sayGoodbye);
        globalThis.removeEventListener("beforeunload", sayGoodbye);
        globalThis.removeEventListener("pageshow", handlePageShow);
      }
      peers.clear();
      departed.clear();
      listeners.clear();
      setLeader(null);
    },
  };
}
