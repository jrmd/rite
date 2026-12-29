#!/usr/bin/env node
/**
 * Bundles src/data/index.ts in memory with esbuild (already installed via Vite)
 * and exports every Blood Academy lesson challenge to challenges/manifest.json.
 *
 * Pure Node.js ESM — zero extra npm dependencies.
 */

import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const REPO_ROOT = path.resolve(__dirname, '..')
const ENTRY_FILE = path.join(REPO_ROOT, 'src', 'data', 'index.ts')
const OUT_DIR = path.join(REPO_ROOT, 'challenges')
const OUT_FILE = path.join(OUT_DIR, 'manifest.json')
const PACKAGE_JSON_FILE = path.join(REPO_ROOT, 'package.json')

const BLOOD_VERSION = '0.0.26'
const TRACK_ORDER = ['core', 'advanced', 'wasm', 'game', 'native', 'web']

/**
 * Derive a valid snake_case Blood package/module identifier from a lesson id.
 * e.g. "core-values-types" -> "core_values_types"
 */
function derivePackageName(lessonId) {
  const cleaned = String(lessonId || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')

  if (!cleaned) return 'blood_challenge'
  if (/^[0-9]/.test(cleaned)) return `pkg_${cleaned}`
  return cleaned
}

/**
 * Extract the primary namespace from a Blood source snippet (if present).
 */
function extractNamespace(code) {
  if (typeof code !== 'string') return null
  const match = code.match(/^\s*namespace\s+([a-zA-Z_][a-zA-Z0-9_.]*)/m)
  return match ? match[1] : null
}

/**
 * Derive a safe, collision-free .blood filename under src/ for a challenge.
 */
function deriveModuleFile(lessonId, packageName, usedFiles) {
  const base = packageName || derivePackageName(lessonId)
  let candidate = `${base}.blood`
  let suffix = 2
  while (usedFiles.has(candidate)) {
    candidate = `${base}_${suffix}.blood`
    suffix += 1
  }
  usedFiles.add(candidate)
  return candidate
}

async function readAppVersion() {
  try {
    const raw = await fs.readFile(PACKAGE_JSON_FILE, 'utf8')
    const pkg = JSON.parse(raw)
    if (typeof pkg.version === 'string' && pkg.version.trim()) {
      return pkg.version.trim()
    }
  } catch {
    // Fall back to default version
  }
  return '0.1.0'
}

async function bundleAndImportData() {
  let esbuild
  try {
    esbuild = await import('esbuild')
  } catch (err) {
    throw new Error(
      `Failed to dynamically import "esbuild" (expected via Vite in node_modules): ${err?.message || err}`,
    )
  }

  const buildFn = esbuild.build || esbuild.default?.build
  if (typeof buildFn !== 'function') {
    throw new Error('Loaded "esbuild" module does not expose a build() function.')
  }

  const result = await buildFn({
    entryPoints: [ENTRY_FILE],
    bundle: true,
    write: false,
    platform: 'node',
    format: 'esm',
    target: 'node18',
    logLevel: 'silent',
    absWorkingDir: REPO_ROOT,
  })

  if (!result.outputFiles || result.outputFiles.length === 0) {
    throw new Error('esbuild produced no in-memory output for src/data/index.ts.')
  }

  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'blood-academy-export-'))
  const tmpFile = path.join(tmpDir, 'data-bundle.mjs')
  try {
    await fs.writeFile(tmpFile, result.outputFiles[0].text, 'utf8')
    const mod = await import(pathToFileURL(tmpFile).href)
    return mod
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {})
  }
}

function normalizeChallenge(lesson, usedIds, usedFiles) {
  if (!lesson || typeof lesson !== 'object') {
    throw new Error('Encountered invalid lesson entry in ALL_LESSONS.')
  }
  if (!lesson.id || typeof lesson.id !== 'string') {
    throw new Error(`Lesson is missing a string id: ${JSON.stringify(lesson.title || lesson)}`)
  }
  if (usedIds.has(lesson.id)) {
    throw new Error(`Duplicate lesson id found: "${lesson.id}"`)
  }
  usedIds.add(lesson.id)

  const challenge = lesson.challenge
  if (!challenge || typeof challenge !== 'object') {
    throw new Error(`Lesson "${lesson.id}" is missing its challenge object.`)
  }

  const packageName = derivePackageName(lesson.id)
  const moduleFile = deriveModuleFile(lesson.id, packageName, usedFiles)
  const starterCode = typeof challenge.starterCode === 'string' ? challenge.starterCode : ''
  const solutionCode = typeof challenge.solutionCode === 'string' ? challenge.solutionCode : ''
  const namespace = extractNamespace(starterCode) || extractNamespace(solutionCode)

  const entry = {
    id: lesson.id,
    track: lesson.track,
    moduleTitle: lesson.moduleTitle,
    order: lesson.order,
    title: lesson.title,
    summary: lesson.summary,
    xp: lesson.xp,
    quizCount: Array.isArray(lesson.quiz) ? lesson.quiz.length : 0,
    challengeTitle: challenge.title,
    goal: challenge.goal,
    starterCode,
    solutionCode,
    cliCommand: challenge.cliCommand,
    verifyHints: Array.isArray(challenge.verifyHints) ? challenge.verifyHints : [],
    packageName,
    moduleFile,
  }

  if (typeof challenge.packageBlood === 'string' && challenge.packageBlood.trim()) {
    entry.packageBlood = challenge.packageBlood
  }

  if (namespace) {
    entry.namespace = namespace
  }

  return entry
}

async function main() {
  const appVersion = await readAppVersion()
  const mod = await bundleAndImportData()

  const lessons = mod.ALL_LESSONS
  if (!Array.isArray(lessons) || lessons.length === 0) {
    throw new Error('ALL_LESSONS export from src/data/index.ts is missing or empty.')
  }

  const sortedLessons = [...lessons].sort((a, b) => {
    const ta = TRACK_ORDER.indexOf(a.track)
    const tb = TRACK_ORDER.indexOf(b.track)
    const trackDiff = (ta === -1 ? 99 : ta) - (tb === -1 ? 99 : tb)
    if (trackDiff !== 0) return trackDiff
    return (a.order || 0) - (b.order || 0)
  })

  const usedIds = new Set()
  const usedFiles = new Set()
  const challenges = sortedLessons.map((lesson) =>
    normalizeChallenge(lesson, usedIds, usedFiles),
  )

  const manifest = {
    generatedAt: new Date().toISOString(),
    version: appVersion,
    bloodVersion: BLOOD_VERSION,
    totalLessons: challenges.length,
    challenges,
  }

  await fs.mkdir(OUT_DIR, { recursive: true })
  await fs.writeFile(OUT_FILE, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8')

  const counts = {}
  for (const ch of challenges) {
    counts[ch.track] = (counts[ch.track] || 0) + 1
  }
  const breakdown = TRACK_ORDER.filter((t) => counts[t])
    .map((t) => `${t}:${counts[t]}`)
    .join(' ')

  process.stdout.write(
    `Exported ${challenges.length} challenges (${breakdown}) -> ${path.relative(REPO_ROOT, OUT_FILE)}\n`,
  )
}

main().catch((err) => {
  process.stderr.write(`export-challenges failed: ${err?.message || err}\n`)
  process.exit(1)
})
