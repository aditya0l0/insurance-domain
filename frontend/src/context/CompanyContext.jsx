/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { fetchCompanyInfo } from '../api/companyApi';

export const DEFAULT_COMPANY_INFO = {
  companyId: 1,
  companyName: 'Real Life Creators India Limited',
  shortName: 'RL',
  tagline: 'Trusted Insurance & Investment Solutions Across India',
  headOfficeAddress: '4th Floor, Corporate Arcade, Nariman Point',
  city: 'Mumbai',
  state: 'Maharashtra',
  pincode: '400021',
  contactPhone: '+91-22-40012200',
  contactEmail: 'support@reallifecreators.in',
  websiteUrl: 'https://www.reallifecreators.in',
  cinNumber: 'U66010MH2012PLC234567',
  panNumber: 'AABCR1234F',
  footerText: '© 2026 Real Life Creators India Limited. All rights reserved.',
  updatedAt: null,
};

const FALLBACK_CONTEXT_VALUE = {
  company: DEFAULT_COMPANY_INFO,
  isLoading: false,
  error: null,
  refreshCompany: async () => DEFAULT_COMPANY_INFO,
  setCompany: () => {},
};

const CompanyContext = createContext(FALLBACK_CONTEXT_VALUE);

export function CompanyProvider({ children }) {
  const [company, setCompanyState] = useState(DEFAULT_COMPANY_INFO);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const setCompany = useCallback((nextCompany) => {
    if (!nextCompany) return;
    setCompanyState((prev) => ({
      ...prev,
      ...nextCompany,
    }));
    setError(null);
  }, []);

  const refreshCompany = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchCompanyInfo();
      setCompanyState((prev) => ({
        ...prev,
        ...data,
      }));
      return data;
    } catch (err) {
      setError(err?.message || 'Unable to load company branding profile.');
      return null;
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function loadInitialCompany() {
      setIsLoading(true);
      setError(null);
      try {
        const data = await fetchCompanyInfo();
        if (active && data) {
          setCompanyState((prev) => ({
            ...prev,
            ...data,
          }));
        }
      } catch (err) {
        if (active) {
          setError(err?.message || 'Unable to load company branding profile.');
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    }

    loadInitialCompany();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (company?.companyName) {
      document.title = company.companyName;
    }
  }, [company?.companyName]);

  const value = useMemo(
    () => ({
      company,
      isLoading,
      error,
      refreshCompany,
      setCompany,
    }),
    [company, isLoading, error, refreshCompany, setCompany]
  );

  return <CompanyContext.Provider value={value}>{children}</CompanyContext.Provider>;
}

export function useCompany() {
  return useContext(CompanyContext) || FALLBACK_CONTEXT_VALUE;
}

export default CompanyContext;
