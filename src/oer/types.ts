/**
 * OER primitive type implementations.
 *
 * In OER, fixed-width types are encoded as raw big-endian bytes with no tag or length
 * prefix. The width is determined entirely by the type's range constraint.
 */

import { Asn1Type, EncodeError, DecodeError } from '../types';
import { encodeFixedInteger } from '../ber/encoding';

/**
 * OER INTEGER type. Range constraints determine fixed byte width:
 *   -128..127       → 1 byte
 *   -32768..32767   → 2 bytes
 *   -2^31..2^31-1   → 4 bytes
 *   -2^63..2^63-1   → 8 bytes
 * Unconstrained integers use variable-length big-endian two's-complement (rare in this schema).
 */
export class IntegerType implements Asn1Type {
  public name: string;
  public tag: number = 0x02;
  private fixedBytes: number;

  constructor(name: string, range?: [number | bigint, number | bigint]) {
    this.name = name;
    this.fixedBytes = 8; // default to 8 bytes (LONG)
    if (range) {
      const minBig = typeof range[0] === 'bigint' ? range[0] : BigInt(range[0]);
      const maxBig = typeof range[1] === 'bigint' ? range[1] : BigInt(range[1]);
      if (minBig === -128n && maxBig === 127n) {
        this.fixedBytes = 1;
      } else if (minBig === -32768n && maxBig === 32767n) {
        this.fixedBytes = 2;
      } else if (minBig === -2147483648n && maxBig === 2147483647n) {
        this.fixedBytes = 4;
      } else if (minBig === -9223372036854775808n && maxBig === 9223372036854775807n) {
        this.fixedBytes = 8;
      }
    }
  }

  encode(value: number | bigint): Uint8Array {
    if (typeof value !== 'number' && typeof value !== 'bigint') {
      throw new EncodeError(`INTEGER ${this.name}: expected number or bigint, got ${typeof value}`);
    }
    return encodeFixedInteger(value, this.fixedBytes);
  }

  decode(data: Uint8Array, offset: number = 0): { value: number | bigint; length: number } {
    if (offset + this.fixedBytes > data.length) {
      throw new DecodeError(
        `INTEGER ${this.name}: need ${this.fixedBytes} bytes at offset ${offset}, only ${data.length - offset} available`,
        offset
      );
    }
    // Read fixedBytes as signed big-endian two's complement
    let bigVal = 0n;
    for (let i = 0; i < this.fixedBytes; i++) {
      bigVal = (bigVal << 8n) | BigInt(data[offset + i]!);
    }
    // Sign-extend if MSB set
    const signBit = 1n << BigInt(this.fixedBytes * 8 - 1);
    if ((bigVal & signBit) !== 0n) {
      bigVal -= 1n << BigInt(this.fixedBytes * 8);
    }
    const value: number | bigint =
      bigVal >= BigInt(Number.MIN_SAFE_INTEGER) && bigVal <= BigInt(Number.MAX_SAFE_INTEGER)
        ? Number(bigVal)
        : bigVal;
    return { value, length: this.fixedBytes };
  }
}

/**
 * OER BOOLEAN type: 1 byte, 0x00 = false, 0x01 = true.
 */
export class BooleanType implements Asn1Type {
  public name: string;
  public tag: number = 0x01;

  constructor(name: string) {
    this.name = name;
  }

  encode(value: boolean): Uint8Array {
    if (typeof value !== 'boolean') {
      throw new EncodeError(`BOOLEAN ${this.name}: expected boolean, got ${typeof value}`);
    }
    return new Uint8Array([value ? 0x01 : 0x00]);
  }

  decode(data: Uint8Array, offset: number = 0): { value: boolean; length: number } {
    if (offset >= data.length) {
      throw new DecodeError(`BOOLEAN ${this.name}: unexpected end of data`, offset);
    }
    return { value: data[offset]! !== 0, length: 1 };
  }
}

/**
 * OER OCTET STRING type with a fixed SIZE constraint: raw bytes, no tag or length.
 */
export class OctetStringType implements Asn1Type {
  public name: string;
  public tag: number = 0x04;
  private fixedSize: number | undefined;

  constructor(name: string, fixedSize?: number) {
    this.name = name;
    this.fixedSize = fixedSize !== undefined ? fixedSize : undefined;
  }

  encode(value: Uint8Array | number[] | string): Uint8Array {
    let content: Uint8Array;
    if (value instanceof Uint8Array) {
      content = value;
    } else if (Array.isArray(value)) {
      content = new Uint8Array(value);
    } else if (typeof value === 'string') {
      const hex = value.replace(/[^0-9a-fA-F]/g, '');
      if (hex.length % 2 !== 0) {
        throw new EncodeError(`OCTET STRING ${this.name}: hex string must have even length`);
      }
      content = new Uint8Array(hex.length / 2);
      for (let i = 0; i < hex.length; i += 2) {
        content[i / 2] = parseInt(hex.substring(i, i + 2), 16);
      }
    } else {
      throw new EncodeError(`OCTET STRING ${this.name}: unsupported value type ${typeof value}`);
    }
    if (this.fixedSize !== undefined && content.length !== this.fixedSize) {
      throw new EncodeError(
        `OCTET STRING ${this.name}: expected ${this.fixedSize} bytes, got ${content.length}`
      );
    }
    return content;
  }

  decode(data: Uint8Array, offset: number = 0): { value: Uint8Array; length: number } {
    const size = this.fixedSize;
    if (size === undefined) {
      throw new DecodeError(
        `OCTET STRING ${this.name}: cannot decode without a SIZE constraint in OER`,
        offset
      );
    }
    if (offset + size > data.length) {
      throw new DecodeError(
        `OCTET STRING ${this.name}: need ${size} bytes at offset ${offset}, only ${data.length - offset} available`,
        offset
      );
    }
    return { value: data.slice(offset, offset + size), length: size };
  }
}
