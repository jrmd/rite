import type { Lesson } from '../types/curriculum'

export const CORE_PART_2: Lesson[] = [
  // =========================================================================
  // Lesson 10: Ownership: Borrow, mut & move
  // =========================================================================
  {
    id: 'core-ownership',
    track: 'core',
    moduleTitle: 'Module 3: Ownership & Collections',
    order: 10,
    title: 'Ownership: Borrow, mut & move',
    summary:
      'Master Blood\'s Zero-RC 24-byte buffers, explicit call-site mut and move conventions, the clone ladder, and core ownership errors without lifetime annotations.',
    durationMin: 8,
    xp: 140,
    concepts: [
      'Zero-RC buf<T>',
      'read borrow default',
      'mut / move call sites',
      'clone ladder',
      'use_after_move',
      'moved_read_param',
      'convention_mismatch',
    ],
    sections: [
      {
        kind: 'prose',
        heading: 'Zero-RC memory and explicit call sites',
        body: [
          'Blood manages memory with one writer or many readers, zero garbage collection, and zero hidden reference counting. Heap values have a single owner, and duplicating an owner always takes an explicit `.clone()`.',
          'Function parameters declare their access mode: bare `x: T` borrows read-only, `mut x: T` borrows exclusively to edit in place, and `move x: T` transfers ownership. Callers repeat `mut` and `move` at free call sites (`f(mut x, move y)`), while dot-method receivers supply `mut` automatically.',
        ],
      },
      {
        kind: 'table',
        title: 'Parameter & call-site access modes',
        headers: ['Parameter', 'Call site', 'Meaning', 'If violated'],
        rows: [
          ['`x: T`', '`f(x)`', 'Read-only borrow (default)', 'Mutating fails; moving out raises `moved_read_param`.'],
          ['`mut x: T`', '`f(mut x)` (dot is auto)', 'Exclusive mutable borrow', 'Missing `mut` raises `convention_mismatch`; aliasing raises `aliased_call_arguments`.'],
          ['`move x: T`', '`f(move x)`', 'Transfers ownership in', 'Reading `x` afterward without reassigning raises `use_after_move`.'],
        ],
      },
      {
        kind: 'code',
        title: 'Borrow, mut, move, and ..old on non-Copy structs',
        filename: 'src/ownership.blood',
        code: `namespace app.ownership

pub struct Doc {
    title: str
    tag: str
}

/// Exclusive mut borrow: caller writes append_note(mut s, "ok").
pub fn append_note(mut target: str, suffix: str) {
    target.push(" - ")
    target.push(suffix)
}

/// Owned move: transfers Doc in so we can move its non-Copy title out.
pub fn retag(move old: Doc, move new_tag: str) -> Doc {
    Doc { tag: new_tag, ..old }
}

test "explicit mut and move call sites" {
    let label: str = "draft"
    append_note(mut label, "v2")
    assert label == "draft - v2"

    let d = Doc { title: "spec", tag: "v1" }
    let d2 = retag(move d, "v2")
    assert d2.title == "spec"
    assert d2.tag == "v2"
}`,
        caption:
          'Locals never need `let mut`. Ownership and mutation are declared right on parameters and call sites.',
        highlights: [
          { line: 9, note: 'mut target grants exclusive write access; suffix is a read borrow.' },
          { line: 10, note: 'Dot call target.push(...) supplies mut on the receiver automatically.' },
          { line: 15, note: 'Taking move old lets Doc { tag: new_tag, ..old } move non-Copy title cleanly.' },
          { line: 21, note: 'Free calls state mut explicitly at the call site.' },
        ],
        verify: true,
      },
      {
        kind: 'steps',
        title: 'The Clone Ladder: allocate last',
        items: [
          {
            label: '1. Borrow first',
            detail: 'Pass bare `x: T` whenever you only need to read. Zero allocations, zero copies.',
          },
          {
            label: '2. Move into a single sink',
            detail: 'Transfer ownership with `move x` when the caller is done with the value.',
          },
          {
            label: '3. Clone only when two owners exist',
            detail: 'Call `.to_owned()` on a view or `.clone()` on an owner when both sides must keep a copy.',
          },
        ],
      },
      {
        kind: 'lab',
        labId: 'ownership-sim',
        title: 'Ownership & borrow checker simulator',
        caption: 'Step through borrows, mut writes, and move transfers to see where use_after_move and live_view fire.',
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'q10-own-1',
        prompt: 'What happens if you pass `move s` to a function and then call `s.len()` on the next line without reassigning `s`?',
        options: [
          'Blood reference-counts `s` so `s.len()` works.',
          'The checker rejects the read with `use_after_move`.',
          '`s` is implicitly cloned.',
          '`s.len()` returns `0`.',
        ],
        answerIndex: 1,
        explanation:
          'After `move s`, ownership is gone until `s` is reassigned, so reading it triggers `use_after_move`.',
        errorCode: 'use_after_move',
      },
      {
        kind: 'fix',
        id: 'q10-own-2',
        prompt: 'Fix `extract_title` so it no longer triggers `moved_read_param`.',
        brokenCode: `pub struct Doc { title: str, body: str }

pub fn extract_title(d: Doc) -> str {
    move d.title
}`,
        hint: 'Take `d` by `move` in the parameter list so the function owns `d`.',
        solutionCode: `pub struct Doc { title: str, body: str }

pub fn extract_title(move d: Doc) -> str {
    d.title
}`,
        explanation:
          'A bare parameter `d: Doc` is a read borrow, so moving a field out raises `moved_read_param`. Take `move d: Doc` instead.',
        errorCode: 'moved_read_param',
        mustInclude: ['move d: Doc'],
        mustExclude: [],
      },
    ],
    challenge: {
      title: 'Fix mut and move call-site conventions',
      goal: 'Fix `rename_doc` and `publish_doc` so `tag_append` is called with `mut`, and `rename_doc` takes `move old: Doc` to update `title` with `..old` without cloning.',
      starterCode: `namespace challenge.own

pub struct Doc {
    title: str
    tag: str
}

pub fn tag_append(mut s: str, extra: str) {
    s.push(extra)
}

pub fn rename_doc(old: Doc, move title: str) -> Doc {
    Doc { title, ..old }
}

pub fn publish_doc(move d: Doc) -> Doc {
    let next: str = "pub:"
    tag_append(next, d.title)
    rename_doc(d, move next)
}

test "publishes doc" {
    let d = Doc { title: "guide", tag: "v1" }
    let out = publish_doc(move d)
    assert out.title == "pub:guide"
    assert out.tag == "v1"
}`,
      solutionCode: `namespace challenge.own

pub struct Doc {
    title: str
    tag: str
}

pub fn tag_append(mut s: str, extra: str) {
    s.push(extra)
}

pub fn rename_doc(move old: Doc, move title: str) -> Doc {
    Doc { title, ..old }
}

pub fn publish_doc(move d: Doc) -> Doc {
    let next: str = "pub:"
    tag_append(mut next, d.title)
    rename_doc(move d, move next)
}

test "publishes doc" {
    let d = Doc { title: "guide", tag: "v1" }
    let out = publish_doc(move d)
    assert out.title == "pub:guide"
    assert out.tag == "v1"
}`,
      cliCommand: 'blood test -k "publishes doc"',
      verifyHints: [
        'Change `old: Doc` to `move old: Doc` in `rename_doc`.',
        'Pass `mut next` to `tag_append` and `move d` to `rename_doc`.',
      ],
    },
  },

  // =========================================================================
  // Lesson 11: Vec, Map, Set & Safe Hashing
  // =========================================================================
  {
    id: 'core-collections',
    track: 'core',
    moduleTitle: 'Module 3: Ownership & Collections',
    order: 11,
    title: 'Vec, Map, Set & Safe Hashing',
    summary:
      'Use prelude Vec, Map, and Set with borrow/mut/move iteration, avoid silent-clone defaults with get_view, and protect untrusted keys with std.SecureMap.',
    durationMin: 8,
    xp: 140,
    concepts: [
      'Vec / Map / Set',
      '[] & Map.new()',
      'for mut / move xs',
      'aliased_loop_source',
      'get_view vs get',
      'live_view',
      'std.SecureMap',
    ],
    sections: [
      {
        kind: 'prose',
        heading: 'Zero-RC collections and explicit loop ownership',
        body: [
          '`Vec`, `Map`, and `Set` live in `@prelude`, so use them bare. Create empty collections with `[]` or `Map.new()` — omit redundant type parameters whenever the slot already fixes the type.',
          'Every `for` loop over a `Vec` states its ownership mode: `for x in xs` borrows, `for x in mut xs` edits in place (aliasing `xs` inside the body raises `aliased_loop_source`), and `for x in move xs` consumes the `Vec` and moves each item in.',
        ],
      },
      {
        kind: 'table',
        title: 'Choosing the right collection',
        headers: ['Type', 'Prelude?', 'Ordering & Hashing', 'When to use'],
        rows: [
          ['Vec<T>', 'Yes', 'Contiguous 24B buf<T>', 'Default list. `v.push(move x)` grows in place.'],
          ['Map<K, V>', 'Yes', 'Insertion order until .remove; unseeded hash', 'Trusted keys; use `.shift_remove(k)` to keep order.'],
          ['Set<T>', 'Yes', 'Unseeded hash', 'Fast membership checks on trusted keys.'],
          ['std.OrderedMap<K, V>', 'No', 'Always preserves order on .remove', 'Trusted keys needing stable order after deletes.'],
          ['std.SecureMap<K, V>', 'No', 'Keyed SipHash-1-3 (HashDoS-safe)', 'Any untrusted input! Use `SecureMap<T, ()>` for sets.'],
        ],
      },
      {
        kind: 'code',
        title: 'mut iteration, get_view, and avoiding live_view',
        filename: 'src/collections.blood',
        code: `namespace app.collections

/// Edits every element in place with zero allocation.
pub fn double_all(mut xs: Vec<u64>) {
    for x in mut xs {
        x *= 2
    }
}

/// Copies the first tag before mutating xs so no live_view overlaps push.
pub fn duplicate_first(mut xs: Vec<str>) {
    if xs.get_view(0) is .Some(first) {
        let copy: str = first.to_owned()
        xs.push(move copy)
    }
}

test "vec and map basics" {
    let nums: Vec<u64> = [2, 5]
    double_all(mut nums)
    assert nums[0] == 4
    assert nums[1] == 10

    let counts: Map<str, u64> = Map.new()
    counts.insert("hits", 3)
    assert counts.get_view("hits") == .Some(3)
}`,
        caption:
          'Prefer `get_view` over `get` (which clones on hit!). Calling `.to_owned()` ends the borrow before `xs.push(...)`.',
        highlights: [
          { line: 5, note: 'for x in mut xs edits in place; do not also read or mutate xs in the body.' },
          { line: 12, note: 'get_view returns Option<view str> without cloning.' },
          { line: 13, note: 'to_owned() finishes the view loan so xs.push(...) won\'t raise live_view.' },
          { line: 24, note: 'Omit <str, u64> on Map.new() when the slot type already specifies it.' },
        ],
        verify: true,
      },
      {
        kind: 'compare',
        title: 'Avoid silent-clone defaults',
        avoidLabel: 'Avoid (clones or verbose)',
        avoid: `let xs: Vec<str> = Vec.new<str>()
let first = xs.get(0)        // clones!
let val = m.get(k)           // clones!
let part = xs.slice(0, 2)    // allocates new Vec!`,
        preferLabel: 'Prefer (zero-copy borrows)',
        prefer: `let xs: Vec<str> = []
let first = xs.get_view(0)   // Option<view str>
let val = m.get_view(k)      // Option<view V>
let part = xs.view_of()[..2] // borrows [str]`,
        note: 'Also watch out for HashDoS: `Map`, `Set`, and `OrderedMap` use an unseeded hash. Switch to `std.SecureMap` whenever keys come from untrusted network or user input.',
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'q11-coll-1',
        prompt: 'Which map type prevents HashDoS when counting HTTP headers from untrusted clients?',
        options: ['Map<str, u64>', 'std.OrderedMap<str, u64>', 'std.SecureMap<str, u64>', 'Set<str>'],
        answerIndex: 2,
        explanation:
          '`Map`, `Set`, and `OrderedMap` use an unseeded hash. `std.SecureMap` uses keyed SipHash-1-3 for untrusted keys.',
      },
      {
        kind: 'choice',
        id: 'q11-coll-2',
        prompt: 'Why is `let first = xs[0]; xs.push(other)` rejected if `first` is used after the `push`?',
        options: [
          'You cannot push inside a function.',
          '`first` holds a live view into `xs`, so mutating `xs` triggers `live_view`.',
          '`xs[0]` always moves out of the `Vec`.',
          'You must write `let mut xs`.',
        ],
        answerIndex: 1,
        explanation:
          'Indexing borrows storage from `xs`. Mutating `xs` while that view is still live could reallocate the buffer, so Blood raises `live_view`.',
        errorCode: 'live_view',
      },
    ],
    challenge: {
      title: 'Fix live_view and update a log vector',
      goal: 'Fix `append_copy_of_first` so it safely copies `log[0]` with `.to_owned()` before pushing `note` and `first`, and passes `mut log` to `record`.',
      starterCode: `namespace challenge.coll

pub fn record(mut log: Vec<str>, move entry: str) {
    log.push(move entry)
}

pub fn append_copy_of_first(mut log: Vec<str>, note: str) {
    let first = log[0]
    record(log, note)
    log.push(first)
}

test "appends note and first entry" {
    let log: Vec<str> = ["start"]
    append_copy_of_first(mut log, "ok")
    assert log.len() == 3
    assert log[1] == "ok"
    assert log[2] == "start"
}`,
      solutionCode: `namespace challenge.coll

pub fn record(mut log: Vec<str>, move entry: str) {
    log.push(move entry)
}

pub fn append_copy_of_first(mut log: Vec<str>, note: str) {
    let first: str = log[0].clone()
    record(mut log, note.clone())
    log.push(move first)
}

test "appends note and first entry" {
    let log: Vec<str> = ["start"]
    append_copy_of_first(mut log, "ok")
    assert log.len() == 3
    assert log[1] == "ok"
    assert log[2] == "start"
}`,
      cliCommand: 'blood test -k "appends note"',
      verifyHints: [
        'Use `log[0].clone()` so the borrow of `log` ends before `record` mutates `log`.',
        'Pass `mut log` and `note.clone()` to `record(...)`.',
      ],
    },
  },

  // =========================================================================
  // Lesson 12: Lifetime-Free Views & take/replace
  // =========================================================================
  {
    id: 'core-views',
    track: 'core',
    moduleTitle: 'Module 3: Ownership & Collections',
    order: 12,
    title: 'Lifetime-Free Views & take/replace',
    summary:
      'Return borrowed views with -> view str and from { a, b } origins instead of lifetime parameters, keep slices zero-copy, and swap slots with std.mem.take and replace.',
    durationMin: 7,
    xp: 130,
    concepts: [
      'view str',
      'from { a, b }',
      'origins',
      'view_escapes',
      'move_from_index',
      'std.mem.take / replace',
    ],
    sections: [
      {
        kind: 'prose',
        heading: 'Origins instead of `\'a` lifetimes',
        body: [
          'Blood has no `\'a` lifetime annotations. Instead, the checker tracks each view\'s **origins** — the parameters or locals whose storage backs it. When a function returns a borrowed string or slice, write `-> view str` (and `from { a, b }` if more than one parameter can lend the result).',
          'Returning a view of a local variable is rejected with `view_escapes`. And remember one crucial rule: string slicing `s[a..b]` only stays zero-alloc when the expected type is `view str`, so write `let tail: view str = s[a..b]`.',
        ],
      },
      {
        kind: 'code',
        title: 'Returning views with from { a, b } and swapping with replace',
        filename: 'src/views.blood',
        code: `namespace app.views

/// Returns a borrowed view from either a or b with zero allocation.
pub fn longer(a: str, b: str) -> view str from { a, b } {
    if a.len() >= b.len() { a } else { b }
}

/// Keep : view str so slicing stays a borrowed view instead of copying.
pub fn prefix_of(s: str, n: u64) -> view str from { s } {
    let cut = if n > s.len() { s.len() } else { n }
    let head: view str = s[..cut]
    head
}

/// Swaps a slot in O(1) without cloning the old value.
pub fn swap_label(mut slot: str, move next: str) -> str {
    std.mem.replace(mut slot, move next)
}

test "views and zero-copy replace" {
    assert longer("short", "longer-text") == "longer-text"
    assert prefix_of("blood-lang", 5) == "blood"

    let cur: str = "old"
    let prev = swap_label(mut cur, "new")
    assert prev == "old"
    assert cur == "new"
}`,
        caption:
          'You cannot move directly out of an indexed slot (`move v[i]` raises `move_from_index`). Use `std.mem.take(mut x)` or `std.mem.replace(mut x, move v)` for zero-clone swaps.',
        highlights: [
          { line: 4, note: 'from { a, b } names the origin ceiling — no lifetime syntax needed.' },
          { line: 11, note: 'Explicit : view str guarantees a zero-alloc borrowed slice.' },
          { line: 17, note: 'std.mem.replace swaps in place in O(1) without cloning.' },
        ],
        verify: true,
      },
      {
        kind: 'callout',
        tone: 'warning',
        title: 'Watch out for the hidden slice copy',
        body: 'Write `let tail: view str = s[a..b]`, not `let tail = s[a..b]`. Without `: view str`, `s[a..b]` synthesizes an owned `str` that copies onto the heap beyond 23 bytes. Helpers that already return `-> view str` (like `.trim_view()` or `std.text.split_views`) stay zero-copy automatically.',
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'q12-view-1',
        prompt: 'Why should you annotate `let tail: view str = s[a..b]` when borrowing a slice?',
        options: [
          '`s[a..b]` is a syntax error without a type annotation.',
          'Without `: view str`, `s[a..b]` synthesizes an owned `str` that can allocate past 23 bytes.',
          '`: view str` disables bounds checks.',
          'It allows `tail` to outlive `s`.',
        ],
        answerIndex: 1,
        explanation:
          'Blood emits a zero-alloc borrowed slice only when the expected type is `view str`.',
      },
      {
        kind: 'fix',
        id: 'q12-view-2',
        prompt: 'Replace the clone-and-reassign pattern with `std.mem.take`.',
        brokenCode: `pub fn drain_name(mut name: str) -> str {
    let saved = name.clone()
    name = ""
    saved
}`,
        hint: 'Return `std.mem.take(mut name)` directly.',
        solutionCode: `pub fn drain_name(mut name: str) -> str {
    std.mem.take(mut name)
}`,
        explanation:
          '`std.mem.take(mut name)` moves the existing string out and leaves its default (`""`) behind in O(1) with zero cloning.',
        mustInclude: ['std.mem.take(mut name)'],
        mustExclude: ['.clone()'],
      },
    ],
    challenge: {
      title: 'Zero-copy trim view and slot swap',
      goal: 'Implement `shorter(a: str, b: str) -> view str from { a, b }` returning the shorter string without copying, and `take_or_keep(mut slot: str) -> str` using `std.mem.take(mut slot)`.',
      starterCode: `namespace challenge.views

// TODO: pub fn shorter(a: str, b: str) -> view str from { a, b }

// TODO: pub fn take_or_keep(mut slot: str) -> str using std.mem.take

test "shorter view and take" {
    assert shorter("rust", "blood-lang") == "rust"
    let s: str = "payload"
    let taken = take_or_keep(mut s)
    assert taken == "payload"
    assert s == ""
}`,
      solutionCode: `namespace challenge.views

pub fn shorter(a: str, b: str) -> view str from { a, b } {
    if a.len() <= b.len() { a } else { b }
}

pub fn take_or_keep(mut slot: str) -> str {
    std.mem.take(mut slot)
}

test "shorter view and take" {
    assert shorter("rust", "blood-lang") == "rust"
    let s: str = "payload"
    let taken = take_or_keep(mut s)
    assert taken == "payload"
    assert s == ""
}`,
      cliCommand: 'blood test -k "shorter view"',
      verifyHints: [
        'Add `-> view str from { a, b }` on `shorter`.',
        'Call `std.mem.take(mut slot)` so `slot` is left empty (`""`) with zero clones.',
      ],
    },
  },

  // =========================================================================
  // Lesson 13: Linear Types & defer
  // =========================================================================
  {
    id: 'core-linear-defer',
    track: 'core',
    moduleTitle: 'Module 3: Ownership & Collections',
    order: 13,
    title: 'Linear Types & defer',
    summary:
      'Guarantee resources are released exactly once with linear struct, sealed constructors, defer cleanup, if move opt is .Some(v), and Vec.new_linear.',
    durationMin: 7,
    xp: 130,
    concepts: [
      'linear struct',
      'linear_not_consumed',
      'defer',
      'if move x is .Some(v)',
      'Vec.new_linear',
    ],
    sections: [
      {
        kind: 'prose',
        heading: 'Exactly-once resources with linear types',
        body: [
          'Normal Blood values are affine: you can move them once or let them drop at scope exit. A `linear struct` (or `linear enum`) tightens that rule to **exactly once**: you cannot copy it (`linear_copy`) and you cannot let it drop unconsumed (`linear_not_consumed`).',
          'To stop callers from forging or dropping a resource directly, Blood seals a linear type\'s construction and destructuring to its home package and namespace. Outside code must call your `pub` constructors and consuming `move` methods. Use `defer` to run cleanup in reverse order on every structured exit (`return`, `break`, `continue`, or fallthrough).',
        ],
      },
      {
        kind: 'code',
        title: 'Sealed linear resource, defer, and if move',
        filename: 'src/linear_lease.blood',
        code: `namespace app.lease

/// Sealed to app.lease: callers must use acquire() and release(move l).
pub linear struct Lease {
    priv id: u64
}

pub fn Lease.acquire(id: u64) -> Lease {
    Lease { id }
}

pub fn Lease.release(move l: Lease) -> u64 {
    let Lease { id } = move l
    id
}

pub fn use_with_defer(id: u64) -> u64 {
    let l = Lease.acquire(id)
    // Guaranteed to run on normal exit or early return (traps skip defer)
    defer { let _ = Lease.release(move l) }
    id * 2
}

/// Named local Option<linear T> requires "if move opt is .Some(l)".
pub fn release_maybe(move opt: Option<Lease>) -> u64 {
    if move opt is .Some(l) {
        return Lease.release(move l)
    }
    0
}

test "linear lease consumed once" {
    assert use_with_defer(5) == 10
    let active: Option<Lease> = .Some(Lease.acquire(7))
    assert release_maybe(move active) == 7
    let empty: Option<Lease> = .None
    assert release_maybe(move empty) == 0
}`,
        caption:
          'Plain `if opt is .Some(l)` borrows a named local. Write `if move opt is .Some(l)` (or `let .Some(l) = opt else { return 0 }`) to move the inner linear value out.',
        highlights: [
          { line: 4, note: 'linear struct enforces exactly-once consumption at compile time.' },
          { line: 13, note: 'Destructuring with move l satisfies the linear obligation.' },
          { line: 20, note: 'Never put return, break, or continue inside defer (jump_out_of_defer).' },
          { line: 26, note: 'if move opt moves the Lease out of the Option so release can consume it.' },
        ],
        verify: true,
      },
      {
        kind: 'callout',
        tone: 'tip',
        title: 'Storing linear items in a Vec',
        body: 'Because a normal `Vec<T>` drops elements on exit, storing linear values uses dedicated APIs: `Vec.new_linear<T>()`, `q.push_linear(item)`, and `q.pop_linear()`. Once we cover closures in Module 5, you will also see `Vec.drain_with(move q) { move x => ... }`.',
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'q13-lin-1',
        prompt: 'How do you move a linear `Lease` out of a named local `opt: Option<Lease>` in an `if` statement?',
        options: [
          '`if opt is .Some(l) { ... }`',
          '`if move opt is .Some(l) { ... }`',
          '`if mut opt is .Some(l) { ... }`',
          '`if opt.clone() is .Some(l) { ... }`',
        ],
        answerIndex: 1,
        explanation:
          'Plain `if opt is .Some(l)` borrows a named local. Adding `move` consumes `opt` and moves `l` into the branch.',
        errorCode: 'linear_not_consumed',
      },
      {
        kind: 'choice',
        id: 'q13-lin-2',
        prompt: 'What happens if a `linear struct` goes out of scope without being moved into a consuming function or destructured?',
        options: [
          'It is freed automatically at runtime.',
          'The compiler rejects the program with `linear_not_consumed`.',
          'It triggers a warning only in `blood lint`.',
          'It is silently cloned.',
        ],
        answerIndex: 1,
        explanation:
          'Linear types must be consumed on every control-flow path; dropping one triggers `linear_not_consumed` at compile time.',
        errorCode: 'linear_not_consumed',
      },
    ],
    challenge: {
      title: 'Consume a linear Ticket safely',
      goal: 'Fix `finish_maybe` to take `move opt: Option<Ticket>` and consume the inner `Ticket` via `if move opt is .Some(t)`.',
      starterCode: `namespace challenge.linear

pub linear struct Ticket {
    priv slot: u64
}

pub fn Ticket.open(slot: u64) -> Ticket {
    Ticket { slot }
}

pub fn Ticket.close(move t: Ticket) -> u64 {
    let Ticket { slot } = move t
    slot
}

pub fn finish_maybe(opt: Option<Ticket>) -> u64 {
    if opt is .Some(t) {
        return Ticket.close(move t)
    }
    0
}

test "linear ticket consumed once" {
    let active: Option<Ticket> = .Some(Ticket.open(9))
    assert finish_maybe(move active) == 9
    let empty: Option<Ticket> = .None
    assert finish_maybe(move empty) == 0
}`,
      solutionCode: `namespace challenge.linear

pub linear struct Ticket {
    priv slot: u64
}

pub fn Ticket.open(slot: u64) -> Ticket {
    Ticket { slot }
}

pub fn Ticket.close(move t: Ticket) -> u64 {
    let Ticket { slot } = move t
    slot
}

pub fn finish_maybe(move opt: Option<Ticket>) -> u64 {
    if move opt is .Some(t) {
        return Ticket.close(move t)
    }
    0
}

test "linear ticket consumed once" {
    let active: Option<Ticket> = .Some(Ticket.open(9))
    assert finish_maybe(move active) == 9
    let empty: Option<Ticket> = .None
    assert finish_maybe(move empty) == 0
}`,
      cliCommand: 'blood test -k "linear ticket"',
      verifyHints: [
        'Mark `opt` as `move opt: Option<Ticket>` in `finish_maybe`.',
        'Use `if move opt is .Some(t)` to move `t` out before calling `Ticket.close(move t)`.',
      ],
    },
  },

  // =========================================================================
  // Lesson 14: Typed Failures: fails, ? & ??
  // =========================================================================
  {
    id: 'core-failures',
    track: 'core',
    moduleTitle: 'Module 4: Errors & Effects',
    order: 14,
    title: 'Typed Failures: fails, ? & ??',
    summary:
      'Declare recoverable errors with fails { E } after the return type, raise variants concisely with fail .Variant, propagate with ?, and default with ??.',
    durationMin: 7,
    xp: 125,
    concepts: [
      'fails { E }',
      'fail .NotFound',
      '? propagation',
      '?? fallback',
      'Option vs fails',
    ],
    sections: [
      {
        kind: 'prose',
        heading: 'Typed failures live in the signature',
        body: [
          'Instead of unchecked exceptions or wrapping every return type in `Result<T, E>`, Blood puts recoverable failures in a `fails { E }` row placed **after** the return type: `fn parse(s: str) -> u64 fails { ParseErr }`. Every error type must be discardable (non-linear).',
          'Raise an error with `fail`. When a variant is unique across the `fails` row, use a leading dot: `fail .Empty` or `fail .TooBig { n }`. Propagate failures with `?`, or turn any failure (or `.None`) into a fallback value with `??`. Inline `test` blocks infer their `fails` row automatically so you can use `?` freely in tests.',
        ],
      },
      {
        kind: 'code',
        title: 'Declaring fails, shorthand fail, ?, and ??',
        filename: 'src/failures.blood',
        code: `namespace app.failures

@derive(Copy, Eq, Show)
pub enum ParseErr {
    Empty
    TooBig { n: u64 }
}

pub fn parse_percent(s: str) -> u64 fails { ParseErr, std.Malformed, std.Overflow } {
    if s.is_empty() {
        fail .Empty
    }
    let n = std.num.parse_u64(s)?
    if n > 100 {
        fail .TooBig { n }
    }
    n
}

pub fn parse_or_zero(s: str) -> u64 {
    // ?? defaults any failure or .None (right-associative)
    parse_percent(s) ?? 0
}

pub fn load_plus_one(xs: Vec<u64>, i: u64) -> Option<u64> {
    // In an Option-returning fn, ? unwraps .Some(v) or returns .None
    let v = xs.get_view(i)?
    .Some(v + 1)
}

test "fails, ?, and ??" {
    assert parse_percent("42")? == 42
    assert parse_or_zero("999") == 0
    assert parse_or_zero("") == 0
}`,
        caption:
          'Rule of thumb: use `Option<T>` when absence is ordinary (like a missing map key), and `fails { E }` when callers need to know *why* an operation failed.',
        highlights: [
          { line: 9, note: 'Return type -> u64 ALWAYS comes before fails { ... }.' },
          { line: 11, note: 'Leading-dot fail .Empty infers ParseErr from the fails row.' },
          { line: 13, note: '? propagates std.Malformed and std.Overflow into the caller.' },
          { line: 22, note: '?? catches failures or .None and evaluates the fallback.' },
        ],
        verify: true,
      },
      {
        kind: 'callout',
        tone: 'warning',
        title: '`is` binds tighter than `??`',
        body: 'Write `(a ?? .None) is .Some(_)`, not `a ?? .None is .Some(_)`, because `is` has higher precedence than `??`.',
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'q14-fail-1',
        prompt: 'Where does `fails { ... }` belong in a Blood function signature?',
        options: [
          'Before `fn`.',
          'Before `-> ReturnType`.',
          'After `-> ReturnType`.',
          'Inside the function body.',
        ],
        answerIndex: 2,
        explanation:
          'Blood always places `-> ReturnType` first, followed by `needs { ... }` and `fails { ... }`.',
        errorCode: 'old_syntax',
      },
      {
        kind: 'fix',
        id: 'q14-fail-2',
        prompt: 'Fix the signature order and use leading-dot `fail .Denied`.',
        brokenCode: `pub enum AuthErr { Denied, Expired }

pub fn check_len(len: u64) fails { AuthErr } -> u64 {
    if len == 0 {
        fail AuthErr.Denied
    }
    len
}`,
        hint: 'Put `-> u64` before `fails { AuthErr }` and shorten `fail AuthErr.Denied` to `fail .Denied`.',
        solutionCode: `pub enum AuthErr { Denied, Expired }

pub fn check_len(len: u64) -> u64 fails { AuthErr } {
    if len == 0 {
        fail .Denied
    }
    len
}`,
        explanation:
          'Place `-> u64` before `fails { AuthErr }` and use `fail .Denied` when the variant is unique in the row.',
        errorCode: 'old_syntax',
        mustInclude: ['-> u64 fails { AuthErr }', 'fail .Denied'],
        mustExclude: ['fails { AuthErr } -> u64'],
      },
    ],
    challenge: {
      title: 'Validate a port number with fails and ??',
      goal: 'Fix `parse_port` so `-> u64` comes before `fails { ... }`, and implement `port_or_fallback(s: str) -> u64` using `??` to default to `8080`.',
      starterCode: `namespace challenge.fails

@derive(Copy, Eq)
pub enum PortErr {
    Empty
    Reserved { port: u64 }
}

pub fn parse_port(s: str) fails { PortErr, std.Malformed, std.Overflow } -> u64 {
    if s.is_empty() { fail .Empty }
    let p = std.num.parse_u64(s)?
    if p < 1024 { fail .Reserved { port: p } }
    p
}

pub fn port_or_fallback(s: str) -> u64 {
    // TODO: return parse_port(s) or 8080 using ??
    0
}

test "validates ports" {
    assert parse_port("9000")? == 9000
    assert port_or_fallback("") == 8080
    assert port_or_fallback("80") == 8080
}`,
      solutionCode: `namespace challenge.fails

@derive(Copy, Eq)
pub enum PortErr {
    Empty
    Reserved { port: u64 }
}

pub fn parse_port(s: str) -> u64 fails { PortErr, std.Malformed, std.Overflow } {
    if s.is_empty() { fail .Empty }
    let p = std.num.parse_u64(s)?
    if p < 1024 { fail .Reserved { port: p } }
    p
}

pub fn port_or_fallback(s: str) -> u64 {
    parse_port(s) ?? 8080
}

test "validates ports" {
    assert parse_port("9000")? == 9000
    assert port_or_fallback("") == 8080
    assert port_or_fallback("80") == 8080
}`,
      cliCommand: 'blood test -k "validates ports"',
      verifyHints: [
        'Move `-> u64` before `fails { PortErr, std.Malformed, std.Overflow }`.',
        'Write `parse_port(s) ?? 8080` in `port_or_fallback`.',
      ],
    },
  },

  // =========================================================================
  // Lesson 15: Handling Errors: try/catch, errdefer & main
  // =========================================================================
  {
    id: 'core-try-catch',
    track: 'core',
    moduleTitle: 'Module 4: Errors & Effects',
    order: 15,
    title: 'Handling Errors: try/catch, errdefer & main',
    summary:
      'Handle failures exhaustively with try { ... } catch, forward unexpected errors with _ => ?, run failure-only cleanup with errdefer, and return u8 exit codes from main().',
    durationMin: 7,
    xp: 125,
    concepts: [
      'try / catch',
      '_ => ? re-propagation',
      'SilentCatch lint',
      'errdefer',
      'main() -> u8',
    ],
    sections: [
      {
        kind: 'prose',
        heading: 'Exhaustive try / catch without SilentCatch',
        body: [
          'A `try { ... } catch { ... }` block must cover every failure its body can raise, or end with `_ => ?` (re-propagate the remaining errors) or `_ => fallback`. Within one arm, `|` combines variants of the **same** error type.',
          'Blood\'s linter flags `SilentCatch` when a catch-all `_ => v` silently swallows unexpected errors. Prefer handling the exact errors you expect and forwarding everything else with `_ => ?`. For cleanup that should run *only* when a function fails, use `errdefer` (which cannot fail itself).',
        ],
      },
      {
        kind: 'compare',
        title: 'Handle expected errors, forward the rest',
        avoidLabel: 'Swallows unexpected failures (SilentCatch)',
        avoid: `pub fn safe_port(s: str) -> u64 {
    try { parse_port(s)? } catch { _ => 8080 }
}`,
        preferLabel: 'Match expected variants, re-propagate others',
        prefer: `pub fn safe_port(s: str) -> u64 fails { std.Malformed, std.Overflow } {
    try {
        parse_port(s)?
    } catch {
        PortErr.Empty | PortErr.Reserved { .. } => 8080
        _ => ?
    }
}`,
        note: 'Naming `PortErr.Empty | PortErr.Reserved { .. }` makes intent explicit and ensures parse errors are never silently hidden.',
      },
      {
        kind: 'code',
        title: 'Clean exit codes in main() -> u8',
        filename: 'src/main.blood',
        code: `namespace app.exit_demo

@derive(Copy, Eq)
pub enum CheckErr { Empty, TooHigh }

pub fn check_val(n: u64) -> u64 fails { CheckErr } {
    if n == 0 { fail .Empty }
    if n > 100 { fail .TooHigh }
    n
}

/// Returning u8 from main() sets the process exit status directly.
pub fn run_check(n: u64) -> u8 {
    try {
        let _ = check_val(n)?
        0
    } catch {
        CheckErr.Empty => 2
        CheckErr.TooHigh => 3
    }
}

test "maps errors to exit codes" {
    assert run_check(50) == 0
    assert run_check(0) == 2
    assert run_check(200) == 3
}`,
        caption:
          'An uncaught failure in `main` prints `blood failure:` and exits 1. Returning `u8` and catching at the boundary gives exact exit codes without calling `std.os.exit`.',
        highlights: [
          { line: 15, note: 'On success, return exit code 0.' },
          { line: 18, note: 'Exhaustive arms map each failure to a distinct exit status.' },
        ],
        verify: true,
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'q15-catch-1',
        prompt: 'What does `_ => ?` do at the end of a `try { ... } catch { ... }` block?',
        options: [
          'Silently ignores remaining errors and returns `()`.',
          'Re-propagates any unmatched failure to the enclosing function\'s `fails` row.',
          'Traps the program immediately.',
          'Retries the `try` block.',
        ],
        answerIndex: 1,
        explanation:
          '`_ => ?` forwards every unmatched failure to the caller instead of swallowing it (`SilentCatch`).',
      },
      {
        kind: 'choice',
        id: 'q15-catch-2',
        prompt: 'When does an `errdefer` statement run?',
        options: [
          'On every exit, just like `defer`.',
          'Only when the enclosing block exits via a failure (`fail` or `?`).',
          'Only on runtime traps.',
          'Before the function body starts.',
        ],
        answerIndex: 1,
        explanation:
          '`defer` runs on every structured exit, whereas `errdefer` runs exclusively when the block exits via a failure.',
      },
    ],
    challenge: {
      title: 'Eliminate SilentCatch with _ => ?',
      goal: 'Refactor `port_or_default` so it catches only `PortErr.Empty | PortErr.Reserved { .. } => 8080`, re-propagates `std.Malformed` and `std.Overflow` via `_ => ?`, and declares them in its `fails` row.',
      starterCode: `namespace challenge.catch_flow

@derive(Copy, Eq)
pub enum PortErr {
    Empty
    Reserved { port: u64 }
}

pub fn parse_port(s: str) -> u64 fails { PortErr, std.Malformed, std.Overflow } {
    if s.is_empty() { fail .Empty }
    let p = std.num.parse_u64(s)?
    if p < 1024 { fail .Reserved { port: p } }
    p
}

pub fn port_or_default(s: str) -> u64 {
    try { parse_port(s)? } catch { _ => 8080 }
}

test "catches PortErr only" {
    assert port_or_default("")? == 8080
    assert port_or_default("80")? == 8080
    assert port_or_default("9000")? == 9000
}`,
      solutionCode: `namespace challenge.catch_flow

@derive(Copy, Eq)
pub enum PortErr {
    Empty
    Reserved { port: u64 }
}

pub fn parse_port(s: str) -> u64 fails { PortErr, std.Malformed, std.Overflow } {
    if s.is_empty() { fail .Empty }
    let p = std.num.parse_u64(s)?
    if p < 1024 { fail .Reserved { port: p } }
    p
}

pub fn port_or_default(s: str) -> u64 fails { std.Malformed, std.Overflow } {
    try {
        parse_port(s)?
    } catch {
        PortErr.Empty | PortErr.Reserved { .. } => 8080
        _ => ?
    }
}

test "catches PortErr only" {
    assert port_or_default("")? == 8080
    assert port_or_default("80")? == 8080
    assert port_or_default("9000")? == 9000
}`,
      cliCommand: 'blood test -k "catches PortErr"',
      verifyHints: [
        'Add `fails { std.Malformed, std.Overflow }` to `port_or_default`.',
        'Match `PortErr.Empty | PortErr.Reserved { .. } => 8080` and finish with `_ => ?`.',
      ],
    },
  },

  // =========================================================================
  // Lesson 16: Zero-Copy Bytes, Reader, Writer & UTF-8
  // =========================================================================
  {
    id: 'core-bytes-utf8',
    track: 'core',
    moduleTitle: 'Module 4: Errors & Effects',
    order: 16,
    title: 'Zero-Copy Bytes, Reader, Writer & UTF-8',
    summary:
      'Encode and parse binary frames with std.bytes.Bytes, Writer, and Reader, avoid redundant .clone() after to_str(), and slice UTF-8 safely.',
    durationMin: 7,
    xp: 130,
    concepts: [
      'std.bytes.Bytes',
      'Writer / Reader',
      'auto-borrow [u8]',
      'to_str() already owns',
      'from_utf8_slice',
      'UTF-8 boundaries',
    ],
    sections: [
      {
        kind: 'prose',
        heading: 'Wire bytes without hidden copies',
        body: [
          'Arrays, `str`, `Vec<u8>`, and `std.bytes.Bytes` all auto-borrow directly to `[u8]` parameters with no `.view_of()` needed. Build binary payloads directly with `Vec<u8>` (which supports `push_u{16,32,64}_{le,be}`, `push_bytes`, and `push_hex` with no wrapper type) and parse them with `std.bytes.Reader` (a `Copy` cursor borrowing `[u8]`).',
          'Calling `b.to_str()?` or `std.text.from_utf8_slice(rest)?` validates UTF-8 and **already returns an owned `str`** — never append `.clone()`. Remember that `s[a..b]` traps (`utf8_boundary`) if you cut mid-codepoint; check `s.is_char_boundary(i)`, snap down with `s.floor_char_boundary(i)`, or iterate with `s.chars()`.',
        ],
      },
      {
        kind: 'code',
        title: 'Encoding and decoding a framed message',
        filename: 'src/frame.blood',
        code: `namespace wire.frame

/// Builds a framed payload: 4-byte BE length, then UTF-8 body.
pub fn encode_frame(msg: str) -> Vec<u8> {
    let w = Vec.with_capacity<u8>(msg.len() + 4)
    w.push_u32_be(msg.len().to_u32())
    w.push_bytes(msg)
    w
}

/// Reads the body slice without copying, validating UTF-8 once.
pub fn decode_body(frame: [u8]) -> str fails { std.Malformed } {
    let r = std.bytes.Reader.new(frame)
    let _ = r.skip(4)
    std.text.from_utf8_slice(frame[r.pos()..])?
}

/// Transfers ownership Vec -> Bytes -> str with zero copies.
pub fn finalize_text(move raw: Vec<u8>) -> str fails { std.Malformed } {
    let b = std.bytes.Bytes.from_vec(move raw)
    b.to_str()?
}

test "frame round-trip" {
    let framed = encode_frame("ping")
    assert framed.view_of()[..4].len() == 4
    assert decode_body(framed)? == "ping"
    let ok_bytes: Vec<u8> = b"ok"
    assert finalize_text(move ok_bytes)? == "ok"
}`,
        caption:
          'For hot loops, keep one `std.bytes.Bytes` buffer outside the loop and call `.clear()` each iteration to reuse capacity.',
        highlights: [
          { line: 7, note: 'str auto-borrows directly to [u8] for push_bytes.' },
          { line: 13, note: 'Reader is a zero-alloc Copy cursor over [u8].' },
          { line: 15, note: 'Open slice frame[r.pos()..] borrows the tail with zero copies.' },
          { line: 21, note: 'b.to_str()? already returns an owned str — never append .clone().' },
        ],
        verify: true,
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'q16-bytes-1',
        prompt: 'What is wasteful about `let msg = b.to_str()?.clone()`?',
        options: [
          '`b.to_str()?` already validates UTF-8 and returns an owned `str`, so `.clone()` makes a redundant copy.',
          '`to_str()` only works on `Vec<u8>`.',
          'You must call `b.into_vec()` first.',
          '`to_str()` returns a `view str`.',
        ],
        answerIndex: 0,
        explanation:
          '`b.to_str()?` already owns its `str`. Drop the trailing `.clone()`.',
      },
      {
        kind: 'choice',
        id: 'q16-bytes-2',
        prompt: 'What happens if `s[a..b]` cuts through the middle of a multi-byte UTF-8 character?',
        options: [
          'It replaces the character with U+FFFD.',
          'It traps at runtime with `utf8_boundary`.',
          'It rounds `a` down automatically.',
          'It fails with `std.Malformed`.',
        ],
        answerIndex: 1,
        explanation:
          'String slicing checks UTF-8 boundaries at runtime (`utf8_boundary`). Use `s.floor_char_boundary(i)` or `s.chars()` for untrusted offsets.',
      },
    ],
    challenge: {
      title: 'Frame and decode a 2-byte tagged message',
      goal: 'Implement `encode_msg(tag: str) -> Vec<u8>` using `Vec<u8>` (`push_u16_be` + `push_bytes`) and `decode_msg(buf: [u8]) -> str fails { std.Malformed }` using `std.bytes.Reader` and `std.text.from_utf8_slice`.',
      starterCode: `namespace wire.tagged

pub fn encode_msg(tag: str) -> Vec<u8> {
    // TODO: write u16_be length + tag bytes into Vec<u8>
    []
}

pub fn decode_msg(buf: [u8]) -> str fails { std.Malformed } {
    // TODO: skip 2-byte header with Reader and validate remaining UTF-8
    ""
}

test "round-trips tagged message" {
    let raw = encode_msg("hello")
    assert raw.view_of()[..2].len() == 2
    assert decode_msg(raw)? == "hello"
}`,
      solutionCode: `namespace wire.tagged

pub fn encode_msg(tag: str) -> Vec<u8> {
    let w = Vec.with_capacity<u8>(tag.len() + 2)
    w.push_u16_be(tag.len().to_u16())
    w.push_bytes(tag)
    w
}

pub fn decode_msg(buf: [u8]) -> str fails { std.Malformed } {
    let r = std.bytes.Reader.new(buf)
    let _ = r.skip(2)
    std.text.from_utf8_slice(buf[r.pos()..])?
}

test "round-trips tagged message" {
    let raw = encode_msg("hello")
    assert raw.view_of()[..2].len() == 2
    assert decode_msg(raw)? == "hello"
}`,
      cliCommand: 'blood test -k "round-trips tagged"',
      verifyHints: [
        'Use `Vec.with_capacity<u8>(tag.len() + 2)` and `w.push_u16_be(tag.len().to_u16())`.',
        'Use `r.skip(2)` and `std.text.from_utf8_slice(buf[r.pos()..])?` with no `.clone()`.',
      ],
    },
  },

  // =========================================================================
  // Lesson 17: Services, Layers, provide & Arenas
  // =========================================================================
  {
    id: 'core-effects-services',
    track: 'core',
    moduleTitle: 'Module 4: Errors & Effects',
    order: 17,
    title: 'Services, Layers, provide & Arenas',
    summary:
      'Keep side effects explicit with service, layer, default, bundle, and provide. Swap Host for deterministic MemFs and Clock.Fixed in tests, and confine scratch slices to provide { std.mem.Arena }.',
    durationMin: 8,
    xp: 150,
    concepts: [
      'service / layer',
      'default & bundle',
      'needs { ... }',
      'provide { ... }',
      'forwarding layer ..',
      'MemFs & Clock.Fixed',
      'provide { std.mem.Arena }',
    ],
    sections: [
      {
        kind: 'prose',
        heading: 'Capabilities as explicit services',
        body: [
          'Anything outside pure computation (filesystem, clock, stdio, network, or your own app API) is a `service`. Helpers declare what they require in `needs { ... }` (never a layer — that raises `effect_kind_mismatch`), and roots (`main` and `test`) wire implementations with `provide { L } { ... }`.',
          'Implementations are `layer` definitions (`Service.Live`, `Service.Memory`). A wrapping layer with `needs { S }` can override one method and delegate the rest via trailing `..`. Stateful layers capture `view` or `move` arguments (taking `mut` raises `layer_captures_borrow`).',
        ],
      },
      {
        kind: 'code',
        title: 'Service, forwarding wrapper, MemFs, and scoped Arena',
        filename: 'src/services.blood',
        code: `namespace app.services

pub service Greeter default Greeter.Live {
    fn greet(name: str) -> str
    fn banner() -> str { "Welcome" }
}

pub layer Greeter.Live: Greeter {
    fn greet(name: str) -> str { "hello, $name" }
    fn banner() -> str { "Welcome" }
}

/// Overrides greet and delegates banner via trailing ..
pub layer Greeter.Shout: Greeter needs { Greeter } {
    fn greet(name: str) -> str {
        let base = Greeter.greet(name)
        "$base!"
    }
    ..
}

/// Scoped arena: scratch slices reset in O(1) on exit (cannot escape).
pub fn sum_scratch(n: u64) -> u64 {
    provide { std.mem.Arena } {
        let scratch: [u64] = std.slice.new<u64>(n)
        for i in 0..n { scratch[i] = i + 1 }
        let total: u64 = 0
        for v in scratch { total += v }
        total
    }
}

test "layers and MemFs run deterministically" {
    provide { std.sys.MemFs, std.sys.Clock.Fixed, Greeter.Live, Greeter.Shout } {
        assert Greeter.greet("blood") == "hello, blood!"
        assert Greeter.banner() == "Welcome"
        std.sys.write_text("/note.txt", "zero mocks")?
        assert std.sys.Fs.read_text("/note.txt")? == "zero mocks"
        assert std.sys.Clock.now() == 0
    }
}`,
        caption:
          'Swap `std.sys.Host` for `std.sys.MemFs` and `std.sys.Clock.Fixed` inside `provide` for zero-disk, deterministic tests. Returning an arena slice raises `region_escape_return`.',
        highlights: [
          { line: 3, note: 'default Greeter.Live lets eligible main() skip explicit provide.' },
          { line: 19, note: 'Trailing .. forwards every omitted non-priv op to the wrapped Greeter.' },
          { line: 24, note: 'Use provide { std.mem.Arena } (never retired region { ... }).' },
          { line: 34, note: 'Single-service layers write bare inside provide; layers chain left-to-right.' },
        ],
        verify: true,
      },
      {
        kind: 'lab',
        labId: 'effects-sim',
        title: 'Interactive effect & layer wirer',
        caption: 'Wire production vs test layers, spot missing_provider and cycles, and trace LIFO teardown.',
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'q17-fx-1',
        prompt: 'What does trailing `..` do inside `layer S.Wrap: S needs { S } { fn op() { ... } .. }`?',
        options: [
          'Marks the layer as incomplete.',
          'Forwards every omitted non-`priv` operation of `S` to the wrapped `S` provider.',
          'Copies struct defaults.',
          'Disables `missing_provider` checks.',
        ],
        answerIndex: 1,
        explanation:
          'Trailing `..` creates a forwarding wrapper that overrides only the ops you list and delegates the rest.',
      },
      {
        kind: 'choice',
        id: 'q17-fx-2',
        prompt: 'Which diagnostic fires if a slice allocated inside `provide { std.mem.Arena }` is returned from that block?',
        options: ['`use_after_move`', '`region_escape_return`', '`missing_provider`', '`linear_not_consumed`'],
        answerIndex: 1,
        explanation:
          'Arena storage resets when `provide { std.mem.Arena }` exits, so returning an arena slice triggers `region_escape_return`.',
        errorCode: 'region_escape_return',
      },
    ],
    challenge: {
      title: 'Wire a forwarding layer and MemFs in tests',
      goal: 'Add `default ClockedLog.Live` on `ClockedLog`, add trailing `..` to `ClockedLog.Prefixed`, and include `std.sys.MemFs` in the test `provide` block.',
      starterCode: `namespace challenge.effects

pub service ClockedLog {
    fn tag() -> str
    fn read_note(path: str) -> str fails { std.sys.IoError, std.Malformed }
}

pub layer ClockedLog.Live: ClockedLog needs { std.sys.Fs } {
    fn tag() -> str { "live" }
    fn read_note(path: str) -> str fails { std.sys.IoError, std.Malformed } {
        std.sys.Fs.read_text(path)?
    }
}

pub layer ClockedLog.Prefixed: ClockedLog needs { ClockedLog } {
    fn tag() -> str { "test" }
}

test "swaps cleanly" {
    provide { ClockedLog.Live, ClockedLog.Prefixed } {
        std.sys.write_text("/log", "ok")?
        assert ClockedLog.tag() == "test"
        assert ClockedLog.read_note("/log")? == "ok"
    }
}`,
      solutionCode: `namespace challenge.effects

pub service ClockedLog default ClockedLog.Live {
    fn tag() -> str
    fn read_note(path: str) -> str fails { std.sys.IoError, std.Malformed }
}

pub layer ClockedLog.Live: ClockedLog needs { std.sys.Fs } {
    fn tag() -> str { "live" }
    fn read_note(path: str) -> str fails { std.sys.IoError, std.Malformed } {
        std.sys.Fs.read_text(path)?
    }
}

pub layer ClockedLog.Prefixed: ClockedLog needs { ClockedLog } {
    fn tag() -> str { "test" }
    ..
}

test "swaps cleanly" {
    provide { std.sys.MemFs, ClockedLog.Live, ClockedLog.Prefixed } {
        std.sys.write_text("/log", "ok")?
        assert ClockedLog.tag() == "test"
        assert ClockedLog.read_note("/log")? == "ok"
    }
}`,
      cliCommand: 'blood test -k "swaps cleanly"',
      verifyHints: [
        'Add `default ClockedLog.Live` on `pub service ClockedLog`.',
        'Add `..` inside `ClockedLog.Prefixed` and `std.sys.MemFs` inside `provide`.',
      ],
    },
  },

  // =========================================================================
  // Lesson 18: Second-Class Brace Closures
  // =========================================================================
  {
    id: 'core-closures',
    track: 'core',
    moduleTitle: 'Module 5: Abstraction',
    order: 18,
    title: 'Second-Class Brace Closures',
    summary:
      'Pass zero-allocation brace closures directly to calls, write arrow types with from { f } and fails E, and drain linear vectors with Vec.drain_with.',
    durationMin: 7,
    xp: 130,
    concepts: [
      'brace closures { x => ... }',
      'trailing closures',
      'second_class_closure',
      'arrow types A -> B',
      'from { f } & fails E',
      'Vec.drain_with',
    ],
    sections: [
      {
        kind: 'prose',
        heading: 'Closures without heap captures',
        body: [
          'Closures in Blood are **second-class**: pass them directly at the call site — storing a closure in a `let` local or struct field is refused (`second_class_closure`). That removes hidden heap allocations and lets callbacks borrow locals safely.',
          'Write `{ x => body }` (never `|x|`). When a closure is the last argument, place it as a same-line trailing closure (`rows.filter { r => r.score >= 80 }`). For zero-arg trailing calls, keep `()`: `retry() { refresh() }`. Inside `if`/`while`/`match`/`for` headers, wrap trailing-closure calls in parentheses.',
        ],
      },
      {
        kind: 'code',
        title: 'Trailing closures, arrow types, and Vec.drain_with',
        filename: 'src/closures.blood',
        code: `namespace app.closures

pub fn ordered(
    mut xs: Vec<u64>,
    cmp: (u64, u64) -> Ordering fails E,
) -> () fails E {
    xs.sort_by(cmp)?
}

pub fn has_high(xs: Vec<u64>) -> bool {
    // Parenthesize trailing-closure calls inside if / while / for headers
    if (xs.any { x => x >= 80 }) {
        return true
    }
    false
}

pub linear struct Ticket { priv id: u64 }
pub fn Ticket.new(id: u64) -> Ticket { Ticket { id } }
pub fn Ticket.finish(move t: Ticket) -> u64 { let Ticket { id } = move t; id }

pub fn drain_tickets() -> u64 {
    let q: Vec<Ticket> = Vec.new_linear<Ticket>()
    q.push_linear(Ticket.new(10))
    q.push_linear(Ticket.new(20))
    let total: u64 = 0
    Vec.drain_with(move q) { move t =>
        total += Ticket.finish(move t)
    }
    total
}

test "closures and drain_with" {
    let nums: Vec<u64> = [40, 95]
    assert has_high(nums)
    assert drain_tickets() == 30
}`,
        caption:
          'Arrow types use `A -> B` for a single read borrow, `(A, B) -> R` / `(mut T) -> R` / `(move T) -> R` otherwise, plus optional `from { f }` and `fails E`.',
        highlights: [
          { line: 5, note: 'fails E forwards any error raised inside the callback via ?.' },
          { line: 12, note: 'Parentheses keep the trailing closure unambiguously inside if.' },
          { line: 27, note: 'Vec.drain_with consumes a linear Vec and moves each item into the closure.' },
        ],
        verify: true,
      },
    ],
    quiz: [
      {
        kind: 'fix',
        id: 'q18-clos-1',
        prompt: 'Fix this snippet so it compiles without `second_class_closure` or legacy pipe syntax.',
        brokenCode: `pub fn has_big(xs: Vec<u64>) -> bool {
    let is_big = |x| x > 100
    if xs.any(is_big) {
        return true
    }
    false
}`,
        hint: 'Pass `{ x => x > 100 }` directly inside `if (xs.any { ... })`.',
        solutionCode: `pub fn has_big(xs: Vec<u64>) -> bool {
    if (xs.any { x => x > 100 }) {
        return true
    }
    false
}`,
        explanation:
          'Closures cannot be stored in locals. Inline `{ x => x > 100 }` directly and parenthesize the call in the `if` header.',
        errorCode: 'second_class_closure',
        mustInclude: ['=>', 'xs.any'],
        mustExclude: ['let is_big', '|x|'],
      },
      {
        kind: 'choice',
        id: 'q18-clos-2',
        prompt: 'Which syntax is the canonical zero-argument trailing closure call?',
        options: ['`retry { refresh() }`', '`retry() { refresh() }`', '`retry(|| refresh())`', '`retry(fn() { refresh() })`'],
        answerIndex: 1,
        explanation:
          'Zero-arg trailing closures keep empty `()` (`retry() { ... }`) so they are unambiguous from an eager block.',
      },
    ],
    challenge: {
      title: 'Filter scores and drain a linear Vec',
      goal: 'Fix `has_perfect` to inline a brace closure inside `if (...)`, and fix `close_all` to use `Vec.drain_with(move q) { move t => ... }`.',
      starterCode: `namespace challenge.closures

@derive(Copy, Eq)
pub struct Score { points: u64 }

pub linear struct Ticket { priv id: u64 }
pub fn Ticket.new(id: u64) -> Ticket { Ticket { id } }
pub fn Ticket.finish(move t: Ticket) -> u64 { let Ticket { id } = move t; id }

pub fn has_perfect(scores: Vec<Score>) -> bool {
    let ok = |s| s.points == 100
    if scores.any(ok) { return true }
    false
}

pub fn close_all(move q: Vec<Ticket>) -> u64 {
    let sum: u64 = 0
    for t in q {
        sum += Ticket.finish(move t)
    }
    sum
}

test "closures and linear drain" {
    let items: Vec<Score> = [Score { points: 50 }, Score { points: 100 }]
    assert has_perfect(items)
    let q: Vec<Ticket> = Vec.new_linear<Ticket>()
    q.push_linear(Ticket.new(4))
    q.push_linear(Ticket.new(6))
    assert close_all(move q) == 10
}`,
      solutionCode: `namespace challenge.closures

@derive(Copy, Eq)
pub struct Score { points: u64 }

pub linear struct Ticket { priv id: u64 }
pub fn Ticket.new(id: u64) -> Ticket { Ticket { id } }
pub fn Ticket.finish(move t: Ticket) -> u64 { let Ticket { id } = move t; id }

pub fn has_perfect(scores: Vec<Score>) -> bool {
    if (scores.any { s => s.points == 100 }) { return true }
    false
}

pub fn close_all(move q: Vec<Ticket>) -> u64 {
    let sum: u64 = 0
    Vec.drain_with(move q) { move t =>
        sum += Ticket.finish(move t)
    }
    sum
}

test "closures and linear drain" {
    let items: Vec<Score> = [Score { points: 50 }, Score { points: 100 }]
    assert has_perfect(items)
    let q: Vec<Ticket> = Vec.new_linear<Ticket>()
    q.push_linear(Ticket.new(4))
    q.push_linear(Ticket.new(6))
    assert close_all(move q) == 10
}`,
      cliCommand: 'blood test -k "closures and linear drain"',
      verifyHints: [
        'Inline `{ s => s.points == 100 }` inside `if (scores.any { ... })`.',
        'Replace `for t in q` with `Vec.drain_with(move q) { move t => ... }`.',
      ],
    },
  },

  // =========================================================================
  // Lesson 19: Generics, ?Discard & Traits
  // =========================================================================
  {
    id: 'core-generics-traits',
    track: 'core',
    moduleTitle: 'Module 5: Abstraction',
    order: 19,
    title: 'Generics, ?Discard & Traits',
    summary:
      'Write generic functions that accept linear types with <T: ?Discard>, understand structural traits vs operator traits, and replace blanket impls with generic helpers.',
    durationMin: 7,
    xp: 120,
    concepts: [
      'Discard / ?Discard',
      'structural traits',
      'std.Eq / std.Ord',
      'no blanket impls',
      'blanket_impl',
    ],
    sections: [
      {
        kind: 'prose',
        heading: 'Implicit Discard and structural traits',
        body: [
          'Generic functions, `impl` blocks, and `trait` definitions add an implicit `T: Discard` bound, which rejects linear arguments (`type_argument`). Add `<T: ?Discard>` when your generic function consumes `T` without dropping it. Data headers (`struct Box<T>`, `enum Option<T>`) already accept linear `T` by default.',
          'Traits like `std.Clone`, `Copy`, `Discard`, `Storable`, `Portable`, and `Shareable` are **structural** — computed automatically from a type\'s fields. Manual `impl` blocks for them are refused, and blanket `impl<T> Trait for T` is refused (`blanket_impl`) so packages can never collide silently.',
        ],
      },
      {
        kind: 'table',
        title: 'Generic & trait rules at a glance',
        headers: ['Construct', 'Behavior', 'Rule'],
        rows: [
          ['`fn f<T>(x: T)`', 'Implicit `T: Discard`', 'Add `<T: ?Discard>` to accept linear values.'],
          ['`struct Box<T>`', 'No implicit `Discard`', 'Already accepts linear `T`; write `<T: Discard>` to opt in.'],
          ['`std.Eq` / `std.Ord`', 'Only operator traits', 'Drive `== !=` and `< <= > >=`. Arithmetic is never overloaded.'],
          ['`impl<T> Trait for T`', 'Refused (`blanket_impl`)', 'Write a generic helper `pub fn helper<T: Bound>(x: T)` instead.'],
        ],
      },
      {
        kind: 'compare',
        title: 'Replacing a blanket impl with a generic helper',
        avoidLabel: 'Refused (blanket_impl)',
        avoid: `impl<T: std.Show> Tag for T {
    fn tag(x: T) -> str { std.text.show(x) }
}`,
        preferLabel: 'Prefer (generic helper)',
        prefer: `pub fn tag_value<T: std.Show>(x: T) -> str {
    std.text.show(x)
}`,
        note: 'Concrete generic impls like `impl<T> Trait for Vec<T>` are allowed; only bare `for T` blankets are rejected.',
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'q19-gen-1',
        prompt: 'Which generic signature accepts a `linear` handle such as `Ticket`?',
        options: [
          '`fn pass<T>(move x: T) -> T`',
          '`fn pass<T: ?Discard>(move x: T) -> T`',
          '`fn pass<T: Discard>(move x: T) -> T`',
          '`fn pass<T: Copy>(move x: T) -> T`',
        ],
        answerIndex: 1,
        explanation:
          'Plain `<T>` on a function implies `T: Discard`, rejecting linear values. `<T: ?Discard>` relaxes that bound.',
        errorCode: 'type_argument',
      },
      {
        kind: 'choice',
        id: 'q19-gen-2',
        prompt: 'Why does `impl<T: std.Show> MyTrait for T` fail with `blanket_impl`?',
        options: [
          '`std.Show` cannot be used as a bound.',
          'Blood forbids catch-all `for T` blanket impls to prevent cross-package coherence collisions.',
          'Traits cannot be implemented for generic types at all.',
          'You must add `@derive(MyTrait)`.',
        ],
        answerIndex: 1,
        explanation:
          'Forbidding blanket `for T` impls keeps trait resolution local. Write a generic helper function or a default trait method instead.',
        errorCode: 'blanket_impl',
      },
    ],
    challenge: {
      title: 'Accept linear values with ?Discard',
      goal: 'Fix `pass_or_wrap` to accept linear values using `<T: ?Discard>`, and write `format_any<T: std.Show>(x: T) -> str` calling `std.text.show(x)`.',
      starterCode: `namespace challenge.generics

pub linear struct Token { priv id: u64 }
pub fn Token.new(id: u64) -> Token { Token { id } }
pub fn Token.drop_id(move t: Token) -> u64 { let Token { id } = move t; id }

pub fn pass_or_wrap<T>(move x: T) -> Option<T> {
    .Some(x)
}

// TODO: pub fn format_any<T: std.Show>(x: T) -> str

test "generic linear wrap and show" {
    let opt = pass_or_wrap(Token.new(7))
    if move opt is .Some(t) {
        assert Token.drop_id(move t) == 7
    }
    assert format_any(42u64) == "42"
}`,
      solutionCode: `namespace challenge.generics

pub linear struct Token { priv id: u64 }
pub fn Token.new(id: u64) -> Token { Token { id } }
pub fn Token.drop_id(move t: Token) -> u64 { let Token { id } = move t; id }

pub fn pass_or_wrap<T: ?Discard>(move x: T) -> Option<T> {
    .Some(x)
}

pub fn format_any<T: std.Show>(x: T) -> str {
    std.text.show(x)
}

test "generic linear wrap and show" {
    let opt = pass_or_wrap(Token.new(7))
    if move opt is .Some(t) {
        assert Token.drop_id(move t) == 7
    }
    assert format_any(42u64) == "42"
}`,
      cliCommand: 'blood test -k "generic linear wrap"',
      verifyHints: [
        'Change `<T>` to `<T: ?Discard>` on `pass_or_wrap`.',
        'Call `std.text.show(x)` inside `format_any<T: std.Show>(x: T) -> str`.',
      ],
    },
  },

  // =========================================================================
  // Lesson 20: Refinement Types & Contracts
  // =========================================================================
  {
    id: 'core-refinements-contracts',
    track: 'core',
    moduleTitle: 'Module 6: Verification & Concurrency',
    order: 20,
    title: 'Refinement Types & Contracts',
    summary:
      'Encode domain invariants directly in types with where refinements, validate fallibly with T.check(n), and add requires/ensures function contracts.',
    durationMin: 7,
    xp: 130,
    concepts: [
      'where refinements',
      'T.check(n)',
      'requires',
      'ensures { r => ... }',
      'requires_violation',
      'ensures_violation',
    ],
    sections: [
      {
        kind: 'prose',
        heading: 'Invariants checked by the compiler and runtime',
        body: [
          'A `where` refinement narrows a base type with a predicate: `pub type Month = u8 where self >= 1 && self <= 12`. Over unsigned types, Blood proves literals and branch-guarded values statically. For untrusted inputs, `Month.check(n)` returns `Option<Month>` safely, while `Month(n)` checks and traps if out of range.',
          'Free functions also accept pure entry and exit contracts: `requires cond` and `ensures { r => cond }`. A broken `requires` traps with `requires_violation` blaming the **caller**; a broken `ensures` (skipped on `fail`) traps with `ensures_violation` blaming the **callee**.',
        ],
      },
      {
        kind: 'code',
        title: 'Refinement type and requires/ensures contracts',
        filename: 'src/contracts.blood',
        code: `namespace app.contracts

pub type Month = u8 where self >= 1 && self <= 12

pub fn parse_month(n: u8) -> Option<Month> {
    Month.check(n)
}

pub fn clamp_step(x: u64, cap: u64) -> u64
    requires cap > 0
    ensures { r => r <= cap }
{
    if x > cap { cap } else { x }
}

test "refinements and contracts" {
    assert parse_month(0) is .None
    assert parse_month(12) is .Some(_)
    assert clamp_step(50, 10) == 10
}`,
        caption:
          'Notice `ensures` uses brace closure syntax `{ r => ... }` (never `|r|`). Both contracts also feed Blood\'s bounds prover.',
        highlights: [
          { line: 3, note: 'Refinement type narrows u8 to 1..=12 right in the type system.' },
          { line: 6, note: 'Month.check(n) returns Option<Month> instead of trapping.' },
          { line: 10, note: 'requires blames the caller; ensures blames the callee.' },
        ],
        verify: true,
      },
      {
        kind: 'lab',
        labId: 'refinement-sim',
        title: 'Refinement type prover lab',
        caption: 'Test unsigned ranges, if guards, Month(n), and Month.check(n) to see static proofs vs runtime checks.',
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'q20-ref-1',
        prompt: 'Who is blamed when a `requires` contract fails versus when an `ensures` contract fails?',
        options: [
          'Both blame the callee.',
          '`requires_violation` blames the caller; `ensures_violation` blames the callee.',
          '`requires_violation` blames the callee; `ensures_violation` blames the caller.',
          'Both return `.None`.',
        ],
        answerIndex: 1,
        explanation:
          'Callers must satisfy `requires` (`requires_violation` points at the call site), and callees must satisfy `ensures` on normal return (`ensures_violation`).',
      },
      {
        kind: 'fix',
        id: 'q20-ref-2',
        prompt: 'Fix the legacy pipe syntax on `ensures`.',
        brokenCode: `pub fn at_most(x: u64, cap: u64) -> u64
    ensures |r| r <= cap
{
    if x > cap { cap } else { x }
}`,
        hint: 'Use brace closure syntax `{ r => r <= cap }`.',
        solutionCode: `pub fn at_most(x: u64, cap: u64) -> u64
    ensures { r => r <= cap }
{
    if x > cap { cap } else { x }
}`,
        explanation:
          '`ensures` uses Blood\'s brace closure syntax `{ r => ... }`.',
        errorCode: 'old_syntax',
        mustInclude: ['ensures { r =>'],
        mustExclude: ['ensures |r|'],
      },
    ],
    challenge: {
      title: 'Define Percent and a contracted clamp',
      goal: 'Define `pub type Percent = u8 where self <= 100`, write `to_percent(n: u8) -> Option<Percent>` with `Percent.check(n)`, and fix `clamp_u64` to use `ensures { r => r <= cap }`.',
      starterCode: `namespace challenge.contracts

// TODO: pub type Percent = u8 where self <= 100

pub fn to_percent(n: u8) -> Option<Percent> {
    // TODO: Percent.check(n)
    .None
}

pub fn clamp_u64(x: u64, cap: u64) -> u64
    requires cap > 0
    ensures |r| r <= cap
{
    if x > cap { cap } else { x }
}

test "percent and clamp" {
    assert to_percent(101) is .None
    assert to_percent(50) is .Some(_)
    assert clamp_u64(99, 10) == 10
}`,
      solutionCode: `namespace challenge.contracts

pub type Percent = u8 where self <= 100

pub fn to_percent(n: u8) -> Option<Percent> {
    Percent.check(n)
}

pub fn clamp_u64(x: u64, cap: u64) -> u64
    requires cap > 0
    ensures { r => r <= cap }
{
    if x > cap { cap } else { x }
}

test "percent and clamp" {
    assert to_percent(101) is .None
    assert to_percent(50) is .Some(_)
    assert clamp_u64(99, 10) == 10
}`,
      cliCommand: 'blood test -k "percent and clamp"',
      verifyHints: [
        'Declare `pub type Percent = u8 where self <= 100`.',
        'Replace `ensures |r| r <= cap` with `ensures { r => r <= cap }`.',
      ],
    },
  },

  // =========================================================================
  // Lesson 21: Seeded Tests, Fuzzing & pkg/verify
  // =========================================================================
  {
    id: 'core-testing-verify',
    track: 'core',
    moduleTitle: 'Module 6: Verification & Concurrency',
    order: 21,
    title: 'Seeded Tests, Fuzzing & pkg/verify',
    summary:
      'Hunt edge cases with seeded tests, timed VM fuzzing, replay tokens, and shrinking property and state-machine tests in pkg/verify.',
    durationMin: 7,
    xp: 130,
    concepts: [
      'blood test --seeds',
      '--fuzz & --replay',
      '--trace',
      'verify.property',
      'verify.spec & Proof<A>',
    ],
    sections: [
      {
        kind: 'prose',
        heading: 'Deterministic testing, fuzzing, and shrinking',
        body: [
          'Beyond single-input unit tests, Blood\'s runner supports seeded tests (`test "rt" (seed: u64) { ... }`), timed VM fuzzing (`--fuzz 5s`), and exact failure replay tokens (`--replay bt1_...`). Pass `--trace TEST --seed S` to print the verdict, call frames, and last 256 events.',
          'For property-based testing and finite-state models, add `pkg/verify`. `verify.property(seed:, trials:) { mut t => ... }` draws values from a shrinking tape (`t.draw<T>()`, `t.pick(n)`, `t.uint_span(lo, hi)`), and `verify.spec<M, S, A>(model).try_explore()` checks state-machine invariants and returns a `Proof<A>`.',
        ],
      },
      {
        kind: 'table',
        title: 'Essential `blood test` verification flags',
        headers: ['Flag / API', 'What it does'],
        rows: [
          ['`blood test --seeds 0:100`', 'Sweeps 100 seeds for seeded tests.'],
          ['`blood test --fuzz 5s`', 'Runs timed VM search and prints a `bt1_` replay token on failure.'],
          ['`blood test --trace TEST --seed S`', 'Replays one VM case with verdict, frames, and last 256 events.'],
          ['`blood test --engine vm|native`', 'Selects VM (needed for tape/fibers) or native execution.'],
          ['`verify.property(seed:, trials:)`', 'Runs shrinking property checks with a mutable tape `mut t`.'],
        ],
      },
      {
        kind: 'code',
        title: 'Shrinking property test with pkg/verify',
        filename: 'src/verify_demo.blood',
        code: `namespace app.verify_demo

@overflow(wrap)
pub fn zigzag_encode(x: u64) -> u64 { (x << 1) ^ (0 - (x >> 63)) }

@overflow(wrap)
pub fn zigzag_decode(z: u64) -> u64 { (z >> 1) ^ (0 - (z & 1)) }

test "zigzag round-trips across 200 trials" {
    verify.property(seed: 494, trials: 200) { mut t =>
        let bits = t.draw<u64>()
        zigzag_decode(zigzag_encode(bits)) == bits
    }
}`,
        caption:
          'Pass `mut t =>` so the tape advances on each draw. On failure, `pkg/verify` automatically shrinks `bits` to the smallest counterexample.',
        highlights: [
          { line: 3, note: '@overflow(wrap) opts into intentional two\'s-complement wrapping.' },
          { line: 10, note: 'Seeded property test is 100% reproducible across machines.' },
        ],
        verify: true,
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'q21-ver-1',
        prompt: 'Which CLI command replays a single VM test case and prints call frames and the last 256 events?',
        options: [
          '`blood check --trace`',
          '`blood test --trace TEST --seed S`',
          '`blood lint --replay`',
          '`blood build --fuzz`',
        ],
        answerIndex: 1,
        explanation:
          '`blood test --trace TEST --seed S` runs a single VM case with full trace diagnostics.',
      },
      {
        kind: 'choice',
        id: 'q21-ver-2',
        prompt: 'Why does `verify.property` bind `{ mut t => ... }` instead of `{ t => ... }`?',
        options: [
          'Because `t.draw<T>()` mutates the tape cursor as it draws random bytes.',
          'Because closures always require `mut`.',
          'Because `t` is a `linear struct`.',
          'To enable multithreading.',
        ],
        answerIndex: 0,
        explanation:
          'Each `draw` advances the tape cursor, so `t` must be borrowed exclusively with `mut t`.',
      },
    ],
    challenge: {
      title: 'Write a seeded round-trip test',
      goal: 'Implement `swap_roundtrip(x: u64) -> u64` using `x.swap_bytes().swap_bytes()` and verify it inside a seeded test `test "swap_bytes round-trips" (seed: u64)`.',
      starterCode: `namespace challenge.verify

pub fn swap_roundtrip(x: u64) -> u64 {
    // TODO: swap bytes twice
    0
}

test "swap_bytes round-trips" (seed: u64) {
    assert swap_roundtrip(seed) == seed
}`,
      solutionCode: `namespace challenge.verify

pub fn swap_roundtrip(x: u64) -> u64 {
    x.swap_bytes().swap_bytes()
}

test "swap_bytes round-trips" (seed: u64) {
    assert swap_roundtrip(seed) == seed
}`,
      cliCommand: 'blood test --seeds 0:50 -k "swap_bytes round-trips"',
      verifyHints: [
        'Call `x.swap_bytes().swap_bytes()` (from `std.bits`, introduced in Lesson 3).',
        'Run with `--seeds 0:50` to sweep 50 different `u64` inputs automatically.',
      ],
    },
  },

  // =========================================================================
  // Lesson 22: Structured Concurrency & Sync Primitives
  // =========================================================================
  {
    id: 'core-concurrency',
    track: 'core',
    moduleTitle: 'Module 6: Verification & Concurrency',
    order: 22,
    title: 'Structured Concurrency & Sync Primitives',
    summary:
      'Coordinate bounded parallel work with scope, fork, all, race_ok, par_map, Shared<T>, Atomic, Mutex, and linear Channel<T> — tested deterministically on VM fibers.',
    durationMin: 8,
    xp: 160,
    concepts: [
      'std.tasks.Tasks',
      'Tasks.Deterministic',
      'scope / fork / Task.join_ok',
      'all / race_ok / par_map',
      'Shared<T> & release_with',
      'Atomic / Mutex / Channel',
    ],
    sections: [
      {
        kind: 'prose',
        heading: 'Structured concurrency with linear Task handles',
        body: [
          'Concurrent functions declare `needs { std.tasks.Tasks }`. Roots pick `std.tasks.PoolTasks` for real OS threads, while tests pick `std.tasks.Tasks.Deterministic` for reproducible VM fibers (optionally with `std.tasks.SimClock`).',
          'Inside `scope { ... }`, `fork { expr }` returns a **linear** `Task<T, E>` that must be awaited (`Task.join(move t)` or `Task.join_ok(move t)`) before the scope exits. For common patterns, reach for `all { ... }`, `race_ok { ... }`, `with_timeout(d) { ... }`, or CPU data-parallel `std.tasks.par_map`.',
        ],
      },
      {
        kind: 'prose',
        heading: 'Sharing state safely: Atomic, Mutex, Channel & Shared',
        body: [
          'Use `std.sync.Atomic<T>` for lock-free counters, `std.sync.Mutex<T>` for inline mutex-guarded values (`m.with { mut v => ... }`), and linear `std.sync.Channel<T>` for bounded MPMC queues (close it to wake waiters, then `Channel.release(move ch)`).',
          'When tasks need explicit shared ownership across threads, `std.sync.Shared<T>` provides linear atomic reference counting: call `x.share()` inside `fork { ... }`, and consume every handle with `Shared.release(move s)` (or `Shared.release_with(move s) { move v => ... }` for linear payloads).',
        ],
      },
      {
        kind: 'code',
        title: 'Scoped tasks, par_map, Mutex, Atomic, and Channel',
        filename: 'src/concurrency.blood',
        code: `namespace app.conc

pub fn fan_out(a: u64, b: u64) -> u64 needs { std.tasks.Tasks } {
    scope {
        let t1 = fork { a * 2 }
        let t2 = fork { b * 3 }
        Task.join_ok(move t1) + Task.join_ok(move t2)
    }
}

pub fn parallel_squares(xs: Vec<u64>) -> Vec<u64> needs { std.tasks.Tasks } {
    std.tasks.par_map(xs) { x => x * x }
}

pub fn sync_demo() -> u64 {
    let counter: Atomic<u64> = Atomic.new(0)
    counter.fetch_add(1, std.sync.Ordering.Relaxed)

    let total: Mutex<u64> = Mutex.new(0)
    total.with { mut v =>
        v += counter.load(std.sync.Ordering.Acquire)
    }

    let ch: std.sync.Channel<u64> = std.sync.Channel.new(2)
    let item: u64 = 42
    let _ = ch.try_send(move item)
    let got = try { ch.recv()? } catch { std.sync.ChannelClosed { .. } => 0 }
    std.sync.Channel.close(ch)
    std.sync.Channel.release(move ch)

    Mutex.into_inner(move total) + got
}

test "deterministic fiber test" {
    provide { std.tasks.Tasks.Deterministic } {
        assert fan_out(3, 4) == 18
        assert sync_demo() == 43
    }
}`,
        caption:
          'Every `Task` and `Channel` is linear, so leaked tasks and unclosed channels are caught at compile time.',
        highlights: [
          { line: 5, note: 'fork yields a linear Task<T, E> that must be joined or cancelled.' },
          { line: 12, note: 'par_map preserves input order across worker threads.' },
          { line: 28, note: 'Close the channel, then release(move ch) to consume the linear handle.' },
          { line: 35, note: 'Tasks.Deterministic runs fibers reproducibly on the VM engine.' },
        ],
        verify: true,
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'q22-conc-1',
        prompt: 'Which `std.tasks.Tasks` layer provides reproducible single-threaded fiber scheduling inside tests?',
        options: [
          '`std.tasks.PoolTasks`',
          '`std.tasks.Tasks.Deterministic`',
          '`std.sys.Clock.Fixed`',
          '`std.mem.Arena`',
        ],
        answerIndex: 1,
        explanation:
          '`std.tasks.Tasks.Deterministic` runs tasks as deterministic VM fibers.',
      },
      {
        kind: 'choice',
        id: 'q22-conc-2',
        prompt: 'Which method cleans up a `Shared<T>` when `T` itself is a `linear` resource?',
        options: [
          '`Shared.release(move s)`',
          '`Shared.release_with(move s) { move v => ... }`',
          '`s.clone()`',
          '`Channel.release(move s)`',
        ],
        answerIndex: 1,
        explanation:
          '`Shared.release_with` accepts a cleanup closure that consumes `move v` when the last atomic reference exits.',
      },
    ],
    challenge: {
      title: 'Join a linear Task and release a Channel',
      goal: 'Fix `pick_first` to consume `t` with `Task.join_ok(move t)`, and fix the deterministic fiber test to close and release `ch`.',
      starterCode: `namespace challenge.conc

pub fn pick_first() -> u64 needs { std.tasks.Tasks } {
    scope {
        let t = fork { race_ok { 42, 99 } }
        42
    }
}

test "deterministic task and channel" {
    provide { std.tasks.Tasks.Deterministic } {
        assert pick_first() >= 42
        let ch: std.sync.Channel<u64> = std.sync.Channel.new(1)
        let msg: u64 = 9
        let _ = ch.try_send(move msg)
        assert ch.try_recv() is .Ok(9)
    }
}`,
      solutionCode: `namespace challenge.conc

pub fn pick_first() -> u64 needs { std.tasks.Tasks } {
    scope {
        let t = fork { race_ok { 42u64, 99u64 } }
        std.tasks.Task.join_ok(move t)
    }
}

test "deterministic task and channel" {
    provide { std.tasks.Tasks.Deterministic } {
        assert pick_first() >= 42
        let ch: std.sync.Channel<u64> = std.sync.Channel.new(1)
        let msg: u64 = 9
        let _ = ch.try_send(move msg)
        assert ch.try_recv() is .Ok(9)
        std.sync.Channel.close(ch)
        std.sync.Channel.release(move ch)
    }
}`,
      cliCommand: 'blood test --engine vm -k "deterministic task"',
      verifyHints: [
        'Consume `t` with `std.tasks.Task.join_ok(move t)` inside `scope`.',
        'Add `std.sync.Channel.close(ch)` and `std.sync.Channel.release(move ch)` at the end of the test.',
      ],
    },
  },
]
