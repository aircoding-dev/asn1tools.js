/**
 * Tests for negative value handling in SHORT, INT, and LONG types
 * Verifies two's complement encoding/decoding
 */

import { compileString } from '../src/index';
import fs from 'fs';
import path from 'path';

describe('Negative Value Handling', () => {
  let messageSpec: any;

  beforeAll(() => {
    const schemaPath = path.join(__dirname, 'schemas', 'message-processing.asn');
    const genericAsn1 = fs.readFileSync(schemaPath, 'utf8');
    messageSpec = compileString(genericAsn1);
  });

  describe('SHORT type (-32768..32767)', () => {
    test('should handle zero', () => {
      const response = {
        messageId: 0,
        status: 0,
        serverId: 0,
        version: 0,
        timestamp: 0,
        nonce: 0
      };

      const encoded = messageSpec.encode('SystemInfoResponse', response);
      const decoded = messageSpec.decode('SystemInfoResponse', encoded);

      expect(decoded.nonce).toBe(0);
    });

    test('should handle positive values', () => {
      const response = {
        messageId: 0,
        status: 0,
        serverId: 0,
        version: 0,
        timestamp: 0,
        nonce: 12345
      };

      const encoded = messageSpec.encode('SystemInfoResponse', response);
      const decoded = messageSpec.decode('SystemInfoResponse', encoded);

      expect(decoded.nonce).toBe(12345);
    });

    test('should handle negative values', () => {
      const response = {
        messageId: 0,
        status: 0,
        serverId: 0,
        version: 0,
        timestamp: 0,
        nonce: -12345
      };

      const encoded = messageSpec.encode('SystemInfoResponse', response);
      const decoded = messageSpec.decode('SystemInfoResponse', encoded);

      expect(decoded.nonce).toBe(-12345);
    });

    test('should handle maximum value (32767)', () => {
      const response = {
        messageId: 0,
        status: 0,
        serverId: 0,
        version: 0,
        timestamp: 0,
        nonce: 32767
      };

      const encoded = messageSpec.encode('SystemInfoResponse', response);
      const decoded = messageSpec.decode('SystemInfoResponse', encoded);

      expect(decoded.nonce).toBe(32767);
    });

    test('should handle minimum value (-32768)', () => {
      const response = {
        messageId: 0,
        status: 0,
        serverId: 0,
        version: 0,
        timestamp: 0,
        nonce: -32768
      };

      const encoded = messageSpec.encode('SystemInfoResponse', response);
      const decoded = messageSpec.decode('SystemInfoResponse', encoded);

      expect(decoded.nonce).toBe(-32768);
    });

    test('should handle -1', () => {
      const response = {
        messageId: 0,
        status: 0,
        serverId: 0,
        version: 0,
        timestamp: 0,
        nonce: -1
      };

      const encoded = messageSpec.encode('SystemInfoResponse', response);
      const decoded = messageSpec.decode('SystemInfoResponse', encoded);

      expect(decoded.nonce).toBe(-1);
    });

    test('should handle -128', () => {
      const response = {
        messageId: 0,
        status: 0,
        serverId: 0,
        version: 0,
        timestamp: 0,
        nonce: -128
      };

      const encoded = messageSpec.encode('SystemInfoResponse', response);
      const decoded = messageSpec.decode('SystemInfoResponse', encoded);

      expect(decoded.nonce).toBe(-128);
    });

    test('should handle -129', () => {
      const response = {
        messageId: 0,
        status: 0,
        serverId: 0,
        version: 0,
        timestamp: 0,
        nonce: -129
      };

      const encoded = messageSpec.encode('SystemInfoResponse', response);
      const decoded = messageSpec.decode('SystemInfoResponse', encoded);

      expect(decoded.nonce).toBe(-129);
    });
  });

  describe('INT type (-2147483648..2147483647)', () => {
    test('should handle zero', () => {
      const response = {
        messageId: 0,
        status: 0
      };

      const encoded = messageSpec.encode('PingResponse', response);
      const decoded = messageSpec.decode('PingResponse', encoded);

      expect(decoded.status).toBe(0);
    });

    test('should handle positive values', () => {
      const response = {
        messageId: 0,
        status: 1234567
      };

      const encoded = messageSpec.encode('PingResponse', response);
      const decoded = messageSpec.decode('PingResponse', encoded);

      expect(decoded.status).toBe(1234567);
    });

    test('should handle negative values', () => {
      const response = {
        messageId: 0,
        status: -1234567
      };

      const encoded = messageSpec.encode('PingResponse', response);
      const decoded = messageSpec.decode('PingResponse', encoded);

      expect(decoded.status).toBe(-1234567);
    });

    test('should handle maximum value (2147483647)', () => {
      const response = {
        messageId: 0,
        status: 2147483647
      };

      const encoded = messageSpec.encode('PingResponse', response);
      const decoded = messageSpec.decode('PingResponse', encoded);

      expect(decoded.status).toBe(2147483647);
    });

    test('should handle minimum value (-2147483648)', () => {
      const response = {
        messageId: 0,
        status: -2147483648
      };

      const encoded = messageSpec.encode('PingResponse', response);
      const decoded = messageSpec.decode('PingResponse', encoded);

      expect(decoded.status).toBe(-2147483648);
    });

    test('should handle -1', () => {
      const response = {
        messageId: 0,
        status: -1
      };

      const encoded = messageSpec.encode('PingResponse', response);
      const decoded = messageSpec.decode('PingResponse', encoded);

      expect(decoded.status).toBe(-1);
    });

    test('should handle -128', () => {
      const response = {
        messageId: 0,
        status: -128
      };

      const encoded = messageSpec.encode('PingResponse', response);
      const decoded = messageSpec.decode('PingResponse', encoded);

      expect(decoded.status).toBe(-128);
    });

    test('should handle -32768', () => {
      const response = {
        messageId: 0,
        status: -32768
      };

      const encoded = messageSpec.encode('PingResponse', response);
      const decoded = messageSpec.decode('PingResponse', encoded);

      expect(decoded.status).toBe(-32768);
    });
  });

  describe('LONG type (-9223372036854775808..9223372036854775807)', () => {
    test('should handle zero', () => {
      const request = {
        messageId: 0
      };

      const encoded = messageSpec.encode('PingRequest', request);
      const decoded = messageSpec.decode('PingRequest', encoded);

      expect(decoded.messageId).toBe(0);
    });

    test('should handle positive values within safe integer range', () => {
      const request = {
        messageId: 123456789012345
      };

      const encoded = messageSpec.encode('PingRequest', request);
      const decoded = messageSpec.decode('PingRequest', encoded);

      expect(decoded.messageId).toBe(123456789012345);
    });

    test('should handle negative values within safe integer range', () => {
      const request = {
        messageId: -123456789012345
      };

      const encoded = messageSpec.encode('PingRequest', request);
      const decoded = messageSpec.decode('PingRequest', encoded);

      expect(decoded.messageId).toBe(-123456789012345);
    });

    test('should handle Number.MAX_SAFE_INTEGER', () => {
      const request = {
        messageId: Number.MAX_SAFE_INTEGER // 9007199254740991
      };

      const encoded = messageSpec.encode('PingRequest', request);
      const decoded = messageSpec.decode('PingRequest', encoded);

      expect(decoded.messageId).toBe(Number.MAX_SAFE_INTEGER);
    });

    test('should handle Number.MIN_SAFE_INTEGER', () => {
      const request = {
        messageId: Number.MIN_SAFE_INTEGER // -9007199254740991
      };

      const encoded = messageSpec.encode('PingRequest', request);
      const decoded = messageSpec.decode('PingRequest', encoded);

      expect(decoded.messageId).toBe(Number.MIN_SAFE_INTEGER);
    });

    test('should handle -1', () => {
      const request = {
        messageId: -1
      };

      const encoded = messageSpec.encode('PingRequest', request);
      const decoded = messageSpec.decode('PingRequest', encoded);

      expect(decoded.messageId).toBe(-1);
    });

    test('should handle -128', () => {
      const request = {
        messageId: -128
      };

      const encoded = messageSpec.encode('PingRequest', request);
      const decoded = messageSpec.decode('PingRequest', encoded);

      expect(decoded.messageId).toBe(-128);
    });

    test('should handle -32768', () => {
      const request = {
        messageId: -32768
      };

      const encoded = messageSpec.encode('PingRequest', request);
      const decoded = messageSpec.decode('PingRequest', encoded);

      expect(decoded.messageId).toBe(-32768);
    });

    test('should handle -2147483648', () => {
      const request = {
        messageId: -2147483648
      };

      const encoded = messageSpec.encode('PingRequest', request);
      const decoded = messageSpec.decode('PingRequest', encoded);

      expect(decoded.messageId).toBe(-2147483648);
    });

    describe('BigInt support for values beyond Number.MAX_SAFE_INTEGER', () => {
      test('should handle large positive bigint values', () => {
        const largeValue = 9223372036854775807n; // Maximum LONG value
        const request = {
          messageId: largeValue
        };

        const encoded = messageSpec.encode('PingRequest', request);
        const decoded = messageSpec.decode('PingRequest', encoded);

        // Should return as bigint since it exceeds MAX_SAFE_INTEGER
        expect(decoded.messageId).toBe(largeValue);
        expect(typeof decoded.messageId).toBe('bigint');
      });

      test('should handle large negative bigint values', () => {
        const largeNegValue = -9223372036854775808n; // Minimum LONG value
        const request = {
          messageId: largeNegValue
        };

        const encoded = messageSpec.encode('PingRequest', request);
        const decoded = messageSpec.decode('PingRequest', encoded);

        // Should return as bigint since it exceeds MIN_SAFE_INTEGER
        expect(decoded.messageId).toBe(largeNegValue);
        expect(typeof decoded.messageId).toBe('bigint');
      });

      test('should handle bigint just beyond MAX_SAFE_INTEGER', () => {
        const beyondSafe = BigInt(Number.MAX_SAFE_INTEGER) + 1n;
        const request = {
          messageId: beyondSafe
        };

        const encoded = messageSpec.encode('PingRequest', request);
        const decoded = messageSpec.decode('PingRequest', encoded);

        expect(decoded.messageId).toBe(beyondSafe);
        expect(typeof decoded.messageId).toBe('bigint');
      });

      test('should handle bigint just beyond MIN_SAFE_INTEGER', () => {
        const beyondSafe = BigInt(Number.MIN_SAFE_INTEGER) - 1n;
        const request = {
          messageId: beyondSafe
        };

        const encoded = messageSpec.encode('PingRequest', request);
        const decoded = messageSpec.decode('PingRequest', encoded);

        expect(decoded.messageId).toBe(beyondSafe);
        expect(typeof decoded.messageId).toBe('bigint');
      });

      test('should return number type for values within safe integer range', () => {
        const safeValue = 1000000;
        const request = {
          messageId: safeValue
        };

        const encoded = messageSpec.encode('PingRequest', request);
        const decoded = messageSpec.decode('PingRequest', encoded);

        expect(decoded.messageId).toBe(safeValue);
        expect(typeof decoded.messageId).toBe('number');
      });
    });
  });

  describe('Mixed positive and negative values', () => {
    test('should handle complex message with mixed signs', () => {
      const response = {
        messageId: -9007199254740991, // MIN_SAFE_INTEGER
        status: -1,
        serverId: 100,
        version: -2000,
        timestamp: 9007199254740991, // MAX_SAFE_INTEGER
        nonce: -32768
      };

      const encoded = messageSpec.encode('SystemInfoResponse', response);
      const decoded = messageSpec.decode('SystemInfoResponse', encoded);

      expect(decoded.messageId).toBe(-9007199254740991);
      expect(decoded.status).toBe(-1);
      expect(decoded.serverId).toBe(100);
      expect(decoded.version).toBe(-2000);
      expect(decoded.timestamp).toBe(9007199254740991);
      expect(decoded.nonce).toBe(-32768);
    });

    test('should handle SubmitRequest with negative values', () => {
      const submitRequest = {
        messageId: -1,
        deadline: -99,
        type: -1,
        priority: true,
        value: -100,
        count: -10,
        userId: new Uint8Array(20).fill(0),
        signature: new Uint8Array(33).fill(0)
      };

      const encoded = messageSpec.encode('SubmitRequest', submitRequest);
      const decoded = messageSpec.decode('SubmitRequest', encoded);

      expect(decoded.messageId).toBe(-1);
      expect(decoded.deadline).toBe(-99);
      expect(decoded.type).toBe(-1);
      expect(decoded.priority).toBe(true);
      expect(decoded.value).toBe(-100);
      expect(decoded.count).toBe(-10);
    });
  });

  describe('Fixed-width encoding verification', () => {
    test('LONG should always encode as 8 bytes', () => {
      const request = { messageId: -1 };
      const encoded = messageSpec.encode('PingRequest', request);
      
      // Find the INTEGER value in the encoded data
      // Structure: SEQUENCE tag, length, INTEGER tag, length (8), value (8 bytes)
      for (let i = 0; i < encoded.length - 1; i++) {
        if (encoded[i] === 0x02) { // INTEGER tag
          const length = encoded[i + 1];
          expect(length).toBe(8); // LONG is always 8 bytes
          
          // Verify -1 is encoded as all 0xFF bytes
          for (let j = 0; j < 8; j++) {
            expect(encoded[i + 2 + j]).toBe(0xFF);
          }
          break;
        }
      }
    });

    test('INT should always encode as 4 bytes', () => {
      const response = { messageId: 0, status: -1 };
      const encoded = messageSpec.encode('PingResponse', response);
      
      // Look for the second INTEGER (status field)
      let integerCount = 0;
      for (let i = 0; i < encoded.length - 1; i++) {
        if (encoded[i] === 0x02) { // INTEGER tag
          integerCount++;
          if (integerCount === 2) {
            const length = encoded[i + 1];
            expect(length).toBe(4); // INT is always 4 bytes
            
            // Verify -1 is encoded as all 0xFF bytes
            for (let j = 0; j < 4; j++) {
              expect(encoded[i + 2 + j]).toBe(0xFF);
            }
            break;
          }
        }
      }
    });

    test('SHORT should always encode as 2 bytes', () => {
      // Test SHORT directly
      const shortEncoded = messageSpec.encode('SHORT', -1);
      
      // Should be: tag (0x02), length (0x02), value (0xFF 0xFF)
      expect(shortEncoded[0]).toBe(0x02); // INTEGER tag
      expect(shortEncoded[1]).toBe(0x02); // Length = 2 bytes
      expect(shortEncoded[2]).toBe(0xFF); // First byte of -1
      expect(shortEncoded[3]).toBe(0xFF); // Second byte of -1
    });
  });
});
