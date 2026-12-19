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

function createIce(): IngredientMesh {
  // 진짜 유리처럼 빛을 굴절시키는 재질(transmission)은 휴대폰에서 무거워서,
  // 반투명 + 매끈한 코팅으로 반사가 반짝이게만 한다. 분홍 캔 앞에서도 보이게 너무 투명하지 않게 둔다
  const material = new THREE.MeshPhysicalMaterial({
    color: 0xcfeeff,
    emissive: 0x2a4f66,
    roughness: 0.05,
    metalness: 0,
    transparent: true,
    opacity: 0.78,
    clearcoat: 1,
    clearcoatRoughness: 0.03,
    ior: 1.31,
  })
  const mesh = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.46, 0.46, 4, 0.08), material)
  return { name: '얼음', object: mesh }
}

function createBubble(): IngredientMesh {
  const material = new THREE.MeshPhysicalMaterial({
    color: 0xffe3f1,
    emissive: 0x5a1e3c,
    roughness: 0,
    metalness: 0,
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
    clearcoat: 1,
    // 비눗방울처럼 보는 각도에 따라 무지갯빛이 도는 효과
    iridescence: 1,
    iridescenceIOR: 1.3,
    iridescenceThicknessMinimum: 200,
    iridescenceThicknessMaximum: 600,
  })
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.27, 32, 16), material)
  // 방울 왼쪽 위의 하얀 반사점: 동그란 판이 아니라 방울로 보이게 한다
  const glint = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }))
  glint.position.set(-0.1, 0.11, 0.22)
  const group = new THREE.Group()
  group.add(ball, glint)
  return { name: '탄산 방울', object: group }
}

function leafShape(): THREE.Shape {
  const shape = new THREE.Shape()
  shape.moveTo(0, -0.3)
  shape.quadraticCurveTo(0.24, -0.05, 0, 0.32)
  shape.quadraticCurveTo(-0.24, -0.05, 0, -0.3)
  return shape
}

function createMint(): IngredientMesh {
  const material = new THREE.MeshStandardMaterial({ color: 0x3fcf7a, roughness: 0.5, side: THREE.DoubleSide })
  const geometry = new THREE.ExtrudeGeometry(leafShape(), {
    depth: 0.02,
    bevelEnabled: true,
    bevelThickness: 0.01,
    bevelSize: 0.01,
    bevelSegments: 1,
    curveSegments: 12,
  })
  const leaf = new THREE.Mesh(geometry, material)
  // 잎맥: 가운데 가는 막대
  const vein = new THREE.Mesh(
    new THREE.BoxGeometry(0.014, 0.52, 0.01),
    new THREE.MeshStandardMaterial({ color: 0x2a9d5c, roughness: 0.6 }),
  )
  vein.position.z = 0.035
  const group = new THREE.Group()
  group.add(leaf, vein)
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
    if (!(obj instanceof THREE.Mesh)) return
    obj.geometry.dispose()
    const materials: THREE.Material[] = Array.isArray(obj.material) ? obj.material : [obj.material]
    for (const m of materials) {
      if (m instanceof THREE.MeshStandardMaterial) m.map?.dispose()
      m.dispose()
    }
  })
}
