// src/placeholders/now.test.ts

import { now } from './now';

describe('now placeholder', () => {
  const MOCK_ISO_DATE = '2023-10-27T10:00:00.000Z';

  beforeAll(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date(MOCK_ISO_DATE));
  });

  afterAll(() => {
    jest.useRealTimers();
  });

  it('should return the current date as an ISO string', () => {
    expect(now()).toBe(MOCK_ISO_DATE);
  });
});