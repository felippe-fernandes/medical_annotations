"use client";

import { formatDateText, maskDate, maskTime, parseDateText, parseTimeText } from "@/lib/inputMask";
import { Calendar } from "lucide-react";
import { InputHTMLAttributes, useCallback, useState } from "react";

type FieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "type"> & {
  value: string;
  onChange: (value: string) => void;
  /** Avisa quem não está em um <form> de que o texto digitado não é válido. */
  onInvalidChange?: (invalid: boolean) => void;
};

function useMaskedValue(
  { value, onChange, onInvalidChange }: FieldProps,
  format: (value: string) => string,
  applyMask: (raw: string) => string,
  parse: (text: string) => string,
  message: string
) {
  const [draft, setDraft] = useState({ value, text: format(value) });
  // O valor mudou por fora (registro adicionado, "Limpar período"): refaz o texto.
  if (draft.value !== value) setDraft({ value, text: format(value) });

  const invalid = draft.text !== "" && parse(draft.text) === "" && draft.value === "";
  // Impede o envio do formulário, para o que foi digitado não sumir calado.
  const ref = useCallback(
    (input: HTMLInputElement | null) => input?.setCustomValidity(invalid ? message : ""),
    [invalid, message]
  );

  const update = (text: string, next: string) => {
    setDraft({ value: next, text });
    onChange(next);
    onInvalidChange?.(text !== "" && next === "");
  };

  return {
    ref,
    invalid,
    text: draft.text,
    type: (raw: string) => {
      const text = applyMask(raw);
      update(text, parse(text));
    },
    pick: (next: string) => update(format(next), next),
  };
}

export function DateField(props: FieldProps) {
  const { value, onChange, onInvalidChange, className, ...input } = props;
  const field = useMaskedValue(props, formatDateText, maskDate, parseDateText, "Use uma data válida no formato dd/mm/aaaa.");

  return (
    <div>
      <div className="relative">
        <input
          {...input}
          ref={field.ref}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          placeholder="dd/mm/aaaa"
          value={field.text}
          aria-invalid={field.invalid}
          onChange={(e) => field.type(e.target.value)}
          onFocus={(e) => e.target.select()}
          className={`${className ?? ""} pr-14`}
        />
        {/* Calendário do próprio aparelho, para quem prefere tocar a digitar. */}
        <span className="absolute right-0.5 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center">
          <Calendar size={18} className="text-muted-foreground" aria-hidden />
          <input
            type="date"
            aria-label="Abrir calendário"
            // Só para escolher no calendário: digitar aqui seguiria a ordem do idioma do aparelho.
            tabIndex={-1}
            value={value}
            onChange={(e) => field.pick(e.target.value)}
            onClick={(e) => e.currentTarget.showPicker?.()}
            className="absolute inset-0 w-full cursor-pointer opacity-0"
          />
        </span>
      </div>
      {field.invalid && <p className="mt-1 text-sm text-destructive">Use dd/mm/aaaa.</p>}
    </div>
  );
}

export function TimeField(props: FieldProps) {
  const { value: _value, onChange: _onChange, onInvalidChange, className, ...input } = props;
  const field = useMaskedValue(props, (v) => v, maskTime, parseTimeText, "Use uma hora válida, de 00:00 a 23:59.");

  return (
    <div>
      <input
        {...input}
        ref={field.ref}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        placeholder={input.placeholder ?? "hh:mm"}
        value={field.text}
        aria-invalid={field.invalid}
        onChange={(e) => field.type(e.target.value)}
        onFocus={(e) => e.target.select()}
        className={className}
      />
      {field.invalid && <p className="mt-1 text-sm text-destructive">Use 24h, de 00:00 a 23:59.</p>}
    </div>
  );
}
