import { useCallback, useEffect, useState } from 'react';
import {
  createTdsSlab,
  deleteTdsSlab,
  listTdsSlabs,
  updateTdsSlab,
} from '../../api/masterDataApi';

const EMPTY_FORM = {
  tdsId: '',
  tdsLimit: '',
  tdsPercent: '',
  transDate: new Date().toISOString().slice(0, 10),
  description: '',
};

const TWO_DECIMAL_PATTERN = /^\d+(\.\d{1,2})?$/;

function formatDecimalTwo(value) {
  if (value === null || value === undefined || value === '') return '0.00';
  const num = Number(value);
  if (Number.isNaN(num)) return String(value);
  return num.toFixed(2);
}

function formatCurrencyInr(value) {
  const num = Number(value);
  if (Number.isNaN(num)) return `₹${value}`;
  return `₹${num.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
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
  } else if (!TWO_DECIMAL_PATTERN.test(limitStr)) {
    errors.tdsLimit = 'TDS limit must be a non-negative amount with at most 2 decimal places.';
  } else if (Number(limitStr) > 99999999.99) {
    errors.tdsLimit = 'TDS limit cannot exceed 99,999,999.99.';
  }

  const percentStr = String(form.tdsPercent).trim();
  if (!percentStr) {
    errors.tdsPercent = 'TDS percent is required.';
  } else if (!TWO_DECIMAL_PATTERN.test(percentStr)) {
    errors.tdsPercent = 'TDS percent must be between 0.00 and 99.99 with at most 2 decimal places.';
  } else if (Number(percentStr) < 0 || Number(percentStr) > 99.99) {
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
  const [form, setForm] = useState(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadSlabs = useCallback(async () => {
    setLoading(true);
    setPageError('');
    try {
      const data = await listTdsSlabs();
      setSlabs(Array.isArray(data) ? data : []);
    } catch (err) {
      setPageError(err?.message || 'Unable to load TDS slabs.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSlabs();
  }, [loadSlabs]);

  function openCreateForm() {
    setEditingTdsId(null);
    setForm(EMPTY_FORM);
    setFieldErrors({});
    setFormError('');
    setSuccessMessage('');
    setFormOpen(true);
  }

  function openEditForm(slab) {
    setEditingTdsId(slab.tdsId);
    setForm({
      tdsId: slab.tdsId,
      tdsLimit: formatDecimalTwo(slab.tdsLimit),
      tdsPercent: formatDecimalTwo(slab.tdsPercent),
      transDate: slab.transDate || '',
      description: slab.description || '',
    });
    setFieldErrors({});
    setFormError('');
    setSuccessMessage('');
    setFormOpen(true);
  }

  function closeForm() {
    setFormOpen(false);
    setEditingTdsId(null);
    setFieldErrors({});
    setFormError('');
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
        tdsLimit: Number(form.tdsLimit).toFixed(2),
        tdsPercent: Number(form.tdsPercent).toFixed(2),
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

      closeForm();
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
    if (!confirmDeleteId) return;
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

        {successMessage && (
          <div
            role="status"
            className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
          >
            {successMessage}
          </div>
        )}

        {pageError && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
          >
            {pageError}
          </div>
        )}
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
              className="text-sm font-medium text-slate-500 hover:text-slate-700"
            >
              Cancel
            </button>
          </div>

          {formError && (
            <div
              role="alert"
              className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
            >
              {formError}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="tdsId" className="block text-sm font-medium text-slate-700">
                TDS ID
              </label>
              <input
                id="tdsId"
                type="text"
                value={form.tdsId}
                disabled={Boolean(editingTdsId)}
                onChange={(e) => handleFieldChange('tdsId', e.target.value)}
                placeholder="e.g. TDS003"
                maxLength={15}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase disabled:bg-slate-100 disabled:text-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
              {fieldErrors.tdsId && (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.tdsId}</p>
              )}
            </div>

            <div>
              <label htmlFor="transDate" className="block text-sm font-medium text-slate-700">
                Effective Date
              </label>
              <input
                id="transDate"
                type="date"
                value={form.transDate}
                onChange={(e) => handleFieldChange('transDate', e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
              {fieldErrors.transDate && (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.transDate}</p>
              )}
            </div>

            <div>
              <label htmlFor="tdsLimit" className="block text-sm font-medium text-slate-700">
                TDS Limit (INR)
              </label>
              <input
                id="tdsLimit"
                type="text"
                inputMode="decimal"
                value={form.tdsLimit}
                onChange={(e) => handleFieldChange('tdsLimit', e.target.value)}
                placeholder="e.g. 15000.00"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
              {fieldErrors.tdsLimit && (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.tdsLimit}</p>
              )}
            </div>

            <div>
              <label htmlFor="tdsPercent" className="block text-sm font-medium text-slate-700">
                TDS Percent (%)
              </label>
              <input
                id="tdsPercent"
                type="text"
                inputMode="decimal"
                value={form.tdsPercent}
                onChange={(e) => handleFieldChange('tdsPercent', e.target.value)}
                placeholder="e.g. 5.00"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
              {fieldErrors.tdsPercent && (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.tdsPercent}</p>
              )}
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="description" className="block text-sm font-medium text-slate-700">
                Description
              </label>
              <input
                id="description"
                type="text"
                value={form.description}
                onChange={(e) => handleFieldChange('description', e.target.value)}
                placeholder="e.g. Standard Commission TDS (With PAN)"
                maxLength={100}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
              {fieldErrors.description && (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.description}</p>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 sm:col-span-2">
              <button
                type="button"
                onClick={closeForm}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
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

      {confirmDeleteId && (
        <section
          role="dialog"
          aria-modal="true"
          aria-label="Confirm TDS slab deletion"
          className="rounded-2xl border border-rose-200 bg-rose-50/70 p-5 shadow-sm"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-sm font-semibold text-rose-900">
                Delete TDS Slab {confirmDeleteId}?
              </h2>
              <p className="mt-1 text-xs text-rose-700">
                This permanently removes the TDS slab configuration from the system.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteId(null)}
                disabled={deleting}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={deleting}
                className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {deleting ? 'Deleting...' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </section>
      )}

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">TDS ID</th>
                <th className="px-4 py-3">Threshold Limit</th>
                <th className="px-4 py-3">Rate (%)</th>
                <th className="px-4 py-3">Effective Date</th>
                <th className="px-4 py-3">Description</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-sm text-slate-500">
                    Loading TDS slabs...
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
                      {formatDecimalTwo(slab.tdsPercent)}%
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
                          className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setPageError('');
                            setSuccessMessage('');
                            setConfirmDeleteId(slab.tdsId);
                          }}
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
