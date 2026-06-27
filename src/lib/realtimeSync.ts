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
type CheckpointCallback = (event: 'ADD' | 'REMOVE', checkpoint: any) => void;

let channel: ReturnType<NonNullable<typeof supabase>['channel']> | null = null;

/**
 * Transform a raw DB row from canvas_elements into a CanvasElement.
 * The `data` JSONB column stores the full element, but we also overlay
 * the canonical positional columns to ensure they're authoritative.
 */
function dbRowToCanvasElement(row: any): CanvasElement {
  return {
    ...(row.data as any),
    id: row.id,
    type: row.type,
    x: row.position_x,
    y: row.position_y,
    rotation: row.rotation,
    scaleX: row.scale_x,
    scaleY: row.scale_y,
    zIndex: row.z_index,
    createdBy: row.created_by || 'offline',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  } as CanvasElement;
}

/**
 * Transform a raw DB row from strokes into a StrokeElement.
 */
function dbRowToStroke(row: any): StrokeElement {
  return {
    id: row.id,
    notebookId: row.notebook_id,
    points: row.points,
    tool: row.tool,
    color: row.color,
    size: row.size,
    opacity: row.opacity,
    boundingBox: row.bounding_box,
    createdBy: row.created_by || 'offline',
    createdAt: row.created_at,
  } as StrokeElement;
}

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
    onCheckpointChange?: CheckpointCallback;
    onRollback?: () => void;
  }
) {
  if (!isSupabaseConfigured() || !supabase) {
    console.log('[Realtime] Supabase not configured — running offline only');
    return;
  }

  // Clean up any existing channel first
  if (channel) {
    supabase.removeChannel(channel);
    channel = null;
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

  // Broadcast: canvas elements (fallback / instant sync)
  if (callbacks.onElementChange) {
    channel.on('broadcast', { event: 'element-change' }, ({ payload }) => {
      const { event, element } = payload;
      console.log(`[Realtime] Received broadcast element-change ${event}:`, element.id);
      callbacks.onElementChange?.(event, element);
    });
  }

  // Broadcast: strokes (fallback / instant sync)
  if (callbacks.onStrokeChange) {
    channel.on('broadcast', { event: 'stroke-change' }, ({ payload }) => {
      const { event, stroke } = payload;
      console.log(`[Realtime] Received broadcast stroke-change ${event}:`, stroke.id);
      callbacks.onStrokeChange?.(event, stroke);
    });
  }

  // Broadcast: checkpoints (instant sync)
  if (callbacks.onCheckpointChange) {
    channel.on('broadcast', { event: 'checkpoint-change' }, ({ payload }) => {
      const { event, checkpoint } = payload;
      console.log(`[Realtime] Received broadcast checkpoint-change ${event}:`, checkpoint.id);
      callbacks.onCheckpointChange?.(event, checkpoint);
    });
  }

  // Broadcast: rollback (time machine trigger)
  if (callbacks.onRollback) {
    channel.on('broadcast', { event: 'rollback' }, () => {
      console.log(`[Realtime] Received broadcast rollback event. Reloading data...`);
      callbacks.onRollback?.();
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
        const row = payload.new || payload.old;
        if (!row) return;

        // Transform DB row (snake_case) → CanvasElement (camelCase)
        const element = dbRowToCanvasElement(row);
        console.log(`[Realtime] canvas_elements ${event}:`, element.id, 'createdBy:', element.createdBy);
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
        const row = payload.new || payload.old;
        if (!row) return;

        // Transform DB row (snake_case) → StrokeElement (camelCase)
        const stroke = dbRowToStroke(row);
        console.log(`[Realtime] strokes ${event}:`, stroke.id, 'createdBy:', stroke.createdBy);
        callbacks.onStrokeChange?.(event, stroke);
      }
    );
  }

  // Subscribe and track presence
  channel.subscribe(async (status) => {
    console.log(`[Realtime] Channel status: ${status}`);
    if (status === 'SUBSCRIBED') {
      console.log('[Realtime] Successfully subscribed to notebook:', notebookId);
      await channel?.track({
        user_id: userId,
        user_name: displayName,
        online_at: new Date().toISOString(),
      });
    }
  });
}

/**
 * Broadcast canvas element changes to partner.
 */
export function broadcastElementChange(event: 'INSERT' | 'UPDATE' | 'DELETE', element: Partial<CanvasElement> & { id: string }) {
  if (!channel) return;
  channel.send({
    type: 'broadcast',
    event: 'element-change',
    payload: { event, element },
  });
}

/**
 * Broadcast stroke changes to partner.
 */
export function broadcastStrokeChange(event: 'INSERT' | 'DELETE', stroke: StrokeElement) {
  if (!channel) return;
  channel.send({
    type: 'broadcast',
    event: 'stroke-change',
    payload: { event, stroke },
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
 * Broadcast checkpoint changes to partner.
 */
export function broadcastCheckpoint(event: 'ADD' | 'REMOVE', checkpoint: any) {
  if (!channel) return;
  channel.send({
    type: 'broadcast',
    event: 'checkpoint-change',
    payload: { event, checkpoint },
  });
}

/**
 * Broadcast rollback event to partner.
 */
export function broadcastRollback() {
  if (!channel) return;
  channel.send({
    type: 'broadcast',
    event: 'rollback',
    payload: {},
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
