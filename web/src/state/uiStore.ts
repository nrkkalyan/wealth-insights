// Short-lived UI state (not saved): which page is shown and which panels are open.
import { create } from 'zustand';

interface DetailTarget {
  widgetId: string;
  category?: string;
}

export type Page = 'dashboard' | 'builder';

/** A record view to show: a customer or account in full. */
export interface RecordTarget {
  view: string;
  id: string;
}

interface UiState {
  page: Page;
  catalogOpen: boolean;
  detail: DetailTarget | null;
  maximized: string | null; // widgetId
  /** Open record views, the last on top; going back pops one. */
  records: RecordTarget[];
  setPage: (page: Page) => void;
  setCatalogOpen: (open: boolean) => void;
  openDetails: (widgetId: string, category?: string) => void;
  closeDetails: () => void;
  maximize: (widgetId: string | null) => void;
  openRecord: (view: string, id: string) => void;
  backRecord: () => void;
  closeRecords: () => void;
}

export const useUiStore = create<UiState>()((set) => ({
  page: 'dashboard',
  catalogOpen: false,
  detail: null,
  maximized: null,
  records: [],
  setPage: (page) => set({ page, catalogOpen: false, detail: null, maximized: null, records: [] }),
  setCatalogOpen: (catalogOpen) => set({ catalogOpen }),
  openDetails: (widgetId, category) => set({ detail: { widgetId, category } }),
  closeDetails: () => set({ detail: null }),
  maximize: (maximized) => set({ maximized }),
  openRecord: (view, id) =>
    set((s) => {
      const top = s.records.at(-1);
      return top?.view === view && top.id === id ? s : { records: [...s.records, { view, id }] };
    }),
  backRecord: () => set((s) => ({ records: s.records.slice(0, -1) })),
  closeRecords: () => set({ records: [] }),
}));
