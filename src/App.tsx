import { useCallback, useEffect, useRef, useState } from 'react'
import { Stage3D } from './three/Stage3D'
import type { SceneController, StageLayout } from './three/SceneController'
import { TitleScreen } from './screens/TitleScreen'
import { GuideScreen } from './screens/GuideScreen'
import { TimingScreen } from './screens/TimingScreen'
import { OpeningScreen } from './screens/OpeningScreen'
import { ResultScreen } from './screens/ResultScreen'

type Screen = 'title' | 'guide' | 'timing' | 'opening' | 'result'

// 화면마다 3D 캔이 놓일 자리
const LAYOUT_OF: Record<Screen, StageLayout> = {
  title: 'title',
  guide: 'guide',
  timing: 'play',
  opening: 'opening',
  result: 'result',
}

// 다시 하기를 누르면 방법 안내는 건너뛰고 놀이부터 다시 한다
const FIRST_PLAY_SCREEN: Screen = 'timing'

export default function App() {
  const [screen, setScreen] = useState<Screen>('title')
  const [passed, setPassed] = useState(false)
  // 다시 하기마다 숫자를 올려 놀이 화면을 새로 만든다 (점수가 0부터 다시 시작)
  const [round, setRound] = useState(0)
  const sceneRef = useRef<SceneController | null>(null)

  const handleReady = useCallback((controller: SceneController | null) => {
    sceneRef.current = controller
  }, [])

  useEffect(() => {
    sceneRef.current?.setLayout(LAYOUT_OF[screen])
    if (screen === 'opening') sceneRef.current?.openCan()
  }, [screen])

  const handleHit = useCallback(() => sceneRef.current?.shake(), [])
  const handleFinish = useCallback((didPass: boolean) => {
    setPassed(didPass)
    // 통과하면 캔 따기 연출을 거치고, 실패하면 바로 결과 카드로 간다
    setScreen(didPass ? 'opening' : 'result')
  }, [])
  const handleOpened = useCallback(() => setScreen('result'), [])
  const handleRetry = useCallback(() => {
    sceneRef.current?.resetCan()
    setRound((r) => r + 1)
    setScreen(FIRST_PLAY_SCREEN)
  }, [])

  return (
    <main className="app">
      <Stage3D onReady={handleReady} />
      <div className="overlay">
        {screen === 'title' && <TitleScreen onStart={() => setScreen('guide')} />}
        {screen === 'guide' && <GuideScreen onNext={() => setScreen('timing')} />}
        {screen === 'timing' && <TimingScreen key={round} onHit={handleHit} onFinish={handleFinish} />}
        {screen === 'opening' && <OpeningScreen onDone={handleOpened} />}
        {screen === 'result' && <ResultScreen key={round} passed={passed} onRetry={handleRetry} />}
      </div>
    </main>
  )
}
