/// <reference types="node" />
// 위 줄: 올리기 테스트만 Node의 Blob·File을 쓴다 (아래 useNodeFormData)
import { Blob as NodeBlob, File as NodeFile } from 'node:buffer';

import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryHistory, RouterProvider } from '@tanstack/react-router';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { MAX_PHOTOS_PER_ROOM } from '@shared/constants/room-photos';
import type { AdminRoomPhoto } from '@shared/schemas/room-photo';

import { createQueryClient } from '../api/query-client';
import { createAppRouter } from '../router';
import { adminPhotoOf, problem, TEST_ADMIN_PHOTOS } from '../test/msw/handlers';
import { server } from '../test/msw/server';

// 폰에서 사진을 줄이는 부분은 브라우저 그리기 기능(createImageBitmap·canvas)이 있어야 해서 jsdom에서는 흉내 낸다
const openPhoto = vi.hoisted(() => vi.fn<(file: File) => Promise<unknown>>());
const encodePhotoSet = vi.hoisted(() =>
  vi.fn<(photo: unknown, position: string) => Promise<unknown>>(),
);
vi.mock('../features/admin-photos/utils/photo-encode', () => ({ openPhoto, encodePhotoSet }));

function renderAt(url: string) {
  const queryClient = createQueryClient();
  const router = createAppRouter(queryClient, {
    history: createMemoryHistory({ initialEntries: [url] }),
  });
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { router };
}

function useDesktopWidth() {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query === '(min-width: 1024px)',
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
}

/** 피아노 1 사진들을 들고 있는 서버. 순서·설명·지우기를 받아 들고 있는 목록을 바꾼다 */
function usePhotoServer(initial: AdminRoomPhoto[] = TEST_ADMIN_PHOTOS) {
  let photos = [...initial];
  const calls = {
    order: [] as string[][],
    caption: [] as { id: string; caption: string | null }[],
    deleted: [] as string[],
    uploads: [] as FormData[],
  };
  server.use(
    http.get('/api/admin/rooms/p1/photos', () => HttpResponse.json({ photos })),
    http.put('/api/admin/rooms/p1/photos/order', async ({ request }) => {
      const { photoIds } = (await request.json()) as { photoIds: string[] };
      calls.order.push(photoIds);
      photos = photoIds.map((id) => photos.find((p) => p.id === id)!);
      return HttpResponse.json({ photos });
    }),
    http.patch('/api/admin/rooms/p1/photos/:id', async ({ params, request }) => {
      const { caption } = (await request.json()) as { caption: string | null };
      calls.caption.push({ id: String(params.id), caption });
      photos = photos.map((p) => (p.id === params.id ? { ...p, caption } : p));
      return HttpResponse.json(photos.find((p) => p.id === params.id));
    }),
    http.delete('/api/admin/rooms/p1/photos/:id', ({ params }) => {
      calls.deleted.push(String(params.id));
      photos = photos.filter((p) => p.id !== params.id);
      return new HttpResponse(null, { status: 204 });
    }),
    http.post('/api/admin/rooms/p1/photos', async ({ request }) => {
      const form = await request.formData();
      calls.uploads.push(form);
      const photo = adminPhotoOf(photos.length + 1, (form.get('caption') as string) || null);
      photos = [...photos, photo];
      return HttpResponse.json(photo);
    }),
  );
  return calls;
}

/**
 * 테스트 환경(jsdom)은 FormData·Blob·File이 jsdom 것이고 fetch·Request는 Node(undici) 것이다.
 * Node 26의 undici는 양식을 보낼 때 전역 Blob·File을 쓰므로, jsdom 것이면 파일 내용이 비고 받는 쪽이 깨진다.
 * 그래서 사진을 다 만든 뒤(올리기 직전)부터 셋을 Node 것으로 바꾼다. 브라우저에서는 모두 한 가지라 문제없다.
 * (사진 고르기 칸에는 jsdom File이 들어가야 해서 처음부터 바꾸지 않는다)
 */
let NodeFormData: typeof FormData;
beforeAll(async () => {
  // Node의 FormData는 jsdom이 전역을 덮어써서 이름으로 꺼낼 수 없다. Node Response가 만든 것에서 꺼낸다
  NodeFormData = (await new Response(new URLSearchParams()).formData())
    .constructor as typeof FormData;
});

function useNodeFormData() {
  vi.stubGlobal('FormData', NodeFormData);
  vi.stubGlobal('Blob', NodeBlob);
  vi.stubGlobal('File', NodeFile);
}

/** 사진 고르기에서 받은 가로 사진 (4000×3000) */
function pickedPhoto(size = { width: 4000, height: 3000 }) {
  openPhoto.mockResolvedValue({ ...size, previewUrl: 'blob:preview', close: () => {} });
  encodePhotoSet.mockImplementation(async () => {
    useNodeFormData();
    return {
      640: new NodeBlob(['a'], { type: 'image/webp' }),
      1280: new NodeBlob(['b'], { type: 'image/webp' }),
      1920: new NodeBlob(['c'], { type: 'image/webp' }),
    };
  });
  return new File(['raw'], 'IMG_0001.jpg', { type: 'image/jpeg' });
}

/** 사진 칸의 ⋯ 메뉴 버튼. 이름에 몇 번째 사진인지가 들어 있다 ("대표 사진 메뉴", "사진 3 메뉴") */
async function menuButton(label: string) {
  const grid = await screen.findByRole('list', { name: '피아노 1 사진' });
  return within(grid).getByRole('button', { name: `${label} 메뉴` });
}

/** 사진 한 칸 (메뉴 버튼이 들어 있는 칸) */
async function tile(label: string) {
  const item = (await menuButton(label)).closest('li');
  if (!item) throw new Error(`${label} 칸이 없다`);
  return item;
}

describe('사장님 방 사진', () => {
  beforeEach(() => {
    openPhoto.mockReset();
    encodePhotoSet.mockReset();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('폰 아래 메뉴에 "사진"이 있고, 누르면 방마다 장수가 보이는 방 목록이 나온다', async () => {
    // 준비
    const user = userEvent.setup();
    renderAt('/admin');
    const nav = await screen.findByRole('navigation', { name: '사장님 메뉴' });

    // 실행
    await user.click(within(nav).getByRole('link', { name: '사진' }));

    // 확인
    const list = await screen.findByRole('list', { name: '방 목록' });
    expect(within(list).getByRole('link', { name: /피아노 1.*사진 3장/ })).toBeInTheDocument();
    expect(
      within(list).getByRole('link', { name: /관현악 A.*예시 이미지만 있어요/ }),
    ).toBeInTheDocument();
  });

  it('방 사진의 첫 칸에 "대표"가 붙고, 설명이 없는 사진은 "설명 없음"이다', async () => {
    // 준비
    usePhotoServer();

    // 실행
    renderAt('/admin/photos/p1');

    // 확인
    const first = await tile('대표 사진');
    expect(within(first).getByText('대표')).toBeInTheDocument();
    expect(within(first).getByText('방 전체')).toBeInTheDocument();
    expect(within(await tile('사진 3')).getByText('설명 없음')).toBeInTheDocument();
    expect(screen.getByText('방 전체가 보이는 사진이 대표로 좋아요')).toBeInTheDocument();
  });

  it('"한 칸 뒤로"를 누르면 바뀐 순서 전체를 보낸다', async () => {
    // 준비
    const user = userEvent.setup();
    const calls = usePhotoServer();
    renderAt('/admin/photos/p1');

    // 실행
    await user.click(await menuButton('대표 사진'));
    await user.click(await screen.findByRole('menuitem', { name: '한 칸 뒤로' }));

    // 확인
    await waitFor(() => expect(calls.order).toEqual([['ph-2', 'ph-1', 'ph-3']]));
    expect(within(await tile('대표 사진')).getByText('업라이트 피아노 가까이')).toBeInTheDocument();
    expect(await screen.findByRole('status')).toHaveTextContent('사진 순서를 바꿨어요');
  });

  it('"대표로 하기"를 누르면 그 사진을 맨 앞으로 보낸다', async () => {
    // 준비
    const user = userEvent.setup();
    const calls = usePhotoServer();
    renderAt('/admin/photos/p1');

    // 실행
    await user.click(await menuButton('사진 3'));
    await user.click(await screen.findByRole('menuitem', { name: '대표로 하기' }));

    // 확인
    await waitFor(() => expect(calls.order).toEqual([['ph-3', 'ph-1', 'ph-2']]));
  });

  it('설명을 고치면 새 설명을 보낸다', async () => {
    // 준비
    const user = userEvent.setup();
    const calls = usePhotoServer();
    renderAt('/admin/photos/p1');

    // 실행
    await user.click(await menuButton('사진 3'));
    await user.click(await screen.findByRole('menuitem', { name: '설명 고치기' }));
    const dialog = await screen.findByRole('dialog', { name: '사진 설명' });
    await user.type(within(dialog).getByRole('textbox', { name: '사진 설명 (선택)' }), '창가 자리');
    await user.click(within(dialog).getByRole('button', { name: '저장' }));

    // 확인
    await waitFor(() => expect(calls.caption).toEqual([{ id: 'ph-3', caption: '창가 자리' }]));
  });

  it('지우기는 확인 창에서 "지우기"를 눌러야 보내고, "그대로 두기"면 보내지 않는다', async () => {
    // 준비
    const user = userEvent.setup();
    const calls = usePhotoServer();
    renderAt('/admin/photos/p1');
    const openDelete = async () => {
      await user.click(await menuButton('사진 3'));
      await user.click(await screen.findByRole('menuitem', { name: '지우기' }));
      return screen.findByRole('alertdialog', { name: '이 사진을 지울까요?' });
    };

    // 실행: 한 번은 취소, 한 번은 지우기
    await user.click(within(await openDelete()).getByRole('button', { name: '그대로 두기' }));
    expect(calls.deleted).toEqual([]);
    await user.click(within(await openDelete()).getByRole('button', { name: '지우기' }));

    // 확인
    await waitFor(() => expect(calls.deleted).toEqual(['ph-3']));
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: '사진 3 메뉴' })).not.toBeInTheDocument(),
    );
  });

  it('사진을 고르면 올리기 창이 열리고, "올리기"를 누르면 세 벌과 설명을 보낸다', async () => {
    // 준비
    const user = userEvent.setup();
    const calls = usePhotoServer();
    renderAt('/admin/photos/p1');

    // 실행
    await user.upload(await screen.findByLabelText('사진 올리기'), pickedPhoto());
    const sheet = await screen.findByRole('dialog', { name: '사진 올리기' });
    await user.type(within(sheet).getByRole('textbox', { name: '사진 설명 (선택)' }), '창가 쪽');
    await user.click(within(sheet).getByRole('button', { name: '올리기' }));

    // 확인
    await waitFor(() => expect(calls.uploads).toHaveLength(1));
    const form = calls.uploads[0]!;
    expect(form.get('caption')).toBe('창가 쪽');
    expect(form.get('id')).toMatch(/^[0-9a-f-]{36}$/);
    // 받은 양식은 테스트 서버(Node) 쪽 파일이라 instanceof·파일 이름은 jsdom과 맞지 않는다. 형식과 내용만 본다
    // (서버는 파일 이름을 쓰지 않는다)
    for (const width of [640, 1280, 1920]) {
      expect(form.get(`w${width}`)).toMatchObject({ type: 'image/webp', size: 1 });
    }
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: '사진 올리기' })).not.toBeInTheDocument(),
    );
    expect(within(await tile('사진 4')).getByText('창가 쪽')).toBeInTheDocument();
  });

  it('세로 사진은 위로·가운데·아래로 버튼으로 자르는 위치를 고른다', async () => {
    // 준비
    const user = userEvent.setup();
    usePhotoServer();
    renderAt('/admin/photos/p1');

    // 실행
    await user.upload(
      await screen.findByLabelText('사진 올리기'),
      pickedPhoto({ width: 3000, height: 4000 }),
    );
    const sheet = await screen.findByRole('dialog', { name: '사진 올리기' });
    await user.click(within(sheet).getByRole('button', { name: '위로' }));
    // 올리면 창이 닫히므로 고른 위치 표시는 올리기 전에 본다
    expect(within(sheet).getByRole('button', { name: '위로' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await user.click(within(sheet).getByRole('button', { name: '올리기' }));

    // 확인
    await waitFor(() => expect(encodePhotoSet).toHaveBeenCalledWith(expect.anything(), 'start'));
  });

  it('너무 작은 사진은 올리지 않고 이유를 알려 준다', async () => {
    // 준비
    const user = userEvent.setup();
    usePhotoServer();
    renderAt('/admin/photos/p1');

    // 실행
    await user.upload(
      await screen.findByLabelText('사진 올리기'),
      pickedPhoto({ width: 800, height: 600 }),
    );

    // 확인
    const sheet = await screen.findByRole('dialog', { name: '사진 올리기' });
    expect(
      within(sheet).getByText('사진이 작아요. 960px 이상으로 찍어 주세요.'),
    ).toBeInTheDocument();
    expect(within(sheet).queryByRole('button', { name: '올리기' })).not.toBeInTheDocument();
  });

  it('올리기가 실패하면 이유를 보여 주고, 다시 시도하면 같은 사진 id로 보낸다', async () => {
    // 준비
    const user = userEvent.setup();
    const calls = usePhotoServer();
    let attempt = 0;
    const ids: string[] = [];
    server.use(
      http.post('/api/admin/rooms/p1/photos', async ({ request }) => {
        ids.push(String((await request.formData()).get('id')));
        attempt += 1;
        return attempt === 1 ? HttpResponse.error() : HttpResponse.json(adminPhotoOf(4));
      }),
    );
    renderAt('/admin/photos/p1');

    // 실행
    await user.upload(await screen.findByLabelText('사진 올리기'), pickedPhoto());
    const sheet = await screen.findByRole('dialog', { name: '사진 올리기' });
    await user.click(within(sheet).getByRole('button', { name: '올리기' }));
    expect(await within(sheet).findByText('인터넷 연결을 확인해 주세요.')).toBeInTheDocument();
    await user.click(within(sheet).getByRole('button', { name: '다시 시도' }));

    // 확인
    await waitFor(() => expect(ids).toHaveLength(2));
    expect(ids[0]).toBe(ids[1]);
    expect(calls.uploads).toEqual([]);
  });

  it('PHOTO_LIMIT이면 "사진은 방마다 8장까지예요" 안내를 보여 준다', async () => {
    // 준비
    const user = userEvent.setup();
    usePhotoServer();
    server.use(http.post('/api/admin/rooms/p1/photos', () => problem(422, 'PHOTO_LIMIT')));
    renderAt('/admin/photos/p1');

    // 실행
    await user.upload(await screen.findByLabelText('사진 올리기'), pickedPhoto());
    const sheet = await screen.findByRole('dialog', { name: '사진 올리기' });
    await user.click(within(sheet).getByRole('button', { name: '올리기' }));

    // 확인
    expect(
      await within(sheet).findByText(
        `사진은 방마다 ${MAX_PHOTOS_PER_ROOM}장까지예요. 지운 뒤 올려 주세요.`,
      ),
    ).toBeInTheDocument();
  });

  it(`${MAX_PHOTOS_PER_ROOM}장이 차면 올리기 칸 대신 안내가 보인다`, async () => {
    // 준비
    usePhotoServer(Array.from({ length: MAX_PHOTOS_PER_ROOM }, (_, i) => adminPhotoOf(i + 1)));

    // 실행
    renderAt('/admin/photos/p1');

    // 확인
    expect(
      await screen.findByText(
        `사진은 방마다 ${MAX_PHOTOS_PER_ROOM}장까지예요. 지운 뒤 올려 주세요.`,
      ),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText('사진 올리기')).not.toBeInTheDocument();
    expect(
      screen.getByText(`${MAX_PHOTOS_PER_ROOM}장이 다 찼어요. 지운 뒤 올려 주세요.`),
    ).toBeInTheDocument();
  });

  it('없는 방이면 "없는 방이에요"와 방 목록으로 가는 링크를 보여 준다', async () => {
    // 실행
    renderAt('/admin/photos/nope');

    // 확인
    expect(await screen.findByText('없는 방이에요.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '방 목록 보기' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: '방 사진' })).toBeInTheDocument();
  });

  it('방이 하나도 없으면 방을 먼저 만들라는 안내를 보여 준다', async () => {
    // 준비
    server.use(http.get('/api/admin/room-photos', () => HttpResponse.json({ rooms: [] })));

    // 실행
    renderAt('/admin/photos');

    // 확인
    expect(await screen.findByText('아직 방이 없어요.')).toBeInTheDocument();
  });

  it('사진이 없는 방은 예시 이미지가 보인다는 안내와 "첫 사진 올리기"가 있다', async () => {
    // 실행
    renderAt('/admin/photos/a');

    // 확인
    expect(
      await screen.findByText(
        '아직 실사진이 없어서 손님 화면에 예시 이미지가 보여요. 사진을 올리면 예시는 사라져요.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('첫 사진 올리기')).toBeInTheDocument();
  });

  it('PC는 왼쪽 메뉴에 "방 사진"이 있고, 방 이름 버튼으로 다른 방으로 옮긴다', async () => {
    // 준비
    useDesktopWidth();
    const user = userEvent.setup();
    usePhotoServer();
    const { router } = renderAt('/admin/photos');

    // 실행
    const nav = await screen.findByRole('navigation', { name: '사장님 메뉴' });
    expect(within(nav).getByRole('link', { name: '방 사진' })).toBeInTheDocument();
    await user.click(await screen.findByRole('link', { name: '피아노 1' }));

    // 확인
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/photos/p1'));
    expect(within(await tile('대표 사진')).getByText('방 전체')).toBeInTheDocument();
  });
});
