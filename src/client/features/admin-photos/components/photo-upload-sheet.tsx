import { Dialog } from '@base-ui/react/dialog';
import { LoaderCircle, X } from 'lucide-react';
import { useRef, useState, type RefObject } from 'react';

import { toMessage } from '@client/api/error-messages';
import { useIsDesktop } from '@client/shared/hooks/use-is-desktop';
import { cn } from '@client/shared/lib/cn';
import { buttonVariants } from '@client/shared/ui/button';

import { useUploadPhoto } from '../api/photo-mutations';
import type { PickedPhoto } from '../hooks/use-picked-photo';
import { cropAxisOf, isTooSmall, type CropPosition } from '../utils/photo-crop';
import { encodePhotoSet, type OpenedPhoto } from '../utils/photo-encode';
import { BACKDROP_CLASS, sheetClass } from '../utils/sheet-class';
import { CaptionField } from './caption-field';

export type PhotoUploadSheetProps = {
  roomId: string;
  /** 고른 사진 (열지 못했으면 photo가 null). null이면 닫혀 있다 */
  picked: PickedPhoto | null;
  /** 설명을 비웠을 때 읽는 말 ("피아노 1 사진 4") */
  fallback: string;
  /** 올린 뒤 초점을 둘 곳 (다 차면 "사진 올리기" 칸이 사라지므로) */
  focusAfterUpload: RefObject<HTMLElement | null>;
  onClose: () => void;
};

/** 사진 고르기에서 고른 뒤 뜨는 올리기 창. 창이 닫히기 전까지 고른 사진·위치·설명을 그대로 둔다 */
export function PhotoUploadSheet({
  roomId,
  picked,
  fallback,
  focusAfterUpload,
  onClose,
}: PhotoUploadSheetProps) {
  const isDesktop = useIsDesktop();
  const [busy, setBusy] = useState(false);
  // 올리고 닫혔으면 초점을 제목으로, 그냥 닫았으면 원래 버튼으로
  const uploaded = useRef(false);
  const popupRef = useRef<HTMLDivElement>(null);

  return (
    <Dialog.Root
      open={picked !== null}
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className={BACKDROP_CLASS} />
        <Dialog.Popup
          ref={popupRef}
          // 창 자체에 초점을 둔다 (닫기 버튼에 테두리가 먼저 뜨지 않게). Tab으로 닫기부터 간다
          initialFocus={popupRef}
          className={sheetClass(isDesktop, 'lg:w-130')}
          finalFocus={() => {
            const done = uploaded.current;
            uploaded.current = false;
            return done ? focusAfterUpload.current : true;
          }}
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <Dialog.Title className="text-page-title font-bold">사진 올리기</Dialog.Title>
              <Dialog.Description className="text-small text-ink-muted">
                밝은 네모 안이 손님 화면에 보여요
              </Dialog.Description>
            </div>
            <Dialog.Close
              aria-label="닫기"
              disabled={busy}
              className={buttonVariants({
                variant: 'ghost',
                size: 'icon',
                className: '-mt-2 -mr-2',
              })}
            >
              <X aria-hidden className="size-5" />
            </Dialog.Close>
          </div>
          {picked && (
            <UploadBody
              key={picked.key}
              roomId={roomId}
              photo={picked.photo}
              fallback={fallback}
              onBusyChange={setBusy}
              onDone={() => {
                uploaded.current = true;
                onClose();
              }}
            />
          )}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

const TOO_SMALL = '사진이 작아요. 960px 이상으로 찍어 주세요.';
const CANNOT_OPEN = '이 사진은 열 수 없어요. 다른 사진을 골라 주세요.';
const TOO_COMPLEX = '사진이 너무 복잡해서 줄이지 못했어요. 다른 사진을 골라 주세요.';

function UploadBody({
  roomId,
  photo,
  fallback,
  onBusyChange,
  onDone,
}: {
  roomId: string;
  photo: OpenedPhoto | null;
  fallback: string;
  onBusyChange: (busy: boolean) => void;
  onDone: () => void;
}) {
  // 창 하나에 사진 id 하나: 다시 시도해도 같은 id라 서버가 한 장으로 받는다
  const [id] = useState(() => crypto.randomUUID());
  const [position, setPosition] = useState<CropPosition>('center');
  const [caption, setCaption] = useState('');
  const [isEncoding, setIsEncoding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const upload = useUploadPhoto(roomId);
  const isWorking = isEncoding || upload.isPending;

  const blocker = !photo ? CANNOT_OPEN : isTooSmall(photo) ? TOO_SMALL : null;
  if (blocker !== null || !photo) {
    return (
      <div className="flex flex-col gap-4">
        <p role="alert" className="text-sub text-danger">
          {blocker}
        </p>
        <Dialog.Close className={buttonVariants({ variant: 'outline' })}>닫기</Dialog.Close>
      </div>
    );
  }

  const opened = photo;

  async function handleUpload() {
    setError(null);
    setIsEncoding(true);
    onBusyChange(true);
    const files = await encodePhotoSet(opened, position).catch(() => null);
    setIsEncoding(false);
    if (!files) {
      onBusyChange(false);
      setError(TOO_COMPLEX);
      return;
    }
    upload.mutate(
      { id, caption, files },
      {
        onSuccess: onDone,
        onError: (failure) => setError(toMessage(failure)),
        onSettled: () => onBusyChange(false),
      },
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <CropPreview photo={photo} position={position} />
      <PositionButtons photo={photo} position={position} onChange={setPosition} />
      <CaptionField value={caption} onChange={setCaption} fallback={fallback} />
      {/* 알림 칸은 늘 두고 글만 바꾼다 (생기면서 글이 같이 들어오면 화면 읽기가 놓친다) */}
      <p aria-live="polite" className="text-small text-ink-muted empty:hidden">
        {isWorking ? '올리는 중이에요. 창을 닫지 말아 주세요.' : ''}
      </p>
      {error && (
        <p role="alert" className="text-sub text-danger">
          {error}
          <span className="block text-small text-ink-muted">고른 사진과 위치는 그대로예요.</span>
        </p>
      )}
      <button
        type="button"
        onClick={() => void handleUpload()}
        disabled={isWorking}
        aria-busy={isWorking}
        className={buttonVariants({ size: 'cta' })}
      >
        {isWorking && <LoaderCircle aria-hidden className="animate-spin" />}
        {isWorking ? '올리는 중' : error ? '다시 시도' : '올리기'}
      </button>
    </div>
  );
}

const OBJECT_POSITION = {
  vertical: { start: 'center top', center: 'center center', end: 'center bottom' },
  horizontal: { start: 'left center', center: 'center center', end: 'right center' },
  none: { start: 'center', center: 'center', end: 'center' },
} as const;

/** 4:3 칸에 고른 위치로 맞춘 미리보기. 바깥(잘리는 곳)은 어둡게 깔아 보여 준다 */
function CropPreview({ photo, position }: { photo: OpenedPhoto; position: CropPosition }) {
  const objectPosition = OBJECT_POSITION[cropAxisOf(photo)][position];
  return (
    <div className="relative overflow-hidden rounded-lg bg-ink">
      <img
        src={photo.previewUrl}
        alt=""
        aria-hidden
        className="absolute inset-0 size-full scale-110 object-cover opacity-35 blur-sm"
      />
      <img
        src={photo.previewUrl}
        alt="고른 사진 미리보기"
        className="relative mx-auto aspect-[4/3] w-[88%] object-cover"
        style={{ objectPosition }}
      />
    </div>
  );
}

const LABELS = {
  vertical: ['위로', '가운데', '아래로'],
  horizontal: ['왼쪽으로', '가운데', '오른쪽으로'],
} as const;
const POSITIONS: readonly CropPosition[] = ['start', 'center', 'end'];

/** 잘리는 위치 고르기. 이미 4:3이면 보이지 않는다 */
function PositionButtons({
  photo,
  position,
  onChange,
}: {
  photo: OpenedPhoto;
  position: CropPosition;
  onChange: (position: CropPosition) => void;
}) {
  const axis = cropAxisOf(photo);
  if (axis === 'none') return null;
  return (
    <fieldset className="grid grid-cols-3 gap-2">
      <legend className="sr-only">보이는 위치</legend>
      {POSITIONS.map((value, index) => (
        <button
          key={value}
          type="button"
          aria-pressed={position === value}
          onClick={() => onChange(value)}
          className={cn(
            buttonVariants({ variant: 'outline', size: 'sm' }),
            'aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-on-ink',
          )}
        >
          {LABELS[axis][index]}
        </button>
      ))}
    </fieldset>
  );
}
