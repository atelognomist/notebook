// ============================================================================
// Grid-Based Spatial Index — Our Infinite Notebook
// ============================================================================
// Used for fast viewport culling: only render elements visible on screen.
// Divides the infinite world into fixed-size cells and tracks which elements
// occupy which cells. Viewport queries return only intersecting element IDs.
// ============================================================================

import type { BoundingBox } from '@/types';

const DEFAULT_CELL_SIZE = 1000;

interface ElementEntry {
  bbox: BoundingBox;
  cells: Set<string>;
}

export class SpatialIndex {
  private cellSize: number;
  /** Map from cell key ("cx,cy") to set of element IDs in that cell */
  private cellToElements: Map<string, Set<string>>;
  /** Map from element ID to its bounding box and occupied cells */
  private elementToCells: Map<string, ElementEntry>;

  constructor(cellSize: number = DEFAULT_CELL_SIZE) {
    this.cellSize = cellSize;
    this.cellToElements = new Map();
    this.elementToCells = new Map();
  }

  /** Convert a world coordinate to a cell coordinate */
  private worldToCell(x: number, y: number): { cx: number; cy: number } {
    return {
      cx: Math.floor(x / this.cellSize),
      cy: Math.floor(y / this.cellSize),
    };
  }

  /** Generate a unique key for a cell */
  private cellKey(cx: number, cy: number): string {
    return `${cx},${cy}`;
  }

  /** Get all cells that a bounding box overlaps */
  private getCells(bbox: BoundingBox): string[] {
    const min = this.worldToCell(bbox.x, bbox.y);
    const max = this.worldToCell(bbox.x + bbox.width, bbox.y + bbox.height);
    const cells: string[] = [];
    for (let cx = min.cx; cx <= max.cx; cx++) {
      for (let cy = min.cy; cy <= max.cy; cy++) {
        cells.push(this.cellKey(cx, cy));
      }
    }
    return cells;
  }

  /** Insert an element into the index */
  insert(id: string, bbox: BoundingBox): void {
    // Remove first if already exists (update scenario)
    if (this.elementToCells.has(id)) {
      this.remove(id);
    }

    const cellKeys = this.getCells(bbox);
    const cellSet = new Set(cellKeys);

    // Register element in each cell
    for (const key of cellKeys) {
      if (!this.cellToElements.has(key)) {
        this.cellToElements.set(key, new Set());
      }
      this.cellToElements.get(key)!.add(id);
    }

    // Store element's cell membership
    this.elementToCells.set(id, { bbox, cells: cellSet });
  }

  /** Remove an element from the index */
  remove(id: string): void {
    const entry = this.elementToCells.get(id);
    if (!entry) return;

    // Remove from each cell
    for (const key of entry.cells) {
      const cellSet = this.cellToElements.get(key);
      if (cellSet) {
        cellSet.delete(id);
        if (cellSet.size === 0) {
          this.cellToElements.delete(key);
        }
      }
    }

    this.elementToCells.delete(id);
  }

  /** Update an element's position */
  update(id: string, newBbox: BoundingBox): void {
    this.insert(id, newBbox); // insert handles removal internally
  }

  /** Query all element IDs that intersect a given viewport rectangle */
  query(viewport: BoundingBox): Set<string> {
    const result = new Set<string>();
    const cellKeys = this.getCells(viewport);

    for (const key of cellKeys) {
      const elements = this.cellToElements.get(key);
      if (elements) {
        for (const id of elements) {
          result.add(id);
        }
      }
    }

    return result;
  }

  /** Clear the entire index */
  clear(): void {
    this.cellToElements.clear();
    this.elementToCells.clear();
  }

  /** Get the number of tracked elements */
  get size(): number {
    return this.elementToCells.size;
  }
}

// Singleton instance for the app
export const globalSpatialIndex = new SpatialIndex();
