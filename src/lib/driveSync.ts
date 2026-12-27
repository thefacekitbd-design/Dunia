import type { DuniaState } from '../types/dunia';

export const DRIVE_LEDGER_FILENAME = 'dunia-ledger-data.json';

export class DriveAuthError extends Error {
  constructor(message = 'Your Google Drive session has expired. Please sign in again.') {
    super(message);
    this.name = 'DriveAuthError';
  }
}

export interface DriveFileMeta {
  id: string;
  name: string;
  modifiedTime?: string;
}

const handleResponse = async (res: Response): Promise<Response> => {
  if (res.status === 401) {
    throw new DriveAuthError();
  }
  if (!res.ok) {
    let detail = `Google Drive request failed (${res.status})`;
    try {
      const json = await res.json();
      if (json?.error?.message) {
        detail = json.error.message;
      }
    } catch {
      // ignore parse failure
    }
    throw new Error(detail);
  }
  return res;
};

export const findLedgerFile = async (accessToken: string): Promise<DriveFileMeta | null> => {
  const q = encodeURIComponent(
    `name = '${DRIVE_LEDGER_FILENAME}' and mimeType = 'application/json' and trashed = false`
  );
  const url = `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,modifiedTime)&pageSize=5&orderBy=modifiedTime desc`;
  const res = await handleResponse(
    await fetch(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
    })
  );
  const data = await res.json();
  const files: DriveFileMeta[] = data.files || [];
  return files[0] ?? null;
};

export const loadLedgerFromDrive = async (
  accessToken: string
): Promise<{ file: DriveFileMeta | null; state: DuniaState | null }> => {
  const file = await findLedgerFile(accessToken);
  if (!file) {
    return { file: null, state: null };
  }
  const url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}?alt=media`;
  const res = await handleResponse(
    await fetch(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
    })
  );
  const text = await res.text();
  if (!text.trim()) {
    return { file, state: null };
  }
  const parsed = JSON.parse(text) as DuniaState;
  return { file, state: parsed };
};

export const createLedgerOnDrive = async (
  accessToken: string,
  state: DuniaState
): Promise<DriveFileMeta> => {
  const metadata = {
    name: DRIVE_LEDGER_FILENAME,
    mimeType: 'application/json',
    description: 'Dunia personal finance and Islamic life ledger backup file.',
  };
  const boundary = 'dunia_drive_boundary_' + Date.now().toString(36);
  const body =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(state, null, 2)}\r\n` +
    `--${boundary}--`;

  const res = await handleResponse(
    await fetch(
      'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,modifiedTime',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': `multipart/related; boundary=${boundary}`,
        },
        body,
      }
    )
  );
  return (await res.json()) as DriveFileMeta;
};

export const saveLedgerToDrive = async (
  accessToken: string,
  fileId: string | null,
  state: DuniaState
): Promise<DriveFileMeta> => {
  if (!fileId) {
    return createLedgerOnDrive(accessToken, state);
  }
  const res = await handleResponse(
    await fetch(
      `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(fileId)}?uploadType=media&fields=id,name,modifiedTime`,
      {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json; charset=UTF-8',
        },
        body: JSON.stringify(state),
      }
    )
  );
  return (await res.json()) as DriveFileMeta;
};

export const deleteLedgerFromDrive = async (
  accessToken: string,
  fileId: string
): Promise<void> => {
  await handleResponse(
    await fetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${accessToken}` },
    })
  );
};
