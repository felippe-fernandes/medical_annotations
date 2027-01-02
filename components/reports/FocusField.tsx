import { Chips } from "@/components/ui/chips";
import { Textarea } from "@/components/ui/field";
import { FOCUS_MAX, FOCUS_SUGGESTIONS } from "@/lib/focus";
import { useId } from "react";

/** Texto livre opcional, com sugestões que preenchem o campo e continuam editáveis. */
export function FocusField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  const id = useId();
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="block font-semibold">
        {label} <span className="font-normal text-muted-foreground">(opcional)</span>
      </label>
      <Chips
        label="Sugestões de destaque"
        value={FOCUS_SUGGESTIONS.includes(value) ? value : ""}
        onChange={onChange}
        options={FOCUS_SUGGESTIONS.map((suggestion) => ({ value: suggestion, label: suggestion }))}
      />
      <Textarea id={id} rows={2} maxLength={FOCUS_MAX} value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}
