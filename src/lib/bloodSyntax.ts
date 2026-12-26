// Blood 0.0.24 syntax tokenizer matching blood-lang.org's exact palette

export type TokenKind =
  | 'k' // keyword (#dc1f3a)
  | 't' // type (#a8a195)
  | 'f' // function call / definition (#ffffff)
  | 's' // string / char / byte literal (#d1bc8c)
  | 'n' // number (#d1bc8c)
  | 'c' // comment (#6f6f6a italic)
  | 'a' // attribute @derive, @export (#f4475f)
  | 'p' // punctuation (#7c7c77)
  | 'o' // operator (#c8c4bc)
  | 'v' // plain identifier / whitespace (#e3e1dd)

export interface Token {
  kind: TokenKind
  text: string
}

const KEYWORDS = new Set([
  'namespace',
  'pub',
  'priv',
  'fn',
  'struct',
  'enum',
  'linear',
  'trait',
  'impl',
  'for',
  'in',
  'let',
  'const',
  'type',
  'where',
  'if',
  'else',
  'is',
  'match',
  'while',
  'loop',
  'break',
  'continue',
  'return',
  'try',
  'catch',
  'fail',
  'fails',
  'needs',
  'provide',
  'service',
  'layer',
  'default',
  'bundle',
  'extern',
  'defer',
  'errdefer',
  'mut',
  'move',
  'view',
  'from',
  'dyn',
  'requires',
  'ensures',
  'test',
  'assert',
  'scope',
  'fork',
  'all',
  'race',
  'race_ok',
  'true',
  'false',
  'self',
  'Self',
])

const BUILTIN_TYPES = new Set([
  'u8',
  'u16',
  'u32',
  'u64',
  'i8',
  'i16',
  'i32',
  'i64',
  'f16',
  'f32',
  'f64',
  'bool',
  'str',
  'Vec',
  'Map',
  'Set',
  'OrderedMap',
  'SecureMap',
  'Option',
  'Result',
  'Box',
  'Shared',
  'Mutex',
  'Atomic',
  'Channel',
  'Sink',
  'Task',
  'Ordering',
  'NotFound',
  'Malformed',
  'Bytes',
  'Fd',
  'DirFd',
  'IoError',
  'IoKind',
  'Tape',
  'Bencher',
  'Copy',
  'Eq',
  'Ord',
  'Hash',
  'Show',
  'Default',
  'Discard',
  'Clone',
  'Portable',
  'Shareable',
  'buf',
  'simd',
])

export function tokenizeBlood(code: string): Token[] {
  const tokens: Token[] = []
  let i = 0
  const n = code.length

  while (i < n) {
    const ch = code[i]

    // Comments: // or ///
    if (ch === '/' && code[i + 1] === '/') {
      let j = i
      while (j < n && code[j] !== '\n') j++
      tokens.push({ kind: 'c', text: code.slice(i, j) })
      i = j
      continue
    }

    // Raw string r#"..."# or r"..."
    if (ch === 'r' && (code[i + 1] === '"' || code[i + 1] === '#')) {
      let hashes = 0
      let j = i + 1
      while (code[j] === '#') {
        hashes++
        j++
      }
      if (code[j] === '"') {
        j++
        const closer = '"' + '#'.repeat(hashes)
        const closeIdx = code.indexOf(closer, j)
        const end = closeIdx === -1 ? n : closeIdx + closer.length
        tokens.push({ kind: 's', text: code.slice(i, end) })
        i = end
        continue
      }
    }

    // Byte / C string literal b"..." or c"..."
    if ((ch === 'b' || ch === 'c') && code[i + 1] === '"') {
      let j = i + 2
      while (j < n) {
        if (code[j] === '\\' && j + 1 < n) {
          j += 2
          continue
        }
        if (code[j] === '"') {
          j++
          break
        }
        j++
      }
      tokens.push({ kind: 's', text: code.slice(i, j) })
      i = j
      continue
    }

    // Triple-quoted or normal string
    if (ch === '"') {
      if (code.slice(i, i + 3) === '"""') {
        const closeIdx = code.indexOf('"""', i + 3)
        const end = closeIdx === -1 ? n : closeIdx + 3
        tokens.push({ kind: 's', text: code.slice(i, end) })
        i = end
        continue
      }
      let j = i + 1
      while (j < n) {
        if (code[j] === '\\' && j + 1 < n) {
          j += 2
          continue
        }
        if (code[j] === '"') {
          j++
          break
        }
        if (code[j] === '\n') break
        j++
      }
      tokens.push({ kind: 's', text: code.slice(i, j) })
      i = j
      continue
    }

    // Char literal
    if (ch === "'") {
      let j = i + 1
      if (code[j] === '\\' && j + 1 < n) j += 2
      else if (j < n) j++
      if (code[j] === "'") j++
      tokens.push({ kind: 's', text: code.slice(i, j) })
      i = j
      continue
    }

    // Attributes @derive, @export, @repr, etc.
    if (ch === '@' && /[a-zA-Z_]/.test(code[i + 1] ?? '')) {
      let j = i + 1
      while (j < n && /[a-zA-Z0-9_.]/.test(code[j])) j++
      tokens.push({ kind: 'a', text: code.slice(i, j) })
      i = j
      continue
    }

    // Numbers (hex, binary, float, underscores, optional suffix)
    if (/[0-9]/.test(ch)) {
      let j = i
      if (ch === '0' && (code[j + 1] === 'x' || code[j + 1] === 'b')) {
        j += 2
        while (j < n && /[0-9a-fA-F_]/.test(code[j])) j++
      } else {
        while (j < n && /[0-9_]/.test(code[j])) j++
        if (code[j] === '.' && /[0-9]/.test(code[j + 1] ?? '')) {
          j++
          while (j < n && /[0-9_]/.test(code[j])) j++
        }
      }
      while (j < n && /[a-zA-Z0-9]/.test(code[j])) j++
      tokens.push({ kind: 'n', text: code.slice(i, j) })
      i = j
      continue
    }

    // Identifiers
    if (/[a-zA-Z_]/.test(ch)) {
      let j = i
      // Support raw identifiers r#test etc.
      if (ch === 'r' && code[i + 1] === '#' && /[a-zA-Z_]/.test(code[i + 2] ?? '')) {
        j += 2
      }
      while (j < n && /[a-zA-Z0-9_]/.test(code[j])) j++
      const word = code.slice(i, j)

      // Look ahead for '(' to classify function calls / defs
      let k = j
      while (k < n && code[k] === ' ') k++
      const isCall = code[k] === '(' || code[k] === '<'

      if (KEYWORDS.has(word)) {
        tokens.push({ kind: 'k', text: word })
      } else if (BUILTIN_TYPES.has(word) || (/^[A-Z]/.test(word) && !/^[A-Z0-9_]{2,}$/.test(word))) {
        tokens.push({ kind: 't', text: word })
      } else if (isCall && !/^[A-Z]/.test(word)) {
        tokens.push({ kind: 'f', text: word })
      } else if (/^[A-Z0-9_]{2,}$/.test(word)) {
        tokens.push({ kind: 'n', text: word })
      } else {
        tokens.push({ kind: 'v', text: word })
      }
      i = j
      continue
    }

    // Multi-char operators
    const two = code.slice(i, i + 2)
    if (
      two === '->' ||
      two === '=>' ||
      two === '==' ||
      two === '!=' ||
      two === '<=' ||
      two === '>=' ||
      two === '&&' ||
      two === '||' ||
      two === '??' ||
      two === '+=' ||
      two === '-=' ||
      two === '*=' ||
      two === '/=' ||
      two === '%=' ||
      two === '<<' ||
      two === '>>' ||
      two === '..' ||
      two === '::'
    ) {
      tokens.push({ kind: 'o', text: two })
      i += 2
      continue
    }

    // Punctuation
    if ('{}[](),.;:?'.includes(ch)) {
      tokens.push({ kind: 'p', text: ch })
      i++
      continue
    }

    // Operators
    if ('+-*/%=<>!&|^~#'.includes(ch)) {
      tokens.push({ kind: 'o', text: ch })
      i++
      continue
    }

    // Whitespace / other
    let j = i + 1
    while (j < n && /\s/.test(code[j]) && /\s/.test(ch)) j++
    tokens.push({ kind: 'v', text: code.slice(i, j) })
    i = j
  }

  return tokens
}

export function splitTokenLines(code: string): Token[][] {
  return code.split('\n').map((line) => tokenizeBlood(line))
}
