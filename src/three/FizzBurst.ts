import * as THREE from 'three'

// 캔을 딸 때 위로 터져 나오는 분홍 음료와 반짝이 입자.
// 입자 하나하나를 메시로 만들면 무거워서, 점 여러 개를 한 번에 그리는 Points 하나로 만든다.
// 위치와 속도는 CPU에서 계산하고, 점 모양(둥근 빛, 십자 반짝이)은 셰이더가 그린다.

const COUNT = 520 // 휴대폰에서도 끊기지 않을 만큼만 (점 520개는 한 번에 그려서 가볍다)
const EMIT_SECONDS = 1.3
const SPAWN_PER_SECOND = 520
const DROP_GRAVITY = -9
const SPARK_GRAVITY = -2.2
const DRAG = 0.6

const DROP_COLORS = [new THREE.Color('#ff2e88'), new THREE.Color('#ff4fa0'), new THREE.Color('#ff8cc0')]
const SPARK_COLORS = [new THREE.Color('#ffffff'), new THREE.Color('#ffd6ea'), new THREE.Color('#ffb3d6')]

const vertexShader = /* glsl */ `
  attribute float aSize;
  attribute float aAlpha;
  attribute float aKind;
  attribute vec3 aColor;
  uniform float uScale;
  varying float vAlpha;
  varying float vKind;
  varying vec3 vColor;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    // 멀리 있는 점일수록 작게 (원근)
    gl_PointSize = aSize * uScale / -mv.z;
    vAlpha = aAlpha;
    vKind = aKind;
    vColor = aColor;
  }
`

const fragmentShader = /* glsl */ `
  varying float vAlpha;
  varying float vKind;
  varying vec3 vColor;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = length(c);
    if (d > 0.5) discard;
    // 가운데가 밝고 가장자리로 갈수록 흐려지는 둥근 빛
    float glow = pow(1.0 - d * 2.0, 1.6);
    // 반짝이는 가로세로 빛줄기를 더한다 (kind 1)
    float rays = (max(0.0, 1.0 - abs(c.x) * 18.0) + max(0.0, 1.0 - abs(c.y) * 18.0)) * (1.0 - d * 2.0);
    float shape = glow + rays * vKind;
    // 캔버스가 투명이라, 알파를 1로 두면 점 둘레가 불투명해져 뒤 배경이 검게 가려진다.
    // 빛이 있는 만큼만 불투명하게 해서 배경 위에 빛만 더해지게 한다.
    float a = clamp(shape * vAlpha, 0.0, 1.0);
    gl_FragColor = vec4(vColor * shape * vAlpha, a);
  }
`

export class FizzBurst {
  readonly points: THREE.Points
  private readonly geometry = new THREE.BufferGeometry()
  private readonly material: THREE.ShaderMaterial
  private readonly pos = new Float32Array(COUNT * 3)
  private readonly vel = new Float32Array(COUNT * 3)
  private readonly life = new Float32Array(COUNT) // 남은 시간 (0이면 쉬는 입자)
  private readonly maxLife = new Float32Array(COUNT)
  private readonly baseSize = new Float32Array(COUNT)
  private readonly seed = new Float32Array(COUNT)
  private readonly size = new Float32Array(COUNT)
  private readonly alpha = new Float32Array(COUNT)
  private readonly kind = new Float32Array(COUNT)
  private readonly color = new Float32Array(COUNT * 3)
  private readonly origin = new THREE.Vector3()
  private emitLeft = 0
  private spawnDebt = 0
  private clock = 0

  constructor() {
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.pos, 3))
    this.geometry.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1))
    this.geometry.setAttribute('aAlpha', new THREE.BufferAttribute(this.alpha, 1))
    this.geometry.setAttribute('aKind', new THREE.BufferAttribute(this.kind, 1))
    this.geometry.setAttribute('aColor', new THREE.BufferAttribute(this.color, 3))
    this.material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: { uScale: { value: 400 } },
      transparent: true,
      depthWrite: false,
      // 겹칠수록 더 밝아지는 덧셈 섞기: 빛나는 느낌이 난다
      blending: THREE.AdditiveBlending,
    })
    this.points = new THREE.Points(this.geometry, this.material)
    // 입자가 화면 밖 계산 때문에 통째로 숨겨지지 않게 한다
    this.points.frustumCulled = false
  }

  /** 화면 높이가 바뀌면 점 크기 기준도 바꾼다 */
  setViewport(heightPx: number, fovDeg: number) {
    this.material.uniforms.uScale.value = heightPx / (2 * Math.tan(THREE.MathUtils.degToRad(fovDeg) / 2))
  }

  /** origin(캔 입구)에서 터뜨리기 시작한다 */
  start(origin: THREE.Vector3) {
    this.origin.copy(origin)
    this.emitLeft = EMIT_SECONDS
    this.spawnDebt = 40 // 처음에 한 번에 확 터지게
  }

  /** 다시 하기 때 남은 입자를 모두 지운다 */
  clear() {
    this.emitLeft = 0
    this.life.fill(0)
    this.alpha.fill(0)
    this.markDirty()
  }

  update(dt: number, origin: THREE.Vector3) {
    this.clock += dt
    this.origin.copy(origin)
    if (this.emitLeft > 0) {
      // 처음엔 세게, 점점 약하게 뿜는다
      const strength = this.emitLeft / EMIT_SECONDS
      this.spawnDebt += SPAWN_PER_SECOND * strength * dt
      this.emitLeft = Math.max(0, this.emitLeft - dt)
      this.spawnDebt = this.spawnMany(this.spawnDebt, strength)
    }
    for (let i = 0; i < COUNT; i++) this.step(i, dt)
    this.markDirty()
  }

  dispose() {
    this.geometry.dispose()
    this.material.dispose()
  }

  private spawnMany(debt: number, strength: number): number {
    let left = debt
    for (let i = 0; i < COUNT && left >= 1; i++) {
      if (this.life[i] > 0) continue
      this.spawn(i, strength)
      left -= 1
    }
    return Math.min(left, 1)
  }

  private spawn(i: number, strength: number) {
    const isSpark = Math.random() < 0.38
    const angle = Math.random() * Math.PI * 2
    const spread = isSpark ? 1 + Math.random() * 1.8 : 0.3 + Math.random() * 1.3
    const up = isSpark ? 2.5 + Math.random() * 3 : (4.2 + Math.random() * 3.2) * (0.75 + 0.25 * strength)
    const j = i * 3
    this.pos[j] = this.origin.x + Math.cos(angle) * 0.08
    this.pos[j + 1] = this.origin.y
    this.pos[j + 2] = this.origin.z + Math.sin(angle) * 0.08
    this.vel[j] = Math.cos(angle) * spread
    this.vel[j + 1] = up
    this.vel[j + 2] = Math.sin(angle) * spread
    this.maxLife[i] = isSpark ? 0.9 + Math.random() * 0.8 : 1.0 + Math.random() * 0.7
    this.life[i] = this.maxLife[i]
    this.kind[i] = isSpark ? 1 : 0
    this.baseSize[i] = isSpark ? 0.1 + Math.random() * 0.12 : 0.16 + Math.random() * 0.18
    this.seed[i] = Math.random() * 100
    const palette = isSpark ? SPARK_COLORS : DROP_COLORS
    const c = palette[Math.floor(Math.random() * palette.length)]
    // 덧셈 섞기라 조금 밝게 넣어 빛나 보이게 한다
    const boost = isSpark ? 1.5 : 1.4
    this.color[j] = c.r * boost
    this.color[j + 1] = c.g * boost
    this.color[j + 2] = c.b * boost
  }

  private step(i: number, dt: number) {
    if (this.life[i] <= 0) {
      this.alpha[i] = 0
      return
    }
    this.life[i] = Math.max(0, this.life[i] - dt)
    const j = i * 3
    const isSpark = this.kind[i] === 1
    const drag = Math.exp(-DRAG * dt)
    this.vel[j] *= drag
    this.vel[j + 2] *= drag
    this.vel[j + 1] += (isSpark ? SPARK_GRAVITY : DROP_GRAVITY) * dt
    this.pos[j] += this.vel[j] * dt
    this.pos[j + 1] += this.vel[j + 1] * dt
    this.pos[j + 2] += this.vel[j + 2] * dt

    const t = this.life[i] / this.maxLife[i] // 1에서 0으로
    const fade = Math.min(1, t / 0.35) // 끝 35% 동안 사라진다
    const twinkle = isSpark ? 0.45 + 0.55 * Math.abs(Math.sin(this.clock * 22 + this.seed[i])) : 1
    this.alpha[i] = fade * twinkle
    this.size[i] = this.baseSize[i] * (isSpark ? 1 : 0.7 + 0.3 * t)
  }

  private markDirty() {
    for (const name of ['position', 'aSize', 'aAlpha', 'aKind', 'aColor']) {
      this.geometry.getAttribute(name).needsUpdate = true
    }
  }
}
