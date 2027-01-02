import type { Lesson } from '../types/curriculum'

export const ADVANCED_TRACK: Lesson[] = [
  // =========================================================================
  // 1. Storage Costs: buf<T>, str SSO & view str
  // =========================================================================
  {
    id: 'adv-storage-costs',
    track: 'advanced',
    moduleTitle: 'Memory & Layouts',
    order: 1,
    title: 'Storage Costs: buf<T>, str SSO & view str',
    summary:
      'Think in types -> bytes -> guarantees. Measure size_of and align_of, distinguish 23-byte inline str from heap storage, inspect 24-byte buf<T>, and slice text without allocating via view str.',
    durationMin: 7,
    xp: 100,
    concepts: [
      'size_of / align_of',
      'buf<T> (24B)',
      'str SSO (23B inline)',
      'view str slicing',
    ],
    sections: [
      {
        kind: 'prose',
        heading: 'Types -> bytes -> guarantees',
        body: [
          'Read every Blood declaration in three steps: the type you wrote, the bytes it moves or allocates, and the guarantee those bytes buy you. Because Blood uses zero reference counting and zero hidden copy-on-write, memory costs stay visible in the type itself.',
          'On 64-bit targets, `buf<T>` is a 24-byte header `{ ptr, len, cap }` owning one heap allocation, and `Vec<T>` wraps one `buf<T>`. A `str` is also 24 bytes: up to 23 UTF-8 bytes live inline (small-string optimization, SSO) with zero heap traffic, and anything longer allocates a heap buffer.',
        ],
      },
      {
        kind: 'table',
        title: '64-bit storage costs at a glance',
        headers: ['Type', 'Size (64-bit)', 'Heap Traffic', 'Best Use'],
        rows: [
          ['`buf<T>`', '24 bytes (`{ ptr, len, cap }`)', 'One owned allocation when `cap > 0`', 'Low-level contiguous buffer backing `Vec<T>` and `Box<T>`'],
          ['`str` (<= 23 bytes)', '24 bytes (inline SSO)', '0 allocations; `.clone()` copies 24 bytes', 'Short keys, tags, enum labels, status codes'],
          ['`str` (> 23 bytes)', '24 bytes header + heap buffer', '1 owned allocation; `.clone()` copies bytes', 'Longer text; borrow as `view str` or `[u8]` to avoid copies'],
          ['`view str`', '16 bytes (`{ ptr, len }`)', '0 allocations; borrowed slice', 'Zero-alloc sub-slicing and read-only text inspection'],
        ],
      },
      {
        kind: 'code',
        title: 'Measuring sizes and slicing without allocating',
        filename: 'src/storage_costs.blood',
        verify: true,
        code: `namespace adv.storage_costs

pub fn tail_after_prefix(line: str, prefix_len: u64) -> view str {
    let tail: view str = line[prefix_len..]
    tail
}

pub fn describe_headers() -> (u64, u64, u64) {
    let str_sz = std.mem.size_of<str>()
    let buf_sz = std.mem.size_of<buf<u8>>()
    let vec_al = std.mem.align_of<Vec<u8>>()
    (str_sz, buf_sz, vec_al)
}

test "zero-RC header sizes and view str slicing" {
    let (str_sz, buf_sz, vec_al) = describe_headers()
    assert str_sz == 24
    assert buf_sz == 24
    assert vec_al == 8

    // 23 bytes stays inline (SSO); slicing with view str never allocates.
    let header = "GET /v1/deployments/active-release HTTP/1.1"
    let path: view str = tail_after_prefix(header, 4)
    assert path.starts_with("/v1/deployments/")
}`,
        caption: 'Pin layout assumptions with `std.mem.size_of<T>()` and `align_of<T>()` right in your tests.',
        highlights: [
          { line: 4, note: 'Annotating `: view str` tells Blood to emit a borrowed slice instead of allocating an owned `str`.' },
          { line: 9, note: '`std.mem.size_of<T>()` and `align_of<T>()` let tests assert exact byte budgets.' },
          { line: 23, note: 'Even when the slice exceeds the 23-byte SSO limit, `view str` borrows straight from `header`.' },
        ],
      },
      {
        kind: 'compare',
        title: 'Zero-alloc string slicing',
        avoidLabel: 'Avoid: unannotated slice past 23 bytes',
        avoid: `// May synthesize an owned str and allocate if slice > 23 bytes
let tail = header[4..]`,
        preferLabel: 'Prefer: explicit view str annotation',
        prefer: `// Guaranteed zero-alloc borrowed view
let tail: view str = header[4..]`,
        note: 'When you only need to inspect a substring, annotate `: view str` so Blood never allocates a fresh heap buffer.',
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'adv-storage-q1',
        prompt: 'On a 64-bit host, how large is a `str` value inline, and up to how many UTF-8 bytes does it hold without a heap allocation?',
        options: [
          '16 bytes total, up to 15 bytes inline.',
          '24 bytes total, up to 23 bytes inline.',
          '32 bytes total, up to 31 bytes inline.',
          '24 bytes total, always heap-allocated for any non-empty string.',
        ],
        answerIndex: 1,
        explanation: 'A `str` is 24 bytes on 64-bit targets (matching `buf<T>`), using 1 byte for inline length/tag and storing up to 23 UTF-8 bytes inline with zero heap traffic.',
      },
      {
        kind: 'fix',
        id: 'adv-storage-q2',
        prompt: 'Fix this helper so it returns a zero-allocation borrowed slice instead of allocating an owned `str`, and uses dotted `std.mem` calls.',
        brokenCode: `pub fn rest(s: str) -> str {
    let n = std::mem::size_of<str>()
    if s.len() <= n { return "" }
    let tail = s[4..]
    tail
}`,
        hint: 'Replace `::` with `.`, change the return type to `view str`, and annotate `let tail: view str = s[4..]`.',
        solutionCode: `pub fn rest(s: str) -> view str {
    let n = std.mem.size_of<str>()
    if s.len() <= n { return "" }
    let tail: view str = s[4..]
    tail
}`,
        explanation: 'Dotted paths (`std.mem.size_of<str>()`) are required in Blood, and `: view str` guarantees zero-alloc borrowed slicing even beyond 23 bytes.',
        mustInclude: ['-> view str', 'std.mem.size_of<str>()', 'let tail: view str = s[4..]'],
        mustExclude: ['::'],
      },
    ],
    challenge: {
      title: 'Assert storage sizes and slice a request line',
      goal: 'Write `strip_scheme(url: str) -> view str` that returns `url[8..]` as a borrowed `view str` when `url.starts_with("https://")` (otherwise `url`), and a test verifying `size_of<str>() == 24`, `size_of<buf<u8>>() == 24`, and `strip_scheme`.',
      starterCode: `namespace adv.storage_lab

pub fn strip_scheme(url: str) -> view str {
    // TODO: borrow url[8..] as view str when url starts with "https://"
    url
}

test "storage sizes and zero-alloc strip" {
    assert std.mem.size_of<str>() == 24
    assert std.mem.size_of<buf<u8>>() == 24
    let host: view str = strip_scheme("https://blood-lang.example/docs/storage")
    assert host == "blood-lang.example/docs/storage"
}`,
      solutionCode: `namespace adv.storage_lab

pub fn strip_scheme(url: str) -> view str {
    if url.starts_with("https://") {
        let rest: view str = url[8..]
        return rest
    }
    url
}

test "storage sizes and zero-alloc strip" {
    assert std.mem.size_of<str>() == 24
    assert std.mem.size_of<buf<u8>>() == 24
    let host: view str = strip_scheme("https://blood-lang.example/docs/storage")
    assert host == "blood-lang.example/docs/storage"
}`,
      cliCommand: 'blood test src/storage_lab.blood',
      verifyHints: [
        'Annotate `let rest: view str = url[8..]` so the slice stays borrowed.',
        'Slicing at byte index 8 is safe after `starts_with("https://")` because ASCII characters are 1 byte each.',
      ],
    },
  },

  // =========================================================================
  // 2. @repr, @align(128), f16 & CachePadded<T>
  // =========================================================================
  {
    id: 'adv-repr-align',
    track: 'advanced',
    moduleTitle: 'Memory & Layouts',
    order: 2,
    title: '@repr, @align(128), f16 & CachePadded<T>',
    summary:
      'Pin exact ABI and memory layouts with @repr(C), @repr(transparent), and @repr(uN), pack half-precision floats with f16, and prevent cross-core false sharing with @align(128) and CachePadded<T>.',
    durationMin: 7,
    xp: 100,
    concepts: [
      '@repr(C | transparent | uN)',
      'f16',
      '@align(128)',
      'std.sync.CachePadded<T>',
    ],
    sections: [
      {
        kind: 'prose',
        heading: 'Pinning ABI layouts and isolating cache lines',
        body: [
          'When structs cross C boundaries, GPU buffers, or binary wire headers, you cannot rely on default compiler field reordering. Use `@repr(C)` for C field order and padding, `@repr(transparent)` for zero-cost single-field wrappers, and `@repr(u8)` (or `@repr(C, u8)` for payload enums) for fixed-width discriminants.',
          'To cut memory bandwidth in half for weights or HDR channels, store half-precision floats in 2-byte `f16` fields. For contended multi-core slots, isolate them on separate 128-byte cache-line pairs using `@align(128)` or `std.sync.CachePadded<T>`.',
        ],
      },
      {
        kind: 'table',
        title: 'Layout attributes and compact primitives',
        headers: ['Type / Attribute', 'Size / Align', 'Best Use'],
        rows: [
          ['`f16`', '2 bytes, align 2', 'Compact sensor readings, ML weights, GPU vertex attributes'],
          ['`@repr(C)` struct', 'Field sum + C padding', 'C FFI structs, binary headers, GPU uniform blocks'],
          ['`@repr(transparent)`', 'Exact size & align of single field', 'Strong IDs (`PacketId`) and FFI handles passed by value'],
          ['`@repr(uN)` / `@repr(C, uN)`', '`uN` tag (+ aligned payload)', 'Fixed-width wire tags and C/Metal tagged unions'],
          ['`@align(128)` / `CachePadded<T>`', 'Aligned to >= 128 bytes', 'Eliminating false sharing on x86-64 and Apple Silicon'],
        ],
      },
      {
        kind: 'code',
        title: 'Exact ABI structs, f16 packing, and 128-byte alignment',
        filename: 'src/repr_align.blood',
        verify: true,
        code: `namespace adv.repr_align

/// Strong handle wrapper with the exact ABI of u64.
@repr(transparent)
@derive(Copy, Eq)
pub struct PacketId {
    raw: u64
}

/// Shared with C or GPU shaders: 4B + 2B + 2B = 8 bytes with zero tail padding.
@repr(C)
@derive(Copy)
pub struct SampleHeader {
    id: u32
    flags: u16
    gain: f16
}

/// Tagged enum with a fixed 1-byte discriminant.
@repr(u8)
@derive(Copy, Eq)
pub enum WireTag {
    Ping = 1
    Data = 2
    Close = 3
}

/// Separates two hot counters across 128-byte cache-line pairs.
pub struct DualCounters {
    rx: std.sync.CachePadded<std.sync.Atomic<u64>>
    tx: std.sync.CachePadded<std.sync.Atomic<u64>>
}

@align(128)
pub struct AlignedSlot {
    seq: u64
}

test "repr and alignment guarantees" {
    assert std.mem.size_of<PacketId>() == 8
    assert std.mem.size_of<SampleHeader>() == 8
    assert std.mem.size_of<WireTag>() == 1
    assert std.mem.align_of<AlignedSlot>() == 128
    assert std.mem.align_of<std.sync.CachePadded<u64>>() >= 128
}`,
        caption: 'Never put `Clone` inside `@derive(...)` in Blood—structural `.clone()` is built in.',
        highlights: [
          { line: 4, note: '`@repr(transparent)` preserves the exact size, alignment, and by-value ABI of `u64`.' },
          { line: 11, note: '`u32` (4B) + `u16` (2B) + `f16` (2B) packs cleanly into 8 bytes under `@repr(C)`.' },
          { line: 20, note: '`@repr(u8)` constrains the enum tag to 1 byte.' },
          { line: 30, note: '`std.sync.CachePadded<T>` keeps hot producer/consumer fields off the same cache line.' },
        ],
      },
      {
        kind: 'callout',
        tone: 'tip',
        title: 'Why 128 bytes instead of 64?',
        body: 'On x86-64 CPUs with adjacent-line spatial prefetching and Apple Silicon (where L1 cache lines are 128 bytes), 64-byte padding can still suffer false sharing. `@align(128)` and `std.sync.CachePadded<T>` isolate contended fields on both architectures.',
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'adv-repr-q1',
        prompt: 'Why does Blood recommend `@align(128)` or `std.sync.CachePadded<T>` rather than 64-byte alignment for contended multi-core counters?',
        options: [
          'Because `u64` requires 128-byte alignment on 64-bit targets.',
          'Because Apple Silicon uses 128-byte cache lines and x86-64 spatial prefetchers fetch adjacent 64-byte line pairs.',
          'Because `@align(64)` is a syntax error in Blood.',
          'Because `CachePadded<T>` allocates each field on the heap.',
        ],
        answerIndex: 1,
        explanation: '128-byte alignment prevents false sharing on both Apple Silicon (128B L1 lines) and x86-64 (adjacent-line prefetch pairs).',
      },
      {
        kind: 'fix',
        id: 'adv-repr-q2',
        prompt: 'Fix this C-ABI struct and counter pair: remove the invalid `Clone` derive, add C layout representation, and isolate both counters from false sharing.',
        brokenCode: `@derive(Copy, Clone)
pub struct Header {
    id: u32
    tag: u16
    scale: f16
}

pub struct Counters {
    hits: std.sync.Atomic<u64>
    misses: std.sync.Atomic<u64>
}`,
        hint: 'Add `@repr(C)` to `Header`, remove `Clone` from `@derive`, and wrap each atomic in `std.sync.CachePadded<...>`.',
        solutionCode: `@repr(C)
@derive(Copy)
pub struct Header {
    id: u32
    tag: u16
    scale: f16
}

pub struct Counters {
    hits: std.sync.CachePadded<std.sync.Atomic<u64>>
    misses: std.sync.CachePadded<std.sync.Atomic<u64>>
}`,
        explanation: '`.clone()` is built in and must not appear in `@derive`. `@repr(C)` stabilizes C/GPU field layout, and `CachePadded<T>` prevents cross-core false sharing.',
        mustInclude: ['@repr(C)', '@derive(Copy)', 'CachePadded'],
        mustExclude: ['Clone'],
      },
    ],
    challenge: {
      title: 'Pack a C-ABI telemetry header and transparent ID',
      goal: 'Define `@repr(transparent) @derive(Copy, Eq) pub struct SensorId { raw: u64 }`, `@repr(C) @derive(Copy) pub struct Reading { id: u32, kind: u16, value: f16 }`, and `@align(128) pub struct CounterSlot { total: u64 }`, then assert their sizes and alignment.',
      starterCode: `namespace adv.repr_lab

// TODO: add @repr(transparent)
@derive(Copy, Eq)
pub struct SensorId {
    raw: u64
}

// TODO: add @repr(C) so size_of<Reading>() == 8
@derive(Copy)
pub struct Reading {
    id: u32
    kind: u16
    value: f16
}

// TODO: add @align(128)
pub struct CounterSlot {
    total: u64
}

test "packed telemetry layout" {
    assert std.mem.size_of<SensorId>() == 8
    assert std.mem.size_of<Reading>() == 8
    assert std.mem.align_of<CounterSlot>() == 128
}`,
      solutionCode: `namespace adv.repr_lab

@repr(transparent)
@derive(Copy, Eq)
pub struct SensorId {
    raw: u64
}

@repr(C)
@derive(Copy)
pub struct Reading {
    id: u32
    kind: u16
    value: f16
}

@align(128)
pub struct CounterSlot {
    total: u64
}

test "packed telemetry layout" {
    assert std.mem.size_of<SensorId>() == 8
    assert std.mem.size_of<Reading>() == 8
    assert std.mem.align_of<CounterSlot>() == 128
}`,
      cliCommand: 'blood test src/repr_lab.blood',
      verifyHints: [
        '`@repr(transparent)` guarantees `SensorId` has the exact size and alignment of `u64`.',
        'Under `@repr(C)`, `u32` + `u16` + `f16` packs tightly into 8 bytes.',
        '`@align(128)` raises `align_of<CounterSlot>()` to 128.',
      ],
    },
  },

  // =========================================================================
  // 3. Columnar Storage with @derive(std.SoA)
  // =========================================================================
  {
    id: 'adv-soa-columns',
    track: 'advanced',
    moduleTitle: 'Memory & Layouts',
    order: 3,
    title: 'Columnar Storage with @derive(std.SoA)',
    summary:
      'Transpose hot entity arrays from Array-of-Structs to Structure-of-Arrays using @derive(std.SoA) so streaming loops touch only the columns they update.',
    durationMin: 6,
    xp: 90,
    concepts: [
      '@derive(std.SoA)',
      'T.SoA companion container',
      'Column views (view_of / view_of_mut)',
      'L1 cache bandwidth',
    ],
    sections: [
      {
        kind: 'prose',
        heading: 'From Array-of-Structs to @derive(std.SoA)',
        body: [
          'Packing a single struct tightly helps, yet a loop updating only one field across 50,000 records still wastes cache bandwidth pulling unused sibling fields into L1. Adding `@derive(Copy, std.SoA)` generates a companion `T.SoA` container that stores each field in its own contiguous `Vec`.',
          '`T.SoA` provides `with_capacity`, `push`, `swap_remove`, `get_view`, and column views (`view_of()` / `view_of_mut()`). Inside the defining namespace, you read and mutate field columns directly so the hardware prefetcher and auto-vectorizer stream tightly packed scalars.',
        ],
      },
      {
        kind: 'code',
        title: 'Column-oriented ticks with @derive(std.SoA)',
        filename: 'src/particles.blood',
        verify: true,
        code: `namespace adv.particles

@derive(Copy, std.SoA)
pub struct Probe {
    x: f32
    y: f32
    vx: f32
    temp: f16
}

pub fn step_x(mut probes: Probe.SoA, dt: f32) {
    let xs = probes.x.view_of_mut()
    let vxs = probes.vx.view_of()
    for i in 0..xs.len() {
        xs[i] += vxs[i] * dt
    }
}

test "SoA updates only x and vx columns" {
    let p = Probe.SoA.with_capacity(16)
    p.push(Probe { x: 1.0, y: 9.0, vx: 2.0, temp: 20.0.to_f16() })
    step_x(mut p, 0.5)
    assert p.x[0] == 2.0
    assert p.y[0] == 9.0
}`,
        caption: 'During `step_x`, the `y` and `temp` columns never enter L1 cache.',
        highlights: [
          { line: 3, note: '`@derive(Copy, std.SoA)` generates `Probe.SoA` with one contiguous `Vec` per field.' },
          { line: 12, note: 'Field columns (`probes.x`, `probes.vx`) are accessed directly inside the defining namespace.' },
          { line: 15, note: 'Only `x` and `vx` touch cache lines, maximizing streaming throughput.' },
        ],
      },
      {
        kind: 'compare',
        title: 'Streaming a single field across 50,000 records',
        avoidLabel: 'Avoid: AoS loop pulling cold fields into L1',
        avoid: `// Every iteration loads y and temp alongside x and vx
for i in 0..probes.len() {
    probes[i].x += probes[i].vx * dt
}`,
        preferLabel: 'Prefer: SoA column views for hot passes',
        prefer: `// Touches only contiguous x and vx slices
let xs = probes.x.view_of_mut()
let vxs = probes.vx.view_of()
for i in 0..xs.len() {
    xs[i] += vxs[i] * dt
}`,
        note: 'Use `Vec<T>` when you almost always read every field of one record at random indices; switch to `T.SoA` for bulk columnar passes.',
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'adv-soa-q1',
        prompt: 'What does `@derive(Copy, std.SoA)` generate for a struct `Probe`?',
        options: [
          'A single packed byte buffer storing `Probe` fields interleaved.',
          'A companion `Probe.SoA` container with one contiguous `Vec` per struct field.',
          'A hash map keyed by field name.',
          'A lock-free ring buffer of `Probe` values.',
        ],
        answerIndex: 1,
        explanation: '`@derive(std.SoA)` generates `Probe.SoA`, storing each field in its own contiguous `Vec` so columnar passes only load the fields they touch.',
      },
      {
        kind: 'fix',
        id: 'adv-soa-q2',
        prompt: 'Fix this SoA declaration and column update: remove `Clone` from `@derive`, add `std.SoA`, and use `view_of_mut()` to update the `t` column.',
        brokenCode: `@derive(Copy, Clone)
pub struct Sample {
    t: f32
    v: f32
}

pub fn shift_t(mut s: Sample.SoA, dt: f32) {
    let ts = s.t.view_of()
    for i in 0..ts.len() {
        ts[i] += dt
    }
}`,
        hint: 'Replace `Clone` with `std.SoA` in `@derive`, and call `s.t.view_of_mut()` for mutable column access.',
        solutionCode: `@derive(Copy, std.SoA)
pub struct Sample {
    t: f32
    v: f32
}

pub fn shift_t(mut s: Sample.SoA, dt: f32) {
    let ts = s.t.view_of_mut()
    for i in 0..ts.len() {
        ts[i] += dt
    }
}`,
        explanation: 'Blood has built-in `.clone()` (never `@derive(Clone)`), uses `@derive(std.SoA)` to synthesize `Sample.SoA`, and requires `view_of_mut()` to mutate elements in place.',
        mustInclude: ['@derive(Copy, std.SoA)', 'view_of_mut()'],
        mustExclude: ['Clone', 's.t.view_of()'],
      },
    ],
    challenge: {
      title: 'Advance timestamps in a columnar Sample.SoA',
      goal: 'Define `@derive(Copy, std.SoA) pub struct Sample { t: f32, v: f32 }`, implement `advance_time(mut samples: Sample.SoA, dt: f32)` touching only `samples.t`, and verify in a test that `t` updates while `v` stays unchanged.',
      starterCode: `namespace adv.soa_lab

// TODO: derive Copy and std.SoA
pub struct Sample {
    t: f32
    v: f32
}

pub fn advance_time(mut samples: Sample.SoA, dt: f32) {
    // TODO: mutate only samples.t via view_of_mut()
    let _ = samples
    let _ = dt
}

test "advance_time updates only t" {
    let s = Sample.SoA.with_capacity(4)
    s.push(Sample { t: 0.0, v: 42.0 })
    advance_time(mut s, 0.25)
    assert s.t[0] == 0.25
    assert s.v[0] == 42.0
}`,
      solutionCode: `namespace adv.soa_lab

@derive(Copy, std.SoA)
pub struct Sample {
    t: f32
    v: f32
}

pub fn advance_time(mut samples: Sample.SoA, dt: f32) {
    let ts = samples.t.view_of_mut()
    for i in 0..ts.len() {
        ts[i] += dt
    }
}

test "advance_time updates only t" {
    let s = Sample.SoA.with_capacity(4)
    s.push(Sample { t: 0.0, v: 42.0 })
    advance_time(mut s, 0.25)
    assert s.t[0] == 0.25
    assert s.v[0] == 42.0
}`,
      cliCommand: 'blood test src/soa_lab.blood',
      verifyHints: [
        'Add `@derive(Copy, std.SoA)` above `pub struct Sample`.',
        'Call `samples.t.view_of_mut()` and add `dt` in a `for i in 0..ts.len()` loop.',
      ],
    },
  },

  // =========================================================================
  // 4. Stateful Layers, LIFO defer & Limit
  // =========================================================================
  {
    id: 'adv-stateful-layers',
    track: 'advanced',
    moduleTitle: 'Effect Architecture',
    order: 4,
    title: 'Stateful Layers, LIFO defer & Limit',
    summary:
      'Evolve a hard-coded threshold into service Limit, implement stateless layers (Limit.Small / Limit.Large), and build a stateful layer with let bindings, constructor params, and LIFO defer cleanup.',
    durationMin: 7,
    xp: 100,
    concepts: [
      'service Limit',
      'Limit.Small / Limit.Large',
      'Stateful layer + let + LIFO defer',
      'layer_captures_borrow',
    ],
    sections: [
      {
        kind: 'prose',
        heading: 'From pure constant to stateful service layers',
        body: [
          'The `Limit` progression shows how Blood decouples policy from authority. Start with a pure helper (`fits`), extract `service Limit` so callers ask for `needs { Limit }` without choosing the source, and provide stateless layers (`Limit.Small`, `Limit.Large`) following the `Service.Impl` naming law.',
          'When a layer needs startup I/O or state—such as reading a file once when `provide` enters—bind values with `let` inside the layer body and register cleanup with `defer`. `provide` tears down stateful bindings in reverse order (LIFO) on exit.',
        ],
      },
      {
        kind: 'code',
        title: 'Stateless and stateful Limit layers with LIFO defer',
        filename: 'src/limit_stateful.blood',
        verify: true,
        code: `namespace adv.limit_stateful

pub service Limit {
    fn max() -> u64
}

pub fn fits(m: str) -> bool needs { Limit } {
    m.len() <= Limit.max()
}

pub layer Limit.Small: Limit {
    fn max() -> u64 { 16 }
}

pub layer Limit.Large: Limit {
    fn max() -> u64 { 1024 }
}

priv fn log_close(tag: str) {
    let _ = tag
}

pub layer Limit.FromSetting(path: str): Limit needs { std.sys.Fs } fails { std.sys.IoError, std.Malformed, std.Overflow } {
    let raw = std.sys.Fs.read_text(path)?
    let parsed = std.num.parse_u64(raw.trim())?
    defer log_close("limit-setting-closed")
    fn max() -> u64 { parsed }
}

test "stateless Limit layers swap cleanly" {
    provide { Limit.Small } {
        assert fits("hello")
        assert !fits("this message is well over sixteen bytes")
    }
    provide { Limit.Large } {
        assert fits("this message is well over sixteen bytes")
    }
}`,
        caption: 'No trailing `;` on service op signatures, and `-> ReturnType` always comes before `needs`/`fails`.',
        highlights: [
          { line: 4, note: 'Service ops omit trailing `;` in Blood 0.0.30.' },
          { line: 11, note: 'Single-service layers use `Service.Impl` naming so `provide { Limit.Small }` reads cleanly bare.' },
          { line: 23, note: 'Stateful layers may declare `needs`, `fails`, and `view`/`move` constructor params (never `mut`).' },
          { line: 26, note: 'A layer `defer` is one direct non-generic call with no nested call arguments; it runs LIFO on `provide` exit.' },
        ],
      },
      {
        kind: 'compare',
        title: 'Layer constructor hygiene',
        avoidLabel: 'Avoid: mut borrow capture and Host everywhere',
        avoid: `// Rejected: layer_captures_borrow
layer Limit.Live(mut cfg: Config): Limit {
    fn max() -> u64 { cfg.limit }
}

// Over-broad authority for a helper that only reads a file
pub fn read_limit(path: str) -> str needs { std.sys.Host } {
    std.sys.Fs.read_text(path) ?? "16"
}`,
        preferLabel: 'Prefer: view/move state and narrow services',
        prefer: `// Read-only borrow or move ownership
layer Limit.Live(cfg: Config): Limit {
    fn max() -> u64 { cfg.limit }
}

// Request only std.sys.Fs
pub fn read_limit(path: str) -> str needs { std.sys.Fs } {
    std.sys.Fs.read_text(path) ?? "16"
}`,
        note: 'Reserve `std.sys.Host` for `main` and root entry points. Helpers should declare the narrowest `std.sys.*` service they use.',
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'adv-stateful-q1',
        prompt: 'Which constructor parameter mode is forbidden on a Blood `layer` declaration?',
        options: [
          'Read-only borrow (`x: Config`)',
          'Exclusive mutable borrow (`mut x: Config`)',
          'Owned transfer (`move x: Config`)',
          'Plain `Copy` scalar (`n: u64`)',
        ],
        answerIndex: 1,
        explanation: 'A layer cannot capture a `mut` borrow (`layer_captures_borrow`). Pass a read/`view` borrow or transfer ownership with `move`.',
        errorCode: 'layer_captures_borrow',
      },
      {
        kind: 'fix',
        id: 'adv-stateful-q2',
        prompt: 'Fix this layer and helper: remove the forbidden `mut` constructor capture, put `-> bool` before `needs`, and write `Limit.Small` bare in `provide`.',
        brokenCode: `pub layer Limit.Fixed(mut n: u64): Limit {
    fn max() -> u64 { n }
}

pub fn fits(m: str) needs { Limit } -> bool {
    m.len() <= Limit.max()
}

test "fixed limit" {
    provide { Limit = Limit.Small } {
        assert fits("ok")
    }
}`,
        hint: 'Drop `mut` from `n: u64`, move `-> bool` before `needs { Limit }`, and remove `Limit =` in `provide`.',
        solutionCode: `pub layer Limit.Fixed(n: u64): Limit {
    fn max() -> u64 { n }
}

pub fn fits(m: str) -> bool needs { Limit } {
    m.len() <= Limit.max()
}

test "fixed limit" {
    provide { Limit.Small } {
        assert fits("ok")
    }
}`,
        explanation: 'Layer params cannot be `mut`, `-> ReturnType` always precedes `needs`/`fails`, and single-service layers are passed bare inside `provide`.',
        errorCode: 'layer_captures_borrow',
        mustInclude: ['Limit.Fixed(n: u64)', '-> bool needs { Limit }', 'provide { Limit.Small }'],
        mustExclude: ['mut n', 'needs { Limit } ->', 'Limit = Limit.Small'],
      },
    ],
    challenge: {
      title: 'Implement a parameterized Limit.Base layer',
      goal: 'Define `service Limit` with `fn max() -> u64`, a `fits(m: str) -> bool needs { Limit }` helper, and a parameterized `layer Limit.Base(n: u64): Limit` with a `defer` cleanup hook, then verify `Limit.Base(4)` in a test.',
      starterCode: `namespace adv.stateful_lab

pub service Limit {
    fn max() -> u64
}

pub fn fits(m: str) -> bool needs { Limit } {
    m.len() <= Limit.max()
}

// TODO: define Limit.Base(n: u64) with a direct defer call

test "base limit" {
    provide { Limit.Base(4) } {
        assert fits("good")
        assert !fits("too long")
    }
}`,
      solutionCode: `namespace adv.stateful_lab

pub service Limit {
    fn max() -> u64
}

pub fn fits(m: str) -> bool needs { Limit } {
    m.len() <= Limit.max()
}

priv fn on_exit(n: u64) {
    let _ = n
}

pub layer Limit.Base(n: u64): Limit {
    defer on_exit(n)
    fn max() -> u64 { n }
}

test "base limit" {
    provide { Limit.Base(4) } {
        assert fits("good")
        assert !fits("too long")
    }
}`,
      cliCommand: 'blood test src/stateful_lab.blood',
      verifyHints: [
        'Keep `defer on_exit(n)` as a single direct non-generic function call.',
        'Do not put a trailing `;` on `fn max() -> u64` inside `service Limit`.',
      ],
    },
  },

  // =========================================================================
  // 5. Wrapping Layers, Stacking Order & MemFs
  // =========================================================================
  {
    id: 'adv-wrapping-layers',
    track: 'advanced',
    moduleTitle: 'Effect Architecture',
    order: 5,
    title: 'Wrapping Layers, Stacking Order & MemFs',
    summary:
      'Compose decorators with wrapping layers (Limit.Twice, Limit.Capped), master left-to-right parameterized stacking order, and test file-backed layers offline by swapping std.sys.MemFs.',
    durationMin: 7,
    xp: 100,
    concepts: [
      'Wrapping layer (S needs { S })',
      'Stacking order (parameterized vs bare)',
      'Trailing .. forwarding',
      'std.sys.MemFs',
    ],
    sections: [
      {
        kind: 'prose',
        heading: 'Decorating services and testing offline with MemFs',
        body: [
          'A wrapping layer implements service `S` while also listing `S` in its `needs` row—for example `layer Limit.Twice: Limit needs { Limit }`. Inside its ops, calls to `Limit.max()` delegate to whichever base `Limit` layer sits beneath it, and a trailing `..` forwards any omitted ops automatically.',
          'Because `provide { ... }` topologically sorts distinct-service dependencies, you can swap `std.sys.MemFs` into the exact same `provide` stack during tests. `Limit.FromSetting` reads from memory instead of touching disk with zero changes to production code.',
        ],
      },
      {
        kind: 'code',
        title: 'Wrapping layers and offline MemFs composition',
        filename: 'src/limit_wrapping.blood',
        verify: true,
        code: `namespace adv.limit_wrapping

pub service Limit {
    fn max() -> u64
}

pub layer Limit.Base(n: u64): Limit {
    fn max() -> u64 { n }
}

pub layer Limit.FromFile(path: str): Limit needs { std.sys.Fs } {
    fn max() -> u64 {
        let raw = std.sys.Fs.read_text(path) ?? "0"
        std.num.parse_u64(raw.trim()) ?? 0
    }
}

/// Wrapping layer transforms whatever Limit lies below it.
pub layer Limit.Scale(factor: u64): Limit needs { Limit } {
    fn max() -> u64 { Limit.max() * factor }
}

pub layer Limit.Offset(delta: u64): Limit needs { Limit } {
    fn max() -> u64 { Limit.max() + delta }
}

test "parameterized wrappers stack left-to-right and compose with MemFs" {
    // Base(10) -> Scale(2) = 20 -> Offset(5) = 25
    provide { Limit.Base(10), Limit.Scale(2), Limit.Offset(5) } {
        assert Limit.max() == 25
    }

    provide { std.sys.MemFs } {
        std.sys.Fs.write("limit.txt", std.bytes.of_str("40"))?
        provide { Limit.FromFile("limit.txt"), Limit.Scale(2) } {
            assert Limit.max() == 80
        }
    }
}`,
        caption: 'Parameterized same-service wrappers stack left-to-right: the rightmost wrapper sits closest to the body.',
        highlights: [
          { line: 18, note: 'Listing `Limit` in `needs` turns `Limit.Scale` into a wrapping decorator over any base `Limit`.' },
          { line: 28, note: 'Left-to-right stacking: `Offset(5)` wraps `Scale(2)`, which wraps `Base(10)`, yielding `(10 * 2) + 5 == 25`.' },
          { line: 32, note: '`std.sys.MemFs` provides an in-memory `std.sys.Fs` so `Limit.FromFile` runs deterministically without disk I/O.' },
        ],
      },
      {
        kind: 'callout',
        tone: 'warning',
        title: 'Stacking order rule: parameterized vs bare wrappers',
        body: 'Wrapping layers with constructor arguments (`Scale(2), Offset(5)`) stack left-to-right so the last listed wrapper sits closest to the body. Bare wrapper names with no arguments ignore list order and stack in a fixed canonical order—use nested `provide` blocks or parameterized wrappers when order matters.',
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'adv-wrap-q1',
        prompt: 'In `provide { Limit.Base(10), Limit.Offset(5), Limit.Scale(2) }`, what does `Limit.max()` return?',
        options: [
          '25, because multiplication always has higher precedence.',
          '30, because parameterized wrappers stack left-to-right so `Scale(2)` wraps `Offset(5)` wrapping `Base(10)`.',
          '10, because wrappers ignore the base layer.',
          'A compile-time duplicate service error.',
        ],
        answerIndex: 1,
        explanation: 'Parameterized same-service wrappers stack left-to-right: `Base(10)` -> `Offset(5)` gives 15 -> `Scale(2)` gives 30.',
      },
      {
        kind: 'fix',
        id: 'adv-wrap-q2',
        prompt: 'Fix this wrapping layer: it forgets to list `Limit` in `needs`, and the test uses `std.sys.Host` instead of `std.sys.MemFs`.',
        brokenCode: `pub layer Limit.Twice: Limit {
    fn max() -> u64 { Limit.max() * 2 }
}

test "offline limit test" {
    provide { std.sys.Host } {
        std.sys.Fs.write("lim.txt", std.bytes.of_str("12"))?
        provide { Limit.FromFile("lim.txt"), Limit.Twice } {
            assert Limit.max() == 24
        }
    }
}`,
        hint: 'Add `needs { Limit }` to `Limit.Twice` and replace `std.sys.Host` with `std.sys.MemFs`.',
        solutionCode: `pub layer Limit.Twice: Limit needs { Limit } {
    fn max() -> u64 { Limit.max() * 2 }
}

test "offline limit test" {
    provide { std.sys.MemFs } {
        std.sys.Fs.write("lim.txt", std.bytes.of_str("12"))?
        provide { Limit.FromFile("lim.txt"), Limit.Twice } {
            assert Limit.max() == 24
        }
    }
}`,
        explanation: 'A wrapping layer must declare `needs { Limit }` to call the underlying `Limit.max()`, and `std.sys.MemFs` keeps tests isolated from the real filesystem.',
        mustInclude: ['Limit.Twice: Limit needs { Limit }', 'std.sys.MemFs'],
        mustExclude: ['std.sys.Host'],
      },
    ],
    challenge: {
      title: 'Clamp a file-backed Limit with Limit.Capped under MemFs',
      goal: 'Implement wrapping `layer Limit.Capped(hi: u64): Limit needs { Limit }` returning `std.num.min(Limit.max(), hi)` and `Limit.FromFile(path: str)`, then prove `"500"` in `MemFs` clamps to `128`.',
      starterCode: `namespace adv.wrap_lab

pub service Limit {
    fn max() -> u64
}

pub layer Limit.Base(n: u64): Limit {
    fn max() -> u64 { n }
}

// TODO: define Limit.Capped(hi: u64) and Limit.FromFile(path: str)

test "capped file limit" {
    provide { std.sys.MemFs } {
        std.sys.Fs.write("cfg.txt", std.bytes.of_str("500"))?
        provide { Limit.FromFile("cfg.txt"), Limit.Capped(128) } {
            assert Limit.max() == 128
        }
    }
}`,
      solutionCode: `namespace adv.wrap_lab

pub service Limit {
    fn max() -> u64
}

pub layer Limit.Base(n: u64): Limit {
    fn max() -> u64 { n }
}

pub layer Limit.Capped(hi: u64): Limit needs { Limit } {
    fn max() -> u64 {
        std.num.min(Limit.max(), hi)
    }
}

pub layer Limit.FromFile(path: str): Limit needs { std.sys.Fs } {
    fn max() -> u64 {
        let text = std.sys.Fs.read_text(path) ?? "0"
        std.num.parse_u64(text.trim()) ?? 0
    }
}

test "capped file limit" {
    provide { std.sys.MemFs } {
        std.sys.Fs.write("cfg.txt", std.bytes.of_str("500"))?
        provide { Limit.FromFile("cfg.txt"), Limit.Capped(128) } {
            assert Limit.max() == 128
        }
        provide { Limit.Base(64), Limit.Capped(128) } {
            assert Limit.max() == 64
        }
    }
}`,
      cliCommand: 'blood test src/wrap_lab.blood',
      verifyHints: [
        'Use `std.num.min(Limit.max(), hi)` inside `Limit.Capped`.',
        'Include `std.Malformed, std.Overflow` in `Limit.FromFile` because `std.num.parse_u64` can fail with both.',
      ],
    },
  },

  // =========================================================================
  // 6. Capability Sandboxing: caps, grants & allow_ffi
  // =========================================================================
  {
    id: 'adv-caps-sandboxing',
    track: 'advanced',
    moduleTitle: 'Effect Architecture',
    order: 6,
    title: 'Capability Sandboxing: caps, grants & allow_ffi',
    summary:
      'Enforce least-privilege authority at package boundaries with Dep.caps and transitive Grant rules in package.blood, and audit allow_ffi as an explicit escape hatch outside the sandbox.',
    durationMin: 6,
    xp: 90,
    concepts: [
      'Dep { caps: [...] }',
      'Grant { via: [...], source: .Blood, caps: [...] }',
      '10 capability flags',
      'allow_ffi trust boundary',
    ],
    sections: [
      {
        kind: 'prose',
        heading: 'Zero ambient authority for external dependencies',
        body: [
          'Services structure your own modules; `caps` and `grants` in `package.blood` (or `workspace.blood`) enforce security ceilings across dependencies. External packages start with zero capabilities by default, and any attempt to wire an ungranted service fails checking with `service_wiring`.',
          'Grant direct dependencies access via `Dep { caps: [...] }` and transitive dependencies via root `Grant { via: [...], source: .Blood, caps: [...] }` entries (since Blood 0.0.27, every `Grant` must declare `source: .Blood` or `source: .Git { ... }`). Fetched packages can never grant themselves capabilities.',
        ],
      },
      {
        kind: 'table',
        title: 'The ten Blood capability flags',
        headers: ['Category', 'Flags', 'Governs'],
        rows: [
          ['OS & Files', '`.Fs`, `.Process`, `.Env`', 'Filesystem, child processes, environment variables & args'],
          ['Network & DB', '`.Net`, `.Db`', 'Sockets/TLS networking and database drivers'],
          ['Console', '`.Stdio`, `.Tty`', 'Standard streams and terminal control'],
          ['Time & Tasks', '`.Clock`, `.Random`, `.Scheduler`', 'Wall/monotonic clocks, entropy, and task pools'],
          ['Pure Lock', '`caps: []`', 'Proves a package performs pure computation only'],
        ],
      },
      {
        kind: 'code',
        title: 'Least-privilege manifest with caps and transitive grants',
        filename: 'package.blood',
        verify: false,
        code: `Package {
    name: "edge_api"
    entry: "edge_api.main"
    deps: [
        // Pure parser: zero ambient authority.
        Dep { name: "csv", source: .Blood, caps: [] }
        // Direct dependency receives only what it explicitly needs.
        Dep { name: "http", source: .Blood, caps: [.Clock, .Fs, .Net, .Random, .Scheduler] }
    ]
    grants: [
        // Transitive deps never inherit caps automatically; source: is required.
        Grant { via: ["http", "schedule"], source: .Blood, caps: [.Clock] }
        Grant { via: ["http", "tls"], source: .Blood, caps: [.Fs] }
        Grant { via: ["http", "tls.io"], source: .Blood, caps: [.Fs, .Net] }
    ]
}`,
        caption: 'Run `blood pkg add http` to print the exact `Dep` and `Grant` lines ready to paste, then lock with `blood pkg lock`.',
        highlights: [
          { line: 6, note: '`caps: []` proves `csv` cannot perform disk, network, clock, or env effects.' },
          { line: 8, note: 'Omitting `.Process` and `.Env` blocks `http` from spawning subprocesses or reading secrets from env.' },
          { line: 12, note: '`grants` belong in the root manifest; transitive dependencies never inherit parent caps.' },
        ],
      },
      {
        kind: 'callout',
        tone: 'warning',
        title: 'FFI runs outside the capability sandbox',
        body: 'Blood `caps` and `grants` govern Blood services at compile time. Once you set `allow_ffi: true` on a dependency (or declare local `ffi: Ffi { ... }`), linked native C code can invoke OS syscalls directly. Treat every `allow_ffi: true` line as a full-trust code-review boundary.',
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'adv-caps-q1',
        prompt: 'What happens when transitive dependency `http -> tls -> tls.io` needs `std.sys.Fs`, and only direct dependency `http` has `caps: [.Fs, .Net]`?',
        options: [
          '`tls.io` inherits `.Fs` automatically from `http`.',
          'Checking fails with `service_wiring` until the root manifest adds a `Grant { via: ["http", "tls.io"], source: .Blood, caps: [.Fs] }`.',
          '`tls.io` silently falls back to `std.sys.MemFs`.',
          'It compiles and prompts the user at runtime.',
        ],
        answerIndex: 1,
        explanation: 'Transitive dependencies never inherit capabilities from parents; the root manifest must explicitly authorize them with `Grant`.',
        errorCode: 'service_wiring',
      },
      {
        kind: 'choice',
        id: 'adv-caps-q2',
        prompt: 'Which statement accurately describes `caps: []` combined with `allow_ffi: true`?',
        options: [
          '`caps: []` blocks linked C code from opening files or sockets.',
          'Native C code linked via `allow_ffi: true` runs outside the Blood service sandbox and can call OS syscalls directly.',
          'Any fetched dependency can turn on `allow_ffi: true` without root manifest approval.',
          '`allow_ffi: true` redirects C syscalls through `std.sys.MemFs`.',
        ],
        answerIndex: 1,
        explanation: 'Capability sandboxing enforces Blood service wiring only. Native C code authorized with `allow_ffi: true` bypasses it and must be audited.',
      },
    ],
    challenge: {
      title: 'Lock down a manifest with caps and transitive grants',
      goal: 'Complete `package.blood` so `csv` has `caps: []`, `http` has `[.Clock, .Fs, .Net, .Process, .Random, .Scheduler]`, and transitive deps `schedule`, `tls`, and `tls.io` each get an explicit `Grant` with `source: .Blood`.',
      starterCode: `Package {
    name: "worker"
    entry: "worker.main"
    deps: [
        // TODO: add csv with zero caps, and http with [.Clock, .Fs, .Net, .Process, .Random, .Scheduler]
    ]
    grants: [
        // TODO: add Grant entries with source: .Blood for schedule, tls, and tls.io via "http"
    ]
}`,
      solutionCode: `Package {
    name: "worker"
    entry: "worker.main"
    deps: [
        Dep { name: "csv", source: .Blood, caps: [] }
        Dep { name: "http", source: .Blood, caps: [.Clock, .Fs, .Net, .Process, .Random, .Scheduler] }
    ]
    grants: [
        Grant { via: ["http", "schedule"], source: .Blood, caps: [.Clock] }
        Grant { via: ["http", "tls"], source: .Blood, caps: [.Fs] }
        Grant { via: ["http", "tls.io"], source: .Blood, caps: [.Fs, .Net] }
    ]
}`,
      cliCommand: 'blood pkg lock && blood check',
      verifyHints: [
        'Use `caps: []` on `csv` so it remains provably pure.',
        'Include `source: .Blood` on each `Grant` for `["http", "schedule"]`, `["http", "tls"]`, and `["http", "tls.io"]`.',
      ],
    },
  },

  // =========================================================================
  // 7. Backpatched Framing, Reader & bind.Pack
  // =========================================================================
  {
    id: 'adv-binary-framing',
    track: 'advanced',
    moduleTitle: 'Binary I/O & Linear Fds',
    order: 7,
    title: 'Backpatched Framing, Reader & bind.Pack',
    summary:
      'Write length-prefixed big-endian frames in one pass with std.bytes.Bytes, decode zero-copy views with Copy Reader bookmarks, and compare canonical bind.Pack varints/ZigZag against binfmt LEB128.',
    durationMin: 7,
    xp: 100,
    concepts: [
      'put_u32_be backpatching',
      'std.bytes.Reader (Copy)',
      'Bytes.consume(n)',
      '@derive(bind.Pack) & ZigZag',
    ],
    sections: [
      {
        kind: 'prose',
        heading: 'Write frames in one pass, decode without allocating',
        body: [
          'Protocols and WAL logs constantly write length-prefixed records and parse untrusted bytes without copying payloads onto the heap. Reserve 4 bytes with `out.push_u32_be(0)`, append the body, and overwrite the header in place with `out.put_u32_be(len_pos, body_len)`.',
          '`std.bytes.Reader.new(src)` is `Copy` and wraps a borrowed `[u8]` slice plus a cursor, making bookmarks free: save `let saved = r` before a speculative read and restore `r = saved` on truncation. For compact binary schemas, `@derive(bind.Pack)` uses canonical unsigned varints (rejecting overlong `80 00` with `std.Malformed`) and ZigZag signed integers (`-1` encodes as `0x01`, not LEB128 `0x7F`).',
        ],
      },
      {
        kind: 'code',
        title: 'Backpatched big-endian frames, Reader bookmarks, and bind.Pack',
        filename: 'src/framing.blood',
        verify: true,
        code: `namespace adv.framing

pub struct FrameView {
    kind: u8
    payload: view [u8]
}

/// Encodes [u32_be length][u8 kind][payload] into out with zero temp Vecs.
pub fn write_frame(mut out: std.bytes.Bytes, kind: u8, payload: [u8]) {
    let len_pos = out.len()
    out.push_u32_be(0)
    out.push_byte(kind)
    out.push_bytes(payload)
    let body_len = (out.len() - len_pos - 4).to_u32()
    out.put_u32_be(len_pos, body_len)
}

/// Borrows the payload straight out of src with zero heap allocations.
pub fn read_frame(mut r: std.bytes.Reader) -> Option<FrameView> {
    let saved = r
    let len = r.u32_be()?.to_u64()
    if len == 0 {
        r = saved
        return .None
    }
    let .Some(kind) = r.u8() else {
        r = saved
        return .None
    }
    let .Some(payload) = r.take(len - 1) else {
        r = saved
        return .None
    }
    .Some(FrameView { kind, payload })
}

/// Canonical varint + ZigZag encoding via bind.Pack.
@derive(Copy, Eq, bind.Pack)
pub struct EventDelta {
    seq: u64
    offset: i32
}

test "frame round-trip borrows directly from the buffer" {
    let wire = std.bytes.Bytes.new()
    write_frame(mut wire, 7, b"ping")
    let r = std.bytes.Reader.new(wire.view_of())
    let .Some(f) = read_frame(mut r) else {
        assert false
        return
    }
    assert f.kind == 7
    assert f.payload.eq(b"ping")
    assert r.remaining() == 0
}`,
        caption: '`r.take(n)` guards against integer overflow, allows `n == 0` at EOF, and leaves the cursor intact on `.None`.',
        highlights: [
          { line: 10, note: 'Saving `len_pos` lets multiple frames append into one reused `Bytes` buffer.' },
          { line: 15, note: '`put_u32_be(at, x)` overwrites within `0..len()` in place.' },
          { line: 20, note: '`Reader` is `Copy`, so bookmark rollback on truncated input costs zero allocations.' },
          { line: 38, note: '`@derive(bind.Pack)` rejects non-canonical varints (`80 00`) and ZigZag-encodes signed ints (`-1` = `0x01`).' },
        ],
      },
      {
        kind: 'table',
        title: 'Wire encoding helpers in Blood 0.0.30',
        headers: ['Tool', 'Behavior', 'Allocation Cost'],
        rows: [
          ['`std.bytes.Reader`', '`u8()`, `u{16,32,64}_{le,be}()`, `take(n)`, `skip(n)`, `pos()`, `remaining()`', 'Zero-alloc, `Copy`, borrows `[u8]`'],
          ['`Vec<u8>`', '`push`, `push_u{16,32,64}_{le,be}`, `push_bytes`, `push_hex`, `view_of()` (replaces `std.bytes.Writer`)', 'One reusable buffer'],
          ['`Bytes.consume(n)`', 'Drops prefix and shifts tail to 0 (all of it: O(1)); adjust saved offsets', 'In-place, zero realloc'],
          ['`bind.Pack`', 'Canonical varints (`80 00` -> `std.Malformed`); ZigZag signed (`-1` = `0x01`)', 'Writes straight to `mut out`'],
          ['`pkg/binfmt`', 'DWARF/Protobuf LEB128 (`read_uleb128`/`read_sleb128`, `push_uleb128`/`push_sleb128`)', 'Streaming cursor/sink'],
        ],
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'adv-frame-q1',
        prompt: 'How does `bind.Pack` encode the signed integer `-1`, and what does it do with an overlong varint like `80 00`?',
        options: [
          'Encodes `-1` as `0x7F` (LEB128) and accepts `80 00` as `0`.',
          'Uses ZigZag encoding so `-1` becomes `0x01`, and rejects `80 00` with `std.Malformed`.',
          'Always writes 8-byte little-endian words.',
          'Traps with `bounds_check` on negative integers.',
        ],
        answerIndex: 1,
        explanation: '`bind.Pack` uses canonical unsigned varints (failing `std.Malformed` on overlong encodings) and ZigZag signed encoding (`-1` = `0x01`). Use `pkg/binfmt` when you need LEB128.',
      },
      {
        kind: 'fix',
        id: 'adv-frame-q2',
        prompt: 'Fix this frame decoder: restore the `Reader` bookmark on truncated input and guard against `len < 2` before subtracting `2`.',
        brokenCode: `pub fn decode_id_body(mut r: std.bytes.Reader) -> Option<(u16, view [u8])> {
    let len = r.u32_be()?.to_u64()
    let id = r.u16_be()?
    let body = r.take(len - 2)?
    .Some((id, body))
}`,
        hint: 'Save `let saved = r` at entry, check `if len < 2`, and restore `r = saved` before returning `.None` if any read fails.',
        solutionCode: `pub fn decode_id_body(mut r: std.bytes.Reader) -> Option<(u16, view [u8])> {
    let saved = r
    let len = r.u32_be()?.to_u64()
    if len < 2 {
        r = saved
        return .None
    }
    let .Some(id) = r.u16_be() else {
        r = saved
        return .None
    }
    let .Some(body) = r.take(len - 2) else {
        r = saved
        return .None
    }
    .Some((id, body))
}`,
        explanation: 'Checking `len < 2` prevents an `integer_overflow` underflow trap on malformed frames, and restoring `r = saved` leaves the caller cursor at its original position on partial input.',
        mustInclude: ['let saved = r', 'len < 2', 'r = saved'],
        mustExclude: ['let body = r.take(len - 2)?'],
      },
    ],
    challenge: {
      title: 'Zero-copy header + body frame codec',
      goal: 'Implement `encode_record(mut out: std.bytes.Bytes, id: u16, msg: [u8])` with a backpatched `u32_be` length (`[len: u32_be][id: u16_be][msg]`) and `decode_record(mut r: std.bytes.Reader) -> Option<(u16, view [u8])>` with bookmark rollback on truncated input.',
      starterCode: `namespace adv.frame_lab

pub fn encode_record(mut out: std.bytes.Bytes, id: u16, msg: [u8]) {
    // TODO: reserve u32_be length, push id (u16_be) and msg, then backpatch length
    let _ = out
    let _ = id
    let _ = msg
}

pub fn decode_record(mut r: std.bytes.Reader) -> Option<(u16, [u8])> {
    // TODO: bookmark r, read len, check len >= 2, read id, take(len - 2)
    let _ = r
    .None
}

test "round-trip and truncation safety" {
    let buf = std.bytes.Bytes.new()
    encode_record(mut buf, 42, b"blood")
    let r = std.bytes.Reader.new(buf.view_of())
    assert decode_record(mut r) is .Some((42, _))
    assert r.remaining() == 0
}`,
      solutionCode: `namespace adv.frame_lab

pub fn encode_record(mut out: std.bytes.Bytes, id: u16, msg: [u8]) {
    let at = out.len()
    out.push_u32_be(0)
    out.push_u16_be(id)
    out.push_bytes(msg)
    let body_len = (out.len() - at - 4).to_u32()
    out.put_u32_be(at, body_len)
}

pub fn decode_record(mut r: std.bytes.Reader) -> Option<(u16, [u8])> {
    let saved_pos = r.pos()
    let len = r.u32_be()?.to_u64()
    if len < 2 {
        let _ = r.seek(saved_pos)
        return .None
    }
    let .Some(id) = r.u16_be() else {
        let _ = r.seek(saved_pos)
        return .None
    }
    let .Some(body) = r.take(len - 2) else {
        let _ = r.seek(saved_pos)
        return .None
    }
    .Some((id, body))
}

test "round-trip and truncation safety" {
    let buf = std.bytes.Bytes.new()
    encode_record(mut buf, 42, b"blood")
    let r = std.bytes.Reader.new(buf.view_of())
    let .Some((id, body)) = decode_record(mut r) else {
        assert false
        return
    }
    assert id == 42
    assert body.eq(b"blood")
    assert r.remaining() == 0

    let cut = std.bytes.Reader.new(buf.view_of()[0..6])
    assert decode_record(mut cut).is_none()
    assert cut.pos() == 0
}`,
      cliCommand: 'blood test src/frame_lab.blood',
      verifyHints: [
        'Call `put_u32_be(at, body_len)` after pushing both `id` and `msg`.',
        'Restore `r = saved` on every failure branch so truncated reads leave `pos() == 0`.',
      ],
    },
  },

  // =========================================================================
  // 8. Linear std.os.Fd, errdefer & mmap_ro_fd
  // =========================================================================
  {
    id: 'adv-linear-fds-mmap',
    track: 'advanced',
    moduleTitle: 'Binary I/O & Linear Fds',
    order: 8,
    title: 'Linear std.os.Fd, errdefer & mmap_ro_fd',
    summary:
      'Manage linear file descriptors and memory mappings with defer and errdefer, distinguish structured exits from traps, and pick mmap_ro_fd vs mmap_shm_ro_fd safely.',
    durationMin: 7,
    xp: 100,
    concepts: [
      'linear std.os.Fd',
      'defer vs errdefer',
      'Traps skip defer',
      'mmap_ro_fd vs mmap_shm_ro_fd',
    ],
    sections: [
      {
        kind: 'prose',
        heading: 'Linear descriptors: close once, never leak',
        body: [
          '`std.os.Fd` is `linear`: the compiler enforces that every control-flow path consumes it exactly once via `std.sys.Fs.close(move fd)` or `std.sys.Fs.close_quiet(move fd)`. Use `defer` for unconditional cleanup and `errdefer` for rollback that should run only when leaving on failure (for example, closing an `Fd` you intend to return on success).',
          'Neither `defer` nor `errdefer` may jump out of its body (using `?` inside a defer fails with `jump_out_of_defer`), and `errdefer` cannot fail. Crucially, runtime traps (`bounds_check`, `integer_overflow`, `assertion_failed`) abort the frame immediately and skip all defers.',
        ],
      },
      {
        kind: 'code',
        title: 'LIFO teardown for linear Fds and read-only mmaps',
        filename: 'src/mmap_scan.blood',
        verify: false,
        code: `namespace adv.mmap_scan

/// Writes a framed record and closes the linear Fd on every structured exit.
pub fn write_atomic_frame(path: str, payload: [u8]) -> () needs { std.sys.Fs } fails { std.sys.IoError } {
    let fd: std.os.Fd = std.sys.Fs.open(path, std.sys.OpenHow.Truncate)?
    defer std.sys.Fs.close_quiet(move fd)

    let buf = std.bytes.Bytes.with_capacity(payload.len() + 5)
    buf.push_u32_be((payload.len() + 1).to_u32())
    buf.push_byte(1)
    buf.push_bytes(payload)
    std.sys.Fs.write_all(fd, buf.view_of())?
}

/// Maps an immutable file read-only without copying into a heap Vec.
pub fn read_magic_mmap(path: str) -> u32 needs { std.sys.Fs } fails { std.sys.IoError } {
    let fd: std.os.Fd = std.sys.Fs.open(path, std.sys.OpenHow.Read)?
    defer std.sys.Fs.close_quiet(move fd)

    let mapping = std.sys.Fs.mmap_ro_fd(fd)?
    defer {
        try { std.ReadMap.close(move mapping)? } catch { std.os.Errno { .. } => () }
    }

    let r = std.bytes.Reader.new(mapping.view_of())
    r.u32_be() ?? 0
}`,
        caption: 'Defers unwind LIFO: `mapping` unmaps before `fd` closes, even when `?` returns early.',
        highlights: [
          { line: 6, note: '`defer` runs on fallthrough, `return`, `?`, `fail`, `break`, and `continue`—never on traps.' },
          { line: 20, note: '`mmap_ro_fd` requires the underlying file to stay immutable while mapped.' },
          { line: 21, note: 'Two linear resources unwind in reverse order: `munmap` runs before `close_quiet`.' },
        ],
      },
      {
        kind: 'compare',
        title: 'Returning a linear Fd after fallible validation',
        avoidLabel: 'Avoid: ? inside defer or unconditional defer before return',
        avoid: `pub fn open_checked(path: str) -> std.os.Fd needs { std.sys.Fs } fails { std.sys.IoError } {
    let fd = std.sys.Fs.open(path, std.sys.OpenHow.Read)?
    // Rejected: jump_out_of_defer
    defer { validate(fd)? }
    fd
}`,
        preferLabel: 'Prefer: errdefer for fallible setup before returning Fd',
        prefer: `pub fn open_checked(path: str) -> std.os.Fd needs { std.sys.Fs } fails { std.sys.IoError } {
    let fd = std.sys.Fs.open(path, std.sys.OpenHow.Read)?
    errdefer std.sys.Fs.close_quiet(move fd)
    validate(fd)?
    fd
}`,
        note: '`errdefer` closes `fd` only if `validate(fd)?` fails, leaving `fd` live to return cleanly on the success path.',
      },
      {
        kind: 'callout',
        tone: 'warning',
        title: 'mmap_ro_fd vs mmap_shm_ro_fd',
        body: '`std.sys.Fs.mmap_ro_fd` assumes no other process writes or truncates the file while it is mapped. If another process can mutate the file concurrently, use `mmap_shm_ro_fd` instead.',
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'adv-fd-q1',
        prompt: 'What happens to a registered `defer std.sys.Fs.close_quiet(move fd)` if the function hits a `bounds_check` runtime trap?',
        options: [
          'The defer runs first, then the process exits 101.',
          'Traps skip `defer` and `errdefer` completely; the frame aborts immediately.',
          'The compiler converts the trap into `std.sys.IoError` so `errdefer` catches it.',
          '`defer` runs only in `--release` mode on traps.',
        ],
        answerIndex: 1,
        explanation: 'In Blood, `defer` and `errdefer` run on structured exits and typed failures (`?`, `fail`), never on runtime traps.',
      },
      {
        kind: 'fix',
        id: 'adv-fd-q2',
        prompt: 'Fix this helper: replace `/* */` with `///` and switch `defer` to `errdefer` so `fd` stays open when returning on success.',
        brokenCode: `/* Opens fd and verifies header before returning ownership */
pub fn open_checked(path: str) -> std.os.Fd needs { std.sys.Fs } fails { std.sys.IoError } {
    let fd = std.sys.Fs.open(path, std.sys.OpenHow.Read)?
    defer std.sys.Fs.close_quiet(move fd)
    probe(fd)?
    fd
}`,
        hint: 'Use `///` for doc comments and `errdefer std.sys.Fs.close_quiet(move fd)` so cleanup only runs if `probe(fd)?` fails.',
        solutionCode: `/// Opens fd and verifies header before returning ownership
pub fn open_checked(path: str) -> std.os.Fd needs { std.sys.Fs } fails { std.sys.IoError } {
    let fd = std.sys.Fs.open(path, std.sys.OpenHow.Read)?
    errdefer std.sys.Fs.close_quiet(move fd)
    probe(fd)?
    fd
}`,
        explanation: 'Unconditional `defer` conflicts with returning a linear `Fd` on the success path. `errdefer` closes `fd` only when `probe(fd)?` fails.',
        mustInclude: ['///', 'errdefer std.sys.Fs.close_quiet(move fd)'],
        mustExclude: ['/*', '\n    defer '],
      },
    ],
    challenge: {
      title: 'Read a big-endian header from a read-only mmap',
      goal: 'Write `read_version_and_len(path: str) -> (u16, u32) needs { std.sys.Fs } fails { std.sys.IoError }` that opens `path` read-only, maps it with `mmap_ro_fd`, registers LIFO `defer` cleanup for both linear handles, and reads `(u16_be, u32_be)` via `std.bytes.Reader` (defaulting to `(0, 0)` if short).',
      starterCode: `namespace adv.fd_lab

pub fn read_version_and_len(path: str) -> (u16, u32) needs { std.sys.Fs } fails { std.sys.IoError } {
    // TODO: open Read, defer close_quiet, mmap_ro_fd, defer ReadMap.close, parse with Reader
    let _ = path
    (0, 0)
}`,
      solutionCode: `namespace adv.fd_lab

pub fn read_version_and_len(path: str) -> (u16, u32) needs { std.sys.Fs } fails { std.sys.IoError } {
    let fd: std.os.Fd = std.sys.Fs.open(path, std.sys.OpenHow.Read)?
    defer std.sys.Fs.close_quiet(move fd)

    let mapping = std.sys.Fs.mmap_ro_fd(fd)?
    defer {
        let _ = try std.ReadMap.close(move mapping)
    }

    let r = std.bytes.Reader.new(mapping.view_of())
    let ver = r.u16_be() ?? 0
    let len = r.u32_be() ?? 0
    (ver, len)
}`,
      cliCommand: 'blood check src/fd_lab.blood',
      verifyHints: [
        'Consume both `fd` and `mapping` with `move` inside their `defer` statements.',
        'Register `defer { let _ = try std.ReadMap.close(move mapping) }` after `defer std.sys.Fs.close_quiet(move fd)` so unmapping runs first (LIFO) without triggering `empty_catch_swallow`.',
      ],
    },
  },

  // =========================================================================
  // 9. Deterministic VM, std.Tape, --fuzz & --replay
  // =========================================================================
  {
    id: 'adv-deterministic-vm',
    track: 'advanced',
    moduleTitle: 'Verification & Concurrency',
    order: 9,
    title: 'Deterministic VM, std.Tape, --fuzz & --replay',
    summary:
      'Cross the blocks(n) boundary from example assertions to seeded std.Tape tests and VM fuzzing. Reproduce any failure bit-for-bit with --replay bt1_ tokens and post-mortem --trace.',
    durationMin: 7,
    xp: 100,
    concepts: [
      '--engine vm vs native',
      '(seed: u64, mut t: std.Tape)',
      '--seeds / --fuzz / --replay bt1_',
      '--trace & verify.property',
    ],
    sections: [
      {
        kind: 'prose',
        heading: 'Crossing the blocks(n) boundary on the Blood VM',
        body: [
          'Example tests like `assert blocks(17) == 2` catch yesterday bugs, while boundary bugs hide at `std.u64.MAX - 1`. In Blood, accepting `(seed: u64, mut t: std.Tape)` activates `--engine vm`, where every random draw is recorded on a reproducible tape.',
          'When `--seeds` or `--fuzz` finds a failing input, Blood prints a compact `bt1_...` replay token. Passing `--replay bt1_...` reproduces the exact failure bit-for-bit on any machine, and `--trace` prints call frames plus the last 256 VM events.',
        ],
      },
      {
        kind: 'table',
        title: 'Deterministic blood test flags',
        headers: ['Flag', 'Scope', 'What it does'],
        rows: [
          ['`--engine vm` / `--engine native`', 'Backend', 'Tape (`std.Tape`) tests require `vm`. Pair with `--dev`, `--release`, or `--guard`.'],
          ['`--seed S` / `--seeds START:COUNT`', 'Seed sweep', 'Sweeps `COUNT` seeds (default `0:7`). Refuses unseeded tests; mutually exclusive with `--fuzz`/`--replay`.'],
          ['`--fuzz N|Ns`', 'VM search', 'Explores `N` candidates or runs for `Ns` seconds (rejected under `--guard`).'],
          ['`--replay TOKEN`', 'Exact repro', 'Replays a `bt1_` token on an engine the test supports (requires a `(seed: u64)` test).'],
          ['`--trace TEST|TOKEN`', 'Post-mortem', 'Prints verdict, call frames, and the last 256 VM events.'],
        ],
      },
      {
        kind: 'code',
        title: 'From example tests to tape-driven property tests',
        filename: 'src/blocks_tests.blood',
        verify: false,
        code: `namespace adv.verify_demo

/// Ceiling division into 16-byte blocks without overflowing near u64.MAX.
pub fn blocks(n: u64) -> u64 {
    if n == 0 { return 0 }
    (n - 1) / 16 + 1
}

/// 1. Seeded + tape test: sweep with --engine vm --seeds 0:100 or --fuzz 5s.
test "blocks covers n without overflowing" (seed: u64, mut t: std.Tape) {
    let _ = seed
    let n = t.draw<u64>()
    let b = blocks(n)
    if n == 0 {
        assert b == 0
    } else {
        assert b >= 1
        assert (b - 1) * 16 < n
    }
}

/// 2. pkg/verify property with automatic shrinking and replay tokens.
test "zigzag round-trips every u64" {
    verify.property(seed: 494, trials: 200) { mut t =>
        let bits = t.draw<u64>()
        bind.zigzag_decode(bind.zigzag_encode(bits)) == bits
    }
}`,
        caption: 'Run with `blood test --engine vm --seeds 0:100` or hunt edge cases with `--fuzz 5s`.',
        highlights: [
          { line: 6, note: '`(n - 1) / 16 + 1` avoids the overflow of `(n + 15) / 16` near `std.u64.MAX`.' },
          { line: 10, note: 'Taking `(seed: u64, mut t: std.Tape)` activates the deterministic VM and enables `--fuzz` and `--replay`.' },
          { line: 24, note: '`verify.property` shrinks failing tapes automatically and supports `replay:` and `regress:` options.' },
        ],
      },
      {
        kind: 'callout',
        tone: 'mental-model',
        title: 'Keep deterministic tests cacheable',
        body: 'Pure and deterministic VM tests are cached against your definitions. Calling `str.clear()` can demote a `Pure` test to uncacheable `HostEffectful`—prefer fresh short `str` locals (`<= 23` bytes SSO) or reusable `std.bytes.Bytes` (`clear()` simply sets `len = 0`).',
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'adv-vm-q1',
        prompt: 'A `blood test --engine vm --fuzz 5s` run prints a `bt1_...` token. Which command reproduces that exact failure?',
        options: [
          '`blood test --engine vm --seeds 0:1 --fuzz 0`',
          '`blood test --engine vm --replay bt1_...`',
          '`blood check --replay bt1_...`',
          '`blood test --engine native --seeds bt1_...`',
        ],
        answerIndex: 1,
        explanation: 'Pass `--replay TOKEN` (and `--trace TOKEN` to inspect frames plus the last 256 events) to reproduce a `bt1_` failure deterministically.',
      },
      {
        kind: 'fix',
        id: 'adv-vm-q2',
        prompt: 'Fix this property test: use brace closure syntax (`mut t =>`), dotted `std.u64.MAX`, and overflow-safe `blocks(n)`.',
        brokenCode: `pub fn blocks(n: u64) -> u64 {
    (n + 15) / 16
}

test "blocks handles full u64 range" {
    verify.property(seed: 7, trials: 100) { |mut t|
        let n = t.uint_span(0, std::u64::MAX)
        blocks(n) <= std::u64::MAX
    }
}`,
        hint: 'Guard `n == 0` and compute `(n - 1) / 16 + 1`. Replace `|mut t|` with `mut t =>` and `::` with `.`.',
        solutionCode: `pub fn blocks(n: u64) -> u64 {
    if n == 0 { return 0 }
    (n - 1) / 16 + 1
}

test "blocks handles full u64 range" {
    verify.property(seed: 7, trials: 100) { mut t =>
        let n = t.uint_span(0, std.u64.MAX)
        blocks(n) <= std.u64.MAX
    }
}`,
        explanation: 'Blood closures use `{ mut t => ... }`, constants use dotted paths (`std.u64.MAX`), and `(n - 1) / 16 + 1` avoids overflowing near `u64.MAX`.',
        mustInclude: ['(n - 1) / 16 + 1', 'mut t =>', 'std.u64.MAX'],
        mustExclude: ['|mut t|', '::', '(n + 15)'],
      },
    ],
    challenge: {
      title: 'Tape-test blocks(n) across the full u64 range',
      goal: 'Write a seeded tape test `(seed: u64, mut t: std.Tape)` that draws `n = t.draw<u64>()` and verifies both lower and upper bounds of `blocks(n)` without overflowing, using `sat_add`.',
      starterCode: `namespace adv.vm_lab

pub fn blocks(n: u64) -> u64 {
    if n == 0 { return 0 }
    (n - 1) / 16 + 1
}

pub fn sat_add(a: u64, b: u64) -> u64 {
    a.checked_add(b) ?? std.u64.MAX
}

test "blocks tape invariant" (seed: u64, mut t: std.Tape) {
    let _ = seed
    // TODO: draw n from t and assert lower and upper bounds safely
    let _ = t
    assert blocks(0) == 0
}`,
      solutionCode: `namespace adv.vm_lab

pub fn blocks(n: u64) -> u64 {
    if n == 0 { return 0 }
    (n - 1) / 16 + 1
}

pub fn sat_add(a: u64, b: u64) -> u64 {
    a.checked_add(b) ?? std.u64.MAX
}

test "blocks tape invariant" (seed: u64, mut t: std.Tape) {
    let _ = seed
    let n = t.draw<u64>()
    let b = blocks(n)
    if n == 0 {
        assert b == 0
    } else {
        assert b >= 1
        assert (b - 1) * 16 < n
        assert sat_add((b - 1) * 16, 16) >= n
    }
    assert blocks(std.u64.MAX) > 0
}`,
      cliCommand: 'blood test --engine vm --seeds 0:100 src/vm_lab.blood',
      verifyHints: [
        'Use `sat_add((b - 1) * 16, 16) >= n` so checking the upper bound cannot overflow near `std.u64.MAX`.',
        'Run on `--engine vm --seeds 0:100` because `std.Tape` requires the VM engine.',
      ],
    },
  },

  // =========================================================================
  // 10. pkg/verify: verify.Model<S, A>, Proof<A> & verify.breaks
  // =========================================================================
  {
    id: 'adv-verify-models',
    track: 'advanced',
    moduleTitle: 'Verification & Concurrency',
    order: 10,
    title: 'pkg/verify: verify.Model<S, A>, Proof<A> & verify.breaks',
    summary:
      'Model-check stateful protocols with verify.Model<S, A> and verify.spec, inspect Proof<A> verdicts across explore, liveness, conform, and linearizable, and guard against vacuous specs with verify.breaks.',
    durationMin: 8,
    xp: 120,
    concepts: [
      'verify.Model<S, A>',
      'verify.spec drivers (explore / liveness / conform / linearizable)',
      'Proof<A> verdicts',
      'verify.breaks mutation guard',
    ],
    sections: [
      {
        kind: 'prose',
        heading: 'State-machine model checking and mutation guards',
        body: [
          'Random inputs catch arithmetic bugs, whereas protocol bugs hide behind action sequences. Add `Dep { name: "verify", source: .Blood }` to `test_deps` in `package.blood`, implement `verify.Model<S, A>`, and bind `let sp = verify.spec<M, S, A>(model)` once.',
          'Every driver returns a `Proof<A>` verdict: `.Proved`, `.Bounded`, `.Sampled`, `.Violated`, or `.Unknown` (zero valid trials yields `.Unknown`, never silent green). To prove your spec is not vacuous, run `verify.breaks(mutant, proof, ...).assert_caught()` against a deliberately broken mutant.',
        ],
      },
      {
        kind: 'table',
        title: 'Five pkg/verify drivers on verify.spec',
        headers: ['Driver', 'What it verifies', 'Asserts automatically?'],
        rows: [
          ['`sp.explore(opts)`', 'Safety invariants (`check`) across all reachable states', 'Yes (returns `Space`); `try_explore(opts)` returns `Explored`'],
          ['`sp.liveness(...)`', 'Good states remain reachable (no deadlocks or livelocks)', 'Yes; `try_liveness` does not'],
          ['`sp.conform(g, mut sut, opts)`', 'Real `Sut<S, A>` implementation matches the pure model', 'Yes; `try_conform` does not'],
          ['`sp.linearizable(...)`', 'Concurrent histories match sequential model semantics', 'Yes; `try_linearizable` does not'],
          ['`verify.compare(...)`', 'Shrinks differential disagreements between two implementations', 'Yes'],
        ],
      },
      {
        kind: 'code',
        title: 'Bounded queue Model<S, A>, explore, and verify.breaks',
        filename: 'src/queue_spec_tests.blood',
        verify: false,
        code: `namespace adv.queue_spec

@derive(Copy, Eq, Hash)
pub struct QState {
    len: u64
    cap: u64
}

@derive(Copy, Eq)
pub enum QAction {
    Push
    Pop
}

pub struct QModel {}

impl verify.Model<QState, QAction> for QModel {
    fn init(_m: QModel, mut out: Vec<QState>) {
        out.push(QState { len: 0, cap: 3 })
    }
    fn actions(_m: QModel, _s: QState, mut out: Vec<QAction>) {
        out.push(.Push)
        out.push(.Pop)
    }
    fn step(_m: QModel, s: QState, a: QAction) -> Option<QState> {
        match a {
            .Push => if s.len < s.cap { .Some(QState { len: s.len + 1, cap: s.cap }) } else { .None }
            .Pop => if s.len > 0 { .Some(QState { len: s.len - 1, cap: s.cap }) } else { .None }
        }
    }
    fn check(_m: QModel, s: QState, mut broken: Vec<verify.FailureId>) {
        if s.len > s.cap {
            broken.push(verify.FailureId.invariant("cap_bound", .Custom("len > cap")))
        }
    }
}

/// Deliberate mutant: forgets the capacity check on Push.
pub struct QModelBroken {}

impl verify.Model<QState, QAction> for QModelBroken {
    fn init(_m: QModelBroken, mut out: Vec<QState>) {
        out.push(QState { len: 0, cap: 3 })
    }
    fn actions(_m: QModelBroken, _s: QState, mut out: Vec<QAction>) {
        out.push(.Push)
        out.push(.Pop)
    }
    fn step(_m: QModelBroken, s: QState, a: QAction) -> Option<QState> {
        match a {
            .Push => .Some(QState { len: s.len + 1, cap: s.cap })
            .Pop => if s.len > 0 { .Some(QState { len: s.len - 1, cap: s.cap }) } else { .None }
        }
    }
    fn check(_m: QModelBroken, s: QState, mut broken: Vec<verify.FailureId>) {
        if s.len > s.cap {
            broken.push(verify.FailureId.invariant("cap_bound", .Custom("len > cap")))
        }
    }
}

test "bounded queue invariants hold and catch overflow mutants" {
    let sp = verify.spec<QModel, QState, QAction>(QModel {})
    let _space = sp.explore(verify.ExploreOptions {})

    let bad = verify.spec<QModelBroken, QState, QAction>(QModelBroken {})
    let found = bad.try_explore(verify.ExploreOptions { max_states: .Some(16) })
    verify.breaks("push_overflow", found.verdict, verify.BreakOptions { op: .Some("cap_bound") }).assert_caught()
}`,
        caption: 'Returning `.None` from `step` marks an action disabled in that state; `check` pushes a `verify.FailureId` when an invariant fails.',
        highlights: [
          { line: 27, note: 'Disabled transitions return `.None`; reachable states are checked by `check`.' },
          { line: 38, note: 'Define a concrete mutant (`QModelBroken`) that drops a precondition to test your spec strength.' },
          { line: 63, note: '`sp.explore(verify.ExploreOptions {})` asserts all reachable states pass; `try_explore` returns `Explored { space, verdict }`.' },
          { line: 67, note: '`verify.breaks(...).assert_caught()` proves the spec catches the overflow bug.' },
        ],
      },
      {
        kind: 'compare',
        title: 'Never ignore try_* or .Unknown verdicts',
        avoidLabel: 'Avoid: discarding try_explore() result',
        avoid: `// try_explore asserts NOTHING if you ignore its verdict!
let _ = sp.try_explore(verify.ExploreOptions {})`,
        preferLabel: 'Prefer: asserting drivers or explicit verdict checks',
        prefer: `// Fails if .Violated or .Unknown
let _space = sp.explore(verify.ExploreOptions {})`,
        note: 'The `try_*`, `simulate`, and `verify.campaign` drivers never assert automatically. Always check the returned `Proof<A>`.',
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'adv-model-q1',
        prompt: 'What is the difference between `sp.explore()` and `sp.try_explore()` in `pkg/verify`?',
        options: [
          '`sp.try_explore()` runs on native threads while `sp.explore()` runs on the VM.',
          '`sp.explore()` asserts `.Proved`; `sp.try_explore()` returns `Proof<A>` without asserting until you check it.',
          '`sp.try_explore()` skips `Model.check`.',
          '`sp.explore()` disables `verify.breaks`.',
        ],
        answerIndex: 1,
        explanation: 'The `try_*` drivers return `Proof<A>` (`.Proved`, `.Bounded`, `.Sampled`, `.Violated`, `.Unknown`) without asserting so you can inspect them explicitly.',
      },
      {
        kind: 'choice',
        id: 'adv-model-q2',
        prompt: 'What happens in `pkg/verify` when a driver runs zero valid trials?',
        options: [
          'It returns `.Proved` because no counterexample was found.',
          'It returns `.Unknown` so vacuous runs never appear silently green.',
          'It retries with `seed: 0`.',
          'It panics with `bounds_check`.',
        ],
        answerIndex: 1,
        explanation: 'Zero valid trials yields `.Unknown`, ensuring a misconfigured generator or over-constrained precondition never produces a false pass.',
      },
    ],
    challenge: {
      title: 'Model-check a 2-slot ring buffer and its mutant',
      goal: 'Implement `verify.Model<RState, RAction>` for `RModel` (`count <= 2` invariant) with `.Write` and `.Read` actions, plus a broken mutant `RModelOver` that allows `.Write` when `count == 2`, and verify both with `sp.explore(verify.ExploreOptions {})` and `verify.breaks`.',
      packageBlood: `Package {
    name: "adv_verify_models"
    deps: [
        Dep { name: "verify", source: .Blood }
    ]
}
`,
      starterCode: `namespace adv.model_lab

@derive(Copy, Eq, Hash)
pub struct RState {
    count: u64
}

@derive(Copy, Eq)
pub enum RAction {
    Write
    Read
}

pub struct RModel {}
pub struct RModelOver {}

// TODO: implement verify.Model<RState, RAction> for RModel and RModelOver, then run sp.explore + verify.breaks`,
      solutionCode: `namespace adv.model_lab

@derive(Copy, Eq, Hash)
pub struct RState {
    count: u64
}

@derive(Copy, Eq)
pub enum RAction {
    Write
    Read
}

pub struct RModel {}

impl verify.Model<RState, RAction> for RModel {
    fn init(_m: RModel, mut out: Vec<RState>) {
        out.push(RState { count: 0 })
    }
    fn actions(_m: RModel, _s: RState, mut out: Vec<RAction>) {
        out.push(.Write)
        out.push(.Read)
    }
    fn step(_m: RModel, s: RState, a: RAction) -> Option<RState> {
        match a {
            .Write => if s.count < 2 { .Some(RState { count: s.count + 1 }) } else { .None }
            .Read => if s.count > 0 { .Some(RState { count: s.count - 1 }) } else { .None }
        }
    }
    fn check(_m: RModel, s: RState, mut broken: Vec<verify.FailureId>) {
        if s.count > 2 {
            broken.push(verify.FailureId.invariant("count_bound", .Custom("exceeds 2")))
        }
    }
}

pub struct RModelOver {}

impl verify.Model<RState, RAction> for RModelOver {
    fn init(_m: RModelOver, mut out: Vec<RState>) {
        out.push(RState { count: 0 })
    }
    fn actions(_m: RModelOver, _s: RState, mut out: Vec<RAction>) {
        out.push(.Write)
        out.push(.Read)
    }
    fn step(_m: RModelOver, s: RState, a: RAction) -> Option<RState> {
        match a {
            .Write => .Some(RState { count: s.count + 1 })
            .Read => if s.count > 0 { .Some(RState { count: s.count - 1 }) } else { .None }
        }
    }
    fn check(_m: RModelOver, s: RState, mut broken: Vec<verify.FailureId>) {
        if s.count > 2 {
            broken.push(verify.FailureId.invariant("count_bound", .Custom("exceeds 2")))
        }
    }
}

test "ring model proved and mutant caught" {
    let sp = verify.spec<RModel, RState, RAction>(RModel {})
    let _space = sp.explore(verify.ExploreOptions {})

    let bad = verify.spec<RModelOver, RState, RAction>(RModelOver {})
    let found = bad.try_explore(verify.ExploreOptions { max_states: .Some(16) })
    verify.breaks("overflow_write", found.verdict, verify.BreakOptions { op: .Some("count_bound") }).assert_caught()
}`,
      cliCommand: 'blood test',
      verifyHints: [
        'Return `.None` in `RModel.step` when `Write` sees `s.count >= 2` or `Read` sees `s.count == 0`.',
        'Push `verify.FailureId.invariant("count_bound", .Custom("exceeds 2"))` into `broken` when `s.count > 2`.',
        'Run `bad.try_explore(verify.ExploreOptions { max_states: .Some(16) })` and assert with `verify.breaks(...).assert_caught()`.',
      ],
    },
  },

  // =========================================================================
  // 11. Structured Fan-Out: scope, all, race_ok & CancelToken
  // =========================================================================
  {
    id: 'adv-structured-fanout',
    track: 'advanced',
    moduleTitle: 'Verification & Concurrency',
    order: 11,
    title: 'Structured Fan-Out: scope, all, race_ok & CancelToken',
    summary:
      'Eliminate orphan tasks with scope, fork, all, race, race_ok, and with_timeout. Swap PoolTasks for Tasks.Deterministic + SimClock in tests, and learn exactly what CancelToken wakes.',
    durationMin: 7,
    xp: 100,
    concepts: [
      'scope / fork / Task.join',
      'all / race / race_ok',
      'with_timeout & CancelToken',
      'PoolTasks vs Tasks.Deterministic + SimClock',
    ],
    sections: [
      {
        kind: 'prose',
        heading: 'No orphan tasks: scoped concurrency with virtual time tests',
        body: [
          'Concurrent code declares `needs { std.tasks.Tasks }`. Production wires `std.tasks.PoolTasks` (OS worker threads, tuned via `BLOOD_THREADS`), while tests swap in `std.tasks.Tasks.Deterministic` plus `std.tasks.SimClock` so VM fibers test timeouts and races deterministically in virtual time.',
          'Every `fork { ... }` lives inside `scope { ... }` (or `scope(max_concurrency = N)`) and returns a linear `Task<T, E>` that must be consumed with `Task.join`, `Task.join_ok`, or `Task.cancel`. Use `all` to fail fast, `race` for first completion, `race_ok` for first success, and `with_timeout(d)` to cancel and join slow work before failing `std.tasks.Timeout`.',
        ],
      },
      {
        kind: 'code',
        title: 'Structured fan-out, race_ok, and deterministic fiber tests',
        filename: 'src/tasks_fanout.blood',
        verify: false,
        code: `namespace adv.tasks_fanout

priv fn fetch_replica(id: u64, fail_fast: bool) -> u64 needs { std.tasks.Tasks } fails { std.NotFound } {
    if fail_fast { fail .NotFound }
    std.tasks.sleep(std.time.millis(10))
    id * 10
}

pub fn load_pair(x: u64) -> (u64, u64) needs { std.tasks.Tasks } fails { std.NotFound, std.tasks.Timeout } {
    with_timeout(std.time.seconds(1)) {
        // all cancels and joins siblings if either branch fails.
        let (a, b) = all {
            fetch_replica(x, false)?,
            fetch_replica(x + 1, false)?
        }
        (a, b)
    }
}

pub fn load_fastest() -> u64 needs { std.tasks.Tasks } fails { std.NotFound } {
    // race_ok ignores errors while another sibling can still succeed.
    race_ok {
        fetch_replica(1, true)?,
        fetch_replica(2, false)?
    }
}

test "deterministic fibers run virtual time instantly" {
    provide { std.tasks.Tasks.Deterministic, std.tasks.SimClock } {
        assert load_fastest() == 20
        let (a, b) = load_pair(3)
        assert a == 30 && b == 40
    }
}`,
        caption: 'Swap `PoolTasks` for `Tasks.Deterministic` + `SimClock` on `--engine vm` to test sleeps and timeouts instantaneously.',
        highlights: [
          { line: 10, note: '`with_timeout` cancels and joins inner work, failing `std.tasks.Timeout` when elapsed (`d <= 0` immediately).' },
          { line: 12, note: '`all { ... }` joins every branch and propagates the first failure after cancelling siblings.' },
          { line: 22, note: '`race_ok` keeps waiting for a healthy sibling even when an earlier branch fails.' },
          { line: 29, note: '`Tasks.Deterministic` runs single-threaded VM fibers with virtual time from `SimClock`.' },
        ],
      },
      {
        kind: 'callout',
        tone: 'warning',
        title: 'What CancelToken wakes (and what it does not)',
        body: 'Cancelling `scope_token()` or a `CancelSource` wakes `sleep`, `CancelToken.wait`, `WaitFlag.wait_cancel`, and (except on VM fibers) `wait_any`. It does NOT wake `Channel.recv`, `Semaphore.acquire`, `Latch.wait` (use `_timeout` variants), or `Channel.send` (use `try_send` or close the channel).',
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'adv-fanout-q1',
        prompt: 'Which combinator returns the first successful branch and lets failing branches finish without cancelling healthy siblings?',
        options: [
          '`all { ... }`',
          '`race { ... }`',
          '`race_ok { ... }`',
          '`scope { ... }`',
        ],
        answerIndex: 2,
        explanation: '`race` returns the first value OR typed failure and cancels siblings; `race_ok` ignores errors while another branch can still succeed.',
      },
      {
        kind: 'choice',
        id: 'adv-fanout-q2',
        prompt: 'Which blocking call is NOT automatically woken when a `CancelToken` is cancelled?',
        options: [
          '`std.tasks.sleep`',
          '`CancelToken.wait`',
          '`WaitFlag.wait_cancel`',
          '`Semaphore.acquire` (use `acquire_timeout` instead)',
        ],
        answerIndex: 3,
        explanation: 'Cancellation wakes `sleep`, `CancelToken.wait`, `WaitFlag.wait_cancel`, and (outside VM fibers) `wait_any`—not `Semaphore.acquire`, `Latch.wait`, or `Channel.recv`/`send`.',
      },
    ],
    challenge: {
      title: 'Deterministic race_ok under virtual time',
      goal: 'Write `first_valid(a: u64, b: u64) -> u64 needs { std.tasks.Tasks } fails { std.NotFound }` using `race_ok` where `0` fails `.NotFound` and non-zero succeeds after sleeping `5ms`, then verify it under `Tasks.Deterministic` and `SimClock`.',
      starterCode: `namespace adv.fanout_lab

priv fn probe(v: u64) -> u64 needs { std.tasks.Tasks } fails { std.NotFound, std.tasks.Cancelled } {
    if v == 0 { fail std.NotFound {} }
    std.tasks.sleep(std.time.millis(5))?
    v
}

pub fn first_valid(a: u64, b: u64) -> u64 needs { std.tasks.Tasks } fails { std.NotFound, std.tasks.Cancelled } {
    // TODO: use race_ok so a failing branch does not cancel the healthy one
    probe(a)?
}

test "deterministic race_ok" {
    provide { std.tasks.Tasks.Deterministic, std.tasks.SimClock } {
        assert first_valid(0, 7)? == 7
    }
}`,
      solutionCode: `namespace adv.fanout_lab

priv fn probe(v: u64) -> u64 needs { std.tasks.Tasks } fails { std.NotFound, std.tasks.Cancelled } {
    if v == 0 { fail std.NotFound {} }
    std.tasks.sleep(std.time.millis(5))?
    v
}

pub fn first_valid(a: u64, b: u64) -> u64 needs { std.tasks.Tasks } fails { std.NotFound, std.tasks.Cancelled } {
    race_ok {
        probe(a)?,
        probe(b)?
    }
}

test "deterministic race_ok" {
    provide { std.tasks.Tasks.Deterministic, std.tasks.SimClock } {
        assert first_valid(0, 7)? == 7
    }
}`,
      cliCommand: 'blood test --engine vm src/fanout_lab.blood',
      verifyHints: [
        'Separate `race_ok` branches with commas and propagate `?` inside each branch.',
        'Run with `--engine vm` because `Tasks.Deterministic` uses VM fibers.',
      ],
    },
  },

  // =========================================================================
  // 12. Channel, Shared<Mutex<T>>, Atomic & par_for_chunks_mut
  // =========================================================================
  {
    id: 'adv-sync-parallel',
    track: 'advanced',
    moduleTitle: 'Verification & Concurrency',
    order: 12,
    title: 'Channel, Shared<Mutex<T>>, Atomic & par_for_chunks_mut',
    summary:
      'Drain linear Channels and Sinks cleanly without deadlocks, share mutable state via Shared<Mutex<T>> and Atomic Ordering, and parallelize slices with par_for_chunks_mut and par_map_dynamic.',
    durationMin: 7,
    xp: 100,
    concepts: [
      'Channel.close vs Channel.release & Sink',
      'Shared<Mutex<T>>',
      'Atomic & Ordering.{Acquire, Release}',
      'par_for_chunks_mut / par_map_dynamic',
    ],
    sections: [
      {
        kind: 'prose',
        heading: 'Linear channels, shared locks, and data-parallel slices',
        body: [
          '`std.sync.Channel<T>` is a linear MPMC FIFO (`0` = unbounded). `Channel.close(ch)` wakes waiters while keeping the handle alive so consumers can drain remaining items; `Channel.release(move ch)` consumes and frees the handle (for linear payloads, use `close_drain` or `into_vec`). Releasing the last producer `Sink` closes the channel automatically.',
          'To share mutable state across tasks, wrap a `Mutex<T>` in atomic-RC `Shared.new_mutex(move v)` and call `s.share()` for workers (keep closure calls like `Shared.with_mutex` in a named helper `fn` rather than inline inside `fork`). For lock-free flags use `Atomic<T>` with explicit `Ordering`, and for CPU-bound slices use `par_for_chunks_mut` (`chunk_len == 0` traps) or work-stealing `par_map_dynamic`.',
        ],
      },
      {
        kind: 'code',
        title: 'Channel/Sink shutdown, Shared<Mutex<T>>, Atomic, and par_for_chunks_mut',
        filename: 'src/sync_demo.blood',
        verify: false,
        code: `namespace adv.sync_demo

/// Named helper keeps closures out of fork { ... } bodies.
priv fn bump_total(s: Shared<Mutex<u64>>, n: u64) {
    Shared.with_mutex(s) { mut total =>
        total += n
    }
}

pub fn run_pipeline(items: Vec<u64>) -> u64 needs { std.tasks.Tasks } {
    let ch = Channel.new<u64>(4)
    let sink = ch.sink()
    let total = Shared.new_mutex<u64>(0)
    let done = Atomic.new<u64>(0)

    scope {
        let producer = fork {
            for x in items {
                sink.send(x)
            }
            // Releasing the last Sink closes the channel and wakes recv().
            Sink.release(move sink)
            done.store(1, Ordering.Release)
        }
        let s_worker = total.share()
        let consumer = fork {
            while try ch.recv() is .Ok(v) {
                bump_total(s_worker, v)
            }
            Shared.release_mutex(move s_worker)
        }
        Task.join_ok(move producer)
        Task.join_ok(move consumer)
    }

    assert done.load(Ordering.Acquire) == 1
    Channel.release(move ch)
    let out = Shared.with_mutex(total) { v => v }
    Shared.release_mutex(move total)
    out
}

pub fn scale_parallel(mut buf: [f32], factor: f32) needs { std.tasks.Tasks } {
    std.tasks.par_for_chunks_mut(mut buf, 256) { _chunk_idx, mut chunk =>
        for i in 0..chunk.len() {
            chunk[i] *= factor
        }
    }
}`,
        caption: 'Mutable closure bindings (`mut total =>`) are direct mutable places in Blood: write `total += n`, never `*total += n`.',
        highlights: [
          { line: 5, note: '`mut total =>` is a direct mutable place (`total += n`), and placing it in a named `fn` avoids closure-in-`fork` issues.' },
          { line: 22, note: 'Releasing the final `Sink` closes the channel so blocked `ch.recv()` wakes cleanly.' },
          { line: 23, note: 'Pair `Ordering.Release` on `store` with `Ordering.Acquire` on `load`.' },
          { line: 44, note: '`par_for_chunks_mut` hands each worker a disjoint `mut` slice (`chunk_len == 0` traps).' },
        ],
      },
      {
        kind: 'table',
        title: 'Picking the right concurrency primitive',
        headers: ['Primitive', 'Heap Alloc', 'Ownership', 'Use When'],
        rows: [
          ['`Atomic<T>`', 'None (inline)', 'Affine', 'Single int/bool counters or `Acquire`/`Release` flags'],
          ['`Mutex<T>`', 'None (inline)', 'Linear', 'Protecting state borrowed by scoped `fork`s'],
          ['`Shared<Mutex<T>>`', '1 atomic-RC box', 'Linear (`release_mutex`)', 'Sharing mutable state across dynamic worker handles'],
          ['`Channel<T>` + `Sink<T>`', 'Queue buffer', 'Linear (`close` vs `release`)', 'MPMC producer/consumer pipelines with backpressure'],
          ['`par_for_chunks_mut`', 'Uses `PoolTasks`', 'Disjoint `mut` slices', 'Even CPU-bound array passes (`chunk_len > 0`)'],
          ['`par_map_dynamic`', 'Result `Vec`', 'Work-stealing', 'Uneven per-item CPU cost across workers'],
        ],
      },
      {
        kind: 'compare',
        title: 'Closing producers before joining consumers',
        avoidLabel: 'Avoid: joining consumer while channel stays open',
        avoid: `scope {
    let c = fork { while try ch.recv() is .Ok(v) { process(v) } }
    Task.join_ok(move c)  // Deadlocks: nobody closed ch!
}
Channel.release(move ch)`,
        preferLabel: 'Prefer: release last Sink (or call Channel.close) before joining',
        prefer: `scope {
    let p = fork {
        sink.send(1)
        Sink.release(move sink)
    }
    let c = fork { while try ch.recv() is .Ok(v) { process(v) } }
    Task.join_ok(move p)
    Task.join_ok(move c)
}
Channel.release(move ch)`,
        note: '`Channel.close(ch)` wakes waiters and keeps the handle alive for draining; `Channel.release(move ch)` consumes the handle.',
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'adv-sync-q1',
        prompt: 'What is the difference between `Channel.close(ch)` and `Channel.release(move ch)`?',
        options: [
          'They are aliases that both free the channel immediately.',
          '`Channel.close(ch)` wakes waiters and keeps the handle alive for draining; `Channel.release(move ch)` consumes and frees the handle for discardable `T`.',
          '`Channel.release` works on linear `T` without draining.',
          '`Channel.close` only works under `Tasks.Deterministic`.',
        ],
        answerIndex: 1,
        explanation: 'Closing wakes waiters while keeping the linear handle live so consumers can drain queued items; releasing consumes the handle (use `close_drain` or `into_vec` for linear `T`).',
      },
      {
        kind: 'fix',
        id: 'adv-sync-q2',
        prompt: 'Fix this atomic publication and parallel update: avoid `chunk_len == 0`, use brace closure syntax (`=>`), and pair `Release`/`Acquire`.',
        brokenCode: `pub fn publish_and_scale(mut data: [u64], flag: Atomic<u64>) needs { std.tasks.Tasks } {
    std.tasks.par_for_chunks_mut(mut data, 0) { |_idx, mut chunk|
        for i in 0..chunk.len() { chunk[i] *= 2 }
    }
    flag.store(1, Ordering.Relaxed)
    assert flag.load(Ordering.Relaxed) == 1
}`,
        hint: 'Pass a non-zero chunk length like `64`, replace `|_idx, mut chunk|` with `_idx, mut chunk =>`, and use `Ordering.Release` / `Ordering.Acquire`.',
        solutionCode: `pub fn publish_and_scale(mut data: [u64], flag: Atomic<u64>) needs { std.tasks.Tasks } {
    std.tasks.par_for_chunks_mut(mut data, 64) { _idx, mut chunk =>
        for i in 0..chunk.len() { chunk[i] *= 2 }
    }
    flag.store(1, Ordering.Release)
    assert flag.load(Ordering.Acquire) == 1
}`,
        explanation: '`par_for_chunks_mut` traps when `chunk_len == 0`, closures use `=>`, and `Release`/`Acquire` orders prior writes before the flag becomes visible.',
        mustInclude: ['par_for_chunks_mut(mut data, 64)', '_idx, mut chunk =>', 'Ordering.Release', 'Ordering.Acquire'],
        mustExclude: [', 0)', '|_idx'],
      },
    ],
    challenge: {
      title: 'Work-stealing map with par_map_dynamic',
      goal: 'Write `square_all(xs: [u64]) -> Vec<u64> needs { std.tasks.Tasks }` using `std.tasks.par_map_dynamic(xs, 4) { x => x * x }` and verify it under `Tasks.Deterministic`.',
      starterCode: `namespace adv.sync_lab

pub fn square_all(xs: [u64]) -> Vec<u64> needs { std.tasks.Tasks } {
    // TODO: use std.tasks.par_map_dynamic(xs, 4)
    let _ = xs
    []
}

test "par_map_dynamic squares every element" {
    provide { std.tasks.Tasks.Deterministic } {
        let got = square_all([1, 2, 3, 4, 5])
        assert got[0] == 1 && got[4] == 25
    }
}`,
      solutionCode: `namespace adv.sync_lab

pub fn square_all(xs: [u64]) -> Vec<u64> needs { std.tasks.Tasks } {
    std.tasks.par_map_dynamic(xs, 4) { x => x * x }
}

test "par_map_dynamic squares every element" {
    provide { std.tasks.Tasks.Deterministic } {
        let got = square_all([1, 2, 3, 4, 5])
        assert got[0] == 1 && got[4] == 25
    }
}`,
      cliCommand: 'blood test --engine vm src/sync_lab.blood',
      verifyHints: [
        'Use chunk length `4` (must be > 0) and brace closure syntax `{ x => x * x }`.',
        'Run on `--engine vm` because `Tasks.Deterministic` uses VM fibers.',
      ],
    },
  },

  // =========================================================================
  // 13. @budget(max_heap_allocs: 0), blood profile & SIMD128
  // =========================================================================
  {
    id: 'adv-perf-simd',
    track: 'advanced',
    moduleTitle: 'Performance & FFI',
    order: 13,
    title: '@budget(max_heap_allocs: 0), blood profile & SIMD128',
    summary:
      'Measure with blood profile and blood bench, lock zero-alloc hot paths with @budget wrappers and heap_allocs() deltas, vectorize with std.simd.u8x32 and f32x4, and defend untrusted lookups with std.SecureMap.',
    durationMin: 8,
    xp: 120,
    concepts: [
      'blood profile & blood bench',
      '@budget(max_heap_allocs: 0)',
      'std.perf.heap_allocs() deltas',
      'std.simd.u8x32 & f32x4',
      'std.SecureMap & Poll vs Uring',
    ],
    sections: [
      {
        kind: 'prose',
        heading: 'Measure first, vectorize cleanly, lock in the win',
        body: [
          'Always measure before optimizing: `blood profile ENTRY --lines`, `--alloc`, `--heap-live`, `--asm`, and `--prove` pinpoint where time and allocations go, while `--save TAG` / `--compare TAG` exits `2` on regressions. Microbenchmarks are public `bench_*` functions taking `mut b: std.perf.Bencher` and returning `u64`, discovered by `blood bench`.',
          'Once a hot path is zero-allocation, lock it with `@budget(max_heap_allocs: 0, max_buffer_copies: 0)` on a private test wrapper (not a hot cross-unit leaf, because `@budget` disables inlining) or check deltas of monotonic `std.perf.heap_allocs()`. Vectorize tight loops with `std.simd.u8x32` and `std.simd.f32x4`.',
        ],
      },
      {
        kind: 'code',
        title: 'SIMD128/256 scanning, @budget test wrapper, and heap_allocs() deltas',
        filename: 'src/perf_simd.blood',
        verify: false,
        code: `namespace adv.perf_simd

/// Counts newline bytes using 32-byte SIMD lanes (two u8x32 beat u8x64 on x86-64-v3).
pub fn count_newlines(data: [u8]) -> u64 {
    let target = std.simd.u8x32.splat('\\n')
    let count: u64 = 0
    let i: u64 = 0
    while i + 32 <= data.len() {
        let chunk = std.simd.u8x32.load_slice(data, i)
        let mask = std.simd.boolx32.bitmask(chunk == target).to_u64()
        count += mask.count_ones().to_u64()
        i += 32
    }
    while i < data.len() {
        if data[i] == '\\n' { count += 1 }
        i += 1
    }
    count
}

/// Scales 4 floats at a time with std.simd.f32x4.
pub fn scale_f32(mut xs: [f32], gain: f32) {
    let vgain = std.simd.f32x4.splat(gain)
    let i: u64 = 0
    while i + 4 <= xs.len() {
        let v = std.simd.f32x4.load_slice(xs, i)
        std.simd.f32x4.store_slice(v * vgain, mut xs, i)
        i += 4
    }
    while i < xs.len() {
        xs[i] *= gain
        i += 1
    }
}

/// Put @budget on a private test wrapper so hot leaves stay inline-eligible.
@budget(max_heap_allocs: 0, max_buffer_copies: 0)
priv fn check_zero_alloc(data: [u8]) -> u64 {
    count_newlines(data)
}

pub fn bench_newlines(mut b: std.perf.Bencher) -> u64 {
    let sample = b"alpha\\nbeta\\ngamma\\ndelta\\nepsilon\\nzeta\\neta\\ntheta\\n"
    let acc: u64 = 0
    while b.step() {
        acc = acc.wrapping_add(count_newlines(sample).black_box())
    }
    acc
}

test "heap_allocs deltas stay zero after warmup" {
    let sample = b"a\\nb\\nc\\n"
    let _ = check_zero_alloc(sample)
    let a0 = std.perf.heap_allocs()
    let c0 = std.perf.buffer_copies()
    assert count_newlines(sample) == 3
    assert std.perf.heap_allocs() - a0 == 0
    assert std.perf.buffer_copies() - c0 == 0
}`,
        caption: '`heap_allocs()` and `buffer_copies()` are monotonic per-thread counters: always compare deltas.',
        highlights: [
          { line: 9, note: '`load_slice` and `store_slice` emit SIMD loads/stores while preserving bounds safety.' },
          { line: 37, note: 'Place `@budget` on a private wrapper or outer loop so hot leaves stay inline-eligible.' },
          { line: 46, note: '`x.black_box()` prevents dead-code elimination inside `blood bench`.' },
          { line: 54, note: 'Always subtract `before` from `after`—per-thread counters never reset to zero.' },
        ],
      },
      {
        kind: 'prose',
        heading: 'Clone elimination, Poll vs Uring, and std.SecureMap',
        body: [
          'Avoid accidental copies by borrowing with `v.get_view(i)` and `m.get_view(k)` instead of `.get(...)`, moving with `std.mem.take`/`replace` and `Vec.append_move`, and reusing `std.bytes.Bytes` via `.clear()`. For async I/O on Linux, keep a `std.sys.Poll` fallback whenever `std.sys.Uring.open` returns `.None`.',
          'Because `std.Map`, `std.Set`, and `std.OrderedMap` use a deterministic **unseeded** hash, adversarial keys can trigger O(n) HashDoS. Always use `std.SecureMap<K, V>` (keyed SipHash-1-3) for untrusted user or network keys.',
        ],
      },
      {
        kind: 'compare',
        title: 'Clone-free lookups and HashDoS-safe maps',
        avoidLabel: 'Avoid: silent clones and unseeded Map on untrusted keys',
        avoid: `// Clones on hit
let user = users.get(id)?
// Unseeded hash: vulnerable to HashDoS on HTTP keys
let headers = Map.new<str, str>()`,
        preferLabel: 'Prefer: borrowed get_view and std.SecureMap',
        prefer: `// Zero-clone borrowed view
let .Some(user) = users.get_view(id) else { fail .NotFound }
// Keyed SipHash-1-3 defends untrusted keys
let headers = std.SecureMap.new<str, str>()`,
        note: 'Split tiny `@inline` fast paths from `@cold` slow paths (never combine both on one function).',
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'adv-perf-q1',
        prompt: 'Why should `@budget(max_heap_allocs: 0)` normally live on a private test wrapper instead of a hot cross-unit inner leaf function?',
        options: [
          'It disables bounds checking inside the function.',
          'It disables inlining on the annotated function and emits a TLS deadline frame when calling across compilation units.',
          'It only compiles under `--engine vm`.',
          'It resets `std.perf.heap_allocs()` to zero on entry.',
        ],
        answerIndex: 1,
        explanation: 'A `@budget` stops automatic inlining and adds a TLS deadline save/restore across compilation units, so wrapping an outer loop or test helper keeps hot leaves fast.',
      },
      {
        kind: 'fix',
        id: 'adv-perf-q2',
        prompt: 'Fix this lookup: defend untrusted keys with `std.SecureMap`, avoid cloning via `get_view`, and assert a `heap_allocs()` delta instead of `== 0`.',
        brokenCode: `pub fn lookup_len(m: Map<str, str>, key: str) -> u64 {
    let v = m.get(key) ?? ""
    assert std.perf.heap_allocs() == 0
    v.len()
}`,
        hint: 'Switch to `std.SecureMap<str, str>`, borrow with `m.get_view(key)`, and subtract `before` from `std.perf.heap_allocs()`.',
        solutionCode: `pub fn lookup_len(m: std.SecureMap<str, str>, key: str) -> u64 {
    let before = std.perf.heap_allocs()
    let n = match m.get_view(key) {
        .Some(v) => v.len()
        .None => 0
    }
    assert std.perf.heap_allocs() - before == 0
    n
}`,
        explanation: '`std.SecureMap` prevents HashDoS, `get_view` avoids cloning, and `heap_allocs()` is monotonic per thread so always compare deltas.',
        mustInclude: ['std.SecureMap', 'get_view', 'heap_allocs() - before'],
        mustExclude: ['m.get(key)', 'heap_allocs() == 0'],
      },
    ],
    challenge: {
      title: 'Zero-alloc SIMD space counter & budget wrapper',
      goal: 'Write `count_spaces(data: [u8]) -> u64` using `std.simd.u8x32` with a scalar tail, wrap it in a private `@budget(max_heap_allocs: 0, max_buffer_copies: 0)` function, and add a delta-checking test plus `bench_spaces`.',
      starterCode: `namespace adv.perf_lab

pub fn count_spaces(data: [u8]) -> u64 {
    // TODO: scan 32-byte chunks with std.simd.u8x32, then scalar tail
    let _ = data
    0
}

// TODO: add @budget(max_heap_allocs: 0, max_buffer_copies: 0) wrapper and bench_spaces`,
      solutionCode: `namespace adv.perf_lab

pub fn count_spaces(data: [u8]) -> u64 {
    let sp = std.simd.u8x32.splat(' ')
    let count: u64 = 0
    let i: u64 = 0
    while i + 32 <= data.len() {
        let chunk = std.simd.u8x32.load_slice(data, i)
        count += std.simd.boolx32.bitmask(chunk == sp).to_u64().popcount()
        i += 32
    }
    while i < data.len() {
        if data[i] == ' ' { count += 1 }
        i += 1
    }
    count
}

@budget(max_heap_allocs: 0, max_buffer_copies: 0)
priv fn check_spaces(data: [u8]) -> u64 {
    count_spaces(data)
}

pub fn bench_spaces(mut b: std.perf.Bencher) -> u64 {
    let line = b"one two three four five six seven eight nine ten "
    let acc: u64 = 0
    while b.step() {
        acc = acc.wrapping_add(count_spaces(line).black_box())
    }
    acc
}

test "count_spaces stays zero-alloc" {
    let line = b"one two three four five six seven eight nine ten "
    let _ = check_spaces(line)
    let a0 = std.perf.heap_allocs()
    let c0 = std.perf.buffer_copies()
    assert count_spaces(line) == 10
    assert std.perf.heap_allocs() - a0 == 0
    assert std.perf.buffer_copies() - c0 == 0
}`,
      cliCommand: 'blood test src/perf_lab.blood',
      verifyHints: [
        'Warm up once via `check_spaces(line)` before sampling `a0` and `c0`, then assert both deltas equal `0`.',
        'Run `blood bench -k spaces` afterward to measure throughput.',
      ],
    },
  },

  // =========================================================================
  // 14. C FFI, @export, Hot-Reload & Pure-Core Capstone
  // =========================================================================
  {
    id: 'adv-ffi-capstone',
    track: 'advanced',
    moduleTitle: 'Performance & FFI',
    order: 14,
    title: 'C FFI, @export, Hot-Reload & Pure-Core Capstone',
    summary:
      'Bridge cleanly to C with extern service, @export, signal-safe @c_fn, and abi.C/abi.Metal headers. Ship cdylib, staticlib, and --export-rt hot-reload builds, and assemble a pure-core / effectful-shell capstone.',
    durationMin: 8,
    xp: 140,
    concepts: [
      'extern service & std.Unsafe',
      '@export & @c_fn(signal_safe: true)',
      'abi.C / abi.Metal',
      '--emit cdylib / staticlib / dylib & --export-rt',
      'Pure-core / effectful-shell capstone',
    ],
    sections: [
      {
        kind: 'prose',
        heading: 'Explicit C boundaries, signal-safe callbacks, and hot-reload',
        body: [
          'Declare native symbols in `package.blood` under `ffi: Ffi { symbols: [...] }`, import them with `extern service`, and confine raw pointer work (`Ptr`/`MutPtr`) behind `std.Unsafe`. Exports use `@export("sym")` (non-generic, no `fails`), while POSIX signal handlers require `@c_fn("sym", signal_safe: true)`—which forbids `provide`, task scopes, and `@budget`, lowering traps directly to `@llvm.trap()`.',
          'Derive `abi.C` and `abi.Metal` on `@repr(C)` structs to emit headers from one source of truth. Build C-ABI libraries with `--emit cdylib --emit-header out.h` or `--emit staticlib`, and enable live hot-reload plugins by building the host with `--export-rt` and plugins with `--dev --emit dylib --state-type app.State`.',
        ],
      },
      {
        kind: 'code',
        title: 'extern service, @export, signal-safe @c_fn, and abi.C / abi.Metal',
        filename: 'src/ffi_bridge.blood',
        verify: false,
        code: `namespace adv.ffi_bridge

/// C import declared in package.blood under ffi.symbols: ["c_checksum"].
extern service ChecksumLib {
    fn checksum(data: [u8]) -> u32 = "c_checksum"
}

/// Shared layout usable from Blood, C11 headers, and Metal shaders.
@repr(C)
@derive(abi.C, abi.Metal, Copy)
pub struct Quad {
    rect: std.simd.f32x4
    color: u32
}

/// Signal handler: no provide, no task scope, no @budget.
@c_fn("on_sigusr1", signal_safe: true)
pub fn on_sigusr1(_sig: i32) {
    // Minimal async-signal-safe stub.
}

/// Non-generic, no fails; slices pass as (ptr, size_t).
@export("bt_hash_bytes")
pub fn bt_hash_bytes(data: [u8]) -> u32 {
    provide { ChecksumLib } {
        ChecksumLib.checksum(data)
    }
}

pub fn emit_quad_header() -> str {
    let decl = abi.C.c_decl(Option<Quad>.None)
    abi.c_header("QUAD_TYPES_H", [decl])
}`,
        caption: 'No trailing `;` on `extern service` op signatures, and use `std.simd.f32x4` for 4-lane float vectors.',
        highlights: [
          { line: 5, note: 'Add `fails { std.os.Errno }` on `extern service` ops to turn negative C returns into typed errno failures.' },
          { line: 12, note: '`std.simd.f32x4` pairs with `@derive(abi.C, abi.Metal, Copy)` for C11 and Metal shader headers.' },
          { line: 17, note: 'Never install a plain `@export` as a POSIX signal handler—always use `@c_fn(..., signal_safe: true)`.' },
        ],
      },
      {
        kind: 'table',
        title: 'Shipping native libraries and hot-reload plugins',
        headers: ['Command', 'Artifact', 'Key Detail'],
        rows: [
          ['`blood build PKG --emit cdylib --emit-header out.h -o libfoo.so`', 'Shared C library + `.h`', 'Runtime hidden; header declares `blood_thread_enter/leave` & `blood_cdylib_last_trap`'],
          ['`blood build PKG --emit staticlib --target ios-arm64 -o libfoo.a`', 'Static archive', 'Apple arm64 or Linux x86-64/arm64 (glibc or musl)'],
          ['`blood build app.main --export-rt -o host`', 'Hot-reload host', 'Exports the Blood runtime symbol table for live plugins'],
          ['`blood build app.tick --dev --emit dylib --state-type app.State -o tick.dylib`', 'Hot-reload plugin', 'Reuses the host runtime and validates state layout against `app.State`'],
        ],
      },
      {
        kind: 'prose',
        heading: 'Capstone: pure core, thin effectful shell',
        body: [
          'Every durable Blood system separates a **pure core** (compact layouts, pure state transitions, zero `needs`, verifiable with `pkg/verify` and `@budget`) from a thin **effectful shell** (narrow services, `MemFs`-swappable layers, and audited FFI adapters).',
          'Below, `add_task` and `toggle_task` stay completely pure while `TaskStore` isolates persistence behind a 1-method service seam.',
        ],
      },
      {
        kind: 'code',
        title: 'Capstone: pure task core + swappable TaskStore shell',
        filename: 'src/tasks_capstone.blood',
        verify: true,
        code: `namespace adv.capstone

@derive(Copy, Eq)
pub enum Status {
    Open
    Done
}

pub struct TaskItem {
    id: u64
    title: str
    status: Status = Status.Open
}

pub struct TaskList {
    next_id: u64 = 1
    items: Vec<TaskItem> = []
}

/// Pure transitions: zero needs, zero hidden RC.
pub fn add_task(mut list: TaskList, title: str) -> u64 {
    let id = list.next_id
    list.next_id += 1
    list.items.push(TaskItem { id, title })
    id
}

pub fn toggle_task(mut list: TaskList, id: u64) -> bool {
    for i in 0..list.items.len() {
        if list.items[i].id == id {
            let cur = list.items[i].status
            list.items[i].status = match cur {
                .Open => .Done
                .Done => .Open
            }
            return true
        }
    }
    false
}

/// Thin service seam for persistence.
pub service TaskStore {
    fn save_count(count: u64) -> () fails { std.sys.IoError }
}

pub layer TaskStore.File(path: str): TaskStore needs { std.sys.Fs } fails { std.sys.IoError } {
    fn save_count(count: u64) -> () fails { std.sys.IoError } {
        let out = std.bytes.Bytes.new()
        out.push_u64(count)
        std.sys.Fs.write(path, out.into_vec())
    }
}

pub fn commit_new_task(mut list: TaskList, title: str) -> u64 needs { TaskStore } fails { std.sys.IoError } {
    let id = add_task(mut list, title)
    TaskStore.save_count(list.items.len())?
    id
}

test "capstone core runs pure, shell swaps MemFs" {
    let list = TaskList {}
    provide { std.sys.MemFs } {
        provide { TaskStore.File("count.txt") } {
            let id = commit_new_task(mut list, "ship blood 0.0.30")?
            assert id == 1
            assert toggle_task(mut list, id)
            assert list.items[0].status is .Done
        }
        assert std.sys.Fs.read_text("count.txt")? == "1"
    }
}`,
        caption: 'Pure core + thin service shell brings layouts, layers, zero-copy I/O, deterministic tests, and audited FFI into one architecture.',
        highlights: [
          { line: 21, note: 'Pure core: ready for `verify.property`, `Model<S, A>`, and `@budget(max_heap_allocs: 0)`.' },
          { line: 43, note: 'One-method service seam isolates all filesystem authority.' },
          { line: 63, note: '`MemFs` + `TaskStore.File` tests the full stack offline with zero mocks.' },
        ],
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'adv-ffi-q1',
        prompt: 'Which flag must the host executable be built with when hot-reloading a Blood plugin built with `--emit dylib`?',
        options: [
          '`--emit cdylib`',
          '`--export-rt`',
          '`--allow-undefined`',
          '`--frozen`',
        ],
        answerIndex: 1,
        explanation: 'Build the host with `--export-rt` and plugins with `--dev --emit dylib --state-type app.State` so the plugin reuses the host runtime safely.',
      },
      {
        kind: 'fix',
        id: 'adv-ffi-q2',
        prompt: 'Fix this FFI export and signal handler: remove `<T>` and `fails` from `@export`, and mark `sig_handler` with `@c_fn(..., signal_safe: true)`.',
        brokenCode: `@export("count_buf")
pub fn count_buf<T>(data: [T]) -> u64 fails { std.NotFound } {
    data.len()
}

@export("sig_handler")
pub fn sig_handler(_sig: i32) {
}`,
        hint: 'Use concrete `[u8]` with no `fails` row on `count_buf`, and replace `@export("sig_handler")` with `@c_fn("sig_handler", signal_safe: true)`.',
        solutionCode: `@export("count_buf")
pub fn count_buf(data: [u8]) -> u64 {
    data.len()
}

@c_fn("sig_handler", signal_safe: true)
pub fn sig_handler(_sig: i32) {
}`,
        explanation: '`@export` functions must be non-generic and cannot declare `fails`. POSIX signal handlers must use `@c_fn("sym", signal_safe: true)`.',
        errorCode: 'extern_signature',
        mustInclude: ['pub fn count_buf(data: [u8]) -> u64', '@c_fn("sig_handler", signal_safe: true)'],
        mustExclude: ['<T>', 'fails {', '@export("sig_handler")'],
      },
    ],
    challenge: {
      title: 'Wire a pure-core board behind a swappable TaskStore',
      goal: 'Implement `done_count(b: Board) -> u64`, define `service TaskStore` with `fn save_done(n: u64) -> () fails { std.sys.IoError }`, implement `TaskStore.File(path: str)`, and verify `done_count` persists to `done.txt` under `std.sys.MemFs`.',
      starterCode: `namespace adv.capstone_lab

@derive(Copy, Eq)
pub enum Status {
    Open
    Done
}

pub struct Item {
    id: u64
    title: str
    status: Status = Status.Open
}

pub struct Board {
    items: Vec<Item> = []
}

pub fn done_count(b: Board) -> u64 {
    // TODO: count items whose status is .Done
    let _ = b
    0
}

pub service TaskStore {
    fn save_done(n: u64) -> () fails { std.sys.IoError }
}

// TODO: implement TaskStore.File(path: str) and save done_count(b) under MemFs

test "saves done count into MemFs" {
    let b = Board { items: [Item { id: 1, title: "a", status: .Done }, Item { id: 2, title: "b" }] }
    assert done_count(b) == 1
}`,
      solutionCode: `namespace adv.capstone_lab

@derive(Copy, Eq)
pub enum Status {
    Open
    Done
}

pub struct Item {
    id: u64
    title: str
    status: Status = Status.Open
}

pub struct Board {
    items: Vec<Item> = []
}

pub fn done_count(b: Board) -> u64 {
    let n: u64 = 0
    for item in b.items {
        if item.status is .Done { n += 1 }
    }
    n
}

pub service TaskStore {
    fn save_done(n: u64) -> () fails { std.sys.IoError }
}

pub layer TaskStore.File(path: str): TaskStore needs { std.sys.Fs } fails { std.sys.IoError } {
    fn save_done(n: u64) -> () fails { std.sys.IoError } {
        let buf = std.bytes.Bytes.new()
        buf.push_u64(n)
        std.sys.Fs.write(path, buf.into_vec())?
    }
}

test "saves done count into MemFs" {
    let b = Board { items: [Item { id: 1, title: "a", status: .Done }, Item { id: 2, title: "b" }] }
    assert done_count(b) == 1
    provide { std.sys.MemFs } {
        provide { TaskStore.File("done.txt") } {
            TaskStore.save_done(done_count(b))?
        }
        assert std.sys.Fs.read_text("done.txt")? == "1"
    }
}`,
      cliCommand: 'blood test src/capstone_lab.blood',
      verifyHints: [
        'Borrow with `for item in b.items` and check `if item.status is .Done`.',
        'Use `buf.push_u64(n)` and `buf.into_vec()` to write decimal text with zero extra copy.',
        'Wrap `provide { TaskStore.File("done.txt") }` inside `provide { std.sys.MemFs }`.',
      ],
    },
  },
]
