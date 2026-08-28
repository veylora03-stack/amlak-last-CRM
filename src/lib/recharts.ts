// ── Recharts barrel export ──
// Centralizes all recharts imports to force a single shared chunk.
// This prevents Turbopack from creating duplicate recharts chunks
// (was 3 × 398KB = 1.2MB, now should be a single shared chunk).
// All components should import from '@/lib/recharts' instead of 'recharts'.

export {
  // Chart containers
  ResponsiveContainer,
  // Chart types
  BarChart,
  LineChart,
  AreaChart,
  PieChart,
  ComposedChart,
  RadarChart,
  ScatterChart,
  // Chart components
  Bar,
  Line,
  Area,
  Pie,
  Cell,
  Radar,
  Scatter,
  // Axes
  XAxis,
  YAxis,
  ZAxis,
  PolarAngleAxis,
  PolarRadiusAxis,
  PolarGrid,
  // Layout
  CartesianGrid,
  // Overlays
  Tooltip,
  Legend,
  // Shapes
  Customized,
} from 'recharts';
