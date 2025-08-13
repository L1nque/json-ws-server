import * as placeholderFns from '../placeholders';
import { applyPlaceholders, buildPayload } from './';

jest.mock('../placeholders', () => ({
  placeholders: {
    now: jest.fn(() => 'mock-date'),
    uuid: jest.fn(() => 'mock-uuid'),
  },
}));

describe('Event Parser', () => {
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

    it('should replace global placeholders like {{now}} and {{uuid}}', () => {
      const template = 'Event at {{now}} with id {{uuid}}.';
      const expected = 'Event at mock-date with id mock-uuid.';
      expect(applyPlaceholders(template, {})).toBe(expected);
      expect(placeholderFns.placeholders.now).toHaveBeenCalled();
      expect(placeholderFns.placeholders.uuid).toHaveBeenCalled();
    });

    it('should handle a mix of param and global placeholders', () => {
      const template =
        '{{params.user}} logged in at {{now}}. Session: {{uuid}}.';
      const params = { user: 'Charlie' };
      const expected = 'Charlie logged in at mock-date. Session: mock-uuid.';
      expect(applyPlaceholders(template, params)).toBe(expected);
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
          id: '{{uuid}}',
          timestamp: '{{now}}',
          user: {
            id: '{{params.id}}',
          },
        },
        staticValue: 123,
      };
      const params = { name: 'Bob', id: 456 };
      const expected = {
        message: 'Welcome, Bob',
        metadata: {
          id: 'mock-uuid',
          timestamp: 'mock-date',
          user: {
            id: '456',
          },
        },
        staticValue: 123,
      };
      expect(buildPayload(template, params)).toEqual(expected);
    });

    it('should recursively process an array of objects', () => {
      const template = [
        { item: 'A', id: '{{params.id1}}' },
        { item: 'B', id: '{{params.id2}}' },
        'Timestamp: {{now}}',
      ];
      const params = { id1: 'a1', id2: 'b2' };
      const expected = [
        { item: 'A', id: 'a1' },
        { item: 'B', id: 'b2' },
        'Timestamp: mock-date',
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