import {
  Accordion,
  Alert,
  Badge,
  Button,
  Center,
  Group,
  Loader,
  Modal,
  Pill,
  Stack,
  Table,
  TagsInput,
  Text,
} from '@mantine/core';
import { IconAlertTriangle } from '@tabler/icons-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import {
  CHAT_VOCABULARY_KEY,
  saveChatVocabulary,
  useChatVocabulary,
  type VocabularyChange,
  type VocabularySource,
} from '../../api/chatApi';

const MAX_WORDS = 15;

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/** Words by source code ("customers") and by source and field ("customers.segment"). */
type Words = Record<string, string[]>;

const toWords = (sources: VocabularySource[]): Words => {
  const words: Words = {};
  for (const s of sources) {
    words[s.code] = s.synonyms;
    for (const f of s.fields) words[`${s.code}.${f.name}`] = f.synonyms;
  }
  return words;
};

const same = (a: string[] = [], b: string[] = []) => a.length === b.length && a.every((w, i) => w === b[i]);

/** Only what changed: the server keeps the words of sources and fields not sent. */
function changes(sources: VocabularySource[], saved: Words, draft: Words): VocabularyChange[] {
  return sources.flatMap((s) => {
    const fields = s.fields
      .filter((f) => !same(saved[`${s.code}.${f.name}`], draft[`${s.code}.${f.name}`]))
      .map((f) => ({ name: f.name, synonyms: draft[`${s.code}.${f.name}`] ?? [] }));
    const own = !same(saved[s.code], draft[s.code]);
    if (!own && fields.length === 0) return [];
    return [{ code: s.code, ...(own ? { synonyms: draft[s.code] ?? [] } : {}), fields }];
  });
}

interface Props {
  opened: boolean;
  onClose: () => void;
}

/**
 * Lets an admin set the other words people use for each source and field of the widget builder ("client" for
 * customers, "rm" for relationship manager). The built-in matcher understands them, and they go to the AI endpoint.
 */
export function ChatVocabularyEditor({ opened, onClose }: Props) {
  const vocabulary = useChatVocabulary(opened);
  return (
    <Modal
      id="chat-vocabulary-editor"
      opened={opened}
      onClose={onClose}
      title="Chat vocabulary"
      size="xl"
      styles={{ title: { fontWeight: 700 } }}
    >
      {opened &&
        (vocabulary.error ? (
          <Alert id="chat-vocabulary-load-error" color="red" variant="light" icon={<IconAlertTriangle size={16} />}>
            Could not load the vocabulary: {vocabulary.error.message}
          </Alert>
        ) : !vocabulary.data ? (
          <Center id="chat-vocabulary-loading" h={200}>
            <Loader type="dots" />
          </Center>
        ) : (
          // Mounted per opening, so each one starts from what is saved.
          <VocabularyForm sources={vocabulary.data} onClose={onClose} />
        ))}
    </Modal>
  );
}

function VocabularyForm({ sources, onClose }: { sources: VocabularySource[]; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [saved] = useState(() => toWords(sources));
  const [draft, setDraft] = useState(saved);
  const pending = changes(sources, saved, draft);

  const save = useMutation({
    mutationFn: () => saveChatVocabulary(pending),
    onSuccess: async (result) => {
      queryClient.setQueryData(CHAT_VOCABULARY_KEY, result);
      // The builder's options carry the words too.
      await queryClient.invalidateQueries({ queryKey: ['builder', 'options'] });
      onClose();
    },
  });

  const set = (key: string, words: string[]) => setDraft((d) => ({ ...d, [key]: words }));

  const wordsInput = (key: string, id: string, label: string, placeholder: string) => (
    <TagsInput
      attributes={{ root: { id } }}
      // Own pills: TagsInput hands its attributes (the root id) to each pill, which would repeat the id.
      renderPill={({ value, onRemove, disabled }) => (
        <Pill id={`${id}-word-${slug(value ?? '')}`} withRemoveButton={!disabled} onRemove={onRemove} disabled={disabled}>
          {value}
        </Pill>
      )}
      size="xs"
      aria-label={label}
      placeholder={(draft[key] ?? []).length === 0 ? placeholder : undefined}
      value={draft[key] ?? []}
      onChange={(words) => set(key, words)}
      maxTags={MAX_WORDS}
      splitChars={[',']}
      clearable
    />
  );

  return (
    <Stack id="chat-vocabulary-form" gap="md">
      <Text size="sm" c="dimmed">
        Other words people use for each source and field, besides its name. The assistant understands them (for
        example "client" for customers, "rm" for relationship manager), and they are sent to your AI endpoint. Type a
        word or phrase and press Enter or a comma.
      </Text>

      <Accordion
        id="chat-vocabulary-sources"
        variant="separated"
        multiple
        defaultValue={sources.length > 0 ? [sources[0].code] : []}
      >
        {sources.map((s) => {
          const id = `chat-vocabulary-${slug(s.code)}`;
          const count = (draft[s.code]?.length ?? 0) + s.fields.filter((f) => draft[`${s.code}.${f.name}`]?.length).length;
          return (
            <Accordion.Item key={s.code} value={s.code} id={id}>
              <Accordion.Control>
                <Group id={`${id}-title`} gap="xs">
                  <Text fw={600} size="sm">
                    {s.label}
                  </Text>
                  {count > 0 && (
                    <Badge id={`${id}-count`} size="xs" variant="light" tt="none">
                      {count} with other words
                    </Badge>
                  )}
                </Group>
              </Accordion.Control>
              <Accordion.Panel>
                <Stack id={`${id}-body`} gap="sm">
                  <div id={`${id}-own`}>
                    <Text size="xs" fw={600} mb={4}>
                      Other words for {s.label.toLowerCase()}
                    </Text>
                    {wordsInput(s.code, `${id}-own-field`, `Other words for ${s.label}`, 'e.g. client')}
                  </div>
                  <Table id={`${id}-fields`} verticalSpacing={4} fz="xs">
                    <Table.Thead>
                      <Table.Tr>
                        <Table.Th w="34%">Field</Table.Th>
                        <Table.Th>Other words</Table.Th>
                      </Table.Tr>
                    </Table.Thead>
                    <Table.Tbody>
                      {s.fields.map((f) => (
                        <Table.Tr key={f.name}>
                          <Table.Td>
                            <Group id={`${id}-${slug(f.name)}-name`} gap={6} wrap="nowrap">
                              <Text size="xs">{f.label}</Text>
                              <Badge id={`${id}-${slug(f.name)}-role`} size="xs" variant="default" tt="none">
                                {f.role}
                              </Badge>
                            </Group>
                          </Table.Td>
                          <Table.Td>
                            {wordsInput(
                              `${s.code}.${f.name}`,
                              `${id}-${slug(f.name)}-field`,
                              `Other words for ${s.label} ${f.label}`,
                              'none',
                            )}
                          </Table.Td>
                        </Table.Tr>
                      ))}
                    </Table.Tbody>
                  </Table>
                </Stack>
              </Accordion.Panel>
            </Accordion.Item>
          );
        })}
      </Accordion>

      {save.error && (
        <Alert id="chat-vocabulary-error" color="red" variant="light" icon={<IconAlertTriangle size={16} />}>
          {save.error.message}
        </Alert>
      )}
      <Group id="chat-vocabulary-buttons" justify="space-between">
        <Text size="xs" c="dimmed">
          {pending.length === 0 ? 'No changes' : `Changes in ${pending.length === 1 ? '1 source' : `${pending.length} sources`}`}
        </Text>
        <Group id="chat-vocabulary-buttons-right" gap="sm">
          <Button variant="default" onClick={onClose}>
            Cancel
          </Button>
          <Button loading={save.isPending} disabled={pending.length === 0} onClick={() => save.mutate()}>
            Save
          </Button>
        </Group>
      </Group>
    </Stack>
  );
}
