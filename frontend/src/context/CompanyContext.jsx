/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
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

const LOADING_COMPANY_PLACEHOLDER = {
  companyId: 1,
  companyName: '',
  shortName: '…',
  tagline: '',
  headOfficeAddress: '',
  city: '',
  state: '',
  pincode: '',
  contactPhone: '',
  contactEmail: '',
  websiteUrl: '',
  cinNumber: '',
  panNumber: '',
  footerText: '',
  updatedAt: null,
};

const FALLBACK_CONTEXT_VALUE = {
  company: DEFAULT_COMPANY_INFO,
  isLoading: false,
  hasLoaded: true,
  error: null,
  refreshCompany: async () => DEFAULT_COMPANY_INFO,
  setCompany: () => {},
};

const CompanyContext = createContext(FALLBACK_CONTEXT_VALUE);

export function CompanyProvider({ children }) {
  const [resolvedCompany, setResolvedCompany] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState(null);
  const requestSeqRef = useRef(0);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const setCompany = useCallback((nextCompany) => {
    if (!nextCompany) return;
    requestSeqRef.current += 1;
    setResolvedCompany((prev) => ({
      ...(prev || DEFAULT_COMPANY_INFO),
      ...nextCompany,
    }));
    setError(null);
    setHasLoaded(true);
    setIsLoading(false);
  }, []);

  const refreshCompany = useCallback(async () => {
    const seq = ++requestSeqRef.current;
    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchCompanyInfo();
      if (!mountedRef.current || seq !== requestSeqRef.current) {
        return null;
      }
      const merged = {
        ...DEFAULT_COMPANY_INFO,
        ...data,
      };
      setResolvedCompany(merged);
      setHasLoaded(true);
      return merged;
    } catch (err) {
      if (!mountedRef.current || seq !== requestSeqRef.current) {
        return null;
      }
      setResolvedCompany((prev) => prev || DEFAULT_COMPANY_INFO);
      setError(err?.message || 'Unable to load company branding profile.');
      setHasLoaded(true);
      return null;
    } finally {
      if (mountedRef.current && seq === requestSeqRef.current) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    refreshCompany();
  }, [refreshCompany]);

  const company = resolvedCompany || LOADING_COMPANY_PLACEHOLDER;

  useEffect(() => {
    if (hasLoaded && company?.companyName) {
      document.title = company.companyName;
    }
  }, [hasLoaded, company?.companyName]);

  const value = useMemo(
    () => ({
      company,
      isLoading,
      hasLoaded,
      error,
      refreshCompany,
      setCompany,
    }),
    [company, isLoading, hasLoaded, error, refreshCompany, setCompany]
  );

  return <CompanyContext.Provider value={value}>{children}</CompanyContext.Provider>;
}

export function useCompany() {
  return useContext(CompanyContext) || FALLBACK_CONTEXT_VALUE;
}

export default CompanyContext;
