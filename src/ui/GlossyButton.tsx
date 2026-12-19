import type { ButtonHTMLAttributes } from 'react'

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  size?: 'normal' | 'big'
  variant?: 'brand' | 'ghost'
}

// 광택이 도는 둥근 버튼. 모든 화면이 이 버튼 하나를 같이 쓴다.
// brand는 분홍 버튼, ghost는 덜 중요한 동작에 쓰는 유리 느낌 버튼이다.
export function GlossyButton({ size = 'normal', variant = 'brand', className = '', ...rest }: Props) {
  return (
    <button
      type="button"
      className={`glossy-btn glossy-btn--${size} glossy-btn--${variant} ${className}`}
      {...rest}
    />
  )
}
