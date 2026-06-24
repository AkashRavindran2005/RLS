import { useState, useEffect } from 'react';
import apiClient from '../api/client';
import DataTable from '../components/DataTable';
import SeverityBadge from '../components/SeverityBadge';
import StatusBadge from '../components/StatusBadge';
import Modal from '../components/Modal';

export default function Findings() {
  const [findings, setFindings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [currentFinding, setCurrentFinding] = useState(null);

  useEffect(() => {
    fetchFindings();
  }, []);

  const fetchFindings = async () => {
    try {
      setLoading(true);
      const res = await apiClient.get('/v1/findings');
      setFindings(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (finding) => {
    setCurrentFinding(finding);
    setModalOpen(true);
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    try {
      await apiClient.put(`/v1/findings/${currentFinding.id}`, { status: currentFinding.status });
      setModalOpen(false);
      fetchFindings();
    } catch (err) {
      console.error('Error updating finding', err);
    }
  };

  const columns = [
    { key: 'vulnerability_id', label: 'Vulnerability ID' },
    { key: 'asset_id', label: 'Asset ID' },
    { key: 'scan_id', label: 'Scan ID' },
    { 
      key: 'status', 
      label: 'Status',
      render: (val) => <StatusBadge status={val} />
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (_, row) => (
        <button onClick={() => handleEdit(row)} className="text-blue-400 hover:text-blue-300">
          Edit Status
        </button>
      )
    }
  ];

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-violet-400 to-blue-400">Findings</h1>
      </div>

      <div className="bg-slate-800/50 backdrop-blur-xl border border-white/10 rounded-2xl p-6">
        <DataTable columns={columns} data={findings} searchable={true} loading={loading} />
      </div>

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Update Finding Status">
        <form onSubmit={handleUpdate} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">Status</label>
            <select
              value={currentFinding?.status || ''}
              onChange={(e) => setCurrentFinding({...currentFinding, status: e.target.value})}
              className="w-full bg-slate-800/50 border border-white/10 rounded-lg p-3 outline-none focus:ring-2 focus:ring-violet-500"
            >
              <option value="open">Open</option>
              <option value="in_progress">In Progress</option>
              <option value="resolved">Resolved</option>
              <option value="false_positive">False Positive</option>
            </select>
          </div>
          <button type="submit" className="w-full bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 p-3 rounded-lg font-medium transition-all">
            Save Changes
          </button>
        </form>
      </Modal>
    </div>
  );
}
