import { Anchor } from '@mantine/core';
import type { ReactNode } from 'react';
import { useUiStore } from '../state/uiStore';
import type { ColumnLink } from '../widgets/types';

/** Text that opens a record view (a customer or account) when clicked; plain text when there is no id to open. */
export function RecordLink({ link, id, children }: { link: ColumnLink; id: unknown; children: ReactNode }) {
  const openRecord = useUiStore((s) => s.openRecord);
  if (id === null || id === undefined || id === '') return <>{children}</>;
  return (
    <Anchor
      component="button"
      type="button"
      // inherit: take the font size of the surrounding text (12px in tables), not Mantine's 16px default
      inherit
      fw={600}
      className="record-link"
      onClick={(e) => {
        e.stopPropagation();
        openRecord(link.view, String(id));
      }}
    >
      {children}
    </Anchor>
  );
}
