import { useEffect, useRef } from 'react'
import { WORDMARK_U, drawLabelCanvas } from '../three/labelTexture'

// 3D(WebGL)를 켤 수 없는 기기에서 가운데가 비어 보이지 않게 보여 주는 평면 캔 그림.
// 이미지 파일 없이, 3D 캔에 입히는 라벨 그림을 그대로 다시 써서 2D 캔버스에 그린다.

const W = 240
const H = 440
const BODY = { left: 30, right: 210, top: 78, bottom: 368 }
const LID = { y: 44, half: 74 }
const SLICES = 180 // 라벨을 세로로 잘라 붙이는 줄 수

export function FlatCan() {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    canvas.width = W * dpr
    canvas.height = H * dpr
    ctx.scale(dpr, dpr)
    drawCan(ctx)
  }, [])

  return (
    <div className="flat-can">
      <canvas ref={canvasRef} className="flat-can__canvas" style={{ aspectRatio: `${W} / ${H}` }} />
      <p className="flat-can__note">이 기기에서는 3D 캔을 볼 수 없어요</p>
    </div>
  )
}

function silver(ctx: CanvasRenderingContext2D, left: number, right: number): CanvasGradient {
  const g = ctx.createLinearGradient(left, 0, right, 0)
  g.addColorStop(0, '#6d727a')
  g.addColorStop(0.3, '#f4f6f9')
  g.addColorStop(0.55, '#b9bec6')
  g.addColorStop(1, '#5c6068')
  return g
}

function drawCan(ctx: CanvasRenderingContext2D) {
  const { left, right, top, bottom } = BODY
  const cx = (left + right) / 2

  // 아랫부분: 몸통 아래에서 안쪽으로 좁아지는 바닥
  ctx.fillStyle = silver(ctx, left, right)
  ctx.beginPath()
  ctx.moveTo(left, bottom)
  ctx.lineTo(right, bottom)
  ctx.lineTo(right - 14, bottom + 26)
  ctx.quadraticCurveTo(cx, bottom + 40, left + 14, bottom + 26)
  ctx.closePath()
  ctx.fill()

  // 어깨: 몸통 위에서 뚜껑 쪽으로 좁아진다
  ctx.beginPath()
  ctx.moveTo(left, top)
  ctx.lineTo(cx - LID.half, LID.y + 6)
  ctx.lineTo(cx + LID.half, LID.y + 6)
  ctx.lineTo(right, top)
  ctx.closePath()
  ctx.fill()

  drawLabel(ctx)

  // 뚜껑 윗면과 고리
  ctx.fillStyle = silver(ctx, cx - LID.half, cx + LID.half)
  ctx.beginPath()
  ctx.ellipse(cx, LID.y + 6, LID.half, 12, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = 'rgba(40, 40, 48, 0.5)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.ellipse(cx + 4, LID.y + 6, 18, 6, 0, 0, Math.PI * 2)
  ctx.stroke()

  // 원통처럼 보이게: 양옆은 어둡고 왼쪽 가운데에 반사광
  const shade = ctx.createLinearGradient(left, 0, right, 0)
  shade.addColorStop(0, 'rgba(0, 0, 0, 0.5)')
  shade.addColorStop(0.22, 'rgba(0, 0, 0, 0)')
  shade.addColorStop(0.32, 'rgba(255, 255, 255, 0.35)')
  shade.addColorStop(0.42, 'rgba(255, 255, 255, 0)')
  shade.addColorStop(0.8, 'rgba(0, 0, 0, 0.1)')
  shade.addColorStop(1, 'rgba(0, 0, 0, 0.55)')
  ctx.fillStyle = shade
  ctx.fillRect(left, top, right - left, bottom - top)
}

function drawLabel(ctx: CanvasRenderingContext2D) {
  const { left, right, top, bottom } = BODY
  const label = drawLabelCanvas()
  const center = WORDMARK_U[0] // FIZZLARK 글자가 가운데에 오게
  const width = right - left
  for (let i = 0; i < SLICES; i++) {
    // 화면의 가로 위치 x(-1~1)는 원통 둘레의 각도 asin(x)에 해당한다.
    // 그래서 가운데는 넓게, 가장자리는 좁게 눌려 보인다.
    const x = ((i + 0.5) / SLICES) * 2 - 1
    const u = center + Math.asin(x) / (Math.PI * 2)
    const sx = Math.floor(u * label.width)
    const dx = left + (i / SLICES) * width
    ctx.drawImage(label, sx, 0, 2, label.height, dx, top, width / SLICES + 0.6, bottom - top)
  }
}
