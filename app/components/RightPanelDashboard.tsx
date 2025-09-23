'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
// @ts-ignore
import * as domtoimage from 'dom-to-image';
import 'react-grid-layout/css/styles.css';
import 'react-resizable/css/styles.css';
import GridLayout, { Layout, WidthProvider } from 'react-grid-layout';
import { Card, CardContent, IconButton } from '@mui/material';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import DeleteIcon from '@mui/icons-material/Delete';
import { LineChart, BarChart, PieChart } from '@mui/x-charts';
import { Gauge } from '@mui/x-charts/Gauge';

type Widget = {
  id: string;
  title: string;
  type: 'line' | 'bar' | 'pie' | 'gauge' | 'number';
  data: any;
  w?: number;
  h?: number;
  x?: number;
  y?: number;
};

async function fetchWidgets(chatId?: string): Promise<Widget[]> {
  try {
    const res = await fetch(`/api/dashboard/widgets${chatId ? `?chatId=${encodeURIComponent(chatId)}` : ''}`, { cache: 'no-store' });
    const j = await res.json();
    return Array.isArray(j?.widgets) ? j.widgets : [];
  } catch {
    return [];
  }
}

async function deleteWidget(id: string) {
  try {
    await fetch(`/api/dashboard/widgets?id=${id}`, { method: 'DELETE' });
  } catch (err) {
    console.error('Failed to delete widget:', err);
  }
}

const AutoWidthGrid: any = WidthProvider(GridLayout as any);

export default function RightPanelDashboard({ chatId }: { chatId?: string }) {
  const [widgets, setWidgets] = useState<Widget[]>([]);
  const [loading, setLoading] = useState(true);
  const dashRef = useRef<HTMLDivElement | null>(null);
  const [isDark, setIsDark] = useState<boolean>(() => (typeof document !== 'undefined' && document.documentElement.classList.contains('dark')));

  // Refresh widgets function
  const refreshWidgets = useCallback(async () => {
    setLoading(true);
    try {
      const newWidgets = await fetchWidgets(chatId);
      setWidgets(newWidgets);
    } finally {
      setLoading(false);
    }
  }, [chatId]);

  // Load widgets from server (per chat)
  useEffect(() => {
    fetchWidgets(chatId)
      .then(setWidgets)
      .finally(() => setLoading(false));
  }, [chatId]);

  // Listen for dashboard widget added events
  useEffect(() => {
    const handleWidgetAdded = (event: CustomEvent) => {
      console.log('[dashboard] Widget added event received:', event.detail);
      refreshWidgets();
    };

    window.addEventListener('dashboard-widget-added', handleWidgetAdded as EventListener);
    return () => {
      window.removeEventListener('dashboard-widget-added', handleWidgetAdded as EventListener);
    };
  }, [refreshWidgets]);

  // Observe tailwind dark mode on <html> to toggle grid contrast
  useEffect(() => {
    const root = document.documentElement;
    const observer = new MutationObserver(() => {
      setIsDark(root.classList.contains('dark'));
    });
    observer.observe(root, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);

  // Remove widget
  const removeWidget = useCallback(async (id: string) => {
    await deleteWidget(id);
    setWidgets((prev) => prev.filter((w) => w.id !== id));
  }, []);

  // Generate layout from widgets (use stored positions if available)
  const layout: Layout[] = widgets.map((w, index) => ({
    i: w.id,
    x: w.x ?? ((index * (w.w || 1)) % 3),
    y: w.y ?? (Math.floor((index * (w.w || 1)) / 3) * (w.h || 1)),
    w: w.w || 1,
    h: w.h || 1,
    minW: 1,
    minH: 1,
    maxW: 3,
    maxH: 3,
  }));

  const [hasInitialized, setHasInitialized] = useState(false);

  // Mark as initialized after first render
  useEffect(() => {
    if (widgets.length > 0) {
      setHasInitialized(true);
    }
  }, [widgets]);

  const savePlacements = useCallback(async (next: Layout[]) => {
    // Only save after initial render and if we have widgets
    if (!hasInitialized || widgets.length === 0) {
      console.log('[dashboard] skipping save - not initialized or no widgets');
      return;
    }

    // Check if layout actually changed
    const currentLayout = layout;
    const hasChanged = next.some((newItem) => {
      const current = currentLayout.find(c => c.i === newItem.i);
      return !current || current.x !== newItem.x || current.y !== newItem.y || current.w !== newItem.w || current.h !== newItem.h;
    });

    if (!hasChanged) {
      console.log('[dashboard] skipping save - no layout changes');
      return;
    }

    console.log('[dashboard] saving placements - layout changed');
    try {
      const placements = next.map((l) => ({ id: l.i, x: l.x, y: l.y, w: l.w, h: l.h }));
      await fetch('/api/dashboard/widgets', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ placements }),
      });
    } catch (err) {
      console.error('Failed to save placements', err);
    }
  }, [hasInitialized, widgets.length, layout]);

  const downloadDashboardPng = useCallback(async () => {
    try {
      const node = dashRef.current as HTMLElement;
      if (!node) {
        console.error('Dashboard node not found');
        return;
      }
      
      console.log('Starting dashboard capture...');
      
      // Save original styles
      const originalOverflow = node.style.overflow;
      const originalHeight = node.style.height;
      const originalMaxHeight = node.style.maxHeight;
      
      // Temporarily show all content
      node.style.overflow = 'visible';
      node.style.height = 'auto';
      node.style.maxHeight = 'none';
      
      // Wait for layout to settle
      await new Promise(resolve => setTimeout(resolve, 100));
      
      const dataUrl = await (domtoimage as any).toPng(node, {
        bgcolor: '#ffffff',
        quality: 0.95,
        width: node.scrollWidth,
        height: node.scrollHeight,
        style: {
          transform: 'scale(1)',
          transformOrigin: 'top left',
        }
      });
      
      // Restore original styles
      node.style.overflow = originalOverflow;
      node.style.height = originalHeight;
      node.style.maxHeight = originalMaxHeight;
      
      console.log('Image generated, copying to clipboard...');
      
      // Convert data URL to blob
      const response = await fetch(dataUrl);
      const blob = await response.blob();
      
      // Copy to clipboard
      if (navigator.clipboard && window.ClipboardItem) {
        await navigator.clipboard.write([
          new ClipboardItem({
            [blob.type]: blob
          })
        ]);
        console.log('Image copied to clipboard');
        alert('Dashboard image copied to clipboard!');
      } else {
        // Fallback: download if clipboard not supported
        const link = document.createElement('a');
        link.download = `dashboard-${Date.now()}.png`;
        link.href = dataUrl;
        link.style.display = 'none';
        document.body.appendChild(link);
        link.click();
        setTimeout(() => {
          document.body.removeChild(link);
          URL.revokeObjectURL(dataUrl);
        }, 100);
        console.log('Clipboard not supported, downloaded instead');
      }
    } catch (err) {
      console.error('Download failed:', err);
      alert('Failed to download dashboard image. Please try again.');
    }
  }, []);

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="text-sm text-gray-500 dark:text-gray-400">Loading dashboard...</div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col">
      <div className="p-2 border-b border-gray-200 dark:border-white/10 flex items-center justify-between">
        <div className="text-xs uppercase tracking-wider text-gray-500 dark:text-gray-400">Dashboard</div>
        <div className="inline-flex items-center gap-2">
          <button 
            onClick={downloadDashboardPng} 
            className="h-7 px-2 rounded-md border border-gray-300 dark:border-white/20 text-xs hover:bg-gray-50 dark:hover:bg-white/5"
          >
            Copy
          </button>
        </div>
      </div>
      <div
        ref={dashRef}
        className="flex-1 min-h-0 overflow-auto relative bg-gray-50 dark:bg-black"
        style={{
          backgroundImage:
            `linear-gradient(to right, ${isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)'} 1px, transparent 1px), linear-gradient(to bottom, ${isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)'} 1px, transparent 1px)`,
          backgroundSize: '33.3333% 128px',
          backgroundPosition: '0 0',
          backgroundAttachment: 'local',
          backgroundRepeat: 'repeat',
        }}
      >
        {widgets.length === 0 ? (
          <div className="flex items-center justify-center h-32">
            <div className="text-sm text-gray-500 dark:text-gray-400">No widgets yet</div>
          </div>
        ) : (
          <AutoWidthGrid
            className="layout"
            layout={layout}
            cols={3}
            rowHeight={120}
            isResizable
            isDraggable
            isBounded={false}
            compactType={null}
            margin={[8, 8]}
            containerPadding={[0, 0]}
            autoSize={true}
            maxRows={100}
            resizeHandles={['n','s','e','w','ne','nw','se','sw']}
            useCSSTransforms={false}
            transformScale={1}
            preventCollision={true}
            draggableHandle=".drag-handle"
            draggableCancel=".no-drag"
            onLayoutChange={savePlacements}
          >
            {widgets.map((w) => (
              <div key={w.id} className="p-1 h-full">
                <Card className="h-full flex flex-col bg-white dark:bg-black border border-gray-200 dark:border-gray-800">
                  <CardContent className="p-2 h-full flex flex-col">
                    <div className="drag-handle flex items-center justify-between select-none h-8 -mx-1 px-2 cursor-move shrink-0">
                      <div className="text-xs text-gray-500 dark:text-gray-400">{w.title || w.type.toUpperCase()}</div>
                      <IconButton
                        size="small"
                        aria-label="Delete"
                        className="no-drag text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200"
                        onClick={(e) => { 
                          e.stopPropagation(); 
                          removeWidget(w.id); 
                        }}
                      >
                        <DeleteIcon fontSize="small" />
                      </IconButton>
                    </div>
                    <div className="flex-1 min-h-0">
                      <ChartContainer widget={w} />
                    </div>
                  </CardContent>
                </Card>
              </div>
            ))}
          </AutoWidthGrid>
        )}
      </div>
    </div>
  );
}

function ChartContainer({ widget }: { widget: Widget }) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState<{ width: number; height: number }>({ width: 0, height: 0 });
  const [mode, setMode] = useState<'light' | 'dark'>(() => (typeof document !== 'undefined' && document.documentElement.classList.contains('dark') ? 'dark' : 'light'));

  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver((entries) => {
      for (const e of entries) {
        setSize({ width: e.contentRect.width, height: e.contentRect.height });
      }
    });
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);

  // Observe tailwind dark mode changes on <html> and update MUI theme mode
  useEffect(() => {
    const root = document.documentElement;
    const observer = new MutationObserver(() => {
      const isDark = root.classList.contains('dark');
      setMode(isDark ? 'dark' : 'light');
    });
    observer.observe(root, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);

  const chartHeight = Math.max(80, size.height);
  const chartWidth = Math.max(120, size.width);

  const muiTheme = useMemo(() => createTheme({ palette: { mode } }), [mode]);
  const chartSx = mode === 'dark' ? { backgroundColor: '#000' } : { backgroundColor: 'transparent' } as any;

  // Convert Chart.js format to MUI X Charts format or handle gauge/number data
  const convertChartData = (data: any, type: string) => {
    if (!data || typeof data !== 'object') {
      return null;
    }

    // Handle gauge widget data: { value, min?, max? }
    if (type === 'gauge') {
      return {
        value: Number(data.value || 0),
        min: Number(data.min || 0),
        max: Number(data.max || 100)
      };
    }

    // Handle number widget data: { value, unit?, subtitle? }
    if (type === 'number') {
      return {
        value: data.value,
        unit: data.unit || '',
        subtitle: data.subtitle || ''
      };
    }

    // Check if it's Chart.js format (has labels and datasets)
    if (data.labels && data.datasets && Array.isArray(data.datasets) && data.datasets.length > 0) {
      const labels = data.labels;
      const dataset = data.datasets[0]; // Use first dataset
      
      if (type === 'pie') {
        // Convert to MUI PieChart format
        const pieData = labels.map((label: string, index: number) => ({
          id: index,
          value: dataset.data[index] || 0,
          label: label
        }));
        
        return {
          series: [{
            data: pieData
          }]
        };
      } else {
        // Convert to MUI Bar/Line Chart format
        return {
          series: [{
            data: dataset.data || [],
            label: dataset.label || 'Data'
          }],
          xAxis: [{
            scaleType: type === 'line' ? 'point' : 'band',
            data: labels
          }]
        };
      }
    }

    // Support simple shape: { labels: string[], values: number[] }
    if (Array.isArray(data.labels) && Array.isArray(data.values)) {
      const labels: string[] = data.labels;
      const values: number[] = data.values;
      if (type === 'pie') {
        const pieData = labels.map((label: string, index: number) => ({
          id: index,
          value: Number(values[index] || 0),
          label
        }));
        return {
          series: [{ data: pieData }]
        };
      } else {
        return {
          series: [{ data: values.map((v) => Number(v)), label: 'Data' }],
          xAxis: [{
            scaleType: type === 'line' ? 'point' : 'band',
            data: labels
          }]
        };
      }
    }

    // If it's already in MUI format (has series), use as-is
    if (data.series && Array.isArray(data.series)) {
      return data;
    }

    return null;
  };

  const chartData = convertChartData(widget.data, widget.type);

  if (!chartData) {
    return (
      <div ref={ref} className="mt-2 h-full flex items-center justify-center">
        <div className="text-xs text-gray-400">No data available</div>
      </div>
    );
  }

  return (
    <div ref={ref} className="mt-2 h-full">
      {size.width > 0 && size.height > 0 && (
        <ThemeProvider theme={muiTheme}>
          <>
            {widget.type === 'line' && chartData.series && (
              <LineChart
                height={chartHeight}
                width={chartWidth}
                series={chartData.series}
                xAxis={chartData.xAxis}
                sx={chartSx}
              />
            )}
            {widget.type === 'bar' && chartData.series && (
              <BarChart
                height={chartHeight}
                width={chartWidth}
                series={chartData.series}
                xAxis={chartData.xAxis}
                sx={chartSx}
              />
            )}
            {widget.type === 'pie' && chartData.series && (
              <PieChart
                height={chartHeight}
                width={chartWidth}
                series={chartData.series}
                sx={chartSx}
              />
            )}
            {widget.type === 'gauge' && (
              <GaugeWidget data={chartData} height={chartHeight} width={chartWidth} mode={mode} />
            )}
            {widget.type === 'number' && (
              <NumberWidget data={chartData} height={chartHeight} width={chartWidth} mode={mode} />
            )}
          </>
        </ThemeProvider>
      )}
    </div>
  );
}

// Gauge Widget Component using MUI X Gauge
function GaugeWidget({ data, height, width, mode }: { data: any; height: number; width: number; mode: 'light' | 'dark' }) {
  const { value, min, max } = data;
  
  // Calculate responsive font size for the gauge text
  const fontSize = Math.min(width / 8, height / 8, 20);
  
  return (
    <div className="flex items-center justify-center h-full">
      <Gauge
        width={width}
        height={height}
        value={value}
        valueMin={min}
        valueMax={max}
        startAngle={-110}
        endAngle={110}
        sx={(theme) => ({
          [`& .MuiGauge-valueText`]: {
            fontSize: fontSize,
            fill: mode === 'dark' ? '#ffffff' : '#000000',
          },
          [`& .MuiGauge-valueArc`]: {
            fill: '#3b82f6',
          },
          [`& .MuiGauge-referenceArc`]: {
            fill: mode === 'dark' ? '#333333' : '#e5e7eb',
          },
        })}
        text={({ value, valueMin, valueMax }) => `${typeof value === 'number' ? value.toFixed(1) : value}`}
      />
    </div>
  );
}

// Number Widget Component
function NumberWidget({ data, height, width, mode }: { data: any; height: number; width: number; mode: 'light' | 'dark' }) {
  const { value, unit, subtitle } = data;
  const textColor = mode === 'dark' ? '#ffffff' : '#000000';
  const subtitleColor = mode === 'dark' ? '#9ca3af' : '#6b7280';

  // Format the value
  const formatValue = (val: any) => {
    if (typeof val === 'number') {
      if (val >= 1000000) {
        return (val / 1000000).toFixed(1) + 'M';
      } else if (val >= 1000) {
        return (val / 1000).toFixed(1) + 'K';
      }
      return val.toLocaleString();
    }
    return String(val);
  };

  // Calculate responsive font sizes based on container dimensions
  const containerArea = width * height;
  const baseFontSize = Math.sqrt(containerArea) / 6.5; // Base scaling factor
  
  // Main value font size - scales with container size, with reasonable bounds
  let valueFontSize = Math.max(14, Math.min(baseFontSize * 1.4, width / 3.5, height / 2.2));
  
  // Universal overflow protection for all screen sizes
  // Get the formatted value text to estimate its width
  const formattedValue = formatValue(value);
  const unitText = unit || '';
  const totalText = formattedValue + unitText;
  
  // Estimate text width (rough approximation: 0.6em per character for bold text)
  const estimatedTextWidth = totalText.length * valueFontSize * 0.6;
  const availableWidth = width - 16; // Account for padding (8px on each side)
  
  // If text would overflow, scale down the font size
  if (estimatedTextWidth > availableWidth) {
    const scaleFactor = availableWidth / estimatedTextWidth;
    // Different minimum font sizes for mobile vs desktop
    const minFontSize = window.innerWidth <= 768 ? 12 : 14;
    valueFontSize = Math.max(minFontSize, valueFontSize * scaleFactor);
  }
  
  // Unit font size - proportional to value font size
  const unitFontSize = Math.max(8, valueFontSize * 0.4);
  
  // Subtitle font size - smaller than unit
  const subtitleFontSize = Math.max(8, valueFontSize * 0.3);

  return (
    <div className="flex flex-col items-center justify-center h-full text-center p-2">
      <div className="flex items-baseline gap-1">
        <span 
          className="font-bold leading-none whitespace-nowrap"
          style={{ 
            color: textColor,
            fontSize: valueFontSize + 'px'
          }}
        >
          {formatValue(value)}
        </span>
        {unit && (
          <span 
            className="font-normal leading-none whitespace-nowrap"
            style={{ 
              color: subtitleColor,
              fontSize: unitFontSize + 'px'
            }}
          >
            {unit}
          </span>
        )}
      </div>
      {subtitle && (
        <div 
          className="mt-1 leading-tight text-center"
          style={{ 
            color: subtitleColor,
            fontSize: subtitleFontSize + 'px',
            maxWidth: width - 16 // Account for padding
          }}
        >
          {subtitle}
        </div>
      )}
    </div>
  );
}