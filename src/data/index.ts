import type { Lesson, TrackId } from '../types/curriculum'
import { CORE_PART_1 } from './corePart1'
import { CORE_PART_2 } from './corePart2'
import { ADVANCED_TRACK } from './advancedTrack'
import { WASM_TRACK } from './wasmTrack'
import { GAME_TRACK } from './gameTrack'
import { NATIVE_TRACK } from './nativeTrack'
import { WEB_TRACK } from './webTrack'
import { TRACKS } from './tracks'

export { TRACKS }
export { DIAGNOSTICS, CHEATSHEET, RUST_VS_BLOOD, PKG_DIRECTORY } from './reference'

export const ALL_LESSONS: Lesson[] = [
  ...CORE_PART_1,
  ...CORE_PART_2,
  ...ADVANCED_TRACK,
  ...WASM_TRACK,
  ...GAME_TRACK,
  ...NATIVE_TRACK,
  ...WEB_TRACK,
]

export function getLessonsForTrack(trackId: TrackId): Lesson[] {
  return ALL_LESSONS.filter((l) => l.track === trackId).sort((a, b) => a.order - b.order)
}

export function getLessonById(id: string): Lesson | undefined {
  return ALL_LESSONS.find((l) => l.id === id)
}

export function getTrackMeta(trackId: TrackId) {
  return TRACKS.find((t) => t.id === trackId) ?? TRACKS[0]
}

export function getAdjacentLessons(lessonId: string): { prev: Lesson | null; next: Lesson | null } {
  const idx = ALL_LESSONS.findIndex((l) => l.id === lessonId)
  if (idx === -1) return { prev: null, next: null }
  return {
    prev: idx > 0 ? ALL_LESSONS[idx - 1] : null,
    next: idx < ALL_LESSONS.length - 1 ? ALL_LESSONS[idx + 1] : null,
  }
}

export function getTotalXpAvailable(): number {
  return ALL_LESSONS.reduce((sum, l) => sum + l.xp, 0)
}

export function getTrackStats(trackId: TrackId, completedIds: string[]) {
  const lessons = getLessonsForTrack(trackId)
  const completed = lessons.filter((l) => completedIds.includes(l.id)).length
  const totalMinutes = lessons.reduce((sum, l) => sum + l.durationMin, 0)
  const pct = lessons.length === 0 ? 0 : Math.round((completed / lessons.length) * 100)
  return {
    total: lessons.length,
    completed,
    totalMinutes,
    pct,
  }
}
