/** IPv4 / CIDR math (pure, unit-testable). */

export function parseIpv4(input: string): number | null {
  const parts = input.trim().split(".");
  if (parts.length !== 4) return null;
  let value = 0;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const octet = Number(part);
    if (octet > 255) return null;
    value = value * 256 + octet;
  }
  return value >>> 0;
}

export function formatIpv4(value: number): string {
  const n = value >>> 0;
  return [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join(".");
}

export interface CidrInfo {
  ip: string;
  prefix: number;
  network: string;
  broadcast: string;
  netmask: string;
  wildcard: string;
  firstHost: string;
  lastHost: string;
  /** Usable hosts: total minus network/broadcast (except /31 and /32). */
  hostCount: number;
  /** Every address in the block, usable or not. */
  totalAddresses: number;
}

export function cidrInfo(input: string): CidrInfo | null {
  const [ipPart, prefixPart] = input.trim().split("/");
  const ip = parseIpv4(ipPart ?? "");
  if (ip === null) return null;
  const prefix = prefixPart === undefined ? 32 : Number(prefixPart);
  if (!Number.isInteger(prefix) || prefix < 0 || prefix > 32) return null;

  const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
  const network = (ip & mask) >>> 0;
  const broadcast = (network | (~mask >>> 0)) >>> 0;
  const totalAddresses = 2 ** (32 - prefix);
  const hostCount = prefix >= 31 ? totalAddresses : Math.max(0, totalAddresses - 2);
  const firstHost = prefix >= 31 ? network : (network + 1) >>> 0;
  const lastHost = prefix >= 31 ? broadcast : (broadcast - 1) >>> 0;

  return {
    ip: formatIpv4(ip),
    prefix,
    network: formatIpv4(network),
    broadcast: formatIpv4(broadcast),
    netmask: formatIpv4(mask),
    wildcard: formatIpv4(~mask >>> 0),
    firstHost: formatIpv4(firstHost),
    lastHost: formatIpv4(lastHost),
    hostCount,
    totalAddresses,
  };
}

/** Splits a block into equally sized subnets of `newPrefix` length. */
export function splitCidr(input: string, newPrefix: number): string[] | null {
  const info = cidrInfo(input);
  if (!info || newPrefix < info.prefix || newPrefix > 32) return null;
  const count = 2 ** (newPrefix - info.prefix);
  if (count > 256) return null;
  const base = parseIpv4(info.network);
  if (base === null) return null;
  const step = 2 ** (32 - newPrefix);
  return Array.from({ length: count }, (_, index) => `${formatIpv4(base + index * step)}/${newPrefix}`);
}
