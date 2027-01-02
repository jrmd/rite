import type { CheatEntry, DiagnosticEntry } from '../types/curriculum'

export interface RustVsBloodEntry {
  title: string
  concept: string
  rust: string
  blood: string
  note: string
}

export interface PkgCategory {
  category: string
  packages: { name: string; desc: string }[]
}

export const DIAGNOSTICS: DiagnosticEntry[] = [
  // Ownership (10)
  {
    code: 'use_after_move',
    category: 'ownership',
    meaning: 'A value was read, borrowed, or moved again after ownership had already been transferred out of it.',
    fix: 'Move the value only once, reorder the read before the move, or call .clone() when two independent owners are actually needed.',
    example: `let b = move a
let n = a.len() // error: use_after_move (a was moved into b)`,
  },
  {
    code: 'live_view',
    category: 'ownership',
    meaning: 'A write or move conflicts with an active borrow (view) of the same storage.',
    fix: 'Finish using the view before mutating, bind .clone() if you need an owned snapshot, or restructure the helper to take mut.',
    example: `let head: Option<view str> = items.get_view(0)
items.push("next") // error: live_view while head borrows items
dbg(head)`,
  },
  {
    code: 'view_escapes',
    category: 'ownership',
    meaning: 'A borrowed view is stored, returned, or passed somewhere where it could outlive the value that owns the backing memory.',
    fix: 'Return an owned value with .to_owned() or .clone(), or declare -> view T so the caller keeps the lender alive.',
    example: `pub fn bad(s: str) -> view str {
    let local = s.clone()
    local[0..3] // error: view_escapes (local drops on return)
}`,
  },
  {
    code: 'moved_read_param',
    category: 'ownership',
    meaning: 'A function attempted to store, return, or pass along as owned a parameter that was only borrowed for reading.',
    fix: 'Mark the parameter move when the callee should take ownership, or return a copy via .clone() / a borrowed view.',
    example: `pub fn take_name(name: str) -> str {
    name // error: moved_read_param; write (move name: str) or name.clone()
}`,
  },
  {
    code: 'linear_not_consumed',
    category: 'ownership',
    meaning: 'A linear value reached the end of its scope or a branch exit without being consumed by a sink function or returned.',
    fix: 'Close, release, or move the linear handle along every control-flow path, including early returns and error branches.',
    example: `let fd = std.sys.Fs.open(path, how)?
// error: linear_not_consumed if fd is never passed to Fs.close(move fd)`,
  },
  {
    code: 'linear_copy',
    category: 'ownership',
    meaning: 'Code tried to duplicate a linear value implicitly or through a copy operation, which would break its exactly-once consumption guarantee.',
    fix: 'Pass the linear handle by move and consume it once. For shared handles like Shared<T>, call the explicit .share() method.',
    example: `let a = make_token()
let b = a
use_token(move a) // error: linear_copy (linear values cannot have two owners)`,
  },
  {
    code: 'aliased_loop_source',
    category: 'ownership',
    meaning: 'The collection being iterated by a for loop is mutated, reassigned, or passed mut inside the loop body.',
    fix: 'Iterate by index (for i in 0..xs.len()), iterate a snapshot, or drain with while (try xs.pop()).ok() is .Some(x).',
    example: `for x in xs {
    xs.push(x) // error: aliased_loop_source
}`,
  },
  {
    code: 'region_escape_return',
    category: 'ownership',
    meaning: 'A slice or view backed by a provide { std.mem.Arena } block is returned outside the block that owns the arena.',
    fix: 'Consume the arena slice inside the provide block and return an owned scalar, struct, Vec, or str instead.',
    example: `provide { std.mem.Arena } {
    let scratch: [u8] = arena_bytes()
    scratch // error: region_escape_return
}`,
  },
  {
    code: 'mut_place_empty',
    category: 'ownership',
    meaning: 'A mutable place (local, field, or mut parameter) was moved out of and left empty when read again or when exiting the function.',
    fix: 'Refill the place with a new value before the next read and on every exit path, or swap with std.mem.replace.',
    example: `pub fn take_and_forget(mut slot: str) -> str {
    move slot // error: mut_place_empty on exit; refill with slot = ""
}`,
  },
  {
    code: 'move_from_index',
    category: 'ownership',
    meaning: 'Moving a value directly out of an indexed slot like v[i] would leave a hole in contiguous buffer storage.',
    fix: 'Borrow it, copy a Copy element, or swap a replacement in using std.Vec.take, std.Vec.replace, or std.mem.replace.',
    example: `let item = move xs[i] // error: move_from_index
// fix: let item = xs.take(i)?`,
  },

  // Effects (8)
  {
    code: 'unhandled_failure',
    category: 'effects',
    meaning: 'A call or try block can raise a typed failure that the enclosing function neither catches nor lists in its fails clause.',
    fix: 'Handle the error with catch { E { .. } => ... }, convert it with ?? or .ok(), or add the error type to fails { ... }.',
    example: `pub fn read_cfg(p: str) -> str needs { std.sys.Fs } {
    std.sys.Fs.read_text(p)? // error: unhandled_failure (IoError, Malformed)
}`,
  },
  {
    code: 'undeclared_failure',
    category: 'effects',
    meaning: 'A fail expression raises an error type that does not appear in the function signature fails { ... } set.',
    fix: 'Add that error type to the function signature fails { ... } clause, or catch and map it to an error already declared.',
    example: `pub fn check_pos(n: i64) -> i64 {
    if n < 0 { fail .NotFound } // error: undeclared_failure
}`,
  },
  {
    code: 'service_wiring',
    category: 'effects',
    meaning: 'A call requires a service with no provider in scope, or a provide block tries to wire a capability the enclosing function cannot hold.',
    fix: 'Add the missing service to the function needs { ... } clause, or install the layer at a root (main or a test block).',
    example: `pub fn run() {
    let _ = std.sys.Env.var("HOME") // error: service_wiring (needs std.sys.Env)
}`,
  },
  {
    code: 'missing_provider',
    category: 'effects',
    meaning: 'A layer installed inside provide { ... } itself depends on another service that nothing in scope provides.',
    fix: 'Add a layer for the required dependency in the same provide { ... } block, or declare it in needs and provide it one level up.',
    example: `provide { AppService.Live } {
    // error: missing_provider if AppService.Live needs std.sys.Clock
    work()
}`,
  },
  {
    code: 'ambiguous_provider',
    category: 'effects',
    meaning: 'Two providers in the same scope supply the same service, so the checker cannot pick one unambiguously.',
    fix: 'Remove the duplicate provider or narrow the inner scope so exactly one layer supplies each service.',
    example: `provide { std.sys.Clock = LayerA, std.sys.Clock = LayerB } {
    run() // error: ambiguous_provider
}`,
  },
  {
    code: 'provider_cycle',
    category: 'effects',
    meaning: 'Two or more service providers depend on each other in a cycle, so initialization order cannot be resolved.',
    fix: 'Extract the shared state into a lower-level service or pass pure data so the layer dependency graph is acyclic.',
    example: `// ServiceA.Live needs ServiceB, and ServiceB.Live needs ServiceA
// error: provider_cycle`,
  },
  {
    code: 'layer_captures_borrow',
    category: 'effects',
    meaning: 'A layer wired inside provide { ... } tries to capture a borrowed local value (such as a mut borrow) rather than owning its state.',
    fix: 'Give the layer an owned value (via move or .clone()), or hold shared mutable state inside a service operation parameter.',
    example: `let log: Vec<str> = []
provide { Recorder.from_ref(mut log) } { // error: layer_captures_borrow
    run()
}`,
  },
  {
    code: 'jump_out_of_defer',
    category: 'effects',
    meaning: 'Control flow tried to exit a defer block early with return, break, continue, fail, or ? propagation.',
    fix: 'Let the defer body fall through normally. Guard fallible cleanup with try { ... } catch { ... } inside the defer.',
    example: `defer {
    std.sys.Fs.close(move fd)? // error: jump_out_of_defer
}`,
  },

  // Syntax (5)
  {
    code: 'old_syntax',
    category: 'syntax',
    meaning: 'The parser saw a retired Blood form such as let mut, as casts, copy struct, recur, or region.',
    fix: 'Switch to the current 0.0.30 form named in the diagnostic (let without mut, .to_u64(), @derive(Copy), continue(...), provide { std.mem.Arena }).',
    example: `let mut i: u64 = 0 // error: old_syntax; write: let i: u64 = 0`,
  },
  {
    code: 'unbound_name',
    category: 'syntax',
    meaning: 'An identifier or expression name is not declared in scope, is private outside its home, or uses a bare variant like Some(x) in expression position.',
    fix: 'Fix the spelling (check the did-you-mean hint), qualify the full namespace path, or add a leading dot (.Some(x), .None).',
    example: `let x: Option<u64> = Some(42) // error: unbound_name; write .Some(42)`,
  },
  {
    code: 'syntax_error',
    category: 'syntax',
    meaning: 'The parser could not read the tokens. Common causes include /* */ block comments, legacy keywords like region/recur as identifiers, or unparenthesized trailing closures in headers.',
    fix: 'Use // or /// comments only, escape reserved words as r#region / r#recur, and parenthesize closure calls inside if, while, or for headers.',
    example: `/* comment */ // error: syntax_error; Blood only accepts // and ///`,
  },
  {
    code: 'duplicate_definition',
    category: 'syntax',
    meaning: 'Two definitions in the same package and namespace claim the same name, even across different files or visibilities.',
    fix: 'Rename or delete one definition. Associated names like Left.get and Right.get are distinct, so companion methods can avoid collisions.',
    example: `priv fn helper() -> u64 { 1 }
pub fn helper() -> u64 { 2 } // error: duplicate_definition`,
  },
  {
    code: 'second_class_closure',
    category: 'syntax',
    meaning: 'A closure literal was stored in a let binding or struct field instead of being passed directly to a call.',
    fix: 'Pass the closure literal inline at the call site, or lift the logic into a named fn. Inside fork { ... }, move closure calls into a named helper.',
    example: `let keep = { x => x > 0 } // error: second_class_closure
xs.filter { x => x > 0 }   // ok`,
  },

  // Types (6)
  {
    code: 'type_mismatch',
    category: 'types',
    meaning: 'Two expressions or a value and its slot disagree on type, including unproved refined where types.',
    fix: 'Align both sides to one type using explicit conversions like .to_u64(), or guard/validate refined types with T.check(n).',
    example: `let n: u64 = 10
let x: i64 = n // error: type_mismatch; write n.to_i64()`,
  },
  {
    code: 'untyped_literal',
    category: 'types',
    meaning: 'A bare numeric literal has no expected type from its binding, parameter slot, operand, or suffix.',
    fix: 'Annotate the binding (let x: u64 = 5) or attach a suffix on the literal (5u64) once at the root.',
    example: `let x = 5 // error: untyped_literal when nothing downstream fixes x
let x: u64 = 5 // ok`,
  },
  {
    code: 'non_exhaustive_match',
    category: 'types',
    meaning: 'A match expression does not handle every variant or value case of the scrutinee type.',
    fix: 'Add arms for the missing variants or add a wildcard _ => ... arm when a fallback is genuinely intended.',
    example: `match opt {
    .Some(v) => v
    // error: non_exhaustive_match (missing .None)
}`,
  },
  {
    code: 'derive_attr',
    category: 'types',
    meaning: 'A @derive attribute requested a trait derivation that the deriver refuses for this type shape.',
    fix: 'Read the specific reason in the message; remove unsupported derives (for example Clone or std.Clone where not allowed) or write a manual impl.',
    example: `@derive(Copy, Eq)
pub struct Point { x: i32, y: i32 } // ok: all fields are Copy and Eq`,
  },
  {
    code: 'invalid_copy',
    category: 'types',
    meaning: 'A @derive(Copy) type declares a field that owns heap storage or cannot be bitwise-copied (such as str, buf<T>, or Vec<T>).',
    fix: 'Remove Copy from @derive so the type stays affine (move or .clone()), or replace the field with a Copy scalar/array.',
    example: `@derive(Copy)
pub struct Label { text: str } // error: invalid_copy (str is not Copy)`,
  },
  {
    code: 'contract_violation_static',
    category: 'types',
    meaning: 'A compile-time check found a trivially broken unsigned requires bound, disjoint unsigned where range, or mut/move inside a contract clause.',
    fix: 'Keep requires and ensures clauses pure and read-only, and align the literal or range with the contract law.',
    example: `pub fn pct(n: u64) -> u64 requires n <= 100 { n }
let _ = pct(150) // error: contract_violation_static`,
  },

  // Runtime (4)
  {
    code: 'bounds_check',
    category: 'runtime',
    meaning: 'An indexed read or write (v[i], xs[i]) accessed an offset at or past the slice or buffer length at runtime.',
    fix: 'Validate i < v.len() before indexing, or use v.get_view(i) (returns Option<view T>) when absence is expected.',
    example: `match v.get_view(i) {
    .Some(item) => dbg(item),
    .None => (),
}`,
  },
  {
    code: 'integer_overflow',
    category: 'runtime',
    meaning: 'Arithmetic (+, -, *, unary -) overflowed its integer type. Blood checks overflow by default in both dev and release builds.',
    fix: 'Use a wider type, call checked_add / wrapping_add per operation, or opt a function into @overflow(wrap) only when wrapping is intended.',
    example: `let sum = a.wrapping_add(b) // explicit wrapping arithmetic`,
  },
  {
    code: 'requires_violation',
    category: 'runtime',
    meaning: 'A runtime requires precondition on a free function evaluated to false at a call site. Blood blames the caller.',
    fix: 'Validate inputs before calling the function, or return an error/Option when invalid arguments are expected at runtime.',
    example: `pub fn take_half(n: u64) -> u64 requires n % 2 == 0 { n / 2 }`,
  },
  {
    code: 'heap_budget_exceeded',
    category: 'runtime',
    meaning: 'Execution exceeded the function max_heap_allocs budget (for instance @budget(max_heap_allocs: 0) in a zero-alloc test wrapper).',
    fix: 'Reuse buffers with .clear(), borrow with .get_view() instead of .get(), or move the @budget attribute onto a private test wrapper around the hot path.',
    example: `@budget(max_heap_allocs: 0)
test "tick allocates nothing" {
    step(mut world)
}`,
  },

  // Lint (2)
  {
    code: 'unwired_export',
    category: 'lint',
    meaning: 'In a binary package, blood lint flagged a bare or pub helper function that is only reachable from tests.',
    fix: 'Mark package-local test helpers priv fn so they stay hidden from the public binary surface.',
    example: `priv fn make_fixture() -> u64 { 42 }`,
  },
  {
    code: 'assertless_test',
    category: 'lint',
    meaning: 'A test block contains no assert, fail, ?, or call to a helper prefixed with assert/expect/check/verify.',
    fix: 'Assert the real postcondition inside the test body, or name cross-file verification helpers with an assert/expect/check/verify prefix.',
    example: `test "adds cleanly" {
    assert add(2, 3) == 5
}`,
  },
]

export const CHEATSHEET: CheatEntry[] = [
  // Syntax (6)
  {
    topic: 'Mutable local',
    category: 'syntax',
    write: 'let i: u64 = 0; i += 1',
    not: 'let mut i: u64 = 0',
    note: 'Locals are mutable by default until borrowed. mut is only for parameters and call sites.',
  },
  {
    topic: 'Stateful loop',
    category: 'syntax',
    write: 'loop (i: u64 = 0) { continue(i + 1) }',
    not: 'recur(i + 1)',
    note: 'State variables live in the loop header and advance via continue(...). No tail-call guarantee on recursion.',
  },
  {
    topic: 'Numeric & char literals',
    category: 'syntax',
    write: "x + 1, '\\n', 16_777_216",
    not: 'x + 1u64, 10u8, b\'x\'',
    note: 'Omit suffixes whenever the slot or operand fixes the type. Char literals adapt to u8/u32 slots.',
  },
  {
    topic: 'Variant construction',
    category: 'syntax',
    write: '.Some(x), .None, .Ok(v), .Err(e)',
    not: 'Option.Some { value: x }, Some(x)',
    note: 'Bare Some/None are unbound in expression position. Rule P prime puts sole named fields at position 0.',
  },
  {
    topic: 'Brace closures',
    category: 'syntax',
    write: 'xs.filter { x => x > 0 }',
    not: 'xs.filter(|x| x > 0)',
    note: 'Canonical closure syntax uses braces and =>. Parenthesize closures inside if, while, and for headers.',
  },
  {
    topic: 'Comments & conversions',
    category: 'syntax',
    write: '// note, x.to_u64(), "$a ($b)"',
    not: '/* note */, x as u64, "a" + "b"',
    note: 'No block comments, no as casts, and no + operator on str. Use .push() or interpolation.',
  },

  // Ownership (5)
  {
    topic: 'Visibility & Copy',
    category: 'ownership',
    write: '@derive(Copy) pub struct Pt { x: i32 }',
    not: 'copy struct Pt { x: i32 }',
    note: 'Use pub for exports, priv for hidden helpers, and @derive(Copy) for bitwise-copyable types.',
  },
  {
    topic: 'Parameter modes',
    category: 'ownership',
    write: 'f(mut x), f(move x), v.push(x)',
    not: 'f(x) for mut or move params',
    note: 'Bare params borrow for reading. Dot-call receivers supply mut automatically.',
  },
  {
    topic: 'Zero-alloc view slice',
    category: 'ownership',
    write: 'let tail: view str = s[a..b]',
    not: 'let tail = s[a..b]',
    note: 'Without the : view str annotation, string slicing can allocate an owned str above 23 bytes.',
  },
  {
    topic: 'Linear resources',
    category: 'ownership',
    write: 'linear struct Token { ... }',
    not: 'forgetting to consume a handle',
    note: 'Linear types must be moved and consumed exactly once. Use <T: ?Discard> for generic pass-through.',
  },
  {
    topic: 'Slot replacement',
    category: 'ownership',
    write: 'xs.take(i)? / std.mem.replace(mut xs[i], move v)',
    not: 'let x = move xs[i]',
    note: 'Moving out of an indexed place is forbidden. Replace or take in O(1) instead.',
  },

  // Effects (4)
  {
    topic: 'Signature effect order',
    category: 'effects',
    write: 'fn f(x: T) -> U needs { S } fails { E }',
    not: 'fn f(x: T) needs { S } -> U',
    note: 'Return type always comes before needs and fails clauses.',
  },
  {
    topic: 'Arena region',
    category: 'effects',
    write: 'provide { std.mem.Arena } { ... }',
    not: 'region { ... }',
    note: 'Arena-allocated slices may not escape the provide block that owns them.',
  },
  {
    topic: 'Single-service provide',
    category: 'effects',
    write: 'provide { std.sys.Clock.Fixed } { ... }',
    not: 'provide { std.sys.Clock = std.sys.Clock.Fixed }',
    note: 'Use bare layer names for single-service wiring. Reserve S = L for disambiguation.',
  },
  {
    topic: 'Catch & fallback',
    category: 'effects',
    write: 'f() catch { E { .. } => fb }, f() ?? fb',
    not: 'catch { _ => () }',
    note: 'Match concrete failure types with catch, or supply a fallback directly with ??.',
  },

  // Stdlib (4)
  {
    topic: 'Borrowing collection reads',
    category: 'stdlib',
    write: 'v.get_view(i), m.get_view(k)',
    not: 'v.get(i)? when absence is normal',
    note: 'Vec.get and Map.get clone on hit. get_view returns Option<view T> with zero allocation.',
  },
  {
    topic: 'Untrusted map keys',
    category: 'stdlib',
    write: 'std.SecureMap.new<K, V>()',
    not: 'std.Map for adversarial input',
    note: 'Map, Set, and OrderedMap use an unseeded hash. SecureMap uses keyed SipHash-1-3.',
  },
  {
    topic: 'Strings & bytes',
    category: 'stdlib',
    write: 's.len(), std.bytes.Bytes.new()',
    not: 's.len, String, Substring',
    note: 'str holds up to 23 bytes inline (SSO). Use Bytes for growing byte buffers and .clear() for reuse.',
  },
  {
    topic: 'CLI args & exit code',
    category: 'stdlib',
    write: 'pub fn main() -> u8, std.os.args()[0]',
    not: 'std.os.exit(1), std.os.args()[1]',
    note: 'Return u8 from main for exit status. args()[0] is the first argument passed to the program.',
  },

  // CLI (4)
  {
    topic: 'Inner dev loop',
    category: 'cli',
    write: 'blood test',
    not: 'blood check && blood lint && blood test every edit',
    note: 'blood test checks selected tests and reachable code. Run check + lint once as the finish gate.',
  },
  {
    topic: 'Inspect std signatures',
    category: 'cli',
    write: "blood map --sig 'std.text.*'",
    not: 'guessing stdlib method names',
    note: 'Use blood show --docs SYM for behavior and blood guide TOPIC for offline manuals.',
  },
  {
    topic: 'Build & target flags',
    category: 'cli',
    write: 'blood build app.main -o ./demo',
    not: 'assuming implicit binary entry',
    note: 'Pass --dev for fast builds, --emit exe|dylib|cdylib|staticlib|ir, or --target TRIPLE.',
  },
  {
    topic: 'Budget & fuzz testing',
    category: 'cli',
    write: 'blood test --fuzz 10s --engine vm',
    not: 'skipping nondeterministic edge checks',
    note: 'Use --seed N, --replay TOKEN, or @budget(max_heap_allocs: 0) on private test wrappers.',
  },

  // Wasm (2)
  {
    topic: 'Target branching',
    category: 'wasm',
    write: 'if std.os.target() is .Wasm { ... }',
    not: 'if std.os.target_os() == 0u8 { ... }',
    note: 'Test the typed std.os.Os enum directly so target pruning folds unused platform branches.',
  },
  {
    topic: 'Pure Wasm exports',
    category: 'wasm',
    write: '@c_fn("step") pub fn step(...) -> u32',
    not: 'relying on dbg() output in Wasm',
    note: 'dbg(expr) is discarded on Wasm. Keep exported kernels pure and pass flat slices across linear memory.',
  },

  // UI (2)
  {
    topic: 'Declarative app root',
    category: 'ui',
    write: 'ui.app.run (desktop) / ui.App<Msg> (iOS, Wasm)',
    not: 'writing sh.core.fb or sh.a11y_* directly',
    note: 'Declared frames keep hit targets and A11yNode trees synchronized automatically.',
  },
  {
    topic: 'Cross-thread UI updates',
    category: 'ui',
    write: 'Shared<T> + std.sync.Channel<T>',
    not: 'capturing mut UI state in fork { ... }',
    note: 'Send owned results back to the UI thread through std.sync.Channel<T> and ch.sink().',
  },
]

export const RUST_VS_BLOOD: RustVsBloodEntry[] = [
  {
    title: 'Mutable locals',
    concept: 'Mutability defaults',
    rust: `let mut i: u64 = 0;
i += 1;`,
    blood: `let i: u64 = 0
i += 1`,
    note: 'Blood makes locals mutable until borrowed; mut marks parameters and call-site borrows instead of declarations. let mut is rejected as old_syntax.',
  },
  {
    title: 'Lifetimes vs Views',
    concept: 'Borrowing across calls',
    rust: `fn first<'a>(xs: &'a [u64]) -> Option<&'a u64> {
    xs.first()
}`,
    blood: `pub fn first(xs: [u64]) -> Option<view u64> {
    xs.get_view(0)
}`,
    note: 'No lifetime parameters to thread through structs or signatures. Views are checked lexically and may not escape their lender (view_escapes).',
  },
  {
    title: 'Error handling',
    concept: 'Typed failures',
    rust: `fn load(p: &str) -> Result<String, AppErr> {
    let s = fs::read_to_string(p)?;
    Ok(s)
}`,
    blood: `pub fn load(p: str) -> str
    needs { std.sys.Fs }
    fails { std.sys.IoError, std.Malformed }
{
    std.sys.Fs.read_text(p)?
}`,
    note: 'Functions declare fails { ... } alongside their normal return type. Use ? to propagate, catch { E { .. } => ... } to recover, or ?? for a fallback.',
  },
  {
    title: 'Side effects & DI',
    concept: 'Capabilities as types',
    rust: `fn greet<C: Clock>(clk: &C) -> u64 {
    clk.now()
}`,
    blood: `pub fn greet() -> u64 needs { Clock } {
    Clock.now()
}
// In tests:
provide { Clock.Fixed } { greet() }`,
    note: 'Instead of threading generic service traits through every helper, Blood tracks required capabilities in needs and swaps real/fake layers with provide.',
  },
  {
    title: 'Structs & Enums',
    concept: 'Variants and Copy',
    rust: `#[derive(Copy, Clone, Eq, PartialEq)]
enum State {
    Idle,
    Tick(u64),
}
let s = State::Tick(1);`,
    blood: `@derive(Copy, Eq)
pub enum State {
    Idle
    Tick(u64)
}
let s: State = .Tick(1)`,
    note: 'Leading-dot constructors (.Some(x), .Tick(1), .None) infer the enum from the slot. Sole named variant fields also accept positional syntax.',
  },
  {
    title: 'Closures',
    concept: 'Second-class callbacks',
    rust: `let keep = |x: &u64| *x > 0;
let out: Vec<_> = xs.iter().filter(keep).collect();`,
    blood: `xs.filter { x => x > 0 }`,
    note: 'Blood closures are second-class: pass brace literals directly at call sites (storing one in a local triggers second_class_closure) with no heap boxing.',
  },
]

export const PKG_DIRECTORY: PkgCategory[] = [
  {
    category: 'Data formats',
    packages: [
      { name: 'arrow', desc: 'Apache Arrow arrays, record batches, compute kernels, and IPC files' },
      { name: 'bibtex', desc: 'BibTeX database reader' },
      { name: 'cbor', desc: 'CBOR encoding and decoding' },
      { name: 'config', desc: 'Settings merged from .env and TOML with secrets kept out of errors' },
      { name: 'csv', desc: 'CSV and TSV reading and writing' },
      { name: 'epub', desc: 'EPUB container reading and writing' },
      { name: 'gguf', desc: 'GGUF model headers, metadata, and tensor tables' },
      { name: 'html', desc: 'HTML entities and escaping' },
      { name: 'md', desc: 'Markdown and GFM to HTML or terminal text' },
      { name: 'mermaid', desc: 'Mermaid diagrams laid out and exported as SVG' },
      { name: 'msgpack', desc: 'MessagePack encoding and decoding' },
      { name: 'parquet', desc: 'Reads Apache Parquet files' },
      { name: 'pdf', desc: 'Reads, splits, and merges PDFs and extracts raw text' },
      { name: 'proto, proto.gen', desc: 'Protobuf encoding, decoding, and code generation' },
      { name: 'semver', desc: 'Semantic versions and version requirements' },
      { name: 'toml', desc: 'Parses, edits, and formats TOML while preserving comments' },
      { name: 'xml', desc: 'Scans XML 1.0 a chunk at a time' },
      { name: 'yaml', desc: 'Parses and writes YAML 1.2.2' },
    ],
  },
  {
    category: 'Compression and archives',
    packages: [
      { name: 'brotli', desc: 'Compresses and decodes Brotli streams' },
      { name: 'lz4', desc: 'LZ4 blocks and frames' },
      { name: 'snappy', desc: 'Snappy blocks and frames' },
      { name: 'tar', desc: 'Tar archives (USTAR, PAX, and GNU)' },
      { name: 'xz', desc: 'XZ and LZMA2 decompression' },
      { name: 'zip', desc: 'ZIP archives (gzip, deflate, and zstd live in std.compress)' },
    ],
  },
  {
    category: 'Databases',
    packages: [
      { name: 'bsqlite, bsqlite.cabi', desc: 'SQLite 3 reader/writer, also usable from C and WebAssembly' },
      { name: 'kv', desc: 'Embedded key-value store' },
      { name: 'pg', desc: 'PostgreSQL client' },
      { name: 'redis', desc: 'Redis client' },
      { name: 'sql, sql.sqlite, sql.pg', desc: 'Unified SQL interface backed by bsqlite or pg' },
    ],
  },
  {
    category: 'Networking',
    packages: [
      { name: 'grpc', desc: 'gRPC clients and servers' },
      { name: 'http', desc: 'HTTP/1.1 and HTTP/2 clients/servers, routing, OpenAPI, SSE, and WebSockets' },
      { name: 'http.h3', desc: 'HTTP/3 over quic' },
      { name: 'http.tls', desc: 'HTTPS transport for http clients (needs tls.Tls)' },
      { name: 'jsonrpc', desc: 'JSON-RPC 2.0 messages, clients, and servers' },
      { name: 'jwt', desc: 'JSON Web Tokens (needs crypto.Crypto)' },
      { name: 'mcp, mcp.client, mcp.http, mcp.stdio', desc: 'Model Context Protocol server, client, and extensions' },
      { name: 'quic', desc: 'QUIC through ngtcp2 and OpenSSL' },
      { name: 's3.sigv4', desc: 'AWS SigV4 request signing' },
      { name: 'tls, tls.io, tls.awslc', desc: 'TLS 1.3 service: tls.awslc (AWS-LC, allow_ffi) for real apps, tls.Unaudited for tests, tls.Disabled for plaintext' },
    ],
  },
  {
    category: 'Text and search',
    packages: [
      { name: 'ansi', desc: 'Finds terminal control sequences in text' },
      { name: 'diff', desc: 'Diffs, patches, and three-way merges' },
      { name: 'fuzzy', desc: 'Scored fuzzy matching for pickers' },
      { name: 'grammar', desc: 'Constrains model output to JSON Schema, regex, or EBNF' },
      { name: 'regex', desc: 'Regular expressions' },
      { name: 'syntax', desc: 'Fast lexer for highlighting ten languages' },
      { name: 'tree_sitter', desc: 'Runs Tree-sitter grammars with incremental edits' },
    ],
  },
  {
    category: 'Collections and numbers',
    packages: [
      { name: 'bitmap', desc: 'Roaring bitmaps (dense bitsets live in std.BitSet)' },
      { name: 'blas, blas.cblas', desc: 'Vector and matrix routines in Blood or Accelerate/OpenBLAS' },
      { name: 'cache', desc: 'Bounded caches with LRU or TinyLFU eviction and expiry' },
      { name: 'decimal', desc: 'Exact decimal arithmetic for money' },
      { name: 'graph', desc: 'Graphs, traversals, and shortest paths' },
      { name: 'kmeans', desc: 'k-means clustering' },
      { name: 'math', desc: '2D and 3D vectors, matrices, and quaternions' },
      { name: 'math.tex', desc: 'Parses and lays out LaTeX math' },
      { name: 'pool', desc: 'Bounded pools for connections and reusable resources' },
      { name: 'ratelimit', desc: 'Token-bucket rate limits' },
      { name: 'rational', desc: 'Exact fractions' },
      { name: 'schedule', desc: 'Retry and repeat schedules with jitter' },
      { name: 'sketch', desc: 'Bloom/cuckoo filters, HyperLogLog, Count-Min, and KLL' },
      { name: 'trie', desc: 'Radix tries and IP routing tables' },
      { name: 'uint', desc: '128, 256, and 512-bit unsigned integers' },
    ],
  },
  {
    category: 'Cryptography',
    packages: [
      { name: 'crypto, crypto.awslc', desc: 'Swappable Crypto service: crypto.awslc (AWS-LC + Argon2, allow_ffi) for real apps, crypto.Unaudited for tests' },
      { name: 'bls', desc: 'BLS12-381 signatures via native blst (early pre-alpha, unaudited)' },
      { name: 'kzg', desc: 'KZG polynomial commitments via blst (early pre-alpha, unaudited)' },
      { name: 'merkle', desc: 'Merkle trees and inclusion proofs (early pre-alpha, unaudited)' },
      { name: 'secp256k1', desc: 'ECDSA verification and key recovery via libsecp256k1 (early pre-alpha, unaudited)' },
    ],
  },
  {
    category: 'Interfaces',
    packages: [
      { name: 'ui, ui.app', desc: 'Native windows on macOS, Linux, Windows, iOS, Android, and web' },
      { name: 'ui.desktop', desc: 'Dialogs, links, dock badges, and notifications on macOS/Windows' },
      { name: 'ui.terminal', desc: 'Embedded terminal pane for ui' },
      { name: 'ui.android, ui.web', desc: 'Android and browser hosts for ui' },
      { name: 'ui.authority, ui.doc, ui.handoff, ui.render_plan, ui.tokens', desc: 'Core building blocks shared by ui and tui' },
      { name: 'tui, terminal', desc: 'Full-screen and inline terminal apps, input decoding, and drawing' },
      { name: 'vt, pty', desc: 'Headless terminal emulator and pseudo-terminal launcher' },
    ],
  },
  {
    category: 'Graphics, audio and time',
    packages: [
      { name: 'audio, audio.sfx', desc: 'Sound synthesis, scores, and ready-made effects' },
      { name: 'color', desc: 'Color spaces, corrections, and .cube LUTs' },
      { name: 'ffv1', desc: 'FFV1 lossless video frames' },
      { name: 'flac', desc: 'FLAC audio encoding and decoding' },
      { name: 'gpu', desc: 'Building blocks for GPU hosts with a simulator for tests' },
      { name: 'image, image.cabi', desc: 'Image decode/resize/encode, also from C and WebAssembly' },
      { name: 'materials', desc: 'Twenty OpenPBR materials and procedural surfaces' },
      { name: 'motion', desc: 'Springs, easing curves, and animation sequences' },
      { name: 'noise', desc: 'Seeded procedural noise' },
      { name: 'shader', desc: 'WGSL fragment shaders that also run on the CPU' },
      { name: 'svg', desc: 'Parses SVG and renders on the CPU' },
      { name: 'time, timeline', desc: 'Time zones and video frame/shutter timing' },
    ],
  },
  {
    category: 'Systems and testing',
    packages: [
      { name: 'abi', desc: 'Generates C, Metal, WGSL, and HLSL headers from Blood structs' },
      { name: 'binfmt', desc: 'ELF, Mach-O, PE, archives, and DWARF line tables' },
      { name: 'blood_core', desc: 'Shared types for assets, snapshots, and caches' },
      { name: 'git, git.config', desc: 'Reads local Git repos (index, objects, refs, history, diffs, status) and lexes Git config' },
      { name: 'jni', desc: 'Java Native Interface bindings' },
      { name: 'log', desc: 'std.Log sinks (stderr, files, memory)' },
      { name: 'lua', desc: 'Sandboxed Lua 5.1 interpreter' },
      { name: 'metrics, otel, otel.http, otel.grpc', desc: 'Prometheus metrics, OpenTelemetry tracing, and OTLP HTTP/gRPC export' },
      { name: 'objc', desc: 'Objective-C interop' },
      { name: 'verify', desc: 'Property tests, model checking, and simulation' },
      { name: 'walk', desc: 'Directory walker that honors .gitignore' },
      { name: 'watch, watch.cabi', desc: 'Directory tree watcher, also from C and WebAssembly' },
    ],
  },
]
