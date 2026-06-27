'use client';

import React, { useState, useCallback, useEffect } from 'react';
import dynamic from 'next/dynamic';
import { useAuthStore } from '@/store/authStore';
import { useCanvasStore } from '@/store/canvasStore';
import LoadingCover from '@/components/ui/LoadingCover';
import DeskSurface from '@/components/ambient/DeskSurface';
import DustParticles from '@/components/ambient/DustParticles';
import Vignette from '@/components/ambient/Vignette';
import DynamicLighting, { useTimeOfDay } from '@/components/ambient/DynamicLighting';
import PaperBreathing from '@/components/ambient/PaperBreathing';
import StationeryToolbar from '@/components/toolbar/StationeryToolbar';
import BookmarksDrawer from '@/components/ambient/BookmarksDrawer';
import TimeMachineDrawer from '@/components/ambient/TimeMachineDrawer';
import PartnerCursor from '@/components/collaboration/PartnerCursor';
import type { PartnerCursorState, CanvasElement, StrokeElement } from '@/types';

const InfiniteCanvas = dynamic(
  () => import('@/components/canvas/InfiniteCanvas'),
  { ssr: false }
);

export default function Home() {
  const initializeSession = useAuthStore((s) => s.initializeSession);
  const notebookId = useAuthStore((s) => s.notebookId);
  const camera = useCanvasStore((s) => s.camera);
  const loadNotebookData = useCanvasStore((s) => s.loadNotebookData);

  const [mounted, setMounted] = useState(false);
  const [sessionInitialized, setSessionInitialized] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [dbLoaded, setDbLoaded] = useState(false);
  const [animDone, setAnimDone] = useState(false);
  const [partnerCursors, setPartnerCursors] = useState<Record<string, PartnerCursorState>>({});
  const [uiVisible, setUiVisible] = useState(true);

  const timeOfDay = useTimeOfDay();

  // 1. Session initialization (URL-based sharing)
  useEffect(() => {
    const init = async () => {
      const searchParams = new URLSearchParams(window.location.search);
      let targetNotebookId = searchParams.get('notebook');

      if (!targetNotebookId) {
        // Fallback to persisted notebook ID, or a new random UUID
        targetNotebookId = useAuthStore.getState().notebookId || crypto.randomUUID();
        // Update URL query parameter without triggering full reload
        const newUrl = `${window.location.pathname}?notebook=${targetNotebookId}`;
        window.history.replaceState(null, '', newUrl);
      }

      await initializeSession(targetNotebookId);
      setSessionInitialized(true);
      setMounted(true);
    };

    init();
  }, [initializeSession]);

  // 2. Supabase collaboration sync setup
  useEffect(() => {
    if (!mounted || !sessionInitialized || !notebookId) return;

    // Load data from Supabase DB on startup
    loadNotebookData(notebookId).then(() => {
      setDbLoaded(true);
    });

    const currentMemberId = useAuthStore.getState().memberId || 'offline';
    const currentDisplayName = useAuthStore.getState().displayName || 'Visitor';

    // Set up database realtime subscription
    const callbacks = {
      onCursorMove: (cursor: PartnerCursorState) => {
        if (cursor.userId === currentMemberId) return; // Ignore own cursor
        setPartnerCursors((prev) => ({
          ...prev,
          [cursor.userId]: cursor,
        }));
      },
      onElementChange: (event: 'INSERT' | 'UPDATE' | 'DELETE', element: CanvasElement) => {
        const store = useCanvasStore.getState();

        // Self-echo filter: if this element already exists locally with
        // the same data, skip it (we applied it optimistically already).
        if (event === 'INSERT' && store.elements.has(element.id)) {
          console.log('[Realtime] Skipping self-echo INSERT for element:', element.id);
          return;
        }

        if (event === 'INSERT') {
          store.receiveAddElement(element);
        } else if (event === 'UPDATE') {
          store.receiveUpdateElement(element.id, element);
        } else if (event === 'DELETE') {
          store.receiveRemoveElement(element.id);
        }
      },
      onStrokeChange: (event: 'INSERT' | 'DELETE', stroke: StrokeElement) => {
        const store = useCanvasStore.getState();

        // Self-echo filter: if this stroke already exists locally, skip it
        if (event === 'INSERT' && store.strokes.some((s) => s.id === stroke.id)) {
          console.log('[Realtime] Skipping self-echo INSERT for stroke:', stroke.id);
          return;
        }

        if (event === 'INSERT') {
          store.receiveAddStroke(stroke);
        } else if (event === 'DELETE') {
          store.receiveRemoveStroke(stroke.id);
        }
      },
      onRollback: () => {
        console.log('[Realtime] Partner triggered a rollback. Reloading...');
        const store = useCanvasStore.getState();
        store.loadNotebookData(notebookId);
      },
    };

    // Use dynamic import instead of require
    let cleanupFn: (() => void) | null = null;
    import('@/lib/realtimeSync').then(({ initRealtimeSync, destroyRealtimeSync }) => {
      initRealtimeSync(notebookId, currentMemberId, currentDisplayName, callbacks);
      cleanupFn = destroyRealtimeSync;
    });

    // Periodically expire old inactive cursors
    const interval = setInterval(() => {
      const now = Date.now();
      setPartnerCursors((prev) => {
        const next = { ...prev };
        let changed = false;
        for (const [id, cur] of Object.entries(next)) {
          if (now - cur.lastSeen > 12000) { // 12 seconds expiry
            delete next[id];
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    }, 4000);

    return () => {
      cleanupFn?.();
      clearInterval(interval);
    };
  }, [mounted, sessionInitialized, notebookId, loadNotebookData]);

  // Hide loading cover only when both the DB data is loaded and cover opening animation is done
  useEffect(() => {
    if (dbLoaded && animDone) {
      setIsLoading(false);
    }
  }, [dbLoaded, animDone]);

  const handleLoadingComplete = useCallback(() => {
    setAnimDone(true);
  }, []);

  const vignetteIntensity = timeOfDay === 'night' ? 0.7 : timeOfDay === 'sunset' ? 0.5 : 0.35;

  if (!mounted || !sessionInitialized) {
    return <div className="h-screen w-screen bg-[#6b5240]" />;
  }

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
      {uiVisible && <BookmarksDrawer />}
      {uiVisible && <TimeMachineDrawer />}
      {uiVisible && <StationeryToolbar />}

      {/* Partner Cursors */}
      {Object.values(partnerCursors).map((cursor) => (
        <PartnerCursor key={cursor.userId} cursor={cursor} camera={camera} />
      ))}

      {/* Toggle UI visibility button */}
      <button
        onClick={() => setUiVisible(!uiVisible)}
        className="fixed top-4 left-4 z-50 w-8 h-8 rounded-full flex items-center justify-center cursor-pointer transition-all hover:scale-110"
        style={{
          background: 'rgba(250, 248, 242, 0.6)',
          backdropFilter: 'blur(8px)',
          border: '1px solid rgba(139, 107, 74, 0.3)',
          boxShadow: '0 2px 8px rgba(44, 31, 20, 0.15)',
        }}
        title={uiVisible ? 'Hide toolbar & bookmark' : 'Show toolbar & bookmark'}
      >
        <svg viewBox="0 0 24 24" className="w-4 h-4 fill-none stroke-[#5c4a35]" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          {uiVisible ? (
            <>
              <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
              <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
              <line x1="1" y1="1" x2="23" y2="23" />
            </>
          ) : (
            <>
              <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
              <circle cx="12" cy="12" r="3" />
            </>
          )}
        </svg>
      </button>
    </main>
  );
}
