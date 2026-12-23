import { useCallback, useEffect, useRef, useState } from 'react';
import {
  createWing,
  deleteWing,
  listBranches,
  listWings,
  updateWing,
} from '../../api/masterDataApi';
import AlertBanner from '../../components/ui/AlertBanner';
import ConfirmModal from '../../components/ui/ConfirmModal';
import FormField from '../../components/ui/FormField';

function validateWingForm(form) {
  const errors = {};
  if (!form.branchCode.trim()) {
    errors.branchCode = 'Please select a branch.';
  }
  const wing = form.wing.trim();
  if (!wing) {
    errors.wing = 'Wing code is required.';
  } else if (!/^[A-Za-z0-9]{1,4}$/.test(wing)) {
    errors.wing = 'Wing code must be 1 to 4 alphanumeric characters.';
  }
  return errors;
}

export default function AdminWingsPage() {
  const [branches, setBranches] = useState([]);
  const [wings, setWings] = useState([]);
  const [branchFilter, setBranchFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editingWingId, setEditingWingId] = useState(null);
  const [form, setForm] = useState({ branchCode: '', wing: '' });
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [confirmDeleteWing, setConfirmDeleteWing] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const wingsAbortRef = useRef(null);
  const wingsSeqRef = useRef(0);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function loadBranchOptions() {
      try {
        const branchData = await listBranches('', { signal: controller.signal });
        if (active) {
          setBranches(Array.isArray(branchData) ? branchData : []);
        }
      } catch (err) {
        if (err?.isCanceled) return;
        if (active) {
          setPageError((prev) => prev || err?.message || 'Unable to load branches.');
        }
      }
    }

    loadBranchOptions();
    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  const loadWings = useCallback(async (selectedBranch = '') => {
    if (wingsAbortRef.current) {
      wingsAbortRef.current.abort();
    }
    const controller = new AbortController();
    wingsAbortRef.current = controller;
    const seq = ++wingsSeqRef.current;

    setLoading(true);
    setPageError('');
    try {
      const wingData = await listWings(selectedBranch, { signal: controller.signal });
      if (seq === wingsSeqRef.current) {
        setWings(Array.isArray(wingData) ? wingData : []);
      }
    } catch (err) {
      if (err?.isCanceled) return;
      if (seq === wingsSeqRef.current) {
        setPageError(err?.message || 'Unable to load wings.');
      }
    } finally {
      if (seq === wingsSeqRef.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    loadWings(branchFilter);
    return () => {
      if (wingsAbortRef.current) {
        wingsAbortRef.current.abort();
      }
    };
  }, [branchFilter, loadWings]);

  function openCreateForm() {
    setConfirmDeleteWing(null);
    setEditingWingId(null);
    setForm({
      branchCode: branchFilter || branches[0]?.branchCode || '',
      wing: '',
    });
    setFieldErrors({});
    setFormError('');
    setSuccessMessage('');
    setFormOpen(true);
  }

  function openEditForm(item) {
    setConfirmDeleteWing(null);
    setEditingWingId(item.wingId);
    setForm({
      branchCode: item.branchCode,
      wing: item.wing,
    });
    setFieldErrors({});
    setFormError('');
    setSuccessMessage('');
    setFormOpen(true);
  }

  function closeForm() {
    if (saving) return;
    setFormOpen(false);
    setEditingWingId(null);
    setFieldErrors({});
    setFormError('');
  }

  function openDeleteModal(item) {
    setFormOpen(false);
    setEditingWingId(null);
    setPageError('');
    setSuccessMessage('');
    setConfirmDeleteWing(item);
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

    const errors = validateWingForm(form);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setSaving(true);
    try {
      const payload = {
        branchCode: form.branchCode.trim().toUpperCase(),
        wing: form.wing.trim().toUpperCase(),
      };

      if (editingWingId) {
        const updated = await updateWing(editingWingId, payload);
        setSuccessMessage(
          `Wing ${updated.wing} on branch ${updated.branchCode} updated successfully.`
        );
      } else {
        const created = await createWing(payload);
        setSuccessMessage(
          `Wing ${created.wing} created for branch ${created.branchCode}.`
        );
      }

      setFormOpen(false);
      setEditingWingId(null);
      setFieldErrors({});
      setFormError('');
      await loadWings(branchFilter);
    } catch (err) {
      if (err?.fieldErrors) {
        setFieldErrors(err.fieldErrors);
      }
      setFormError(err?.message || 'Unable to save wing.');
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmDelete() {
    if (!confirmDeleteWing || deleting) return;
    setDeleting(true);
    setPageError('');
    setSuccessMessage('');
    try {
      await deleteWing(confirmDeleteWing.wingId);
      setSuccessMessage(
        `Wing ${confirmDeleteWing.wing} (${confirmDeleteWing.branchCode}) deleted successfully.`
      );
      setConfirmDeleteWing(null);
      await loadWings(branchFilter);
    } catch (err) {
      setPageError(err?.message || 'Unable to delete wing.');
      setConfirmDeleteWing(null);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">Wing Master</h1>
            <p className="mt-1 text-sm text-slate-600">
              Configure MLM business wings per branch. Multiple branches may share wing codes (e.g., A, B).
            </p>
          </div>
          <button
            type="button"
            onClick={openCreateForm}
            disabled={branches.length === 0}
            className="inline-flex items-center justify-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-60"
          >
            + Add Wing
          </button>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <label htmlFor="wing-branch-filter" className="text-sm font-medium text-slate-700">
            Filter by Branch
          </label>
          <select
            id="wing-branch-filter"
            value={branchFilter}
            onChange={(e) => setBranchFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
          >
            <option value="">All Branches</option>
            {branches.map((branch) => (
              <option key={branch.branchCode} value={branch.branchCode}>
                {branch.branchCode} — {branch.branchName}
              </option>
            ))}
          </select>
        </div>

        <AlertBanner variant="success" message={successMessage} className="mt-4" />
        <AlertBanner variant="error" message={pageError} className="mt-4" />
      </section>

      {formOpen && (
        <section className="rounded-2xl border border-indigo-200 bg-white p-6 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-slate-900">
              {editingWingId ? 'Edit Wing' : 'Create New Wing'}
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
            <FormField id="wing-branchCode" label="Branch" required error={fieldErrors.branchCode}>
              <select
                value={form.branchCode}
                onChange={(e) => handleFieldChange('branchCode', e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              >
                <option value="">Select branch</option>
                {branches.map((branch) => (
                  <option key={branch.branchCode} value={branch.branchCode}>
                    {branch.branchCode} — {branch.branchName}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField
              id="wing-code"
              label="Wing Code (1–4 characters)"
              required
              error={fieldErrors.wing}
            >
              <input
                type="text"
                value={form.wing}
                onChange={(e) => handleFieldChange('wing', e.target.value)}
                placeholder="e.g. A, B, C1"
                maxLength={4}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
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
                {saving ? 'Saving...' : editingWingId ? 'Save Changes' : 'Create Wing'}
              </button>
            </div>
          </form>
        </section>
      )}

      <ConfirmModal
        open={Boolean(confirmDeleteWing)}
        title={
          confirmDeleteWing
            ? `Delete Wing ${confirmDeleteWing.wing} on ${confirmDeleteWing.branchCode}?`
            : 'Delete Wing?'
        }
        description="This action permanently removes the wing mapping if it is unused."
        confirmLabel="Confirm Delete"
        busyLabel="Deleting..."
        busy={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setConfirmDeleteWing(null)}
      />

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th scope="col" className="px-4 py-3">
                  Wing ID
                </th>
                <th scope="col" className="px-4 py-3">
                  Branch Code
                </th>
                <th scope="col" className="px-4 py-3">
                  Branch Name
                </th>
                <th scope="col" className="px-4 py-3">
                  Wing
                </th>
                <th scope="col" className="px-4 py-3 text-right">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-sm text-slate-500">
                    <span role="status">Loading wings...</span>
                  </td>
                </tr>
              ) : wings.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-sm text-slate-500">
                    No wings found for the selected filter.
                  </td>
                </tr>
              ) : (
                wings.map((item) => (
                  <tr key={item.wingId} className="hover:bg-slate-50/70">
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-500">
                      #{item.wingId}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-semibold text-indigo-700">
                      {item.branchCode}
                    </td>
                    <td className="px-4 py-3 text-slate-800">{item.branchName}</td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <span className="inline-flex items-center rounded-md bg-indigo-50 px-2.5 py-0.5 font-mono text-xs font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-200">
                        {item.wing}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditForm(item)}
                          aria-label={`Edit wing ${item.wing} on ${item.branchCode}`}
                          className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => openDeleteModal(item)}
                          aria-label={`Delete wing ${item.wing} on ${item.branchCode}`}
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
