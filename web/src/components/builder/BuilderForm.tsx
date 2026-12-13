import {
  Chip,
  Group,
  MultiSelect,
  NumberInput,
  Select,
  Stack,
  Switch,
  Text,
  Textarea,
  TextInput,
  Title,
} from '@mantine/core';
import {
  useFilterValues,
  type BuilderOptions,
  type CustomWidget,
  type FieldRole,
  type WidgetSpec,
} from '../../api/builderApi';
import type { Visual } from '../../widgets/types';
import { VISUAL_ICON } from '../../widgets/visualIcons';
import { changeSource, changeVisual } from './draft';

interface Props {
  options: BuilderOptions;
  draft: CustomWidget;
  onChange: (draft: CustomWidget) => void;
}

/** Ids of a form field: the input, and the div around it with its label. */
const fieldIds = (name: string) => ({
  id: `builder-${name}`,
  attributes: { root: { id: `builder-${name}-field` } },
});

/** The builder's form: what the catalog shows, then where the data comes from and how it is summed up. */
export function BuilderForm({ options, draft, onChange }: Props) {
  const spec = draft.spec;
  const source = options.sources.find((s) => s.code === spec.source) ?? options.sources[0];
  const kind = options.visuals.find((v) => v.code === spec.visual)?.dataKind;
  const aggregate = options.aggregates.find((a) => a.code === spec.aggregate);
  const filterValues = useFilterValues(source.code, spec.filterField);

  const set = (patch: Partial<CustomWidget>) => onChange({ ...draft, ...patch });
  const setSpec = (next: WidgetSpec) => onChange({ ...draft, spec: next });
  const patchSpec = (patch: Partial<WidgetSpec>) => setSpec({ ...spec, ...patch });
  const fields = (...roles: FieldRole[]) =>
    source.fields
      .filter((f) => roles.length === 0 || roles.includes(f.role))
      .map((f) => ({ value: f.name, label: f.label }));
  const limit = (v: string | number) => patchSpec({ limit: typeof v === 'number' ? v : null });

  return (
    <Stack id="builder-form-fields" gap="lg">
      <Stack id="builder-form-about" gap="xs">
        <Title order={5}>In the catalog</Title>
        <TextInput
          {...fieldIds('title')}
          label="Title"
          placeholder="e.g. AUM by country"
          required
          maxLength={100}
          value={draft.title}
          onChange={(e) => set({ title: e.currentTarget.value })}
        />
        <Textarea
          {...fieldIds('description')}
          label="Description"
          placeholder="What the widget shows, in one sentence"
          required
          autosize
          minRows={2}
          maxLength={300}
          value={draft.description}
          onChange={(e) => set({ description: e.currentTarget.value })}
        />
        <Switch
          {...fieldIds('enabled')}
          label={draft.enabled ? 'On: shown in the catalog' : 'Off: hidden from the catalog and dashboards'}
          checked={draft.enabled}
          onChange={(e) => set({ enabled: e.currentTarget.checked })}
        />
      </Stack>

      <Stack id="builder-form-data" gap="xs">
        <Title order={5}>Data</Title>
        <Select
          {...fieldIds('source')}
          label="Records"
          description={`Listed in the catalog under ${source.entity}`}
          data={options.sources.map((s) => ({ value: s.code, label: s.label }))}
          value={source.code}
          allowDeselect={false}
          onChange={(v) => v && setSpec(changeSource(spec, v))}
        />
        <div id="builder-form-visual">
          <Text size="sm" fw={500} mb={4}>
            Show as
          </Text>
          <Chip.Group value={spec.visual} onChange={(v) => setSpec(changeVisual(spec, v as Visual))}>
            <Group id="builder-form-visual-options" gap={6}>
              {options.visuals
                .filter((v) => !v.partOfWhole || !aggregate || aggregate.additive || v.code === spec.visual)
                .map((v) => {
                  const Icon = VISUAL_ICON[v.code];
                  return (
                    <Chip
                      key={v.code}
                      attributes={{ root: { id: `builder-visual-${v.code}` } }}
                      value={v.code}
                      variant="light"
                      icon={<Icon size={14} />}
                    >
                      {v.label}
                    </Chip>
                  );
                })}
            </Group>
          </Chip.Group>
        </div>
      </Stack>

      {kind && kind !== 'table' && (
        <Stack id="builder-form-calc" gap="xs">
          <Title order={5}>{kind === 'kpi' ? 'Number' : 'Values'}</Title>
          <Group id="builder-form-measure" grow align="flex-start">
            <Select
              {...fieldIds('aggregate')}
              label="Calculate"
              data={options.aggregates.map((a) => ({
                value: a.code,
                label: a.label,
                // Parts of a whole only add up from counts and sums.
                disabled: !a.additive && !!options.visuals.find((v) => v.code === spec.visual)?.partOfWhole,
              }))}
              value={spec.aggregate ?? null}
              allowDeselect={false}
              onChange={(v) => patchSpec({ aggregate: v })}
            />
            {aggregate?.needsField && (
              <Select
                {...fieldIds('measure')}
                label="Of"
                placeholder="Pick an amount"
                data={fields('measure')}
                value={spec.measureField ?? null}
                onChange={(v) => patchSpec({ measureField: v })}
              />
            )}
          </Group>
          {kind === 'category' && (
            <Group id="builder-form-group" grow align="flex-start">
              <Select
                {...fieldIds('group')}
                label="For each"
                placeholder="Pick a grouping"
                data={fields('dimension')}
                value={spec.groupField ?? null}
                onChange={(v) => patchSpec({ groupField: v })}
              />
              <NumberInput
                {...fieldIds('category-limit')}
                label="Show at most"
                placeholder="All"
                min={1}
                max={100}
                value={spec.limit ?? ''}
                onChange={limit}
              />
            </Group>
          )}
          {kind === 'series' && (
            <Group id="builder-form-trend" grow align="flex-start">
              <Select
                {...fieldIds('date')}
                label="By month of"
                placeholder="Pick a date"
                data={fields('date')}
                value={spec.dateField ?? null}
                onChange={(v) => patchSpec({ dateField: v })}
              />
              <NumberInput
                {...fieldIds('months')}
                label="Last months"
                placeholder="12"
                min={1}
                max={100}
                value={spec.limit ?? ''}
                onChange={limit}
              />
            </Group>
          )}
        </Stack>
      )}

      {kind === 'table' && (
        <Stack id="builder-form-table" gap="xs">
          <Title order={5}>Table</Title>
          <MultiSelect
            {...fieldIds('columns')}
            label="Columns"
            placeholder={spec.tableColumns?.length ? undefined : 'Pick columns, in order'}
            data={fields()}
            value={spec.tableColumns ?? []}
            onChange={(v) => patchSpec({ tableColumns: v })}
          />
          <Group id="builder-form-sort" grow align="flex-end">
            <Select
              {...fieldIds('sort')}
              label="Sort by"
              placeholder="As stored"
              clearable
              data={fields()}
              value={spec.sortField ?? null}
              onChange={(v) => patchSpec({ sortField: v })}
            />
            <Switch
              {...fieldIds('sort-desc')}
              mb={8}
              label="Largest first"
              disabled={!spec.sortField}
              checked={spec.sortDesc ?? true}
              onChange={(e) => patchSpec({ sortDesc: e.currentTarget.checked })}
            />
            <NumberInput
              {...fieldIds('rows')}
              label="Rows"
              placeholder="10"
              min={1}
              max={100}
              value={spec.limit ?? ''}
              onChange={limit}
            />
          </Group>
        </Stack>
      )}

      <Stack id="builder-form-filter" gap="xs">
        <Title order={5}>Filter</Title>
        <Group id="builder-form-filter-fields" grow align="flex-start">
          <Select
            {...fieldIds('filter-field')}
            label="Only records where"
            placeholder="All records"
            clearable
            data={fields('dimension')}
            value={spec.filterField ?? null}
            onChange={(v) => patchSpec({ filterField: v, filterValue: null })}
          />
          <Select
            {...fieldIds('filter-value')}
            label="Is"
            placeholder={spec.filterField ? 'Pick a value' : '—'}
            disabled={!spec.filterField}
            searchable
            data={filterValues.data ?? []}
            value={spec.filterValue ?? null}
            onChange={(v) => patchSpec({ filterValue: v })}
          />
        </Group>
      </Stack>
    </Stack>
  );
}
