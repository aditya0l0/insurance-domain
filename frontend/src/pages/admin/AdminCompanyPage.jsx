import { useEffect, useState } from 'react';
import { fetchCompanyInfo, updateCompanyInfo } from '../../api/companyApi';
import { useCompany } from '../../context/CompanyContext';

function mapCompanyToForm(data) {
  return {
    companyName: data?.companyName || '',
    shortName: data?.shortName || '',
    tagline: data?.tagline || '',
    headOfficeAddress: data?.headOfficeAddress || '',
    city: data?.city || '',
    state: data?.state || '',
    pincode: data?.pincode || '',
    contactPhone: data?.contactPhone || '',
    contactEmail: data?.contactEmail || '',
    websiteUrl: data?.websiteUrl || '',
    cinNumber: data?.cinNumber || '',
    panNumber: data?.panNumber || '',
    footerText: data?.footerText || '',
  };
}

function validateCompanyForm(form) {
  const errors = {};
  if (!form.companyName.trim()) errors.companyName = 'Company name is required.';
  if (!form.shortName.trim()) {
    errors.shortName = 'Short name / monogram is required.';
  } else if (form.shortName.trim().length > 10) {
    errors.shortName = 'Short name must be at most 10 characters.';
  }
  if (!form.tagline.trim()) errors.tagline = 'Tagline is required.';
  if (!form.headOfficeAddress.trim()) {
    errors.headOfficeAddress = 'Head office address is required.';
  }
  if (!form.city.trim()) errors.city = 'City is required.';
  if (!form.state.trim()) errors.state = 'State is required.';

  const pincode = form.pincode.trim();
  if (!pincode) {
    errors.pincode = 'Pincode is required.';
  } else if (!/^\d{6}$/.test(pincode)) {
    errors.pincode = 'Pincode must be exactly 6 digits.';
  }

  const phone = form.contactPhone.trim();
  if (!phone) {
    errors.contactPhone = 'Contact phone is required.';
  } else if (!/^[0-9+\-()\s]{7,20}$/.test(phone)) {
    errors.contactPhone = 'Contact phone must be 7 to 20 valid phone characters.';
  }

  const email = form.contactEmail.trim();
  if (!email) {
    errors.contactEmail = 'Contact email is required.';
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.contactEmail = 'Please enter a valid email address.';
  }

  if (!form.footerText.trim()) errors.footerText = 'Footer text is required.';
  return errors;
}

export default function AdminCompanyPage() {
  const { company, setCompany } = useCompany();
  const [form, setForm] = useState(() => mapCompanyToForm(company));
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  useEffect(() => {
    let active = true;
    async function loadProfile() {
      setLoading(true);
      setErrorMessage('');
      try {
        const data = await fetchCompanyInfo();
        if (active && data) {
          setForm(mapCompanyToForm(data));
          setCompany(data);
        }
      } catch (err) {
        if (active) {
          setErrorMessage(err?.message || 'Unable to load company profile.');
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }
    loadProfile();
    return () => {
      active = false;
    };
  }, [setCompany]);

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
    setErrorMessage('');
    setSuccessMessage('');

    const errors = validateCompanyForm(form);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setSaving(true);
    try {
      const payload = {
        companyName: form.companyName.trim(),
        shortName: form.shortName.trim(),
        tagline: form.tagline.trim(),
        headOfficeAddress: form.headOfficeAddress.trim(),
        city: form.city.trim(),
        state: form.state.trim(),
        pincode: form.pincode.trim(),
        contactPhone: form.contactPhone.trim(),
        contactEmail: form.contactEmail.trim(),
        websiteUrl: form.websiteUrl.trim() || null,
        cinNumber: form.cinNumber.trim() || null,
        panNumber: form.panNumber.trim() || null,
        footerText: form.footerText.trim(),
      };
      const updated = await updateCompanyInfo(payload);
      setCompany(updated);
      setForm(mapCompanyToForm(updated));
      setSuccessMessage('Company profile saved. Branding updated live across all portals.');
    } catch (err) {
      if (err?.fieldErrors) {
        setFieldErrors(err.fieldErrors);
      }
      setErrorMessage(err?.message || 'Unable to update company profile.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">Company Profile &amp; Branding</h1>
            <p className="mt-1 text-sm text-slate-600">
              Update corporate identity metadata. Changes immediately propagate to all public and role portals.
            </p>
          </div>
          <div className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
            <span className="flex h-8 min-w-8 items-center justify-center rounded-lg bg-indigo-600 px-2 text-xs font-bold text-white">
              {form.shortName || company.shortName}
            </span>
            <span className="text-xs font-semibold text-slate-700">
              {form.companyName || company.companyName}
            </span>
          </div>
        </div>

        {successMessage && (
          <div
            role="status"
            className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
          >
            {successMessage}
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
          >
            {errorMessage}
          </div>
        )}

        {loading ? (
          <div className="mt-6 py-8 text-center text-sm text-slate-500">
            Loading company profile...
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="mt-6 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="companyName" className="block text-sm font-medium text-slate-700">
                Company Name
              </label>
              <input
                id="companyName"
                type="text"
                value={form.companyName}
                onChange={(e) => handleFieldChange('companyName', e.target.value)}
                maxLength={100}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
              {fieldErrors.companyName && (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.companyName}</p>
              )}
            </div>

            <div>
              <label htmlFor="shortName" className="block text-sm font-medium text-slate-700">
                Short Name / Monogram
              </label>
              <input
                id="shortName"
                type="text"
                value={form.shortName}
                onChange={(e) => handleFieldChange('shortName', e.target.value)}
                maxLength={10}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
              {fieldErrors.shortName && (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.shortName}</p>
              )}
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="tagline" className="block text-sm font-medium text-slate-700">
                Corporate Tagline
              </label>
              <input
                id="tagline"
                type="text"
                value={form.tagline}
                onChange={(e) => handleFieldChange('tagline', e.target.value)}
                maxLength={150}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
              {fieldErrors.tagline && (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.tagline}</p>
              )}
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="headOfficeAddress" className="block text-sm font-medium text-slate-700">
                Head Office Address
              </label>
              <input
                id="headOfficeAddress"
                type="text"
                value={form.headOfficeAddress}
                onChange={(e) => handleFieldChange('headOfficeAddress', e.target.value)}
                maxLength={200}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
              {fieldErrors.headOfficeAddress && (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.headOfficeAddress}</p>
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
                maxLength={50}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
              {fieldErrors.city && <p className="mt-1 text-xs text-rose-600">{fieldErrors.city}</p>}
            </div>

            <div>
              <label htmlFor="state" className="block text-sm font-medium text-slate-700">
                State
              </label>
              <input
                id="state"
                type="text"
                value={form.state}
                onChange={(e) => handleFieldChange('state', e.target.value)}
                maxLength={50}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
              {fieldErrors.state && <p className="mt-1 text-xs text-rose-600">{fieldErrors.state}</p>}
            </div>

            <div>
              <label htmlFor="pincode" className="block text-sm font-medium text-slate-700">
                Pincode (6 digits)
              </label>
              <input
                id="pincode"
                type="text"
                inputMode="numeric"
                value={form.pincode}
                onChange={(e) => handleFieldChange('pincode', e.target.value)}
                maxLength={6}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
              {fieldErrors.pincode && (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.pincode}</p>
              )}
            </div>

            <div>
              <label htmlFor="contactPhone" className="block text-sm font-medium text-slate-700">
                Contact Phone
              </label>
              <input
                id="contactPhone"
                type="text"
                value={form.contactPhone}
                onChange={(e) => handleFieldChange('contactPhone', e.target.value)}
                maxLength={20}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
              {fieldErrors.contactPhone && (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.contactPhone}</p>
              )}
            </div>

            <div>
              <label htmlFor="contactEmail" className="block text-sm font-medium text-slate-700">
                Contact Email
              </label>
              <input
                id="contactEmail"
                type="email"
                value={form.contactEmail}
                onChange={(e) => handleFieldChange('contactEmail', e.target.value)}
                maxLength={80}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
              {fieldErrors.contactEmail && (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.contactEmail}</p>
              )}
            </div>

            <div>
              <label htmlFor="websiteUrl" className="block text-sm font-medium text-slate-700">
                Website URL (Optional)
              </label>
              <input
                id="websiteUrl"
                type="url"
                value={form.websiteUrl}
                onChange={(e) => handleFieldChange('websiteUrl', e.target.value)}
                maxLength={120}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
            </div>

            <div>
              <label htmlFor="cinNumber" className="block text-sm font-medium text-slate-700">
                CIN Number (Optional)
              </label>
              <input
                id="cinNumber"
                type="text"
                value={form.cinNumber}
                onChange={(e) => handleFieldChange('cinNumber', e.target.value)}
                maxLength={30}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono uppercase focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
            </div>

            <div>
              <label htmlFor="panNumber" className="block text-sm font-medium text-slate-700">
                PAN Number (Optional)
              </label>
              <input
                id="panNumber"
                type="text"
                value={form.panNumber}
                onChange={(e) => handleFieldChange('panNumber', e.target.value)}
                maxLength={15}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono uppercase focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="footerText" className="block text-sm font-medium text-slate-700">
                Footer Copyright Text
              </label>
              <input
                id="footerText"
                type="text"
                value={form.footerText}
                onChange={(e) => handleFieldChange('footerText', e.target.value)}
                maxLength={150}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
              {fieldErrors.footerText && (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.footerText}</p>
              )}
            </div>

            <div className="flex items-center justify-end gap-3 pt-2 sm:col-span-2">
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-60"
              >
                {saving ? 'Saving Profile...' : 'Save Company Profile'}
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
