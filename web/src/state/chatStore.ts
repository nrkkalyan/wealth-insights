// The chat with the assistant (not saved: it lasts until the page is reloaded or the user signs out), and which
// of its results is shown on the dashboard.
import { create } from 'zustand';
import { askChat, type ChatResult } from '../api/chatApi';

export interface ChatMessage {
  id: string;
  from: 'user' | 'assistant';
  text: string;
  answeredBy?: 'assistant' | 'matcher';
  result?: ChatResult;
  error?: boolean;
}

interface ChatState {
  open: boolean;
  messages: ChatMessage[];
  pending: boolean;
  /** The message whose result is shown on the dashboard, or null. */
  shownId: string | null;
  setOpen: (open: boolean) => void;
  ask: (text: string) => Promise<void>;
  show: (messageId: string) => void;
  hide: () => void;
  /** Forgets the chat (another user signed in). */
  reset: () => void;
}

let seq = 0;
const nextId = () => `m${++seq}`;

export const useChatStore = create<ChatState>()((set, get) => ({
  // Open on wide screens; on a phone it would cover the dashboard.
  open: typeof window === 'undefined' || window.innerWidth >= 768,
  messages: [],
  pending: false,
  shownId: null,

  setOpen: (open) => set({ open }),

  ask: async (text) => {
    const question = text.trim();
    if (!question || get().pending) return;
    set((s) => ({ pending: true, messages: [...s.messages, { id: nextId(), from: 'user', text: question }] }));
    try {
      const answer = await askChat(question);
      const id = nextId();
      set((s) => ({
        pending: false,
        messages: [
          ...s.messages,
          { id, from: 'assistant', text: answer.reply, answeredBy: answer.answeredBy, result: answer.result },
        ],
        // A matching answer goes straight onto the dashboard.
        shownId: answer.result ? id : s.shownId,
      }));
    } catch (e) {
      set((s) => ({
        pending: false,
        messages: [
          ...s.messages,
          { id: nextId(), from: 'assistant', text: `Sorry, I could not answer: ${(e as Error).message}`, error: true },
        ],
      }));
    }
  },

  show: (messageId) => set({ shownId: messageId }),
  hide: () => set({ shownId: null }),
  reset: () => set({ messages: [], pending: false, shownId: null }),
}));

/** The result shown on the dashboard, with its message id. */
export function useShownChatResult(): { messageId: string; result: ChatResult } | null {
  // Select stable values only: a selector that builds a new object would re-render forever.
  const shownId = useChatStore((s) => s.shownId);
  const result = useChatStore((s) => (s.shownId ? s.messages.find((x) => x.id === s.shownId)?.result : undefined));
  return shownId && result ? { messageId: shownId, result } : null;
}
