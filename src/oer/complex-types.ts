/**
 * OER complex type implementations: SEQUENCE, SEQUENCE OF, CHOICE.
 *
 * SEQUENCE  – members are concatenated in order; no wrapper tag or length.
 * SEQUENCE OF – 1 OER length-determinant byte (or more) for the count, then concatenated elements.
 * CHOICE    – 1 byte tag (the CHOICE alternative index) followed by the encoded alternative.
 */

import { Asn1Type, EncodeError, DecodeError } from '../types';
import { encodeLengthDeterminant, decodeLengthDeterminant } from './encoding';

// ─── SEQUENCE ────────────────────────────────────────────────────────────────

export class SequenceType implements Asn1Type {
  public name: string;
  public tag: number = 0x10;
  private members: Array<{
    name: string;
    type: Asn1Type;
    optional?: boolean;
    defaultValue?: any;
  }>;

  constructor(
    name: string,
    members: Array<{ name: string; type: Asn1Type; optional?: boolean; defaultValue?: any }>
  ) {
    this.name = name;
    this.members = members;
  }

  encode(value: any): Uint8Array {
    if (!value || typeof value !== 'object') {
      throw new EncodeError(`SEQUENCE ${this.name}: expected object, got ${typeof value}`);
    }
    const parts: Uint8Array[] = [];
    for (const member of this.members) {
      const memberValue = value[member.name];
      if (memberValue === undefined || memberValue === null) {
        if (member.optional) continue;
        if (member.defaultValue !== undefined) {
          parts.push(member.type.encode(member.defaultValue));
          continue;
        }
        throw new EncodeError(`SEQUENCE ${this.name}: missing required member '${member.name}'`);
      }
      parts.push(member.type.encode(memberValue));
    }
    const total = parts.reduce((s, p) => s + p.length, 0);
    const result = new Uint8Array(total);
    let off = 0;
    for (const p of parts) {
      result.set(p, off);
      off += p.length;
    }
    return result;
  }

  decode(data: Uint8Array, offset: number = 0): { value: any; length: number } {
    const result: any = {};
    let currentOffset = offset;
    for (const member of this.members) {
      try {
        const decoded = member.type.decode(data, currentOffset);
        result[member.name] = decoded.value;
        currentOffset += decoded.length;
      } catch (err) {
        if (member.optional) continue;
        if (member.defaultValue !== undefined) {
          result[member.name] = member.defaultValue;
          continue;
        }
        throw new DecodeError(
          `SEQUENCE ${this.name}: failed to decode member '${member.name}': ${err instanceof Error ? err.message : String(err)}`,
          currentOffset
        );
      }
    }
    return { value: result, length: currentOffset - offset };
  }
}

// ─── SEQUENCE OF ─────────────────────────────────────────────────────────────

export class SequenceOfType implements Asn1Type {
  public name: string;
  public tag: number = 0x10;
  private elementType: Asn1Type;

  constructor(name: string, elementType: Asn1Type) {
    this.name = name;
    this.elementType = elementType;
  }

  encode(value: any): Uint8Array {
    if (!Array.isArray(value)) {
      throw new EncodeError(`SEQUENCE OF ${this.name}: expected array, got ${typeof value}`);
    }
    const countBytes = encodeLengthDeterminant(value.length);
    const parts: Uint8Array[] = [countBytes];
    for (let i = 0; i < value.length; i++) {
      try {
        parts.push(this.elementType.encode(value[i]));
      } catch (err) {
        throw new EncodeError(
          `SEQUENCE OF ${this.name}: failed to encode element ${i}: ${err instanceof Error ? err.message : String(err)}`
        );
      }
    }
    const total = parts.reduce((s, p) => s + p.length, 0);
    const result = new Uint8Array(total);
    let off = 0;
    for (const p of parts) {
      result.set(p, off);
      off += p.length;
    }
    return result;
  }

  decode(data: Uint8Array, offset: number = 0): { value: any[]; length: number } {
    const { count, octets } = decodeLengthDeterminant(data, offset);
    let currentOffset = offset + octets;
    const result: any[] = [];
    for (let i = 0; i < count; i++) {
      try {
        const decoded = this.elementType.decode(data, currentOffset);
        result.push(decoded.value);
        currentOffset += decoded.length;
      } catch (err) {
        throw new DecodeError(
          `SEQUENCE OF ${this.name}: failed to decode element ${i}: ${err instanceof Error ? err.message : String(err)}`,
          currentOffset
        );
      }
    }
    return { value: result, length: currentOffset - offset };
  }
}

// ─── CHOICE ──────────────────────────────────────────────────────────────────

export class ChoiceType implements Asn1Type {
  public name: string;
  public tag: number = 0xff; // special marker, not used on wire
  private choices: Map<string, { type: Asn1Type; tagNumber: number }>;
  private tagToName: Map<number, string>;

  constructor(
    name: string,
    choices: Array<{ name: string; type: Asn1Type; tag?: number }>
  ) {
    this.name = name;
    this.choices = new Map();
    this.tagToName = new Map();
    for (const choice of choices) {
      if (choice.tag === undefined) {
        throw new EncodeError(
          `CHOICE ${name}: alternative '${choice.name}' must have an explicit tag number in OER`
        );
      }
      this.choices.set(choice.name, { type: choice.type, tagNumber: choice.tag });
      this.tagToName.set(choice.tag, choice.name);
    }
  }

  encode(value: any): Uint8Array {
    if (!value || typeof value !== 'object') {
      throw new EncodeError(`CHOICE ${this.name}: expected object with one key, got ${typeof value}`);
    }
    const keys = Object.keys(value);
    if (keys.length !== 1) {
      throw new EncodeError(
        `CHOICE ${this.name}: expected exactly one key, got ${keys.length}`
      );
    }
    const choiceName = keys[0]!;
    const choice = this.choices.get(choiceName);
    if (!choice) {
      throw new EncodeError(`CHOICE ${this.name}: unknown alternative '${choiceName}'`);
    }
    const innerEncoded = choice.type.encode(value[choiceName]);
    const result = new Uint8Array(1 + innerEncoded.length);
    result[0] = choice.tagNumber;
    result.set(innerEncoded, 1);
    return result;
  }

  decode(data: Uint8Array, offset: number = 0): { value: any; length: number } {
    if (offset >= data.length) {
      throw new DecodeError(`CHOICE ${this.name}: unexpected end of data`, offset);
    }
    const tagNumber = data[offset]!;
    const choiceName = this.tagToName.get(tagNumber);
    if (!choiceName) {
      throw new DecodeError(
        `CHOICE ${this.name}: unknown tag ${tagNumber} at offset ${offset}`,
        offset
      );
    }
    const choice = this.choices.get(choiceName)!;
    const decoded = choice.type.decode(data, offset + 1);
    return {
      value: { [choiceName]: decoded.value },
      length: 1 + decoded.length
    };
  }
}
