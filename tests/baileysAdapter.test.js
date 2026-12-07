import { jest } from '@jest/globals';
import fs from 'fs';
import os from 'os';
import path from 'path';

// Mock event emitter for Baileys socket
const mockSocketEvents = {};
const mockSocket = {
  ev: {
    on: jest.fn((event, handler) => {
      if (!mockSocketEvents[event]) {
        mockSocketEvents[event] = [];
      }
      mockSocketEvents[event].push(handler);
    }),
    off: jest.fn(),
  },
  user: undefined,
  sendMessage: jest.fn().mockResolvedValue({ key: { id: 'test-msg-id' } }),
  onWhatsApp: jest.fn().mockResolvedValue([{ exists: true, jid: '123@s.whatsapp.net' }]),
  readMessages: jest.fn().mockResolvedValue(),
  end: jest.fn(),
};
const mockMakeWASocket = jest.fn(() => mockSocket);
const mockAuthKeys = {
  get: jest.fn().mockResolvedValue({}),
  set: jest.fn().mockResolvedValue(),
};

// Mock Baileys
const mockUseMultiFileAuthState = jest.fn().mockResolvedValue({
  state: { creds: {}, keys: mockAuthKeys },
  saveCreds: jest.fn(),
});
const mockFetchLatestBaileysVersion = jest.fn().mockResolvedValue({
  version: [2, 2412, 54],
  isLatest: true,
});
const mockFetchLatestWaWebVersion = jest.fn().mockResolvedValue({
  version: [2, 3000, 1056633114],
  isLatest: true,
});

jest.unstable_mockModule('@whiskeysockets/baileys', () => ({
  default: mockMakeWASocket,
  DisconnectReason: {
    badSession: 500,
    connectionClosed: 428,
    connectionLost: 408,
    connectionReplaced: 440,
    loggedOut: 401,
    restartRequired: 515,
    timedOut: 408,
  },
  useMultiFileAuthState: mockUseMultiFileAuthState,
  fetchLatestBaileysVersion: mockFetchLatestBaileysVersion,
  fetchLatestWaWebVersion: mockFetchLatestWaWebVersion,
  makeCacheableSignalKeyStore: jest.fn((store) => store),
  Browsers: {
    ubuntu: jest.fn(() => ['Ubuntu', 'Chrome', '20.0.04']),
  },
}));

// Mock Pino logger
let mockPinoConfig;
jest.unstable_mockModule('pino', () => ({
  default: jest.fn((config) => {
    mockPinoConfig = config;
    return {
      debug: jest.fn(),
      info: jest.fn(),
      warn: jest.fn(),
      error: jest.fn(),
    };
  }),
}));

const { createBaileysClient, extractSignalSessionIds } = await import(
  '../src/service/baileysAdapter.js'
);

beforeEach(() => {
  jest.clearAllMocks();
  Object.keys(mockSocketEvents).forEach(key => delete mockSocketEvents[key]);
  mockSocket.user = undefined;
  mockFetchLatestBaileysVersion.mockResolvedValue({
    version: [2, 2412, 54],
    isLatest: true,
  });
  mockFetchLatestWaWebVersion.mockReset().mockResolvedValue({
    version: [2, 3000, 1056633114],
    isLatest: true,
  });
  mockPinoConfig = undefined;
  delete process.env.WA_DEBUG_LOGGING;
  delete process.env.WA_AUTH_DATA_PATH;
  delete process.env.WA_BAILEYS_AUTO_RECOVER_DECRYPT_ERRORS;
  delete process.env.WA_BAILEYS_TARGETED_SESSION_REPAIR;
});

let activeClients = [];

afterEach(async () => {
  // Clean up all active clients
  for (const client of activeClients) {
    await client.disconnect();
  }
  activeClients = [];
  jest.useRealTimers();
});

test('baileys adapter initializes and connects', async () => {
  const client = await createBaileysClient('test-client');
  activeClients.push(client);
  expect(client).toBeDefined();
  expect(client.clientId).toBe('test-client');
  
  await client.connect();
  
  // Trigger connection.update with open state
  if (mockSocketEvents['connection.update']) {
    mockSocketEvents['connection.update'].forEach(handler => 
      handler({ connection: 'open' })
    );
  }
  
  // Verify ready event was emitted
  const readyHandler = jest.fn();
  client.on('ready', readyHandler);
  
  // Trigger ready again
  if (mockSocketEvents['connection.update']) {
    mockSocketEvents['connection.update'].forEach(handler => 
      handler({ connection: 'open' })
    );
  }
  
  expect(readyHandler).toHaveBeenCalled();
});

test('baileys adapter applies bounded connection settings', async () => {
  const client = await createBaileysClient('test-client');
  activeClients.push(client);

  await client.connect();

  expect(mockMakeWASocket).toHaveBeenCalledWith(
    expect.objectContaining({
      connectTimeoutMs: 30000,
      defaultQueryTimeoutMs: 60000,
      keepAliveIntervalMs: 20000,
      markOnlineOnConnect: false,
      syncFullHistory: false,
    })
  );
});

test('baileys adapter falls back to bundled version when version lookup fails', async () => {
  mockFetchLatestWaWebVersion.mockRejectedValueOnce(new Error('live lookup failed'));
  mockFetchLatestBaileysVersion.mockRejectedValueOnce(new Error('version lookup timeout'));
  const client = await createBaileysClient('test-client');
  activeClients.push(client);

  await expect(client.connect()).resolves.toBeUndefined();

  expect(mockMakeWASocket).toHaveBeenCalledWith(
    expect.not.objectContaining({ version: expect.anything() })
  );
});

test('baileys adapter prefers live Web revision over stale repository metadata', async () => {
  const client = await createBaileysClient('test-client');
  activeClients.push(client);
  await client.connect();
  expect(mockMakeWASocket).toHaveBeenCalledWith(expect.objectContaining({
    version: [2, 3000, 1056633114],
  }));
  expect(mockFetchLatestBaileysVersion).not.toHaveBeenCalled();
});

test.each([
  { version: [2, 3000, 1], isLatest: false },
  { version: [2, 3000, 'invalid'], isLatest: true },
])('baileys adapter rejects an unavailable or invalid live revision and uses repository fallback', async result => {
  mockFetchLatestWaWebVersion.mockResolvedValueOnce(result);
  const client = await createBaileysClient('test-client');
  activeClients.push(client);
  await client.connect();
  expect(mockMakeWASocket).toHaveBeenCalledWith(expect.objectContaining({
    version: [2, 2412, 54],
  }));
});

test('baileys adapter relays messages', async () => {
  const client = await createBaileysClient('test-client');
  activeClients.push(client);
  const onMessage = jest.fn();
  client.onMessage(onMessage);
  
  await client.connect();
  
  // Trigger connection open
  if (mockSocketEvents['connection.update']) {
    mockSocketEvents['connection.update'].forEach(handler => 
      handler({ connection: 'open' })
    );
  }
  
  // Simulate incoming message
  const incomingMsg = {
    key: {
      remoteJid: '123@s.whatsapp.net',
      id: 'msg-123',
      fromMe: false,
    },
    message: {
      conversation: 'Hello',
    },
    messageTimestamp: Date.now(),
  };
  
  if (mockSocketEvents['messages.upsert']) {
    mockSocketEvents['messages.upsert'].forEach(handler => 
      handler({ messages: [incomingMsg], type: 'notify' })
    );
  }
  
  expect(onMessage).toHaveBeenCalledWith(
    expect.objectContaining({
      from: '123@s.whatsapp.net',
      body: 'Hello',
    })
  );
});

test('baileys adapter sends messages', async () => {
  const client = await createBaileysClient('test-client');
  activeClients.push(client);
  await client.connect();
  
  // Trigger connection open
  if (mockSocketEvents['connection.update']) {
    mockSocketEvents['connection.update'].forEach(handler => 
      handler({ connection: 'open' })
    );
  }
  
  const messageId = await client.sendMessage('123@s.whatsapp.net', 'Hello');
  
  expect(mockSocket.sendMessage).toHaveBeenCalledWith(
    '123@s.whatsapp.net',
    { text: 'Hello' }
  );
  expect(messageId).toBe('test-msg-id');
});

test('baileys adapter sends documents', async () => {
  const client = await createBaileysClient('test-client');
  activeClients.push(client);
  await client.connect();
  
  // Trigger connection open
  if (mockSocketEvents['connection.update']) {
    mockSocketEvents['connection.update'].forEach(handler => 
      handler({ connection: 'open' })
    );
  }
  
  const buffer = Buffer.from('test file content');
  await client.sendMessage('123@s.whatsapp.net', {
    document: buffer,
    mimetype: 'text/plain',
    fileName: 'test.txt',
  });
  
  expect(mockSocket.sendMessage).toHaveBeenCalledWith(
    '123@s.whatsapp.net',
    expect.objectContaining({
      document: buffer,
      mimetype: 'text/plain',
      fileName: 'test.txt',
    })
  );
});

test('baileys adapter handles QR code events', async () => {
  const client = await createBaileysClient('test-client');
  activeClients.push(client);
  const qrHandler = jest.fn();
  client.on('qr', qrHandler);
  
  await client.connect();
  
  // Simulate QR code event
  if (mockSocketEvents['connection.update']) {
    mockSocketEvents['connection.update'].forEach(handler => 
      handler({ qr: 'test-qr-code' })
    );
  }
  
  expect(qrHandler).toHaveBeenCalledWith('test-qr-code');
});

test('baileys adapter handles disconnection', async () => {
  const client = await createBaileysClient('test-client');
  activeClients.push(client);
  const disconnectHandler = jest.fn();
  client.onDisconnect(disconnectHandler);
  
  await client.connect();
  
  // Simulate disconnection
  if (mockSocketEvents['connection.update']) {
    mockSocketEvents['connection.update'].forEach(handler => 
      handler({ 
        connection: 'close',
        lastDisconnect: {
          error: {
            output: { statusCode: 428 }
          }
        }
      })
    );
  }
  
  expect(disconnectHandler).toHaveBeenCalledWith('CONNECTION_CLOSED');
});

test('baileys adapter reconnects transient failures and ignores stale socket events', async () => {
  jest.useFakeTimers();
  const client = await createBaileysClient('test-client');
  activeClients.push(client);
  await client.connect();
  const staleCloseHandler = mockSocketEvents['connection.update'][0];

  await staleCloseHandler({
    connection: 'close',
    lastDisconnect: { error: { output: { statusCode: 428 } } },
  });
  await jest.advanceTimersByTimeAsync(3000);
  await client.getConnectPromise();

  expect(mockMakeWASocket).toHaveBeenCalledTimes(2);

  await staleCloseHandler({
    connection: 'close',
    lastDisconnect: { error: { output: { statusCode: 428 } } },
  });
  await jest.advanceTimersByTimeAsync(60000);

  expect(mockMakeWASocket).toHaveBeenCalledTimes(2);
});

test('baileys adapter does not reconnect after explicit disconnect', async () => {
  jest.useFakeTimers();
  const client = await createBaileysClient('test-client');
  activeClients.push(client);
  await client.connect();
  const closeHandler = mockSocketEvents['connection.update'][0];

  await client.disconnect();
  await closeHandler({
    connection: 'close',
    lastDisconnect: { error: { output: { statusCode: 428 } } },
  });
  await jest.advanceTimersByTimeAsync(60000);

  expect(mockMakeWASocket).toHaveBeenCalledTimes(1);
  expect(await client.getState()).toBe('DISCONNECTED');
});

test('baileys adapter does not fight a replaced connection', async () => {
  jest.useFakeTimers();
  const client = await createBaileysClient('test-client');
  activeClients.push(client);
  const authFailureHandler = jest.fn();
  client.on('auth_failure', authFailureHandler);
  await client.connect();

  await mockSocketEvents['connection.update'][0]({
    connection: 'close',
    lastDisconnect: { error: { output: { statusCode: 440 } } },
  });
  await jest.advanceTimersByTimeAsync(60000);

  expect(authFailureHandler).toHaveBeenCalledWith('CONNECTION_REPLACED');
  expect(mockMakeWASocket).toHaveBeenCalledTimes(1);
  expect(await client.isReady()).toBe(false);
});

test('baileys adapter can be disconnected', async () => {
  const client = await createBaileysClient('test-client');
  activeClients.push(client);
  await client.connect();
  
  await client.disconnect();
  
  expect(mockSocket.end).toHaveBeenCalled();
});

test('baileys adapter checks number registration', async () => {
  const client = await createBaileysClient('test-client');
  activeClients.push(client);
  await client.connect();
  
  const result = await client.getNumberId('+1234567890');
  
  expect(mockSocket.onWhatsApp).toHaveBeenCalledWith('+1234567890');
  expect(result).toBe('123@s.whatsapp.net');
});

test('baileys adapter gets client state', async () => {
  const client = await createBaileysClient('test-client');
  activeClients.push(client);
  
  // Before connection
  let state = await client.getState();
  expect(state).toBe('DISCONNECTED');
  
  await client.connect();
  
  // After connection but before ready
  state = await client.getState();
  expect(state).toBe('OPENING');
  
  // Simulate connection ready
  mockSocket.user = { id: '123@s.whatsapp.net' };
  state = await client.getState();
  expect(state).toBe('CONNECTED');
});

test('extracts unique Signal session ids from libsignal stacks', () => {
  const stack = [
    'at async 6281234567890.0 [as awaitable] (/app/session_cipher.js:171:28)',
    'at async 6281234567890.0 [as awaitable] (/app/session_cipher.js:171:28)',
    'at async 6281234567890.30 [as awaitable] (/app/session_cipher.js:171:28)',
  ].join('\n');

  expect(extractSignalSessionIds(stack)).toEqual([
    '6281234567890.0',
    '6281234567890.30',
  ]);
});

test('quarantines only the corrupt peer Signal session key', async () => {
  const authRoot = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'baileys-repair-test-'));
  process.env.WA_AUTH_DATA_PATH = authRoot;
  const client = await createBaileysClient('test-client');
  activeClients.push(client);
  await client.connect();

  const sessionPath = path.join(authRoot, 'test-client');
  await fs.promises.writeFile(
    path.join(sessionPath, 'session-6281234567890.0.json'),
    '{"test":true}',
    { mode: 0o600 }
  );

  const signalError = new Error('No matching sessions found for message');
  signalError.stack =
    'SessionError: No matching sessions found for message\n' +
    '    at async 6281234567890.0 [as awaitable] (/app/session_cipher.js:171:28)';

  mockPinoConfig.hooks.logMethod(
    [
      {
        key: { remoteJid: '6281234567890@lid' },
        err: signalError,
      },
      'failed to decrypt message',
    ],
    jest.fn(),
    50
  );

  await new Promise((resolve) => setTimeout(resolve, 25));

  expect(mockAuthKeys.set).toHaveBeenCalledWith({
    session: { '6281234567890.0': null },
  });
  const quarantineFiles = await fs.promises.readdir(
    path.join(sessionPath, '.session-quarantine')
  );
  expect(quarantineFiles.some((file) => file.endsWith('session-6281234567890.0.json'))).toBe(
    true
  );

  await fs.promises.rm(authRoot, { recursive: true, force: true });
});

test('baileys adapter keeps the socket online for message decrypt errors by default', async () => {
  jest.useFakeTimers();
  const client = await createBaileysClient('test-client');
  activeClients.push(client);
  await client.connect();
  
  // Spy on console methods to verify error logging
  const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();
  const consoleWarnSpy = jest.spyOn(console, 'warn').mockImplementation();
  
  // Simulate first Bad MAC error
  if (mockSocketEvents['connection.update']) {
    mockSocketEvents['connection.update'].forEach(handler => 
      handler({ 
        connection: 'close',
        lastDisconnect: {
          error: {
            message: 'Bad MAC Error: Bad MAC',
            stack: 'Error: Bad MAC\n    at verifyMAC\n    at doDecryptWhisperMessage',
            output: { statusCode: 428 }
          }
        }
      })
    );
  }
  
  // First MAC error should be logged but not trigger reinit (threshold is 2)
  expect(consoleErrorSpy).toHaveBeenCalledWith(
    expect.stringContaining('[BAILEYS] Bad MAC error detected in connection (1/2)'),
    expect.stringContaining('Bad MAC')
  );

  await jest.advanceTimersByTimeAsync(1600);
  
  // Simulate second Bad MAC error
  if (mockSocketEvents['connection.update']) {
    mockSocketEvents['connection.update'].forEach(handler => 
      handler({ 
        connection: 'close',
        lastDisconnect: {
          error: {
            message: 'Error: Bad MAC',
            stack: 'Error: Bad MAC\n    at Object.verifyMAC\n    at SessionCipher',
            output: { statusCode: 428 }
          }
        }
      })
    );
  }
  
  // The second MAC error reaches the detection threshold, but message-level
  // decrypt failures must use Baileys native retry instead of restarting a
  // healthy authenticated socket.
  expect(consoleErrorSpy).toHaveBeenCalledWith(
    expect.stringContaining('[BAILEYS] Bad MAC error detected in connection (2/2)'),
    expect.stringContaining('Bad MAC')
  );
  expect(consoleWarnSpy).toHaveBeenCalledWith(
    expect.stringContaining('Baileys can request fresh peer keys through its native retry flow'),
  );
  expect(mockMakeWASocket).toHaveBeenCalledTimes(1);
  
  // Cleanup
  consoleErrorSpy.mockRestore();
  consoleWarnSpy.mockRestore();
});

test('baileys adapter resets MAC error counter on successful connection', async () => {
  const client = await createBaileysClient('test-client');
  activeClients.push(client);
  await client.connect();
  
  const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();
  
  // Simulate first Bad MAC error
  if (mockSocketEvents['connection.update']) {
    mockSocketEvents['connection.update'].forEach(handler => 
      handler({ 
        connection: 'close',
        lastDisconnect: {
          error: {
            message: 'Bad MAC Error: Bad MAC',
            output: { statusCode: 428 }
          }
        }
      })
    );
  }
  
  expect(consoleErrorSpy).toHaveBeenCalledWith(
    expect.stringContaining('[BAILEYS] Bad MAC error detected in connection (1/2)'),
    expect.anything()
  );
  
  // Simulate successful connection (should reset counter)
  if (mockSocketEvents['connection.update']) {
    mockSocketEvents['connection.update'].forEach(handler => 
      handler({ connection: 'open' })
    );
  }
  
  // Simulate another Bad MAC error (should start from 1 again)
  if (mockSocketEvents['connection.update']) {
    mockSocketEvents['connection.update'].forEach(handler => 
      handler({ 
        connection: 'close',
        lastDisconnect: {
          error: {
            message: 'Bad MAC Error: Bad MAC',
            output: { statusCode: 428 }
          }
        }
      })
    );
  }
  
  // Counter should have reset, so this should be (1/2) not (2/2)
  const errorCalls = consoleErrorSpy.mock.calls.filter(
    call => call[0] && call[0].includes('[BAILEYS] Bad MAC error detected in connection')
  );
  
  // Should have two calls: first at (1/2), second at (1/2) after reset
  expect(errorCalls.length).toBe(2);
  expect(errorCalls[1][0]).toContain('(1/2)');
  
  consoleErrorSpy.mockRestore();
});

test('baileys adapter preserves auth and stops on LOGGED_OUT by default', async () => {
  const client = await createBaileysClient('test-client');
  activeClients.push(client);
  
  const qrHandler = jest.fn();
  client.on('qr', qrHandler);
  
  await client.connect();
  
  const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();
  
  // Simulate LOGGED_OUT disconnect (statusCode: 401)
  // We need to ensure the handlers are called and awaited properly
  const handlerPromises = [];
  if (mockSocketEvents['connection.update']) {
    for (const handler of mockSocketEvents['connection.update']) {
      const result = handler({ 
        connection: 'close',
        lastDisconnect: {
          error: {
            output: { statusCode: 401 } // DisconnectReason.loggedOut
          }
        }
      });
      // If handler returns a promise, wait for it
      if (result && typeof result.then === 'function') {
        handlerPromises.push(result);
      }
    }
  }
  
  // Wait for all async operations from handlers
  await Promise.all(handlerPromises);
  
  expect(consoleErrorSpy).toHaveBeenCalledWith(
    expect.stringContaining('[BAILEYS][FATAL] AUTH_REPAIR_REQUIRED')
  );
  expect(consoleErrorSpy).toHaveBeenCalledWith(
    expect.stringContaining('auth preserved and automatic re-pair disabled')
  );
  
  consoleErrorSpy.mockRestore();
});

test('baileys adapter reinitializes in place on BAD_SESSION without clearing auth', async () => {
  jest.useFakeTimers();
  const client = await createBaileysClient('test-client');
  activeClients.push(client);
  await client.connect();

  const closeHandler = mockSocketEvents['connection.update'][0];
  const closePromise = closeHandler({
    connection: 'close',
    lastDisconnect: {
      error: { output: { statusCode: 500 } },
    },
  });

  await jest.advanceTimersByTimeAsync(2000);
  await closePromise;

  expect(mockMakeWASocket).toHaveBeenCalledTimes(2);
  expect(mockUseMultiFileAuthState).toHaveBeenCalledTimes(2);
});

test('baileys logger handles bad mac pattern from second logger argument', async () => {
  const client = await createBaileysClient('test-client');
  activeClients.push(client);
  await client.connect();

  const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();
  const consoleWarnSpy = jest.spyOn(console, 'warn').mockImplementation();

  const loggerHook = mockPinoConfig?.hooks?.logMethod;
  expect(loggerHook).toBeDefined();

  const method = jest.fn();
  loggerHook(
    [{ msg: 'unrelated log' }, 'Failed to decrypt message with any known session'],
    method,
    50
  );

  await new Promise((resolve) => setImmediate(resolve));

  expect(consoleWarnSpy).not.toHaveBeenCalledWith(
    expect.stringContaining('[BAILEYS-LOGGER] Matched pattern')
  );
  expect(consoleErrorSpy).toHaveBeenCalledWith(
    expect.stringContaining('[BAILEYS-LOGGER] Bad MAC error detected:'),
    expect.stringContaining('failed to decrypt message with any known session')
  );
  expect(method).not.toHaveBeenCalled();

  consoleErrorSpy.mockRestore();
  consoleWarnSpy.mockRestore();
});

test('baileys logger handles nested err.message from third logger argument', async () => {
  const client = await createBaileysClient('test-client');
  activeClients.push(client);
  await client.connect();

  const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();
  const loggerHook = mockPinoConfig?.hooks?.logMethod;
  expect(loggerHook).toBeDefined();

  loggerHook(
    ['meta', { message: 'skip' }, { err: { message: 'Session Error: Bad MAC from nested err' } }],
    jest.fn(),
    50
  );

  await new Promise((resolve) => setImmediate(resolve));

  expect(consoleErrorSpy).toHaveBeenCalledWith(
    expect.stringContaining('[BAILEYS-LOGGER] Bad MAC error detected:'),
    expect.stringContaining('session error: bad mac')
  );

  consoleErrorSpy.mockRestore();
});

test('baileys logger handles plain string failed to decrypt without double trigger', async () => {
  const client = await createBaileysClient('test-client');
  activeClients.push(client);
  await client.connect();

  const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();
  const loggerHook = mockPinoConfig?.hooks?.logMethod;
  expect(loggerHook).toBeDefined();

  loggerHook(
    ['Failed to decrypt message with any known session'],
    jest.fn(),
    50
  );

  await new Promise((resolve) => setImmediate(resolve));

  const badMacDetectionCalls = consoleErrorSpy.mock.calls.filter((call) =>
    call[0]?.includes('[BAILEYS] Bad MAC error detected in logger')
  );
  expect(badMacDetectionCalls).toHaveLength(1);

  consoleErrorSpy.mockRestore();
});



test('baileys adapter deduplicates repeated Bad MAC signals across logger and connection paths', async () => {
  const client = await createBaileysClient('test-client');
  activeClients.push(client);
  await client.connect();

  const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();
  const loggerHook = mockPinoConfig?.hooks?.logMethod;
  expect(loggerHook).toBeDefined();

  loggerHook(
    ['Failed to decrypt message with any known session'],
    jest.fn(),
    50
  );

  await new Promise((resolve) => setImmediate(resolve));

  if (mockSocketEvents['connection.update']) {
    mockSocketEvents['connection.update'].forEach((handler) =>
      handler({
        connection: 'close',
        lastDisconnect: {
          error: {
            message: 'Failed to decrypt message with any known session',
            stack: 'Error: Bad MAC\n at SessionCipher',
            output: { statusCode: 428 }
          }
        }
      })
    );
  }

  const detectionCalls = consoleErrorSpy.mock.calls.filter(
    (call) => call[0] && call[0].includes('[BAILEYS] Bad MAC error detected in')
  );
  expect(detectionCalls).toHaveLength(1);

  consoleErrorSpy.mockRestore();
});

test('baileys adapter deduplicates Bad MAC errors with different stacks in dedup window', async () => {
  const client = await createBaileysClient('test-client');
  activeClients.push(client);
  await client.connect();

  const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();

  if (mockSocketEvents['connection.update']) {
    mockSocketEvents['connection.update'].forEach((handler) =>
      handler({
        connection: 'close',
        lastDisconnect: {
          error: {
            message: 'Failed to decrypt message with any known session. Bad MAC Error: Bad MAC id 628111122223333',
            stack:
              'Error: failed to decrypt message with any known session id 628111122223333\n at Object.verifyMAC\n at SessionCipher.doDecryptWhisperMessage',
            output: { statusCode: 428 }
          }
        }
      })
    );
  }

  if (mockSocketEvents['connection.update']) {
    mockSocketEvents['connection.update'].forEach((handler) =>
      handler({
        connection: 'close',
        lastDisconnect: {
          error: {
            message: 'Failed to decrypt message with any known session. Bad MAC Error: Bad MAC id 777888999111222',
            stack:
              'Error: failed to decrypt message with any known session\n at decryptForMessage 123456789012345\n at SessionCipher.decryptWithSessions',
            output: { statusCode: 428 }
          }
        }
      })
    );
  }

  const badMacDetectionCalls = consoleErrorSpy.mock.calls.filter((call) =>
    call[0]?.includes('[BAILEYS] Bad MAC error detected in connection')
  );

  expect(badMacDetectionCalls).toHaveLength(1);
  expect(badMacDetectionCalls[0][0]).toContain('[bad-mac-decrypt]');
  expect(badMacDetectionCalls[0][1]).toBe('failed to decrypt message with any known session');

  consoleErrorSpy.mockRestore();
});

test('baileys adapter blocks connect when session lock belongs to another active process', async () => {
  const tempAuthPath = fs.mkdtempSync(path.join(os.tmpdir(), 'baileys-lock-test-'));
  process.env.WA_AUTH_DATA_PATH = tempAuthPath;
  const ownerPid = 424242;
  const processKillSpy = jest.spyOn(process, 'kill').mockImplementation((pid, signal) => {
    if (pid === ownerPid && signal === 0) {
      return true;
    }
    const err = new Error('No such process');
    err.code = 'ESRCH';
    throw err;
  });

  const client = await createBaileysClient('test-client');
  activeClients.push(client);

  const lockPath = path.join(client.getSessionPath(), '.session.lock');
  fs.writeFileSync(
    lockPath,
    JSON.stringify(
      {
        pid: ownerPid,
        hostname: 'test-host',
        startedAt: new Date().toISOString(),
        clientId: 'test-client',
      },
      null,
      2
    )
  );

  await expect(client.connect()).rejects.toThrow(
    /\[BAILEYS\] Shared session lock detected.*lockPath=.*\.session\.lock.*pid=/
  );
  await expect(client.connect()).rejects.toMatchObject({
    code: 'WA_BAILEYS_SHARED_SESSION_LOCK',
    lockPath,
    ownerPid,
  });
  expect(mockUseMultiFileAuthState).not.toHaveBeenCalled();

  await client.disconnect();
  fs.rmSync(tempAuthPath, { recursive: true, force: true });
  processKillSpy.mockRestore();
});

 test('task gateway filters unrelated chats and registers new outbound groups', async () => {
  const client = await createBaileysClient('test-client', { taskGroupIds: ['123@g.us'] });
  activeClients.push(client);
  await client.connect();
  const options = mockMakeWASocket.mock.calls.at(-1)[0];
  expect(options.shouldIgnoreJid('123@g.us')).toBe(false);
  expect(options.shouldIgnoreJid('456@lid')).toBe(true);
  for (const handler of mockSocketEvents['connection.update']) await handler({connection:'open'});
  await client.sendMessage('999@g.us','test');
  expect(options.shouldIgnoreJid('999@g.us')).toBe(false);
});
