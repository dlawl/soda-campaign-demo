import type { ReactNode } from 'react'

type Props = {
  children: ReactNode
}

// 화면 위쪽 안내 말풍선. 안내 문구는 모두 이 자리에서 나온다.
export function SpeechBubble({ children }: Props) {
  return (
    <div className="speech-bubble" role="status" aria-live="polite">
      {children}
    </div>
  )
}
