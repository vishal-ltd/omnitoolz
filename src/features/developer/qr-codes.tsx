"use client";

import { Download } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { OptionsPanel, ToolWidget } from "@/components/tools/job-ui";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, RangeInput, Select, TextArea, TextInput } from "@/components/ui/form";
import {
  emailPayload,
  geoPayload,
  smsPayload,
  telPayload,
  vcardPayload,
  wifiPayload,
  type WifiEncryption,
} from "@/lib/qr-payloads";
import { downloadBlob } from "@/lib/utils";

type PayloadType = "wifi" | "vcard" | "email" | "sms" | "phone" | "location" | "text";
type Ecc = "L" | "M" | "Q" | "H";

const payloadTypeOptions: Array<{ value: PayloadType; label: string }> = [
  { value: "wifi", label: "WiFi" },
  { value: "vcard", label: "vCard" },
  { value: "email", label: "Email" },
  { value: "sms", label: "SMS" },
  { value: "phone", label: "Phone" },
  { value: "location", label: "Location" },
  { value: "text", label: "Plain text" },
];

const colorInputClass = "h-11 w-full cursor-pointer border-[3px] border-edge bg-card p-1 shadow-pixel-sm";

export default function QrCodesTool() {
  const [type, setType] = useState<PayloadType>("wifi");

  const [wifi, setWifi] = useState({ ssid: "", password: "", encryption: "WPA" as WifiEncryption, hidden: false });
  const [card, setCard] = useState({
    firstName: "",
    lastName: "",
    org: "",
    title: "",
    phone: "",
    email: "",
    website: "",
    address: "",
  });
  const [email, setEmail] = useState({ to: "", subject: "", body: "" });
  const [sms, setSms] = useState({ number: "", message: "" });
  const [phone, setPhone] = useState("");
  const [location, setLocation] = useState({ latitude: "", longitude: "" });
  const [text, setText] = useState("");

  const [size, setSize] = useState(256);
  const [ecc, setEcc] = useState<Ecc>("M");
  const [foreground, setForeground] = useState("#111827");
  const [background, setBackground] = useState("#ffffff");
  const [error, setError] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const payload = useMemo(() => {
    switch (type) {
      case "wifi":
        return wifi.ssid.trim().length > 0 ? wifiPayload(wifi) : "";
      case "vcard":
        return card.firstName.trim().length > 0 || card.lastName.trim().length > 0 ? vcardPayload(card) : "";
      case "email":
        return email.to.trim().length > 0 ? emailPayload(email) : "";
      case "sms":
        return sms.number.trim().length > 0 ? smsPayload(sms) : "";
      case "phone":
        return phone.trim().length > 0 ? telPayload(phone) : "";
      case "location": {
        if (location.latitude.trim().length === 0 || location.longitude.trim().length === 0) return "";
        const latitude = Number(location.latitude);
        const longitude = Number(location.longitude);
        return Number.isFinite(latitude) && Number.isFinite(longitude) ? geoPayload(latitude, longitude) : "";
      }
      case "text":
        return text;
    }
  }, [type, wifi, card, email, sms, phone, location, text]);

  useEffect(() => {
    let cancelled = false;
    async function render() {
      setError(null);
      const canvas = canvasRef.current;
      if (!canvas) return;
      if (payload.trim().length === 0) {
        const context = canvas.getContext("2d");
        if (context) {
          canvas.width = size;
          canvas.height = size;
          context.fillStyle = background;
          context.fillRect(0, 0, size, size);
        }
        return;
      }
      try {
        const QRCode = await import("qrcode");
        // A newer render may have superseded this one while the module loaded.
        if (cancelled) return;
        await QRCode.toCanvas(canvas, payload, {
          width: size,
          margin: 2,
          errorCorrectionLevel: ecc,
          color: { dark: foreground, light: background },
        });
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error && /too long|big/i.test(err.message)
              ? "The payload is too long for a QR code — shorten it or lower the error-correction level."
              : "The QR code couldn't be generated. Check the payload and colors.",
          );
        }
      }
    }
    void render();
    return () => {
      cancelled = true;
    };
  }, [payload, size, ecc, foreground, background]);

  function download() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob((blob) => {
      if (blob) downloadBlob(blob, `qr-code-${type}.png`);
    }, "image/png");
  }

  return (
    <ToolWidget>
      <div className="grid gap-6 md:grid-cols-[1fr_auto]">
        <div className="space-y-4">
          <OptionsPanel title="Content">
            <Field label="Type" className="sm:col-span-2">
              <Select value={type} onChange={(event) => setType(event.target.value as PayloadType)} aria-label="Payload type">
                {payloadTypeOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>
            </Field>

            {type === "wifi" && (
              <>
                <Field label="Network (SSID)" className="sm:col-span-2">
                  <TextInput
                    value={wifi.ssid}
                    onChange={(event) => setWifi({ ...wifi, ssid: event.target.value })}
                    placeholder="My network"
                    aria-label="WiFi network name"
                  />
                </Field>
                <Field label="Encryption">
                  <Select
                    value={wifi.encryption}
                    onChange={(event) =>
                      setWifi({ ...wifi, encryption: event.target.value as WifiEncryption })
                    }
                    aria-label="WiFi encryption"
                  >
                    <option value="WPA">WPA / WPA2 / WPA3</option>
                    <option value="WEP">WEP</option>
                    <option value="nopass">None (open)</option>
                  </Select>
                </Field>
                {wifi.encryption !== "nopass" && (
                  <Field label="Password">
                    <TextInput
                      value={wifi.password}
                      onChange={(event) => setWifi({ ...wifi, password: event.target.value })}
                      placeholder="Network password"
                      autoComplete="off"
                      aria-label="WiFi password"
                    />
                  </Field>
                )}
                <Checkbox
                  label="Hidden network (SSID not broadcast)"
                  checked={wifi.hidden}
                  onChange={(hidden) => setWifi({ ...wifi, hidden })}
                />
              </>
            )}

            {type === "vcard" && (
              <>
                <Field label="First name">
                  <TextInput
                    value={card.firstName}
                    onChange={(event) => setCard({ ...card, firstName: event.target.value })}
                    placeholder="Ada"
                  />
                </Field>
                <Field label="Last name">
                  <TextInput
                    value={card.lastName}
                    onChange={(event) => setCard({ ...card, lastName: event.target.value })}
                    placeholder="Lovelace"
                  />
                </Field>
                <Field label="Organization">
                  <TextInput
                    value={card.org}
                    onChange={(event) => setCard({ ...card, org: event.target.value })}
                    placeholder="Company"
                  />
                </Field>
                <Field label="Job title">
                  <TextInput
                    value={card.title}
                    onChange={(event) => setCard({ ...card, title: event.target.value })}
                    placeholder="Engineer"
                  />
                </Field>
                <Field label="Phone">
                  <TextInput
                    value={card.phone}
                    onChange={(event) => setCard({ ...card, phone: event.target.value })}
                    placeholder="+1 555 010 9999"
                    inputMode="tel"
                  />
                </Field>
                <Field label="Email">
                  <TextInput
                    value={card.email}
                    onChange={(event) => setCard({ ...card, email: event.target.value })}
                    placeholder="ada@example.com"
                    inputMode="email"
                  />
                </Field>
                <Field label="Website" className="sm:col-span-2">
                  <TextInput
                    value={card.website}
                    onChange={(event) => setCard({ ...card, website: event.target.value })}
                    placeholder="https://example.com"
                    inputMode="url"
                  />
                </Field>
                <Field label="Address" className="sm:col-span-2">
                  <TextArea
                    value={card.address}
                    onChange={(event) => setCard({ ...card, address: event.target.value })}
                    placeholder="Street, city, country"
                    className="min-h-20"
                  />
                </Field>
              </>
            )}

            {type === "email" && (
              <>
                <Field label="To" className="sm:col-span-2">
                  <TextInput
                    value={email.to}
                    onChange={(event) => setEmail({ ...email, to: event.target.value })}
                    placeholder="hello@example.com"
                    inputMode="email"
                  />
                </Field>
                <Field label="Subject" className="sm:col-span-2">
                  <TextInput
                    value={email.subject}
                    onChange={(event) => setEmail({ ...email, subject: event.target.value })}
                    placeholder="Hello!"
                  />
                </Field>
                <Field label="Body" className="sm:col-span-2">
                  <TextArea
                    value={email.body}
                    onChange={(event) => setEmail({ ...email, body: event.target.value })}
                    placeholder="Message…"
                  />
                </Field>
              </>
            )}

            {type === "sms" && (
              <>
                <Field label="Number" className="sm:col-span-2">
                  <TextInput
                    value={sms.number}
                    onChange={(event) => setSms({ ...sms, number: event.target.value })}
                    placeholder="+1 555 010 9999"
                    inputMode="tel"
                  />
                </Field>
                <Field label="Message" className="sm:col-span-2">
                  <TextArea
                    value={sms.message}
                    onChange={(event) => setSms({ ...sms, message: event.target.value })}
                    placeholder="Hi there!"
                  />
                </Field>
              </>
            )}

            {type === "phone" && (
              <Field label="Phone number" className="sm:col-span-2">
                <TextInput
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  placeholder="+1 555 010 9999"
                  inputMode="tel"
                />
              </Field>
            )}

            {type === "location" && (
              <>
                <Field label="Latitude">
                  <TextInput
                    value={location.latitude}
                    onChange={(event) => setLocation({ ...location, latitude: event.target.value })}
                    placeholder="37.7749"
                    inputMode="decimal"
                  />
                </Field>
                <Field label="Longitude">
                  <TextInput
                    value={location.longitude}
                    onChange={(event) => setLocation({ ...location, longitude: event.target.value })}
                    placeholder="-122.4194"
                    inputMode="decimal"
                  />
                </Field>
              </>
            )}

            {type === "text" && (
              <Field label="Text" className="sm:col-span-2">
                <TextArea
                  value={text}
                  onChange={(event) => setText(event.target.value)}
                  placeholder="Anything you want to encode…"
                />
              </Field>
            )}
          </OptionsPanel>

          <Field label="Payload" hint="Exactly what gets encoded in the QR code.">
            <TextArea
              readOnly
              value={payload}
              placeholder="Fill in the fields to build a payload…"
              className="min-h-24 font-mono text-base"
              aria-label="QR payload"
            />
          </Field>

          <OptionsPanel title="Appearance">
            <Field label="Size">
              <RangeInput value={size} min={128} max={512} step={8} onChange={setSize} suffix="px" />
            </Field>
            <Field label="Error correction" hint="Higher survives more damage">
              <Select
                value={ecc}
                onChange={(event) => setEcc(event.target.value as Ecc)}
                aria-label="Error correction level"
              >
                <option value="L">L — 7%</option>
                <option value="M">M — 15% (default)</option>
                <option value="Q">Q — 25%</option>
                <option value="H">H — 30%</option>
              </Select>
            </Field>
            <Field label="Foreground">
              <input
                type="color"
                value={foreground}
                onChange={(event) => setForeground(event.target.value)}
                className={colorInputClass}
                aria-label="Foreground color"
              />
            </Field>
            <Field label="Background">
              <input
                type="color"
                value={background}
                onChange={(event) => setBackground(event.target.value)}
                className={colorInputClass}
                aria-label="Background color"
              />
            </Field>
          </OptionsPanel>
        </div>

        <div className="flex flex-col items-center gap-4">
          <canvas
            ref={canvasRef}
            className="w-full max-w-64 border-[3px] border-edge bg-white shadow-[5px_5px_0_0_var(--color-shadow)]"
            aria-label="QR code preview"
          />
          {error && (
            <p
              className="w-full max-w-64 border-[3px] border-err bg-err-soft px-4 py-2.5 font-body text-lg text-ink shadow-pixel-sm"
              role="alert"
            >
              {error}
            </p>
          )}
          <Button onClick={download} disabled={payload.trim().length === 0 || Boolean(error)} className="w-full max-w-64">
            <Download className="size-4" aria-hidden />
            Download PNG
          </Button>
        </div>
      </div>
    </ToolWidget>
  );
}
