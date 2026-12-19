# NOTES

이 데모에서 쓴 Three.js 개념과, 그 개념이 코드 어디에 있는지를 단계별로 적습니다.
코드를 처음 보는 사람도 이해할 수 있게 쉬운 말로 씁니다.

## 전체 구조 한 줄

3D 캔버스는 하나만 두고 처음부터 끝까지 같은 장면을 씁니다. 글자, 버튼, 말풍선 같은 화면은 React와 CSS로 만들어 캔버스 위에 겹칩니다.

| 파일 | 하는 일 |
|---|---|
| `src/three/Stage3D.tsx` | React 컴포넌트. 처음 한 번 `SceneController`를 만들고, 화면이 사라질 때 정리합니다 |
| `src/three/SceneController.ts` | 장면, 카메라, 렌더러, 조명, 그리기 반복을 가진 클래스 |
| `src/three/createCan.ts` | 모델 파일 없이 코드로 캔을 조립합니다 |
| `src/three/labelTexture.ts` | 캔 라벨을 2D 캔버스에 그려 텍스처로 만듭니다 |
| `src/three/SpinControl.ts` | 손가락이나 마우스로 끌어서 캔을 돌리는 처리 |
| `src/screens/`, `src/ui/` | React 화면과 공용 부품(버튼, 말풍선) |

## 1단계 (2026-12-19): 타이틀 화면, 캔이 보이고 끌면 돈다

### 장면 (Scene)
3D 물체를 올려놓는 무대입니다. 캔, 조명이 모두 여기에 들어갑니다.
- `src/three/SceneController.ts` 15줄 근처 `readonly scene = new THREE.Scene()`

### 카메라 (PerspectiveCamera)
무대를 바라보는 눈입니다. 원근감이 있는 카메라를 쓰고, 화각은 32도로 좁게 잡아 캔이 왜곡되지 않게 했습니다.
- 같은 파일 `camera` 선언과 `resize()`(91줄)
- 휴대폰 세로 화면처럼 좁은 화면에서는 카메라를 뒤로 빼서 캔이 제목, 버튼과 겹치지 않게 합니다. 바라보는 점을 캔보다 살짝 위로 두어 캔이 화면 가운데보다 조금 아래에 놓입니다

### 렌더러 (WebGLRenderer)
장면을 카메라 눈으로 찍어 캔버스에 그리는 장치입니다.
- `createRenderer()`(59줄): 배경을 투명하게 해서 CSS 배경이 비치게 하고, 영화처럼 밝은 곳이 하얗게 날아가지 않는 톤 매핑(ACES)을 켰습니다
- **휴대폰 성능**: 픽셀 비율을 2까지만 씁니다(`MAX_PIXEL_RATIO`). 3배 화면에서도 2배로 그려서 그릴 점 개수를 절반 가까이 줄입니다
- **화면 크기 변화**: `ResizeObserver`가 화면 크기 변화를 알려 주면 `resize()`가 캔버스 크기와 카메라 비율을 다시 맞춥니다
- **탭이 가려질 때**: `onVisibility`(113줄)가 `document.hidden`을 보고 그리기 반복(`setAnimationLoop`)을 멈췄다가, 돌아오면 다시 켭니다

### 메시 (Mesh) = 모양(Geometry) + 재질(Material)
화면에 보이는 물체 하나하나가 메시입니다. 캔은 메시 여러 개를 묶은 것입니다 (`src/three/createCan.ts`).
- 몸통: `CylinderGeometry` 원기둥, 위아래가 뚫린 통(`createBody`, 22줄)
- 어깨와 바닥: `LatheGeometry`. 옆에서 본 단면 선을 점 몇 개로 그린 뒤 Y축으로 한 바퀴 돌려 만든 모양입니다. 도자기 물레와 같은 원리입니다(`createTop` 34줄, `createBottom` 64줄)
- 테두리: `TorusGeometry` 도넛 모양
- 고리: 위에서 본 모양을 `Shape`로 그리고(손가락 구멍은 `holes`) `ExtrudeGeometry`로 두께를 줬습니다(`tabShape` 79줄, `createTab` 102줄). 고리는 리벳 자리에 축(`tabPivot`)을 두어 나중에 젖히는 연출에서 이 축만 돌리면 됩니다

### 그룹 (Group)
메시를 묶는 상자입니다. 캔은 두 겹으로 묶었습니다.
- `root`: 둥둥 뜨는 위아래 움직임과 기울기
- `spin`: 끌어서 돌리는 좌우 회전
- 두 움직임을 따로 맡겨서 서로 섞이지 않게 했습니다

### 재질 (Material)
표면이 빛을 어떻게 받는지 정합니다.
- 알루미늄 부분: `MeshStandardMaterial`, 금속도 1, 거칠기 0.22 (`aluminumMaterial`, 18줄)
- 라벨 몸통: `MeshPhysicalMaterial`. 금속 위에 인쇄한 느낌을 내려고 금속도를 0.55로 두고, 위에 투명 코팅층(`clearcoat`)을 얹어 반짝이는 반사가 한 겹 더 보이게 했습니다

### 텍스처 (CanvasTexture)
라벨 그림은 이미지 파일이 아니라 코드로 그렸습니다 (`src/three/labelTexture.ts`).
- 보이지 않는 2D 캔버스에 배경 그러데이션, 사선 띠, 방울, 브랜드 이름을 그리고 `CanvasTexture`로 바꿔 몸통 재질의 `map`에 넣습니다
- 캔버스의 가로가 캔 둘레 한 바퀴, 세로가 몸통 높이에 대응합니다. 이름을 둘레의 앞뒤 두 곳에 그려서 어느 쪽으로 돌려도 이름이 보입니다
- 색 공간을 sRGB로 지정해야 색이 흐리게 나오지 않습니다

### 조명: 환경 조명 (RoomEnvironment) + 방향 조명
- 금속은 주변이 비쳐 보여야 금속처럼 보입니다. 외부 이미지 없이 three에 들어 있는 `RoomEnvironment`(방 모양 장면)를 `PMREMGenerator`로 반사용 텍스처로 바꿔 `scene.environment`에 넣었습니다(`createEnvironment`, 69줄). 장면 안 모든 재질이 이 방을 비춥니다
- 환경 조명만 있으면 밋밋해서, 앞쪽 흰 조명 하나와 뒤쪽에서 비추는 분홍, 하늘색 조명을 더해 캔 가장자리에 색 띠가 생기게 했습니다(`addLights`, 80줄)

### 그리기 반복 (Animation loop)
- `tick`(122줄)이 매 프레임 불립니다. `Timer`로 지난 프레임과의 시간 차(`dt`)를 재서 움직임에 곱하기 때문에, 화면이 초당 60번 그려지든 120번 그려지든 같은 빠르기로 움직입니다

### 끌어서 돌리기 (Pointer Events, `src/three/SpinControl.ts`)
제스처 라이브러리 없이 직접 만들었습니다.
- `pointerdown`(48줄): 끌기 시작. `setPointerCapture`로 손가락이 화면 밖으로 나가도 계속 이 요소가 움직임을 받습니다
- `pointermove`(59줄): 움직인 가로 거리만큼 캔을 돌리고, 그 순간의 속도를 기억합니다
- `pointerup`(75줄): 손을 떼면 기억한 속도로 계속 돕니다. 손가락을 멈춘 채 떼면 돌지 않게 마지막 움직임이 80ms보다 오래됐으면 속도를 버립니다
- `update`(32줄): 손을 뗀 뒤 속도가 지수 감쇠로 서서히 기본 회전 속도(초당 0.45 라디안)로 돌아갑니다. 그래서 "천천히 돌던 캔을 세게 돌리면 빨리 돌다가 다시 천천히" 돕니다
- 세로로 끌면 캔이 조금 기울었다가 손을 떼면 바로 섭니다

### 스크롤과 확대 막기
- `src/index.css`의 `body`: `touch-action: none`, `overscroll-behavior: none`, `overflow: hidden`
- `index.html` viewport의 `user-scalable=no`
- iOS 사파리는 이 설정을 무시하고 두 손가락 확대를 허용해서 `src/main.tsx`에서 `gesturestart` 이벤트를 직접 막습니다

### 3D와 화면 글자를 나눈 방법
- 3D 캔버스 위에 React 화면을 겹치고, 겹친 층에 `pointer-events: none`을 줘서 빈 곳을 누르면 아래 캔으로 지나가게 했습니다. 버튼만 `pointer-events: auto`로 눌리게 합니다

## 2단계 (2026-12-19): 방법 안내, 타이밍 맞추기, 결과 카드

타이틀 → 방법 안내 → 타이밍 맞추기 → 결과 카드 → 다시 하기로 한 바퀴가 돕니다. 새 파일은 이렇습니다.

| 파일 | 하는 일 |
|---|---|
| `src/App.tsx` | 지금 어느 화면인지(`screen` 상태)를 들고, 화면이 바뀌면 3D 장면에 알려 줍니다 |
| `src/screens/GuideScreen.tsx` | 세 줄 안내와 "다음" 버튼 |
| `src/screens/TimingScreen.tsx` | 게이지, 표시, 기회 점, 탄산 표시, 큰 버튼 |
| `src/screens/ResultScreen.tsx` | 성공과 실패 카드, 다시 하기, 공유하기, 데모 표시 |
| `src/lib/timing.ts` | 타이밍 규칙(표시 위치 계산, 맞혔는지 판정, 통과와 실패 판정) |
| `src/lib/share.ts` | 공유하기와 주소 복사 |

### 캔버스 하나를 계속 쓰면서 화면만 바꾸기
- `App.tsx`의 `Stage3D`는 화면이 바뀌어도 다시 만들어지지 않습니다. 바뀌는 것은 그 위에 겹친 React 화면뿐입니다
- 화면이 바뀌면 `useEffect`(34줄)가 `sceneController.setLayout()`을 불러 "이제 이 화면이야"라고만 알립니다. React는 3D 안을 직접 만지지 않고, 3D 쪽에 열어 둔 메서드 두 개(`setLayout`, `shake`)만 부릅니다

### 카메라 움직임 (화면마다 캔 자리 바꾸기)
- `SceneController.ts` 16줄 `LAYOUTS`: 화면마다 카메라가 바라보는 높이(`lookY`)와 뒤로 물러나는 거리(`extra`)를 적어 둔 표입니다. 바라보는 점을 내리면 캔이 화면 위로 올라가고, 멀어지면 캔이 작아집니다. 그래서 안내 카드와 결과 카드가 캔을 가리지 않습니다
- `easeCamera`(137줄): 목표 자리로 한 번에 뛰지 않고 매 프레임 남은 거리의 일정 비율만큼 다가갑니다(지수 감쇠, 1단계의 회전 감속과 같은 식). 그래서 화면이 바뀔 때 카메라가 부드럽게 미끄러집니다
- `camera.lookAt()`으로 바라보는 점을 정합니다

### 캔 흔들기 (성공할 때마다)
- `shake()`(70줄)는 남은 흔들림 시간만 0.6초로 채웁니다. 실제 흔들기는 `applyShake`(144줄)가 매 프레임 합니다
- 사인 곡선으로 빠르게 좌우로 기울이고(`rotation.z`), 옆으로 살짝 밀고(`position.x`), 조금 커졌다가(`scale`), 남은 시간에 비례해 약해집니다

### 타이밍 맞추기 (`TimingScreen.tsx`, `lib/timing.ts`)
- 표시 위치: `markerPosition`(timing.ts 14줄)이 시간으로 0~1 사이 위치를 계산합니다. 톱니 모양이 아니라 세모 모양으로 오가서 양 끝에서 같은 빠르기로 되돌아옵니다. 기회가 지날수록 조금씩 빨라집니다
- 표시는 매 프레임 움직이므로 React 상태로 두지 않습니다. 상태로 두면 초당 60번 화면 전체를 다시 그립니다. 대신 `requestAnimationFrame` 반복(47줄)에서 CSS 변수 `--pos`만 바꾸고, CSS는 `transform`으로만 옮깁니다(그리기 부담이 가장 적은 속성)
- 판정: `judge`(20줄)는 가운데에서 0.12 안쪽이면 성공. `verdictOf`(25줄)는 세 번 맞히면 통과, 남은 기회를 다 맞혀도 세 번이 안 되면 바로 실패로 넘깁니다
- 버튼은 `click`이 아니라 `pointerdown`(120줄)으로 받습니다. `click`은 손가락을 뗄 때 오기 때문에 누른 순간보다 늦습니다. PC에서는 스페이스나 엔터도 됩니다(82줄)
- 탄산 표시는 CSS입니다. 성공 횟수/3을 `--level`로 넘기면 `scaleY`로 아래에서부터 차오릅니다

### 결과 카드와 공유하기 (`ResultScreen.tsx`, `lib/share.ts`)
- `shareOrCopy`(share.ts 11줄): `navigator.share`(Web Share API)가 있으면 휴대폰 공유 창을 띄웁니다. 사용자가 창을 닫으면(`AbortError`) 아무 말도 하지 않고, 공유 기능이 없거나 다른 오류면 주소를 복사합니다
- 주소 복사(`copyText`, 28줄)는 `navigator.clipboard`를 먼저 쓰고, 막혀 있으면 보이지 않는 입력칸에 주소를 넣고 `execCommand('copy')`하는 옛 방식으로 한 번 더 해 봅니다
- 결과는 화면 위 말풍선에 "주소를 복사했어요"처럼 나옵니다

### 다시 하기
- `App.tsx` 53줄 `key={round}`: 다시 하기마다 `round` 숫자를 올립니다. React는 `key`가 바뀌면 그 화면을 새로 만들기 때문에 점수와 기회가 따로 지우지 않아도 처음으로 돌아갑니다
- 다시 하기는 방법 안내를 건너뛰고 놀이 화면부터 시작합니다(`FIRST_PLAY_SCREEN`)

### 확인한 것 (Edge, 휴대폰 크기 390x844와 PC 크기 1366x768)
- 자동으로 가운데를 노려 누른 판: 세 번 성공 → 성공 카드. 공유 기능이 없는 브라우저처럼 만들고 공유하기를 누르니 "주소를 복사했어요"가 나왔습니다
- 자동으로 가장자리에서 누른 판: 세 번 실패하자 남은 두 번을 기다리지 않고 실패 카드로 갔습니다
- 두 판 모두 다시 하기를 누르면 "기회 1/5, 성공 0/3"으로 돌아갔습니다
- 휴대폰 공유 창은 실제 휴대폰에서만 확인할 수 있어서 아직 확인하지 않았습니다

## 고친 기록

(휴대폰에서 확인하고 고친 것을 날짜와 함께 한 줄씩 적습니다)
