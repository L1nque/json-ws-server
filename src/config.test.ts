import fs from 'fs';
import { loadConfig, RootConfig } from './config';

jest.mock('fs');
const mockedFs = fs as jest.Mocked<typeof fs>;

describe('loadConfig', () => {
  const MOCK_FILE_PATH = 'events.json';

  it('should load and apply defaults to a valid config file', () => {
    const rawConfig: RootConfig = {
      config: {
        port: 8080,
      },
      events: [
        {
          trigger: 'onConnect',
          payload: { event: 'welcome' },
        },
        {
          trigger: 'onMessage',
          match: { event: 'ping' },
          payload: { event: 'pong' },
        },
      ],
    };

    mockedFs.existsSync.mockReturnValue(true);
    mockedFs.readFileSync.mockReturnValue(JSON.stringify(rawConfig));

    const result = loadConfig(MOCK_FILE_PATH);

    expect(result.config.port).toBe(8080);
    expect(result.config.path).toBe('/ws');
    expect(result.config.log).toBe(true);
    expect(result.config.broadcastDefault).toBe(false);

    expect(result.events[0].reply).toBe(false);
    expect(result.events[0].broadcast).toBe(false);
  });

  it('should throw an error if config file is not found', () => {
    mockedFs.existsSync.mockReturnValue(false);
    expect(() => loadConfig(MOCK_FILE_PATH)).toThrow(/Config file not found/);
  });

  it('should throw an error for invalid JSON', () => {
    mockedFs.existsSync.mockReturnValue(true);
    mockedFs.readFileSync.mockReturnValue('{ "port": 8080, }');
    expect(() => loadConfig(MOCK_FILE_PATH)).toThrow(/Failed to parse config JSON/);
  });

  it("should throw an error if 'config' object is missing", () => {
    const invalidConfig = { events: [] };
    mockedFs.existsSync.mockReturnValue(true);
    mockedFs.readFileSync.mockReturnValue(JSON.stringify(invalidConfig));
    expect(() => loadConfig(MOCK_FILE_PATH)).toThrow(/'config' object is missing/);
  });

  it("should throw an error if 'config.port' is missing", () => {
    const invalidConfig = { config: {}, events: [] };
    mockedFs.existsSync.mockReturnValue(true);
    mockedFs.readFileSync.mockReturnValue(JSON.stringify(invalidConfig));
    expect(() => loadConfig(MOCK_FILE_PATH)).toThrow(/'config.port' is required/);
  });

  it("should throw an error if 'events' is not an array", () => {
    const invalidConfig = { config: { port: 8080 }, events: {} };
    mockedFs.existsSync.mockReturnValue(true);
    mockedFs.readFileSync.mockReturnValue(JSON.stringify(invalidConfig));
    expect(() => loadConfig(MOCK_FILE_PATH)).toThrow(/'events' must be an array/);
  });

  it("should throw an error for an event missing a 'trigger'", () => {
    const invalidConfig = { config: { port: 8080 }, events: [{}] };
    mockedFs.existsSync.mockReturnValue(true);
    mockedFs.readFileSync.mockReturnValue(JSON.stringify(invalidConfig));
    expect(() => loadConfig(MOCK_FILE_PATH)).toThrow(/'trigger' is required/);
  });

  it("should throw for an onMessage event missing 'match'", () => {
    const invalidConfig = { config: { port: 8080 }, events: [{ trigger: 'onMessage' }] };
    mockedFs.existsSync.mockReturnValue(true);
    mockedFs.readFileSync.mockReturnValue(JSON.stringify(invalidConfig));
    expect(() => loadConfig(MOCK_FILE_PATH)).toThrow(/'match' is required/);
  });
});