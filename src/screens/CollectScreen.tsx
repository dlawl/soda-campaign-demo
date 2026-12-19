import { useEffect, useState } from 'react'
import { SpeechBubble } from '../ui/SpeechBubble'
import type { SceneController } from '../three/SceneController'
import type { CollectInfo } from '../three/IngredientField'

type Props = {
  scene: SceneController
  onDone: () => void
}

// 마지막 재료도 이름을 먼저 보여 주고, 잠깐 뒤 "다 모았어요"로 바꾼다
const LAST_NAME_MS = 600
// 마지막 재료가 캔에 빨려 들어가고(0.55초) 캔이 흔들린 뒤, "다 모았어요"를 읽을 틈을 두고 넘어간다
const DONE_DELAY_MS = 1500

// 재료 모으기. 재료는 3D 장면이 띄우고 누르기도 3D 쪽(Raycaster)이 판정한다.
// 이 화면은 몇 개 모았는지만 받아서 말풍선과 점으로 보여 준다.
export function CollectScreen({ scene, onDone }: Props) {
  const [info, setInfo] = useState<CollectInfo | null>(null)
  const total = scene.ingredientTotal
  const count = info?.count ?? 0
  const done = count >= total
  const [showDone, setShowDone] = useState(false)

  useEffect(() => {
    scene.startCollect(setInfo)
    return () => scene.stopCollect()
  }, [scene])

  useEffect(() => {
    if (!done) return
    const nameId = window.setTimeout(() => setShowDone(true), LAST_NAME_MS)
    const doneId = window.setTimeout(onDone, DONE_DELAY_MS)
    return () => {
      window.clearTimeout(nameId)
      window.clearTimeout(doneId)
    }
  }, [done, onDone])

  return (
    <section className="screen screen-collect" aria-label="재료 모으기">
      <SpeechBubble key={showDone ? 'done' : count}>{bubbleText(info, total, showDone)}</SpeechBubble>
      <footer className="screen-bottom collect-panel">
        <ol className="chances" aria-label={`모은 재료 ${count}/${total}`}>
          {Array.from({ length: total }, (_, i) => (
            <li key={i} className={`chances__dot ${i < count ? 'chances__dot--hit' : ''}`} />
          ))}
        </ol>
        <p className="collect-hint">떠다니는 재료를 톡 눌러요</p>
      </footer>
    </section>
  )
}

function bubbleText(info: CollectInfo | null, total: number, showDone: boolean): string {
  if (!info) return `재료를 눌러 캔에 넣어요 0/${total}`
  if (showDone) return '재료를 다 모았어요!'
  return `${info.name} 넣었어요! ${info.count}/${total}`
}
