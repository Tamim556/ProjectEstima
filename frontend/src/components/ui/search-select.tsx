'use client';

import ReactSelect from 'react-select';
import { cn } from '@/lib/utils';

const styles = (invalid?: boolean) => ({
  control: (s: { isFocused: boolean }) =>
    cn('min-h-10 w-full rounded-lg border bg-card px-3 text-sm transition-colors', invalid ? 'border-danger' : s.isFocused ? 'border-primary ring-2 ring-primary/20' : 'border-border'),
  valueContainer: () => 'gap-1 py-1',
  placeholder: () => 'text-muted',
  singleValue: () => 'text-text',
  input: () => 'text-text',
  multiValue: () => 'flex items-center gap-1 rounded-md bg-primary/10 pl-2 text-xs font-medium text-primary',
  multiValueLabel: () => 'py-0.5',
  multiValueRemove: () => 'rounded-r-md px-1 hover:bg-primary/20',
  indicatorsContainer: () => 'gap-1 text-muted',
  dropdownIndicator: () => 'p-1',
  clearIndicator: () => 'p-1',
  indicatorSeparator: () => 'hidden',
  menu: () => 'mt-1 overflow-hidden rounded-lg border border-border bg-card shadow-lg',
  menuList: () => 'max-h-64 overflow-y-auto p-1',
  option: (s: { isSelected: boolean; isFocused: boolean }) =>
    cn('cursor-pointer rounded-md px-3 py-2 text-sm', s.isSelected ? 'bg-primary text-primary-text' : s.isFocused ? 'bg-hover' : ''),
  noOptionsMessage: () => 'px-3 py-2 text-sm text-muted',
});

export interface Choice {
  value: string;
  label: string;
}

/** A dropdown you can type into to search (react-select), styled with the app's colors so dark mode works. */
export function SearchSelect({
  id,
  value,
  onChange,
  options,
  placeholder = 'Search…',
  invalid,
  ariaLabel,
}: {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  options: Choice[];
  placeholder?: string;
  invalid?: boolean;
  ariaLabel?: string;
}) {
  return (
    <ReactSelect<Choice, false>
      inputId={id}
      aria-label={ariaLabel}
      unstyled
      options={options}
      value={options.find((o) => o.value === value) ?? null}
      onChange={(choice) => choice && onChange(choice.value)}
      placeholder={placeholder}
      noOptionsMessage={() => 'Nothing found'}
      menuPlacement="auto"
      classNames={styles(invalid)}
    />
  );
}

/** Several choices at once: type to search, click to add, x to remove. */
export function MultiSelect({
  id,
  value,
  onChange,
  options,
  placeholder = 'Select one or more…',
  invalid,
}: {
  id?: string;
  value: string[];
  onChange: (value: string[]) => void;
  options: Choice[];
  placeholder?: string;
  invalid?: boolean;
}) {
  return (
    <ReactSelect<Choice, true>
      inputId={id}
      unstyled
      isMulti
      closeMenuOnSelect={false}
      hideSelectedOptions={false}
      options={options}
      value={options.filter((o) => value.includes(o.value))}
      onChange={(choices) => onChange(choices.map((c) => c.value))}
      placeholder={placeholder}
      noOptionsMessage={() => 'Nothing found'}
      menuPlacement="auto"
      classNames={styles(invalid)}
    />
  );
}
