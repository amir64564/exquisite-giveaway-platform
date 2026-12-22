"use client";

import React, { useState } from "react";
import { chipClass, inputClass, Field } from "./wizardUi";
import { toJpegDataUrl, type ImageSource } from "./wizardForm";

export function ImagePicker({
  label,
  hint,
  width,
  height,
  projectUrl,
  source,
  url,
  onChange,
}: {
  label: string;
  hint: string;
  width: number;
  height: number;
  projectUrl: string | null;
  source: ImageSource;
  url: string;
  onChange: (source: ImageSource, url: string) => void;
}) {
  const [error, setError] = useState("");

  const choose = async (next: ImageSource) => {
    setError("");
    if (next === "PROJECT") return onChange(next, projectUrl ?? "");
    if (next === "NONE" || next === "UPLOAD") return onChange(next, "");
    try {
      onChange(next, await toJpegDataUrl("/compas/compas-10000.svg", width, height, "contain"));
    } catch {
      setError("Could not load the Exquisite art.");
    }
  };

  const upload = async (file: File | undefined) => {
    if (!file) return;
    setError("");
    if (file.size > 5_000_000) return setError("Choose a file under 5 MB.");
    const objectUrl = URL.createObjectURL(file);
    try {
      onChange("UPLOAD", await toJpegDataUrl(objectUrl, width, height, "cover"));
    } catch {
      setError("That file is not a readable image.");
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  };

  const options: [ImageSource, string][] = [
    ["PROJECT", "Project"],
    ["EXQUISITE", "Exquisite"],
    ["NONE", "None"],
    ["UPLOAD", "+ Upload"],
  ];

  return (
    <Field label={label} hint={hint}>
      <div className="grid grid-cols-4 gap-2">
        {options.map(([value, text]) => (
          <button
            key={value}
            type="button"
            disabled={value === "PROJECT" && !projectUrl}
            onClick={() => choose(value)}
            className={`${chipClass(source === value)} !px-1 disabled:cursor-not-allowed disabled:opacity-40`}
          >
            {text}
          </button>
        ))}
      </div>
      {source === "UPLOAD" && (
        <div className="grid gap-2 sm:grid-cols-2">
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => upload(e.target.files?.[0])}
            className={inputClass}
          />
          <input
            placeholder="or paste an https:// image URL"
            value={url.startsWith("https://") ? url : ""}
            onChange={(e) => onChange("UPLOAD", e.target.value.trim())}
            className={inputClass}
          />
        </div>
      )}
      {error && <p className="text-[11px] text-alert">{error}</p>}
      {url && (
        <img
          src={url}
          alt={`${label} preview`}
          className={`rounded border border-border object-cover ${width > height ? "aspect-[3/1] w-full" : "h-20 w-20"}`}
        />
      )}
    </Field>
  );
}
