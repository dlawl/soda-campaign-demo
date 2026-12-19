import { useCallback, useEffect, useState } from 'react'
import { Stage3D } from './three/Stage3D'
import type { SceneController, StageLayout } from './three/SceneController'
import { TitleScreen } from './screens/TitleScreen'
import { GuideScreen } from './screens/GuideScreen'
import { CollectScreen } from './screens/CollectScreen'
import { TimingScreen } from './screens/TimingScreen'
import { OpeningScreen } from './screens/OpeningScreen'
import { ResultScreen } from './screens/ResultScreen'

type Screen = 'title' | 'guide' | 'collect' | 'timing' | 'opening' | 'result'

// 화면마다 3D 캔이 놓일 자리
const LAYOUT_OF: Record<Screen, StageLayout> = {
  title: 'title',
  guide: 'guide',
  collect: 'collect',
  timing: 'play',
  opening: 'opening',
  result: 'result',
}

export default function App() {
  const [screen, setScreen] = useState<Screen>('title')
  const [passed, setPassed] = useState(false)
  // 다시 하기마다 숫자를 올려 놀이 화면을 새로 만든다 (점수가 0부터 다시 시작)
  const [round, setRound] = useState(0)
  // 3D 장면. 3D를 켤 수 없는 기기에서는 null로 남는다
  const [scene, setScene] = useState<SceneController | null>(null)

  // 놀이의 첫 화면. 재료는 3D로만 누를 수 있어서, 3D가 없으면 타이밍 맞추기부터 한다
  const firstPlayScreen: Screen = scene ? 'collect' : 'timing'

  useEffect(() => {
    scene?.setLayout(LAYOUT_OF[screen])
    if (screen === 'opening') scene?.openCan()
  }, [screen, scene])

  // 맞힐 때마다 캔이 흔들리고, 캔 둘레에서 탄산 방울이 올라온다
  const handleHit = useCallback(() => {
    scene?.shake()
    scene?.riseBubbles()
  }, [scene])
  const handleCollected = useCallback(() => setScreen('timing'), [])
  const handleFinish = useCallback((didPass: boolean) => {
    setPassed(didPass)
    // 통과하면 캔 따기 연출을 거치고, 실패하면 바로 결과 카드로 간다
    setScreen(didPass ? 'opening' : 'result')
  }, [])
  const handleOpened = useCallback(() => setScreen('result'), [])
  const handleRetry = useCallback(() => {
    scene?.resetCan()
    setRound((r) => r + 1)
    // 다시 하기는 방법 안내를 건너뛰고 놀이부터 다시 한다
    setScreen(firstPlayScreen)
  }, [scene, firstPlayScreen])

  return (
    <main className="app">
      <Stage3D onReady={setScene} />
      <div className="overlay">
        {screen === 'title' && <TitleScreen onStart={() => setScreen('guide')} />}
        {screen === 'guide' && <GuideScreen onNext={() => setScreen(firstPlayScreen)} />}
        {screen === 'collect' && scene && <CollectScreen key={round} scene={scene} onDone={handleCollected} />}
        {screen === 'timing' && <TimingScreen key={round} onHit={handleHit} onFinish={handleFinish} />}
        {screen === 'opening' && <OpeningScreen onDone={handleOpened} />}
        {screen === 'result' && <ResultScreen key={round} passed={passed} onRetry={handleRetry} />}
      </div>
    </main>
  )
}
