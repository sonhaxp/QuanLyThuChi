"use client";

function formatWithSeparators(raw: string): string {
  const [intPart, decPart] = raw.split(".");
  const withSep = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return decPart !== undefined ? `${withSep},${decPart}` : withSep;
}

function toRawNumberString(display: string): string {
  return display.replace(/\./g, "").replace(",", ".").replace(/[^0-9.]/g, "");
}

interface MoneyInputProps {
  value: string;
  onChange: (rawValue: string) => void;
  placeholder?: string;
  required?: boolean;
  id?: string;
}

/** Input nhập số tiền có dấu phân cách hàng nghìn, lưu giá trị gốc dạng chuỗi số thập phân. */
export function MoneyInput({ value, onChange, placeholder, required, id }: MoneyInputProps) {
  return (
    <div className="relative">
      <input
        id={id}
        inputMode="decimal"
        required={required}
        value={value ? formatWithSeparators(value) : ""}
        onChange={(e) => onChange(toRawNumberString(e.target.value))}
        placeholder={placeholder ?? "0"}
        className="w-full rounded-lg border border-slate-300 px-3 py-2 pr-10 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500 dark:border-slate-700 dark:bg-slate-800"
      />
      <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">
        ₫
      </span>
    </div>
  );
}
