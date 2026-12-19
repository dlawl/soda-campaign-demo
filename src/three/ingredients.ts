import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

// 재료 다섯 개를 모델 파일 없이 기본 도형으로 만든다.
// 레몬, 자몽 조각은 얇은 원기둥 + 캔버스에 그린 단면 그림, 얼음은 둥근 상자,
// 탄산 방울은 공, 민트 잎은 잎 모양을 그려 두께를 준 것이다.

export type IngredientMesh = {
  name: string
  object: THREE.Object3D
}

const SLICE_RADIUS = 0.34

/** 귤 종류 단면 그림: 껍질, 흰 속껍질, 과육 조각 여덟 개 */
function citrusTexture(peel: string, flesh: string, fleshDeep: string): THREE.CanvasTexture {
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('2D 캔버스를 만들 수 없습니다')
  const c = size / 2
  ctx.fillStyle = peel
  ctx.beginPath()
  ctx.arc(c, c, c, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#fff8e6'
  ctx.beginPath()
  ctx.arc(c, c, c * 0.88, 0, Math.PI * 2)
  ctx.fill()

  const segments = 8
  for (let i = 0; i < segments; i++) {
    const a0 = (i / segments) * Math.PI * 2 + 0.06
    const a1 = ((i + 1) / segments) * Math.PI * 2 - 0.06
    const grad = ctx.createRadialGradient(c, c, c * 0.1, c, c, c * 0.8)
    grad.addColorStop(0, flesh)
    grad.addColorStop(1, fleshDeep)
    ctx.fillStyle = grad
    ctx.beginPath()
    ctx.moveTo(c + Math.cos((a0 + a1) / 2) * c * 0.1, c + Math.sin((a0 + a1) / 2) * c * 0.1)
    ctx.arc(c, c, c * 0.8, a0, a1)
    ctx.closePath()
    ctx.fill()
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

function createSlice(name: string, peel: string, flesh: string, fleshDeep: string): IngredientMesh {
  const face = new THREE.MeshStandardMaterial({ map: citrusTexture(peel, flesh, fleshDeep), roughness: 0.45 })
  const side = new THREE.MeshStandardMaterial({ color: peel, roughness: 0.6 })
  // 원기둥의 재질 순서: 옆면, 윗면, 아랫면
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(SLICE_RADIUS, SLICE_RADIUS, 0.07, 40), [side, face, face])
  mesh.rotation.x = Math.PI / 2 // 단면이 카메라 쪽을 보게 세운다
  const group = new THREE.Group()
  group.add(mesh)
  return { name, object: group }
}

// 얼음 면 그림에 넣을 금 간 선(꺾은선)과 공기 방울. 매번 같은 모양이 나오게 자리를 정해 둔다
const ICE_CRACKS: ReadonlyArray<ReadonlyArray<readonly [number, number]>> = [
  [[0.58, 0.3], [0.5, 0.46], [0.6, 0.58], [0.52, 0.76]],
  [[0.5, 0.46], [0.34, 0.52]],
  [[0.6, 0.58], [0.74, 0.64]],
]
const ICE_BUBBLES: ReadonlyArray<readonly [number, number, number]> = [
  [0.3, 0.7, 0.055],
  [0.42, 0.8, 0.035],
  [0.74, 0.32, 0.045],
]

/** 얼음 한 면 그림: 가운데가 밝은 하늘색, 둘레는 서리 낀 흰 띠, 금 간 선, 공기 방울, 왼쪽 위 반사 */
function iceTexture(): THREE.CanvasTexture {
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('2D 캔버스를 만들 수 없습니다')
  const s = (v: number) => v * size

  // 바탕: 가운데 밝고 가장자리로 갈수록 진한 하늘색
  const base = ctx.createRadialGradient(s(0.45), s(0.45), s(0.05), s(0.5), s(0.5), s(0.72))
  base.addColorStop(0, '#bfeaff')
  base.addColorStop(0.55, '#6cc4f5')
  base.addColorStop(1, '#2f8fd8')
  ctx.fillStyle = base
  ctx.fillRect(0, 0, size, size)

  // 둘레의 서리 띠: 가장자리가 하얗게 얼어 있는 느낌
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)'
  ctx.lineWidth = s(0.08)
  ctx.strokeRect(s(0.04), s(0.04), s(0.92), s(0.92))

  // 금 간 선: 작은 화면에서도 보이게 굵게
  ctx.strokeStyle = '#ffffff'
  ctx.lineWidth = s(0.03)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  for (const crack of ICE_CRACKS) {
    ctx.beginPath()
    crack.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(s(x), s(y)) : ctx.lineTo(s(x), s(y))))
    ctx.stroke()
  }

  // 갇힌 공기 방울: 흰 테두리 동그라미
  ctx.lineWidth = s(0.022)
  for (const [x, y, r] of ICE_BUBBLES) {
    ctx.beginPath()
    ctx.arc(s(x), s(y), s(r), 0, Math.PI * 2)
    ctx.stroke()
  }

  // 왼쪽 위 반사: 만화처럼 굵은 흰 사선 두 줄
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)'
  ctx.beginPath()
  ctx.moveTo(s(0.14), s(0.36))
  ctx.lineTo(s(0.36), s(0.14))
  ctx.lineTo(s(0.44), s(0.14))
  ctx.lineTo(s(0.14), s(0.44))
  ctx.closePath()
  ctx.fill()
  ctx.beginPath()
  ctx.moveTo(s(0.14), s(0.52))
  ctx.lineTo(s(0.52), s(0.14))
  ctx.lineTo(s(0.56), s(0.14))
  ctx.lineTo(s(0.14), s(0.56))
  ctx.closePath()
  ctx.fill()

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

function createIce(): IngredientMesh {
  // 얼음은 작고 계속 움직여서 진짜 굴절은 휴대폰에서 거의 안 보인다. 또 굴절 재질은 3D 장면만 비추므로
  // CSS로 깐 배경 자리가 엉뚱하게 비친다. 그래서 금, 공기 방울, 반사를 그린 그림을 입혀 한눈에 얼음으로 보이게 한다
  const map = iceTexture()
  const material = new THREE.MeshStandardMaterial({
    map,
    // 어두운 배경과 조명 때문에 회색으로 가라앉지 않게, 그림 색을 스스로 조금 빛나게 한다
    emissive: 0xffffff,
    emissiveMap: map,
    emissiveIntensity: 0.25,
    roughness: 0.3,
    metalness: 0,
    // 주변 반사가 너무 세면 그림이 하얗게 날아가므로 줄인다
    envMapIntensity: 0.5,
    transparent: true,
    opacity: 0.92,
  })
  const mesh = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.46, 0.46, 4, 0.08), material)
  return { name: '얼음', object: mesh }
}

// 탄산 방울 묶음: 큰 방울 하나와 작은 방울 몇 개 [가로, 세로, 반지름] (그림 크기에 대한 비율)
const BUBBLE_CLUSTER: ReadonlyArray<readonly [number, number, number]> = [
  [0.42, 0.52, 0.27],
  [0.79, 0.3, 0.11],
  [0.76, 0.74, 0.13],
  [0.2, 0.18, 0.07],
  [0.3, 0.88, 0.055],
  [0.9, 0.52, 0.05],
]
const BUBBLE_SIZE = 0.62 // 3D 장면에서 방울 묶음 그림 한 변의 길이. 다른 재료보다 작게

/** 방울 하나: 속은 거의 투명, 테두리는 밝게, 오른쪽 아래 안쪽에 초승달 반사, 왼쪽 위에 작은 반짝임 */
function drawBubble(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  const body = ctx.createRadialGradient(x, y, 0, x, y, r)
  // 어두운 배경 앞에서 속이 검게 보이지 않게 아주 옅은 하늘빛을 깐다
  body.addColorStop(0, 'rgba(220, 240, 255, 0.1)')
  body.addColorStop(0.75, 'rgba(210, 235, 255, 0.2)')
  body.addColorStop(1, 'rgba(255, 255, 255, 0.5)')
  ctx.fillStyle = body
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fill()

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)'
  ctx.lineWidth = Math.max(1.5, r * 0.07)
  ctx.stroke()

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)'
  ctx.lineWidth = Math.max(1.5, r * 0.09)
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.arc(x, y, r * 0.74, Math.PI * 0.08, Math.PI * 0.55)
  ctx.stroke()

  ctx.fillStyle = 'rgba(255, 255, 255, 0.95)'
  ctx.beginPath()
  ctx.ellipse(x - r * 0.42, y - r * 0.42, r * 0.17, r * 0.09, -Math.PI / 4, 0, Math.PI * 2)
  ctx.fill()
}

/** 정사각 캔버스에 방울들을 그려 텍스처로 만든다. bubbles는 [가로, 세로, 반지름] 비율 */
function bubblesTexture(size: number, bubbles: ReadonlyArray<readonly [number, number, number]>): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('2D 캔버스를 만들 수 없습니다')
  for (const [x, y, r] of bubbles) drawBubble(ctx, x * size, y * size, r * size)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

function bubbleTexture(): THREE.CanvasTexture {
  return bubblesTexture(256, BUBBLE_CLUSTER)
}

/** 방울 하나만 그린 텍스처. 타이밍 성공 때 캔 둘레에서 올라오는 방울이 재료와 같은 모양을 쓰게 한다 */
export function createSingleBubbleTexture(): THREE.CanvasTexture {
  return bubblesTexture(96, [[0.5, 0.5, 0.45]])
}

function createBubble(): IngredientMesh {
  // 방울은 어느 쪽에서 봐도 동그라므로, 늘 카메라를 보는 판(Sprite)에 방울 그림을 붙인다.
  // 반투명 공은 어두운 배경 앞에서 회색 덩어리로 보였다
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: bubbleTexture(), transparent: true, depthWrite: false, toneMapped: false }),
  )
  sprite.scale.setScalar(BUBBLE_SIZE)
  // 재료 움직임이 크기(scale)를 바꾸므로, 판의 크기는 그룹 안에서 따로 지킨다
  const group = new THREE.Group()
  group.add(sprite)
  return { name: '탄산 방울', object: group }
}

// 잎 그림이 덮는 범위(잎 모양 좌표). 잎 앞뒷면의 텍스처 좌표는 이 좌표를 그대로 쓰므로 범위를 맞춰 준다
const LEAF_MIN_X = -0.3
const LEAF_MAX_X = 0.3
const LEAF_MIN_Y = -0.28
const LEAF_MAX_Y = 0.36
const LEAF_BASE_Y = -0.26
const LEAF_TIP_Y = 0.34
// 옆 잎맥: 가운데 잎맥에서 갈라지는 높이와, 끝이 닿는 바깥 자리
const LEAF_SIDE_VEINS: ReadonlyArray<readonly [number, number, number]> = [
  // [갈라지는 높이, 끝 x, 끝 높이]
  [-0.16, 0.19, -0.02],
  [-0.05, 0.2, 0.1],
  [0.06, 0.16, 0.2],
  [0.16, 0.1, 0.27],
]

function leafShape(): THREE.Shape {
  // 아래는 둥글고 끝은 뾰족한 넓은 잎
  const shape = new THREE.Shape()
  shape.moveTo(0, LEAF_BASE_Y)
  shape.bezierCurveTo(0.3, -0.24, 0.3, 0.12, 0, LEAF_TIP_Y)
  shape.bezierCurveTo(-0.3, 0.12, -0.3, -0.24, 0, LEAF_BASE_Y)
  return shape
}

/** 만화풍 잎 그림: 잎맥 기준 왼쪽은 진한 초록, 오른쪽은 연한 초록, 진한 가운데 잎맥과 옆 잎맥 */
function leafTexture(): THREE.CanvasTexture {
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('2D 캔버스를 만들 수 없습니다')
  // 잎 좌표를 캔버스 픽셀로 바꾼다 (캔버스는 위가 0이라 y를 뒤집는다)
  const px = (x: number) => ((x - LEAF_MIN_X) / (LEAF_MAX_X - LEAF_MIN_X)) * size
  const py = (y: number) => (1 - (y - LEAF_MIN_Y) / (LEAF_MAX_Y - LEAF_MIN_Y)) * size

  ctx.fillStyle = '#6fae2e'
  ctx.fillRect(0, 0, px(0), size)
  ctx.fillStyle = '#93cf45'
  ctx.fillRect(px(0), 0, size - px(0), size)

  ctx.strokeStyle = '#3f6e1a'
  ctx.lineCap = 'round'
  // 가운데 잎맥: 아래는 굵고 끝으로 갈수록 가늘게, 세 토막으로 나눠 그린다
  const midrib: ReadonlyArray<readonly [number, number, number]> = [
    [LEAF_BASE_Y, -0.05, 0.03],
    [-0.05, 0.15, 0.022],
    [0.15, LEAF_TIP_Y - 0.04, 0.014],
  ]
  for (const [y0, y1, width] of midrib) {
    ctx.lineWidth = (width / (LEAF_MAX_X - LEAF_MIN_X)) * size
    ctx.beginPath()
    ctx.moveTo(px(0), py(y0))
    ctx.lineTo(px(0), py(y1))
    ctx.stroke()
  }

  // 옆 잎맥: 양쪽으로 위를 향해 휘어 뻗는다
  ctx.lineWidth = (0.012 / (LEAF_MAX_X - LEAF_MIN_X)) * size
  for (const [fromY, toX, toY] of LEAF_SIDE_VEINS) {
    for (const side of [1, -1]) {
      ctx.beginPath()
      ctx.moveTo(px(0), py(fromY))
      ctx.quadraticCurveTo(px(side * toX * 0.6), py(fromY + 0.03), px(side * toX), py(toY))
      ctx.stroke()
    }
  }

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  // 잎 면의 텍스처 좌표는 잎 모양 좌표 그대로라서, 그 범위가 그림 0~1에 오게 늘이고 옮긴다
  texture.repeat.set(1 / (LEAF_MAX_X - LEAF_MIN_X), 1 / (LEAF_MAX_Y - LEAF_MIN_Y))
  texture.offset.set(-LEAF_MIN_X / (LEAF_MAX_X - LEAF_MIN_X), -LEAF_MIN_Y / (LEAF_MAX_Y - LEAF_MIN_Y))
  return texture
}

function createMint(): IngredientMesh {
  const map = leafTexture()
  const face = new THREE.MeshStandardMaterial({
    map,
    // 어두운 배경에서 초록이 칙칙해지지 않게 그림 색을 조금 스스로 빛나게 한다
    emissive: 0xffffff,
    emissiveMap: map,
    emissiveIntensity: 0.2,
    roughness: 0.55,
  })
  const edge = new THREE.MeshStandardMaterial({ color: 0x5a9a26, roughness: 0.6 })
  const geometry = new THREE.ExtrudeGeometry(leafShape(), {
    depth: 0.02,
    bevelEnabled: true,
    bevelThickness: 0.01,
    bevelSize: 0.01,
    bevelSegments: 1,
    curveSegments: 16,
  })
  // ExtrudeGeometry의 재질 순서: 앞뒷면, 옆 테두리
  const leaf = new THREE.Mesh(geometry, [face, edge])
  // 잎자루: 잎 아래에서 살짝 비스듬히 나온 짧은 줄기
  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.013, 0.018, 0.14, 8),
    new THREE.MeshStandardMaterial({ color: 0x3f6e1a, roughness: 0.6 }),
  )
  stem.position.set(-0.02, LEAF_BASE_Y - 0.055, 0.01)
  stem.rotation.z = -0.35
  const group = new THREE.Group()
  group.add(leaf, stem)
  return { name: '민트 잎', object: group }
}

export function createIngredients(): IngredientMesh[] {
  return [
    createSlice('레몬 조각', '#f5c400', '#fff176', '#ffd400'),
    createIce(),
    createSlice('자몽 조각', '#ff7a59', '#ff9eb5', '#ff4f7a'),
    createBubble(),
    createMint(),
  ]
}

/** 재료의 모양, 재질, 텍스처를 모두 정리한다 */
export function disposeObject(root: THREE.Object3D) {
  root.traverse((obj) => {
    if (obj instanceof THREE.Sprite) {
      // 판 모양(geometry)은 모든 Sprite가 함께 쓰므로 지우지 않는다
      obj.material.map?.dispose()
      obj.material.dispose()
      return
    }
    if (!(obj instanceof THREE.Mesh)) return
    obj.geometry.dispose()
    const materials: THREE.Material[] = Array.isArray(obj.material) ? obj.material : [obj.material]
    for (const m of materials) {
      if (m instanceof THREE.MeshStandardMaterial) m.map?.dispose()
      m.dispose()
    }
  })
}
