// The dashboard's chat assistant:
//   POST /api/chat {message}             -> the reply, and a result to show on the dashboard when the question matched
//   GET  /api/chat/suggestions           -> the suggested questions, in order
//   PUT  /api/chat/suggestions {questions} -> replace them (admins only, where widget admin is on)
//   GET  /api/chat/vocabulary            -> every builder source and field, with the other words it understands
//   PUT  /api/chat/vocabulary {sources}  -> set the words of the sources and fields listed (admins only)
import { useQuery } from '@tanstack/react-query';
import type { Visual, WidgetData } from '../widgets/types';
import type { WidgetSpec } from './builderApi';
import { apiFetch } from './client';

/** A result to show on the dashboard. */
export interface ChatResult {
  title: string;
  /** An existing widget the question matched: it can be pinned to the dashboard as it is. */
  widgetId?: string;
  visual: Visual;
  data: WidgetData;
  /** How a result built for the question was made; an admin can save it as a widget. */
  spec?: WidgetSpec;
}

export interface ChatAnswer {
  reply: string;
  /** Who understood the question: your AI endpoint, or the built-in matcher. */
  answeredBy: 'assistant' | 'matcher';
  result?: ChatResult;
}

export const askChat = (message: string) =>
  apiFetch<ChatAnswer>('/chat', { method: 'POST', body: JSON.stringify({ message }) });

export const CHAT_SUGGESTIONS_KEY = ['chat', 'suggestions'] as const;

/** The questions the assistant suggests, in order (the chat_suggestion table). */
export const useChatSuggestions = () =>
  useQuery({
    queryKey: CHAT_SUGGESTIONS_KEY,
    queryFn: () => apiFetch<string[]>('/chat/suggestions'),
    staleTime: 5 * 60_000,
  });

/** Replaces the suggested questions (admins only, where widget admin is on); returns them as saved. */
export const saveChatSuggestions = (questions: string[]) =>
  apiFetch<string[]>('/chat/suggestions', { method: 'PUT', body: JSON.stringify({ questions }) });

/** Other words for a source or field, besides its label (widget_source.synonyms, widget_source_field.synonyms). */
export interface VocabularyField {
  name: string;
  label: string;
  role: 'dimension' | 'measure' | 'date' | 'attribute';
  synonyms: string[];
}

export interface VocabularySource {
  code: string;
  label: string;
  synonyms: string[];
  fields: VocabularyField[];
}

/** A change: new words for the sources and fields listed; the others keep theirs. */
export interface VocabularyChange {
  code: string;
  synonyms?: string[];
  fields?: { name: string; synonyms: string[] }[];
}

export const CHAT_VOCABULARY_KEY = ['chat', 'vocabulary'] as const;

export const useChatVocabulary = (enabled: boolean) =>
  useQuery({
    queryKey: CHAT_VOCABULARY_KEY,
    queryFn: () => apiFetch<VocabularySource[]>('/chat/vocabulary'),
    enabled,
  });

/** Saves the changes (admins only, where widget admin is on); returns the whole vocabulary as saved. */
export const saveChatVocabulary = (sources: VocabularyChange[]) =>
  apiFetch<VocabularySource[]>('/chat/vocabulary', { method: 'PUT', body: JSON.stringify({ sources }) });
