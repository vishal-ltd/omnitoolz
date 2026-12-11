import { describe, expect, it } from "vitest";
import { cidrInfo, formatIpv4, parseIpv4, splitCidr } from "./ip";

describe("parseIpv4 / formatIpv4", () => {
  it("round-trips addresses", () => {
    expect(parseIpv4("192.168.1.10")).toBe(3232235786);
    expect(formatIpv4(3232235786)).toBe("192.168.1.10");
    expect(formatIpv4(0)).toBe("0.0.0.0");
    expect(formatIpv4(4294967295)).toBe("255.255.255.255");
  });

  it("rejects malformed addresses", () => {
    expect(parseIpv4("192.168.1")).toBeNull();
    expect(parseIpv4("192.168.1.256")).toBeNull();
    expect(parseIpv4("192.168.1.x")).toBeNull();
    expect(parseIpv4("1.2.3.4.5")).toBeNull();
    expect(parseIpv4("")).toBeNull();
  });
});

describe("cidrInfo", () => {
  it("describes a /24", () => {
    expect(cidrInfo("192.168.1.10/24")).toEqual({
      ip: "192.168.1.10",
      prefix: 24,
      network: "192.168.1.0",
      broadcast: "192.168.1.255",
      netmask: "255.255.255.0",
      wildcard: "0.0.0.255",
      firstHost: "192.168.1.1",
      lastHost: "192.168.1.254",
      hostCount: 254,
      totalAddresses: 256,
    });
  });

  it("handles /31 point-to-point and /32 single hosts", () => {
    const pair = cidrInfo("10.0.0.4/31")!;
    expect(pair.hostCount).toBe(2);
    expect(pair.firstHost).toBe("10.0.0.4");
    expect(pair.lastHost).toBe("10.0.0.5");

    const single = cidrInfo("10.0.0.4/32")!;
    expect(single.hostCount).toBe(1);
    expect(single.network).toBe("10.0.0.4");
  });

  it("handles the whole IPv4 space", () => {
    const all = cidrInfo("0.0.0.0/0")!;
    expect(all.network).toBe("0.0.0.0");
    expect(all.broadcast).toBe("255.255.255.255");
    expect(all.hostCount).toBe(4294967294);
  });

  it("defaults to a single host without a prefix", () => {
    expect(cidrInfo("8.8.8.8")?.prefix).toBe(32);
  });

  it("rejects bad prefixes and addresses", () => {
    expect(cidrInfo("192.168.1.1/33")).toBeNull();
    expect(cidrInfo("192.168.1.1/-1")).toBeNull();
    expect(cidrInfo("nope/24")).toBeNull();
    expect(cidrInfo("192.168.1.1/abc")).toBeNull();
  });
});

describe("splitCidr", () => {
  it("splits a /24 into four /26s", () => {
    expect(splitCidr("192.168.1.0/24", 26)).toEqual([
      "192.168.1.0/26",
      "192.168.1.64/26",
      "192.168.1.128/26",
      "192.168.1.192/26",
    ]);
  });

  it("refuses to merge, over-split or parse garbage", () => {
    expect(splitCidr("192.168.1.0/24", 20)).toBeNull();
    expect(splitCidr("10.0.0.0/8", 24)).toBeNull();
    expect(splitCidr("nope", 24)).toBeNull();
  });
});
