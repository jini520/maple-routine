import { Spinner } from '../atoms/Spinner'

/**
 * 불러오는 중의 자리. 앱의 `LoadingState` 와 같이 `panel` 판 가운데에 도는 링과 흐린 글을 세운다. 목록 칸 안은 `inline`(링 24 · 글 12),
 * 페이지 한 열을 차지하는 자리는 `page`(링 32 · 글 14 · 높이 132 부터)다.
 *
 * @example <LoadingState message="불러오고 있어요" />
 */
export function LoadingState({ message, size = 'inline' }: { readonly message: string; readonly size?: 'inline' | 'page' }) {
  const page = size === 'page'
  return (
    <div
      role="status"
      aria-busy="true"
      className={`flex flex-col items-center justify-center gap-3 rounded-[14px] bg-panel p-6 ${page ? 'min-h-[132px]' : ''}`}
    >
      <Spinner size={page ? 32 : 24} />
      <p className={`text-center text-text-muted ${page ? 'text-sm' : 'text-xs'}`}>{message}</p>
    </div>
  )
}
