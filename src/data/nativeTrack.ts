import type { Lesson } from '../types/curriculum'

export const NATIVE_TRACK: Lesson[] = [
  {
    id: 'native-manifest-window',
    track: 'native',
    moduleTitle: 'Desktop UI with pkg/ui',
    order: 1,
    title: 'package.blood FFI Grants & ui.WindowHost',
    summary:
      'Declare native UI dependencies with explicit FFI and callback permissions in package.blood, then open a GPU-accelerated window with provide { ui.WindowHost }.',
    durationMin: 6,
    xp: 110,
    concepts: ['package.blood', 'allow_ffi', 'allow_callbacks', 'ui.WindowHost', 'ui.app.run'],
    sections: [
      {
        kind: 'prose',
        heading: 'One state loop, native GPU backends',
        body: [
          'Blood ships its own native UI stack in `pkg/ui` and `pkg/ui/app`, without an embedded browser or a C++ widget toolkit. Your app drives a retained scene through a small functional loop: `ui.app.run(title, width, height, state, draw, on)` takes an initial state value and two functions that you write yourself.',
          '`pkg/ui` does not ship built-in `Msg`, `State`, `draw`, or `on` definitions—you declare your own message enum (`Msg`), your own state struct (`State`, which can start empty as `State {}`), a `draw(s: State, mut v: ui.View<Msg>)` function that describes the frame, and an `on(mut s: State, move msg: Msg, mut cmds: ui.Cmds<Msg>)` function that handles events.',
          'On macOS 15+ arm64, `pkg/ui` renders directly through Metal; on Linux, it renders through Vulkan via wgpu. Because platform widgets stay out of your state types, the same view core moves cleanly to iOS, Android, or the browser.',
        ],
      },
      {
        kind: 'code',
        title: 'Declare entry point and UI FFI grants in package.blood',
        filename: 'package.blood',
        caption:
          'Native windowing crosses into the OS event loop, so the manifest declares the binary `entry` point, explicit FFI access, and the live resize callback.',
        code: `Package {
    name: "notes_app"
    entry: "notes_app.main"
    deps: [
        Dep {
            name: "ui"
            source: .Blood
            allow_ffi: true
            allow_callbacks: ["blood_ui_live_relayout_cb"]
        }
        Dep {
            name: "ui.app"
            source: .Blood
            allow_ffi: true
        }
    ]
}`,
        highlights: [
          {
            line: 3,
            note: '`entry` must match `<namespace>.main` in your source file (here `notes_app.main`) so `blood run` and `blood build` know where to start.',
          },
          {
            line: 8,
            note: '`allow_ffi: true` lets `pkg/ui` talk to Metal, Vulkan/wgpu, and OS window APIs.',
          },
          {
            line: 9,
            note: '`blood_ui_live_relayout_cb` permits the OS shell to call back into Blood during live window resizing.',
          },
          {
            line: 12,
            note: '`ui.app` wraps scene creation, event pumping, and window lifecycle into `ui.app.run`.',
          },
        ],
      },
      {
        kind: 'code',
        title: 'A minimal complete window (Msg, State, draw, on, main)',
        filename: 'src/native_manifest_window.blood',
        caption:
          'Because `ui.app.run` expects your own types and handlers, define `Msg`, `State`, `draw`, and `on` in the same namespace as `main`.',
        code: `namespace notes_app

@derive(Copy, Eq)
pub enum Msg {
    Noop
}

@derive(Copy)
pub struct State {}

priv fn draw(_s: State, mut v: ui.View<Msg>) {
    v.col("root", ui.Box { gap: 8.0 }) { mut v =>
        v.label("Notes")
    }
}

priv fn on(mut _s: State, move msg: Msg, mut _cmds: ui.Cmds<Msg>) {
    match move msg {
        .Noop => ()
    }
}

pub fn main() -> u8 {
    provide { ui.WindowHost } {
        ui.app.run("Notes", 400.0, 260.0, State {}, draw, on)
    }
}`,
        highlights: [
          {
            line: 4,
            note: 'Define your own `Msg` enum. Even a static window needs at least one variant (like `Noop`).',
          },
          {
            line: 9,
            note: 'Define your own `State` struct. It can be empty (`{}`) until your app stores data.',
          },
          {
            line: 11,
            note: '`draw` borrows `State` and emits scene nodes into `mut v: ui.View<Msg>`; `v.label("Notes")` renders static text.',
          },
          {
            line: 17,
            note: '`on` takes `mut` state, consumes `move msg: Msg`, and receives `mut ui.Cmds<Msg>` for side effects.',
          },
          {
            line: 24,
            note: '`provide { ui.WindowHost }` supplies the native Metal or Vulkan/wgpu window backend for `ui.app.run`.',
          },
        ],
      },
      {
        kind: 'callout',
        tone: 'warning',
        title: 'Run blood pkg lock after editing package.blood',
        body: 'Whenever a package lists external `deps` like `ui` and `ui.app`, run `blood pkg lock` once to generate `package.lock`. Until it exists, `blood load .`, `blood check`, and `rite check` will stop and ask you to run `blood pkg lock`.',
      },
      {
        kind: 'callout',
        tone: 'mental-model',
        title: 'Why .Dark skips ui.tokens',
        body: 'Adding `ui` and `ui.app` in `package.blood` is enough when you pass `.Dark` to `ui.kit` widgets. You only need a direct `ui.tokens` dependency if you customize design tokens or share them with `pkg/tui`.',
      },
      {
        kind: 'compare',
        title: 'Providing ui.WindowHost and dot-path calls',
        avoidLabel: 'Missing entry/grants, WindowHost, or using ::',
        avoid: `Dep { name: "ui", source: .Blood }
// missing allow_ffi and blood_ui_live_relayout_cb

pub fn main() -> u8 {
    ui::app::run("Notes", 400.0, 260.0, State {}, draw, on)
}`,
        preferLabel: 'Explicit manifest grants, dot paths, and WindowHost',
        prefer: `Dep {
    name: "ui"
    source: .Blood
    allow_ffi: true
    allow_callbacks: ["blood_ui_live_relayout_cb"]
}

pub fn main() -> u8 {
    provide { ui.WindowHost } {
        ui.app.run("Notes", 400.0, 260.0, State {}, draw, on)
    }
}`,
        note: '`ui.app.run` returns `0` on clean close or `2` if opening the native window fails. Blood requires dot paths (`.`), an explicit `provide { ui.WindowHost }` at the root, and your own `State`, `draw`, and `on` definitions.',
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'native-manifest-window-q1',
        prompt: 'Which exit code does `ui.app.run(...)` return when opening the native window fails?',
        options: ['0', '1', '2', '101'],
        answerIndex: 2,
        explanation:
          '`ui.app.run` returns `0` on a clean close and `2` when opening the window fails. Exit `101` is reserved for runtime traps.',
      },
      {
        kind: 'fix',
        id: 'native-manifest-window-q2',
        prompt: 'Fix this `main` function (assuming your app already defines `State`, `draw`, and `on`) so it uses valid Blood 0.0.30 dot paths and provides the required window host service.',
        brokenCode: `pub fn main() -> u8 {
    ui::app::run("Notes", 400.0, 260.0, State {}, draw, on)
}`,
        hint: 'Replace `::` with `.` and wrap the call in `provide { ui.WindowHost } { ... }`.',
        solutionCode: `pub fn main() -> u8 {
    provide { ui.WindowHost } {
        ui.app.run("Notes", 400.0, 260.0, State {}, draw, on)
    }
}`,
        explanation:
          'Blood uses dot paths (`ui.app.run`) and requires `provide { ui.WindowHost }` to supply the native Metal or Vulkan/wgpu backend.',
        mustInclude: ['provide', 'ui.WindowHost', 'ui.app.run'],
        mustExclude: ['::'],
      },
    ],
    challenge: {
      title: 'Wire Up a WindowHost Entry Point',
      goal: 'Complete `main` so it provides `ui.WindowHost`, launches a 400x260 `"Notes"` window using the `Msg`, `State`, `draw`, and `on` definitions in the file, and returns `ui.app.run`\'s `u8` exit status. `package.blood` is preconfigured with `entry: "notes_app.main"` and the `ui`/`ui.app` deps (auto-locked on scaffold).',
      packageBlood: `Package {
    name: "native_manifest_window"
    entry: "notes_app.main"
    deps: [
        Dep {
            name: "ui"
            source: .Blood
            allow_ffi: true
            allow_callbacks: ["blood_ui_live_relayout_cb"]
        }
        Dep {
            name: "ui.app"
            source: .Blood
            allow_ffi: true
        }
    ]
}
`,
      starterCode: `namespace notes_app

// ui.app.run expects your own Msg enum, State struct, draw fn, and on fn.
@derive(Copy, Eq)
pub enum Msg {
    Noop
}

@derive(Copy)
pub struct State {}

priv fn draw(_s: State, mut v: ui.View<Msg>) {
    v.col("root", ui.Box { gap: 8.0 }) { mut v =>
        v.label("Notes")
    }
}

priv fn on(mut _s: State, move msg: Msg, mut _cmds: ui.Cmds<Msg>) {
    match move msg {
        .Noop => ()
    }
}

pub fn main() -> u8 {
    // TODO: wrap ui.app.run("Notes", 400.0, 260.0, State {}, draw, on) inside provide { ui.WindowHost } { ... }
    2
}`,
      solutionCode: `namespace notes_app

@derive(Copy, Eq)
pub enum Msg {
    Noop
}

@derive(Copy)
pub struct State {}

priv fn draw(_s: State, mut v: ui.View<Msg>) {
    v.col("root", ui.Box { gap: 8.0 }) { mut v =>
        v.label("Notes")
    }
}

priv fn on(mut _s: State, move msg: Msg, mut _cmds: ui.Cmds<Msg>) {
    match move msg {
        .Noop => ()
    }
}

pub fn main() -> u8 {
    provide { ui.WindowHost } {
        ui.app.run("Notes", 400.0, 260.0, State {}, draw, on)
    }
}`,
      cliCommand: 'blood pkg lock && blood check && blood run notes_app.main',
      verifyHints: [
        'Wrap `ui.app.run("Notes", 400.0, 260.0, State {}, draw, on)` inside `provide { ui.WindowHost } { ... }`.',
        'Keep your own `Msg`, `State`, `draw`, and `on` definitions in the file—`ui.app.run` expects them as arguments.',
        'Ensure `package.blood` sets `entry: "notes_app.main"`, grants `allow_ffi: true` and `allow_callbacks: ["blood_ui_live_relayout_cb"]` on `ui`, and run `blood pkg lock` once before `rite check`.',
      ],
    },
  },
  {
    id: 'native-first-window',
    track: 'native',
    moduleTitle: 'Desktop UI with pkg/ui',
    order: 2,
    title: 'The draw / on Loop, v.text, v.button & ui.kit.switch',
    summary:
      'Build your first interactive desktop window by connecting Msg enums, state structs, v.text, v.button, and ui.kit.switch inside draw and on.',
    durationMin: 7,
    xp: 120,
    concepts: ['draw / on loop', 'ui.View<Msg>', 'v.text', 'v.button', 'ui.kit.switch'],
    sections: [
      {
        kind: 'prose',
        heading: 'Immutable draw, message-driven on',
        body: [
          'Every `pkg/ui` app splits into two functions: `draw(s, mut v: ui.View<Msg>)` borrows your state and emits scene nodes, while `on(mut s, move msg, mut cmds)` mutates state in response to a `Msg` enum.',
          'Inside a container like `v.col`, render static text with `v.label("...")` or styled keyed text with `v.text("key", label, style)` (pass `ui.StyleId.none()` for plain body text), clickable actions with `v.button("key", label, Msg.Reset)`, and native controls with `ui.kit.switch(mut v, "key", label, checked, Msg.Flip, .Dark)`.',
        ],
      },
      {
        kind: 'code',
        title: 'A complete runnable desktop app',
        filename: 'src/app.blood',
        caption:
          'State, messages, `v.text`, `v.button`, `ui.kit.switch`, and `ui.app.run` all fit on one screen.',
        code: `namespace app

@derive(Copy, Eq)
pub enum Msg {
    Flip
    Reset
}

@derive(Copy)
pub struct Prefs {
    checked: bool = false
    flips: u64 = 0
}

fn draw(s: Prefs, mut v: ui.View<Msg>) {
    v.col("root", ui.Box { gap: 10.0 }) { mut v =>
        ui.kit.switch(mut v, "toggle", "Notifications", s.checked, Msg.Flip, .Dark)
        v.text("count", "Toggles: \${s.flips}", ui.StyleId.none())
        v.button("reset", "Reset", Msg.Reset)
    }
}

fn on(mut s: Prefs, move msg: Msg, mut _cmds: ui.Cmds<Msg>) {
    match move msg {
        Msg.Flip => {
            s.checked = !s.checked
            s.flips += 1
        }
        Msg.Reset => {
            s.checked = false
            s.flips = 0
        }
    }
}

pub fn main() -> u8 {
    provide { ui.WindowHost } {
        ui.app.run("Prefs", 360.0, 220.0, Prefs {}, draw, on)
    }
}`,
        highlights: [
          {
            line: 3,
            note: 'Plain enums without heap fields can derive `Copy, Eq` for zero-alloc dispatch.',
          },
          {
            line: 17,
            note: '`ui.kit.switch` takes `mut v`, a unique key, a label, current bool, click message, and `.Dark`.',
          },
          {
            line: 18,
            note: '`v.text` draws a keyed text leaf with a `StyleId` (`ui.StyleId.none()` for plain body text); `"Toggles: \${s.flips}"` interpolates state cleanly.',
          },
          {
            line: 19,
            note: '`v.button` draws a keyed button that sends `Msg.Reset` into `on` when clicked.',
          },
          {
            line: 23,
            note: '`on` mutates `s`, consumes `move msg`, and optionally pushes follow-up `ui.Cmds<Msg>`.',
          },
        ],
      },
      {
        kind: 'callout',
        tone: 'warning',
        title: 'Calling a needs function inside on',
        body: 'Callback parameter types in Blood cannot write `needs { ... }` clauses. Pass a bare `fn` like `on` when it stays pure, or pass an inline closure `{ mut s, move msg, mut cmds => ... }` directly to `ui.app.run` whenever the handler calls a service-requiring helper.',
      },
      {
        kind: 'table',
        title: 'pkg/ui ecosystem entry points',
        headers: ['Target', 'Entry point', 'Backend / notes'],
        rows: [
          ['Single desktop window', '`ui.app.run`', 'Metal (macOS), Vulkan/wgpu (Linux); returns `0` or `2`'],
          ['Multi-window desktop', '`ui.app.Runner`', 'Keyed windows via `Runner.open<WinId, Msg>()`'],
          ['iOS / Web', '`ui.App<Msg>`', '`ui.ios.Surface<Msg>` and `ui.web.Surface<Msg>`'],
          ['UI kit & OS hooks', '`ui.kit`, `ui.desktop.Host`', 'Ready widgets and `.Live` / `.Memory` dialogs'],
          ['Terminal UI', '`pkg/tui` + `tui.Runtime`', 'Zero-C cell layout over `pkg/terminal`'],
        ],
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'native-first-window-q1',
        prompt: 'Why must `Dep { name: "ui", ... }` include `allow_callbacks: ["blood_ui_live_relayout_cb"]`?',
        options: [
          'To let `ui.kit.switch` toggle boolean fields',
          'To allow the OS window shell to call back into Blood during live resize relayout',
          'To enable dark mode color tokens on macOS',
          'To compile shaders in a background thread',
        ],
        answerIndex: 1,
        explanation:
          'Live window resizing on native OS shells invokes `blood_ui_live_relayout_cb` across the FFI boundary. Blood denies undeclared C-to-Blood callbacks unless listed in `allow_callbacks`.',
      },
      {
        kind: 'choice',
        id: 'native-first-window-q2',
        prompt: 'How do you call a helper function with `needs { std.sys.Fs }` from your `ui.app.run` message handler?',
        options: [
          'Add `needs { std.sys.Fs }` to `ui.app.run` callback type parameters',
          'Pass an inline closure `{ mut s, move msg, mut cmds => ... }` directly to `ui.app.run`',
          'Use `unsafe` to strip the `needs` clause',
          'Call the helper inside `draw` instead',
        ],
        answerIndex: 1,
        explanation:
          'Callback parameter types cannot declare `needs { ... }`, so pass an inline closure directly to `ui.app.run` when your handler needs a provided service.',
      },
    ],
    challenge: {
      title: 'Desktop Toggle & Reset Window',
      goal: 'Extend the starter `Prefs` app so `Msg` supports `Flip` and `Reset`, display the toggle count with `v.text`, and add a `v.button` that sends `Msg.Reset`.',
      packageBlood: `Package {
    name: "native_first_window"
    entry: "app.main"
    deps: [
        Dep {
            name: "ui"
            source: .Blood
            allow_ffi: true
            allow_callbacks: ["blood_ui_live_relayout_cb"]
        }
        Dep {
            name: "ui.app"
            source: .Blood
            allow_ffi: true
        }
    ]
}
`,
      starterCode: `namespace app

@derive(Copy, Eq)
pub enum Msg {
    Flip
    // TODO: add Reset
}

@derive(Copy)
pub struct Prefs {
    checked: bool = false
    flips: u64 = 0
}

fn draw(s: Prefs, mut v: ui.View<Msg>) {
    v.col("root", ui.Box { gap: 8.0 }) { mut v =>
        ui.kit.switch(mut v, "toggle", "Notifications", s.checked, Msg.Flip, .Dark)
        // TODO: render v.text("count", "Toggles: \${s.flips}", ui.StyleId.none()) and v.button("reset", "Reset", Msg.Reset)
    }
}

fn on(mut s: Prefs, move msg: Msg, mut _cmds: ui.Cmds<Msg>) {
    match move msg {
        Msg.Flip => {
            s.checked = !s.checked
            s.flips += 1
        }
        // TODO: handle Msg.Reset by clearing s.checked and s.flips
    }
}

pub fn main() -> u8 {
    provide { ui.WindowHost } {
        ui.app.run("Prefs", 360.0, 220.0, Prefs {}, draw, on)
    }
}

impl ui.App<Msg> for Prefs {
    fn draw(s: Prefs, mut v: ui.View<Msg>) { draw(s, mut v) }
    fn on(mut s: Prefs, msg: Msg, mut cmds: ui.Cmds<Msg>) { on(mut s, move msg, mut cmds) }
}

test "flip, reset, count text, and reset button" {
    let sh = ui.FakeShell {}
    let w = ui.Scene.open<Msg>(256, 360.0, 220.0)
    let text = ui.OutlineText { advance: 8.0, line: 16.0, ascent: 12.0, cap: 10.0 }
    let state = Prefs {}

    ui.dispatch(mut w, mut state, Msg.Flip)
    assert(state.checked)
    assert(state.flips == 1)

    let _ = ui.Scene.step_outline(mut w, state, mut sh, text)
    assert(sh.runs >= 3)
    assert(sh.hits >= 2)

    ui.dispatch(mut w, mut state, Msg.Reset)
    assert(!state.checked)
    assert(state.flips == 0)
}`,
      solutionCode: `namespace app

@derive(Copy, Eq)
pub enum Msg {
    Flip
    Reset
}

@derive(Copy)
pub struct Prefs {
    checked: bool = false
    flips: u64 = 0
}

fn draw(s: Prefs, mut v: ui.View<Msg>) {
    v.col("root", ui.Box { gap: 10.0 }) { mut v =>
        ui.kit.switch(mut v, "toggle", "Notifications", s.checked, Msg.Flip, .Dark)
        v.text("count", "Toggles: \${s.flips}", ui.StyleId.none())
        v.button("reset", "Reset", Msg.Reset)
    }
}

fn on(mut s: Prefs, move msg: Msg, mut _cmds: ui.Cmds<Msg>) {
    match move msg {
        Msg.Flip => {
            s.checked = !s.checked
            s.flips += 1
        }
        Msg.Reset => {
            s.checked = false
            s.flips = 0
        }
    }
}

pub fn main() -> u8 {
    provide { ui.WindowHost } {
        ui.app.run("Prefs", 360.0, 220.0, Prefs {}, draw, on)
    }
}

impl ui.App<Msg> for Prefs {
    fn draw(s: Prefs, mut v: ui.View<Msg>) { draw(s, mut v) }
    fn on(mut s: Prefs, msg: Msg, mut cmds: ui.Cmds<Msg>) { on(mut s, move msg, mut cmds) }
}

test "flip, reset, count text, and reset button" {
    let sh = ui.FakeShell {}
    let w = ui.Scene.open<Msg>(256, 360.0, 220.0)
    let text = ui.OutlineText { advance: 8.0, line: 16.0, ascent: 12.0, cap: 10.0 }
    let state = Prefs {}

    ui.dispatch(mut w, mut state, Msg.Flip)
    assert(state.checked)
    assert(state.flips == 1)

    let _ = ui.Scene.step_outline(mut w, state, mut sh, text)
    assert(sh.runs >= 3)
    assert(sh.hits >= 2)

    ui.dispatch(mut w, mut state, Msg.Reset)
    assert(!state.checked)
    assert(state.flips == 0)
}`,
      cliCommand: 'blood test && blood check && blood run app.main',
      verifyHints: [
        'Add `Reset` to `pub enum Msg` and handle it in `match move msg`.',
        'Use `v.text("count", "Toggles: \${s.flips}", ui.StyleId.none())` and `v.button("reset", "Reset", Msg.Reset)` inside `v.col`.',
        'Keep `provide { ui.WindowHost }` around `ui.app.run`.',
      ],
    },
  },
  {
    id: 'native-scoped-layout',
    track: 'native',
    moduleTitle: 'Desktop UI with pkg/ui',
    order: 3,
    title: 'defer-Scoped Containers & ui.Box Geometry',
    summary:
      'Compose balanced scene trees with defer-scoped trailing blocks, size containers with layout-only ui.Box, build nested keys with ui.key, and wire click targets with v.on_click.',
    durationMin: 7,
    xp: 130,
    concepts: ['v.col / row / stack / scroll', 'ui.Box', 'ui.key().child()', 'v.on_click', 'defer'],
    sections: [
      {
        kind: 'prose',
        heading: 'Scoped builders guarantee balanced scene trees',
        body: [
          'Every container in `pkg/ui` (`v.col`, `v.row`, `v.stack`, `v.scroll`, plus `grid`, `list`, and `col_rev` / `row_rev`) takes a key, a `ui.Box`, and a trailing closure `{ mut v => ... }`. Internally, Blood closes the group with `defer`, so early returns can never leave a dangling open container.',
          'Reserve manual `open_*` and `end(move g)` calls for low-level widget primitives paired with an immediate `defer`.',
        ],
      },
      {
        kind: 'prose',
        heading: 'ui.Box owns geometry only, while v.on_click wires hits',
        body: [
          '`ui.Box` is strictly layout-only: `w`, `h` (default `.Hug`; use `.Fill` to expand), `gap`, `align`, `justify`, `pad` (default `ui.Insets.unset()`), and `style`. When `Box.pad` is set via `.with_pad_all` or `.with_pad_xy`, it overrides `Style.pad`.',
          'Containers like `v.row` and `v.col` take unique `str` keys (or integer indices with `v.row_ix` / `v.col_ix` inside loops). Use `ui.key("row").child("alpha")` when you need a stable `ui.Id` for `cmds.focus(...)`, `cmds.animate(...)`, or `Style.with_focus_for(...)`. Attach `v.on_click(Msg.Refresh)` inside any container block to make that whole region clickable.',
        ],
      },
      {
        kind: 'code',
        title: 'Nested layout containers, keys, and v.on_click',
        filename: 'src/feed.blood',
        caption:
          'Combine `v.col`, `v.row`, `v.stack`, and `v.scroll` with `.Fill` sizing, unique string keys, and `v.on_click`.',
        code: `namespace feed

@derive(Copy, Eq)
pub enum Msg {
    Refresh
}

@derive(Copy)
pub struct State {
    ready: bool = true
}

pub fn draw(s: State, mut v: ui.View<Msg>) {
    v.col("root", ui.Box { gap: 12.0, h: .Fill }.with_pad_all(12.0)) { mut v =>
        v.stack("banner", ui.Box { gap: 4.0 }.with_pad_xy(12.0, 8.0)) { mut v =>
            v.label(if s.ready { "GPU ready" } else { "Starting..." })
        }
        v.scroll("feed", ui.Box { gap: 6.0, h: .Fill }) { mut v =>
            v.row("row_alpha", ui.Box { gap: 8.0, align: .Center }) { mut v =>
                v.label("Metal command buffer ready")
                v.on_click(Msg.Refresh)
            }
        }
    }
}`,
        highlights: [
          {
            line: 14,
            note: '`h: .Fill` expands the column to fill the window; `.with_pad_all(12.0)` sets uniform insets.',
          },
          {
            line: 18,
            note: '`v.scroll` clips and scrolls overflow when its height is bounded by `.Fill` or `.Fixed(...)`.',
          },
          {
            line: 19,
            note: '`v.row` takes a unique `str` key (use `v.row_ix` in loops, or `ui.key("row").child("alpha")` when you need a `ui.Id`).',
          },
          {
            line: 21,
            note: '`v.on_click(Msg.Refresh)` binds a click hit target directly to the enclosing `v.row`.',
          },
        ],
      },
      {
        kind: 'table',
        title: 'Core layout containers and Box fields',
        headers: ['API', 'Role', 'Notes'],
        rows: [
          ['`v.col` / `v.row`', 'Vertical / horizontal flex', 'Supports `gap`, `align`, `justify`'],
          ['`v.stack`', 'Layered overlay box', 'Stacks children in paint order'],
          ['`v.scroll`', 'Scrollable viewport', 'Pair with `h: .Fill` or `h: .Fixed(...)`'],
          ['`ui.Box`', 'Geometry only', 'No colors or borders; set `Box.pad` overrides `Style.pad`'],
          ['`v.on_click(msg)`', 'Hit-test action', 'Attaches a click message to the current container or leaf'],
        ],
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'native-scoped-layout-q1',
        prompt: 'What happens when both `Box.pad` and `Style.pad` are set on a container?',
        options: [
          'They are added together',
          '`Style.pad` always wins',
          'Set `Box.pad` overrides `Style.pad`',
          'The compiler rejects the program with a type error',
        ],
        answerIndex: 2,
        explanation:
          '`Box.pad` defaults to `ui.Insets.unset()`. When explicitly set (for example via `.with_pad_all(12.0)`), it overrides `Style.pad`.',
      },
      {
        kind: 'choice',
        id: 'native-scoped-layout-q2',
        prompt: 'Why do `v.col`, `v.row`, and `v.scroll` take a trailing `{ mut v => ... }` closure?',
        options: [
          'So Blood can run each container on a separate OS thread',
          'So the container closes via `defer` and can never leave an unbalanced scene tree',
          'Because `ui.Box` cannot be passed to normal functions',
          'To delay layout until the next frame',
        ],
        answerIndex: 1,
        explanation:
          'Trailing scoped closures pair open/close with `defer`, guaranteeing balanced scene trees even when an early `return` happens inside the block.',
      },
    ],
    challenge: {
      title: 'Clickable Scroll Feed with Distinct Row Keys',
      goal: 'Build a `.Fill` `v.col` containing a `v.scroll` list with two `v.row` entries keyed `"item_one"` and `"item_two"`, each wired with `v.on_click(Msg.Select)`.',
      packageBlood: `Package {
    name: "native_scoped_layout"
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
      starterCode: `namespace feed_list

@derive(Copy, Eq)
pub enum Msg {
    Select
}

pub fn draw(mut v: ui.View<Msg>) {
    // TODO: v.col("root", .Fill) -> v.scroll("items", .Fill) -> two clickable v.row entries
    let _ = v
}`,
      solutionCode: `namespace feed_list

@derive(Copy, Eq)
pub enum Msg {
    Select
}

pub fn draw(mut v: ui.View<Msg>) {
    v.col("root", ui.Box { gap: 8.0, h: .Fill }.with_pad_all(10.0)) { mut v =>
        v.scroll("items", ui.Box { gap: 6.0, h: .Fill }) { mut v =>
            v.row("item_one", ui.Box { gap: 8.0 }) { mut v =>
                v.label("First entry")
                v.on_click(Msg.Select)
            }
            v.row("item_two", ui.Box { gap: 8.0 }) { mut v =>
                v.label("Second entry")
                v.on_click(Msg.Select)
            }
        }
    }
}`,
      cliCommand: 'blood check && blood test',
      verifyHints: [
        'Set `h: .Fill` on both the outer `v.col` and inner `v.scroll`.',
        'Pass distinct `str` keys `"item_one"` and `"item_two"` to `v.row`.',
        'Call `v.on_click(Msg.Select)` inside each `v.row` block.',
      ],
    },
  },
  {
    id: 'native-layout-styles',
    track: 'native',
    moduleTitle: 'Desktop UI with pkg/ui',
    order: 4,
    title: 'ui.Style, StyleId Interning & ui.kit',
    summary:
      'Keep visuals immutable with ui.Style, intern frame-scoped StyleId handles via v.style, compose ui.kit controls, and explore live layouts in the native UI simulator.',
    durationMin: 8,
    xp: 150,
    concepts: ['ui.Style', 'StyleId', 'v.style(...)', 'Scene.intern_style', 'ui.kit'],
    sections: [
      {
        kind: 'prose',
        heading: 'Immutable ui.Style values intern into StyleId',
        body: [
          '`ui.Style` derives `Eq, Hash, Copy` and owns visuals: `pad`, `bg`, `hover_bg`, `pressed_bg`, `border`, `color`, `font`, `radius`, `corners`, `opacity`, `clip_children`, `transition`, and overlay flags. Derive variants with `with_bg`, `with_pad_all`, `with_radius`, `with_corners`, and `with_border`, or record update syntax `ui.Style { ..., ..base }`.',
          'Call `v.style(...)` inside `draw` (or `Scene.intern_style` outside `draw`) to receive a deduplicated, frame-scoped `StyleId`. Because styles are immutable value keys, there are no post-hoc setters that trigger dirty-flag cascades.',
        ],
      },
      {
        kind: 'code',
        title: 'Build a styled inspector card with ui.kit',
        filename: 'src/panel.blood',
        caption:
          'Intern an immutable `ui.Style` once per frame and combine it with `ui.kit.segments`, `switch`, and `rolling_number`.',
        code: `namespace panel

@derive(Copy, Eq)
pub enum Msg {
    SelectTab { tab: u64 }
    ToggleLive
}

@derive(Copy)
pub struct State {
    tab: u64 = 0
    live: bool = true
    fps: u64 = 120
}

pub fn draw(s: State, mut v: ui.View<Msg>) {
    let base = ui.Style.plain().with_pad_all(16.0).with_radius(12.0)
    let card_style = v.style(base.with_bg(ui.Color.from_rgb(0x1E222A, 1.0)))
    let nt = ui.kit.NumberType.from_theme(.Dark, 24.0)

    v.col("root", ui.Box { gap: 12.0, h: .Fill, style: card_style }) { mut v =>
        v.row("header", ui.Box { gap: 10.0, align: .Center }) { mut v =>
            ui.kit.segments(mut v, "tabs", ["Overview", "Metrics", "Logs"], s.tab, 260.0, .Dark) { ix =>
                Msg.SelectTab { tab: ix }
            }
            ui.kit.switch(mut v, "live", "Live", s.live, Msg.ToggleLive, .Dark)
        }
        v.stack("hero", ui.Box { gap: 4.0 }.with_pad_xy(12.0, 8.0)) { mut v =>
            if (motion.Odometer.new(s.fps, 3, 0.25) is .Some(odom)) {
                ui.kit.rolling_number(mut v, "fps", odom, nt)
            }
            v.label("fps target")
        }
    }
}`,
        highlights: [
          {
            line: 17,
            note: 'Start from `ui.Style.plain()` and derive variants with `with_*` methods and `ui.Color.from_rgb(...)`.',
          },
          {
            line: 18,
            note: '`v.style(...)` interns the value into a compact, frame-scoped `StyleId`.',
          },
          {
            line: 22,
            note: 'Pass `style: card_style` into `ui.Box` to apply visuals to the container.',
          },
          {
            line: 24,
            note: '`ui.kit.segments`, `switch`, and `rolling_number` (taking `motion.Odometer` + `NumberType`) share `.Dark` styling.',
          },
        ],
      },
      {
        kind: 'compare',
        title: 'Immutable StyleId vs post-hoc mutation',
        avoidLabel: 'Mixing visuals into ui.Box or passing raw u64 colors',
        avoid: `let st = v.style(ui.Style.plain().with_bg(0x22252CFF))
v.col("card", ui.Box { bg: 0x22252CFF, radius: 8.0 }) { mut v =>
    v.label("Hello")
}`,
        preferLabel: 'Interning ui.Style with ui.Color.from_rgb and assigning StyleId',
        prefer: `let card = ui.Style.plain()
    .with_bg(ui.Color.from_rgb(0x22252C, 1.0))
    .with_radius(8.0)
let card_id = v.style(card)
v.col("card", ui.Box { style: card_id }.with_pad_all(12.0)) { mut v =>
    v.label("Hello")
}`,
        note: '`StyleId` is frame-scoped and has no setters. Put visual properties on `ui.Style` using `ui.Color.from_rgb(...)`, intern with `v.style(...)`, and attach via `Box { style: card_id }`.',
      },
      {
        kind: 'lab',
        labId: 'native-ui-sim',
        title: 'Live cross-platform pkg/ui simulator',
        caption:
          'Experiment with `ui.Box` spacing, `ui.Style` padding/radius, and `ui.kit` controls while inspecting how the same `draw` tree targets desktop, iOS, Web, and terminal.',
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'native-layout-styles-q1',
        prompt: 'How long is a `StyleId` returned by `v.style(...)` valid?',
        options: [
          'For the entire process lifetime',
          'Frame-scoped (valid only for the current draw frame)',
          'Until the user switches light/dark theme',
          'Only inside `v.scroll` blocks',
        ],
        answerIndex: 1,
        explanation:
          '`StyleId` handles are frame-scoped and immutable. Outside `draw`, use `Scene.intern_style` when building scenes directly.',
      },
      {
        kind: 'fix',
        id: 'native-layout-styles-q2',
        prompt: 'Fix this snippet so the visual background is defined on `ui.Style`, interned with `v.style(...)`, and passed into `ui.Box`.',
        brokenCode: `fn draw(mut v: ui.View<Msg>) {
    v.col("box", ui.Box { gap: 8.0, bg: ui.Color.from_rgb(0x1A1D24, 1.0) }) { mut v =>
        v.label("Ready")
    }
}`,
        hint: 'Create a `ui.Style.plain()` with `.with_bg(ui.Color.from_rgb(...))`, call `v.style(...)`, and pass `style:` on `ui.Box`.',
        solutionCode: `fn draw(mut v: ui.View<Msg>) {
    let st = v.style(ui.Style.plain().with_bg(ui.Color.from_rgb(0x1A1D24, 1.0)))
    v.col("box", ui.Box { gap: 8.0, style: st }) { mut v =>
        v.label("Ready")
    }
}`,
        explanation:
          '`ui.Box` is layout-only and has no `bg` field. Put visual properties on `ui.Style`, intern it via `v.style(...)`, and assign `style: st`.',
        mustInclude: ['ui.Style', 'with_bg', 'v.style(', 'style:'],
        mustExclude: ['Box { gap: 8.0, bg:'],
      },
    ],
    challenge: {
      title: 'Build a Token-Styled Status Strip',
      goal: 'Create a horizontal `v.row` card with an interned `ui.Style` (background, radius, and padding), a `ui.kit.switch`, and a `ui.kit.rolling_number` readout.',
      packageBlood: `Package {
    name: "native_layout_styles"
    deps: [
        Dep {
            name: "ui"
            source: .Blood
            allow_ffi: true
            allow_callbacks: ["blood_ui_live_relayout_cb"]
        }
        Dep {
            name: "motion"
            source: .Blood
        }
    ]
}
`,
      starterCode: `namespace strip

@derive(Copy, Eq)
pub enum Msg {
    Toggle
}

@derive(Copy)
pub struct State {
    active: bool = true
    jobs: u64 = 42
}

pub fn draw(s: State, mut v: ui.View<Msg>) {
    // TODO: intern a rounded dark ui.Style with padding
    // TODO: render v.row with switch and rolling_number
    let _ = s
    let _ = v
}`,
      solutionCode: `namespace strip

@derive(Copy, Eq)
pub enum Msg {
    Toggle
}

@derive(Copy)
pub struct State {
    active: bool = true
    jobs: u64 = 42
}

pub fn draw(s: State, mut v: ui.View<Msg>) {
    let st = v.style(
        ui.Style.plain()
            .with_bg(ui.Color.from_rgb(0x181C22, 1.0))
            .with_radius(10.0)
            .with_pad_all(12.0)
    )
    let nt = ui.kit.NumberType.from_theme(.Dark, 20.0)
    v.row("strip", ui.Box { gap: 12.0, align: .Center, style: st }) { mut v =>
        ui.kit.switch(mut v, "active", "Workers", s.active, Msg.Toggle, .Dark)
        if (motion.Odometer.new(s.jobs, 3, 0.25) is .Some(odom)) {
            ui.kit.rolling_number(mut v, "jobs", odom, nt)
        }
    }
}`,
      cliCommand: 'blood check && blood test',
      verifyHints: [
        'Chain `.with_bg(ui.Color.from_rgb(0x181C22, 1.0))`, `.with_radius(10.0)`, and `.with_pad_all(12.0)` on `ui.Style.plain()`.',
        'Intern the style with `v.style(...)` inside `draw` and pass `style:` into `ui.Box`.',
        'Unwrap `motion.Odometer.new(s.jobs, 3, 0.25)` (which returns `Option<motion.Odometer>`) and pair it with `ui.kit.NumberType.from_theme(.Dark, 20.0)` for `ui.kit.rolling_number`.',
      ],
    },
  },
  {
    id: 'native-cmds-inputs',
    track: 'native',
    moduleTitle: 'Desktop UI with pkg/ui',
    order: 5,
    title: 'ui.Cmds<Msg>, v.key, Overlays & Text Inputs',
    summary:
      'Emit focus, timers, and quit intents via ui.Cmds<Msg>, bind keyboard shortcuts with v.key, isolate overlay clicks, and pick the right text input tier.',
    durationMin: 8,
    xp: 150,
    concepts: ['ui.Cmds<Msg>', 'v.key', 'Style.overlay', 'v.field', 'ui.TextField', 'v.editor'],
    sections: [
      {
        kind: 'prose',
        heading: 'Side effects leave the view through ui.Cmds<Msg>',
        body: [
          'The `on(mut s, move msg, mut cmds)` handler pushes side-effect intents onto `cmds`: `push`, `send`, `after`, `focus`, `animate`, `quit`, and `fullscreen`. That keeps state updates pure and easy to test without OS timers or focus handles.',
          'Whenever code outside `on` mutates state used by `draw`, call `w.invalidate()` so the window schedules a fresh frame. Note that enums carrying `str` payloads derive `@derive(Eq)` (not `Copy`), because `str` is an owned buffer.',
        ],
      },
      {
        kind: 'code',
        title: 'Commands, keyboard shortcuts, and v.field',
        filename: 'src/palette.blood',
        caption:
          'Combine `v.key` shortcuts, `v.field` brace closures, and `ui.Cmds` (`focus`, `after`, `quit`) in one clean loop.',
        code: `namespace palette

@derive(Eq)
pub enum Msg {
    Open
    Close
    TickReset
    QueryChanged { text: str }
    Quit
}

pub struct State {
    open: bool = false
    query: str = ""
    notice: str = ""
}

fn draw(s: State, mut v: ui.View<Msg>) {
    let st = v.style(
        ui.Style { overlay: true }
            .with_bg(ui.Color.from_rgb(0x1B1F27, 1.0))
            .with_radius(10.0)
            .with_pad_all(12.0)
    )

    v.col("palette", ui.Box { gap: 8.0, style: st }) { mut v =>
        v.key(.Escape, ui.Mods {}, Msg.Close)
        v.key(.Char { ch: 'q'.to_u32() }, ui.Mods { cmd: true }, Msg.Quit)
        v.field("query", "Search commands", s.query, ui.FieldSpec {}, { move txt =>
            Msg.QueryChanged { text: txt }
        })
        if s.notice.len() > 0 {
            v.label(s.notice)
        }
    }
}

fn on(mut s: State, move msg: Msg, mut cmds: ui.Cmds<Msg>) {
    match move msg {
        Msg.Open => {
            s.open = true
            cmds.focus(ui.key("query"))
        }
        Msg.Close => {
            s.open = false
            s.notice = "Closed"
            cmds.after(std.time.millis(1200), Msg.TickReset)
        }
        Msg.TickReset => s.notice = ""
        Msg.QueryChanged { text } => s.query = text
        Msg.Quit => cmds.quit()
    }
}`,
        highlights: [
          {
            line: 3,
            note: '`Msg` holds a `str` payload in `QueryChanged`, so derive `@derive(Eq)` rather than `Copy`.',
          },
          {
            line: 20,
            note: '`Style { overlay: true }` defaults `blocks_input: true` so clicks do not leak underneath.',
          },
          {
            line: 27,
            note: '`v.key(key, mods, msg)` attaches scoped keyboard shortcuts that dispatch normal `Msg` values.',
          },
          {
            line: 29,
            note: 'The trailing brace closure `{ txt => ... }` maps field edits into your `Msg` enum.',
          },
          {
            line: 42,
            note: '`cmds.focus` and `cmds.after` schedule focus and delayed messages without blocking.',
          },
        ],
      },
      {
        kind: 'table',
        title: 'Choosing the right text input tier',
        headers: ['Tier', 'API', 'Best for'],
        rows: [
          [
            'Simple single-line',
            '`v.field(key, label, value, spec, send)`',
            'Forms and search bars; takes `ui.FieldSpec` and keys by `ui.Id`',
          ],
          [
            'Full single-line',
            '`ui.TextField` + `v.text_field(key, label, f, spec, send)`',
            'Controlled selection, caret, and edits via `f.apply_change(change)`',
          ],
          [
            'Multiline editor',
            '`v.editor(key, label, s, owner, spec: ui.EditorSpec, send)`',
            'Documents backed by `SharedDocument` (`s.apply_change`), `Scene.edit_document`, `mark_document`, `reconcile_document`',
          ],
        ],
      },
      {
        kind: 'callout',
        tone: 'tip',
        title: 'Overlays and text measurement',
        body: 'Because `Style.overlay: true` defaults to `blocks_input: true`, dropdowns and modals absorb pointer events automatically. For custom canvas or chip layouts, measure strings via `v.measure_text` or `v.measure_bytes` instead of guessing character widths.',
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'native-cmds-inputs-q1',
        prompt: 'Which text API is designed for multiline documents with shared editing and reconciliation?',
        options: [
          '`v.field` with `ui.FieldSpec`',
          '`v.editor` backed by `SharedDocument`',
          '`ui.kit.rolling_number`',
          '`v.text_untrusted`',
        ],
        answerIndex: 1,
        explanation:
          'Multiline editing uses `v.editor(key, label, s, owner, ui.EditorSpec { ... }, send)` with `SharedDocument` and `s.apply_change`, paired with `Scene.edit_document`, `mark_document`, and `reconcile_document`.',
      },
      {
        kind: 'fix',
        id: 'native-cmds-inputs-q2',
        prompt: 'Replace the legacy pipe closure in `v.field` with a Blood 0.0.30 brace closure.',
        brokenCode: `v.field("name", "Name", s.name, ui.FieldSpec {}, |txt| Msg.SetName { value: txt })`,
        hint: 'Write `{ txt => ... }` instead of `|txt| ...`.',
        solutionCode: `v.field("name", "Name", s.name, ui.FieldSpec {}, { txt => Msg.SetName { value: txt } })`,
        explanation:
          'Blood uses brace closures `{ txt => body }`. Pipe closures (`|x|`) are not valid Blood syntax.',
        mustInclude: ['{ txt =>', 'Msg.SetName'],
        mustExclude: ['|txt|'],
      },
    ],
    challenge: {
      title: 'Command Palette Input & Shortcuts',
      goal: 'Implement `draw` and `on` for a search box that binds `.Escape` (with `ui.Mods {}`) to `Msg.Close`, updates `s.query` through `v.field`, and focuses `"query"` on `Msg.Open`.',
      packageBlood: `Package {
    name: "native_cmds_inputs"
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
      starterCode: `namespace search_box

@derive(Eq)
pub enum Msg {
    Open
    Close
    Query { text: str }
}

pub struct State {
    open: bool = false
    query: str = ""
}

pub fn draw(s: State, mut v: ui.View<Msg>) {
    // TODO: bind Escape to Msg.Close and render v.field("query", ...)
    let _ = s
    let _ = v
}

pub fn on(mut s: State, move msg: Msg, mut cmds: ui.Cmds<Msg>) {
    // TODO: handle Open (focus ui.key("query")), Close, and Query
    let _ = s
    let _ = msg
    let _ = cmds
}`,
      solutionCode: `namespace search_box

@derive(Eq)
pub enum Msg {
    Open
    Close
    Query { text: str }
}

pub struct State {
    open: bool = false
    query: str = ""
}

pub fn draw(s: State, mut v: ui.View<Msg>) {
    v.col("search", ui.Box { gap: 6.0 }) { mut v =>
        v.key(.Escape, ui.Mods {}, Msg.Close)
        v.field("query", "Search", s.query, ui.FieldSpec {}, { move text =>
            Msg.Query { text: text }
        })
    }
}

pub fn on(mut s: State, move msg: Msg, mut cmds: ui.Cmds<Msg>) {
    match move msg {
        Msg.Open => {
            s.open = true
            cmds.focus(ui.key("query"))
        }
        Msg.Close => s.open = false
        Msg.Query { text } => s.query = text
    }
}`,
      cliCommand: 'blood check && blood test',
      verifyHints: [
        'Use `@derive(Eq)` (not `Copy`) on `Msg` because `Query` carries a `str`.',
        'Bind `v.key(.Escape, ui.Mods {}, Msg.Close)` and pass `{ move text => Msg.Query { text: text } }` to `v.field`.',
        'Call `cmds.focus(ui.key("query"))` in the `Msg.Open` arm.',
      ],
    },
  },
  {
    id: 'native-springs-motion',
    track: 'native',
    moduleTitle: 'Desktop UI with pkg/ui',
    order: 6,
    title: 'v.spring, Transitions & Motion Preferences',
    summary:
      'Drive smooth physical motion declaratively with v.spring and motion tokens (motion.SNAP, motion.SETTLE), trigger property animations with cmds.animate, and respect user accessibility via w.prefer.',
    durationMin: 7,
    xp: 140,
    concepts: ['v.spring', 'v.spring_size', 'Style.transition', 'w.prefer', 'cmds.animate'],
    sections: [
      {
        kind: 'prose',
        heading: 'Declarative springs and transitions',
        body: [
          '`pkg/ui` treats motion as a declarative property rather than manual frame loops. Styles support `Style.animate`, `transition`, `fade_enter`, `fade_exit`, and `snap_children`, while `draw` provides `v.spring_size()`, `v.spring(name, target, token)`, `slide_text`, and `shared(tag)`.',
          'Once a spring settles at its target value, `pkg/ui` stops scheduling frames automatically, keeping idle CPU and GPU usage at zero.',
        ],
      },
      {
        kind: 'prose',
        heading: 'Respect accessibility preferences window-wide',
        body: [
          'Call `w.prefer(.Full | .Reduced | .Instant)` on your window to honor user motion settings everywhere at once. Every spring and style transition adapts automatically without scattering `if reduced_motion` branches across widgets.',
        ],
      },
      {
        kind: 'code',
        title: 'Spring-sized filter bar with motion.SNAP and cmds.animate',
        filename: 'src/filter_bar.blood',
        caption:
          'Feed the interpolated `f32` from `v.spring` straight into `ui.Box { w: .Fixed(width) }` using `motion.SNAP` from the `motion` package.',
        code: `namespace filter_bar

@derive(Eq)
pub enum Msg {
    Open
    Close
    Query { text: str }
}

pub struct State {
    open: bool = false
    query: str = ""
}

pub fn draw(s: State, mut v: ui.View<Msg>) {
    let target = if s.open { 380.0 } else { 200.0 }
    let width = v.spring("bar_w", target, motion.SNAP)
    v.col("bar", ui.Box { w: .Fixed(width), gap: 6.0 }) { mut v =>
        v.key(.Escape, ui.Mods {}, Msg.Close)
        v.field("filter", "Filter", s.query, ui.FieldSpec {}, { move text =>
            Msg.Query { text: text }
        })
    }
}

pub fn on(mut s: State, move msg: Msg, mut cmds: ui.Cmds<Msg>) {
    match move msg {
        Msg.Open => {
            s.open = true
            cmds.focus(ui.key("filter"))
            cmds.animate(ui.key("bar"), .Width, 380.0, motion.SNAP)
        }
        Msg.Close => {
            s.open = false
            cmds.animate(ui.key("bar"), .Width, 200.0, motion.SNAP)
        }
        Msg.Query { text } => s.query = text
    }
}`,
        highlights: [
          {
            line: 17,
            note: '`v.spring("bar_w", target, motion.SNAP)` interpolates smoothly between 200.0 and 380.0.',
          },
          {
            line: 18,
            note: 'Pass the spring output into `w: .Fixed(width)` (or opacity/offset) inside `draw`.',
          },
          {
            line: 31,
            note: '`cmds.animate(key, .Width, to, motion.SNAP)` targets a specific node and `ui.Prop` with a `motion.Token`.',
          },
        ],
      },
      {
        kind: 'compare',
        title: 'Declarative springs vs manual frame sleep loops',
        avoidLabel: 'Hard-setting widths or sleeping in on',
        avoid: `fn on(mut s: State, move msg: Msg, mut cmds: ui.Cmds<Msg>) {
    // Do not sleep or step widths manually inside on
    s.width = 420.0
    cmds.send(Msg.Open)
}`,
        preferLabel: 'Driving continuous motion in draw with v.spring and motion.SNAP',
        prefer: `fn draw(s: State, mut v: ui.View<Msg>) {
    let target = if s.open { 420.0 } else { 220.0 }
    let width = v.spring("panel_w", target, motion.SNAP)
    v.col("panel", ui.Box { w: .Fixed(width) }) { mut v =>
        v.label("Command Palette")
    }
}`,
        note: '`v.spring` automatically stops ticking once settled and adapts cleanly when `w.prefer(.Reduced)` or `w.prefer(.Instant)` is active.',
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'native-springs-motion-q1',
        prompt: 'Which `w.prefer(...)` variants control motion accessibility across a `pkg/ui` window?',
        options: [
          '`.On`, `.Off`, `.Auto`',
          '`.Fast`, `.Slow`, `.Paused`',
          '`.Full`, `.Reduced`, `.Instant`',
          '`.Spring`, `.Linear`, `.Ease`',
        ],
        answerIndex: 2,
        explanation:
          'Call `w.prefer(.Full)`, `w.prefer(.Reduced)`, or `w.prefer(.Instant)` to let the entire window adapt transitions and springs consistently.',
      },
      {
        kind: 'choice',
        id: 'native-springs-motion-q2',
        prompt: 'What happens once a `v.spring(...)` reaches its target value?',
        options: [
          'It continues rendering at 120 FPS until you call `cmds.stop()`',
          'It settles and automatically stops scheduling animation frames',
          'It resets back to `0.0` on the next `draw`',
          'It panics unless `w.invalidate()` is called',
        ],
        answerIndex: 1,
        explanation:
          'Springs settle automatically and stop requesting frames once they reach their target, keeping idle resource usage minimal.',
      },
    ],
    challenge: {
      title: 'Expandable Spring Drawer',
      goal: 'Write a `draw` and `on` pair for a drawer whose height springs between `64.0` and `240.0` using `v.spring("drawer_h", target, motion.SNAP)` and calls `cmds.animate(ui.key("drawer"), .Height, target, motion.SNAP)` on `Msg.Toggle`.',
      packageBlood: `Package {
    name: "native_springs_motion"
    deps: [
        Dep {
            name: "ui"
            source: .Blood
            allow_ffi: true
            allow_callbacks: ["blood_ui_live_relayout_cb"]
        }
        Dep {
            name: "motion"
            source: .Blood
        }
    ]
}
`,
      starterCode: `namespace drawer

@derive(Copy, Eq)
pub enum Msg {
    Toggle
}

@derive(Copy)
pub struct State {
    expanded: bool = false
}

pub fn draw(s: State, mut v: ui.View<Msg>) {
    // TODO: spring height between 240.0 and 64.0 and render a Toggle button
    let _ = s
    let _ = v
}

pub fn on(mut s: State, move msg: Msg, mut cmds: ui.Cmds<Msg>) {
    // TODO: toggle s.expanded and call cmds.animate(ui.key("drawer"), .Height, target, motion.SNAP)
    let _ = s
    let _ = msg
    let _ = cmds
}`,
      solutionCode: `namespace drawer

@derive(Copy, Eq)
pub enum Msg {
    Toggle
}

@derive(Copy)
pub struct State {
    expanded: bool = false
}

pub fn draw(s: State, mut v: ui.View<Msg>) {
    let target = if s.expanded { 240.0 } else { 64.0 }
    let height = v.spring("drawer_h", target, motion.SNAP)
    v.col("drawer", ui.Box { h: .Fixed(height), gap: 8.0 }) { mut v =>
        v.button("toggle", "Toggle Drawer", Msg.Toggle)
    }
}

pub fn on(mut s: State, move msg: Msg, mut cmds: ui.Cmds<Msg>) {
    match move msg {
        Msg.Toggle => {
            s.expanded = !s.expanded
            let target = if s.expanded { 240.0 } else { 64.0 }
            cmds.animate(ui.key("drawer"), .Height, target, motion.SNAP)
        }
    }
}`,
      cliCommand: 'blood check && blood test',
      verifyHints: [
        'Compute `let target = if s.expanded { 240.0 } else { 64.0 }` and pass it to `v.spring("drawer_h", target, motion.SNAP)`.',
        'Use `h: .Fixed(height)` on the `v.col` box.',
        'Call `cmds.animate(ui.key("drawer"), .Height, target, motion.SNAP)` after flipping `s.expanded` in `on`.',
      ],
    },
  },
  {
    id: 'native-multiwindow-runner',
    track: 'native',
    moduleTitle: 'Multi-Window, Background & Terminal',
    order: 7,
    title: 'ui.app.Runner & ui.desktop.Host',
    summary:
      'Manage multiple keyed native windows with ui.app.Runner and defer r.close(), and trigger OS notifications or file dialogs cleanly through ui.desktop.Host.',
    durationMin: 7,
    xp: 150,
    concepts: ['ui.app.Runner', 'defer r.close()', 'WinId', 'ui.desktop.Host', '.Live / .Memory'],
    sections: [
      {
        kind: 'prose',
        heading: 'Scaling past one window with ui.app.Runner',
        body: [
          'When an app needs inspector palettes, document windows, or detached previews, step up from `ui.app.run` to `ui.app.Runner.open<WinId, Msg>()`. Pair it immediately with `defer r.close()` so native window resources release deterministically on every exit path.',
          'Each turn of your event loop calls `r.next(mut state, shell, draw_win, update) -> bool`, where `shell` is a callback `|S, mut ui.app.Shell<WinId, Msg>| -> ()` that registers open windows via `sh.window(id, title, w, h)`. Returning `false` means all windows are closed and your `main` function can exit cleanly.',
        ],
      },
      {
        kind: 'prose',
        heading: 'OS dialogs and notifications via ui.desktop.Host',
        body: [
          'Use `ui.desktop.notify(ui.desktop.Notification { ... })` for native notifications alongside file dialogs, external links, and dock badges under `needs { ui.desktop.Host }`. Run with `Host.Live` in production and swap in `Host.Memory` during unit tests so OS dialogs never block CI.',
        ],
      },
      {
        kind: 'code',
        title: 'Keyed multi-window runner with desktop notifications',
        filename: 'src/multi_win.blood',
        caption:
          'Name each window with a `Copy, Eq, Hash` enum, close `Runner` via `defer`, register windows on `ui.app.Shell`, and send OS notifications outside `r.next` via `ui.desktop.Host`.',
        code: `namespace multi_win

@derive(Copy, Eq, Hash)
pub enum WinId {
    Main
    Inspector
}

@derive(Copy, Eq)
pub enum Msg {
    Notify
    ToggleBusy
}

@derive(Copy)
pub struct AppState {
    busy: bool = false
    notify_pending: bool = false
}

fn configure_windows(_s: AppState, mut sh: ui.app.Shell<WinId, Msg>) {
    sh.window(.Main, "Main", 480.0, 320.0)
    sh.window(.Inspector, "Inspector", 320.0, 240.0)
}

pub fn run_multi() -> u8 needs { ui.WindowHost, ui.desktop.Host } {
    let r = ui.app.Runner.open<WinId, Msg>()
    defer r.close()

    let state = AppState {}
    loop {
        let alive = r.next(mut state, configure_windows, draw_win, { mut s, move msg, mut _cmds =>
            match move msg {
                Msg.ToggleBusy => s.busy = !s.busy
                Msg.Notify => s.notify_pending = true
            }
        })
        if state.notify_pending {
            state.notify_pending = false
            let note = ui.desktop.Notification {
                title: "Workspace"
                body: "Updated"
                subtitle: .None
                identifier: .None
            }
            let _ = try ui.desktop.notify(note)
        }
        if !alive {
            break
        }
    }
    0
}

fn draw_win(id: WinId, s: AppState, mut v: ui.View<Msg>) {
    match id {
        .Main => {
            v.col("main", ui.Box { gap: 8.0 }) { mut v =>
                v.button("ping", "Send Notice", Msg.Notify)
            }
        }
        .Inspector => {
            v.col("insp", ui.Box { gap: 6.0 }) { mut v =>
                v.label(if s.busy { "Busy" } else { "Idle" })
            }
        }
    }
}`,
        highlights: [
          {
            line: 3,
            note: 'A `Copy, Eq, Hash` enum keys windows safely without raw integer IDs.',
          },
          {
            line: 21,
            note: 'Register open windows in a `shell` callback taking `mut sh: ui.app.Shell<WinId, Msg>`.',
          },
          {
            line: 28,
            note: 'Pair `Runner.open<WinId, Msg>()` immediately with `defer r.close()`.',
          },
          {
            line: 38,
            note: '`r.next` keeps `update` pure (`from {}`), so run `ui.desktop.notify(...)` right after `r.next` returns.',
          },
        ],
      },
      {
        kind: 'table',
        title: 'Multi-window and desktop host test swaps',
        headers: ['Concern', 'Production', 'Test swap'],
        rows: [
          ['Multi-window lifecycle', '`ui.app.Runner.open<WinId, Msg>()` + `defer r.close()`', 'Pass `ui.FakeShell {}` to `ui.Scene.step_outline`'],
          ['Dialogs, links, badges, notifications', '`ui.desktop.Host.Live`', '`ui.desktop.Host.Memory`'],
        ],
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'native-multiwindow-runner-q1',
        prompt: 'Which `ui.desktop.Host` mode should you use in automated unit tests?',
        options: ['.Headless', '.DryRun', '.Memory', '.Mock'],
        answerIndex: 2,
        explanation:
          '`ui.desktop.Host` supports `.Live` for real OS dialogs, links, badges, and notifications, and `.Memory` for deterministic tests.',
      },
      {
        kind: 'fix',
        id: 'native-multiwindow-runner-q2',
        prompt: 'Ensure the `Runner` handle is always closed cleanly when `run_app` exits.',
        brokenCode: `pub fn run_app(mut state: AppState) -> bool needs { ui.WindowHost } {
    let r = ui.app.Runner.open<WinId, Msg>()
    r.next(mut state, configure_windows, draw_win, update_win)
}`,
        hint: 'Add `defer r.close()` right after opening `r`.',
        solutionCode: `pub fn run_app(mut state: AppState) -> bool needs { ui.WindowHost } {
    let r = ui.app.Runner.open<WinId, Msg>()
    defer r.close()
    r.next(mut state, configure_windows, draw_win, update_win)
}`,
        explanation:
          '`defer r.close()` runs on every structured exit path so multi-window native resources are never leaked.',
        mustInclude: ['defer r.close()', 'mut state: AppState'],
        mustExclude: ['state: mut AppState'],
      },
    ],
    challenge: {
      title: 'Two-Window Runner with Inspector Status',
      goal: 'Write `run_workspace` to open `ui.app.Runner.open<WinId, Msg>()`, guard it with `defer r.close()`, loop on `r.next(mut state, configure_windows, draw_win, on_msg)`, and call `ui.desktop.notify(...)` when `state.notify_pending` is set.',
      packageBlood: `Package {
    name: "native_multiwindow_runner"
    deps: [
        Dep {
            name: "ui"
            source: .Blood
            allow_ffi: true
            allow_callbacks: ["blood_ui_live_relayout_cb"]
        }
        Dep {
            name: "ui.app"
            source: .Blood
            allow_ffi: true
        }
        Dep {
            name: "ui.desktop"
            source: .Blood
            allow_ffi: true
        }
    ]
}
`,
      starterCode: `namespace workspace

@derive(Copy, Eq, Hash)
pub enum WinId {
    Editor
    Preview
}

@derive(Copy, Eq)
pub enum Msg {
    Saved
}

@derive(Copy)
pub struct State {
    saves: u64 = 0
    notify_pending: bool = false
}

fn configure_windows(_s: State, mut sh: ui.app.Shell<WinId, Msg>) {
    sh.window(.Editor, "Editor", 480.0, 320.0)
    sh.window(.Preview, "Preview", 320.0, 240.0)
}

fn draw_win(id: WinId, s: State, mut v: ui.View<Msg>) {
    match id {
        .Editor => v.button("save", "Save", Msg.Saved)
        .Preview => v.text("saves", "Saves: \${s.saves}", ui.StyleId.none())
    }
}

fn on_msg(mut s: State, move msg: Msg, mut _cmds: ui.Cmds<Msg>) {
    match move msg {
        Msg.Saved => {
            s.saves += 1
            s.notify_pending = true
        }
    }
}

pub fn run_workspace() -> u8 needs { ui.WindowHost, ui.desktop.Host } {
    // TODO: open Runner<WinId, Msg>, defer r.close(), loop on r.next, and notify via ui.desktop.notify
    0
}`,
      solutionCode: `namespace workspace

@derive(Copy, Eq, Hash)
pub enum WinId {
    Editor
    Preview
}

@derive(Copy, Eq)
pub enum Msg {
    Saved
}

@derive(Copy)
pub struct State {
    saves: u64 = 0
    notify_pending: bool = false
}

fn configure_windows(_s: State, mut sh: ui.app.Shell<WinId, Msg>) {
    sh.window(.Editor, "Editor", 480.0, 320.0)
    sh.window(.Preview, "Preview", 320.0, 240.0)
}

fn draw_win(id: WinId, s: State, mut v: ui.View<Msg>) {
    match id {
        .Editor => v.button("save", "Save", Msg.Saved)
        .Preview => v.text("saves", "Saves: \${s.saves}", ui.StyleId.none())
    }
}

fn on_msg(mut s: State, move msg: Msg, mut _cmds: ui.Cmds<Msg>) {
    match move msg {
        Msg.Saved => {
            s.saves += 1
            s.notify_pending = true
        }
    }
}

pub fn run_workspace() -> u8 needs { ui.WindowHost, ui.desktop.Host } {
    let r = ui.app.Runner.open<WinId, Msg>()
    defer r.close()

    let state = State {}
    loop {
        let alive = r.next(mut state, configure_windows, draw_win, on_msg)
        if state.notify_pending {
            state.notify_pending = false
            let note = ui.desktop.Notification {
                title: "Saved"
                body: "Document updated"
                subtitle: .None
                identifier: .None
            }
            let _ = try ui.desktop.notify(note)
        }
        if !alive {
            break
        }
    }
    0
}`,
      cliCommand: 'blood check && blood test',
      verifyHints: [
        'Call `defer r.close()` immediately after `ui.app.Runner.open<WinId, Msg>()`.',
        'Break out of `loop` when `r.next(mut state, configure_windows, draw_win, on_msg)` returns `false`.',
        'Call `ui.desktop.notify(ui.desktop.Notification { title: "Saved", body: "Document updated", subtitle: .None, identifier: .None })` after `r.next` when `state.notify_pending` is true.',
      ],
    },
  },
  {
    id: 'native-bg-inbox',
    track: 'native',
    moduleTitle: 'Multi-Window, Background & Terminal',
    order: 8,
    title: 'Background Tasks with scope/fork & Channel',
    summary:
      'Keep scrolling and live resize smooth by running I/O in structured scope/fork workers, joining linear Task handles cleanly, and delivering results back to the UI thread via std.sync.Channel.',
    durationMin: 8,
    xp: 160,
    concepts: ['scope / fork', 'std.tasks.Tasks', 'PoolTasks', 'std.sync.Channel', 'Task.join_ok'],
    sections: [
      {
        kind: 'prose',
        heading: 'Offload blocking work with scope and fork',
        body: [
          'Blocking disk, network, or heavy CPU work inside `draw` or `on` stalls scrolling and live resize callbacks. Instead, spawn structured workers inside `scope { ... }` with `fork { ... }` under `needs { std.tasks.Tasks }` — backed by `std.tasks.PoolTasks` at runtime or `std.tasks.Tasks.Deterministic` in tests.',
          'Workers may only touch `shareable` state (`Atomic`, `Mutex`, `Shared`, `Channel`). Because `fork` returns a linear `Task` handle, always consume it with `Task.join_ok(move task)` before `scope` exits.',
        ],
      },
      {
        kind: 'prose',
        heading: 'Deliver background completions through std.sync.Channel',
        body: [
          'Use `std.sync.Channel<T>` (the old `ui.inbox` package was removed in 0.0.26) — a linear, thread-safe MPMC FIFO built directly into `std`. Create a bounded channel on the UI thread with `std.sync.Channel.new<JobResult>(16)`, borrow it into a worker inside `fork`, grab a producer handle with `ch.sink()`, and send results with `sink.try_send(...)`.',
          'Always consume the producer handle with `std.sync.Sink.release(move sink)` before returning. Once workers join, call `std.sync.Channel.close(ch)`, drain items with `while (ch.try_recv() is .Ok(item))`, and consume the channel with `std.sync.Channel.release(move ch)`.',
        ],
      },
      {
        kind: 'callout',
        tone: 'warning',
        title: 'Named functions inside fork blocks',
        body: 'In Blood, inline closures are second-class and cannot be called inside a `fork { ... }` body (for example calling `Shared.with` inline inside `fork`). Put the worker step in a small named `fn` and call that function from `fork { ... }`.',
      },
      {
        kind: 'code',
        title: 'Structured background job delivering results via std.sync.Channel',
        filename: 'src/bg_loader.blood',
        caption:
          'Borrow a `std.sync.Channel` into a named worker inside `scope`, acquire a `Sink`, send the result, join with `std.tasks.Task.join_ok`, then close, drain, and release.',
        code: `namespace bg_loader

@derive(Copy, Eq)
pub struct JobResult {
    tag: u32
    payload_id: u64
}

fn send_job_result(ch: std.sync.Channel<JobResult>, tag: u32, payload_id: u64) {
    let sink = ch.sink()
    let _ = sink.try_send(JobResult { tag: tag, payload_id: payload_id })
    std.sync.Sink.release(move sink)
}

pub fn load_with_channel() -> Vec<JobResult> needs { std.tasks.Tasks } {
    let ch = std.sync.Channel.new<JobResult>(16)
    let out: Vec<JobResult> = []

    scope {
        let task = fork { send_job_result(ch, 1, 42) }
        std.tasks.Task.join_ok(move task)
    }

    std.sync.Channel.close(ch)
    while (ch.try_recv() is .Ok(item)) {
        out.push(item)
    }
    std.sync.Channel.release(move ch)
    out
}`,
        highlights: [
          {
            line: 9,
            note: 'Put background work in a named `fn` so `fork` never invokes an inline closure; acquire `ch.sink()` inside the worker and release it with `Sink.release(move sink)`.',
          },
          {
            line: 16,
            note: '`std.sync.Channel.new<JobResult>(16)` creates a bounded MPMC FIFO directly in `std` (no external package needed).',
          },
          {
            line: 20,
            note: '`fork` borrows `ch` cleanly and returns a linear `Task` consumed by `std.tasks.Task.join_ok`.',
          },
          {
            line: 24,
            note: 'Close `ch` to signal completion, drain with `while (ch.try_recv() is .Ok(item))`, and consume with `Channel.release(move ch)`.',
          },
        ],
      },
      {
        kind: 'compare',
        title: 'Keeping the UI thread non-blocking',
        avoidLabel: 'Doing synchronous disk I/O directly inside on',
        avoid: `fn on(mut s: AppState, move msg: Msg, mut _cmds: ui.Cmds<Msg>) {
    // Blocks rendering, input, and live resize callbacks!
    s.text = std.sys.Fs.read_text("huge.log") ?? ""
}`,
        preferLabel: 'Offloading to a named worker via scope/fork and Channel',
        prefer: `fn send_job_result(ch: std.sync.Channel<JobResult>, tag: u32, payload_id: u64) {
    let sink = ch.sink()
    let _ = sink.try_send(JobResult { tag: tag, payload_id: payload_id })
    std.sync.Sink.release(move sink)
}

let task = fork { send_job_result(ch, 1, 42) }
std.tasks.Task.join_ok(move task)
std.sync.Channel.close(ch)
while (ch.try_recv() is .Ok(item)) {
    out.push(item)
}`,
        note: 'Offloading work through `scope`/`fork` and delivering typed results via `std.sync.Channel` keeps frame times flat and guarantees deterministic worker shutdown.',
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'native-bg-inbox-q1',
        prompt: 'What is the canonical Blood 0.0.30 primitive for delivering background task results back to the UI thread?',
        options: [
          'Mutating `State` directly inside `fork { ... }`',
          '`std.sync.Channel<T>` paired with `ch.sink()` and `try_recv()`',
          'Writing raw pointers through `std.Map`',
          'Calling `std.sys.Fs.read_text` inside `draw`',
        ],
        answerIndex: 1,
        explanation:
          'In Blood 0.0.30, `std.sync.Channel<T>` is the built-in linear MPMC mailbox for sending owned results safely between workers and the UI thread (`ui.inbox` was retired).',
      },
      {
        kind: 'choice',
        id: 'native-bg-inbox-q2',
        prompt: 'Why should background work inside `fork { ... }` call a named `fn` instead of an inline closure?',
        options: [
          'Named functions allocate less stack space on macOS',
          'Inline closures are second-class in Blood and cannot be called inside `fork { ... }`',
          '`fork` only accepts functions starting with `load_`',
          'Inline closures cannot read `str` values',
        ],
        answerIndex: 1,
        explanation:
          'Blood forbids calling inline closures inside a `fork { ... }` body. Extract the worker body into a small named `fn` and call it inside `fork`.',
      },
    ],
    challenge: {
      title: 'Deterministic Background Job with Channel',
      goal: 'Create a bounded `std.sync.Channel<JobResult>`, spawn a named `send_job_result` worker inside `scope` via `fork`, join it with `std.tasks.Task.join_ok(move task)`, close/drain the channel with `try_recv()`, and release the linear handle.',
      packageBlood: `Package {
    name: "native_bg_channel"
}
`,
      starterCode: `namespace loader

@derive(Copy, Eq)
pub struct JobResult {
    tag: u32
    payload_id: u64
}

fn send_job_result(ch: std.sync.Channel<JobResult>, tag: u32, payload_id: u64) {
    // TODO: acquire ch.sink(), try_send JobResult, and release the sink
    let _ = ch
    let _ = tag
    let _ = payload_id
}

pub fn start_and_drain() -> Vec<JobResult> needs { std.tasks.Tasks } {
    let ch = std.sync.Channel.new<JobResult>(16)
    let out: Vec<JobResult> = []
    // TODO: scope/fork send_job_result(ch, 1, 42), join_ok, close, drain with try_recv, release ch
    std.sync.Channel.release(move ch)
    out
}

test "delivers background job result through Channel" {
    let results = provide { std.tasks.Tasks.Deterministic } {
        start_and_drain()
    }
    assert results.len() == 1
    assert results[0].tag == 1
    assert results[0].payload_id == 42
}`,
      solutionCode: `namespace loader

@derive(Copy, Eq)
pub struct JobResult {
    tag: u32
    payload_id: u64
}

fn send_job_result(ch: std.sync.Channel<JobResult>, tag: u32, payload_id: u64) {
    let sink = ch.sink()
    let _ = sink.try_send(JobResult { tag: tag, payload_id: payload_id })
    std.sync.Sink.release(move sink)
}

pub fn start_and_drain() -> Vec<JobResult> needs { std.tasks.Tasks } {
    let ch = std.sync.Channel.new<JobResult>(16)
    let out: Vec<JobResult> = []

    scope {
        let task = fork { send_job_result(ch, 1, 42) }
        std.tasks.Task.join_ok(move task)
    }

    std.sync.Channel.close(ch)
    while (ch.try_recv() is .Ok(item)) {
        out.push(item)
    }
    std.sync.Channel.release(move ch)
    out
}

test "delivers background job result through Channel" {
    let results = provide { std.tasks.Tasks.Deterministic } {
        start_and_drain()
    }
    assert results.len() == 1
    assert results[0].tag == 1
    assert results[0].payload_id == 42
}`,
      cliCommand: 'blood check && blood test',
      verifyHints: [
        'Borrow `ch` into `fork { send_job_result(ch, 1, 42) }` — non-Copy handles like `Sink` cannot be moved directly into a `fork` capture.',
        'Inside `send_job_result`, call `let sink = ch.sink()`, `sink.try_send(...)`, and `std.sync.Sink.release(move sink)`.',
        'After `scope`, call `std.sync.Channel.close(ch)`, loop `while (ch.try_recv() is .Ok(item))`, and consume `ch` with `std.sync.Channel.release(move ch)`.',
      ],
    },
  },
  {
    id: 'native-tui-basics',
    track: 'native',
    moduleTitle: 'Multi-Window, Background & Terminal',
    order: 9,
    title: 'Zero-C Terminal UIs with pkg/tui',
    summary:
      'Build retained-frame terminal interfaces in pure Blood with zero C or GPU dependencies, share pkg/ui/tokens across desktop and CLI, and wire keyed controls.',
    durationMin: 7,
    xp: 150,
    concepts: ['pkg/tui', 'tui.View<Msg>', 'tui.Runtime', 'ui.tokens', 'TestApp'],
    sections: [
      {
        kind: 'prose',
        heading: 'Zero C, retained frames, shared tokens',
        body: [
          '`pkg/tui` brings the same retained-frame `View<Msg>` mental model as `pkg/ui` to pure Blood with zero C and no desktop or GPU dependency. Layout uses whole-cell integers, focus management, widgets, and `TestApp` for headless tests.',
          'Both `pkg/ui` and `pkg/tui` share `pkg/ui/tokens` for color tokens, truncation (`ui.tokens.fit(s, w, .Middle)`), and text wrapping (`ui.tokens.wrap_break`).',
        ],
      },
      {
        kind: 'prose',
        heading: 'Keyless containers vs keyed stateful leaves',
        body: [
          'Unlike `pkg/ui`, plain layout containers in `pkg/tui` (`v.col`, `v.row`, `v.box`, `v.rich`) do not require a key unless you want persistent identity (`v.col_keyed`, `v.row_keyed`, `v.box_keyed`).',
          'Stateful leaves — `v.scroll`, `v.overlay`, `v.button`, and `v.canvas` — always take `key: str`. Always take `mut v: tui.View<Msg>` and bind `{ mut v => ... }` in container and button closures.',
        ],
      },
      {
        kind: 'table',
        title: 'Picking the right Blood interface layer',
        headers: ['Package', 'Layout unit', 'C / GPU deps', 'Use when'],
        rows: [
          ['`pkg/ui`', 'Subpixel floats (`ui.Box`)', 'Metal / Vulkan / wgpu', 'Native desktop, iOS, Android, or Web apps'],
          ['`pkg/tui`', 'Whole-cell integers', 'Zero C, no GPU', 'Interactive CLI dashboards, pickers, and TUIs'],
          ['`pkg/terminal`', 'Raw cell screen buffer', 'Zero C, slab-free', 'Custom event loops, diffed output, input decoding'],
        ],
      },
      {
        kind: 'code',
        title: 'Minimal pkg/tui view and runtime setup',
        filename: 'src/status_tui.blood',
        caption:
          'Plain `v.col` and `v.row` need no keys; `v.button` takes a key, label, and `move on_press: Msg` directly.',
        code: `namespace status_tui

@derive(Copy, Eq)
pub enum Msg {
    Refresh
    Quit
}

pub struct State {
    host: str = "prod-eu-west-01.internal"
}

pub fn draw(s: State, mut v: tui.View<Msg>) {
    v.col(tui.Box { gap: 1 }) { mut v =>
        v.row(tui.Box { gap: 2 }) { mut v =>
            let title = ui.tokens.fit(s.host, 20, .Middle)
            v.text(title)
            v.button("refresh", "Refresh", Msg.Refresh)
            v.button("quit", "Quit", Msg.Quit)
        }
    }
}

pub fn start(cols: u16, rows: u16, caps: terminal.Caps, cfg: tui.RunConfig) -> tui.Runtime<Msg> {
    tui.Runtime.new<Msg>(cols, rows, .Dark, caps, cfg)
}`,
        highlights: [
          {
            line: 13,
            note: 'Take `mut v: tui.View<Msg>` and pass `{ mut v => ... }` into every scoped container builder.',
          },
          {
            line: 16,
            note: '`ui.tokens.fit(s.host, 20, .Middle)` truncates long strings using the shared token helpers.',
          },
          {
            line: 18,
            note: '`v.button` is a stateful leaf: pass `key`, `label`, and `Msg` directly (no closure required).',
          },
          {
            line: 24,
            note: '`tui.Runtime.new<Msg>` initializes the retained-frame terminal runtime with `terminal.Caps` and `tui.RunConfig`.',
          },
        ],
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'native-tui-basics-q1',
        prompt: 'Which `pkg/tui` elements require an explicit `key: str` argument?',
        options: [
          'Only `v.col` and `v.row`',
          'All containers including `v.box`',
          'Stateful leaves: `v.scroll`, `v.overlay`, `v.button`, and `v.canvas`',
          'No widget in `pkg/tui` accepts keys',
        ],
        answerIndex: 2,
        explanation:
          'Plain layout containers (`v.col`, `v.row`, `v.box`, `v.rich`) need no key unless you call `*_keyed`. Stateful leaves (`v.scroll`, `v.overlay`, `v.button`, `v.canvas`) always require a `key: str`.',
      },
      {
        kind: 'choice',
        id: 'native-tui-basics-q2',
        prompt: 'Which package do `pkg/ui` and `pkg/tui` share for color tokens, truncation, and text wrapping?',
        options: ['`pkg/terminal`', '`pkg/ui/tokens`', '`pkg/ui/app`', '`std.text`'],
        answerIndex: 1,
        explanation:
          'Both `pkg/ui` and `pkg/tui` share `pkg/ui/tokens`, including `ui.tokens.fit(s, w, .Middle)` and `ui.tokens.wrap_break`.',
      },
    ],
    challenge: {
      title: 'TUI Toolbar with Truncated Path',
      goal: 'Write a `draw` function taking `mut v: tui.View<Msg>` that fits `s.path` to 24 cells with `ui.tokens.fit(..., .Middle)` and renders `"clear"` and `"quit"` buttons with `v.button(key, label, msg)`.',
      packageBlood: `Package {
    name: "native_tui_basics"
    deps: [
        Dep {
            name: "tui"
            source: .Blood
            caps: [.Env]
            allow_ffi: true
        }
        Dep {
            name: "ui.tokens"
            source: .Blood
        }
    ]
    grants: [
        Grant {
            via: ["tui", "terminal"]
            source: .Blood
            caps: [.Env]
            allow_ffi: true
        }
    ]
}
`,
      starterCode: `namespace toolbar_tui

@derive(Copy, Eq)
pub enum Msg {
    Clear
    Quit
}

pub struct State {
    path: str = "/var/log/blood/service.log"
}

pub fn draw(s: State, mut v: tui.View<Msg>) {
    // TODO: v.row with ui.tokens.fit(s.path, 24, .Middle), v.text, and two v.button controls
    let _ = s
    let _ = v
}`,
      solutionCode: `namespace toolbar_tui

@derive(Copy, Eq)
pub enum Msg {
    Clear
    Quit
}

pub struct State {
    path: str = "/var/log/blood/service.log"
}

pub fn draw(s: State, mut v: tui.View<Msg>) {
    v.row(tui.Box { gap: 2 }) { mut v =>
        let label = ui.tokens.fit(s.path, 24, .Middle)
        v.text(label)
        v.button("clear", "Clear", Msg.Clear)
        v.button("quit", "Quit", Msg.Quit)
    }
}`,
      cliCommand: 'blood check && blood test',
      verifyHints: [
        'Use `mut v: tui.View<Msg>` and `{ mut v => ... }` on `v.row`.',
        'Truncate `s.path` with `ui.tokens.fit(s.path, 24, .Middle)` before calling `v.text`.',
        'Pass explicit keys `"clear"` and `"quit"` and messages `Msg.Clear` and `Msg.Quit` directly to `v.button`.',
      ],
    },
  },
  {
    id: 'native-tui-vlist-terminal',
    track: 'native',
    moduleTitle: 'Multi-Window, Background & Terminal',
    order: 10,
    title: 'tui.VList, terminal.sanitize & pkg/terminal',
    summary:
      'Virtualize massive log buffers with tui.VList, block ANSI/OSC escape injection with terminal.sanitize and v.text_untrusted, and drive low-level pkg/terminal screens.',
    durationMin: 8,
    xp: 160,
    concepts: ['tui.VList', 'visible_range', 'v.text_untrusted', 'terminal.sanitize', 'pkg/terminal'],
    sections: [
      {
        kind: 'prose',
        heading: 'Virtualize huge lists and neutralize untrusted text',
        body: [
          'Rendering every line of a 100,000-row log stalls any terminal. Call `s.rows.visible_range(viewport_h, overscan)` on `tui.VList` and mount only `vr.first..vr.end` inside `v.scroll("log", tui.Scroll { offset_y: dy })`.',
          'External logs or network text can hide ANSI or OSC 52 escape sequences that hijack a terminal. Always check `terminal.has_term_hazard(line)`, run `terminal.sanitize(line)` (on an owned `str` from `get_cloned`), and render via `v.text_untrusted(...)`.',
        ],
      },
      {
        kind: 'code',
        title: 'Virtualized log viewer with VList and safe text',
        filename: 'src/log_tui.blood',
        caption:
          '`VList` mounts only the visible viewport slice while `terminal.sanitize` and `v.text_untrusted` prevent escape injection.',
        code: `namespace log_tui

@derive(Copy, Eq)
pub enum Msg {
    Quit
    Clear
}

pub struct LogState {
    rows: tui.VList
    lines: Vec<str>
}

pub fn draw(s: LogState, mut v: tui.View<Msg>, viewport_h: i64) {
    v.col(tui.Box { gap: 1 }) { mut v =>
        let vr = s.rows.visible_range(viewport_h, 4)
        let dy = if vr.offset_y > vr.first_y { (vr.offset_y - vr.first_y).to_u32() } else { 0 }
        v.scroll("log_scroll", tui.Scroll { offset_y: dy }) { mut v =>
            for i in vr.first..vr.end {
                if s.lines.get_cloned(i) is .Some(line) {
                    let safe = if terminal.has_term_hazard(line) {
                        terminal.sanitize(line)
                    } else {
                        line
                    }
                    let clipped = ui.tokens.fit(safe, 76, .Middle)
                    v.text_untrusted(clipped)
                }
            }
        }
    }
}`,
        highlights: [
          {
            line: 16,
            note: '`visible_range(viewport_h, 4)` returns only the rows near the current viewport.',
          },
          {
            line: 18,
            note: 'Pass `tui.Scroll { offset_y: dy }` to `v.scroll` so scrollbars stay exact.',
          },
          {
            line: 20,
            note: '`get_cloned(i)` yields an owned `str` for `terminal.has_term_hazard` and `terminal.sanitize`.',
          },
          {
            line: 27,
            note: '`v.text_untrusted` guarantees external strings cannot emit raw terminal escapes.',
          },
        ],
      },
      {
        kind: 'prose',
        heading: 'Custom loops with tui.run and low-level pkg/terminal',
        body: [
          'For standard apps, call `tui.run(mut rt, mut state, config, wch, rx_ch, draw, on, on_event)`, or drive `rt.poll_host`, `rt.step_bytes`, `rt.route_event`, `rt.keys.wait_deadline`, `rt.render(now_ns, draw)`, and `rt.flush(mut h)`. Keep `draw` repeatable because the runtime may re-run it on resize or damage.',
          'Underneath `pkg/tui`, slab-free `pkg/terminal` provides `terminal.Screen.new(look, cols, rows)`. Before each read call `u.keys_from_start()`, drain `u.read_event(input)` until `terminal.Event.None`, wait with `u.wait_deadline(app_deadline)`, and pass `u.present(rev)` byte count (`0` if unchanged) to `h.show(mut u, bytes)`.',
        ],
      },
      {
        kind: 'compare',
        title: 'Rendering external strings safely',
        avoidLabel: 'Passing raw log lines directly to v.text',
        avoid: `for line in s.lines {
    // Dangerous: ANSI escapes or OSC 52 can hijack the terminal!
    v.text(line)
}`,
        preferLabel: 'Virtualizing with VList and sanitizing for v.text_untrusted',
        prefer: `let vr = s.rows.visible_range(viewport_h, 4)
let dy = if vr.offset_y > vr.first_y { (vr.offset_y - vr.first_y).to_u32() } else { 0 }
v.scroll("log", tui.Scroll { offset_y: dy }) { mut v =>
    for i in vr.first..vr.end {
        if s.lines.get_cloned(i) is .Some(line) {
            let safe = terminal.sanitize(line)
            v.text_untrusted(safe)
        }
    }
}`,
        note: 'Pair `terminal.sanitize` with `v.text_untrusted` for all external text, and use `VList` so frame times stay flat at any log size.',
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'native-tui-vlist-terminal-q1',
        prompt: 'What does `u.present(rev)` in `pkg/terminal` return when nothing changed since the previous frame?',
        options: ['`.None`', '`0` (zero bytes to flush)', '`-1`', '`Error.Unchanged`'],
        answerIndex: 1,
        explanation:
          '`u.present(rev)` fills `u.out` with diffed terminal escape sequences and returns the byte count (`0` when unchanged). Pass that count directly to `h.show(mut u, bytes)`.',
      },
      {
        kind: 'fix',
        id: 'native-tui-vlist-terminal-q2',
        prompt: 'Fix this terminal view so untrusted external log input cannot inject terminal control sequences.',
        brokenCode: `fn render_line(mut v: tui.View<Msg>, user_input: str) {
    v.text(user_input)
}`,
        hint: 'Sanitize with `terminal.sanitize(...)` and render using `v.text_untrusted(...)`.',
        solutionCode: `fn render_line(mut v: tui.View<Msg>, user_input: str) {
    let safe = terminal.sanitize(user_input)
    v.text_untrusted(safe)
}`,
        explanation:
          'External strings can carry ANSI/OSC escape sequences. Sanitize with `terminal.sanitize` and display them via `v.text_untrusted`.',
        mustInclude: ['mut v: tui.View<Msg>', 'terminal.sanitize(', 'v.text_untrusted('],
        mustExclude: ['v.text(user_input)'],
      },
    ],
    challenge: {
      title: 'Safe Virtualized Row List',
      goal: 'Render a `tui.VList` slice inside `v.scroll("rows", tui.Scroll { offset_y: dy })` using `mut v: tui.View<u8>`, `visible_range(20, 2)`, `lines.get_cloned(i)`, `terminal.sanitize`, and `v.text_untrusted`.',
      packageBlood: `Package {
    name: "native_tui_vlist_terminal"
    deps: [
        Dep {
            name: "tui"
            source: .Blood
            caps: [.Env]
            allow_ffi: true
        }
        Dep {
            name: "terminal"
            source: .Blood
            caps: [.Env]
            allow_ffi: true
        }
    ]
}
`,
      starterCode: `namespace log_list

pub fn draw_rows(rows: tui.VList, lines: Vec<str>, mut v: tui.View<u8>) {
    // TODO: compute visible_range(20, 2)
    // TODO: mount v.scroll with offset vr.offset_y - vr.first_y
    // TODO: sanitize and render each visible line with v.text_untrusted
    let _ = rows
    let _ = lines
    let _ = v
}`,
      solutionCode: `namespace log_list

pub fn draw_rows(rows: tui.VList, lines: Vec<str>, mut v: tui.View<u8>) {
    let vr = rows.visible_range(20, 2)
    let dy = if vr.offset_y > vr.first_y { (vr.offset_y - vr.first_y).to_u32() } else { 0 }
    v.scroll("rows", tui.Scroll { offset_y: dy }) { mut v =>
        for i in vr.first..vr.end {
            if lines.get_cloned(i) is .Some(line) {
                let safe = terminal.sanitize(line)
                v.text_untrusted(safe)
            }
        }
    }
}`,
      cliCommand: 'blood check && blood test',
      verifyHints: [
        'Use `mut v: tui.View<u8>` and `{ mut v => ... }` for the `v.scroll` closure.',
        'Call `rows.visible_range(20, 2)` and pass `tui.Scroll { offset_y: dy }` to `v.scroll`.',
        'Clone each line with `lines.get_cloned(i)`, sanitize with `terminal.sanitize`, and render with `v.text_untrusted`.',
      ],
    },
  },
  {
    id: 'native-headless-zero-alloc',
    track: 'native',
    moduleTitle: 'Testing & Shipping',
    order: 11,
    title: 'Headless FakeShell & Zero-Alloc Frame Checks',
    summary:
      'Test full pkg/ui apps on headless CI without a GPU using FakeShell, ui.Scene.open, and OutlineText, and prove zero steady-state heap allocations with std.perf.heap_allocs().',
    durationMin: 7,
    xp: 170,
    concepts: ['ui.FakeShell', 'ui.Scene.open', 'OutlineText', 'std.perf.heap_allocs', '@budget'],
    sections: [
      {
        kind: 'prose',
        heading: 'Headless CI testing without a display server',
        body: [
          'Native UI apps in Blood are tested like ordinary libraries. Combine `ui.FakeShell {}`, `ui.Scene.open<Msg>(cap, w, h)`, and `ui.OutlineText { advance, line, ascent, cap }` to dispatch messages, step frames with `ui.Scene.step_outline`, and assert state on any headless CI runner with no GPU.',
          'Keep assertions on public APIs (`ui.dispatch`, `v.measure_text`, `v.measure_bytes`) and never write directly to `Window.core.fb` or `sh.a11y_*`.',
        ],
      },
      {
        kind: 'prose',
        heading: 'Proving zero-alloc frames with std.perf.heap_allocs()',
        body: [
          'Blood exposes monotonic per-thread counters in `std.perf`: `std.perf.heap_allocs()` and `std.perf.heap_bytes()`. Because these counters are cumulative and never reset automatically, always compare a `before` and `after` delta.',
          'Warm the frame twice with `w.invalidate()` so one-time layout, style, and font caches settle, then capture `let before = std.perf.heap_allocs()`, step once, and assert `std.perf.heap_allocs() == before`.',
        ],
      },
      {
        kind: 'code',
        title: 'Prove zero heap allocations on steady-state frames',
        filename: 'src/app_tests.blood',
        caption:
          'Implement `ui.App<Msg>` on `Prefs`, dispatch through `ui.dispatch`, warm twice with `w.invalidate()`, and assert that the `std.perf.heap_allocs()` delta is zero.',
        code: `namespace app

@derive(Copy, Eq)
pub enum Msg {
    Flip
}

@derive(Copy)
pub struct Prefs {
    checked: bool = false
}

impl ui.App<Msg> for Prefs {
    fn draw(s: Prefs, mut v: ui.View<Msg>) {
        v.col("root", ui.Box { gap: 8.0 }) { mut v =>
            ui.kit.switch(mut v, "toggle", "Notifications", s.checked, Msg.Flip, .Dark)
        }
    }

    fn on(mut s: Prefs, msg: Msg, mut _cmds: ui.Cmds<Msg>) {
        match msg {
            .Flip => s.checked = !s.checked
        }
    }
}

test "steady-state frame allocates zero heap bytes" {
    let sh = ui.FakeShell {}
    let w = ui.Scene.open<Msg>(256, 360.0, 220.0)
    let text = ui.OutlineText { advance: 8.0, line: 16.0, ascent: 12.0, cap: 10.0 }
    let state = Prefs {}

    ui.dispatch(mut w, mut state, Msg.Flip)
    assert(state.checked)

    // Warm twice so layout and style caches reach steady state
    let _ = ui.Scene.step_outline(mut w, state, mut sh, text)
    w.invalidate()
    let _ = ui.Scene.step_outline(mut w, state, mut sh, text)
    w.invalidate()

    // std.perf.heap_allocs() is cumulative: always compare deltas
    let before = std.perf.heap_allocs()
    let _ = ui.Scene.step_outline(mut w, state, mut sh, text)
    assert(std.perf.heap_allocs() == before)
}`,
        highlights: [
          {
            line: 13,
            note: 'Implement `ui.App<Msg>` directly on your state struct so `ui.dispatch` and `step_outline` can drive it.',
          },
          {
            line: 28,
            note: '`ui.FakeShell {}`, `ui.Scene.open<Msg>(...)`, and `ui.OutlineText { ... }` need no GPU or system fonts.',
          },
          {
            line: 33,
            note: '`ui.dispatch` exercises the exact same message path used by desktop, iOS, and Web hosts.',
          },
          {
            line: 43,
            note: 'Capture `before` from `std.perf.heap_allocs()` after warming twice and assert zero delta.',
          },
        ],
      },
      {
        kind: 'callout',
        tone: 'tip',
        title: 'Where to place @budget(max_heap_allocs: 0)',
        body: 'If you enforce allocation budgets automatically, place `@budget(max_heap_allocs: 0)` on a private test wrapper or outer frame loop rather than on a hot cross-unit inner leaf. That keeps budget save/restore frames out of inner loops.',
      },
      {
        kind: 'compare',
        title: 'Measuring steady-state frame allocations accurately',
        avoidLabel: 'Checking the raw counter on a cold first frame',
        avoid: `// Wrong: first frame populates caches, and counter is cumulative!
let _ = ui.Scene.step_outline(mut w, state, mut sh, text)
assert(std.perf.heap_allocs() == 0)`,
        preferLabel: 'Warming twice, invalidating, and comparing the delta',
        prefer: `let _ = ui.Scene.step_outline(mut w, state, mut sh, text)
w.invalidate()
let _ = ui.Scene.step_outline(mut w, state, mut sh, text)
w.invalidate()
let before = std.perf.heap_allocs()
let _ = ui.Scene.step_outline(mut w, state, mut sh, text)
assert(std.perf.heap_allocs() == before)`,
        note: '`std.perf.heap_allocs()` and `heap_bytes()` never reset automatically. Warm twice, invalidate, and assert zero delta.',
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'native-headless-zero-alloc-q1',
        prompt: 'Why should you warm a headless UI frame twice and call `w.invalidate()` before measuring `std.perf.heap_allocs()`?',
        options: [
          'Because Metal shaders compile only on frame 3',
          'Because `heap_allocs()` resets to 0 on the second frame',
          'To let one-time cache growth settle and accurately measure the steady-state frame delta',
          'Because `ui.FakeShell` drops the first two messages',
        ],
        answerIndex: 2,
        explanation:
          'First frames populate layout, style, and text caches. Warming twice plus `w.invalidate()` before taking `before` and `after` deltas isolates steady-state per-frame allocations.',
      },
      {
        kind: 'fix',
        id: 'native-headless-zero-alloc-q2',
        prompt: 'Fix this allocation check so it compares a delta after warming instead of asserting the cumulative counter equals zero.',
        brokenCode: `test "zero alloc frame" {
    let _ = ui.Scene.step_outline(mut w, state, mut sh, text)
    assert(std.perf.heap_allocs() == 0)
}`,
        hint: 'Warm twice with `w.invalidate()`, capture `let before = std.perf.heap_allocs()`, step once, and assert `std.perf.heap_allocs() == before`.',
        solutionCode: `test "zero alloc frame" {
    let _ = ui.Scene.step_outline(mut w, state, mut sh, text)
    w.invalidate()
    let _ = ui.Scene.step_outline(mut w, state, mut sh, text)
    w.invalidate()
    let before = std.perf.heap_allocs()
    let _ = ui.Scene.step_outline(mut w, state, mut sh, text)
    assert(std.perf.heap_allocs() == before)
}`,
        explanation:
          '`std.perf.heap_allocs()` is a monotonic cumulative counter. Warm twice, invalidate, capture `before`, render once, and assert `std.perf.heap_allocs() == before`.',
        mustInclude: ['w.invalidate()', 'let before = std.perf.heap_allocs()', '== before'],
        mustExclude: ['== 0'],
      },
    ],
    challenge: {
      title: 'Headless Zero-Alloc Regression Test',
      goal: 'Complete the `test` block using `ui.FakeShell {}`, `ui.Scene.open<Msg>(256, 360.0, 220.0)`, and `ui.OutlineText { advance: 8.0, line: 16.0, ascent: 12.0, cap: 10.0 }` to dispatch `Msg.Flip`, warm twice with `w.invalidate()`, and assert `std.perf.heap_allocs() == before`.',
      packageBlood: `Package {
    name: "native_headless_zero_alloc"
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
      starterCode: `namespace app

@derive(Copy, Eq)
pub enum Msg {
    Flip
}

@derive(Copy)
pub struct Prefs {
    checked: bool = false
}

impl ui.App<Msg> for Prefs {
    fn draw(s: Prefs, mut v: ui.View<Msg>) {
        v.col("root", ui.Box { gap: 8.0 }) { mut v =>
            ui.kit.switch(mut v, "toggle", "Notifications", s.checked, Msg.Flip, .Dark)
        }
    }

    fn on(mut s: Prefs, msg: Msg, mut _cmds: ui.Cmds<Msg>) {
        match msg {
            .Flip => s.checked = !s.checked
        }
    }
}

test "flip and steady-state zero alloc" {
    let sh = ui.FakeShell {}
    let w = ui.Scene.open<Msg>(256, 360.0, 220.0)
    let text = ui.OutlineText { advance: 8.0, line: 16.0, ascent: 12.0, cap: 10.0 }
    let state = Prefs {}

    // TODO: dispatch Msg.Flip, assert state.checked
    // TODO: warm twice with ui.Scene.step_outline + w.invalidate()
    // TODO: assert std.perf.heap_allocs() delta is 0
    let _ = sh
    let _ = w
    let _ = text
    let _ = state
}`,
      solutionCode: `namespace app

@derive(Copy, Eq)
pub enum Msg {
    Flip
}

@derive(Copy)
pub struct Prefs {
    checked: bool = false
}

impl ui.App<Msg> for Prefs {
    fn draw(s: Prefs, mut v: ui.View<Msg>) {
        v.col("root", ui.Box { gap: 8.0 }) { mut v =>
            ui.kit.switch(mut v, "toggle", "Notifications", s.checked, Msg.Flip, .Dark)
        }
    }

    fn on(mut s: Prefs, msg: Msg, mut _cmds: ui.Cmds<Msg>) {
        match msg {
            .Flip => s.checked = !s.checked
        }
    }
}

test "flip and steady-state zero alloc" {
    let sh = ui.FakeShell {}
    let w = ui.Scene.open<Msg>(256, 360.0, 220.0)
    let text = ui.OutlineText { advance: 8.0, line: 16.0, ascent: 12.0, cap: 10.0 }
    let state = Prefs {}

    ui.dispatch(mut w, mut state, Msg.Flip)
    assert(state.checked)

    let _ = ui.Scene.step_outline(mut w, state, mut sh, text)
    w.invalidate()
    let _ = ui.Scene.step_outline(mut w, state, mut sh, text)
    w.invalidate()

    let before = std.perf.heap_allocs()
    let _ = ui.Scene.step_outline(mut w, state, mut sh, text)
    assert(std.perf.heap_allocs() == before)
}`,
      cliCommand: 'blood test -k "steady-state"',
      verifyHints: [
        'Use `ui.FakeShell {}`, `ui.Scene.open<Msg>(256, 360.0, 220.0)`, and `ui.OutlineText { advance: 8.0, line: 16.0, ascent: 12.0, cap: 10.0 }`.',
        'Call `ui.dispatch(mut w, mut state, Msg.Flip)` and assert `state.checked`.',
        'Warm twice with `ui.Scene.step_outline` + `w.invalidate()`, and assert `std.perf.heap_allocs() == before`.',
      ],
    },
  },
  {
    id: 'native-cross-platform-ship',
    track: 'native',
    moduleTitle: 'Testing & Shipping',
    order: 12,
    title: 'Shipping One ui.App<Msg> Across Desktop, iOS & Web',
    summary:
      'Reuse a single platform-free ui.App<Msg> core across macOS Metal, Linux Vulkan/wgpu, iOS static libraries, embedded C/Swift hosts, and WebAssembly.',
    durationMin: 6,
    xp: 170,
    concepts: ['ui.App<Msg>', 'ui.dispatch', 'ui.ios.Surface', 'ui.web.Surface', '--target'],
    sections: [
      {
        kind: 'prose',
        heading: 'One ui.App<Msg> core, every target surface',
        body: [
          'The low-level desktop loop (`ui.Scene.open`, `ui.Window.open`, `sh.run_app`, `poll_inputs`, `step_host`) and the platform hosts (`ui.ios.Surface<Msg>`, `ui.web.Surface<Msg>`, `ui.android`) all drive the exact same `ui.App<Msg>` via `ui.dispatch(mut w, mut app, msg)`.',
          'Your state struct, `Msg` enum, `draw`, and `on` functions compile unchanged from a macOS Metal app to an iOS static library or a WebAssembly bundle — only the thin host entry point and `blood build` flags change.',
        ],
      },
      {
        kind: 'table',
        title: 'Shipping targets and build commands',
        headers: ['Target', 'Surface / Host', 'Build command'],
        rows: [
          ['macOS 15+ arm64', '`ui.WindowHost` (Metal)', '`blood build app.main -o ./prefs`'],
          ['Linux x86-64 / arm64', '`ui.WindowHost` (Vulkan/wgpu)', '`blood build app.main -o ./prefs`'],
          ['iOS arm64', '`ui.ios.Surface<Msg>`', '`blood build app.main --target ios-arm64 --emit staticlib`'],
          ['Mac Catalyst arm64', '`ui.ios.Surface<Msg>`', '`blood build app.main --target maccatalyst-arm64 --emit staticlib`'],
          ['C / ObjC / Swift host', 'Embedded library', '`blood build app.main --emit cdylib` (or `--emit staticlib`)'],
          ['Web / Browser', '`ui.web.Surface<Msg>`', '`blood build app.main --target wasm32-unknown-unknown --emit cdylib`'],
        ],
      },
      {
        kind: 'code',
        title: 'Target-agnostic ui.App<Msg> core module',
        filename: 'src/core_app.blood',
        caption:
          'Keep `make_app` and `step` free of OS window handles so desktop, iOS, Web, and headless tests all share the same core.',
        code: `namespace core_app

@derive(Copy, Eq)
pub enum Msg {
    Increment
    Reset
}

@derive(Copy)
pub struct Counter {
    value: u64 = 0
}

impl ui.App<Msg> for Counter {
    fn draw(s: Counter, mut v: ui.View<Msg>) {
        v.col("counter", ui.Box { gap: 8.0 }) { mut v =>
            v.text("val", "Count: \${s.value}", ui.StyleId.none())
            v.button("inc", "+1", Msg.Increment)
            v.button("reset", "Reset", Msg.Reset)
        }
    }

    fn on(mut s: Counter, msg: Msg, mut _cmds: ui.Cmds<Msg>) {
        match msg {
            Msg.Increment => s.value += 1
            Msg.Reset => s.value = 0
        }
    }
}

pub fn make_app() -> Counter {
    Counter {}
}`,
        highlights: [
          {
            line: 14,
            note: '`impl ui.App<Msg> for Counter` references only `pkg/ui` — zero macOS, iOS, or Web imports.',
          },
          {
            line: 31,
            note: '`make_app()` returns your `Counter` state directly for desktop, `ui.ios.Surface`, `ui.web.Surface`, or `FakeShell`.',
          },
        ],
      },
      {
        kind: 'steps',
        title: 'Pre-ship verification gate',
        items: [
          {
            label: 'Run headless UI and zero-alloc tests',
            detail: 'Verify state transitions and steady-state frame allocations without a GPU.',
            code: 'blood test',
          },
          {
            label: 'Check types, effects, and lints across the whole package',
            detail: 'Catch untested entry points like `main()` before building release artifacts.',
            code: 'blood check && blood lint',
          },
          {
            label: 'Build for each target surface',
            detail: 'Emit native binaries, static libraries for iOS/Swift, or Wasm cdylibs for Web.',
            code: 'blood build app.main --target wasm32-unknown-unknown --emit cdylib',
          },
        ],
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'native-cross-platform-ship-q1',
        prompt: 'Which shared function drives a `ui.App<Msg>` across desktop, iOS, Web, and headless tests?',
        options: [
          '`ui.WindowHost.send`',
          '`ui.dispatch(mut w, mut app, msg)`',
          '`ui.app.run_surface`',
          '`ui.Scene.flush`',
        ],
        answerIndex: 1,
        explanation:
          'Every host — desktop loops, `ui.ios.Surface<Msg>`, `ui.web.Surface<Msg>`, `ui.android`, and `ui.FakeShell` tests — drives `ui.App<Msg>` through `ui.dispatch(mut w, mut app, msg)`.',
      },
      {
        kind: 'choice',
        id: 'native-cross-platform-ship-q2',
        prompt: 'Which `blood build` flags compile a `ui.web.Surface<Msg>` app for the browser?',
        options: [
          '`--target ios-arm64 --emit staticlib`',
          '`--target wasm32-unknown-unknown --emit cdylib`',
          '`--target web-gpu --emit exe`',
          '`--emit ir --dev`',
        ],
        answerIndex: 1,
        explanation:
          'Browser builds target `wasm32-unknown-unknown` with `--emit cdylib` so the Web host can load the compiled Wasm module.',
      },
    ],
    challenge: {
      title: 'Portable ui.App<Msg> Factory & Dispatch Test',
      goal: 'Implement `ui.App<Msg>` for `Counter`, return `Counter {}` from `make_app()`, and write a headless `test` that dispatches `Msg.Increment` twice via `ui.dispatch` and asserts `app.value == 2`.',
      packageBlood: `Package {
    name: "native_cross_platform_ship"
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
      starterCode: `namespace portable

@derive(Copy, Eq)
pub enum Msg {
    Increment
}

@derive(Copy)
pub struct Counter {
    value: u64 = 0
}

impl ui.App<Msg> for Counter {
    fn draw(s: Counter, mut v: ui.View<Msg>) {
        v.text("val", "Count: \${s.value}", ui.StyleId.none())
    }

    fn on(mut s: Counter, msg: Msg, mut _cmds: ui.Cmds<Msg>) {
        match msg {
            .Increment => s.value += 1
        }
    }
}

pub fn make_app() -> Counter {
    Counter {}
}

test "portable dispatch increments twice" {
    // TODO: create ui.Scene.open<Msg>(256, 320.0, 200.0) and make_app(), dispatch Msg.Increment twice, assert app.value == 2
}`,
      solutionCode: `namespace portable

@derive(Copy, Eq)
pub enum Msg {
    Increment
}

@derive(Copy)
pub struct Counter {
    value: u64 = 0
}

impl ui.App<Msg> for Counter {
    fn draw(s: Counter, mut v: ui.View<Msg>) {
        v.text("val", "Count: \${s.value}", ui.StyleId.none())
    }

    fn on(mut s: Counter, msg: Msg, mut _cmds: ui.Cmds<Msg>) {
        match msg {
            .Increment => s.value += 1
        }
    }
}

pub fn make_app() -> Counter {
    Counter {}
}

test "portable dispatch increments twice" {
    let w = ui.Scene.open<Msg>(256, 320.0, 200.0)
    let app = make_app()
    ui.dispatch(mut w, mut app, Msg.Increment)
    ui.dispatch(mut w, mut app, Msg.Increment)
    assert(app.value == 2)
}`,
      cliCommand: 'blood test -k "portable dispatch" && blood check',
      verifyHints: [
        'Return `Counter {}` from `make_app()`.',
        'Create a headless scene with `ui.Scene.open<Msg>(256, 320.0, 200.0)`.',
        'Call `ui.dispatch(mut w, mut app, Msg.Increment)` twice and assert `app.value == 2`.',
      ],
    },
  },
]
