import { useCallback, useEffect, useRef, useState } from 'react';
import {
  createBranch,
  deleteBranch,
  listBranches,
  updateBranch,
} from '../../api/masterDataApi';
import AlertBanner from '../../components/ui/AlertBanner';
import ConfirmModal from '../../components/ui/ConfirmModal';
import FormField from '../../components/ui/FormField';
import { getLocalIsoDate } from '../../utils/localDate';

const PHONE_PATTERN = /^(?=(?:.*\d){7,})[0-9+\-()\s]{7,15}$/;

function createEmptyForm() {
  return {
    branchCode: '',
    branchName: '',
    enterDate: getLocalIsoDate(),
    address: '',
    city: '',
    contact: '',
  };
}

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
  } else if (!PHONE_PATTERN.test(contact)) {
    errors.contact = 'Contact must be 7 to 15 valid phone characters with at least 7 digits.';
  }
  return errors;
}

export default function AdminBranchesPage() {
  const [branches, setBranches] = useState([]);
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editingCode, setEditingCode] = useState(null);
  const [form, setForm] = useState(() => createEmptyForm());
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [confirmDeleteCode, setConfirmDeleteCode] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const abortRef = useRef(null);
  const requestSeqRef = useRef(0);

  const loadBranches = useCallback(async (searchTerm = '') => {
    if (abortRef.current) {
      abortRef.current.abort();
    }
    const controller = new AbortController();
    abortRef.current = controller;
    const seq = ++requestSeqRef.current;

    setLoading(true);
    setPageError('');
    try {
      const data = await listBranches(searchTerm, { signal: controller.signal });
      if (seq === requestSeqRef.current) {
        setBranches(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      if (err?.isCanceled) return;
      if (seq === requestSeqRef.current) {
        setPageError(err?.message || 'Unable to load branches.');
      }
    } finally {
      if (seq === requestSeqRef.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    loadBranches(appliedSearch);
    return () => {
      if (abortRef.current) {
        abortRef.current.abort();
      }
    };
  }, [appliedSearch, loadBranches]);

  function handleSearchSubmit(event) {
    event.preventDefault();
    const nextSearch = searchInput.trim();
    if (nextSearch === appliedSearch) {
      loadBranches(nextSearch);
    } else {
      setAppliedSearch(nextSearch);
    }
  }

  function handleClearSearch() {
    setSearchInput('');
    if (appliedSearch === '') {
      loadBranches('');
    } else {
      setAppliedSearch('');
    }
  }

  function openCreateForm() {
    setConfirmDeleteCode(null);
    setEditingCode(null);
    setForm(createEmptyForm());
    setFieldErrors({});
    setFormError('');
    setSuccessMessage('');
    setFormOpen(true);
  }

  function openEditForm(branch) {
    setConfirmDeleteCode(null);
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
    if (saving) return;
    setFormOpen(false);
    setEditingCode(null);
    setFieldErrors({});
    setFormError('');
  }

  function openDeleteModal(branchCode) {
    setFormOpen(false);
    setEditingCode(null);
    setPageError('');
    setSuccessMessage('');
    setConfirmDeleteCode(branchCode);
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
    if (saving) return;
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

      setFormOpen(false);
      setEditingCode(null);
      setFieldErrors({});
      setFormError('');
      await loadBranches(appliedSearch);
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
    if (!confirmDeleteCode || deleting) return;
    setDeleting(true);
    setPageError('');
    setSuccessMessage('');
    try {
      await deleteBranch(confirmDeleteCode);
      setSuccessMessage(`Branch ${confirmDeleteCode} deleted successfully.`);
      setConfirmDeleteCode(null);
      await loadBranches(appliedSearch);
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
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search by code, branch name, or city..."
            maxLength={60}
            className="w-full max-w-sm rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
          />
          <button
            type="submit"
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
          >
            Search
          </button>
          {(searchInput || appliedSearch) && (
            <button
              type="button"
              onClick={handleClearSearch}
              className="rounded-lg px-3 py-2 text-sm font-medium text-slate-500 hover:text-slate-700"
            >
              Clear
            </button>
          )}
        </form>

        <AlertBanner variant="success" message={successMessage} className="mt-4" />
        <AlertBanner variant="error" message={pageError} className="mt-4" />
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
              disabled={saving}
              className="text-sm font-medium text-slate-500 hover:text-slate-700 disabled:opacity-50"
            >
              Cancel
            </button>
          </div>

          <AlertBanner variant="error" message={formError} className="mb-4" />

          <form onSubmit={handleFormSubmit} noValidate className="grid gap-4 sm:grid-cols-2">
            <FormField id="branchCode" label="Branch Code" required error={fieldErrors.branchCode}>
              <input
                type="text"
                value={form.branchCode}
                disabled={Boolean(editingCode)}
                onChange={(e) => handleFieldChange('branchCode', e.target.value)}
                placeholder="e.g. BR002"
                maxLength={10}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase disabled:bg-slate-100 disabled:text-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
            </FormField>

            <FormField id="branchName" label="Branch Name" required error={fieldErrors.branchName}>
              <input
                type="text"
                value={form.branchName}
                onChange={(e) => handleFieldChange('branchName', e.target.value)}
                placeholder="e.g. Nagpur Regional Branch"
                maxLength={60}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
            </FormField>

            <FormField id="city" label="City" required error={fieldErrors.city}>
              <input
                type="text"
                value={form.city}
                onChange={(e) => handleFieldChange('city', e.target.value)}
                placeholder="e.g. Nagpur"
                maxLength={40}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
            </FormField>

            <FormField id="contact" label="Contact Number" required error={fieldErrors.contact}>
              <input
                type="text"
                value={form.contact}
                onChange={(e) => handleFieldChange('contact', e.target.value)}
                placeholder="e.g. 07122554400"
                maxLength={15}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
            </FormField>

            <FormField id="enterDate" label="Opening Date" required error={fieldErrors.enterDate}>
              <input
                type="date"
                value={form.enterDate}
                onChange={(e) => handleFieldChange('enterDate', e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
            </FormField>

            <FormField
              id="address"
              label="Address"
              required
              error={fieldErrors.address}
              className="sm:col-span-2"
            >
              <input
                type="text"
                value={form.address}
                onChange={(e) => handleFieldChange('address', e.target.value)}
                placeholder="Full branch street address"
                maxLength={150}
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
                {saving ? 'Saving...' : editingCode ? 'Save Changes' : 'Create Branch'}
              </button>
            </div>
          </form>
        </section>
      )}

      <ConfirmModal
        open={Boolean(confirmDeleteCode)}
        title={`Delete Branch ${confirmDeleteCode || ''}?`}
        description="Branches that still have wings or insurance plans assigned cannot be deleted until those dependent records are removed or reassigned."
        confirmLabel="Confirm Delete"
        busyLabel="Deleting..."
        busy={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setConfirmDeleteCode(null)}
      />

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th scope="col" className="px-4 py-3">
                  Code
                </th>
                <th scope="col" className="px-4 py-3">
                  Branch Name
                </th>
                <th scope="col" className="px-4 py-3">
                  City
                </th>
                <th scope="col" className="px-4 py-3">
                  Contact
                </th>
                <th scope="col" className="px-4 py-3">
                  Opening Date
                </th>
                <th scope="col" className="px-4 py-3">
                  Address
                </th>
                <th scope="col" className="px-4 py-3 text-right">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-sm text-slate-500">
                    <span role="status">Loading branches...</span>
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
                          aria-label={`Edit branch ${branch.branchCode}`}
                          className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => openDeleteModal(branch.branchCode)}
                          aria-label={`Delete branch ${branch.branchCode}`}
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
