import { useEffect, useState } from 'react';
import { updateCompanyInfo } from '../../api/companyApi';
import AlertBanner from '../../components/ui/AlertBanner';
import FormField from '../../components/ui/FormField';
import { useCompany } from '../../context/CompanyContext';
import { isValidHttpUrl, safeExternalUrl } from '../../utils/url';

const COMPANY_PHONE_PATTERN = /^(?=(?:.*\d){7,})[0-9+\-()\s]{7,20}$/;
const EMAIL_PATTERN = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
const PAN_PATTERN = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
const CIN_PATTERN = /^[LU][0-9]{5}[A-Z]{2}[0-9]{4}[A-Z]{3}[0-9]{6}$/;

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
  } else if (!COMPANY_PHONE_PATTERN.test(phone)) {
    errors.contactPhone = 'Contact phone must be 7 to 20 valid phone characters with at least 7 digits.';
  }

  const email = form.contactEmail.trim();
  if (!email) {
    errors.contactEmail = 'Contact email is required.';
  } else if (!EMAIL_PATTERN.test(email)) {
    errors.contactEmail = 'Please enter a valid email address with a domain.';
  }

  const website = form.websiteUrl.trim();
  if (website && !isValidHttpUrl(website)) {
    errors.websiteUrl = 'Website URL must be a valid http:// or https:// URL.';
  }

  const cin = form.cinNumber.trim().toUpperCase();
  if (cin && !CIN_PATTERN.test(cin)) {
    errors.cinNumber = 'CIN number must follow valid 21-character Indian CIN format.';
  }

  const pan = form.panNumber.trim().toUpperCase();
  if (pan && !PAN_PATTERN.test(pan)) {
    errors.panNumber = 'PAN number must follow valid 10-character Indian PAN format.';
  }

  if (!form.footerText.trim()) errors.footerText = 'Footer text is required.';
  return errors;
}

export default function AdminCompanyPage() {
  const {
    company,
    isLoading: companyLoading,
    hasLoaded,
    error: companyError,
    refreshCompany,
    setCompany,
  } = useCompany();

  const [form, setForm] = useState(() => mapCompanyToForm(company));
  const [formReady, setFormReady] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [saving, setSaving] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  useEffect(() => {
    if (!hasLoaded) return;
    if (companyError && !formReady) {
      setLoadFailed(true);
      setErrorMessage(companyError);
      return;
    }
    if (!companyError && !formReady) {
      setForm(mapCompanyToForm(company));
      setFormReady(true);
      setLoadFailed(false);
      setErrorMessage('');
    }
  }, [hasLoaded, companyError, company, formReady]);

  async function handleRetryLoad() {
    if (retrying) return;
    setRetrying(true);
    setErrorMessage('');
    const data = await refreshCompany();
    if (data) {
      setForm(mapCompanyToForm(data));
      setFormReady(true);
      setLoadFailed(false);
    } else {
      setLoadFailed(true);
    }
    setRetrying(false);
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
    if (saving || loadFailed) return;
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
        cinNumber: form.cinNumber.trim().toUpperCase() || null,
        panNumber: form.panNumber.trim().toUpperCase() || null,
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

  const safeWebsite = safeExternalUrl(form.websiteUrl);
  const isInitialLoading = (!hasLoaded && companyLoading) || retrying;

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Company Profile &amp; Branding
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Update corporate identity metadata. Changes immediately propagate to all public and role portals.
            </p>
          </div>
          {!loadFailed && hasLoaded && (
            <div className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
              <span className="flex h-8 min-w-8 shrink-0 items-center justify-center whitespace-nowrap rounded-lg bg-indigo-600 px-2 text-xs font-bold text-white">
                {form.shortName || company.shortName}
              </span>
              <span className="text-xs font-semibold text-slate-700">
                {form.companyName || company.companyName}
              </span>
            </div>
          )}
        </div>

        <AlertBanner variant="success" message={successMessage} className="mt-4" />

        {loadFailed ? (
          <AlertBanner
            variant="error"
            message={
              errorMessage ||
              companyError ||
              'Unable to load the current company profile. Saving is disabled to protect existing records.'
            }
            actionLabel={retrying ? 'Retrying...' : 'Retry'}
            onAction={handleRetryLoad}
            className="mt-4"
          />
        ) : (
          <AlertBanner variant="error" message={errorMessage} className="mt-4" />
        )}

        {isInitialLoading ? (
          <div role="status" className="mt-6 py-8 text-center text-sm text-slate-500">
            Loading company profile...
          </div>
        ) : loadFailed ? (
          <div className="mt-6 rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-600">
            Company profile editing is paused until the live configuration loads successfully.
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="mt-6 grid gap-4 sm:grid-cols-2">
            <FormField
              id="companyName"
              label="Company Name"
              required
              error={fieldErrors.companyName}
            >
              <input
                type="text"
                value={form.companyName}
                onChange={(e) => handleFieldChange('companyName', e.target.value)}
                maxLength={100}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
            </FormField>

            <FormField
              id="shortName"
              label="Short Name / Monogram"
              required
              error={fieldErrors.shortName}
            >
              <input
                type="text"
                value={form.shortName}
                onChange={(e) => handleFieldChange('shortName', e.target.value)}
                maxLength={10}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
            </FormField>

            <FormField
              id="tagline"
              label="Corporate Tagline"
              required
              error={fieldErrors.tagline}
              className="sm:col-span-2"
            >
              <input
                type="text"
                value={form.tagline}
                onChange={(e) => handleFieldChange('tagline', e.target.value)}
                maxLength={150}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
            </FormField>

            <FormField
              id="headOfficeAddress"
              label="Head Office Address"
              required
              error={fieldErrors.headOfficeAddress}
              className="sm:col-span-2"
            >
              <input
                type="text"
                value={form.headOfficeAddress}
                onChange={(e) => handleFieldChange('headOfficeAddress', e.target.value)}
                maxLength={200}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
            </FormField>

            <FormField id="city" label="City" required error={fieldErrors.city}>
              <input
                type="text"
                value={form.city}
                onChange={(e) => handleFieldChange('city', e.target.value)}
                maxLength={50}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
            </FormField>

            <FormField id="state" label="State" required error={fieldErrors.state}>
              <input
                type="text"
                value={form.state}
                onChange={(e) => handleFieldChange('state', e.target.value)}
                maxLength={50}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
            </FormField>

            <FormField
              id="pincode"
              label="Pincode (6 digits)"
              required
              error={fieldErrors.pincode}
            >
              <input
                type="text"
                inputMode="numeric"
                value={form.pincode}
                onChange={(e) => handleFieldChange('pincode', e.target.value)}
                maxLength={6}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
            </FormField>

            <FormField
              id="contactPhone"
              label="Contact Phone"
              required
              error={fieldErrors.contactPhone}
            >
              <input
                type="text"
                value={form.contactPhone}
                onChange={(e) => handleFieldChange('contactPhone', e.target.value)}
                maxLength={20}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
            </FormField>

            <FormField
              id="contactEmail"
              label="Contact Email"
              required
              error={fieldErrors.contactEmail}
            >
              <input
                type="email"
                value={form.contactEmail}
                onChange={(e) => handleFieldChange('contactEmail', e.target.value)}
                maxLength={80}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
            </FormField>

            <FormField
              id="websiteUrl"
              label="Website URL (Optional)"
              error={fieldErrors.websiteUrl}
              hint={
                safeWebsite ? (
                  <>
                    Preview:{' '}
                    <a
                      href={safeWebsite}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-medium text-indigo-600 underline hover:text-indigo-700"
                    >
                      {safeWebsite}
                    </a>
                  </>
                ) : (
                  'Must begin with http:// or https://'
                )
              }
            >
              <input
                type="url"
                value={form.websiteUrl}
                onChange={(e) => handleFieldChange('websiteUrl', e.target.value)}
                placeholder="https://www.example.com"
                maxLength={120}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
            </FormField>

            <FormField
              id="cinNumber"
              label="CIN Number (Optional)"
              error={fieldErrors.cinNumber}
            >
              <input
                type="text"
                value={form.cinNumber}
                onChange={(e) => handleFieldChange('cinNumber', e.target.value)}
                placeholder="e.g. U66010MH2012PLC234567"
                maxLength={30}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono uppercase focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
            </FormField>

            <FormField
              id="panNumber"
              label="PAN Number (Optional)"
              error={fieldErrors.panNumber}
            >
              <input
                type="text"
                value={form.panNumber}
                onChange={(e) => handleFieldChange('panNumber', e.target.value)}
                placeholder="e.g. AABCR1234F"
                maxLength={15}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono uppercase focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
            </FormField>

            <FormField
              id="footerText"
              label="Footer Copyright Text"
              required
              error={fieldErrors.footerText}
              className="sm:col-span-2"
            >
              <input
                type="text"
                value={form.footerText}
                onChange={(e) => handleFieldChange('footerText', e.target.value)}
                maxLength={150}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
            </FormField>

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
