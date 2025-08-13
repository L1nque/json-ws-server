import { Logger } from '../../src/utils'

describe('Logger', () => {
  const MOCK_ISO_DATE = '2023-10-27T10:00:00.000Z';

  let consoleLogSpy: jest.SpyInstance;
  let consoleErrorSpy: jest.SpyInstance;
  let consoleWarnSpy: jest.SpyInstance;
  let consoleInfoSpy: jest.SpyInstance;

  beforeAll(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date(MOCK_ISO_DATE));
  });

  beforeEach(() => {
    consoleLogSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
    consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    consoleWarnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    consoleInfoSpy = jest.spyOn(console, 'info').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  afterAll(() => {
    jest.useRealTimers();
  });

  it('should not log anything if disabled', () => {
    const logger = new Logger({ enabled: false });

    logger.log('test log');
    logger.error('test error');
    logger.warn('test warn');
    logger.info('test info');

    expect(consoleLogSpy).not.toHaveBeenCalled();
    expect(consoleErrorSpy).not.toHaveBeenCalled();
    expect(consoleWarnSpy).not.toHaveBeenCalled();
    expect(consoleInfoSpy).not.toHaveBeenCalled();
  });

  it('should log a standard message with timestamp and default prefix', () => {
    const logger = new Logger({ enabled: true });
    logger.log('Hello', { data: 123 });

    expect(consoleLogSpy).toHaveBeenCalledTimes(1);
    expect(consoleLogSpy).toHaveBeenCalledWith(
      `[${MOCK_ISO_DATE}] `,
      'Hello',
      { data: 123 }
    );
  });

  it('should log a standard message with a custom prefix', () => {
    const logger = new Logger({ enabled: true, prefix: '[MyServer]' });
    logger.log('Ready');

    expect(consoleLogSpy).toHaveBeenCalledTimes(1);
    expect(consoleLogSpy).toHaveBeenCalledWith(
      `[${MOCK_ISO_DATE}] [MyServer]`,
      'Ready'
    );
  });

  it('should log an error message with the ERROR tag', () => {
    const logger = new Logger({ enabled: true, prefix: '[MyServer]' });
    logger.error('Something went wrong');

    expect(consoleErrorSpy).toHaveBeenCalledTimes(1);
    expect(consoleErrorSpy).toHaveBeenCalledWith(
      `[${MOCK_ISO_DATE}] [MyServer] ERROR:`,
      'Something went wrong'
    );
  });

  it('should log a warning message with the WARN tag', () => {
    const logger = new Logger({ enabled: true, prefix: '[MyServer]' });
    logger.warn('Deprecation notice');

    expect(consoleWarnSpy).toHaveBeenCalledTimes(1);
    expect(consoleWarnSpy).toHaveBeenCalledWith(
      `[${MOCK_ISO_DATE}] [MyServer] WARN:`,
      'Deprecation notice'
    );
  });

  it('should log an info message with the INFO tag', () => {
    const logger = new Logger({ enabled: true, prefix: '[MyServer]' });
    logger.info('User connected');

    expect(consoleInfoSpy).toHaveBeenCalledTimes(1);
    expect(consoleInfoSpy).toHaveBeenCalledWith(
      `[${MOCK_ISO_DATE}] [MyServer] INFO:`,
      'User connected'
    );
  });
});