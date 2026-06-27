// ============================================================================
// Our Infinite Notebook — Shared TypeScript Types
// ============================================================================

// ---------------------------------------------------------------------------
// Drawing Tools
// ---------------------------------------------------------------------------

export type DrawingTool = 'pen' | 'pencil' | 'marker' | 'highlighter' | 'brush' | 'eraser';

export type ActiveTool = DrawingTool | 'select' | 'text' | 'image' | 'decoration' | 'pan';

// ---------------------------------------------------------------------------
// Canvas Elements
// ---------------------------------------------------------------------------

export interface BaseElement {
  id: string;
  x: number;
  y: number;
  rotation: number;
  scaleX: number;
  scaleY: number;
  zIndex: number;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface TextElement extends BaseElement {
  type: 'text';
  text: string;
  fontFamily: string;
  fontSize: number;
  color: string;
  opacity: number;
  width: number;
  height: number;
  align?: 'left' | 'center' | 'right';
  fontStyle?: 'normal' | 'bold' | 'italic' | 'bold italic';
}

export interface ImageElement extends BaseElement {
  type: 'image';
  imageUrl: string;
  thumbnailUrl?: string;
  width: number;
  height: number;
}

export interface PolaroidElement extends BaseElement {
  type: 'polaroid';
  imageUrl: string;
  thumbnailUrl?: string;
  caption: string;
  timestamp: string;
  isDeveloping: boolean;
  width: number;
  height: number;
}

export interface DecorationElement extends BaseElement {
  type: 'decoration';
  decorationType: DecorationCategory;
  svgContent: string;
  width: number;
  height: number;
  flipX: boolean;
  flipY: boolean;
}

export type CanvasElement = TextElement | ImageElement | PolaroidElement | DecorationElement;

// ---------------------------------------------------------------------------
// Strokes (Freehand Drawing)
// ---------------------------------------------------------------------------

export interface StrokePoint {
  x: number;
  y: number;
  pressure: number;
}

export interface StrokeElement {
  id: string;
  notebookId: string;
  points: StrokePoint[];
  tool: DrawingTool;
  color: string;
  size: number;
  opacity: number;
  boundingBox: BoundingBox;
  createdBy: string;
  createdAt: string;
}

// ---------------------------------------------------------------------------
// Geometry
// ---------------------------------------------------------------------------

export interface Point {
  x: number;
  y: number;
}

export interface BoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type ViewportRect = BoundingBox;

export interface CameraState {
  x: number;
  y: number;
  scale: number;
}

// ---------------------------------------------------------------------------
// Brush Settings
// ---------------------------------------------------------------------------

export interface BrushSettings {
  tool: DrawingTool;
  color: string;
  size: number;
  opacity: number;
}

export interface BrushConfig {
  lineCap: CanvasLineCap;
  lineJoin: CanvasLineJoin;
  tension: number;
  globalCompositeOperation: GlobalCompositeOperation;
  shadowBlur: number;
  shadowColor: string;
  opacityMultiplier: number;
  widthMultiplier: number;
}

// ---------------------------------------------------------------------------
// Decorations
// ---------------------------------------------------------------------------

export type DecorationCategory =
  | 'washi-tape'
  | 'paper-clip'
  | 'sticker'
  | 'doodle'
  | 'arrow'
  | 'highlight'
  | 'scribble';

export interface DecorationAsset {
  id: string;
  category: DecorationCategory;
  name: string;
  svgContent: string;
  width: number;
  height: number;
}

// ---------------------------------------------------------------------------
// Authentication & Notebook
// ---------------------------------------------------------------------------

export interface NotebookMember {
  id: string;
  notebookId: string;
  displayName: string;
  userToken: string;
  joinedAt: string;
}

export interface Notebook {
  id: string;
  inviteCodeHash: string;
  createdAt: string;
  members: NotebookMember[];
}

// ---------------------------------------------------------------------------
// Ambient / Lighting
// ---------------------------------------------------------------------------

export type TimeOfDay = 'morning' | 'afternoon' | 'sunset' | 'night';

// ---------------------------------------------------------------------------
// Undo/Redo
// ---------------------------------------------------------------------------

export type UndoActionType = 'add' | 'remove' | 'update' | 'stroke-add' | 'stroke-remove';

export interface UndoAction {
  type: UndoActionType;
  elementId: string;
  before?: CanvasElement | StrokeElement | null;
  after?: CanvasElement | StrokeElement | null;
}

// ---------------------------------------------------------------------------
// Collaboration
// ---------------------------------------------------------------------------

export interface PartnerCursorState {
  userId: string;
  displayName: string;
  x: number;
  y: number;
  lastSeen: number;
}

// ---------------------------------------------------------------------------
// Warm Color Palette
// ---------------------------------------------------------------------------

export const WARM_PALETTE = [
  '#2c1f14', // Deep ink brown
  '#1a3a5c', // Dark navy
  '#5c1a2a', // Burgundy
  '#3d5c1a', // Forest green
  '#5c4a1a', // Olive gold
  '#4a1a5c', // Deep plum
  '#c9783a', // Warm copper
  '#c97a8a', // Dusty rose
] as const;

export const HIGHLIGHT_COLORS = [
  '#f7e98e', // Warm yellow
  '#f5b7c5', // Soft pink
  '#b5e6a3', // Mint green
  '#a8d8ea', // Sky blue
  '#e6c9a8', // Peach
] as const;

// ---------------------------------------------------------------------------
// Fonts
// ---------------------------------------------------------------------------

export const NOTEBOOK_FONTS = [
  { name: 'Caveat', label: 'Caveat' },
  { name: 'Indie Flower', label: 'Indie Flower' },
  { name: 'Kalam', label: 'Kalam' },
  { name: 'Patrick Hand', label: 'Patrick Hand' },
  { name: 'Shadows Into Light', label: 'Shadows Into Light' },
  { name: 'Reenie Beanie', label: 'Reenie Beanie' },
  { name: 'Playpen Sans', label: 'Playpen Sans' },
  { name: 'Gochi Hand', label: 'Gochi Hand' },
  { name: 'Architects Daughter', label: 'Architects Daughter' },
  { name: 'Amatic SC', label: 'Amatic SC' },
  { name: 'Sacramento', label: 'Sacramento' },
  { name: 'Covered By Your Grace', label: 'Covered By Your Grace' },
  { name: 'Homemade Apple', label: 'Homemade Apple' },
  { name: 'Just Another Hand', label: 'Just Another Hand' },
  { name: 'Nanum Pen Script', label: 'Nanum Pen Script' },
  { name: 'Nothing You Could Do', label: 'Nothing You Could Do' },
  { name: 'Permanent Marker', label: 'Permanent Marker' },
  { name: 'Rock Salt', label: 'Rock Salt' },
  { name: 'Satisfy', label: 'Satisfy' },
  { name: 'Love Ya Like A Sister', label: 'Love Ya Like A Sister' },
  { name: 'La Belle Aurore', label: 'La Belle Aurore' },
  { name: 'Gloria Hallelujah', label: 'Gloria Hallelujah' },
  { name: 'Waiting for the Sunrise', label: 'Waiting for the Sunrise' },
  { name: 'Loved by the King', label: 'Loved by the King' },
  { name: 'Delius', label: 'Delius' },
  { name: 'Delius Swash Caps', label: 'Delius Swash Caps' },
  { name: 'Bad Script', label: 'Bad Script' },
  { name: 'Calligraffitti', label: 'Calligraffitti' },
] as const;

// ---------------------------------------------------------------------------
// Checkpoints / Bookmarks
// ---------------------------------------------------------------------------

export interface Checkpoint {
  id: string;
  name: string;
  camera: { x: number; y: number; scale: number };
  timestamp: string;
  createdBy?: string;
}

// ---------------------------------------------------------------------------
// Overall History Rollback
// ---------------------------------------------------------------------------

export interface HistoryItem {
  id: string;
  actionType: 'add_element' | 'update_element' | 'delete_element' | 'add_stroke' | 'delete_stroke';
  description: string;
  timestamp: string;
  userName: string;
  elementsState: Record<string, CanvasElement>;
  strokesState: StrokeElement[];
}

