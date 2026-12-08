import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { ComputationOptions, GraphSpec, ThemeMode } from '../../types/computation';
import { runParametricPlot, runPlot2D, runPolarPlot, runSurface3DPlot } from '../../engine/graphing/graphingEngine';
import { PlotlyChart } from '../../components/visualization/PlotlyChart';

interface GraphingStudioViewProps {
  theme: ThemeMode;
  options: ComputationOptions;
}

type PlotMode = '2d' | 'parametric' | 'polar' | '3d';

export function GraphingStudioView({ theme, options }: GraphingStudioViewProps) {
  const [mode, setMode] = useState<PlotMode>('2d');
  const [functions2D, setFunctions2D] = useState<string[]>(['sin(x)', 'cos(x)']);
  const [xMin, setXMin] = useState(-10);
  const [xMax, setXMax] = useState(10);

  const [paramX, setParamX] = useState('cos(t)');
  const [paramY, setParamY] = useState('sin(t)');
  const [polarR, setPolarR] = useState('1 + cos(theta)');
  const [surfaceZ, setSurfaceZ] = useState('sin(sqrt(x^2 + y^2))');

  const [error, setError] = useState<string | null>(null);
  const [graph, setGraph] = useState<GraphSpec>(() => {
    const init = runPlot2D('plot sin(x) and cos(x)', ['sin(x)', 'cos(x)'], [-10, 10], options);
    return init.graph!;
  });

  const handleRender = () => {
    setError(null);
    if (mode === '2d') {
      const validExprs = functions2D.map((f) => f.trim()).filter(Boolean);
      if (validExprs.length === 0) {
        setError('Enter at least one function of x.');
        return;
      }
      if (!Number.isFinite(xMin) || !Number.isFinite(xMax) || xMin >= xMax) {
        setError('xMin must be strictly less than xMax.');
        return;
      }
      const res = runPlot2D(`plot ${validExprs.join(' and ')}`, validExprs, [xMin, xMax], options);
      if (res.status === 'error' || !res.graph) {
        setError(res.errorMessage ?? 'Unable to plot functions.');
      } else {
        setGraph(res.graph);
      }
    } else if (mode === 'parametric') {
      const res = runParametricPlot(`parametric (${paramX}, ${paramY})`, paramX, paramY);
      if (res.graph) setGraph(res.graph);
    } else if (mode === 'polar') {
      const res = runPolarPlot(`polar r = ${polarR}`, polarR);
      if (res.graph) setGraph(res.graph);
    } else {
      const res = runSurface3DPlot(`plot3d ${surfaceZ}`, surfaceZ, [-5, 5]);
      if (res.status === 'error' || !res.graph) {
        setError(res.errorMessage ?? 'Unable to plot 3D surface.');
      } else {
        setGraph(res.graph);
      }
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Interactive Graphing Workbench
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Plot multi-function Cartesian curves with discontinuity detection, parametric trajectories, polar equations, and 3D surfaces.
          </p>
        </div>

        <div className="inline-flex items-center p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shrink-0">
          {(
            [
              { id: '2d', label: '2D Cartesian' },
              { id: 'parametric', label: 'Parametric' },
              { id: 'polar', label: 'Polar' },
              { id: '3d', label: '3D Surface' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setMode(item.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === item.id
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4">
          {mode === '2d' && (
            <>
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Functions y = f(x)</h2>
                {functions2D.length < 5 && (
                  <button
                    type="button"
                    onClick={() => setFunctions2D([...functions2D, 'x^2 / 10'])}
                    className="inline-flex items-center gap-1 text-xs font-medium text-cyan-600 dark:text-cyan-400 hover:underline cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add curve
                  </button>
                )}
              </div>

              <div className="space-y-2.5">
                {functions2D.map((expr, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <span className="text-xs font-mono text-slate-400 shrink-0">f{idx + 1}(x) =</span>
                    <input
                      type="text"
                      value={expr}
                      onChange={(e) => {
                        const next = [...functions2D];
                        next[idx] = e.target.value;
                        setFunctions2D(next);
                      }}
                      className="flex-1 min-w-0 px-3 py-2 text-sm font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-cyan-500"
                    />
                    {functions2D.length > 1 && (
                      <button
                        type="button"
                        aria-label="Remove curve"
                        onClick={() => setFunctions2D(functions2D.filter((_, i) => i !== idx))}
                        className="p-2 text-slate-400 hover:text-rose-500 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                <label className="space-y-1 text-xs">
                  <span className="text-slate-500 dark:text-slate-400">x min</span>
                  <input
                    type="number"
                    value={xMin}
                    onChange={(e) => setXMin(Number(e.target.value))}
                    className="w-full px-3 py-1.5 font-mono tabular-nums rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100"
                  />
                </label>
                <label className="space-y-1 text-xs">
                  <span className="text-slate-500 dark:text-slate-400">x max</span>
                  <input
                    type="number"
                    value={xMax}
                    onChange={(e) => setXMax(Number(e.target.value))}
                    className="w-full px-3 py-1.5 font-mono tabular-nums rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100"
                  />
                </label>
              </div>
            </>
          )}

          {mode === 'parametric' && (
            <div className="space-y-3">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Parametric Curve (t ∈ [0, 2π])</h2>
              <label className="block space-y-1 text-xs">
                <span className="text-slate-500 dark:text-slate-400">x(t)</span>
                <input
                  type="text"
                  value={paramX}
                  onChange={(e) => setParamX(e.target.value)}
                  className="w-full px-3 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100"
                />
              </label>
              <label className="block space-y-1 text-xs">
                <span className="text-slate-500 dark:text-slate-400">y(t)</span>
                <input
                  type="text"
                  value={paramY}
                  onChange={(e) => setParamY(e.target.value)}
                  className="w-full px-3 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100"
                />
              </label>
            </div>
          )}

          {mode === 'polar' && (
            <div className="space-y-3">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Polar Curve (θ ∈ [0, 2π])</h2>
              <label className="block space-y-1 text-xs">
                <span className="text-slate-500 dark:text-slate-400">r(theta)</span>
                <input
                  type="text"
                  value={polarR}
                  onChange={(e) => setPolarR(e.target.value)}
                  className="w-full px-3 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100"
                />
              </label>
            </div>
          )}

          {mode === '3d' && (
            <div className="space-y-3">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">3D Surface z = f(x, y)</h2>
              <label className="block space-y-1 text-xs">
                <span className="text-slate-500 dark:text-slate-400">z(x, y)</span>
                <input
                  type="text"
                  value={surfaceZ}
                  onChange={(e) => setSurfaceZ(e.target.value)}
                  className="w-full px-3 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100"
                />
              </label>
            </div>
          )}

          {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}

          <button
            type="button"
            onClick={handleRender}
            className="w-full px-4 py-2.5 text-sm font-medium rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white transition-colors cursor-pointer"
          >
            Update Graph
          </button>
        </div>

        <div className="lg:col-span-8">
          <PlotlyChart graph={graph} theme={theme} />
        </div>
      </div>
    </div>
  );
}
