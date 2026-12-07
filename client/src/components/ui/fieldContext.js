import { createContext, useContext } from 'react';

export const FieldContext = createContext(null);

// Inputs inside a FormField pick up id / aria-invalid / aria-describedby automatically
export function useFieldProps({ id, invalid, describedBy } = {}) {
  const ctx = useContext(FieldContext);
  const ids = [describedBy, ctx?.hint && ctx.hintId, ctx?.error && ctx.errorId].filter(Boolean);
  return {
    id: id || ctx?.id,
    'aria-invalid': invalid || !!ctx?.error || undefined,
    'aria-describedby': ids.length ? ids.join(' ') : undefined,
    'aria-required': ctx?.required || undefined,
  };
}
