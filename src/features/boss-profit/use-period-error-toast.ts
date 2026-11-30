import { useEffect, useRef } from 'react'
import { useToastStore } from '../toast/store'

// 보스 수익 기간 로드 실패를 토스트로 알리는 훅.
//
// 카드가 있을 때만 부른다. 기간 라벨·이전/다음 버튼·캐릭터 카드가 그 자리에 남으므로 실패는
// 이벤트다. 카드가 아예 없으면 문구가 사라진 자리에 빈 칸이 남으므로 화면이 `ErrorState` 를
// 그린다.
//
// 문구는 그 `ErrorState` 의 제목과 같다. 같은 실패의 두 얼굴이 다른 말을 하면 안 된다.
//
// 중복 방지가 스케줄러 훅과 다른 것은 여기서 오는 신호가 문자열 상태(`periodState`)이기
// 때문이다. 그래서 기간 키를 가드로 쓰되 로딩이 시작되면 비운다. 그러지 않으면 다시 시도를
// 눌러 같은 기간이 또 실패했을 때 아무 반응이 없다.
//
// 가드는 훅의 ref 가 아니라 모듈에 둔다. 떠난 페이지는 보이지 않는 채로 새로 마운트되고 기간 값은 쿼리 캐시에 남는데, ref 는
// 그 수명이 화면과 같아 사용자가 닫은 실패를 다른 페이지 위에 다시 띄운다. 이 훅을 부르는 화면은 보스 수익 하나다.
let announcedPeriodKey: string | null = null

export function resetPeriodLoadErrorToastForTests(): void {
  announcedPeriodKey = null
}

export function usePeriodLoadErrorToast(params: {
  isFailed: boolean
  isLoading: boolean
  periodKey: string
  onRetry: () => void
}): void {
  const { isFailed, isLoading, periodKey } = params
  // 콜백은 매 렌더 새 클로저라 dep에 넣지 않는다. 토스트 액션은 한참 뒤(사용자 클릭)에 실행되므로
  // 그때의 최신 값을 써야 한다. 렌더 중 ref 쓰기는 금지라 effect에서 갱신한다.
  const onRetryRef = useRef(params.onRetry)
  useEffect(() => {
    onRetryRef.current = params.onRetry
  })

  useEffect(() => {
    if (isLoading) {
      announcedPeriodKey = null
      return
    }
    if (!isFailed || announcedPeriodKey === periodKey) {
      return
    }
    announcedPeriodKey = periodKey

    useToastStore.getState().showError('이 기간을 불러오지 못했습니다', {
      label: '다시 시도',
      onClick: () => onRetryRef.current(),
    })
  }, [isFailed, isLoading, periodKey])
}
