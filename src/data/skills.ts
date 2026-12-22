// Tools and practices, grouped by the job they do. Shown on the home page and resume.
export interface SkillDomain {
  name: string;
  items: string[];
}

/** The tools Marcus leads with on the home page, and what he uses each for. */
export const coreSkills: readonly { name: string; use: string }[] = [
  { name: "HAProxy", use: "Load balancing, WAF, rate limiting and bot mitigation" },
  { name: "BGP", use: "Failover between two datacenters" },
  { name: "Proxmox and Ceph", use: "Virtualization and the storage under it" },
  { name: "Ansible and Jenkins", use: "New servers from bare metal to serving traffic" },
  { name: "Go and Python", use: "The tools and APIs the team works with every day" },
  { name: "PCI-DSS", use: "Compliance scanning and remediation" },
];

export const skillDomains: readonly SkillDomain[] = [
  {
    name: "Load balancing and high availability",
    items: [
      "HAProxy Enterprise and OSS",
      "WAF",
      "Rate limiting and bot mitigation",
      "Keepalived (VRRP)",
      "BGP failover",
    ],
  },
  {
    name: "Virtualization and storage",
    items: [
      "Proxmox VE",
      "Proxmox Backup Server",
      "Ceph",
      "Synology",
      "HPE iLO",
      "VMware",
      "Nutanix",
      "Veeam",
    ],
  },
  {
    name: "Network and security",
    items: [
      "FortiGate",
      "pfSense",
      "Arista",
      "WireGuard",
      "Wazuh",
      "ModSecurity",
      "CSF and firewalld",
      "FreeIPA, LDAP and Active Directory",
    ],
  },
  {
    name: "Automation and code",
    items: ["Ansible", "Jenkins", "GitHub Actions", "Go", "Python", "Bash", "Perl", "Django"],
  },
  {
    name: "Containers and data",
    items: ["Docker", "Kubernetes", "MariaDB Galera", "PostgreSQL", "PgBouncer"],
  },
  {
    name: "Observability",
    items: ["Grafana", "Prometheus", "SensuGo", "ELK", "LibreNMS", "Nagios", "Zabbix"],
  },
  {
    name: "Linux and web",
    items: ["Rocky Linux", "Debian", "Apache", "Nginx", "PHP", "WordPress fleets"],
  },
  {
    name: "Compliance",
    items: ["PCI-DSS", "HIPAA"],
  },
];
