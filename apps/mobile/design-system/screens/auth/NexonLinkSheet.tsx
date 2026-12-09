/**
 * today 머리의 `넥슨 ID 연동하기` 가 여는 연동 시트의 브라우저 판. 제목 · 설명 두 줄 · 넥슨 버튼 · 소개 링크가 왼쪽 정렬로 선다
 */
import type { NexonLinkSheet as AppNexonLinkSheet } from '../../../src/app/auth/NexonLinkSheet'
import { Text } from '../../parts/atoms/Text'
import { NexonLoginButton } from '../../parts/molecules/NexonLoginButton'
import { BottomSheet } from '../../parts/organisms/BottomSheet'
import { View } from '../../native'
import { DataUtilLoginLink } from './DataUtilLoginLink'

const TITLE = '넥슨 ID 연동하기'

export function NexonLinkSheet(props: Parameters<typeof AppNexonLinkSheet>[0]): React.JSX.Element {
  return (
    <BottomSheet
      label={TITLE}
      onClose={props.onClose}
      // 제목은 머리에 둔다. 머리가 없으면 핸들 띠에 바탕이 없어 끌어 올릴 때 그 뒤로 내용이 비친다. `px-2` 는 껍데기 머리의 16 을 아래 본문의 24 에 맞춘다.
      header={<Text className="px-2 text-base font-bold text-text">{TITLE}</Text>}
    >
      <View className="gap-5 px-6">
        {/* 줄은 손으로 나눈다. 자동 줄바꿈은 폭에 따라 말 가운데서 꺾는다. 두 줄 모두 폭 320 에서 한 줄에 든다. */}
        <View>
          <Text className="text-xs text-text-muted">일부 기능은 넥슨 로그인으로만 쓸 수 있어요.</Text>
          <Text className="text-xs text-text-muted">앞으로 나오는 기능도 넥슨 로그인을 기준으로 만들어요.</Text>
        </View>

        <View className="gap-3">
          <NexonLoginButton onPress={props.onSignIn} />
          <DataUtilLoginLink />
        </View>
      </View>
    </BottomSheet>
  )
}
