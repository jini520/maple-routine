/**
 * 기기 변환이 실패했을 때 앱을 가리는 패널의 브라우저 판.
 */
import { View } from '../../native'
import { ErrorState } from '../../parts/molecules/ErrorState'
import { ModalSurface } from '../../parts/organisms/Modal'

function noop(): void {}

export function DeviceConversionFailed(): React.JSX.Element {
  return (
    <View testID="device-conversion-failed" className="absolute inset-0 items-center justify-center bg-scrim px-4">
      <ModalSurface>
        <ErrorState
          title="기록을 옮기지 못했습니다"
          description="기기에 저장된 기록은 그대로입니다. 다시 시도해주세요."
          action={{ label: '다시 시도', onClick: noop }}
        />
      </ModalSurface>
    </View>
  )
}
