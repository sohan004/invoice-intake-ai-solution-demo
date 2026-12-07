import { detectFileType } from './file-type.js';

describe('detectFileType', () => {
  it('recognises PDF, JPEG and PNG by content', () => {
    expect(detectFileType(Buffer.from('%PDF-1.7\n'))).toBe('application/pdf');
    expect(detectFileType(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00]))).toBe(
      'image/jpeg',
    );
    expect(
      detectFileType(
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]),
      ),
    ).toBe('image/png');
  });

  it('rejects anything else, whatever its name suggests', () => {
    expect(
      detectFileType(Buffer.from('<html><script>alert(1)</script>')),
    ).toBeNull();
    expect(detectFileType(Buffer.from('MZ\u0090\u0000'))).toBeNull();
    expect(detectFileType(Buffer.alloc(0))).toBeNull();
  });
});
