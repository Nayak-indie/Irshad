const STORE_KEY = "irshad.attachment.blobs.v1";
const MAX_BYTES = 1_500_000;

export type StoredAttachmentBlob = {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  dataUrl: string;
  createdAt: string;
};

type AttachmentStore = Record<string, StoredAttachmentBlob>;

function readStore(): AttachmentStore {
  if (typeof window === "undefined") return {};
  try {
    return JSON.parse(window.localStorage.getItem(STORE_KEY) ?? "{}") as AttachmentStore;
  } catch {
    return {};
  }
}

function writeStore(store: AttachmentStore) {
  window.localStorage.setItem(STORE_KEY, JSON.stringify(store));
}

export function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read file"));
    reader.readAsDataURL(file);
  });
}

export async function stageAttachmentFile(file: File): Promise<StoredAttachmentBlob> {
  if (file.size > MAX_BYTES) {
    throw new Error(`File is too large. Max ${Math.round(MAX_BYTES / 1024 / 1024)}MB for encrypted local storage.`);
  }

  const dataUrl = await readAsDataUrl(file);
  const record: StoredAttachmentBlob = {
    id: crypto.randomUUID(),
    name: file.name,
    mimeType: file.type || "application/octet-stream",
    sizeBytes: file.size,
    dataUrl,
    createdAt: new Date().toISOString(),
  };

  const store = readStore();
  store[record.id] = record;
  writeStore(store);
  return record;
}

export function getAttachmentBlob(id: string): StoredAttachmentBlob | null {
  return readStore()[id] ?? null;
}

export function removeAttachmentBlob(id: string) {
  const store = readStore();
  delete store[id];
  writeStore(store);
}

export function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
