import { expandItems, type SingleItemKind } from '@shared/room-scene-layout';
import type { RoomScene } from '@shared/schemas/room-scene';

/** 화면 읽기 프로그램에 알려 줄 물건 이름과 세는 말 (러그·화분·조명 같은 꾸밈은 빼고, 이 순서로) */
const NAMES: [SingleItemKind, string, '대' | '개'][] = [
  ['grand', '그랜드 피아노', '대'],
  ['upright', '업라이트 피아노', '대'],
  ['cello', '첼로', '대'],
  ['stage', '무대', '개'],
  ['stand', '보면대', '개'],
  ['chair', '의자', '개'],
  ['seat', '객석 의자', '개'],
  ['speaker', '스피커', '개'],
];

/**
 * 3D 모형을 말로 설명한다. 예) "관현악 A 3D 모형. 업라이트 피아노 1대, 보면대 6개가 있어요."
 * 이 파일은 three를 가져오지 않는다 (3D 자리에서 쓰므로).
 */
export function describeScene(name: string, scene: RoomScene) {
  const placed = expandItems(scene.items);
  const parts = NAMES.flatMap(([kind, label, counter]) => {
    const count = placed.filter((item) => item.kind === kind).length;
    return count > 0 ? [`${label} ${count}${counter}`] : [];
  });
  const head = `${name} 3D 모형.`;
  return parts.length > 0 ? `${head} ${parts.join(', ')}가 있어요.` : head;
}
