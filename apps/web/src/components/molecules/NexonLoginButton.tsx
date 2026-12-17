/**
 * 넥슨 ID 로그인 버튼. 모양은 넥슨의 `로그인 버튼 사용 가이드` 가 정해서 이 사이트의 디자인 시스템을 따르지 않는다. 색 · 모서리 ·
 * 심볼 · 글자가 넥슨이 준 그림 한 장(`public/nexon/login-button-wide-center.png`, 712 × 96) 안에 있고 다시 그리지 않는다.
 *
 * 그림은 상자 안에 비율을 지켜 맞춘다. 가이드가 글자의 왜곡 · 변형을 막는다. 상자 크기는 부르는 쪽이 정한다.
 *
 * @example
 * <NexonLoginButton onClick={start} className="h-[46px] w-[342px]" />
 */
export function NexonLoginButton({ onClick, className }: { readonly onClick: () => void; readonly className: string }) {
  return (
    <button type="button" onClick={onClick} aria-label="넥슨ID 로그인" className={`relative shrink-0 ${className}`}>
      <img src="/nexon/login-button-wide-center.png" alt="" className="size-full object-contain" />
    </button>
  )
}
