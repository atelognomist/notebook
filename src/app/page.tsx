'use client';

import React, { useState, useCallback, useEffect } from 'react';
import dynamic from 'next/dynamic';
import { useAuthStore } from '@/store/authStore';
import NotebookGate from '@/components/auth/NotebookGate';
import LoadingCover from '@/components/ui/LoadingCover';
import DeskSurface from '@/components/ambient/DeskSurface';
import DustParticles from '@/components/ambient/DustParticles';
import Vignette from '@/components/ambient/Vignette';
import DynamicLighting, { useTimeOfDay } from '@/components/ambient/DynamicLighting';
import PaperBreathing from '@/components/ambient/PaperBreathing';
import StationeryToolbar from '@/components/toolbar/StationeryToolbar';
import BookmarksDrawer from '@/components/ambient/BookmarksDrawer';

const InfiniteCanvas = dynamic(
  () => import('@/components/canvas/InfiniteCanvas'),
  { ssr: false }
);

export default function Home() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const [isLoading, setIsLoading] = useState(true);
  const [mounted, setMounted] = useState(false);
  const timeOfDay = useTimeOfDay();

  useEffect(() => { setMounted(true); }, []);

  const handleLoadingComplete = useCallback(() => { setIsLoading(false); }, []);

  const vignetteIntensity = timeOfDay === 'night' ? 0.7 : timeOfDay === 'sunset' ? 0.5 : 0.35;

  if (!mounted) return <div className="h-screen w-screen bg-[#6b5240]" />;
  if (!isAuthenticated) return <NotebookGate />;

  return (
    <main className="relative h-screen w-screen overflow-hidden">
      {isLoading && <LoadingCover onComplete={handleLoadingComplete} />}
      <DeskSurface />
      <PaperBreathing>
        <InfiniteCanvas />
      </PaperBreathing>
      <DynamicLighting />
      <DustParticles />
      <Vignette intensity={vignetteIntensity} />
      <BookmarksDrawer />
      <StationeryToolbar />
    </main>
  );
}
