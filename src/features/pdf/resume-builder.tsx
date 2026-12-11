"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { JobError, JobProgress, OptionsPanel, ToolWidget } from "@/components/tools/job-ui";
import { Results } from "@/components/tools/results";
import { useJob } from "@/components/tools/use-job";
import { Button } from "@/components/ui/button";
import { Field, TextArea, TextInput } from "@/components/ui/form";
import { bytesToBlob, type ResultFile } from "@/lib/utils";
import { toWinAnsi } from "./invoice-math";

interface ExperienceRow {
  id: number;
  role: string;
  company: string;
  period: string;
  details: string;
}

interface EducationRow {
  id: number;
  degree: string;
  school: string;
  period: string;
}

let nextRowId = 1;

function makeExperience(): ExperienceRow {
  return { id: nextRowId++, role: "", company: "", period: "", details: "" };
}

function makeEducation(): EducationRow {
  return { id: nextRowId++, degree: "", school: "", period: "" };
}

function slugify(value: string): string {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "resume"
  );
}

export default function ResumeBuilderTool() {
  const { state, start, reset, retry } = useJob();
  const [name, setName] = useState("");
  const [headline, setHeadline] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [location, setLocation] = useState("");
  const [website, setWebsite] = useState("");
  const [summary, setSummary] = useState("");
  const [skills, setSkills] = useState("");
  const [experience, setExperience] = useState<ExperienceRow[]>([makeExperience()]);
  const [education, setEducation] = useState<EducationRow[]>([makeEducation()]);

  function updateExperience(id: number, patch: Partial<ExperienceRow>) {
    setExperience((current) => current.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  }

  function updateEducation(id: number, patch: Partial<EducationRow>) {
    setEducation((current) => current.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  }

  async function generate() {
    await start(async ({ report }) => {
      report("Laying out your resume…", 0.6);
      const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
      const doc = await PDFDocument.create();
      const pageSize: [number, number] = [595.28, 841.89];
      let page = doc.addPage(pageSize);
      const regular = await doc.embedFont(StandardFonts.Helvetica);
      const bold = await doc.embedFont(StandardFonts.HelveticaBold);
      const ink = rgb(0.1, 0.11, 0.15);
      const soft = rgb(0.38, 0.4, 0.46);
      const accent = rgb(0.36, 0.33, 0.91);
      const rule = rgb(0.82, 0.82, 0.86);

      const left = 54;
      const right = pageSize[0] - 54;
      const width = right - left;
      const bottom = 60;
      let y = pageSize[1] - 56;

      const t = (value: string) => toWinAnsi(value);

      function newPage() {
        page = doc.addPage(pageSize);
        y = pageSize[1] - 56;
      }

      function ensure(space: number) {
        if (y - space < bottom) newPage();
      }

      function wrap(text: string, font: typeof regular, size: number, maxWidth: number): string[] {
        const words = t(text).split(/\s+/).filter(Boolean);
        const lines: string[] = [];
        let line = "";
        for (const word of words) {
          const candidate = line ? `${line} ${word}` : word;
          if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
            line = candidate;
            continue;
          }
          if (line) {
            lines.push(line);
            line = "";
          }
          if (font.widthOfTextAtSize(word, size) <= maxWidth) {
            line = word;
            continue;
          }
          let chunk = "";
          for (const char of word) {
            if (chunk && font.widthOfTextAtSize(chunk + char, size) > maxWidth) {
              lines.push(chunk);
              chunk = char;
            } else {
              chunk += char;
            }
          }
          line = chunk;
        }
        if (line) lines.push(line);
        return lines;
      }

      function paragraph(
        text: string,
        font: typeof regular,
        size: number,
        color = ink,
        lineHeight = size * 1.35,
        indent = 0,
        bullet = false,
      ) {
        const lines = wrap(text, font, size, width - indent);
        lines.forEach((line, index) => {
          ensure(lineHeight);
          if (index === 0 && bullet) page.drawText("•", { x: left, y, size, font, color });
          page.drawText(line, { x: left + indent, y, size, font, color });
          y -= lineHeight;
        });
      }

      function section(title: string) {
        ensure(36);
        y -= 10;
        page.drawText(title, { x: left, y, size: 10, font: bold, color: accent });
        y -= 7;
        page.drawLine({ start: { x: left, y }, end: { x: right, y }, thickness: 1, color: rule });
        y -= 15;
      }

      function rightText(text: string, size: number, font: typeof regular, color = soft) {
        const clean = t(text.trim());
        if (!clean) return;
        page.drawText(clean, {
          x: right - font.widthOfTextAtSize(clean, size),
          y: y + 1,
          size,
          font,
          color,
        });
      }

      // ------------------------------------------------------------ header
      page.drawText(t(name.trim() || "Your Name"), { x: left, y: y - 22, size: 26, font: bold, color: ink });
      y -= 32;
      if (headline.trim()) {
        page.drawText(t(headline.trim()), { x: left, y, size: 12, font: regular, color: accent });
        y -= 16;
      }
      const contact = [email, phone, location, website].map((value) => value.trim()).filter(Boolean).join("  ·  ");
      for (const line of wrap(contact, regular, 9, width)) {
        page.drawText(line, { x: left, y, size: 9, font: regular, color: soft });
        y -= 12;
      }

      // ----------------------------------------------------------- summary
      if (summary.trim()) {
        section("SUMMARY");
        paragraph(summary, regular, 9.5, ink, 12.5);
      }

      // -------------------------------------------------------- experience
      const filledExperience = experience.filter(
        (item) => item.role.trim() || item.company.trim() || item.period.trim() || item.details.trim(),
      );
      if (filledExperience.length > 0) {
        section("EXPERIENCE");
        for (const item of filledExperience) {
          ensure(40);
          page.drawText(t(item.role.trim() || "Role"), { x: left, y, size: 11, font: bold, color: ink });
          rightText(item.period, 9, regular);
          y -= 13;
          if (item.company.trim()) {
            page.drawText(t(item.company.trim()), { x: left, y, size: 9.5, font: regular, color: accent });
            y -= 12;
          }
          const bullets = item.details.split("\n").map((line) => line.trim()).filter(Boolean);
          for (const bullet of bullets) paragraph(bullet, regular, 9.5, ink, 12.5, 10, true);
          y -= 8;
        }
      }

      // --------------------------------------------------------- education
      const filledEducation = education.filter(
        (item) => item.degree.trim() || item.school.trim() || item.period.trim(),
      );
      if (filledEducation.length > 0) {
        section("EDUCATION");
        for (const item of filledEducation) {
          ensure(32);
          page.drawText(t(item.degree.trim() || "Degree"), { x: left, y, size: 10.5, font: bold, color: ink });
          rightText(item.period, 9, regular);
          y -= 12;
          if (item.school.trim()) {
            page.drawText(t(item.school.trim()), { x: left, y, size: 9.5, font: regular, color: soft });
            y -= 12;
          }
          y -= 4;
        }
      }

      // ------------------------------------------------------------ skills
      if (skills.trim()) {
        section("SKILLS");
        paragraph(skills, regular, 9.5, ink, 12.5);
      }

      // ------------------------------------------------------ page numbers
      const pages = doc.getPages();
      pages.forEach((current, index) => {
        const label = `${index + 1} / ${pages.length}`;
        const labelWidth = regular.widthOfTextAtSize(label, 8);
        current.drawText(label, { x: right - labelWidth, y: 30, size: 8, font: regular, color: soft });
      });

      const bytes = await doc.save();
      const result: ResultFile = {
        name: `${slugify(name)}-resume.pdf`,
        blob: bytesToBlob(bytes, "application/pdf"),
      };
      return [result];
    }, "Building your resume…");
  }

  const canGenerate = name.trim().length > 0 && state.phase !== "running";

  return (
    <ToolWidget>
      {state.phase === "done" ? (
        <Results
          results={state.results}
          elapsedMs={state.elapsedMs}
          note="A4 PDF · built locally from your details"
          onReset={reset}
          resetLabel="Edit & regenerate"
        />
      ) : state.phase === "running" ? (
        <JobProgress state={state} />
      ) : (
        <div className="space-y-4">
          <OptionsPanel title="Header">
            <Field label="Full name">
              <TextInput value={name} onChange={(event) => setName(event.target.value)} placeholder="Ada Lovelace" aria-label="Full name" />
            </Field>
            <Field label="Headline (optional)">
              <TextInput value={headline} onChange={(event) => setHeadline(event.target.value)} placeholder="Software Engineer" aria-label="Headline" />
            </Field>
            <Field label="Email">
              <TextInput type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="ada@example.com" aria-label="Email" />
            </Field>
            <Field label="Phone">
              <TextInput value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="+1 555 010 2030" aria-label="Phone" />
            </Field>
            <Field label="Location">
              <TextInput value={location} onChange={(event) => setLocation(event.target.value)} placeholder="London, UK" aria-label="Location" />
            </Field>
            <Field label="Website / LinkedIn">
              <TextInput value={website} onChange={(event) => setWebsite(event.target.value)} placeholder="ada.dev" aria-label="Website" />
            </Field>
          </OptionsPanel>

          <OptionsPanel title="Summary & skills" columns={1}>
            <Field label="Professional summary">
              <TextArea value={summary} onChange={(event) => setSummary(event.target.value)} placeholder="Two or three lines about who you are and what you do best." rows={3} aria-label="Professional summary" />
            </Field>
            <Field label="Skills" hint="Comma or line separated">
              <TextInput value={skills} onChange={(event) => setSkills(event.target.value)} placeholder="TypeScript, React, Node.js, SQL" aria-label="Skills" />
            </Field>
          </OptionsPanel>

          <OptionsPanel title="Experience">
            <div className="space-y-3 sm:col-span-2">
              {experience.map((item, index) => (
                <div key={item.id} className="space-y-2 border-[3px] border-edge bg-canvas p-3">
                  <div className="grid gap-2 sm:grid-cols-3">
                    <Field label={`Role ${index + 1}`}>
                      <TextInput value={item.role} onChange={(event) => updateExperience(item.id, { role: event.target.value })} placeholder="Senior Engineer" aria-label={`Role ${index + 1}`} />
                    </Field>
                    <Field label="Company">
                      <TextInput value={item.company} onChange={(event) => updateExperience(item.id, { company: event.target.value })} placeholder="Acme Inc." aria-label={`Company ${index + 1}`} />
                    </Field>
                    <Field label="Period">
                      <TextInput value={item.period} onChange={(event) => updateExperience(item.id, { period: event.target.value })} placeholder="2022 – Present" aria-label={`Period ${index + 1}`} />
                    </Field>
                  </div>
                  <Field label="Achievements" hint="One per line — each becomes a bullet">
                    <TextArea value={item.details} onChange={(event) => updateExperience(item.id, { details: event.target.value })} placeholder={"Led the migration to a new billing system\nCut page load time by 40%"} rows={3} aria-label={`Achievements ${index + 1}`} />
                  </Field>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => setExperience((current) => current.filter((row) => row.id !== item.id))}
                      disabled={experience.length === 1}
                      className="border-[3px] border-edge bg-card p-1.5 text-err shadow-[2px_2px_0_0_var(--color-shadow)] disabled:opacity-40"
                      aria-label={`Remove experience ${index + 1}`}
                    >
                      <Trash2 className="size-4" aria-hidden />
                    </button>
                  </div>
                </div>
              ))}
              <Button variant="secondary" size="sm" onClick={() => setExperience((current) => [...current, makeExperience()])}>
                <Plus className="size-4" aria-hidden />
                Add experience
              </Button>
            </div>
          </OptionsPanel>

          <OptionsPanel title="Education">
            <div className="space-y-3 sm:col-span-2">
              {education.map((item, index) => (
                <div key={item.id} className="grid grid-cols-2 items-end gap-2 border-[3px] border-edge bg-canvas p-2 sm:grid-cols-[1fr_1fr_130px_auto]">
                  <Field label={`Degree ${index + 1}`} className="col-span-2 sm:col-span-1">
                    <TextInput value={item.degree} onChange={(event) => updateEducation(item.id, { degree: event.target.value })} placeholder="BSc Computer Science" aria-label={`Degree ${index + 1}`} />
                  </Field>
                  <Field label="School">
                    <TextInput value={item.school} onChange={(event) => updateEducation(item.id, { school: event.target.value })} placeholder="University of London" aria-label={`School ${index + 1}`} />
                  </Field>
                  <Field label="Period">
                    <TextInput value={item.period} onChange={(event) => updateEducation(item.id, { period: event.target.value })} placeholder="2018 – 2021" aria-label={`Education period ${index + 1}`} />
                  </Field>
                  <div className="col-span-2 flex justify-end pb-1 sm:col-span-1">
                    <button
                      type="button"
                      onClick={() => setEducation((current) => current.filter((row) => row.id !== item.id))}
                      disabled={education.length === 1}
                      className="border-[3px] border-edge bg-card p-1.5 text-err shadow-[2px_2px_0_0_var(--color-shadow)] disabled:opacity-40"
                      aria-label={`Remove education ${index + 1}`}
                    >
                      <Trash2 className="size-4" aria-hidden />
                    </button>
                  </div>
                </div>
              ))}
              <Button variant="secondary" size="sm" onClick={() => setEducation((current) => [...current, makeEducation()])}>
                <Plus className="size-4" aria-hidden />
                Add education
              </Button>
            </div>
          </OptionsPanel>

          {state.phase === "error" && (
            <JobError error={state.error} detail={state.errorDetail} kind={state.errorKind} onRetry={retry} onDismiss={reset} />
          )}

          <div className="flex items-center justify-between gap-4">
            <p className="text-sm text-ink-soft">Rendered as an A4 PDF in this tab — your details never leave it.</p>
            <Button size="lg" disabled={!canGenerate} onClick={generate}>
              Generate PDF
            </Button>
          </div>
        </div>
      )}
    </ToolWidget>
  );
}
