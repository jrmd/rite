import type { Lesson } from '../types/curriculum'

export const WASM_TRACK: Lesson[] = [
  // =========================================================================
  // 1. Target wasm32-unknown-unknown & --emit cdylib
  // =========================================================================
  {
    id: 'wasm-setup-target',
    track: 'wasm',
    moduleTitle: 'WASM Foundations',
    order: 1,
    title: 'Target wasm32-unknown-unknown & --emit cdylib',
    summary:
      'Compile Blood to bare 32-bit WebAssembly with wasm32-unknown-unknown, emit JavaScript-ready libraries with --emit cdylib, and avoid the wasm32-wasip1 trap.',
    durationMin: 6,
    xp: 100,
    concepts: [
      'wasm32-unknown-unknown',
      'wasm32-wasip1',
      '--emit cdylib',
      '--export-memory',
      'BLOOD_CPU=-mno-simd128',
      '@export',
    ],
    sections: [
      {
        kind: 'prose',
        heading: 'Always target wasm32-unknown-unknown',
        body: [
          'Blood compiles to WebAssembly via LLVM and links with `wasm-ld`. For browsers, canvas apps, and custom hosts, pass `--target wasm32-unknown-unknown` (or its short alias `wasm32`).',
          'Avoid `wasm32-wasip1` (and aliases `wasi` or `wasip1`) for browser or edge apps: in Blood 0.0.30, WASI links `std.sys.Stdio` only (no browser APIs or sockets). Add `--emit cdylib` when building a library for JavaScript so Blood automatically passes `--export-memory` and keeps your `@export` symbols alive (note: `--rt-prefix` is native-only and rejected on WebAssembly targets).',
        ],
      },
      {
        kind: 'table',
        title: 'Core WebAssembly build flags',
        headers: ['Flag or Env Var', 'Default', 'What it controls'],
        rows: [
          ['--target wasm32-unknown-unknown', 'native host', 'Compiles to bare 32-bit Wasm (short alias: `wasm32`). Standard target for browsers and embedded hosts.'],
          ['--target wasm32-wasip1', 'n/a', 'Supports `std.sys.Stdio` only (no browser DOM/sockets). Skip for browser and custom hosts.'],
          ['--emit cdylib', 'exe', 'Emits a library `.wasm` module and automatically passes `--export-memory` to `wasm-ld`.'],
          ['BLOOD_CPU=-mno-simd128', 'SIMD128 on', 'Disables WebAssembly SIMD128 instructions for legacy engines or minimal interpreters.'],
        ],
      },
      {
        kind: 'code',
        title: 'Building a Wasm executable vs cdylib library',
        filename: 'build.sh',
        verify: false,
        code: `# Standalone entry module
blood build app.main --target wasm32-unknown-unknown -o app.wasm

# Library module for JavaScript (automatically passes --export-memory)
blood build lib --target wasm32-unknown-unknown --emit cdylib -o lib.wasm

# Disable SIMD128 only if targeting older runtimes without v128
BLOOD_CPU=-mno-simd128 blood build lib --target wasm32-unknown-unknown --emit cdylib -o lib_scalar.wasm`,
        caption: 'SIMD128 is enabled by default on `wasm32-unknown-unknown` so numeric code runs fast out of the box.',
      },
      {
        kind: 'compare',
        title: 'Choosing the right Wasm target',
        avoidLabel: 'Avoid: WASI target without cdylib',
        avoid: `# WASI supports Stdio only — wrong target for browser cdylibs
blood build lib --target wasm32-wasip1 -o lib.wasm`,
        preferLabel: 'Prefer: wasm32-unknown-unknown + --emit cdylib',
        prefer: `# Exports @export functions and linear memory cleanly
blood build lib --target wasm32-unknown-unknown --emit cdylib -o lib.wasm`,
        note: 'Use `--emit cdylib` whenever JavaScript instantiates your `.wasm` and calls exported functions.',
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'wasm-setup-q1',
        prompt: 'Why should browser and custom-host builds use `wasm32-unknown-unknown` instead of `wasm32-wasip1` in Blood 0.0.30?',
        options: [
          '`wasm32-wasip1` disables SIMD128 instructions permanently.',
          '`wasm32-wasip1` only provides WASI `std.sys.Stdio`, whereas browsers and custom hosts need a bare `--emit cdylib` module.',
          '`wasm32-wasip1` cannot compile `u32` return types.',
          '`wasm32-wasip1` only runs on Windows.',
        ],
        answerIndex: 1,
        explanation:
          'In Blood 0.0.30, `wasm32-wasip1` only supports `std.sys.Stdio`. Use `wasm32-unknown-unknown --emit cdylib` for browsers and custom hosts.',
      },
      {
        kind: 'fix',
        id: 'wasm-setup-q2',
        prompt: 'Fix this exported Blood function: remove `let mut`, drop the trailing semicolon, and return `u32` cleanly.',
        brokenCode: `@export("add_one")
pub fn add_one(x: u32) -> u32 {
    let mut out = x + 1;
    out
}`,
        hint: 'Blood `let` bindings are mutable by default (never `let mut`) and statements omit trailing semicolons.',
        solutionCode: `@export("add_one")
pub fn add_one(x: u32) -> u32 {
    let out = x + 1
    out
}`,
        explanation:
          'Write `let out = x + 1` with no `mut` keyword and no trailing `;`.',
        mustInclude: ['@export("add_one")', 'let out = x + 1'],
        mustExclude: ['let mut', ';'],
      },
    ],
    challenge: {
      title: 'Minimal Wasm cdylib export',
      goal: 'Export a function named `"abi_version"` returning `19` as `u32`, ready to build with `wasm32-unknown-unknown` and `--emit cdylib`.',
      starterCode: `namespace hello_wasm

// Export a function named "abi_version" returning 19
pub fn abi_version() -> u32 {
    0
}`,
      solutionCode: `namespace hello_wasm

/// Returns the Blood minor ABI version for host sanity checks.
@export("abi_version")
pub fn abi_version() -> u32 {
    19
}`,
      cliCommand: 'blood build hello_wasm --target wasm32-unknown-unknown --emit cdylib -o hello_wasm.wasm',
      verifyHints: [
        'Add `@export("abi_version")` directly above `pub fn abi_version() -> u32`.',
        'Return `19` directly (no trailing semicolon and no cast needed since the return type is `u32`).',
      ],
    },
  },

  // =========================================================================
  // 2. Manifest ld_flags, ffi.symbols & std-store
  // =========================================================================
  {
    id: 'wasm-manifest-linker',
    track: 'wasm',
    moduleTitle: 'WASM Foundations',
    order: 2,
    title: 'Manifest ld_flags, ffi.symbols & std-store',
    summary:
      'Declare exported and imported symbols in package.blood, respect the ld_flags allowlist, configure BLOOD_STD_STORE, and wrap custom wasm-ld flags with BLOOD_WASM_LD.',
    durationMin: 6,
    xp: 100,
    concepts: [
      'ffi.symbols',
      'ld_flags allowlist',
      'BLOOD_STD_STORE',
      'BLOOD_WASM_LD',
      'wasm-ld wrapper',
    ],
    sections: [
      {
        kind: 'prose',
        heading: 'Explicit FFI manifests and linker allowlists',
        body: [
          'Every symbol that crosses your Wasm boundary goes in `ffi: Ffi { symbols: [...] }` inside `package.blood` (exact names or a trailing `*`). To keep builds reproducible and sandbox-safe, `ld_flags` accepts only a small allowlist: `-pthread`, `--allow-undefined`, `--export-memory`, attached `-L<dir>`, and `-Wl,-rpath,<dir>`.',
          'For precompiled standard libraries, Blood looks for a Wasm `std-store` beside the compiler or at `BLOOD_STD_STORE` (set `BLOOD_STD_STORE=0` to disable it). If you need a linker flag outside the allowlist, route it through a shell wrapper in `BLOOD_WASM_LD`.',
        ],
      },
      {
        kind: 'code',
        title: 'Manifest with ffi.symbols and allowlisted ld_flags',
        filename: 'package.blood',
        verify: false,
        code: `Package {
    name: "wasm_bridge"
    entry: "wasm_bridge.abi_version"
    ffi: Ffi {
        symbols: ["abi_version", "js_log"]
        common: Link {
            // Only allowlisted ld_flags are permitted in package.blood:
            // -pthread, --allow-undefined, --export-memory,
            // attached -L<dir>, and -Wl,-rpath,<dir>
            ld_flags: ["--allow-undefined", "--export-memory"]
        }
    }
}`,
        highlights: [
          { line: 5, note: 'List every exported or imported symbol name in `ffi.symbols` (or use a trailing `*`).' },
          { line: 10, note: 'Arbitrary linker flags are rejected here to keep manifests portable.' },
        ],
      },
      {
        kind: 'callout',
        tone: 'warning',
        title: 'BLOOD_WASM_LD rebuild tracking gotcha',
        body: 'When you point `BLOOD_WASM_LD` at a wrapper script (for flags like `--allow-undefined-file=imports.txt`, `--initial-memory`, or `--max-memory`), Blood re-runs the link step only when the wrapper script itself changes—NOT when `imports.txt` or the underlying `wasm-ld` binary changes. Bump a comment in the wrapper script whenever `imports.txt` changes so Blood relinks.',
      },
      {
        kind: 'code',
        title: 'Custom wasm-ld wrapper and BLOOD_STD_STORE',
        filename: 'wasm-ld-wrap.sh',
        verify: false,
        code: `#!/bin/sh
# Forward every flag Blood generates and append extra wasm-ld options.
# Bump this comment when imports.txt changes so Blood detects a new link input.
exec /path/to/wasm-ld "$@" --allow-undefined-file=imports.txt

# Usage:
# chmod +x wasm-ld-wrap.sh
# BLOOD_WASM_LD=$PWD/wasm-ld-wrap.sh \\
# BLOOD_STD_STORE=/opt/blood/wasm-std-store \\
# blood build wasm_bridge --target wasm32-unknown-unknown --emit cdylib -o bridge.wasm`,
        caption: 'Set `BLOOD_STD_STORE=0` if you want Blood to compile `std` from scratch instead of using a prebuilt store.',
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'wasm-linker-q1',
        prompt: 'You use `BLOOD_WASM_LD=./wasm-ld-wrap.sh` with `--allow-undefined-file=imports.txt`. After editing `imports.txt`, Blood skips relinking. Why?',
        options: [
          '`BLOOD_WASM_LD` is ignored when `--emit cdylib` is passed.',
          'Blood tracks changes to the wrapper script file itself, not sidecar files like `imports.txt` or the underlying `wasm-ld`.',
          'You must set `BLOOD_STD_STORE=0` every time `imports.txt` changes.',
          'All symbols in `imports.txt` must start with `blood_`.',
        ],
        answerIndex: 1,
        explanation:
          'Blood caches link steps against the wrapper script content, not `imports.txt` or the underlying `wasm-ld` binary. Update the wrapper script whenever `imports.txt` changes.',
      },
      {
        kind: 'fix',
        id: 'wasm-linker-q2',
        prompt: 'Fix this `package.blood` manifest so `ld_flags` contains only allowlisted flags.',
        brokenCode: `Package {
    name: "wasm_bridge"
    ffi: Ffi {
        symbols: ["js_log"]
        common: Link {
            ld_flags: ["--allow-undefined-file=imports.txt"]
        }
    }
}`,
        hint: 'Replace `--allow-undefined-file=imports.txt` with `--allow-undefined` (move `--allow-undefined-file` to `$BLOOD_WASM_LD` if needed).',
        solutionCode: `Package {
    name: "wasm_bridge"
    ffi: Ffi {
        symbols: ["js_log"]
        common: Link {
            ld_flags: ["--allow-undefined", "--export-memory"]
        }
    }
}`,
        explanation:
          'Manifest `ld_flags` only allow `-pthread`, `--allow-undefined`, `--export-memory`, attached `-L<dir>`, and `-Wl,-rpath,<dir>`.',
        mustInclude: ['--allow-undefined'],
        mustExclude: ['--allow-undefined-file'],
      },
    ],
    challenge: {
      title: 'Author a compliant Wasm package manifest',
      goal: 'Complete `package.blood` so it declares `ffi.symbols` for `"abi_version"` and `"hash_bytes"` and enables `--export-memory`.',
      starterCode: `Package {
    name: "wasm_codec"
    // Add ffi: Ffi { symbols: [...], common: Link { ld_flags: [...] } }
}`,
      solutionCode: `Package {
    name: "wasm_codec"
    ffi: Ffi {
        symbols: ["abi_version", "hash_bytes"]
        common: Link {
            ld_flags: ["--export-memory"]
        }
    }
}`,
      cliCommand: 'blood build wasm_codec --target wasm32-unknown-unknown --emit cdylib -o wasm_codec.wasm',
      verifyHints: [
        'List both `"abi_version"` and `"hash_bytes"` inside `ffi: Ffi { symbols: [...] }`.',
        'Keep `ld_flags` strictly within the allowlist (`"--export-memory"`).',
      ],
    },
  },

  // =========================================================================
  // 3. Blood Slice ABI, blood_alloc & __wasm_call_ctors
  // =========================================================================
  {
    id: 'wasm-slice-abi',
    track: 'wasm',
    moduleTitle: 'WASM Foundations',
    order: 3,
    title: 'Blood Slice ABI, blood_alloc & __wasm_call_ctors',
    summary:
      'Pass [T] and mut [T] slices across linear memory as (ptr, len) pairs, initialize modules with __wasm_call_ctors(), and allocate scratch buffers with blood_alloc/blood_free.',
    durationMin: 8,
    xp: 120,
    concepts: [
      'linear memory',
      '[T] / mut [T]',
      'blood_alloc',
      'blood_free',
      '__wasm_call_ctors',
      'disjoint mut slices',
    ],
    sections: [
      {
        kind: 'prose',
        heading: 'How Blood slices cross linear memory',
        body: [
          'WebAssembly modules share one contiguous byte array (`instance.exports.memory.buffer`). Because Blood uses zero-RC ownership with no garbage collector, JavaScript calls `__wasm_call_ctors()` once at startup (if exported), allocates scratch space with `blood_alloc(n, 16)`, and returns it with `blood_free(p, n)`.',
          'Exported Blood functions receive `[T]` and `mut [T]` as two arguments: `(ptr, len)` where `len` is the element count (`size_t`, 32-bit on `wasm32`). Passing `(0, 0)` is a valid empty slice, passing `(0, n)` with `n > 0` traps, and multiple `mut` slices must point to disjoint memory regions.',
        ],
      },
      {
        kind: 'table',
        title: 'Blood-to-Wasm ABI mapping',
        headers: ['Blood Type', 'Wasm Signature', 'Boundary Rule'],
        rows: [
          ['[T] / mut [T]', '(ptr: i32, len: i32)', 'Byte address + element count. `(0, 0)` is empty; `(0, n > 0)` traps.'],
          ['u32 / i32', 'i32', '32-bit integer value. JS receives both as signed `Number`.'],
          ['u64 / i64', 'i64', '64-bit integer value. JS receives a `BigInt`.'],
          ['f32 / f64', 'f32 / f64', 'IEEE-754 float passed directly as a JS `Number`.'],
          ['Return [T]', 'Not allowed', 'Exports cannot return slices. Write into a caller-allocated `mut [T]` or pack two `u32`s into `u64`.'],
        ],
      },
      {
        kind: 'code',
        title: 'Exported slice reader and in-place writer',
        filename: 'codec.blood',
        verify: true,
        code: `namespace codec

/// Reads an immutable [u8] slice passed from JS as (ptr, len).
@export("fnv1a_32")
@overflow(wrap)
pub fn fnv1a_32(data: [u8]) -> u32 {
    let hash: u32 = 2166136261
    for i in 0..data.len() {
        hash = hash ^ data[i].to_u32()
        hash = hash * 16777619
    }
    hash
}

/// Writes into a caller-allocated mut [f32] and returns the element count.
@export("fill_ramp")
pub fn fill_ramp(mut out: [f32], scale: f32) -> u32 {
    let n = out.len()
    if n == 0 { return 0 }
    let inv = 1.0 / n.to_f32()
    for i in 0..n {
        out[i] = i.to_f32() * inv * scale
    }
    n.to_u32()
}`,
        highlights: [
          { line: 6, note: '`data: [u8]` arrives from JS as two `i32` arguments: `(ptr, byteLen)`.' },
          { line: 17, note: 'Because exports cannot return slices, accept `mut out: [f32]` and return the count written.' },
        ],
      },
      {
        kind: 'compare',
        title: 'Returning buffers from @export functions',
        avoidLabel: 'Avoid: returning a slice from an export',
        avoid: `@export("make_ramp")
pub fn make_ramp(n: u32) -> [f32] {
    let mut v = Vec.with_capacity(n.to_u64())
    v.view_of() // illegal: exports cannot return slices
}`,
        preferLabel: 'Prefer: caller-allocated mut [f32] + count',
        prefer: `@export("fill_ramp")
pub fn fill_ramp(mut out: [f32], scale: f32) -> u32 {
    let n = out.len()
    for i in 0..n {
        out[i] = i.to_f32() * scale
    }
    n.to_u32()
}`,
        note: 'Passing `16` as the alignment in `blood_alloc(n, 16)` keeps every buffer aligned for structs and SIMD loads.',
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'wasm-abi-q1',
        prompt: 'In an exported Blood function taking `data: [u8]`, what happens if JavaScript passes `(0, 0)` vs `(0, 4)`?',
        options: [
          'Both trap immediately because pointer `0` is always illegal.',
          '`(0, 0)` is a valid empty slice, while `(0, 4)` traps.',
          '`(0, 4)` allocates 4 zeroed bytes automatically.',
          'Both succeed and return an empty slice.',
        ],
        answerIndex: 1,
        explanation:
          'Blood treats `(0, 0)` as an empty slice, while a null pointer with a non-zero length `(0, n > 0)` traps.',
      },
      {
        kind: 'fix',
        id: 'wasm-abi-q2',
        prompt: 'Fix this exported function: remove `let mut`, accept a writable `mut out: [u8]` instead of returning `[u8]`, and return `u32`.',
        brokenCode: `@export("xor_copy")
pub fn xor_copy(src: [u8], key: u8) -> [u8] {
    let mut out = Vec.with_capacity(src.len())
    for i in 0..src.len() {
        out.push(src[i] ^ key)
    }
    out.view_of()
}`,
        hint: 'Add `mut out: [u8]` as a parameter, return `u32`, drop `let mut`, and write `out[i] = src[i] ^ key`.',
        solutionCode: `@export("xor_copy")
pub fn xor_copy(src: [u8], key: u8, mut out: [u8]) -> u32 {
    let n = src.len()
    if out.len() < n { return 0 }
    for i in 0..n {
        out[i] = src[i] ^ key
    }
    n.to_u32()
}`,
        explanation:
          'Exports cannot return slices or leak a local `Vec`. Accept `mut out: [u8]`, check bounds, write in place, and return `n.to_u32()`.',
        mustInclude: ['mut out: [u8]', '-> u32', 'out[i]'],
        mustExclude: ['let mut', '-> [u8]', 'Vec.with_capacity'],
      },
    ],
    challenge: {
      title: 'Export sum_f32 and scale_in_place',
      goal: 'Write two zero-alloc Wasm exports that read `[f32]` and mutate `mut [f32]` directly in linear memory.',
      starterCode: `namespace wasm_math

@export("sum_f32")
pub fn sum_f32(xs: [f32]) -> f32 {
    0.0
}

@export("scale_in_place")
pub fn scale_in_place(mut xs: [f32], factor: f32) -> u32 {
    0
}`,
      solutionCode: `namespace wasm_math

@export("sum_f32")
pub fn sum_f32(xs: [f32]) -> f32 {
    let acc: f32 = 0.0
    for i in 0..xs.len() {
        acc += xs[i]
    }
    acc
}

@export("scale_in_place")
pub fn scale_in_place(mut xs: [f32], factor: f32) -> u32 {
    let n = xs.len()
    for i in 0..n {
        xs[i] *= factor
    }
    n.to_u32()
}`,
      cliCommand: 'blood build wasm_math --target wasm32-unknown-unknown --emit cdylib -o wasm_math.wasm',
      verifyHints: [
        'Use `let acc: f32 = 0.0` (never `let mut`) and accumulate with `acc += xs[i]`.',
        'Mutate `xs[i] *= factor` in `scale_in_place` and return `n.to_u32()`.',
        'From JS, pass `(ptr, count)` where `count` is the number of `f32` elements, not bytes.',
      ],
    },
  },

  // =========================================================================
  // 4. JS TypedArray Traps: >>> 0, BigInt & memory.grow
  // =========================================================================
  {
    id: 'wasm-js-memory',
    track: 'wasm',
    moduleTitle: 'WASM Foundations',
    order: 4,
    title: 'JS TypedArray Traps: >>> 0, BigInt & memory.grow',
    summary:
      'Prevent the classic JS-to-Wasm bugs: coerce u32 pointers with >>> 0, handle u64 via BigInt, and rebuild TypedArray views whenever memory.grow detaches memory.buffer.',
    durationMin: 8,
    xp: 130,
    concepts: [
      '>>> 0',
      'BigInt',
      'memory.grow',
      'detached ArrayBuffer',
      'try / finally blood_free',
    ],
    sections: [
      {
        kind: 'prose',
        heading: 'Signed i32s, BigInts, and detached buffers',
        body: [
          'WebAssembly has no unsigned integer type on the JS boundary: a Blood `u32` (pointer, hash, or length) arrives in JS as a signed 32-bit `Number`. An FNV hash like `0x811c9dc5` arrives as `-2128831035` unless you coerce it with `>>> 0`, while Blood `u64` and `i64` values arrive as `BigInt`.',
          'Equally dangerous is caching `new Uint8Array(e.memory.buffer)` at startup. Any `blood_alloc` call can trigger `memory.grow`, detaching the old `ArrayBuffer` so cached views silently read zeros or throw `TypeError`. Always derive fresh views from `e.memory.buffer` after any allocating call.',
        ],
      },
      {
        kind: 'code',
        title: 'Defensive JS glue for blood_alloc, >>> 0, BigInt, and memory.grow',
        filename: 'host.js',
        verify: false,
        code: `export async function loadCodec(url) {
  const { instance } = await WebAssembly.instantiateStreaming(fetch(url))
  const e = instance.exports

  // Call static constructors once if exported
  if (typeof e.__wasm_call_ctors === 'function') {
    e.__wasm_call_ctors()
  }

  // Derive views from the live memory.buffer on demand
  const u8 = () => new Uint8Array(e.memory.buffer)
  const f32 = () => new Float32Array(e.memory.buffer)

  function hashString(text) {
    const bytes = new TextEncoder().encode(text)
    if (bytes.length === 0) return e.fnv1a_32(0, 0) >>> 0
    const ptr = e.blood_alloc(bytes.length, 16) >>> 0
    if (ptr === 0) throw new Error('blood_alloc failed')
    try {
      // Rebuild view AFTER blood_alloc in case memory.grow ran
      u8().set(bytes, ptr)
      return e.fnv1a_32(ptr, bytes.length) >>> 0
    } finally {
      e.blood_free(ptr, bytes.length)
    }
  }

  function makeRamp(count, scale) {
    const byteLen = count * 4
    const ptr = e.blood_alloc(byteLen, 16) >>> 0
    if (ptr === 0) throw new Error('blood_alloc failed')
    try {
      const written = e.fill_ramp(ptr, count, scale) >>> 0
      return f32().slice(ptr >>> 2, (ptr >>> 2) + written)
    } finally {
      e.blood_free(ptr, byteLen)
    }
  }

  return { hashString, makeRamp, toBigU64: (v) => BigInt.asUintN(64, v) }
}`,
        caption: 'Unpack two 32-bit halves from a `u64` `BigInt` with `Number(packed & 0xffffffffn)` and `Number(packed >> 32n)`.',
      },
      {
        kind: 'compare',
        title: 'Safe JS interop vs stale-view traps',
        avoidLabel: 'Avoid: cached view, signed pointer, leaked scratch',
        avoid: `const heap = new Uint8Array(e.memory.buffer) // goes stale after memory.grow!
const ptr = e.blood_alloc(bytes.length, 16)  // missing >>> 0 and 0-check
heap.set(bytes, ptr)
const hash = e.fnv1a_32(ptr, bytes.length)   // negative JS number if bit 31 is 1`,
        preferLabel: 'Prefer: fresh view, >>> 0, try/finally free',
        prefer: `const ptr = e.blood_alloc(bytes.length, 16) >>> 0
if (ptr === 0) throw new Error('blood_alloc failed')
try {
  new Uint8Array(e.memory.buffer).set(bytes, ptr)
  return e.fnv1a_32(ptr, bytes.length) >>> 0
} finally {
  e.blood_free(ptr, bytes.length)
}`,
        note: 'Free `blood_alloc` buffers on normal completion; if a Wasm export traps, discard and recreate the instance instead of calling `blood_free` on a retired instance.',
      },
      {
        kind: 'callout',
        tone: 'warning',
        title: 'Trap retirement on wasm32 (Blood 0.0.27+)',
        body: 'After an escaping Wasm trap, Blood retires the instance and rejects re-entry into framed `@export`s and `blood_alloc`/`blood_free` (preserving the first trap record). Never call `blood_free` unconditionally in `finally` after a trapped export—it will re-trap and mask the original error. Guard cleanup on non-trapping paths and recreate the instance on trap.',
      },
      {
        kind: 'lab',
        labId: 'wasm-memory-sim',
        title: 'WASM linear memory & view-invalidation lab',
        caption: 'Allocate blocks with blood_alloc(n, 16), watch unsigned pointers with >>> 0, trigger memory.grow, and observe how stale TypedArray views detach while rebuilt views stay valid.',
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'wasm-jsmem-q1',
        prompt: 'An exported Blood function returns `u32` value `0x80000010`. Without `>>> 0`, what does JavaScript receive?',
        options: [
          'The `BigInt` `2147483664n`.',
          'A negative signed 32-bit `Number` (`-2147483632`).',
          'An uncaught WebAssembly `RuntimeError`.',
          '`NaN` because JS cannot store 32-bit integers.',
        ],
        answerIndex: 1,
        explanation:
          'Wasm `i32` crosses into JS as a signed 32-bit integer. Always apply `>>> 0` to Blood `u32` pointers, lengths, hashes, and bitmasks.',
      },
      {
        kind: 'choice',
        id: 'wasm-jsmem-q2',
        prompt: 'Why must you rebuild `new Uint8Array(e.memory.buffer)` after calling `e.blood_alloc(n, 16)`?',
        options: [
          '`blood_alloc` encrypts linear memory on each call.',
          '`blood_alloc` can execute `memory.grow`, which detaches the previous `ArrayBuffer` and invalidates old TypedArray views.',
          '`Uint8Array` views expire after 16 milliseconds.',
          '`blood_alloc` returns a separate `SharedArrayBuffer` per allocation.',
        ],
        answerIndex: 1,
        explanation:
          'When Wasm grows linear memory, the browser allocates a larger backing `ArrayBuffer` and detaches the old one. Any cached view stops seeing live memory.',
      },
    ],
    challenge: {
      title: 'Pack two u32 results into one BigInt u64',
      goal: 'Export `pack_min_max(xs: [u32]) -> u64` returning `(max << 32) | min` (or `0` if empty) so JS reads both values cleanly via `BigInt`.',
      starterCode: `namespace wasm_pack

@export("pack_min_max")
pub fn pack_min_max(xs: [u32]) -> u64 {
    // Return 0 for empty slice, otherwise (max.to_u64() << 32) | min.to_u64()
    0
}`,
      solutionCode: `namespace wasm_pack

@export("pack_min_max")
pub fn pack_min_max(xs: [u32]) -> u64 {
    if xs.len() == 0 { return 0 }
    let lo = xs[0]
    let hi = xs[0]
    for i in 1..xs.len() {
        if xs[i] < lo { lo = xs[i] }
        if xs[i] > hi { hi = xs[i] }
    }
    (hi.to_u64() << 32) | lo.to_u64()
}`,
      cliCommand: 'blood build wasm_pack --target wasm32-unknown-unknown --emit cdylib -o wasm_pack.wasm',
      verifyHints: [
        'Guard `if xs.len() == 0 { return 0 }` before indexing `xs[0]`.',
        'Convert with `.to_u64()` (never `as u64`) before shifting left by `32`.',
        'On the JS side, decode `min = Number(packed & 0xffffffffn)` and `max = Number((packed >> 32n) & 0xffffffffn)`.',
      ],
    },
  },

  // =========================================================================
  // 5. Host Imports with extern service & --allow-undefined
  // =========================================================================
  {
    id: 'wasm-host-imports',
    track: 'wasm',
    moduleTitle: 'Host Interop & Performance',
    order: 5,
    title: 'Host Imports with extern service & --allow-undefined',
    summary:
      'Call browser JS functions from Blood via extern service, supply them through WebAssembly.instantiateStreaming, and isolate --allow-undefined in a dedicated Wasm package.',
    durationMin: 7,
    xp: 120,
    concepts: [
      'extern service',
      'needs',
      '--allow-undefined',
      'separate package rule',
      'instantiateStreaming imports',
    ],
    sections: [
      {
        kind: 'prose',
        heading: 'Typed browser imports as Blood services',
        body: [
          'When Wasm needs to call back into JavaScript (console logs, `performance.now()`, or canvas draws), declare an `extern service` in Blood and list every symbol name in `ffi.symbols`. Because the browser resolves those imports at instantiation time rather than link time, add `ld_flags: ["--allow-undefined"]`.',
          'Isolate Wasm-only `--allow-undefined` in its own dedicated shell package. Putting `--allow-undefined` in a shared core library would silence missing-symbol errors on macOS and Linux native links too.',
        ],
      },
      {
        kind: 'callout',
        tone: 'mental-model',
        title: 'Host imports stay clean effect dependencies',
        body: 'An `extern service` plugs straight into Blood\'s `needs { ... }` clause. Keep your simulation or parser in a pure `core` package testable natively with fake `layer`s, and put `extern service JsHost` plus `--allow-undefined` in a thin `wasm_host` package.',
      },
      {
        kind: 'code',
        title: 'Dedicated Wasm bridge package and extern service',
        filename: 'wasm_host/bridge.blood',
        verify: true,
        code: `namespace wasm_host

/// Browser host functions supplied via WebAssembly.instantiateStreaming imports.
pub extern service JsHost {
    fn log(msg: [u8]) = "js_log"
    fn now_ms() -> f64 = "js_now_ms"
    fn draw_dot(x: f32, y: f32, r: f32) = "js_draw_dot"
}

@export("pulse")
pub fn pulse(x: f32, y: f32) needs { JsHost } {
    let t = JsHost.now_ms()
    let r = if t > 0.0 { 10.0 } else { 6.0 }
    JsHost.draw_dot(x, y, r)
    JsHost.log(b"frame rendered")
}`,
        highlights: [
          { line: 5, note: 'A `[u8]` parameter expands to `(ptr, len)` when calling `imports.env.js_log`.' },
          { line: 11, note: 'Exported entry points can list `extern service`s in their `needs` clause.' },
        ],
      },
      {
        kind: 'code',
        title: 'Supplying env imports from JavaScript',
        filename: 'instantiate.js',
        verify: false,
        code: `const decoder = new TextDecoder()
let memory = null

const imports = {
  env: {
    js_log(ptr, len) {
      const addr = ptr >>> 0
      const size = len >>> 0
      if (addr === 0 || size === 0) return
      const bytes = new Uint8Array(memory.buffer, addr, size)
      console.log('[blood]', decoder.decode(bytes))
    },
    js_now_ms() {
      return performance.now()
    },
    js_draw_dot(x, y, r) {
      ctx.beginPath()
      ctx.arc(x, y, r, 0, Math.PI * 2)
      ctx.fill()
    },
  },
}

const { instance } = await WebAssembly.instantiateStreaming(
  fetch('wasm_host.wasm'),
  imports,
)
memory = instance.exports.memory
if (typeof instance.exports.__wasm_call_ctors === 'function') {
  instance.exports.__wasm_call_ctors()
}`,
        caption: 'Assign `memory = instance.exports.memory` immediately after instantiation before calling any export that logs.',
      },
      {
        kind: 'compare',
        title: 'Separate package rule for --allow-undefined',
        avoidLabel: 'Avoid: --allow-undefined in a shared core package',
        avoid: `// core/package.blood (shared by desktop, server, and web!)
Package {
    name: "core"
    ffi: Ffi {
        symbols: ["js_log"]
        common: Link { ld_flags: ["--allow-undefined"] }
    }
}`,
        preferLabel: 'Prefer: isolate Wasm imports in a thin shell package',
        prefer: `// core/package.blood stays pure, zero FFI, testable anywhere
Package { name: "core" }

// wasm_host/package.blood wraps core and declares browser imports
Package {
    name: "wasm_host"
    deps: [Dep { name: "core" }]
    ffi: Ffi {
        symbols: ["js_log", "js_now_ms", "js_draw_dot"]
        common: Link { ld_flags: ["--allow-undefined"] }
    }
}`,
        note: 'Callers that depend on an external FFI package opt in with `Dep { allow_ffi: true }` or a root `Grant { via, source, allow_ffi: true }`.',
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'wasm-host-q1',
        prompt: 'Why should Wasm-only `common: Link { ld_flags: ["--allow-undefined"] }` live in its own package?',
        options: [
          'Blood allows only one `Package` file to use `extern service` per workspace.',
          'Putting `--allow-undefined` in a shared package hides missing native symbols on macOS and Linux links.',
          '`wasm-ld` ignores `ffi.symbols` when a package has `deps`.',
          'Browser `instantiateStreaming` rejects modules with more than one package.',
        ],
        answerIndex: 1,
        explanation:
          'Isolating `--allow-undefined` in a Wasm-only shell package preserves strict native link checks everywhere else while keeping core code pure.',
      },
      {
        kind: 'choice',
        id: 'wasm-host-q2',
        prompt: 'In `instantiate.js`, why must `memory = instance.exports.memory` run before calling `instance.exports.pulse(...)`?',
        options: [
          'Because `pulse` calls `js_log`, which reads `memory.buffer` to decode the `[u8]` slice.',
          'Because `WebAssembly.instantiateStreaming` clears `memory` until it is read once.',
          'Because `__wasm_call_ctors` cannot run unless `memory` is null.',
          'Because `performance.now()` requires `memory.buffer`.',
        ],
        answerIndex: 0,
        explanation:
          'The `imports.env` closures are created before `instantiateStreaming` resolves, so `memory` must be assigned as soon as `instance` is ready.',
      },
    ],
    challenge: {
      title: 'Thin browser CanvasHost bridge',
      goal: 'Declare `extern service CanvasHost` with `log_msg` and `draw_circle`, then write `@export("tick_and_draw")` that guards an empty message slice.',
      packageBlood: `Package {
    name: "wasm_host_imports"
    ffi: Ffi {
        symbols: ["js_log_msg", "js_draw_circle", "tick_and_draw"]
        common: Link { ld_flags: ["--allow-undefined"] }
    }
}
`,
      starterCode: `namespace canvas_bridge

pub extern service CanvasHost {
    fn log_msg(msg: [u8]) = "js_log_msg"
    // Add draw_circle(x: f32, y: f32, r: f32) = "js_draw_circle"
}

@export("tick_and_draw")
pub fn tick_and_draw(x: f32, y: f32, msg: [u8]) needs { CanvasHost } {
    // Draw a circle of radius 12.0 and log msg only if non-empty
}`,
      solutionCode: `namespace canvas_bridge

pub extern service CanvasHost {
    fn log_msg(msg: [u8]) = "js_log_msg"
    fn draw_circle(x: f32, y: f32, r: f32) = "js_draw_circle"
}

@export("tick_and_draw")
pub fn tick_and_draw(x: f32, y: f32, msg: [u8]) needs { CanvasHost } {
    CanvasHost.draw_circle(x, y, 12.0)
    if msg.len() > 0 {
        CanvasHost.log_msg(msg)
    }
}`,
      cliCommand: 'blood build canvas_bridge --target wasm32-unknown-unknown --emit cdylib -o canvas_bridge.wasm',
      verifyHints: [
        'Declare `fn draw_circle(x: f32, y: f32, r: f32) = "js_draw_circle"` inside `CanvasHost`.',
        'Guard `if msg.len() > 0` before calling `CanvasHost.log_msg(msg)` to skip empty host crossings.',
      ],
    },
  },

  // =========================================================================
  // 6. Nullable Option<std.ffi.Ptr<T>>, CSize & @export Rules
  // =========================================================================
  {
    id: 'wasm-unsafe-ptrs',
    track: 'wasm',
    moduleTitle: 'Host Interop & Performance',
    order: 6,
    title: 'Nullable Option<std.ffi.Ptr<T>>, CSize & @export Rules',
    summary:
      'Model nullable host pointers with Option<std.ffi.Ptr<T>> and std.ffi.CSize, scope std.Unsafe cleanly, and follow Blood\'s @export signature rules.',
    durationMin: 7,
    xp: 120,
    concepts: [
      'Option<std.ffi.Ptr<T>>',
      'std.ffi.CSize',
      'std.Unsafe',
      '@ptr',
      '@export rules',
    ],
    sections: [
      {
        kind: 'prose',
        heading: 'Nullable pointers and std.Unsafe boundaries',
        body: [
          'For non-null buffers, prefer `[u8]` slices so Blood passes `(ptr, size_t)` with zero unsafe code. When a host API treats `NULL` as a meaningful sentinel (such as clearing or skipping an RGBA blit), pass `Option<std.ffi.Ptr<T>>` (or `Option<std.ffi.MutPtr<T>>`) alongside `std.ffi.CSize`.',
          'Inspection helpers `Ptr.null()`, `Ptr.raw()`, and `is_null()` need no service. Operations that forge or dereference raw pointers (`from_raw`, `read`, `write`, and pointer arithmetic) require `provide { std.Unsafe }` and are permitted only in a local FFI package.',
        ],
      },
      {
        kind: 'table',
        title: 'Pointer FFI and @export signature rules',
        headers: ['Rule', 'What Blood requires'],
        rows: [
          ['Slice vs `@ptr`', '`[T]` expands to `(ptr, size_t)`. `@ptr` collapses to one pointer slot (and `NULL` for `Option<[T]>`).'],
          ['Nullable pointer', 'Use `Option<std.ffi.Ptr<T>>` or `Option<std.ffi.MutPtr<T>>` with `std.ffi.CSize` (`from_u64` / `to_u64`).'],
          ['Raw pointer ops', '`Ptr.null()`, `Ptr.raw()`, `is_null()` need no service. `from_raw`, `read`, `write` need `std.Unsafe`.'],
          ['`@export` signature', 'Must be non-generic, have no `fails`, and may only list `extern service`s without `@indirect` in `needs`.'],
        ],
      },
      {
        kind: 'code',
        title: 'Nullable RGBA blit with Option<std.ffi.Ptr<u8>> and CSize',
        filename: 'wasm_host/blit.blood',
        verify: true,
        code: `namespace wasm_host

pub extern service BlitHost {
    fn blit_rgba(
        pixels: Option<std.ffi.Ptr<u8>>,
        byte_len: std.ffi.CSize,
        w: u32,
        h: u32,
    ) = "js_blit_rgba"
}

/// Exported entry point: no generics, no fails, only extern services in needs.
@export("render_frame")
pub fn render_frame(pixels: [u8], w: u32, h: u32) needs { BlitHost } {
    if pixels.len() == 0 || w == 0 || h == 0 {
        BlitHost.blit_rgba(.None, std.ffi.CSize.from_u64(0), 0, 0)
        return
    }
    let ptr: std.ffi.Ptr<u8> = provide { std.Unsafe } {
        // from_raw requires std.Unsafe (local FFI package only).
        std.ffi.Ptr.from_raw(0)
    }
    BlitHost.blit_rgba(.Some(ptr), std.ffi.CSize.from_u64(pixels.len()), w, h)
}`,
        highlights: [
          { line: 5, note: 'On the JS side, `.None` arrives as `0`, so check `(ptr >>> 0) === 0` before constructing `ImageData`.' },
          { line: 19, note: 'Keep `provide { std.Unsafe }` as narrow as possible and only inside your FFI package.' },
        ],
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'wasm-ptrs-q1',
        prompt: 'Which effect signature is legal on a Blood `@export("tick")` function?',
        options: [
          '`@export("tick") pub fn tick<T>(x: T) fails { NotFound }`',
          '`@export("tick") pub fn tick(n: u32) needs { BlitHost }` where `BlitHost` is an `extern service` without `@indirect`',
          '`@export("tick") pub fn tick(n: u32) needs { std.sys.Fs } fails { std.sys.IoError }`',
          '`@export("tick") pub fn tick(n: u32) needs { @indirect BlitHost }`',
        ],
        answerIndex: 1,
        explanation:
          'An `@export` function must be non-generic, have no `fails`, and may only name `extern service`s without `@indirect` in its `needs` clause.',
      },
      {
        kind: 'fix',
        id: 'wasm-ptrs-q2',
        prompt: 'Fix this `extern service` declaration to use dot paths, `Option<std.ffi.Ptr<u8>>`, and `std.ffi.CSize` without semicolons.',
        brokenCode: `pub extern service CanvasHost {
    fn upload(ptr: std::ffi::Ptr<u8>, len: u64) = "js_upload";
}`,
        hint: 'Replace `::` with `.`, wrap the pointer in `Option<std.ffi.Ptr<u8>>`, change `len` to `std.ffi.CSize`, and omit `;`.',
        solutionCode: `pub extern service CanvasHost {
    fn upload(ptr: Option<std.ffi.Ptr<u8>>, len: std.ffi.CSize) = "js_upload"
}`,
        explanation:
          'Blood uses dot paths (`std.ffi.Ptr`, `std.ffi.CSize`), omits trailing semicolons, and models nullable pointers with `Option<std.ffi.Ptr<T>>`.',
        mustInclude: ['Option<std.ffi.Ptr<u8>>', 'std.ffi.CSize', '"js_upload"'],
        mustExclude: ['::', ';'],
      },
    ],
    challenge: {
      title: 'Guard zero-sized frames before blitting',
      goal: 'Declare `extern service FrameHost` with `upload(ptr: Option<std.ffi.Ptr<u8>>, len: std.ffi.CSize)` and export `clear_if_empty(w: u32, h: u32)` passing `.None` when `w == 0 || h == 0`.',
      packageBlood: `Package {
    name: "wasm_unsafe_ptrs"
    ffi: Ffi {
        symbols: ["js_upload", "clear_if_empty"]
        common: Link { ld_flags: ["--allow-undefined"] }
    }
}
`,
      starterCode: `namespace frame_host

pub extern service FrameHost {
    fn upload(ptr: Option<std.ffi.Ptr<u8>>, len: std.ffi.CSize) = "js_upload"
}

@export("clear_if_empty")
pub fn clear_if_empty(w: u32, h: u32) needs { FrameHost } {
    // If w == 0 || h == 0, call FrameHost.upload(.None, std.ffi.CSize.from_u64(0))
}`,
      solutionCode: `namespace frame_host

pub extern service FrameHost {
    fn upload(ptr: Option<std.ffi.Ptr<u8>>, len: std.ffi.CSize) = "js_upload"
}

@export("clear_if_empty")
pub fn clear_if_empty(w: u32, h: u32) needs { FrameHost } {
    if w == 0 || h == 0 {
        FrameHost.upload(.None, std.ffi.CSize.from_u64(0))
    }
}`,
      cliCommand: 'blood build frame_host --target wasm32-unknown-unknown --emit cdylib -o frame_host.wasm',
      verifyHints: [
        'Use `.None` (leading dot) for the `Option<std.ffi.Ptr<u8>>` argument.',
        'Construct the zero length with `std.ffi.CSize.from_u64(0)`.',
      ],
    },
  },

  // =========================================================================
  // 7. Safe WebAssembly SIMD128 (f32x4, u8x32) & @overflow(wrap)
  // =========================================================================
  {
    id: 'wasm-simd128',
    track: 'wasm',
    moduleTitle: 'Host Interop & Performance',
    order: 7,
    title: 'Safe WebAssembly SIMD128 (f32x4, u8x32) & @overflow(wrap)',
    summary:
      'Vectorize hot WebAssembly loops with bounds-checked std.simd.f32x4 and std.simd.u8x32 slices, and opt into wrapping math per function with @overflow(wrap).',
    durationMin: 8,
    xp: 130,
    concepts: [
      'std.simd.f32x4',
      'std.simd.u8x32',
      'load_slice',
      'store_slice',
      'bitmask()',
      '@overflow(wrap)',
    ],
    sections: [
      {
        kind: 'prose',
        heading: 'SIMD128 is on by default in Blood Wasm',
        body: [
          'Every `blood build --target wasm32-unknown-unknown` enables WebAssembly SIMD128 (`v128`) automatically. `std.simd.f32x4` and `std.simd.u8x32` provide bounds-checked `load_slice` and `store_slice` helpers that compile straight to vector instructions with zero unsafe pointer casts.',
          'Always follow a vectorized `while i + 4 <= n` (or `i + 32 <= n`) loop with a short scalar tail so arbitrary slice lengths work safely. For checksums, hashes, and ring-buffer indices, add `@overflow(wrap)` on that function so `+`, `-`, `*`, unary `-`, and shifts wrap/mask cleanly.',
        ],
      },
      {
        kind: 'code',
        title: 'Vectorized f32x4 DSP gain and u8x32 wrapping fold',
        filename: 'dsp.blood',
        verify: true,
        code: `namespace dsp

/// Multiplies audio samples in place using 4-wide f32 SIMD128 lanes.
pub fn apply_gain(mut samples: [f32], gain: f32) {
    let n = samples.len()
    let vgain = std.simd.f32x4.splat(gain)
    let i: u64 = 0
    while i + 4 <= n {
        let v = std.simd.f32x4.load_slice(samples, i)
        std.simd.f32x4.store_slice(v * vgain, mut samples, i)
        i += 4
    }
    while i < n {
        samples[i] *= gain
        i += 1
    }
}

/// Scans 32-byte chunks with std.simd.u8x32 and wraps checksum math.
@overflow(wrap)
pub fn fold_bytes(data: [u8]) -> u32 {
    let acc: u32 = 2166136261
    let n = data.len()
    let i: u64 = 0
    while i + 32 <= n {
        let chunk = std.simd.u8x32.load_slice(data, i)
        let zeros = std.simd.u8x32.splat(0)
        let hi_mask = chunk.gt(zeros).bitmask()
        acc = (acc ^ hi_mask) * 16777619
        i += 32
    }
    while i < n {
        acc = (acc ^ data[i].to_u32()) * 16777619
        i += 1
    }
    acc
}`,
        highlights: [
          { line: 9, note: '`load_slice` and `store_slice` stay bounds-checked while emitting Wasm `v128` load/store.' },
          { line: 20, note: '`@overflow(wrap)` is scoped strictly to `fold_bytes`; everywhere else stays `@overflow(trap)`.' },
          { line: 28, note: '`u8x32` with `.bitmask()` is also the sweet spot on native x86-64-v3.' },
        ],
      },
      {
        kind: 'callout',
        tone: 'tip',
        title: 'What @overflow(wrap) does—and does not—disable',
        body: 'Inside `@overflow(wrap)`, `+`, `-`, `*`, unary `-`, and shift counts wrap or mask modulo the integer width. Division by zero and signed `MIN / -1` or `MIN % -1` still trap. Keep `@overflow(trap)` as your default and annotate only wrapping algorithms.',
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'wasm-simd-q1',
        prompt: 'Inside a function annotated with `@overflow(wrap)`, which operation can still trap at runtime?',
        options: [
          'Adding `1` to `std.u32.MAX`.',
          'Shifting a `u32` left by `33`.',
          'Dividing signed `MIN` by `-1` (or dividing by `0`).',
          'Multiplying two large `u32` hash accumulators.',
        ],
        answerIndex: 2,
        explanation:
          '`@overflow(wrap)` wraps `+`, `-`, `*`, unary `-`, and masks shift counts. Division by zero and signed `MIN / -1` / `MIN % -1` still trap.',
      },
      {
        kind: 'fix',
        id: 'wasm-simd-q2',
        prompt: 'Fix this hot mixing function: add `@overflow(wrap)` for intentional wrapping math and remove `let mut`.',
        brokenCode: `pub fn mix_hash(xs: [u32]) -> u32 {
    let mut h: u32 = 2166136261
    for i in 0..xs.len() {
        h = (h ^ xs[i]) * 16777619
    }
    h
}`,
        hint: 'Add `@overflow(wrap)` above `pub fn mix_hash` and drop `mut` after `let`.',
        solutionCode: `@overflow(wrap)
pub fn mix_hash(xs: [u32]) -> u32 {
    let h: u32 = 2166136261
    for i in 0..xs.len() {
        h = (h ^ xs[i]) * 16777619
    }
    h
}`,
        explanation:
          'Annotate wrapping algorithms with `@overflow(wrap)` and bind mutable locals with plain `let h: u32 = ...`.',
        mustInclude: ['@overflow(wrap)', 'let h: u32'],
        mustExclude: ['let mut'],
      },
    ],
    challenge: {
      title: 'SIMD128 RGBA tint kernel',
      goal: 'Write `apply_tint(mut rgba: [f32], tint: [f32; 4])` using `std.simd.f32x4.load_slice` and `store_slice` to multiply every 4-float pixel by `tint`.',
      starterCode: `namespace img_tint

pub fn apply_tint(mut rgba: [f32], tint: [f32; 4]) {
    // Load tint once into f32x4, then multiply 4 floats per iteration
}`,
      solutionCode: `namespace img_tint

pub fn apply_tint(mut rgba: [f32], tint: [f32; 4]) {
    let vtint = std.simd.f32x4.from_array(tint)
    let i: u64 = 0
    while i + 4 <= rgba.len() {
        let px = std.simd.f32x4.load_slice(rgba, i)
        std.simd.f32x4.store_slice(px * vtint, mut rgba, i)
        i += 4
    }
}`,
      cliCommand: 'blood build img_tint --target wasm32-unknown-unknown --emit cdylib -o img_tint.wasm',
      verifyHints: [
        'Hoist `let vtint = std.simd.f32x4.from_array(tint)` outside the `while` loop.',
        'Pass `(px * vtint, mut rgba, i)` to `std.simd.f32x4.store_slice`.',
      ],
    },
  },

  // =========================================================================
  // 8. Zero-Alloc @budget Wrappers & Tiny .wasm Bundles
  // =========================================================================
  {
    id: 'wasm-budget-size',
    track: 'wasm',
    moduleTitle: 'Host Interop & Performance',
    order: 8,
    title: 'Zero-Alloc @budget Wrappers & Tiny .wasm Bundles',
    summary:
      'Prove frame and audio loops never touch the heap using private @budget test wrappers, avoid hidden clones, and shrink gzipped .wasm binaries.',
    durationMin: 7,
    xp: 120,
    concepts: [
      '@budget(max_heap_allocs: 0)',
      'max_buffer_copies: 0',
      'std.perf.heap_allocs()',
      '--opt 3 --lto thin',
      'gzip .wasm size',
    ],
    sections: [
      {
        kind: 'prose',
        heading: 'Zero-alloc proofs without hurting inlining',
        body: [
          'To prove a hot callback never allocates or copies buffers, wrap it in a private test helper annotated with `@budget(max_heap_allocs: 0, max_buffer_copies: 0)`. Never attach `@budget` directly to the hot leaf function, because budget instrumentation disables inlining.',
          'Warm the function once before reading `std.perf.heap_allocs()` or `std.perf.buffer_copies()`. If a stray `.clone()` or `Vec` growth sneaks in later, `blood test` traps immediately with `heap_budget_exceeded` or `buffer_copy_budget_exceeded`.',
        ],
      },
      {
        kind: 'code',
        title: 'Private @budget test wrapper',
        filename: 'dsp_tests.blood',
        verify: true,
        code: `namespace dsp

// Put @budget on a private test wrapper, never on the hot leaf function,
// because @budget prevents inlining.
@budget(max_heap_allocs: 0, max_buffer_copies: 0)
priv fn check_gain_zero_alloc(mut buf: [f32]) {
    apply_gain(mut buf, 0.5)
}

test "apply_gain stays zero-alloc and copies zero buffers" {
    let samples: [f32; 8] = [1.0, 2.0, 3.0, 4.0, 5.0, 6.0, 7.0, 8.0]
    apply_gain(mut samples, 1.0)
    let before = std.perf.heap_allocs()
    let copies = std.perf.buffer_copies()
    check_gain_zero_alloc(mut samples)
    assert std.perf.heap_allocs() == before
    assert std.perf.buffer_copies() == copies
    assert samples[0] == 0.5
}`,
        caption: 'Run `blood test` natively before shipping your `.wasm` to catch allocator regressions early.',
      },
      {
        kind: 'compare',
        title: 'Where to place @budget and how to read elements',
        avoidLabel: 'Avoid: @budget on exported leaf + Vec.get clones',
        avoid: `@budget(max_heap_allocs: 0) // blocks inlining in release builds!
@export("first_scaled")
pub fn first_scaled(xs: Vec<f32>, gain: f32) -> f32 {
    let v = xs.get(0) ?? 0.0 // Vec.get clones on a hit
    v * gain
}`,
        preferLabel: 'Prefer: clean leaf + private @budget wrapper + borrow',
        prefer: `pub fn apply_gain(mut samples: [f32], gain: f32) {
    for i in 0..samples.len() {
        samples[i] *= gain
    }
}

@budget(max_heap_allocs: 0)
priv fn check_gain(mut samples: [f32]) {
    apply_gain(mut samples, 0.5)
}`,
        note: 'Prefer `v[i]` or `v.get_view(i)` over `v.get(i)`, and reuse preallocated scratch buffers with `.clear()`.',
      },
      {
        kind: 'table',
        title: 'Levers for tiny gzipped .wasm binaries',
        headers: ['Lever', 'Effect on .wasm size', 'Trade-off'],
        rows: [
          ['`--opt 3 --lto thin`', 'Dead-strips unused helpers and shrinks loops', 'Slightly longer release link time.'],
          ['Trim package deps', 'Keeps `std.json`, `regex`, and parsers out of browser bundles', 'Parse rarely used formats in JS or a lazy module.'],
          ['Reuse scratch buffers', 'Eliminates `Vec` growth paths in hot loops', 'Pick a fixed cap or explicit grow helper.'],
          ['Skip `std.os` / `Host`', 'Avoids unused OS and formatting scaffolding', 'Use narrow `extern service` imports instead.'],
          ['`BLOOD_CPU=-mno-simd128`', 'Can trim tiny scalar-only modules', 'Loses 4x–32x lane throughput on heavy math.'],
        ],
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'wasm-budget-q1',
        prompt: 'Why should `@budget(max_heap_allocs: 0)` live on a private test wrapper instead of the hot SIMD leaf function?',
        options: [
          '`@budget` works only on functions marked `priv`.',
          '`@budget` disables inlining on the annotated function, which slows down the hot path.',
          'Browsers reject `.wasm` modules that contain `@budget`.',
          '`@budget` automatically turns off SIMD128.',
        ],
        answerIndex: 1,
        explanation:
          '`@budget` instrumentation stops inlining. Putting it on a `priv` test wrapper keeps release builds fast while tests still trap on any allocation.',
      },
      {
        kind: 'fix',
        id: 'wasm-budget-q2',
        prompt: 'Fix this hot leaf function by removing `@budget` from the leaf and removing `let mut`.',
        brokenCode: `@budget(max_heap_allocs: 0)
pub fn sum_u32(xs: [u32]) -> u32 {
    let mut acc: u32 = 0
    for i in 0..xs.len() {
        acc += xs[i]
    }
    acc
}`,
        hint: 'Delete the `@budget(...)` attribute from the leaf (move it to a `priv` test wrapper) and write `let acc: u32 = 0`.',
        solutionCode: `pub fn sum_u32(xs: [u32]) -> u32 {
    let acc: u32 = 0
    for i in 0..xs.len() {
        acc += xs[i]
    }
    acc
}`,
        explanation:
          'Keep hot leaf functions free of `@budget` so LLVM inlines them freely, and use plain `let` without `mut`.',
        mustInclude: ['pub fn sum_u32', 'let acc: u32 = 0'],
        mustExclude: ['@budget', 'let mut'],
      },
    ],
    challenge: {
      title: 'Zero-alloc @budget test wrapper',
      goal: 'Write a private `@budget(max_heap_allocs: 0)` wrapper and a `test` verifying `scale_slice(mut buf: [f32], k: f32)` allocates zero bytes.',
      starterCode: `namespace budget_lab

pub fn scale_slice(mut buf: [f32], k: f32) {
    for i in 0..buf.len() {
        buf[i] *= k
    }
}

// Add priv fn check_scale with @budget(max_heap_allocs: 0) and a test block`,
      solutionCode: `namespace budget_lab

pub fn scale_slice(mut buf: [f32], k: f32) {
    for i in 0..buf.len() {
        buf[i] *= k
    }
}

@budget(max_heap_allocs: 0)
priv fn check_scale(mut buf: [f32], k: f32) {
    scale_slice(mut buf, k)
}

test "scale_slice allocates zero bytes" {
    let buf: [f32; 4] = [2.0, 4.0, 6.0, 8.0]
    check_scale(mut buf, 0.5)
    assert buf[0] == 1.0
    assert buf[3] == 4.0
}`,
      cliCommand: 'blood test budget_lab && blood build budget_lab --target wasm32-unknown-unknown --emit cdylib --opt 3 --lto thin -o budget_lab.wasm',
      verifyHints: [
        'Annotate `priv fn check_scale` with `@budget(max_heap_allocs: 0)`, leaving `scale_slice` unannotated.',
        'Pass `mut buf` at the call site inside the `test` block.',
      ],
    },
  },

  // =========================================================================
  // 9. Shared pkg/ui Core: State, Msg, draw, on & FakeShell
  // =========================================================================
  {
    id: 'wasm-ui-core',
    track: 'wasm',
    moduleTitle: 'Browser UI & Capstone',
    order: 9,
    title: 'Shared pkg/ui Core: State, Msg, draw, on & FakeShell',
    summary:
      'Learn Blood\'s pkg/ui architecture—State, Msg, pure draw(s, mut v), side-effectful on(mut s, move msg, mut cmds), and headless testing with ui.FakeShell.',
    durationMin: 7,
    xp: 120,
    concepts: [
      'pkg/ui',
      'State & Msg',
      'draw(s, mut v)',
      'on(mut s, move msg, mut cmds)',
      'ui.FakeShell',
      'ui.Window.headless',
    ],
    sections: [
      {
        kind: 'prose',
        heading: 'One pure UI core for every platform',
        body: [
          'Blood\'s `pkg/ui` uses a retained Elm-style loop made of four pieces: `State` (your model), `Msg` (user events), `draw(s, mut v: ui.View<Msg>)` (a pure view builder), and `on(mut s, move msg, mut cmds: ui.Cmds<Msg>)` (state updates and side effects).',
          'Because `draw` never touches platform APIs directly and `State`/`Msg` derive `Copy`, you can run your entire interface natively under `ui.FakeShell {}` and `ui.Window.headless(.Dark)` with zero browser or GPU required.',
        ],
      },
      {
        kind: 'table',
        title: 'The four building blocks of pkg/ui',
        headers: ['Piece', 'Signature / Type', 'Role'],
        rows: [
          ['`State`', '`@derive(Copy) pub struct State`', 'Holds UI state with default field values; stays cheap to pass into `draw`.'],
          ['`Msg`', '`@derive(Copy, Eq) pub enum Msg`', 'Enumerates every button tap, toggle, or command the UI can emit.'],
          ['`draw`', '`fn draw(s: State, mut v: ui.View<Msg>)`', 'Pure, repeatable layout pass (`v.col`, `v.label`, `v.button`, `ui.kit.switch`).'],
          ['`on`', '`fn on(mut s: State, move msg: Msg, mut cmds: ui.Cmds<Msg>)`', 'Mutates `s` and queues side effects via `cmds` (such as `cmds.quit()`).'],
        ],
      },
      {
        kind: 'code',
        title: 'A complete pkg/ui core with a headless FakeShell test',
        filename: 'toggle_ui.blood',
        verify: true,
        code: `namespace toggle_ui

@derive(Copy, Eq)
pub enum Msg {
    ToggleSound
    Reset
    Quit
}

@derive(Copy)
pub struct State {
    sound_on: bool = false
    clicks: u32 = 0
}

pub fn draw(s: State, mut v: ui.View<Msg>) {
    v.col("root", ui.Box { gap: 10.0, pad: ui.Insets.all(16.0) }) { mut v =>
        v.label("Clicks: \${s.clicks}")
        ui.kit.switch(mut v, "sound", "Sound FX", s.sound_on, Msg.ToggleSound, .Dark)
        v.button("reset", "Reset", Msg.Reset)
    }
}

pub fn on(mut s: State, move msg: Msg, mut cmds: ui.Cmds<Msg>) {
    match move msg {
        Msg.ToggleSound => {
            s.sound_on = !s.sound_on
            s.clicks += 1
        }
        Msg.Reset => {
            s.sound_on = false
            s.clicks = 0
        }
        Msg.Quit => cmds.quit()
    }
}

test "toggle_ui updates state headlessly" {
    let s = State {}
    let cmds = ui.Cmds.new<Msg>()
    on(mut s, move Msg.ToggleSound, mut cmds)
    assert s.sound_on
    assert s.clicks == 1
}`,
        highlights: [
          { line: 17, note: 'Trailing closure `{ mut v => ... }` nests child widgets inside `v.col` with zero heap trees.' },
          { line: 25, note: 'All mutations and `cmds` side effects live in `on`, keeping `draw` deterministic.' },
        ],
      },
      {
        kind: 'compare',
        title: 'Keeping draw pure vs leaking side effects',
        avoidLabel: 'Avoid: side effects inside draw',
        avoid: `pub fn draw(s: State, mut v: ui.View<Msg>) {
    // Runs on every repaint and breaks headless tests!
    play_click_sound()
    v.label("Clicked")
}`,
        preferLabel: 'Prefer: emit a Msg and handle effects in on',
        prefer: `pub fn draw(s: State, mut v: ui.View<Msg>) {
    v.button("play", "Play Sound", Msg.ToggleSound)
}`,
        note: 'With `ui.FakeShell {}` and `ui.Window.headless(.Dark)`, you can warm `draw` twice and assert zero allocations per frame.',
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'wasm-uicore-q1',
        prompt: 'Why must `draw(s, mut v)` stay pure and free of platform side effects in `pkg/ui`?',
        options: [
          'Blood forbids calling any function from inside `draw`.',
          '`draw` runs on every repaint, so keeping it pure makes retained frames, animations, and `ui.FakeShell` tests predictable.',
          '`ui.View<Msg>` cannot render buttons if `on` is defined.',
          'Side effects in `draw` only work on Linux.',
        ],
        answerIndex: 1,
        explanation:
          'Keeping `draw` repeatable and pure ensures every repaint produces the same view tree and lets `ui.FakeShell` test the UI natively.',
      },
      {
        kind: 'fix',
        id: 'wasm-uicore-q2',
        prompt: 'Fix this `pkg/ui` helper to use leading-dot enum arms and remove `let mut`.',
        brokenCode: `pub fn label_for(mode: Mode) -> str {
    let mut text = match mode {
        Dark => "Dark"
        Light => "Light"
    }
    text
}`,
        hint: 'Drop `mut` after `let` and prefix each enum variant with `.` (`.Dark`, `.Light`).',
        solutionCode: `pub fn label_for(mode: Mode) -> str {
    let text = match mode {
        .Dark => "Dark"
        .Light => "Light"
    }
    text
}`,
        explanation:
          'Blood `let` bindings are mutable without `mut`, and leading-dot enum arms (`.Dark`, `.Light`) keep `match` expressions concise.',
        mustInclude: ['.Dark', '.Light', 'let text'],
        mustExclude: ['let mut'],
      },
    ],
    challenge: {
      title: 'Build a reusable pkg/ui counter core',
      goal: 'Implement `State`, `Msg { Inc, Reset }`, `draw`, and `on` using `@derive(Copy)` and `v.col("c", ui.Box { gap: 8.0 })`.',
      packageBlood: `Package {
    name: "wasm_ui_core"
    deps: [
        Dep {
            name: "ui"
            source: .Blood
            allow_ffi: true
            allow_callbacks: ["blood_ui_live_relayout_cb"]
        }
    ]
}
`,
      starterCode: `namespace counter_core

@derive(Copy, Eq)
pub enum Msg { Inc, Reset }

@derive(Copy)
pub struct State {
    count: u32 = 0
}

pub fn draw(s: State, mut v: ui.View<Msg>) {
    // Render count label plus +1 and Reset buttons
    let _ = s
    let _ = v
}

pub fn on(mut s: State, move msg: Msg, mut _cmds: ui.Cmds<Msg>) {
    // Handle Msg.Inc and Msg.Reset
    let _ = s
    let _ = msg
    let _ = _cmds
}`,
      solutionCode: `namespace counter_core

@derive(Copy, Eq)
pub enum Msg { Inc, Reset }

@derive(Copy)
pub struct State {
    count: u32 = 0
}

pub fn draw(s: State, mut v: ui.View<Msg>) {
    v.col("c", ui.Box { gap: 8.0 }) { mut v =>
        v.label("Count: \${s.count}")
        v.button("inc", "+1", Msg.Inc)
        v.button("rst", "Reset", Msg.Reset)
    }
}

pub fn on(mut s: State, move msg: Msg, mut _cmds: ui.Cmds<Msg>) {
    match move msg {
        Msg.Inc => s.count += 1
        Msg.Reset => s.count = 0
    }
}`,
      cliCommand: 'blood test counter_core',
      verifyHints: [
        'Use `ui.Box { gap: 8.0 }` and a `{ mut v => ... }` trailing closure on `v.col`.',
        'Match with `match move msg` inside `on`.',
      ],
    },
  },

  // =========================================================================
  // 10. Browser Shell: ui.web.Surface<Msg> & std.os.target()
  // =========================================================================
  {
    id: 'wasm-ui-web',
    track: 'wasm',
    moduleTitle: 'Browser UI & Capstone',
    order: 10,
    title: 'Browser Shell: ui.web.Surface<Msg> & std.os.target()',
    summary:
      'Mount your shared pkg/ui core in the browser with ui.web.Surface<Msg>, pump events via ui.dispatch and w.invalidate(), and branch platform behavior cleanly with std.os.target().',
    durationMin: 7,
    xp: 120,
    concepts: [
      'ui.web.Surface<Msg>',
      'ui.App<Msg>',
      'ui.dispatch',
      'w.invalidate()',
      'std.os.target()',
      'Web Audio gesture unlock',
    ],
    sections: [
      {
        kind: 'prose',
        heading: 'One UI core, three native shells',
        body: [
          'Your `State`, `Msg`, `draw`, and `on` functions stay identical across macOS, Linux, iOS, and WebAssembly—only the outer shell swaps. Desktop uses `ui.app.run` or `ui.app.Runner`, iOS uses `ui.ios.Surface<Msg>`, and the browser hosts `ui.App<Msg>` via `ui.web.Surface<Msg>`.',
          'Browser events flow into your app through `ui.dispatch(mut w, mut app, msg)`. Whenever an external callback (such as a resize observer or Web Audio timer) mutates state outside `on`, call `w.invalidate()` to schedule a fresh draw pass.',
        ],
      },
      {
        kind: 'table',
        title: 'pkg/ui host shells by target',
        headers: ['Target', 'Host Entry', 'Notes'],
        rows: [
          ['Desktop (macOS / Linux / Windows)', '`ui.app.run` / `ui.app.Runner`', 'Native loop; requires `Dep { name: "ui.app", source: .Blood, allow_ffi: true }`.'],
          ['iOS', '`ui.ios.Surface<Msg>`', 'Drives `ui.App<Msg>` via `ui.dispatch(mut w, mut app, msg)`.'],
          ['Web (Wasm)', '`ui.web.Surface<Msg>`', 'Runs the exact same `State`, `Msg`, `draw`, and `on` in `pkg/ui.web`.'],
          ['Headless tests', '`ui.FakeShell {}` + `ui.Window.headless(.Dark)`', 'Runs natively with zero GPU or browser; tests all `Os` branches in one `blood test`.'],
        ],
      },
      {
        kind: 'code',
        title: 'Branching Web Audio unlock vs desktop shortcuts',
        filename: 'web_shell.blood',
        verify: true,
        code: `namespace prefs_app

@derive(Copy, Eq)
pub enum Os { Web, Mac, Linux }

@derive(Copy, Eq)
pub enum Msg { ToggleSound, UnlockAudio, Quit }

@derive(Copy)
pub struct State {
    os: Os = .Web
    sound_on: bool = false
    audio_ready: bool = false
}

pub fn draw(s: State, mut v: ui.View<Msg>) {
    v.col("root", ui.Box { gap: 10.0, pad: ui.Insets.all(16.0) }) { mut v =>
        let hint = match s.os {
            .Web => if s.audio_ready { "Audio unlocked (browser)" } else { "Tap to unlock Web Audio" }
            .Mac => "Press Cmd+Q to quit"
            .Linux => "Press Ctrl+Q to quit"
        }
        v.label(hint)
        ui.kit.switch(mut v, "sound", "Sound FX", s.sound_on, Msg.ToggleSound, .Dark)
        match s.os {
            .Web => if !s.audio_ready { v.button("unlock", "Enable Audio", Msg.UnlockAudio) }
            .Mac => v.button("quit", "Quit App", Msg.Quit)
            .Linux => v.button("quit", "Close Window", Msg.Quit)
        }
    }
}

pub fn on(mut s: State, move msg: Msg, mut cmds: ui.Cmds<Msg>) {
    match move msg {
        Msg.ToggleSound => s.sound_on = !s.sound_on
        Msg.UnlockAudio => {
            s.audio_ready = true
            s.sound_on = true
        }
        Msg.Quit => cmds.quit()
    }
}

impl ui.App<Msg> for State {
    fn draw(s: State, mut v: ui.View<Msg>) {
        draw(s, mut v)
    }
    fn on(mut s: State, msg: Msg, mut cmds: ui.Cmds<Msg>) {
        on(mut s, move msg, mut cmds)
    }
}`,
        highlights: [
          { line: 26, note: 'Browsers block Web Audio until a user click/tap; triggering unlock via `Msg.UnlockAudio` respects autoplay rules.' },
          { line: 45, note: 'Implement bare `impl ui.App<Msg> for State` (never `pub impl`) so `ui.web.Surface<Msg>` can step your app directly.' },
        ],
      },
      {
        kind: 'callout',
        tone: 'mental-model',
        title: 'State field s.os vs compile-time std.os.target()',
        body: 'Storing a small `os: Os` field on `State` lets a single native `blood test` exercise `.Web`, `.Mac`, and `.Linux` branches under `ui.FakeShell {}`. At startup, initialize that field from `std.os.target()`, whose `std.os.Os` enum reports `.Wasm`, `.MacOs`, `.Linux`, or `.Windows`.',
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'wasm-uiweb-q1',
        prompt: 'When driving `ui.App<Msg>` through `ui.web.Surface<Msg>`, what must you call if an external callback mutates state outside `on`?',
        options: [
          '`ui.app.run` again.',
          '`w.invalidate()` so the surface schedules a redraw.',
          '`e.__wasm_call_ctors()`.',
          '`std.perf.heap_allocs()`.',
        ],
        answerIndex: 1,
        explanation:
          'Inside `on`, `ui.dispatch` invalidates automatically. When state changes from an external timer or browser hook outside `on`, call `w.invalidate()`.',
      },
      {
        kind: 'choice',
        id: 'wasm-uiweb-q2',
        prompt: 'Why should browser Web Audio unlock run inside `on` from a button `Msg` rather than directly inside `draw`?',
        options: [
          '`draw` runs every frame, must stay pure for `ui.FakeShell`, and browsers require a user gesture before unlocking Web Audio.',
          'Blood forbids `match` expressions inside `draw`.',
          '`ui.web.Surface<Msg>` does not support `ui.kit.switch`.',
          'Web Audio is disabled on `wasm32-unknown-unknown`.',
        ],
        answerIndex: 0,
        explanation:
          'Triggering audio unlock from a button `Msg` inside `on` satisfies browser autoplay policies and keeps `draw` repeatable.',
      },
    ],
    challenge: {
      title: 'Cross-platform counter implementing ui.App<Msg>',
      goal: 'Adapt a counter\'s shortcut hint with `match s.os { .Web => ..., .Mac => ..., .Linux => ... }` and implement `impl ui.App<Msg> for State` so `ui.web.Surface<Msg>` can drive it.',
      packageBlood: `Package {
    name: "wasm_ui_web"
    deps: [
        Dep {
            name: "ui"
            source: .Blood
            allow_ffi: true
            allow_callbacks: ["blood_ui_live_relayout_cb"]
        }
    ]
}
`,
      starterCode: `namespace counter_web

@derive(Copy, Eq)
pub enum Os { Web, Mac, Linux }

@derive(Copy, Eq)
pub enum Msg { Inc, Reset }

@derive(Copy)
pub struct State {
    os: Os = .Web
    count: u32 = 0
}

pub fn draw(s: State, mut v: ui.View<Msg>) {
    // Match s.os and render hint + count + buttons
    let _ = s
    let _ = v
}

pub fn on(mut s: State, move msg: Msg, mut _cmds: ui.Cmds<Msg>) {
    match move msg {
        Msg.Inc => s.count += 1
        Msg.Reset => s.count = 0
    }
}

// TODO: add impl ui.App<Msg> for State`,
      solutionCode: `namespace counter_web

@derive(Copy, Eq)
pub enum Os { Web, Mac, Linux }

@derive(Copy, Eq)
pub enum Msg { Inc, Reset }

@derive(Copy)
pub struct State {
    os: Os = .Web
    count: u32 = 0
}

pub fn draw(s: State, mut v: ui.View<Msg>) {
    v.col("c", ui.Box { gap: 8.0 }) { mut v =>
        let note = match s.os {
            .Web => "Tap +1 (Web Surface)"
            .Mac => "Cmd+R resets"
            .Linux => "Ctrl+R resets"
        }
        v.label(note)
        v.label("Count: \${s.count}")
        v.button("inc", "+1", Msg.Inc)
        v.button("rst", "Reset", Msg.Reset)
    }
}

pub fn on(mut s: State, move msg: Msg, mut _cmds: ui.Cmds<Msg>) {
    match move msg {
        Msg.Inc => s.count += 1
        Msg.Reset => s.count = 0
    }
}

impl ui.App<Msg> for State {
    fn draw(s: State, mut v: ui.View<Msg>) {
        draw(s, mut v)
    }
    fn on(mut s: State, msg: Msg, mut cmds: ui.Cmds<Msg>) {
        on(mut s, move msg, mut cmds)
    }
}`,
      cliCommand: 'blood check && blood test',
      verifyHints: [
        'Use leading-dot enum arms `.Web`, `.Mac`, `.Linux` inside `match s.os` and 1-arg `v.label(...)`.',
        'Write bare `impl ui.App<Msg> for State` (without `pub impl`) delegating `draw` and `on`.',
      ],
    },
  },

  // =========================================================================
  // 11. Capstone Part 1: Flat SoA Fluid Kernel & 60-Frame @budget
  // =========================================================================
  {
    id: 'wasm-fluid-kernel',
    track: 'wasm',
    moduleTitle: 'Browser UI & Capstone',
    order: 11,
    title: 'Capstone Part 1: Flat SoA Fluid Kernel & 60-Frame @budget',
    summary:
      'Build the 2,048-particle Blood fluid kernel with flat f32 SoA slices, @overflow(wrap) cell hashing, SIMD128 integration, and a 60-frame zero-alloc @budget proof.',
    durationMin: 8,
    xp: 160,
    concepts: [
      'SoA flat f32 buffers',
      '2,048 particles',
      '@export("step")',
      'std.simd.f32x4 integration',
      '60-frame @budget proof',
    ],
    sections: [
      {
        kind: 'prose',
        heading: 'Structure of Arrays meets SIMD128',
        body: [
          'Instead of storing 2,048 structs in a `Vec<Particle>` and returning snapshots every frame, split each field into its own flat `f32` slice: `px`, `py`, `vx`, `vy`, and `rho` (Structure of Arrays, or SoA). Each buffer is 8 KiB, contiguous for 4-wide `std.simd.f32x4` loads, and readable directly by JavaScript.',
          'Because `@export("step")` operates purely on borrowed `mut [f32]` slices with `@overflow(wrap)` cell hashing, we can run 60 frames natively under a private `@budget(max_heap_allocs: 0, max_buffer_copies: 0)` wrapper to guarantee zero allocator churn before compiling to Wasm.',
        ],
      },
      {
        kind: 'code',
        title: 'Blood SoA fluid kernel with SIMD128 integration',
        filename: 'fluid.blood',
        verify: true,
        code: `namespace fluid

pub const COUNT: u64 = 2048

@overflow(wrap)
pub fn cell_hash(cx: i32, cy: i32) -> u32 {
    let h = cx.to_u32() * 73856093 ^ cy.to_u32() * 19349663
    h & 255
}

@export("init_particles")
pub fn init_particles(mut px: [f32], mut py: [f32], mut vx: [f32], mut vy: [f32]) -> u32 {
    let n = px.len()
    let cols: u64 = 64
    for i in 0..n {
        let col = i % cols
        let row = i / cols
        px[i] = 0.14 + col.to_f32() * 0.0112
        py[i] = 0.10 + row.to_f32() * 0.016
        vx[i] = 0.0
        vy[i] = 0.0
    }
    n.to_u32()
}

@export("step")
pub fn step(
    mut px: [f32],
    mut py: [f32],
    mut vx: [f32],
    mut vy: [f32],
    mut rho: [f32],
    dt: f32,
    mx: f32,
    my: f32,
    pull: f32,
) -> u32 {
    let n = px.len()
    let vdt = std.simd.f32x4.splat(dt)
    let vgrav = std.simd.f32x4.splat(0.42 * dt)
    let vdamp = std.simd.f32x4.splat(0.992)

    // Pass 1: pointer splash/pull force and density proxy
    for i in 0..n {
        let dx = mx - px[i]
        let dy = my - py[i]
        let d2 = dx * dx + dy * dy + 0.0004
        if pull != 0.0 && d2 < 0.06 {
            let k = pull * dt / d2
            vx[i] += dx * k * 0.018
            vy[i] += dy * k * 0.018
        }
        let cx = (px[i] * 16.0).to_i32()
        let cy = (py[i] * 16.0).to_i32()
        rho[i] = (cell_hash(cx, cy) & 7).to_f32() * 0.125
    }

    // Pass 2: 4-wide SIMD128 Euler integration
    let i: u64 = 0
    while i + 4 <= n {
        let v_vx = std.simd.f32x4.load_slice(vx, i) * vdamp
        let v_vy = (std.simd.f32x4.load_slice(vy, i) + vgrav) * vdamp
        let v_px = std.simd.f32x4.load_slice(px, i) + v_vx * vdt
        let v_py = std.simd.f32x4.load_slice(py, i) + v_vy * vdt
        std.simd.f32x4.store_slice(v_vx, mut vx, i)
        std.simd.f32x4.store_slice(v_vy, mut vy, i)
        std.simd.f32x4.store_slice(v_px, mut px, i)
        std.simd.f32x4.store_slice(v_py, mut py, i)
        i += 4
    }

    // Pass 3: tank wall bounce
    for j in 0..n {
        if px[j] < 0.02 {
            px[j] = 0.02
            vx[j] = -vx[j] * 0.55
        }
        if px[j] > 0.98 {
            px[j] = 0.98
            vx[j] = -vx[j] * 0.55
        }
        if py[j] < 0.02 {
            py[j] = 0.02
            vy[j] = -vy[j] * 0.55
        }
        if py[j] > 0.98 {
            py[j] = 0.98
            vy[j] = -vy[j] * 0.55
        }
    }
    n.to_u32()
}`,
        highlights: [
          { line: 5, note: '`@overflow(wrap)` keeps the spatial cell hash trap-free.' },
          { line: 60, note: 'Pass 2 updates 4 particles per `v128` instruction across contiguous `f32` lanes.' },
        ],
      },
      {
        kind: 'code',
        title: 'Proving zero allocations across 60 frames',
        filename: 'fluid_tests.blood',
        verify: true,
        code: `namespace fluid

@budget(max_heap_allocs: 0, max_buffer_copies: 0)
priv fn check_60_frames(
    mut px: [f32],
    mut py: [f32],
    mut vx: [f32],
    mut vy: [f32],
    mut rho: [f32],
) {
    for _ in 0..60 {
        let _ = step(mut px, mut py, mut vx, mut vy, mut rho, 0.016, 0.5, 0.5, 1.0)
    }
}

test "fluid step allocates zero bytes across 60 ticks" {
    let px: [f32; 8] = [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5]
    let py: [f32; 8] = [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5]
    let vx: [f32; 8] = [0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0]
    let vy: [f32; 8] = [0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0]
    let rho: [f32; 8] = [0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0]
    let _ = init_particles(mut px, mut py, mut vx, mut vy)
    check_60_frames(mut px, mut py, mut vx, mut vy, mut rho)
    assert px[0] >= 0.02 && px[0] <= 0.98
}`,
        caption: 'Run `blood test fluid` natively to verify zero allocations before building `fluid.wasm`.',
      },
      {
        kind: 'compare',
        title: 'Flat SoA slices vs AoS snapshots',
        avoidLabel: 'Avoid: AoS Vec snapshot returned every frame',
        avoid: `@export("step")
pub fn step(dt: f32) -> [Particle] { // illegal slice return!
    let mut next = Vec.with_capacity(2048) // heap churn every 16ms
    next.view_of()
}`,
        preferLabel: 'Prefer: flat SoA mut [f32] buffers',
        prefer: `@export("step")
pub fn step(
    mut px: [f32], mut py: [f32],
    mut vx: [f32], mut vy: [f32],
    mut rho: [f32], dt: f32, mx: f32, my: f32, pull: f32,
) -> u32`,
        note: 'The same flat `f32` layout uploads directly to WebGL2 with `gl.bufferSubData` and zero JS object churn.',
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'wasm-kernel-q1',
        prompt: 'Why does the fluid kernel store `px`, `py`, `vx`, and `vy` as separate flat `f32` buffers (SoA) instead of `Vec<Particle>`?',
        options: [
          'Blood structs cannot hold `f32` fields.',
          'Contiguous `f32` lanes map straight to `std.simd.f32x4.load_slice`, stay zero-copy for Canvas/WebGL2 views, and avoid AoS stride overhead.',
          'WebAssembly supports only one `Vec` per module.',
          'SoA automatically enables `wasm32-wasip1` syscalls.',
        ],
        answerIndex: 1,
        explanation:
          'SoA keeps every attribute contiguous in linear memory for 4-wide SIMD128 loads/stores and lets JS/WebGL2 read positions directly with zero marshaling.',
      },
      {
        kind: 'fix',
        id: 'wasm-kernel-q2',
        prompt: 'Fix this export so it mutates `mut px: [f32]` in place with zero heap allocations, removes `let mut`, and returns `u32`.',
        brokenCode: `@export("integrate_x")
pub fn integrate_x(px: [f32], vx: [f32], dt: f32) -> [f32] {
    let mut out = Vec.with_capacity(px.len())
    for i in 0..px.len() {
        out.push(px[i] + vx[i] * dt)
    }
    out.view_of()
}`,
        hint: 'Take `mut px: [f32]`, update `px[i] += vx[i] * dt`, return `u32`, and delete `Vec.with_capacity` and `let mut`.',
        solutionCode: `@export("integrate_x")
pub fn integrate_x(mut px: [f32], vx: [f32], dt: f32) -> u32 {
    let n = px.len()
    for i in 0..n {
        px[i] += vx[i] * dt
    }
    n.to_u32()
}`,
        explanation:
          'Mutating the caller-allocated `mut px: [f32]` slice in place obeys the `@export` ABI and eliminates per-frame allocations.',
        mustInclude: ['mut px: [f32]', '-> u32', 'px[i]'],
        mustExclude: ['let mut', '-> [f32]', 'Vec.with_capacity'],
      },
    ],
    challenge: {
      title: 'SIMD128 gravity integrator',
      goal: 'Export `step_gravity(mut py: [f32], mut vy: [f32], dt: f32) -> u32` using `std.simd.f32x4` with a scalar tail.',
      starterCode: `namespace fluid_lab

@export("step_gravity")
pub fn step_gravity(mut py: [f32], mut vy: [f32], dt: f32) -> u32 {
    // Apply gravity (0.42 * dt) to vy and advance py using std.simd.f32x4
    0
}`,
      solutionCode: `namespace fluid_lab

@export("step_gravity")
pub fn step_gravity(mut py: [f32], mut vy: [f32], dt: f32) -> u32 {
    let n = py.len()
    let vdt = std.simd.f32x4.splat(dt)
    let vg = std.simd.f32x4.splat(0.42 * dt)
    let i: u64 = 0
    while i + 4 <= n {
        let v_vy = std.simd.f32x4.load_slice(vy, i) + vg
        let v_py = std.simd.f32x4.load_slice(py, i) + v_vy * vdt
        std.simd.f32x4.store_slice(v_vy, mut vy, i)
        std.simd.f32x4.store_slice(v_py, mut py, i)
        i += 4
    }
    while i < n {
        vy[i] += 0.42 * dt
        py[i] += vy[i] * dt
        i += 1
    }
    n.to_u32()
}`,
      cliCommand: 'blood build fluid_lab --target wasm32-unknown-unknown --emit cdylib --opt 3 --lto thin -o fluid_lab.wasm',
      verifyHints: [
        'Handle both the 4-wide `std.simd.f32x4` loop and the `while i < n` scalar tail.',
        'Wrap `step_gravity` in a private `@budget(max_heap_allocs: 0)` test helper to verify zero allocations.',
      ],
    },
  },

  // =========================================================================
  // 12. Capstone Part 2: JS syncViews(), Canvas Loop & Fluid Lab
  // =========================================================================
  {
    id: 'wasm-fluid-capstone',
    track: 'wasm',
    moduleTitle: 'Browser UI & Capstone',
    order: 12,
    title: 'Capstone Part 2: JS syncViews(), Canvas Loop & Fluid Lab',
    summary:
      'Wire the Blood fluid kernel to a 60 FPS browser Canvas loop with 16-byte aligned blood_alloc buffers, fast syncViews() buffer checks, and the live 2,048-particle lab.',
    durationMin: 8,
    xp: 200,
    concepts: [
      'syncViews()',
      'lastBuf === e.memory.buffer',
      '16-byte aligned blood_alloc',
      'requestAnimationFrame',
      'Canvas / WebGL2',
    ],
    sections: [
      {
        kind: 'prose',
        heading: 'Zero-copy browser rendering at 60 FPS',
        body: [
          'At startup, JavaScript calls `__wasm_call_ctors()`, allocates the five 8 KiB SoA buffers once with `blood_alloc(2048 * 4, 16) >>> 0`, and seeds them via `init_particles`.',
          'Inside `requestAnimationFrame`, JS invokes `step(...)` and runs `syncViews()`, which compares `lastBuf === e.memory.buffer`. On normal zero-alloc frames that costs a single reference check, yet it recovers safely if `memory.grow` ever replaces the backing buffer.',
        ],
      },
      {
        kind: 'steps',
        title: '4-step browser host loop',
        items: [
          {
            label: '1. Instantiate & initialize constructors',
            detail: 'Load `fluid.wasm` via `WebAssembly.instantiateStreaming` and call `e.__wasm_call_ctors()` once if exported.',
          },
          {
            label: '2. Allocate 16-byte aligned SoA buffers',
            detail: 'Allocate `px`, `py`, `vx`, `vy`, and `rho` once with `blood_alloc(2048 * 4, 16) >>> 0` and verify none returned `0`.',
          },
          {
            label: '3. Step physics with pointer input',
            detail: 'Pass `(pxPtr, N, ...)` plus normalized pointer coordinates `(mx, my, pull)` to `e.step(...)` each frame.',
          },
          {
            label: '4. Sync views & paint directly from linear memory',
            detail: 'Call `syncViews()` to guard against `memory.grow`, then draw `pxView[i]` and `pyView[i]` with Canvas 2D or WebGL2.',
          },
        ],
      },
      {
        kind: 'code',
        title: 'JavaScript linear-memory + Canvas draw loop',
        filename: 'fluid_host.js',
        verify: false,
        code: `export async function mountFluid(canvas, wasmUrl) {
  const N = 2048
  const BYTES = N * 4
  const { instance } = await WebAssembly.instantiateStreaming(fetch(wasmUrl))
  const e = instance.exports
  if (typeof e.__wasm_call_ctors === 'function') e.__wasm_call_ctors()

  // Allocate flat SoA buffers once (16-byte aligned for SIMD128)
  const pxPtr = e.blood_alloc(BYTES, 16) >>> 0
  const pyPtr = e.blood_alloc(BYTES, 16) >>> 0
  const vxPtr = e.blood_alloc(BYTES, 16) >>> 0
  const vyPtr = e.blood_alloc(BYTES, 16) >>> 0
  const rhoPtr = e.blood_alloc(BYTES, 16) >>> 0
  if (!pxPtr || !pyPtr || !vxPtr || !vyPtr || !rhoPtr) {
    throw new Error('blood_alloc failed for fluid buffers')
  }

  e.init_particles(pxPtr, N, pyPtr, N, vxPtr, N, vyPtr, N)

  const ctx = canvas.getContext('2d')
  let lastBuf = null
  let pxView, pyView
  const syncViews = () => {
    if (lastBuf === e.memory.buffer) return
    lastBuf = e.memory.buffer
    pxView = new Float32Array(lastBuf, pxPtr, N)
    pyView = new Float32Array(lastBuf, pyPtr, N)
  }

  let mx = 0.5, my = 0.5, pull = 0.0
  canvas.addEventListener('pointermove', (ev) => {
    const r = canvas.getBoundingClientRect()
    mx = (ev.clientX - r.left) / r.width
    my = (ev.clientY - r.top) / r.height
  })
  canvas.addEventListener('pointerdown', () => { pull = -1.6 })
  window.addEventListener('pointerup', () => { pull = 0.0 })

  function frame() {
    e.step(pxPtr, N, pyPtr, N, vxPtr, N, vyPtr, N, rhoPtr, N, 1 / 60, mx, my, pull)
    syncViews() // rebuild only if memory.grow replaced e.memory.buffer
    const w = canvas.width, h = canvas.height
    ctx.fillStyle = 'rgba(10, 10, 12, 0.28)'
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = '#f4475f'
    for (let i = 0; i < N; i++) {
      ctx.fillRect(pxView[i] * w, pyView[i] * h, 2.2, 2.2)
    }
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}`,
        caption: 'Because `step` allocates zero bytes, `syncViews()` hits its fast early return every frame while staying 100% safe.',
      },
      {
        kind: 'lab',
        labId: 'wasm-fluid-sim',
        title: 'Interactive Blood-style fluid canvas (click to splash, hold to pull)',
        caption: '2,048 flat SoA particles driven by fixed-step SPH-inspired forces. Click anywhere to inject a radial splash, or hold and drag to pull a vortex stream.',
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'wasm-cap-q1',
        prompt: 'Why does `syncViews()` check `if (lastBuf === e.memory.buffer) return` on every animation frame?',
        options: [
          'To skip recreating `Float32Array` on normal zero-alloc frames while recovering safely if `memory.grow` ever replaces the buffer.',
          'Because `Float32Array` mutates the pointer address on every read.',
          'To convert signed `i32` floats into `BigInt`.',
          'Because `requestAnimationFrame` wipes linear memory every tick.',
        ],
        answerIndex: 0,
        explanation:
          'Comparing against `lastBuf` makes the common case free (one reference check per frame) while ensuring views never stay detached after `memory.grow`.',
      },
      {
        kind: 'choice',
        id: 'wasm-cap-q2',
        prompt: 'Why does `mountFluid` pass `16` as the alignment to `e.blood_alloc(BYTES, 16) >>> 0`?',
        options: [
          'Because `Float32Array` requires 16-byte alignment in JavaScript.',
          'To keep every flat `f32` buffer 16-byte aligned for 128-bit SIMD (`f32x4`) loads and stores.',
          'Because `blood_alloc` allocates 16 particles per call.',
          'To disable `memory.grow` permanently.',
        ],
        answerIndex: 1,
        explanation:
          '16-byte alignment matches 128-bit WebAssembly `v128` vectors (`std.simd.f32x4`) and struct alignment requirements.',
      },
    ],
    challenge: {
      title: 'Zero-alloc calm-tank reset export',
      goal: 'Export `reset_velocities(mut vx: [f32], mut vy: [f32]) -> u32` using `std.simd.f32x4.splat(0.0)` so JS can calm the fluid tank without reallocating buffers.',
      starterCode: `namespace fluid_reset

@export("reset_velocities")
pub fn reset_velocities(mut vx: [f32], mut vy: [f32]) -> u32 {
    // Zero vx and vy in place with std.simd.f32x4.splat(0.0) + scalar tail
    0
}`,
      solutionCode: `namespace fluid_reset

@export("reset_velocities")
pub fn reset_velocities(mut vx: [f32], mut vy: [f32]) -> u32 {
    let n = vx.len()
    let zero = std.simd.f32x4.splat(0.0)
    let i: u64 = 0
    while i + 4 <= n {
        std.simd.f32x4.store_slice(zero, mut vx, i)
        std.simd.f32x4.store_slice(zero, mut vy, i)
        i += 4
    }
    while i < n {
        vx[i] = 0.0
        vy[i] = 0.0
        i += 1
    }
    n.to_u32()
}`,
      cliCommand: 'blood build fluid_reset --target wasm32-unknown-unknown --emit cdylib --opt 3 --lto thin -o fluid_reset.wasm',
      verifyHints: [
        'Keep `let zero = std.simd.f32x4.splat(0.0)` outside the loop.',
        'Include the `while i < n` scalar tail so non-multiple-of-4 lengths are zeroed too.',
      ],
    },
  },
]
