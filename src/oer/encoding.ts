/**
 * OER (Octet Encoding Rules) encoding utilities
 *
 * In OER, types with a known fixed size are encoded as raw bytes with no tag or length.
 * Variable-length constructs (SEQUENCE OF) use a length-determinant prefix.
 */

import { EncodeError, DecodeError } from '../types';
import { encodeFixedInteger } from '../ber/encoding';

export { encodeFixedInteger };

/**
 * Encode an OER length-determinant (used for SEQUENCE OF element counts).
 *
 * - 0-127: single byte (MSB = 0)
 * - 128-255: 0x81 followed by 1 byte
 * - 256-65535: 0x82 followed by 2 bytes (big-endian)
 */
export function encodeLengthDeterminant(count: number): Uint8Array {
  if (count < 0) {
    throw new EncodeError('Count cannot be negative');
  }
  if (count < 0x80) {
    return new Uint8Array([count]);
  }
  if (count < 256) {
    return new Uint8Array([0x81, count]);
  }
  if (count < 65536) {
    return new Uint8Array([0x82, (count >> 8) & 0xff, count & 0xff]);
  }
  throw new EncodeError(`Count ${count} too large for OER length-determinant`);
}

/**
 * Decode an OER length-determinant.
 * Returns the decoded count and the number of bytes consumed.
 */
export function decodeLengthDeterminant(
  data: Uint8Array,
  offset: number
): { count: number; octets: number } {
  if (offset >= data.length) {
    throw new DecodeError('Unexpected end of data reading OER length-determinant', offset);
  }
  const first = data[offset]!;
  if ((first & 0x80) === 0) {
    return { count: first, octets: 1 };
  }
  const numOctets = first & 0x7f;
  if (numOctets === 0 || numOctets > 3) {
    throw new DecodeError(
      `Unsupported OER length-determinant: ${numOctets} octets`,
      offset
    );
  }
  if (offset + numOctets >= data.length) {
    throw new DecodeError('Unexpected end of data reading OER length-determinant bytes', offset);
  }
  let count = 0;
  for (let i = 1; i <= numOctets; i++) {
    count = (count << 8) | data[offset + i]!;
  }
  return { count, octets: numOctets + 1 };
}
