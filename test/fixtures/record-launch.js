import childProcess from "node:child_process";
import { EventEmitter } from "node:events";
import { syncBuiltinESMExports } from "node:module";

// Let tiny-open choose the platform command without starting a real application.
childProcess.spawn = (command, args) => {
  console.log(JSON.stringify([command, ...args]));
  const child = new EventEmitter();
  process.nextTick(() => child.emit("close", Number(process.env.LAUNCH_EXIT_CODE ?? 0)));
  return child;
};
syncBuiltinESMExports();
