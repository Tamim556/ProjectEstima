'use client';

import * as React from 'react';
import { create } from 'zustand';
import { Button, Dialog } from '.';

interface Request {
  title: string;
  message: string;
  action: string;
  resolve: (ok: boolean) => void;
}

const useConfirm = create<{ request: Request | null }>(() => ({ request: null }));

/** `if (await confirm(...))` anywhere; rendered once by <ConfirmHost />. */
export const confirm = (title: string, message: string, action = 'Delete') =>
  new Promise<boolean>((resolve) => useConfirm.setState({ request: { title, message, action, resolve } }));

export function ConfirmHost() {
  const request = useConfirm((s) => s.request);
  const close = (ok: boolean) => {
    request?.resolve(ok);
    useConfirm.setState({ request: null });
  };
  return (
    <Dialog modal open={!!request} onClose={() => close(false)} title={request?.title ?? ''}>
      <p className="mb-4 text-sm text-muted">{request?.message}</p>
      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={() => close(false)}>
          Cancel
        </Button>
        <Button variant={request?.action === 'Delete' ? 'danger' : 'primary'} onClick={() => close(true)}>
          {request?.action}
        </Button>
      </div>
    </Dialog>
  );
}
