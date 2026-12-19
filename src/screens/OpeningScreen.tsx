import { useEffect } from 'react'
import { SpeechBubble } from '../ui/SpeechBubble'

type Props = {
  onDone: () => void
}

// 3D 장면이 캔을 따는 동안 보여 주는 화면. 글자와 번쩍임만 맡고, 정해진 시간이 지나면 결과로 넘어간다.
export const OPENING_MS = 2800

export function OpeningScreen({ onDone }: Props) {
  useEffect(() => {
    const id = window.setTimeout(onDone, OPENING_MS)
    return () => window.clearTimeout(id)
  }, [onDone])

  return (
    <section className="screen screen-opening" aria-label="캔 따기">
      <div className="opening-flash" aria-hidden="true" />
      <SpeechBubble>캔을 땄어요!</SpeechBubble>
      <p className="opening-pop" aria-hidden="true">
        톡!
      </p>
    </section>
  )
}
