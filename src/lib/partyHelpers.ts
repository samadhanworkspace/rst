import { Party } from '@/models/Party';
import { IPartyContact } from '@/lib/partyTypes';

export async function generatePartyCode(): Promise<string> {
  const existing = await Party.find({}, { partyCode: 1 }).lean();
  let maxNumber = 0;
  for (const doc of existing) {
    const match = /^PTY-(\d+)$/i.exec(doc.partyCode || '');
    if (match) {
      const num = parseInt(match[1], 10);
      if (num > maxNumber) maxNumber = num;
    }
  }
  return `PTY-${String(maxNumber + 1).padStart(3, '0')}`;
}

export function sanitizeContacts(raw: unknown): IPartyContact[] {
  if (!Array.isArray(raw)) return [];
  const cleaned = raw
    .map((c: any) => ({
      department: typeof c?.department === 'string' ? c.department.trim() : '',
      contactPerson: typeof c?.contactPerson === 'string' ? c.contactPerson.trim() : '',
      phone: typeof c?.phone === 'string' ? c.phone.trim() : '',
      email: typeof c?.email === 'string' ? c.email.trim() : '',
      isDefault: Boolean(c?.isDefault),
    }))
    .filter((c) => c.department || c.contactPerson || c.phone || c.email);

  if (cleaned.length > 0 && !cleaned.some((c) => c.isDefault)) {
    cleaned[0].isDefault = true;
  }
  return cleaned;
}

export function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
