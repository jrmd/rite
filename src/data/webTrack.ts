import type { Lesson } from '../types/curriculum'

export const WEB_TRACK: Lesson[] = [
  // =========================================================================
  // 1. Dep.caps, Grant & Pre-Alpha TLS Boundaries
  // =========================================================================
  {
    id: 'web-http-caps',
    track: 'web',
    moduleTitle: 'HTTP & JSON APIs',
    order: 1,
    title: 'Dep.caps, Grant & Pre-Alpha TLS Boundaries',
    summary:
      'Grant explicit direct and transitive package capabilities in package.blood, lock dependencies cleanly, and place TLS termination at a battle-tested proxy or edge.',
    durationMin: 7,
    xp: 90,
    concepts: [
      'pkg/http',
      'package.blood',
      'Dep.caps',
      'Grant',
      'workspace.blood',
      'TLS termination boundary',
    ],
    sections: [
      {
        kind: 'prose',
        heading: 'Capability-gated networking from the manifest up',
        body: [
          'External Blood packages receive zero ambient OS access by default. Even after adding `http` from Blood\'s package repository (`source: .Blood`), your manifest must declare every capability `http` uses directly and every capability passed to its transitive dependencies.',
          'Run `blood pkg add http` to print the exact `Dep` and `Grant` entries for your compiler version, paste them into `package.blood` (or `workspace.blood` in a multi-package workspace), and run `blood pkg lock` to pin them in `package.lock`.',
        ],
      },
      {
        kind: 'code',
        title: 'Declaring pkg/http capabilities and transitive grants',
        filename: 'package.blood',
        verify: false,
        caption:
          'Direct dependencies list `caps` inside `Dep`; transitive dependencies require explicit `Grant` entries starting at the direct package you added.',
        code: `Package {
    name: "notes_api"
    entry: "notes_api.main"
    deps: [
        Dep {
            name: "http"
            source: .Blood
            caps: [.Clock, .Fs, .Net, .Process, .Random, .Scheduler]
        }
    ]
    test_deps: [
        Dep { name: "verify", source: .Blood }
    ]
    grants: [
        Grant { via: ["http", "schedule"], source: .Blood, caps: [.Clock] }
        Grant { via: ["http", "tls"], source: .Blood, caps: [.Fs] }
        Grant { via: ["http", "tls.io"], source: .Blood, caps: [.Fs, .Net] }
    ]
}`,
        highlights: [
          {
            line: 8,
            note: 'List only the capability tags needed from `.Fs .Net .Process .Env .Stdio .Tty .Clock .Random .Db .Scheduler`.',
          },
          {
            line: 12,
            note: '`test_deps` packages are never fetched by downstream consumers of your library.',
          },
          {
            line: 15,
            note: '`via: ["http", "schedule"]` authorizes the transitive `schedule` package reached through `http`.',
          },
          {
            line: 17,
            note: 'Only `tls.io` touches sockets; `tls` itself stays pure apart from certificate file reads via `.Fs`.',
          },
        ],
      },
      {
        kind: 'callout',
        tone: 'warning',
        title: 'Crypto and TLS backends in Blood 0.0.30',
        body: 'Blood has no default crypto or TLS backend. For real apps, add `crypto.awslc` (`allow_ffi: true, caps: [.Random]`) and `tls.awslc` (`allow_ffi: true, caps: [.Fs, .Random]`, backed by AWS-LC + Argon2) and provide `crypto.awslc.Sys, crypto.awslc.Live, tls.awslc.Sys, tls.awslc.Live` in `main` (note: `crypto.openssl` / `tls.openssl` were removed in 0.0.28). Use `crypto.Unaudited` / `tls.Unaudited` for tests only, or `tls.Disabled` when terminating TLS at Cloudflare, Caddy, Envoy, or nginx.',
      },
      {
        kind: 'table',
        title: 'Blood networking packages at a glance',
        headers: ['Package', 'Role', 'Production note'],
        rows: [
          ['pkg/http', 'HTTP/1.1 & HTTP/2 clients/servers, routing, SSE, WebSockets', 'Client layers (`http.Client.Live` / `Host`) require a `tls.Tls` layer'],
          ['pkg/http.h3', 'HTTP/3 transport over pkg/quic', 'Uses native ngtcp2 + OpenSSL bindings'],
          ['pkg/http.tls', 'HTTPS client support for pkg/http', 'Needs a `tls.Tls` layer (`tls.awslc` for real apps, `tls.Unaudited` for tests)'],
          ['pkg/tls, pkg/tls.io, pkg/tls.awslc', 'TLS 1.3 service, socket stream, and AWS-LC backend', 'Provide `tls.awslc` (`allow_ffi: true`) for real apps or `tls.Disabled` behind a proxy'],
          ['pkg/grpc', 'gRPC clients and servers over HTTP/2', 'Pair with pkg/proto and pkg/proto.gen (also requires `tls.Tls`)'],
          ['pkg/jsonrpc', 'JSON-RPC 2.0 messages, clients, and servers', 'Great for language servers and local daemons'],
        ],
      },
      {
        kind: 'compare',
        title: 'Capabilities: implicit vs explicit manifest grants',
        avoidLabel: 'Avoid: omitting caps and transitive grants',
        avoid: `Package {
    name: "notes_api"
    deps: [
        Dep { name: "http", source: .Blood }
    ]
}`,
        preferLabel: 'Prefer: explicit caps and transitive grants',
        prefer: `Package {
    name: "notes_api"
    deps: [
        Dep {
            name: "http"
            source: .Blood
            caps: [.Clock, .Fs, .Net, .Process, .Random, .Scheduler]
        }
    ]
    grants: [
        Grant { via: ["http", "schedule"], source: .Blood, caps: [.Clock] }
        Grant { via: ["http", "tls"], source: .Blood, caps: [.Fs] }
        Grant { via: ["http", "tls.io"], source: .Blood, caps: [.Fs, .Net] }
    ]
}`,
        note: 'Both direct `Dep.caps` and transitive `Grant { via: [...], source: .Blood }` paths are audited right in your manifest.',
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'web-http-caps-q1',
        prompt: 'When you add `http` inside a Blood workspace (`workspace.blood`), where must transitive `Grant` entries live so the compiler honors them?',
        options: [
          'Inside the fetched `http` package\'s own `package.blood`.',
          'Inside `workspace.blood` (or `package.blood` when there is no workspace).',
          'Inside a comment at the top of `src/main.blood`.',
          'Inside `package.lock`, edited by hand.',
        ],
        answerIndex: 1,
        explanation:
          'Blood ignores `grants` inside fetched packages. Place `grants` in `workspace.blood`, or in `package.blood` for a standalone package.',
      },
      {
        kind: 'choice',
        id: 'web-http-caps-q2',
        prompt: 'Which statement accurately describes `pkg/tls`, `pkg/tls.io`, and `pkg/tls.awslc` in Blood 0.0.30?',
        options: [
          'Pure-Blood `tls.Unaudited` is audited and enabled automatically by default.',
          'Blood has no default TLS backend: provide `tls.awslc` (`allow_ffi: true`) for real apps, `tls.Unaudited` for tests only, or `tls.Disabled` behind a proxy.',
          'Both `tls` and `tls.io` open raw sockets directly on startup.',
          'They are enabled automatically without any `Grant` entry.',
        ],
        answerIndex: 1,
        explanation:
          'Blood 0.0.30 requires an explicit `tls.Tls` provider: `tls.awslc` (`allow_ffi: true`, AWS-LC) for real apps, `tls.Unaudited` for tests, or `tls.Disabled` for plaintext/proxy setups. Only `tls.io` touches sockets.',
      },
    ],
    challenge: {
      title: 'Declare explicit http capabilities and grants',
      goal: 'Complete `package.blood` for `notes_api` by granting `http` its direct `.Clock, .Fs, .Net, .Process, .Random, .Scheduler` capabilities and adding transitive `Grant` entries (with `source: .Blood`) for `["http", "schedule"]`, `["http", "tls"]`, and `["http", "tls.io"]`.',
      starterCode: `Package {
    name: "notes_api"
    entry: "notes_api.main"
    deps: [
        Dep {
            name: "http"
            source: .Blood
            // TODO: add caps
        }
    ]
    // TODO: add transitive grants with source: .Blood
}`,
      solutionCode: `Package {
    name: "notes_api"
    entry: "notes_api.main"
    deps: [
        Dep {
            name: "http"
            source: .Blood
            caps: [.Clock, .Fs, .Net, .Process, .Random, .Scheduler]
        }
    ]
    grants: [
        Grant { via: ["http", "schedule"], source: .Blood, caps: [.Clock] }
        Grant { via: ["http", "tls"], source: .Blood, caps: [.Fs] }
        Grant { via: ["http", "tls.io"], source: .Blood, caps: [.Fs, .Net] }
    ]
}`,
      cliCommand: 'blood pkg lock && blood check',
      verifyHints: [
        'Direct capabilities belong in `caps: [...]` inside `Dep`.',
        'Each transitive `Grant` requires `source: .Blood` and begins with `"http"` in `via: ["http", ...]`.',
        'Keep `tls` limited to `[.Fs]` and `tls.io` to `[.Fs, .Net]`.',
      ],
    },
  },

  // =========================================================================
  // 2. HTTP/1.1 & HTTP/2 Routing, SSE & WebSockets
  // =========================================================================
  {
    id: 'web-http-server',
    track: 'web',
    moduleTitle: 'HTTP & JSON APIs',
    order: 2,
    title: 'HTTP/1.1 & HTTP/2 Routing, SSE & WebSockets',
    summary:
      'Route HTTP requests cleanly inside an http.App boundary, stream Server-Sent Events (SSE) and WebSockets, and keep side effects explicit in needs/fails.',
    durationMin: 7,
    xp: 100,
    concepts: [
      'http.App',
      'route matching',
      'SSE streaming',
      'WebSockets',
      'pure match guards',
      'needs / fails ordering',
    ],
    sections: [
      {
        kind: 'prose',
        heading: 'Routing, streaming, and the http.App boundary',
        body: [
          'Once `pkg/http` is declared in your manifest, it provides HTTP/1.1 and HTTP/2 servers, route matching, Server-Sent Events (SSE), and WebSockets with no garbage collector or hidden global runtime. Keep routing logic inside a service-scoped handler rather than binding sockets directly inside route callbacks.',
          'Because `pkg/http` APIs can evolve before 1.0, run `blood map --sig \'http.*\'` after `blood pkg add http` to confirm exact helper signatures on your installed compiler. Separating the router from the listener lets unit tests pass synthetic `Request` structs with zero open ports.',
        ],
      },
      {
        kind: 'code',
        title: 'Route handler with health, SSE, and WebSocket endpoints',
        filename: 'src/server.blood',
        verify: false,
        caption:
          'Handlers borrow `Request`, return owned `Response` values, and place `-> Response` before `needs { ... } fails { ... }`.',
        code: `namespace notes_api

pub enum Method {
    Get
    Post
}

pub struct Request {
    method: Method
    path: str
    body: str
}

pub struct Response {
    status: u16
    content_type: str
    body: str
}

pub struct ApiError {
    status: u16
    message: str
}

pub fn Response.text(status: u16, body: str) -> Response {
    Response { status, content_type: "text/plain; charset=utf-8", body }
}

pub fn Response.sse_chunk(event: str, data: str) -> str {
    "event: $event\\ndata: $data\\n\\n"
}

pub fn route(req: Request) -> Response needs { std.sys.Clock } fails { ApiError } {
    match req.method {
        Method.Get if req.path == "/health" => {
            let now = std.sys.Clock.now()
            Response.text(200, "ok t=$now")
        }
        Method.Get if req.path == "/events" => {
            let payload = Response.sse_chunk("ping", "alive")
            Response {
                status: 200
                content_type: "text/event-stream"
                body: payload
            }
        }
        Method.Get if req.path == "/ws" => {
            // In pkg/http, upgrade this route to a WebSocket frame loop
            Response.text(101, "upgrade: websocket")
        }
        _ => fail ApiError { status: 404, message: "route not found" }
    }
}`,
        highlights: [
          {
            line: 30,
            note: 'Server-Sent Events are plain UTF-8 frames separated by blank lines (`\\n\\n`).',
          },
          {
            line: 33,
            note: 'Return type `-> Response` always precedes `needs { ... } fails { ... }`.',
          },
          {
            line: 35,
            note: '`match` guards must be pure and read-only; keep clock or IO calls inside the arm body.',
          },
          {
            line: 51,
            note: '`fail` raises a typed `ApiError` that the outer `http.App` boundary maps into an HTTP status.',
          },
        ],
      },
      {
        kind: 'steps',
        title: 'Workflow for wiring pkg/http safely',
        items: [
          {
            label: 'Add and lock pkg/http',
            detail: 'Copy the printed `Dep` and `Grant` entries into `package.blood` (or `workspace.blood`) and lock.',
            code: 'blood pkg add http && blood pkg lock',
          },
          {
            label: 'Inspect live signatures',
            detail: 'Confirm the exact router, SSE, and WebSocket APIs shipped with your compiler version.',
            code: "blood map --sig 'http.*'",
          },
          {
            label: 'Wrap the router in http.App',
            detail: 'Bind plaintext HTTP behind a reverse proxy in `main`, and dispatch synthetic `Request` structs in tests.',
          },
        ],
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'web-http-server-q1',
        prompt: 'Why should your HTTP router accept a `Request` value and return a `Response` instead of binding sockets inside route handlers?',
        options: [
          'Because Blood forbids sockets inside functions.',
          'So `main` binds the real HTTP/1.1 or HTTP/2 listener while unit tests dispatch synthetic `Request` structs with zero open ports.',
          'Because `pkg/http` only supports one route per socket.',
          'So `match` guards can invoke network IO.',
        ],
        answerIndex: 1,
        explanation:
          'Separating pure/service-scoped route logic from socket binding keeps tests fast, deterministic, and port-free.',
      },
      {
        kind: 'fix',
        id: 'web-http-server-q2',
        prompt: 'Fix this route handler signature and guard so it compiles cleanly under Blood 0.0.30 rules.',
        brokenCode: `pub fn health(req: Request) needs { std.sys.Clock } -> Response {
    match req.method {
        Method.Get if std.sys.Clock.now() > 0 => Response.text(200, "ok")
        _ => Response.text(404, "missing")
    }
}`,
        hint: 'Put `-> Response` before `needs { std.sys.Clock }`, and move the `std.sys.Clock.now()` call out of the `match` guard into the arm body.',
        solutionCode: `pub fn health(req: Request) -> Response needs { std.sys.Clock } {
    match req.method {
        Method.Get => {
            let now = std.sys.Clock.now()
            if now > 0 { Response.text(200, "ok") } else { Response.text(503, "clock") }
        }
        _ => Response.text(404, "missing")
    }
}`,
        explanation:
          'Blood places the return type before `needs`/`fails`, and `match` guards must be pure and read-only (`invalid_pattern_guard`).',
        mustInclude: ['-> Response needs { std.sys.Clock }', 'let now = std.sys.Clock.now()'],
        mustExclude: ['needs { std.sys.Clock } -> Response', 'if std.sys.Clock.now() > 0 =>'],
      },
    ],
    challenge: {
      title: 'SSE event formatter and route dispatcher',
      goal: 'Write `format_sse` and `route_event` returning a `Response` for `GET /health` (200) and `GET /events` (200 `text/event-stream` emitting `event: status\\ndata: ready\\n\\n`), and failing `ApiError { status: 404, message: "not found" }` otherwise.',
      starterCode: `namespace notes_api

pub enum Method {
    Get
    Post
}

pub struct Request {
    method: Method
    path: str
}

pub struct Response {
    status: u16
    content_type: str
    body: str
}

pub struct ApiError {
    status: u16
    message: str
}

pub fn format_sse(event: str, data: str) -> str {
    // TODO: return "event: <event>\\ndata: <data>\\n\\n"
    ""
}

pub fn route_event(req: Request) -> Response fails { ApiError } {
    // TODO: handle Method.Get "/health" and "/events", else fail ApiError 404
    fail ApiError { status: 404, message: "not found" }
}`,
      solutionCode: `namespace notes_api

pub enum Method {
    Get
    Post
}

pub struct Request {
    method: Method
    path: str
}

pub struct Response {
    status: u16
    content_type: str
    body: str
}

pub struct ApiError {
    status: u16
    message: str
}

pub fn format_sse(event: str, data: str) -> str {
    "event: $event\\ndata: $data\\n\\n"
}

pub fn route_event(req: Request) -> Response fails { ApiError } {
    match req.method {
        Method.Get if req.path == "/health" => {
            Response { status: 200, content_type: "text/plain", body: "ok" }
        }
        Method.Get if req.path == "/events" => {
            Response {
                status: 200
                content_type: "text/event-stream"
                body: format_sse("status", "ready")
            }
        }
        _ => fail ApiError { status: 404, message: "not found" }
    }
}`,
      cliCommand: 'blood check && blood test -k "route_event"',
      verifyHints: [
        'Use string interpolation `"event: $event\\ndata: $data\\n\\n"` (no `+` on `str`).',
        'Keep `-> Response` before `fails { ApiError }`.',
        'Match `req.method` with pure read-only guards checking `req.path`.',
      ],
    },
  },

  // =========================================================================
  // 3. @derive(std.Json) & Zero-Copy std.json.Cursor
  // =========================================================================
  {
    id: 'web-json-derive-cursor',
    track: 'web',
    moduleTitle: 'HTTP & JSON APIs',
    order: 3,
    title: '@derive(std.Json) & Zero-Copy std.json.Cursor',
    summary:
      'Decode and encode typed payloads at compile time with @derive(std.Json) and @std.Json(rename), and inspect single fields zero-copy using std.json.Cursor.',
    durationMin: 7,
    xp: 100,
    concepts: [
      '@derive(std.Json)',
      '@std.Json(rename: "...")',
      'std.json.decode',
      'std.json.encode',
      'std.json.Cursor',
      'Value.get_view',
    ],
    sections: [
      {
        kind: 'prose',
        heading: 'Schema-driven JSON without runtime reflection',
        body: [
          'Blood generates JSON encoders and decoders at compile time with `@derive(std.Json)`. Attach `@std.Json(rename: "...")` to map external camelCase keys onto idiomatic snake_case fields, then call `std.json.decode<T>(raw)` (`fails { std.json.Bad }`) or `std.json.encode(val)`.',
          'When you only need one or two fields from a large or untrusted payload before allocating a full struct, use `std.json.Cursor.new(bytes)`. It scans directly over a borrowed `[u8]` slice with zero heap copies.',
        ],
      },
      {
        kind: 'code',
        title: 'Deriving std.Json with field renaming and zero-copy Cursor',
        filename: 'src/json_api.blood',
        verify: false,
        caption:
          'Combine `@derive(std.Json)` for typed DTOs with `std.json.Cursor.new(bytes)` when peeking a single field without allocating a DOM.',
        code: `namespace notes_api

@derive(std.Json)
pub struct CreateNote {
    @std.Json(rename: "authorId")
    author_id: u64
    title: str
    tags: Vec<str>
}

@derive(std.Json)
pub struct ApiErrorBody {
    error: str
    code: str
}

/// Zero-copy fast path: peek authorId before decoding the whole body.
pub fn peek_author_id(raw: [u8]) -> u64 fails { std.json.Bad } {
    let cur = std.json.Cursor.new(raw)
    cur.field("authorId")?.as_u64()
}

pub fn decode_create(raw: str) -> CreateNote fails { std.json.Bad } {
    std.json.decode<CreateNote>(raw)
}

pub fn encode_error(msg: str, code: str) -> str {
    std.json.encode(ApiErrorBody { error: msg, code })
}`,
        highlights: [
          {
            line: 3,
            note: 'Compile-time derivation implements `std.Json`. Never add `std.Clone`; `.clone()` is built in.',
          },
          {
            line: 5,
            note: '`@std.Json(rename: "authorId")` maps JSON camelCase cleanly to snake_case.',
          },
          {
            line: 19,
            note: '`Cursor.new(raw)` borrows `[u8]` with zero allocation and fails with `std.json.Bad` on malformed input.',
          },
          {
            line: 24,
            note: 'Explicit `<CreateNote>` tells `std.json.decode` which target type to parse.',
          },
        ],
      },
      {
        kind: 'compare',
        title: 'Inspecting nested JSON without needless heap clones',
        avoidLabel: 'Avoid: cloning whole DOM subtrees',
        avoid: `// Value.get clones the entire matched JSON subtree:
let child = doc.get("payload")?`,
        preferLabel: 'Prefer: Cursor or borrowed get_view',
        prefer: `// Zero-copy field peek or borrowed view:
let id = std.json.Cursor.new(raw_bytes).field("id")?.as_u64()?
let child = doc.get_view("payload")`,
        note: 'On `std.json.Value` DOM objects, `Value.get` clones the matched subtree; reach for `std.json.Cursor` or `Value.get_view` instead.',
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'web-json-cursor-q1',
        prompt: 'How do you inspect a single numeric field `"limit"` from a borrowed `[u8]` request body without decoding the whole JSON document?',
        options: [
          'Call `std.json.decode<Map<str, u64>>(body)` and index `["limit"]`.',
          'Use `std.json.Cursor.new(bytes).field("limit")?.as_u64()?`.',
          'Cast `bytes` with `as str` and split on `":"`.',
          'Derive `@derive(std.Clone, std.Json)` on a tuple.',
        ],
        answerIndex: 1,
        explanation:
          '`std.json.Cursor.new([u8])` walks raw bytes with zero DOM allocation and fails cleanly with `std.json.Bad` on missing keys or wrong types.',
      },
      {
        kind: 'fix',
        id: 'web-json-cursor-q2',
        prompt: 'Fix this JSON DTO and decoder so it compiles under Blood 0.0.30 (no `std.Clone` derive, proper `->` before `fails`).',
        brokenCode: `@derive(std.Json, std.Clone)
pub struct EchoReq {
    @std.Json(rename: "reqId")
    req_id: u64
}

pub fn decode_echo(raw: str) fails { std.json.Bad } -> EchoReq {
    std.json.decode<EchoReq>(raw)
}`,
        hint: 'Remove `std.Clone` from `@derive(...)` and move `-> EchoReq` before `fails { std.json.Bad }`.',
        solutionCode: `@derive(std.Json)
pub struct EchoReq {
    @std.Json(rename: "reqId")
    req_id: u64
}

pub fn decode_echo(raw: str) -> EchoReq fails { std.json.Bad } {
    std.json.decode<EchoReq>(raw)
}`,
        explanation:
          '`.clone()` is built into Blood (deriving `std.Clone` is an error), and return types always precede `fails { ... }`.',
        mustInclude: ['@derive(std.Json)', '-> EchoReq fails { std.json.Bad }'],
        mustExclude: ['std.Clone', 'fails { std.json.Bad } -> EchoReq'],
      },
    ],
    challenge: {
      title: 'Zero-copy request gatekeeper',
      goal: 'Write `validate_request(raw: [u8]) -> u64 fails { std.json.Bad }` using `std.json.Cursor.new(raw)` to read `"version"` and fail `std.json.Bad` if the version is not `1`, then return `"userId"` as `u64`.',
      starterCode: `namespace notes_api

pub fn validate_request(raw: [u8]) -> u64 fails { std.json.Bad } {
    let cur = std.json.Cursor.new(raw)
    // TODO: check field "version" == 1, else fail std.json.Bad
    // TODO: return field "userId" as u64
    cur.field("userId")?.as_u64()
}`,
      solutionCode: `namespace notes_api

pub fn validate_request(raw: [u8]) -> u64 fails { std.json.Bad } {
    let cur = std.json.Cursor.new(raw)
    let ver = cur.field("version")?.as_u64()?
    if ver != 1 {
        return cur.field("__unsupported_version__")?.as_u64()?
    }
    cur.field("userId")?.as_u64()?
}`,
      cliCommand: 'blood check && blood test -k "validate_request"',
      verifyHints: [
        'Use `std.json.Cursor.new(raw)` so no DOM allocation occurs.',
        'Check `cur.field("version")?.as_u64()?` before returning `userId`.',
        'Run `blood map --sig \'std.json.Bad*\'` in your project to construct `std.json.Bad` directly if you want a custom error detail.',
      ],
    },
  },

  // =========================================================================
  // 4. std.SecureMap HashDoS Defense & HTTP Error Mapping
  // =========================================================================
  {
    id: 'web-json-security',
    track: 'web',
    moduleTitle: 'HTTP & JSON APIs',
    order: 4,
    title: 'std.SecureMap HashDoS Defense & HTTP Error Mapping',
    summary:
      'Protect untrusted headers and query maps against HashDoS with std.SecureMap, keep unaudited pkg/jwt out of production, and map typed domain errors exhaustively to HTTP 400/404/500.',
    durationMin: 7,
    xp: 100,
    concepts: [
      'std.SecureMap',
      'SipHash-1-3',
      'HashDoS defense',
      'exhaustive HTTP error mapping',
      'pkg/jwt warning',
    ],
    sections: [
      {
        kind: 'prose',
        heading: 'Defending untrusted keys against HashDoS',
        body: [
          'Blood\'s prelude `Map`, `Set`, and `OrderedMap` use a deterministic unseeded hash for speed and repeatable local runs. That makes them unsafe for untrusted HTTP input, where an attacker can craft colliding header names or query keys to push lookups from O(1) to O(n).',
          'For any map keyed by network input, use `std.SecureMap<K, V>`, which uses keyed SipHash-1-3. For a HashDoS-resistant set of untrusted strings, use `std.SecureMap<str, ()>`.',
        ],
      },
      {
        kind: 'callout',
        tone: 'warning',
        title: 'Do not use pkg/jwt or std.crypto in production',
        body: 'Because `pkg/jwt` builds on Blood\'s unaudited pre-alpha `std.crypto`, do not rely on `pkg/jwt` or `std.crypto` for production authentication, HMAC webhooks, or token signing yet. Validate bearer tokens at your API gateway or edge proxy until Blood\'s crypto stack is audited.',
      },
      {
        kind: 'code',
        title: 'SecureMap for untrusted tags and clean 400/404/500 mapping',
        filename: 'src/errors.blood',
        verify: false,
        caption:
          'Typed failures make HTTP status mapping exhaustive while keeping internal database error details out of external responses.',
        code: `namespace notes_api

pub enum AppError {
    BadJson { reason: str }
    Missing { resource: str }
    StoreFailed { detail: str }
}

pub struct HttpReply {
    status: u16
    json: str
}

@derive(std.Json)
pub struct CreatedReply {
    title: str
    tags: u64
}

/// Untrusted query or header parameters always live in SecureMap (SipHash-1-3).
pub fn count_unique_tags(tags: [str]) -> u64 {
    let seen: std.SecureMap<str, ()> = std.SecureMap.new()
    for t in tags {
        seen.insert(t.clone(), ())
    }
    seen.len()
}

pub fn to_http_reply(move err: AppError) -> HttpReply {
    match move err {
        AppError.BadJson { reason } => HttpReply {
            status: 400
            json: std.json.encode(ApiErrorBody { error: reason, code: "bad_request" })
        }
        AppError.Missing { resource } => HttpReply {
            status: 404
            json: std.json.encode(ApiErrorBody { error: "$resource not found", code: "not_found" })
        }
        AppError.StoreFailed { .. } => HttpReply {
            status: 500
            json: std.json.encode(ApiErrorBody { error: "internal error", code: "internal" })
        }
    }
}

pub fn handle_create(raw: str) -> HttpReply {
    let note = try {
        decode_create(raw)?
    } catch {
        std.json.Bad { .. } => {
            return to_http_reply(AppError.BadJson { reason: "invalid JSON body" })
        }
    }
    let tag_count = count_unique_tags(note.tags.view_of())
    HttpReply {
        status: 201
        json: std.json.encode(CreatedReply { title: note.title, tags: tag_count })
    }
}`,
        highlights: [
          {
            line: 22,
            note: '`std.SecureMap<str, ()>` replaces unseeded `Set<str>` for untrusted HTTP inputs.',
          },
          {
            line: 39,
            note: 'Matching `StoreFailed { .. }` drops `detail` so internal DB errors never leak to callers.',
          },
          {
            line: 50,
            note: 'Catch `std.json.Bad` right at the API boundary and map it directly to HTTP 400.',
          },
          {
            line: 57,
            note: 'Encode replies with `std.json.encode` rather than hand-interpolating JSON strings.',
          },
        ],
      },
      {
        kind: 'compare',
        title: 'Storing untrusted HTTP headers',
        avoidLabel: 'Avoid: unseeded Map',
        avoid: `let headers: Map<str, str> = Map.new()
headers.insert(raw_key, raw_val) // HashDoS risk!`,
        preferLabel: 'Prefer: keyed std.SecureMap',
        prefer: `let headers: std.SecureMap<str, str> = std.SecureMap.new()
headers.insert(raw_key, raw_val) // keyed SipHash-1-3`,
        note: 'Use `std.SecureMap` whenever keys originate from HTTP headers, query params, cookies, or JSON objects.',
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'web-json-sec-q1',
        prompt: 'Why should an HTTP server avoid `std.Map<str, str>` for query parameters or request headers?',
        options: [
          '`std.Map` does not support `str` keys.',
          '`std.Map` uses a deterministic unseeded hash, so adversarial keys can trigger O(n) HashDoS lookups; use `std.SecureMap`.',
          '`std.Map` allocates a new thread per insert.',
          '`std.Map` sorts keys alphabetically on every insert.',
        ],
        answerIndex: 1,
        explanation:
          '`Map`, `Set`, and `OrderedMap` are unseeded for deterministic performance. Use `std.SecureMap<K, V>` (SipHash-1-3) for untrusted keys.',
      },
      {
        kind: 'fix',
        id: 'web-json-sec-q2',
        prompt: 'Fix this untrusted header table so it is HashDoS-safe and uses valid Blood 0.0.30 syntax (no `let mut`).',
        brokenCode: `pub fn index_headers(pairs: [(str, str)]) -> std.Map<str, str> {
    let mut out: std.Map<str, str> = std.Map.new()
    for p in pairs {
        out.insert(p.0.clone(), p.1.clone())
    }
    out
}`,
        hint: 'Replace `std.Map` with `std.SecureMap` and drop `mut` from `let mut out`.',
        solutionCode: `pub fn index_headers(pairs: [(str, str)]) -> std.SecureMap<str, str> {
    let out: std.SecureMap<str, str> = std.SecureMap.new()
    for p in pairs {
        out.insert(p.0.clone(), p.1.clone())
    }
    out
}`,
        explanation:
          '`let` bindings are mutable without `mut`, and untrusted HTTP headers belong in `std.SecureMap`.',
        mustInclude: ['std.SecureMap<str, str>', 'let out:'],
        mustExclude: ['let mut', 'std.Map'],
      },
    ],
    challenge: {
      title: 'Exhaustive HTTP status mapper',
      goal: 'Write `error_status(err: AppError) -> u16` that maps `AppError.BadJson` to `400`, `AppError.Missing` to `404`, and `AppError.StoreFailed` to `500` without leaking internal details.',
      starterCode: `namespace notes_api

pub enum AppError {
    BadJson { reason: str }
    Missing { resource: str }
    StoreFailed { detail: str }
}

pub fn error_status(err: AppError) -> u16 {
    // TODO: exhaustively match AppError -> 400, 404, 500
    let _ = err
    500
}`,
      solutionCode: `namespace notes_api

pub enum AppError {
    BadJson { reason: str }
    Missing { resource: str }
    StoreFailed { detail: str }
}

pub fn error_status(err: AppError) -> u16 {
    match err {
        AppError.BadJson { .. } => 400
        AppError.Missing { .. } => 404
        AppError.StoreFailed { .. } => 500
    }
}`,
      cliCommand: 'blood check && blood test -k "error_status"',
      verifyHints: [
        'Match all three `AppError` variants so adding a new error variant causes a compile-time exhaustiveness check.',
        'Use `{ .. }` to ignore fields you do not need when computing only the status code.',
      ],
    },
  },

  // =========================================================================
  // 5. Embedded SQLite with pkg/bsqlite, pkg/sql & errdefer
  // =========================================================================
  {
    id: 'web-sqlite-sql',
    track: 'web',
    moduleTitle: 'Databases, Pools & SSR',
    order: 5,
    title: 'Embedded SQLite with pkg/bsqlite, pkg/sql & errdefer',
    summary:
      'Store application data locally in SQLite 3 files with pkg/bsqlite, keep repositories backend-independent via pkg/sql, bind parameters safely, and roll back transactions with errdefer.',
    durationMin: 8,
    xp: 110,
    concepts: [
      'pkg/bsqlite',
      'pkg/bsqlite.cabi',
      'pkg/sql',
      'pkg/sql.sqlite',
      'parameterized queries',
      'errdefer rollback',
    ],
    sections: [
      {
        kind: 'prose',
        heading: 'Local-first storage with a shared SQL interface',
        body: [
          'Blood ships two complementary pieces for relational storage: `pkg/bsqlite` reads and writes SQLite 3 database files directly, and `pkg/sql` (with `sql.sqlite` and `sql.pg` backends) exposes one unified SQL interface.',
          'Writing your data layer against `pkg/sql` keeps query functions and transactions backend-independent—swap SQLite for Postgres in `provide { ... }` at startup. For C or browser hosts, `pkg/bsqlite.cabi` also wraps `bsqlite` in a clean C ABI.',
        ],
      },
      {
        kind: 'table',
        title: 'SQLite and SQL packages in Blood',
        headers: ['Package', 'Purpose', 'Where it shines'],
        rows: [
          ['pkg/bsqlite', 'Direct SQLite 3 file reader/writer', 'Single-binary tools, desktop apps, local-first APIs'],
          ['pkg/bsqlite.cabi', 'C-ABI wrapper over bsqlite', 'Embedding SQLite 3 file access in C or JS/Wasm hosts'],
          ['pkg/sql', 'Unified SQL query & transaction interface', 'Keeping domain repositories backend-independent'],
          ['pkg/sql.sqlite', 'Adapter connecting pkg/sql to pkg/bsqlite', 'Dev environments, tests, and single-node deployments'],
          ['pkg/sql.pg', 'Adapter connecting pkg/sql to pkg/pg', 'Multi-node production services backed by PostgreSQL'],
        ],
      },
      {
        kind: 'code',
        title: 'Parameterized repository and atomic transaction pattern',
        filename: 'src/repo.blood',
        verify: false,
        caption:
          'Always pass bound `?` parameters and attach `errdefer SqlDb.rollback()` right after `begin()?`. Verify exact package signatures with `blood map --sig \'sql.*\'`.',
        code: `namespace notes_api

pub struct Note {
    id: u64
    title: str
    body: str
}

pub struct DbError {
    message: str
}

pub enum Param {
    Int(i64)
    Text(str)
}

pub service SqlDb {
    fn begin() -> () fails { DbError }
    fn commit() -> () fails { DbError }
    fn rollback() -> ()
    fn exec(query: str, params: [Param]) -> u64 fails { DbError }
}

pub fn create_note_with_audit(title: str, body: str) -> () needs { SqlDb } fails { DbError } {
    SqlDb.begin()?
    // Runs only if a subsequent step fails, never on normal commit.
    errdefer SqlDb.rollback()

    let insert_sql = "INSERT INTO notes (title, body) VALUES (?, ?)"
    let p1 = [Param.Text(title.clone()), Param.Text(body.clone())]
    SqlDb.exec(insert_sql, p1)?

    let audit_sql = "INSERT INTO audit_log (action, subject) VALUES (?, ?)"
    let p2 = [Param.Text("note.create"), Param.Text(title.clone())]
    SqlDb.exec(audit_sql, p2)?

    SqlDb.commit()?
}`,
        highlights: [
          {
            line: 18,
            note: 'Modeling SQL operations as a `service` lets you swap SQLite, Postgres, or an in-memory fake in tests.',
          },
          {
            line: 28,
            note: '`errdefer` runs ONLY when the function exits via `?` or `fail`, and must itself be infallible.',
          },
          {
            line: 30,
            note: 'Bound `?` placeholders keep SQL syntax strictly separate from user input, preventing SQL injection.',
          },
          {
            line: 32,
            note: 'Arrays like `[Param; 2]` auto-borrow directly into `[Param]` slice parameters with no `.view_of()` needed.',
          },
        ],
      },
      {
        kind: 'compare',
        title: 'Building SQL queries safely',
        avoidLabel: 'Avoid: string interpolation inside SQL',
        avoid: `// Vulnerable to SQL injection if title contains quotes!
let q = "INSERT INTO notes (title) VALUES ('$title')"
SqlDb.exec(q, [])?`,
        preferLabel: 'Prefer: bound parameters with errdefer rollback',
        prefer: `SqlDb.begin()?
errdefer SqlDb.rollback()
let params = [Param.Text(title.clone())]
SqlDb.exec("INSERT INTO notes (title) VALUES (?)", params)?
SqlDb.commit()?`,
        note: 'Blood\'s `"$var"` interpolation is great for logs and SSE frames, never for SQL text.',
      },
      {
        kind: 'steps',
        title: 'Swapping between pkg/bsqlite and pkg/pg cleanly',
        items: [
          {
            label: 'Add SQL packages',
            detail: 'Install `bsqlite`, `sql`, and `sql.sqlite` and grant the `[.Clock, .Fs, .Random, .Stdio]` caps printed by `blood pkg add` (`sql.sqlite` also requires `std.sys.Random` for per-connection SQL `random()` seeding).',
            code: 'blood pkg add bsqlite sql sql.sqlite && blood pkg lock',
          },
          {
            label: 'Inspect exact signatures',
            detail: 'Check live driver and parameter signatures before writing queries.',
            code: "blood map --sig 'bsqlite.*' && blood map --sig 'sql.*'",
          },
          {
            label: 'Swap backends at the root',
            detail: 'Provide `sql.sqlite` locally and `sql.pg` in clustered deployments with zero edits to domain queries.',
          },
        ],
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'web-sqlite-q1',
        prompt: 'Why is `errdefer SqlDb.rollback()` ideal right after `SqlDb.begin()?`?',
        options: [
          'It runs rollback before every query to clear caches.',
          'It runs only if the function exits via failure (`?` or `fail`), automatically rolling back partial transactions without running on normal commit.',
          'It suppresses `DbError` and returns HTTP 200.',
          'It converts a runtime trap into a graceful rollback.',
        ],
        answerIndex: 1,
        explanation:
          '`errdefer` fires exclusively on failure exits (and must itself be infallible). Runtime traps still skip `defer` and `errdefer`.',
      },
      {
        kind: 'fix',
        id: 'web-sqlite-q2',
        prompt: 'Fix this SQL insert to eliminate SQL injection by using a bound `?` parameter and add `errdefer` rollback.',
        brokenCode: `pub fn save_title(title: str) -> () needs { SqlDb } fails { DbError } {
    SqlDb.begin()?
    SqlDb.exec("INSERT INTO notes (title) VALUES ('$title')", [])?
    SqlDb.commit()?
}`,
        hint: 'Add `errdefer SqlDb.rollback()` after `begin()?`, replace `\'$title\'` with `?`, and pass `[Param.Text(title.clone())]` as the slice parameter.',
        solutionCode: `pub fn save_title(title: str) -> () needs { SqlDb } fails { DbError } {
    SqlDb.begin()?
    errdefer SqlDb.rollback()
    let params = [Param.Text(title.clone())]
    SqlDb.exec("INSERT INTO notes (title) VALUES (?)", params)?
    SqlDb.commit()?
}`,
        explanation:
          'Never interpolate untrusted strings into SQL. Use `?` placeholders with bound parameters and protect writes with `errdefer`.',
        mustInclude: ['errdefer SqlDb.rollback()', 'VALUES (?)', 'Param.Text('],
        mustExclude: ["VALUES ('$title')"],
      },
    ],
    challenge: {
      title: 'Atomic note rename transaction',
      goal: 'Implement `rename_note(id: i64, new_title: str) -> () needs { SqlDb } fails { DbError }` that opens a transaction, attaches `errdefer SqlDb.rollback()`, runs a parameterized `UPDATE notes SET title = ? WHERE id = ?`, fails `DbError { message: "note not found" }` if `0` rows changed, and commits.',
      starterCode: `namespace notes_api

pub struct DbError {
    message: str
}

pub enum Param {
    Int(i64)
    Text(str)
}

pub service SqlDb {
    fn begin() -> () fails { DbError }
    fn commit() -> () fails { DbError }
    fn rollback() -> ()
    fn exec(query: str, params: [Param]) -> u64 fails { DbError }
}

pub fn rename_note(id: i64, new_title: str) -> () needs { SqlDb } fails { DbError } {
    // TODO: begin transaction + errdefer rollback
    // TODO: parameterized UPDATE returning affected row count
    // TODO: fail DbError if affected == 0, else commit
    let _ = id
    let _ = new_title
}`,
      solutionCode: `namespace notes_api

pub struct DbError {
    message: str
}

pub enum Param {
    Int(i64)
    Text(str)
}

pub service SqlDb {
    fn begin() -> () fails { DbError }
    fn commit() -> () fails { DbError }
    fn rollback() -> ()
    fn exec(query: str, params: [Param]) -> u64 fails { DbError }
}

pub fn rename_note(id: i64, new_title: str) -> () needs { SqlDb } fails { DbError } {
    SqlDb.begin()?
    errdefer SqlDb.rollback()
    let params = [Param.Text(new_title.clone()), Param.Int(id)]
    let updated = SqlDb.exec("UPDATE notes SET title = ? WHERE id = ?", params)?
    if updated == 0 {
        fail DbError { message: "note not found" }
    }
    SqlDb.commit()?
}`,
      cliCommand: 'blood check && blood test -k "rename_note"',
      verifyHints: [
        'Place `errdefer SqlDb.rollback()` immediately after `SqlDb.begin()?`.',
        'Bind `Param.Text(new_title.clone())` first and `Param.Int(id)` second to match the `?` order.',
        'When `updated == 0`, `fail DbError` triggers `errdefer` automatically so the transaction rolls back cleanly.',
      ],
    },
  },

  // =========================================================================
  // 6. Postgres, Redis, pkg/kv & Bounded pkg/pool Leases
  // =========================================================================
  {
    id: 'web-pg-redis-pools',
    track: 'web',
    moduleTitle: 'Databases, Pools & SSR',
    order: 6,
    title: 'Postgres, Redis, pkg/kv & Bounded pkg/pool Leases',
    summary:
      'Scale past one SQLite file with pkg/pg, pkg/redis, and embedded pkg/kv, and enforce leak-free connection recycling at compile time with linear struct ConnLease.',
    durationMin: 7,
    xp: 100,
    concepts: [
      'pkg/pg',
      'pkg/sql.pg',
      'pkg/redis',
      'pkg/kv',
      'pkg/pool',
      'linear struct ConnLease',
      'linear_not_consumed',
    ],
    sections: [
      {
        kind: 'prose',
        heading: 'Scaling backends with bounded, linear connection pools',
        body: [
          'When a service outgrows a single SQLite file, Blood ships first-party packages for every core backend store: `pkg/pg` (and `pkg/sql.pg`) for PostgreSQL, `pkg/redis` for Redis, and `pkg/kv` for embedded local key-value storage.',
          'Pair network stores with `pkg/pool` for bounded connection pools, `pkg/schedule` for jittered retries, and `pkg/decimal` for exact money math. Modeling a checked-out connection as a `linear struct` makes leaked connections a compile-time error.',
        ],
      },
      {
        kind: 'table',
        title: 'Backend storage & pooling packages',
        headers: ['Package', 'What it provides', 'Key safeguard'],
        rows: [
          ['pkg/pg + pkg/sql.pg', 'PostgreSQL client and unified pkg/sql driver', 'Bound parameters and explicit error types'],
          ['pkg/redis', 'Redis client for shared caches, sessions, and streams', 'Pool checkout prevents socket exhaustion'],
          ['pkg/kv', 'Embedded local key-value store', 'Zero external daemon for single-node services'],
          ['pkg/pool', 'Bounded pool for DB/Redis connections', 'Caps open sockets and enforces lease return'],
          ['pkg/schedule', 'Retry and repeat schedules with jitter', 'Prevents thundering-herd reconnect storms'],
          ['pkg/decimal', 'Exact base-10 decimal arithmetic', 'Eliminates floating-point rounding bugs for money'],
        ],
      },
      {
        kind: 'code',
        title: 'Linear connection lease pattern over pkg/pool',
        filename: 'src/pool.blood',
        verify: false,
        caption:
          'Declaring `ConnLease` as `linear struct` forces every return path to pass `move lease` back to `PgPool.release`. Check exact pool helpers with `blood map --sig \'pool.*\'`.',
        code: `namespace notes_api

pub linear struct ConnLease {
    id: u64
}

pub service PgPool {
    fn acquire() -> Option<ConnLease>
    fn release(move lease: ConnLease)
    fn query_note(lease: ConnLease, key: str) -> str
}

pub fn load_note_pooled(note_id: str) -> Option<str> needs { PgPool } {
    let .Some(lease) = PgPool.acquire() else {
        return .None
    }
    let body = PgPool.query_note(lease, note_id)
    PgPool.release(move lease)
    .Some(body)
}`,
        highlights: [
          {
            line: 3,
            note: '`linear struct ConnLease` cannot be silently dropped—forgetting `release(move lease)` fails compilation with `linear_not_consumed`.',
          },
          {
            line: 14,
            note: '`let .Some(lease) = ... else` fails fast when the pool is saturated instead of piling up unbounded waiters.',
          },
          {
            line: 17,
            note: '`query_note` borrows `lease`, leaving ownership intact so `release(move lease)` can consume it on the next line.',
          },
        ],
      },
      {
        kind: 'callout',
        tone: 'mental-model',
        title: 'Why linear leases beat garbage-collected pools',
        body: 'In garbage-collected languages, forgetting `conn.release()` leaks a socket until the pool deadlocks or finalizers eventually run. In Blood, a `linear` lease must be consumed exactly once on every control-flow path—including early returns and `?` exits—catching connection leaks before the binary ever ships.',
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'web-pg-pool-q1',
        prompt: 'What happens at compile time if a `linear struct ConnLease` returned by a pool is forgotten on an early return path?',
        options: [
          'Nothing; the runtime garbage-collects it later.',
          'The compiler rejects the function with `linear_not_consumed`.',
          'Blood automatically inserts a sleep until the lease times out.',
          'The connection leaks silently in release builds only.',
        ],
        answerIndex: 1,
        explanation:
          'A `linear` value must be consumed exactly once on every exit path, catching leaked connections at compile time.',
      },
      {
        kind: 'fix',
        id: 'web-pg-pool-q2',
        prompt: 'Fix this pooled query helper so the `linear struct ConnLease` is consumed via `PgPool.release(move lease)` before returning.',
        brokenCode: `pub fn read_note(id: str) -> Option<str> needs { PgPool } {
    let .Some(lease) = PgPool.acquire() else { return .None }
    let body = PgPool.query_note(lease, id)
    .Some(body)
}`,
        hint: 'Call `PgPool.release(move lease)` after `query_note` and before returning `.Some(body)`.',
        solutionCode: `pub fn read_note(id: str) -> Option<str> needs { PgPool } {
    let .Some(lease) = PgPool.acquire() else { return .None }
    let body = PgPool.query_note(lease, id)
    PgPool.release(move lease)
    .Some(body)
}`,
        explanation:
          'Because `ConnLease` is `linear`, every path that acquires one must pass `move lease` to `PgPool.release`.',
        mustInclude: ['PgPool.release(move lease)'],
        mustExclude: [],
      },
    ],
    challenge: {
      title: 'Leak-proof pooled read with empty check',
      goal: 'Write `load_non_empty(note_id: str) -> Option<str> needs { PgPool }` that acquires a `linear` `ConnLease`, queries the note, releases `move lease` on BOTH empty and non-empty paths, and returns `.None` if `body.is_empty()` or `.Some(body)` otherwise.',
      starterCode: `namespace notes_api

pub linear struct ConnLease {
    id: u64
}

pub service PgPool {
    fn acquire() -> Option<ConnLease>
    fn query_note(lease: ConnLease, id: str) -> str
    fn release(move lease: ConnLease)
}

pub fn load_non_empty(note_id: str) -> Option<str> needs { PgPool } {
    // TODO: acquire lease, query_note, release move lease on every path
    let _ = note_id
    .None
}`,
      solutionCode: `namespace notes_api

pub linear struct ConnLease {
    id: u64
}

pub service PgPool {
    fn acquire() -> Option<ConnLease>
    fn query_note(lease: ConnLease, id: str) -> str
    fn release(move lease: ConnLease)
}

pub fn load_non_empty(note_id: str) -> Option<str> needs { PgPool } {
    let .Some(lease) = PgPool.acquire() else {
        return .None
    }
    let body = PgPool.query_note(lease, note_id)
    PgPool.release(move lease)
    if body.is_empty() {
        .None
    } else {
        .Some(body)
    }
}`,
      cliCommand: 'blood check && blood test -k "load_non_empty"',
      verifyHints: [
        'Release `move lease` immediately after `query_note` so both branches of `if body.is_empty()` are already clean.',
        'Avoid returning early before `PgPool.release(move lease)`, which triggers `linear_not_consumed`.',
      ],
    },
  },

  // =========================================================================
  // 7. pkg/ratelimit (429) & Bounded pkg/cache
  // =========================================================================
  {
    id: 'web-ratelimit-cache',
    track: 'web',
    moduleTitle: 'Databases, Pools & SSR',
    order: 7,
    title: 'pkg/ratelimit (429) & Bounded pkg/cache',
    summary:
      'Put cheap bounded guards in front of your database: reject traffic spikes with pkg/ratelimit (HTTP 429) and absorb hot reads with bounded LRU/TinyLFU pkg/cache.',
    durationMin: 7,
    xp: 100,
    concepts: [
      'pkg/ratelimit',
      'token bucket (429)',
      'pkg/cache',
      'LRU / TinyLFU eviction',
      'cache-aside pipeline',
    ],
    sections: [
      {
        kind: 'prose',
        heading: 'Cheap bounded guards in front of expensive storage',
        body: [
          'Database pools protect socket counts, but they should not absorb abusive traffic bursts or repeated hot reads. Blood ships `pkg/ratelimit` for token-bucket rate limiting and `pkg/cache` for bounded caches with LRU or TinyLFU eviction and TTL expiry.',
          'Order your request pipeline from cheapest to most expensive: check the rate limiter first (HTTP 429), check the bounded cache second (HTTP 200), and only then acquire a connection lease from `pkg/pool` (HTTP 503 if saturated).',
        ],
      },
      {
        kind: 'code',
        title: 'Rate limit -> cache lookup -> bounded pool checkout',
        filename: 'src/pipeline.blood',
        verify: false,
        caption:
          'Verify exact package helper names with `blood map --sig \'ratelimit.*\'` and `blood map --sig \'cache.*\'` after adding the packages.',
        code: `namespace notes_api

pub enum PipeOutcome {
    Hit(str)
    Loaded(str)
    RateLimited
    PoolBusy
}

pub service Limiter {
    fn allow(client_key: str) -> bool
}

pub service NoteCache {
    fn get(key: str) -> Option<str>
    fn put(key: str, val: str)
}

pub fn fetch_note(client_key: str, note_id: str) -> PipeOutcome
    needs { Limiter, NoteCache, PgPool }
{
    if !Limiter.allow(client_key) {
        return .RateLimited
    }
    if NoteCache.get(note_id) is .Some(cached) {
        return .Hit(cached)
    }
    let .Some(lease) = PgPool.acquire() else {
        return .PoolBusy
    }
    let body = PgPool.query_note(lease, note_id)
    PgPool.release(move lease)
    NoteCache.put(note_id, body.clone())
    .Loaded(body)
}`,
        highlights: [
          {
            line: 22,
            note: 'Token-bucket throttling (`pkg/ratelimit`) rejects bursts with HTTP 429 before touching the cache or pool.',
          },
          {
            line: 25,
            note: 'A bounded TinyLFU/LRU cache (`pkg/cache`) absorbs hot reads with capped memory and TTL expiry.',
          },
          {
            line: 32,
            note: 'Release `move lease` right after the query, then populate the cache with `body.clone()`.',
          },
        ],
      },
      {
        kind: 'compare',
        title: 'Caching and throttling under heavy traffic',
        avoidLabel: 'Avoid: unbounded Map cache and unpooled sockets',
        avoid: `// Grows forever until OOM under unique user keys!
let cache: Map<str, str> = Map.new()
// Opens a fresh TCP connection on every single HTTP request
let body = pg_connect_and_query(note_id)?`,
        preferLabel: 'Prefer: pkg/ratelimit + pkg/cache + pkg/pool',
        prefer: `if !Limiter.allow(client_key) {
    return .RateLimited // HTTP 429
}
if NoteCache.get(note_id) is .Some(hit) {
    return .Hit(hit)
}
let .Some(lease) = PgPool.acquire() else {
    return .PoolBusy // HTTP 503
}
let body = PgPool.query_note(lease, note_id)
PgPool.release(move lease)`,
        note: 'Bounded `pkg/cache` caps RAM, `pkg/pool` caps open sockets, and `pkg/ratelimit` caps per-client burst rates.',
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'web-rl-cache-q1',
        prompt: 'Which Blood package prevents unbounded memory growth when caching hot API responses with expiry?',
        options: [
          'std.Map',
          'pkg/cache (bounded LRU or TinyLFU with expiry)',
          'pkg/kv (disk-only store)',
          'pkg/bitmap',
        ],
        answerIndex: 1,
        explanation:
          '`pkg/cache` provides bounded caches with LRU or TinyLFU eviction and TTL expiry, keeping RAM flat under high-cardinality traffic.',
      },
      {
        kind: 'fix',
        id: 'web-rl-cache-q2',
        prompt: 'Fix this cache-aside lookup so it checks the rate limiter BEFORE acquiring a pool lease and releases `move lease` before returning.',
        brokenCode: `pub fn get_item(client: str, id: str) -> PipeOutcome
    needs { Limiter, NoteCache, PgPool }
{
    let .Some(lease) = PgPool.acquire() else { return .PoolBusy }
    if !Limiter.allow(client) {
        return .RateLimited
    }
    let body = PgPool.query_note(lease, id)
    .Loaded(body)
}`,
        hint: 'Move `if !Limiter.allow(client)` above `PgPool.acquire()`, and call `PgPool.release(move lease)` before returning `.Loaded(body)`.',
        solutionCode: `pub fn get_item(client: str, id: str) -> PipeOutcome
    needs { Limiter, NoteCache, PgPool }
{
    if !Limiter.allow(client) {
        return .RateLimited
    }
    let .Some(lease) = PgPool.acquire() else { return .PoolBusy }
    let body = PgPool.query_note(lease, id)
    PgPool.release(move lease)
    .Loaded(body)
}`,
        explanation:
          'Checking `Limiter.allow` first protects the pool from abusive bursts, and releasing `move lease` satisfies `linear` ownership.',
        mustInclude: ['if !Limiter.allow(client)', 'PgPool.release(move lease)'],
        mustExclude: [],
      },
    ],
    challenge: {
      title: 'Rate-limited cache-aside HTTP status handler',
      goal: 'Write `fetch_with_status(client_key: str, note_id: str) -> u16 needs { Limiter, NoteCache, PgPool }` that returns `429` if rate-limited, `200` on cache hit or successful DB load (caching the result and releasing `move lease`), and `503` if the pool is busy.',
      starterCode: `namespace notes_api

pub linear struct ConnLease {
    id: u64
}

pub service Limiter {
    fn allow(key: str) -> bool
}

pub service NoteCache {
    fn get(id: str) -> Option<str>
    fn put(id: str, body: str)
}

pub service PgPool {
    fn acquire() -> Option<ConnLease>
    fn query_note(lease: ConnLease, id: str) -> str
    fn release(move lease: ConnLease)
}

pub fn fetch_with_status(client_key: str, note_id: str) -> u16
    needs { Limiter, NoteCache, PgPool }
{
    // TODO: 429 on rate limit, 200 on cache hit or DB load, 503 on pool busy
    let _ = client_key
    let _ = note_id
    503
}`,
      solutionCode: `namespace notes_api

pub linear struct ConnLease {
    id: u64
}

pub service Limiter {
    fn allow(key: str) -> bool
}

pub service NoteCache {
    fn get(id: str) -> Option<str>
    fn put(id: str, body: str)
}

pub service PgPool {
    fn acquire() -> Option<ConnLease>
    fn query_note(lease: ConnLease, id: str) -> str
    fn release(move lease: ConnLease)
}

pub fn fetch_with_status(client_key: str, note_id: str) -> u16
    needs { Limiter, NoteCache, PgPool }
{
    if !Limiter.allow(client_key) {
        return 429
    }
    if NoteCache.get(note_id) is .Some(_) {
        return 200
    }
    let .Some(lease) = PgPool.acquire() else {
        return 503
    }
    let body = PgPool.query_note(lease, note_id)
    PgPool.release(move lease)
    NoteCache.put(note_id, body)
    200
}`,
      cliCommand: 'blood check && blood test -k "fetch_with_status"',
      verifyHints: [
        'Return `429` immediately when `!Limiter.allow(client_key)`.',
        'Check `NoteCache.get(note_id) is .Some(_)` before touching `PgPool`.',
        'Call `PgPool.release(move lease)` and `NoteCache.put(note_id, body)` before returning `200`.',
      ],
    },
  },

  // =========================================================================
  // 8. Server-Rendered HTML, pkg/md & XSS Escaping
  // =========================================================================
  {
    id: 'web-ssr-markdown',
    track: 'web',
    moduleTitle: 'Databases, Pools & SSR',
    order: 8,
    title: 'Server-Rendered HTML, pkg/md & XSS Escaping',
    summary:
      'Serve fast server-rendered HTML from Markdown/GFM (pkg/md) and inline SVG diagrams (pkg/mermaid) using triple-quoted templates and strict HTML escaping.',
    durationMin: 7,
    xp: 100,
    concepts: [
      'pkg/md',
      'pkg/mermaid',
      'triple-quoted HTML templates',
      'escape_html',
      'XSS defense',
    ],
    sections: [
      {
        kind: 'prose',
        heading: 'Docs, blogs, and dashboards straight from a Blood binary',
        body: [
          'Not every website needs a JavaScript bundler. Blood ships `pkg/md` to render Markdown and GitHub Flavored Markdown (GFM) directly into HTML, and `pkg/mermaid` to lay out Mermaid diagrams into crisp inline SVGs on the server.',
          'Combined with `pkg/http` and Blood\'s triple-quoted strings (`"""`), a single native binary serves documentation sites, blogs, and status pages with microsecond assembly and zero client-side hydration.',
        ],
      },
      {
        kind: 'code',
        title: 'Escaping untrusted text in server-rendered HTML templates',
        filename: 'src/render_page.blood',
        verify: false,
        caption:
          'Escape every untrusted string before splicing it into HTML tags or attributes; keep trusted HTML/SVG output from `pkg/md` and `pkg/mermaid` clearly separated.',
        code: `namespace notes_api

pub fn escape_html(raw: str) -> str {
    let s = raw.replace("&", "&amp;")
    let s = s.replace("<", "&lt;")
    let s = s.replace(">", "&gt;")
    s.replace("\\"", "&quot;")
}

pub fn render_doc_page(
    site_title: str,
    title: str,
    html_body: str,
    svg_diagram: str,
) -> str {
    let safe_title = escape_html(title)
    let safe_site = escape_html(site_title)
    """
<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><title>$safe_title - $safe_site</title></head>
<body>
  <main>
    <h1>$safe_title</h1>
    <article>$html_body</article>
    <figure>$svg_diagram</figure>
  </main>
</body>
</html>
"""
}`,
        highlights: [
          {
            line: 3,
            note: 'Replace `&` first so subsequent replacements (`&lt;`, `&gt;`, `&quot;`) are never double-escaped.',
          },
          {
            line: 16,
            note: 'Always escape untrusted titles and metadata before interpolating into HTML elements or attributes.',
          },
          {
            line: 18,
            note: 'Blood triple-quoted strings (`"""`) produce clean multi-line HTML templates with `$var` interpolation.',
          },
        ],
      },
      {
        kind: 'callout',
        tone: 'warning',
        title: 'Security check: untrusted Markdown and signed cookies',
        body: 'When rendering untrusted user Markdown with `pkg/md`, check its options via `blood map --sig \'md.*\'` to disallow raw HTML injection. If your site needs signed session cookies or CSRF tokens, verify them at an audited proxy or edge layer rather than Blood\'s pre-alpha `std.crypto` or `pkg/jwt`.',
      },
      {
        kind: 'compare',
        title: 'Preventing XSS in HTML templates',
        avoidLabel: 'Avoid: raw interpolation of untrusted titles',
        avoid: `// If title is "<script>alert(1)</script>", this executes in the browser!
let html = "<h1>$title</h1>"`,
        preferLabel: 'Prefer: escape_html before interpolation',
        prefer: `let safe_title = escape_html(title)
let html = "<h1>$safe_title</h1>"`,
        note: 'Always escape `&`, `<`, `>`, and `"` for untrusted text inserted into HTML.',
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'web-ssr-q1',
        prompt: 'Which pair of Blood packages renders documentation pages and inline architecture diagrams on the server with zero client JS?',
        options: [
          '`pkg/pdf` and `pkg/svg`',
          '`pkg/md` and `pkg/mermaid`',
          '`pkg/yaml` and `pkg/color`',
          '`pkg/csv` and `pkg/chart`',
        ],
        answerIndex: 1,
        explanation:
          '`pkg/md` converts Markdown/GFM to HTML (or terminal text), and `pkg/mermaid` lays out Mermaid diagrams directly as SVG.',
      },
      {
        kind: 'fix',
        id: 'web-ssr-q2',
        prompt: 'Fix this HTML heading helper so it escapes untrusted characters in `raw_title` before interpolating into `<h1>`.',
        brokenCode: `pub fn heading(raw_title: str) -> str {
    "<h1>$raw_title</h1>"
}`,
        hint: 'Pass `raw_title` through `escape_html(raw_title)` and interpolate the escaped variable.',
        solutionCode: `pub fn heading(raw_title: str) -> str {
    let safe_title = escape_html(raw_title)
    "<h1>$safe_title</h1>"
}`,
        explanation:
          'Escaping untrusted text with `escape_html` before interpolating into HTML prevents reflected and stored XSS.',
        mustInclude: ['escape_html(raw_title)'],
        mustExclude: ['<h1>$raw_title</h1>'],
      },
    ],
    challenge: {
      title: 'Safe HTML status badge',
      goal: 'Write `render_status_badge(label: str, healthy: bool) -> str` that escapes `label` using `escape_html`, chooses class `"ok"` when `healthy` is true or `"down"` otherwise, and returns `<span class="badge ok">...</span>`.',
      starterCode: `namespace notes_api

pub fn escape_html(raw: str) -> str {
    let s = raw.replace("&", "&amp;")
    let s = s.replace("<", "&lt;")
    let s = s.replace(">", "&gt;")
    s.replace("\\"", "&quot;")
}

pub fn render_status_badge(label: str, healthy: bool) -> str {
    // TODO: escape label, pick "ok" or "down", return <span> HTML
    let _ = label
    let _ = healthy
    ""
}`,
      solutionCode: `namespace notes_api

pub fn escape_html(raw: str) -> str {
    let s = raw.replace("&", "&amp;")
    let s = s.replace("<", "&lt;")
    let s = s.replace(">", "&gt;")
    s.replace("\\"", "&quot;")
}

pub fn render_status_badge(label: str, healthy: bool) -> str {
    let safe = escape_html(label)
    let cls = if healthy { "ok" } else { "down" }
    "<span class=\\"badge $cls\\">$safe</span>"
}`,
      cliCommand: 'blood check && blood test -k "render_status_badge"',
      verifyHints: [
        'Call `escape_html(label)` first so `<script>` or quotes cannot break the span.',
        'Use `if healthy { "ok" } else { "down" }` as an expression.',
        'Return `"<span class=\\"badge $cls\\">$safe</span>"` with no trailing semicolon.',
      ],
    },
  },

  // =========================================================================
  // 9. pkg/config Redaction, std.Log, pkg/metrics & pkg/otel
  // =========================================================================
  {
    id: 'web-config-observability',
    track: 'web',
    moduleTitle: 'Databases, Pools & SSR',
    order: 9,
    title: 'pkg/config Redaction, std.Log, pkg/metrics & pkg/otel',
    summary:
      'Load secrets safely with pkg/config, replace ad-hoc dbg() with std.Log + pkg/log, and expose Prometheus metrics (pkg/metrics) and OpenTelemetry spans (pkg/otel).',
    durationMin: 6,
    xp: 90,
    concepts: [
      'pkg/config',
      'std.Log',
      'pkg/log',
      'pkg/otel.http',
      'pkg/metrics',
      'pkg/otel',
      'dbg_in_external',
    ],
    sections: [
      {
        kind: 'prose',
        heading: 'Secret-safe config and swappable telemetry',
        body: [
          'For operations, `pkg/config` merges settings from `.env` files and TOML while keeping secret values redacted out of parse and validation diagnostics. Never print secrets or call `dbg()` in service code—`dbg()` writes directly to stderr and is rejected in external dependencies (`dbg_in_external`).',
          'Instead, log through Blood\'s `std.Log` service and wire `pkg/log` at startup to route output to stderr, files, or in-memory test buffers, or use `pkg/otel.http` (`otel.http.LogSink`) for OTLP/HTTP export. Pair it with `pkg/metrics` for Prometheus counters/histograms and `pkg/otel` for distributed traces.',
        ],
      },
      {
        kind: 'table',
        title: 'Configuration and observability packages',
        headers: ['Package', 'Role', 'Operational benefit'],
        rows: [
          ['pkg/config', 'Merges .env and TOML settings', 'Keeps secret values redacted out of error messages'],
          ['pkg/log, pkg/otel.http', 'Routes std.Log (`std.log.Record`) to stderr, files, memory, or OTLP/HTTP', 'Swap to memory sink in unit tests'],
          ['pkg/metrics', 'Prometheus counters, gauges, and histograms (`Registry.register`)', 'Expose /metrics for scraping and alerting'],
          ['pkg/otel', 'OpenTelemetry distributed tracing spans', 'Correlate HTTP handlers with DB queries'],
        ],
      },
      {
        kind: 'code',
        title: 'Structured telemetry via std.Log and metrics services',
        filename: 'src/telemetry.blood',
        verify: false,
        caption:
          'Emit logs through `std.Log` and counters through explicit `needs` services while keeping `cfg.api_token` out of all output.',
        code: `namespace notes_api

pub struct SiteConfig {
    site_title: str
    /// Secret values loaded by pkg/config stay redacted out of errors.
    api_token: str
}

pub service PageMetrics {
    fn inc_render(route: str)
}

pub fn record_page_view(cfg: SiteConfig, route: str) needs { std.Log, PageMetrics } {
    PageMetrics.inc_render(route)
    std.Log.info("rendered route=$route site=\${cfg.site_title}")
}`,
        highlights: [
          {
            line: 6,
            note: 'Never log `cfg.api_token`; `pkg/config` redacts secret fields in parse/validation errors.',
          },
          {
            line: 13,
            note: 'Expressing `std.Log` and `PageMetrics` in `needs` lets tests capture telemetry in memory.',
          },
        ],
      },
      {
        kind: 'compare',
        title: 'Logging and secret handling',
        avoidLabel: 'Avoid: dbg() in libraries and leaking secrets',
        avoid: `// dbg() writes straight to stderr and fails dbg_in_external!
dbg("token=" + cfg.api_token)`,
        preferLabel: 'Prefer: std.Log with non-secret metadata',
        prefer: `std.Log.info("rendered site=\${cfg.site_title}")`,
        note: 'Logging through `std.Log` lets the host pick stderr, files, OTLP, or an in-memory test buffer.',
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'web-obs-q1',
        prompt: 'Why does `pkg/log` integrate with `std.Log` instead of calling `dbg()` everywhere?',
        options: [
          '`dbg()` is slower than HTTP.',
          '`dbg()` writes directly to stderr and is forbidden in external dependencies (`dbg_in_external`); `std.Log` lets the host swap stderr, file, memory, or OTLP sinks.',
          '`std.Log` automatically encrypts all strings with TLS.',
          '`dbg()` only accepts integers.',
        ],
        answerIndex: 1,
        explanation:
          'Using `std.Log` keeps libraries portable and testable (via `pkg/log` memory sinks or `pkg/otel.http`\'s `LogSink`) while avoiding `dbg_in_external`.',
      },
      {
        kind: 'fix',
        id: 'web-obs-q2',
        prompt: 'Fix this logging helper so it uses `std.Log.info` instead of `dbg` and stops leaking `cfg.api_token`.',
        brokenCode: `pub fn log_render(cfg: SiteConfig, route: str) needs { std.Log } {
    dbg("token=\${cfg.api_token} route=$route")
}`,
        hint: 'Replace `dbg(...)` with `std.Log.info(...)` and log only `route` and `cfg.site_title` (never `cfg.api_token`).',
        solutionCode: `pub fn log_render(cfg: SiteConfig, route: str) needs { std.Log } {
    std.Log.info("route=$route site=\${cfg.site_title}")
}`,
        explanation:
          'Never log secrets or call `dbg` in service code; emit structured non-secret events through `std.Log`.',
        mustInclude: ['std.Log.info('],
        mustExclude: ['dbg(', 'cfg.api_token'],
      },
    ],
    challenge: {
      title: 'Instrument a route with metrics and std.Log',
      goal: 'Write `record_request(route: str, status: u16) needs { std.Log, PageMetrics }` that calls `PageMetrics.inc_render(route)` and logs `"route=$route status=$status"` with `std.Log.info`.',
      starterCode: `namespace notes_api

pub service PageMetrics {
    fn inc_render(route: str)
}

pub fn record_request(route: str, status: u16) needs { std.Log, PageMetrics } {
    // TODO: increment PageMetrics and emit std.Log.info
    let _ = route
    let _ = status
}`,
      solutionCode: `namespace notes_api

pub service PageMetrics {
    fn inc_render(route: str)
}

pub fn record_request(route: str, status: u16) needs { std.Log, PageMetrics } {
    PageMetrics.inc_render(route)
    std.Log.info("route=$route status=$status")
}`,
      cliCommand: 'blood check && blood test -k "record_request"',
      verifyHints: [
        'Use string interpolation `"route=$route status=$status"` directly inside `std.Log.info(...)`.',
        'Both `std.Log` and `PageMetrics` are already declared in `needs`.',
      ],
    },
  },

  // =========================================================================
  // 10. Testing APIs Without a Network (MemFs, Clock.Fixed, NetEnv)
  // =========================================================================
  {
    id: 'web-test-fakes',
    track: 'web',
    moduleTitle: 'Testing & Edge Workers',
    order: 10,
    title: 'Testing APIs Without a Network (MemFs, Clock.Fixed, NetEnv)',
    summary:
      'Test HTTP handlers, clocks, files, sockets, and storage deterministically with provide { std.sys.MemFs, std.sys.Clock.Fixed }, std.sim.NetEnv, and owned in-memory layers.',
    durationMin: 7,
    xp: 100,
    concepts: [
      'std.sys.MemFs',
      'std.sys.Clock.Fixed',
      'std.sim.NetEnv',
      'in-memory layers',
      'provide { ... }',
    ],
    sections: [
      {
        kind: 'prose',
        heading: 'Zero sockets, zero flaky sleeps, zero Docker needed',
        body: [
          'Because every external dependency enters through `needs { ... }`, Blood `test` blocks wire deterministic fakes with a single `provide { ... }` block. Swap real disks and wall clocks with `std.sys.MemFs` and `std.sys.Clock.Fixed`, and simulate TCP/UDP sockets in RAM with `std.sim.NetEnv`.',
          'For databases and caches, write thin layers implementing the exact same `service` interface backed by an owned `Map` or `Vec`. One `provide` block resolves layer dependencies automatically and cleans up stateful layers in LIFO order.',
        ],
      },
      {
        kind: 'table',
        title: 'Deterministic test layers in Blood',
        headers: ['Layer or tool', 'Replaces', 'Benefit'],
        rows: [
          ['std.sys.MemFs', 'Real filesystem (std.sys.Fs)', 'Runs in RAM; zero leftover temp files'],
          ['std.sys.Clock.Fixed', 'Wall clock (std.sys.Clock)', 'Always returns 0 for reproducible timestamps'],
          ['std.sim.NetEnv', 'OS TCP/UDP sockets', 'In-memory deterministic packet delivery'],
          ['In-memory service layer', 'pkg/pg, pkg/redis, pkg/kv', 'Swapped in a single `provide { ... }` block'],
        ],
      },
      {
        kind: 'code',
        title: 'Full API test using MemFs, Fixed clock, and an in-memory layer',
        filename: 'src/api_tests.blood',
        verify: false,
        caption:
          'Layers must own their state (never capture a `mut` borrow). Pure tests with deterministic fakes are cached aggressively by `blood test`.',
        code: `namespace notes_api

pub service ClockSource {
    fn now_ms() -> u64
}

pub layer ClockSource.Fixed: ClockSource {
    fn now_ms() -> u64 { 1_700_000_000_000 }
}

pub service KvStore {
    fn put(key: str, val: str)
    fn get(key: str) -> Option<str>
}

priv fn drop_kv(move m: std.sync.Mutex<Map<str, str>>) {
    let _ = std.sync.Mutex.into_inner(move m)
}

pub layer KvStore.Memory: KvStore {
    let entries: std.sync.Mutex<Map<str, str>> = std.sync.Mutex.new<Map<str, str>>(Map.new())
    defer drop_kv(move entries)
    fn put(key: str, val: str) {
        entries.with { mut m =>
            m.insert(key.clone(), val.clone())
        }
    }
    fn get(key: str) -> Option<str> {
        entries.with { mut m =>
            m.lookup(key)
        }
    }
}

pub fn save_timestamped(key: str, body: str) -> str
    needs { KvStore, ClockSource }
{
    let ts = ClockSource.now_ms()
    let packed = "$ts:$body"
    KvStore.put(key, packed)
    packed
}

test "MemFs and Clock.Fixed run with zero OS access" {
    provide { std.sys.MemFs, std.sys.Clock.Fixed } {
        assert std.sys.Clock.now() == 0
    }
}

test "save_timestamped is deterministic without Postgres or Redis" {
    provide { KvStore.Memory, ClockSource.Fixed } {
        let saved = save_timestamped("k1", "hello")
        assert saved == "1700000000000:hello"
        assert KvStore.get("k1") is .Some(v) && v == "1700000000000:hello"
    }
}`,
        highlights: [
          {
            line: 16,
            note: 'Layers take owned state (capturing a `mut` borrow triggers `layer_captures_borrow`).',
          },
          {
            line: 36,
            note: 'Swap real filesystem and clock with `std.sys.MemFs` and `std.sys.Clock.Fixed`.',
          },
          {
            line: 42,
            note: 'One `provide` block wires every fake service, sorts dependencies, and drops them LIFO.',
          },
        ],
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'web-test-fakes-q1',
        prompt: 'What does `std.sim.NetEnv` let you do inside Blood API tests?',
        options: [
          'Connect directly to a live staging server on the internet.',
          'Run client and server socket code over deterministic in-memory sockets without touching the OS network stack.',
          'Generate TLS certificates automatically.',
          'Bypass `Dep.caps` in `package.blood`.',
        ],
        answerIndex: 1,
        explanation:
          '`std.sim.NetEnv` simulates sockets purely in memory, keeping integration tests fast, isolated, and reproducible.',
      },
      {
        kind: 'fix',
        id: 'web-test-fakes-q2',
        prompt: 'Fix this test so it provides `std.sys.MemFs` and `std.sys.Clock.Fixed` explicitly and includes a real assertion.',
        brokenCode: `test "clock starts at zero" {
    let t = std.sys.Clock.now()
    let _ = t
}`,
        hint: 'Wrap the body in `provide { std.sys.MemFs, std.sys.Clock.Fixed } { ... }` and replace `let _ = t` with `assert std.sys.Clock.now() == 0`.',
        solutionCode: `test "clock starts at zero" {
    provide { std.sys.MemFs, std.sys.Clock.Fixed } {
        assert std.sys.Clock.now() == 0
    }
}`,
        explanation:
          'Tests must explicitly `provide` host services (`service_wiring`), and every test needs a real assertion (`assertless_test`).',
        mustInclude: ['provide { std.sys.MemFs, std.sys.Clock.Fixed }', 'assert std.sys.Clock.now() == 0'],
        mustExclude: ['let _ = t'],
      },
    ],
    challenge: {
      title: 'Deterministic route test with ClockSource.Fixed & KvStore.Memory',
      goal: 'Write a `test` block that provides `KvStore.Memory` and `ClockSource.Fixed`, calls `save_timestamped("note-1", "hi")`, asserts the returned string equals `"1700000000000:hi"`, and asserts `KvStore.get("note-1")` returns `.Some("1700000000000:hi")`.',
      starterCode: `namespace notes_api

pub service ClockSource {
    fn now_ms() -> u64
}

pub layer ClockSource.Fixed: ClockSource {
    fn now_ms() -> u64 { 1_700_000_000_000 }
}

pub service KvStore {
    fn put(key: str, val: str)
    fn get(key: str) -> Option<str>
}

priv fn drop_kv(move m: std.sync.Mutex<Map<str, str>>) {
    let _ = std.sync.Mutex.into_inner(move m)
}

pub layer KvStore.Memory: KvStore {
    let entries: std.sync.Mutex<Map<str, str>> = std.sync.Mutex.new<Map<str, str>>(Map.new())
    defer drop_kv(move entries)
    fn put(key: str, val: str) {
        entries.with { mut m =>
            m.insert(key.clone(), val.clone())
        }
    }
    fn get(key: str) -> Option<str> {
        entries.with { mut m =>
            m.lookup(key)
        }
    }
}

pub fn save_timestamped(key: str, body: str) -> str
    needs { KvStore, ClockSource }
{
    let ts = ClockSource.now_ms()
    let packed = "$ts:$body"
    KvStore.put(key, packed)
    packed
}

test "deterministic timestamped save" {
    // TODO: provide KvStore.Memory and ClockSource.Fixed
    // TODO: call save_timestamped("note-1", "hi") and assert result and stored value
    assert true
}`,
      solutionCode: `namespace notes_api

pub service ClockSource {
    fn now_ms() -> u64
}

pub layer ClockSource.Fixed: ClockSource {
    fn now_ms() -> u64 { 1_700_000_000_000 }
}

pub service KvStore {
    fn put(key: str, val: str)
    fn get(key: str) -> Option<str>
}

priv fn drop_kv(move m: std.sync.Mutex<Map<str, str>>) {
    let _ = std.sync.Mutex.into_inner(move m)
}

pub layer KvStore.Memory: KvStore {
    let entries: std.sync.Mutex<Map<str, str>> = std.sync.Mutex.new<Map<str, str>>(Map.new())
    defer drop_kv(move entries)
    fn put(key: str, val: str) {
        entries.with { mut m =>
            m.insert(key.clone(), val.clone())
        }
    }
    fn get(key: str) -> Option<str> {
        entries.with { mut m =>
            m.lookup(key)
        }
    }
}

pub fn save_timestamped(key: str, body: str) -> str
    needs { KvStore, ClockSource }
{
    let ts = ClockSource.now_ms()
    let packed = "$ts:$body"
    KvStore.put(key, packed)
    packed
}

test "deterministic timestamped save" {
    provide { KvStore.Memory, ClockSource.Fixed } {
        let out = save_timestamped("note-1", "hi")
        assert out == "1700000000000:hi"
        assert KvStore.get("note-1") is .Some(v) && v == "1700000000000:hi"
    }
}`,
      cliCommand: 'blood test -k "deterministic timestamped save"',
      verifyHints: [
        'Wire both `KvStore.Memory` and `ClockSource.Fixed` inside one `provide { ... }` block.',
        'Assert both the return value of `save_timestamped` and the value stored in `KvStore.get`.',
        'Use `is .Some(v) && v == "..."` instead of a two-arm `match`.',
      ],
    },
  },

  // =========================================================================
  // 11. pkg/verify, --fuzz, --replay & CI Lints
  // =========================================================================
  {
    id: 'web-test-fuzz-ci',
    track: 'web',
    moduleTitle: 'Testing & Edge Workers',
    order: 11,
    title: 'pkg/verify, --fuzz, --replay & CI Lints',
    summary:
      'Hammer HTTP parsers and routers with pkg/verify property tests and blood test --fuzz, shrink failures into --replay tokens, and guard CI with assertless_test and exit-code checks.',
    durationMin: 6,
    xp: 90,
    concepts: [
      'pkg/verify',
      'blood test --fuzz',
      'blood test --replay',
      'layer_captures_borrow',
      'assertless_test',
      'zero-match exit 2',
    ],
    sections: [
      {
        kind: 'prose',
        heading: 'Property testing, route fuzzing, and deterministic replay',
        body: [
          'Hand-written unit tests rarely uncover edge-case parser crashes or subtle route bugs. Add `pkg/verify` to `test_deps` to write property tests and model checks that exercise your JSON decoders, HTML escapers, and routers across thousands of generated inputs.',
          'Run `blood test --fuzz 10s` to hammer routes with random malformed payloads. Whenever a failure surfaces, Blood shrinks the counterexample automatically and prints a compact replay token you can re-run instantly with `--replay TOKEN --trace`.',
        ],
      },
      {
        kind: 'code',
        title: 'Fuzzing routes and replaying counterexamples',
        filename: 'fuzz_cmd.sh',
        verify: false,
        caption:
          'Seeded trials keep CI reproducible while `--fuzz` explores new inputs locally or in nightly jobs.',
        code: `# Run deterministic property trials with a fixed seed
blood test --seed 42 --trials 500

# Fuzz API parsing and routing for 10 seconds
blood test -k "route" --fuzz 10s

# Reproduce a single failing counterexample immediately
blood test --replay <TOKEN> --trace`,
      },
      {
        kind: 'callout',
        tone: 'tip',
        title: 'Three CI gotchas: assertless_test, layer_captures_borrow, and exit 2',
        body: 'Blood\'s `assertless_test` lint flags tests that contain no `assert`, `fail`, `?`, or `assert*`/`expect*`/`check*`/`verify*` call. Layers cannot capture `mut` borrows (`layer_captures_borrow`)—give layers owned state. Finally, `blood test -k "typo"` exits with status `2` when zero tests match, catching accidentally skipped suites in CI.',
      },
      {
        kind: 'steps',
        title: 'Recommended CI finish gate for Blood web services',
        items: [
          {
            label: 'Fast inner loop',
            detail: 'Run targeted unit and fake-layer tests while iterating.',
            code: 'blood test',
          },
          {
            label: 'Seeded property trials',
            detail: 'Verify parsers and routers over hundreds of deterministic inputs.',
            code: 'blood test --seed 42 --trials 500',
          },
          {
            label: 'Full typecheck and lint gate',
            detail: 'Check untested code like `main()` and catch lints before shipping.',
            code: 'blood check && blood lint',
          },
        ],
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'web-test-fuzz-q1',
        prompt: 'What happens if a test calls `provide { Recorder.from_ref(mut log) } { ... }` capturing a mutable borrow of a local `Vec`?',
        options: [
          'It compiles and borrows the `Vec` safely.',
          'It is rejected with `layer_captures_borrow`; layers must own their state via `move` or `.clone()`.',
          'It implicitly clones the `Vec` on every operation.',
          'It turns the `Vec` into a global singleton.',
        ],
        answerIndex: 1,
        explanation:
          'Layers cannot capture borrowed `mut` references (`layer_captures_borrow`). Give layers owned state or pass mutable buffers through service parameters.',
      },
      {
        kind: 'choice',
        id: 'web-test-fuzz-q2',
        prompt: 'What exit code does `blood test -k "nonexistent_filter"` return when zero tests match?',
        options: [
          'Exit `0` (empty suite passes).',
          'Exit `2` so CI catches accidentally skipped test filters.',
          'Exit `137` (out of memory).',
          'It falls back to running every test in the workspace.',
        ],
        answerIndex: 1,
        explanation:
          '`blood test` exits with status `2` on zero matches so typos in CI `-k` filters fail loudly instead of passing silently.',
      },
    ],
    challenge: {
      title: 'Assert-backed SSE framing invariant test',
      goal: 'Write a `test "sse frame always ends with blank line"` block that calls `format_sse("ping", "ok")` and asserts both `.starts_with("event: ping")` and `.ends_with("\\n\\n")` so `assertless_test` passes cleanly.',
      starterCode: `namespace notes_api

pub fn format_sse(event: str, data: str) -> str {
    "event: $event\\ndata: $data\\n\\n"
}

test "sse frame always ends with blank line" {
    // TODO: call format_sse("ping", "ok") and assert prefix and suffix invariants
    assert true
}`,
      solutionCode: `namespace notes_api

pub fn format_sse(event: str, data: str) -> str {
    "event: $event\\ndata: $data\\n\\n"
}

test "sse frame always ends with blank line" {
    let frame = format_sse("ping", "ok")
    assert frame.starts_with("event: ping")
    assert frame.ends_with("\\n\\n")
}`,
      cliCommand: 'blood test -k "sse frame" && blood lint',
      verifyHints: [
        'Every `test` block needs at least one `assert` (or `fail`/`?`) to satisfy `assertless_test`.',
        'Use `str.starts_with` and `str.ends_with` from Blood `std`.',
      ],
    },
  },

  // =========================================================================
  // 12. Blood WASM on Cloudflare Workers: @export & ffi.symbols
  // =========================================================================
  {
    id: 'web-cf-wasm-export',
    track: 'web',
    moduleTitle: 'Testing & Edge Workers',
    order: 12,
    title: 'Blood WASM on Cloudflare Workers: @export & ffi.symbols',
    summary:
      'Compile a pure Blood request handler to wasm32-unknown-unknown --emit cdylib, whitelist exports via package.blood ffi.symbols, and compare [u8] paths safely with .eq().',
    durationMin: 7,
    xp: 110,
    concepts: [
      'wasm32-unknown-unknown',
      '--emit cdylib',
      '@export',
      'ffi.symbols',
      '[u8].eq',
      'zero-GC edge Wasm',
    ],
    sections: [
      {
        kind: 'prose',
        heading: 'The honest architecture for Blood on Cloudflare Workers',
        body: [
          'Cloudflare Workers run inside V8 isolates, not Linux containers with raw TCP sockets. Do not run `pkg/http`\'s socket listener inside a Worker, and do not target `wasm32-wasip1` (in Blood 0.0.30, `wasm32-wasip1` only supports `std.sys.Stdio`).',
          'Instead, pair a thin JavaScript ES Module Worker with a pure Blood `.wasm` library compiled with `--target wasm32-unknown-unknown --emit cdylib`. Cloudflare handles public TLS, HTTP/3, KV, and D1; Blood handles zero-GC validation, JSON decoding, rendering, or SQLite reads via `bsqlite.cabi`.',
        ],
      },
      {
        kind: 'code',
        title: 'Allowlisting Wasm exports in package.blood with ffi.symbols',
        filename: 'package.blood',
        verify: false,
        caption:
          'Every `@export("...")` symbol exposed to the Worker host must be listed in `ffi.symbols` inside `package.blood`.',
        code: `Package {
    name: "edge_api"
    ffi: Ffi {
        symbols: ["handle_route", "edge_status_code"]
        common: Link {
            ld_flags: ["--export-memory"]
        }
    }
}`,
        highlights: [
          {
            line: 4,
            note: 'List every exported symbol name in `ffi.symbols` so the compiler and linker keep it alive.',
          },
          {
            line: 6,
            note: '`--export-memory` ensures the JS Worker can read and write Blood\'s linear memory buffer.',
          },
        ],
      },
      {
        kind: 'code',
        title: 'Pure Blood request handler compiled as a Wasm cdylib',
        filename: 'src/edge_handler.blood',
        verify: false,
        caption:
          'In Wasm C-ABI, `[u8]` and `mut [u8]` lower to `(ptr, len)` pairs. Compare `[u8]` slices with `.eq(b"...")` and return the byte count written (0 means the output buffer was too small).',
        code: `namespace edge_api

priv fn copy_bytes(src: [u8], mut out_buf: [u8]) -> u32 {
    let n = src.len()
    if n > out_buf.len() {
        return 0
    }
    for i in 0..n {
        out_buf[i] = src[i]
    }
    n.to_u32()
}

/// Exported to Cloudflare Worker JS glue.
/// Reads UTF-8 path bytes, writes JSON response bytes into out_buf,
/// and returns bytes written (0 means output buffer was too small).
@export("handle_route")
pub fn handle_route(path: [u8], mut out_buf: [u8]) -> u32 {
    if path.eq(b"/api/health") {
        copy_bytes(b"{\\"ok\\":true,\\"runtime\\":\\"blood-wasm\\"}", mut out_buf)
    } else if path.eq(b"/api/version") {
        copy_bytes(b"{\\"blood\\":\\"0.0.30\\",\\"gc\\":false}", mut out_buf)
    } else {
        copy_bytes(b"{\\"error\\":\\"not_found\\"}", mut out_buf)
    }
}`,
        highlights: [
          {
            line: 5,
            note: 'Guard `n > out_buf.len()` explicitly so oversized replies never trap on `bounds_check`.',
          },
          {
            line: 11,
            note: 'Convert with `.to_u32()` (never `as u32`).',
          },
          {
            line: 17,
            note: '`@export("handle_route")` matches `"handle_route"` in `package.blood` `ffi.symbols`.',
          },
          {
            line: 19,
            note: 'Compare `[u8]` slices with `.eq(b"/api/health")` rather than `==`.',
          },
        ],
      },
      {
        kind: 'table',
        title: 'Why zero-GC Blood WASM fits edge isolates',
        headers: ['Property', 'Benefit on Cloudflare Workers', 'Engineering note'],
        rows: [
          ['No garbage collector', 'Zero stop-the-world GC pauses on tail latency', 'Deterministic memory via linear scratch buffers'],
          ['Tiny compiled .wasm', 'Faster cold starts and small bundle upload', 'Only pure logic ships inside the Wasm module'],
          ['Edge TLS termination', 'Production HTTPS handled by Cloudflare', 'Avoids unaudited pre-alpha pkg/tls and std.crypto'],
          ['JS host seam', 'Native access to D1, KV, R2, Queues, and fetch()', 'Async IO stays in JS; CPU/validation runs in Blood'],
        ],
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'web-cf-exp-q1',
        prompt: 'Which target and emit flags produce the `.wasm` module imported by a Cloudflare Worker?',
        options: [
          '`--target wasm32-wasip1 --emit exe`',
          '`--target wasm32-unknown-unknown --emit cdylib`',
          '`--target wasm32-unknown-unknown --emit staticlib`',
          '`--target native --emit dylib`',
        ],
        answerIndex: 1,
        explanation:
          'Use `wasm32-unknown-unknown` (`wasm32-wasip1` links only zero-syscall code) with `--emit cdylib` so linear memory and `@export` symbols are exported.',
      },
      {
        kind: 'fix',
        id: 'web-cf-exp-q2',
        prompt: 'Fix this exported Blood Wasm helper so it compares `[u8]` slices with `.eq(...)` and converts `u64` to `u32` without `as`.',
        brokenCode: `@export("ping_len")
pub fn ping_len(path: [u8]) -> u32 {
    if path == b"/ping" {
        path.len() as u32
    } else {
        0
    }
}`,
        hint: 'Replace `path == b"/ping"` with `path.eq(b"/ping")` and `path.len() as u32` with `path.len().to_u32()`.',
        solutionCode: `@export("ping_len")
pub fn ping_len(path: [u8]) -> u32 {
    if path.eq(b"/ping") {
        path.len().to_u32()
    } else {
        0
    }
}`,
        explanation:
          'In Blood 0.0.30, `[u8]` slices compare with `.eq(...)` and numeric conversions use `.to_u32()` instead of `as`.',
        mustInclude: ['path.eq(b"/ping")', '.to_u32()'],
        mustExclude: ['path == b"/ping"', ' as u32'],
      },
    ],
    challenge: {
      title: 'Export a pure edge health check',
      goal: 'Write an exported Blood function `edge_status_code(path: [u8]) -> u32` that returns `200` for `b"/health"` and `b"/ready"`, `204` for `b"/favicon.ico"`, and `404` for every other path, using `.eq(...)` with zero heap allocations.',
      starterCode: `namespace edge_api

// TODO: export "edge_status_code" taking path: [u8] and returning u32
pub fn edge_status_code(path: [u8]) -> u32 {
    404
}`,
      solutionCode: `namespace edge_api

/// Returns an HTTP status code for fast edge route checks with zero allocation.
@export("edge_status_code")
pub fn edge_status_code(path: [u8]) -> u32 {
    if path.eq(b"/health") || path.eq(b"/ready") {
        200
    } else if path.eq(b"/favicon.ico") {
        204
    } else {
        404
    }
}`,
      cliCommand: 'blood build edge_api --target wasm32-unknown-unknown --emit cdylib -o edge_api.wasm',
      verifyHints: [
        'Add `@export("edge_status_code")` above the function and list `"edge_status_code"` in `package.blood` `ffi.symbols`.',
        'Keep the function free of `fails` and non-`extern` `needs` so it satisfies `@export` ABI rules.',
        'Compare `[u8]` byte slices using `path.eq(b"/health")`, `path.eq(b"/ready")`, and `path.eq(b"/favicon.ico")`.',
      ],
    },
  },

  // =========================================================================
  // 13. Worker JS Glue, Linear Memory & KV/D1 Bindings
  // =========================================================================
  {
    id: 'web-cloudflare-workers',
    track: 'web',
    moduleTitle: 'Testing & Edge Workers',
    order: 13,
    title: 'Worker JS Glue, Linear Memory & KV/D1 Bindings',
    summary:
      'Wire an ES Module Worker (index.js + wrangler.jsonc) to your Blood .wasm using __wasm_call_ctors, blood_alloc/blood_free, fresh Uint8Array views, and KV/D1 bindings—then test it live in the API & Edge simulator.',
    durationMin: 8,
    xp: 140,
    concepts: [
      'blood_alloc',
      'blood_free',
      '__wasm_call_ctors',
      'memory.grow view rebuild',
      'wrangler.jsonc',
      'ES Module Worker',
      'D1 & KV host seam',
    ],
    sections: [
      {
        kind: 'prose',
        heading: 'Crossing the JS-to-Wasm linear memory boundary safely',
        body: [
          'Your Worker JS glue owns three invariants when calling Blood Wasm: run `__wasm_call_ctors()` once per isolate if exported, allocate scratch buffers with `blood_alloc(n, 16) >>> 0` (always freeing with `blood_free` in `finally`), and rebuild `Uint8Array` views after every Wasm call in case `memory.grow` detached the old `ArrayBuffer`.',
          'Keep async IO—Workers KV reads, D1 queries, and outbound `fetch()`—in the thin JS Worker, and pass flat byte slices across to Blood for fast, zero-GC route handling and validation.',
        ],
      },
      {
        kind: 'lab',
        labId: 'api-sim',
        title: 'Interactive Blood API & Cloudflare Worker edge simulator',
        caption:
          'Send live simulated requests through the JS Worker host boundary into a Blood WASM handler, inspect linear memory allocation offsets, and test D1/KV round-trips.',
      },
      {
        kind: 'code',
        title: 'Wrangler configuration with CompiledWasm, KV, and D1',
        filename: 'wrangler.jsonc',
        verify: false,
        caption:
          'Compile with `blood build edge_api --target wasm32-unknown-unknown --emit cdylib -o src/edge_api.wasm`, then import the static `.wasm` module in Wrangler.',
        code: `{
  "name": "blood-edge-api",
  "main": "src/index.js",
  "compatibility_date": "2026-01-01",
  "rules": [
    { "type": "CompiledWasm", "globs": ["**/*.wasm"], "fallthrough": true }
  ],
  "kv_namespaces": [
    { "binding": "NOTES_KV", "id": "00000000000000000000000000000000" }
  ],
  "d1_databases": [
    {
      "binding": "NOTES_DB",
      "database_name": "notes",
      "database_id": "00000000-0000-0000-0000-000000000000"
    }
  ]
}`,
      },
      {
        kind: 'code',
        title: 'ES Module Worker bridging HTTP, KV, and D1 to Blood WASM',
        filename: 'src/index.js',
        verify: false,
        caption:
          'Coerce every Wasm `u32` return with `>>> 0`, pair `blood_alloc` with `blood_free` in `finally`, and slice a fresh `Uint8Array` after returning from Wasm.',
        code: `import wasmModule from "./edge_api.wasm"

const enc = new TextEncoder()
const dec = new TextDecoder()

let instance = null

function getExports() {
  if (!instance) {
    instance = new WebAssembly.Instance(wasmModule, {})
    if (typeof instance.exports.__wasm_call_ctors === "function") {
      instance.exports.__wasm_call_ctors()
    }
  }
  return instance.exports
}

function callBloodRoute(pathStr) {
  const e = getExports()
  const pathBytes = enc.encode(pathStr)
  const outCap = 1024

  const inPtr = e.blood_alloc(pathBytes.length, 16) >>> 0
  if (inPtr === 0) throw new Error("blood_alloc failed for path")

  const outPtr = e.blood_alloc(outCap, 16) >>> 0
  if (outPtr === 0) {
    e.blood_free(inPtr, pathBytes.length)
    throw new Error("blood_alloc failed for output")
  }

  try {
    new Uint8Array(e.memory.buffer, inPtr, pathBytes.length).set(pathBytes)
    const written = e.handle_route(inPtr, pathBytes.length, outPtr, outCap) >>> 0
    // Rebuild view AFTER the call in case memory.grow ran inside Blood.
    const outView = new Uint8Array(e.memory.buffer, outPtr, written)
    return dec.decode(outView.slice())
  } finally {
    e.blood_free(outPtr, outCap)
    e.blood_free(inPtr, pathBytes.length)
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url)

    // JS host handles KV / D1 IO while Blood stays pure and fast.
    if (url.pathname === "/api/note" && request.method === "GET") {
      const id = url.searchParams.get("id") || "default"
      const cached = await env.NOTES_KV.get(id)
      if (cached !== null) {
        return new Response(cached, { headers: { "content-type": "application/json" } })
      }
      const row = await env.NOTES_DB.prepare("SELECT title FROM notes WHERE id = ?")
        .bind(id)
        .first()
      const payload = JSON.stringify({ id, row })
      await env.NOTES_KV.put(id, payload, { expirationTtl: 60 })
      return new Response(payload, { headers: { "content-type": "application/json" } })
    }

    const json = callBloodRoute(url.pathname)
    const status = json.includes("not_found") ? 404 : 200
    return new Response(json, {
      status,
      headers: { "content-type": "application/json" },
    })
  },
}`,
        highlights: [
          {
            line: 10,
            note: 'Instantiating `wasmModule` once per isolate keeps warm requests instant.',
          },
          {
            line: 12,
            note: 'Call `__wasm_call_ctors()` once if exported before invoking any Blood function.',
          },
          {
            line: 23,
            note: 'Coerce `blood_alloc(n, 16) >>> 0` (0 means failure) and pair with `blood_free` in `finally`.',
          },
          {
            line: 36,
            note: 'Build a fresh `Uint8Array(e.memory.buffer, ...)` after returning from Wasm in case `memory.grow` ran.',
          },
        ],
      },
      {
        kind: 'compare',
        title: 'Memory safety across the Worker JS <-> Wasm boundary',
        avoidLabel: 'Avoid: stale memory view and leaked scratch buffer',
        avoid: `const view = new Uint8Array(e.memory.buffer)
const ptr = e.blood_alloc(len, 16)
const written = e.handle_route(ptr, len, outPtr, cap)
// BUG: view may be detached if memory.grow ran,
// and ptr is never freed with blood_free!
return dec.decode(view.subarray(outPtr, outPtr + written))`,
        preferLabel: 'Prefer: unsigned coercion, finally free, fresh view',
        prefer: `const ptr = e.blood_alloc(len, 16) >>> 0
if (ptr === 0) throw new Error("oom")
try {
  new Uint8Array(e.memory.buffer, ptr, len).set(bytes)
  const n = e.handle_route(ptr, len, outPtr, cap) >>> 0
  return dec.decode(new Uint8Array(e.memory.buffer, outPtr, n).slice())
} finally {
  e.blood_free(ptr, len)
}`,
        note: 'JavaScript treats Wasm `u32` returns as signed 32-bit integers (`>>> 0` fixes sign), and `memory.grow` detaches earlier `ArrayBuffer` views.',
      },
      {
        kind: 'callout',
        tone: 'warning',
        title: 'Wasm trap retirement (Blood 0.0.27+)',
        body: 'If an exported Blood function traps, Blood retires that Wasm instance and rejects any re-entry into `@export`s or `blood_alloc`/`blood_free`. Do not reuse a trapped instance or call `blood_free` on it—catch escaping Wasm `RuntimeError`s, drop the cached `instance`, and instantiate a fresh one on the next request.',
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'web-cf-q1',
        prompt: 'Why must the Worker JavaScript glue create a new `Uint8Array(e.memory.buffer, outPtr, written)` AFTER calling into Blood?',
        options: [
          'Because `TextDecoder` permanently deletes the input buffer.',
          'Because Blood calling `memory.grow` detaches any earlier `Uint8Array` views over `e.memory.buffer`.',
          'Because Cloudflare Workers reset memory to zero after every call.',
          'Because `blood_alloc` returns a JavaScript `BigInt`.',
        ],
        answerIndex: 1,
        explanation:
          'Any allocation inside Wasm can trigger `memory.grow`, detaching prior typed array views. Always rebuild views from `e.memory.buffer` after returning from Wasm.',
      },
      {
        kind: 'fix',
        id: 'web-cf-q2',
        prompt: 'Fix this Worker JS bridge snippet so it handles unsigned `u32` returns properly, checks allocation failure, frees memory in `finally`, and rebuilds the view after the call.',
        brokenCode: `const view = new Uint8Array(e.memory.buffer)
const ptr = e.blood_alloc(n, 16)
const written = e.handle_route(ptr, n, outPtr, cap)
return dec.decode(view.subarray(outPtr, outPtr + written))`,
        hint: 'Use `>>> 0` on `blood_alloc`, check `if (ptr === 0)`, wrap in `try { ... } finally { e.blood_free(ptr, n) }`, and read `new Uint8Array(e.memory.buffer, outPtr, written)` after the call.',
        solutionCode: `const ptr = e.blood_alloc(n, 16) >>> 0
if (ptr === 0) throw new Error("blood_alloc failed")
try {
  new Uint8Array(e.memory.buffer, ptr, n).set(bytes)
  const written = e.handle_route(ptr, n, outPtr, cap) >>> 0
  return dec.decode(new Uint8Array(e.memory.buffer, outPtr, written).slice())
} finally {
  e.blood_free(ptr, n)
}`,
        explanation:
          'Coercing `u32` values with `>>> 0`, checking for `0`, freeing in `finally`, and rebuilding views from `e.memory.buffer` eliminates the top four JS-to-Wasm bugs.',
        mustInclude: ['>>> 0', 'blood_free(ptr, n)', 'finally', 'new Uint8Array(e.memory.buffer'],
        mustExclude: [],
      },
    ],
    challenge: {
      title: 'Safe JS-to-Blood status bridge',
      goal: 'Write a JavaScript function `callEdgeStatus(e, pathStr)` that encodes `pathStr`, allocates `inPtr = e.blood_alloc(bytes.length, 16) >>> 0`, checks `inPtr === 0`, writes the bytes into `e.memory.buffer`, calls `e.edge_status_code(inPtr, bytes.length) >>> 0`, and frees `inPtr` in `finally`.',
      starterCode: `function callEdgeStatus(e, pathStr) {
  const bytes = new TextEncoder().encode(pathStr)
  // TODO: allocate inPtr with >>> 0, check 0, copy bytes, call edge_status_code, free in finally
  return 500
}`,
      solutionCode: `function callEdgeStatus(e, pathStr) {
  const bytes = new TextEncoder().encode(pathStr)
  const inPtr = e.blood_alloc(bytes.length, 16) >>> 0
  if (inPtr === 0) throw new Error("blood_alloc failed")
  try {
    new Uint8Array(e.memory.buffer, inPtr, bytes.length).set(bytes)
    return e.edge_status_code(inPtr, bytes.length) >>> 0
  } finally {
    e.blood_free(inPtr, bytes.length)
  }
}`,
      cliCommand: 'npx wrangler dev',
      verifyHints: [
        'Always coerce both `blood_alloc` and `edge_status_code` returns with `>>> 0`.',
        'Pair `blood_alloc(bytes.length, 16)` with `blood_free(inPtr, bytes.length)` inside `finally`.',
      ],
    },
  },

  // =========================================================================
  // 14. Artery Routes, Extractors & Compile-Checked Templates
  // =========================================================================
  {
    id: 'web-artery-routes',
    track: 'web',
    moduleTitle: 'Artery & Blood Supply',
    order: 14,
    title: 'Artery Routes, Extractors & Compile-Checked Templates',
    summary:
      'Replace manual Worker glue with matthewp/artery: scaffold via artery-workers, define @derive(artery.Routes) services with typed extractors and artery.Fail, and render XSS-safe @derive(artery.Template) HTML.',
    durationMin: 7,
    xp: 110,
    concepts: [
      'matthewp/artery',
      'artery-workers',
      'artery.Routes',
      'artery.from',
      'artery.Fail',
      'artery.Template',
      'artery.SafeHtml',
    ],
    sections: [
      {
        kind: 'prose',
        heading: 'From raw Wasm glue to a typed Workers framework',
        body: [
          'Instead of wiring `blood_alloc` and HTTP routing by hand in JavaScript, `matthewp/artery` turns a Blood `service` into a typed Cloudflare Worker router and compile-checked HTML renderer.',
          'Each route is an operation on an `@derive(artery.Routes)` service. Path params, query strings, forms, headers, cookies, and JSON bodies are extracted and type-checked before your handler runs.',
        ],
      },
      {
        kind: 'steps',
        title: 'Scaffold a new Artery Workers project',
        items: [
          {
            label: 'Generate the project',
            detail: 'Use `artery-workers` to scaffold `app/`, the `.artery/` host packages, and the JS Worker shim.',
            code: 'npx artery-workers new hello && cd hello',
          },
          {
            label: 'Inspect workspace.blood & app/package.blood',
            detail: 'The workspace links `["app", ".artery/artery", ".artery/artery_host", ".artery/worker"]`, and `app/package.blood` depends on `Dep { name: "artery" }`.',
            code: 'artery test',
          },
        ],
      },
      {
        kind: 'callout',
        tone: 'warning',
        title: 'Package-only install vs. full Workers scaffold',
        body: 'Running `blood pkg add github:matthewp/artery@a1b3151e07d02bb1b09db2aab51a942a5a540d53 --path artery` (or `blood pkg add matthewp/artery` via Blood Supply) installs only the core `artery` Blood package—NOT the `artery-workers` CLI or JS Worker shim (`js/shim.mjs`). Use `npx artery-workers new <name>` for a Worker app.',
      },
      {
        kind: 'code',
        title: 'Typed routes, parameter extractors, wildcards, and artery.Fail',
        filename: 'app/src/routes.blood',
        verify: false,
        caption:
          'Inside `namespace hello`, name the service `pub service App` cleanly (avoid repeating the namespace prefix). Confirm exact signatures with `blood map --sig \'artery.*\'`.',
        code: `namespace hello

pub struct Gone {
    reason: str
}

impl artery.Fail for Gone {
    fn status(self) -> u16 {
        410
    }
    fn message(self) -> str {
        self.reason.clone()
    }
}

@derive(std.Json)
pub struct NoteBody {
    title: str
    body: str
}

@derive(artery.Routes)
pub service App {
    @artery.get("/hello/{name}")
    fn hello(name: str) -> HelloPage

    @artery.get("/visits")
    fn visits() -> str fails { artery.BindingError }

    @artery.get("/search")
    fn search(@artery.from(query) q: str, @artery.from(query) page: Option<u64>) -> str

    @artery.post("/notes")
    fn create_note(
        @artery.from(header) x_tenant: str,
        @artery.from(cookie) session: Option<str>,
        @artery.from(json) input: NoteBody,
    ) -> str fails { artery.BindingError }

    @artery.post("/submit")
    fn submit_form(@artery.from(form) title: str) -> str

    @artery.get("/files/{*path}")
    fn read_file(path: str) -> str fails { Gone }
}`,
        highlights: [
          {
            line: 12,
            note: 'Clone `self.reason.clone()` because bare `self` borrows—returning `self.reason` directly triggers `moved_read_param`.',
          },
          {
            line: 23,
            note: '`@derive(artery.Routes)` binds each operation on `service App` to an HTTP method and URL pattern.',
          },
          {
            line: 31,
            note: '`@artery.from(...)` extracts typed inputs from `query`, `form`, `header`, `cookie`, or `json`.',
          },
          {
            line: 43,
            note: '`{*path}` captures multi-segment wildcard paths.',
          },
        ],
      },
      {
        kind: 'code',
        title: 'Compile-checked XSS-safe HTML templates and Html builder',
        filename: 'app/src/views.blood',
        verify: false,
        caption:
          'Interpolated `{field}` values inside `@artery.html(...)` are escaped automatically into `artery.SafeHtml`. Use `artery.Html.new()` for procedural fragments.',
        code: `namespace hello

@derive(artery.Template)
@artery.html("""
  <main><h1>Hello, {name}!</h1></main>
""")
pub struct HelloPage {
    name: str
}

/// Build dynamic safe HTML programmatically when a static template does not fit.
pub fn badge_html(label: str, count: u64) -> artery.SafeHtml {
    let out = artery.Html.new()
    out.raw("<span class=\\"badge\\">")
    out.text(label)
    out.raw(" (")
    out.text(std.text.show(count))
    out.raw(")</span>")
    out.finish()
}`,
        highlights: [
          {
            line: 3,
            note: '`@derive(artery.Template)` validates template syntax and field bindings at compile time.',
          },
          {
            line: 15,
            note: '`artery.Html.new()` keeps escaped `.text(...)` distinct from trusted `.raw(...)`.',
          },
        ],
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'web-artery-routes-q1',
        prompt: 'What is the difference between running `npx artery-workers new hello` and running `blood pkg add github:matthewp/artery@... --path artery`?',
        options: [
          'They produce identical folders including `shim.mjs` and `wrangler.jsonc`.',
          '`blood pkg add` installs only the core `artery` Blood package, without the `artery-workers` CLI or JavaScript Worker shim.',
          '`npx artery-workers new` disables D1 and R2 bindings.',
          '`blood pkg add` automatically deploys the project to production.',
        ],
        answerIndex: 1,
        explanation:
          'Only `npx artery-workers new` scaffolds the workspace (`["app", ".artery/artery", ".artery/artery_host", ".artery/worker"]`), CLI, and JS Worker shim.',
      },
      {
        kind: 'fix',
        id: 'web-artery-routes-q2',
        prompt: 'Fix this Artery error and route service so `message` clones `self.reason`, `service App` does not repeat the namespace, and `q` is extracted with `@artery.from(query)`.',
        brokenCode: `namespace notes

pub struct Gone {
    reason: str
}

impl artery.Fail for Gone {
    fn status(self) -> u16 { 410 }
    fn message(self) -> str { self.reason }
}

@derive(artery.Routes)
pub service notes.App {
    @artery.get("/search")
    fn search(q: str) -> str fails { Gone }
}`,
        hint: 'Change `self.reason` to `self.reason.clone()`, rename `pub service notes.App` to `pub service App`, and add `@artery.from(query)` before `q: str`.',
        solutionCode: `namespace notes

pub struct Gone {
    reason: str
}

impl artery.Fail for Gone {
    fn status(self) -> u16 { 410 }
    fn message(self) -> str { self.reason.clone() }
}

@derive(artery.Routes)
pub service App {
    @artery.get("/search")
    fn search(@artery.from(query) q: str) -> str fails { Gone }
}`,
        explanation:
          'Bare `self` is borrowed (so return `self.reason.clone()` to avoid `moved_read_param`), services inside `namespace notes` are declared as `service App`, and query inputs use `@artery.from(query)`.',
        mustInclude: ['self.reason.clone()', 'pub service App', '@artery.from(query)'],
        mustExclude: ['pub service notes.App'],
      },
    ],
    challenge: {
      title: 'Typed Artery route with compile-checked template',
      goal: 'Inside `namespace hello`, define an `@derive(artery.Template)` struct `GreetingPage` with `@artery.html("<main><h1>Hello, {name}!</h1></main>")` and an `@derive(artery.Routes)` `pub service App` with `@artery.get("/hello/{name}")` returning `GreetingPage`.',
      starterCode: `namespace hello

// TODO: add @derive(artery.Template) and @artery.html(...)
pub struct GreetingPage {
    name: str
}

// TODO: add @derive(artery.Routes) and @artery.get("/hello/{name}")
pub service App {
    fn hello(name: str) -> GreetingPage
}`,
      solutionCode: `namespace hello

@derive(artery.Template)
@artery.html("""
  <main><h1>Hello, {name}!</h1></main>
""")
pub struct GreetingPage {
    name: str
}

@derive(artery.Routes)
pub service App {
    @artery.get("/hello/{name}")
    fn hello(name: str) -> GreetingPage
}`,
      cliCommand: 'artery test',
      verifyHints: [
        'Keep `@derive(artery.Template)` and `@artery.html(...)` directly above `pub struct GreetingPage`.',
        'Use clean `pub service App` inside `namespace hello` (no repeated `hello.` prefix).',
        'Annotate `hello` with `@artery.get("/hello/{name}")`.',
      ],
    },
  },

  // =========================================================================
  // 15. Artery D1/R2/KV, artery.Testing & Durable Object WebSockets
  // =========================================================================
  {
    id: 'web-artery-bindings',
    track: 'web',
    moduleTitle: 'Artery & Blood Supply',
    order: 15,
    title: 'Artery D1/R2/KV, artery.Testing & Durable Object WebSockets',
    summary:
      'Declare Cloudflare D1, R2, and KV bindings as Blood services, run native in-memory tests with artery.Testing and D1Control, and build real-time rooms with Durable Object WebSockets.',
    durationMin: 8,
    xp: 120,
    concepts: [
      'artery.D1 / R2 / Kv',
      'artery.FromRow',
      'artery.Testing',
      'artery.D1Control',
      'artery.DurableObject',
      'artery.Sockets',
    ],
    sections: [
      {
        kind: 'prose',
        heading: 'Cloudflare bindings as testable Blood services',
        body: [
          'Artery models D1, R2, and Workers KV as typed Blood services using `@derive(artery.D1)`, `@derive(artery.R2)`, and `@derive(artery.Kv)` paired with `@artery.binding("...")`. Query rows decode directly into structs via `@derive(artery.FromRow)`.',
          'Because bindings are Blood services, `artery test` runs your entire application natively in memory using `provide { artery.Testing, store.Db.Memory, store.Files.Memory }`—no Wrangler or Miniflare required.',
        ],
      },
      {
        kind: 'code',
        title: 'D1, R2, and Kv bindings with native in-memory testing',
        filename: 'app/src/storage.blood',
        verify: false,
        caption:
          'Seed canned D1 query responses with `artery.D1Control.answer(...)` and exercise R2/KV directly against their generated `.Memory` layers.',
        code: `namespace store

@derive(artery.FromRow)
pub struct NoteRow {
    id: u64
    title: str
}

@derive(artery.D1)
@artery.binding("DB")
pub service Db {
    fn query(sql: str) -> Vec<NoteRow> fails { artery.BindingError }
}

@derive(artery.R2)
@artery.binding("FILES")
pub service Files {
    fn get(key: str) -> Option<str> fails { artery.BindingError }
    fn put(key: str, body: str) -> () fails { artery.BindingError }
}

@derive(artery.Kv)
@artery.binding("CACHE")
pub service Cache {
    fn get(key: str) -> Option<str> fails { artery.BindingError }
    fn put(key: str, value: str) -> () fails { artery.BindingError }
}

// Native unit test run by: artery test
test "reads seeded note from D1 and file from R2 memory layer" {
    provide { artery.Testing, store.Db.Memory, store.Files.Memory } {
        artery.D1Control.answer(
            "SELECT id, title FROM notes",
            [NoteRow { id: 1, title: "edge-ready" }],
        )
        store.Files.put("readme.txt", "hello")?
        let file = store.Files.get("readme.txt")?
        assert file is .Some(v) && v == "hello"
        let rows = store.Db.query("SELECT id, title FROM notes")?
        assert rows.len() == 1
    }
}`,
        highlights: [
          {
            line: 3,
            note: '`@derive(artery.FromRow)` generates zero-reflection row decoding directly from D1 results.',
          },
          {
            line: 9,
            note: '`@artery.binding("DB")` links the Blood service to the uppercase Cloudflare Worker binding.',
          },
          {
            line: 31,
            note: '`artery.Testing`, `store.Db.Memory`, and `store.Files.Memory` test storage natively in RAM.',
          },
        ],
      },
      {
        kind: 'callout',
        tone: 'mental-model',
        title: 'No built-in middleware API or SSE helper yet',
        body: 'Artery currently has no built-in middleware pipeline API and no Server-Sent Events (SSE) helper. Write cross-cutting auth or logging as helper functions or Blood `layer` wrappers. For real-time push, use hibernatable Durable Object WebSockets (`@derive(artery.DurableObject)` with `artery.Sockets` / `artery.websocket(...)`).',
      },
      {
        kind: 'code',
        title: 'Real-time rooms with Durable Objects and WebSockets',
        filename: 'app/src/room.blood',
        verify: false,
        caption:
          'Every operation on an `@derive(artery.DurableObject)` service takes `room: artery.Durable` first. Call it from any route with a typed stub such as `chat.Room.named("lobby")`.',
        code: `namespace chat

@derive(artery.DurableObject)
@artery.binding("ROOMS")
pub service Room {
    fn post(room: artery.Durable, who: str, text: str) -> u64 fails { artery.BindingError }
    fn alarm(room: artery.Durable) fails { artery.BindingError }
}

// Inside a route handler:
// chat.Room.post(chat.Room.named("lobby"), "ada", "hi")?
// For live client push, upgrade requests with artery.websocket(...) backed by artery.Sockets.`,
      },
      {
        kind: 'compare',
        title: 'Installing Artery for a Cloudflare Workers app',
        avoidLabel: 'Avoid: expecting the CLI from blood pkg add alone',
        avoid: `# Installs only the core artery Blood package.
# No artery-workers CLI and no JS shim.mjs are included!
blood pkg add github:matthewp/artery@a1b3151e07d02bb1b09db2aab51a942a5a540d53 --path artery`,
        preferLabel: 'Prefer: scaffold with npx artery-workers new',
        prefer: `# Generates workspace.blood, app/package.blood,
# .artery/artery, .artery/artery_host, .artery/worker, and shim.mjs:
npx artery-workers new hello && cd hello
artery test`,
        note: 'Use `blood pkg add` only when importing Artery core types into an existing custom workspace.',
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'web-artery-bind-q1',
        prompt: 'How does `artery test` exercise D1 queries and R2 reads natively without launching Wrangler or Miniflare?',
        options: [
          'It connects to your live production Cloudflare account.',
          'It wires `provide { artery.Testing, store.Db.Memory, store.Files.Memory }` and seeds D1 rows with `artery.D1Control.answer(...)`.',
          'It skips all storage calls during tests.',
          'It compiles a temporary Docker container.',
        ],
        answerIndex: 1,
        explanation:
          'Artery generates `.Memory` layers for D1/R2/KV services so `artery test` runs fast, native, in-memory tests.',
      },
      {
        kind: 'choice',
        id: 'web-artery-bind-q2',
        prompt: 'How do you build real-time server push in Artery today?',
        options: [
          'Using Artery\'s built-in `artery.sse(...)` stream helper.',
          'Using hibernatable Durable Object WebSockets (`@derive(artery.DurableObject)` with `artery.Sockets` / `artery.websocket(...)`).',
          'By opening a raw TCP socket inside `pkg/http`.',
          'By polling `artery.D1Control` every millisecond.',
        ],
        answerIndex: 1,
        explanation:
          'Artery does not have a built-in SSE helper or middleware API yet; real-time push uses hibernatable Durable Object WebSockets.',
      },
    ],
    challenge: {
      title: 'Native Artery storage test with D1Control and R2',
      goal: 'Write a `test "seeds D1 and caches in R2"` block providing `artery.Testing`, `store.Db.Memory`, and `store.Files.Memory`, seeding one `NoteRow` for `"SELECT id, title FROM notes"`, writing `"ok"` to `"status.txt"`, and asserting both reads.',
      starterCode: `namespace store

test "seeds D1 and caches in R2" {
    // TODO: provide artery.Testing, store.Db.Memory, store.Files.Memory
    // TODO: seed D1Control.answer, put/get Files, query Db, and assert both
}`,
      solutionCode: `namespace store

test "seeds D1 and caches in R2" {
    provide { artery.Testing, store.Db.Memory, store.Files.Memory } {
        artery.D1Control.answer(
            "SELECT id, title FROM notes",
            [NoteRow { id: 1, title: "live" }],
        )
        store.Files.put("status.txt", "ok")?
        let file = store.Files.get("status.txt")?
        assert file is .Some(v) && v == "ok"
        let rows = store.Db.query("SELECT id, title FROM notes")?
        assert rows.len() == 1
    }
}`,
      cliCommand: 'artery test',
      verifyHints: [
        'Wire `artery.Testing`, `store.Db.Memory`, and `store.Files.Memory` in one `provide { ... }` block.',
        'Use `assert file is .Some(v) && v == "ok"` and `assert rows.len() == 1`.',
      ],
    },
  },

  // =========================================================================
  // 16. Ship Live with blood.supply, Registry & blood-avatar
  // =========================================================================
  {
    id: 'web-blood-supply-deploy',
    track: 'web',
    moduleTitle: 'Artery & Blood Supply',
    order: 16,
    title: 'Ship Live with blood.supply, Registry & blood-avatar',
    summary:
      'Deploy Blood Wasm and Artery Workers to isolated previews and production URLs on blood.supply, use its package registry and local MCP server, and inspect a complete blood-avatar Wasm app.',
    durationMin: 8,
    xp: 130,
    concepts: [
      'blood.supply',
      'cli.tgz / cli.mjs',
      'preview vs live URLs',
      'blood-supply.json',
      'promote / rollback',
      'blood pkg registry',
      'MCP server',
      'blood-avatar',
    ],
    sections: [
      {
        kind: 'prose',
        heading: 'Zero-config edge hosting with no Cloudflare account needed',
        body: [
          'Blood Supply (`blood.supply`) hosts compiled Blood Wasm and Artery Workers with one command and a browser device login—no Cloudflare account or zone DNS required. Live production (`<namespace>--<project>.blood.farm`) stays isolated from previews (`<namespace>--bs-<24-hex-id>.blood.farm`), which use separate preview storage and omit production secrets.',
          'When you omit a project name on the CLI, Blood Supply resolves it in strict order: `name` in `blood-supply.json`, then literal `worker.name` in `cloudflare.config.ts`, then your local folder name.',
        ],
      },
      {
        kind: 'table',
        title: 'Production vs. isolated preview environments',
        headers: ['Environment', 'URL format', 'Storage & secrets'],
        rows: [
          [
            'Production (live)',
            'https://<namespace>--<project>.blood.farm',
            'Uses live KV/D1/R2 storage, variables, and encrypted secrets',
          ],
          [
            'Preview (isolated)',
            'https://<namespace>--bs-<24-hex-id>.blood.farm',
            'Uses separate preview storage; production secrets are omitted',
          ],
        ],
      },
      {
        kind: 'steps',
        title: 'Zero-install CLI and standalone workflow',
        items: [
          {
            label: 'Ship an isolated preview with npx',
            detail: 'Approve the printed `verificationUrl` and `userCode` (choose a production or preview-only token). Pass `--json` for scripts or agents.',
            code: 'npx -y https://blood.supply/cli.tgz --preview --json',
          },
          {
            label: 'Or download the standalone CLI script',
            detail: 'Fetch `cli.mjs` directly for repeatable local invocations without `npx`.',
            code: 'curl -fsSLo blood-supply.mjs https://blood.supply/cli.mjs',
          },
          {
            label: 'Initialize, validate, preview, and deploy',
            detail: 'Use `init`, `check --build` (verifies `build/worker.js` -> `shim.mjs` -> `app.wasm`), `preview`, and `deploy`.',
            code: 'node blood-supply.mjs init my-app && node blood-supply.mjs check --build && node blood-supply.mjs preview my-app',
          },
          {
            label: 'Inspect logs, bind storage, promote, and roll back',
            detail: 'Read the latest 100 request paths with `logs`, bind `--kv`/`--d1`/`--r2`, promote a tested preview, or roll back instantly.',
            code: 'node blood-supply.mjs logs my-app && node blood-supply.mjs promote my-app RELEASE_ID && node blood-supply.mjs rollback my-app PREVIOUS_ID',
          },
        ],
      },
      {
        kind: 'code',
        title: 'Package registry commands and local MCP server config',
        filename: 'mcp-config.json',
        verify: false,
        caption:
          'Blood Supply hosts the `blood pkg` registry and a local Node 22.15+ MCP server (keep `mcp.mjs` outside your build folder; it reads your token from `~/.config/blood-supply/`).',
        code: `// Blood Supply package registry commands:
// npx -y https://blood.supply/cli.tgz pkg search artery --json
// npx -y https://blood.supply/cli.tgz pkg info matthewp/artery
// npx -y https://blood.supply/cli.tgz pkg add matthewp/artery --dry-run --json

{
  "mcpServers": {
    "blood-supply": {
      "command": "node",
      "args": [
        "/absolute/path/mcp.mjs"
      ],
      "env": {
        "BLOOD_SUPPLY_PROJECT": "my-app",
        "BLOOD_SUPPLY_DIR": "/absolute/path/my-app"
      }
    }
  }
}`,
        highlights: [
          {
            line: 2,
            note: 'Search, inspect, and dry-run installs from the Blood Supply registry before editing `package.blood`.',
          },
          {
            line: 14,
            note: 'Set `BLOOD_SUPPLY_PROJECT` and `BLOOD_SUPPLY_DIR` so an AI client can inspect logs and ship isolated previews.',
          },
        ],
      },
      {
        kind: 'table',
        title: 'Free beta limits and current platform availability',
        headers: ['Category', 'Limit / status', 'Details'],
        rows: [
          ['Beta access', 'Free for first 100 accounts', 'No payment details required during beta'],
          ['Projects & releases', '3 active projects', '20 lifetime project names, 25 saved releases per project'],
          ['Traffic & uploads', '10k req/day per project', '30 uploads/day, 10 MiB encoded upload, 128 modules, 24 bindings'],
          ['Compute limits', '100 ms CPU / invocation', 'Up to 32 subrequests per invocation'],
          ['Storage quotas', 'KV, D1, and R2 included', 'KV: 1 MiB/val, 16 MiB/store | D1: 16 MiB/db | R2: 100 objects, 8 MiB/obj, 32 MiB total'],
          ['Unavailable in beta', 'Not supported yet', 'Outbound `fetch`, Node compat, custom Durable Object classes (e.g. `examples/chat`), crons, queues'],
        ],
      },
      {
        kind: 'callout',
        tone: 'warning',
        title: 'Check beta availability before deploying stateful apps',
        body: 'Artery apps using HTTP routes, templates, KV, D1, and R2 run smoothly on Blood Supply today. Apps needing outbound `fetch`, Node.js compat, crons, queues, or custom Durable Object classes (like Artery\'s `examples/chat`) should target your own Cloudflare Workers account.',
      },
      {
        kind: 'code',
        title: 'blood-avatar: pure Blood Wasm renderer with std.hash.blake3',
        filename: 'app/avatar.blood',
        verify: false,
        caption:
          'A minimal Blood Supply app needs no framework at all: export `@export("render")` to turn a seed into a 21x21 symmetric pixel avatar (note: pre-alpha BLAKE3 is fine for non-cryptographic visual hashes, not production security).',
        code: `namespace avatar

/// A 21x21 monochrome avatar with left-right symmetry.
/// The first 231 bits of the seed's digest specify one half and the center.
@export("render")
pub fn render(seed: [u8], mut out: [u8]) -> u32 {
    if out.len() < 441 {
        return 0
    }
    let digest = std.hash.blake3(seed)
    let y: u64 = 0
    while y < 21 {
        let x: u64 = 0
        while x < 11 {
            let bit = y * 11 + x
            let byte_idx = (bit / 8) % 32
            let shift = (bit % 8).to_u8()
            let on = ((digest[byte_idx] >> shift) & 1).to_u8()
            out[y * 21 + x] = on
            out[y * 21 + (20 - x)] = on
            x += 1
        }
        y += 1
    }
    441
}`,
        highlights: [
          {
            line: 5,
            note: 'List `"render"` in `package.blood` `ffi.symbols` so `worker.js` can invoke it.',
          },
          {
            line: 10,
            note: '`std.hash.blake3(seed)` produces a deterministic 32-byte digest with zero heap allocation.',
          },
          {
            line: 20,
            note: 'Mirroring column `x` onto `20 - x` fills the 21x21 (`441`-byte) output buffer symmetrically.',
          },
        ],
      },
      {
        kind: 'code',
        title: 'worker.js glue using blood_alloc and blood_free',
        filename: 'worker.js',
        verify: false,
        caption:
          'Blood Supply serves `worker.js` alongside `app.wasm`. Always coerce pointers with `>>> 0`, free scratch buffers in `finally`, and rebuild `Uint8Array` views after calling into Wasm.',
        code: `import wasmModule from "./app.wasm"

const enc = new TextEncoder()
let instance = null

function getExports() {
  if (!instance) {
    instance = new WebAssembly.Instance(wasmModule, {})
    if (typeof instance.exports.__wasm_call_ctors === "function") {
      instance.exports.__wasm_call_ctors()
    }
  }
  return instance.exports
}

export default {
  async fetch(request) {
    const url = new URL(request.url)
    const seedBytes = enc.encode(url.searchParams.get("seed") || "blood")
    const outCap = 441
    const e = getExports()

    const inPtr = e.blood_alloc(seedBytes.length, 16) >>> 0
    if (inPtr === 0) return new Response("oom", { status: 500 })
    const outPtr = e.blood_alloc(outCap, 16) >>> 0
    if (outPtr === 0) {
      e.blood_free(inPtr, seedBytes.length)
      return new Response("oom", { status: 500 })
    }

    try {
      new Uint8Array(e.memory.buffer, inPtr, seedBytes.length).set(seedBytes)
      const n = e.render(inPtr, seedBytes.length, outPtr, outCap) >>> 0
      const pixels = new Uint8Array(e.memory.buffer, outPtr, n).slice()
      return new Response(pixels, {
        headers: { "content-type": "application/octet-stream" },
      })
    } finally {
      e.blood_free(outPtr, outCap)
      e.blood_free(inPtr, seedBytes.length)
    }
  },
}`,
      },
    ],
    quiz: [
      {
        kind: 'choice',
        id: 'web-bs-q1',
        prompt: 'What protects production data when you ship a change using `npx -y https://blood.supply/cli.tgz --preview`?',
        options: [
          'Previews run only on localhost and cannot be opened in a browser.',
          'Previews deploy to `https://<namespace>--bs-<24-hex-id>.blood.farm` with separate preview storage and production secrets omitted.',
          'Previews automatically delete old releases to prevent conflicts.',
          'Previews mirror live writes back to production D1 after 60 seconds.',
        ],
        answerIndex: 1,
        explanation:
          'Isolated previews get their own `bs-<24-hex-id>` URL, separate preview storage bindings, and omit production secrets until you promote the release.',
      },
      {
        kind: 'fix',
        id: 'web-bs-q2',
        prompt: 'Fix this Blood Supply CLI + `blood_alloc` snippet so it safely deploys a preview in JSON mode and cleans up `inPtr` with `blood_free` in `finally`.',
        brokenCode: `// CLI: npx -y https://blood.supply/cli.tgz
const inPtr = e.blood_alloc(seedBytes.length, 16)
const n = e.render(inPtr, seedBytes.length, outPtr, 441)
const pixels = new Uint8Array(e.memory.buffer, outPtr, n)`,
        hint: 'Add `--preview --json` to the CLI command, coerce `blood_alloc` with `>>> 0`, check `inPtr === 0`, and free `inPtr` in a `try { ... } finally { e.blood_free(inPtr, seedBytes.length) }` block.',
        solutionCode: `// CLI: npx -y https://blood.supply/cli.tgz --preview --json
const inPtr = e.blood_alloc(seedBytes.length, 16) >>> 0
if (inPtr === 0) return new Response("oom", { status: 500 })
try {
  new Uint8Array(e.memory.buffer, inPtr, seedBytes.length).set(seedBytes)
  const n = e.render(inPtr, seedBytes.length, outPtr, 441) >>> 0
  const pixels = new Uint8Array(e.memory.buffer, outPtr, n).slice()
  return new Response(pixels)
} finally {
  e.blood_free(inPtr, seedBytes.length)
}`,
        explanation:
          'Use `--preview --json` for isolated previews, coerce `u32` returns with `>>> 0`, copy output bytes out of a fresh view, and always pair `blood_alloc` with `blood_free` in `finally`.',
        mustInclude: ['--preview', '--json', '>>> 0', 'finally', 'blood_free(inPtr, seedBytes.length)'],
        mustExclude: [],
      },
    ],
    challenge: {
      title: 'Ship an isolated blood.supply preview',
      goal: 'Create a `blood-supply.json` setting `"name": "blood-avatar"` (so it takes priority over `cloudflare.config.ts` and the folder name), then deploy an isolated preview URL on `blood.farm`.',
      starterCode: `{
  // TODO: set the project "name" field so blood-supply.json wins resolution
}`,
      solutionCode: `{
  "name": "blood-avatar"
}`,
      cliCommand: 'npx -y https://blood.supply/cli.tgz --preview',
      verifyHints: [
        'Name resolution order is `blood-supply.json` (`name`) -> `cloudflare.config.ts` (`worker.name`) -> folder name.',
        'On the first run, open `verificationUrl`, compare `userCode`, and grant a preview-only token.',
        'Confirm the returned URL matches `https://<namespace>--bs-<24-hex-id>.blood.farm` before promoting to production.',
      ],
    },
  },
]
