import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowRight, Menu, X, RotateCcw } from 'lucide-react';
import type {
  AuthUser,
  ComputationResult,
  DatasetRecord,
  HistoryEntry,
  SavedComputation,
  UserPreferences,
} from './types/computation';
import { runComputationAsync } from './services/computation/computationClient';
import { DEFAULT_PREFERENCES, localWorkspaceStore } from './services/storage/indexedDbStore';
import { cloudPersistenceAdapter } from './services/auth/cloudPersistenceAdapter';
import { EquationToolbar } from './components/mathematics/EquationToolbar';
import { ComputationResultView } from './components/mathematics/ComputationResultView';
import { ExploreCatalogView } from './features/explore/ExploreCatalogView';
import { GraphingStudioView } from './features/graphing/GraphingStudioView';
import { DatasetsView } from './features/datasets/DatasetsView';
import { WorkspaceView } from './features/workspace/WorkspaceView';
import { SettingsAccountView } from './features/settings/SettingsAccountView';

type AppSection = 'compute' | 'explore' | 'graphing' | 'datasets' | 'workspace' | 'settings';

const EXAMPLE_QUERIES = [
  'derivative of x^3 + 2x',
  'convert 75 miles per hour to meters per second',
  'standard deviation of 12, 15, 17, 18, 20',
  'plot sin(x) and cos(x) on the same graph',
  'solve x + y = 10 and 2x - y = 5',
  'eigenvalues of [[4, 1], [2, 3]]',
  'balance Fe + O2 -> Fe2O3',
  'integrate sin(x) from 0 to pi',
];

const AUTOCOMPLETE_SUGGESTIONS = [
  'derivative of ',
  'integrate  from 0 to 1',
  'limit of sin(x)/x as x -> 0',
  'solve ',
  'factor ',
  'expand ',
  'eigenvalues of [[4, 1], [2, 3]]',
  'determinant of [[2, 5], [1, 3]]',
  'standard deviation of ',
  'linear regression (1,2), (2,4), (3,5)',
  'convert 75 miles per hour to meters per second',
  'molar mass of C6H12O6',
  'balance Fe + O2 -> Fe2O3',
  'ohms law V = 12 R = 4',
  'kinetic energy m = 5 v = 12',
  'plot sin(x) and cos(x)',
  'plot3d sin(sqrt(x^2 + y^2))',
];

export default function App() {
  const [section, setSection] = useState<AppSection>('compute');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [query, setQuery] = useState('');
  const [computing, setComputing] = useState(false);
  const [activeResult, setActiveResult] = useState<ComputationResult | null>(null);
  const [workerError, setWorkerError] = useState<string | null>(null);

  const [preferences, setPreferences] = useState<UserPreferences>(DEFAULT_PREFERENCES);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [saved, setSaved] = useState<SavedComputation[]>([]);
  const [datasets, setDatasets] = useState<DatasetRecord[]>([]);
  const [user, setUser] = useState<AuthUser | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const cloudConfigured = cloudPersistenceAdapter.isConfigured();

  // Initialize local persistence & optional Firebase auth listener
  useEffect(() => {
    let mounted = true;
    Promise.all([
      localWorkspaceStore.getPreferences(),
      localWorkspaceStore.listHistory(),
      localWorkspaceStore.listSaved(),
      localWorkspaceStore.listDatasets(),
    ]).then(([prefs, hist, sav, dsets]) => {
      if (!mounted) return;
      setPreferences(prefs);
      setHistory(hist);
      setSaved(sav);
      setDatasets(dsets);
    });

    const unsub = cloudPersistenceAdapter.subscribeAuth((authUser) => {
      if (mounted) setUser(authUser);
    });

    return () => {
      mounted = false;
      unsub();
    };
  }, []);

  // Sync dark/light class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (preferences.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [preferences.theme]);

  const handleUpdatePreferences = (next: UserPreferences) => {
    setPreferences(next);
    localWorkspaceStore.savePreferences(next).catch(() => {});
  };

  const executeQuery = async (targetQuery: string) => {
    const trimmed = targetQuery.trim();
    if (!trimmed) return;

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setQuery(targetQuery);
    setSection('compute');
    setComputing(true);
    setWorkerError(null);

    try {
      const result = await runComputationAsync(
        trimmed,
        {
          angleUnit: preferences.angleUnit,
          precision: preferences.precision,
          measurementSystem: preferences.measurementSystem,
          locale: preferences.locale,
        },
        controller.signal
      );

      setActiveResult(result);

      if (result.status === 'success') {
        const entry: HistoryEntry = {
          id: result.id,
          query: result.query,
          domain: result.domain,
          operation: result.operation,
          summaryResult: result.exactResult ?? result.approximateResult ?? result.operation,
          status: result.status,
          timestamp: result.timestamp,
          result,
        };
        setHistory((prev) => [entry, ...prev.filter((p) => p.id !== entry.id)].slice(0, 200));
        localWorkspaceStore.addHistory(entry).catch(() => {});
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      setWorkerError(err instanceof Error ? err.message : 'Computation failed.');
    } finally {
      setComputing(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    executeQuery(query);
  };

  const handleInsertSnippet = (snippet: string) => {
    const el = inputRef.current;
    if (!el) {
      setQuery((q) => q + snippet);
      return;
    }
    const start = el.selectionStart ?? query.length;
    const end = el.selectionEnd ?? query.length;
    const next = query.slice(0, start) + snippet + query.slice(end);
    setQuery(next);
    requestAnimationFrame(() => {
      el.focus();
      const cursor = snippet.endsWith('()') ? start + snippet.length - 1 : start + snippet.length;
      el.setSelectionRange(cursor, cursor);
    });
  };

  const handleSaveResult = (res: ComputationResult) => {
    const existing = saved.find((s) => s.result.id === res.id);
    if (existing) return;
    const item: SavedComputation = {
      id: crypto.randomUUID(),
      title: `${res.operation}: ${res.query.slice(0, 40)}`,
      collection: res.domain,
      favorite: false,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      result: res,
    };
    setSaved((prev) => [item, ...prev]);
    localWorkspaceStore.saveComputation(item).catch(() => {});
  };

  const handleReopen = (entry: HistoryEntry | SavedComputation) => {
    setQuery(entry.result.query);
    setActiveResult(entry.result);
    setSection('compute');
  };

  const matchingSuggestions =
    query.trim().length >= 2 && query.trim().length < 28
      ? AUTOCOMPLETE_SUGGESTIONS.filter(
          (s) => s.toLowerCase().includes(query.toLowerCase()) && s.toLowerCase() !== query.toLowerCase()
        ).slice(0, 4)
      : [];

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] dark:bg-[#07090E] text-slate-900 dark:text-slate-100">
      {/* Strict 3-Zone Top Bar */}
      <header className="border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-[#07090E]/95 backdrop-blur-sm sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single wordmark */}
          <button
            type="button"
            onClick={() => setSection('compute')}
            className="text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            AxiomLab
          </button>

          {/* Zone 2: 5 concise single-line nav links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium" aria-label="Primary navigation">
            {(
              [
                { id: 'compute', label: 'Compute' },
                { id: 'explore', label: 'Explore' },
                { id: 'graphing', label: 'Graphing' },
                { id: 'datasets', label: 'Datasets' },
                { id: 'workspace', label: 'Workspace' },
              ] as const
            ).map((nav) => (
              <button
                key={nav.id}
                type="button"
                onClick={() => setSection(nav.id)}
                className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer py-1 border-b-2 ${
                  section === nav.id
                    ? 'border-cyan-500 text-slate-900 dark:text-white'
                    : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {nav.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setSection('settings')}
              className={`hidden md:inline-flex px-4 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                section === 'settings'
                  ? 'bg-cyan-600 text-white'
                  : 'bg-slate-900 dark:bg-slate-800 text-white hover:bg-cyan-600'
              }`}
            >
              Settings
            </button>

            <button
              type="button"
              aria-label="Toggle navigation menu"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="md:hidden p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile navigation drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 dark:border-slate-800 px-4 py-3 space-y-1 bg-white dark:bg-[#0B0F17]">
            {(
              [
                { id: 'compute', label: 'Compute' },
                { id: 'explore', label: 'Explore' },
                { id: 'graphing', label: 'Graphing' },
                { id: 'datasets', label: 'Datasets' },
                { id: 'workspace', label: 'Workspace' },
                { id: 'settings', label: 'Settings' },
              ] as const
            ).map((nav) => (
              <button
                key={nav.id}
                type="button"
                onClick={() => {
                  setSection(nav.id);
                  setMobileMenuOpen(false);
                }}
                className={`block w-full text-left px-3 py-2.5 text-sm font-medium rounded-lg ${
                  section === nav.id
                    ? 'bg-cyan-600/10 text-cyan-700 dark:text-cyan-300'
                    : 'text-slate-700 dark:text-slate-300'
                }`}
              >
                {nav.label}
              </button>
            ))}
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 md:py-10">
        {section === 'compute' && (
          <div className="space-y-8">
            {/* Hero / Central Computational Input */}
            <section className="max-w-4xl mx-auto space-y-5">
              {!activeResult && (
                <div className="space-y-2 text-center sm:text-left">
                  <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white text-balance">
                    Deterministic Mathematical &amp; Scientific Computation
                  </h1>
                  <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 max-w-2xl">
                    Evaluate arbitrary-precision arithmetic, symbolic calculus, linear algebra, statistics, unit conversions, physics, chemistry, and interactive plots directly in your workspace.
                  </p>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-3">
                <div className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111827] p-2 focus-within:border-cyan-500 transition-colors">
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                    <input
                      ref={inputRef}
                      type="text"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape' && computing) {
                          abortRef.current?.abort();
                        }
                      }}
                      placeholder="Enter an expression, equation, unit conversion, or scientific query..."
                      aria-label="Computational query input"
                      className="flex-1 px-3 py-2.5 text-base font-mono bg-transparent text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none min-w-0"
                    />

                    <div className="flex items-center justify-end gap-2 shrink-0 px-1 sm:px-0">
                      {query && (
                        <button
                          type="button"
                          onClick={() => {
                            setQuery('');
                            inputRef.current?.focus();
                          }}
                          aria-label="Clear query"
                          className="p-2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}

                      {computing ? (
                        <button
                          type="button"
                          onClick={() => abortRef.current?.abort()}
                          className="px-4 py-2.5 text-xs font-semibold rounded-lg bg-rose-600 hover:bg-rose-500 text-white cursor-pointer whitespace-nowrap"
                        >
                          Cancel
                        </button>
                      ) : (
                        <button
                          type="submit"
                          disabled={!query.trim()}
                          className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-semibold rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <span>Compute</span>
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Autocomplete Suggestions */}
                {matchingSuggestions.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    <span className="text-slate-500 dark:text-slate-400">Suggestions:</span>
                    {matchingSuggestions.map((sug) => (
                      <button
                        key={sug}
                        type="button"
                        onClick={() => {
                          setQuery(sug);
                          inputRef.current?.focus();
                        }}
                        className="px-2.5 py-1 font-mono rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-300 hover:border-cyan-500 cursor-pointer"
                      >
                        {sug}
                      </button>
                    ))}
                  </div>
                )}

                <EquationToolbar onInsert={handleInsertSnippet} />
              </form>

              {/* Workspace Quick Controls */}
              <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400 pt-1">
                <div className="flex items-center gap-3">
                  <span>
                    Angle Mode:{' '}
                    <button
                      type="button"
                      onClick={() =>
                        handleUpdatePreferences({
                          ...preferences,
                          angleUnit: preferences.angleUnit === 'rad' ? 'deg' : 'rad',
                        })
                      }
                      className="font-mono font-semibold text-cyan-700 dark:text-cyan-400 hover:underline cursor-pointer uppercase"
                    >
                      {preferences.angleUnit}
                    </button>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">Precision: {preferences.precision} sig figs</span>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={() =>
                      handleUpdatePreferences({
                        ...preferences,
                        theme: preferences.theme === 'dark' ? 'light' : 'dark',
                      })
                    }
                    className="hover:text-slate-900 dark:hover:text-white cursor-pointer"
                  >
                    Switch to {preferences.theme === 'dark' ? 'Light' : 'Dark'} theme
                  </button>
                </div>

                {activeResult && (
                  <button
                    type="button"
                    onClick={() => setActiveResult(null)}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Reset view
                  </button>
                )}
              </div>
            </section>

            {workerError && (
              <div className="max-w-4xl mx-auto p-4 rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 text-sm text-rose-700 dark:text-rose-300">
                {workerError}
              </div>
            )}

            {/* Active Computation Result */}
            {activeResult && (
              <div className="max-w-4xl mx-auto">
                <ComputationResultView
                  result={activeResult}
                  theme={preferences.theme}
                  enableAiExplanations={preferences.enableAiExplanations}
                  isSaved={saved.some((s) => s.result.id === activeResult.id)}
                  onSaveResult={handleSaveResult}
                  onRunRelatedQuery={executeQuery}
                />
              </div>
            )}

            {/* Examples & Recent Computations */}
            {!activeResult && (
              <div className="max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
                <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-3">
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Example Queries
                  </h2>
                  <div className="space-y-1.5">
                    {EXAMPLE_QUERIES.map((ex) => (
                      <button
                        key={ex}
                        type="button"
                        onClick={() => executeQuery(ex)}
                        className="w-full flex items-center justify-between gap-2 px-3 py-2 text-left text-xs font-mono rounded-lg bg-slate-50 dark:bg-[#0B0F17] text-slate-700 dark:text-slate-300 hover:text-cyan-700 dark:hover:text-cyan-300 transition-colors cursor-pointer"
                      >
                        <span className="truncate">{ex}</span>
                        <ArrowRight className="w-3.5 h-3.5 shrink-0 opacity-50" />
                      </button>
                    ))}
                  </div>
                </section>

                <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                      Recent Calculations
                    </h2>
                    {history.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setSection('workspace')}
                        className="text-xs text-cyan-600 dark:text-cyan-400 hover:underline cursor-pointer"
                      >
                        View all
                      </button>
                    )}
                  </div>

                  {history.length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400 py-6">
                      Your recent computations will appear here automatically and persist locally in IndexedDB.
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      {history.slice(0, 6).map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleReopen(item)}
                          className="w-full text-left px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0B0F17] hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors cursor-pointer"
                        >
                          <div className="text-xs font-mono text-slate-800 dark:text-slate-200 truncate">{item.query}</div>
                          <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                            ⇒ {item.summaryResult}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            )}
          </div>
        )}

        {section === 'explore' && <ExploreCatalogView onSelectQuery={executeQuery} />}
        {section === 'graphing' && (
          <GraphingStudioView
            theme={preferences.theme}
            options={{
              angleUnit: preferences.angleUnit,
              precision: preferences.precision,
              measurementSystem: preferences.measurementSystem,
              locale: preferences.locale,
            }}
          />
        )}
        {section === 'datasets' && (
          <DatasetsView
            datasets={datasets}
            theme={preferences.theme}
            onAddDataset={(ds) => {
              setDatasets((prev) => [ds, ...prev]);
              localWorkspaceStore.saveDataset(ds).catch(() => {});
            }}
            onDeleteDataset={(id) => {
              setDatasets((prev) => prev.filter((d) => d.id !== id));
              localWorkspaceStore.removeDataset(id).catch(() => {});
            }}
          />
        )}
        {section === 'workspace' && (
          <WorkspaceView
            history={history}
            saved={saved}
            user={user}
            cloudConfigured={cloudConfigured}
            onReopenResult={handleReopen}
            onDeleteHistory={(id) => {
              setHistory((prev) => prev.filter((h) => h.id !== id));
              localWorkspaceStore.removeHistory(id).catch(() => {});
            }}
            onClearHistory={() => {
              setHistory([]);
              localWorkspaceStore.clearHistory().catch(() => {});
            }}
            onUpdateSaved={(item) => {
              setSaved((prev) => prev.map((s) => (s.id === item.id ? item : s)));
              localWorkspaceStore.saveComputation(item).catch(() => {});
            }}
            onDeleteSaved={(id) => {
              setSaved((prev) => prev.filter((s) => s.id !== id));
              localWorkspaceStore.removeSaved(id).catch(() => {});
            }}
            onSyncToCloud={async () => {
              if (!user) throw new Error('Sign in first to sync.');
              await cloudPersistenceAdapter.syncSavedToCloud(user.uid, saved);
            }}
          />
        )}
        {section === 'settings' && (
          <SettingsAccountView
            preferences={preferences}
            onUpdatePreferences={handleUpdatePreferences}
            user={user}
            cloudConfigured={cloudConfigured}
          />
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800 py-5 px-4 sm:px-6 text-xs text-slate-500 dark:text-slate-400">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>AxiomLab — Local-First Computational Knowledge Engine</span>
          <span>Deterministic engine powered by Decimal.js, Math.js, KaTeX &amp; Plotly</span>
        </div>
      </footer>
    </div>
  );
}
