import fs from "fs";
import http from "http";
import { Server as SocketIOServer } from "socket.io";

import { Logger } from "../src/utils";
import { createServer } from "../src/server";
import { registerEvents } from "../src/events";
import { ServerConfig, EventDefinition } from "../src/config";


jest.mock("../src/utils/logger");
jest.mock("../src/events/handler");
jest.mock("http");
jest.mock("fs");
jest.mock("socket.io");

const mockProcessOn = jest.spyOn(process, "on").mockImplementation(() => process);
const mockProcessExit = jest
  .spyOn(process, "exit")
  .mockImplementation(() => undefined as never);

describe("Unit Test: server.ts", () => {
  const MockHttpCreateServer = http.createServer as unknown as jest.Mock;
  const MockSocketIO = SocketIOServer as unknown as jest.Mock;
  const MockFsWatch = fs.watch as jest.Mock;
  const MockRegisterEvents = registerEvents as jest.Mock;
  const MockLogger = Logger as jest.Mock;

  const mockHttpServer = {
    listen: jest.fn((port, cb) => cb && cb()),
    close: jest.fn((cb) => cb && cb()),
    listening: true,
  };

  const mockIoServer = {
    on: jest.fn(),
    close: jest.fn((cb) => cb && cb()),
    engine: { clientsCount: 1 },
    cleanup: jest.fn(),
  };

  const baseConfig: ServerConfig = { port: 3000, path: "/ws", log: true };
  const baseEvents: EventDefinition[] = [];

  beforeEach(() => {
    jest.clearAllMocks();
    MockHttpCreateServer.mockReturnValue(mockHttpServer);
    MockSocketIO.mockReturnValue(mockIoServer);
  });

  it("should create and start all services on the happy path", () => {
    createServer(baseConfig, baseEvents, "config.json", false);

    expect(MockLogger).toHaveBeenCalledWith({ enabled: true, prefix: "[json-ws-server]" });
    expect(MockHttpCreateServer).toHaveBeenCalled();
    expect(MockSocketIO).toHaveBeenCalledWith(mockHttpServer, {
      path: "/ws",
      cors: { origin: "*" },
    });
    expect(mockHttpServer.listen).toHaveBeenCalledWith(3000, expect.any(Function));

    expect(MockRegisterEvents).toHaveBeenCalledWith(
      mockIoServer,
      baseEvents,
      expect.any(Logger),
      false
    );

    expect(mockProcessOn).toHaveBeenCalledWith("SIGINT", expect.any(Function));
    expect(fs.watch).not.toHaveBeenCalled();
  });

  it("should enable file watching when watch is true", () => {
    createServer(baseConfig, baseEvents, "config.json", true);
    expect(MockFsWatch).toHaveBeenCalledWith("config.json", expect.any(Function));
  });

  it("should trigger process.exit when the watched file changes", () => {
    createServer(baseConfig, baseEvents, "config.json", true);

    const watchCallback = MockFsWatch.mock.calls[0][1];
    watchCallback("change", "config.json");

    expect(mockProcessExit).toHaveBeenCalledWith(0);
  });

  it("should set up graceful shutdown handlers", () => {
    createServer(baseConfig, baseEvents, "config.json", false);

    expect(mockProcessOn).toHaveBeenCalledWith("SIGINT", expect.any(Function));
    expect(mockProcessOn).toHaveBeenCalledWith("SIGTERM", expect.any(Function));
  });

  it("should correctly execute the shutdown sequence on SIGINT", async () => {
    createServer(baseConfig, baseEvents, "config.json", false);

    const sigintCall = mockProcessOn.mock.calls.find((call) => call[0] === "SIGINT");
    expect(sigintCall).toBeDefined();

    const shutdownCallback = sigintCall![1];
    await shutdownCallback();

    expect(mockIoServer.close).toHaveBeenCalled();
    expect(mockHttpServer.close).toHaveBeenCalled();
    expect(mockIoServer.cleanup).toHaveBeenCalled();
    expect(mockProcessExit).toHaveBeenCalledWith(0);
  });

  it("should NOT close http server if it is not listening", async () => {
    mockHttpServer.listening = false;
    createServer(baseConfig, baseEvents, "config.json", false);

    const shutdownCallback = mockProcessOn.mock.calls.find(call => call[0] === "SIGINT")![1];
    await shutdownCallback();

    expect(mockHttpServer.close).not.toHaveBeenCalled();
  });

  it("should NOT close socket.io server if there are no clients", async () => {
    mockIoServer.engine.clientsCount = 0;
    createServer(baseConfig, baseEvents, "config.json", false);
    
    const shutdownCallback = mockProcessOn.mock.calls.find(call => call[0] === "SIGINT")![1];
    await shutdownCallback();

    expect(mockIoServer.close).not.toHaveBeenCalled();
  });
});