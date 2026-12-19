import { useEffect, useRef } from 'react'
import { SceneController } from './SceneController'

type Props = {
  onReady: (controller: SceneController | null) => void
}

// 3D 캔버스를 딱 한 번 붙이는 React 컴포넌트.
// 화면(React 상태)이 바뀌어도 이 컴포넌트는 다시 만들어지지 않는다.
export function Stage3D({ onReady }: Props) {
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    let controller: SceneController | null = null
    try {
      controller = new SceneController(container)
    } catch (error) {
      console.error('3D 장면을 만들지 못했습니다', error)
    }
    onReady(controller)
    return () => {
      controller?.dispose()
      onReady(null)
    }
  }, [onReady])

  return <div ref={containerRef} className="stage3d" aria-hidden="true" />
}
