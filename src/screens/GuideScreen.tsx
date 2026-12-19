import { GlossyButton } from '../ui/GlossyButton'
import { SpeechBubble } from '../ui/SpeechBubble'

type Props = {
  onNext: () => void
}

const STEPS = [
  '캔 둘레에 떠다니는 재료 다섯 개를 눌러 모아요',
  '게이지 표시가 가운데 분홍 구간에 오면 큰 버튼을 눌러요',
  '다섯 번 중 세 번 맞히면 캔을 딸 수 있어요',
]

export function GuideScreen({ onNext }: Props) {
  return (
    <section className="screen screen-guide" aria-labelledby="guide-heading">
      <SpeechBubble>이렇게 하면 돼요</SpeechBubble>
      <footer className="screen-bottom">
        <div className="panel guide-card">
          <h2 id="guide-heading" className="panel__heading">
            방법 안내
          </h2>
          <ol className="guide-steps">
            {STEPS.map((step, i) => (
              <li key={step}>
                <span className="guide-steps__num">{i + 1}</span>
                {step}
              </li>
            ))}
          </ol>
        </div>
        <GlossyButton onClick={onNext}>다음</GlossyButton>
      </footer>
    </section>
  )
}
