import { useCallback, useEffect, useRef, useState } from 'react';
import {
  createTdsSlab,
  deleteTdsSlab,
  listTdsSlabs,
  updateTdsSlab,
} from '../../api/masterDataApi';
import AlertBanner from '../../components/ui/AlertBanner';
import ConfirmModal from '../../components/ui/ConfirmModal';
import FormField from '../../components/ui/FormField';
import {
  compareDecimalStrings,
  formatCurrencyInr,
  formatPercentString,
  isValidDecimal,
  normalizeDecimalString,
} from '../../utils/decimal';
import { getLocalIsoDate } from '../../utils/localDate';

function createEmptyForm() {
  return {
    tdsId: '',
    tdsLimit: '',
    tdsPercent: '',
    transDate: getLocalIsoDate(),
    description: '',
  };
}

function validateTdsForm(form, isEditing) {
  const errors = {};
  const tdsId = form.tdsId.trim();
  if (!isEditing) {
    if (!tdsId) {
      errors.tdsId = 'TDS ID is required.';
    } else if (!/^[A-Za-z0-9]{2,15}$/.test(tdsId)) {
      errors.tdsId = 'TDS ID must be 2 to 15 alphanumeric characters.';
    }
  }

  const limitStr = String(form.tdsLimit).trim();
  if (!limitStr) {
    errors.tdsLimit = 'TDS limit is required.';
  } else if (!isValidDecimal(limitStr, { maxIntegerDigits: 8, maxFractionDigits: 2 })) {
    errors.tdsLimit = 'TDS limit must be a non-negative amount with at most 2 decimal places.';
  } else if (compareDecimalStrings(limitStr, '99999999.99') > 0) {
    errors.tdsLimit = 'TDS limit cannot exceed 99,999,999.99.';
  }

  const percentStr = String(form.tdsPercent).trim();
  if (!percentStr) {
    errors.tdsPercent = 'TDS percent is required.';
  } else if (!isValidDecimal(percentStr, { maxIntegerDigits: 2, maxFractionDigits: 2 })) {
    errors.tdsPercent = 'TDS percent must be between 0.00 and 99.99 with at most 2 decimal places.';
  } else if (compareDecimalStrings(percentStr, '99.99') > 0) {
    errors.tdsPercent = 'TDS percent must be between 0.00 and 99.99.';
  }

  if (!form.transDate) {
    errors.transDate = 'Effective date is required.';
  }

  if (!form.description.trim()) {
    errors.description = 'Description is required.';
  } else if (form.description.trim().length > 100) {
    errors.description = 'Description must be at most 100 characters.';
  }

  return errors;
}

export default function AdminTdsPage() {
  const [slabs, setSlabs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editingTdsId, setEditingTdsId] = useState(null);
  const [form, setForm] = useState(() => createEmptyForm());
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const abortRef = useRef(null);
  const seqRef = useRef(0);

  const loadSlabs = useCallback(async () => {
    if (abortRef.current) {
      abortRef.current.abort();
    }
    const controller = new AbortController();
    abortRef.current = controller;
    const seq = ++seqRef.current;

    setLoading(true);
    setPageError('');
    try {
      const data = await listTdsSlabs({ signal: controller.signal });
      if (seq === seqRef.current) {
        setSlabs(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      if (err?.isCanceled) return;
      if (seq === seqRef.current) {
        setPageError(err?.message || 'Unable to load TDS slabs.');
      }
    } finally {
      if (seq === seqRef.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    loadSlabs();
    return () => {
      if (abortRef.current) {
        abortRef.current.abort();
      }
    };
  }, [loadSlabs]);

  function openCreateForm() {
    setConfirmDeleteId(null);
    setEditingTdsId(null);
    setForm(createEmptyForm());
    setFieldErrors({});
    setFormError('');
    setSuccessMessage('');
    setFormOpen(true);
  }

  function openEditForm(slab) {
    setConfirmDeleteId(null);
    setEditingTdsId(slab.tdsId);
    setForm({
      tdsId: slab.tdsId,
      tdsLimit: normalizeDecimalString(slab.tdsLimit, 2) || '',
      tdsPercent: normalizeDecimalString(slab.tdsPercent, 2) || '',
      transDate: slab.transDate || '',
      description: slab.description || '',
    });
    setFieldErrors({});
    setFormError('');
    setSuccessMessage('');
    setFormOpen(true);
  }

  function closeForm() {
    if (saving) return;
    setFormOpen(false);
    setEditingTdsId(null);
    setFieldErrors({});
    setFormError('');
  }

  function openDeleteModal(tdsId) {
    setFormOpen(false);
    setEditingTdsId(null);
    setPageError('');
    setSuccessMessage('');
    setConfirmDeleteId(tdsId);
  }

  function handleFieldChange(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (saving) return;
    setFormError('');
    setSuccessMessage('');

    const isEditing = Boolean(editingTdsId);
    const errors = validateTdsForm(form, isEditing);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setSaving(true);
    try {
      const payload = {
        tdsLimit: normalizeDecimalString(form.tdsLimit, 2),
        tdsPercent: normalizeDecimalString(form.tdsPercent, 2),
        transDate: form.transDate,
        description: form.description.trim(),
      };

      if (isEditing) {
        const updated = await updateTdsSlab(editingTdsId, payload);
        setSuccessMessage(`TDS slab ${updated.tdsId} updated successfully.`);
      } else {
        const created = await createTdsSlab({
          tdsId: form.tdsId.trim().toUpperCase(),
          ...payload,
        });
        setSuccessMessage(`TDS slab ${created.tdsId} created successfully.`);
      }

      setFormOpen(false);
      setEditingTdsId(null);
      setFieldErrors({});
      setFormError('');
      await loadSlabs();
    } catch (err) {
      if (err?.fieldErrors) {
        setFieldErrors(err.fieldErrors);
      }
      setFormError(err?.message || 'Unable to save TDS slab.');
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmDelete() {
    if (!confirmDeleteId || deleting) return;
    setDeleting(true);
    setPageError('');
    setSuccessMessage('');
    try {
      await deleteTdsSlab(confirmDeleteId);
      setSuccessMessage(`TDS slab ${confirmDeleteId} deleted successfully.`);
      setConfirmDeleteId(null);
      await loadSlabs();
    } catch (err) {
      setPageError(err?.message || 'Unable to delete TDS slab.');
      setConfirmDeleteId(null);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">TDS Slab Master</h1>
            <p className="mt-1 text-sm text-slate-600">
              Manage data-driven Tax Deducted at Source thresholds and rates with exact 2-decimal precision.
            </p>
          </div>
          <button
            type="button"
            onClick={openCreateForm}
            className="inline-flex items-center justify-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
          >
            + Add TDS Slab
          </button>
        </div>

        <AlertBanner variant="success" message={successMessage} className="mt-4" />
        <AlertBanner variant="error" message={pageError} className="mt-4" />
      </section>

      {formOpen && (
        <section className="rounded-2xl border border-indigo-200 bg-white p-6 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-slate-900">
              {editingTdsId ? `Edit TDS Slab ${editingTdsId}` : 'Create New TDS Slab'}
            </h2>
            <button
              type="button"
              onClick={closeForm}
              disabled={saving}
              className="text-sm font-medium text-slate-500 hover:text-slate-700 disabled:opacity-50"
            >
              Cancel
            </button>
          </div>

          <AlertBanner variant="error" message={formError} className="mb-4" />

          <form onSubmit={handleSubmit} noValidate className="grid gap-4 sm:grid-cols-2">
            <FormField id="tdsId" label="TDS ID" required error={fieldErrors.tdsId}>
              <input
                type="text"
                value={form.tdsId}
                disabled={Boolean(editingTdsId)}
                onChange={(e) => handleFieldChange('tdsId', e.target.value)}
                placeholder="e.g. TDS003"
                maxLength={15}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase disabled:bg-slate-100 disabled:text-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
            </FormField>

            <FormField id="transDate" label="Effective Date" required error={fieldErrors.transDate}>
              <input
                type="date"
                value={form.transDate}
                onChange={(e) => handleFieldChange('transDate', e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
            </FormField>

            <FormField id="tdsLimit" label="TDS Limit (INR)" required error={fieldErrors.tdsLimit}>
              <input
                type="text"
                inputMode="decimal"
                value={form.tdsLimit}
                onChange={(e) => handleFieldChange('tdsLimit', e.target.value)}
                placeholder="e.g. 15000.00"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
            </FormField>

            <FormField
              id="tdsPercent"
              label="TDS Percent (%)"
              required
              error={fieldErrors.tdsPercent}
            >
              <input
                type="text"
                inputMode="decimal"
                value={form.tdsPercent}
                onChange={(e) => handleFieldChange('tdsPercent', e.target.value)}
                placeholder="e.g. 5.00"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
            </FormField>

            <FormField
              id="description"
              label="Description"
              required
              error={fieldErrors.description}
              className="sm:col-span-2"
            >
              <input
                type="text"
                value={form.description}
                onChange={(e) => handleFieldChange('description', e.target.value)}
                placeholder="e.g. Standard Commission TDS (With PAN)"
                maxLength={100}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
            </FormField>

            <div className="flex items-center justify-end gap-2 sm:col-span-2">
              <button
                type="button"
                onClick={closeForm}
                disabled={saving}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
              >
                {saving ? 'Saving...' : editingTdsId ? 'Save Changes' : 'Create Slab'}
              </button>
            </div>
          </form>
        </section>
      )}

      <ConfirmModal
        open={Boolean(confirmDeleteId)}
        title={`Delete TDS Slab ${confirmDeleteId || ''}?`}
        description="This permanently removes the TDS slab configuration from the system."
        confirmLabel="Confirm Delete"
        busyLabel="Deleting..."
        busy={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setConfirmDeleteId(null)}
      />

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th scope="col" className="px-4 py-3">
                  TDS ID
                </th>
                <th scope="col" className="px-4 py-3">
                  Threshold Limit
                </th>
                <th scope="col" className="px-4 py-3">
                  Rate (%)
                </th>
                <th scope="col" className="px-4 py-3">
                  Effective Date
                </th>
                <th scope="col" className="px-4 py-3">
                  Description
                </th>
                <th scope="col" className="px-4 py-3 text-right">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-sm text-slate-500">
                    <span role="status">Loading TDS slabs...</span>
                  </td>
                </tr>
              ) : slabs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-sm text-slate-500">
                    No TDS slabs configured.
                  </td>
                </tr>
              ) : (
                slabs.map((slab) => (
                  <tr key={slab.tdsId} className="hover:bg-slate-50/70">
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-semibold text-indigo-700">
                      {slab.tdsId}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-sm font-medium text-slate-900">
                      {formatCurrencyInr(slab.tdsLimit)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-sm font-semibold text-emerald-700">
                      {formatPercentString(slab.tdsPercent)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-600">
                      {slab.transDate}
                    </td>
                    <td className="px-4 py-3 text-slate-700">{slab.description}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditForm(slab)}
                          aria-label={`Edit TDS slab ${slab.tdsId}`}
                          className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => openDeleteModal(slab.tdsId)}
                          aria-label={`Delete TDS slab ${slab.tdsId}`}
                          className="rounded-md border border-rose-200 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
