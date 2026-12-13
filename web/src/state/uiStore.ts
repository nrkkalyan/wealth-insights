import type { Visual } from '../widgets/types';
// Short-lived UI state (not saved): which page is shown and which panels are open.
import { create } from 'zustand';

interface DetailTarget {
  widgetId: string;
  category?: string;
}

export type Page = 'dashboard' | 'builder' | 'editor';

/** A record view to show: a customer or account in full. */
export interface RecordTarget {
  view: string;
  id: string;
}

interface UiState {
  page: Page;
  /** The widget open in the widget editor (page 'editor'). */
  editingWidgetId: string | null;
  /** The custom widget the builder opens with, when it was sent there from a widget's Edit action. */
  builderWidgetId: string | null;
  catalogOpen: boolean;
  detail: DetailTarget | null;
  maximized: string | null; // widgetId
  /** The visual the maximized widget is shown as on the dashboard (a user's "Show as"), or null for its own. */
  maximizedVisual: Visual | null;
  /** Open record views, the last on top; going back pops one. */
  records: RecordTarget[];
  setPage: (page: Page) => void;
  /** Opens a widget for editing: built-in widgets in the widget editor, custom ones in the builder. */
  editWidget: (widgetId: string, custom: boolean) => void;
  setCatalogOpen: (open: boolean) => void;
  openDetails: (widgetId: string, category?: string) => void;
  closeDetails: () => void;
  maximize: (widgetId: string | null, visual?: Visual | null) => void;
  openRecord: (view: string, id: string) => void;
  backRecord: () => void;
  closeRecords: () => void;
}

export const useUiStore = create<UiState>()((set) => ({
  page: 'dashboard',
  editingWidgetId: null,
  builderWidgetId: null,
  catalogOpen: false,
  detail: null,
  maximized: null,
  maximizedVisual: null,
  records: [],
  setPage: (page) =>
    set({
      page,
      editingWidgetId: null,
      builderWidgetId: null,
      catalogOpen: false,
      detail: null,
      maximized: null,
      records: [],
    }),
  editWidget: (widgetId, custom) =>
    set({
      page: custom ? 'builder' : 'editor',
      editingWidgetId: custom ? null : widgetId,
      builderWidgetId: custom ? widgetId : null,
      catalogOpen: false,
      detail: null,
      maximized: null,
      records: [],
    }),
  setCatalogOpen: (catalogOpen) => set({ catalogOpen }),
  openDetails: (widgetId, category) => set({ detail: { widgetId, category } }),
  closeDetails: () => set({ detail: null }),
  maximize: (maximized, visual) => set({ maximized, maximizedVisual: visual ?? null }),
  openRecord: (view, id) =>
    set((s) => {
      const top = s.records.at(-1);
      return top?.view === view && top.id === id ? s : { records: [...s.records, { view, id }] };
    }),
  backRecord: () => set((s) => ({ records: s.records.slice(0, -1) })),
  closeRecords: () => set({ records: [] }),
}));
