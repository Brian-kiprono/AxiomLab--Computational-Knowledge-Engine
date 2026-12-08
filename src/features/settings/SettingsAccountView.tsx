import { useState, type FormEvent } from 'react';
import { Sun, Moon, LogOut, ShieldCheck } from 'lucide-react';
import type { AuthUser, UserPreferences } from '../../types/computation';
import { cloudPersistenceAdapter } from '../../services/auth/cloudPersistenceAdapter';

interface SettingsAccountViewProps {
  preferences: UserPreferences;
  onUpdatePreferences: (prefs: UserPreferences) => void;
  user: AuthUser | null;
  cloudConfigured: boolean;
}

export function SettingsAccountView({
  preferences,
  onUpdatePreferences,
  user,
  cloudConfigured,
}: SettingsAccountViewProps) {
  const [authMode, setAuthMode] = useState<'login' | 'register' | 'reset'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authMessage, setAuthMessage] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleAuthSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthMessage(null);
    setBusy(true);
    try {
      if (authMode === 'login') {
        await cloudPersistenceAdapter.signInEmail(email, password);
        setAuthMessage('Signed in successfully.');
      } else if (authMode === 'register') {
        await cloudPersistenceAdapter.registerEmail(email, password);
        setAuthMessage('Account created. Verification email sent.');
      } else {
        await cloudPersistenceAdapter.sendPasswordReset(email);
        setAuthMessage('Password reset email dispatched.');
      }
      setPassword('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    setBusy(true);
    try {
      await cloudPersistenceAdapter.signInGoogle();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-8 max-w-4xl">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Engine Preferences & Cloud Account
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Configure precision, angular units, display theme, and optional cloud synchronization.
        </p>
      </div>

      {/* Computation & Display Preferences */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-6">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">Computation & Display</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div className="space-y-2">
            <span className="block text-xs font-medium text-slate-600 dark:text-slate-400">Color Theme</span>
            <div className="inline-flex p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => onUpdatePreferences({ ...preferences, theme: 'dark' })}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                  preferences.theme === 'dark'
                    ? 'bg-slate-800 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <Moon className="w-3.5 h-3.5" />
                Dark
              </button>
              <button
                type="button"
                onClick={() => onUpdatePreferences({ ...preferences, theme: 'light' })}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                  preferences.theme === 'light'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <Sun className="w-3.5 h-3.5" />
                Light
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-medium text-slate-600 dark:text-slate-400">Default Angle Unit</span>
            <div className="inline-flex p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              {(['rad', 'deg'] as const).map((unit) => (
                <button
                  key={unit}
                  type="button"
                  onClick={() => onUpdatePreferences({ ...preferences, angleUnit: unit })}
                  className={`px-3 py-1.5 text-xs font-mono font-medium rounded-md uppercase cursor-pointer ${
                    preferences.angleUnit === unit
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {unit === 'rad' ? 'Radians (rad)' : 'Degrees (°)'}
                </button>
              ))}
            </div>
          </div>

          <label className="space-y-2 block">
            <span className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              Display Precision ({preferences.precision} significant digits)
            </span>
            <input
              type="range"
              min={4}
              max={14}
              value={preferences.precision}
              onChange={(e) => onUpdatePreferences({ ...preferences, precision: Number(e.target.value) })}
              className="w-full accent-cyan-600"
            />
          </label>

          <label className="space-y-2 block">
            <span className="block text-xs font-medium text-slate-600 dark:text-slate-400">Number Formatting Locale</span>
            <select
              value={preferences.locale}
              onChange={(e) => onUpdatePreferences({ ...preferences, locale: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100"
            >
              <option value="en-US">English (1,234.56)</option>
              <option value="en-GB">English UK (1,234.56)</option>
              <option value="de-DE">German (1.234,56)</option>
              <option value="fr-FR">French (1 234,56)</option>
            </select>
          </label>
        </div>

        <label className="flex items-center gap-3 pt-4 border-t border-slate-100 dark:border-slate-800 cursor-pointer">
          <input
            type="checkbox"
            checked={preferences.enableAiExplanations}
            onChange={(e) => onUpdatePreferences({ ...preferences, enableAiExplanations: e.target.checked })}
            className="w-4 h-4 accent-cyan-600"
          />
          <span className="text-sm text-slate-700 dark:text-slate-300">
            Show optional AI explanation button on verified results (requires server-side <code className="font-mono text-xs">GEMINI_API_KEY</code>)
          </span>
        </label>
      </section>

      {/* Authentication & Cloud Sync */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-cyan-600 dark:text-cyan-400" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">Account & Cloud Sync</h2>
          </div>
          <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
            {cloudConfigured ? 'Firebase Configured' : 'Guest Mode (Local IndexedDB)'}
          </span>
        </div>

        {!cloudConfigured ? (
          <div className="space-y-2 text-sm text-slate-600 dark:text-slate-400">
            <p>
              AxiomLab is running in <strong>local-first guest mode</strong>. All computations, history, saved formulas, and imported datasets are persisted locally in IndexedDB with zero login required.
            </p>
            <p className="text-xs">
              To enable Firebase Authentication and Cloud Firestore synchronization, add <code className="font-mono">VITE_FIREBASE_API_KEY</code>, <code className="font-mono">VITE_FIREBASE_AUTH_DOMAIN</code>, <code className="font-mono">VITE_FIREBASE_PROJECT_ID</code>, and <code className="font-mono">VITE_FIREBASE_APP_ID</code> to your <code className="font-mono">.env</code> configuration (see <code className="font-mono">README.md</code>).
            </p>
          </div>
        ) : user ? (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
            <div className="space-y-1">
              <p className="text-sm font-medium text-slate-900 dark:text-white">
                {user.displayName || user.email}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {user.email} · {user.emailVerified ? 'Verified' : 'Unverified'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => cloudPersistenceAdapter.signOutUser()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-rose-500 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign out
            </button>
          </div>
        ) : (
          <div className="space-y-4 pt-2">
            <div className="inline-flex p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              {(
                [
                  { id: 'login', label: 'Sign In' },
                  { id: 'register', label: 'Create Account' },
                  { id: 'reset', label: 'Reset Password' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setAuthMode(m.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                    authMode === m.id ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm' : 'text-slate-500'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <form onSubmit={handleAuthSubmit} className="space-y-3 max-w-md">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email address"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17]"
              />
              {authMode !== 'reset' && (
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password (min 6 characters)"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17]"
                />
              )}
              {authError && <p className="text-xs text-rose-500">{authError}</p>}
              {authMessage && <p className="text-xs text-emerald-500">{authMessage}</p>}
              <div className="flex flex-wrap gap-2">
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 text-xs font-medium rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white cursor-pointer disabled:opacity-50"
                >
                  {authMode === 'login' ? 'Sign In' : authMode === 'register' ? 'Register' : 'Send Reset Link'}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleGoogleSignIn}
                  className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-cyan-500 cursor-pointer"
                >
                  Continue with Google
                </button>
              </div>
            </form>
          </div>
        )}
      </section>
    </div>
  );
}
