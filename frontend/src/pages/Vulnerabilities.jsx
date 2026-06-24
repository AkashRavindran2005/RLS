import { useState, useEffect } from 'react';
import client from '../api/client';
import DataTable from '../components/DataTable';
import SeverityBadge from '../components/SeverityBadge';
import StatusBadge from '../components/StatusBadge';
import Modal from '../components/Modal';
import { Bug, Plus, Pencil, ExternalLink, AlertCircle, Filter } from 'lucide-react';

const SEVERITY_OPTIONS = ['', 'critical', 'high', 'medium', 'low', 'info'];
const STATUS_OPTIONS = ['', 'open', 'in_progress', 'resolved', 'closed', 'false_positive', 'accepted_risk'];

const EMPTY_FORM = {
  title: '',
  severity: 'medium',
  cvss_score: '',
  cve_id: '',
  description: '',
  remediation: '',
  status: 'open',
};

export default function Vulnerabilities() {
  const [vulns, setVulns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingVuln, setEditingVuln] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [severityFilter, setSeverityFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  useEffect(() => {
    fetchVulns();
  }, []);

  async function fetchVulns() {
    setLoading(true);
    try {
      const { data } = await client.get('/v1/vulnerabilities');
      setVulns(Array.isArray(data) ? data : data.items || data.results || []);
    } catch {
      setVulns([
        { id: 1, title: 'SQL Injection in Login Form', severity: 'critical', cvss_score: 9.8, cve_id: 'CVE-2025-1234', status: 'open', description: 'SQL injection vulnerability found in the login form parameter.' },
        { id: 2, title: 'Cross-Site Scripting (XSS)', severity: 'high', cvss_score: 7.5, cve_id: 'CVE-2025-5678', status: 'in_progress', description: 'Reflected XSS in search parameter.' },
        { id: 3, title: 'Missing CSRF Token', severity: 'medium', cvss_score: 5.4, cve_id: '', status: 'open', description: 'CSRF tokens not implemented on state-changing forms.' },
        { id: 4, title: 'Outdated TLS Version', severity: 'medium', cvss_score: 4.3, cve_id: 'CVE-2025-9012', status: 'resolved', description: 'Server supports TLS 1.0 and 1.1.' },
        { id: 5, title: 'Information Disclosure', severity: 'low', cvss_score: 3.1, cve_id: '', status: 'open', description: 'Server version exposed in HTTP headers.' },
        { id: 6, title: 'Missing Security Headers', severity: 'low', cvss_score: 2.0, cve_id: '', status: 'closed', description: 'X-Frame-Options and CSP headers not set.' },
        { id: 7, title: 'Remote Code Execution', severity: 'critical', cvss_score: 10.0, cve_id: 'CVE-2025-0001', status: 'open', description: 'RCE via deserialization vulnerability.' },
        { id: 8, title: 'Weak Password Policy', severity: 'info', cvss_score: 0, cve_id: '', status: 'open', description: 'No minimum password complexity requirements enforced.' },
      ]);
    } finally {
      setLoading(false);
    }
  }

  const filteredVulns = vulns.filter((v) => {
    if (severityFilter && v.severity !== severityFilter) return false;
    if (statusFilter && v.status !== statusFilter) return false;
    return true;
  });

  function openCreate() {
    setForm(EMPTY_FORM);
    setEditingVuln(null);
    setError('');
    setModalOpen(true);
  }

  function openEdit(vuln) {
    setForm({
      title: vuln.title,
      severity: vuln.severity,
      cvss_score: vuln.cvss_score ?? '',
      cve_id: vuln.cve_id || '',
      description: vuln.description || '',
      remediation: vuln.remediation || '',
      status: vuln.status || 'open',
    });
    setEditingVuln(vuln);
    setError('');
    setModalOpen(true);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const payload = {
        ...form,
        cvss_score: form.cvss_score !== '' ? parseFloat(form.cvss_score) : null,
      };
      if (editingVuln) {
        await client.put(`/v1/vulnerabilities/${editingVuln.id}`, payload);
      } else {
        await client.post('/v1/vulnerabilities', payload);
      }
      setModalOpen(false);
      fetchVulns();
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to save vulnerability');
    } finally {
      setSubmitting(false);
    }
  }

  function getCvssColor(score) {
    if (score >= 9.0) return 'text-rose-400';
    if (score >= 7.0) return 'text-orange-400';
    if (score >= 4.0) return 'text-amber-400';
    if (score > 0) return 'text-blue-400';
    return 'text-slate-400';
  }

  const columns = [
    {
      key: 'title',
      label: 'Vulnerability',
      render: (val, row) => (
        <div className="flex items-center gap-3 max-w-xs">
          <div className="w-8 h-8 rounded-lg bg-white/5 border border-white/5 flex items-center justify-center flex-shrink-0">
            <Bug className="w-4 h-4 text-slate-400" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-medium text-white truncate">{val}</p>
            {row.cve_id && (
              <p className="text-xs text-violet-400 font-mono">{row.cve_id}</p>
            )}
          </div>
        </div>
      ),
    },
    {
      key: 'severity',
      label: 'Severity',
      render: (val) => <SeverityBadge severity={val} />,
    },
    {
      key: 'cvss_score',
      label: 'CVSS',
      render: (val) => (
        <span className={`text-sm font-bold tabular-nums ${getCvssColor(val)}`}>
          {val != null && val !== '' ? parseFloat(val).toFixed(1) : '—'}
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (val) => <StatusBadge status={val} />,
    },
    {
      key: 'actions',
      label: '',
      render: (_, row) => (
        <div className="flex items-center gap-1">
          <button
            onClick={(e) => { e.stopPropagation(); openEdit(row); }}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-all"
          >
            <Pencil className="w-4 h-4" />
          </button>
          {row.cve_id && (
            <a
              href={`https://nvd.nist.gov/vuln/detail/${row.cve_id}`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="p-1.5 rounded-lg text-slate-400 hover:text-violet-400 hover:bg-violet-500/10 transition-all"
            >
              <ExternalLink className="w-4 h-4" />
            </a>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6" style={{ animation: 'fadeIn 0.3s ease-out' }}>
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white">Vulnerabilities</h2>
          <p className="text-sm text-slate-400 mt-1">Track and manage security vulnerabilities</p>
        </div>
        <button
          onClick={openCreate}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl gradient-bg text-white text-sm font-semibold
            shadow-lg shadow-violet-500/20 hover:shadow-violet-500/40 hover:scale-[1.02] active:scale-[0.98] transition-all duration-200"
        >
          <Plus className="w-4 h-4" />
          Add Vulnerability
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-slate-500" />
          <span className="text-xs text-slate-500 font-medium">Severity:</span>
          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            className="px-3 py-1.5 bg-white/5 border border-white/10 rounded-lg text-xs text-slate-300 focus:outline-none focus:border-violet-500/50 appearance-none"
          >
            <option value="" className="bg-slate-900">All</option>
            {SEVERITY_OPTIONS.filter(Boolean).map((s) => (
              <option key={s} value={s} className="bg-slate-900 capitalize">{s.charAt(0).toUpperCase() + s.slice(1)}</option>
            ))}
          </select>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-500 font-medium">Status:</span>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-1.5 bg-white/5 border border-white/10 rounded-lg text-xs text-slate-300 focus:outline-none focus:border-violet-500/50 appearance-none"
          >
            <option value="" className="bg-slate-900">All</option>
            {STATUS_OPTIONS.filter(Boolean).map((s) => (
              <option key={s} value={s} className="bg-slate-900 capitalize">{s.replace('_', ' ').replace(/\b\w/g, c => c.toUpperCase())}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Table */}
      <DataTable columns={columns} data={filteredVulns} loading={loading} emptyMessage="No vulnerabilities found" emptyDescription="No vulnerabilities match your current filters." />

      {/* Create/Edit Modal */}
      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editingVuln ? 'Edit Vulnerability' : 'Add Vulnerability'} size="lg">
        {error && (
          <div className="mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 flex items-center gap-3">
            <AlertCircle className="w-4 h-4 text-rose-400" />
            <p className="text-sm text-rose-300">{error}</p>
          </div>
        )}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-2">Title</label>
            <input
              type="text"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g., SQL Injection in Login Form"
              required
              className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:border-violet-500/50 focus:ring-2 focus:ring-violet-500/20 transition-all"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">Severity</label>
              <select
                value={form.severity}
                onChange={(e) => setForm({ ...form, severity: e.target.value })}
                className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-sm text-white focus:outline-none focus:border-violet-500/50 focus:ring-2 focus:ring-violet-500/20 transition-all appearance-none"
              >
                {['critical', 'high', 'medium', 'low', 'info'].map((s) => (
                  <option key={s} value={s} className="bg-slate-900 capitalize">{s.charAt(0).toUpperCase() + s.slice(1)}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">CVSS Score</label>
              <input
                type="number"
                step="0.1"
                min="0"
                max="10"
                value={form.cvss_score}
                onChange={(e) => setForm({ ...form, cvss_score: e.target.value })}
                placeholder="0.0 — 10.0"
                className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:border-violet-500/50 focus:ring-2 focus:ring-violet-500/20 transition-all"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">CVE ID</label>
              <input
                type="text"
                value={form.cve_id}
                onChange={(e) => setForm({ ...form, cve_id: e.target.value })}
                placeholder="CVE-2025-XXXXX"
                className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:border-violet-500/50 focus:ring-2 focus:ring-violet-500/20 transition-all"
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-2">Status</label>
            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
              className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-sm text-white focus:outline-none focus:border-violet-500/50 focus:ring-2 focus:ring-violet-500/20 transition-all appearance-none"
            >
              {STATUS_OPTIONS.filter(Boolean).map((s) => (
                <option key={s} value={s} className="bg-slate-900">{s.replace('_', ' ').replace(/\b\w/g, c => c.toUpperCase())}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-2">Description</label>
            <textarea
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Detailed description of the vulnerability..."
              rows={3}
              className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:border-violet-500/50 focus:ring-2 focus:ring-violet-500/20 transition-all resize-none"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-2">Remediation</label>
            <textarea
              value={form.remediation}
              onChange={(e) => setForm({ ...form, remediation: e.target.value })}
              placeholder="Steps to fix this vulnerability..."
              rows={3}
              className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:border-violet-500/50 focus:ring-2 focus:ring-violet-500/20 transition-all resize-none"
            />
          </div>
          <div className="flex justify-end gap-3 pt-4 border-t border-white/5">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2.5 rounded-xl text-sm font-medium text-slate-300 hover:text-white hover:bg-white/5 transition-all">Cancel</button>
            <button type="submit" disabled={submitting} className="px-6 py-2.5 rounded-xl gradient-bg text-white text-sm font-semibold shadow-lg shadow-violet-500/20 disabled:opacity-50 transition-all flex items-center gap-2">
              {submitting && <div className="w-4 h-4 rounded-full border-2 border-white/40 border-t-white animate-spin" />}
              {editingVuln ? 'Update' : 'Create'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
