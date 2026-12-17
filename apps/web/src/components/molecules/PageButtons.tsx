import { IconButton } from '../atoms/IconButton'

/**
 * 위젯 제목 줄 오른쪽의 이전 · 다음 단추. 첫 쪽의 이전과 마지막 쪽의 다음은 누를 수 없다. 한 쪽뿐이면 그리지 않는다.
 *
 * @example <PageButtons page={page} pageCount={pageCount} onPage={setPage} />
 */
export function PageButtons({
  page,
  pageCount,
  onPage,
}: {
  readonly page: number
  readonly pageCount: number
  readonly onPage: (page: number) => void
}) {
  if (pageCount < 2) return null
  return (
    <div className="flex shrink-0 gap-[5px]">
      <IconButton label="이전 메이플 ID" icon="prev" filled disabled={page === 0} onClick={() => onPage(page - 1)} />
      <IconButton label="다음 메이플 ID" icon="next" filled disabled={page >= pageCount - 1} onClick={() => onPage(page + 1)} />
    </div>
  )
}
