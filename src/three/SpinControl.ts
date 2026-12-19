// 제스처 라이브러리 없이 Pointer Events로 만든 "끌어서 돌리기".
// 끄는 동안에는 손가락을 그대로 따라가고, 손을 떼면 그때의 속도로 계속 돌다가
// 서서히 느려져 기본 회전 속도로 돌아간다.

const DRAG_SENSITIVITY = 0.012 // 1px 끌 때 몇 라디안 도는지
const IDLE_SPEED = 0.45 // 아무도 안 만질 때의 회전 속도 (라디안/초)
const SETTLE_RATE = 1.6 // 손을 뗀 뒤 기본 속도로 돌아가는 빠르기
const MAX_SPEED = 18
const MAX_TILT = 0.35

// 멈추기(park): 라벨의 FIZZLARK 글자는 둘레 1/4, 3/4 자리에 있어서
// 회전 각도가 π/2 + kπ일 때 글자가 정면에 온다.
const FRONT_OFFSET = Math.PI / 2
const PARK_MIN_TURN = 0.3 // 멈추기 전에 적어도 이만큼은 더 돈다 (갑자기 서지 않게)
const PARK_MAX_SPEED = 1.1 // 멈추러 갈 때의 최고 속도 (라디안/초)
const PARK_SLOWDOWN = 1.3 // 목표에 가까울수록 이 비율로 느려진다
const PARK_DONE = 0.002

export class SpinControl {
  angle = 0
  tilt = 0
  private velocity = IDLE_SPEED
  private dragging = false
  private pointerId = -1
  private lastX = 0
  private lastY = 0
  private lastTime = 0
  private readonly target: HTMLElement

  constructor(target: HTMLElement) {
    this.target = target
    target.addEventListener('pointerdown', this.onDown)
    target.addEventListener('pointermove', this.onMove)
    target.addEventListener('pointerup', this.onUp)
    target.addEventListener('pointercancel', this.onUp)
  }

  enabled = true
  private parked = false
  private parkTarget: number | null = null

  /** 켜면 천천히 돌다가 글자가 정면인 각도에서 멈춘다. 끄면 다시 계속 돈다 */
  setParked(parked: boolean) {
    this.parked = parked
    this.parkTarget = null
  }

  update(dt: number) {
    if (this.dragging) return
    if (this.parked) {
      this.updatePark(dt)
      return
    }
    // 지수 감쇠: 프레임 속도가 달라도 같은 빠르기로 느려진다
    const k = 1 - Math.exp(-SETTLE_RATE * dt)
    this.velocity += (IDLE_SPEED - this.velocity) * k
    this.angle += this.velocity * dt
    this.tilt += (0 - this.tilt) * (1 - Math.exp(-4 * dt))
  }

  private updatePark(dt: number) {
    this.tilt += (0 - this.tilt) * (1 - Math.exp(-4 * dt))
    if (this.parkTarget === null) {
      // 지금 도는 방향으로 가장 가까운 정면 각도를 고른다
      const dir = this.velocity < 0 ? -1 : 1
      this.parkTarget = nextFrontAngle(this.angle, dir)
    }
    const remaining = this.parkTarget - this.angle
    if (Math.abs(remaining) < PARK_DONE) {
      this.angle = this.parkTarget
      this.velocity = 0
      return
    }
    // 목표까지 남은 각도에 비례한 속도: 멀면 일정하게, 가까워질수록 서서히 느려진다
    const desired = Math.sign(remaining) * Math.min(PARK_MAX_SPEED, Math.abs(remaining) * PARK_SLOWDOWN)
    this.velocity += (desired - this.velocity) * (1 - Math.exp(-SETTLE_RATE * 2 * dt))
    const step = this.velocity * dt
    // 목표를 지나치지 않게 한다
    this.angle = Math.abs(step) >= Math.abs(remaining) ? this.parkTarget : this.angle + step
  }

  dispose() {
    this.target.removeEventListener('pointerdown', this.onDown)
    this.target.removeEventListener('pointermove', this.onMove)
    this.target.removeEventListener('pointerup', this.onUp)
    this.target.removeEventListener('pointercancel', this.onUp)
  }

  private onDown = (e: PointerEvent) => {
    if (!this.enabled || this.dragging) return
    this.dragging = true
    this.pointerId = e.pointerId
    this.lastX = e.clientX
    this.lastY = e.clientY
    this.lastTime = performance.now()
    this.velocity = 0
    this.target.setPointerCapture(e.pointerId)
  }

  private onMove = (e: PointerEvent) => {
    if (!this.dragging || e.pointerId !== this.pointerId) return
    const now = performance.now()
    const dt = Math.max((now - this.lastTime) / 1000, 1 / 240)
    const delta = (e.clientX - this.lastX) * DRAG_SENSITIVITY
    this.angle += delta
    // 최근 움직임에 무게를 둔 속도: 손을 뗄 때 이 속도로 이어서 돈다
    const instant = Math.max(-MAX_SPEED, Math.min(MAX_SPEED, delta / dt))
    this.velocity = this.velocity * 0.6 + instant * 0.4
    const tiltDelta = (e.clientY - this.lastY) * DRAG_SENSITIVITY * 0.5
    this.tilt = Math.max(-MAX_TILT, Math.min(MAX_TILT, this.tilt + tiltDelta))
    this.lastX = e.clientX
    this.lastY = e.clientY
    this.lastTime = now
  }

  private onUp = (e: PointerEvent) => {
    if (e.pointerId !== this.pointerId) return
    // 손가락을 멈춘 채 떼면 돌지 않게: 마지막 움직임이 오래됐으면 속도를 버린다
    if (performance.now() - this.lastTime > 80) this.velocity = 0
    // 멈춘 캔을 손으로 돌렸으면, 손을 뗀 뒤 다시 정면 각도를 찾아 멈춘다
    this.parkTarget = null
    this.dragging = false
    this.pointerId = -1
    if (this.target.hasPointerCapture(e.pointerId)) this.target.releasePointerCapture(e.pointerId)
  }
}

/** dir 방향으로 적어도 PARK_MIN_TURN만큼 더 간 뒤 처음 만나는 정면 각도 */
export function nextFrontAngle(angle: number, dir: 1 | -1): number {
  if (dir > 0) return FRONT_OFFSET + Math.ceil((angle + PARK_MIN_TURN - FRONT_OFFSET) / Math.PI) * Math.PI
  return FRONT_OFFSET + Math.floor((angle - PARK_MIN_TURN - FRONT_OFFSET) / Math.PI) * Math.PI
}
