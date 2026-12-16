import { buildApp } from "./app.js";

function parsePort(raw: string | undefined): number {
  if (raw === undefined) return 3333;
  const port = Number(raw);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`Invalid PORT "${raw}": expected an integer between 1 and 65535.`);
  }
  return port;
}

const port = parsePort(process.env.PORT);
// Bind to loopback by default; exposing the API on the network (HOST=0.0.0.0)
// must be an explicit decision, never the default.
const host = process.env.HOST?.trim() || "127.0.0.1";

const app = await buildApp({ logger: true });
await app.listen({ port, host });
