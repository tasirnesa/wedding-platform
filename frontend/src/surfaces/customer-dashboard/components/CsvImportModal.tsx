import { useState, type ChangeEvent } from 'react';
import { AlertTriangle, CheckCircle2, FileSpreadsheet, Upload, X } from 'lucide-react';
import type { GuestRecord } from '../types/dashboard';
import {
  parseCsvText,
  suggestCsvMapping,
  validateCsvRows,
  type CsvColumnMapping,
  type CsvColumnTarget,
  type CsvValidatedRow,
} from '../utils/csv';

interface CsvImportModalProps {
  open: boolean;
  existingGuests: GuestRecord[];
  onImport: (rows: CsvValidatedRow[]) => void;
  onClose: () => void;
  labels: Record<string, string>;
}

const SAMPLE_CSV = `Full Name,Phone,Email,Group,Category,Seats,Notes
Mekdes Tsegaye,0911223344,mekdes@example.et,University Friends,Friends,2,Vegetarian
Tewodros Assefa,+251912998877,,Groom Family,Groom Family,3,Needs parking
Getachew Alemu,+251911203411,getachew.alemu@example.et,Groom Family,Groom Family,2,Duplicate check`;

const TARGET_OPTIONS: { value: CsvColumnTarget; label: string }[] = [
  { value: 'ignore', label: 'Ignore column' },
  { value: 'full_name', label: 'full_name' },
  { value: 'phone', label: 'phone' },
  { value: 'email', label: 'email' },
  { value: 'group_name', label: 'group' },
  { value: 'guest_category', label: 'guest_category' },
  { value: 'max_party_size', label: 'max_party_size' },
  { value: 'notes', label: 'notes' },
];

export function CsvImportModal({
  open,
  existingGuests,
  onImport,
  onClose,
  labels,
}: CsvImportModalProps) {
  const [step, setStep] = useState<'source' | 'map' | 'preview' | 'summary'>('source');
  const [rawText, setRawText] = useState('');
  const [mapping, setMapping] = useState<CsvColumnMapping>({});
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [summary, setSummary] = useState({ imported: 0, skippedDuplicates: 0, errors: 0 });

  if (!open) return null;

  const parsed = parseCsvText(rawText);
  const validated = validateCsvRows(parsed, mapping, existingGuests);
  const errorCount = validated.filter((r) => r.errors.length > 0).length;
  const duplicateCount = validated.filter(
    (r) => r.errors.length === 0 && Boolean(r.duplicateReason),
  ).length;
  const readyRows = validated.filter(
    (r) => r.errors.length === 0 && (!skipDuplicates || !r.duplicateReason),
  );

  function proceedToMapping(text: string) {
    const nextParsed = parseCsvText(text);
    setRawText(text);
    setMapping(suggestCsvMapping(nextParsed.headers));
    if (nextParsed.headers.length > 0) {
      setStep('map');
    }
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        proceedToMapping(reader.result);
      }
    };
    reader.readAsText(file);
  }

  function commitImport() {
    onImport(readyRows);
    setSummary({
      imported: readyRows.length,
      skippedDuplicates: skipDuplicates ? duplicateCount : 0,
      errors: errorCount,
    });
    setStep('summary');
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-stone-200 px-6 py-4">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5 text-purple-800" />
            <h2 className="font-serif text-xl font-semibold text-stone-900">
              {labels.importCsvTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close CSV import"
            className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {step === 'source' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-stone-300 bg-stone-50 px-4 py-2 text-xs font-semibold text-stone-800 hover:bg-stone-100">
                  <Upload className="h-4 w-4 text-purple-700" />
                  {labels.chooseCsvFile}
                  <input
                    type="file"
                    accept=".csv,text/csv"
                    className="hidden"
                    onChange={handleFileChange}
                  />
                </label>
                <button
                  type="button"
                  onClick={() => proceedToMapping(SAMPLE_CSV)}
                  className="text-xs font-semibold text-purple-700 hover:underline"
                >
                  {labels.loadSampleCsv}
                </button>
              </div>

              <div>
                <label
                  htmlFor="csv-raw-input"
                  className="block text-xs font-semibold text-stone-700"
                >
                  {labels.pasteCsv}
                </label>
                <textarea
                  id="csv-raw-input"
                  rows={7}
                  value={rawText}
                  onChange={(e) => setRawText(e.target.value)}
                  placeholder="Full Name,Phone,Email,Group,Category,Seats"
                  className="mt-1.5 w-full rounded-xl border border-stone-300 p-3 font-mono text-xs"
                />
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl border border-stone-200 px-4 py-2 text-xs font-semibold text-stone-700"
                >
                  {labels.cancel}
                </button>
                <button
                  type="button"
                  disabled={parsed.headers.length === 0 || parsed.rows.length === 0}
                  onClick={() => proceedToMapping(rawText)}
                  className="rounded-xl bg-purple-900 px-4 py-2 text-xs font-semibold text-white disabled:opacity-40"
                >
                  {labels.nextMapColumns}
                </button>
              </div>
            </div>
          )}

          {step === 'map' && (
            <div className="space-y-4">
              <p className="text-xs text-stone-600">{labels.mapColumnsHelp}</p>
              <div className="grid gap-3 sm:grid-cols-2">
                {parsed.headers.map((header, idx) => (
                  <div
                    key={`${header}-${idx}`}
                    className="flex items-center justify-between gap-3 rounded-xl border border-stone-200 bg-stone-50/70 p-3"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-stone-900">{header}</div>
                      <div className="truncate text-[11px] text-stone-500">
                        {parsed.rows[0]?.[idx] || '—'}
                      </div>
                    </div>
                    <select
                      aria-label={`Map ${header}`}
                      value={mapping[idx] ?? 'ignore'}
                      onChange={(e) =>
                        setMapping((prev) => ({
                          ...prev,
                          [idx]: e.target.value as CsvColumnTarget,
                        }))
                      }
                      className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs"
                    >
                      {TARGET_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
              <div className="flex justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setStep('source')}
                  className="rounded-xl border border-stone-200 px-4 py-2 text-xs font-semibold text-stone-700"
                >
                  {labels.back}
                </button>
                <button
                  type="button"
                  onClick={() => setStep('preview')}
                  className="rounded-xl bg-purple-900 px-4 py-2 text-xs font-semibold text-white"
                >
                  {labels.nextPreview}
                </button>
              </div>
            </div>
          )}

          {step === 'preview' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-200 bg-stone-50 p-3 text-xs">
                <div className="flex flex-wrap gap-3">
                  <span className="font-semibold text-emerald-700">
                    {readyRows.length} {labels.readyToImport}
                  </span>
                  <span className="font-semibold text-amber-700">
                    {duplicateCount} {labels.duplicatesDetected}
                  </span>
                  <span className="font-semibold text-rose-700">
                    {errorCount} {labels.validationErrors}
                  </span>
                </div>
                <label className="flex items-center gap-1.5 font-medium text-stone-700">
                  <input
                    type="checkbox"
                    checked={skipDuplicates}
                    onChange={(e) => setSkipDuplicates(e.target.checked)}
                  />
                  {labels.skipDuplicates}
                </label>
              </div>

              <div className="overflow-x-auto rounded-xl border border-stone-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-stone-50 text-stone-500">
                    <tr>
                      <th className="px-3 py-2">#</th>
                      <th className="px-3 py-2">{labels.fullName}</th>
                      <th className="px-3 py-2">{labels.phone}</th>
                      <th className="px-3 py-2">{labels.category}</th>
                      <th className="px-3 py-2">{labels.status}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {validated.map((row) => (
                      <tr key={row.rowNumber}>
                        <td className="px-3 py-2 text-stone-400">{row.rowNumber}</td>
                        <td className="px-3 py-2 font-medium text-stone-900">
                          {row.full_name || '—'}
                        </td>
                        <td className="px-3 py-2 text-stone-600">
                          {row.phone || row.email || '—'}
                        </td>
                        <td className="px-3 py-2 text-stone-600">{row.guest_category}</td>
                        <td className="px-3 py-2">
                          {row.errors.length > 0 ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 font-semibold text-rose-700">
                              <AlertTriangle className="h-3 w-3" />
                              {row.errors.join(', ')}
                            </span>
                          ) : row.duplicateReason ? (
                            <span className="rounded-full bg-amber-50 px-2 py-0.5 font-semibold text-amber-800">
                              {row.duplicateReason}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700">
                              <CheckCircle2 className="h-3 w-3" />
                              Ready
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setStep('map')}
                  className="rounded-xl border border-stone-200 px-4 py-2 text-xs font-semibold text-stone-700"
                >
                  {labels.back}
                </button>
                <button
                  type="button"
                  disabled={readyRows.length === 0}
                  onClick={commitImport}
                  className="rounded-xl bg-purple-900 px-4 py-2 text-xs font-semibold text-white disabled:opacity-40"
                >
                  {labels.confirmImport} ({readyRows.length})
                </button>
              </div>
            </div>
          )}

          {step === 'summary' && (
            <div className="space-y-4 text-center">
              <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
              <h3 className="font-serif text-2xl font-semibold text-stone-900">
                {labels.importComplete}
              </h3>
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3">
                  <div className="text-xl font-bold text-emerald-900">{summary.imported}</div>
                  <div className="text-xs text-emerald-700">{labels.importedCount}</div>
                </div>
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
                  <div className="text-xl font-bold text-amber-900">
                    {summary.skippedDuplicates}
                  </div>
                  <div className="text-xs text-amber-700">{labels.skippedDuplicates}</div>
                </div>
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-3">
                  <div className="text-xl font-bold text-rose-900">{summary.errors}</div>
                  <div className="text-xs text-rose-700">{labels.validationErrors}</div>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl bg-purple-900 px-6 py-2 text-xs font-semibold text-white"
              >
                {labels.done}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
