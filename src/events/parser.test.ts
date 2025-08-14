import { faker } from '@faker-js/faker';
import { applyPlaceholders, buildPayload } from './parser';

jest.mock('@faker-js/faker', () => ({
  faker: {
    internet: {
      email: jest.fn(() => 'mock.email@example.com'),
    },
    string: {
      uuid: jest.fn(() => 'mock-faker-uuid'),
    },
    date: {
      past: jest.fn(() => '2023-01-01T00:00:00.000Z'),
    },
  },
}));

describe('Parser', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('applyPlaceholders', () => {
    it('should replace {{params.key}} with values from the params object', () => {
      const template = 'Hello, {{params.name}}! Your id is {{params.id}}.';
      const params = { name: 'Alice', id: 123 };
      const expected = 'Hello, Alice! Your id is 123.';
      expect(applyPlaceholders(template, params)).toBe(expected);
    });

    it('should replace missing param placeholders with an empty string', () => {
      const template = 'User: {{params.user}}, Status: {{params.status}}';
      const params = { user: 'Bob' };
      const expected = 'User: Bob, Status: ';
      expect(applyPlaceholders(template, params)).toBe(expected);
    });

    it('should replace {{faker...}} placeholders with values from faker.js', () => {
      const template = 'Email: {{faker.internet.email}}, UUID: {{faker.string.uuid}}.';
      const expected = 'Email: mock.email@example.com, UUID: mock-faker-uuid.';
      
      const result = applyPlaceholders(template, {});

      expect(result).toBe(expected);
      expect(faker.internet.email).toHaveBeenCalledTimes(1);
      expect(faker.string.uuid).toHaveBeenCalledTimes(1);
    });

    it('should handle a mix of param and faker placeholders', () => {
      const template = '{{params.user}} logged in at {{faker.date.past}}. Session: {{faker.string.uuid}}.';
      const params = { user: 'Charlie' };
      const expected = 'Charlie logged in at 2023-01-01T00:00:00.000Z. Session: mock-faker-uuid.';
      
      const result = applyPlaceholders(template, params);

      expect(result).toBe(expected);
      expect(faker.date.past).toHaveBeenCalledTimes(1);
      expect(faker.string.uuid).toHaveBeenCalledTimes(1);
    });

    it('should return an empty string for an invalid faker path', () => {
      const template = 'This should be empty: {{faker.nonexistent.module}}';
      const expected = 'This should be empty: ';
      const consoleWarnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});

      expect(applyPlaceholders(template, {})).toBe(expected);
      expect(consoleWarnSpy).toHaveBeenCalledWith(
        'Could not find a valid faker function for: {{faker.nonexistent.module}}'
      );
      
      consoleWarnSpy.mockRestore();
    });

    it('should return the original string for unrecognized placeholder formats', () => {
        const template = 'This is an {{unknown.format}} placeholder.';
        expect(applyPlaceholders(template, {})).toBe(template);
    });

    it('should return the template unchanged if no placeholders are present', () => {
      const template = 'This is a plain string.';
      expect(applyPlaceholders(template, { user: 'Dave' })).toBe(template);
    });
  });

  describe('buildPayload', () => {
    it('should process a simple string', () => {
      const template = 'Hello, {{params.name}}';
      const params = { name: 'Alice' };
      expect(buildPayload(template, params)).toBe('Hello, Alice');
    });

    it('should recursively process a nested object', () => {
      const template = {
        message: 'Welcome, {{params.name}}',
        metadata: {
          id: '{{faker.string.uuid}}',
          timestamp: '{{faker.date.past}}',
          user: {
            id: '{{params.id}}',
            email: '{{faker.internet.email}}'
          },
        },
        staticValue: 123,
      };
      const params = { name: 'Bob', id: 456 };
      const expected = {
        message: 'Welcome, Bob',
        metadata: {
          id: 'mock-faker-uuid',
          timestamp: '2023-01-01T00:00:00.000Z',
          user: {
            id: '456',
            email: 'mock.email@example.com'
          },
        },
        staticValue: 123,
      };
      expect(buildPayload(template, params)).toEqual(expected);
    });

    it('should recursively process an array of objects', () => {
      const template = [
        { item: 'A', id: '{{params.id1}}' },
        { item: 'B', id: '{{faker.string.uuid}}' },
        'Timestamp: {{faker.date.past}}',
      ];
      const params = { id1: 'a1' };
      const expected = [
        { item: 'A', id: 'a1' },
        { item: 'B', id: 'mock-faker-uuid' },
        'Timestamp: 2023-01-01T00:00:00.000Z',
      ];
      expect(buildPayload(template, params)).toEqual(expected);
    });

    it('should return non-string, non-object values unchanged', () => {
      expect(buildPayload(123, {})).toBe(123);
      expect(buildPayload(true, {})).toBe(true);
      expect(buildPayload(null, {})).toBe(null);
    });
  });
});