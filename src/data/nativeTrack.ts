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
          'Blood ships its own native UI stack in `pkg/ui` and `pkg/ui/app`, without an embedded browser or a C++ widget toolkit. Your app drives a retained scene through a small functional loop: `draw` describes the frame from immutable state, and `on` handles messages.',
          'On macOS 15+ arm64, `pkg/ui` renders directly through Metal; on Linux, it renders through Vulkan via wgpu. Because platform widgets stay out of your state types, the same view core moves cleanly to iOS, Android, or the browser.',
        ],
      },
      {
        kind: 'code',
        title: 'Declare UI packages and FFI grants in package.blood',
        filename: 'package.blood',
        caption:
          'Native windowing crosses into the OS event loop, so the manifest explicitly grants FFI access and the live resize callback.',
        code: `Package {
    name: "prefs_app"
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
}`,
        highlights: [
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
        kind: 'callout',
        tone: 'mental-model',
        title: 'Why .Dark skips ui.tokens',
        body: 'Adding `ui` and `ui.app` in `package.blood` is enough when you pass `.Dark` to `ui.kit` widgets. You only need a direct `ui.tokens` dependency if you customize design tokens or share them with `pkg/tui`.',
      },
      {
        kind: 'compare',
        title: 'Providing ui.WindowHost and dot-path calls',
        avoidLabel: 'Missing FFI/callback grants, WindowHost, or using ::',
        avoid: `Dep { name: "ui", source: .Blood }
// missing allow_ffi and blood_ui_live_relayout_cb

pub fn main() -> u8 {
    ui::app::run("Prefs", 320.0, 200.0, Prefs {}, draw, on)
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
        ui.app.run("Prefs", 320.0, 200.0, Prefs {}, draw, on)
    }
}`,
        note: '`ui.app.run` returns `0` on clean close or `2` if opening the native window fails. Blood requires dot paths (`.`) and an explicit `provide { ui.WindowHost }` at the root.',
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
        prompt: 'Fix this `main` function so it uses valid Blood 0.0.19 dot paths and provides the required window host service.',
        brokenCode: `pub fn main() -> u8 {
    ui::app::run("Prefs", 320.0, 200.0, Prefs {}, draw, on)
}`,
        hint: 'Replace `::` with `.` and wrap the call in `provide { ui.WindowHost } { ... }`.',
        solutionCode: `pub fn main() -> u8 {
    provide { ui.WindowHost } {
        ui.app.run("Prefs", 320.0, 200.0, Prefs {}, draw, on)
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
      goal: 'Complete `main` so it provides `ui.WindowHost`, launches a 400x260 `"Notes"` window with `ui.app.run`, and returns its `u8` exit status.',
      starterCode: `namespace notes_app

pub fn main() -> u8 {
    // TODO: provide ui.WindowHost and call ui.app.run("Notes", 400.0, 260.0, State {}, draw, on)
    2
}`,
      solutionCode: `namespace notes_app

pub fn main() -> u8 {
    provide { ui.WindowHost } {
        ui.app.run("Notes", 400.0, 260.0, State {}, draw, on)
    }
}`,
      cliCommand: 'blood check && blood run notes_app.main',
      verifyHints: [
        'Wrap `ui.app.run(...)` inside `provide { ui.WindowHost } { ... }`.',
        'Ensure `package.blood` grants `allow_ffi: true` and `allow_callbacks: ["blood_ui_live_relayout_cb"]` on `ui`.',
        'Return the `u8` status directly from `ui.app.run` without calling `std.os.exit`.',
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
          'Inside a container like `v.col`, render static text with `v.text("key", label)`, clickable actions with `v.button("key", label, Msg.Reset)`, and native controls with `ui.kit.switch(mut v, "key", label, checked, Msg.Flip, .Dark)`.',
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
        v.text("count", "Toggles: \${s.flips}")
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
            note: '`v.text` draws a keyed text leaf; `"Toggles: \${s.flips}"` interpolates state cleanly.',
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
        // TODO: render v.text for s.flips and v.button for Msg.Reset
    }
}

fn on(mut s: Prefs, move msg: Msg, mut _cmds: ui.Cmds<Msg>) {
    match move msg {
        Msg.Flip => {
            s.checked = !s.checked
            s.flips += 1
        }
    }
}

pub fn main() -> u8 {
    provide { ui.WindowHost } {
        ui.app.run("Prefs", 360.0, 220.0, Prefs {}, draw, on)
    }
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
        v.text("count", "Toggles: \${s.flips}")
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
      cliCommand: 'blood check && blood run app.main',
      verifyHints: [
        'Add `Reset` to `pub enum Msg` and handle it in `match move msg`.',
        'Use `v.text("count", "Toggles: \${s.flips}")` and `v.button("reset", "Reset", Msg.Reset)` inside `v.col`.',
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
          'Inside loops and scrollable lists, compose stable nested identities with `ui.key("row").child("alpha")`, and attach `v.on_click(Msg.Refresh)` inside any container block to make that whole region clickable.',
        ],
      },
      {
        kind: 'code',
        title: 'Nested layout containers, keys, and v.on_click',
        filename: 'src/feed.blood',
        caption:
          'Combine `v.col`, `v.row`, `v.stack`, and `v.scroll` with `.Fill` sizing, nested keys, and `v.on_click`.',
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
            v.text("status", if s.ready { "GPU ready" } else { "Starting..." })
        }
        v.scroll("feed", ui.Box { gap: 6.0, h: .Fill }) { mut v =>
            let item_key = ui.key("row").child("alpha")
            v.row(item_key, ui.Box { gap: 8.0, align: .Center }) { mut v =>
                v.text("lbl", "Metal command buffer ready")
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
            note: '`ui.key("row").child("alpha")` avoids key collisions across repeated list rows.',
          },
          {
            line: 22,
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
      title: 'Clickable Scroll Feed with Nested Keys',
      goal: 'Build a `.Fill` `v.col` containing a `v.scroll` list with two rows keyed via `ui.key("item").child(...)`, each wired with `v.on_click(Msg.Select)`.',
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
            v.row(ui.key("item").child("one"), ui.Box { gap: 8.0 }) { mut v =>
                v.text("lbl", "First entry")
                v.on_click(Msg.Select)
            }
            v.row(ui.key("item").child("two"), ui.Box { gap: 8.0 }) { mut v =>
                v.text("lbl", "Second entry")
                v.on_click(Msg.Select)
            }
        }
    }
}`,
      cliCommand: 'blood check && blood test',
      verifyHints: [
        'Set `h: .Fill` on both the outer `v.col` and inner `v.scroll`.',
        'Use `ui.key("item").child("one")` and `ui.key("item").child("two")` for distinct row keys.',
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
pub enum Tab {
    Overview
    Metrics
    Logs
}

@derive(Copy, Eq)
pub enum Msg {
    SelectTab { tab: Tab }
    ToggleLive
}

@derive(Copy)
pub struct State {
    tab: Tab = .Overview
    live: bool = true
    fps: u64 = 120
}

pub fn draw(s: State, mut v: ui.View<Msg>) {
    let base = ui.Style {}.with_pad_all(16.0).with_radius(12.0)
    let card_style = v.style(base.with_bg(0x1E222AFF))

    v.col("root", ui.Box { gap: 12.0, h: .Fill, style: card_style }) { mut v =>
        v.row("header", ui.Box { gap: 10.0, align: .Center }) { mut v =>
            ui.kit.segments(mut v, "tabs", s.tab, Msg.SelectTab, .Dark)
            ui.kit.switch(mut v, "live", "Live", s.live, Msg.ToggleLive, .Dark)
        }
        v.stack("hero", ui.Box { gap: 4.0 }.with_pad_xy(12.0, 8.0)) { mut v =>
            ui.kit.rolling_number(mut v, "fps", s.fps, .Dark)
            v.text("unit", "fps target")
        }
    }
}`,
        highlights: [
          {
            line: 24,
            note: 'Build styles declaratively with `with_*` methods or `ui.Style { ..., ..base }`.',
          },
          {
            line: 25,
            note: '`v.style(...)` interns the value into a compact, frame-scoped `StyleId`.',
          },
          {
            line: 27,
            note: 'Pass `style: card_style` into `ui.Box` to apply visuals to the container.',
          },
          {
            line: 29,
            note: '`ui.kit.segments`, `switch`, and `rolling_number` share consistent `.Dark` styling.',
          },
        ],
      },
      {
        kind: 'compare',
        title: 'Immutable StyleId vs post-hoc mutation',
        avoidLabel: 'Mixing visuals into ui.Box or mutating style handles',
        avoid: `let st = v.style(ui.Style {})
st.set_bg(0x22252CFF)
v.col("card", ui.Box { bg: 0x22252CFF, radius: 8.0 }) { mut v =>
    v.text("t", "Hello")
}`,
        preferLabel: 'Interning an immutable ui.Style and assigning StyleId to Box',
        prefer: `let card = ui.Style {}.with_bg(0x22252CFF).with_radius(8.0)
let card_id = v.style(card)
v.col("card", ui.Box { style: card_id }.with_pad_all(12.0)) { mut v =>
    v.text("t", "Hello")
}`,
        note: '`StyleId` is frame-scoped and has no setters. Put visual properties on `ui.Style`, intern with `v.style(...)`, and attach via `Box { style: card_id }`.',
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
    v.col("box", ui.Box { gap: 8.0, bg: 0x1A1D24FF }) { mut v =>
        v.text("hi", "Ready")
    }
}`,
        hint: 'Create a `ui.Style` with `.with_bg(...)`, call `v.style(...)`, and pass `style:` on `ui.Box`.',
        solutionCode: `fn draw(mut v: ui.View<Msg>) {
    let st = v.style(ui.Style {}.with_bg(0x1A1D24FF))
    v.col("box", ui.Box { gap: 8.0, style: st }) { mut v =>
        v.text("hi", "Ready")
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
        ui.Style {}
            .with_bg(0x181C22FF)
            .with_radius(10.0)
            .with_pad_all(12.0)
    )
    v.row("strip", ui.Box { gap: 12.0, align: .Center, style: st }) { mut v =>
        ui.kit.switch(mut v, "active", "Workers", s.active, Msg.Toggle, .Dark)
        ui.kit.rolling_number(mut v, "jobs", s.jobs, .Dark)
    }
}`,
      cliCommand: 'blood check && blood test',
      verifyHints: [
        'Chain `.with_bg(...)`, `.with_radius(...)`, and `.with_pad_all(...)` on `ui.Style {}`.',
        'Intern the style with `v.style(...)` inside `draw` and pass `style:` into `ui.Box`.',
        'Call `ui.kit.switch` and `ui.kit.rolling_number` inside the `{ mut v => ... }` block.',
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
            .with_bg(0x1B1F27FF)
            .with_radius(10.0)
            .with_pad_all(12.0)
    )

    v.col("palette", ui.Box { gap: 8.0, style: st }) { mut v =>
        v.key("Escape", .None, Msg.Close)
        v.key("q", .Cmd, Msg.Quit)
        v.field("query", "Search commands", s.query, ui.FieldSpec {}, { txt =>
            Msg.QueryChanged { text: txt }
        })
        if s.notice.len() > 0 {
            v.text("notice", s.notice)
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
            cmds.after(1200, Msg.TickReset)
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
            '`v.editor(key, label, s: SharedDocument, owner)` / `v.editor_in`',
            'Documents backed by `Scene.edit_document`, `mark_document`, `reconcile_document`',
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
          'Multiline editing uses `v.editor` / `v.editor_in` with `SharedDocument`, paired with `Scene.edit_document`, `mark_document`, and `reconcile_document`.',
      },
      {
        kind: 'fix',
        id: 'native-cmds-inputs-q2',
        prompt: 'Replace the legacy pipe closure in `v.field` with a Blood 0.0.19 brace closure.',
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
      goal: 'Implement `draw` and `on` for a search box that binds `Escape` to `Msg.Close`, updates `s.query` through `v.field`, and focuses `"query"` on `Msg.Open`.',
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
        v.key("Escape", .None, Msg.Close)
        v.field("query", "Search", s.query, ui.FieldSpec {}, { text =>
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
        'Bind `v.key("Escape", .None, Msg.Close)` and pass `{ text => Msg.Query { text: text } }` to `v.field`.',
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
      'Drive smooth physical motion declaratively with v.spring and style transitions, kick off animation with cmds.animate(), and respect user accessibility via w.prefer.',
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
        title: 'Spring-sized filter bar with cmds.animate()',
        filename: 'src/filter_bar.blood',
        caption:
          'Feed the interpolated `f32` from `v.spring` straight into `ui.Box { w: .Fixed(width) }` and wake animation with `cmds.animate()`.',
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
    let width = v.spring("bar_w", target, .Snappy)
    v.col("bar", ui.Box { w: .Fixed(width), gap: 6.0 }) { mut v =>
        v.key("Escape", .None, Msg.Close)
        v.field("filter", "Filter", s.query, ui.FieldSpec {}, { text =>
            Msg.Query { text: text }
        })
    }
}

pub fn on(mut s: State, move msg: Msg, mut cmds: ui.Cmds<Msg>) {
    match move msg {
        Msg.Open => {
            s.open = true
            cmds.focus(ui.key("filter"))
            cmds.animate()
        }
        Msg.Close => {
            s.open = false
            cmds.animate()
        }
        Msg.Query { text } => s.query = text
    }
}`,
        highlights: [
          {
            line: 17,
            note: '`v.spring("bar_w", target, .Snappy)` interpolates smoothly between 200.0 and 380.0.',
          },
          {
            line: 18,
            note: 'Pass the spring output into `w: .Fixed(width)` (or opacity/offset) inside `draw`.',
          },
          {
            line: 31,
            note: '`cmds.animate()` ensures the window ticks frames until the spring settles.',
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
        preferLabel: 'Driving continuous motion in draw with v.spring and w.prefer',
        prefer: `fn draw(s: State, mut v: ui.View<Msg>) {
    let target = if s.open { 420.0 } else { 220.0 }
    let width = v.spring("panel_w", target, .Snappy)
    v.col("panel", ui.Box { w: .Fixed(width) }) { mut v =>
        v.text("title", "Command Palette")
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
      goal: 'Write a `draw` and `on` pair for a drawer whose height springs between `64.0` and `240.0` using `v.spring("drawer_h", target, .Snappy)` and triggers `cmds.animate()` on `Msg.Toggle`.',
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
    // TODO: toggle s.expanded and call cmds.animate()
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
    let height = v.spring("drawer_h", target, .Snappy)
    v.col("drawer", ui.Box { h: .Fixed(height), gap: 8.0 }) { mut v =>
        v.button("toggle", "Toggle Drawer", Msg.Toggle)
    }
}

pub fn on(mut s: State, move msg: Msg, mut cmds: ui.Cmds<Msg>) {
    match move msg {
        Msg.Toggle => {
            s.expanded = !s.expanded
            cmds.animate()
        }
    }
}`,
      cliCommand: 'blood check && blood test',
      verifyHints: [
        'Compute `let target = if s.expanded { 240.0 } else { 64.0 }` and pass it to `v.spring("drawer_h", target, .Snappy)`.',
        'Use `h: .Fixed(height)` on the `v.col` box.',
        'Call `cmds.animate()` after flipping `s.expanded` in `on`.',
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
          'Each turn of your event loop calls `r.next(mut state, shell, draw_win, update) -> bool`. Returning `false` means all windows are closed and your `main` function can exit cleanly.',
        ],
      },
      {
        kind: 'prose',
        heading: 'OS dialogs and notifications via ui.desktop.Host',
        body: [
          'Use `ui.desktop.Host` for native file dialogs, external links, dock badges, and system notifications. Run with `.Live` in production and swap in `.Memory` during unit tests so OS dialogs never block CI.',
        ],
      },
      {
        kind: 'code',
        title: 'Keyed multi-window runner with desktop notifications',
        filename: 'src/multi_win.blood',
        caption:
          'Name each window with a `Copy, Eq, Hash` enum, close `Runner` via `defer`, and route OS notifications through `ui.desktop.Host`.',
        code: `namespace multi_win

@derive(Copy, Eq, Hash)
pub enum WinId {
    Main
    Inspector
}

@derive(Eq)
pub enum Msg {
    Notify { title: str }
    ToggleBusy
}

pub struct AppState {
    busy: bool = false
}

pub fn run_multi(shell: ui.Shell, desktop: ui.desktop.Host) -> u8 {
    let r = ui.app.Runner.open<WinId, Msg>()
    defer r.close()

    let state = AppState {}
    loop {
        let alive = r.next(mut state, shell, draw_win, { mut s, move msg, mut cmds =>
            match move msg {
                Msg.ToggleBusy => s.busy = !s.busy
                Msg.Notify { title } => {
                    desktop.notify(title, "Updated")
                    cmds.animate()
                }
            }
        })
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
                v.button("ping", "Send Notice", Msg.Notify { title: "Workspace" })
            }
        }
        .Inspector => {
            v.col("insp", ui.Box { gap: 6.0 }) { mut v =>
                v.text("status", if s.busy { "Busy" } else { "Idle" })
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
            note: 'Pair `Runner.open<WinId, Msg>()` immediately with `defer r.close()`.',
          },
          {
            line: 25,
            note: '`r.next` returns `false` when the last window closes so the loop exits cleanly.',
          },
          {
            line: 29,
            note: '`desktop.notify(...)` works with `.Live` on macOS/Linux and `.Memory` in tests.',
          },
        ],
      },
      {
        kind: 'table',
        title: 'Multi-window and desktop host test swaps',
        headers: ['Concern', 'Production', 'Test swap'],
        rows: [
          ['Multi-window lifecycle', '`ui.app.Runner.open<WinId, Msg>()` + `defer r.close()`', 'Pass `ui.FakeShell {}`'],
          ['Dialogs, links, badges, notifications', '`ui.desktop.Host` (`.Live`)', '`ui.desktop.Host` (`.Memory`)'],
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
        brokenCode: `pub fn run_app(shell: ui.Shell, mut state: AppState) -> bool {
    let r = ui.app.Runner.open<WinId, Msg>()
    r.next(mut state, shell, draw_win, update_win)
}`,
        hint: 'Add `defer r.close()` right after opening `r`.',
        solutionCode: `pub fn run_app(shell: ui.Shell, mut state: AppState) -> bool {
    let r = ui.app.Runner.open<WinId, Msg>()
    defer r.close()
    r.next(mut state, shell, draw_win, update_win)
}`,
        explanation:
          '`defer r.close()` runs on every structured exit path so multi-window native resources are never leaked.',
        mustInclude: ['defer r.close()', 'mut state: AppState'],
        mustExclude: ['state: mut AppState'],
      },
    ],
    challenge: {
      title: 'Two-Window Runner with Inspector Status',
      goal: 'Write a `run_workspace` helper that opens `ui.app.Runner.open<WinId, Msg>()`, guards it with `defer r.close()`, loops on `r.next`, and sends a notification via `desktop.notify`.',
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
}

pub fn run_workspace(shell: ui.Shell, desktop: ui.desktop.Host) -> u8 {
    // TODO: open Runner<WinId, Msg>, defer r.close(), loop until r.next returns false
    let _ = shell
    let _ = desktop
    0
}

fn draw_win(id: WinId, s: State, mut v: ui.View<Msg>) {
    match id {
        .Editor => v.button("save", "Save", Msg.Saved)
        .Preview => v.text("saves", "Saves: \${s.saves}")
    }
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
}

pub fn run_workspace(shell: ui.Shell, desktop: ui.desktop.Host) -> u8 {
    let r = ui.app.Runner.open<WinId, Msg>()
    defer r.close()

    let state = State {}
    loop {
        let alive = r.next(mut state, shell, draw_win, { mut s, move msg, mut _cmds =>
            match move msg {
                Msg.Saved => {
                    s.saves += 1
                    desktop.notify("Saved", "Document updated")
                }
            }
        })
        if !alive {
            break
        }
    }
    0
}

fn draw_win(id: WinId, s: State, mut v: ui.View<Msg>) {
    match id {
        .Editor => v.button("save", "Save", Msg.Saved)
        .Preview => v.text("saves", "Saves: \${s.saves}")
    }
}`,
      cliCommand: 'blood check && blood test',
      verifyHints: [
        'Call `defer r.close()` immediately after `ui.app.Runner.open<WinId, Msg>()`.',
        'Break out of `loop` when `r.next(...)` returns `false`.',
        'Trigger `desktop.notify(...)` inside the `Msg.Saved` match arm.',
      ],
    },
  },
  {
    id: 'native-bg-inbox',
    track: 'native',
    moduleTitle: 'Multi-Window, Background & Terminal',
    order: 8,
    title: 'Background Tasks with scope/fork & ui.inbox',
    summary:
      'Keep scrolling and live resize smooth by running I/O in structured scope/fork workers, joining linear Task handles cleanly, and delivering results onto the UI thread via ui.inbox.',
    durationMin: 8,
    xp: 160,
    concepts: ['scope / fork', 'std.tasks.Tasks', 'PoolTasks', 'ui.inbox', 'Task.join_ok'],
    sections: [
      {
        kind: 'prose',
        heading: 'Offload blocking work with scope and fork',
        body: [
          'Blocking disk, network, or heavy CPU work inside `draw` or `on` stalls scrolling and live resize callbacks. Instead, spawn structured workers inside `scope { ... }` with `fork { ... }` under `needs { std.tasks.Tasks }` — backed by `std.tasks.PoolTasks` at runtime or `std.tasks.Tasks.Deterministic` in tests.',
          'Workers may only touch `shareable` state (`Atomic`, `Mutex`, `Shared`). Because `fork` returns a linear `Task` handle, always consume it with `Task.join_ok(move task)` before `scope` exits.',
        ],
      },
      {
        kind: 'prose',
        heading: 'Deliver results safely through ui.inbox',
        body: [
          'Push finished results from a worker into `ui.inbox` (backed by `ui.inbox.darwin` on macOS). The inbox wakes the UI event loop so you can drain `rx.try_recv()` on the UI thread, mutate `AppState` without data races, and call `r.invalidate_all()` or `w.invalidate()`.',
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
        title: 'Structured background loader with ui.inbox and Task.join_ok',
        filename: 'src/bg_loader.blood',
        caption:
          'Spawn a named worker in `scope`, drain `ui.inbox` on the UI thread, and join the linear `Task` cleanly before exiting.',
        code: `namespace bg_loader

@derive(Copy, Eq, Hash)
pub enum WinId {
    Main
}

@derive(Eq)
pub enum Msg {
    Loaded { content: str }
}

pub struct AppState {
    text: str = "Loading..."
    loading: bool = true
}

fn load_job(path: str, tx: ui.inbox.Sender<Msg>) needs { std.sys.Fs } {
    let body = std.sys.Fs.read_text(path) catch {
        std.sys.IoError { .. } => "Failed to read file"
        std.Malformed { .. } => "Invalid UTF-8"
    }
    tx.send(Msg.Loaded { content: body })
}

pub fn run_with_bg(
    shell: ui.Shell,
    tx: ui.inbox.Sender<Msg>,
    rx: ui.inbox.Receiver<Msg>
) -> u8 needs { std.tasks.Tasks, std.sys.Fs } {
    let r = ui.app.Runner.open<WinId, Msg>()
    defer r.close()

    let state = AppState {}
    scope {
        let task = fork { load_job("notes.md", tx) }
        loop {
            while rx.try_recv() is .Some(msg) {
                match move msg {
                    Msg.Loaded { content } => {
                        state.text = content
                        state.loading = false
                        r.invalidate_all()
                    }
                }
            }
            let alive = r.next(mut state, shell, draw_win, { mut s, move msg, mut _cmds =>
                match move msg {
                    Msg.Loaded { content } => {
                        s.text = content
                        s.loading = false
                    }
                }
            })
            if !alive {
                break
            }
        }
        let _ = Task.join_ok(move task)
    }
    0
}

fn draw_win(_id: WinId, s: AppState, mut v: ui.View<Msg>) {
    v.col("main", ui.Box { gap: 8.0 }) { mut v =>
        v.text("status", if s.loading { "Loading..." } else { s.text })
    }
}`,
        highlights: [
          {
            line: 18,
            note: 'Put the background work in a named `fn` so `fork` never invokes an inline closure.',
          },
          {
            line: 36,
            note: '`fork` runs `load_job` off the UI thread and returns a linear `Task` handle.',
          },
          {
            line: 38,
            note: 'Draining `rx.try_recv()` on the UI thread keeps all `AppState` mutations race-free.',
          },
          {
            line: 59,
            note: '`Task.join_ok(move task)` consumes the linear handle cleanly before `scope` exits.',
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
        preferLabel: 'Offloading to a named worker via scope/fork and ui.inbox',
        prefer: `fn load_log(path: str, tx: ui.inbox.Sender<Msg>) needs { std.sys.Fs } {
    let body = std.sys.Fs.read_text(path) ?? ""
    tx.send(Msg.Loaded { content: body })
}

// Inside scope:
let task = fork { load_log("huge.log", tx) }
// ... UI loop drains rx.try_recv() ...
let _ = Task.join_ok(move task)`,
        note: 'Offloading I/O through `scope`/`fork` and delivering results via `ui.inbox` keeps frame times flat and guarantees deterministic worker shutdown.',
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'native-bg-inbox-q1',
        prompt: 'What is the role of `ui.inbox` in a `pkg/ui` application?',
        options: [
          'It replaces `std.Map` for storing UI styles',
          'It delivers background task results safely onto the UI thread and wakes the event loop',
          'It compiles Metal shaders ahead of time',
          'It parses keyboard escape sequences for `pkg/tui`',
        ],
        answerIndex: 1,
        explanation:
          '`ui.inbox` (and `ui.inbox.darwin` on macOS) bridges background worker tasks back to the UI thread cleanly so state updates never race with `draw`.',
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
      title: 'Deterministic Background Loader',
      goal: 'Structure a `scope` that spawns a named `fetch_title` task via `fork`, sends `Msg.Loaded` through `ui.inbox.Sender<Msg>`, guards `Runner` with `defer r.close()`, and joins the linear `Task` with `Task.join_ok(move task)`.',
      starterCode: `namespace loader

@derive(Copy, Eq, Hash)
pub enum WinId { Main }

@derive(Eq)
pub enum Msg {
    Loaded { title: str }
}

fn fetch_title(tx: ui.inbox.Sender<Msg>) {
    // TODO: send Msg.Loaded { title: "Blood Native" }
    let _ = tx
}

pub fn start(tx: ui.inbox.Sender<Msg>) needs { std.tasks.Tasks } {
    let r = ui.app.Runner.open<WinId, Msg>()
    // TODO: defer r.close(), fork fetch_title inside scope, and join with Task.join_ok
    let _ = tx
    let _ = r
}`,
      solutionCode: `namespace loader

@derive(Copy, Eq, Hash)
pub enum WinId { Main }

@derive(Eq)
pub enum Msg {
    Loaded { title: str }
}

fn fetch_title(tx: ui.inbox.Sender<Msg>) {
    tx.send(Msg.Loaded { title: "Blood Native" })
}

pub fn start(tx: ui.inbox.Sender<Msg>) needs { std.tasks.Tasks } {
    let r = ui.app.Runner.open<WinId, Msg>()
    defer r.close()
    scope {
        let task = fork { fetch_title(tx) }
        let _ = Task.join_ok(move task)
    }
}`,
      cliCommand: 'blood check && blood test',
      verifyHints: [
        'Call `defer r.close()` immediately after `ui.app.Runner.open<WinId, Msg>()`.',
        'Call the named `fetch_title` function inside `fork { ... }` instead of an inline closure.',
        'Consume the linear `Task` handle with `Task.join_ok(move task)` before `scope` ends.',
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
          'Plain `v.col` and `v.row` need no keys; `v.button` takes a key and attaches `v.on_click` inside its `{ mut v => ... }` block.',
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
            v.button("refresh", "Refresh") { mut v =>
                v.on_click(Msg.Refresh)
            }
            v.button("quit", "Quit") { mut v =>
                v.on_click(Msg.Quit)
            }
        }
    }
}

pub fn start(cols: u16, rows: u16) -> tui.Runtime<Msg> {
    tui.Runtime.new<Msg>(cols, rows, .Dark, .Default, .Default)
}`,
        highlights: [
          {
            line: 13,
            note: 'Take `mut v: tui.View<Msg>` and pass `{ mut v => ... }` into every scoped builder.',
          },
          {
            line: 16,
            note: '`ui.tokens.fit(s.host, 20, .Middle)` truncates long strings using the shared token helpers.',
          },
          {
            line: 18,
            note: '`v.button` is a stateful leaf, so it requires a `key: str` and binds `v.on_click` inside its block.',
          },
          {
            line: 29,
            note: '`tui.Runtime.new<Msg>` initializes the retained-frame terminal runtime with zero C.',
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
      goal: 'Write a `draw` function taking `mut v: tui.View<Msg>` that fits `s.path` to 24 cells with `ui.tokens.fit(..., .Middle)` and renders `"clear"` and `"quit"` buttons wired with `v.on_click`.',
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
        v.button("clear", "Clear") { mut v =>
            v.on_click(Msg.Clear)
        }
        v.button("quit", "Quit") { mut v =>
            v.on_click(Msg.Quit)
        }
    }
}`,
      cliCommand: 'blood check && blood test',
      verifyHints: [
        'Use `mut v: tui.View<Msg>` and `{ mut v => ... }` on `v.row` and both `v.button` blocks.',
        'Truncate `s.path` with `ui.tokens.fit(s.path, 24, .Middle)` before calling `v.text`.',
        'Pass explicit keys `"clear"` and `"quit"` to `v.button` and call `v.on_click(...)`.',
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
          'Rendering every line of a 100,000-row log stalls any terminal. Call `s.rows.visible_range(viewport_h, overscan)` on `tui.VList` and mount only `vr.first..vr.end` inside `v.scroll("log", vr.offset_y - vr.first_y)`.',
          'External logs or network text can hide ANSI or OSC 52 escape sequences that hijack a terminal. Always check `terminal.has_term_hazard(line)`, run `terminal.sanitize(line)`, and render via `v.text_untrusted(...)`.',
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

pub fn draw(s: LogState, mut v: tui.View<Msg>, viewport_h: u64) {
    v.col(tui.Box { gap: 1 }) { mut v =>
        let vr = s.rows.visible_range(viewport_h, 4)
        v.scroll("log_scroll", vr.offset_y - vr.first_y) { mut v =>
            for i in vr.first..vr.end {
                if s.lines.get_view(i) is .Some(line) {
                    let safe = if terminal.has_term_hazard(line) {
                        terminal.sanitize(line)
                    } else {
                        line.to_owned()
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
            line: 17,
            note: 'Offset `v.scroll` by `vr.offset_y - vr.first_y` so scrollbars stay exact.',
          },
          {
            line: 20,
            note: '`terminal.has_term_hazard` + `terminal.sanitize` strip unsafe control sequences.',
          },
          {
            line: 26,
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
v.scroll("log", vr.offset_y - vr.first_y) { mut v =>
    for i in vr.first..vr.end {
        if s.lines.get_view(i) is .Some(line) {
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
      goal: 'Render a `tui.VList` slice inside `v.scroll` using `mut v: tui.View<u8>`, `visible_range(20, 2)`, `vr.offset_y - vr.first_y`, `lines.get_view(i)`, `terminal.sanitize`, and `v.text_untrusted`.',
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
    v.scroll("rows", vr.offset_y - vr.first_y) { mut v =>
        for i in vr.first..vr.end {
            if lines.get_view(i) is .Some(line) {
                let safe = terminal.sanitize(line)
                v.text_untrusted(safe)
            }
        }
    }
}`,
      cliCommand: 'blood check && blood test',
      verifyHints: [
        'Use `mut v: tui.View<u8>` and `{ mut v => ... }` for the `v.scroll` closure.',
        'Call `rows.visible_range(20, 2)` and pass `vr.offset_y - vr.first_y` to `v.scroll`.',
        'Borrow each line with `lines.get_view(i)`, sanitize with `terminal.sanitize`, and render with `v.text_untrusted`.',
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
      'Test full pkg/ui apps on headless CI without a GPU using FakeShell, Window.headless, and OutlineText, and prove zero steady-state heap allocations with std.perf.heap_allocs().',
    durationMin: 7,
    xp: 170,
    concepts: ['ui.FakeShell', 'Window.headless', 'OutlineText', 'std.perf.heap_allocs', '@budget'],
    sections: [
      {
        kind: 'prose',
        heading: 'Headless CI testing without a display server',
        body: [
          'Native UI apps in Blood are tested like ordinary libraries. Combine `ui.FakeShell {}`, `ui.Window.headless(.Dark)`, and `ui.OutlineText {}` to dispatch messages, render frames, and assert state on any headless CI runner with no GPU.',
          'Keep assertions on public APIs (`ui.dispatch`, `v.measure_text`, `v.measure_bytes`) and never write directly to `Window.core.fb` or `sh.a11y_*`.',
        ],
      },
      {
        kind: 'prose',
        heading: 'Proving zero-alloc frames with std.perf.heap_allocs()',
        body: [
          'Blood exposes monotonic per-thread counters in `std.perf`: `std.perf.heap_allocs()`, `std.perf.heap_bytes()`, and `std.perf.buffer_copies()`. Because these counters are cumulative and never reset automatically, always compare a `before` and `after` delta.',
          'Warm the frame twice with `w.invalidate()` so one-time layout, style, and font caches settle, then capture `let before = std.perf.heap_allocs()`, render once, and assert `std.perf.heap_allocs() == before`.',
        ],
      },
      {
        kind: 'code',
        title: 'Prove zero heap allocations on steady-state frames',
        filename: 'src/app_tests.blood',
        caption:
          'Dispatch through `ui.dispatch`, warm twice with `w.invalidate()`, and assert that the `std.perf.heap_allocs()` delta is zero.',
        code: `namespace app

test "steady-state frame allocates zero heap bytes" {
    let sh = ui.FakeShell {}
    let w = ui.Window.headless(.Dark)
    let text = ui.OutlineText {}
    let app = ui.App.new(Prefs {}, draw, on)

    ui.dispatch(mut w, mut app, Msg.Flip)
    assert(app.state.checked)

    // Warm twice so font, layout, and style caches reach steady state
    w.render_with(mut sh, text, mut app)
    w.invalidate()
    w.render_with(mut sh, text, mut app)
    w.invalidate()

    // std.perf.heap_allocs() is cumulative: always compare deltas
    let before = std.perf.heap_allocs()
    w.render_with(mut sh, text, mut app)
    let after = std.perf.heap_allocs()
    assert(after == before)
}`,
        highlights: [
          {
            line: 4,
            note: '`ui.FakeShell {}`, `ui.Window.headless(.Dark)`, and `ui.OutlineText {}` need no GPU or system fonts.',
          },
          {
            line: 9,
            note: '`ui.dispatch` exercises the exact same message path used by desktop, iOS, and Web hosts.',
          },
          {
            line: 13,
            note: 'Warming twice plus `w.invalidate()` isolates steady-state rendering from one-time cache growth.',
          },
          {
            line: 19,
            note: 'Capture `before` from `std.perf.heap_allocs()` and assert `after == before`.',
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
w.render_with(mut sh, text, mut app)
assert(std.perf.heap_allocs() == 0)`,
        preferLabel: 'Warming twice, invalidating, and comparing the delta',
        prefer: `w.render_with(mut sh, text, mut app)
w.invalidate()
w.render_with(mut sh, text, mut app)
w.invalidate()
let before = std.perf.heap_allocs()
w.render_with(mut sh, text, mut app)
assert(std.perf.heap_allocs() == before)`,
        note: '`std.perf.heap_allocs()`, `heap_bytes()`, and `buffer_copies()` never reset automatically. Warm twice, invalidate, and assert zero delta.',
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
    w.render_with(mut sh, text, mut app)
    assert(std.perf.heap_allocs() == 0)
}`,
        hint: 'Warm twice with `w.invalidate()`, capture `let before = std.perf.heap_allocs()`, render once, and assert `std.perf.heap_allocs() == before`.',
        solutionCode: `test "zero alloc frame" {
    w.render_with(mut sh, text, mut app)
    w.invalidate()
    w.render_with(mut sh, text, mut app)
    w.invalidate()
    let before = std.perf.heap_allocs()
    w.render_with(mut sh, text, mut app)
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
      goal: 'Write a `test` block that creates `ui.FakeShell {}`, `ui.Window.headless(.Dark)`, and `ui.OutlineText {}`, dispatches `Msg.Flip` via `ui.dispatch`, warms twice with `w.invalidate()`, and asserts `std.perf.heap_allocs() == before`.',
      starterCode: `namespace app

test "flip and steady-state zero alloc" {
    let sh = ui.FakeShell {}
    let w = ui.Window.headless(.Dark)
    let text = ui.OutlineText {}
    let app = ui.App.new(Prefs {}, draw, on)

    // TODO: dispatch Msg.Flip, assert app.state.checked
    // TODO: warm twice with w.invalidate()
    // TODO: assert std.perf.heap_allocs() delta is 0
    let _ = sh
    let _ = w
    let _ = text
    let _ = app
}`,
      solutionCode: `namespace app

test "flip and steady-state zero alloc" {
    let sh = ui.FakeShell {}
    let w = ui.Window.headless(.Dark)
    let text = ui.OutlineText {}
    let app = ui.App.new(Prefs {}, draw, on)

    ui.dispatch(mut w, mut app, Msg.Flip)
    assert(app.state.checked)

    w.render_with(mut sh, text, mut app)
    w.invalidate()
    w.render_with(mut sh, text, mut app)
    w.invalidate()

    let before = std.perf.heap_allocs()
    w.render_with(mut sh, text, mut app)
    assert(std.perf.heap_allocs() == before)
}`,
      cliCommand: 'blood test -k "steady-state"',
      verifyHints: [
        'Use `ui.FakeShell {}`, `ui.Window.headless(.Dark)`, and `ui.OutlineText {}`.',
        'Call `ui.dispatch(mut w, mut app, Msg.Flip)` and assert `app.state.checked`.',
        'Warm twice, call `w.invalidate()`, and assert `std.perf.heap_allocs() == before`.',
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

pub fn draw(s: Counter, mut v: ui.View<Msg>) {
    v.col("counter", ui.Box { gap: 8.0 }) { mut v =>
        v.text("val", "Count: \${s.value}")
        v.button("inc", "+1", Msg.Increment)
        v.button("reset", "Reset", Msg.Reset)
    }
}

pub fn on(mut s: Counter, move msg: Msg, mut _cmds: ui.Cmds<Msg>) {
    match move msg {
        Msg.Increment => s.value += 1
        Msg.Reset => s.value = 0
    }
}

pub fn make_app() -> ui.App<Msg> {
    ui.App.new(Counter {}, draw, on)
}`,
        highlights: [
          {
            line: 14,
            note: '`draw` and `on` reference only `pkg/ui` — zero macOS, iOS, or Web imports.',
          },
          {
            line: 29,
            note: '`ui.App.new(Counter {}, draw, on)` plugs directly into desktop, `ui.ios.Surface`, `ui.web.Surface`, or `FakeShell`.',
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
      goal: 'Write a platform-free `make_app()` factory and a headless `test` that dispatches `Msg.Increment` twice via `ui.dispatch` and asserts `app.state.value == 2`.',
      starterCode: `namespace portable

@derive(Copy, Eq)
pub enum Msg {
    Increment
}

@derive(Copy)
pub struct Counter {
    value: u64 = 0
}

fn draw(s: Counter, mut v: ui.View<Msg>) {
    v.text("val", "Count: \${s.value}")
}

fn on(mut s: Counter, move msg: Msg, mut _cmds: ui.Cmds<Msg>) {
    match move msg {
        Msg.Increment => s.value += 1
    }
}

pub fn make_app() -> ui.App<Msg> {
    // TODO: return ui.App.new(Counter {}, draw, on)
    ui.App.new(Counter {}, draw, on)
}

test "portable dispatch increments twice" {
    // TODO: create ui.Window.headless(.Dark) and make_app(), dispatch Msg.Increment twice, assert value == 2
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

fn draw(s: Counter, mut v: ui.View<Msg>) {
    v.text("val", "Count: \${s.value}")
}

fn on(mut s: Counter, move msg: Msg, mut _cmds: ui.Cmds<Msg>) {
    match move msg {
        Msg.Increment => s.value += 1
    }
}

pub fn make_app() -> ui.App<Msg> {
    ui.App.new(Counter {}, draw, on)
}

test "portable dispatch increments twice" {
    let w = ui.Window.headless(.Dark)
    let app = make_app()
    ui.dispatch(mut w, mut app, Msg.Increment)
    ui.dispatch(mut w, mut app, Msg.Increment)
    assert(app.state.value == 2)
}`,
      cliCommand: 'blood test -k "portable dispatch" && blood check',
      verifyHints: [
        'Return `ui.App.new(Counter {}, draw, on)` from `make_app()`.',
        'Create a headless window with `ui.Window.headless(.Dark)`.',
        'Call `ui.dispatch(mut w, mut app, Msg.Increment)` twice and assert `app.state.value == 2`.',
      ],
    },
  },
]
