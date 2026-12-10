/**
 * 앞서 쓰던 계정의 올리지 못한 기록을 버리고 로그인할지 묻는 모달의 브라우저 판. 주 버튼이 `그만두기` 이고 그 아래 위험 색 `버리고 로그인`
 * 이 선다. 두 버튼과 닫기는 일을 하지 않는다.
 *
 * 앱은 묻기 스토어의 기록 수를 읽는다. 브라우저 판은 그 수를 장면 값으로 받는다
 */
import { AlertTriangleIcon } from '../../parts/atoms/Icon'
import { InsetNote } from '../../parts/molecules/InsetRow'
import { NoticeModal } from '../../parts/organisms/NoticeModal'

/** 동기화하지 못한 기록 장면 하나의 값. 앱의 묻기 스토어가 드는 것이다 */
export interface UnsyncedRecordsModalScene {
  /** 서버에 올리지 못한 기록 수. `null` 이면 묻지 않아 아무것도 그리지 않는다 */
  readonly count: number | null
}

function noop(): void {}

/**
 * 동기화하지 못한 기록 모달
 * @example <UnsyncedRecordsModal scene={{ count: 12 }} />
 */
export function UnsyncedRecordsModal(props: { readonly scene: UnsyncedRecordsModalScene }): React.JSX.Element | null {
  const { count } = props.scene
  if (count === null) return null

  return (
    <NoticeModal
      icon={AlertTriangleIcon}
      tone="error"
      title="동기화하지 못한 기록이 있습니다"
      content={
        <InsetNote>{`앞서 쓰던 계정의 기록 ${count}건을 아직 서버에 올리지 못했습니다. 버리고 로그인하면 이 기기에서 지워지고 되살릴 수 없습니다.`}</InsetNote>
      }
      action={{ label: '그만두기', onPress: noop }}
      secondaryAction={{ label: '버리고 로그인', onPress: noop, danger: true }}
      onClose={noop}
      testId="unsynced-records-overlay"
    />
  )
}
