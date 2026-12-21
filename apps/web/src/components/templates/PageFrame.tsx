import type { ReactNode } from 'react'

import { FRAME_RESPONSIVE } from '../../frame/frame-boot'

/**
 * 모든 페이지의 틀. 상단 바 · 공지 줄 · 본문 · footer 를 가운데에 쌓는다. 상단 바 · 공지 줄 · footer 는 로그인과 창을 다루는 클라이언트
 * 부품이라 레이아웃이 배선해 넘긴다.
 *
 * 폭은 `FRAME_RESPONSIVE` 가 꺼져 있으면 1200 에 고정이다. 켜지면 본문 1200 과 양옆 여백 24 까지만 넓어지고 창이 그보다 좁으면 줄어든다.
 * 배치는 `<html data-frame>` 의 구간마다 바뀐다. 좁음은 위 여백 · 양옆 여백 · 공지 줄이 없다.
 *
 * 공지 줄의 자리는 높이를 못박아 공지가 없는 때도 비워 두어 페이지마다 본문 위치가 같게 한다. 상단 바부터 본문까지를 묶은 판은 화면 높이에서
 * 위 여백 24, footer 위 여백 48, footer 의 단풍잎 칸 위끝 228 을 뺀 높이보다 짧지 않고, 본문이 남는 높이를 채운다. 내용이 짧아도 스크롤 맨
 * 위에서 단풍잎 칸이 보이지 않게 하려는 것이다. 좁음은 위 여백이 없고 footer 가 두 열이라 단풍잎 칸 위끝이 430(저작 고지가 한 줄인
 * 폭)이어서 화면 높이에서 478 을 뺀다. 본문은 세로 flex 라 페이지의 판이 `flex-1` 로 남는 높이를 채울 수 있다. 화면 캔버스는 창이 없어
 * `data-frame-column` 으로 이 판을 찾아 최소 높이를 걷는다.
 *
 * 맨 위 광고(`banner`)를 주면 공지 줄 아래 19(좁음은 머리 아래 12)에 구간마다의 크기로 자리를 둔다. 광고를 띄우지 않는 페이지도 자리는
 * 비워 둔다. 여백 광고(`rails`)는 본문을 감싼 판 안에 놓여, 그 판을 기준으로 본문 밖 여백에 선다. 본문 끝 광고(`endBanner`)는 본문과
 * footer 사이에 놓이고 자리는 그 부품이 잡는다. 광고를 띄우지 않는 페이지에는 자리가 없기 때문이다.
 *
 * 바깥 판은 창 밖으로 나간 것을 자른다. 본문 밖 여백에 그리는 것(보드 화살표 · 단상 그림의 투명한 테두리)이 여백이 모자란 창에서 빈 곳만
 * 넘기는 가로 스크롤을 만들지 않게 하려는 것이다. 1200 고정인 동안은 본문 폭보다 좁아지지 않아 창이 본문보다 좁으면 넘겨서 본문을 다 본다.
 *
 * @example
 * <PageFrame topBar={<SiteTopBar />} noticeBar={<SiteNoticeBar />} footer={<SiteFooter />} rails={<SiteAdRails />}>{children}</PageFrame>
 */
export function PageFrame({
  topBar,
  noticeBar,
  footer,
  banner,
  rails,
  endBanner,
  children,
}: {
  readonly topBar: ReactNode
  readonly noticeBar: ReactNode
  readonly footer: ReactNode
  /** 맨 위 광고. 주지 않으면 자리도 없다 */
  readonly banner?: ReactNode
  /** 여백 광고 */
  readonly rails?: ReactNode
  /** 본문 끝 광고 */
  readonly endBanner?: ReactNode
  readonly children: ReactNode
}) {
  const width = FRAME_RESPONSIVE ? 'w-full max-w-[1248px] px-6 phone:px-0 phone:pt-0' : 'w-[1200px]'
  return (
    <div className={FRAME_RESPONSIVE ? 'overflow-x-clip' : 'min-w-[1200px] overflow-x-clip'}>
      <div className={`mx-auto flex flex-col pt-6 ${width}`}>
        <div data-frame-column className="flex min-h-[calc(100dvh-300px)] flex-col phone:min-h-[calc(100dvh-478px)]">
          {topBar}
          <div className="mt-[13px] h-[54px] phone:hidden">{noticeBar}</div>
          {banner === undefined ? null : (
            <div className="mx-auto mt-[19px] flex h-[90px] w-[970px] mid:w-[728px] phone:mt-3 phone:h-[100px] phone:w-[320px] ad-468:h-[60px] ad-468:w-[468px]">
              {banner}
            </div>
          )}
          <div className={`relative mt-[19px] flex flex-1 flex-col ${banner === undefined ? 'phone:mt-0' : 'phone:mt-3'}`}>
            <main className="flex flex-1 flex-col">{children}</main>
            {rails}
          </div>
        </div>
        {endBanner}
        <div className="mt-12">{footer}</div>
      </div>
    </div>
  )
}
