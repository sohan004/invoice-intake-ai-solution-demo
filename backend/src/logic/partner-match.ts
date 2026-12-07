import type { Partner } from '../accounting/accounting.types.js';

export interface PrintedSupplier {
  name: string | null;
  registrationNo: string | null;
}

export interface PartnerMatch {
  partnerCode: string | null;
  note: string | null;
}

const CORPORATE_FORMS: Array<[RegExp, string]> = [
  [/\(株\)/g, '株式会社'],
  [/\(有\)/g, '有限会社'],
  [/\(合\)/g, '合同会社'],
];

const MIN_PARTIAL_MATCH_LENGTH = 4;

function canonicalName(value: string): string {
  let name = value.normalize('NFKC');
  for (const [pattern, replacement] of CORPORATE_FORMS) {
    name = name.replace(pattern, replacement);
  }
  return name.replace(/[\s()]/g, '').toLowerCase();
}

export function canonicalRegistrationNo(value: string): string {
  const compact = value
    .normalize('NFKC')
    .toUpperCase()
    .replace(/[\s‐-―-]/g, '');
  return /^\d{13}$/.test(compact) ? `T${compact}` : compact;
}

function nameMatches(printed: string, partner: Partner): boolean {
  const candidate = canonicalName(printed);
  return [partner.name, ...partner.aliases].some((known) => {
    const canonical = canonicalName(known);
    return (
      canonical === candidate ||
      (canonical.length >= MIN_PARTIAL_MATCH_LENGTH &&
        candidate.includes(canonical))
    );
  });
}

export function matchPartner(
  printed: PrintedSupplier,
  partners: Partner[],
): PartnerMatch {
  const registrationNo = printed.registrationNo
    ? canonicalRegistrationNo(printed.registrationNo)
    : null;
  const byRegistration = registrationNo
    ? partners.find(
        (partner) =>
          canonicalRegistrationNo(partner.registration_no) === registrationNo,
      )
    : undefined;
  const byName = printed.name
    ? partners.filter((partner) => nameMatches(printed.name as string, partner))
    : [];

  if (byRegistration) {
    const conflicting =
      byName.length > 0 &&
      !byName.some(
        (partner) => partner.partner_code === byRegistration.partner_code,
      );
    if (conflicting) {
      return {
        partnerCode: null,
        note: `The registration number belongs to ${byRegistration.name}, but the printed name matches ${byName
          .map((partner) => partner.name)
          .join(', ')}`,
      };
    }
    return { partnerCode: byRegistration.partner_code, note: null };
  }

  if (byName.length > 1) {
    return {
      partnerCode: null,
      note: `The printed name matches several suppliers: ${byName
        .map((partner) => partner.name)
        .join(', ')}`,
    };
  }

  if (byName.length === 1) {
    if (registrationNo) {
      return {
        partnerCode: null,
        note: `The printed name matches ${byName[0].name}, but registration number ${registrationNo} is not registered to that supplier`,
      };
    }
    return { partnerCode: byName[0].partner_code, note: null };
  }

  if (registrationNo) {
    return {
      partnerCode: null,
      note: `Registration number ${registrationNo} is not in the supplier master`,
    };
  }
  return {
    partnerCode: null,
    note: printed.name
      ? `No supplier in the master matches "${printed.name}"`
      : 'The supplier could not be read from the document',
  };
}
