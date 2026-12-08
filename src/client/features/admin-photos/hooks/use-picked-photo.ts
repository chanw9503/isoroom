import { useEffect, useRef, useState } from 'react';

import { openPhoto, type OpenedPhoto } from '../utils/photo-encode';

/** 고른 사진: 열었거나, 열지 못했거나 */
export type PickedPhoto = { key: number; photo: OpenedPhoto } | { key: number; photo: null };

/**
 * 사진 고르기에서 고른 파일을 열어 둔다 (크기·미리보기). 연 뒤에 올리기 창을 띄운다.
 * 닫거나 다른 사진을 고르면 앞의 것은 메모리를 돌려준다.
 */
export function usePickedPhoto() {
  const [picked, setPicked] = useState<PickedPhoto | null>(null);
  const latest = useRef(0);

  // 다른 사진으로 바뀌거나 화면을 떠날 때 열어 둔 사진을 닫는다
  useEffect(
    () => () => {
      if (picked?.photo) picked.photo.close();
    },
    [picked],
  );

  // 여는 중에 화면을 떠나면, 늦게 열린 사진은 받지 않고 바로 닫는다 (아래 key 비교)
  useEffect(
    () => () => {
      latest.current += 1;
    },
    [],
  );

  function pick(file: File) {
    latest.current += 1;
    const key = latest.current;
    openPhoto(file).then(
      (photo) => {
        if (key !== latest.current) return photo.close();
        setPicked({ key, photo });
      },
      () => {
        if (key === latest.current) setPicked({ key, photo: null });
      },
    );
  }

  return { picked, pick, clear: () => setPicked(null) };
}
