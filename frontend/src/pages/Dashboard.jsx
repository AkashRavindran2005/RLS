import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import client from '../api/client';
import StatsCard from '../components/StatsCard';
import SeverityBadge from '../components/SeverityBadge';
import {
  Server,
  Radar,
  Bug,
  AlertTriangle,
  Activity,
  Clock,
  User,
  Shield,
} from 'lucide-react';
import {
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';

const SEVERITY_COLORS = {
  Critical: '#f43f5e',
  High: '#f97316',
  Medium: '#f59e0b',
  Low: '#3b82f6',
  Info: '#94a3b8',
};

const MOCK_SEVERITY_DATA = [
  { name: 'Critical', value: 12, color: SEVERITY_COLORS.Critical },
  { name: 'High', value: 28, color: SEVERITY_COLORS.High },
  { name: 'Medium', value: 45, color: SEVERITY_COLORS.Medium },
  { name: 'Low', value: 67, color: SEVERITY_COLORS.Low },
  { name: 'Info', value: 23, color: SEVERITY_COLORS.Info },
];

const MOCK_TREND_DATA = [
  { month: 'Jan', vulnerabilities: 42, resolved: 18 },
  { month: 'Feb', vulnerabilities: 55, resolved: 30 },
  { month: 'Mar', vulnerabilities: 48, resolved: 35 },
  { month: 'Apr', vulnerabilities: 62, resolved: 42 },
  { month: 'May', vulnerabilities: 38, resolved: 50 },
  { month: 'Jun', vulnerabilities: 45, resolved: 55 },
];

const MOCK_ACTIVITY = [
  { id: 1, action: 'Scan completed', user: 'System', resource: 'Web App Scan #42', time: '2 min ago', icon: Radar },
  { id: 2, action: 'Critical vulnerability found', user: 'Scanner', resource: 'CVE-2025-1234', time: '15 min ago', icon: AlertTriangle },
  { id: 3, action: 'Asset added', user: 'John Doe', resource: 'api.example.com', time: '1 hour ago', icon: Server },
  { id: 4, action: 'Finding resolved', user: 'Jane Smith', resource: 'SQL Injection - Login', time: '2 hours ago', icon: Shield },
  { id: 5, action: 'Report generated', user: 'John Doe', resource: 'Monthly Security Report', time: '3 hours ago', icon: Activity },
  { id: 6, action: 'User logged in', user: 'Admin', resource: 'admin@securetenant.com', time: '5 hours ago', icon: User },
];

function CustomPieTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="glass-modal rounded-lg px-3 py-2 shadow-xl">
      <div className="flex items-center gap-2">
        <span
          className="w-2.5 h-2.5 rounded-full"
          style={{ backgroundColor: payload[0].payload.color }}
        />
        <span className="text-xs text-slate-300 font-medium">{payload[0].name}</span>
        <span className="text-xs font-bold text-white">{payload[0].value}</span>
      </div>
    </div>
  );
}

function CustomLineTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="glass-modal rounded-lg px-4 py-3 shadow-xl">
      <p className="text-xs text-slate-400 mb-2 font-medium">{label}</p>
      {payload.map((entry, i) => (
        <div key={i} className="flex items-center gap-2 text-xs">
          <span className="w-2 h-2 rounded-full" style={{ backgroundColor: entry.color }} />
          <span className="text-slate-300">{entry.name}:</span>
          <span className="text-white font-semibold">{entry.value}</span>
        </div>
      ))}
    </div>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState({
    totalAssets: 0,
    activeScans: 0,
    openVulns: 0,
    criticalFindings: 0,
  });
  const [severityData, setSeverityData] = useState(MOCK_SEVERITY_DATA);
  const [trendData, setTrendData] = useState(MOCK_TREND_DATA);
  const [activities, setActivities] = useState(MOCK_ACTIVITY);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchDashboard() {
      try {
        const [statsRes, severityRes, trendRes, activityRes] = await Promise.allSettled([
          client.get('/v1/reports/stats'),
          client.get('/v1/reports/severity-distribution'),
          client.get('/v1/reports/vulnerability-trend'),
          client.get('/v1/audit-logs', { params: { limit: 6 } }),
        ]);

        if (statsRes.status === 'fulfilled') {
          const s = statsRes.value.data;
          setStats({
            totalAssets: s.total_assets ?? 156,
            activeScans: s.active_scans ?? 8,
            openVulns: s.open_vulnerabilities ?? 175,
            criticalFindings: s.critical_findings ?? 12,
          });
        } else {
          setStats({ totalAssets: 156, activeScans: 8, openVulns: 175, criticalFindings: 12 });
        }

        if (severityRes.status === 'fulfilled' && severityRes.value.data?.length) {
          setSeverityData(
            severityRes.value.data.map((d) => ({
              name: d.severity || d.name,
              value: d.count || d.value,
              color: SEVERITY_COLORS[d.severity || d.name] || '#94a3b8',
            }))
          );
        }

        if (trendRes.status === 'fulfilled' && trendRes.value.data?.length) {
          setTrendData(trendRes.value.data);
        }

        if (activityRes.status === 'fulfilled' && activityRes.value.data?.length) {
          const logs = activityRes.value.data.slice(0, 6).map((log, i) => ({
            id: log.id || i,
            action: log.action || 'Action',
            user: log.user_email || log.user || 'System',
            resource: log.resource_type ? `${log.resource_type} #${log.resource_id}` : 'Resource',
            time: log.created_at
              ? new Date(log.created_at).toLocaleString()
              : 'Recently',
            icon: Activity,
          }));
          setActivities(logs);
        }
      } catch {
        // Use mock data on failure
        setStats({ totalAssets: 156, activeScans: 8, openVulns: 175, criticalFindings: 12 });
      } finally {
        setLoading(false);
      }
    }

    fetchDashboard();
  }, []);

  if (loading) {
    return (
      <div className="space-y-6" style={{ animation: 'fadeIn 0.3s ease-out' }}>
        {/* Stats skeletons */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="glass-card p-6">
              <div className="skeleton h-4 w-24 rounded mb-3" />
              <div className="skeleton h-8 w-16 rounded mb-2" />
              <div className="skeleton h-3 w-20 rounded" />
            </div>
          ))}
        </div>
        {/* Chart skeletons */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="glass-card p-6">
            <div className="skeleton h-4 w-40 rounded mb-4" />
            <div className="skeleton h-64 rounded-xl" />
          </div>
          <div className="glass-card p-6">
            <div className="skeleton h-4 w-40 rounded mb-4" />
            <div className="skeleton h-64 rounded-xl" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6" style={{ animation: 'fadeIn 0.3s ease-out' }}>
      {/* Welcome */}
      <div>
        <h2 className="text-xl font-bold text-white">
          Welcome back, {user?.full_name?.split(' ')[0] || 'User'} 👋
        </h2>
        <p className="text-sm text-slate-400 mt-1">Here's your security overview</p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatsCard
          icon={Server}
          value={stats.totalAssets}
          label="Total Assets"
          trend={12}
          trendLabel="vs last month"
        />
        <StatsCard
          icon={Radar}
          value={stats.activeScans}
          label="Active Scans"
          trend={-5}
          trendLabel="vs last week"
        />
        <StatsCard
          icon={Bug}
          value={stats.openVulns}
          label="Open Vulnerabilities"
          trend={8}
          trendLabel="vs last month"
        />
        <StatsCard
          icon={AlertTriangle}
          value={stats.criticalFindings}
          label="Critical Findings"
          trend={-15}
          trendLabel="vs last month"
        />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Severity Distribution Pie */}
        <div className="glass-card p-6">
          <h3 className="text-sm font-semibold text-white mb-6">Severity Distribution</h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={severityData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={100}
                  dataKey="value"
                  stroke="none"
                  paddingAngle={3}
                >
                  {severityData.map((entry, index) => (
                    <Cell key={index} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip content={<CustomPieTooltip />} />
                <Legend
                  verticalAlign="bottom"
                  height={36}
                  formatter={(value) => (
                    <span className="text-xs text-slate-400">{value}</span>
                  )}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Vulnerability Trend Line */}
        <div className="glass-card p-6">
          <h3 className="text-sm font-semibold text-white mb-6">Vulnerability Trend</h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trendData}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="rgba(255,255,255,0.05)"
                  vertical={false}
                />
                <XAxis
                  dataKey="month"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#94a3b8', fontSize: 12 }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#94a3b8', fontSize: 12 }}
                />
                <Tooltip content={<CustomLineTooltip />} />
                <Legend
                  verticalAlign="bottom"
                  height={36}
                  formatter={(value) => (
                    <span className="text-xs text-slate-400 capitalize">{value}</span>
                  )}
                />
                <Line
                  type="monotone"
                  dataKey="vulnerabilities"
                  name="New Vulnerabilities"
                  stroke="#f43f5e"
                  strokeWidth={2}
                  dot={{ fill: '#f43f5e', r: 4 }}
                  activeDot={{ r: 6, stroke: '#f43f5e', strokeWidth: 2, fill: '#fff' }}
                />
                <Line
                  type="monotone"
                  dataKey="resolved"
                  name="Resolved"
                  stroke="#10b981"
                  strokeWidth={2}
                  dot={{ fill: '#10b981', r: 4 }}
                  activeDot={{ r: 6, stroke: '#10b981', strokeWidth: 2, fill: '#fff' }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Recent Activity */}
      <div className="glass-card p-6">
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-sm font-semibold text-white">Recent Activity</h3>
          <button className="text-xs text-violet-400 hover:text-violet-300 font-medium transition-colors">
            View All
          </button>
        </div>
        <div className="space-y-1">
          {activities.map((item, idx) => {
            const Icon = item.icon;
            return (
              <div
                key={item.id}
                className="flex items-center gap-4 p-3 rounded-xl hover:bg-white/[0.03] transition-colors duration-150"
                style={{ animationDelay: `${idx * 50}ms` }}
              >
                <div className="flex-shrink-0 w-9 h-9 rounded-lg bg-white/5 flex items-center justify-center">
                  <Icon className="w-4 h-4 text-slate-400" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-white font-medium truncate">{item.action}</p>
                  <p className="text-xs text-slate-500 truncate">
                    {item.user} · {item.resource}
                  </p>
                </div>
                <div className="flex items-center gap-1 text-xs text-slate-500 flex-shrink-0">
                  <Clock className="w-3 h-3" />
                  {item.time}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
