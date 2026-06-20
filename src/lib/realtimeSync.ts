// ============================================================================
// Realtime Sync — Our Infinite Notebook
// ============================================================================
// Supabase Realtime for collaboration: broadcast (ephemeral) + 
// postgres changes (durable). Handles cursors, strokes, and elements.
// ============================================================================

import { supabase, isSupabaseConfigured } from './supabase';
import type { CanvasElement, StrokeElement, PartnerCursorState } from '@/types';

type CursorCallback = (cursor: PartnerCursorState) => void;
type ElementCallback = (event: 'INSERT' | 'UPDATE' | 'DELETE', element: CanvasElement) => void;
type StrokeCallback = (event: 'INSERT' | 'DELETE', stroke: StrokeElement) => void;

let channel: ReturnType<NonNullable<typeof supabase>['channel']> | null = null;

/**
 * Initialize realtime sync for a notebook.
 * Call once when entering the canvas.
 */
export function initRealtimeSync(
  notebookId: string,
  userId: string,
  displayName: string,
  callbacks: {
    onCursorMove?: CursorCallback;
    onElementChange?: ElementCallback;
    onStrokeChange?: StrokeCallback;
  }
) {
  if (!isSupabaseConfigured() || !supabase) {
    console.log('[Realtime] Supabase not configured — running offline only');
    return;
  }

  // Create a channel for this notebook
  channel = supabase.channel(`notebook-${notebookId}`, {
    config: { broadcast: { self: false } },
  });

  // Broadcast: cursor position (ephemeral, ~30fps)
  if (callbacks.onCursorMove) {
    channel.on('broadcast', { event: 'cursor-move' }, ({ payload }) => {
      callbacks.onCursorMove?.(payload as PartnerCursorState);
    });
  }

  // Postgres changes: canvas elements (durable)
  if (callbacks.onElementChange) {
    channel.on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'canvas_elements',
        filter: `notebook_id=eq.${notebookId}`,
      },
      (payload) => {
        const event = payload.eventType as 'INSERT' | 'UPDATE' | 'DELETE';
        const element = (payload.new || payload.old) as unknown as CanvasElement;
        callbacks.onElementChange?.(event, element);
      }
    );
  }

  // Postgres changes: strokes (durable)
  if (callbacks.onStrokeChange) {
    channel.on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'strokes',
        filter: `notebook_id=eq.${notebookId}`,
      },
      (payload) => {
        const event = payload.eventType as 'INSERT' | 'DELETE';
        const stroke = (payload.new || payload.old) as unknown as StrokeElement;
        callbacks.onStrokeChange?.(event, stroke);
      }
    );
  }

  // Subscribe and track presence
  channel.subscribe(async (status) => {
    if (status === 'SUBSCRIBED') {
      await channel?.track({
        user_id: userId,
        user_name: displayName,
        online_at: new Date().toISOString(),
      });
    }
  });
}

/**
 * Broadcast cursor position to partner (throttled by caller).
 */
export function broadcastCursor(userId: string, displayName: string, x: number, y: number) {
  channel?.send({
    type: 'broadcast',
    event: 'cursor-move',
    payload: {
      userId,
      displayName,
      x,
      y,
      lastSeen: Date.now(),
    } as PartnerCursorState,
  });
}

/**
 * Clean up realtime subscription.
 */
export function destroyRealtimeSync() {
  if (channel && supabase) {
    supabase.removeChannel(channel);
    channel = null;
  }
}
