import { partners } from '../../test/fixtures.js';
import { canonicalRegistrationNo, matchPartner } from './partner-match.js';

describe('matchPartner', () => {
  it('matches on the registration number', () => {
    expect(
      matchPartner({ name: null, registrationNo: 'T0000000000002' }, partners),
    ).toEqual({ partnerCode: 'P-0002', note: null });
  });

  it('tolerates hyphens, spaces, full-width digits and a missing T prefix', () => {
    expect(canonicalRegistrationNo('T-0000-0000-00001')).toBe('T0000000000001');
    expect(canonicalRegistrationNo(`${'０'.repeat(12)}１`)).toBe(
      'T0000000000001',
    );
    expect(canonicalRegistrationNo('t 0000000000001')).toBe('T0000000000001');
  });

  it('matches an alias when there is no registration number', () => {
    expect(
      matchPartner({ name: 'サンプル工業', registrationNo: null }, partners),
    ).toEqual({ partnerCode: 'P-0001', note: null });
  });

  it('matches the abbreviated corporate form', () => {
    expect(
      matchPartner({ name: '(有)テスト商店', registrationNo: null }, partners)
        .partnerCode,
    ).toBe('P-0002');
    expect(
      matchPartner({ name: '㈱サンプル工業', registrationNo: null }, partners)
        .partnerCode,
    ).toBe('P-0001');
  });

  it('matches a name that contains an alias', () => {
    expect(
      matchPartner(
        { name: 'サンプル工業 営業部', registrationNo: null },
        partners,
      ).partnerCode,
    ).toBe('P-0001');
  });

  it('refuses to guess when the registration number and the name disagree', () => {
    const result = matchPartner(
      { name: '有限会社テスト商店', registrationNo: 'T0000000000001' },
      partners,
    );
    expect(result.partnerCode).toBeNull();
    expect(result.note).toContain('registration number belongs to');
  });

  it('refuses a name match when the printed registration number is unknown', () => {
    const result = matchPartner(
      { name: '株式会社サンプル工業', registrationNo: 'T9999999999999' },
      partners,
    );
    expect(result.partnerCode).toBeNull();
    expect(result.note).toContain('not registered to that supplier');
  });

  it('reports an unknown supplier', () => {
    const result = matchPartner(
      { name: '架空商事株式会社', registrationNo: 'T9999999999999' },
      partners,
    );
    expect(result.partnerCode).toBeNull();
    expect(result.note).toContain('not in the supplier master');
  });

  it('reports when nothing could be read', () => {
    expect(
      matchPartner({ name: null, registrationNo: null }, partners).partnerCode,
    ).toBeNull();
  });
});
