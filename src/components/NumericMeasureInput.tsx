"use client";

import { useEffect, useState, type KeyboardEvent } from "react";

export interface NumericMeasureInputProps {
  id?: string;
  value: number;
  onChange: (validValue: number) => void;
  min?: number;
  max?: number;
  step?: number;
  unitLabel?: string;
  disabled?: boolean;
  className?: string;
  ariaLabel?: string;
}

export default function NumericMeasureInput({
  id,
  value,
  onChange,
  min,
  max,
  step,
  unitLabel,
  disabled = false,
  className = "",
  ariaLabel,
}: NumericMeasureInputProps) {
  const [draft, setDraft] = useState<string>(() => String(value));
  const [error, setError] = useState<string | null>(null);
  const [isFocused, setIsFocused] = useState(false);

  useEffect(() => {
    if (!isFocused) {
      setDraft(String(value));
      setError(null);
    }
  }, [value, isFocused]);

  function handleChange(raw: string) {
    setDraft(raw);

    if (raw.trim() === "") {
      setError("Ingresa una medida");
      return;
    }

    const parsed = Number(raw.replace(",", "."));
    if (Number.isNaN(parsed) || !Number.isFinite(parsed)) {
      setError("Valor inválido");
      return;
    }

    if (min !== undefined && parsed < min) {
      setError(`Mín. ${min}${unitLabel ? " " + unitLabel : ""}`);
      return;
    }

    if (max !== undefined && parsed > max) {
      setError(`Máx. ${max}${unitLabel ? " " + unitLabel : ""}`);
      return;
    }

    setError(null);
    onChange(parsed);
  }

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      setDraft(String(value));
      setError(null);
    }
  }

  const sanitizedBaseClasses = error
    ? className
        .split(/\s+/)
        .filter(
          (cls) =>
            cls &&
            !/^focus:border-/.test(cls) &&
            !/^border-(?!0$|2$|4$|8$|t$|r$|b$|l$|x$|y$)/.test(cls)
        )
        .join(" ")
    : className;

  const inputClassName = error
    ? `${sanitizedBaseClasses} border-red-500 focus:border-red-400`.trim()
    : className;

  return (
    <div className="flex flex-col">
      <input
        id={id}
        type="text"
        inputMode="decimal"
        data-step={step}
        value={draft}
        disabled={disabled}
        aria-label={ariaLabel}
        aria-invalid={Boolean(error)}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        onChange={(e) => handleChange(e.target.value)}
        onKeyDown={handleKeyDown}
        className={inputClassName}
      />
      {error && (
        <span className="mt-0.5 text-[10px] leading-tight text-red-400">
          {error}
        </span>
      )}
    </div>
  );
}
