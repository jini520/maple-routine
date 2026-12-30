import { Check } from 'lucide-react'

/** 그림을 덮는 색. 테마에 검정이 없어 값을 직접 적는다 */
const SHADE = 'rgb(0 0 0 / 0.42)'

/**
 * 끝낸 그림을 어둡게 덮고 가운데에 놓는 흰 체크. 감싸는 상자가 `relative` 나 `absolute` 이고 모서리를 자른다.
 *
 * @example <DoneShade checkSize={13} />
 */
export function DoneShade({ checkSize }: { readonly checkSize: number }) {
  return (
    <span aria-hidden="true" style={{ backgroundColor: SHADE }} className="absolute inset-0 flex items-center justify-center">
      <Check size={checkSize} strokeWidth={3.5} className="text-white" />
    </span>
  )
}
