import { useState } from 'react'
import { GlossyButton } from '../ui/GlossyButton'
import { SpeechBubble } from '../ui/SpeechBubble'
import { shareOrCopy, type ShareResult } from '../lib/share'

type Props = {
  passed: boolean
  onRetry: () => void
}

const COPY = {
  pass: {
    badge: '성공',
    heading: '톡! 한 캔 완성',
    line: '오늘 가장 시원한 소리는 당신 손끝에서 났어요.',
    bubble: '탄산 가득 채우기 성공!',
  },
  fail: {
    badge: '아쉬워요',
    heading: '김이 살짝 빠졌어요',
    line: '탄산은 기다려 줘요. 한 번만 더 흔들어 볼까요?',
    bubble: '세 번까지 조금 모자랐어요',
  },
}

const SHARE_MESSAGE: Record<ShareResult, string | null> = {
  shared: '공유했어요',
  copied: '주소를 복사했어요',
  cancelled: null,
  failed: '주소를 복사하지 못했어요',
}

export function ResultScreen({ passed, onRetry }: Props) {
  const copy = passed ? COPY.pass : COPY.fail
  const [notice, setNotice] = useState(copy.bubble)
  const [sharing, setSharing] = useState(false)

  const handleShare = async () => {
    setSharing(true)
    const result = await shareOrCopy({
      title: 'FIZZLARK 한 캔 만들기',
      text: `${copy.heading}. ${copy.line}`,
    })
    setSharing(false)
    const message = SHARE_MESSAGE[result]
    if (message) setNotice(message)
  }

  return (
    <section className="screen screen-result" aria-labelledby="result-heading">
      <SpeechBubble key={notice}>{notice}</SpeechBubble>
      <footer className="screen-bottom">
        <article className={`panel result-card result-card--${passed ? 'pass' : 'fail'}`}>
          <span className="result-card__badge">{copy.badge}</span>
          <h2 id="result-heading" className="result-card__heading">
            {copy.heading}
          </h2>
          <p className="result-card__line">{copy.line}</p>
          <div className="result-card__actions">
            <GlossyButton onClick={onRetry}>다시 하기</GlossyButton>
            <GlossyButton variant="ghost" onClick={handleShare} disabled={sharing}>
              공유하기
            </GlossyButton>
          </div>
        </article>
        <p className="disclaimer">실제 브랜드나 쿠폰이 아닌 개인 데모입니다</p>
      </footer>
    </section>
  )
}
