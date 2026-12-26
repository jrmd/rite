import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Activity,
  ArrowRight,
  Check,
  Copy,
  Database,
  Globe,
  Play,
  RotateCcw,
  Server,
} from 'lucide-react'
import { tokenizeBlood } from '../../lib/bloodSyntax'
import { playComplete, playError, playTick } from '../../lib/sfx'

type RuntimeTarget = 'native' | 'wasm'

type RouteId =
  | 'health'
  | 'list-todos'
  | 'create-todo'
  | 'not-found'
  | 'bad-json'

interface TodoRow {
  id: number
  title: string
  done: boolean
  origin: RuntimeTarget | 'seed'
}

interface RouteSpec {
  id: RouteId
  method: 'GET' | 'POST'
  path: string
  label: string
  tag: string
  editableBody: boolean
  defaultBody?: string
  hint: string
}

type StageId = 'parse' | 'store' | 'encode' | 'response'
type StageState = 'idle' | 'active' | 'done' | 'error' | 'skipped'

interface StageDef {
  id: StageId
  label: string
  nativeDetail: string
  wasmDetail: string
}

interface SimulatedResponse {
  status: number
  statusText: string
  headers: Array<[string, string]>
  body: string
  payloadBytes: number
  allocs: number
  latencyMs: number
  gzipWasmLabel: string
  errorType: string | null
  opSummary: string
  insertedId: number | null
}

interface RequestLogEntry {
  seq: number
  method: 'GET' | 'POST'
  path: string
  target: RuntimeTarget
  status: number
  bytes: number
  latencyMs: number
}

const INITIAL_TODOS: TodoRow[] = [
  { id: 1, title: 'Ship pkg/http router', done: true, origin: 'seed' },
  { id: 2, title: 'Bind bsqlite WAL store', done: true, origin: 'seed' },
  { id: 3, title: 'Compile blood.wasm edge', done: false, origin: 'seed' },
]

const ROUTES: RouteSpec[] = [
  {
    id: 'health',
    method: 'GET',
    path: '/health',
    label: 'GET /health',
    tag: '200',
    editableBody: false,
    hint: 'Zero-alloc readiness check.',
  },
  {
    id: 'list-todos',
    method: 'GET',
    path: '/todos',
    label: 'GET /todos',
    tag: '200',
    editableBody: false,
    hint: 'Reads live rows from the store.',
  },
  {
    id: 'create-todo',
    method: 'POST',
    path: '/todos',
    label: 'POST /todos',
    tag: '201',
    editableBody: true,
    defaultBody: '{"title":"Ship Blood Worker"}',
    hint: 'Parses JSON and persists a row.',
  },
  {
    id: 'not-found',
    method: 'GET',
    path: '/todos/99',
    label: 'GET /todos/99',
    tag: '404',
    editableBody: false,
    hint: 'Triggers typed NotFound -> 404.',
  },
  {
    id: 'bad-json',
    method: 'POST',
    path: '/todos',
    label: 'POST /todos bad JSON',
    tag: '400',
    editableBody: true,
    defaultBody: '{"title": 42, broken}',
    hint: 'Triggers std.json.Bad -> 400.',
  },
]

const PIPELINE_STAGES: StageDef[] = [
  {
    id: 'parse',
    label: 'Parse Cursor',
    nativeDetail: 'http.Request + std.json.Cursor.new',
    wasmDetail: 'blood_alloc(len, 16) + Cursor.new',
  },
  {
    id: 'store',
    label: 'Query Store',
    nativeDetail: 'bsqlite prepared stmt (WAL)',
    wasmDetail: 'env.DB / KV host import bridge',
  },
  {
    id: 'encode',
    label: 'Encode @derive(std.Json)',
    nativeDetail: 'std.json.encode into stack buf',
    wasmDetail: 'encode -> linear memory slice',
  },
  {
    id: 'response',
    label: 'Response',
    nativeDetail: 'socket write on :8080',
    wasmDetail: 'Uint8Array view -> Edge Response',
  },
]

const ARCH_CHAINS: Record<RuntimeTarget, string[]> = {
  native: ['Socket :8080', 'http.App', 'bsqlite', 'TCP Write'],
  wasm: ['Edge Fetch', 'JS shim', 'blood.wasm', 'D1 / KV'],
}

const TARGET_META: Record<
  RuntimeTarget,
  {
    title: string
    subtitle: string
    badge: string
    coldStartMs: number
    hotP50Ms: number
    binaryLabel: string
    gzipWasm: string
    storeLabel: string
    boundaryNote: string
  }
> = {
  native: {
    title: 'Native pkg/http',
    subtitle: 'port 8080, bsqlite file',
    badge: 'x86-64 / arm64',
    coldStartMs: 2.4,
    hotP50Ms: 0.18,
    binaryLabel: '1.9 MB binary',
    gzipWasm: 'n/a (native)',
    storeLabel: 'bsqlite ./data/todos.db (WAL)',
    boundaryNote:
      'Direct syscall I/O via pkg/http on :8080. bsqlite executes in-process with zero JS glue and zero serialization boundary before disk.',
  },
  wasm: {
    title: 'CF Worker WASM',
    subtitle: 'wasm32-unknown-unknown edge',
    badge: 'blood_alloc + D1/KV',
    coldStartMs: 0.8,
    hotP50Ms: 1.12,
    binaryLabel: '98.4 KB raw',
    gzipWasm: '42.6 KB gzip',
    storeLabel: 'D1 binding env.DB / KV edge',
    boundaryNote:
      'JS shim copies request bytes via blood_alloc(len, 16) >>> 0, calls handle_fetch, rebuilds new Uint8Array(memory.buffer), then frees with blood_free.',
  },
}

const encoder = new TextEncoder()

function utf8Bytes(text: string): number {
  return encoder.encode(text).length
}

function BloodCode({ code }: { code: string }) {
  return (
    <>
      {code.split('\n').map((line, lineIdx) => (
        <div key={lineIdx} className="leading-[1.58] whitespace-pre">
          {tokenizeBlood(line).map((tok, tokIdx) => (
            <span key={tokIdx} className={`tk-${tok.kind}`}>
              {tok.text}
            </span>
          ))}
          {line.length === 0 ? ' ' : null}
        </div>
      ))}
    </>
  )
}

function buildHandlerSnippet(target: RuntimeTarget, routeId: RouteId): string {
  if (target === 'native') {
    switch (routeId) {
      case 'health':
        return `@derive(std.Json)
pub struct Health {
    pub status: str,
    pub engine: str,
}

pub fn get_health() -> http.Response {
    let body = std.json.encode(Health {
        status: "ok",
        engine: "bsqlite",
    })
    http.ok_json(body) // 0 heap allocs (inline <= 23B)
}`
      case 'list-todos':
        return `@derive(std.Json)
pub struct Todo { pub id: u64, pub title: str, pub done: bool }

pub fn list_todos(db: bsqlite.Db) -> http.Response needs { Db } {
    let rows = db.query("SELECT id, title, done FROM todos ORDER BY id")
    let out = std.json.encode(rows)
    http.ok_json(out)
}`
      case 'create-todo':
        return `pub fn create_todo(req: http.Request, db: bsqlite.Db) -> http.Response
    fails { std.json.Bad }
{
    let cur = std.json.Cursor.new(req.body)?
    let title = cur.field("title")?.as_str()?
    let id = db.insert_todo(title)
    let body = std.json.encode(Todo { id, title, done: false })
    http.created_json(body) // HTTP 201
}`
      case 'not-found':
        return `pub fn get_todo(id: u64, db: bsqlite.Db) -> Todo
    fails { NotFound }
{
    let .Some(row) = db.find_todo(id) else {
        fail .NotFound // mapped to HTTP 404
    }
    row
}`
      case 'bad-json':
        return `pub fn handle_post(req: http.Request) -> http.Response {
    try {
        let cur = std.json.Cursor.new(req.body)?
        let title = cur.field("title")?.as_str()?
        http.created_json(db.insert_and_encode(title))
    } catch {
        std.json.Bad { .. } => http.bad_request("std.json.Bad")
    }
}`
    }
  }

  // CF Worker WASM snippets
  switch (routeId) {
    case 'health':
      return `@derive(std.Json)
pub struct EdgeHealth {
    pub status: str,
    pub runtime: str,
}

@export("handle_fetch")
pub fn handle_health(ptr: u32, len: u32) -> u64 {
    let body = std.json.encode(EdgeHealth {
        status: "ok",
        runtime: "wasm32",
    })
    wasm_pack_response(200, body) // (ptr << 32) | len
}`
    case 'list-todos':
      return `extern "env" {
    fn d1_query_todos(out_ptr: u32, cap: u32) -> u32
}

@export("handle_fetch")
pub fn list_todos_edge() -> u64 {
    let ptr = blood_alloc(4096, 16)
    let n = d1_query_todos(ptr, 4096) // D1/KV boundary
    let json = encode_todos_slice(ptr, n)
    wasm_pack_response(200, json)
}`
    case 'create-todo':
      return `@export("handle_fetch")
pub fn create_todo_edge(req_ptr: u32, req_len: u32) -> u64 {
    let raw = read_linear_slice(req_ptr, req_len)
    try {
        let cur = std.json.Cursor.new(raw)?
        let title = cur.field("title")?.as_str()?
        let id = d1_insert_todo(title) // host binding call
        let body = std.json.encode(Todo { id, title, done: false })
        wasm_pack_response(201, body)
    } catch {
        std.json.Bad { .. } => wasm_pack_response(400, err_bad_json())
    }
}`
    case 'not-found':
      return `@export("handle_fetch")
pub fn get_todo_edge(id: u64) -> u64 {
    try {
        let row = kv_or_d1_get(id)? // fails { NotFound }
        wasm_pack_response(200, std.json.encode(row))
    } catch {
        NotFound { .. } => {
            wasm_pack_response(404, r#"{"error":"NotFound","id":99}"#)
        }
    }
}`
    case 'bad-json':
      return `@export("blood_alloc")
pub fn blood_alloc(n: u32, align: u32) -> u32 { ... }

@export("handle_fetch")
pub fn post_checked(req_ptr: u32, req_len: u32) -> u64 {
    let raw = read_linear_slice(req_ptr, req_len)
    let cur = std.json.Cursor.new(raw) catch {
        std.json.Bad { .. } => return wasm_pack_response(400, err_bad())
    }
    wasm_pack_response(201, handle_insert(cur))
}`
  }
}

function evaluateRequest(
  target: RuntimeTarget,
  routeId: RouteId,
  payloadText: string,
  todos: TodoRow[],
  nextId: number
): {
  response: SimulatedResponse
  failStage: StageId | null
  nextTodos?: TodoRow[]
  nextIdValue?: number
} {
  const isWasm = target === 'wasm'
  const baseLatency = isWasm ? 0.94 : 0.14
  const gzipLabel = isWasm ? '42.6 KB' : 'n/a (native)'

  if (routeId === 'health') {
    const bodyObj = {
      status: 'ok',
      runtime: isWasm ? 'wasm32-unknown-unknown' : 'native-pkg/http',
      store: isWasm ? 'd1+kv' : 'bsqlite-wal',
      todos: todos.length,
    }
    const body = JSON.stringify(bodyObj, null, 2)
    return {
      failStage: null,
      response: {
        status: 200,
        statusText: 'OK',
        headers: [
          ['content-type', 'application/json; charset=utf-8'],
          ['x-blood-target', isWasm ? 'wasm32-edge' : 'native:8080'],
          ['x-blood-allocs', '0'],
          ['x-blood-store', isWasm ? 'd1-binding' : 'bsqlite'],
        ],
        body,
        payloadBytes: utf8Bytes(body),
        allocs: 0,
        latencyMs: Number((baseLatency - (isWasm ? 0.18 : 0.04)).toFixed(2)),
        gzipWasmLabel: gzipLabel,
        errorType: null,
        opSummary: 'HEALTH 200 (0 allocs)',
        insertedId: null,
      },
    }
  }

  if (routeId === 'list-todos') {
    const bodyObj = {
      count: todos.length,
      items: todos.map(({ id, title, done }) => ({ id, title, done })),
    }
    const body = JSON.stringify(bodyObj, null, 2)
    return {
      failStage: null,
      response: {
        status: 200,
        statusText: 'OK',
        headers: [
          ['content-type', 'application/json; charset=utf-8'],
          ['x-blood-target', isWasm ? 'wasm32-edge' : 'native:8080'],
          ['x-blood-allocs', '0'],
          ['x-blood-rows', String(todos.length)],
        ],
        body,
        payloadBytes: utf8Bytes(body),
        allocs: 0,
        latencyMs: Number((baseLatency + (isWasm ? 0.18 : 0.04)).toFixed(2)),
        gzipWasmLabel: gzipLabel,
        errorType: null,
        opSummary: `SELECT ${todos.length} rows`,
        insertedId: null,
      },
    }
  }

  if (routeId === 'not-found') {
    const body = JSON.stringify(
      {
        error: 'NotFound',
        message: 'todo id 99 not found in store',
        id: 99,
      },
      null,
      2
    )
    return {
      failStage: 'store',
      response: {
        status: 404,
        statusText: 'Not Found',
        headers: [
          ['content-type', 'application/json; charset=utf-8'],
          ['x-blood-target', isWasm ? 'wasm32-edge' : 'native:8080'],
          ['x-blood-error', 'NotFound'],
          ['x-blood-allocs', '0'],
        ],
        body,
        payloadBytes: utf8Bytes(body),
        allocs: 0,
        latencyMs: Number((baseLatency + (isWasm ? 0.08 : 0.02)).toFixed(2)),
        gzipWasmLabel: gzipLabel,
        errorType: 'NotFound',
        opSummary: 'MISS id=99 -> 404',
        insertedId: null,
      },
    }
  }

  // POST /todos or POST /todos bad JSON: actually validate payload JSON + title field
  let parsed: unknown
  try {
    parsed = JSON.parse(payloadText)
  } catch (err) {
    const reason = err instanceof Error ? err.message : 'invalid JSON syntax'
    const body = JSON.stringify(
      {
        error: 'std.json.Bad',
        stage: 'Cursor.new',
        message: reason,
      },
      null,
      2
    )
    return {
      failStage: 'parse',
      response: {
        status: 400,
        statusText: 'Bad Request',
        headers: [
          ['content-type', 'application/json; charset=utf-8'],
          ['x-blood-target', isWasm ? 'wasm32-edge' : 'native:8080'],
          ['x-blood-error', 'std.json.Bad'],
          ['x-blood-allocs', '0'],
        ],
        body,
        payloadBytes: utf8Bytes(body),
        allocs: 0,
        latencyMs: Number((baseLatency - (isWasm ? 0.34 : 0.07)).toFixed(2)),
        gzipWasmLabel: gzipLabel,
        errorType: 'std.json.Bad',
        opSummary: 'PARSE FAIL -> 400',
        insertedId: null,
      },
    }
  }

  if (
    typeof parsed !== 'object' ||
    parsed === null ||
    Array.isArray(parsed) ||
    typeof (parsed as { title?: unknown }).title !== 'string' ||
    (parsed as { title: string }).title.trim().length === 0
  ) {
    const body = JSON.stringify(
      {
        error: 'std.json.Bad',
        stage: 'Cursor.field("title").as_str()',
        message: 'expected JSON object with non-empty string field "title"',
      },
      null,
      2
    )
    return {
      failStage: 'parse',
      response: {
        status: 400,
        statusText: 'Bad Request',
        headers: [
          ['content-type', 'application/json; charset=utf-8'],
          ['x-blood-target', isWasm ? 'wasm32-edge' : 'native:8080'],
          ['x-blood-error', 'std.json.Bad'],
          ['x-blood-allocs', '0'],
        ],
        body,
        payloadBytes: utf8Bytes(body),
        allocs: 0,
        latencyMs: Number((baseLatency - (isWasm ? 0.31 : 0.06)).toFixed(2)),
        gzipWasmLabel: gzipLabel,
        errorType: 'std.json.Bad',
        opSummary: 'FIELD FAIL -> 400',
        insertedId: null,
      },
    }
  }

  const rawTitle = (parsed as { title: string }).title.trim()
  const rawDone =
    typeof (parsed as { done?: unknown }).done === 'boolean'
      ? (parsed as { done: boolean }).done
      : false

  const created: TodoRow = {
    id: nextId,
    title: rawTitle,
    done: rawDone,
    origin: target,
  }
  const nextTodos = [...todos, created]
  const body = JSON.stringify(
    {
      id: created.id,
      title: created.title,
      done: created.done,
    },
    null,
    2
  )
  // On hot read/health paths allocs is 0; inline str <= 23B avoids heap alloc for title too
  const titleInline = utf8Bytes(rawTitle) <= 23
  return {
    failStage: null,
    nextTodos,
    nextIdValue: nextId + 1,
    response: {
      status: 201,
      statusText: 'Created',
      headers: [
        ['content-type', 'application/json; charset=utf-8'],
        ['location', `/todos/${created.id}`],
        ['x-blood-target', isWasm ? 'wasm32-edge' : 'native:8080'],
        ['x-blood-allocs', titleInline ? '0' : '1'],
        ['x-blood-store', isWasm ? 'd1-write' : 'bsqlite-wal'],
      ],
      body,
      payloadBytes: utf8Bytes(body),
      allocs: titleInline ? 0 : 1,
      latencyMs: Number((baseLatency + (isWasm ? 0.42 : 0.14)).toFixed(2)),
      gzipWasmLabel: gzipLabel,
      errorType: null,
      opSummary: `INSERT id=${created.id}`,
      insertedId: created.id,
    },
  }
}

export function ApiSim() {
  const [target, setTarget] = useState<RuntimeTarget>('native')
  const [routeId, setRouteId] = useState<RouteId>('create-todo')
  const [createBody, setCreateBody] = useState<string>('{"title":"Ship Blood Worker"}')
  const [badBody, setBadBody] = useState<string>('{"title": 42, broken}')
  const [todos, setTodos] = useState<TodoRow[]>(() => INITIAL_TODOS)
  const [nextId, setNextId] = useState<number>(4)
  const [lastInsertedId, setLastInsertedId] = useState<number | null>(null)
  const [lastOp, setLastOp] = useState<string>('SEEDED 3 rows')
  const [running, setRunning] = useState<boolean>(false)
  const [stageStates, setStageStates] = useState<Record<StageId, StageState>>({
    parse: 'idle',
    store: 'idle',
    encode: 'idle',
    response: 'idle',
  })
  const [activeArchIdx, setActiveArchIdx] = useState<number>(-1)
  const [response, setResponse] = useState<SimulatedResponse | null>(null)
  const [log, setLog] = useState<RequestLogEntry[]>([])
  const [copied, setCopied] = useState<boolean>(false)

  const timersRef = useRef<number[]>([])
  const seqRef = useRef<number>(1)

  const activeRoute = ROUTES.find((r) => r.id === routeId) ?? ROUTES[0]
  const meta = TARGET_META[target]
  const snippet = useMemo(() => buildHandlerSnippet(target, routeId), [target, routeId])
  const currentPayload =
    routeId === 'create-todo' ? createBody : routeId === 'bad-json' ? badBody : ''
  const requestBytes = useMemo(() => utf8Bytes(currentPayload), [currentPayload])

  function clearTimers() {
    for (const id of timersRef.current) {
      window.clearTimeout(id)
    }
    timersRef.current = []
  }

  useEffect(() => {
    return () => {
      clearTimers()
    }
  }, [])

  function handleSelectTarget(next: RuntimeTarget) {
    if (next === target) return
    playTick()
    clearTimers()
    setRunning(false)
    setActiveArchIdx(-1)
    setTarget(next)
    setStageStates({
      parse: 'idle',
      store: 'idle',
      encode: 'idle',
      response: 'idle',
    })
  }

  function handleSelectRoute(next: RouteId) {
    playTick()
    clearTimers()
    setRunning(false)
    setActiveArchIdx(-1)
    setRouteId(next)
    setStageStates({
      parse: 'idle',
      store: 'idle',
      encode: 'idle',
      response: 'idle',
    })
  }

  function handleResetStore() {
    playTick()
    clearTimers()
    setRunning(false)
    setActiveArchIdx(-1)
    setTodos(INITIAL_TODOS)
    setNextId(4)
    setLastInsertedId(null)
    setLastOp('RESET 3 rows')
    setResponse(null)
    setLog([])
    setCreateBody('{"title":"Ship Blood Worker"}')
    setBadBody('{"title": 42, broken}')
    setStageStates({
      parse: 'idle',
      store: 'idle',
      encode: 'idle',
      response: 'idle',
    })
  }

  function handleToggleTodo(id: number) {
    playTick()
    setTodos((prev) =>
      prev.map((row) => (row.id === id ? { ...row, done: !row.done } : row))
    )
    setLastOp(`UPDATE id=${id}`)
  }

  async function handleCopySnippet() {
    playTick()
    try {
      await navigator.clipboard.writeText(snippet)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1400)
    } catch {
      // ignore clipboard errors in restricted frames
    }
  }

  function handleSend() {
    if (running) return
    clearTimers()

    const outcome = evaluateRequest(target, routeId, currentPayload, todos, nextId)
    const { failStage } = outcome
    const stepMs = 175
    const errorArchIdx = failStage === 'parse' ? (target === 'wasm' ? 2 : 1) : failStage === 'store' ? (target === 'wasm' ? 3 : 2) : 3

    setRunning(true)
    setStageStates({
      parse: 'active',
      store: 'idle',
      encode: 'idle',
      response: 'idle',
    })
    setActiveArchIdx(0)
    playTick()

    const t1 = window.setTimeout(() => {
      if (failStage === 'parse') {
        setStageStates({
          parse: 'error',
          store: 'skipped',
          encode: 'skipped',
          response: 'active',
        })
        setActiveArchIdx(errorArchIdx)
        playError()
        return
      }
      setStageStates({
        parse: 'done',
        store: 'active',
        encode: 'idle',
        response: 'idle',
      })
      setActiveArchIdx(1)
      playTick()
    }, stepMs)

    const t2 = window.setTimeout(() => {
      if (failStage === 'parse') {
        finishDispatch(
          outcome,
          {
            parse: 'error',
            store: 'skipped',
            encode: 'skipped',
            response: 'done',
          },
          errorArchIdx
        )
        return
      }
      if (failStage === 'store') {
        setStageStates({
          parse: 'done',
          store: 'error',
          encode: 'skipped',
          response: 'active',
        })
        setActiveArchIdx(errorArchIdx)
        playError()
        return
      }
      setStageStates({
        parse: 'done',
        store: 'done',
        encode: 'active',
        response: 'idle',
      })
      setActiveArchIdx(2)
      playTick()
    }, stepMs * 2)

    const t3 = window.setTimeout(() => {
      if (failStage === 'parse') return
      if (failStage === 'store') {
        finishDispatch(
          outcome,
          {
            parse: 'done',
            store: 'error',
            encode: 'skipped',
            response: 'done',
          },
          errorArchIdx
        )
        return
      }
      setStageStates({
        parse: 'done',
        store: 'done',
        encode: 'done',
        response: 'active',
      })
      setActiveArchIdx(3)
      playTick()
    }, stepMs * 3)

    const t4 = window.setTimeout(() => {
      if (failStage !== null) return
      finishDispatch(
        outcome,
        {
          parse: 'done',
          store: 'done',
          encode: 'done',
          response: 'done',
        },
        3
      )
    }, stepMs * 4)

    timersRef.current = [t1, t2, t3, t4]
  }

  function finishDispatch(
    outcome: ReturnType<typeof evaluateRequest>,
    finalStages: Record<StageId, StageState>,
    finalArchIdx: number
  ) {
    setStageStates(finalStages)
    setActiveArchIdx(finalArchIdx)
    setResponse(outcome.response)
    setLastOp(outcome.response.opSummary)
    setRunning(false)

    if (outcome.nextTodos && outcome.nextIdValue !== undefined) {
      setTodos(outcome.nextTodos)
      setNextId(outcome.nextIdValue)
      setLastInsertedId(outcome.response.insertedId)
    }

    const seq = seqRef.current++
    setLog((prev) => [
      {
        seq,
        method: activeRoute.method,
        path: activeRoute.path,
        target,
        status: outcome.response.status,
        bytes: outcome.response.payloadBytes,
        latencyMs: outcome.response.latencyMs,
      },
      ...prev.slice(0, 4),
    ])

    if (outcome.response.status >= 400) {
      // Error tone already sounded on the failing stage for instant feedback
      return
    }
    playComplete()
  }

  const maxColdStart = 3.0
  const maxHotP50 = 1.5

  return (
    <div className="border border-[#262626] bg-[#111110] text-[#e3e1dd] min-w-0">
      {/* Header bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#262626] bg-[#161615] px-4 py-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          {target === 'native' ? (
            <Server className="h-3.5 w-3.5 shrink-0 text-[#dc1f3a]" aria-hidden="true" />
          ) : (
            <Globe className="h-3.5 w-3.5 shrink-0 text-[#dc1f3a]" aria-hidden="true" />
          )}
          <span className="truncate text-[11px] font-semibold uppercase tracking-[0.14em] text-[#f2f2f2]">
            API, Store &amp; Edge Worker Simulator
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="border border-[#262626] bg-[#0a0a0a] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-[#d1bc8c]">
            {meta.badge}
          </span>
          <button
            type="button"
            onClick={handleResetStore}
            className="inline-flex items-center gap-1.5 border border-[#262626] bg-[#0a0a0a] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-[#a8a195] transition-colors hover:border-[#444440] hover:text-[#f2f2f2]"
            title="Reset in-memory Todo store"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            Reset store
          </button>
        </div>
      </div>

      {/* Runtime target toggle */}
      <div className="grid grid-cols-1 border-b border-[#262626] bg-[#0e0e0d] sm:grid-cols-2">
        {(['native', 'wasm'] as const).map((id) => {
          const tMeta = TARGET_META[id]
          const active = target === id
          return (
            <button
              key={id}
              type="button"
              onClick={() => handleSelectTarget(id)}
              className={`min-w-0 border-b border-[#262626] px-4 py-3 text-left transition-colors sm:border-b-0 sm:border-r last:border-r-0 last:border-b-0 ${
                active
                  ? 'bg-[#161615] text-[#f2f2f2] tab-underline'
                  : 'bg-[#0e0e0d] text-[#a8a195] hover:bg-[#141413] hover:text-[#e3e1dd]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 font-mono text-[12px] font-semibold">
                  {id === 'native' ? (
                    <Server className={`h-3.5 w-3.5 ${active ? 'text-[#dc1f3a]' : 'text-[#757575]'}`} aria-hidden="true" />
                  ) : (
                    <Globe className={`h-3.5 w-3.5 ${active ? 'text-[#dc1f3a]' : 'text-[#757575]'}`} aria-hidden="true" />
                  )}
                  {tMeta.title}
                </span>
                <span className="text-[10px] text-[#757575]">
                  {id === 'native' ? 'port 8080' : '42.6 KB gz'}
                </span>
              </div>
              <div className="mt-1 font-mono text-[10px] text-[#757575]">
                {tMeta.subtitle}
              </div>
            </button>
          )
        })}
      </div>

      {/* Architecture chain + cold-start/latency bar */}
      <div className="grid grid-cols-1 gap-4 border-b border-[#262626] bg-[#0a0a0a] px-4 py-3 lg:grid-cols-12 lg:items-center">
        <div className="min-w-0 lg:col-span-7">
          <div className="mb-1.5 text-[9px] font-semibold uppercase tracking-[0.14em] text-[#757575]">
            Architecture pipeline
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {ARCH_CHAINS[target].map((node, idx) => {
              const isLit = activeArchIdx === idx
              const isPassed = activeArchIdx > idx
              const isErrorNode =
                isLit && (stageStates.parse === 'error' || stageStates.store === 'error')
              return (
                <div key={node} className="flex items-center gap-1.5">
                  <span
                    className={`border px-2 py-1 font-mono text-[10px] font-semibold transition-colors ${
                      isErrorNode
                        ? 'border-[#ff4057] bg-[#2a0d12] text-[#ff4057]'
                        : isLit
                          ? 'border-[#dc1f3a] bg-[#2a0f14] text-[#f2f2f2]'
                          : isPassed
                            ? 'border-[#d1bc8c]/50 bg-[#1a1812] text-[#d1bc8c]'
                            : 'border-[#262626] bg-[#111110] text-[#a8a195]'
                    }`}
                  >
                    {node}
                  </span>
                  {idx < ARCH_CHAINS[target].length - 1 ? (
                    <ArrowRight className="h-3 w-3 shrink-0 text-[#444440]" aria-hidden="true" />
                  ) : null}
                </div>
              )
            })}
          </div>
        </div>

        <div className="min-w-0 space-y-2 lg:col-span-5">
          <div>
            <div className="mb-1 flex items-center justify-between text-[10px]">
              <span className="uppercase tracking-[0.1em] text-[#757575]">Cold start</span>
              <span className="font-semibold text-[#d1bc8c]">{meta.coldStartMs.toFixed(1)} ms</span>
            </div>
            <div className="h-2 w-full border border-[#262626] bg-[#111110] hatch-track">
              <div
                className="h-full bg-[#dc1f3a] transition-transform duration-300 origin-left"
                style={{ transform: `scaleX(${Math.min(1, meta.coldStartMs / maxColdStart)})` }}
              />
            </div>
          </div>
          <div>
            <div className="mb-1 flex items-center justify-between text-[10px]">
              <span className="uppercase tracking-[0.1em] text-[#757575]">Hot p50</span>
              <span className="font-semibold text-[#f2f2f2]">{meta.hotP50Ms.toFixed(2)} ms</span>
            </div>
            <div className="h-2 w-full border border-[#262626] bg-[#111110] hatch-track">
              <div
                className="h-full bg-[#d1bc8c] transition-transform duration-300 origin-left"
                style={{ transform: `scaleX(${Math.min(1, meta.hotP50Ms / maxHotP50)})` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Route selector + payload editor + Send */}
      <div className="border-b border-[#262626] bg-[#111110] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#a8a195]">
            Select route
          </span>
          <span className="text-[10px] text-[#757575]">{activeRoute.hint}</span>
        </div>

        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-5">
          {ROUTES.map((route) => {
            const active = route.id === routeId
            const isErr = route.tag === '400' || route.tag === '404'
            return (
              <button
                key={route.id}
                type="button"
                onClick={() => handleSelectRoute(route.id)}
                className={`min-w-0 border px-2.5 py-2 text-left transition-colors ${
                  active
                    ? isErr
                      ? 'border-[#dc1f3a] bg-[#210d11] text-[#f2f2f2]'
                      : 'border-[#d1bc8c] bg-[#1a1813] text-[#f2f2f2]'
                    : 'border-[#262626] bg-[#0a0a0a] text-[#a8a195] hover:border-[#444440] hover:text-[#e3e1dd]'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span
                    className={`text-[9px] font-semibold uppercase tracking-[0.08em] ${
                      route.method === 'POST' ? 'text-[#dc1f3a]' : 'text-[#d1bc8c]'
                    }`}
                  >
                    {route.method}
                  </span>
                  <span
                    className={`text-[9px] font-semibold ${
                      isErr ? 'text-[#ff4057]' : 'text-[#757575]'
                    }`}
                  >
                    {route.tag}
                  </span>
                </div>
                <div className="mt-0.5 truncate font-mono text-[11px]">{route.label}</div>
              </button>
            )
          })}
        </div>

        {/* Editable JSON body + Send action */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1 min-w-0">
            {activeRoute.editableBody ? (
              <div>
                <div className="mb-1 flex items-center justify-between gap-2 text-[10px]">
                  <label
                    htmlFor="api-sim-payload"
                    className="uppercase tracking-[0.12em] text-[#757575]"
                  >
                    Request JSON body
                  </label>
                  <div className="flex items-center gap-2">
                    <span className="text-[#a8a195]">{requestBytes} B</span>
                    <button
                      type="button"
                      onClick={() => {
                        playTick()
                        if (routeId === 'create-todo') {
                          setCreateBody('{"title":"Ship Blood Worker"}')
                        } else {
                          setBadBody('{"title": 42, broken}')
                        }
                      }}
                      className="text-[10px] text-[#757575] underline-offset-2 transition-colors hover:text-[#d1bc8c] hover:underline"
                    >
                      default
                    </button>
                  </div>
                </div>
                <textarea
                  id="api-sim-payload"
                  rows={2}
                  spellCheck={false}
                  value={currentPayload}
                  onChange={(e) => {
                    if (routeId === 'create-todo') setCreateBody(e.target.value)
                    else setBadBody(e.target.value)
                  }}
                  className="code-input w-full border border-[#262626] bg-[#0a0a0a] px-3 py-2 font-mono text-[12px] text-[#d1bc8c] focus:border-[#dc1f3a] focus:outline-none"
                />
              </div>
            ) : (
              <div className="border border-[#262626] bg-[#0a0a0a] px-3 py-2.5 font-mono text-[11px] text-[#757575]">
                <span className="text-[#d1bc8c]">{activeRoute.method}</span>{' '}
                <span className="text-[#e3e1dd]">{activeRoute.path}</span>
                <span className="ml-2 text-[#757575]">(no request body)</span>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleSend}
            disabled={running}
            className={`inline-flex shrink-0 items-center justify-center gap-2 border px-5 py-2.5 text-[11px] font-semibold uppercase tracking-[0.14em] transition-colors ${
              running
                ? 'cursor-wait border-[#dc1f3a] bg-[#2a0f14] text-[#ff4057]'
                : 'border-[#dc1f3a] bg-[#dc1f3a] text-[#090909] hover:bg-[#ff4057]'
            }`}
          >
            <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
            {running ? 'Dispatching...' : 'Send request'}
          </button>
        </div>

        {/* 4-stage execution pipeline */}
        <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-2 lg:grid-cols-4">
          {PIPELINE_STAGES.map((stage, idx) => {
            const state = stageStates[stage.id]
            const toneClass =
              state === 'active'
                ? 'border-[#dc1f3a] bg-[#210d11] text-[#f2f2f2]'
                : state === 'done'
                  ? 'border-[#d1bc8c]/70 bg-[#181611] text-[#d1bc8c]'
                  : state === 'error'
                    ? 'border-[#ff4057] bg-[#2a0d12] text-[#ff4057]'
                    : state === 'skipped'
                      ? 'border-[#262626] bg-[#0c0c0b] text-[#555550]'
                      : 'border-[#262626] bg-[#0a0a0a] text-[#a8a195]'

            const stateLabel =
              state === 'active'
                ? 'RUN'
                : state === 'done'
                  ? 'OK'
                  : state === 'error'
                    ? 'FAIL'
                    : state === 'skipped'
                      ? 'SKIP'
                      : `0${idx + 1}`

            return (
              <div
                key={stage.id}
                className={`min-w-0 border px-3 py-2 transition-colors ${toneClass}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-[10px] font-semibold uppercase tracking-[0.1em]">
                    {stage.label}
                  </span>
                  <span className="shrink-0 text-[9px] font-semibold tracking-[0.1em]">
                    {stateLabel}
                  </span>
                </div>
                <div className="mt-1 truncate text-[10px] text-[#757575]">
                  {target === 'native' ? stage.nativeDetail : stage.wasmDetail}
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Main two-column workspace */}
      <div className="grid grid-cols-1 divide-y divide-[#262626] lg:grid-cols-12 lg:divide-x lg:divide-y-0">
        {/* Left: Handler code + Response console */}
        <div className="min-w-0 divide-y divide-[#262626] lg:col-span-7">
          {/* Blood handler snippet */}
          <div className="bg-[#0e0e0d]">
            <div className="flex items-center justify-between gap-2 border-b border-[#262626] bg-[#161615] px-4 py-2">
              <span className="truncate text-[10px] font-semibold uppercase tracking-[0.12em] text-[#a8a195]">
                {target === 'native'
                  ? 'src/routes.blood (pkg/http)'
                  : 'src/worker.blood (wasm32)'}
              </span>
              <button
                type="button"
                onClick={handleCopySnippet}
                className="inline-flex shrink-0 items-center gap-1 border border-[#262626] bg-[#0a0a0a] px-2 py-0.5 text-[10px] text-[#a8a195] transition-colors hover:border-[#444440] hover:text-[#f2f2f2]"
              >
                {copied ? (
                  <>
                    <Check className="h-3 w-3 text-[#d1bc8c]" aria-hidden="true" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" aria-hidden="true" />
                    Copy
                  </>
                )}
              </button>
            </div>
            <pre className="overflow-x-auto p-4 font-mono text-[11.5px]">
              <code>
                <BloodCode code={snippet} />
              </code>
            </pre>
          </div>

          {/* HTTP Response & Edge Metrics */}
          <div className="bg-[#0a0a0a] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Activity className="h-3.5 w-3.5 text-[#dc1f3a]" aria-hidden="true" />
                <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#f2f2f2]">
                  HTTP Response
                </span>
              </div>
              {response ? (
                <div className="flex items-center gap-2">
                  {response.errorType ? (
                    <span className="border border-[#dc1f3a]/60 bg-[#210d11] px-2 py-0.5 text-[10px] font-semibold text-[#ff4057]">
                      {response.errorType}
                    </span>
                  ) : null}
                  <span
                    className={`px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] ${
                      response.status >= 400
                        ? 'bg-[#dc1f3a] text-[#090909]'
                        : 'bg-[#d1bc8c] text-[#090909]'
                    }`}
                  >
                    HTTP {response.status} {response.statusText}
                  </span>
                </div>
              ) : (
                <span className="text-[10px] text-[#757575]">awaiting dispatch</span>
              )}
            </div>

            {response ? (
              <>
                <div className="border border-[#262626] bg-[#111110]">
                  <div className="border-b border-[#262626] px-3 py-2 font-mono text-[10px] text-[#757575] space-y-0.5">
                    {response.headers.map(([k, v]) => (
                      <div key={k} className="flex flex-wrap gap-x-2">
                        <span className="text-[#a8a195]">{k}:</span>
                        <span className="text-[#e3e1dd] break-all">{v}</span>
                      </div>
                    ))}
                  </div>
                  <pre className="overflow-x-auto p-3 font-mono text-[11.5px] leading-[1.5] text-[#d1bc8c]">
                    {response.body}
                  </pre>
                </div>

                {/* Metrics strip */}
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <div className="border border-[#262626] bg-[#111110] px-2.5 py-2">
                    <div className="text-[9px] uppercase tracking-[0.12em] text-[#757575]">
                      allocs
                    </div>
                    <div
                      className={`mt-0.5 text-[13px] font-semibold ${
                        response.allocs === 0 ? 'text-[#d1bc8c]' : 'text-[#f2f2f2]'
                      }`}
                    >
                      {response.allocs}
                    </div>
                    <div className="text-[9px] text-[#757575]">
                      {response.allocs === 0 ? 'hot path' : 'heap >23B'}
                    </div>
                  </div>

                  <div className="border border-[#262626] bg-[#111110] px-2.5 py-2">
                    <div className="text-[9px] uppercase tracking-[0.12em] text-[#757575]">
                      payload bytes
                    </div>
                    <div className="mt-0.5 text-[13px] font-semibold text-[#f2f2f2]">
                      {response.payloadBytes} B
                    </div>
                    <div className="text-[9px] text-[#757575]">UTF-8 body</div>
                  </div>

                  <div className="border border-[#262626] bg-[#111110] px-2.5 py-2">
                    <div className="text-[9px] uppercase tracking-[0.12em] text-[#757575]">
                      gzip wasm
                    </div>
                    <div className="mt-0.5 text-[13px] font-semibold text-[#f2f2f2]">
                      {response.gzipWasmLabel}
                    </div>
                    <div className="text-[9px] text-[#757575]">
                      {target === 'wasm' ? '98.4 KB raw' : meta.binaryLabel}
                    </div>
                  </div>

                  <div className="border border-[#262626] bg-[#111110] px-2.5 py-2">
                    <div className="text-[9px] uppercase tracking-[0.12em] text-[#757575]">
                      latency
                    </div>
                    <div className="mt-0.5 text-[13px] font-semibold text-[#dc1f3a]">
                      {response.latencyMs.toFixed(2)} ms
                    </div>
                    <div className="text-[9px] text-[#757575]">simulated</div>
                  </div>
                </div>
              </>
            ) : (
              <div className="border border-dashed border-[#262626] bg-[#111110] px-4 py-8 text-center text-[11px] text-[#757575]">
                Click <span className="font-semibold text-[#e3e1dd]">Send request</span> to step{' '}
                <span className="text-[#d1bc8c]">{activeRoute.method} {activeRoute.path}</span>{' '}
                through the {target === 'native' ? 'pkg/http' : 'wasm32 edge'} pipeline.
              </div>
            )}
          </div>
        </div>

        {/* Right: Live Todo store + boundary note + request log */}
        <div className="min-w-0 divide-y divide-[#262626] bg-[#111110] lg:col-span-5">
          {/* Store table */}
          <div className="p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Database className="h-3.5 w-3.5 shrink-0 text-[#dc1f3a]" aria-hidden="true" />
                <span className="truncate text-[10px] font-semibold uppercase tracking-[0.14em] text-[#f2f2f2]">
                  Live Todo Store
                </span>
              </div>
              <span className="shrink-0 border border-[#262626] bg-[#0a0a0a] px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.1em] text-[#d1bc8c]">
                {todos.length} rows
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 text-[10px] text-[#757575]">
              <span className="truncate">{meta.storeLabel}</span>
              <span className="shrink-0 text-[#a8a195]">{lastOp}</span>
            </div>

            <div className="overflow-x-auto border border-[#262626] bg-[#0a0a0a]">
              <table className="w-full border-collapse text-left font-mono text-[11px]">
                <thead>
                  <tr className="border-b border-[#262626] bg-[#161615] text-[9px] uppercase tracking-[0.12em] text-[#757575]">
                    <th className="px-2.5 py-2 font-semibold">id</th>
                    <th className="px-2.5 py-2 font-semibold">title</th>
                    <th className="px-2.5 py-2 font-semibold text-right">done</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#262626]">
                  {todos.map((row) => {
                    const isNew = row.id === lastInsertedId
                    return (
                      <tr
                        key={row.id}
                        className={`transition-colors ${
                          isNew ? 'bg-[#1f1315]' : 'hover:bg-[#141413]'
                        }`}
                      >
                        <td className="px-2.5 py-2 text-[#d1bc8c] align-top">
                          {row.id}
                        </td>
                        <td className="px-2.5 py-2 text-[#e3e1dd] break-words">
                          <span>{row.title}</span>
                          {row.origin !== 'seed' ? (
                            <span className="ml-1.5 border border-[#262626] bg-[#161615] px-1 py-0 text-[8px] uppercase tracking-[0.08em] text-[#a8a195]">
                              {row.origin === 'wasm' ? 'wasm' : 'http'}
                            </span>
                          ) : null}
                        </td>
                        <td className="px-2.5 py-2 text-right align-top">
                          <button
                            type="button"
                            onClick={() => handleToggleTodo(row.id)}
                            className={`border px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.08em] transition-colors ${
                              row.done
                                ? 'border-[#d1bc8c]/60 bg-[#1c1a12] text-[#d1bc8c]'
                                : 'border-[#262626] bg-[#111110] text-[#757575] hover:border-[#444440] hover:text-[#e3e1dd]'
                            }`}
                          >
                            {row.done ? 'true' : 'false'}
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Runtime boundary note */}
          <div className="bg-[#0e0e0d] p-4">
            <div className="text-[9px] font-semibold uppercase tracking-[0.14em] text-[#dc1f3a]">
              {target === 'native' ? 'In-process boundary' : 'WASM linear memory boundary'}
            </div>
            <p className="mt-1.5 text-[11px] leading-[1.6] text-[#a8a195]">
              {meta.boundaryNote}
            </p>
          </div>

          {/* Recent request log */}
          <div className="p-4 space-y-2">
            <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#757575]">
              Request trace log
            </div>
            {log.length === 0 ? (
              <div className="border border-[#262626] bg-[#0a0a0a] px-3 py-3 text-[10px] text-[#757575]">
                No requests sent yet. Mutations persist across calls.
              </div>
            ) : (
              <ul className="divide-y divide-[#262626] border border-[#262626] bg-[#0a0a0a] font-mono text-[10.5px]">
                {log.map((entry) => (
                  <li
                    key={entry.seq}
                    className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`font-semibold ${
                          entry.status >= 400 ? 'text-[#ff4057]' : 'text-[#d1bc8c]'
                        }`}
                      >
                        {entry.status}
                      </span>
                      <span className="truncate text-[#e3e1dd]">
                        {entry.method} {entry.path}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-[9.5px] text-[#757575]">
                      <span className="uppercase">{entry.target}</span>
                      <span>{entry.bytes}B</span>
                      <span>{entry.latencyMs.toFixed(2)}ms</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
