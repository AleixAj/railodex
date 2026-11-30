// Documents attached to a piece: instructions, invoices, certificates.
// Files live in the private `item-docs` bucket as <user_id>/<item_id>/<uuid>.<ext>
// and are opened through /documento/<id>, which checks the session.

export const DOC_BUCKET = "item-docs";
export const MAX_DOC_BYTES = 10 * 1024 * 1024;

export const DOC_TYPES = [
  { mime: "application/pdf", ext: "pdf" },
  { mime: "image/jpeg", ext: "jpg" },
  { mime: "image/png", ext: "png" },
  { mime: "image/webp", ext: "webp" },
] as const;

export function fileSize(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1).replace(".", ",")} MB`;
}
