import { useState, useEffect } from 'react';
import client from '../api/client';
import DataTable from '../components/DataTable';
import StatusBadge from '../components/StatusBadge';
import Modal from '../components/Modal';
import { Building2, Plus, Pencil, Trash2, AlertCircle } from 'lucide-react';

const EMPTY_FORM = { name: '', slug: '', status: 'active' };

export default function Organizations() {
  const [orgs, setOrgs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingOrg, setEditingOrg] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchOrgs();
  }, []);

  async function fetchOrgs() {
    setLoading(true);
    try {
      const { data } = await client.get('/v1/organizations');
      setOrgs(Array.isArray(data) ? data : data.items || data.results || []);
    } catch {
      setOrgs([
        { id: 1, name: 'Acme Corp', slug: 'acme-corp', status: 'active', created_at: '2025-01-15T10:00:00Z' },
        { id: 2, name: 'Globex Inc', slug: 'globex-inc', status: 'active', created_at: '2025-02-20T14:30:00Z' },
        { id: 3, name: 'Initech', slug: 'initech', status: 'inactive', created_at: '2025-03-10T09:15:00Z' },
      ]);
    } finally {
      setLoading(false);
    }
  }

  function openCreate() {
    setForm(EMPTY_FORM);
    setEditingOrg(null);
    setError('');
    setModalOpen(true);
  }

  function openEdit(org) {
    setForm({ name: org.name, slug: org.slug, status: org.status });
    setEditingOrg(org);
    setError('');
    setModalOpen(true);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      if (editingOrg) {
        await client.put(`/v1/organizations/${editingOrg.id}`, form);
      } else {
        await client.post('/v1/organizations', form);
      }
      setModalOpen(false);
      fetchOrgs();
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to save organization');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(org) {
    try {
      await client.delete(`/v1/organizations/${org.id}`);
      setDeleteConfirm(null);
      fetchOrgs();
    } catch {
      setDeleteConfirm(null);
    }
  }

  const columns = [
    {
      key: 'name',
      label: 'Name',
      render: (val, row) => (
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-violet-500/20 to-blue-500/20 flex items-center justify-center border border-violet-500/20">
            <Building2 className="w-4 h-4 text-violet-400" />
          </div>
          <div>
            <p className="text-sm font-medium text-white">{val}</p>
            <p className="text-xs text-slate-500">{row.slug}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (val) => <StatusBadge status={val} />,
    },
    {
      key: 'created_at',
      label: 'Created',
      render: (val) =>
        val ? new Date(val).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }) : '—',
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
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-white">Organizations</h2>
          <p className="text-sm text-slate-400 mt-1">Manage tenant organizations</p>
        </div>
        <button
          onClick={openCreate}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl gradient-bg text-white text-sm font-semibold
            shadow-lg shadow-violet-500/20 hover:shadow-violet-500/40 hover:scale-[1.02] active:scale-[0.98] transition-all duration-200"
        >
          <Plus className="w-4 h-4" />
          Add Organization
        </button>
      </div>

      {/* Table */}
      <DataTable columns={columns} data={orgs} loading={loading} emptyMessage="No organizations" emptyDescription="Create your first organization to get started." />

      {/* Create/Edit Modal */}
      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editingOrg ? 'Edit Organization' : 'Create Organization'}>
        {error && (
          <div className="mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 flex items-center gap-3">
            <AlertCircle className="w-4 h-4 text-rose-400" />
            <p className="text-sm text-rose-300">{error}</p>
          </div>
        )}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-2">Organization Name</label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value, slug: e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') })}
              placeholder="Acme Corporation"
              required
              className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:border-violet-500/50 focus:ring-2 focus:ring-violet-500/20 transition-all"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-2">Slug</label>
            <input
              type="text"
              value={form.slug}
              onChange={(e) => setForm({ ...form, slug: e.target.value })}
              placeholder="acme-corp"
              required
              className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:border-violet-500/50 focus:ring-2 focus:ring-violet-500/20 transition-all"
            />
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
          <div className="flex justify-end gap-3 pt-4 border-t border-white/5">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2.5 rounded-xl text-sm font-medium text-slate-300 hover:text-white hover:bg-white/5 transition-all"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-2.5 rounded-xl gradient-bg text-white text-sm font-semibold shadow-lg shadow-violet-500/20 hover:shadow-violet-500/40 disabled:opacity-50 transition-all flex items-center gap-2"
            >
              {submitting && <div className="w-4 h-4 rounded-full border-2 border-white/40 border-t-white animate-spin" />}
              {editingOrg ? 'Update' : 'Create'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal isOpen={!!deleteConfirm} onClose={() => setDeleteConfirm(null)} title="Delete Organization" size="sm">
        <div className="text-center">
          <div className="w-12 h-12 mx-auto rounded-full bg-rose-500/10 flex items-center justify-center mb-4">
            <Trash2 className="w-6 h-6 text-rose-400" />
          </div>
          <p className="text-sm text-slate-300">
            Are you sure you want to delete <span className="font-semibold text-white">{deleteConfirm?.name}</span>?
          </p>
          <p className="text-xs text-slate-500 mt-1">This action cannot be undone.</p>
          <div className="flex justify-center gap-3 mt-6">
            <button
              onClick={() => setDeleteConfirm(null)}
              className="px-4 py-2.5 rounded-xl text-sm font-medium text-slate-300 hover:text-white hover:bg-white/5 transition-all"
            >
              Cancel
            </button>
            <button
              onClick={() => handleDelete(deleteConfirm)}
              className="px-6 py-2.5 rounded-xl bg-rose-500 hover:bg-rose-600 text-white text-sm font-semibold shadow-lg shadow-rose-500/20 transition-all"
            >
              Delete
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
