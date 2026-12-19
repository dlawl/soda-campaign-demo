import * as THREE from 'three'
import { createLabelTexture } from './labelTexture'

// 모델 파일 없이 코드로 캔을 조립한다.
// 몸통(원기둥) + 윗부분(어깨와 테두리) + 아랫부분 + 뚜껑 + 고리.
export const CAN_RADIUS = 0.62
const BODY_HALF = 0.95
const LID_Y = 1.2
const LID_RADIUS = 0.5
export const CAN_TOP_Y = LID_Y // 음료가 터져 나오는 높이

export type CanRig = {
  root: THREE.Group // 위치, 기울기, 흔들림을 맡는다
  spin: THREE.Group // 좌우 회전(끌어서 돌리기)을 맡는다
  tabPivot: THREE.Group // 고리를 젖힐 때 도는 축 (리벳 자리)
  dispose: () => void
}

function aluminumMaterial(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color: 0xe4e7ec, metalness: 1, roughness: 0.22 })
}

function createBody(renderer: THREE.WebGLRenderer): THREE.Mesh {
  const geometry = new THREE.CylinderGeometry(CAN_RADIUS, CAN_RADIUS, BODY_HALF * 2, 96, 1, true)
  const material = new THREE.MeshPhysicalMaterial({
    map: createLabelTexture(renderer),
    metalness: 0.55,
    roughness: 0.3,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
  })
  return new THREE.Mesh(geometry, material)
}

function createTop(material: THREE.Material): THREE.Group {
  const group = new THREE.Group()
  // 어깨: 몸통 위에서 안쪽으로 좁아지는 곡면 (단면을 그려 Y축으로 돌린다)
  const shoulder = new THREE.LatheGeometry(
    [
      new THREE.Vector2(CAN_RADIUS, BODY_HALF - 0.001),
      new THREE.Vector2(CAN_RADIUS, BODY_HALF + 0.04),
      new THREE.Vector2(CAN_RADIUS * 0.96, BODY_HALF + 0.1),
      new THREE.Vector2(LID_RADIUS + 0.06, LID_Y - 0.05),
      new THREE.Vector2(LID_RADIUS + 0.035, LID_Y),
    ],
    96,
  )
  group.add(new THREE.Mesh(shoulder, material))

  // 테두리: 뚜껑 가장자리의 말린 부분
  const rim = new THREE.TorusGeometry(LID_RADIUS + 0.03, 0.028, 16, 96)
  const rimMesh = new THREE.Mesh(rim, material)
  rimMesh.rotation.x = Math.PI / 2
  rimMesh.position.y = LID_Y + 0.01
  group.add(rimMesh)

  // 뚜껑 판: 테두리보다 살짝 낮게
  const lid = new THREE.CylinderGeometry(LID_RADIUS + 0.01, LID_RADIUS + 0.01, 0.02, 96)
  const lidMesh = new THREE.Mesh(lid, material)
  lidMesh.position.y = LID_Y - 0.02
  group.add(lidMesh)
  return group
}

function createBottom(material: THREE.Material): THREE.Mesh {
  const bottom = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.001, -BODY_HALF - 0.09),
      new THREE.Vector2(0.38, -BODY_HALF - 0.12),
      new THREE.Vector2(0.46, -BODY_HALF - 0.17),
      new THREE.Vector2(CAN_RADIUS * 0.9, -BODY_HALF - 0.12),
      new THREE.Vector2(CAN_RADIUS, -BODY_HALF - 0.04),
      new THREE.Vector2(CAN_RADIUS, -BODY_HALF + 0.001),
    ],
    96,
  )
  return new THREE.Mesh(bottom, material)
}

function tabShape(): THREE.Shape {
  // 위에서 본 고리 모양: 둥근 직사각형 + 손가락 구멍
  const w = 0.14
  const front = 0.1
  const back = -0.26
  const r = 0.07
  const shape = new THREE.Shape()
  shape.moveTo(-w, front - r)
  shape.quadraticCurveTo(-w, front, -w + r, front)
  shape.lineTo(w - r, front)
  shape.quadraticCurveTo(w, front, w, front - r)
  shape.lineTo(w, back + r)
  shape.quadraticCurveTo(w, back, w - r, back)
  shape.lineTo(-w + r, back)
  shape.quadraticCurveTo(-w, back, -w, back + r)
  shape.closePath()

  const hole = new THREE.Path()
  hole.absellipse(0, -0.15, 0.075, 0.065, 0, Math.PI * 2, true, 0)
  shape.holes.push(hole)
  return shape
}

function createTab(material: THREE.Material): THREE.Group {
  const pivot = new THREE.Group()
  pivot.position.set(0, LID_Y + 0.012, 0.02)
  const geometry = new THREE.ExtrudeGeometry(tabShape(), {
    depth: 0.012,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.006,
    bevelSegments: 2,
    curveSegments: 16,
  })
  const tab = new THREE.Mesh(geometry, material)
  // 모양은 XY 평면에 그렸으니 눕혀서 뚜껑 위(XZ 평면)에 놓는다
  tab.rotation.x = Math.PI / 2
  pivot.add(tab)

  const rivet = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.02, 24), material)
  rivet.position.y = 0.012
  pivot.add(rivet)
  return pivot
}

export function createCan(renderer: THREE.WebGLRenderer): CanRig {
  const root = new THREE.Group()
  const spin = new THREE.Group()
  root.add(spin)

  const metal = aluminumMaterial()
  const body = createBody(renderer)
  const top = createTop(metal)
  const bottom = createBottom(metal)
  const tabPivot = createTab(metal)
  spin.add(body, top, bottom, tabPivot)

  const dispose = () => {
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) obj.geometry.dispose()
    })
    const bodyMat = body.material as THREE.MeshPhysicalMaterial
    bodyMat.map?.dispose()
    bodyMat.dispose()
    metal.dispose()
  }

  return { root, spin, tabPivot, dispose }
}
