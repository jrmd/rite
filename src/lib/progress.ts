import { isTrackId, type TrackId } from '../types/curriculum'

export interface ProgressState {
  completedLessons: string[]
  passedQuizzes: string[]
  solvedChallenges: string[]
  bookmarks: string[]
  lastLessonId: string | null
  enrolledTrack: TrackId | null
  xp: number
}

const STORAGE_KEY = 'blood-academy-progress-v1'

export const DEFAULT_PROGRESS: ProgressState = {
  completedLessons: [],
  passedQuizzes: [],
  solvedChallenges: [],
  bookmarks: [],
  lastLessonId: null,
  enrolledTrack: null,
  xp: 0,
}

export function loadProgress(): ProgressState {
  if (typeof window === 'undefined') return DEFAULT_PROGRESS
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return DEFAULT_PROGRESS
    const parsed = JSON.parse(raw) as Partial<ProgressState>
    return {
      completedLessons: Array.isArray(parsed.completedLessons) ? parsed.completedLessons : [],
      passedQuizzes: Array.isArray(parsed.passedQuizzes) ? parsed.passedQuizzes : [],
      solvedChallenges: Array.isArray(parsed.solvedChallenges) ? parsed.solvedChallenges : [],
      bookmarks: Array.isArray(parsed.bookmarks) ? parsed.bookmarks : [],
      lastLessonId: typeof parsed.lastLessonId === 'string' ? parsed.lastLessonId : null,
      enrolledTrack: isTrackId(parsed.enrolledTrack) ? parsed.enrolledTrack : null,
      xp: typeof parsed.xp === 'number' ? parsed.xp : 0,
    }
  } catch {
    return DEFAULT_PROGRESS
  }
}

export function saveProgress(state: ProgressState): void {
  if (typeof window === 'undefined') return
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // ignore quota errors
  }
}
