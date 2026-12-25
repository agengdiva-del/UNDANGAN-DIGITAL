export function encodeQrPayload(code: string): string {
  return `UNDANGAN:${code.trim().toUpperCase()}`;
}

export function parseQrPayload(raw: string): string {
  const cleaned = raw.trim().toUpperCase();
  if (cleaned.startsWith('UNDANGAN:')) {
    return cleaned.slice('UNDANGAN:'.length).trim();
  }
  const match = cleaned.match(/[?&]KODE=([A-Z0-9-]+)/);
  if (match && match[1]) {
    return match[1];
  }
  return cleaned.replace(/[^A-Z0-9-]/g, '');
}
