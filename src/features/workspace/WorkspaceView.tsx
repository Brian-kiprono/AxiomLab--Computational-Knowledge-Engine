import { useState } from 'react';
import { Star, Trash2, ArrowUpRight, Search, CloudUpload } from 'lucide-react';
import type { AuthUser, HistoryEntry, SavedComputation } from '../../types/computation';

interface WorkspaceViewProps {
  history: HistoryEntry[];
  saved: SavedComputation[];
  user: AuthUser | null;
  cloudConfigured: boolean;
  onReopenResult: (entry: HistoryEntry | SavedComputation) => void;
  onDeleteHistory: (id: string) => void;
  onClearHistory: () => void;
  onUpdateSaved: (item: SavedComputation) => void;
  onDeleteSaved: (id: string) => void;
  onSyncToCloud: () => Promise<void>;
}

export function WorkspaceView({
  history,
  saved,
  user,
  cloudConfigured,
  onReopenResult,
  onDeleteHistory,
  onClearHistory,
  onUpdateSaved,
  onDeleteSaved,
  onSyncToCloud,
}: WorkspaceViewProps) {
  const [tab, setTab] = useState<'history' | 'saved'>('history');
  const [search, setSearch] = useState('');
  const [domainFilter, setDomainFilter] = useState('all');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [syncMessage, setSyncMessage] = useState<string | null>(null);

  const domains = ['all', 'arithmetic', 'algebra', 'calculus', 'linear-algebra', 'statistics', 'probability', 'units', 'physics', 'chemistry', 'engineering', 'graphing'];

  const filteredHistory = history.filter((item) => {
    const matchesSearch =
      !search.trim() ||
      item.query.toLowerCase().includes(search.toLowerCase()) ||
      item.operation.toLowerCase().includes(search.toLowerCase());
    const matchesDomain = domainFilter === 'all' || item.domain === domainFilter;
    return matchesSearch && matchesDomain;
  });

  const filteredSaved = saved.filter((item) => {
    const matchesSearch =
      !search.trim() ||
      item.title.toLowerCase().includes(search.toLowerCase()) ||
      item.result.query.toLowerCase().includes(search.toLowerCase());
    const matchesDomain = domainFilter === 'all' || item.result.domain === domainFilter;
    return matchesSearch && matchesDomain;
  });

  const handleSync = async () => {
    setSyncMessage(null);
    try {
      await onSyncToCloud();
      setSyncMessage('Local saved computations synchronized to cloud.');
    } catch (err) {
      setSyncMessage(err instanceof Error ? err.message : 'Cloud sync failed.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Computation Workspace
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Local IndexedDB history and saved calculations ({user ? `Signed in as ${user.email}` : 'Guest mode — stored locally in browser'}).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {cloudConfigured && user && (
            <button
              type="button"
              onClick={handleSync}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-cyan-500/60 text-cyan-700 dark:text-cyan-300 hover:bg-cyan-500/10 cursor-pointer"
            >
              <CloudUpload className="w-3.5 h-3.5" />
              Sync local to cloud
            </button>
          )}
          <div className="inline-flex items-center p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setTab('history')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                tab === 'history'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              History ({history.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('saved')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                tab === 'saved'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Saved ({saved.length})
            </button>
          </div>
        </div>
      </div>

      {syncMessage && (
        <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#111827] text-xs text-slate-700 dark:text-slate-300">
          {syncMessage}
        </div>
      )}

      {/* Search & Domain Filter */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search queries or operations..."
            className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-cyan-500"
          />
        </div>

        <div className="flex items-center gap-2">
          <select
            value={domainFilter}
            onChange={(e) => setDomainFilter(e.target.value)}
            aria-label="Filter by domain"
            className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-200"
          >
            {domains.map((d) => (
              <option key={d} value={d}>
                {d === 'all' ? 'All Domains' : d.replace('-', ' ')}
              </option>
            ))}
          </select>

          {tab === 'history' && history.length > 0 && (
            <button
              type="button"
              onClick={onClearHistory}
              className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-800 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
            >
              Clear history
            </button>
          )}
        </div>
      </div>

      {tab === 'history' && (
        filteredHistory.length === 0 ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-10 text-center text-sm text-slate-500 dark:text-slate-400">
            No matching computation history entries.
          </div>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
            {filteredHistory.map((item) => (
              <div key={item.id} className="p-4 flex items-center justify-between gap-4 hover:bg-slate-50 dark:hover:bg-slate-800/30">
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="capitalize text-cyan-700 dark:text-cyan-400">{item.domain.replace('-', ' ')}</span>
                    <span aria-hidden="true">·</span>
                    <span>{item.operation}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{new Date(item.timestamp).toLocaleString()}</span>
                  </div>
                  <p className="text-sm font-mono text-slate-900 dark:text-slate-100 truncate">{item.query}</p>
                  <p className="text-xs font-mono text-slate-600 dark:text-slate-400 truncate">⇒ {item.summaryResult}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onReopenResult(item)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-cyan-500 cursor-pointer"
                  >
                    <span>Open</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Delete history entry"
                    onClick={() => onDeleteHistory(item.id)}
                    className="p-1.5 text-slate-400 hover:text-rose-500 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {tab === 'saved' && (
        filteredSaved.length === 0 ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-10 text-center text-sm text-slate-500 dark:text-slate-400">
            No saved computations yet. Click "Save" on any computation result to store it here.
          </div>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
            {filteredSaved.map((item) => (
              <div key={item.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="min-w-0 space-y-1 flex-1">
                  {editingId === item.id ? (
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        className="px-2.5 py-1 text-sm rounded border border-cyan-500 bg-slate-50 dark:bg-[#0B0F17] text-slate-900 dark:text-white"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateSaved({ ...item, title: editTitle.trim() || item.title, updatedAt: Date.now() });
                          setEditingId(null);
                        }}
                        className="px-2.5 py-1 text-xs font-medium rounded bg-cyan-600 text-white cursor-pointer"
                      >
                        Save
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">{item.title}</span>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(item.id);
                          setEditTitle(item.title);
                        }}
                        className="text-xs text-slate-400 hover:text-cyan-500 cursor-pointer"
                      >
                        Rename
                      </button>
                    </div>
                  )}
                  <p className="text-xs font-mono text-slate-500 dark:text-slate-400 truncate">{item.result.query}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    aria-label="Toggle favorite"
                    onClick={() => onUpdateSaved({ ...item, favorite: !item.favorite, updatedAt: Date.now() })}
                    className={`p-1.5 cursor-pointer ${item.favorite ? 'text-amber-500' : 'text-slate-400 hover:text-amber-400'}`}
                  >
                    <Star className="w-4 h-4" fill={item.favorite ? 'currentColor' : 'none'} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onReopenResult(item)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-cyan-500 cursor-pointer"
                  >
                    <span>Open</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Delete saved item"
                    onClick={() => onDeleteSaved(item.id)}
                    className="p-1.5 text-slate-400 hover:text-rose-500 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      )}
    </div>
  );
}
