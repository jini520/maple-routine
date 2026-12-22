import type { ReactNode } from 'react'

import { API_KEY_DELETE_COPY } from '@maple-routine/core/features/account-manage/copy'
import { deletionDateText } from '@maple-routine/core/features/auth/account-deletion'

import type { Cards } from '../../card'
import { View } from '../../native'
import { AlertTriangleIcon, CalendarClockIcon, KeyRoundIcon, StoreIcon } from '../../parts/atoms/Icon'
import { InsetNote, InsetRow } from '../../parts/molecules/InsetRow'
import { NoticeModal } from '../../parts/organisms/NoticeModal'

const noop = (): void => undefined

/** 2026년 12월 8일에 계정 삭제를 요청한 30일 뒤. 웹 디자인 시스템의 계정 삭제 안내와 같은 날이다 */
const DELETES_AT = new Date(2027, 0, 7)

/** 모달 층이 덮는 장면 상자. 앱의 화면 한 장 자리 */
function Scene(props: { label: string; height: number; children: ReactNode }): React.JSX.Element {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs text-text-muted">{props.label}</span>
      <div className="relative overflow-hidden rounded-xl" style={{ width: 360, height: props.height }}>
        {props.children}
      </div>
    </div>
  )
}

/**
 * 닫기 X 와 부 버튼의 네 조합. 문구는 그 조합을 쓰는 앱의 모달 그대로다(스토어 업데이트 · 계정 삭제 예정 · 개발 단계 키 · API 키 삭제)
 */
export const cards: Cards = {
  NoticeModal: {
    height: 800,
    width: 776,
    render: () => (
      <div className="grid grid-cols-2 items-start gap-6">
        <Scene label="close 없음 · secondary 없음" height={240}>
          <NoticeModal
            icon={StoreIcon}
            tone="third"
            title="스토어 업데이트가 필요해요"
            description="이 업데이트는 앱 스토어에서 업데이트해야 받을 수 있어요."
            action={{ label: '스토어로 이동', onPress: noop }}
            testId="notice-store"
          />
        </Scene>
        <Scene label="close 없음 · secondary" height={320}>
          <NoticeModal
            icon={CalendarClockIcon}
            tone="primary"
            title="삭제 예정인 계정이에요"
            content={<InsetNote>{`${deletionDateText(DELETES_AT)}에 삭제돼요. 계속 쓰려면 삭제를 취소해 주세요.`}</InsetNote>}
            action={{ label: '삭제 취소', onPress: noop }}
            secondaryAction={{ label: '로그아웃', onPress: noop }}
            testId="notice-deletion"
          />
        </Scene>
        <Scene label="close · link" height={380}>
          <NoticeModal
            icon={KeyRoundIcon}
            tone="primary"
            title="이 키로는 연결할 수 없습니다"
            content={
              <View className="gap-1.5">
                <InsetRow label="넣으신 키" value="개발 단계" valueClassName="text-xs text-text-muted" />
                <InsetRow label="필요한 키" value="서비스 단계" valueClassName="text-xs font-bold text-primary-ink" />
              </View>
            }
            description="넥슨 오픈 API에서 단계를 ‘서비스 단계’로 골라 키를 새로 발급받은 뒤 입력해주세요."
            action={{ label: '다시 입력하기', onPress: noop }}
            link={{ label: '발급 방법 자세히 보기', onPress: noop }}
            onClose={noop}
            testId="notice-development-key"
          />
        </Scene>
        <Scene label="close · secondary danger" height={360}>
          <NoticeModal
            icon={AlertTriangleIcon}
            tone="error"
            title={API_KEY_DELETE_COPY.title}
            content={<InsetNote>{API_KEY_DELETE_COPY.note}</InsetNote>}
            action={{ label: API_KEY_DELETE_COPY.keep, onPress: noop }}
            secondaryAction={{ label: API_KEY_DELETE_COPY.remove, onPress: noop, danger: true }}
            onClose={noop}
            testId="notice-key-delete"
          />
        </Scene>
      </div>
    ),
  },
}
