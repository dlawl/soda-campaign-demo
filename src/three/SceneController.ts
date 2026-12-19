import * as THREE from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { CAN_TOP_Y, createCan, type CanRig } from './createCan'
import { SpinControl } from './SpinControl'
import { FizzBurst } from './FizzBurst'
import { IngredientField, type CollectInfo } from './IngredientField'
import { RiseBubbles } from './RiseBubbles'

// 캔버스 하나, 장면 하나를 화면이 바뀌어도 계속 쓴다.
// React는 이 클래스를 한 번 만들고, 화면이 바뀔 때 메서드만 부른다.
const MAX_PIXEL_RATIO = 2
const BASE_DISTANCE = 8.2
const CAMERA_EASE = 4 // 화면이 바뀔 때 카메라가 새 자리로 옮겨 가는 빠르기
const SHAKE_DURATION = 0.6 // 초

// 화면마다 캔이 놓일 자리. 바라보는 점(lookY)을 내리면 캔이 화면 위쪽으로 올라가고,
// 거리(extra)를 늘리면 캔이 작아진다. 글자와 버튼이 놓이는 자리를 피하려고 쓴다.
export type StageLayout = 'title' | 'guide' | 'collect' | 'play' | 'opening' | 'result'
const LAYOUTS: Record<StageLayout, { lookY: number; extra: number }> = {
  title: { lookY: 0.25, extra: 0 },
  guide: { lookY: -1.05, extra: 1.6 },
  // 재료 모으기: 캔 둘레를 도는 재료가 화면 안에 다 들어오게 조금 물러난다
  collect: { lookY: 0.2, extra: 1.2 },
  play: { lookY: -0.45, extra: 0.6 },
  // 캔 따기: 캔 윗부분으로 다가가고, 위로 솟는 음료가 보이게 위쪽을 바라본다
  opening: { lookY: 1.25, extra: -0.4 },
  result: { lookY: -1.0, extra: 2.4 },
}

// 캔 따기 순서 (초): 고리가 젖혀지고 → 터지고 → 빛이 잦아든다
const TAB_OPEN_AT = 0.15
const BURST_AT = 0.45
const TAB_OPEN_ANGLE = 1.15 // 라디안, 고리 끝이 위로 들린다
const FLASH_PEAK = 9

export class SceneController {
  readonly renderer: THREE.WebGLRenderer
  readonly scene = new THREE.Scene()
  readonly camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100)
  private readonly can: CanRig
  private readonly spin: SpinControl
  private readonly container: HTMLElement
  private readonly resizeObserver: ResizeObserver
  private readonly timer = new THREE.Timer()
  private envTexture: THREE.Texture
  private baseDistance = BASE_DISTANCE
  private target = LAYOUTS.title
  private lookY = LAYOUTS.title.lookY
  private extra = LAYOUTS.title.extra
  private shakeLeft = 0
  private readonly burst = new FizzBurst()
  private readonly flash = new THREE.PointLight(0xff4fa0, 0, 6, 2)
  private openingTime = -1 // 캔 따기 연출이 시작된 뒤 지난 시간. -1이면 연출 중이 아님
  private tabAngle = 0
  private readonly mouth = new THREE.Vector3()
  private readonly field = new IngredientField()
  private readonly rise = new RiseBubbles()
  private readonly raycaster = new THREE.Raycaster()
  private readonly pointer = new THREE.Vector2()
  private onCollect: ((info: CollectInfo) => void) | null = null

  constructor(container: HTMLElement) {
    this.container = container
    this.renderer = this.createRenderer()
    container.appendChild(this.renderer.domElement)

    this.envTexture = this.createEnvironment()
    this.addLights()
    this.can = createCan(this.renderer)
    this.scene.add(this.can.root)
    this.scene.add(this.burst.points)
    this.scene.add(this.rise.root)
    // 터질 때 캔 위쪽을 분홍으로 비추는 빛. 평소에는 세기 0
    this.flash.position.set(0, CAN_TOP_Y + 0.5, 0.9)
    this.scene.add(this.flash)

    this.camera.position.set(0, 0.6, BASE_DISTANCE)
    this.placeCamera()

    this.scene.add(this.field.root)
    // 재료가 캔 안으로 다 들어가면 캔이 부르르 떤다
    this.field.onArrive = () => this.shake()

    // 재료 누르기를 끌어서 돌리기보다 먼저 등록한다.
    // 같은 요소의 이벤트는 등록한 순서로 불리므로, 재료를 맞히면 돌리기로 넘기지 않고 멈출 수 있다.
    container.addEventListener('pointerdown', this.onPick)
    // 끌기는 캔버스가 아니라 화면 전체(컨테이너)에서 받는다
    this.spin = new SpinControl(container)

    this.resizeObserver = new ResizeObserver(() => this.resize())
    this.resizeObserver.observe(container)
    this.resize()

    document.addEventListener('visibilitychange', this.onVisibility)
    this.timer.connect(document)
    this.start()
  }

  /** 화면이 바뀌면 React가 부른다. 카메라가 그 화면에 맞는 자리로 부드럽게 옮겨 간다 */
  setLayout(layout: StageLayout) {
    this.target = LAYOUTS[layout]
    // 결과 카드에서는 글자가 잘려 보이지 않게, 천천히 돌다가 이름이 정면인 각도에서 멈춘다
    this.spin.setParked(layout === 'result')
  }

  /** 타이밍 성공 때 부른다. 캔이 잠깐 부르르 떨린다 */
  shake() {
    this.shakeLeft = SHAKE_DURATION
  }

  /** 타이밍 성공 때 부른다. 캔 둘레 아래에서 탄산 방울이 올라온다 */
  riseBubbles() {
    this.rise.emit()
  }

  /** 세 번 성공하면 부른다. 고리가 젖혀지고 분홍 음료가 터져 나온다 */
  openCan() {
    this.openingTime = 0
  }

  /** 다시 하기 때 부른다. 고리를 닫고 남은 입자를 지운다 */
  resetCan() {
    this.openingTime = -1
    this.tabAngle = 0
    this.can.tabPivot.rotation.x = 0
    this.flash.intensity = 0
    this.burst.clear()
    this.rise.clear()
  }

  get ingredientTotal(): number {
    return this.field.total
  }

  /** 재료 모으기 시작: 재료 다섯 개를 띄우고, 하나 넣을 때마다 onCollect로 알려 준다 */
  startCollect(onCollect: (info: CollectInfo) => void) {
    this.onCollect = onCollect
    this.field.start()
  }

  /** 재료 모으기 끝: 남은 재료를 숨기고 더는 알리지 않는다 */
  stopCollect() {
    this.onCollect = null
    this.field.stop()
  }

  private onPick = (e: PointerEvent) => {
    if (!this.onCollect) return
    // 화면 좌표를 -1~1 범위(NDC)로 바꾼 뒤, 카메라에서 그 방향으로 광선을 쏜다
    const rect = this.renderer.domElement.getBoundingClientRect()
    this.pointer.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1)
    this.raycaster.setFromCamera(this.pointer, this.camera)
    const index = this.field.pick(this.raycaster, this.can.root)
    if (index < 0) return // 빈 곳이나 캔을 눌렀으면 그대로 끌어서 돌리기로
    const info = this.field.collect(index)
    if (!info) return
    // 재료를 맞혔으면 끌어서 돌리기는 시작하지 않는다
    e.stopImmediatePropagation()
    this.onCollect(info)
  }

  dispose() {
    this.container.removeEventListener('pointerdown', this.onPick)
    this.field.dispose()
    this.burst.dispose()
    this.rise.dispose()
    this.stop()
    document.removeEventListener('visibilitychange', this.onVisibility)
    this.resizeObserver.disconnect()
    this.spin.dispose()
    this.timer.dispose()
    this.can.dispose()
    this.envTexture.dispose()
    this.renderer.dispose()
    this.renderer.domElement.remove()
  }

  private createRenderer(): THREE.WebGLRenderer {
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO))
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.05
    renderer.setClearColor(0x000000, 0)
    return renderer
  }

  private createEnvironment(): THREE.Texture {
    // 외부 이미지 없이 three에 들어 있는 방 모양 장면으로 반사용 환경 조명을 만든다
    const pmrem = new THREE.PMREMGenerator(this.renderer)
    const room = new RoomEnvironment()
    const texture = pmrem.fromScene(room, 0.04).texture
    room.dispose()
    pmrem.dispose()
    this.scene.environment = texture
    return texture
  }

  private addLights() {
    // 환경 조명만 있으면 밋밋해서, 옆과 뒤에 색 조명을 더해 금속 가장자리를 살린다
    const key = new THREE.DirectionalLight(0xffffff, 1.6)
    key.position.set(3, 4, 5)
    const rimPink = new THREE.DirectionalLight(0xff2e88, 3.2)
    rimPink.position.set(-4, 1.5, -3)
    const rimCool = new THREE.DirectionalLight(0x7fd7ff, 1.6)
    rimCool.position.set(4, -1, -3)
    this.scene.add(key, rimPink, rimCool, new THREE.AmbientLight(0xffffff, 0.15))
  }

  private resize() {
    const { clientWidth: w, clientHeight: h } = this.container
    if (w === 0 || h === 0) return
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO))
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    // 세로 화면에서 캔이 너무 커서 제목, 버튼과 겹치지 않게 좁은 화면일수록 카메라를 뒤로 뺀다
    const aspect = w / h
    this.baseDistance = aspect < 0.8 ? BASE_DISTANCE + (0.8 - aspect) * 4 : BASE_DISTANCE
    this.camera.updateProjectionMatrix()
    this.placeCamera()
    this.burst.setViewport(h * this.renderer.getPixelRatio(), this.camera.fov)
  }

  private updateOpening(dt: number) {
    // 캔 입구 위치는 캔이 둥둥 떠도 따라가도록 매 프레임 다시 잰다
    this.can.root.updateMatrixWorld()
    this.mouth.set(0, CAN_TOP_Y + 0.03, 0)
    this.can.root.localToWorld(this.mouth)

    if (this.openingTime >= 0) {
      const before = this.openingTime
      this.openingTime += dt
      const t = this.openingTime
      if (before < BURST_AT && t >= BURST_AT) {
        this.burst.start(this.mouth)
        this.shake()
      }
      // 빛: 터지는 순간 확 밝아졌다가 1.5초 동안 잦아든다
      const sinceBurst = t - BURST_AT
      this.flash.intensity = sinceBurst < 0 ? 0 : FLASH_PEAK * Math.exp(-sinceBurst * 2.2)
      // 고리: 정해진 때가 되면 탄력 있게 젖혀진다
      const tabTarget = t >= TAB_OPEN_AT ? TAB_OPEN_ANGLE : 0
      this.tabAngle += (tabTarget - this.tabAngle) * (1 - Math.exp(-14 * dt))
      this.can.tabPivot.rotation.x = this.tabAngle
    }
    this.burst.update(dt, this.mouth)
  }

  private placeCamera() {
    this.camera.position.z = this.baseDistance + this.extra
    // 타이틀에서는 바라보는 점을 캔보다 살짝 위로 두어 캔이 화면 가운데보다 조금 아래에 놓인다
    this.camera.lookAt(0, this.lookY, 0)
  }

  private easeCamera(dt: number) {
    const k = 1 - Math.exp(-CAMERA_EASE * dt)
    this.lookY += (this.target.lookY - this.lookY) * k
    this.extra += (this.target.extra - this.extra) * k
    this.placeCamera()
  }

  private applyShake(t: number, dt: number) {
    if (this.shakeLeft <= 0) {
      this.can.root.position.x = 0
      this.can.root.scale.setScalar(1)
      return
    }
    this.shakeLeft = Math.max(0, this.shakeLeft - dt)
    const amp = this.shakeLeft / SHAKE_DURATION // 1에서 0으로 줄어든다
    this.can.root.rotation.z += Math.sin(t * 42) * 0.2 * amp
    this.can.root.position.x = Math.sin(t * 57) * 0.06 * amp
    this.can.root.scale.setScalar(1 + 0.06 * amp)
  }

  private start() {
    this.renderer.setAnimationLoop(this.tick)
  }

  private stop() {
    this.renderer.setAnimationLoop(null)
  }

  private onVisibility = () => {
    // 탭이 가려지면 그리기를 멈춰 배터리를 아낀다
    if (document.hidden) this.stop()
    else {
      this.timer.reset()
      this.start()
    }
  }

  private tick = (time: number) => {
    this.timer.update(time)
    const dt = Math.min(this.timer.getDelta(), 0.05)
    const t = this.timer.getElapsed()

    this.spin.update(dt)
    this.can.spin.rotation.y = this.spin.angle
    this.can.root.rotation.x = this.spin.tilt
    this.can.root.rotation.z = Math.sin(t * 0.7) * 0.05
    this.can.root.position.y = Math.sin(t * 1.3) * 0.07
    this.applyShake(t, dt)
    this.updateOpening(dt)
    this.field.update(dt, this.mouth) // 캔 입구 위치는 updateOpening이 방금 잰 값을 쓴다
    this.rise.update(dt, this.can.root.position) // 방울 무리가 떠오르고 흔들리는 캔을 따라간다
    this.easeCamera(dt)

    this.renderer.render(this.scene, this.camera)
  }
}
