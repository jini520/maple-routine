import type { ReactNode } from 'react'

/**
 * 모든 페이지의 틀. 상단 바 · 공지 줄 · 본문 · footer 를 1200 폭으로 가운데에 쌓는다. 상단 바 · 공지 줄 · footer 는
 * 로그인과 창을 다루는 클라이언트 부품이라 레이아웃이 배선해 넘긴다.
 *
 * 본문 위끝은 늘 196 이다(위 여백 24 · 상단 바 86 · 13 · 공지 줄 54 · 19). 공지 줄의 자리는 높이를 못박아 공지가 없는 때도 비워 두어
 * 페이지마다 본문 위치가 같게 한다. 본문 최소 높이는 화면 높이에서 본문 위끝 196, footer 위 여백 48, footer 의 단풍잎 칸 위끝 228 을 뺀 값이다.
 * 내용이 짧아도 스크롤 맨 위에서 단풍잎 칸이 보이지 않게 하려는 것이다.
 *
 * 바깥 판은 창 밖으로 나간 것을 자르고 본문 폭보다 좁아지지 않는다. 본문 밖 여백에 그리는 것(보드 화살표 · 단상 그림의 투명한 테두리)이
 * 여백이 모자란 창에서 빈 곳만 넘기는 가로 스크롤을 만들지 않게 하고, 창이 본문보다 좁을 때는 넘겨서 본문을 다 보게 하려는 것이다.
 *
 * @example
 * <PageFrame topBar={<SiteTopBar />} noticeBar={<SiteNoticeBar />} footer={<SiteFooter />}>{children}</PageFrame>
 */
export function PageFrame({
  topBar,
  noticeBar,
  footer,
  children,
}: {
  readonly topBar: ReactNode
  readonly noticeBar: ReactNode
  readonly footer: ReactNode
  readonly children: ReactNode
}) {
  return (
    <div className="min-w-[1200px] overflow-x-clip">
      <div className="mx-auto flex w-[1200px] flex-col pt-6">
        {topBar}
        <div className="mt-[13px] h-[54px]">{noticeBar}</div>
        <main className="mt-[19px] min-h-[calc(100dvh-472px)]">{children}</main>
        <div className="mt-12">{footer}</div>
      </div>
    </div>
  )
}
