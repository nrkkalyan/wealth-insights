// Short-lived UI state (not saved): which panels are open.
import { create } from 'zustand';

interface DetailTarget {
  widgetId: string;
  category?: string;
}

interface UiState {
  catalogOpen: boolean;
  detail: DetailTarget | null;
  maximized: string | null; // widgetId
  setCatalogOpen: (open: boolean) => void;
  openDetails: (widgetId: string, category?: string) => void;
  closeDetails: () => void;
  maximize: (widgetId: string | null) => void;
}

export const useUiStore = create<UiState>()((set) => ({
  catalogOpen: false,
  detail: null,
  maximized: null,
  setCatalogOpen: (catalogOpen) => set({ catalogOpen }),
  openDetails: (widgetId, category) => set({ detail: { widgetId, category } }),
  closeDetails: () => set({ detail: null }),
  maximize: (maximized) => set({ maximized }),
}));
