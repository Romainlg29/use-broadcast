# Migrating from v2 to v3

- Use ESM imports and the explicit subpaths. The package root no longer exports the old hook or Zustand middleware.
- Construct a store with `createBroadcastStore(name, initialState, options)`, including a required channel name.
- React now has a `useState`-style API: `useBroadcast(name, initialState, options?)` returns `[state, setState]` and owns its store automatically.
- Vue, Angular, and Svelte adapters also accept the channel name and initial state directly. Use `broadcastSignal` in Angular and `broadcastStore` in Svelte.
- Transport uses native structured cloning; remove action functions with `partialize`.
- `merge` arguments are `(receivedState, currentState)`.
- `mainTimeout`/`unsync`/`onBecomeMain`/`onTabsChange` become `electionTimeout`/`initializeOnly`/`onLeaderChange`/`onPeersChange`.
- v2 unversioned messages are ignored by the v3 protocol. CommonJS consumers must migrate to ESM.
