// 공유하기: Web Share API가 있으면 휴대폰 공유 창을 띄우고,
// 없거나 실패하면 지금 주소를 복사한다.

export type ShareResult = 'shared' | 'copied' | 'cancelled' | 'failed'

type ShareInput = {
  title: string
  text: string
}

export async function shareOrCopy({ title, text }: ShareInput): Promise<ShareResult> {
  const url = window.location.href

  if (typeof navigator.share === 'function') {
    try {
      await navigator.share({ title, text, url })
      return 'shared'
    } catch (error: unknown) {
      // 사용자가 공유 창을 닫은 것은 실패가 아니다
      if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled'
      // 그 밖의 오류는 주소 복사로 넘어간다
    }
  }

  return (await copyText(url)) ? 'copied' : 'failed'
}

async function copyText(text: string): Promise<boolean> {
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text)
      return true
    } catch {
      // 권한이 막힌 브라우저는 아래 옛 방식으로 한 번 더 해 본다
    }
  }
  return copyWithTextarea(text)
}

function copyWithTextarea(text: string): boolean {
  const area = document.createElement('textarea')
  area.value = text
  area.setAttribute('readonly', '')
  area.style.position = 'fixed'
  area.style.opacity = '0'
  document.body.appendChild(area)
  area.select()
  let ok = false
  try {
    ok = document.execCommand('copy')
  } catch {
    ok = false
  }
  area.remove()
  return ok
}
