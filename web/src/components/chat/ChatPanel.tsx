import { ActionIcon, Badge, Button, Group, Loader, Menu, ScrollArea, Stack, Text, Textarea, Tooltip } from '@mantine/core';
import {
  IconAbc,
  IconLayoutDashboard,
  IconListDetails,
  IconMessageChatbot,
  IconPencil,
  IconSend2,
  IconTrash,
  IconX,
} from '@tabler/icons-react';
import { useEffect, useRef, useState } from 'react';
import { useChatSuggestions } from '../../api/chatApi';
import { useChatStore, type ChatMessage } from '../../state/chatStore';
import { useWidgetAdmin } from '../../state/useWidgetAdmin';
import { ChatSuggestionsEditor } from './ChatSuggestionsEditor';
import { ChatVocabularyEditor } from './ChatVocabularyEditor';

/** The suggested questions not asked yet; all of them again once each has been asked. */
function notAsked(all: string[], messages: ChatMessage[]): string[] {
  const asked = new Set(messages.filter((m) => m.from === 'user').map((m) => m.text.toLowerCase()));
  const left = all.filter((s) => !asked.has(s.toLowerCase()));
  return left.length > 0 ? left : all;
}

/** The chat with the assistant, in the left-hand panel of the dashboard. */
export function ChatPanel() {
  const messages = useChatStore((s) => s.messages);
  const pending = useChatStore((s) => s.pending);
  const ask = useChatStore((s) => s.ask);
  const reset = useChatStore((s) => s.reset);
  const setOpen = useChatStore((s) => s.setOpen);
  const [draft, setDraft] = useState('');
  /** The admin dialog that is open, if any. */
  const [editing, setEditing] = useState<'suggestions' | 'vocabulary' | null>(null);
  // The suggested questions come from the database (chat_suggestion); admins edit them here.
  const allSuggestions = useChatSuggestions().data ?? [];
  const suggestions = notAsked(allSuggestions, messages);
  const admin = useWidgetAdmin();
  const viewport = useRef<HTMLDivElement>(null);

  // Keep the newest message in view.
  useEffect(() => {
    viewport.current?.scrollTo({ top: viewport.current.scrollHeight, behavior: 'smooth' });
  }, [messages.length, pending]);

  const send = (text: string) => {
    if (!text.trim() || pending) return;
    setDraft('');
    void ask(text);
  };

  return (
    <div id="chat-panel" className="chat-panel">
      <Group id="chat-header" className="chat-header" justify="space-between" wrap="nowrap">
        <Group id="chat-title" gap={8} wrap="nowrap">
          <IconMessageChatbot size={20} color="#0000a0" />
          <Text fw={700}>Assistant</Text>
        </Group>
        <Group id="chat-header-actions" gap={2} wrap="nowrap">
          {admin && (
            <Menu position="bottom-end" shadow="md" width={230}>
              <Menu.Target>
                <Tooltip label="Set up the assistant" openDelay={400}>
                  <ActionIcon variant="subtle" color="gray" size="sm" aria-label="Set up the assistant">
                    <IconPencil size={14} />
                  </ActionIcon>
                </Tooltip>
              </Menu.Target>
              <Menu.Dropdown id="chat-admin-menu">
                <Menu.Item leftSection={<IconListDetails size={14} />} onClick={() => setEditing('suggestions')}>
                  Suggested questions
                </Menu.Item>
                <Menu.Item leftSection={<IconAbc size={14} />} onClick={() => setEditing('vocabulary')}>
                  Vocabulary (other words)
                </Menu.Item>
              </Menu.Dropdown>
            </Menu>
          )}
          {messages.length > 0 && (
            <Tooltip label="Clear the chat" openDelay={400}>
              <ActionIcon variant="subtle" color="gray" size="sm" aria-label="Clear the chat" onClick={reset}>
                <IconTrash size={14} />
              </ActionIcon>
            </Tooltip>
          )}
          <Tooltip label="Hide the assistant" openDelay={400}>
            <ActionIcon variant="subtle" color="gray" size="sm" aria-label="Hide the assistant" onClick={() => setOpen(false)}>
              <IconX size={14} />
            </ActionIcon>
          </Tooltip>
        </Group>
      </Group>

      <ScrollArea id="chat-messages" className="chat-messages" viewportRef={viewport} type="auto">
        <Stack id="chat-message-list" gap="sm" p="sm">
          {messages.length === 0 && (
            <Text id="chat-welcome" size="sm">
              Ask a question about your customers, accounts, portfolios, holdings or instruments. When it matches the
              data, the answer is shown on the dashboard.
            </Text>
          )}
          {messages.map((m) => (
            <Message key={m.id} message={m} />
          ))}
          {/* Suggestions at the start, and again under each answer. */}
          {!pending && suggestions.length > 0 && (
            <div id="chat-suggestions">
              {messages.length > 0 && (
                <Text size="xs" c="dimmed" mb={6}>
                  Try another question
                </Text>
              )}
              <Stack id="chat-suggestion-list" gap={6} align="flex-start">
                {suggestions.map((s) => (
                  <Button key={s} size="compact-sm" variant="light" onClick={() => send(s)}>
                    {s}
                  </Button>
                ))}
              </Stack>
            </div>
          )}
          {pending && (
            <Group id="chat-thinking" gap={6}>
              <Loader size="xs" type="dots" />
              <Text size="xs" c="dimmed">
                Thinking…
              </Text>
            </Group>
          )}
        </Stack>
      </ScrollArea>

      <form
        id="chat-form"
        className="chat-form"
        onSubmit={(e) => {
          e.preventDefault();
          send(draft);
        }}
      >
        <Group id="chat-form-row" gap={6} align="flex-end" wrap="nowrap">
          <Textarea
            attributes={{ root: { id: 'chat-input-field' } }}
            aria-label="Your question"
            placeholder="Ask about your data…"
            value={draft}
            onChange={(e) => setDraft(e.currentTarget.value)}
            onKeyDown={(e) => {
              // Enter sends; Shift+Enter starts a new line.
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                send(draft);
              }
            }}
            autosize
            minRows={1}
            maxRows={5}
            maxLength={500}
            style={{ flex: 1 }}
          />
          <ActionIcon type="submit" size={36} aria-label="Send" disabled={!draft.trim() || pending}>
            <IconSend2 size={18} />
          </ActionIcon>
        </Group>
      </form>
      {admin && (
        <>
          <ChatSuggestionsEditor
            opened={editing === 'suggestions'}
            onClose={() => setEditing(null)}
            questions={allSuggestions}
          />
          <ChatVocabularyEditor opened={editing === 'vocabulary'} onClose={() => setEditing(null)} />
        </>
      )}
    </div>
  );
}

function Message({ message: m }: { message: ChatMessage }) {
  const shownId = useChatStore((s) => s.shownId);
  const show = useChatStore((s) => s.show);
  const id = `chat-message-${m.id}`;

  if (m.from === 'user') {
    return (
      <div id={id} className="chat-message chat-message-user">
        <Text size="sm">{m.text}</Text>
      </div>
    );
  }
  return (
    <div id={id} className={`chat-message chat-message-assistant${m.error ? ' chat-message-error' : ''}`}>
      <Text size="sm">{m.text}</Text>
      {m.result && (
        <Group id={`${id}-result`} gap={6} mt={6} wrap="nowrap">
          {shownId === m.id ? (
            <Badge id={`${id}-shown`} size="sm" variant="light" color="teal" tt="none">
              On the dashboard
            </Badge>
          ) : (
            <Button
              size="compact-xs"
              variant="light"
              leftSection={<IconLayoutDashboard size={12} />}
              onClick={() => show(m.id)}
            >
              Show on dashboard
            </Button>
          )}
        </Group>
      )}
      {m.answeredBy && (
        <Text size="10px" c="dimmed" mt={4}>
          {m.answeredBy === 'assistant' ? 'Answered by your AI assistant' : 'Answered by the built-in matcher'}
        </Text>
      )}
    </div>
  );
}
