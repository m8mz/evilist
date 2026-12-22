// What a client can hire Marcus for. Only work he already does or has done (career.ts).
export interface Service {
  name: string;
  does: string;
}

export const services: readonly Service[] = [
  {
    name: "Load balancing",
    does: "HAProxy set up or cleaned up: health checks, TLS, rate limiting, bot mitigation and a WAF.",
  },
  {
    name: "Failover planning",
    does: "Find what takes you offline today, add a second path, then test that it works.",
  },
  {
    name: "PCI-DSS cleanup",
    does: "Work through the scan findings, fix what's behind them, and keep the next scan quieter.",
  },
  {
    name: "Automation",
    does: "Turn the server setup you do by hand into Ansible, pipelines, or a small tool in Go or Python.",
  },
  {
    name: "Security hardening",
    does: "Patching, firewalls, access control and monitoring for the Linux servers you already have.",
  },
];
