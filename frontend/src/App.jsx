import { useEffect, useState, useCallback, useRef } from 'react';
import { getFilters, getStats } from './api';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import HomePage from './pages/HomePage';
import SearchResultsPage from './pages/SearchResultsPage';
import CompanyDetailsPage from './pages/CompanyDetailsPage';

function parseLocation() {
  const path = window.location.pathname;
  const params = new URLSearchParams(window.location.search);

  if (path.startsWith('/company/')) {
    return {
      page: 'details',
      cin: decodeURIComponent(path.slice('/company/'.length)),
      query: '',
      field: 'ALL',
      status: 'ALL',
      state: 'ALL',
    };
  }

  if (path === '/search') {
    const rawPage = Number(params.get('page'));
    return {
      page: 'search',
      cin: '',
      query: params.get('q') || '',
      field: params.get('match') || 'ALL',
      status: params.get('status') || 'ALL',
      state: params.get('state') || 'ALL',
      resultPage: Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1,
    };
  }

  return {
    page: 'home',
    cin: '',
    query: '',
    field: 'ALL',
    status: 'ALL',
    state: 'ALL',
    resultPage: 1,
  };
}

function buildSearchURL({ query, field, status, state, page = 1 }) {
  const params = new URLSearchParams();
  if (query) params.set('q', query);
  if (field && field !== 'ALL') params.set('match', field);
  if (status && status !== 'ALL') params.set('status', status);
  if (state && state !== 'ALL') params.set('state', state);
  if (page && page > 1) params.set('page', String(page));
  const qs = params.toString();
  return qs ? `/search?${qs}` : '/search';
}

export default function App() {
  const [route, setRoute] = useState(parseLocation);
  const [filters, setFilters] = useState({ statuses: [], states: [] });
  const [stats, setStats] = useState(null);
  const lastSearchUrlRef = useRef('/search');

  useEffect(() => {
    const onPopState = () => setRoute(parseLocation());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Load filter options & stats once from API client
  useEffect(() => {
    Promise.all([getFilters(), getStats()])
      .then(([filterData, statsData]) => {
        setFilters({
          statuses: filterData.statuses || [],
          states: filterData.states || [],
        });
        setStats(statsData);
      })
      .catch(() => {
        // Non-fatal; individual pages display errors if backend is unreachable
      });
  }, []);

  const navigate = useCallback((url) => {
    if (url.startsWith('/search')) {
      lastSearchUrlRef.current = url;
    }
    window.history.pushState({}, '', url);
    setRoute(parseLocation());
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const handleSearch = useCallback(
    ({ query, field = 'ALL', status = 'ALL', state = 'ALL', page = 1 }) => {
      navigate(buildSearchURL({ query, field, status, state, page }));
    },
    [navigate]
  );

  const handleSelectCompany = useCallback(
    (cin) => {
      navigate(`/company/${encodeURIComponent(cin)}`);
    },
    [navigate]
  );

  return (
    <div className="flex min-h-screen flex-col bg-white text-slate-900">
      <Navbar
        activePage={route.page === 'details' ? 'search' : route.page}
        onNavigate={navigate}
      />

      {route.page === 'home' && <HomePage stats={stats} onSearch={handleSearch} />}

      {route.page === 'search' && (
        <SearchResultsPage
          query={route.query}
          field={route.field}
          status={route.status}
          stateFilter={route.state}
          page={route.resultPage}
          filters={filters}
          stats={stats}
          onUpdateParams={handleSearch}
          onSelectCompany={handleSelectCompany}
          onResetHome={() => navigate('/')}
        />
      )}

      {route.page === 'details' && (
        <CompanyDetailsPage
          cin={route.cin}
          onBack={() => navigate(lastSearchUrlRef.current || '/search')}
          onSelectCompany={handleSelectCompany}
        />
      )}

      <Footer />
    </div>
  );
}
