import { useState, useEffect } from 'react';
import client from '../api/client';
import DataTable from '../components/DataTable';
import StatusBadge from '../components/StatusBadge';
import Modal from '../components/Modal';
import {
  Server,
  Globe,
  Smartphone,
  Cloud,
  Monitor,
  Plus,
  Pencil,
  Trash2,
  AlertCircle,
  Filter,
} from 'lucide-react';

const ASSET_TYPES = [
  { value: '', label: 'All Types', icon: Filter },
  { value: 'web_app', label: 'Web App', icon: Globe },
  { value: 'server', label: 'Server', icon: Server },
  { value: 'api', label: 'API', icon: Cloud },
  { value: 'mobile_app', label: 'Mobile App', icon: Smartphone },
  { value: 'desktop', label: 'Desktop', icon: Monitor },
];

const ENVIRONMENTS = ['production', 'staging', 'development', 'testing'];

const EMPTY_FORM = {
  name: '',
  asset_type: 'web_app',
  url: '',
  ip_address: '',
  environment: 'production',
  status: 'active',
  description: '',
};

function AssetTypeIcon({ type }) {
  const config = {
    web_app: { icon: Globe, color: 'text-blue-400', bg: 'bg-blue-500/15', border: 'border-blue-500/20' },
    server: { icon: Server, color: 'text-emerald-400', bg: 'bg-emerald-500/15', border: 'border-emerald-500/20' },
    api: { icon: Cloud, color: 'text-violet-400', bg: 'bg-violet-500/15', border: 'border-violet-500/20' },
    mobile_app: { icon: Smartphone, color: 'text-amber-400', bg: 'bg-amber-500/15', border: 'border-amber-500/20' },
    desktop: { icon: Monitor, color: 'text-cyan-400', bg: 'bg-cyan-500/15', border: 'border-cyan-500/20' },
  };
  const c = config[type] || config.server;
  const Icon = c.icon;
  return (
    <div className={`w-8 h-8 rounded-lg ${c.bg} border ${c.border} flex items-center justify-center`}>
      <Icon className={`w-4 h-4 ${c.color}`} />
    </div>
  );
}

export default function Assets() {
  const [assets, setAssets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingAsset, setEditingAsset] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchAssets();
  }, []);

  async function fetchAssets() {
    setLoading(true);
    try {
      const { data } = await client.get('/v1/assets');
      setAssets(Array.isArray(data) ? data : data.items || data.results || []);
    } catch {
      setAssets([
        { id: 1, name: 'Main Website', asset_type: 'web_app', url: 'https://example.com', ip_address: '', environment: 'production', status: 'active' },
        { id: 2, name: 'API Gateway', asset_type: 'api', url: 'https://api.example.com', ip_address: '', environment: 'production', status: 'active' },
        { id: 3, name: 'DB Server 01', asset_type: 'server', url: '', ip_address: '10.0.1.50', environment: 'production', status: 'active' },
        { id: 4, name: 'Mobile App iOS', asset_type: 'mobile_app', url: '', ip_address: '', environment: 'production', status: 'active' },
        { id: 5, name: 'Staging Server', asset_type: 'server', url: '', ip_address: '10.0.2.10', environment: 'staging', status: 'active' },
        { id: 6, name: 'Admin Portal', asset_type: 'web_app', url: 'https://admin.example.com', ip_address: '', environment: 'production', status: 'inactive' },
      ]);
    } finally {
      setLoading(false);
    }
  }

  const filteredAssets = typeFilter
    ? assets.filter((a) => a.asset_type === typeFilter)
    : assets;

  function openCreate() {
    setForm(EMPTY_FORM);
    setEditingAsset(null);
    setError('');
    setModalOpen(true);
  }

  function openEdit(asset) {
    setForm({
      name: asset.name,
      asset_type: asset.asset_type,
      url: asset.url || '',
      ip_address: asset.ip_address || '',
      environment: asset.environment || 'production',
      status: asset.status || 'active',
      description: asset.description || '',
    });
    setEditingAsset(asset);
    setError('');
    setModalOpen(true);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      if (editingAsset) {
        await client.put(`/v1/assets/${editingAsset.id}`, form);
      } else {
        await client.post('/v1/assets', form);
      }
      setModalOpen(false);
      fetchAssets();
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to save asset');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(asset) {
    try {
      await client.delete(`/v1/assets/${asset.id}`);
      setDeleteConfirm(null);
      fetchAssets();
    } catch {
      setDeleteConfirm(null);
    }
  }

  const columns = [
    {
      key: 'name',
      label: 'Asset',
      render: (val, row) => (
        <div className="flex items-center gap-3">
          <AssetTypeIcon type={row.asset_type} />
          <div>
            <p className="text-sm font-medium text-white">{val}</p>
            <p className="text-xs text-slate-500 capitalize">{row.asset_type?.replace('_', ' ')}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'url',
      label: 'URL / IP',
      render: (val, row) => (
        <span className="text-sm text-slate-300 font-mono">
          {val || row.ip_address || '—'}
        </span>
      ),
    },
    {
      key: 'environment',
      label: 'Environment',
      render: (val) => (
        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-white/5 text-slate-300 capitalize">
          {val || '—'}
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
      label: 'Actions',
      render: (_, row) => (
        <div className="flex items-center gap-1">
          <button
            onClick={(e) => { e.stopPropagation(); openEdit(row); }}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-all"
          >
            <Pencil className="w-4 h-4" />
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); setDeleteConfirm(row); }}
            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-all"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6" style={{ animation: 'fadeIn 0.3s ease-out' }}>
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white">Assets</h2>
          <p className="text-sm text-slate-400 mt-1">Manage your digital assets</p>
        </div>
        <button
          onClick={openCreate}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl gradient-bg text-white text-sm font-semibold
            shadow-lg shadow-violet-500/20 hover:shadow-violet-500/40 hover:scale-[1.02] active:scale-[0.98] transition-all duration-200"
        >
          <Plus className="w-4 h-4" />
          Add Asset
        </button>
      </div>

      {/* Type Filter */}
      <div className="flex flex-wrap gap-2">
        {ASSET_TYPES.map((type) => {
          const Icon = type.icon;
          const isActive = typeFilter === type.value;
          return (
            <button
              key={type.value}
              onClick={() => setTypeFilter(type.value)}
              className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium transition-all duration-200
                ${isActive
                  ? 'bg-violet-500/20 text-violet-300 border border-violet-500/30'
                  : 'bg-white/5 text-slate-400 border border-white/5 hover:bg-white/10 hover:text-slate-200'
                }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {type.label}
            </button>
          );
        })}
      </div>

      {/* Table */}
      <DataTable columns={columns} data={filteredAssets} loading={loading} emptyMessage="No assets found" emptyDescription="Add your first asset to start monitoring." />

      {/* Create/Edit Modal */}
      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editingAsset ? 'Edit Asset' : 'Add Asset'} size="lg">
        {error && (
          <div className="mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 flex items-center gap-3">
            <AlertCircle className="w-4 h-4 text-rose-400" />
            <p className="text-sm text-rose-300">{error}</p>
          </div>
        )}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">Name</label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="My Application"
                required
                className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:border-violet-500/50 focus:ring-2 focus:ring-violet-500/20 transition-all"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">Type</label>
              <select
                value={form.asset_type}
                onChange={(e) => setForm({ ...form, asset_type: e.target.value })}
                className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-sm text-white focus:outline-none focus:border-violet-500/50 focus:ring-2 focus:ring-violet-500/20 transition-all appearance-none"
              >
                <option value="web_app" className="bg-slate-900">Web App</option>
                <option value="server" className="bg-slate-900">Server</option>
                <option value="api" className="bg-slate-900">API</option>
                <option value="mobile_app" className="bg-slate-900">Mobile App</option>
                <option value="desktop" className="bg-slate-900">Desktop</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">URL</label>
              <input
                type="text"
                value={form.url}
                onChange={(e) => setForm({ ...form, url: e.target.value })}
                placeholder="https://example.com"
                className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:border-violet-500/50 focus:ring-2 focus:ring-violet-500/20 transition-all"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">IP Address</label>
              <input
                type="text"
                value={form.ip_address}
                onChange={(e) => setForm({ ...form, ip_address: e.target.value })}
                placeholder="10.0.1.50"
                className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:border-violet-500/50 focus:ring-2 focus:ring-violet-500/20 transition-all"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">Environment</label>
              <select
                value={form.environment}
                onChange={(e) => setForm({ ...form, environment: e.target.value })}
                className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-sm text-white focus:outline-none focus:border-violet-500/50 focus:ring-2 focus:ring-violet-500/20 transition-all appearance-none"
              >
                {ENVIRONMENTS.map((env) => (
                  <option key={env} value={env} className="bg-slate-900 capitalize">{env.charAt(0).toUpperCase() + env.slice(1)}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-sm text-white focus:outline-none focus:border-violet-500/50 focus:ring-2 focus:ring-violet-500/20 transition-all appearance-none"
              >
                <option value="active" className="bg-slate-900">Active</option>
                <option value="inactive" className="bg-slate-900">Inactive</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-2">Description</label>
            <textarea
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Optional description..."
              rows={3}
              className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:border-violet-500/50 focus:ring-2 focus:ring-violet-500/20 transition-all resize-none"
            />
          </div>
          <div className="flex justify-end gap-3 pt-4 border-t border-white/5">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2.5 rounded-xl text-sm font-medium text-slate-300 hover:text-white hover:bg-white/5 transition-all">Cancel</button>
            <button type="submit" disabled={submitting} className="px-6 py-2.5 rounded-xl gradient-bg text-white text-sm font-semibold shadow-lg shadow-violet-500/20 disabled:opacity-50 transition-all flex items-center gap-2">
              {submitting && <div className="w-4 h-4 rounded-full border-2 border-white/40 border-t-white animate-spin" />}
              {editingAsset ? 'Update' : 'Create'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation */}
      <Modal isOpen={!!deleteConfirm} onClose={() => setDeleteConfirm(null)} title="Delete Asset" size="sm">
        <div className="text-center">
          <div className="w-12 h-12 mx-auto rounded-full bg-rose-500/10 flex items-center justify-center mb-4">
            <Trash2 className="w-6 h-6 text-rose-400" />
          </div>
          <p className="text-sm text-slate-300">Are you sure you want to delete <span className="font-semibold text-white">{deleteConfirm?.name}</span>?</p>
          <p className="text-xs text-slate-500 mt-1">This action cannot be undone.</p>
          <div className="flex justify-center gap-3 mt-6">
            <button onClick={() => setDeleteConfirm(null)} className="px-4 py-2.5 rounded-xl text-sm font-medium text-slate-300 hover:text-white hover:bg-white/5 transition-all">Cancel</button>
            <button onClick={() => handleDelete(deleteConfirm)} className="px-6 py-2.5 rounded-xl bg-rose-500 hover:bg-rose-600 text-white text-sm font-semibold shadow-lg shadow-rose-500/20 transition-all">Delete</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
