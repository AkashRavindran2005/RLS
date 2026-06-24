import { useState, useEffect } from 'react';
import client from '../api/client';
import DataTable from '../components/DataTable';
import StatusBadge from '../components/StatusBadge';
import Modal from '../components/Modal';
import { Radar, Plus, Play, Eye, AlertCircle, Clock, User } from 'lucide-react';

const SCAN_TYPES = ['full', 'quick', 'targeted', 'compliance'];

const EMPTY_FORM = {
  name: '',
  scan_type: 'full',
  target_assets: '',
  description: '',
};

export default function Scans() {
  const [scans, setScans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [detailScan, setDetailScan] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchScans();
  }, []);

  async function fetchScans() {
    setLoading(true);
    try {
      const { data } = await client.get('/v1/scans');
      setScans(Array.isArray(data) ? data : data.items || data.results || []);
    } catch {
      setScans([
        { id: 1, name: 'Full Web Scan', scan_type: 'full', status: 'completed', created_by: 'admin@acme.com', started_at: '2025-06-20T10:00:00Z', completed_at: '2025-06-20T10:45:00Z', findings_count: 23 },
        { id: 2, name: 'Quick API Check', scan_type: 'quick', status: 'running', created_by: 'analyst@acme.com', started_at: '2025-06-21T14:00:00Z', completed_at: null, findings_count: 5 },
        { id: 3, name: 'Server Compliance', scan_type: 'compliance', status: 'pending', created_by: 'admin@acme.com', started_at: null, completed_at: null, findings_count: 0 },
        { id: 4, name: 'Targeted SQL Injection', scan_type: 'targeted', status: 'completed', created_by: 'analyst@acme.com', started_at: '2025-06-19T08:00:00Z', completed_at: '2025-06-19T08:20:00Z', findings_count: 8 },
        { id: 5, name: 'Monthly Full Scan', scan_type: 'full', status: 'failed', created_by: 'admin@acme.com', started_at: '2025-06-18T02:00:00Z', completed_at: '2025-06-18T02:05:00Z', findings_count: 0 },
      ]);
    } finally {
      setLoading(false);
    }
  }

  function openCreate() {
    setForm(EMPTY_FORM);
    setError('');
    setModalOpen(true);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await client.post('/v1/scans', {
        ...form,
        target_assets: form.target_assets
          ? form.target_assets.split(',').map((s) => s.trim())
          : [],
      });
      setModalOpen(false);
      fetchScans();
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to create scan');
    } finally {
      setSubmitting(false);
    }
  }

  function getProgressPercent(scan) {
    if (scan.status === 'completed' || scan.status === 'failed') return 100;
    if (scan.status === 'pending') return 0;
    if (scan.status === 'running') return Math.floor(Math.random() * 60) + 30;
    return 0;
  }

  const columns = [
    {
      key: 'name',
      label: 'Scan',
      render: (val, row) => (
        <div className="flex items-center gap-3">
          <div className={`w-8 h-8 rounded-lg flex items-center justify-center border ${
            row.status === 'running'
              ? 'bg-blue-500/15 border-blue-500/20'
              : row.status === 'completed'
              ? 'bg-emerald-500/15 border-emerald-500/20'
              : row.status === 'failed'
              ? 'bg-rose-500/15 border-rose-500/20'
              : 'bg-amber-500/15 border-amber-500/20'
          }`}>
            <Radar className={`w-4 h-4 ${
              row.status === 'running'
                ? 'text-blue-400 animate-spin'
                : row.status === 'completed'
                ? 'text-emerald-400'
                : row.status === 'failed'
                ? 'text-rose-400'
                : 'text-amber-400'
            }`} style={row.status === 'running' ? { animationDuration: '3s' } : {}} />
          </div>
          <div>
            <p className="text-sm font-medium text-white">{val}</p>
            <p className="text-xs text-slate-500 capitalize">{row.scan_type} scan</p>
          </div>
        </div>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (val, row) => (
        <div>
          <StatusBadge status={val} />
          {val === 'running' && (
            <div className="mt-1.5 w-24 h-1.5 rounded-full bg-white/5 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-blue-500 to-cyan-400 transition-all duration-1000"
                style={{ width: `${getProgressPercent(row)}%` }}
              />
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'findings_count',
      label: 'Findings',
      render: (val) => (
        <span className={`text-sm font-medium ${val > 0 ? 'text-white' : 'text-slate-500'}`}>
          {val ?? 0}
        </span>
      ),
    },
    {
      key: 'created_by',
      label: 'Created By',
      render: (val) => (
        <div className="flex items-center gap-2">
          <User className="w-3.5 h-3.5 text-slate-500" />
          <span className="text-sm text-slate-300">{val || '—'}</span>
        </div>
      ),
    },
    {
      key: 'started_at',
      label: 'Started',
      render: (val) => (
        <div className="flex items-center gap-2">
          <Clock className="w-3.5 h-3.5 text-slate-500" />
          <span className="text-sm text-slate-300">
            {val ? new Date(val).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—'}
          </span>
        </div>
      ),
    },
    {
      key: 'actions',
      label: '',
      render: (_, row) => (
        <button
          onClick={(e) => { e.stopPropagation(); setDetailScan(row); }}
          className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-all"
        >
          <Eye className="w-4 h-4" />
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-6" style={{ animation: 'fadeIn 0.3s ease-out' }}>
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white">Scans</h2>
          <p className="text-sm text-slate-400 mt-1">Run and manage security scans</p>
        </div>
        <button
          onClick={openCreate}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl gradient-bg text-white text-sm font-semibold
            shadow-lg shadow-violet-500/20 hover:shadow-violet-500/40 hover:scale-[1.02] active:scale-[0.98] transition-all duration-200"
        >
          <Plus className="w-4 h-4" />
          New Scan
        </button>
      </div>

      {/* Table */}
      <DataTable columns={columns} data={scans} loading={loading} emptyMessage="No scans found" emptyDescription="Launch your first scan to discover vulnerabilities." />

      {/* Create Scan Modal */}
      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Create New Scan" size="lg">
        {error && (
          <div className="mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 flex items-center gap-3">
            <AlertCircle className="w-4 h-4 text-rose-400" />
            <p className="text-sm text-rose-300">{error}</p>
          </div>
        )}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-2">Scan Name</label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g., Monthly Full Scan"
              required
              className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:border-violet-500/50 focus:ring-2 focus:ring-violet-500/20 transition-all"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-2">Scan Type</label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {SCAN_TYPES.map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setForm({ ...form, scan_type: type })}
                  className={`px-3 py-2.5 rounded-xl text-xs font-medium capitalize transition-all duration-200 border ${
                    form.scan_type === type
                      ? 'bg-violet-500/20 text-violet-300 border-violet-500/30'
                      : 'bg-white/5 text-slate-400 border-white/5 hover:bg-white/10'
                  }`}
                >
                  {type}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-2">Target Assets</label>
            <input
              type="text"
              value={form.target_assets}
              onChange={(e) => setForm({ ...form, target_assets: e.target.value })}
              placeholder="Comma-separated asset names or IDs"
              className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:border-violet-500/50 focus:ring-2 focus:ring-violet-500/20 transition-all"
            />
            <p className="text-xs text-slate-500 mt-1">Leave empty to scan all assets</p>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-2">Description</label>
            <textarea
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Optional scan description..."
              rows={3}
              className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:border-violet-500/50 focus:ring-2 focus:ring-violet-500/20 transition-all resize-none"
            />
          </div>
          <div className="flex justify-end gap-3 pt-4 border-t border-white/5">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2.5 rounded-xl text-sm font-medium text-slate-300 hover:text-white hover:bg-white/5 transition-all">Cancel</button>
            <button type="submit" disabled={submitting} className="px-6 py-2.5 rounded-xl gradient-bg text-white text-sm font-semibold shadow-lg shadow-violet-500/20 disabled:opacity-50 transition-all flex items-center gap-2">
              {submitting ? (
                <div className="w-4 h-4 rounded-full border-2 border-white/40 border-t-white animate-spin" />
              ) : (
                <Play className="w-4 h-4" />
              )}
              Launch Scan
            </button>
          </div>
        </form>
      </Modal>

      {/* Scan Detail Modal */}
      <Modal isOpen={!!detailScan} onClose={() => setDetailScan(null)} title="Scan Details" size="lg">
        {detailScan && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-white/[0.03] border border-white/5">
                <p className="text-xs text-slate-500 mb-1">Name</p>
                <p className="text-sm font-medium text-white">{detailScan.name}</p>
              </div>
              <div className="p-4 rounded-xl bg-white/[0.03] border border-white/5">
                <p className="text-xs text-slate-500 mb-1">Type</p>
                <p className="text-sm font-medium text-white capitalize">{detailScan.scan_type}</p>
              </div>
              <div className="p-4 rounded-xl bg-white/[0.03] border border-white/5">
                <p className="text-xs text-slate-500 mb-1">Status</p>
                <StatusBadge status={detailScan.status} />
              </div>
              <div className="p-4 rounded-xl bg-white/[0.03] border border-white/5">
                <p className="text-xs text-slate-500 mb-1">Findings</p>
                <p className="text-sm font-medium text-white">{detailScan.findings_count ?? 0}</p>
              </div>
              <div className="p-4 rounded-xl bg-white/[0.03] border border-white/5">
                <p className="text-xs text-slate-500 mb-1">Created By</p>
                <p className="text-sm font-medium text-white">{detailScan.created_by || '—'}</p>
              </div>
              <div className="p-4 rounded-xl bg-white/[0.03] border border-white/5">
                <p className="text-xs text-slate-500 mb-1">Started At</p>
                <p className="text-sm font-medium text-white">
                  {detailScan.started_at ? new Date(detailScan.started_at).toLocaleString() : '—'}
                </p>
              </div>
            </div>
            {detailScan.status === 'running' && (
              <div className="p-4 rounded-xl bg-blue-500/5 border border-blue-500/10">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs text-blue-400 font-medium">Scan in progress...</span>
                  <span className="text-xs text-blue-300">{getProgressPercent(detailScan)}%</span>
                </div>
                <div className="w-full h-2 rounded-full bg-white/5 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-blue-500 to-cyan-400 transition-all duration-1000"
                    style={{ width: `${getProgressPercent(detailScan)}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
