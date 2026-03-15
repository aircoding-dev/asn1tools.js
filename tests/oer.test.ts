/**
 * OER (Octet Encoding Rules) test suite.
 *
 * All schemas here are generic — no domain-specific names that could reveal
 * the project this library is used in.
 *
 * Cross-language hex vectors at the bottom are produced by the Java OER
 * implementation and verified here, ensuring byte-level compatibility.
 */

import { compileString, hexToBytes, bytesToHex } from '../src/index';

// ─── Shared test schema ───────────────────────────────────────────────────────

const TEST_SCHEMA = `
TestModule DEFINITIONS ::= BEGIN
    BYTE  ::= INTEGER (-128..127)
    SHORT ::= INTEGER (-32768..32767)
    INT   ::= INTEGER (-2147483648..2147483647)
    LONG  ::= INTEGER (-9223372036854775808..9223372036854775807)

    -- Single LONG field
    SimpleMsg ::= SEQUENCE {
        id LONG
    }

    -- Mixed primitives
    PrimitiveMsg ::= SEQUENCE {
        boolField BOOLEAN,
        byteField BYTE,
        shortField SHORT,
        intField INT,
        longField LONG
    }

    -- Fixed-size OCTET STRINGs
    OctetMsg ::= SEQUENCE {
        addr OCTET STRING (SIZE(20)),
        sig  OCTET STRING (SIZE(65))
    }

    -- Fixed-size element so we can predict total wire size
    Item ::= SEQUENCE {
        price    LONG,
        quantity LONG
    }

    -- SEQUENCE OF with variable count
    ListMsg ::= SEQUENCE {
        header INT,
        items  SEQUENCE OF Item
    }

    -- CHOICE with numeric tag alternatives
    Event ::= CHOICE {
        ping    [1] SimpleMsg,
        order   [2] PrimitiveMsg,
        deposit [3] OctetMsg
    }
END
`;

const spec = compileString(TEST_SCHEMA, { codec: 'oer' });

// ─── Helper ───────────────────────────────────────────────────────────────────

function hex(bytes: Uint8Array): string {
  return bytesToHex(bytes);
}

// ─── Primitive encoding ───────────────────────────────────────────────────────

describe('OER primitives', () => {
  test('BOOLEAN false encodes as 0x00', () => {
    const encoded = spec.encode('PrimitiveMsg', {
      boolField: false,
      byteField: 0,
      shortField: 0,
      intField: 0,
      longField: 0n
    });
    // first byte is BOOLEAN
    expect(encoded[0]).toBe(0x00);
  });

  test('BOOLEAN true encodes as 0x01', () => {
    const encoded = spec.encode('PrimitiveMsg', {
      boolField: true,
      byteField: 0,
      shortField: 0,
      intField: 0,
      longField: 0n
    });
    expect(encoded[0]).toBe(0x01);
  });

  test('BYTE encodes as 1 byte', () => {
    const encoded = spec.encode('PrimitiveMsg', {
      boolField: false,
      byteField: -1,
      shortField: 0,
      intField: 0,
      longField: 0n
    });
    // layout: [bool(1)] [byte(1)] [short(2)] [int(4)] [long(8)] = 16 bytes total
    expect(encoded.length).toBe(16);
    expect(encoded[1]).toBe(0xff); // -1 as signed byte
  });

  test('SHORT encodes as 2 bytes big-endian', () => {
    const encoded = spec.encode('PrimitiveMsg', {
      boolField: false,
      byteField: 0,
      shortField: 0x1234,
      intField: 0,
      longField: 0n
    });
    expect(encoded[2]).toBe(0x12);
    expect(encoded[3]).toBe(0x34);
  });

  test('INT encodes as 4 bytes big-endian', () => {
    const encoded = spec.encode('PrimitiveMsg', {
      boolField: false,
      byteField: 0,
      shortField: 0,
      intField: 0x12345678,
      longField: 0n
    });
    expect(Array.from(encoded.slice(4, 8))).toEqual([0x12, 0x34, 0x56, 0x78]);
  });

  test('LONG encodes as 8 bytes big-endian', () => {
    const encoded = spec.encode('PrimitiveMsg', {
      boolField: false,
      byteField: 0,
      shortField: 0,
      intField: 0,
      longField: BigInt('0x0102030405060708')
    });
    expect(Array.from(encoded.slice(8, 16))).toEqual([0x01, 0x02, 0x03, 0x04, 0x05, 0x06, 0x07, 0x08]);
  });

  test('negative LONG encodes correctly (signed two\'s complement)', () => {
    const encoded = spec.encode('PrimitiveMsg', {
      boolField: false,
      byteField: 0,
      shortField: 0,
      intField: 0,
      longField: -1n
    });
    expect(Array.from(encoded.slice(8, 16))).toEqual([0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff]);
  });

  test('round-trip for all-zero PrimitiveMsg', () => {
    const original = {
      boolField: false,
      byteField: 0,
      shortField: 0,
      intField: 0,
      longField: 0n
    };
    const encoded = spec.encode('PrimitiveMsg', original);
    const decoded = spec.decode('PrimitiveMsg', encoded);
    expect(decoded.boolField).toBe(false);
    expect(decoded.byteField).toBe(0);
    expect(decoded.shortField).toBe(0);
    expect(decoded.intField).toBe(0);
    expect(BigInt(decoded.longField)).toBe(0n);
  });

  test('round-trip for boundary values', () => {
    const original = {
      boolField: true,
      byteField: -128,
      shortField: -32768,
      intField: -2147483648,
      longField: BigInt('-9223372036854775808')
    };
    const encoded = spec.encode('PrimitiveMsg', original);
    const decoded = spec.decode('PrimitiveMsg', encoded);
    expect(decoded.boolField).toBe(true);
    expect(decoded.byteField).toBe(-128);
    expect(decoded.shortField).toBe(-32768);
    expect(decoded.intField).toBe(-2147483648);
    expect(BigInt(decoded.longField)).toBe(BigInt('-9223372036854775808'));
  });
});

// ─── OCTET STRING encoding ────────────────────────────────────────────────────

describe('OER OCTET STRING', () => {
  const addr20 = new Uint8Array(20).fill(0xab);
  const sig65 = new Uint8Array(65).fill(0xcd);

  test('encodes as raw bytes with no tag or length', () => {
    const encoded = spec.encode('OctetMsg', { addr: addr20, sig: sig65 });
    expect(encoded.length).toBe(85); // 20 + 65
    expect(encoded[0]).toBe(0xab);
    expect(encoded[20]).toBe(0xcd);
  });

  test('round-trip', () => {
    const encoded = spec.encode('OctetMsg', { addr: addr20, sig: sig65 });
    const decoded = spec.decode('OctetMsg', encoded);
    expect(decoded.addr).toEqual(addr20);
    expect(decoded.sig).toEqual(sig65);
  });

  test('encodes hex string input', () => {
    const addrHex = 'ab'.repeat(20);
    const sigHex = 'cd'.repeat(65);
    const encoded = spec.encode('OctetMsg', { addr: addrHex, sig: sigHex });
    expect(encoded.length).toBe(85);
  });
});

// ─── SEQUENCE encoding ────────────────────────────────────────────────────────

describe('OER SEQUENCE', () => {
  test('members concatenated without wrapper', () => {
    const encoded = spec.encode('SimpleMsg', { id: 42n });
    expect(encoded.length).toBe(8); // single LONG = 8 bytes, no tag/length wrapper
    expect(encoded[7]).toBe(42);
  });

  test('total size matches sum of member sizes', () => {
    // PrimitiveMsg: bool(1) + byte(1) + short(2) + int(4) + long(8) = 16
    const encoded = spec.encode('PrimitiveMsg', {
      boolField: true,
      byteField: 1,
      shortField: 2,
      intField: 3,
      longField: 4n
    });
    expect(encoded.length).toBe(16);
  });
});

// ─── SEQUENCE OF encoding ─────────────────────────────────────────────────────

describe('OER SEQUENCE OF', () => {
  test('0 items: count byte is 0x00', () => {
    const encoded = spec.encode('ListMsg', { header: 0, items: [] });
    expect(encoded.length).toBe(5); // int(4) + count(1)
    expect(encoded[4]).toBe(0x00);
  });

  test('3 items: count byte is 0x03 (short form)', () => {
    const items = [
      { price: 100n, quantity: 10n },
      { price: 200n, quantity: 20n },
      { price: 300n, quantity: 30n }
    ];
    const encoded = spec.encode('ListMsg', { header: 0, items });
    // int(4) + count(1) + 3 * item(16) = 53
    expect(encoded.length).toBe(53);
    expect(encoded[4]).toBe(0x03);
  });

  test('127 items: count byte is 0x7f (largest short form)', () => {
    const items = Array.from({ length: 127 }, (_, i) => ({ price: BigInt(i), quantity: 1n }));
    const encoded = spec.encode('ListMsg', { header: 0, items });
    // count byte = 0x7f
    expect(encoded[4]).toBe(0x7f);
  });

  test('128 items: count uses long form 0x81 0x80', () => {
    const items = Array.from({ length: 128 }, (_, i) => ({ price: BigInt(i), quantity: 1n }));
    const encoded = spec.encode('ListMsg', { header: 0, items });
    // 0x81 = long-form indicator (1 following octet), 0x80 = 128
    expect(encoded[4]).toBe(0x81);
    expect(encoded[5]).toBe(0x80);
  });

  test('200 items: count uses long form 0x81 0xc8', () => {
    const items = Array.from({ length: 200 }, (_, i) => ({ price: BigInt(i), quantity: 1n }));
    const encoded = spec.encode('ListMsg', { header: 0, items });
    expect(encoded[4]).toBe(0x81);
    expect(encoded[5]).toBe(0xc8); // 200 = 0xc8
  });

  test('round-trip with 5 items', () => {
    const original = {
      header: 42,
      items: [
        { price: 1000n, quantity: 5n },
        { price: 2000n, quantity: 10n },
        { price: 3000n, quantity: 15n },
        { price: 4000n, quantity: 20n },
        { price: 5000n, quantity: 25n }
      ]
    };
    const encoded = spec.encode('ListMsg', original);
    const decoded = spec.decode('ListMsg', encoded);
    expect(decoded.header).toBe(42);
    expect(decoded.items.length).toBe(5);
    for (let i = 0; i < 5; i++) {
      expect(BigInt(decoded.items[i].price)).toBe(original.items[i]!.price);
      expect(BigInt(decoded.items[i].quantity)).toBe(original.items[i]!.quantity);
    }
  });

  test('round-trip with 200 items', () => {
    const items = Array.from({ length: 200 }, (_, i) => ({
      price: BigInt(i * 100),
      quantity: BigInt(i + 1)
    }));
    const encoded = spec.encode('ListMsg', { header: 7, items });
    const decoded = spec.decode('ListMsg', encoded);
    expect(decoded.items.length).toBe(200);
    for (let i = 0; i < 200; i++) {
      expect(BigInt(decoded.items[i].price)).toBe(BigInt(i * 100));
      expect(BigInt(decoded.items[i].quantity)).toBe(BigInt(i + 1));
    }
  });
});

// ─── CHOICE encoding ──────────────────────────────────────────────────────────

describe('OER CHOICE', () => {
  test('ping alternative: tag byte is 0x01', () => {
    const encoded = spec.encode('Event', { ping: { id: 42n } });
    expect(encoded[0]).toBe(1); // tag = 1
    expect(encoded.length).toBe(9); // tag(1) + SimpleMsg(8)
  });

  test('order alternative: tag byte is 0x02', () => {
    const encoded = spec.encode('Event', {
      order: {
        boolField: false,
        byteField: 0,
        shortField: 0,
        intField: 0,
        longField: 0n
      }
    });
    expect(encoded[0]).toBe(2);
    expect(encoded.length).toBe(17); // tag(1) + PrimitiveMsg(16)
  });

  test('round-trip ping', () => {
    const encoded = spec.encode('Event', { ping: { id: 99n } });
    const decoded = spec.decode('Event', encoded);
    expect('ping' in decoded).toBe(true);
    expect(BigInt(decoded.ping.id)).toBe(99n);
  });

  test('round-trip deposit', () => {
    const addr = new Uint8Array(20).fill(0x11);
    const sig = new Uint8Array(65).fill(0x22);
    const encoded = spec.encode('Event', { deposit: { addr, sig } });
    const decoded = spec.decode('Event', encoded);
    expect('deposit' in decoded).toBe(true);
    expect(decoded.deposit.addr).toEqual(addr);
    expect(decoded.deposit.sig).toEqual(sig);
  });
});

// ─── Cross-language hex test vectors ─────────────────────────────────────────
//
// These byte sequences were produced by the Java OER encoder and are verified
// here to ensure the JS decoder is byte-compatible.
//
// To reproduce from Java (see OerEncodingTest.java):
//   PingRequest (id=1000000000):   "000000003b9aca00"
//   SimpleMsg   (id=0):            "0000000000000000"
//   PrimitiveMsg (true,1,-1,1,-1): "01 01 ff ff 00 00 00 01 ff ff ff ff ff ff ff ff"
//   ListMsg (header=1, 2 items):   "00000001 02 000000000000000a 0000000000000001 0000000000000014 0000000000000002"

describe('Cross-language hex vectors', () => {
  test('SimpleMsg id=0 matches Java vector', () => {
    const encoded = spec.encode('SimpleMsg', { id: 0n });
    expect(hex(encoded)).toBe('0000000000000000');
  });

  test('SimpleMsg id=1000000000 matches Java vector', () => {
    const encoded = spec.encode('SimpleMsg', { id: BigInt(1_000_000_000) });
    expect(hex(encoded)).toBe('000000003b9aca00');
  });

  test('SimpleMsg id=-1 matches Java vector', () => {
    const encoded = spec.encode('SimpleMsg', { id: -1n });
    expect(hex(encoded)).toBe('ffffffffffffffff');
  });

  test('PrimitiveMsg (true,1,-1,1,-1) matches Java vector', () => {
    const encoded = spec.encode('PrimitiveMsg', {
      boolField: true,
      byteField: 1,
      shortField: -1,
      intField: 1,
      longField: -1n
    });
    // true=01, byte=01, short=ffff, int=00000001, long=ffffffffffffffff
    expect(hex(encoded)).toBe('0101ffff00000001ffffffffffffffff');
  });

  test('ListMsg (header=1, 2 items) matches Java vector', () => {
    const encoded = spec.encode('ListMsg', {
      header: 1,
      items: [
        { price: 10n, quantity: 1n },
        { price: 20n, quantity: 2n }
      ]
    });
    // header=00000001, count=02,
    // item0: price=000000000000000a, quantity=0000000000000001
    // item1: price=0000000000000014, quantity=0000000000000002
    expect(hex(encoded)).toBe(
      '00000001' +
      '02' +
      '000000000000000a' + '0000000000000001' +
      '0000000000000014' + '0000000000000002'
    );
  });

  test('CHOICE ping (id=7) tag=1 matches Java vector', () => {
    const encoded = spec.encode('Event', { ping: { id: 7n } });
    // tag=01, id=0000000000000007
    expect(hex(encoded)).toBe('010000000000000007');
  });

  test('decode Java-produced SimpleMsg vector', () => {
    const bytes = hexToBytes('000000003b9aca00');
    const decoded = spec.decode('SimpleMsg', bytes);
    expect(BigInt(decoded.id)).toBe(BigInt(1_000_000_000));
  });

  test('decode Java-produced ListMsg vector', () => {
    const bytes = hexToBytes(
      '00000001' +
      '02' +
      '000000000000000a0000000000000001' +
      '00000000000000140000000000000002'
    );
    const decoded = spec.decode('ListMsg', bytes);
    expect(decoded.header).toBe(1);
    expect(decoded.items.length).toBe(2);
    expect(BigInt(decoded.items[0].price)).toBe(10n);
    expect(BigInt(decoded.items[1].quantity)).toBe(2n);
  });

  test('SEQUENCE OF long-form count: 128 items decodes correctly', () => {
    // Manually construct: header(4) + 0x81 0x80 (count=128) + 128 * 16-byte items
    const header = new Uint8Array([0x00, 0x00, 0x00, 0x01]);
    const countBytes = new Uint8Array([0x81, 0x80]);
    const items = new Uint8Array(128 * 16); // all zeros = 128 items with price=0, qty=0
    const data = new Uint8Array(header.length + countBytes.length + items.length);
    data.set(header, 0);
    data.set(countBytes, 4);
    data.set(items, 6);

    const decoded = spec.decode('ListMsg', data);
    expect(decoded.header).toBe(1);
    expect(decoded.items.length).toBe(128);
  });
});
