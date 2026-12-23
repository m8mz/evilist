// Liveness probe for the container HEALTHCHECK and HAProxy. It is the first thing to reach a new
// server, so it also starts the hourly WoW refresh (in the background: the answer never waits).
import { wow } from "../lib/wow";

export const prerender = false;

export function GET() {
  wow.start();
  return new Response("ok", {
    headers: { "content-type": "text/plain", "cache-control": "no-store" },
  });
}
