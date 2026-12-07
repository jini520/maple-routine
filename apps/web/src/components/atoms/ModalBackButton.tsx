import { ChevronLeft } from 'lucide-react'

/**
 * 창 머리의 뒤로. 바탕 원 없는 24 꺾쇠(`‹`)이고, 부르는 쪽이 제목 바로 앞에 6 띄워 둔다. 앱 시트 머리의 `‹ 제목` 과 같은 모양이다.
 *
 * 닫기 X 와 같은 둥근 단추로 그리면 X 와 짝으로 읽혀 제목과 떨어져 보인다.
 *
 * @example <ModalBackButton onClick={back} />
 */
export function ModalBackButton({ label = '뒤로', onClick }: { readonly label?: string; readonly onClick: () => void }) {
  return (
    <button type="button" aria-label={label} onClick={onClick} className="flex h-7 w-6 shrink-0 items-center justify-center text-text hover:text-text-muted">
      <ChevronLeft size={24} strokeWidth={2} aria-hidden="true" />
    </button>
  )
}
