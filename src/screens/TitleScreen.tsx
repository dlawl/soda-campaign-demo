import { GlossyButton } from '../ui/GlossyButton'
import { SpeechBubble } from '../ui/SpeechBubble'

type Props = {
  onStart: () => void
}

export function TitleScreen({ onStart }: Props) {
  return (
    <section className="screen screen-title" aria-labelledby="title-heading">
      <SpeechBubble>캔을 끌어서 돌려 보세요</SpeechBubble>
      <header className="title-block">
        <p className="title-kicker">FIZZLARK 핑크 시트러스</p>
        <h1 id="title-heading" className="title-heading">
          톡 쏘는
          <br />
          한 캔 만들기
        </h1>
      </header>
      <footer className="screen-bottom">
        <GlossyButton onClick={onStart}>시작</GlossyButton>
      </footer>
    </section>
  )
}
