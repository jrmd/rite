import type { TrackMeta } from '../types/curriculum'

export const TRACKS: TrackMeta[] = [
  {
    id: 'core',
    title: 'Blood Core',
    shortTitle: 'Core',
    tagline: 'Zero-RC ownership, typed effects, and verified contracts.',
    description:
      'Start here if Blood is new to you. Learn storage costs, lexical views, typed effects, linear resources, and zero-RC 24-byte buffers straight from real Blood 0.0.26 code.',
    image: '/images/track-core.jpg',
    accentStamp: 'START HERE',
    outcomes: [
      'Read and write idiomatic Blood 0.0.26 syntax with no old forms',
      'Reason about Copy, affine move, linear resources, and lexical view borrows',
      'Wire capabilities with needs, fails, provide, and swap fakes in tests',
      'Use refined where types, stateful loops, pattern matching, and the blood CLI',
    ],
  },
  {
    id: 'advanced',
    title: 'Advanced Blood',
    shortTitle: 'Advanced',
    tagline: 'Concurrency, deterministic verification, zero-alloc profiling, and FFI.',
    description:
      'Go deep on systems craft: structured concurrency, stateful and wrapping layers, zero-copy binary framing, pkg/verify, SIMD, @budget, and C FFI.',
    image: '/images/track-advanced.jpg',
    recommendedAfter: 'core',
    accentStamp: 'DEEP SYSTEMS',
    outcomes: [
      'Architect Limit-style stateful and wrapping layers with capability sandboxing',
      'Write scoped concurrent tasks, channels, atomics, and race_ok workflows',
      'Test properties and finite-state models on the deterministic VM engine',
      'Enforce @budget(max_heap_allocs: 0), profile hotspots, and emit C/hot-reload libs',
    ],
  },
  {
    id: 'wasm',
    title: 'Blood in WebAssembly',
    shortTitle: 'Wasm',
    tagline: 'Compile pure Blood kernels to the browser with linear memory.',
    description:
      'Export zero-allocation Blood functions across the Wasm boundary using @c_fn, share flat buffers with JavaScript without garbage collection, and handle host differences cleanly with std.os.target().',
    image: '/images/track-wasm.jpg',
    recommendedAfter: 'core',
    accentStamp: 'BROWSER',
    outcomes: [
      'Build .wasm modules with blood build --target and keep exports lean',
      'Pass numeric slices and flat structs across linear memory with zero hidden copies',
      'Keep browser kernels pure so they stay fast, deterministic, and testable on native',
      'Drive a live fluid simulation compiled from Blood-style numeric math in the canvas',
    ],
  },
  {
    id: 'game',
    title: 'Playable Blood Game',
    shortTitle: 'Game',
    tagline: 'Data-oriented simulation, fixed timesteps, and zero-alloc ticks.',
    description:
      'A focused branch of the WebAssembly track. Structure game state as Structure-of-Arrays (SoA) buffers, isolate pure physics ticks from input and rendering, enforce allocation budgets on frame loops, and ship a playable browser build.',
    image: '/images/track-game.jpg',
    parentTrack: 'wasm',
    recommendedAfter: 'wasm',
    accentStamp: 'PLAYABLE',
    outcomes: [
      'Replace object graphs with contiguous SoA Vec buffers for cache-friendly ticks',
      'Write deterministic fixed-timestep loops with pure state transitions',
      'Guard frame logic with @budget(max_heap_allocs: 0) inside test wrappers',
      'Connect input, audio cues, and canvas rendering across a clean host seam',
    ],
  },
  {
    id: 'native',
    title: 'Native Apps & GPU UI',
    shortTitle: 'Native',
    tagline: 'Declarative desktop apps, Metal/WGSL rendering, and C/ObjC interop.',
    description:
      'Target macOS, Linux, and Windows directly with native binaries. Build declarative interfaces with ui and ui.app, keep background work safe across threads with Shared<T> and std.sync.Channel, and bridge to platform graphics APIs.',
    image: '/images/track-native.jpg',
    recommendedAfter: 'core',
    accentStamp: 'METAL / GPU',
    outcomes: [
      'Structure declarative views and message updates with ui.app.run and ui.App<Msg>',
      'Keep hit targets and accessibility nodes synchronized with declared frames',
      'Run background work with fork, Shared<T>, and mailbox delivery via std.sync.Channel',
      'Pair Blood structs with C, Metal, and WGSL headers using abi, gpu, and objc',
    ],
  },
  {
    id: 'web',
    title: 'Websites, APIs & Databases',
    shortTitle: 'Web',
    tagline: 'HTTP servers, SQLite/Postgres, and Blood WASM on Cloudflare Workers.',
    description:
      'Build fast JSON APIs and server-rendered sites with pkg/http, Artery, std.json, bsqlite, Postgres, Redis, and pkg/md. Then ship to Cloudflare Workers or Blood Supply (blood.supply) with previews, logs, and rollbacks.',
    image: '/images/track-web.jpg',
    recommendedAfter: 'core',
    accentStamp: 'HTTP / EDGE',
    outcomes: [
      'Serve HTTP/1.1, HTTP/2, SSE, and typed JSON APIs with pkg/http and std.json.Cursor',
      'Build typed Workers routes and XSS-safe HTML templates with matthewp/artery',
      'Query SQLite (bsqlite), Postgres, Redis, D1, KV, and R2 behind swappable layers',
      'Ship live previews, logs, and instant rollbacks on blood.supply or Cloudflare Workers',
    ],
  },
]
