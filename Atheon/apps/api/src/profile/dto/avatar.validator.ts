import {
  isURL,
  ValidatorConstraint,
  type ValidatorConstraintInterface,
} from 'class-validator';

const prefix = 'data:image/jpeg;base64,';
const maxBytes = 64 * 1024;

function isSmallJpeg(data: Buffer): boolean {
  if (
    data.length < 4 ||
    data.readUInt16BE(0) !== 0xffd8 ||
    data.readUInt16BE(data.length - 2) !== 0xffd9
  )
    return false;

  // Walk the JPEG header (including optional EXIF/ICC segments) to the first scan.
  let sized = false;
  let offset = 2;
  while (offset < data.length - 2) {
    if (data[offset++] !== 0xff) return false;
    while (data[offset] === 0xff) offset++;
    const marker = data[offset++];
    if (offset + 2 > data.length) return false;
    const length = data.readUInt16BE(offset);
    if (length < 2 || offset + length > data.length - 2) return false;
    if (marker === 0xc0 || marker === 0xc2) {
      if (sized || length < 11) return false;
      const height = data.readUInt16BE(offset + 3);
      const width = data.readUInt16BE(offset + 5);
      if (!width || !height || width > 256 || height > 256) return false;
      sized = true;
    }
    if (marker === 0xda)
      return sized && length >= 8 && offset + length < data.length - 2;
    offset += length;
  }
  return false;
}

@ValidatorConstraint({ name: 'accountAvatar' })
export class AccountAvatarValidator implements ValidatorConstraintInterface {
  validate(value: unknown): boolean {
    if (typeof value !== 'string') return false;
    if (!value.startsWith(prefix)) {
      return (
        value.length <= 2048 &&
        isURL(value, { protocols: ['https'], require_protocol: true })
      );
    }
    const encoded = value.slice(prefix.length);
    if (!encoded || encoded.length > 4 * Math.ceil(maxBytes / 3)) return false;
    const bytes = Buffer.from(encoded, 'base64');
    return (
      bytes.length <= maxBytes &&
      bytes.toString('base64') === encoded &&
      isSmallJpeg(bytes)
    );
  }

  defaultMessage(): string {
    return 'Avatar must be an HTTPS URL or a JPEG image up to 256×256 pixels and 64 KiB.';
  }
}
