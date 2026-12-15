import { useCallback, useEffect, useState } from 'react';
import {
  createBranch,
  deleteBranch,
  listBranches,
  updateBranch,
} from '../../api/masterDataApi';

const EMPTY_FORM = {
  branchCode: '',
  branchName: '',
  enterDate: new Date().toISOString().slice(0, 10),
  address: '',
  city: '',
  contact: '',
};

function validateBranchForm(form, isEditing) {
  const errors = {};
  const code = form.branchCode.trim();
  if (!isEditing) {
    if (!code) {
      errors.branchCode = 'Branch code is required.';
    } else if (!/^[A-Za-z0-9]{2,10}$/.test(code)) {
      errors.branchCode = 'Branch code must be 2 to 10 alphanumeric characters.';
    }
  }
  if (!form.branchName.trim()) {
    errors.branchName = 'Branch name is required.';
  } else if (form.branchName.trim().length > 60) {
    errors.branchName = 'Branch name must be at most 60 characters.';
  }
  if (!form.enterDate) {
    errors.enterDate = 'Opening date is required.';
  }
  if (!form.address.trim()) {
    errors.address = 'Address is required.';
  } else if (form.address.trim().length > 150) {
    errors.address = 'Address must be at most 150 characters.';
  }
  if (!form.city.trim()) {
    errors.city = 'City is required.';
  } else if (form.city.trim().length > 40) {
    errors.city = 'City must be at most 40 characters.';
  }
  const contact = form.contact.trim();
  if (!contact) {
    errors.contact = 'Contact number is required.';
  } else if (!/^[0-9+\-()\s]{7,15}$/.test(contact)) {
    errors.contact = 'Contact must be 7 to 15 valid phone characters.';
  }
  return errors;
}

export default function AdminBranchesPage() {
  const [branches, setBranches] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editingCode, setEditingCode] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [confirmDeleteCode, setConfirmDeleteCode] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadBranches = useCallback(async (searchTerm = '') => {
    setLoading(true);
    setPageError('');
    try {
      const data = await listBranches(searchTerm);
      setBranches(Array.isArray(data) ? data : []);
    } catch (err) {
      setPageError(err?.message || 'Unable to load branches.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBranches('');
  }, [loadBranches]);

  function handleSearchSubmit(event) {
    event.preventDefault();
    loadBranches(search);
  }

  function handleClearSearch() {
    setSearch('');
    loadBranches('');
  }

  function openCreateForm() {
    setEditingCode(null);
    setForm(EMPTY_FORM);
    setFieldErrors({});
    setFormError('');
    setSuccessMessage('');
    setFormOpen(true);
  }

  function openEditForm(branch) {
    setEditingCode(branch.branchCode);
    setForm({
      branchCode: branch.branchCode,
      branchName: branch.branchName || '',
      enterDate: branch.enterDate || '',
      address: branch.address || '',
      city: branch.city || '',
      contact: branch.contact || '',
    });
    setFieldErrors({});
    setFormError('');
    setSuccessMessage('');
    setFormOpen(true);
  }

  function closeForm() {
    setFormOpen(false);
    setEditingCode(null);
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

  async function handleFormSubmit(event) {
    event.preventDefault();
    setFormError('');
    setSuccessMessage('');

    const isEditing = Boolean(editingCode);
    const clientErrors = validateBranchForm(form, isEditing);
    if (Object.keys(clientErrors).length > 0) {
      setFieldErrors(clientErrors);
      return;
    }

    setSaving(true);
    try {
      const payload = {
        branchName: form.branchName.trim(),
        enterDate: form.enterDate,
        address: form.address.trim(),
        city: form.city.trim(),
        contact: form.contact.trim(),
      };

      if (isEditing) {
        const updated = await updateBranch(editingCode, payload);
        setSuccessMessage(`Branch ${updated.branchCode} updated successfully.`);
      } else {
        const created = await createBranch({
          branchCode: form.branchCode.trim().toUpperCase(),
          ...payload,
        });
        setSuccessMessage(`Branch ${created.branchCode} created successfully.`);
      }

      closeForm();
      await loadBranches(search);
    } catch (err) {
      if (err?.fieldErrors) {
        setFieldErrors(err.fieldErrors);
      }
      setFormError(err?.message || 'Unable to save branch.');
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmDelete() {
    if (!confirmDeleteCode) return;
    setDeleting(true);
    setPageError('');
    setSuccessMessage('');
    try {
      await deleteBranch(confirmDeleteCode);
      setSuccessMessage(`Branch ${confirmDeleteCode} deleted successfully.`);
      setConfirmDeleteCode(null);
      await loadBranches(search);
    } catch (err) {
      setPageError(err?.message || 'Unable to delete branch.');
      setConfirmDeleteCode(null);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">Branch Master</h1>
            <p className="mt-1 text-sm text-slate-600">
              Manage organizational branch offices, contact details, and opening dates.
            </p>
          </div>
          <button
            type="button"
            onClick={openCreateForm}
            className="inline-flex items-center justify-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
          >
            + Add Branch
          </button>
        </div>

        <form onSubmit={handleSearchSubmit} className="mt-5 flex flex-wrap items-center gap-2">
          <label htmlFor="branch-search" className="sr-only">
            Search branches
          </label>
          <input
            id="branch-search"
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by code, branch name, or city..."
            className="w-full max-w-sm rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
          />
          <button
            type="submit"
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
          >
            Search
          </button>
          {search && (
            <button
              type="button"
              onClick={handleClearSearch}
              className="rounded-lg px-3 py-2 text-sm font-medium text-slate-500 hover:text-slate-700"
            >
              Clear
            </button>
          )}
        </form>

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
              {editingCode ? `Edit Branch ${editingCode}` : 'Create New Branch'}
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

          <form onSubmit={handleFormSubmit} noValidate className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="branchCode" className="block text-sm font-medium text-slate-700">
                Branch Code
              </label>
              <input
                id="branchCode"
                type="text"
                value={form.branchCode}
                disabled={Boolean(editingCode)}
                onChange={(e) => handleFieldChange('branchCode', e.target.value)}
                placeholder="e.g. BR002"
                maxLength={10}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase disabled:bg-slate-100 disabled:text-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
              {fieldErrors.branchCode && (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.branchCode}</p>
              )}
            </div>

            <div>
              <label htmlFor="branchName" className="block text-sm font-medium text-slate-700">
                Branch Name
              </label>
              <input
                id="branchName"
                type="text"
                value={form.branchName}
                onChange={(e) => handleFieldChange('branchName', e.target.value)}
                placeholder="e.g. Nagpur Regional Branch"
                maxLength={60}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
              {fieldErrors.branchName && (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.branchName}</p>
              )}
            </div>

            <div>
              <label htmlFor="city" className="block text-sm font-medium text-slate-700">
                City
              </label>
              <input
                id="city"
                type="text"
                value={form.city}
                onChange={(e) => handleFieldChange('city', e.target.value)}
                placeholder="e.g. Nagpur"
                maxLength={40}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
              {fieldErrors.city && <p className="mt-1 text-xs text-rose-600">{fieldErrors.city}</p>}
            </div>

            <div>
              <label htmlFor="contact" className="block text-sm font-medium text-slate-700">
                Contact Number
              </label>
              <input
                id="contact"
                type="text"
                value={form.contact}
                onChange={(e) => handleFieldChange('contact', e.target.value)}
                placeholder="e.g. 07122554400"
                maxLength={15}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
              {fieldErrors.contact && (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.contact}</p>
              )}
            </div>

            <div>
              <label htmlFor="enterDate" className="block text-sm font-medium text-slate-700">
                Opening Date
              </label>
              <input
                id="enterDate"
                type="date"
                value={form.enterDate}
                onChange={(e) => handleFieldChange('enterDate', e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
              {fieldErrors.enterDate && (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.enterDate}</p>
              )}
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="address" className="block text-sm font-medium text-slate-700">
                Address
              </label>
              <input
                id="address"
                type="text"
                value={form.address}
                onChange={(e) => handleFieldChange('address', e.target.value)}
                placeholder="Full branch street address"
                maxLength={150}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
              {fieldErrors.address && (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.address}</p>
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
                {saving ? 'Saving...' : editingCode ? 'Save Changes' : 'Create Branch'}
              </button>
            </div>
          </form>
        </section>
      )}

      {confirmDeleteCode && (
        <section
          role="dialog"
          aria-modal="true"
          aria-label="Confirm branch deletion"
          className="rounded-2xl border border-rose-200 bg-rose-50/70 p-5 shadow-sm"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-sm font-semibold text-rose-900">
                Delete Branch {confirmDeleteCode}?
              </h2>
              <p className="mt-1 text-xs text-rose-700">
                Branches that still have wings assigned cannot be deleted until their wings are removed.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteCode(null)}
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
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">Branch Name</th>
                <th className="px-4 py-3">City</th>
                <th className="px-4 py-3">Contact</th>
                <th className="px-4 py-3">Opening Date</th>
                <th className="px-4 py-3">Address</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-sm text-slate-500">
                    Loading branches...
                  </td>
                </tr>
              ) : branches.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-sm text-slate-500">
                    No branches found.
                  </td>
                </tr>
              ) : (
                branches.map((branch) => (
                  <tr key={branch.branchCode} className="hover:bg-slate-50/70">
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-semibold text-indigo-700">
                      {branch.branchCode}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">{branch.branchName}</td>
                    <td className="px-4 py-3 text-slate-700">{branch.city}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-700">{branch.contact}</td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-600">
                      {branch.enterDate}
                    </td>
                    <td className="max-w-xs truncate px-4 py-3 text-slate-600" title={branch.address}>
                      {branch.address}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditForm(branch)}
                          className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setPageError('');
                            setSuccessMessage('');
                            setConfirmDeleteCode(branch.branchCode);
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
