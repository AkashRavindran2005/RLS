import { useState, useEffect } from 'react';
import apiClient from '../api/client';
import DataTable from '../components/DataTable';

export default function AuditLogs() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchLogs();
  }, []);

  const fetchLogs = async () => {
    try {
      setLoading(true);
      const res = await apiClient.get('/v1/audit-logs');
      setLogs(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const getActionColor = (action) => {
    switch(action.toUpperCase()) {
      case 'CREATE': return 'text-emerald-400 bg-emerald-400/10';
      case 'UPDATE': return 'text-blue-400 bg-blue-400/10';
      case 'DELETE': return 'text-rose-400 bg-rose-400/10';
      default: return 'text-slate-400 bg-slate-400/10';
    }
  };

  const columns = [
    { 
      key: 'created_at', 
      label: 'Timestamp',
      render: (val) => new Date(val).toLocaleString()
    },
    { key: 'user_id', label: 'User ID' },
    { 
      key: 'action', 
      label: 'Action',
      render: (val) => (
        <span className={`px-2.5 py-1 text-xs font-semibold rounded-full ${getActionColor(val)}`}>
          {val}
        </span>
      )
    },
    { key: 'resource_type', label: 'Resource Type' },
    { key: 'resource_id', label: 'Resource ID' },
    { key: 'ip_address', label: 'IP Address' }
  ];

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-violet-400 to-blue-400">Audit Logs</h1>
      </div>

      <div className="bg-slate-800/50 backdrop-blur-xl border border-white/10 rounded-2xl p-6">
        <DataTable columns={columns} data={logs} searchable={true} loading={loading} />
      </div>
    </div>
  );
}
