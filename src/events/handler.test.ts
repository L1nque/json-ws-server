import { mock, MockProxy } from 'jest-mock-extended';
import { Server as SocketIOServer, Socket } from 'socket.io';
import { DefaultEventsMap } from 'socket.io/dist/typed-events';
import { BroadcastOperator } from 'socket.io/dist/broadcast-operator';

import { Logger } from '../utils';
import { registerEvents, EventDefinition } from './handler';


jest.mock('./parser', () => ({
  buildPayload: jest.fn((payload, params) => ({ ...payload, processed: true, params })),
}));

describe('registerEvents', () => {
  let mockIo: MockProxy<SocketIOServer>;
  let mockSocket: MockProxy<Socket<DefaultEventsMap, DefaultEventsMap, DefaultEventsMap, any>>;
  let mockBroadcastOperator: MockProxy<BroadcastOperator<any, any>>;
  let mockLogger: MockProxy<Logger>;
  let connectionHandler: (socket: Socket) => void;

  let setIntervalSpy: jest.SpyInstance;
  let clearIntervalSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.useFakeTimers();
    setIntervalSpy = jest.spyOn(global, 'setInterval');
    clearIntervalSpy = jest.spyOn(global, 'clearInterval');

    mockIo = mock<SocketIOServer>();
    mockSocket = mock<Socket>();
    mockLogger = mock<Logger>();

    mockBroadcastOperator = mock<BroadcastOperator<any, any>>();
    Object.defineProperty(mockSocket, 'broadcast', {
      get: () => mockBroadcastOperator,
    });

    mockIo.on.mockImplementation((event, handler) => {
      if (event === 'connection') {
        connectionHandler = handler as (socket: Socket) => void;
      }
      return mockIo;
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  it('should register a connection handler on the io server', () => {
    registerEvents(mockIo, [], mockLogger, false);
    expect(mockIo.on).toHaveBeenCalledWith('connection', expect.any(Function));
  });

  describe('onConnect Events', () => {
    it('should emit onConnect events to a newly connected client', () => {
      const onConnectEvent: EventDefinition = {
        name: 'welcome-event',
        trigger: 'onConnect',
        payload: { message: 'Welcome!' },
      };

      registerEvents(mockIo, [onConnectEvent], mockLogger, false);
      connectionHandler(mockSocket);

      expect(mockSocket.emit).toHaveBeenCalledWith('welcome-event', {
        message: 'Welcome!',
        processed: true,
        params: undefined,
      });
    });
  });

  describe('onMessage Events', () => {
    let messageHandler: (eventName: string, ...params: any[]) => void;

    beforeEach(() => {
      mockSocket.onAny.mockImplementation((handler) => {
        messageHandler = handler;
        return mockSocket;
      });

      mockSocket.on.mockImplementation(() => {
        return mockSocket;
      })
    });

    it('should reply to a matching message when reply is true', () => {
      const onMessageEvent: EventDefinition = {
        trigger: 'onMessage',
        match: { event: 'ping' },
        payload: { event: 'pong' },
        reply: true,
      };

      registerEvents(mockIo, [onMessageEvent], mockLogger, false);
      connectionHandler(mockSocket);
      messageHandler('ping', { data: 123 });

      expect(mockSocket.emit).toHaveBeenCalledTimes(1);
      expect(mockSocket.emit).toHaveBeenCalledWith('pong', {
        event: 'pong',
        processed: true,
        params: { data: 123 },
      });

      expect(mockBroadcastOperator.emit).not.toHaveBeenCalled();
    });

    it('should broadcast a matching message when broadcast is true', () => {
      const onMessageEvent: EventDefinition = {
        trigger: 'onMessage',
        match: { event: 'update' },
        payload: { state: 'new' },
        broadcast: true,
      };

      registerEvents(mockIo, [onMessageEvent], mockLogger, false);
      connectionHandler(mockSocket);
      messageHandler('update', { from: 'client1' });

      expect(mockBroadcastOperator.emit).toHaveBeenCalledTimes(1);
      expect(mockBroadcastOperator.emit).toHaveBeenCalledWith('update', {
        state: 'new',
        processed: true,
        params: { from: 'client1' },
      });
      expect(mockSocket.emit).not.toHaveBeenCalled();
    });
    
    it('should not do anything for a non-matching message', () => {
        const onMessageEvent: EventDefinition = {
          trigger: 'onMessage',
          match: { event: 'specific-event', requiredKey: true },
          payload: { data: 'some-data' },
          reply: true,
        };
  
        registerEvents(mockIo, [onMessageEvent], mockLogger, false);
        connectionHandler(mockSocket);
        
        messageHandler('some-other-event', {});
        messageHandler('specific-event', { requiredKey: false });
  
        expect(mockSocket.emit).not.toHaveBeenCalled();
        expect(mockBroadcastOperator.emit).not.toHaveBeenCalled();
      });
  });

  describe('Interval Events', () => {
    it('should set up an interval that emits to all clients', () => {
      const intervalEvent: EventDefinition = {
        name: 'heartbeat',
        trigger: 'interval',
        intervalMs: 1000,
        payload: { type: 'ping' },
      };

      registerEvents(mockIo, [intervalEvent], mockLogger, false);
      
      // Now this works because `setIntervalSpy` is a mock
      expect(setIntervalSpy).toHaveBeenCalledTimes(1);
      expect(setIntervalSpy).toHaveBeenCalledWith(expect.any(Function), 1000);

      jest.advanceTimersByTime(1000);
      expect(mockIo.emit).toHaveBeenCalledTimes(1);
      expect(mockIo.emit).toHaveBeenCalledWith('heartbeat', {
        type: 'ping',
        processed: true,
        params: undefined,
      });

      jest.advanceTimersByTime(1000);
      expect(mockIo.emit).toHaveBeenCalledTimes(2);
    });

    it('should allow cleanup of intervals', () => {
      const intervalEvent: EventDefinition = {
        trigger: 'interval',
        intervalMs: 1000,
        payload: {},
      };
      
      registerEvents(mockIo, [intervalEvent], mockLogger, false);
      
      const timerId = setIntervalSpy.mock.results[0].value;
      
      (mockIo as any).cleanup();

      expect(clearIntervalSpy).toHaveBeenCalledWith(timerId);
    });
  });
});