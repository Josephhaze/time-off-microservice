import React, { useState, useEffect } from 'react';
import { Calendar, Clock, MapPin, User, RefreshCw, CheckCircle, XCircle, AlertCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface Balance {
  employeeId: string;
  locationId: string;
  balance: number;
  lastSyncedAt: string;
}

interface TimeOffRequest {
  id: number;
  startDate: string;
  endDate: string;
  amount: number;
  status: string;
}

export default function App() {
  const [viewMode, setViewMode] = useState<'employee' | 'manager'>('employee');
  const [employeeId, setEmployeeId] = useState('emp1');
  const [locationId, setLocationId] = useState('loc1');
  const [balance, setBalance] = useState<Balance | null>(null);
  const [requests, setRequests] = useState<TimeOffRequest[]>([]);
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [formData, setFormData] = useState<{
    startDate: string;
    endDate: string;
    amount: number | '';
  }>({
    startDate: '',
    endDate: '',
    amount: 0,
  });

  useEffect(() => {
    if (formData.startDate && formData.endDate) {
      const start = new Date(formData.startDate);
      const end = new Date(formData.endDate);
      
      // Reset time to midnight for accurate day calculation
      start.setHours(0, 0, 0, 0);
      end.setHours(0, 0, 0, 0);

      const diffTime = end.getTime() - start.getTime();
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;

      if (diffDays > 0) {
        setFormData(prev => ({ ...prev, amount: diffDays }));
        setError(null);
      } else if (diffTime < 0) {
        setFormData(prev => ({ ...prev, amount: 0 }));
        setError('End date cannot be before start date');
      } else {
        setFormData(prev => ({ ...prev, amount: 0 }));
      }
    }
  }, [formData.startDate, formData.endDate]);

  const fetchBalance = async () => {
    try {
      const res = await fetch(`/api/time-off/balance?employeeId=${employeeId}&locationId=${locationId}`);
      if (!res.ok) {
        const errorData = await res.json().catch(() => ({ message: 'Non-JSON error response' }));
        throw new Error(errorData.message || `Error ${res.status}: ${res.statusText}`);
      }
      const data = await res.json();
      setBalance(data);
      setError(null);
    } catch (err: any) {
      console.error('Fetch balance error:', err);
      setError(`Failed to fetch balance: ${err.message}`);
    }
  };

  const fetchRequests = async () => {
    try {
      const url = viewMode === 'employee' 
        ? `/api/time-off/requests?employeeId=${employeeId}&locationId=${locationId}`
        : '/api/time-off/pending';
      const res = await fetch(url);
      if (!res.ok) throw new Error('Failed to fetch requests');
      const data = await res.json();
      setRequests(data);
    } catch (err: any) {
      console.error('Fetch requests error:', err);
    }
  };

  const handleRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const amount = formData.amount === '' ? 0 : formData.amount;
      if (amount <= 0) throw new Error('Amount must be greater than 0');

      const res = await fetch('/api/time-off/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...formData, amount, employeeId, locationId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Request failed');
      
      fetchRequests();
      setFormData({ startDate: '', endDate: '', amount: 0 });
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async (id: number) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/time-off/approve/${id}`, { method: 'POST' });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.message || 'Approval failed');
      }
      fetchRequests();
      if (viewMode === 'employee') fetchBalance();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleReject = async (id: number) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/time-off/reject/${id}`, { method: 'POST' });
      if (!res.ok) throw new Error('Rejection failed');
      fetchRequests();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const triggerBatchSync = async () => {
    setSyncing(true);
    try {
      await fetch('/api/time-off/sync', { method: 'POST' });
      if (viewMode === 'employee') await fetchBalance();
      await fetchRequests();
    } catch (err) {
      setError('Sync failed');
    } finally {
      setSyncing(false);
    }
  };

  useEffect(() => {
    if (viewMode === 'employee') fetchBalance();
    fetchRequests();
  }, [employeeId, locationId, viewMode]);

  useEffect(() => {
    setError(null);
  }, [viewMode]);

  return (
    <div className="min-h-screen bg-[#F5F5F0] text-[#1A1A1A] font-sans p-8">
      <div className="max-w-4xl mx-auto space-y-8">
        {/* Header */}
        <header className="flex justify-between items-end border-b border-[#1A1A1A]/10 pb-6">
          <div>
            <h1 className="text-4xl font-light tracking-tight">Time-Off Microservice</h1>
            <p className="text-sm uppercase tracking-widest opacity-50 mt-1">Time-Off Microservice</p>
          </div>
          <div className="flex gap-4">
            <div className="flex items-center gap-1 bg-white p-1 rounded-full border border-[#1A1A1A]/10 text-xs font-medium">
              <button 
                onClick={() => setViewMode('employee')}
                className={`px-4 py-1.5 rounded-full transition-colors ${viewMode === 'employee' ? 'bg-[#1A1A1A] text-white' : 'hover:bg-gray-100'}`}
              >
                Employee
              </button>
              <button 
                onClick={() => setViewMode('manager')}
                className={`px-4 py-1.5 rounded-full transition-colors ${viewMode === 'manager' ? 'bg-[#1A1A1A] text-white' : 'hover:bg-gray-100'}`}
              >
                Manager
              </button>
            </div>
            {viewMode === 'employee' && (
              <>
                <div className="flex items-center gap-2 bg-white px-4 py-2 rounded-full border border-[#1A1A1A]/10 text-sm">
                  <User size={16} />
                  <select 
                    value={employeeId} 
                    onChange={(e) => setEmployeeId(e.target.value)}
                    className="bg-transparent outline-none cursor-pointer"
                  >
                    <option value="emp1">Employee 1</option>
                    <option value="emp2">Employee 2</option>
                  </select>
                </div>
                <div className="flex items-center gap-2 bg-white px-4 py-2 rounded-full border border-[#1A1A1A]/10 text-sm">
                  <MapPin size={16} />
                  <select 
                    value={locationId} 
                    onChange={(e) => setLocationId(e.target.value)}
                    className="bg-transparent outline-none cursor-pointer"
                  >
                    <option value="loc1">Location 1</option>
                  </select>
                </div>
              </>
            )}
          </div>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {/* Balance Card - Only for Employee */}
          {viewMode === 'employee' && (
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-white p-8 rounded-3xl shadow-sm border border-[#1A1A1A]/5 flex flex-col justify-between"
            >
              <div>
                <div className="flex justify-between items-start">
                  <span className="text-xs uppercase tracking-widest opacity-50">Current Balance</span>
                  <button 
                    onClick={triggerBatchSync}
                    disabled={syncing}
                    className={`p-2 rounded-full hover:bg-gray-100 transition-colors ${syncing ? 'animate-spin' : ''}`}
                  >
                    <RefreshCw size={16} />
                  </button>
                </div>
                <div className="mt-4">
                  <span className="text-6xl font-light">{balance?.balance ?? '--'}</span>
                  <span className="text-xl ml-2 opacity-50">days</span>
                </div>
              </div>
              <p className="text-[10px] uppercase tracking-wider opacity-30 mt-8">
                Last synced: {balance ? new Date(balance.lastSyncedAt).toLocaleTimeString() : 'Never'}
              </p>
            </motion.div>
          )}

          {/* Request Form / Manager Info */}
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className={`${viewMode === 'employee' ? 'md:col-span-2' : 'md:col-span-3'} bg-white p-8 rounded-3xl shadow-sm border border-[#1A1A1A]/5`}
          >
            {viewMode === 'employee' ? (
              <>
                <h2 className="text-xl font-medium mb-6">Request Time Off</h2>
                <form onSubmit={handleRequest} className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-[10px] uppercase tracking-widest opacity-50">Start Date</label>
                      <input 
                        type="date" 
                        required
                        value={formData.startDate}
                        onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                        className="w-full p-3 rounded-xl border border-[#1A1A1A]/10 focus:border-[#1A1A1A] outline-none transition-colors"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] uppercase tracking-widest opacity-50">End Date</label>
                      <input 
                        type="date" 
                        required
                        value={formData.endDate}
                        onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                        className="w-full p-3 rounded-xl border border-[#1A1A1A]/10 focus:border-[#1A1A1A] outline-none transition-colors"
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] uppercase tracking-widest opacity-50">Calculated Amount (Days)</label>
                    <input 
                      type="number" 
                      readOnly
                      value={formData.amount}
                      className="w-full p-3 rounded-xl border border-[#1A1A1A]/10 bg-gray-50 opacity-70 outline-none cursor-not-allowed"
                    />
                  </div>
                  
                  <AnimatePresence>
                    {error && (
                      <motion.div 
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        className="flex items-center gap-2 text-red-500 text-sm bg-red-50 p-3 rounded-xl"
                      >
                        <AlertCircle size={16} />
                        {error}
                      </motion.div>
                    )}
                  </AnimatePresence>

                  <button 
                    type="submit"
                    disabled={loading}
                    className="w-full bg-[#1A1A1A] text-white p-4 rounded-xl font-medium hover:bg-black transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {loading ? <RefreshCw size={18} className="animate-spin" /> : 'Submit Request'}
                  </button>
                </form>
              </>
            ) : (
              <div className="h-full flex flex-col justify-center items-center text-center space-y-4 py-12">
                <div className="p-4 bg-blue-50 text-blue-600 rounded-full">
                  <User size={32} />
                </div>
                <div>
                  <h2 className="text-xl font-medium">Manager Dashboard</h2>
                  <p className="text-sm opacity-50 max-w-xs mx-auto mt-2">
                    Review and approve pending time-off requests across all employees.
                  </p>
                </div>
                {error && (
                  <div className="flex items-center gap-2 text-red-500 text-sm bg-red-50 p-3 rounded-xl w-full max-w-sm">
                    <AlertCircle size={16} />
                    {error}
                  </div>
                )}
              </div>
            )}
          </motion.div>
        </div>

        {/* Recent Requests */}
        <section className="space-y-4">
          <h3 className="text-xs uppercase tracking-widest opacity-50">
            {viewMode === 'employee' ? 'My Requests' : 'Pending Approvals'}
          </h3>
          <div className="space-y-2">
            {requests.length === 0 && (
              <div className="p-8 text-center border border-dashed border-[#1A1A1A]/10 rounded-3xl opacity-30">
                No requests found
              </div>
            )}
            {requests
              .map((req: any) => (
              <motion.div 
                key={req.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                className="bg-white p-4 rounded-2xl border border-[#1A1A1A]/5 flex items-center justify-between"
              >
                <div className="flex items-center gap-4">
                  <div className={`p-2 rounded-full ${
                    req.status === 'APPROVED' ? 'bg-green-50 text-green-600' : 
                    req.status === 'SYNC_FAILED' ? 'bg-red-50 text-red-600' : 
                    req.status === 'REJECTED' ? 'bg-orange-50 text-orange-600' :
                    'bg-gray-50 text-gray-600'
                  }`}>
                    {req.status === 'APPROVED' ? <CheckCircle size={20} /> : 
                     req.status === 'SYNC_FAILED' ? <XCircle size={20} /> : 
                     req.status === 'REJECTED' ? <XCircle size={20} /> :
                     <Clock size={20} />}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-medium">{req.amount} days</p>
                      {viewMode === 'manager' && (
                        <span className="text-[10px] uppercase tracking-widest bg-gray-100 px-2 py-0.5 rounded text-gray-500 font-bold">
                          {req.employeeId}
                        </span>
                      )}
                    </div>
                    <p className="text-xs opacity-50">{req.startDate} to {req.endDate}</p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  {viewMode === 'manager' && req.status === 'PENDING' ? (
                    <div className="flex gap-2">
                      <button 
                        onClick={() => handleReject(req.id)}
                        disabled={loading}
                        className="px-4 py-2 text-xs font-bold uppercase tracking-widest text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                      >
                        Reject
                      </button>
                      <button 
                        onClick={() => handleApprove(req.id)}
                        disabled={loading}
                        className="px-4 py-2 bg-[#1A1A1A] text-white text-xs font-bold uppercase tracking-widest rounded-lg hover:bg-black transition-colors"
                      >
                        Approve
                      </button>
                    </div>
                  ) : (
                    <div className="text-right">
                      <span className={`text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded ${
                        req.status === 'APPROVED' ? 'bg-green-100 text-green-700' : 
                        req.status === 'SYNC_FAILED' ? 'bg-red-100 text-red-700' : 
                        req.status === 'REJECTED' ? 'bg-orange-100 text-orange-700' :
                        'bg-gray-100 text-gray-700'
                      }`}>
                        {req.status}
                      </span>
                    </div>
                  )}
                </div>
              </motion.div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

