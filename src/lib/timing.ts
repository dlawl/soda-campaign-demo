// 타이밍 맞추기의 규칙. 화면과 떨어뜨려 두어 숫자만 바꾸면 난이도가 바뀐다.

export const TOTAL_CHANCES = 5
export const HITS_TO_PASS = 3
export const ZONE_HALF = 0.12 // 가운데 성공 구간의 절반 너비 (게이지 전체 = 1)

const BASE_SPEED = 0.55 // 초당 왕복 횟수
const SPEED_STEP = 0.07 // 기회가 지날수록 조금씩 빨라진다

export type Shot = 'hit' | 'miss'
export type Verdict = 'pass' | 'fail' | 'continue'

/** 시간(초)에 따른 표시 위치. 0(왼쪽 끝)과 1(오른쪽 끝) 사이를 같은 빠르기로 오간다 */
export function markerPosition(seconds: number, chanceIndex: number): number {
  const speed = BASE_SPEED + chanceIndex * SPEED_STEP
  const phase = (seconds * speed) % 1
  return phase < 0.5 ? phase * 2 : 2 - phase * 2
}

export function judge(position: number): Shot {
  return Math.abs(position - 0.5) <= ZONE_HALF ? 'hit' : 'miss'
}

/** 세 번 맞히면 통과, 남은 기회로 세 번을 못 채우면 바로 실패 */
export function verdictOf(shots: readonly Shot[]): Verdict {
  const hits = shots.filter((s) => s === 'hit').length
  if (hits >= HITS_TO_PASS) return 'pass'
  const left = TOTAL_CHANCES - shots.length
  if (hits + left < HITS_TO_PASS) return 'fail'
  return 'continue'
}
