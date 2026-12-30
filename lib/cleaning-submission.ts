export const MAX_PHOTOS_PER_AREA = 5;
export const MAX_PHOTO_BYTES = 3 * 1024 * 1024;
export const MAX_SUBMISSION_BYTES = 40 * 1024 * 1024;
export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
export type CleaningArea = { id: string; name: string; token: string };
export type EvidenceGroup = { location: CleaningArea; photos: File[] };

export class SubmissionInputError extends Error {
  status: number;
  constructor(message: string, status = 400) { super(message); this.status = status; }
}

function validImage(bytes: Uint8Array, type: string): boolean {
  if (type === "image/jpeg") return bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  if (type === "image/png") return bytes[0] === 137 && bytes[1] === 80 && bytes[2] === 78 && bytes[3] === 71;
  if (type === "image/webp") return String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP";
  return false;
}

export async function validatePhoto(file: FormDataEntryValue|null, area: string) {
  if (!file || typeof file === "string" || !file.size || file.size > MAX_PHOTO_BYTES) throw new SubmissionInputError("Each photo for " + area + " must be under 3 MB.");
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  if (!validImage(bytes, file.type)) throw new SubmissionInputError("Use JPG, PNG or WebP photos for " + area + ".");
}
/** Validate the entire site checklist before any evidence is written. */
export async function validateEvidence(form: FormData, activeAreas: CleaningArea[]): Promise<EvidenceGroup[]> {
  const scope = form.get("scope");
  const locationToken = form.get("locationToken");
  if (scope !== "site" && scope !== "location") throw new SubmissionInputError("Please reopen the QR page to load the updated photo form.");
  if (scope === "site" && locationToken) throw new SubmissionInputError("Invalid site submission.");
  const areas = scope === "location"
    ? activeAreas.filter(area => area.token === locationToken)
    : activeAreas;
  if (!areas.length) throw new SubmissionInputError("No active cleaning locations are available.", 404);

  const expectedFields = new Set(areas.map(area => "photos:" + area.token));
  for (const [field] of form.entries()) {
    if (field.startsWith("photos:") && !expectedFields.has(field)) {
      throw new SubmissionInputError("The cleaning locations have changed. Reopen the QR page and try again.", 409);
    }
  }

  let totalBytes = 0;
  const groups: EvidenceGroup[] = [];
  for (const area of areas) {
    const entries = form.getAll("photos:" + area.token);
    if (!entries.length) {
      throw new SubmissionInputError("Add at least one photo for " + area.name + ". If this location is not displayed, reopen the QR page.");
    }
    if (entries.length > MAX_PHOTOS_PER_AREA) throw new SubmissionInputError("Add no more than 5 photos for " + area.name + ".");
    const photos: File[] = [];
    for (const file of entries) {
      if (typeof file === "string" || !file.size || file.size > MAX_PHOTO_BYTES) throw new SubmissionInputError("Each photo for " + area.name + " must be under 3 MB.");
      totalBytes += file.size;
      if (totalBytes > MAX_SUBMISSION_BYTES) throw new SubmissionInputError("The combined photo upload must be under 40 MB. Remove some photos or use smaller images.", 413);
      const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
      if (!validImage(bytes, file.type)) throw new SubmissionInputError("Use JPG, PNG or WebP photos for " + area.name + ".");
      photos.push(file);
    }
    groups.push({ location: area, photos });
  }
  return groups;
}
