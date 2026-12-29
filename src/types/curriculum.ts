export type TrackId = 'core' | 'advanced' | 'wasm' | 'game' | 'native' | 'web'

export const TRACK_IDS: readonly TrackId[] = ['core', 'advanced', 'wasm', 'game', 'native', 'web']

export function isTrackId(value: unknown): value is TrackId {
  return typeof value === 'string' && (TRACK_IDS as readonly string[]).includes(value)
}

export type LabId =
  | 'ownership-sim'
  | 'effects-sim'
  | 'refinement-sim'
  | 'loop-sim'
  | 'match-sim'
  | 'cli-sim'
  | 'wasm-memory-sim'
  | 'wasm-fluid-sim'
  | 'soa-sim'
  | 'blood-game'
  | 'native-ui-sim'
  | 'api-sim'

export interface CodeHighlight {
  line: number
  note: string
}

export type LessonSection =
  | {
      kind: 'prose'
      heading: string
      body: string[]
    }
  | {
      kind: 'callout'
      tone: 'tip' | 'warning' | 'mental-model'
      title: string
      body: string
    }
  | {
      kind: 'code'
      title: string
      filename?: string
      code: string
      caption?: string
      highlights?: CodeHighlight[]
      verify?: boolean
    }
  | {
      kind: 'compare'
      title: string
      avoidLabel: string
      avoid: string
      preferLabel: string
      prefer: string
      note: string
    }
  | {
      kind: 'steps'
      title: string
      items: { label: string; detail: string; code?: string }[]
    }
  | {
      kind: 'table'
      title: string
      headers: string[]
      rows: string[][]
    }
  | {
      kind: 'lab'
      labId: LabId
      title: string
      caption?: string
    }

export interface ChoiceQuizItem {
  kind: 'choice'
  id: string
  prompt: string
  code?: string
  options: string[]
  answerIndex: number
  explanation: string
  errorCode?: string
}

export interface FixQuizItem {
  kind: 'fix'
  id: string
  prompt: string
  brokenCode: string
  hint: string
  solutionCode: string
  explanation: string
  errorCode?: string
  /** Substrings that must appear (all) in the normalized fix */
  mustInclude: string[]
  /** Substrings that must NOT appear in the fix */
  mustExclude: string[]
}

export type QuizItem = ChoiceQuizItem | FixQuizItem

export interface LessonChallenge {
  title: string
  goal: string
  starterCode: string
  solutionCode: string
  packageBlood?: string
  cliCommand: string
  verifyHints: string[]
}

export interface Lesson {
  id: string
  track: TrackId
  moduleTitle: string
  order: number
  title: string
  summary: string
  durationMin: number
  xp: number
  concepts: string[]
  sections: LessonSection[]
  quiz: QuizItem[]
  challenge: LessonChallenge
}

export interface TrackMeta {
  id: TrackId
  title: string
  shortTitle: string
  tagline: string
  description: string
  image: string
  parentTrack?: TrackId
  recommendedAfter?: TrackId
  accentStamp: string
  outcomes: string[]
}

export interface DiagnosticEntry {
  code: string
  category: 'ownership' | 'effects' | 'syntax' | 'types' | 'runtime' | 'lint'
  meaning: string
  fix: string
  example?: string
}

export interface CheatEntry {
  topic: string
  category: 'syntax' | 'ownership' | 'effects' | 'stdlib' | 'cli' | 'wasm' | 'ui'
  write: string
  not: string
  note: string
}
