import * as THREE from 'three'
import { CAN_RADIUS } from './createCan'
import { createSingleBubbleTexture } from './ingredients'

// 타이밍을 맞힐 때마다 캔 둘레 아래쪽에서 탄산 방울이 보글보글 올라오다 사라진다.
// 방울 그림은 재료 모으기의 탄산 방울과 같은 그림을 Sprite(늘 정면을 보는 판)에 붙여 쓴다.
// Sprite는 하나마다 따로 그려지므로, 미리 정한 수(POOL)만 만들어 두고 돌려 쓴다.

const POOL = 24 // 한꺼번에 떠 있을 수 있는 방울 수
const PER_HIT = 14 // 한 번 맞힐 때 올라오는 방울 수
const EMIT_SPAN = 0.4 // 한 번에 다 나오지 않고 이 시간(초) 동안 차례로 나온다
const START_Y = -0.85 // 캔 몸통 아래쪽에서 출발
const RING_MIN = CAN_RADIUS + 0.08 // 캔 표면에서 조금 떨어진 곳부터
const RING_MAX = CAN_RADIUS + 0.38
const SPEED_MIN = 1.0 // 초당 올라가는 거리
const SPEED_MAX = 1.6
const LIFE_MIN = 1.2 // 초
const LIFE_MAX = 1.8
const SIZE_MIN = 0.07
const SIZE_MAX = 0.17
const FADE_IN = 0.15 // 초
const FADE_OUT_FROM = 0.6 // 수명의 60%가 지나면 흐려지기 시작
const WOBBLE = 0.05 // 좌우로 살랑이는 폭

type Bubble = {
  sprite: THREE.Sprite
  active: boolean
  delay: number
  age: number
  life: number
  angle: number
  radius: number
  speed: number
  size: number
  phase: number
}

const between = (min: number, max: number) => min + Math.random() * (max - min)

export class RiseBubbles {
  readonly root = new THREE.Group()
  private readonly texture = createSingleBubbleTexture()
  private readonly bubbles: Bubble[] = []

  constructor() {
    for (let i = 0; i < POOL; i++) {
      // 방울마다 투명도를 따로 바꾸므로 재질은 하나씩, 그림(텍스처)은 모두 함께 쓴다
      const material = new THREE.SpriteMaterial({
        map: this.texture,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      })
      const sprite = new THREE.Sprite(material)
      sprite.visible = false
      this.root.add(sprite)
      this.bubbles.push({
        sprite,
        active: false,
        delay: 0,
        age: 0,
        life: 1,
        angle: 0,
        radius: 0,
        speed: 0,
        size: 0,
        phase: 0,
      })
    }
  }

  /** 맞힐 때마다 부른다. 쉬고 있는 방울 중 PER_HIT개를 캔 둘레 아래에서 출발시킨다 */
  emit() {
    let started = 0
    for (const b of this.bubbles) {
      if (started >= PER_HIT) break
      if (b.active) continue
      b.active = true
      b.delay = (started / PER_HIT) * EMIT_SPAN
      b.age = 0
      b.life = between(LIFE_MIN, LIFE_MAX)
      b.angle = Math.random() * Math.PI * 2
      b.radius = between(RING_MIN, RING_MAX)
      b.speed = between(SPEED_MIN, SPEED_MAX)
      b.size = between(SIZE_MIN, SIZE_MAX)
      b.phase = Math.random() * Math.PI * 2
      started++
    }
  }

  /** 떠 있는 방울을 모두 지운다 (다시 하기 때) */
  clear() {
    for (const b of this.bubbles) {
      b.active = false
      b.sprite.visible = false
    }
  }

  /** 매 프레임 부른다. anchor는 캔이 떠오르고 흔들리는 위치로, 방울 무리가 캔을 따라가게 한다 */
  update(dt: number, anchor: THREE.Vector3) {
    this.root.position.set(anchor.x, anchor.y, anchor.z)
    for (const b of this.bubbles) {
      if (!b.active) continue
      if (b.delay > 0) {
        b.delay -= dt
        continue
      }
      b.age += dt
      if (b.age >= b.life) {
        b.active = false
        b.sprite.visible = false
        continue
      }
      this.place(b)
    }
  }

  private place(b: Bubble) {
    const wobble = Math.sin(b.age * 6 + b.phase) * WOBBLE
    b.sprite.visible = true
    b.sprite.position.set(
      Math.cos(b.angle) * b.radius + wobble,
      START_Y + b.speed * b.age,
      Math.sin(b.angle) * b.radius,
    )
    // 올라가면서 조금씩 커진다 (물속 방울처럼)
    b.sprite.scale.setScalar(b.size * (1 + b.age * 0.35))
    const t = b.age / b.life
    const fadeIn = Math.min(1, b.age / FADE_IN)
    const fadeOut = t < FADE_OUT_FROM ? 1 : 1 - (t - FADE_OUT_FROM) / (1 - FADE_OUT_FROM)
    b.sprite.material.opacity = fadeIn * fadeOut
  }

  dispose() {
    for (const b of this.bubbles) b.sprite.material.dispose()
    this.texture.dispose()
  }
}
