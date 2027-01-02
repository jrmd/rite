// Client-side Blood 0.0.30 pitfall & idiom linter (mirrors real compiler rules)

export interface LintIssue {
  line: number
  code: string
  severity: 'error' | 'warn'
  message: string
  fixLabel?: string
  applyFix?: (source: string) => string
}

interface LintRule {
  code: string
  severity: 'error' | 'warn'
  regex: RegExp
  message: string
  fixLabel?: string
  applyFix?: (source: string) => string
}

const RULES: LintRule[] = [
  {
    code: 'old_syntax',
    severity: 'error',
    regex: /\blet\s+mut\s+/,
    message: '`let` bindings are mutable by default until borrowed. Remove `mut` after `let`.',
    fixLabel: 'Remove `mut` from `let`',
    applyFix: (s) => s.replace(/\blet\s+mut\s+/g, 'let '),
  },
  {
    code: 'syntax_error',
    severity: 'error',
    regex: /\/\*/,
    message: 'Blood has no `/* */` block comments. Use `//` per line or `///` doc comments.',
    fixLabel: 'Convert block comments to `//`',
    applyFix: (s) => s.replace(/\/\*([\s\S]*?)\*\//g, (_, inner: string) => inner.split('\n').map((l) => `// ${l.trim()}`).join('\n')),
  },
  {
    code: 'old_syntax',
    severity: 'error',
    regex: /\b([A-Za-z_][A-Za-z0-9_]*)::/,
    message: 'Blood uses dot paths (`.`), never `::` (for example `std.u64.MAX`, `Map.new()`).',
    fixLabel: 'Replace `::` with `.`',
    applyFix: (s) => s.replace(/::/g, '.'),
  },
  {
    code: 'old_syntax',
    severity: 'error',
    regex: /\bas\s+(u8|u16|u32|u64|i8|i16|i32|i64|f32|f64)\b/,
    message: 'Blood has no `as` cast operator. Use conversion methods like `.to_u64()` or `.to_i32()`.',
    fixLabel: 'Convert `x as T` to `x.to_T()`',
    applyFix: (s) => s.replace(/\b([a-zA-Z0-9_()]+)\s+as\s+(u8|u16|u32|u64|i8|i16|i32|i64|f32|f64)\b/g, '$1.to_$2()'),
  },
  {
    code: 'old_syntax',
    severity: 'error',
    regex: /\bcopy\s+(struct|enum)\b/,
    message: 'Replace `copy struct` / `copy enum` with `@derive(Copy)` above the declaration.',
    fixLabel: 'Switch to `@derive(Copy)`',
    applyFix: (s) => s.replace(/\bcopy\s+(struct|enum)\b/g, '@derive(Copy) $1'),
  },
  {
    code: 'syntax_error',
    severity: 'error',
    regex: /\bregion\s*\{/,
    message: '`region { ... }` is retired. Write `provide { std.mem.Arena } { ... }`.',
    fixLabel: 'Use `provide { std.mem.Arena }`',
    applyFix: (s) => s.replace(/\bregion\s*\{/g, 'provide { std.mem.Arena } {'),
  },
  {
    code: 'old_syntax',
    severity: 'error',
    regex: /\brecur\s*\(/,
    message: '`recur(..)` is retired. Stateful `loop` uses `continue(..)`.',
    fixLabel: 'Replace `recur(` with `continue(`',
    applyFix: (s) => s.replace(/\brecur\s*\(/g, 'continue('),
  },
  {
    code: 'derive_attr',
    severity: 'error',
    regex: /@derive\([^)]*\b(std\.)?Clone\b[^)]*\)/,
    message: '`.clone()` is built in and structural. Remove `Clone` from `@derive(...)`.',
    fixLabel: 'Remove `Clone` from `@derive`',
    applyFix: (s) =>
      s.replace(/@derive\(([^)]*)\)/g, (_, inner: string) => {
        const kept = inner
          .split(',')
          .map((p) => p.trim())
          .filter((p) => p && p !== 'Clone' && p !== 'std.Clone')
        return kept.length ? `@derive(${kept.join(', ')})` : ''
      }),
  },
  {
    code: 'dot_call',
    severity: 'warn',
    regex: /\.len\b(?!\s*\()/,
    message: 'Prefer `.len()` method calls on `str`, `Vec`, `Map`, and slices.',
    fixLabel: 'Change `.len` to `.len()`',
    applyFix: (s) => s.replace(/\.len\b(?!\s*\()/g, '.len()'),
  },
  {
    code: 'unbound_name',
    severity: 'error',
    regex: /(?<![.\w])(Some|Ok|Err)\s*\(/,
    message: 'In expressions, bare `Some(x)`, `Ok(x)`, `Err(e)` are refused. Prefix with `.` (`.Some(x)`) or the enum name (`Option.Some(x)`).',
    fixLabel: 'Prefix bare variants with `.`',
    applyFix: (s) => s.replace(/(?<![.\w])(Some|Ok|Err)\s*\(/g, '.$1('),
  },
  {
    code: 'old_syntax',
    severity: 'warn',
    regex: /\|([a-zA-Z_][a-zA-Z0-9_,\s]*)\|\s*(?!\|)/,
    message: 'Blood v0.0.17+ prefers brace closures `{ x => body }` over legacy pipe closures `|x| body`.',
  },
  {
    code: 'silent_clone',
    severity: 'warn',
    regex: /\.get\([^)]+\)\?/,
    message: '`Vec.get(i)` and `Map.get(k)` clone on a hit. Consider `.get_view(...)` to borrow with zero allocation.',
  },
  {
    code: 'old_syntax',
    severity: 'warn',
    regex: /\b\d+u8\b/,
    message: 'When representing ASCII bytes, prefer char literals like `\'\\n\'`, `\',\'`, or untyped integers when inferred from the slot.',
  },
  {
    code: 'old_syntax',
    severity: 'error',
    regex: /\b(fn\s+\w+\s*\([^)]*\)\s*)(needs|fails)\b/,
    message: 'Put the return type `-> U` before `needs { ... }` and `fails { ... }`.',
  },
  {
    code: 'unbound_name',
    severity: 'error',
    regex: /\bstd\.bytes\.Writer\b/,
    message: '`std.bytes.Writer` was removed in 0.0.26. Use `Vec<u8>` directly (`Vec.with_capacity<u8>(cap)`, `.push`, `.push_u{16,32,64}_{le,be}`, `.push_bytes`).',
  },
  {
    code: 'unbound_name',
    severity: 'error',
    regex: /\bui\.kit\.Odometer\b/,
    message: '`ui.kit.Odometer` moved to `motion.Odometer` in 0.0.26 and its constructors now return `Option<motion.Odometer>`.',
  },
  {
    code: 'unbound_name',
    severity: 'error',
    regex: /\b(log\.otlp|ui\.inbox(\.darwin)?)\b/,
    message: '`log.otlp` moved to `otel.http` and `ui.inbox` / `ui.inbox.darwin` were removed in 0.0.26 (use `std.sync.Channel<T>`).',
  },
  {
    code: 'syntax_error',
    severity: 'error',
    regex: /\bpub\s+impl\b/,
    message: '`pub impl` is rejected in 0.0.29+. Write bare `impl` (and omit `pub`/`priv` on `impl` methods and `layer` ops).',
    fixLabel: 'Remove `pub` from `impl`',
    applyFix: (s) => s.replace(/\bpub\s+impl\b/g, 'impl'),
  },
  {
    code: 'unbound_name',
    severity: 'error',
    regex: /\b(crypto|tls)\.openssl\b/,
    message: '`crypto.openssl` and `tls.openssl` were removed in 0.0.28. Use `crypto.awslc` / `tls.awslc` (`allow_ffi: true`) for real apps, or `*.Unaudited` for tests.',
  },
  {
    code: 'unbound_name',
    severity: 'error',
    regex: /\bhttp\.ClientTls\b/,
    message: '`http.ClientTls` was removed in 0.0.27. Provide a `tls.Tls` layer (`tls.awslc.Sys, tls.awslc.Live`, `tls.Unaudited`, or `tls.Disabled`).',
  },
  {
    code: 'unbound_name',
    severity: 'error',
    regex: /\.editor_(in|styled|in_styled)\s*\(/,
    message: '`v.editor_in` / `v.editor_styled` were removed in 0.0.29. Call `v.editor(key, label, s, owner, ui.EditorSpec { ... }, send)`.',
  },
  {
    code: 'unbound_name',
    severity: 'error',
    regex: /\blog\.Owned(Record|Field|Value)\b/,
    message: '`log.OwnedRecord`, `OwnedField`, and `OwnedValue` moved to `std.log.Record`, `std.log.OwnedField`, and `std.log.Value` in 0.0.29.',
  },
]

export function lintBloodCode(source: string): LintIssue[] {
  const issues: LintIssue[] = []
  const lines = source.split('\n')

  lines.forEach((rawLine, idx) => {
    // Strip // comments before checking non-comment rules
    const commentAt = rawLine.indexOf('//')
    const line = commentAt >= 0 ? rawLine.slice(0, commentAt) : rawLine
    // Ignore string literal content crudely by blanking quoted strings
    const stripped = line.replace(/"(?:\\.|[^"\\])*"/g, '""')

    for (const rule of RULES) {
      if (rule.code === 'syntax_error' && rule.regex.source === '\\/\\*') {
        if (rule.regex.test(rawLine)) {
          issues.push({
            line: idx + 1,
            code: rule.code,
            severity: rule.severity,
            message: rule.message,
            fixLabel: rule.fixLabel,
            applyFix: rule.applyFix,
          })
        }
        continue
      }
      if (rule.regex.test(stripped)) {
        // Skip false positive on match/if/let patterns for bare Some/Ok/Err
        if (
          rule.code === 'unbound_name' &&
          /^\s*(let\s+|if\s+.*\bis\b|while\s+.*\bis\b|.*=>)/.test(stripped)
        ) {
          continue
        }
        if (rule.regex.source.startsWith('\\|') && (/\bmatch\b|\bis\b|=>/.test(stripped) || stripped.includes('||'))) {
          continue
        }
        // Skip false positive on std.sys.Stat.len
        if (rule.regex.source === '\\.len\\b(?!\\s*\\()' && /\bst\.len\b/.test(stripped)) {
          continue
        }
        issues.push({
          line: idx + 1,
          code: rule.code,
          severity: rule.severity,
          message: rule.message,
          fixLabel: rule.fixLabel,
          applyFix: rule.applyFix,
        })
      }
    }
  })

  return issues
}
