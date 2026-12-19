import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { GlossyButton } from '../ui/GlossyButton'
import { SpeechBubble } from '../ui/SpeechBubble'
import {
  HITS_TO_PASS,
  TOTAL_CHANCES,
  ZONE_HALF,
  judge,
  markerPosition,
  verdictOf,
  type Shot,
} from '../lib/timing'

type Props = {
  onHit: () => void
  onFinish: (passed: boolean) => void
}

const RESULT_PAUSE_MS = 800 // 맞혔는지 보여 주고 다음 기회로 가기까지

// 표시가 게이지 위를 오가고, 가운데 구간에서 큰 버튼을 누르면 성공.
// 표시 위치는 매 프레임 바뀌므로 React 상태가 아니라 DOM 스타일을 직접 바꾼다.
export function TimingScreen({ onHit, onFinish }: Props) {
  const [shots, setShots] = useState<Shot[]>([])
  const [lastShot, setLastShot] = useState<Shot | null>(null)
  const markerRef = useRef<HTMLDivElement>(null)
  const positionRef = useRef(0)
  const startRef = useRef(0)
  const judgingRef = useRef(false)
  const timeoutRef = useRef<number | undefined>(undefined)
  const chanceIndex = shots.length
  const hits = shots.filter((s) => s === 'hit').length

  // 새 기회마다 시작점을 조금씩 달리해서 외워서 누르지 못하게 한다
  useEffect(() => {
    startRef.current = performance.now() / 1000 - Math.random() * 0.4
  }, [chanceIndex])

  useEffect(() => {
    let frame = 0
    const loop = () => {
      if (!judgingRef.current) {
        const p = markerPosition(performance.now() / 1000 - startRef.current, chanceIndex)
        positionRef.current = p
        markerRef.current?.style.setProperty('--pos', String(p))
      }
      frame = requestAnimationFrame(loop)
    }
    frame = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(frame)
  }, [chanceIndex])

  useEffect(() => () => window.clearTimeout(timeoutRef.current), [])

  const press = useCallback(() => {
    if (judgingRef.current) return
    judgingRef.current = true
    const shot = judge(positionRef.current)
    const next = [...shots, shot]
    setLastShot(shot)
    if (shot === 'hit') onHit()

    timeoutRef.current = window.setTimeout(() => {
      const verdict = verdictOf(next)
      if (verdict !== 'continue') {
        onFinish(verdict === 'pass')
        return
      }
      setShots(next)
      setLastShot(null)
      judgingRef.current = false
    }, RESULT_PAUSE_MS)
  }, [shots, onHit, onFinish])

  // PC에서는 스페이스나 엔터로도 누를 수 있다
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || (e.key !== ' ' && e.key !== 'Enter')) return
      e.preventDefault()
      press()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [press])

  const shownShots: (Shot | null)[] = Array.from({ length: TOTAL_CHANCES }, (_, i) =>
    i < shots.length ? shots[i] : i === shots.length ? lastShot : null,
  )
  const shownHits = hits + (lastShot === 'hit' ? 1 : 0)

  return (
    <section className="screen screen-timing" aria-label="타이밍 맞추기">
      <SpeechBubble>{bubbleText(lastShot, chanceIndex, shownHits)}</SpeechBubble>

      <div className="fizz-meter" aria-label={`탄산 ${shownHits}/${HITS_TO_PASS}`}>
        <div className="fizz-meter__tube">
          <div className="fizz-meter__fill" style={{ '--level': shownHits / HITS_TO_PASS } as CSSProperties} />
          {Array.from({ length: HITS_TO_PASS - 1 }, (_, i) => (
            <span key={i} className="fizz-meter__tick" style={{ bottom: `${((i + 1) / HITS_TO_PASS) * 100}%` }} />
          ))}
        </div>
        <span className="fizz-meter__label">탄산</span>
      </div>

      <footer className="screen-bottom timing-panel">
        <div className={`gauge ${lastShot ? `gauge--${lastShot}` : ''}`}>
          <div className="gauge__zone" style={{ '--zone': ZONE_HALF * 2 } as CSSProperties} />
          <div ref={markerRef} className="gauge__marker" />
        </div>
        <ol className="chances" aria-label="기회">
          {shownShots.map((shot, i) => (
            <li
              key={i}
              className={`chances__dot ${shot ? `chances__dot--${shot}` : ''}`}
              aria-label={shot === 'hit' ? '성공' : shot === 'miss' ? '실패' : '남은 기회'}
            >
              {shot && <ShotMark shot={shot} />}
            </li>
          ))}
        </ol>
        <GlossyButton
          size="big"
          className="press-btn"
          onPointerDown={(e) => {
            if (e.button === 0) press()
          }}
        >
          지금!
        </GlossyButton>
      </footer>
    </section>
  )
}

// 성공은 ○, 실패는 ×. 글자로 넣으면 글꼴마다 위아래 여백이 달라 동그라미 가운데에서 비껴 앉으므로,
// 가운데(12, 12)를 기준으로 직접 그린다
function ShotMark({ shot }: { shot: Shot }) {
  return (
    <svg className="chances__mark" viewBox="0 0 24 24" aria-hidden="true">
      {shot === 'hit' ? <circle cx="12" cy="12" r="7" /> : <path d="M6.5 6.5 17.5 17.5 M17.5 6.5 6.5 17.5" />}
    </svg>
  )
}

function bubbleText(lastShot: Shot | null, chanceIndex: number, hits: number): string {
  if (lastShot === 'hit') return hits >= HITS_TO_PASS ? '세 번 성공! 캔이 꽉 찼어요' : '좋아요! 탄산이 차올라요'
  if (lastShot === 'miss') return '아깝다! 가운데 분홍 구간을 노려요'
  return `기회 ${chanceIndex + 1}/${TOTAL_CHANCES}, 성공 ${hits}/${HITS_TO_PASS}`
}
