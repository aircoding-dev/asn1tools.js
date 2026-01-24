# Fixed-Width Integer Encoding

## Summary

This library now supports **fixed-width integer encoding** for constrained INTEGER types, which is essential for interoperability with other languages and systems that use fixed-width integer types (like C/C++/Java int32, int64).

## What Changed

### Before (Variable-Length Encoding)
The library used standard BER/DER encoding which uses the **minimum number of bytes** needed to represent each value:
- `0` → 1 byte
- `127` → 1 byte  
- `128` → 2 bytes (needs leading 0x00 to indicate positive)
- `-1` → 1 byte (0xFF)
- `2147483647` → 4 bytes

This is correct for standard ASN.1 BER/DER, but incompatible with systems expecting fixed-width integers.

### After (Fixed-Width Encoding)
The library now detects constrained INTEGER types and uses **fixed-width encoding**:

- **SHORT** `INTEGER (-32768..32767)` → Always **2 bytes** (16-bit signed)
- **INT** `INTEGER (-2147483648..2147483647)` → Always **4 bytes** (32-bit signed)
- **LONG** `INTEGER (-9223372036854775808..9223372036854775807)` → Always **8 bytes** (64-bit signed)

All values are encoded in **big-endian** two's complement format.

## Examples

### SHORT (2 bytes)
```
Value: -1
Encoding: 0x02 0x02 0xFF 0xFF
          ^^^^  ^^^^  ^^^^^^^^^
          tag   len   2 bytes

Value: 32767
Encoding: 0x02 0x02 0x7F 0xFF
```

### INT (4 bytes)
```
Value: -1
Encoding: 0x02 0x04 0xFF 0xFF 0xFF 0xFF
          ^^^^  ^^^^  ^^^^^^^^^^^^^^^^^^^
          tag   len   4 bytes

Value: 2147483647
Encoding: 0x02 0x04 0x7F 0xFF 0xFF 0xFF
```

### LONG (8 bytes)
```
Value: -1
Encoding: 0x02 0x08 0xFF 0xFF 0xFF 0xFF 0xFF 0xFF 0xFF 0xFF
          ^^^^  ^^^^  ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
          tag   len   8 bytes

Value: 9007199254740991
Encoding: 0x02 0x08 0x00 0x1F 0xFF 0xFF 0xFF 0xFF 0xFF 0xFF
```

## Two's Complement Encoding

All negative values are encoded using **two's complement** representation:

- `-1` (any width) = all bits set (0xFF...)
- `-128` (in 16-bit) = `0xFF 0x80`
- `-32768` (in 16-bit) = `0x80 0x00`
- `-2147483648` (in 32-bit) = `0x80 0x00 0x00 0x00`

The encoding is straightforward:
1. Convert the value to BigInt (if not already)
2. Extract bytes using bitwise AND with 0xFF
3. Shift right by 8 bits
4. Repeat for the fixed number of bytes

## Why This Approach?

By using fixed-width encoding, we simply extract the bytes in two's complement form without any special logic for negative vs positive values.

### Interoperability
This approach ensures compatibility with:
- C/C++ `int16_t`, `int32_t`, `int64_t`
- Java `short`, `int`, `long`
- Python `struct.pack('>h')`, `struct.pack('>i')`, `struct.pack('>q')`
- Any system expecting fixed-width signed integers

## Implementation Details

### Parser Enhancement
The parser was updated to handle large numbers (> Number.MAX_SAFE_INTEGER) using BigInt:

```typescript
private parseNumber(): number | bigint {
  const numStr = this.input.substring(start, this.position);
  const value = parseInt(numStr, 10);
  
  // Use BigInt for large numbers to avoid precision loss
  if (numStr.length > 15 || value > Number.MAX_SAFE_INTEGER) {
    const bigintValue = BigInt(numStr);
    return negative ? -bigintValue : bigintValue;
  }
  
  return negative ? -value : value;
}
```

This ensures that LONG's range (-9223372036854775808..9223372036854775807) is parsed correctly.

### IntegerType Enhancement
The `IntegerType` class now detects the range and sets a fixed byte width:

```typescript
constructor(name: string, range?: [number | bigint, number | bigint]) {
  super(name, BER.TAG.INTEGER);
  
  if (range) {
    const [min, max] = range;
    const minBig = typeof min === 'bigint' ? min : BigInt(min);
    const maxBig = typeof max === 'bigint' ? max : BigInt(max);
    
    // Check for exact matches with standard integer ranges
    if (minBig === -9223372036854775808n && maxBig === 9223372036854775807n) {
      this.fixedBytes = 8;  // LONG
    }
    else if (minBig === -2147483648n && maxBig === 2147483647n) {
      this.fixedBytes = 4;  // INT
    }
    else if (minBig === -32768n && maxBig === 32767n) {
      this.fixedBytes = 2;  // SHORT
    }
  }
}
```

### Fixed-Width Encoding Function
```typescript
export function encodeFixedInteger(value: number | bigint, numBytes: number): Uint8Array {
  if (typeof value === 'number') {
    value = BigInt(value);
  }
  
  const bytes = new Uint8Array(numBytes);
  
  // Extract bytes in big-endian order
  for (let i = numBytes - 1; i >= 0; i--) {
    bytes[i] = Number(value & 0xffn);
    value >>= 8n;
  }
  
  return bytes;
}
```

This simple function works for both positive and negative values because JavaScript's BigInt bitwise operations naturally use two's complement.

## Test Coverage

The test suite `tests/negative-values.test.ts` includes:

1. **SHORT type tests** (2 bytes)
   - Zero, positive, negative values
   - Boundary values: -32768, 32767
   - Edge cases: -1, -128, -129

2. **INT type tests** (4 bytes)
   - Zero, positive, negative values
   - Boundary values: -2147483648, 2147483647
   - Edge cases: -1, -128, -32768

3. **LONG type tests** (8 bytes)
   - Values within safe integer range
   - Values beyond safe integer range (using BigInt)
   - Boundary values: Number.MAX_SAFE_INTEGER, Number.MIN_SAFE_INTEGER
   - Edge cases: -1, -128, -32768, -2147483648

4. **Fixed-width encoding verification**
   - Confirms SHORT always encodes as 2 bytes
   - Confirms INT always encodes as 4 bytes
   - Confirms LONG always encodes as 8 bytes

All 71 tests pass successfully.

## Backward Compatibility

- **Unconstrained INTEGER types** still use variable-length encoding (standard BER/DER)
- **Constrained INTEGER types with non-standard ranges** use variable-length encoding
- **Only exact matches** with SHORT/INT/LONG ranges use fixed-width encoding

This ensures backward compatibility while providing the fixed-width encoding where needed.
