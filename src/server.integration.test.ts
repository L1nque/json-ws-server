
import http from "http";
import io, { type Socket } from "socket.io-client";
import { Server as SocketIOServer } from "socket.io";

import { createServer } from "../src/server";
import { ServerConfig, EventDefinition } from "../src/config";

jest.spyOn(process, "exit").mockImplementation(() => undefined as never);
jest.mock("fs", () => ({
  ...jest.requireActual("fs"),
  watch: jest.fn(),
}));

describe("Integration Test: createServer", () => {
  let server: http.Server;
  let ioServer: SocketIOServer;
  let clientSocket: typeof Socket;

  const PORT = 3001;
  const serverUrl = `http://localhost:${PORT}`;
  const socketOptions = {
    path: "/ws",
    transports: ["websocket"],
    forceNew: true,
  };

  /**
   * Helper function to tear down server and client resources after each test.
   */
  const cleanup = (done: jest.DoneCallback) => {
    if (clientSocket && clientSocket.connected) {
      clientSocket.disconnect();
    }

    if ((ioServer as any)?.cleanup) {
      (ioServer as any).cleanup();
    }

    ioServer?.close(() => {
      server?.close(() => {
        done();
      });
    });
  };

  afterEach((done) => {
    cleanup(done);
  });

  test("should start the server and allow a client to connect", (done) => {
    const config: ServerConfig = { port: PORT, path: "/ws" };
    const events: EventDefinition[] = [];

    // Rename `io` to `ioServer` to avoid confusion with the client-side io
    ({ server, io: ioServer } = createServer(config, events, "", false));

    clientSocket = io(serverUrl, socketOptions);
    clientSocket.on("connect", () => {
      expect(clientSocket.connected).toBe(true);
      done();
    });
  });

  test("should send 'onConnect' event payload when a client connects", (done) => {
    const config: ServerConfig = { port: PORT, path: "/ws" };
    const events: EventDefinition[] = [
      {
        name: "welcome",
        trigger: "onConnect",
        payload: { message: "Welcome to the mock server!" },
      },
    ];

    ({ server, io: ioServer } = createServer(config, events, "", false));

    clientSocket = io(serverUrl, socketOptions);
    clientSocket.on("welcome", (data: any) => {
      expect(data).toEqual({ message: "Welcome to the mock server!" });
      done();
    });
  });

  test("should handle 'onMessage' event and reply to the sender", (done) => {
    const config: ServerConfig = { port: PORT, path: "/ws" };
    const events: EventDefinition[] = [
      {
        trigger: "onMessage",
        match: { event: "ping" },
        payload: { event: "pong", data: "I received your ping" },
        reply: true,
      },
    ];

    ({ server, io: ioServer } = createServer(config, events, "", false));

    clientSocket = io(serverUrl, socketOptions);
    clientSocket.on("connect", () => {
      clientSocket.emit("ping", { some: "data" });
    });

    clientSocket.on("pong", (data: any) => {
      expect(data).toEqual({ event: "pong", data: "I received your ping" });
      done();
    });
  });

  test("should correctly parse placeholders in the reply payload", (done) => {
    const config: ServerConfig = { port: PORT, path: "/ws" };
    const events: EventDefinition[] = [
      {
        trigger: "onMessage",
        match: { event: "echo" },
        payload: {
          event: "echo-reply",
          originalMessage: "{{params.message}}",
          senderId: "{{params.id}}",
        },
      },
    ];

    ({ server, io: ioServer } = createServer(config, events, "", false));

    clientSocket = io(serverUrl, socketOptions);
    clientSocket.on("connect", () => {
      clientSocket.emit("echo", { message: "hello", id: 123 });
    });

    clientSocket.on("echo-reply", (data: any) => {
      expect(data).toEqual({
        event: "echo-reply",
        originalMessage: "hello",
        senderId: "123",
      });

      done();
    });
  });

  test("should broadcast 'onMessage' event to other clients", (done) => {
    const config: ServerConfig = { port: PORT, path: "/ws" };
    const events: EventDefinition[] = [
      {
        name: "shout",
        trigger: "onMessage",
        match: { event: "shout-event" },
        payload: { message: "Important Announcement!" },
        broadcast: true,
      },
    ];

    ({ server, io: ioServer } = createServer(config, events, "", false));

    const client1 = io(serverUrl, socketOptions);
    let client2: typeof Socket;

    client1.on("connect", () => {
      client2 = io(serverUrl, socketOptions);

      client2.on("shout", (data: any) => {
        expect(data).toEqual({ message: "Important Announcement!" });
        client1.disconnect();
        client2.disconnect();
        done();
      });

      client2.on("connect", () => {
        client1.emit("shout-event");
      });
    });

    clientSocket = client1;
  });

  describe("with fake timers", () => {
    jest.useFakeTimers({
    doNotFake: [
      "nextTick",
      "setTimeout",
      "clearTimeout",
      "setImmediate",
      "clearImmediate",
    ],
  });

    afterEach(() => {
      jest.useRealTimers();
    });

    test("should emit 'interval' events to all clients", (done) => {
      const config: ServerConfig = { port: PORT, path: "/ws" };
      const events: EventDefinition[] = [
        {
          name: "tick",
          trigger: "interval",
          intervalMs: 2000,
          payload: { type: "heartbeat" },
        },
      ];

      ({ server, io: ioServer } = createServer(config, events, "", false));

      clientSocket = io(serverUrl, socketOptions);

      let eventCount = 0;
      clientSocket.on("tick", (data: any) => {
        eventCount++;
        expect(data).toEqual({ type: "heartbeat" });
        
        if (eventCount === 2) {
          done();
        }
      });

      clientSocket.on("connect", () => {
        jest.advanceTimersByTime(2000);
        jest.advanceTimersByTime(2000);
      });
    });
  });
});