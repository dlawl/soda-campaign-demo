// 제스처 라이브러리 없이 Pointer Events로 만든 "끌어서 돌리기".
// 끄는 동안에는 손가락을 그대로 따라가고, 손을 떼면 그때의 속도로 계속 돌다가
// 서서히 느려져 기본 회전 속도로 돌아간다.

const DRAG_SENSITIVITY = 0.012 // 1px 끌 때 몇 라디안 도는지
const IDLE_SPEED = 0.45 // 아무도 안 만질 때의 회전 속도 (라디안/초)
const SETTLE_RATE = 1.6 // 손을 뗀 뒤 기본 속도로 돌아가는 빠르기
const MAX_SPEED = 18
const MAX_TILT = 0.35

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

  update(dt: number) {
    if (this.dragging) return
    // 지수 감쇠: 프레임 속도가 달라도 같은 빠르기로 느려진다
    const k = 1 - Math.exp(-SETTLE_RATE * dt)
    this.velocity += (IDLE_SPEED - this.velocity) * k
    this.angle += this.velocity * dt
    this.tilt += (0 - this.tilt) * (1 - Math.exp(-4 * dt))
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
    this.dragging = false
    this.pointerId = -1
    if (this.target.hasPointerCapture(e.pointerId)) this.target.releasePointerCapture(e.pointerId)
  }
}
