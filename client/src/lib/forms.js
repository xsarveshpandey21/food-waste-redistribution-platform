import toast from 'react-hot-toast';
import { getErrorMessage } from './utils';

/**
 * Map a 422 response ({errors: [{field: 'body.quantity', message}]}) onto react-hook-form
 * fields. Returns true when at least one field error was applied.
 */
export function applyServerErrors(err, setError, fieldMap = {}) {
  const errors = err?.response?.status === 422 ? err.response.data?.errors : null;
  if (!errors?.length) return false;
  let applied = false;
  errors.forEach(({ field, message }) => {
    const name = fieldMap[field] || field.replace(/^(body|query|params)\./, '');
    if (name) {
      setError(name, { type: 'server', message });
      applied = true;
    }
  });
  if (!applied) toast.error(getErrorMessage(err));
  return applied;
}

// <input type="datetime-local"> value for a Date (local time)
export function toLocalInput(date) {
  if (!date) return '';
  const d = new Date(date);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function downloadCsv(filename, rows, columns) {
  const esc = (v) => {
    const s = v == null ? '' : String(v);
    // Neutralise spreadsheet formula injection and quote everything
    const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  const lines = [columns.map((c) => esc(c.header)).join(',')];
  rows.forEach((r) => lines.push(columns.map((c) => esc(c.value(r))).join(',')));
  // Byte-order mark so Excel opens UTF-8 (e.g. Hindi names) correctly
  const BOM = String.fromCharCode(0xfeff);
  const blob = new Blob([BOM + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
