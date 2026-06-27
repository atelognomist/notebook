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
  const undo = useCanvasStore((s) => s.undo);
  const redo = useCanvasStore((s) => s.redo);
  const animateCameraTo = useCanvasStore((s) => s.animateCameraTo);
  const historyLog = useCanvasStore((s) => s.historyLog);
  const redoStack = useCanvasStore((s) => s.redoStack);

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
      onCheckpointChange: (event: 'ADD' | 'REMOVE', checkpoint: any) => {
        const store = useCanvasStore.getState();
        if (event === 'ADD') {
          store.receiveCheckpoint(checkpoint);
        } else if (event === 'REMOVE') {
          store.receiveRemoveCheckpoint(checkpoint.id);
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
      {uiVisible && <StationeryToolbar />}

      {/* Partner Cursors */}
      {Object.values(partnerCursors).map((cursor) => (
        <PartnerCursor key={cursor.userId} cursor={cursor} camera={camera} />
      ))}

      {/* Floating Utilities Row (Top Left) */}
      <div 
        className="fixed top-4 left-4 z-50 flex items-center gap-1.5 p-1 rounded-full border"
        style={{
          background: 'rgba(250, 248, 242, 0.75)',
          backdropFilter: 'blur(10px)',
          borderColor: 'rgba(139, 107, 74, 0.25)',
          boxShadow: '0 3px 12px rgba(44, 31, 20, 0.12)',
        }}
      >
        {/* Toggle UI visibility button */}
        <button
          onClick={() => setUiVisible(!uiVisible)}
          className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer transition-all hover:scale-110 hover:bg-[#ebdcc8]/30"
          title={uiVisible ? 'Hide toolbar & bookmark' : 'Show toolbar & bookmark'}
        >
          <svg viewBox="0 0 24 24" className="w-4 h-4 fill-none stroke-[#5c4a35]" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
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

        {uiVisible && (
          <>
            {/* Divider */}
            <div className="w-px h-5 bg-[#c4b8a0]/40" />

            {/* Undo Button */}
            <button
              onClick={undo}
              disabled={historyLog.length <= 1}
              className={`w-8 h-8 rounded-full flex items-center justify-center cursor-pointer transition-all hover:scale-110 hover:bg-[#ebdcc8]/30
                ${historyLog.length <= 1 ? 'opacity-40 cursor-not-allowed' : ''}`}
              title="Undo last change"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4 fill-none stroke-[#5c4a35]" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 7v6h6" />
                <path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13" />
              </svg>
            </button>

            {/* Redo Button */}
            <button
              onClick={redo}
              disabled={redoStack.length === 0}
              className={`w-8 h-8 rounded-full flex items-center justify-center cursor-pointer transition-all hover:scale-110 hover:bg-[#ebdcc8]/30
                ${redoStack.length === 0 ? 'opacity-40 cursor-not-allowed' : ''}`}
              title="Redo next change"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4 fill-none stroke-[#5c4a35]" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 7v6h-6" />
                <path d="M3 17a9 9 0 0 1 9-9 9 9 0 0 1 6 2.3l3 2.7" />
              </svg>
            </button>

            {/* Recenter / Home Button */}
            <button
              onClick={() => animateCameraTo({ x: 0, y: 0, scale: 1 })}
              className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer transition-all hover:scale-110 hover:bg-[#ebdcc8]/30"
              title="Recenter view to main notebook"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4 fill-none stroke-[#5c4a35]" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                <polyline points="9 22 9 12 15 12 15 22" />
              </svg>
            </button>
          </>
        )}
      </div>
    </main>
  );
}
