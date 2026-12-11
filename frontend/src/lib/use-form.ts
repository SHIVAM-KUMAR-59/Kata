import { useState } from 'react';

type Errors<K extends string> = Partial<Record<K, string>>;

/**
 * Minimal form state. Errors show for a field once it has been left (blurred),
 * and for every field after the first submit attempt.
 */
export function useForm<K extends string>(
  initialValues: Record<K, string>,
  validate: (values: Record<K, string>) => Errors<K>,
) {
  const [values, setValues] = useState<Record<K, string>>(initialValues);
  const [touched, setTouched] = useState<ReadonlySet<K>>(new Set());
  const [attempted, setAttempted] = useState(false);
  const errors = validate(values);

  return {
    values,
    setValue(field: K, value: string) {
      setValues((current) => ({ ...current, [field]: value }) as Record<K, string>);
    },
    touch(field: K) {
      setTouched((current) => new Set(current).add(field));
    },
    errorFor(field: K): string | undefined {
      return attempted || touched.has(field) ? errors[field] : undefined;
    },
    /** Marks the form as submitted. Returns true when there are no errors. */
    submit(): boolean {
      setAttempted(true);
      return Object.keys(errors).length === 0;
    },
  };
}
