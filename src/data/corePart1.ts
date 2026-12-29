import type { Lesson } from '../types/curriculum'

export const CORE_PART_1: Lesson[] = [
  // =========================================================================
  // Lesson 1: Setup, Store & Workflow
  // =========================================================================
  {
    id: 'core-setup-workflow',
    track: 'core',
    moduleTitle: 'Module 1: First Steps',
    order: 1,
    title: 'Setup, Store & Workflow',
    summary:
      'Create a Blood project, understand the incremental store, and learn the fast inner loop with blood test, check, and lint.',
    durationMin: 7,
    xp: 100,
    concepts: [
      'blood new',
      'package.blood',
      'blood load .',
      'blood test',
      'blood check',
      'blood lint',
      '.blood/store',
    ],
    sections: [
      {
        kind: 'prose',
        heading: 'A compiler that remembers your codebase',
        body: [
          'Blood keeps a persistent incremental store in `.blood/store` (overridable with `--db DIR` or `$BLOOD_DB`). Every type fact and test verdict is keyed against the exact definitions it depends on, while your `.blood` source files stay plain text and untouched.',
          'While coding, run `blood test` — it checks only the tests you run and the code they reach. Once tests are green, run `blood check && blood lint` once at the end to verify the entire package (including untested code like `main()`).',
        ],
      },
      {
        kind: 'steps',
        title: 'The 4-command daily loop',
        items: [
          {
            label: 'Scaffold a package',
            detail:
              'Creates a directory with a minimal `package.blood` (`Package { name: "app" }`) and starter source.',
            code: 'blood new app && cd app',
          },
          {
            label: 'Bind a fresh checkout',
            detail:
              'Loads a cloned repo into the store and records the initial accepted head.',
            code: 'blood load .',
          },
          {
            label: 'Iterate fast with blood test',
            detail:
              'Checks reached code and runs inline `test` blocks with concrete operand diffs on failure.',
            code: 'blood test',
          },
          {
            label: 'Finish gate before shipping',
            detail:
              'Verifies every definition in the package and checks style and dead-code lints.',
            code: 'blood check && blood lint',
          },
        ],
      },
      {
        kind: 'code',
        title: 'Your first Blood file and inline test',
        filename: 'src/app.blood',
        code: `namespace app

/// Returns a short welcome message.
pub fn greet(name: str) -> str {
    "hello, $name"
}

test "greets by name" {
    assert greet("Ada") == "hello, Ada"
}`,
        caption:
          'One file declares a dotted `namespace`, a `pub fn` with a `///` doc comment, and a co-located `test` block.',
        highlights: [
          { line: 1, note: 'Dotted namespace. No import statements needed.' },
          { line: 3, note: 'Use /// for docs and // for line comments. /* */ is refused.' },
          { line: 4, note: 'Mark public items with pub and hidden helpers with priv.' },
          { line: 5, note: 'The last expression is the return value. Omit trailing semicolons.' },
          { line: 8, note: 'Tests live beside the code they check.' },
        ],
        verify: true,
      },
      {
        kind: 'table',
        title: 'Core CLI commands',
        headers: ['Command', 'Purpose', 'Handy flags'],
        rows: [
          ['blood new [PATH]', 'Create a package or workspace', '--name PKG, --lib, --workspace'],
          ['blood test [TARGET...]', 'Fast inner-loop check + test run', '-k TEXT, --list, --trace'],
          ['blood check [PATH|SYM...]', 'Full type, ownership, and effect check', '--json, --frozen, --all-errors'],
          ['blood lint [NAME|FILE...]', 'Run idiom and dead-code lints', '--fix, --dry-run, --dead'],
          ['blood guide [topic]', 'Offline reference right in your terminal', 'language, std, effects, traps'],
        ],
      },
      {
        kind: 'lab',
        labId: 'cli-sim',
        title: 'Try the Blood workflow',
        caption: 'Run blood new, load, test, check, lint, and guide in a simulated terminal.',
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'core-setup-q1',
        prompt:
          'Why should you still run `blood check` once at the end even after `blood test` passes?',
        options: [
          '`blood test` disables type checking to run faster.',
          '`blood test` only checks selected tests and code they reach, so untested code like `main()` may be skipped.',
          '`blood check` automatically reformats `.blood` files.',
          '`blood test` cannot detect failed assertions.',
        ],
        answerIndex: 1,
        explanation:
          'Targeted test runs stay fast by checking only what the selected tests reach. Running `blood check && blood lint` once at the end verifies every definition in the package.',
      },
      {
        kind: 'fix',
        id: 'core-setup-q2',
        prompt:
          'Fix this starter file so it uses valid Blood comments, dotted paths, and no trailing semicolon.',
        brokenCode: `namespace app

/* Starter greeting helper */
pub fn banner() -> str {
    let limit: u64 = std::u64::MAX;
    "ready ($limit)"
}`,
        hint: 'Replace `/* ... */` with `///`, replace `::` with `.`, and remove the trailing `;`.',
        solutionCode: `namespace app

/// Starter greeting helper
pub fn banner() -> str {
    let limit: u64 = std.u64.MAX
    "ready ($limit)"
}`,
        explanation:
          'Blood refuses `/* */` block comments (`syntax_error`), uses `.` instead of `::` everywhere, and omits trailing semicolons.',
        errorCode: 'syntax_error',
        mustInclude: ['///', 'std.u64.MAX'],
        mustExclude: ['/*', '::', ';'],
      },
    ],
    challenge: {
      title: 'Verify your setup with Hello, Blood!',
      goal: 'No edits needed. Run `rite check` (or `blood test`) on the prefilled file below to confirm your compiler and tests work out of the box, then run `rite next`.',
      starterCode: `namespace app.hello

pub fn hello() -> str {
    "Hello, Blood!"
}

test "hello blood" {
    assert hello() == "Hello, Blood!"
}`,
      solutionCode: `namespace app.hello

pub fn hello() -> str {
    "Hello, Blood!"
}

test "hello blood" {
    assert hello() == "Hello, Blood!"
}`,
      cliCommand: 'blood test -k "hello blood"',
      verifyHints: [
        'This first ritual passes out of the box with no edits required.',
        'Run `rite check` (or click Run local blood test) to confirm everything is wired up.',
      ],
    },
  },

  // =========================================================================
  // Lesson 2: Numbers, Booleans & let
  // =========================================================================
  {
    id: 'core-values-types',
    track: 'core',
    moduleTitle: 'Module 1: First Steps',
    order: 2,
    title: 'Numbers, Booleans & let',
    summary:
      'Work with fixed-width scalars (no usize), mutable-by-default let bindings, compound assignment, and tuples.',
    durationMin: 6,
    xp: 100,
    concepts: [
      'u8..u64',
      'i8..i64',
      'f32 / f64',
      'bool',
      'no usize',
      'let mutability',
      'tuples',
    ],
    sections: [
      {
        kind: 'prose',
        heading: 'Fixed-width numbers only — no usize',
        body: [
          'Blood skips platform-dependent integer sizes: there is no `usize` or `isize`. Lengths, indices, and counts are always explicit `u64`, alongside fixed widths `u8..u64`, `i8..i64`, `f32`, `f64`, and `bool`.',
          'Local `let` bindings are mutable by default: write `let total: u64 = 0` and update it with `total += 5`. Never write `let mut` (rejected as `old_syntax`).',
        ],
      },
      {
        kind: 'table',
        title: 'Scalar types and tuples',
        headers: ['Category', 'Types / Syntax', 'Key rule'],
        rows: [
          ['Unsigned ints', 'u8, u16, u32, u64', 'No usize. Counts and lengths use u64.'],
          ['Signed ints', 'i8, i16, i32, i64', 'Two\'s complement; >> is arithmetic shift.'],
          ['Floats', 'f32, f64', 'Explicit float literals like 0.5 or 3.14.'],
          ['Booleans', 'bool (true, false)', 'if conditions require an explicit bool.'],
          ['Tuples', '(u64, bool)', 'Access fields by position: pair.0, pair.1.'],
          ['Separators', '16_777_216', 'Underscores make large literals readable.'],
        ],
      },
      {
        kind: 'code',
        title: 'Scalars, let updates, and returning a tuple',
        filename: 'src/math.blood',
        code: `namespace app.math

/// Returns the clamped total and whether the cap was hit.
pub fn add_capped(base: u64, delta: u64, cap: u64) -> (u64, bool) {
    let total: u64 = base
    total += delta

    if total > cap {
        (cap, true)
    } else {
        (total, false)
    }
}

test "clamps to cap and reports tuple" {
    let res = add_capped(80, 30, 100)
    assert res.0 == 100
    assert res.1 == true
}`,
        caption:
          'Locals update cleanly with `+=`, numeric literals infer from their slot (`cap` and `base`), and tuples group multiple return values.',
        highlights: [
          { line: 5, note: 'Locals are mutable by default. Never write let mut.' },
          { line: 6, note: 'Compound assignment (+=, -=, *=) works on any local.' },
          { line: 9, note: 'Tuple literal (cap, true) matches the (u64, bool) return type.' },
          { line: 17, note: 'Read tuple elements with .0 and .1.' },
        ],
        verify: true,
      },
      {
        kind: 'callout',
        tone: 'tip',
        title: 'Annotate one side of untyped literals',
        body: 'Literals like `0` or `42` infer their integer type from their slot or neighboring operand (`let x: u64 = 5`, `x + 1`). If nothing fixes the width, Blood refuses with `untyped_literal` instead of guessing.',
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'core-values-q1',
        prompt: 'Which integer type does Blood use for lengths and indices?',
        options: ['usize', 'u64', 'i32', 'int'],
        answerIndex: 1,
        explanation:
          'Blood has no `usize` or `isize`. Lengths, counts, and indices are always explicit `u64`.',
      },
      {
        kind: 'fix',
        id: 'core-values-q2',
        prompt: 'Fix this function to remove `let mut` and `usize`.',
        brokenCode: `pub fn double_plus(n: usize) -> usize {
    let mut total: usize = n * 2
    total += 1
    total
}`,
        hint: 'Replace `usize` with `u64` and remove `mut` after `let`.',
        solutionCode: `pub fn double_plus(n: u64) -> u64 {
    let total: u64 = n * 2
    total += 1
    total
}`,
        explanation:
          'Blood uses `u64` instead of `usize` and makes local `let` bindings mutable by default.',
        errorCode: 'old_syntax',
        mustInclude: ['u64', 'let total: u64'],
        mustExclude: ['let mut', 'usize'],
      },
    ],
    challenge: {
      title: 'Compute sum and product as a tuple',
      goal: 'Implement `sum_and_double(a: u64, b: u64) -> (u64, u64)` that computes `sum = a + b` with a `let` binding, then returns `(sum, sum * 2)`.',
      starterCode: `namespace app.basics

pub fn sum_and_double(a: u64, b: u64) -> (u64, u64) {
    // TODO: compute sum and return (sum, sum * 2)
    (0, 0)
}

test "computes sum and doubled value" {
    let r = sum_and_double(4, 6)
    assert r.0 == 10
    assert r.1 == 20
}`,
      solutionCode: `namespace app.basics

pub fn sum_and_double(a: u64, b: u64) -> (u64, u64) {
    let sum: u64 = a
    sum += b
    (sum, sum * 2)
}

test "computes sum and doubled value" {
    let r = sum_and_double(4, 6)
    assert r.0 == 10
    assert r.1 == 20
}`,
      cliCommand: 'blood test -k "computes sum"',
      verifyHints: [
        'Start with `let sum: u64 = a` and add `b` (no `let mut`).',
        'Return the tuple `(sum, sum * 2)` as the final expression.',
      ],
    },
  },

  // =========================================================================
  // Lesson 3: Conversions, Overflow & ASCII Chars
  // =========================================================================
  {
    id: 'core-conversions-overflow',
    track: 'core',
    moduleTitle: 'Module 1: First Steps',
    order: 3,
    title: 'Conversions, Overflow & ASCII Chars',
    summary:
      'Convert integers with explicit .to_*() methods (no as), handle checked vs wrapping overflow, use slot-typed ASCII char literals, and rotate bits.',
    durationMin: 7,
    xp: 110,
    concepts: [
      'to_u64() conversions',
      'no as cast',
      'checked overflow',
      'wrapping_add',
      '@overflow(wrap)',
      'ASCII char literals',
      'std.bits',
    ],
    sections: [
      {
        kind: 'prose',
        heading: 'Explicit .to_*() conversions and checked arithmetic',
        body: [
          'Blood has no `as` cast keyword. Convert between numeric types with explicit methods like `.to_u64()`, `.to_i32()`, `.to_u8()`, and `.to_f64()`. Narrowing keeps the low bits without trapping, and widening follows the **source** signedness (`raw.to_i8().to_i32()` sign-extends, while `raw.to_u8().to_i32()` zero-extends).',
          'Plain `+`, `-`, `*`, unary `-`, shift counts (`>= width`), and division by zero stay **checked in both dev and release builds** (trapping on overflow). Opt into wraparound explicitly with `.wrapping_add(y)` or `@overflow(wrap)` on a function.',
        ],
      },
      {
        kind: 'code',
        title: 'Conversions, ASCII char literals, and wrapping math',
        filename: 'src/bytes_math.blood',
        code: `namespace app.bytes_math

/// Checks if a byte is an ASCII newline and wraps a checksum.
pub fn step_checksum(sum: u8, ch: u8) -> (u8, bool) {
    let is_nl = ch == '\\n'
    let next = sum.wrapping_add(ch)
    (next, is_nl)
}

/// Widening follows the source type's signedness.
pub fn widen_sample(raw: u32) -> (i32, i32) {
    let as_signed = raw.to_i8().to_i32()
    let as_unsigned = raw.to_u8().to_i32()
    (as_signed, as_unsigned)
}

test "char literals, wrapping, and widening" {
    let r = step_checksum(250, '\\n')
    assert r.0 == 4
    assert r.1 == true
    assert widen_sample(0xFF) == (-1, 255)
}`,
        caption:
          'ASCII char literals like `\'\\n\'` or `\',\'` take the integer type of their slot — no `b\'\\n\'` or `10u8` suffixes needed.',
        highlights: [
          { line: 5, note: 'Char literals are ASCII-only (<= 127) and inherit u8 from ch.' },
          { line: 6, note: 'wrapping_add wraps 250 + 10 to 4 instead of trapping.' },
          { line: 12, note: 'to_i8() gives -1; widening from i8 sign-extends to -1.' },
          { line: 13, note: 'to_u8() gives 255; widening from u8 zero-extends to 255.' },
        ],
        verify: true,
      },
      {
        kind: 'compare',
        title: 'Dropping C and Rust cast habits',
        avoidLabel: 'Avoid',
        avoid: `let byte: u8 = 10u8
let total = count as u64 + 1u64
let gap = ('?' - ' ').to_u64()   // untyped_literal!`,
        preferLabel: 'Prefer',
        prefer: `let byte: u8 = '\\n'
let total = count.to_u64() + 1
let gap_u8: u8 = '?' - ' '
let gap = gap_u8.to_u64()`,
        note: 'Bind untyped char arithmetic to a typed local first so Blood knows the integer width.',
      },
      {
        kind: 'callout',
        tone: 'mental-model',
        title: 'Two implicit unsigned widenings + std.bits',
        body: 'Binary operators require matching types except for two unsigned rules: comparisons (`<`, `==`, etc.) and unsigned shifts (`x >> i`) zero-extend a narrower unsigned operand. For hashing or wire formats, `std.bits` adds trap-free `x.rotate_left(n)`, `x.rotate_right(n)`, `x.reverse_bits()`, and `x.swap_bytes()`.',
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'core-conv-q1',
        prompt: 'What happens in a release build (`blood build`) if `let x: u8 = 255; let y = x + 1` runs?',
        options: [
          'It silently wraps `y` to `0`.',
          'It traps with `integer_overflow` and exits 101.',
          'It saturates `y` at `255`.',
          'It widens `y` to `u16`.',
        ],
        answerIndex: 1,
        explanation:
          'Overflow checks stay on in both dev and release builds. Use `.wrapping_add(1)` or `@overflow(wrap)` when wraparound is intentional.',
        errorCode: 'integer_overflow',
      },
      {
        kind: 'choice',
        id: 'core-conv-q2',
        prompt: 'Given `let raw: u32 = 0xFF`, what does `raw.to_i8().to_i32()` return?',
        options: ['255', '-1', '0', 'It traps'],
        answerIndex: 1,
        explanation:
          '`raw.to_i8()` keeps the low 8 bits (`-1i8`), and `.to_i32()` sign-extends because the source type is signed.',
      },
    ],
    challenge: {
      title: 'Wrapping ASCII shift & signed widening',
      goal: 'Implement `shift_byte(ch: u8, delta: u8) -> (u8, i32)` that adds `delta` to `ch` using `wrapping_add`, and returns both the wrapped `u8` and its sign-extended `i32` (`wrapped.to_i8().to_i32()`).',
      starterCode: `namespace app.conv

pub fn shift_byte(ch: u8, delta: u8) -> (u8, i32) {
    // TODO: wrapping_add and sign-extend via to_i8().to_i32()
    (0, 0)
}

test "wraps and sign-extends" {
    let r = shift_byte(250, 5)
    assert r.0 == 255
    assert r.1 == -1
    let r2 = shift_byte('A', 2)
    assert r2.0 == 'C'
    assert r2.1 == 67
}`,
      solutionCode: `namespace app.conv

pub fn shift_byte(ch: u8, delta: u8) -> (u8, i32) {
    let wrapped = ch.wrapping_add(delta)
    (wrapped, wrapped.to_i8().to_i32())
}

test "wraps and sign-extends" {
    let r = shift_byte(250, 5)
    assert r.0 == 255
    assert r.1 == -1
    let r2 = shift_byte('A', 2)
    assert r2.0 == 'C'
    assert r2.1 == 67
}`,
      cliCommand: 'blood test -k "wraps and sign-extends"',
      verifyHints: [
        'Use `ch.wrapping_add(delta)` so `250 + 5` or larger sums never trap.',
        'Chain `wrapped.to_i8().to_i32()` without any `as` cast.',
      ],
    },
  },

  // =========================================================================
  // Lesson 4: Functions, Namespaces & Strings
  // =========================================================================
  {
    id: 'core-functions-strings',
    track: 'core',
    moduleTitle: 'Module 1: First Steps',
    order: 4,
    title: 'Functions, Namespaces & Strings',
    summary:
      'Organize code with dotted namespaces and pub/priv visibility, return tail expressions, and format strings with interpolation, $$ escapes, raw literals, and push.',
    durationMin: 7,
    xp: 110,
    concepts: [
      'namespace',
      'pub / priv',
      'tail returns',
      '24B SSO str',
      'string interpolation',
      '$$ escape',
      'raw & block strings',
      'str.push',
    ],
    sections: [
      {
        kind: 'prose',
        heading: 'Dotted namespaces and zero-import calls',
        body: [
          'Every `.blood` file declares a `namespace a.b` that applies until the next `namespace` or end of file. There are no `import` or `use` statements: call public functions with dotted paths (`app.math.add_capped(...)`), and mark internal helpers `priv fn` (shared with sibling files in the same package and namespace).',
          'Function bodies are expressions: the last expression is returned automatically. Use `return` only for early exits.',
        ],
      },
      {
        kind: 'prose',
        heading: 'Strings without `+` concatenation',
        body: [
          'A `str` is a 24-byte UTF-8 value that stores up to 23 bytes inline without touching the heap (small-string optimization). Blood has no `+` operator on strings: interpolate directly inside quotes (`"hi $name (${n + 1})"`), or grow a local string in place with `out.push(part)`.',
          'Write `$$` for a literal dollar sign (`"$$${cost}"` renders `"$42"`). Use raw strings (`r"..."` or `r#"..."#`) for verbatim text and triple-quoted `"""` blocks for dedented multi-line strings.',
        ],
      },
      {
        kind: 'table',
        title: 'String literal forms',
        headers: ['Syntax', 'Interpolates?', 'Escapes?', 'Output'],
        rows: [
          ['"hi $name"', 'Yes', 'Yes', 'hi Ada'],
          ['"next: ${n + 1}"', 'Yes (expr)', 'Yes', 'next: 4'],
          ['"$$${amount}"', 'Yes (after $$)', 'Yes', '$42'],
          ['r#"say "hi""#', 'No', 'No', 'say "hi"'],
          ['"""\\n  hi $name\\n"""', 'Yes', 'Yes', 'hi Ada (dedented)'],
        ],
      },
      {
        kind: 'code',
        title: 'Private helpers, push, and block strings',
        filename: 'src/receipt.blood',
        code: `namespace app.receipt

priv fn format_cost(cents: u64) -> str {
    "$$\${cents}c"
}

pub fn render_receipt(item: str, cents: u64) -> str {
    let line: str = ""
    line.push(item)
    line.push(": ")
    line.push(format_cost(cents))

    let ref_tag = r#"fmt="v1""#
    """
        $line
        Ref: $ref_tag
        """
}

test "renders receipt" {
    let out = render_receipt("tea", 350)
    assert out.contains("tea: $350c")
}`,
        caption:
          'Combine `priv fn`, in-place `line.push(...)`, `r#"..."#`, and dedented `"""` blocks with zero `+` concatenation.',
        highlights: [
          { line: 3, note: 'Free priv fn helpers are visible to sibling files in the same namespace.' },
          { line: 4, note: '$$ emits a literal dollar sign right before ${cents}.' },
          { line: 9, note: 'str.push appends in place — no + operator on strings.' },
          { line: 13, note: 'Raw string preserves quotes and backslashes verbatim.' },
        ],
        verify: true,
      },
      {
        kind: 'callout',
        tone: 'tip',
        title: 'Watch out for `$if` and `$_`',
        body: 'After `$`, Blood reads the longest identifier. Words like `$self` work directly, but keywords like `"$if"` or `"$_"` are refused — wrap expressions in braces: `"${a}y"` instead of `"$ay"`.',
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'core-fn-q1',
        prompt: 'Given `let price: u64 = 50`, which literal evaluates to `"$50"`?',
        options: ['"\\$50"', '"$$${price}"', '"\\$${price}"', '"$" + price'],
        answerIndex: 1,
        explanation:
          '`\\$` is not an escape and `+` does not concatenate strings. A literal dollar sign is `$$`, so `"$$${price}"` produces `"$50"`.',
      },
      {
        kind: 'fix',
        id: 'core-fn-q2',
        prompt: 'Fix this helper to use `///`, `pub`, dotted paths, and string interpolation.',
        brokenCode: `namespace app.msg

/* Formats a label */
fn describe(name: str, n: u64) -> str {
    "item " + name + " #" + n
}`,
        hint: 'Use `///`, `pub fn`, and `"item $name #$n"`.',
        solutionCode: `namespace app.msg

/// Formats a label
pub fn describe(name: str, n: u64) -> str {
    "item $name #$n"
}`,
        explanation:
          'Use `///` for doc comments, `pub` on exported functions, and `$name` / `$n` interpolation instead of `+`.',
        errorCode: 'old_syntax',
        mustInclude: ['///', 'pub fn', '$name'],
        mustExclude: ['/*', ' + name'],
      },
    ],
    challenge: {
      title: 'Format a price badge',
      goal: 'In `namespace text.badge`, write `priv fn format_cost(cents: u64) -> str` returning `"$$${cents}c"` and `pub fn render_badge(name: str, cents: u64) -> str` using `str.push`.',
      starterCode: `namespace text.badge

// TODO: priv fn format_cost(cents: u64) -> str

// TODO: pub fn render_badge(name: str, cents: u64) -> str

test "renders badge" {
    assert render_badge("tea", 350) == "tea: $350c"
}`,
      solutionCode: `namespace text.badge

priv fn format_cost(cents: u64) -> str {
    "$$\${cents}c"
}

pub fn render_badge(name: str, cents: u64) -> str {
    let out: str = ""
    out.push(name)
    out.push(": ")
    out.push(format_cost(cents))
    out
}

test "renders badge" {
    assert render_badge("tea", 350) == "tea: $350c"
}`,
      cliCommand: 'blood test -k "renders badge"',
      verifyHints: [
        'Use `"$$${cents}c"` inside `format_cost` so `$` is literal.',
        'Build `out` with `out.push(...)` rather than `+`.',
      ],
    },
  },

  // =========================================================================
  // Lesson 5: Structs, Defaults & Methods
  // =========================================================================
  {
    id: 'core-structs',
    track: 'core',
    moduleTitle: 'Module 2: Data & Control Flow',
    order: 5,
    title: 'Structs, Defaults & Methods',
    summary:
      'Define structs with field defaults, shorthand, companion constructors and dot methods, ..old updates, and @derive (never Clone).',
    durationMin: 7,
    xp: 120,
    concepts: [
      'pub struct',
      'field defaults',
      'field shorthand',
      'priv fields',
      'companion methods',
      'struct update ..old',
      '@derive',
    ],
    sections: [
      {
        kind: 'prose',
        heading: 'Structs with defaults and companion methods',
        body: [
          'Struct fields can carry default values (`height: u64 = 1`) so callers can omit them, and shorthand works whenever a local matches a field name (`Rect { width }`). Adding `priv` on a field of a `pub struct` prevents outside packages from constructing it directly or mutating that field, protecting invariants behind constructors.',
          'Methods in Blood are companion functions named `Type.method`. A constructor like `Rect.square(side: u64)` is called on the type; any companion function whose first parameter is `Type` automatically works with dot syntax (`r.area()`).',
        ],
      },
      {
        kind: 'code',
        title: 'Structs, companion methods, defaults, and ..old',
        filename: 'src/rect.blood',
        code: `namespace geo.rect

@derive(Copy, Eq, Show, Default)
pub struct Rect {
    width: u64 = 1
    height: u64 = 1
}

/// Companion constructor: Rect.square(4)
pub fn Rect.square(side: u64) -> Rect {
    Rect { width: side, height: side }
}

/// First param is Rect, so r.area() works.
pub fn Rect.area(r: Rect) -> u64 {
    r.width * r.height
}

/// Builds a new Rect overriding width while keeping other fields.
pub fn with_width(old: Rect, width: u64) -> Rect {
    Rect { width, ..old }
}

test "struct defaults and companion methods" {
    let unit = Rect {}
    assert unit.area() == 1
    let sq = Rect.square(4)
    let wide = with_width(sq, 10)
    assert wide.area() == 40
}`,
        caption:
          'Bitwise-copyable structs use `@derive(Copy)` (never `copy struct`). `..old` copies remaining fields from `old`.',
        highlights: [
          { line: 3, note: 'Never put Clone in @derive — .clone() is built in and structural.' },
          { line: 5, note: 'Default values let callers write Rect {} or Rect { width: 5 }.' },
          { line: 10, note: 'Constructors follow T.new, T.from_*, or a descriptive name like Rect.square.' },
          { line: 15, note: 'Dot syntax r.area() resolves to Rect.area(r).' },
          { line: 21, note: 'Field shorthand width combined with ..old.' },
        ],
        verify: true,
      },
      {
        kind: 'callout',
        tone: 'warning',
        title: 'Never derive Clone or write `copy struct`',
        body: 'Use `@derive(Copy, Eq, Ord, Hash, Show, Default)` — never the retired `copy struct` keyword (`old_syntax`), and never `@derive(Clone)` (`derive_attr`). Blood computes `Clone` structurally from your struct\'s fields automatically.',
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'core-structs-q1',
        prompt: 'Which `@derive` attribute is refused by the Blood compiler with `derive_attr`?',
        options: [
          '@derive(Copy, Eq, Ord)',
          '@derive(Show, Default)',
          '@derive(Copy, Clone, Eq)',
          '@derive(Eq, Hash, Show)',
        ],
        answerIndex: 2,
        explanation:
          '`.clone()` is built in and `std.Clone` is structural. Putting `Clone` inside `@derive(...)` fails with `derive_attr`.',
        errorCode: 'derive_attr',
      },
      {
        kind: 'fix',
        id: 'core-structs-q2',
        prompt: 'Fix this struct and companion method to use `@derive(Copy)` and dotted method syntax.',
        brokenCode: `copy struct Point {
    x: i64 = 0
    y: i64 = 0
}

pub fn Point::sum(p: Point) -> i64 {
    p.x + p.y
}`,
        hint: 'Replace `copy struct` with `@derive(Copy)` + `pub struct`, and `Point::sum` with `Point.sum`.',
        solutionCode: `@derive(Copy)
pub struct Point {
    x: i64 = 0
    y: i64 = 0
}

pub fn Point.sum(p: Point) -> i64 {
    p.x + p.y
}`,
        explanation:
          'Blood replaces `copy struct` with `@derive(Copy)` and names companion methods with a dot (`Point.sum`).',
        errorCode: 'old_syntax',
        mustInclude: ['@derive(Copy)', 'Point.sum'],
        mustExclude: ['copy struct', '::'],
      },
    ],
    challenge: {
      title: 'Build a Badge struct with a companion render method',
      goal: 'Define `@derive(Eq, Show, Default) pub struct Badge` with `name: str = ""` and `cents: u64 = 0`, plus `pub fn Badge.render(b: Badge) -> str` returning `"$name: $$${cents}c"`.',
      starterCode: `namespace app.badge

// TODO: @derive(Eq, Show, Default) pub struct Badge with defaults

// TODO: pub fn Badge.render(b: Badge) -> str

test "renders badge method" {
    let b = Badge { name: "tea", cents: 350 }
    assert b.render() == "tea: $350c"
    let empty = Badge {}
    assert empty.cents == 0
}`,
      solutionCode: `namespace app.badge

@derive(Eq, Show, Default)
pub struct Badge {
    name: str = ""
    cents: u64 = 0
}

pub fn Badge.render(b: Badge) -> str {
    let n = b.name
    let c = b.cents
    "$n: $$\${c}c"
}

test "renders badge method" {
    let b = Badge { name: "tea", cents: 350 }
    assert b.render() == "tea: $350c"
    let empty = Badge {}
    assert empty.cents == 0
}`,
      cliCommand: 'blood test -k "renders badge method"',
      verifyHints: [
        'Keep `Clone` out of `@derive(Eq, Show, Default)`.',
        'Name the method `Badge.render(b: Badge)` so `b.render()` resolves via dot call.',
      ],
    },
  },

  // =========================================================================
  // Lesson 6: Enums, Option & Rule P′
  // =========================================================================
  {
    id: 'core-enums-rule-p',
    track: 'core',
    moduleTitle: 'Module 2: Data & Control Flow',
    order: 6,
    title: 'Enums, Option & Rule P′',
    summary:
      'Model tagged variants with unit, tuple, and named shapes, use Rule P′ shorthand (.Some(x), .Paid(ts)), and infer enum types with leading dots.',
    durationMin: 7,
    xp: 120,
    concepts: [
      'pub enum',
      '4 variant shapes',
      'Rule P prime',
      'leading dot .Variant',
      'Option<T>',
      'derived Ord',
    ],
    sections: [
      {
        kind: 'prose',
        heading: 'Four variant shapes and Rule P′',
        body: [
          'Enums represent a fixed set of tagged cases. Every variant is one of four shapes: unit (`Open`), tuple (`Code(u64, u64)`), single-field named (`Paid { at: u64 }`), or multi-field named (`Note { tag: str, score: u64 }`).',
          'Under **Rule P′**, a single-field named variant puts its sole field at position 0, so you can construct and match it positionally: `.Paid(ts)` and `.Some(10)` instead of noisy braces like `Option.Some { value: 10 }`.',
        ],
      },
      {
        kind: 'table',
        title: 'All four enum variant shapes',
        headers: ['Declaration', 'Leading dot (known type)', 'Qualified expression'],
        rows: [
          ['Open (unit)', '.Open', 'Status.Open'],
          ['Code(u64, u64) (tuple)', '.Code(1, 2)', 'Status.Code(1, 2)'],
          ['Paid { at: u64 } (Rule P′)', '.Paid(ts)', 'Status.Paid(ts)'],
          ['Note { tag: str, score: u64 }', '.Note { tag: "ok", score: 1 }', 'Status.Note { ... }'],
        ],
      },
      {
        kind: 'code',
        title: 'Enums, Option<T>, and leading-dot inference',
        filename: 'src/status.blood',
        code: `namespace shop.status

@derive(Eq, Ord, Show)
pub enum Status {
    Open
    Paid { at: u64 }
    Note { tag: str, score: u64 }
    Code(u64, u64)
}

pub fn mark_paid(ts: u64) -> Option<Status> {
    let s: Status = .Paid(ts)
    .Some(s)
}

test "leading dot and derived Ord" {
    let a: Status = .Open
    let b: Status = .Paid(42)
    assert a < b
    assert mark_paid(42) == .Some(Status.Paid(42))
}`,
        caption:
          '`Option<T>` lives in `@prelude`. Derived `Ord` compares variant declaration order first, then fields.',
        highlights: [
          { line: 6, note: 'Single-field named variant: Rule P′ lets you write .Paid(ts).' },
          { line: 12, note: 'Leading dot .Paid(ts) infers Status from the slot type.' },
          { line: 13, note: 'Write .Some(s) or Option.Some(s) — never bare Some(s).' },
          { line: 19, note: 'Open is declared before Paid, so .Open < .Paid(42).' },
        ],
        verify: true,
      },
      {
        kind: 'callout',
        tone: 'mental-model',
        title: 'Why bare `Some(x)` is refused',
        body: 'In expressions, bare `Some(x)` and `None` are rejected (`unbound_name`) so variant names never collide with local functions. Always write `.Some(x)` / `.None` when the type is known from context, or `Option.Some(x)` otherwise.',
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'core-enums-q1',
        prompt: 'How do you construct `Option<u64>` holding `5` in a Blood expression?',
        options: [
          '`Some(5)`',
          '`.Some(5)` (or `Option.Some(5)`)',
          '`Option::Some(5)`',
          '`Option.Some { value: 5 }` only',
        ],
        answerIndex: 1,
        explanation:
          'Bare `Some(5)` is refused (`unbound_name`), and Rule P′ lets you write `.Some(5)` or `Option.Some(5)` instead of braces.',
        errorCode: 'unbound_name',
      },
      {
        kind: 'fix',
        id: 'core-enums-q2',
        prompt: 'Fix the bare `Some` and noisy brace syntax using Rule P′.',
        brokenCode: `@derive(Copy, Eq)
pub enum Event {
    Empty
    Tick { at: u64 }
}

pub fn wrap(ts: u64) -> Option<Event> {
    Some(Event.Tick { at: ts })
}`,
        hint: 'Use `.Some(Event.Tick(ts))`.',
        solutionCode: `@derive(Copy, Eq)
pub enum Event {
    Empty
    Tick { at: u64 }
}

pub fn wrap(ts: u64) -> Option<Event> {
    .Some(Event.Tick(ts))
}`,
        explanation:
          'Lead with `.Some(...)` and use positional `Event.Tick(ts)` under Rule P′.',
        errorCode: 'unbound_name',
        mustInclude: ['.Some(', 'Event.Tick(ts)'],
        mustExclude: ['{ at: ts }'],
      },
    ],
    challenge: {
      title: 'Model TaskState with Rule P′',
      goal: 'Define `@derive(Eq, Show) pub enum TaskState` with `Todo`, Rule P′ `Done { at: u64 }`, and `Blocked { reason: str, code: u64 }`. Implement `finish_at(ts: u64) -> Option<TaskState>` returning `.Some(.Done(ts))`.',
      starterCode: `namespace app.task_state

// TODO: define TaskState enum

// TODO: pub fn finish_at(ts: u64) -> Option<TaskState>

test "constructs TaskState variants" {
    assert finish_at(42) == .Some(TaskState.Done(42))
    let b: TaskState = .Blocked { reason: "io", code: 5 }
    assert b != .Todo
}`,
      solutionCode: `namespace app.task_state

@derive(Eq, Show)
pub enum TaskState {
    Todo
    Done { at: u64 }
    Blocked { reason: str, code: u64 }
}

pub fn finish_at(ts: u64) -> Option<TaskState> {
    .Some(TaskState.Done(ts))
}

test "constructs TaskState variants" {
    assert finish_at(42) == .Some(TaskState.Done(42))
    let b: TaskState = .Blocked { reason: "io", code: 5 }
    assert b != .Todo
}`,
      cliCommand: 'blood test -k "constructs TaskState"',
      verifyHints: [
        'Derive `Eq` and `Show` (never `Clone`).',
        'Declare `Done { at: u64 }` so `TaskState.Done(42)` works via Rule P′.',
      ],
    },
  },

  // =========================================================================
  // Lesson 7: Pattern Matching, is & let ... else
  // =========================================================================
  {
    id: 'core-matching-is',
    track: 'core',
    moduleTitle: 'Module 2: Data & Control Flow',
    order: 7,
    title: 'Pattern Matching, is & let ... else',
    summary:
      'Inspect enums cleanly with exhaustive match + read-only guards, payload-binding is tests, | alternatives, and early-exit let ... else.',
    durationMin: 8,
    xp: 130,
    concepts: [
      'exhaustive match',
      'match guards',
      'is expressions',
      'alternative patterns |',
      'let ... else',
      'braced rest ..',
    ],
    sections: [
      {
        kind: 'prose',
        heading: 'Three focused tools for inspecting shapes',
        body: [
          'Every `match` in Blood is exhaustive — the compiler refuses to compile if any variant is missing. Use `match` when every branch computes a value.',
          'When you only care about one shape, skip a two-arm `match`! Use `if x is .Some(v)` (or `k is .Left | .Down`) for boolean tests, and `let .Some(v) = x else { return 0 }` for straight-line early exits.',
        ],
      },
      {
        kind: 'code',
        title: 'match, guards, is, and let ... else',
        filename: 'src/events.blood',
        code: `namespace app.events

@derive(Copy, Eq)
pub enum Key { Left, Right, Up, Down, Enter }

@derive(Eq)
pub enum Event {
    Pt(u64, u64)
    Note { tag: str, score: u64 }
    KeyPress { key: Key }
    Empty
}

/// Exhaustive match with guard, positional wildcard, and braced rest.
pub fn score_event(ev: Event) -> u64 {
    match ev {
        .Note { score, .. } if score > 10 => score * 2
        .Note { score, .. } => score
        .Pt(x, _) => x
        .KeyPress(k) if k is .Left | .Down => 1
        .KeyPress(_) => 0
        .Empty => 0
    }
}

/// Early unwrap keeps the happy path unindented.
pub fn first_positive(item: Option<u64>) -> u64 {
    let .Some(v) = item else { return 0 }
    if v > 0 { v } else { 0 }
}`,
        caption:
          'Rule P′ (`.KeyPress(k)`), braced rest (`..`), positional wildcards (`_`), and `|` alternatives all compose cleanly.',
        highlights: [
          { line: 17, note: 'Braced patterns support .. to skip remaining fields. Guards must be pure and read-only.' },
          { line: 19, note: 'Positional patterns do NOT allow .. — write _ for each ignored slot.' },
          { line: 20, note: 'Combine alternatives with | inside is or match arms.' },
          { line: 28, note: 'let ... else diverges (return, break, continue) when the pattern misses.' },
        ],
        verify: true,
      },
      {
        kind: 'compare',
        title: 'Drop noisy two-arm matches',
        avoidLabel: 'Avoid',
        avoid: `let ok = match opt {
    Option.Some { value: v } => v > 0
    Option.None => false
}

let val = match opt {
    Option.Some { value: v } => v
    Option.None => return 0
}`,
        preferLabel: 'Prefer',
        prefer: `let ok = opt is .Some(v) && v > 0

let .Some(val) = opt else { return 0 }`,
        note: 'When pairing `is` with `&&`, keep `is` on the left so its bound variable `v` is in scope on the right.',
      },
      {
        kind: 'callout',
        tone: 'warning',
        title: 'Guards are read-only and tuple patterns use `_`',
        body: 'Pattern guards (`pat if cond => ...`) may only read — mutation or side effects are rejected (`invalid_pattern_guard`). Also remember: braced variants allow `.Note { score, .. }`, whereas tuple variants require `_` per slot (`.Pt(x, _)`, never `.Pt(x, ..)`).',
      },
      {
        kind: 'lab',
        labId: 'match-sim',
        title: 'Interactive pattern matcher',
        caption: 'Evaluate Blood match arms, guards, alternatives, and let ... else against live inputs.',
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'core-match-q1',
        prompt: 'Which pattern correctly ignores the second field of tuple variant `Pt(u64, u64)`?',
        options: ['.Pt(x, ..)', '.Pt(x, _)', '.Pt { x, .. }', '.Pt(x)'],
        answerIndex: 1,
        explanation:
          'Positional tuple patterns do not allow `..`. Write an explicit `_` for each skipped slot: `.Pt(x, _)`.',
      },
      {
        kind: 'fix',
        id: 'core-match-q2',
        prompt: 'Replace the invalid positional rest `.Pt(x, ..)` with `.Pt(x, _)`.',
        brokenCode: `pub enum Shape {
    Pt(u64, u64)
    Empty
}

pub fn pick_x(s: Shape, opt: Option<u64>) -> u64 {
    let .Some(limit) = opt else { return 0 }
    match s {
        .Pt(x, ..) if x <= limit => x
        .Pt(_, _) => 0
        .Empty => 0
    }
}`,
        hint: 'Change `.Pt(x, ..)` to `.Pt(x, _)`.',
        solutionCode: `pub enum Shape {
    Pt(u64, u64)
    Empty
}

pub fn pick_x(s: Shape, opt: Option<u64>) -> u64 {
    let .Some(limit) = opt else { return 0 }
    match s {
        .Pt(x, _) if x <= limit => x
        .Pt(_, _) => 0
        .Empty => 0
    }
}`,
        explanation:
          'Positional tuple patterns require `_` for every ignored field.',
        errorCode: 'syntax_error',
        mustInclude: ['.Pt(x, _)', 'let .Some(limit)'],
        mustExclude: ['..'],
      },
    ],
    challenge: {
      title: 'Classify events cleanly',
      goal: 'Implement `describe_event(ev: Event, opt_min: Option<u64>) -> str` using `let ... else` to unwrap `opt_min` (returning `"low"` if `.None`), an exhaustive `match` with a guard, and `is` alternative matching.',
      starterCode: `namespace app.classify

@derive(Copy, Eq)
pub enum Kind { Ping, Pong, Error }

@derive(Copy, Eq)
pub enum Event {
    Signal { kind: Kind, level: u64 }
    Reset
}

pub fn describe_event(ev: Event, opt_min: Option<u64>) -> str {
    // TODO: let ... else + exhaustive match with guard and is alternative
    ""
}

test "classifies events" {
    assert describe_event(.Signal { kind: .Ping, level: 8 }, .Some(5)) == "high-heartbeat"
    assert describe_event(.Signal { kind: .Error, level: 9 }, .Some(5)) == "alert"
    assert describe_event(.Reset, .None) == "low"
}`,
      solutionCode: `namespace app.classify

@derive(Copy, Eq)
pub enum Kind { Ping, Pong, Error }

@derive(Copy, Eq)
pub enum Event {
    Signal { kind: Kind, level: u64 }
    Reset
}

pub fn describe_event(ev: Event, opt_min: Option<u64>) -> str {
    let .Some(min_lvl) = opt_min else { return "low" }
    match ev {
        .Signal { kind, level } if kind is .Ping | .Pong && level >= min_lvl => "high-heartbeat"
        .Signal { kind, .. } if kind is .Error => "alert"
        .Signal { .. } => "quiet"
        .Reset => "reset"
    }
}

test "classifies events" {
    assert describe_event(.Signal { kind: .Ping, level: 8 }, .Some(5)) == "high-heartbeat"
    assert describe_event(.Signal { kind: .Error, level: 9 }, .Some(5)) == "alert"
    assert describe_event(.Reset, .None) == "low"
}`,
      cliCommand: 'blood test -k "classifies events"',
      verifyHints: [
        'Keep `kind is .Ping | .Pong` on the left of `&&` inside the guard.',
        'Use `..` in braced `.Signal { kind, .. }` to ignore unused fields.',
      ],
    },
  },

  // =========================================================================
  // Lesson 8: Ranges, Slices & for Loops
  // =========================================================================
  {
    id: 'core-loops-ranges',
    track: 'core',
    moduleTitle: 'Module 2: Data & Control Flow',
    order: 8,
    title: 'Ranges, Slices & for Loops',
    summary:
      'Iterate over half-open and inclusive ranges, scan byte literals and [T] slices, and eliminate boolean found flags with break values and for ... else.',
    durationMin: 6,
    xp: 110,
    concepts: [
      '0..n / 1..=n',
      'b"..." byte arrays',
      '[T] slices',
      'break value',
      'for ... else',
    ],
    sections: [
      {
        kind: 'prose',
        heading: 'Clean range and slice iteration',
        body: [
          'Use `for i in 0..n` for half-open ranges `[0, n)` and `for i in 1..=n` for inclusive ranges `[1, n]` — omit any type annotation on `i`. Byte string literals like `b"AB\\n"` produce a fixed `[u8; 3]` array that auto-borrows directly into any `[u8]` slice parameter.',
          'Every `for` loop is an expression: `break val` exits early with a value, and an optional `else { ... }` block runs only if the loop finishes without hitting `break`. That completely eliminates boilerplate `let found = false` flags.',
        ],
      },
      {
        kind: 'code',
        title: 'Scanning byte slices with for ... else and break',
        filename: 'src/scan.blood',
        code: `namespace app.scan

/// Returns the first value greater than target, or 0 if none matches.
pub fn first_above(xs: [u64], target: u64) -> u64 {
    for x in xs {
        if x > target { break x }
    } else {
        0
    }
}

/// Counts bytes before the first newline and computes a wrapping sum.
pub fn line_checksum(data: [u8]) -> (u64, u8) {
    let count: u64 = 0
    let sum: u8 = 0
    for i in 0..data.len() {
        let ch = data[i]
        if ch == '\\n' { break }
        count += 1
        sum = sum.wrapping_add(ch)
    }
    (count, sum)
}

test "scans bytes and finds first above" {
    let r = line_checksum(b"AB\\nZ")
    assert r.0 == 2
    assert r.1 == 131
}`,
        caption:
          'Notice how `b"AB\\nZ"` auto-borrows to `[u8]`, `data.len()` returns `u64`, and `for ... else` yields a value directly.',
        highlights: [
          { line: 6, note: 'break x exits immediately and becomes the loop\'s value.' },
          { line: 7, note: 'else runs only when the loop completes with no break.' },
          { line: 16, note: 'Omit the binder type on range loops: write for i in 0..data.len().' },
          { line: 26, note: 'Byte literal b"AB\\nZ" passes straight into a [u8] parameter.' },
        ],
        verify: true,
      },
      {
        kind: 'callout',
        tone: 'tip',
        title: 'No `.iter()` method needed',
        body: 'In Blood, you iterate directly with `for x in xs` on arrays and slices — there is no `.iter()` method. When we cover ownership in Module 3, you will also see `for x in mut xs` and `for x in move xs`.',
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'core-ranges-q1',
        prompt: 'When does the `else` block of a `for ... else` loop run?',
        options: [
          'Whenever `break` is executed.',
          'Only when the loop finishes naturally without hitting `break`.',
          'Only when the collection is empty.',
          'On every iteration after the first.',
        ],
        answerIndex: 1,
        explanation:
          '`for ... else` runs its `else` branch if and only if the loop completes without executing `break`.',
      },
      {
        kind: 'fix',
        id: 'core-ranges-q2',
        prompt: 'Fix the range loop syntax (no typed binder) and use `for ... else` to return `.None`.',
        brokenCode: `pub fn find_comma(data: [u8]) -> Option<u64> {
    for i: u64 in 0..data.len() {
        if data[i] == ',' { break .Some(i) }
    }
    .None
}`,
        hint: 'Remove `: u64` from the `for` header and attach `else { .None }` directly to the `for` loop.',
        solutionCode: `pub fn find_comma(data: [u8]) -> Option<u64> {
    for i in 0..data.len() {
        if data[i] == ',' { break .Some(i) }
    } else {
        .None
    }
}`,
        explanation:
          'Range loop binders omit type annotations (`for i in 0..n`), and `for ... else` returns the fallback value directly when no `break` runs.',
        errorCode: 'syntax_error',
        mustInclude: ['for i in 0..data.len()', 'else {'],
        mustExclude: ['for i: u64'],
      },
    ],
    challenge: {
      title: 'Find the first ASCII digit index',
      goal: 'Implement `first_digit(data: [u8]) -> Option<u64>` using `for i in 0..data.len()` and `for ... else`, returning `.Some(i)` for the first byte where `ch >= \'0\' && ch <= \'9\'` or `.None` if absent.',
      starterCode: `namespace app.digits

pub fn first_digit(data: [u8]) -> Option<u64> {
    // TODO: scan data with for ... else
    .None
}

test "finds first digit" {
    assert first_digit(b"abc7x") == .Some(3)
    assert first_digit(b"hello") == .None
}`,
      solutionCode: `namespace app.digits

pub fn first_digit(data: [u8]) -> Option<u64> {
    for i in 0..data.len() {
        let ch = data[i]
        if ch >= '0' && ch <= '9' {
            break .Some(i)
        }
    } else {
        .None
    }
}

test "finds first digit" {
    assert first_digit(b"abc7x") == .Some(3)
    assert first_digit(b"hello") == .None
}`,
      cliCommand: 'blood test -k "finds first digit"',
      verifyHints: [
        'Compare `ch >= \'0\' && ch <= \'9\'` using ASCII char literals.',
        'Use `break .Some(i)` and `else { .None }`.',
      ],
    },
  },

  // =========================================================================
  // Lesson 9: Stateful loop & continue(...)
  // =========================================================================
  {
    id: 'core-loops-state',
    track: 'core',
    moduleTitle: 'Module 2: Data & Control Flow',
    order: 9,
    title: 'Stateful loop & continue(...)',
    summary:
      'Write constant-stack state machines and accumulators using typed loop (...) headers, continue(...) state transitions, and break values.',
    durationMin: 7,
    xp: 120,
    concepts: [
      'stateful loop',
      'continue(state)',
      'break value',
      'no guaranteed TCO',
      'loop_arity_mismatch',
    ],
    sections: [
      {
        kind: 'prose',
        heading: 'Constant-stack state transitions without recursion',
        body: [
          'Blood has **no guaranteed tail-call optimization (TCO)**: deep recursive calls can still overflow the stack. Whenever depth depends on input, use a stateful `loop (i: u64 = 0, acc: u64 = 0) { ... }` instead.',
          'Every iteration either exits with `break val` or steps forward by passing **all** state variables in order to `continue(...)`. Passing the wrong count triggers `loop_arity_mismatch`, and a `loop` with no `break` or `return` triggers `infinite_loop_without_type`.',
        ],
      },
      {
        kind: 'code',
        title: 'Stateful sum and Collatz stepper',
        filename: 'src/state_loop.blood',
        code: `namespace app.state_loop

/// Constant-stack sum from 0 to n.
pub fn sum_to(n: u64) -> u64 {
    loop (i: u64 = 0, acc: u64 = 0) {
        if i > n { break acc }
        continue(i + 1, acc + i)
    }
}

/// Counts Collatz steps with zero stack growth.
pub fn collatz_steps(start: u64) -> u64 {
    loop (n: u64 = start, steps: u64 = 0) {
        if n <= 1 { break steps }
        if n % 2 == 0 {
            continue(n / 2, steps + 1)
        }
        continue(n * 3 + 1, steps + 1)
    }
}`,
        caption:
          'Every branch ends in `continue(...)` or `break`, keeping all state updates visible in one place.',
        highlights: [
          { line: 5, note: 'Declare typed initial state right in the loop header.' },
          { line: 6, note: 'break acc returns the final accumulated value.' },
          { line: 7, note: 'continue(...) must pass EVERY state variable in order.' },
        ],
        verify: true,
      },
      {
        kind: 'compare',
        title: 'Retired recur(...) vs continue(...)',
        avoidLabel: 'Avoid (retired)',
        avoid: `loop (i: u64 = 0, acc: u64 = 0) {
    if i > n { break acc }
    recur(i + 1, acc + i)
}`,
        preferLabel: 'Prefer (Blood 0.0.26)',
        prefer: `loop (i: u64 = 0, acc: u64 = 0) {
    if i > n { break acc }
    continue(i + 1, acc + i)
}`,
        note: '`recur` is retired (still reserved, so write `r#recur` if you need it as a field name). Always step stateful loops with `continue(...)`.',
      },
      {
        kind: 'lab',
        labId: 'loop-sim',
        title: 'Step through a stateful loop',
        caption: 'Watch loop state tuples update on every continue(...) until break returns the result.',
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'core-loops-q1',
        prompt: 'Why should you write a stateful `loop (...)` instead of tail recursion for unbounded inputs?',
        options: [
          'Blood forbids recursive functions completely.',
          'Blood has no guaranteed tail-call elimination, whereas stateful `loop` guarantees constant stack space.',
          'Recursive functions cannot return `u64`.',
          '`loop` automatically runs iterations in parallel.',
        ],
        answerIndex: 1,
        explanation:
          'Blood does not guarantee portable TCO, so deep recursion can overflow the stack. Stateful `loop` runs in constant stack space.',
      },
      {
        kind: 'fix',
        id: 'core-loops-q2',
        prompt: 'Replace `recur` with `continue` and pass both state variables.',
        brokenCode: `pub fn sum_to(n: u64) -> u64 {
    loop (i: u64 = 0, acc: u64 = 0) {
        if i > n { break acc }
        recur(i + 1)
    }
}`,
        hint: 'Change `recur(i + 1)` to `continue(i + 1, acc + i)`.',
        solutionCode: `pub fn sum_to(n: u64) -> u64 {
    loop (i: u64 = 0, acc: u64 = 0) {
        if i > n { break acc }
        continue(i + 1, acc + i)
    }
}`,
        explanation:
          'Stateful loops use `continue(...)` and require every state variable in declaration order (`loop_arity_mismatch` otherwise).',
        errorCode: 'loop_arity_mismatch',
        mustInclude: ['continue(i + 1, acc + i)'],
        mustExclude: ['recur('],
      },
    ],
    challenge: {
      title: 'Iterative Fibonacci with stateful loop',
      goal: 'Implement `fib(n: u64) -> u64` using `loop (i: u64 = 0, a: u64 = 0, b: u64 = 1)` that breaks with `a` when `i == n`.',
      starterCode: `namespace app.fib

pub fn fib(n: u64) -> u64 {
    // TODO: stateful loop with i, a, b
    0
}

test "computes fibonacci iteratively" {
    assert fib(0) == 0
    assert fib(1) == 1
    assert fib(10) == 55
}`,
      solutionCode: `namespace app.fib

pub fn fib(n: u64) -> u64 {
    loop (i: u64 = 0, a: u64 = 0, b: u64 = 1) {
        if i == n { break a }
        continue(i + 1, b, a + b)
    }
}

test "computes fibonacci iteratively" {
    assert fib(0) == 0
    assert fib(1) == 1
    assert fib(10) == 55
}`,
      cliCommand: 'blood test -k "computes fibonacci"',
      verifyHints: [
        'Pass all three state values to `continue(i + 1, b, a + b)`.',
        'Exit with `break a` so `fib(0) == 0` and `fib(1) == 1`.',
      ],
    },
  },
]
