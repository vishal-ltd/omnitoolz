import { describe, expect, it } from "vitest";
import {
  emailPayload,
  geoPayload,
  smsPayload,
  telPayload,
  vcardPayload,
  wifiPayload,
} from "./qr-payloads";

describe("wifiPayload", () => {
  it("builds a WPA payload", () => {
    expect(wifiPayload({ ssid: "Home", password: "secret", encryption: "WPA" })).toBe(
      "WIFI:T:WPA;S:Home;P:secret;;",
    );
  });

  it("escapes special characters in the SSID and password", () => {
    expect(
      wifiPayload({ ssid: String.raw`My;Net, "5G":\x`, password: String.raw`pa;ss,word:\y`, encryption: "WPA" }),
    ).toBe(String.raw`WIFI:T:WPA;S:My\;Net\, \"5G\"\:\\x;P:pa\;ss\,word\:\\y;;`);
  });

  it("omits the P field for open networks", () => {
    const payload = wifiPayload({ ssid: "Open", password: "ignored", encryption: "nopass" });
    expect(payload).toBe("WIFI:T:nopass;S:Open;;");
    expect(payload).not.toContain("P:");
  });

  it("adds H:true only when the network is hidden", () => {
    expect(wifiPayload({ ssid: "Hidden", password: "pw", encryption: "WEP", hidden: true })).toBe(
      "WIFI:T:WEP;S:Hidden;P:pw;H:true;;",
    );
    expect(wifiPayload({ ssid: "Shown", password: "pw", encryption: "WPA", hidden: false })).not.toContain("H:");
  });
});

describe("vcardPayload", () => {
  it("builds a full vCard with CRLF line endings", () => {
    const card = vcardPayload({
      firstName: "Ada",
      lastName: "Lovelace",
      org: "Analytical, Engines",
      title: "Countess; Programmer",
      phone: "+44 20 7946 0958",
      email: "ada@example.com",
      website: "https://example.com/ada",
      address: "12 St. James's Square\nLondon",
    });
    expect(card.startsWith("BEGIN:VCARD\r\nVERSION:3.0\r\n")).toBe(true);
    expect(card.endsWith("\r\nEND:VCARD")).toBe(true);
    expect(card).toContain("\r\nN:Lovelace;Ada;;;\r\n");
    expect(card).toContain("\r\nFN:Ada Lovelace\r\n");
    expect(card).toContain("\r\nORG:Analytical\\, Engines\r\n");
    expect(card).toContain("\r\nTITLE:Countess\\; Programmer\r\n");
    expect(card).toContain("\r\nTEL:+44 20 7946 0958\r\n");
    expect(card).toContain("\r\nEMAIL:ada@example.com\r\n");
    expect(card).toContain("\r\nURL:https://example.com/ada\r\n");
    expect(card).toContain(String.raw`ADR:;;12 St. James's Square\nLondon;;;;`);
    // Every real newline is half of a CRLF pair (escaped newlines are literal \n).
    expect(card).not.toMatch(/[^\r]\n/);
  });

  it("escapes backslashes and commas", () => {
    expect(vcardPayload({ firstName: "A\\B", org: "X, Y" })).toContain(String.raw`ORG:X\, Y`);
    expect(vcardPayload({ firstName: "A\\B" })).toContain(String.raw`FN:A\\B`);
  });

  it("omits empty optional fields", () => {
    const card = vcardPayload({ firstName: "Ada" });
    expect(card).toContain("N:;Ada;;;");
    expect(card).toContain("FN:Ada");
    for (const field of ["ORG:", "TITLE:", "TEL:", "EMAIL:", "URL:", "ADR:"]) {
      expect(card).not.toContain(`\r\n${field}`);
    }
  });
});

describe("emailPayload", () => {
  it("URL-encodes subject and body", () => {
    expect(emailPayload({ to: "hi@example.com", subject: "Hello world & more", body: "Line 1\nLine 2" })).toBe(
      "mailto:hi@example.com?subject=Hello%20world%20%26%20more&body=Line%201%0ALine%202",
    );
  });

  it("omits empty optional fields", () => {
    expect(emailPayload({ to: "hi@example.com", subject: "", body: "" })).toBe("mailto:hi@example.com");
    expect(emailPayload({ to: "hi@example.com", subject: "Only subject" })).toBe(
      "mailto:hi@example.com?subject=Only%20subject",
    );
  });
});

describe("smsPayload", () => {
  it("URL-encodes the message", () => {
    expect(smsPayload({ number: "+15551234567", message: "Hi there & bye" })).toBe(
      "sms:+15551234567?body=Hi%20there%20%26%20bye",
    );
  });

  it("omits the body when there is no message", () => {
    expect(smsPayload({ number: "+15551234567" })).toBe("sms:+15551234567");
    expect(smsPayload({ number: "+15551234567", message: "" })).toBe("sms:+15551234567");
  });
});

describe("telPayload", () => {
  it("formats a tel link and trims surrounding whitespace", () => {
    expect(telPayload("+1 (555) 010-9999")).toBe("tel:+1 (555) 010-9999");
    expect(telPayload("  +15550109999 ")).toBe("tel:+15550109999");
  });
});

describe("geoPayload", () => {
  it("formats decimal degrees", () => {
    expect(geoPayload(37.7749, -122.4194)).toBe("geo:37.7749,-122.4194");
    expect(geoPayload(0, 0)).toBe("geo:0,0");
  });
});
