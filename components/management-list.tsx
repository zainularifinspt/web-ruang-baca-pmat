import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Search,
  X,
} from "lucide-react";
import type { ReactNode } from "react";
import "./management-list.css";

export function ManagementHeader({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <header className="management-header">
      <div>
        <h1 className="text-[26px] font-extrabold tracking-tight sm:text-[30px]">
          {title}
        </h1>
        <p className="mt-1 text-sm leading-6 text-slate-600">{description}</p>
      </div>
      <div className="management-actions">{children}</div>
    </header>
  );
}

export function ListSearch({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}) {
  return (
    <div className="relative min-w-0 flex-1">
      <Search
        aria-hidden="true"
        className="absolute left-3 top-3 size-4 text-slate-500"
      />
      <input
        type="text"
        aria-label={placeholder}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full pr-10 pl-10"
      />
      {value && (
        <button
          type="button"
          aria-label="Kosongkan pencarian"
          onClick={() => onChange("")}
          className="absolute inset-y-0 right-0 grid w-10 place-items-center text-slate-600"
        >
          <X className="size-4" />
        </button>
      )}
    </div>
  );
}

export function ListSelect<T extends string>({
  label,
  value,
  onChange,
  children,
}: {
  label: string;
  value: T;
  onChange: (value: T) => void;
  children: ReactNode;
}) {
  return (
    <label className="relative block min-w-0">
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
        className="w-full cursor-pointer appearance-none truncate pr-9 pl-3"
      >
        {children}
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-3 top-3 size-4 text-slate-500"
        aria-hidden="true"
      />
    </label>
  );
}

export function ListFooter({
  count,
  page,
  pageSize,
  onPage,
  onSize,
}: {
  count: number;
  page: number;
  pageSize: number;
  onPage: (page: number) => void;
  onSize: (size: 10 | 25 | 50) => void;
}) {
  if (!count) return null;
  const last = Math.min(page * pageSize, count);
  return (
    <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 text-xs text-slate-600 tabular-nums sm:px-5">
      <span aria-live="polite">
        {(page - 1) * pageSize + 1}–{last} dari {count.toLocaleString("id-ID")}
      </span>
      <div className="flex items-center gap-2">
        <ListSelect
          label="Jumlah baris per halaman"
          value={String(pageSize)}
          onChange={(v) => onSize(Number(v) as 10 | 25 | 50)}
        >
          {[10, 25, 50].map((n) => (
            <option key={n} value={n}>
              {n} baris
            </option>
          ))}
        </ListSelect>
        <button
          aria-label="Halaman sebelumnya"
          type="button"
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
        >
          <ChevronLeft />
        </button>
        <button
          aria-label="Halaman berikutnya"
          type="button"
          disabled={last >= count}
          onClick={() => onPage(page + 1)}
        >
          <ChevronRight />
        </button>
      </div>
    </footer>
  );
}
