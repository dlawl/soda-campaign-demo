import * as THREE from 'three'

// 캔 라벨을 2D 캔버스에 직접 그린 뒤 텍스처로 만든다.
// 가로(u)가 캔 둘레 한 바퀴, 세로(v)가 몸통 높이에 대응한다.
const WIDTH = 2048
const HEIGHT = 1024

export const BRAND_PINK = '#ff2e88'

function drawBackground(ctx: CanvasRenderingContext2D) {
  const grad = ctx.createLinearGradient(0, 0, 0, HEIGHT)
  grad.addColorStop(0, '#ff4f9d')
  grad.addColorStop(0.55, BRAND_PINK)
  grad.addColorStop(1, '#c7106a')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, WIDTH, HEIGHT)

  // 비스듬한 굵은 띠: 금속 위에 인쇄된 그래픽처럼 보이게
  ctx.save()
  ctx.globalAlpha = 0.18
  ctx.fillStyle = '#ffffff'
  for (let x = -HEIGHT; x < WIDTH; x += 260) {
    ctx.beginPath()
    ctx.moveTo(x, HEIGHT)
    ctx.lineTo(x + 90, HEIGHT)
    ctx.lineTo(x + 90 + HEIGHT * 0.6, 0)
    ctx.lineTo(x + HEIGHT * 0.6, 0)
    ctx.closePath()
    ctx.fill()
  }
  ctx.restore()
}

function drawBubbles(ctx: CanvasRenderingContext2D) {
  // 위치가 매번 바뀌지 않게 고정된 의사 난수를 쓴다
  let seed = 7
  const rand = () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  ctx.save()
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'
  for (let i = 0; i < 70; i++) {
    const x = rand() * WIDTH
    const y = HEIGHT * 0.15 + rand() * HEIGHT * 0.75
    const r = 6 + rand() * 26
    ctx.lineWidth = 3 + r * 0.12
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.stroke()
  }
  ctx.restore()
}

function drawBands(ctx: CanvasRenderingContext2D) {
  // 위아래 가는 흰 테두리 띠
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 40, WIDTH, 14)
  ctx.fillRect(0, HEIGHT - 54, WIDTH, 14)
  ctx.fillStyle = '#1a0b16'
  ctx.fillRect(0, HEIGHT - 40, WIDTH, 40)
}

function drawWordmark(ctx: CanvasRenderingContext2D, centerX: number) {
  ctx.save()
  ctx.translate(centerX, HEIGHT * 0.52)
  ctx.rotate(-0.08)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = '900 150px "Arial Black", "Helvetica Neue", sans-serif'
  ctx.lineJoin = 'round'
  ctx.lineWidth = 22
  ctx.strokeStyle = '#1a0b16'
  ctx.strokeText('FIZZLARK', 0, 0)
  ctx.fillStyle = '#ffffff'
  ctx.fillText('FIZZLARK', 0, 0)

  ctx.font = '800 46px "Arial Black", sans-serif'
  ctx.fillStyle = '#1a0b16'
  ctx.fillText('SPARKLING  PINK  CITRUS', 0, 130)
  ctx.restore()
}

// 둘레의 앞쪽과 뒤쪽 두 곳에 글자를 넣어 어느 쪽으로 돌려도 이름이 보이게 한다
export const WORDMARK_U = [0.25, 0.75]

/** 라벨 그림만 그린 2D 캔버스. 3D 텍스처와 3D를 못 쓸 때의 평면 캔 그림이 같이 쓴다 */
export function drawLabelCanvas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH
  canvas.height = HEIGHT
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('2D 캔버스를 만들 수 없습니다')

  drawBackground(ctx)
  drawBubbles(ctx)
  drawBands(ctx)
  for (const u of WORDMARK_U) drawWordmark(ctx, WIDTH * u)
  return canvas
}

export function createLabelTexture(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(drawLabelCanvas())
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())
  return texture
}
