import { useEffect, useRef, useState } from 'react';
import mermaid from 'mermaid';
import { Check, Code2, Copy, Download, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';

interface MermaidDiagramProps {
  definition: string;
  diagramKey: string;
  title: string;
}

let mermaidInitialized = false;
let renderCounter = 0;

function ensureMermaidInitialized(): void {
  if (mermaidInitialized) return;
  mermaid.initialize({
    startOnLoad: false,
    securityLevel: 'strict',
    theme: 'base',
    fontFamily: '"Public Sans", "Plus Jakarta Sans", system-ui, sans-serif',
    flowchart: {
      htmlLabels: false,
      curve: 'basis',
      nodeSpacing: 36,
      rankSpacing: 46,
      padding: 14,
      useMaxWidth: true,
    },
    themeVariables: {
      primaryColor: '#ffffff',
      primaryTextColor: '#0f172a',
      primaryBorderColor: '#94a3b8',
      lineColor: '#64748b',
      secondaryColor: '#f8fafc',
      tertiaryColor: '#e0f2fe',
      edgeLabelBackground: '#f8fafc',
      fontSize: '13px',
    },
  });
  mermaidInitialized = true;
}

export function MermaidDiagram({ definition, diagramKey, title }: MermaidDiagramProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [svgMarkup, setSvgMarkup] = useState<string>('');
  const [renderError, setRenderError] = useState<string | null>(null);
  const [isRendering, setIsRendering] = useState<boolean>(true);
  const [zoomPct, setZoomPct] = useState<number>(100);
  const [showSource, setShowSource] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);

  useEffect(() => {
    let cancelled = false;

    async function renderDiagram() {
      setIsRendering(true);
      setRenderError(null);
      try {
        ensureMermaidInitialized();
        renderCounter += 1;
        const uniqueId = `upahid-mermaid-${diagramKey.replace(/[^a-zA-Z0-9_-]/g, '')}-${renderCounter}`;
        const { svg } = await mermaid.render(uniqueId, definition);
        if (cancelled) return;

        setSvgMarkup(svg);

        if (containerRef.current) {
          const parser = new DOMParser();
          const parsedDoc = parser.parseFromString(svg, 'text/html');
          const svgEl = parsedDoc.querySelector('svg');
          if (svgEl) {
            svgEl.removeAttribute('height');
            svgEl.setAttribute('role', 'img');
            svgEl.setAttribute('aria-label', title);
            const vb = svgEl.getAttribute('viewBox');
            const vbParts = vb ? vb.trim().split(/[\s,]+/).map(Number) : [];
            const naturalWidth = vbParts.length === 4 && vbParts[2] > 0 ? vbParts[2] : 1100;
            svgEl.style.width = `${Math.round(naturalWidth)}px`;
            svgEl.style.maxWidth = '100%';
            svgEl.style.height = 'auto';
            svgEl.style.display = 'block';
            svgEl.style.margin = '0 auto';
            const imported = document.importNode(svgEl, true);
            containerRef.current.replaceChildren(imported);
          } else {
            throw new Error('Mermaid returned an invalid SVG tree.');
          }
        }
      } catch (err) {
        if (!cancelled) {
          setRenderError(
            err instanceof Error ? err.message : 'Unable to render Mermaid workflow diagram.'
          );
        }
      } finally {
        if (!cancelled) {
          setIsRendering(false);
        }
      }
    }

    void renderDiagram();
    return () => {
      cancelled = true;
    };
  }, [definition, diagramKey, title]);

  const handleCopySource = async () => {
    try {
      await navigator.clipboard.writeText(definition);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleDownloadSvg = () => {
    if (!svgMarkup) return;
    const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `upahid-watcher-${diagramKey}.svg`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
        <div className="text-xs text-slate-600 flex items-center gap-2">
          <span className="font-medium text-slate-800">{title}</span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span className="font-mono tabular-nums text-slate-500">Mermaid.js SVG · {zoomPct}%</span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setZoomPct((z) => Math.max(70, z - 15))}
            aria-label="Zoom out diagram"
            className="px-2 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md inline-flex items-center gap-1 whitespace-nowrap"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoomPct(100)}
            aria-label="Reset diagram zoom"
            className="px-2 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md inline-flex items-center gap-1 whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
          <button
            type="button"
            onClick={() => setZoomPct((z) => Math.min(160, z + 15))}
            aria-label="Zoom in diagram"
            className="px-2 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md inline-flex items-center gap-1 whitespace-nowrap"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setShowSource((v) => !v)}
            aria-expanded={showSource}
            className={`px-2.5 py-1 text-xs font-medium border rounded-md inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
              showSource
                ? 'bg-sky-50 border-sky-200 text-[#0F4C81]'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Code2 className="w-3.5 h-3.5" />
            <span>{showSource ? 'Hide Mermaid Source' : 'View Mermaid Source'}</span>
          </button>
          <button
            type="button"
            onClick={() => void handleCopySource()}
            className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied' : 'Copy Code'}</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadSvg}
            disabled={!svgMarkup}
            className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-50 rounded-md inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>SVG</span>
          </button>
        </div>
      </div>

      {renderError ? (
        <div
          role="alert"
          className="bg-red-50 border border-red-200 rounded-md p-4 text-xs text-red-800"
        >
          <strong>Mermaid diagram render failed:</strong> {renderError}
        </div>
      ) : (
        <div
          data-testid="mermaid-canvas"
          className="relative bg-slate-50/70 border border-slate-200 rounded-md overflow-x-auto p-4 sm:p-5 min-h-[260px]"
        >
          {isRendering && !svgMarkup && (
            <div className="flex items-center justify-center h-56 text-xs text-slate-500">
              Rendering Mermaid workflow diagram...
            </div>
          )}
          <div
            style={{
              width: `${zoomPct}%`,
              minWidth: zoomPct > 100 ? `${zoomPct}%` : '100%',
            }}
            className="mx-auto transition-opacity duration-150"
          >
            <div ref={containerRef} className="w-full" />
          </div>
        </div>
      )}

      {showSource && (
        <div className="bg-slate-900 text-slate-100 rounded-md p-4 overflow-x-auto">
          <div className="text-[11px] font-mono text-slate-400 mb-2">mermaid</div>
          <pre className="text-xs font-mono leading-relaxed whitespace-pre">{definition}</pre>
        </div>
      )}
    </div>
  );
}
