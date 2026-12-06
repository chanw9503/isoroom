import '@tanstack/react-query';

import type { ApiError, ClientErrorCode } from './api-client';

declare module '@tanstack/react-query' {
  interface Register {
    defaultError: ApiError;
    mutationMeta: {
      /** 이 화면에서 직접 처리하는 코드. 중앙 토스트를 띄우지 않는다 (onError에서 반드시 처리) */
      handledCodes?: ClientErrorCode[];
      /** 실패해도 아무것도 알리지 않는다 */
      silent?: boolean;
    };
  }
}
