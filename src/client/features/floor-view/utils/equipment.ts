export type EquipmentKind = 'upright' | 'grand' | 'stand' | 'console';

export type EquipmentIcon = { kind: EquipmentKind; label: string; count: number };

// 방 장비 글자 → 아이콘. 모르는 항목은 아이콘 없이 넘긴다 (글자는 방 보기에서 보인다).
const KINDS: { kind: EquipmentKind; pattern: RegExp }[] = [
  { kind: 'upright', pattern: /^업라이트 피아노/ },
  { kind: 'grand', pattern: /^그랜드 피아노/ },
  { kind: 'stand', pattern: /^보면대/ },
  { kind: 'console', pattern: /^음향 콘솔/ },
];

const COUNT_PATTERN = /(\d+)개/;

export function equipmentIcons(equipment: readonly string[]): EquipmentIcon[] {
  return equipment.flatMap((label) => {
    const kind = KINDS.find((k) => k.pattern.test(label))?.kind;
    if (!kind) return [];
    const count = Number(COUNT_PATTERN.exec(label)?.[1] ?? 1);
    return [{ kind, label, count }];
  });
}
