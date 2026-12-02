// Pomodoro: chu kỳ làm việc / nghỉ ngắn / nghỉ dài. Hàm thuần, thời gian truyền vào.
import type { PomodoroConfig, PomodoroPhase, PomodoroState } from './types'

/** Trễ quá lâu (vd. máy tắt cả buổi) thì dừng pomodoro thay vì tiếp tục chu kỳ cũ. */
export const POMODORO_STALE_MS = 60 * 60_000

export const POMODORO_PHASE_LABELS: Record<PomodoroPhase, string> = {
  work: 'Làm việc',
  shortBreak: 'Nghỉ ngắn',
  longBreak: 'Nghỉ dài'
}

export function phaseDurationMs(phase: PomodoroPhase, config: PomodoroConfig): number {
  const minutes =
    phase === 'work' ? config.workMinutes : phase === 'shortBreak' ? config.shortBreakMinutes : config.longBreakMinutes
  return minutes * 60_000
}

export function startPomodoro(now: number, config: PomodoroConfig): PomodoroState {
  return { phase: 'work', startedAt: now, endsAt: now + phaseDurationMs('work', config), completedWork: 0 }
}

export type PomodoroAdvance =
  | { kind: 'running' }
  | { kind: 'next'; finished: PomodoroPhase; state: PomodoroState }
  /** Đã lỡ quá lâu: nên dừng hẳn. */
  | { kind: 'stale' }

export function advancePomodoro(state: PomodoroState, now: number, config: PomodoroConfig): PomodoroAdvance {
  if (now < state.endsAt) return { kind: 'running' }
  if (now - state.endsAt > POMODORO_STALE_MS) return { kind: 'stale' }

  let phase: PomodoroPhase
  let completedWork = state.completedWork
  if (state.phase === 'work') {
    completedWork += 1
    phase = completedWork % config.cyclesBeforeLongBreak === 0 ? 'longBreak' : 'shortBreak'
  } else {
    phase = 'work'
    if (state.phase === 'longBreak') completedWork = 0
  }
  // Pha mới bắt đầu từ bây giờ (không cộng dồn độ trễ).
  return {
    kind: 'next',
    finished: state.phase,
    state: { phase, startedAt: now, endsAt: now + phaseDurationMs(phase, config), completedWork }
  }
}

/** Câu nhân vật nói khi chuyển pha. */
export function pomodoroMessage(next: PomodoroState, config: PomodoroConfig): string {
  switch (next.phase) {
    case 'shortBreak':
      return `Xong một phiên rồi! Nghỉ ${config.shortBreakMinutes} phút nhé.`
    case 'longBreak':
      return `Giỏi quá, xong ${config.cyclesBeforeLongBreak} phiên! Nghỉ dài ${config.longBreakMinutes} phút nào.`
    case 'work':
      return `Hết giờ nghỉ, quay lại làm việc ${config.workMinutes} phút thôi!`
  }
}
