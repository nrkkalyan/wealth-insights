import { ActionIcon, Alert, Button, Group, Modal, Stack, Text, TextInput, Tooltip } from '@mantine/core';
import { IconAlertTriangle, IconArrowDown, IconArrowUp, IconPlus, IconTrash } from '@tabler/icons-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { CHAT_SUGGESTIONS_KEY, saveChatSuggestions } from '../../api/chatApi';

const MAX_QUESTIONS = 20;
const MAX_LENGTH = 200;

interface Row {
  key: number;
  text: string;
}

let nextKey = 0;
const toRows = (questions: string[]): Row[] => questions.map((text) => ({ key: ++nextKey, text }));

interface Props {
  opened: boolean;
  onClose: () => void;
  /** The questions as saved now. */
  questions: string[];
}

/** Lets an admin add, change, reorder and remove the questions the assistant suggests. */
export function ChatSuggestionsEditor({ opened, onClose, questions }: Props) {
  return (
    <Modal
      id="chat-suggestions-editor"
      opened={opened}
      onClose={onClose}
      title="Suggested questions"
      size="lg"
      styles={{ title: { fontWeight: 700 } }}
    >
      {/* Mounted only while open, so each opening starts from what is saved. */}
      {opened && <EditorForm questions={questions} onClose={onClose} />}
    </Modal>
  );
}

function EditorForm({ questions, onClose }: { questions: string[]; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [rows, setRows] = useState<Row[]>(() => toRows(questions));

  const save = useMutation({
    mutationFn: () => saveChatSuggestions(rows.map((r) => r.text.trim()).filter((t) => t.length > 0)),
    onSuccess: (saved) => {
      queryClient.setQueryData(CHAT_SUGGESTIONS_KEY, saved);
      onClose();
    },
  });

  const update = (key: number, text: string) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, text } : r)));
  const remove = (key: number) => setRows((rs) => rs.filter((r) => r.key !== key));
  const move = (index: number, by: -1 | 1) =>
    setRows((rs) => {
      const next = [...rs];
      [next[index], next[index + by]] = [next[index + by], next[index]];
      return next;
    });

  const lower = rows.map((r) => r.text.trim().toLowerCase());
  const repeated = (i: number) => lower[i] !== '' && lower.indexOf(lower[i]) !== i;
  const invalid = rows.some((_, i) => repeated(i));

  return (
    <Stack id="chat-suggestions-editor-form" gap="sm">
      <Text size="sm" c="dimmed">
        Everyone sees these in the assistant, in this order. Empty lines are left out when you save.
      </Text>
      <Stack id="chat-suggestions-editor-rows" gap={6}>
        {rows.length === 0 && (
          <Text size="sm" c="dimmed" fs="italic">
            No suggested questions: the assistant shows none.
          </Text>
        )}
        {rows.map((r, i) => (
          <Group id={`chat-suggestions-editor-row-${r.key}`} key={r.key} gap={4} wrap="nowrap" align="flex-start">
            <TextInput
              attributes={{ root: { id: `chat-suggestions-editor-row-${r.key}-field` } }}
              aria-label={`Question ${i + 1}`}
              placeholder="e.g. AUM by country"
              value={r.text}
              maxLength={MAX_LENGTH}
              error={repeated(i) ? 'Listed twice' : undefined}
              onChange={(e) => update(r.key, e.currentTarget.value)}
              style={{ flex: 1 }}
              autoFocus={i === rows.length - 1 && r.text === ''}
            />
            <Tooltip label="Move up" openDelay={400}>
              <ActionIcon variant="subtle" color="gray" size={36} aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}>
                <IconArrowUp size={16} />
              </ActionIcon>
            </Tooltip>
            <Tooltip label="Move down" openDelay={400}>
              <ActionIcon
                variant="subtle"
                color="gray"
                size={36}
                aria-label="Move down"
                disabled={i === rows.length - 1}
                onClick={() => move(i, 1)}
              >
                <IconArrowDown size={16} />
              </ActionIcon>
            </Tooltip>
            <Tooltip label="Remove" openDelay={400}>
              <ActionIcon variant="subtle" color="red" size={36} aria-label="Remove" onClick={() => remove(r.key)}>
                <IconTrash size={16} />
              </ActionIcon>
            </Tooltip>
          </Group>
        ))}
      </Stack>
      <Group id="chat-suggestions-editor-add" justify="flex-start">
        <Button
          variant="light"
          size="xs"
          leftSection={<IconPlus size={14} />}
          disabled={rows.length >= MAX_QUESTIONS}
          onClick={() => setRows((rs) => [...rs, { key: ++nextKey, text: '' }])}
        >
          Add question
        </Button>
        {rows.length >= MAX_QUESTIONS && (
          <Text size="xs" c="dimmed">
            At most {MAX_QUESTIONS} questions.
          </Text>
        )}
      </Group>
      {save.isError && (
        <Alert id="chat-suggestions-editor-error" color="red" variant="light" icon={<IconAlertTriangle size={16} />}>
          Not saved: {save.error.message}
        </Alert>
      )}
      <Group id="chat-suggestions-editor-buttons" justify="flex-end" gap="xs">
        <Button variant="default" onClick={onClose}>
          Cancel
        </Button>
        <Button loading={save.isPending} disabled={invalid} onClick={() => save.mutate()}>
          Save
        </Button>
      </Group>
    </Stack>
  );
}
