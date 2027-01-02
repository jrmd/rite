import type { Lesson } from '../types/curriculum'

export const GAME_TRACK: Lesson[] = [
  // =========================================================================
  // LESSON 1: Zero-RC State, Input & Pure step()
  // =========================================================================
  {
    id: 'game-state-input',
    track: 'game',
    moduleTitle: 'Game Architecture',
    order: 1,
    title: 'Zero-RC State, Input & Pure step()',
    summary:
      'Eliminate garbage-collector frame stutters with zero-RC memory, bitwise Copy structs, and a pure State + Input step function.',
    durationMin: 6,
    xp: 90,
    concepts: ['Zero-RC', '@derive(Copy)', 'Pure step()', 'mut borrow'],
    sections: [
      {
        kind: 'prose',
        heading: 'Why 60 FPS and 120 FPS hate garbage collectors',
        body: [
          'At 60 FPS you get 16.67 ms per frame; at 120 FPS that drops to 8.33 ms. A single 12 ms GC stop-the-world pause shatters feel in a fast arcade game.',
          'Blood has no garbage collector and no hidden reference counting. Small `@derive(Copy)` structs copy bitwise in CPU registers, and a pure `step(mut s: State, input: Input, dt: f32)` keeps simulation deterministic and trivially testable.',
        ],
      },
      {
        kind: 'table',
        title: 'Frame Budget Reality Check',
        headers: ['Target Rate', 'Frame Budget', 'Typical GC Spike', 'Blood Zero-RC Strategy'],
        rows: [
          ['60 Hz', '16.67 ms', '4 ms to 25 ms pause', 'Pre-allocated pools + predictable frame work'],
          ['120 Hz', '8.33 ms', 'Exceeds full frame', '`@derive(Copy)` entities + flat contiguous buffers'],
          ['240 Hz', '4.17 ms', 'Unplayable micro-stutter', 'Pure `step()` + zero hidden runtime pauses'],
        ],
      },
      {
        kind: 'code',
        title: 'Pure State, Input, and step() in Blood 0.0.30',
        filename: 'state_input.blood',
        verify: true,
        caption: 'All per-frame math stays pure and deterministic. Callers repeat `mut` when passing `State` for in-place updates.',
        highlights: [
          { line: 3, note: '`@derive(Copy, Eq)` makes Input a tiny bitwise value with zero heap ownership.' },
          { line: 11, note: 'Player fields default cleanly inline so `Player {}` needs no boilerplate.' },
          { line: 27, note: 'Exclusive `mut s: State` updates fields in place without cloning the world.' },
        ],
        code: `namespace game.state

@derive(Copy, Eq)
pub struct Input {
    move_x: f32 = 0.0
    move_y: f32 = 0.0
    fire: bool = false
    dash: bool = false
}

@derive(Copy)
pub struct Player {
    x: f32 = 320.0
    y: f32 = 240.0
    vx: f32 = 0.0
    vy: f32 = 0.0
    hp: i32 = 5
}

pub struct State {
    player: Player = Player {}
    tick: u64 = 0
}

pub fn step(mut s: State, input: Input, dt: f32) {
    let accel: f32 = 1400.0
    let drag: f32 = 0.86
    s.player.vx = (s.player.vx + input.move_x * accel * dt) * drag
    s.player.vy = (s.player.vy + input.move_y * accel * dt) * drag
    s.player.x += s.player.vx * dt
    s.player.y += s.player.vy * dt
    s.tick += 1
}`,
      },
      {
        kind: 'callout',
        tone: 'mental-model',
        title: 'Keep OS handles outside State',
        body: 'Store window handles, GPU textures, and audio devices in your outer shell, not inside `State`. Because `State` holds pure data, you can step it 10,000 times inside `blood test` in milliseconds without opening a window.',
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'game-state-q1',
        prompt: 'Why should OS window handles and audio devices live outside `State`?',
        options: [
          'Because Blood structs cannot hold more than 5 fields.',
          'So `State` stays pure data that can be snapshotted, stepped headlessly in `blood test`, and shared across platforms.',
          'Because `mut s: State` only works on `@derive(Copy)` types.',
          'Because Blood automatically garbage-collects OS handles inside structs.',
        ],
        answerIndex: 1,
        explanation:
          'Keeping platform handles in the outer shell lets your simulation run deterministically in headless tests and compile cleanly to both native and WebAssembly targets.',
      },
      {
        kind: 'fix',
        id: 'game-state-q2',
        prompt: 'Fix the legacy struct and local binding syntax for Blood 0.0.30.',
        brokenCode: `copy struct Player {
    x: f32 = 0.0
    vx: f32 = 0.0
}

pub fn nudge(mut p: Player, dx: f32) {
    let mut next_x = p.x + dx
    p.x = next_x
}`,
        hint: 'Replace `copy struct` with `@derive(Copy) struct` and remove `mut` after `let`.',
        solutionCode: `@derive(Copy) struct Player {
    x: f32 = 0.0
    vx: f32 = 0.0
}

pub fn nudge(mut p: Player, dx: f32) {
    let next_x = p.x + dx
    p.x = next_x
}`,
        explanation:
          'Blood 0.0.30 uses `@derive(Copy)` instead of `copy struct`, and `let` bindings are already mutable without `let mut`.',
        mustInclude: ['@derive(Copy)', 'let next_x'],
        mustExclude: ['copy struct', 'let mut'],
      },
    ],
    challenge: {
      title: 'Add dash cooldown and invulnerability frames to step()',
      goal: 'Decay `dash_cd` and `invuln` by `dt` clamped at `0.0`, and trigger a velocity burst when `input.dash && s.dash_cd <= 0.0`.',
      starterCode: `namespace game.dash_challenge

pub const FIXED_DT: f32 = 1.0 / 60.0

@derive(Copy)
pub struct Input {
    move_x: f32 = 0.0
    move_y: f32 = 0.0
    dash: bool = false
}

@derive(Copy)
pub struct State {
    x: f32 = 320.0
    y: f32 = 240.0
    vx: f32 = 0.0
    vy: f32 = 0.0
    dash_cd: f32 = 0.0
    invuln: f32 = 0.0
}

pub fn step(mut s: State, input: Input, dt: f32) {
    // 1. Decay dash_cd and invuln toward 0.0
    // 2. If input.dash && s.dash_cd <= 0.0, boost vx/vy by 620.0 and set cooldowns
    // 3. Integrate x/y by vx * dt and vy * dt
    s.x += s.vx * dt
    s.y += s.vy * dt
}

test "dash grants invulnerability and starts cooldown" {
    let s = State {}
    let inp = Input { move_x: 1.0, move_y: 0.0, dash: true }
    step(mut s, inp, FIXED_DT)
    assert s.vx > 300.0
    assert s.invuln > 0.0
    assert s.dash_cd > 0.0
}`,
      solutionCode: `namespace game.dash_challenge

pub const FIXED_DT: f32 = 1.0 / 60.0

@derive(Copy)
pub struct Input {
    move_x: f32 = 0.0
    move_y: f32 = 0.0
    dash: bool = false
}

@derive(Copy)
pub struct State {
    x: f32 = 320.0
    y: f32 = 240.0
    vx: f32 = 0.0
    vy: f32 = 0.0
    dash_cd: f32 = 0.0
    invuln: f32 = 0.0
}

pub fn step(mut s: State, input: Input, dt: f32) {
    s.dash_cd = if s.dash_cd > dt { s.dash_cd - dt } else { 0.0 }
    s.invuln = if s.invuln > dt { s.invuln - dt } else { 0.0 }

    if input.dash && s.dash_cd <= 0.0 {
        s.vx = input.move_x * 620.0
        s.vy = input.move_y * 620.0
        s.dash_cd = 0.75
        s.invuln = 0.18
    }

    s.x += s.vx * dt
    s.y += s.vy * dt
}

test "dash grants invulnerability and starts cooldown" {
    let s = State {}
    let inp = Input { move_x: 1.0, move_y: 0.0, dash: true }
    step(mut s, inp, FIXED_DT)
    assert s.vx > 300.0
    assert s.invuln > 0.0
    assert s.dash_cd > 0.0
}`,
      cliCommand: 'blood test game_dash_challenge.blood',
      verifyHints: [
        'Repeat `mut s` at the call site inside your `test` block.',
        'Clamp timers with `if timer > dt { timer - dt } else { 0.0 }` so they never go negative.',
      ],
    },
  },

  // =========================================================================
  // LESSON 2: Fixed-Timestep Accumulator Loop & Render alpha
  // =========================================================================
  {
    id: 'game-fixed-loop',
    track: 'game',
    moduleTitle: 'Game Architecture',
    order: 2,
    title: 'Fixed-Timestep Accumulator Loop & Render alpha',
    summary:
      'Decouple monitor refresh rates from simulation math using a clamped accumulator loop and an interpolated render alpha.',
    durationMin: 6,
    xp: 95,
    concepts: ['Fixed timestep', 'Accumulator loop', 'Render alpha', 'Spiral of death'],
    sections: [
      {
        kind: 'prose',
        heading: 'Decouple wall-clock time from physics time',
        body: [
          'If you pass raw frame delta (`raw_dt`) straight into physics, a 60 Hz laptop and a 144 Hz gaming monitor produce different jump arcs and stopping distances.',
          'Instead, bank incoming frame time into `s.accum`, drain it in fixed `1.0 / 60.0` slices, and return the leftover fraction `s.accum / FIXED_DT` as render `alpha` to smoothly interpolate sprites between ticks.',
        ],
      },
      {
        kind: 'callout',
        tone: 'mental-model',
        title: 'Prevent the spiral of death',
        body: 'If a player alt-tabs for 2 seconds, `raw_dt` spikes to `2.0`. Always clamp `raw_dt` (e.g. `0.05` s) and cap `MAX_STEPS_PER_FRAME` so the loop never tries to execute 120 catch-up ticks in one frame.',
      },
      {
        kind: 'code',
        title: 'Fixed-timestep accumulator loop with stateful loop/continue',
        filename: 'fixed_loop.blood',
        verify: true,
        caption: 'Stateful `loop (steps: u32 = 0)` tracks catch-up steps explicitly and breaks out with the normalized render `alpha`.',
        highlights: [
          { line: 3, note: 'Compile-time constants guarantee identical timestep slices on every monitor.' },
          { line: 23, note: 'Clamping `raw_dt` stops alt-tab pauses from flooding the accumulator.' },
          { line: 26, note: 'Stateful `loop` replaces recursion and passes updated state via `continue(...)`.' },
        ],
        code: `namespace game.loop

pub const FIXED_DT: f32 = 1.0 / 60.0
pub const MAX_FRAME_DT: f32 = 0.05
pub const MAX_STEPS_PER_FRAME: u32 = 4

@derive(Copy)
pub struct Input {
    move_x: f32 = 0.0
}

pub struct State {
    x: f32 = 320.0
    vx: f32 = 0.0
    accum: f32 = 0.0
}

pub fn step(mut s: State, input: Input, dt: f32) {
    s.vx = (s.vx + input.move_x * 1400.0 * dt) * 0.86
    s.x += s.vx * dt
}

/// Drains clamped frame time in fixed increments and returns blend alpha [0, 1).
pub fn advance_frame(mut s: State, input: Input, raw_dt: f32) -> f32 {
    let clamped = if raw_dt > MAX_FRAME_DT { MAX_FRAME_DT } else { raw_dt }
    s.accum += clamped

    loop (steps: u32 = 0) {
        if s.accum < FIXED_DT || steps >= MAX_STEPS_PER_FRAME {
            break s.accum / FIXED_DT
        }
        step(mut s, input, FIXED_DT)
        s.accum -= FIXED_DT
        continue(steps + 1)
    }
}`,
      },
      {
        kind: 'compare',
        title: 'Variable dt vs fixed accumulator stepping',
        avoidLabel: 'Avoid: raw frame dt inside physics',
        avoid: `// Breaks determinism across 60 Hz vs 144 Hz screens
pub fn bad_step(mut x: f32, mut vx: f32, move_x: f32, raw_dt: f32) {
    vx = (vx + move_x * 1400.0 * raw_dt) * 0.86
    x += vx * raw_dt
}`,
        preferLabel: 'Prefer: fixed slice inside accumulator loop',
        prefer: `// Identical trajectory on every monitor refresh rate
pub fn good_step(mut s: State, input: Input, raw_dt: f32) -> f32 {
    let clamped = if raw_dt > MAX_FRAME_DT { MAX_FRAME_DT } else { raw_dt }
    s.accum += clamped
    loop (n: u32 = 0) {
        if s.accum < FIXED_DT || n >= MAX_STEPS_PER_FRAME {
            break s.accum / FIXED_DT
        }
        step(mut s, input, FIXED_DT)
        s.accum -= FIXED_DT
        continue(n + 1)
    }
}`,
        note: 'Applying `0.86` drag per variable frame yields completely different stopping distances across refresh rates. Stepping at `FIXED_DT` makes every movement reproducible.',
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'game-loop-q1',
        prompt: 'Why should `advance_frame` clamp `raw_dt` to `MAX_FRAME_DT` before adding it to `s.accum`?',
        options: [
          'To prevent Blood from throwing an `integer_overflow` trap on `f32` addition.',
          'To stop the accumulator from running hundreds of catch-up ticks after a tab switch or stall.',
          'Because `loop` in Blood can only run up to 4 iterations.',
          'Because render `alpha` must always equal `1.0`.',
        ],
        answerIndex: 1,
        explanation:
          'A long pause (alt-tab, OS sleep, debugger break) produces a huge `raw_dt`. Clamping it and capping `MAX_STEPS_PER_FRAME` prevents the simulation spiral of death.',
      },
      {
        kind: 'fix',
        id: 'game-loop-q2',
        prompt: 'Fix this Blood 0.0.30 accumulator loop so it compiles cleanly without legacy syntax.',
        brokenCode: `pub fn drain(accum: f32, dt: f32) -> f32 {
    let mut rem: f32 = accum
    loop (a: f32 = rem) {
        if a < dt { break a }
        recur(a - dt)
    }
}`,
        hint: 'Remove `mut` after `let`, and replace `recur(...)` with `continue(...)`.',
        solutionCode: `pub fn drain(accum: f32, dt: f32) -> f32 {
    let rem: f32 = accum
    loop (a: f32 = rem) {
        if a < dt { break a }
        continue(a - dt)
    }
}`,
        explanation:
          'In Blood 0.0.30, `let` is mutable by default (never `let mut`) and stateful loops advance with `continue(...)`, not `recur(...)`.',
        mustInclude: ['let rem: f32 = accum', 'continue(a - dt)'],
        mustExclude: ['let mut', 'recur('],
      },
    ],
    challenge: {
      title: 'Compute render interpolation and step count',
      goal: 'Implement `lerp(prev, curr, alpha)` and `drain_ticks(mut accum, raw_dt)` returning the number of fixed `1.0 / 60.0` steps executed (clamped to `0.05` s and max 4 steps).',
      starterCode: `namespace game.loop_interp

pub const FIXED_DT: f32 = 1.0 / 60.0
pub const MAX_DT: f32 = 0.05

pub fn lerp(prev: f32, curr: f32, alpha: f32) -> f32 {
    // Return prev + (curr - prev) * alpha
    prev
}

pub fn drain_ticks(mut accum: f32, raw_dt: f32) -> u32 {
    // Clamp raw_dt to MAX_DT, add to accum, and count fixed steps (max 4)
    0
}

test "drain_ticks caps catch-up work and lerp blends positions" {
    let acc: f32 = 0.0
    assert drain_ticks(mut acc, 0.5) <= 4
    assert lerp(10.0, 20.0, 0.5) == 15.0
}`,
      solutionCode: `namespace game.loop_interp

pub const FIXED_DT: f32 = 1.0 / 60.0
pub const MAX_DT: f32 = 0.05

pub fn lerp(prev: f32, curr: f32, alpha: f32) -> f32 {
    prev + (curr - prev) * alpha
}

pub fn drain_ticks(mut accum: f32, raw_dt: f32) -> u32 {
    let clamped = if raw_dt > MAX_DT { MAX_DT } else { raw_dt }
    accum += clamped
    loop (steps: u32 = 0) {
        if accum < FIXED_DT || steps >= 4 {
            break steps
        }
        accum -= FIXED_DT
        continue(steps + 1)
    }
}

test "drain_ticks caps catch-up work and lerp blends positions" {
    let acc: f32 = 0.0
    assert drain_ticks(mut acc, 0.5) <= 4
    assert lerp(10.0, 20.0, 0.5) == 15.0
}`,
      cliCommand: 'blood test game_loop_interp.blood',
      verifyHints: [
        'Keep `loop (steps: u32 = 0)` and advance with `continue(steps + 1)`.',
        'Break with `break steps` once `accum < FIXED_DT || steps >= 4`.',
      ],
    },
  },

  // =========================================================================
  // LESSON 3: @derive(std.SoA) & Cache-Friendly Columns
  // =========================================================================
  {
    id: 'game-soa-columns',
    track: 'game',
    moduleTitle: 'Game Architecture',
    order: 3,
    title: '@derive(std.SoA) & Cache-Friendly Columns',
    summary:
      'Flip arrays of structs into contiguous columnar buffers with one derive attribute and mutate hot slices in place via view_of_mut().',
    durationMin: 7,
    xp: 110,
    concepts: ['@derive(std.SoA)', 'Bullet.SoA', 'view_of / view_of_mut', 'L1 cache lines'],
    sections: [
      {
        kind: 'prose',
        heading: 'CPU cache lines love columns, not mixed structs',
        body: [
          'When simulating 4,096 bullets, the movement pass reads only `x`, `y`, `vx`, and `vy`. In a classic `Vec<Bullet>` (Array of Structs), every 64-byte L1 cache line is cluttered with cold fields like `color` and `damage`.',
          'Adding `@derive(Copy, std.SoA)` generates a companion `Bullet.SoA` storing one contiguous private column per field. During integration, `x` sits right next to the next `x`, letting hardware prefetchers and SIMD units fly.',
        ],
      },
      {
        kind: 'lab',
        labId: 'soa-sim',
        title: 'Interactive AoS vs SoA cache-line visualizer',
        caption: 'Toggle between Array-of-Structs and `@derive(std.SoA)` to watch how many 64-byte cache lines the movement pass pulls in.',
      },
      {
        kind: 'code',
        title: 'Pre-sized Bullet.SoA pool and columnar integration',
        filename: 'soa_columns.blood',
        verify: true,
        caption: '`pool.view_of_mut()` borrows all columns as disjoint slices so you can integrate every projectile in place with zero indirection.',
        highlights: [
          { line: 3, note: '`@derive(Copy, std.SoA)` generates `Bullet.SoA`, `Bullet.SoA.View`, `Bullet.SoA.Ref`, and `Bullet.SoA.Iter`.' },
          { line: 13, note: 'Pre-allocate capacity once at startup so combat waves never trigger mid-frame reallocs.' },
          { line: 21, note: '`view_of_mut()` exposes contiguous mutable slices (`cols.x`, `cols.vx`, etc.).' },
        ],
        code: `namespace game.soa

@derive(Copy, std.SoA)
pub struct Bullet {
    x: f32
    y: f32
    vx: f32
    vy: f32
    life: f32
    color: u32
}

pub fn make_pool(capacity: u64) -> Bullet.SoA {
    Bullet.SoA.with_capacity(capacity)
}

pub fn spawn(mut pool: Bullet.SoA, b: Bullet) {
    pool.push(move b)
}

pub fn integrate(mut pool: Bullet.SoA, dt: f32) {
    let cols = pool.view_of_mut()
    for i in 0..cols.x.len() {
        cols.x[i] += cols.vx[i] * dt
        cols.y[i] += cols.vy[i] * dt
        cols.life[i] -= dt
    }
}`,
      },
      {
        kind: 'table',
        title: 'Core Bullet.SoA Generated Methods',
        headers: ['Method', 'Return / Effect', 'Why Games Care'],
        rows: [
          ['`Bullet.SoA.with_capacity(n)`', 'Pre-sized column buffers', 'Eliminates mid-wave realloc spikes'],
          ['`pool.push(move b)`', 'Appends each field to its column', 'O(1) amortized spawn into pre-sized pool'],
          ['`pool.view_of()` / `view_of_mut()`', 'Columnar slice view', 'Tight SIMD-friendly loops over hot fields only'],
          ['`pool.get_view(i)`', '`Option<Bullet.SoA.Ref>`', 'Zero-copy inspection without cloning a struct'],
          ['`pool.clear()` / `truncate(n)`', 'Resets length, keeps capacity', 'Instant wave reset with zero heap churn'],
        ],
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'game-soa-q1',
        prompt: 'Why does `integrate` run faster over `Bullet.SoA` than over `Vec<Bullet>` when `Bullet` has many cold fields?',
        options: [
          'Because `Bullet.SoA` skips bounds checks on `f32` arrays.',
          'Because `x`, `y`, `vx`, and `vy` live in contiguous columns, packing more active positions into each 64-byte L1 cache line.',
          'Because `Bullet.SoA` automatically moves physics onto a background thread.',
          'Because `view_of_mut()` allocates a fresh sorted copy on every call.',
        ],
        answerIndex: 1,
        explanation:
          'Columnar layout avoids pulling cold fields (`color`, `damage`, etc.) into L1 cache during the position update pass, improving bandwidth and auto-vectorization.',
      },
      {
        kind: 'fix',
        id: 'game-soa-q2',
        prompt: 'Remove the disallowed trait from `@derive(...)` for Blood 0.0.30.',
        brokenCode: `@derive(Copy, Clone, std.SoA)
pub struct Spark {
    x: f32
    y: f32
    life: f32
}`,
        hint: '`.clone()` is structural and built into Blood—never put `Clone` inside `@derive(...)`.',
        solutionCode: `@derive(Copy, std.SoA)
pub struct Spark {
    x: f32
    y: f32
    life: f32
}`,
        explanation:
          'Blood provides structural `.clone()` automatically on types, so `Clone` is not a derivable trait. Use `@derive(Copy, std.SoA)`.',
        mustInclude: ['@derive(Copy, std.SoA)'],
        mustExclude: ['Clone'],
      },
    ],
    challenge: {
      title: 'Parallax starfield scroll over Star.SoA',
      goal: 'Define `@derive(Copy, std.SoA) pub struct Star { x: f32, y: f32, speed: f32 }` and advance every star in place with `view_of_mut()`, wrapping `y` to `0.0` when it passes `480.0`.',
      starterCode: `namespace game.stars

@derive(Copy, std.SoA)
pub struct Star {
    x: f32
    y: f32
    speed: f32
}

pub fn scroll_stars(mut stars: Star.SoA, dt: f32) {
    // 1. Borrow mutable slices via stars.view_of_mut()
    // 2. Advance cols.y[i] by cols.speed[i] * dt
    // 3. Wrap cols.y[i] to 0.0 if it exceeds 480.0
}

test "stars advance and wrap at bottom edge" {
    let stars = Star.SoA.with_capacity(8)
    stars.push(Star { x: 100.0, y: 475.0, speed: 120.0 })
    scroll_stars(mut stars, 0.1)
    let wrapped = if stars.get_view(0) is .Some(s) { s.y == 0.0 } else { false }
    assert wrapped
}`,
      solutionCode: `namespace game.stars

@derive(Copy, std.SoA)
pub struct Star {
    x: f32
    y: f32
    speed: f32
}

pub fn scroll_stars(mut stars: Star.SoA, dt: f32) {
    let cols = stars.view_of_mut()
    for i in 0..cols.y.len() {
        cols.y[i] += cols.speed[i] * dt
        if cols.y[i] > 480.0 {
            cols.y[i] = 0.0
        }
    }
}

test "stars advance and wrap at bottom edge" {
    let stars = Star.SoA.with_capacity(8)
    stars.push(Star { x: 100.0, y: 475.0, speed: 120.0 })
    scroll_stars(mut stars, 0.1)
    let wrapped = if stars.get_view(0) is .Some(s) { s.y == 0.0 } else { false }
    assert wrapped
}`,
      cliCommand: 'blood test game_stars.blood',
      verifyHints: [
        'Use `for i in 0..cols.y.len()` to iterate over the column length.',
        'Inspect individual entries without copying using `stars.get_view(0)`.',
      ],
    },
  },

  // =========================================================================
  // LESSON 4: O(1) swap_remove & @budget(max_heap_allocs: 0)
  // =========================================================================
  {
    id: 'game-swap-budget',
    track: 'game',
    moduleTitle: 'Game Architecture',
    order: 4,
    title: 'O(1) swap_remove & @budget(max_heap_allocs: 0)',
    summary:
      'Despawn expired entities in O(1) with swap_remove and enforce zero per-frame heap allocations using a private @budget test wrapper.',
    durationMin: 7,
    xp: 115,
    concepts: ['swap_remove', 'Index-hold loop', '@budget(max_heap_allocs: 0)', 'Zero-alloc frames'],
    sections: [
      {
        kind: 'prose',
        heading: 'Constant-time despawns with zero allocator traffic',
        body: [
          'Bullets and particles do not need strict insertion order. Using `pool.swap_remove(i)` plugs the hole with the last live entry in O(1) instead of shifting thousands of remaining slots left.',
          'Once your pools are pre-sized with `with_capacity`, annotate a private test wrapper with `@budget(max_heap_allocs: 0)` to make Blood fail the test if a frame tick ever touches the heap allocator.',
        ],
      },
      {
        kind: 'code',
        title: 'Pruning expired bullets in O(1) and proving zero allocations',
        filename: 'swap_budget.blood',
        verify: true,
        caption: 'After `swap_remove(i)`, pass `continue(i)` so the swapped-in bullet gets checked before advancing.',
        highlights: [
          { line: 22, note: '`swap_remove(i)` returns `Bullet fails { NotFound }`; `try` converts it safely here.' },
          { line: 23, note: 'Hold index `i` with `continue(i)` so the moved last element is never skipped.' },
          { line: 30, note: 'Place `@budget(max_heap_allocs: 0)` on a private test wrapper, not a hot inner leaf.' },
        ],
        code: `namespace game.swap_budget

@derive(Copy, std.SoA)
pub struct Bullet {
    x: f32
    y: f32
    vx: f32
    vy: f32
    life: f32
}

pub fn integrate(mut pool: Bullet.SoA, dt: f32) {
    let cols = pool.view_of_mut()
    for i in 0..cols.x.len() {
        cols.x[i] += cols.vx[i] * dt
        cols.y[i] += cols.vy[i] * dt
        cols.life[i] -= dt
    }
}

pub fn prune_expired(mut pool: Bullet.SoA) {
    loop (i: u64 = 0) {
        if i >= pool.len() { break }
        let dead = if pool.get_view(i) is .Some(b) { b.life <= 0.0 } else { false }
        if dead {
            let _ = try pool.swap_remove(i)
            continue(i)
        }
        continue(i + 1)
    }
}

@budget(max_heap_allocs: 0)
priv fn tick_zero_alloc(mut pool: Bullet.SoA, dt: f32) {
    integrate(mut pool, dt)
    prune_expired(mut pool)
}

test "bullet tick performs zero heap allocations" {
    let pool = Bullet.SoA.with_capacity(256)
    for i in 0..128 {
        let f = i.to_f32()
        pool.push(Bullet { x: f, y: 0.0, vx: 120.0, vy: 60.0, life: 0.5 })
    }
    tick_zero_alloc(mut pool, 1.0 / 60.0)
    assert pool.len() == 128
}`,
      },
      {
        kind: 'compare',
        title: 'Removing dead bullets in a loop',
        avoidLabel: 'Avoid: O(n) shift removal on every despawn',
        avoid: `// Shifting 2,000 bullets left on each death wastes the frame
for i in 0..bullets.len() {
    if bullets[i].life <= 0.0 {
        bullets.remove(0)
    }
}`,
        preferLabel: 'Prefer: O(1) swap_remove with index hold',
        prefer: `// Last live bullet plugs the hole; re-check index i
loop (i: u64 = 0) {
    if i >= pool.len() { break }
    let dead = if pool.get_view(i) is .Some(b) { b.life <= 0.0 } else { false }
    if dead {
        let _ = try pool.swap_remove(i)
        continue(i)
    }
    continue(i + 1)
}`,
        note: 'Passing `continue(i)` after `swap_remove(i)` ensures back-to-back expired bullets are both caught in a single pass.',
      },
      {
        kind: 'callout',
        tone: 'warning',
        title: 'Where to place @budget(max_heap_allocs: 0)',
        body: 'In Blood, `@budget` disables inlining on the annotated function and emits a runtime guard. Put `@budget(max_heap_allocs: 0)` on a private test wrapper or outer frame harness—never on a tiny hot inner-loop leaf.',
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'game-budget-q1',
        prompt: 'In `prune_expired`, why do we call `continue(i)` instead of `continue(i + 1)` right after `pool.swap_remove(i)`?',
        options: [
          'Because `swap_remove(i)` shifts element `i - 1` into slot `i`.',
          'Because `swap_remove(i)` moves the last element into slot `i`, and that element has not been checked yet.',
          'Because Blood loops automatically increment the first state variable by 1.',
          'Because `pool.len()` does not decrease until the loop breaks.',
        ],
        answerIndex: 1,
        explanation:
          'When slot `i` is removed, the former last bullet jumps into slot `i`. Incrementing `i` would skip checking whether that swapped bullet is also expired.',
      },
      {
        kind: 'fix',
        id: 'game-budget-q2',
        prompt: 'Move `@budget(max_heap_allocs: 0)` off the hot public leaf onto a private test wrapper.',
        brokenCode: `@budget(max_heap_allocs: 0)
pub fn decay_life(mut life: f32, dt: f32) {
    life -= dt
}`,
        hint: 'Keep `pub fn decay_life` unannotated so it can inline freely, and add `@budget(max_heap_allocs: 0) priv fn check_decay(...)`.',
        solutionCode: `pub fn decay_life(mut life: f32, dt: f32) {
    life -= dt
}

@budget(max_heap_allocs: 0)
priv fn check_decay(mut life: f32, dt: f32) {
    decay_life(mut life, dt)
}`,
        explanation:
          'Putting `@budget` on a private wrapper preserves inlining on `decay_life` while still enforcing zero heap allocations across the call.',
        mustInclude: ['priv fn', '@budget(max_heap_allocs: 0)'],
        mustExclude: [],
      },
    ],
    challenge: {
      title: 'Zero-alloc particle burst updater',
      goal: 'Update `Particle.SoA` with light gravity (`120.0 * dt`), `swap_remove` expired particles, and prove zero allocations with `@budget(max_heap_allocs: 0)`.',
      starterCode: `namespace game.particles

@derive(Copy, std.SoA)
pub struct Particle {
    x: f32
    y: f32
    vx: f32
    vy: f32
    life: f32
}

pub fn update_particles(mut p: Particle.SoA, dt: f32) {
    // 1. Borrow mutable slices with p.view_of_mut()
    // 2. Apply vx, vy, and gravity (120.0 * dt) to vy
    // 3. Decrease life and swap_remove expired entries
}

@budget(max_heap_allocs: 0)
priv fn check_update(mut p: Particle.SoA, dt: f32) {
    update_particles(mut p, dt)
}

test "expired particles disappear without allocating" {
    let p = Particle.SoA.with_capacity(64)
    p.push(Particle { x: 10.0, y: 10.0, vx: 0.0, vy: 0.0, life: 0.01 })
    p.push(Particle { x: 20.0, y: 20.0, vx: 10.0, vy: 0.0, life: 1.0 })
    check_update(mut p, 0.05)
    assert p.len() == 1
}`,
      solutionCode: `namespace game.particles

@derive(Copy, std.SoA)
pub struct Particle {
    x: f32
    y: f32
    vx: f32
    vy: f32
    life: f32
}

pub fn update_particles(mut p: Particle.SoA, dt: f32) {
    let cols = p.view_of_mut()
    for i in 0..cols.x.len() {
        cols.vy[i] += 120.0 * dt
        cols.x[i] += cols.vx[i] * dt
        cols.y[i] += cols.vy[i] * dt
        cols.life[i] -= dt
    }

    loop (i: u64 = 0) {
        if i >= p.len() { break }
        let expired = if p.get_view(i) is .Some(it) { it.life <= 0.0 } else { false }
        if expired {
            let _ = try p.swap_remove(i)
            continue(i)
        }
        continue(i + 1)
    }
}

@budget(max_heap_allocs: 0)
priv fn check_update(mut p: Particle.SoA, dt: f32) {
    update_particles(mut p, dt)
}

test "expired particles disappear without allocating" {
    let p = Particle.SoA.with_capacity(64)
    p.push(Particle { x: 10.0, y: 10.0, vx: 0.0, vy: 0.0, life: 0.01 })
    p.push(Particle { x: 20.0, y: 20.0, vx: 10.0, vy: 0.0, life: 1.0 })
    check_update(mut p, 0.05)
    assert p.len() == 1
}`,
      cliCommand: 'blood test game_particles.blood',
      verifyHints: [
        'Finish the `cols` loop before calling `p.swap_remove(i)` so the mutable view borrow ends cleanly.',
        'Pre-size with `Particle.SoA.with_capacity(64)` before calling `check_update`.',
      ],
    },
  },

  // =========================================================================
  // LESSON 5: Refined Arena Bounds, Circle & AABB Collisions
  // =========================================================================
  {
    id: 'game-collisions',
    track: 'game',
    moduleTitle: 'Physics, Juice & Proof',
    order: 5,
    title: 'Refined Arena Bounds, Circle & AABB Collisions',
    summary:
      'Encode arena bounds in the type system with refinement types and write branch-clean squared-distance circle and AABB overlap checks.',
    durationMin: 6,
    xp: 100,
    concepts: ['Refinement types', 'GridX.check', 'Circle collision', 'AABB collision', 'pkg/math'],
    sections: [
      {
        kind: 'prose',
        heading: 'Let types guard arena bounds and skip sqrt in hot loops',
        body: [
          'Refinement types like `pub type GridX = u32 where self <= 640` make out-of-bounds board coordinates unrepresentable. Calling `GridX.check(n) ?? GridX(0)` validates raw input without trapping.',
          'For hot collision passes over hundreds of bullet-enemy pairs, compare squared distance (`dx * dx + dy * dy <= r * r`) instead of calling `sqrt()`, and check AABB overlap with four branchless inequalities.',
        ],
      },
      {
        kind: 'code',
        title: 'Refined grid bounds, circle hits, and AABB overlap',
        filename: 'collisions.blood',
        verify: true,
        caption: 'Squared-distance circle tests and four-inequality AABB checks run with zero branches and zero allocations.',
        highlights: [
          { line: 3, note: 'Refined integer types encode arena bounds; `.check(n)` returns `Option<GridX>`.' },
          { line: 15, note: 'Compare `dx * dx + dy * dy <= r * r` to avoid a square root per pair.' },
          { line: 23, note: 'AABB overlap checks four inequalities with zero branches.' },
          { line: 27, note: 'Clamp raw `i32` input and convert explicitly via `.to_u32()`.' },
        ],
        code: `namespace game.collisions

pub type GridX = u32 where self <= 640
pub type GridY = u32 where self <= 480

@derive(Copy)
pub struct Rect {
    x: f32
    y: f32
    w: f32
    h: f32
}

/// Circle-circle overlap using squared distance (no sqrt in inner loops).
pub fn circles_hit(ax: f32, ay: f32, ar: f32, bx: f32, by: f32, br: f32) -> bool {
    let dx = ax - bx
    let dy = ay - by
    let r = ar + br
    dx * dx + dy * dy <= r * r
}

/// Axis-aligned bounding box overlap test.
pub fn rects_hit(a: Rect, b: Rect) -> bool {
    a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y
}

pub fn clamp_grid_x(raw: i32) -> GridX {
    let clamped = if raw < 0 { 0 } else if raw > 640 { 640 } else { raw }
    GridX.check(clamped.to_u32()) ?? GridX(0)
}`,
      },
      {
        kind: 'compare',
        title: 'Squared distance & explicit conversions vs `as` and `sqrt`',
        avoidLabel: 'Avoid: `as` casts and unnecessary sqrt',
        avoid: `// Blood rejects 'as' casts and wastes cycles on sqrt inside O(N*M) pairs
pub fn hit(ax: f32, ay: f32, ar: f32, bx: f32, by: f32, br: f32, n: u32) -> bool {
    let bonus = n as f32
    let dist = ((ax - bx) * (ax - bx) + (ay - by) * (ay - by)).sqrt()
    dist <= ar + br + bonus
}`,
        preferLabel: 'Prefer: `.to_f32()` and squared radius test',
        prefer: `// Zero sqrt, explicit Blood conversion method
pub fn hit(ax: f32, ay: f32, ar: f32, bx: f32, by: f32, br: f32, n: u32) -> bool {
    let bonus = n.to_f32()
    let dx = ax - bx
    let dy = ay - by
    let r = ar + br + bonus
    dx * dx + dy * dy <= r * r
}`,
        note: 'Blood converts numbers with explicit methods like `.to_f32()` and `.to_u32()` rather than `as`.',
      },
      {
        kind: 'callout',
        tone: 'tip',
        title: 'Inspect pkg/math before hand-rolling vectors',
        body: 'For vector math, matrices, and easing curves, add `pkg/math` to `package.blood` and run `blood map --sig \'math.*\'` to inspect exact signatures straight from the store.',
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'game-coll-q1',
        prompt: 'Why does `circles_hit` compare `dx * dx + dy * dy <= r * r` instead of calling `.sqrt()`?',
        options: [
          'Because Blood `f32` does not have a `.sqrt()` method.',
          'Because squaring `r` avoids an expensive square-root instruction on every bullet-enemy pair while giving the exact same boolean result.',
          'Because `.sqrt()` allocates on the heap.',
          'Because `dx * dx` is guaranteed never to overflow `f32`.',
        ],
        answerIndex: 1,
        explanation:
          'Distance comparison is monotonic for non-negative radii, so comparing squared distances produces the exact same hit result without paying for `sqrt` in inner loops.',
      },
      {
        kind: 'fix',
        id: 'game-coll-q2',
        prompt: 'Replace the invalid `as` cast with Blood 0.0.30 explicit numeric conversion.',
        brokenCode: `pub fn expanded_radius(base: f32, level: u32) -> f32 {
    base + (level as f32) * 2.5
}`,
        hint: 'Use `.to_f32()` on `level` instead of `as f32`.',
        solutionCode: `pub fn expanded_radius(base: f32, level: u32) -> f32 {
    base + level.to_f32() * 2.5
}`,
        explanation: 'Blood has no `as` cast operator. Convert integers to floats using `.to_f32()` or `.to_f64()`.',
        mustInclude: ['level.to_f32()'],
        mustExclude: ['as f32'],
      },
    ],
    challenge: {
      title: 'Safe spawn validator with refined GridX and point-in-rect',
      goal: 'Implement `point_in_rect(px, py, r)` and `safe_spawn_x(raw: u32) -> GridX` that falls back to `GridX(320)` when `raw > 640`.',
      starterCode: `namespace game.bounds_challenge

pub type GridX = u32 where self <= 640

@derive(Copy)
pub struct Rect {
    x: f32
    y: f32
    w: f32
    h: f32
}

pub fn point_in_rect(px: f32, py: f32, r: Rect) -> bool {
    // Return true when px is in [r.x, r.x + r.w] and py is in [r.y, r.y + r.h]
    false
}

pub fn safe_spawn_x(raw: u32) -> GridX {
    // Use GridX.check(raw) ?? GridX(320)
    GridX(0)
}

test "bounds check and point_in_rect work cleanly" {
    let box = Rect { x: 10.0, y: 20.0, w: 50.0, h: 30.0 }
    assert point_in_rect(25.0, 35.0, box)
    assert !point_in_rect(90.0, 35.0, box)
    assert safe_spawn_x(999) == GridX(320)
    assert safe_spawn_x(120) == GridX(120)
}`,
      solutionCode: `namespace game.bounds_challenge

pub type GridX = u32 where self <= 640

@derive(Copy)
pub struct Rect {
    x: f32
    y: f32
    w: f32
    h: f32
}

pub fn point_in_rect(px: f32, py: f32, r: Rect) -> bool {
    px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h
}

pub fn safe_spawn_x(raw: u32) -> GridX {
    GridX.check(raw) ?? GridX(320)
}

test "bounds check and point_in_rect work cleanly" {
    let box = Rect { x: 10.0, y: 20.0, w: 50.0, h: 30.0 }
    assert point_in_rect(25.0, 35.0, box)
    assert !point_in_rect(90.0, 35.0, box)
    assert safe_spawn_x(999) == GridX(320)
    assert safe_spawn_x(120) == GridX(120)
}`,
      cliCommand: 'blood test game_bounds_challenge.blood',
      verifyHints: [
        'Use `GridX.check(raw) ?? GridX(320)` so out-of-range spawns fall back safely instead of trapping.',
      ],
    },
  },

  // =========================================================================
  // LESSON 6: Deterministic Xorshift32 PRNG (@overflow(wrap))
  // =========================================================================
  {
    id: 'game-prng-replays',
    track: 'game',
    moduleTitle: 'Physics, Juice & Proof',
    order: 6,
    title: 'Deterministic Xorshift32 PRNG (@overflow(wrap))',
    summary:
      'Keep checked arithmetic everywhere by default while scoping @overflow(wrap) to a fast, seedable Xorshift32 generator for 100% reproducible replays.',
    durationMin: 7,
    xp: 110,
    concepts: ['@overflow(wrap)', 'Xorshift32', 'Deterministic replays', 'Checked arithmetic'],
    sections: [
      {
        kind: 'prose',
        heading: 'Checked arithmetic by default, wrapping only where intended',
        body: [
          'Blood checks integer `+`, `-`, `*`, and shift counts in both dev and release builds, catching runaway score or index bugs right where they happen.',
          'A Xorshift32 PRNG is the classic exception: it deliberately shifts and XORs across the 32-bit boundary. Putting `@overflow(wrap)` on just `rng_next` isolates wrapping math locally while keeping the rest of your game strictly checked.',
        ],
      },
      {
        kind: 'code',
        title: 'Seedable Xorshift32 PRNG with zero-seed guard',
        filename: 'prng.blood',
        verify: true,
        caption: 'One 32-bit seed reproduces every wave spawn, scatter angle, and star position identically across machines.',
        highlights: [
          { line: 4, note: '`@overflow(wrap)` opts into wrapping shifts and arithmetic for this helper only.' },
          { line: 6, note: 'Nudge `0` to `0x9e3779b9` because Xorshift32 maps `0` to `0` forever.' },
          { line: 15, note: 'Shift down to 24 bits and divide by `16_777_216.0` for an exact `[0.0, 1.0)` float.' },
          { line: 21, note: 'Guard `hi == 0` because `division_by_zero` traps even under `@overflow(wrap)`.' },
        ],
        code: `namespace game.prng

/// Deterministic Xorshift32 PRNG. A zero seed is nudged to avoid the fixed point.
@overflow(wrap)
pub fn rng_next(mut seed: u32) -> u32 {
    let x = if seed == 0 { 0x9e3779b9 } else { seed }
    let x1 = x ^ (x << 13)
    let x2 = x1 ^ (x1 >> 17)
    let x3 = x2 ^ (x2 << 5)
    seed = x3
    x3
}

/// Maps the next PRNG draw into [0.0, 1.0).
pub fn rng_unit(mut seed: u32) -> f32 {
    let bits = rng_next(mut seed) >> 8
    bits.to_f32() / 16_777_216.0
}

pub fn rng_range_u32(mut seed: u32, hi: u32) -> u32 {
    if hi == 0 { return 0 }
    rng_next(mut seed) % hi
}`,
      },
      {
        kind: 'callout',
        tone: 'mental-model',
        title: 'Never call OS randomness inside step()',
        body: 'Seed `s.rng` once when a match begins (from a fixed constant in tests or the platform clock in production). When a playtester hits a weird wave bug, one 32-bit seed and frame number replays the exact failure locally.',
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'game-prng-q1',
        prompt: 'Why does `rng_next` guard against `seed == 0`?',
        options: [
          'Because `0` triggers `division_by_zero` on bitwise shift.',
          'Because Xorshift32 maps `0` to `0` forever (a stuck fixed point).',
          'Because Blood forbids `0` in `u32` variables under `@overflow(wrap)`.',
          'Because `.to_f32()` traps on zero.',
        ],
        answerIndex: 1,
        explanation:
          'Xorshift only XORs shifted copies of its state. If state is `0`, every shift and XOR yields `0` forever. Nudging `0` to `0x9e3779b9` keeps the stream alive.',
      },
      {
        kind: 'fix',
        id: 'game-prng-q2',
        prompt: 'Fix the PRNG helper so it wraps intentionally and uses Blood 0.0.30 conversions.',
        brokenCode: `pub fn unit_draw(mut seed: u32) -> f32 {
    let x = seed ^ (seed << 13)
    seed = x
    (x >> 8) as f32 / 16777216.0
}`,
        hint: 'Add `@overflow(wrap)` above `pub fn` and replace `as f32` with `.to_f32()`.',
        solutionCode: `@overflow(wrap)
pub fn unit_draw(mut seed: u32) -> f32 {
    let x = seed ^ (seed << 13)
    seed = x
    (x >> 8).to_f32() / 16_777_216.0
}`,
        explanation:
          'Xorshift requires `@overflow(wrap)` for intentional wrapping bit-mixing, and Blood converts numbers via `.to_f32()` rather than `as`.',
        mustInclude: ['@overflow(wrap)', '.to_f32()'],
        mustExclude: ['as f32'],
      },
    ],
    challenge: {
      title: 'Deterministic bounded wave spawner',
      goal: 'Implement `rng_range_u32(mut seed: u32, hi: u32) -> u32` with a `hi == 0` guard and verify two identical seeds yield identical spawn rolls.',
      starterCode: `namespace game.spawner

@overflow(wrap)
pub fn rng_next(mut seed: u32) -> u32 {
    let x = if seed == 0 { 0x9e3779b9 } else { seed }
    let x1 = x ^ (x << 13)
    let x2 = x1 ^ (x1 >> 17)
    let x3 = x2 ^ (x2 << 5)
    seed = x3
    x3
}

pub fn rng_range_u32(mut seed: u32, hi: u32) -> u32 {
    // Return a deterministic value in 0..hi (return 0 when hi == 0)
    0
}

test "same seed produces identical spawn sequence" {
    let s1: u32 = 42
    let s2: u32 = 42
    assert rng_range_u32(mut s1, 640) == rng_range_u32(mut s2, 640)
    assert rng_range_u32(mut s1, 640) == rng_range_u32(mut s2, 640)
    assert rng_range_u32(mut s1, 0) == 0
}`,
      solutionCode: `namespace game.spawner

@overflow(wrap)
pub fn rng_next(mut seed: u32) -> u32 {
    let x = if seed == 0 { 0x9e3779b9 } else { seed }
    let x1 = x ^ (x << 13)
    let x2 = x1 ^ (x1 >> 17)
    let x3 = x2 ^ (x2 << 5)
    seed = x3
    x3
}

pub fn rng_range_u32(mut seed: u32, hi: u32) -> u32 {
    if hi == 0 { return 0 }
    rng_next(mut seed) % hi
}

test "same seed produces identical spawn sequence" {
    let s1: u32 = 42
    let s2: u32 = 42
    assert rng_range_u32(mut s1, 640) == rng_range_u32(mut s2, 640)
    assert rng_range_u32(mut s1, 640) == rng_range_u32(mut s2, 640)
    assert rng_range_u32(mut s1, 0) == 0
}`,
      cliCommand: 'blood test game_spawner.blood',
      verifyHints: [
        'Guard `hi == 0` before `% hi` to avoid a `division_by_zero` trap.',
        'Keep `@overflow(wrap)` scoped strictly to `rng_next`.',
      ],
    },
  },

  // =========================================================================
  // LESSON 7: CameraSpring Shake & Hitstop Freeze Frames
  // =========================================================================
  {
    id: 'game-camera-hitstop',
    track: 'game',
    moduleTitle: 'Physics, Juice & Proof',
    order: 7,
    title: 'CameraSpring Shake & Hitstop Freeze Frames',
    summary:
      'Give heavy impacts unmistakable weight using a critically damped CameraSpring and deterministic hitstop freeze ticks inside pure State.',
    durationMin: 6,
    xp: 100,
    concepts: ['CameraSpring', 'Hitstop freeze frames', 'Damped harmonic spring', 'Game juice'],
    sections: [
      {
        kind: 'prose',
        heading: 'Weighted impact beats random jitter',
        body: [
          'Great arcade feel comes from tactile feedback: a 2–4 tick hitstop freeze when a heavy shot connects, paired with a damped camera spring that kicks along the impact vector and settles cleanly.',
          'Because `CameraSpring` is a tiny `@derive(Copy)` struct inside `State`, screen shake and hitstop stay 100% deterministic, allocation-free, and easy to unit-test.',
        ],
      },
      {
        kind: 'code',
        title: 'Critically damped CameraSpring and hitstop timer',
        filename: 'camera_hitstop.blood',
        verify: true,
        caption: '`step_juice` advances the spring every frame and returns `true` while entity movement should remain frozen in hitstop.',
        highlights: [
          { line: 3, note: 'Plain `@derive(Copy)` spring state—no heap allocations or callbacks.' },
          { line: 12, note: 'Injecting velocity (`dx`, `dy`) lets explosions kick along the real impact direction.' },
          { line: 29, note: 'Returning `true` tells your main `step()` to skip entity movement while keeping camera decay alive.' },
        ],
        code: `namespace game.camera

@derive(Copy)
pub struct CameraSpring {
    offset_x: f32 = 0.0
    offset_y: f32 = 0.0
    vel_x: f32 = 0.0
    vel_y: f32 = 0.0
    hitstop_ticks: u32 = 0
}

pub fn kick_camera(mut cam: CameraSpring, dx: f32, dy: f32, freeze_ticks: u32) {
    cam.vel_x += dx
    cam.vel_y += dy
    if freeze_ticks > cam.hitstop_ticks {
        cam.hitstop_ticks = freeze_ticks
    }
}

/// Critically damped spring update. Returns true while simulation is in hitstop.
pub fn step_juice(mut cam: CameraSpring, dt: f32) -> bool {
    let stiffness: f32 = 340.0
    let damping: f32 = 22.0
    let ax = -stiffness * cam.offset_x - damping * cam.vel_x
    let ay = -stiffness * cam.offset_y - damping * cam.vel_y
    cam.vel_x += ax * dt
    cam.vel_y += ay * dt
    cam.offset_x += cam.vel_x * dt
    cam.offset_y += cam.vel_y * dt

    if cam.hitstop_ticks > 0 {
        cam.hitstop_ticks -= 1
        return true
    }
    false
}`,
      },
      {
        kind: 'compare',
        title: 'Spring impulse vs random offset jitter',
        avoidLabel: 'Avoid: raw random offsets every frame',
        avoid: `// Feels noisy, ignores hit direction, and snaps abruptly when done
pub fn jitter(mut offset_x: f32, rand_unit: f32) {
    offset_x = (rand_unit - 0.5) * 16.0
}`,
        preferLabel: 'Prefer: directional impulse into a damped spring',
        prefer: `// Kicks away from the blast and recovers with natural weight
pub fn punch(mut cam: CameraSpring, dir_x: f32, dir_y: f32) {
    kick_camera(mut cam, dir_x * 220.0, dir_y * 220.0, 3)
}`,
        note: 'A spring impulse naturally stacks multiple hits and eases back to `(0.0, 0.0)` without harsh snapping.',
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'game-cam-q1',
        prompt: 'What should your main `step()` function do when `step_juice(mut s.cam, dt)` returns `true`?',
        options: [
          'Reset `s.cam` back to zero immediately.',
          'Skip entity physics for that tick so the impact freezes for a crisp hitstop beat while the camera still shakes.',
          'Terminate the game loop and restart the wave.',
          'Double `dt` on the next frame to make up for the pause.',
        ],
        answerIndex: 1,
        explanation:
          'Hitstop pauses entity movement for 2–4 ticks right on impact while allowing camera shake and flash decay to keep updating.',
      },
      {
        kind: 'fix',
        id: 'game-cam-q2',
        prompt: 'Fix the Blood 0.0.30 syntax in this camera recoil helper.',
        brokenCode: `copy struct Recoil {
    kick: f32 = 0.0
}

pub fn decay_recoil(mut r: Recoil, dt: f32) {
    let mut next = r.kick - 18.0 * dt
    r.kick = if next > 0.0 { next } else { 0.0 }
}`,
        hint: 'Replace `copy struct` with `@derive(Copy) struct` and remove `mut` from `let mut`.',
        solutionCode: `@derive(Copy) struct Recoil {
    kick: f32 = 0.0
}

pub fn decay_recoil(mut r: Recoil, dt: f32) {
    let next = r.kick - 18.0 * dt
    r.kick = if next > 0.0 { next } else { 0.0 }
}`,
        explanation:
          'Blood 0.0.30 uses `@derive(Copy)` and plain `let` (mutable by default).',
        mustInclude: ['@derive(Copy)', 'let next'],
        mustExclude: ['copy struct', 'let mut'],
      },
    ],
    challenge: {
      title: 'Expanding shockwave pulse over Shockwave.SoA',
      goal: 'Advance `Shockwave.SoA` rings at `220.0 * dt`, compute `alpha = 1.0 - (radius / max_radius)`, and `swap_remove` finished rings.',
      starterCode: `namespace game.shockwave

@derive(Copy, std.SoA)
pub struct Shockwave {
    x: f32
    y: f32
    radius: f32
    max_radius: f32
    alpha: f32
}

pub fn step_rings(mut rings: Shockwave.SoA, dt: f32) {
    // 1. Expand radius toward max_radius at 220.0 * dt
    // 2. Set alpha = 1.0 - (radius / max_radius) clamped at 0.0
    // 3. Remove rings where radius >= max_radius with swap_remove
}

test "shockwave expands and despawns at max_radius" {
    let rings = Shockwave.SoA.with_capacity(8)
    rings.push(Shockwave { x: 100.0, y: 100.0, radius: 10.0, max_radius: 20.0, alpha: 1.0 })
    step_rings(mut rings, 0.02)
    assert rings.len() == 1
    step_rings(mut rings, 0.1)
    assert rings.len() == 0
}`,
      solutionCode: `namespace game.shockwave

@derive(Copy, std.SoA)
pub struct Shockwave {
    x: f32
    y: f32
    radius: f32
    max_radius: f32
    alpha: f32
}

pub fn step_rings(mut rings: Shockwave.SoA, dt: f32) {
    let cols = rings.view_of_mut()
    for i in 0..cols.radius.len() {
        cols.radius[i] += 220.0 * dt
        let max_r = if cols.max_radius[i] > 0.0 { cols.max_radius[i] } else { 1.0 }
        let ratio = cols.radius[i] / max_r
        cols.alpha[i] = if ratio < 1.0 { 1.0 - ratio } else { 0.0 }
    }

    loop (i: u64 = 0) {
        if i >= rings.len() { break }
        let done = if rings.get_view(i) is .Some(r) { r.radius >= r.max_radius } else { false }
        if done {
            let _ = try rings.swap_remove(i)
            continue(i)
        }
        continue(i + 1)
    }
}

test "shockwave expands and despawns at max_radius" {
    let rings = Shockwave.SoA.with_capacity(8)
    rings.push(Shockwave { x: 100.0, y: 100.0, radius: 10.0, max_radius: 20.0, alpha: 1.0 })
    step_rings(mut rings, 0.02)
    assert rings.len() == 1
    step_rings(mut rings, 0.1)
    assert rings.len() == 0
}`,
      cliCommand: 'blood test game_shockwave.blood',
      verifyHints: [
        'Guard against `max_radius <= 0.0` before dividing.',
        'Finish the `cols` loop before calling `rings.swap_remove(i)`.',
      ],
    },
  },

  // =========================================================================
  // LESSON 8: Decoupled SfxEvent Queues & pkg/{noise,motion,audio}
  // =========================================================================
  {
    id: 'game-sfx-packages',
    track: 'game',
    moduleTitle: 'Physics, Juice & Proof',
    order: 8,
    title: 'Decoupled SfxEvent Queues & pkg/{noise,motion,audio}',
    summary:
      'Decouple simulation from sound hardware using SfxEvent queues and reuse official Blood packages for procedural noise, springs, synth audio, and shaders.',
    durationMin: 6,
    xp: 100,
    concepts: ['SfxEvent queue', 'pkg/noise', 'pkg/motion', 'pkg/audio', 'pkg/shader'],
    sections: [
      {
        kind: 'prose',
        heading: 'Emit pure events and reuse official Blood packages',
        body: [
          'Never call OS audio mixers inside `step()`. Push tiny `@derive(Copy, Eq) pub enum SfxEvent` values into a pre-allocated queue and let the outer platform shell drain them into `pkg/audio` (desktop) or Web Audio (browser).',
          'Before writing procedural terrain, springs, or shaders from scratch, check the official Blood packages below and inspect their exact signatures with `blood map --sig`.',
        ],
      },
      {
        kind: 'table',
        title: 'Blood Game-Feel Package Map',
        headers: ['Package', 'Role in Your Game', 'Inspect Signatures'],
        rows: [
          ['`pkg/noise`', 'Seeded cave walls, nebula starfields, drift fields', '`blood map --sig \'noise.*\'`'],
          ['`pkg/motion`', 'Critically damped camera springs, recoil, UI easing', '`blood map --sig \'motion.*\'`'],
          ['`pkg/audio`', 'Procedural synth explosions, laser sweeps, hit pings', '`blood map --sig \'audio.*\'`'],
          ['`pkg/shader`', 'CRT scanlines, shockwave distortion, hit flashes', '`blood map --sig \'shader.*\'`'],
          ['`pkg/image` / `pkg/color`', 'Offscreen sprites, OKLCH ramps, bloom tints', '`blood map --sig \'color.*\'`'],
        ],
      },
      {
        kind: 'code',
        title: 'SfxEvent enum and frequency mapper',
        filename: 'sfx_queue.blood',
        verify: true,
        caption: 'Your pure `step()` emits `SfxEvent` values; the outer audio driver matches them to synthesize sound with zero simulation locks.',
        highlights: [
          { line: 3, note: 'A `@derive(Copy, Eq)` event enum decouples combat hits from audio hardware.' },
          { line: 12, note: 'Push into a pre-allocated `Vec<SfxEvent>` and `.clear()` after draining each frame.' },
          { line: 17, note: 'Leading-dot patterns (`.Shoot`, `.Hit`) keep `match` arms concise and exhaustive.' },
        ],
        code: `namespace game.sfx

@derive(Copy, Eq)
pub enum SfxEvent {
    Shoot { pitch_step: u32 }
    Hit { heavy: bool }
    Dash
    WaveClear
    GameOver
}

pub fn emit_sfx(mut queue: Vec<SfxEvent>, ev: SfxEvent) {
    queue.push(ev)
}

/// Maps a gameplay event to a base synth frequency in Hz for pkg/audio.
pub fn sfx_freq_hz(ev: SfxEvent) -> f32 {
    match ev {
        .Shoot { pitch_step } => 440.0 + pitch_step.to_f32() * 28.0
        .Hit { heavy } => if heavy { 110.0 } else { 195.0 }
        .Dash => 660.0
        .WaveClear => 523.25
        .GameOver => 82.41
    }
}`,
      },
      {
        kind: 'steps',
        title: 'Layering procedural atmosphere without hurting FPS',
        items: [
          {
            label: '1. Bake static noise once at wave load (`pkg/noise`)',
            detail: 'Generate seeded starfields or tile walls into a flat `Vec<u8>` on wave start rather than re-sampling fBM every frame.',
          },
          {
            label: '2. Drive recoil and UI easing with springs (`pkg/motion`)',
            detail: 'Inject velocity impulses so impacts feel physical and settle smoothly.',
          },
          {
            label: '3. Drain `SfxEvent` in the platform shell (`pkg/audio`)',
            detail: 'Keep `step()` lock-free and headless-testable by routing all audio through the event queue.',
          },
        ],
      },
      {
        kind: 'callout',
        tone: 'tip',
        title: 'No import statements in .blood files',
        body: 'Declare `pkg/noise`, `pkg/motion`, `pkg/audio`, or `pkg/shader` once in `package.blood`, then call them directly by dotted namespace path.',
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'game-sfx-q1',
        prompt: 'Why does `step()` push `SfxEvent` values into a queue instead of calling the audio device directly?',
        options: [
          'Because Blood forbids function calls inside `match` arms.',
          'To keep `step()` pure, deterministic, lock-free, and runnable on headless CI without sound hardware.',
          'Because `pkg/audio` only runs inside WebAssembly.',
          'Because enums cannot be passed to functions.',
        ],
        answerIndex: 1,
        explanation:
          'Separating event emission from playback keeps physics ticks free of audio-thread locks and lets the same core drive native `pkg/audio` or Web Audio.',
      },
      {
        kind: 'fix',
        id: 'game-sfx-q2',
        prompt: 'Fix the leading-dot enum variant syntax on `SfxEvent`.',
        brokenCode: `pub fn is_loud(ev: SfxEvent) -> bool {
    match ev {
        Hit { heavy: true } => true
        GameOver => true
        _ => false
    }
}

pub fn make_shot(step: u32) -> SfxEvent {
    Shoot { pitch_step: step }
}`,
        hint: 'Prefix enum variants with `.` (`.Shoot { ... }`, `.Hit { ... }`, `.GameOver`).',
        solutionCode: `pub fn is_loud(ev: SfxEvent) -> bool {
    match ev {
        .Hit { heavy: true } => true
        .GameOver => true
        _ => false
    }
}

pub fn make_shot(step: u32) -> SfxEvent {
    .Shoot { pitch_step: step }
}`,
        explanation:
          'Blood requires leading-dot (`.Shoot { ... }`) or qualified (`SfxEvent.Shoot { ... }`) variant constructors in expression position.',
        mustInclude: ['.Shoot {', '.Hit { heavy: true }'],
        mustExclude: ['return Shoot'],
      },
    ],
    challenge: {
      title: 'Drain an SfxEvent queue without freeing capacity',
      goal: 'Count how many `.Hit { heavy: true }` or `.GameOver` events are in `queue`, then `.clear()` the queue so its buffer stays warm for the next frame.',
      starterCode: `namespace game.sfx_drain

@derive(Copy, Eq)
pub enum SfxEvent {
    Shoot { pitch_step: u32 }
    Hit { heavy: bool }
    GameOver
}

pub fn drain_loud_count(mut queue: Vec<SfxEvent>) -> u32 {
    // Count .Hit { heavy: true } and .GameOver events, then call queue.clear()
    0
}

test "drain counts loud events and clears queue" {
    let q = Vec.with_capacity<SfxEvent>(16)
    q.push(.Shoot { pitch_step: 1 })
    q.push(.Hit { heavy: true })
    q.push(.GameOver)
    assert drain_loud_count(mut q) == 2
    assert q.len() == 0
}`,
      solutionCode: `namespace game.sfx_drain

@derive(Copy, Eq)
pub enum SfxEvent {
    Shoot { pitch_step: u32 }
    Hit { heavy: bool }
    GameOver
}

pub fn drain_loud_count(mut queue: Vec<SfxEvent>) -> u32 {
    let count: u32 = 0
    for i in 0..queue.len() {
        let loud = match queue[i] {
            .Hit { heavy: true } => true
            .GameOver => true
            _ => false
        }
        if loud { count += 1 }
    }
    queue.clear()
    count
}

test "drain counts loud events and clears queue" {
    let q = Vec.with_capacity<SfxEvent>(16)
    q.push(.Shoot { pitch_step: 1 })
    q.push(.Hit { heavy: true })
    q.push(.GameOver)
    assert drain_loud_count(mut q) == 2
    assert q.len() == 0
}`,
      cliCommand: 'blood test game_sfx_drain.blood',
      verifyHints: [
        'Call `queue.clear()` at the end so the vector length resets to `0` while preserving capacity.',
      ],
    },
  },

  // =========================================================================
  // LESSON 9: Property-Testing Physics Invariants (No NaN)
  // =========================================================================
  {
    id: 'game-property-physics',
    track: 'game',
    moduleTitle: 'Physics, Juice & Proof',
    order: 9,
    title: 'Property-Testing Physics Invariants (No NaN)',
    summary:
      'Use pkg/verify tape-based property testing with automatic shrinking to prove velocity clamping never produces NaN or exceeds max speed.',
    durationMin: 6,
    xp: 110,
    concepts: ['pkg/verify', 'verify.property', 'std.Tape', 'Shrinking & replay tokens'],
    sections: [
      {
        kind: 'prose',
        heading: 'Fuzz your physics before players find the NaN',
        body: [
          'A single zero-length steering vector dividing by `0.0` turns player coordinates into `NaN`, vanishing the sprite mid-wave. Hand-written unit tests rarely hit every corner case.',
          'With `pkg/verify`, `verify.property` draws hundreds of deterministic values from a `std.Tape`. If any trial violates your invariant, Blood shrinks it to the smallest counterexample and prints a replay token.',
        ],
      },
      {
        kind: 'code',
        title: 'Property test: velocity never becomes NaN or exceeds max_speed',
        filename: 'physics_props_tests.blood',
        verify: true,
        caption: 'Brace closures `{ mut t => ... }` draw arbitrary values from a `std.Tape`. Self-equality (`cvx == cvx`) is false iff `cvx` is `NaN`.',
        highlights: [
          { line: 5, note: 'Guarding `mag_sq <= 0.0001` prevents dividing by zero on stationary inputs.' },
          { line: 13, note: '`verify.property(verify.TrialOptions { seed, trials })` runs deterministic tape trials with shrinking.' },
          { line: 17, note: '`cvx == cvx` is the fastest IEEE-754 check that a float is not `NaN`.' },
        ],
        code: `namespace game.verify_tests

pub fn clamp_vel(vx: f32, vy: f32, max_speed: f32) -> (f32, f32) {
    let mag_sq = vx * vx + vy * vy
    if mag_sq <= max_speed * max_speed || mag_sq <= 0.0001 {
        return (vx, vy)
    }
    let scale = max_speed / mag_sq.sqrt()
    (vx * scale, vy * scale)
}

test "clamp_vel never emits NaN or exceeds max_speed" {
    verify.property(verify.TrialOptions { seed: 494, trials: 250 }) { mut t =>
        let ix = t.uint_span(0, 4000).to_i64() - 2000
        let iy = t.uint_span(0, 4000).to_i64() - 2000
        let (cvx, cvy) = clamp_vel(ix.to_f32(), iy.to_f32(), 300.0)
        let finite_x = cvx == cvx
        let finite_y = cvy == cvy
        let speed_ok = cvx * cvx + cvy * cvy <= 300.0 * 300.0 + 1.0
        finite_x && finite_y && speed_ok
    }
}`,
      },
      {
        kind: 'table',
        title: 'Property Fuzzing & Replay CLI Flags',
        headers: ['Command / Flag', 'Purpose'],
        rows: [
          ['`blood test --fuzz 10s`', 'Run timed VM search across many seeds for failing inputs'],
          ['`blood test --seed 494`', 'Re-run property tests with one specific seed'],
          ['`blood test --replay bt1_...`', 'Replay one exact shrunk counterexample from CI'],
          ['`blood test --trace TEST`', 'Inspect verdict, frames, and last 256 events in the VM'],
        ],
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'game-prop-q1',
        prompt: 'Why does the property test check `let finite_x = cvx == cvx`?',
        options: [
          'Because `f32` values in Blood cannot be compared to `0.0`.',
          'Because under IEEE-754 floating-point rules, `NaN == NaN` is always `false`, catching any `NaN` result.',
          'Because `verify.property` requires every variable to be compared to itself.',
          'To force the compiler to disable SIMD optimizations.',
        ],
        answerIndex: 1,
        explanation:
          'Any `NaN` value compares unequal to itself (`NaN == NaN` is `false`), making `x == x` a concise guard against division-by-zero corruption.',
      },
      {
        kind: 'fix',
        id: 'game-prop-q2',
        prompt: 'Fix the legacy pipe closure and bare variant in this `verify.property` test.',
        brokenCode: `test "score stays positive" {
    verify.property(verify.TrialOptions { seed: 7, trials: 100 }) |mut t| {
        let bonus = t.uint_span(1, 50)
        let res: Option<u64> = Some(bonus)
        res is .Some(v) && v > 0
    }
}`,
        hint: 'Use a brace closure `{ mut t => ... }` and prefix `Some` with `.` (`.Some(bonus)`).',
        solutionCode: `test "score stays positive" {
    verify.property(verify.TrialOptions { seed: 7, trials: 100 }) { mut t =>
        let bonus = t.uint_span(1, 50)
        let res: Option<u64> = .Some(bonus)
        res is .Some(v) && v > 0
    }
}`,
        explanation:
          'Blood 0.0.30 uses brace closures `{ mut t => ... }` and requires leading-dot `.Some(bonus)` in expression position.',
        mustInclude: ['{ mut t =>', '.Some(bonus)'],
        mustExclude: ['|mut t|'],
      },
    ],
    challenge: {
      title: 'Property-test a safe 2D direction normalizer',
      goal: 'Implement `normalize_dir(dx, dy)` returning `(0.0, 0.0)` when `dx*dx + dy*dy <= 0.0001`, and verify with `verify.property` that output is never `NaN` and squared length is `<= 1.01`.',
      packageBlood: `Package {
    name: "game_property_physics"
    test_deps: [
        Dep { name: "verify", source: .Blood }
    ]
}
`,
      starterCode: `namespace game.norm_prop

pub fn normalize_dir(dx: f32, dy: f32) -> (f32, f32) {
    // Return (0.0, 0.0) for near-zero vectors; otherwise divide by length
    (0.0, 0.0)
}

test "normalize_dir is never NaN and has unit-or-zero length" {
    verify.property(verify.TrialOptions { seed: 99, trials: 200 }) { mut t =>
        let ix = t.uint_span(0, 200).to_i64() - 100
        let iy = t.uint_span(0, 200).to_i64() - 100
        let (nx, ny) = normalize_dir(ix.to_f32(), iy.to_f32())
        let len_sq = nx * nx + ny * ny
        nx == nx && ny == ny && len_sq <= 1.01
    }
}`,
      solutionCode: `namespace game.norm_prop

pub fn normalize_dir(dx: f32, dy: f32) -> (f32, f32) {
    let mag_sq = dx * dx + dy * dy
    if mag_sq <= 0.0001 {
        return (0.0, 0.0)
    }
    let inv = 1.0 / mag_sq.sqrt()
    (dx * inv, dy * inv)
}

test "normalize_dir is never NaN and has unit-or-zero length" {
    verify.property(verify.TrialOptions { seed: 99, trials: 200 }) { mut t =>
        let ix = t.uint_span(0, 200).to_i64() - 100
        let iy = t.uint_span(0, 200).to_i64() - 100
        let (nx, ny) = normalize_dir(ix.to_f32(), iy.to_f32())
        let len_sq = nx * nx + ny * ny
        nx == nx && ny == ny && len_sq <= 1.01
    }
}`,
      cliCommand: 'blood test game_norm_prop.blood',
      verifyHints: [
        'Check `mag_sq <= 0.0001` before calling `mag_sq.sqrt()` so `(0.0, 0.0)` never divides by zero.',
      ],
    },
  },

  // =========================================================================
  // LESSON 10: Proving Zero Soft-Locks with verify.Model<S, A>
  // =========================================================================
  {
    id: 'game-verify-softlocks',
    track: 'game',
    moduleTitle: 'Physics, Juice & Proof',
    order: 10,
    title: 'Proving Zero Soft-Locks with verify.Model<S, A>',
    summary:
      'Exhaustively explore discrete wave and combat state machines using verify.spec and impl verify.Model<S, A> to rule out soft-locks.',
    durationMin: 8,
    xp: 130,
    concepts: ['verify.Model<S, A>', 'verify.spec', 'Proof.Proved', 'verify.breaks'],
    sections: [
      {
        kind: 'prose',
        heading: 'Prove no action sequence can trap the player',
        body: [
          'Every game dev dreads the rare soft-lock: the player clears the last enemy on a weird edge frame, the wave never advances, and the arena sits empty forever.',
          'By implementing `verify.Model<S, A>` over your discrete rules and calling `verify.spec(...).explore()`, Blood exhaustively walks every reachable state to prove safety invariants hold everywhere.',
        ],
      },
      {
        kind: 'code',
        title: 'Model-checking wave transitions with impl verify.Model<S, A>',
        filename: 'wave_model_tests.blood',
        verify: true,
        caption: '`verify.Model<GameState, Action>` proves every reachable state keeps player X in bounds, score monotonic, and waves unable to stall.',
        highlights: [
          { line: 23, note: 'Qualify the trait as `verify.Model<GameState, Action>` in Blood 0.0.30.' },
          { line: 26, note: '`actions` pushes every legal move from the current state into `mut out`.' },
          { line: 34, note: 'Returning `.None` from `step` disables an illegal transition.' },
          { line: 64, note: '`check` pushes a `verify.FailureId` into `broken` whenever an invariant fails.' },
          { line: 74, note: 'Call `verify.spec<GameModel, GameState, Action>(GameModel {}).explore(verify.ExploreOptions {})`.' },
        ],
        code: `namespace game.wave_model

@derive(Copy, Eq, Ord, Hash, Show)
pub struct GameState {
    wave: u32 = 1
    enemies_left: u32 = 3
    score: u32 = 0
    prev_score: u32 = 0
    player_x: u32 = 320
    hp: u32 = 3
}

@derive(Copy, Eq, Ord, Hash, Show)
pub enum Action {
    MoveLeft
    MoveRight
    KillEnemy
    TakeHit
}

pub struct GameModel {}

impl verify.Model<GameState, Action> for GameModel {
    fn init(_m: GameModel, mut out: Vec<GameState>) {
        out.push(GameState {})
    }

    fn actions(_m: GameModel, s: GameState, mut out: Vec<Action>) {
        if s.hp == 0 { return }
        out.push(.MoveLeft)
        out.push(.MoveRight)
        out.push(.KillEnemy)
        out.push(.TakeHit)
    }

    fn step(_m: GameModel, s: GameState, a: Action) -> Option<GameState> {
        let next = GameState { prev_score: s.score, ..s }
        match a {
            .MoveLeft => {
                next.player_x = if s.player_x >= 40 { s.player_x - 40 } else { 0 }
                .Some(next)
            }
            .MoveRight => {
                next.player_x = if s.player_x + 40 <= 640 { s.player_x + 40 } else { 640 }
                .Some(next)
            }
            .KillEnemy => {
                if s.enemies_left == 0 { return .None }
                next.score += 100
                if s.enemies_left == 1 {
                    if s.wave >= 3 { return .Some(GameState { enemies_left: 0, ..next }) }
                    next.wave += 1
                    next.enemies_left = next.wave * 2 + 1
                } else {
                    next.enemies_left -= 1
                }
                .Some(next)
            }
            .TakeHit => {
                next.hp = if s.hp > 0 { s.hp - 1 } else { 0 }
                .Some(next)
            }
        }
    }

    fn check(_m: GameModel, s: GameState, mut broken: Vec<verify.FailureId>) {
        let in_bounds = s.player_x <= 640
        let score_monotonic = s.score >= s.prev_score
        let wave_valid = s.wave >= 1 && s.wave <= 3
        let not_stuck = s.hp == 0 || s.enemies_left > 0 || s.wave == 3
        if !(in_bounds && score_monotonic && wave_valid && not_stuck) {
            broken.push(verify.FailureId.invariant("wave_safety", .Custom("invariant broken")))
        }
    }
}

test "wave state machine cannot soft-lock or leave arena" {
    let sp = verify.spec<GameModel, GameState, Action>(GameModel {})
    let _space = sp.explore(verify.ExploreOptions {})
}`,
      },
      {
        kind: 'table',
        title: 'Proof Verdicts from sp.explore()',
        headers: ['Verdict', 'Meaning'],
        rows: [
          ['`Proof.Proved`', 'Exhaustively checked every reachable state in the spec'],
          ['`Proof.Bounded`', 'Hit exploration budget with no counterexample found'],
          ['`Proof.Violated`', 'Found a minimal action trace breaking `check`'],
        ],
      },
      {
        kind: 'callout',
        tone: 'warning',
        title: 'Verify your spec catches real bugs with verify.breaks',
        body: 'Use `verify.breaks(mutant, proof, ...).assert_caught()` to prove that a deliberately broken rule—like forgetting to spawn enemies on wave clear—really turns your spec `.Violated`.',
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'game-model-q1',
        prompt: 'What invariant does `let not_stuck = s.hp == 0 || s.enemies_left > 0 || s.wave == 3` enforce?',
        options: [
          'That the player always starts with 3 HP.',
          'That while alive and not on the final wave, at least one enemy remains so the game cannot stall in an empty arena.',
          'That enemies can never spawn on wave 3.',
          'That `score` can only increase in steps of 100.',
        ],
        answerIndex: 1,
        explanation:
          'A soft-lock occurs when the player is alive on an intermediate wave with zero enemies left and no trigger to advance. Checking `not_stuck` rules out that dead end.',
      },
      {
        kind: 'fix',
        id: 'game-model-q2',
        prompt: 'Fix the trait path and bare `None` variant in this model implementation.',
        brokenCode: `impl Model<PState, PAction> for PModel {
    fn step(m: PModel, s: PState, a: PAction) -> Option<PState> {
        if s.stamina < 30 { return None }
        .Some(s)
    }
}`,
        hint: 'Qualify the trait as `verify.Model<PState, PAction>` and write `.None` instead of `None`.',
        solutionCode: `impl verify.Model<PState, PAction> for PModel {
    fn step(m: PModel, s: PState, a: PAction) -> Option<PState> {
        if s.stamina < 30 { return .None }
        .Some(s)
    }
}`,
        explanation:
          'In Blood 0.0.30, the model trait is qualified as `verify.Model<S, A>`, and `Option` variants require a leading dot (`.None`, `.Some(...)`).',
        mustInclude: ['impl verify.Model<PState, PAction>', 'return .None'],
        mustExclude: ['impl Model<', 'return None'],
      },
    ],
    challenge: {
      title: 'Prove dash stamina never underflows or exceeds 100',
      goal: 'Implement `.Dash` (costs 30 stamina, returns `.None` if `< 30`) and `.Tick` (+10 stamina capped at 100) in `impl verify.Model<PState, PAction> for PModel`, then verify with `sp.explore(verify.ExploreOptions {})`.',
      packageBlood: `Package {
    name: "game_verify_softlocks"
    deps: [
        Dep { name: "verify", source: .Blood }
    ]
}
`,
      starterCode: `namespace game.stamina_model

@derive(Copy, Eq, Ord, Hash, Show)
pub struct PState {
    stamina: u32 = 100
}

@derive(Copy, Eq, Ord, Hash, Show)
pub enum PAction {
    Dash
    Tick
}

pub struct PModel {}

impl verify.Model<PState, PAction> for PModel {
    fn init(_m: PModel, mut out: Vec<PState>) { out.push(PState {}) }
    fn actions(_m: PModel, _s: PState, mut out: Vec<PAction>) {
        out.push(.Dash)
        out.push(.Tick)
    }

    fn step(_m: PModel, s: PState, a: PAction) -> Option<PState> {
        // Implement .Dash (cost 30, return .None if < 30) and .Tick (+10 capped at 100)
        let _ = a
        .Some(s)
    }

    fn check(_m: PModel, s: PState, mut broken: Vec<verify.FailureId>) {
        if s.stamina > 100 {
            broken.push(verify.FailureId.invariant("stamina_max", .Custom("exceeds 100")))
        }
    }
}

test "stamina stays bounded in 0..=100" {
    let sp = verify.spec<PModel, PState, PAction>(PModel {})
    let _space = sp.explore(verify.ExploreOptions {})
}`,
      solutionCode: `namespace game.stamina_model

@derive(Copy, Eq, Ord, Hash, Show)
pub struct PState {
    stamina: u32 = 100
}

@derive(Copy, Eq, Ord, Hash, Show)
pub enum PAction {
    Dash
    Tick
}

pub struct PModel {}

impl verify.Model<PState, PAction> for PModel {
    fn init(_m: PModel, mut out: Vec<PState>) { out.push(PState {}) }
    fn actions(_m: PModel, _s: PState, mut out: Vec<PAction>) {
        out.push(.Dash)
        out.push(.Tick)
    }

    fn step(_m: PModel, s: PState, a: PAction) -> Option<PState> {
        match a {
            .Dash => {
                if s.stamina < 30 { return .None }
                .Some(PState { stamina: s.stamina - 30 })
            }
            .Tick => {
                let next = if s.stamina + 10 > 100 { 100 } else { s.stamina + 10 }
                .Some(PState { stamina: next })
            }
        }
    }

    fn check(_m: PModel, s: PState, mut broken: Vec<verify.FailureId>) {
        if s.stamina > 100 {
            broken.push(verify.FailureId.invariant("stamina_max", .Custom("exceeds 100")))
        }
    }
}

test "stamina stays bounded in 0..=100" {
    let sp = verify.spec<PModel, PState, PAction>(PModel {})
    let _space = sp.explore(verify.ExploreOptions {})
}`,
      cliCommand: 'blood test game_stamina_model.blood',
      verifyHints: [
        'Returning `.None` tells `verify.spec` that `.Dash` is disabled when `stamina < 30`.',
        'Checking `< 30` before subtracting also avoids an unsigned `integer_overflow` trap.',
      ],
    },
  },

  // =========================================================================
  // LESSON 11: Sub-Second Native Hot-Reload (--export-rt & --emit dylib)
  // =========================================================================
  {
    id: 'game-hotreload',
    track: 'game',
    moduleTitle: 'Shipping & Playable Capstone',
    order: 11,
    title: 'Sub-Second Native Hot-Reload (--export-rt & --emit dylib)',
    summary:
      'Tune gameplay feel live without losing your wave by building a host with --export-rt and hot-reloading your tick library with --emit dylib.',
    durationMin: 6,
    xp: 105,
    concepts: ['Hot-reload dylib', '--export-rt', '--emit dylib', '--state-type', '--emit-header'],
    sections: [
      {
        kind: 'prose',
        heading: 'Tune game feel in under a second without restarting',
        body: [
          'Rebuilding an entire engine and replaying three waves just to tweak dash speed kills iteration speed. Blood supports native hot-reload out of the box.',
          'Build your host executable once with `--export-rt` so it exports runtime symbols, then rebuild only your simulation tick as a dynamic library (`--dev --emit dylib --state-type app.State`). Your window stays open and your live `State` survives the swap.',
        ],
      },
      {
        kind: 'table',
        title: 'Native Hot-Reload & C-ABI Commands',
        headers: ['Goal', 'Blood Command', 'Key Notes'],
        rows: [
          [
            'Hot-reload host binary',
            '`blood build app.host --export-rt -o host`',
            'Exports runtime symbols so reloaded dylibs share one allocator/runtime',
          ],
          [
            'Reloadable game tick',
            '`blood build app.tick --dev --emit dylib --state-type app.State -o tick.dylib`',
            'Preserves live `app.State` across edits when struct layout matches',
          ],
          [
            'C ABI header generation',
            '`blood build PKG --emit cdylib --emit-header out.h -o libgame.so`',
            'Roots every `@export` and emits `blood_thread_enter` / trap accessors',
          ],
        ],
      },
      {
        kind: 'code',
        title: 'Keeping State layout stable across live dylib reloads',
        filename: 'hot_tick.blood',
        verify: true,
        caption: 'Edit tuning constants inside `tick` freely while keeping `State` field order unchanged so live memory reloads seamlessly.',
        highlights: [
          { line: 4, note: 'Keep `State` field layout stable while tuning gameplay constants.' },
          { line: 12, note: 'Tweak `accel` and `drag`, rebuild `tick.dylib`, and feel the change immediately.' },
        ],
        code: `namespace app.tick

@derive(Copy)
pub struct State {
    px: f32 = 320.0
    py: f32 = 210.0
    pvx: f32 = 0.0
    pvy: f32 = 0.0
    wave: u32 = 1
}

pub fn tick(mut s: State, move_x: f32, move_y: f32, dt: f32) {
    let accel: f32 = 1650.0
    let drag: f32 = 0.85
    s.pvx = (s.pvx + move_x * accel * dt) * drag
    s.pvy = (s.pvy + move_y * accel * dt) * drag
    s.px += s.pvx * dt
    s.py += s.pvy * dt
}`,
      },
      {
        kind: 'steps',
        title: 'Three-step live-tuning loop',
        items: [
          {
            label: '1. Build the host shell once',
            detail: 'Run `blood build app.host --export-rt -o host` and launch `./host`.',
          },
          {
            label: '2. Edit physics or wave constants in tick.blood',
            detail: 'Keep `app.State` fields in the same order so the live state stays valid.',
          },
          {
            label: '3. Rebuild tick.dylib in dev mode',
            detail: 'Run `blood build app.tick --dev --emit dylib --state-type app.State -o tick.dylib`; the host swaps in the new code immediately.',
          },
        ],
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'game-hot-q1',
        prompt: 'Why must the native host executable be compiled with `--export-rt` for hot-reload?',
        options: [
          'Because `--export-rt` compiles the host to WebAssembly.',
          'So the host exports Blood runtime symbols and the reloaded `tick.dylib` shares the same allocator and runtime state.',
          'Because `--export-rt` disables all type checking.',
          'So `State` is automatically saved to JSON on disk.',
        ],
        answerIndex: 1,
        explanation:
          'Exporting the runtime from the host ensures reloaded dylibs share a single Blood runtime and allocator instead of duplicating runtime state.',
      },
      {
        kind: 'fix',
        id: 'game-hot-q2',
        prompt: 'Fix the effect/failure row placement in this reload helper signature.',
        brokenCode: `pub fn find_symbol(name: str) fails { std.NotFound } -> u64 {
    if name.len() == 0 { fail .NotFound }
    name.len()
}`,
        hint: 'In Blood, `needs { ... }` and `fails { ... }` always go AFTER `-> ReturnType`.',
        solutionCode: `pub fn find_symbol(name: str) -> u64 fails { std.NotFound } {
    if name.len() == 0 { fail .NotFound }
    name.len()
}`,
        explanation:
          'Blood places `needs` and `fails` clauses after the return type: `fn f(...) -> T needs { ... } fails { ... }`.',
        mustInclude: ['-> u64 fails { std.NotFound }'],
        mustExclude: ['fails { std.NotFound } ->'],
      },
    ],
    challenge: {
      title: 'Extract a hot-swappable Tuning config struct',
      goal: 'Create `@derive(Copy) pub struct Tuning { accel: f32 = 1600.0, drag: f32 = 0.86 }` and write `step_tuned(mut s: State, t: Tuning, move_x: f32, dt: f32)` so live state stays separate from tunable feel parameters.',
      starterCode: `namespace app.tuning

@derive(Copy)
pub struct State {
    px: f32 = 320.0
    pvx: f32 = 0.0
}

@derive(Copy)
pub struct Tuning {
    accel: f32 = 1600.0
    drag: f32 = 0.86
}

pub fn step_tuned(mut s: State, t: Tuning, move_x: f32, dt: f32) {
    // Update s.pvx using t.accel and t.drag, then advance s.px
}

test "tuning changes velocity without resetting position" {
    let s = State { px: 100.0, pvx: 0.0 }
    let fast = Tuning { accel: 2400.0, drag: 0.90 }
    step_tuned(mut s, fast, 1.0, 1.0 / 60.0)
    assert s.px > 100.0
    assert s.pvx > 30.0
}`,
      solutionCode: `namespace app.tuning

@derive(Copy)
pub struct State {
    px: f32 = 320.0
    pvx: f32 = 0.0
}

@derive(Copy)
pub struct Tuning {
    accel: f32 = 1600.0
    drag: f32 = 0.86
}

pub fn step_tuned(mut s: State, t: Tuning, move_x: f32, dt: f32) {
    s.pvx = (s.pvx + move_x * t.accel * dt) * t.drag
    s.px += s.pvx * dt
}

test "tuning changes velocity without resetting position" {
    let s = State { px: 100.0, pvx: 0.0 }
    let fast = Tuning { accel: 2400.0, drag: 0.90 }
    step_tuned(mut s, fast, 1.0, 1.0 / 60.0)
    assert s.px > 100.0
    assert s.pvx > 30.0
}`,
      cliCommand: 'blood test app_tuning.blood',
      verifyHints: [
        'Keep `Tuning` `@derive(Copy)` so it passes in registers with zero allocation.',
      ],
    },
  },

  // =========================================================================
  // LESSON 12: Browser Canvas @export Bridge & Linear Memory
  // =========================================================================
  {
    id: 'game-wasm-bridge',
    track: 'game',
    moduleTitle: 'Shipping & Playable Capstone',
    order: 12,
    title: 'Browser Canvas @export Bridge & Linear Memory',
    summary:
      'Compile your pure Blood core to wasm32-unknown-unknown --emit cdylib and blit RGBA pixels straight from linear memory to an HTML5 Canvas.',
    durationMin: 7,
    xp: 120,
    concepts: ['wasm32-unknown-unknown', '@export', 'Linear memory', 'HTML5 Canvas', 'SIMD128'],
    sections: [
      {
        kind: 'prose',
        heading: 'Ship the exact same core to any browser',
        body: [
          'Compile your simulation with `blood build game.wasm --target wasm32-unknown-unknown --emit cdylib -o game.wasm`. Blood enables SIMD128 and `--export-memory` automatically.',
          'Exported `@export` functions must be non-generic, have no `fails` row, and return scalars or pointers—never slices directly. Write RGBA pixels straight into a caller-owned `mut [u8]` slice for crisp 60 FPS Canvas rendering.',
        ],
      },
      {
        kind: 'code',
        title: 'Minimal @export bridge for HTML5 Canvas',
        filename: 'wasm_bridge.blood',
        verify: true,
        caption: '`mut [u8]` lowers to `(ptr, len)` in WebAssembly so JavaScript can pass a linear-memory pixel buffer directly.',
        highlights: [
          { line: 10, note: 'Exported functions use C-ABI rules: non-generic, no `fails`, flat scalars or slices.' },
          { line: 24, note: '`mut [u8]` lowers to `(ptr, len)` in WASM for zero-copy RGBA blitting.' },
          { line: 26, note: 'Always bounds-check `rgba.len()` before writing across the FFI boundary.' },
        ],
        code: `namespace game.wasm

@repr(C)
@derive(Copy, abi.C)
pub struct FrameInput {
    move_x: f32
    move_y: f32
    buttons: u32
}

@export("game_init")
pub fn game_init(seed: u32) -> u32 {
    if seed == 0 { 0x9e3779b9 } else { seed }
}

@export("game_step")
pub fn game_step(state_seed: u32, dt: f32, move_x: f32, move_y: f32, buttons: u32) -> u32 {
    let fired = (buttons & 1) != 0
    let moving = move_x != 0.0 || move_y != 0.0
    if fired && dt > 0.0 { state_seed ^ 0x101 } else if moving { state_seed ^ 0x001 } else { state_seed }
}

@export("game_render_buf")
pub fn game_render_buf(mut rgba: [u8], width: u32, height: u32, tick: u32) -> u32 {
    let total = (width * height * 4).to_u64()
    if rgba.len() < total { return 0 }

    let pulse = (tick % 256).to_u8()
    for i in 0..(width * height).to_u64() {
        let base = i * 4
        rgba[base] = 18 + (pulse / 8)
        rgba[base + 1] = 12
        rgba[base + 2] = 20
        rgba[base + 3] = 255
    }
    width * height
}`,
      },
      {
        kind: 'code',
        title: 'JavaScript host loop reading Blood WASM linear memory',
        filename: 'canvas_host.js',
        caption: 'Rebuild `Uint8ClampedArray` views each frame so `memory.grow` never detaches your buffer, and coerce `u32` returns with `>>> 0`.',
        code: `// Built with: blood build game.wasm --target wasm32-unknown-unknown --emit cdylib -o game.wasm
const { instance } = await WebAssembly.instantiateStreaming(fetch('game.wasm'), {})
const e = instance.exports
if (e.__wasm_call_ctors) e.__wasm_call_ctors()

const W = 320, H = 240
const byteLen = W * H * 4
const bufPtr = e.blood_alloc(byteLen, 16) >>> 0
let seed = e.game_init(0xdeadbeef) >>> 0
let tick = 0

function renderFrame(ctx) {
  seed = e.game_step(seed, 1 / 60, inputX, inputY, buttons) >>> 0
  e.game_render_buf(bufPtr, byteLen, W, H, tick++)
  const pixels = new Uint8ClampedArray(e.memory.buffer, bufPtr, byteLen)
  ctx.putImageData(new ImageData(pixels, W, H), 0, 0)
  requestAnimationFrame(() => renderFrame(ctx))
}`,
      },
      {
        kind: 'callout',
        tone: 'warning',
        title: 'Three WASM gotchas to remember',
        body: 'Target `wasm32-unknown-unknown` (not `wasm32-wasip1`). Coerce `u32` pointers and packed colors with `>>> 0` in JS (and `BigInt` for `u64`). Declare `ffi: Ffi { symbols: [...] }` in `package.blood` when exporting `@export` functions.',
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'game-wasm-q1',
        prompt: 'Why does the JS host construct `new Uint8ClampedArray(e.memory.buffer, bufPtr, byteLen)` inside `renderFrame`?',
        options: [
          'Because `ImageData` deletes the WebAssembly memory buffer after drawing.',
          'Because `memory.grow` detaches old `ArrayBuffer` views, so reusing a cached typed array can throw or read stale memory.',
          'Because Blood frees `bufPtr` automatically on every `game_render_buf` call.',
          'Because `requestAnimationFrame` requires a fresh allocation per frame.',
        ],
        answerIndex: 1,
        explanation:
          'Whenever WASM linear memory grows, the underlying `ArrayBuffer` is replaced and all existing typed-array views become detached. Rebuilding the view guarantees safe blitting.',
      },
      {
        kind: 'fix',
        id: 'game-wasm-q2',
        prompt: 'Fix the invalid `@export` signature so it follows Blood C-ABI / WASM export rules.',
        brokenCode: `@export("game_stats")
pub fn game_stats(buf: [u8]) -> [u8] fails { std.NotFound } {
    buf
}`,
        hint: 'Exported functions cannot have a `fails` row and cannot return a slice directly. Return `u32` (e.g. `buf.len().to_u32()`).',
        solutionCode: `@export("game_stats")
pub fn game_stats(buf: [u8]) -> u32 {
    buf.len().to_u32()
}`,
        explanation:
          '`@export` functions must be non-generic, have no `fails` row, and return scalars or pointers rather than slices.',
        mustInclude: ['@export("game_stats")', '-> u32'],
        mustExclude: ['fails {'],
      },
    ],
    challenge: {
      title: 'Export a bounds-guarded RGBA pixel plotter',
      goal: 'Write `@export("plot_dot")` taking `mut rgba: [u8]`, `width`, `height`, `px`, `py`, and `color` (`0xRRGGBBAA`). Clip out-of-bounds pixels safely and return `1` if drawn or `0` if clipped.',
      starterCode: `namespace game.wasm_dot

@export("plot_dot")
pub fn plot_dot(mut rgba: [u8], width: u32, height: u32, px: u32, py: u32, color: u32) -> u32 {
    // 1. Return 0 if px >= width or py >= height
    // 2. Compute byte offset = ((py * width + px) * 4).to_u64()
    // 3. Return 0 if offset + 4 > rgba.len()
    // 4. Write R, G, B, A bytes from color and return 1
    0
}

test "plot_dot clips out-of-bounds coordinates" {
    let buf: Vec<u8> = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
    let drawn = plot_dot(mut buf, 2, 2, 1, 0, 0xdc1f3aff)
    assert drawn == 1
    assert buf[4] == 0xdc
    assert buf[7] == 0xff
    assert plot_dot(mut buf, 2, 2, 5, 0, 0xffffffff) == 0
}`,
      solutionCode: `namespace game.wasm_dot

@export("plot_dot")
pub fn plot_dot(mut rgba: [u8], width: u32, height: u32, px: u32, py: u32, color: u32) -> u32 {
    if px >= width || py >= height { return 0 }
    let offset = ((py * width + px) * 4).to_u64()
    if offset + 4 > rgba.len() { return 0 }

    rgba[offset] = ((color >> 24) & 0xff).to_u8()
    rgba[offset + 1] = ((color >> 16) & 0xff).to_u8()
    rgba[offset + 2] = ((color >> 8) & 0xff).to_u8()
    rgba[offset + 3] = (color & 0xff).to_u8()
    1
}

test "plot_dot clips out-of-bounds coordinates" {
    let buf: Vec<u8> = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
    let drawn = plot_dot(mut buf, 2, 2, 1, 0, 0xdc1f3aff)
    assert drawn == 1
    assert buf[4] == 0xdc
    assert buf[7] == 0xff
    assert plot_dot(mut buf, 2, 2, 5, 0, 0xffffffff) == 0
}`,
      cliCommand: 'blood test game_wasm_dot.blood',
      verifyHints: [
        'Check `offset + 4 > rgba.len()` to prevent `bounds_check` traps across the WASM boundary.',
        'Extract each byte with `((color >> shift) & 0xff).to_u8()`.',
      ],
    },
  },

  // =========================================================================
  // LESSON 13: Crimson Drift Part 1: SoA Pools, Msg/on & Wave Loop
  // =========================================================================
  {
    id: 'game-crimson-core',
    track: 'game',
    moduleTitle: 'Shipping & Playable Capstone',
    order: 13,
    title: 'Crimson Drift Part 1: SoA Pools, Msg/on & Wave Loop',
    summary:
      'Assemble the complete Blood 0.0.30 core for Crimson Drift: pre-sized SoA pools, deterministic Xorshift32 wave spawns, Msg/on updates, and a zero-alloc combat test.',
    durationMin: 8,
    xp: 140,
    concepts: ['Crimson Drift', 'Bullet.SoA', 'Msg / on loop', 'Wave escalation', 'Zero-alloc test'],
    sections: [
      {
        kind: 'prose',
        heading: 'Every system from the track, working in harmony',
        body: [
          'Crimson Drift is a top-down survival arena shooter built around Blood 0.0.30 idioms. Projectiles, enemies, and shockwaves live in pre-sized `SoA` columns, while every input and restart routes through `Msg` + `on(mut s, msg)`.',
          'Wave spawns draw from an `@overflow(wrap)` Xorshift32 seed, dashes grant brief invulnerability frames (`invuln`), and a private `@budget(max_heap_allocs: 0)` wrapper proves combat ticks allocate zero bytes.',
        ],
      },
      {
        kind: 'code',
        title: 'Crimson Drift data layout & Msg/on core loop',
        filename: 'crimson_drift.blood',
        verify: true,
        caption: 'Complete core loop combining SoA pools, deterministic perimeter spawns, dash i-frames, and zero-alloc verification.',
        highlights: [
          { line: 7, note: 'All active bullets, enemies, and shockwaves live in pre-sized `SoA` columns.' },
          { line: 34, note: '`Msg` turns ticks and restarts into explicit, inspectable values.' },
          { line: 60, note: '`State.new()` pre-allocates pool capacity once so gameplay never reallocates.' },
          { line: 80, note: 'Use `for _ in 0..count` when the loop index itself is unused.' },
          { line: 174, note: 'Private `@budget(max_heap_allocs: 0)` wrapper proves zero heap traffic per combat tick.' },
        ],
        code: `namespace crimson.drift

pub const ARENA_W: f32 = 640.0
pub const ARENA_H: f32 = 420.0
pub const FIXED_DT: f32 = 1.0 / 60.0

@derive(Copy, std.SoA)
pub struct Bullet {
    x: f32
    y: f32
    vx: f32
    vy: f32
    life: f32
}

@derive(Copy, std.SoA)
pub struct Enemy {
    x: f32
    y: f32
    vx: f32
    vy: f32
    radius: f32
    hp: i32
}

@derive(Copy, std.SoA)
pub struct Ring {
    x: f32
    y: f32
    radius: f32
    max_radius: f32
}

@derive(Copy, Eq)
pub enum Msg {
    Tick { dt: f32, move_x: f32, move_y: f32, fire: bool, dash: bool }
    Restart { seed: u32 }
}

pub struct State {
    px: f32 = 320.0
    py: f32 = 210.0
    pvx: f32 = 0.0
    pvy: f32 = 0.0
    aim_x: f32 = 1.0
    aim_y: f32 = 0.0
    hp: i32 = 5
    wave: u32 = 1
    score: u32 = 0
    rng: u32 = 0x5eed1234
    fire_cd: f32 = 0.0
    dash_cd: f32 = 0.0
    invuln: f32 = 0.0
    hitstop: f32 = 0.0
    shake: f32 = 0.0
    bullets: Bullet.SoA
    enemies: Enemy.SoA
    rings: Ring.SoA
}

pub fn State.new() -> State {
    State {
        bullets: Bullet.SoA.with_capacity(256)
        enemies: Enemy.SoA.with_capacity(64)
        rings: Ring.SoA.with_capacity(16)
    }
}

@overflow(wrap)
priv fn rng_next(mut seed: u32) -> u32 {
    let x = if seed == 0 { 0x9e3779b9 } else { seed }
    let x1 = x ^ (x << 13)
    let x2 = x1 ^ (x1 >> 17)
    let x3 = x2 ^ (x2 << 5)
    seed = x3
    x3
}

priv fn spawn_wave(mut s: State) {
    let count = s.wave * 3 + 2
    for _ in 0..count {
        let side = rng_next(mut s.rng) % 4
        let frac = (rng_next(mut s.rng) % 1000).to_f32() / 1000.0
        let (ex, ey) = match side {
            0 => (frac * ARENA_W, 18.0)
            1 => (frac * ARENA_W, ARENA_H - 18.0)
            2 => (18.0, frac * ARENA_H)
            _ => (ARENA_W - 18.0, frac * ARENA_H)
        }
        s.enemies.push(Enemy { x: ex, y: ey, vx: 0.0, vy: 0.0, radius: 13.0, hp: 1 + (s.wave / 3).to_i32() })
    }
    s.rings.push(Ring { x: s.px, y: s.py, radius: 12.0, max_radius: 140.0 })
}

pub fn on(mut s: State, msg: Msg) {
    match msg {
        .Restart { seed } => {
            s.px = ARENA_W * 0.5
            s.py = ARENA_H * 0.5
            s.pvx = 0.0
            s.pvy = 0.0
            s.hp = 5
            s.wave = 1
            s.score = 0
            s.rng = seed
            s.fire_cd = 0.0
            s.dash_cd = 0.0
            s.invuln = 0.5
            s.hitstop = 0.0
            s.shake = 0.0
            s.bullets.clear()
            s.enemies.clear()
            s.rings.clear()
            spawn_wave(mut s)
        }
        .Tick { dt, move_x, move_y, fire, dash } => {
            if s.hp <= 0 { return }
            s.shake = if s.shake > dt * 28.0 { s.shake - dt * 28.0 } else { 0.0 }
            if s.hitstop > 0.0 {
                s.hitstop = if s.hitstop > dt { s.hitstop - dt } else { 0.0 }
                return
            }

            s.fire_cd = if s.fire_cd > dt { s.fire_cd - dt } else { 0.0 }
            s.dash_cd = if s.dash_cd > dt { s.dash_cd - dt } else { 0.0 }
            s.invuln = if s.invuln > dt { s.invuln - dt } else { 0.0 }

            if move_x != 0.0 || move_y != 0.0 {
                s.aim_x = move_x
                s.aim_y = move_y
            }

            if dash && s.dash_cd <= 0.0 {
                s.pvx = s.aim_x * 640.0
                s.pvy = s.aim_y * 640.0
                s.dash_cd = 0.72
                s.invuln = 0.20
                s.rings.push(Ring { x: s.px, y: s.py, radius: 8.0, max_radius: 56.0 })
            } else {
                s.pvx = (s.pvx + move_x * 1600.0 * dt) * 0.86
                s.pvy = (s.pvy + move_y * 1600.0 * dt) * 0.86
            }

            s.px = if s.px + s.pvx * dt < 16.0 { 16.0 } else if s.px + s.pvx * dt > ARENA_W - 16.0 { ARENA_W - 16.0 } else { s.px + s.pvx * dt }
            s.py = if s.py + s.pvy * dt < 16.0 { 16.0 } else if s.py + s.pvy * dt > ARENA_H - 16.0 { ARENA_H - 16.0 } else { s.py + s.pvy * dt }

            if fire && s.fire_cd <= 0.0 {
                s.bullets.push(Bullet { x: s.px, y: s.py, vx: s.aim_x * 540.0, vy: s.aim_y * 540.0, life: 1.1 })
                s.fire_cd = 0.11
            }

            let bcols = s.bullets.view_of_mut()
            for i in 0..bcols.x.len() {
                bcols.x[i] += bcols.vx[i] * dt
                bcols.y[i] += bcols.vy[i] * dt
                bcols.life[i] -= dt
            }

            let rcols = s.rings.view_of_mut()
            for i in 0..rcols.radius.len() {
                rcols.radius[i] += 260.0 * dt
            }

            if s.enemies.len() == 0 {
                s.wave += 1
                s.score += 250
                s.shake = 6.0
                spawn_wave(mut s)
            }
        }
    }
}

@budget(max_heap_allocs: 0)
priv fn tick_budget_check(mut s: State, msg: Msg) {
    on(mut s, msg)
}

test "crimson drift combat tick allocates zero bytes" {
    let s = State.new()
    on(mut s, .Restart { seed: 42 })
    let tick = Msg.Tick { dt: FIXED_DT, move_x: 1.0, move_y: 0.0, fire: true, dash: false }
    tick_budget_check(mut s, tick)
    assert s.bullets.len() == 1
    assert s.enemies.len() > 0
}`,
      },
      {
        kind: 'steps',
        title: 'Crimson Drift architecture checklist',
        items: [
          {
            label: '1. Warm SoA pools across restarts',
            detail: '`.Restart` calls `.clear()` on `bullets`, `enemies`, and `rings` so column capacity stays warm.',
          },
          {
            label: '2. Deterministic perimeter spawns',
            detail: 'Restarting with the same `seed: u32` spawns the exact same wave formation.',
          },
          {
            label: '3. Pure target-agnostic core',
            detail: '`on(mut s, msg)` contains zero OS I/O, ready for both native hot-reload and browser WASM.',
          },
        ],
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'game-core-q1',
        prompt: 'Why does `.Restart` call `s.bullets.clear()`, `s.enemies.clear()`, and `s.rings.clear()` instead of constructing fresh `SoA` pools?',
        options: [
          'Because `SoA.with_capacity` is disallowed inside a `match` arm.',
          'Because `.clear()` resets length to `0` while keeping the pre-allocated column buffers warm for zero-alloc retries.',
          'Because `Bullet.SoA` is a `linear` type that cannot be dropped.',
          'Because `.clear()` automatically resets `s.rng`.',
        ],
        answerIndex: 1,
        explanation:
          'Calling `.clear()` resets active counts to zero without freeing or reallocating backing column memory, keeping match restarts instant and allocation-free.',
      },
      {
        kind: 'fix',
        id: 'game-core-q2',
        prompt: 'Fix the `Restart` dispatch and `invuln` decay line for Blood 0.0.30.',
        brokenCode: `pub fn reset_and_decay(mut s: State, dt: f32) {
    let mut next_inv = if s.invuln > dt { s.invuln - dt } else { 0.0 }
    s.invuln = next_inv
    let msg: Msg = Restart { seed: 42 }
    on(mut s, msg)
}`,
        hint: 'Remove `mut` after `let`, and prefix the variant with `.` (`.Restart { seed: 42 }`).',
        solutionCode: `pub fn reset_and_decay(mut s: State, dt: f32) {
    let next_inv = if s.invuln > dt { s.invuln - dt } else { 0.0 }
    s.invuln = next_inv
    let msg: Msg = .Restart { seed: 42 }
    on(mut s, msg)
}`,
        explanation:
          'Blood `let` bindings are already mutable (never `let mut`), and variant expressions require a leading dot (`.Restart`) or qualifier (`Msg.Restart`).',
        mustInclude: ['.Restart { seed: 42 }'],
        mustExclude: ['let mut'],
      },
    ],
    challenge: {
      title: 'Prune defeated enemies in O(1) and return kill count',
      goal: 'Write `prune_dead_enemies(mut enemies: Enemy.SoA) -> u32` using `swap_remove` to remove every enemy with `hp <= 0` and return how many were cleared.',
      starterCode: `namespace crimson.prune

@derive(Copy, std.SoA)
pub struct Enemy {
    x: f32
    y: f32
    hp: i32
}

pub fn prune_dead_enemies(mut enemies: Enemy.SoA) -> u32 {
    // Loop with index hold on swap_remove; count every removed enemy
    0
}

test "prune_dead_enemies removes all defeated swarmers" {
    let es = Enemy.SoA.with_capacity(8)
    es.push(Enemy { x: 10.0, y: 10.0, hp: 0 })
    es.push(Enemy { x: 20.0, y: 20.0, hp: 2 })
    es.push(Enemy { x: 30.0, y: 30.0, hp: -1 })
    let kills = prune_dead_enemies(mut es)
    assert kills == 2
    assert es.len() == 1
}`,
      solutionCode: `namespace crimson.prune

@derive(Copy, std.SoA)
pub struct Enemy {
    x: f32
    y: f32
    hp: i32
}

pub fn prune_dead_enemies(mut enemies: Enemy.SoA) -> u32 {
    let kills: u32 = 0
    loop (i: u64 = 0) {
        if i >= enemies.len() { break }
        let dead = if enemies.get_view(i) is .Some(e) { e.hp <= 0 } else { false }
        if dead {
            let _ = try enemies.swap_remove(i)
            kills += 1
            continue(i)
        }
        continue(i + 1)
    }
    kills
}

test "prune_dead_enemies removes all defeated swarmers" {
    let es = Enemy.SoA.with_capacity(8)
    es.push(Enemy { x: 10.0, y: 10.0, hp: 0 })
    es.push(Enemy { x: 20.0, y: 20.0, hp: 2 })
    es.push(Enemy { x: 30.0, y: 30.0, hp: -1 })
    let kills = prune_dead_enemies(mut es)
    assert kills == 2
    assert es.len() == 1
}`,
      cliCommand: 'blood test crimson_prune.blood',
      verifyHints: [
        'Use `continue(i)` after `swap_remove(i)` so consecutive dead enemies are never skipped.',
      ],
    },
  },

  // =========================================================================
  // LESSON 14: Crimson Drift Part 2: Play, Combo Multiplier & Hitstop
  // =========================================================================
  {
    id: 'game-capstone-crimson-drift',
    track: 'game',
    moduleTitle: 'Shipping & Playable Capstone',
    order: 14,
    title: 'Crimson Drift Part 2: Play, Combo Multiplier & Hitstop',
    summary:
      'Play Crimson Drift live to feel dash i-frames, wave escalation, and hitstop, then implement a combo multiplier that scales kill scores and resets on damage.',
    durationMin: 8,
    xp: 160,
    concepts: ['Playable capstone', 'Combo multiplier', 'Dash i-frames', 'Hitstop tuning'],
    sections: [
      {
        kind: 'prose',
        heading: 'Play Crimson Drift and feel the loop',
        body: [
          'Launch a live round below: move with `WASD` or Arrow keys, fire crimson bolts with `Space`, and dash through bullet curtains with `Shift` using brief invulnerability frames (`invuln`).',
          'Notice how the two-frame hitstop, spring camera kick, and expanding shockwave rings make each wave clear pop. Below the arena, wire up a combo multiplier that rewards aggressive streaks without punishing clean dashes.',
        ],
      },
      {
        kind: 'lab',
        labId: 'blood-game',
        title: 'Play Crimson Drift (WASD/Arrows + Space + Shift)',
        caption: 'Move with WASD or Arrow keys, fire with Space, dash through hazards with Shift (brief invulnerability frames). Survive escalating waves!',
      },
      {
        kind: 'code',
        title: 'Combo multiplier, hitstop trigger, and invulnerability guard',
        filename: 'crimson_combo.blood',
        verify: true,
        caption: 'Pure scoring and damage rules compose cleanly on top of the core `State` loop.',
        highlights: [
          { line: 4, note: 'Track `combo` and `combo_timer` as plain `@derive(Copy)` fields.' },
          { line: 12, note: 'Cap multiplier at `8` so late waves stay readable and balanced.' },
          { line: 19, note: 'Guard `invuln > 0.0` first so dashing through an enemy never breaks your streak.' },
        ],
        code: `namespace crimson.scoring

@derive(Copy)
pub struct CombatStats {
    score: u32 = 0
    combo: u32 = 0
    combo_timer: f32 = 0.0
    hp: i32 = 5
    invuln: f32 = 0.0
    hitstop: f32 = 0.0
}

pub fn record_kill(mut st: CombatStats) {
    st.combo = if st.combo < 8 { st.combo + 1 } else { 8 }
    st.combo_timer = 2.5
    st.score += 100 * st.combo
    st.hitstop = 0.025
}

pub fn take_damage(mut st: CombatStats) {
    if st.invuln > 0.0 { return }
    st.hp = if st.hp > 0 { st.hp - 1 } else { 0 }
    st.combo = 0
    st.combo_timer = 0.0
    st.invuln = 0.9
}

pub fn tick_combo_timer(mut st: CombatStats, dt: f32) {
    if st.combo_timer > dt {
        st.combo_timer -= dt
    } else {
        st.combo_timer = 0.0
        st.combo = 0
    }
}`,
      },
      {
        kind: 'callout',
        tone: 'tip',
        title: 'Ship gate for your own Blood games',
        body: 'Before shipping a build, run `blood test`, `blood check`, and `blood lint` as your finish gate. Then target native hot-reload (`--dev --emit dylib`) for tuning or `wasm32-unknown-unknown --emit cdylib` for the web.',
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'game-cap-q1',
        prompt: 'Why must `take_damage` check `if st.invuln > 0.0 { return }` before modifying `hp` or `combo`?',
        options: [
          'Because `st.hp` cannot be decremented while `st.combo > 0`.',
          'So dashing through an enemy during invulnerability frames neither drains HP nor resets the player’s active combo streak.',
          'Because `invuln` is a `u32` that would otherwise underflow.',
          'Because Blood requires every `mut` function to have an early `return`.',
        ],
        answerIndex: 1,
        explanation:
          'Guarding `invuln > 0.0` at the top ensures skilled dash dodges protect both health and combo multiplier.',
      },
      {
        kind: 'fix',
        id: 'game-cap-q2',
        prompt: 'Fix the missing `mut` at the call site and legacy `let mut` in this combo test.',
        brokenCode: `test "kill increments combo" {
    let mut st = CombatStats {}
    record_kill(st)
    assert st.combo == 1
}`,
        hint: 'Remove `mut` after `let`, and pass `mut st` to `record_kill(mut st)`.',
        solutionCode: `test "kill increments combo" {
    let st = CombatStats {}
    record_kill(mut st)
    assert st.combo == 1
}`,
        explanation:
          'Blood uses plain `let` for local bindings and requires callers to write `mut st` explicitly at the call site for `mut` parameters.',
        mustInclude: ['let st = CombatStats {}', 'record_kill(mut st)'],
        mustExclude: ['let mut'],
      },
    ],
    challenge: {
      title: 'Implement combo kill scaling and damage reset for Crimson Drift',
      goal: 'Implement `apply_kill` (increment `combo` capped at 8, add `100 * combo` to `score`, set `hitstop = 0.025`) and `apply_player_hit` (ignore if `invuln > 0.0`, else decrement `hp`, reset `combo` to 0, grant `0.9` s `invuln`).',
      starterCode: `namespace crimson.combo

pub fn apply_kill(mut score: u32, mut combo: u32, mut hitstop: f32) {
    // 1. Increment combo by 1 (cap at 8)
    // 2. Add 100 * combo to score
    // 3. Set hitstop to 0.025
}

pub fn apply_player_hit(mut hp: i32, mut combo: u32, mut invuln: f32) {
    // Ignore hit if invuln > 0.0
    // Otherwise decrement hp, reset combo to 0, grant 0.9s invuln
}

test "combo scales kill score and resets on hit" {
    let score: u32 = 0
    let combo: u32 = 0
    let hitstop: f32 = 0.0
    apply_kill(mut score, mut combo, mut hitstop)
    apply_kill(mut score, mut combo, mut hitstop)
    assert score == 300
    assert combo == 2
    assert hitstop > 0.0

    let hp: i32 = 5
    let invuln: f32 = 0.0
    apply_player_hit(mut hp, mut combo, mut invuln)
    assert hp == 4
    assert combo == 0
    assert invuln > 0.0
}`,
      solutionCode: `namespace crimson.combo

pub fn apply_kill(mut score: u32, mut combo: u32, mut hitstop: f32) {
    combo = if combo < 8 { combo + 1 } else { 8 }
    score += 100 * combo
    hitstop = 0.025
}

pub fn apply_player_hit(mut hp: i32, mut combo: u32, mut invuln: f32) {
    if invuln > 0.0 { return }
    hp = if hp > 0 { hp - 1 } else { 0 }
    combo = 0
    invuln = 0.9
}

test "combo scales kill score and resets on hit" {
    let score: u32 = 0
    let combo: u32 = 0
    let hitstop: f32 = 0.0
    apply_kill(mut score, mut combo, mut hitstop)
    apply_kill(mut score, mut combo, mut hitstop)
    assert score == 300
    assert combo == 2
    assert hitstop > 0.0

    let hp: i32 = 5
    let invuln: f32 = 0.0
    apply_player_hit(mut hp, mut combo, mut invuln)
    assert hp == 4
    assert combo == 0
    assert invuln > 0.0
}`,
      cliCommand: 'blood test crimson_combo.blood',
      verifyHints: [
        'Use `mut` at both parameter definitions and call sites (`apply_kill(mut score, ...)`).',
        'Check `invuln > 0.0` first so dashing through an enemy never drains HP or kills your streak.',
      ],
    },
  },
]
