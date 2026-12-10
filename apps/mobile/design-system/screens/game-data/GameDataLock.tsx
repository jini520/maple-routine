/**
 * 게임 데이터를 다 받기 전에 앱을 가리는 잠금 화면의 브라우저 판.
 */
import type { GameDataProgress, GameDataStatus } from '@maple-routine/core/features/game-data/sync'

import { TABULAR_NUMS } from '../../../src/constants/style/text-styles'
import { View } from '../../native'
import { Button } from '../../parts/atoms/Button'
import { CloudDownloadIcon } from '../../parts/atoms/Icon'
import { ProgressBar } from '../../parts/atoms/ProgressBar'
import { Spinner } from '../../parts/atoms/Spinner'
import { Text } from '../../parts/atoms/Text'
import { ErrorState } from '../../parts/molecules/ErrorState'
import { InsetRow } from '../../parts/molecules/InsetRow'
import { ModalHeader } from '../../parts/molecules/ModalHeader'
import { ModalSurface } from '../../parts/organisms/Modal'
import { LockStepRow } from '../LockStepRow'

function noop(): void {}

/** 소수 한 자리 MB. 1MB 를 1,000,000 바이트로 센다 */
function mb(bytes: number): string {
  return (bytes / 1_000_000).toFixed(1)
}

function Header(props: { title: string; description: string }): React.JSX.Element {
  return <ModalHeader icon={CloudDownloadIcon} tone="primary" title={props.title} description={props.description} />
}

function SizeRow(props: { label: string; bytes: number | null }): React.JSX.Element {
  return (
    <InsetRow
      label={props.label}
      trailing={props.bytes === null ? <Spinner size={14} /> : undefined}
      value={props.bytes === null ? undefined : `${mb(props.bytes)}MB`}
    />
  )
}

function Confirm(props: { progress: GameDataProgress }): React.JSX.Element {
  const { dataBytes, imageTotal } = props.progress
  const known = dataBytes !== null

  return (
    <View className="gap-4">
      <Header title="추가 리소스 다운로드" description="필요한 데이터를 다운로드 합니다" />
      <View className="gap-1.5">
        <SizeRow label="게임 데이터" bytes={dataBytes} />
        <SizeRow label="이미지 데이터" bytes={known ? imageTotal : null} />
      </View>
      <View className="flex-row items-center justify-between px-0.5">
        <Text className="text-xs text-text-muted">받을 크기</Text>
        {known && (
          <Text className="text-xs font-semibold text-primary-ink" style={TABULAR_NUMS}>
            {`모두 ${mb(dataBytes + imageTotal)}MB`}
          </Text>
        )}
      </View>
      <Button
        variant="primary"
        disabled={!known}
        onPress={noop}
        className={`w-full flex-row items-center justify-center${known ? '' : ' opacity-50'}`}
      >
        확인
      </Button>
    </View>
  )
}

function Progress(props: { progress: GameDataProgress }): React.JSX.Element {
  const { dataBytes, imageBytes, imageTotal } = props.progress
  const dataKnown = dataBytes !== null
  const imagesDone = dataKnown && imageBytes >= imageTotal
  const total = (dataBytes ?? 0) + imageTotal
  const done = (dataBytes ?? 0) + imageBytes
  const percent = dataKnown && total > 0 ? Math.floor((done * 100) / total) : 0

  return (
    <View className="gap-4">
      <Header title="게임 데이터를 받고 있어요" description="처음 한 번만 받아요" />

      <View className="gap-1.5">
        <LockStepRow
          testID="game-data-step-data"
          label="게임 데이터"
          state={dataKnown ? 'done' : 'run'}
          right={dataKnown ? `${mb(dataBytes)}MB` : undefined}
        />
        <LockStepRow
          testID="game-data-step-images"
          label="이미지 데이터"
          state={!dataKnown ? 'wait' : imagesDone ? 'done' : 'run'}
          right={!dataKnown ? '대기' : imagesDone ? `${mb(imageTotal)}MB` : `${mb(imageBytes)} / ${mb(imageTotal)}MB`}
        />
      </View>

      <View className="gap-1.5">
        <ProgressBar percent={percent} aria={{ now: percent, max: 100 }} animated />
        <View className="flex-row items-center justify-between">
          <Text className="text-xs text-text" style={TABULAR_NUMS}>
            {dataKnown ? `${mb(done)} / ${mb(total)}MB` : ''}
          </Text>
          <Text className="text-xs font-semibold text-primary-ink" style={TABULAR_NUMS}>
            {`${percent}%`}
          </Text>
        </View>
      </View>
    </View>
  )
}

export function GameDataLock(props: { status: GameDataStatus }): React.JSX.Element | null {
  if (props.status.phase === 'checking' || props.status.phase === 'ready') return null

  return (
    <View testID="game-data-lock" className="absolute inset-0 items-center justify-center bg-scrim px-4">
      <ModalSurface>
        {props.status.phase === 'failed' ? (
          <ErrorState
            title="게임 데이터를 받지 못했습니다"
            description="네트워크 연결을 확인한 뒤 다시 시도해주세요."
            action={{ label: '다시 시도', onClick: noop }}
          />
        ) : props.status.phase === 'confirm' ? (
          <Confirm progress={props.status.progress} />
        ) : (
          <Progress progress={props.status.progress} />
        )}
      </ModalSurface>
    </View>
  )
}
