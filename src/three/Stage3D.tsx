import { useEffect, useRef, useState } from 'react'
import { SceneController } from './SceneController'
import { FlatCan } from '../ui/FlatCan'

type Props = {
  onReady: (controller: SceneController | null) => void
}

/** 이 브라우저에서 WebGL(3D 그리기)을 켤 수 있는지 미리 알아본다 */
function canUseWebGL(): boolean {
  try {
    const probe = document.createElement('canvas')
    const gl = probe.getContext('webgl2') ?? probe.getContext('webgl')
    // 검사용으로 만든 3D 연결은 바로 돌려준다 (휴대폰은 동시에 열 수 있는 수가 적다)
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
    return gl !== null
  } catch {
    return false
  }
}

// 3D 캔버스를 딱 한 번 붙이는 React 컴포넌트.
// 화면(React 상태)이 바뀌어도 이 컴포넌트는 다시 만들어지지 않는다.
// 3D(WebGL)를 켤 수 없으면 가운데가 비지 않게 평면 캔 그림을 대신 보여 준다.
export function Stage3D({ onReady }: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [failed, setFailed] = useState(() => !canUseWebGL())

  useEffect(() => {
    const container = containerRef.current
    if (!container || failed) {
      onReady(null)
      return
    }
    let controller: SceneController | null = null
    try {
      controller = new SceneController(container)
    } catch (error: unknown) {
      console.error('3D 장면을 만들지 못했습니다', error)
      // 만들다 중간에 실패했으면 빈 3D 캔버스가 남아 있을 수 있어 치운다
      container.querySelectorAll('canvas').forEach((c) => c.remove())
      // 미리 검사를 통과했는데 만들다 실패한 드문 경우: 외부(WebGL) 결과를 화면에 반영해야 해서 여기서 바꾼다
      // oxlint-disable-next-line react/set-state-in-effect
      setFailed(true)
    }
    onReady(controller)
    return () => {
      controller?.dispose()
      onReady(null)
    }
  }, [onReady, failed])

  return (
    <div ref={containerRef} className={`stage3d ${failed ? 'stage3d--flat' : ''}`}>
      {failed && <FlatCan />}
    </div>
  )
}
