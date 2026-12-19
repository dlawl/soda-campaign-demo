import * as THREE from 'three'
import { createIngredients, disposeObject, type IngredientMesh } from './ingredients'

// 캔 둘레를 천천히 도는 재료 다섯 개.
// 누르면(Raycaster) 캔 입구로 빨려 들어가고, 다 들어가면 사라진다.

type State = 'hidden' | 'floating' | 'flying' | 'gone'

type Item = {
  mesh: IngredientMesh
  proxy: THREE.Mesh // 누르기 판정용 큰 투명 공. 손가락으로도 쉽게 맞힌다
  state: State
  phase: number // 둘레의 출발 각도
  height: number
  appear: number // 나타나는 애니메이션 진행 (0~1)
  fly: number // 빨려 들어가는 애니메이션 진행 (0~1)
  from: THREE.Vector3
}

const ORBIT_X = 1.0 // 좌우로 도는 반지름 (휴대폰 세로 화면 폭에 맞춤)
const ORBIT_Z = 1.25 // 앞뒤로 도는 반지름
const ORBIT_SPEED = 0.32 // 라디안/초
const HEIGHTS = [1.3, 0.15, 0.85, -0.65, -0.1]
const HIT_RADIUS = 0.42
const FLY_SECONDS = 0.55
const APPEAR_SECONDS = 0.45
const APPEAR_STAGGER = 0.1

export type CollectInfo = { name: string; count: number; total: number }

export class IngredientField {
  readonly root = new THREE.Group()
  /** 재료 하나가 캔 안으로 다 들어갔을 때 */
  onArrive: (() => void) | null = null
  private readonly items: Item[]
  private readonly proxyGeometry = new THREE.SphereGeometry(HIT_RADIUS, 12, 8)
  private readonly proxyMaterial = new THREE.MeshBasicMaterial()
  private clock = 0

  constructor() {
    this.items = createIngredients().map((mesh, i, all) => {
      const proxy = new THREE.Mesh(this.proxyGeometry, this.proxyMaterial)
      proxy.visible = false // 그리지는 않지만 Raycaster는 맞힐 수 있다
      mesh.object.add(proxy)
      mesh.object.visible = false
      this.root.add(mesh.object)
      return {
        mesh,
        proxy,
        state: 'hidden' as State,
        phase: (i / all.length) * Math.PI * 2,
        height: HEIGHTS[i % HEIGHTS.length],
        appear: 0,
        fly: 0,
        from: new THREE.Vector3(),
      }
    })
  }

  get total(): number {
    return this.items.length
  }

  /** 모든 재료를 다시 띄운다 (재료 모으기 화면에 들어올 때) */
  start() {
    this.clock = 0
    this.items.forEach((item, i) => {
      item.state = 'floating'
      item.appear = -i * APPEAR_STAGGER // 하나씩 차례로 나타나게 조금씩 늦춘다
      item.fly = 0
      item.mesh.object.visible = true
      item.mesh.object.scale.setScalar(0)
    })
  }

  /** 남은 재료를 모두 숨긴다 (다른 화면으로 갈 때) */
  stop() {
    for (const item of this.items) {
      item.state = 'hidden'
      item.mesh.object.visible = false
    }
  }

  /** 광선이 맞힌 재료의 번호. 캔(occluder) 뒤에 가려진 재료는 맞히지 않는다 */
  pick(raycaster: THREE.Raycaster, occluder: THREE.Object3D): number {
    const targets = this.items.filter((it) => it.state === 'floating').map((it) => it.proxy)
    if (targets.length === 0) return -1
    const first = raycaster.intersectObjects([...targets, occluder], true)[0]
    if (!first) return -1
    return this.items.findIndex((it) => it.proxy === first.object)
  }

  /** i번 재료를 캔으로 보낸다. 몇 개째인지 알려 준다 */
  collect(i: number): CollectInfo | null {
    const item = this.items[i]
    if (!item || item.state !== 'floating') return null
    item.state = 'flying'
    item.fly = 0
    item.from.copy(item.mesh.object.position)
    const count = this.items.filter((it) => it.state === 'flying' || it.state === 'gone').length
    return { name: item.mesh.name, count, total: this.items.length }
  }

  update(dt: number, mouth: THREE.Vector3) {
    this.clock += dt
    for (const item of this.items) {
      if (item.state === 'floating') this.float(item, dt)
      else if (item.state === 'flying') this.flyIn(item, dt, mouth)
    }
  }

  dispose() {
    for (const item of this.items) disposeObject(item.mesh.object)
    this.proxyGeometry.dispose()
    this.proxyMaterial.dispose()
  }

  private float(item: Item, dt: number) {
    const obj = item.mesh.object
    item.appear = Math.min(1, item.appear + dt / APPEAR_SECONDS)
    obj.scale.setScalar(easeOutBack(Math.max(0, item.appear)))

    const angle = item.phase + this.clock * ORBIT_SPEED
    obj.position.set(
      Math.cos(angle) * ORBIT_X,
      item.height + Math.sin(this.clock * 1.4 + item.phase) * 0.12,
      Math.sin(angle) * ORBIT_Z,
    )
    obj.rotation.y += dt * 0.9
    obj.rotation.x = Math.sin(this.clock * 0.8 + item.phase) * 0.4
  }

  private flyIn(item: Item, dt: number, mouth: THREE.Vector3) {
    const obj = item.mesh.object
    item.fly = Math.min(1, item.fly + dt / FLY_SECONDS)
    const p = item.fly * item.fly * item.fly // 처음엔 천천히, 끝에 빨려 들어가듯 빠르게
    obj.position.lerpVectors(item.from, mouth, p)
    obj.position.y += Math.sin(item.fly * Math.PI) * 0.5 // 위로 살짝 포물선을 그리며
    obj.scale.setScalar(1 - 0.85 * p)
    obj.rotation.y += dt * 8
    if (item.fly >= 1) {
      item.state = 'gone'
      obj.visible = false
      this.onArrive?.()
    }
  }
}

/** 튀어나오듯 1을 살짝 넘었다가 1로 돌아오는 곡선 (0 → 1) */
function easeOutBack(t: number): number {
  const c1 = 1.70158
  const c3 = c1 + 1
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2)
}
