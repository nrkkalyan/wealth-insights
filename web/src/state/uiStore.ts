// Short-lived UI state (not saved): which page is shown and which panels are open.
import { create } from 'zustand';

interface DetailTarget {
  widgetId: string;
  category?: string;
}

export type Page = 'dashboard' | 'builder';

interface UiState {
  page: Page;
  catalogOpen: boolean;
  detail: DetailTarget | null;
  maximized: string | null; // widgetId
  setPage: (page: Page) => void;
  setCatalogOpen: (open: boolean) => void;
  openDetails: (widgetId: string, category?: string) => void;
  closeDetails: () => void;
  maximize: (widgetId: string | null) => void;
}

export const useUiStore = create<UiState>()((set) => ({
  page: 'dashboard',
  catalogOpen: false,
  detail: null,
  maximized: null,
  setPage: (page) => set({ page, catalogOpen: false, detail: null, maximized: null }),
  setCatalogOpen: (catalogOpen) => set({ catalogOpen }),
  openDetails: (widgetId, category) => set({ detail: { widgetId, category } }),
  closeDetails: () => set({ detail: null }),
  maximize: (maximized) => set({ maximized }),
}));
