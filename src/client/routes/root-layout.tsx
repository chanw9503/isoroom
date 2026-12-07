import { Outlet } from '@tanstack/react-router';

import { Toaster } from '../shared/ui/sonner';
import { SceneHostGate } from '../three/scene-host-gate';

export function RootLayout() {
  return (
    <>
      <Outlet />
      <SceneHostGate />
      <Toaster position="top-center" />
    </>
  );
}
