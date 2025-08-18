#!/usr/bin/env node

import yargs from "yargs";
import { hideBin } from "yargs/helpers";

import { Logger } from "../utils";
import { loadConfig } from "../config/config";
import { createServer } from "../server";


yargs(hideBin(process.argv))
  .command(
    "start [config]",
    "Start the json-ws-server with given config",
    (yargs) => {
      yargs.positional("config", {
        describe: "Path to JSON config file",
        type: "string",
        default: "events.json",
      })
      .option("watch", {
        alias: "w",
        describe: "Watch config file for changes and restart server",
        type: "boolean",
        default: false,
      });
    },
    (argv) => {
      const logger = new Logger({ enabled: true, prefix: "[cli]" });

      try {
        const { config, events } = loadConfig(argv.config as string);
        createServer(config, events, argv.config as string, argv.watch as boolean);
      } catch (err) {
        logger.error("Error loading config:", err);
        process.exit(1);
      }
    }
  )
  .demandCommand(1)
  .help()
  .parse();
