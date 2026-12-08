import { useEffect, useRef, useState } from 'react';
import type { GraphSpec, ThemeMode } from '../../types/computation';

interface PlotlyChartProps {
  graph: GraphSpec;
  theme: ThemeMode;
}

export function PlotlyChart({ graph, theme }: PlotlyChartProps) {
  const plotRef = useRef<HTMLDivElement | null>(null);
  const [loading, setLoading] = useState(true);
  const [renderError, setRenderError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let PlotlyInstance: typeof import('plotly.js-dist-min') | null = null;

    async function renderPlot() {
      const container = plotRef.current;
      if (!container) return;

      setLoading(true);
      setRenderError(null);

      try {
        const mod = await import('plotly.js-dist-min');
        PlotlyInstance = (mod.default ?? mod) as typeof import('plotly.js-dist-min');
        if (!active || !plotRef.current) return;

        const isDark = theme === 'dark';
        const paperBg = isDark ? '#0B0F17' : '#FFFFFF';
        const plotBg = isDark ? '#0B0F17' : '#F8FAFC';
        const gridColor = isDark ? '#1E293B' : '#E2E8F0';
        const fontColor = isDark ? '#CBD5E1' : '#334155';
        const zeroLineColor = isDark ? '#334155' : '#94A3B8';

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        let data: any[] = [];
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        let layout: Record<string, any> = {
          title: { text: graph.title, font: { size: 14, color: isDark ? '#F1F5F9' : '#0F172A' } },
          paper_bgcolor: paperBg,
          plot_bgcolor: plotBg,
          font: { family: 'Plus Jakarta Sans, sans-serif', color: fontColor, size: 12 },
          margin: { l: 56, r: 24, t: 48, b: 48 },
          autosize: true,
          hovermode: 'closest',
          showlegend: true,
          legend: { orientation: 'h', y: -0.2 },
        };

        if (graph.kind === '2d' || graph.kind === 'parametric' || graph.kind === 'polar' || graph.kind === 'scatter-regression') {
          data = graph.traces.map((t, idx) => ({
            type: 'scatter',
            mode: t.mode ?? 'lines',
            name: t.name,
            x: t.x,
            y: t.y,
            fill: t.fill ?? 'none',
            fillcolor: t.fill === 'tozeroy' ? 'rgba(6, 182, 212, 0.16)' : undefined,
            line: {
              color: t.color ?? ['#06B6D4', '#F59E0B', '#10B981', '#8B5CF6'][idx % 4],
              width: 2.2,
              dash: t.dash ?? 'solid',
            },
            marker: {
              size: 7,
              color: t.color ?? ['#06B6D4', '#F59E0B', '#10B981', '#8B5CF6'][idx % 4],
            },
            connectgaps: false,
          }));

          layout.xaxis = {
            title: graph.xLabel,
            gridcolor: gridColor,
            zerolinecolor: zeroLineColor,
            range: graph.xRange,
          };
          layout.yaxis = {
            title: graph.yLabel,
            gridcolor: gridColor,
            zerolinecolor: zeroLineColor,
            range: graph.yRange,
            scaleanchor: graph.kind === 'parametric' || graph.kind === 'polar' ? 'x' : undefined,
          };
        } else if (graph.kind === 'histogram') {
          data = [
            {
              type: 'histogram',
              x: graph.values,
              name: graph.name ?? 'Distribution',
              marker: { color: '#06B6D4', line: { color: isDark ? '#0B0F17' : '#FFFFFF', width: 1 } },
            },
          ];
          layout.xaxis = { title: graph.xLabel, gridcolor: gridColor };
          layout.yaxis = { title: graph.yLabel, gridcolor: gridColor };
          layout.showlegend = false;
        } else if (graph.kind === 'bar') {
          data = [
            {
              type: 'bar',
              x: graph.x,
              y: graph.y,
              name: graph.name ?? 'Probability',
              marker: { color: '#06B6D4' },
            },
          ];
          layout.xaxis = { title: graph.xLabel, gridcolor: gridColor };
          layout.yaxis = { title: graph.yLabel, gridcolor: gridColor };
          layout.showlegend = false;
        } else if (graph.kind === '3d-surface') {
          data = [
            {
              type: 'surface',
              x: graph.x,
              y: graph.y,
              z: graph.z,
              colorscale: 'Viridis',
              showscale: true,
            },
          ];
          layout.margin = { l: 10, r: 10, t: 48, b: 10 };
          layout.scene = {
            xaxis: { title: graph.xLabel, gridcolor: gridColor, color: fontColor },
            yaxis: { title: graph.yLabel, gridcolor: gridColor, color: fontColor },
            zaxis: { title: graph.zLabel, gridcolor: gridColor, color: fontColor },
          };
          layout.showlegend = false;
        }

        await PlotlyInstance.newPlot(plotRef.current, data, layout, {
          responsive: true,
          displaylogo: false,
          modeBarButtonsToRemove: ['lasso2d', 'select2d'],
        });

        if (active) setLoading(false);
      } catch (err) {
        if (active) {
          setRenderError(err instanceof Error ? err.message : 'Unable to render visualization.');
          setLoading(false);
        }
      }
    }

    renderPlot();

    return () => {
      active = false;
      if (PlotlyInstance && plotRef.current) {
        try {
          PlotlyInstance.purge(plotRef.current);
        } catch {
          // ignore cleanup errors
        }
      }
    };
  }, [graph, theme]);

  return (
    <div className="relative w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B0F17] overflow-hidden">
      {loading && (
        <div className="px-4 py-3 text-xs font-mono text-slate-500 dark:text-slate-400">
          Rendering interactive plot...
        </div>
      )}
      {renderError && (
        <div className="p-4 text-sm text-rose-600 dark:text-rose-400">
          {renderError}
        </div>
      )}
      <div
        ref={plotRef}
        className="w-full h-[360px] md:h-[400px]"
        aria-label={`Interactive chart: ${graph.title}`}
      />
    </div>
  );
}
