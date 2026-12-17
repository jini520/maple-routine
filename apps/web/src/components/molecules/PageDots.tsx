/**
 * 쪽 점. 지금 쪽만 `accent` 이고 나머지는 흐린 점이다. 한 쪽뿐이면 그리지 않는다.
 *
 * @example <PageDots className="mt-auto" count={pageCount} current={page} />
 */
export function PageDots({
  count,
  current,
  className = '',
}: {
  readonly count: number
  readonly current: number
  readonly className?: string
}) {
  if (count < 2) return null
  return (
    <div aria-label={`${count}쪽 가운데 ${current + 1}쪽`} role="img" className={`flex justify-center gap-1.5 ${className}`}>
      {Array.from({ length: count }, (_, index) => (
        <span key={index} className={`size-1.5 rounded-full ${index === current ? 'bg-accent' : 'bg-text-subtle opacity-35'}`} />
      ))}
    </div>
  )
}
