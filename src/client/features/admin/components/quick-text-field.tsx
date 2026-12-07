export type QuickTextFieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  maxLength: number;
};

/** 빠른 입력의 한 줄 글 칸 (이름, 메모). 밑줄만 있는 칸 */
export function QuickTextField({
  label,
  value,
  onChange,
  placeholder,
  maxLength,
}: QuickTextFieldProps) {
  return (
    <label className="block min-w-0">
      <span className="text-caption text-ink-muted">{label}</span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        maxLength={maxLength}
        className="block h-touch-min w-full min-w-0 scroll-mb-28 border-0 border-b border-field-border bg-transparent p-0 text-body text-ink placeholder:text-ink-muted focus:border-b-2 focus:border-ink focus:outline-none"
      />
    </label>
  );
}
