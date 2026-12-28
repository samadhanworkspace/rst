'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  Building2,
  Plus,
  Search,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Edit2,
  Trash2,
  X,
  User,
  Phone,
  Mail,
  MapPin,
  Star,
  ScrollText,
} from 'lucide-react';
import { IParty, IPartyContact } from '@/lib/partyTypes';
import { API_BASE_URL, fetchParties } from '@/lib/api';

function emptyContact(isDefault = false): IPartyContact {
  return {
    department: '',
    contactPerson: '',
    phone: '',
    email: '',
    isDefault,
  };
}

export default function PartiesPage() {
  const [parties, setParties] = useState<IParty[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  // Add / Edit modal
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingParty, setEditingParty] = useState<IParty | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    email: '',
    gstNo: '',
    address: '',
    notes: '',
  });
  const [contacts, setContacts] = useState<IPartyContact[]>([emptyContact(true)]);

  // Details modal
  const [detailParty, setDetailParty] = useState<IParty | null>(null);

  const showNotice = (type: 'success' | 'error', message: string) => {
    setFeedback({ type, message });
    setTimeout(() => {
      setFeedback((prev) => (prev?.message === message ? null : prev));
    }, 4000);
  };

  const loadParties = useCallback(async () => {
    setLoading(true);
    const res = await fetchParties(search);
    if (res?.success) {
      setParties(res.data || []);
    } else {
      showNotice('error', 'Failed to load parties.');
    }
    setLoading(false);
  }, [search]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadParties();
    }, 200);
    return () => clearTimeout(timer);
  }, [loadParties]);

  const handleOpenAddModal = () => {
    setEditingParty(null);
    setFormData({
      name: '',
      phone: '',
      email: '',
      gstNo: '',
      address: '',
      notes: '',
    });
    setContacts([emptyContact(true)]);
    setShowFormModal(true);
  };

  const handleOpenEditModal = (party: IParty) => {
    setEditingParty(party);
    setFormData({
      name: party.name,
      phone: party.phone || '',
      email: party.email || '',
      gstNo: party.gstNo || '',
      address: party.address || '',
      notes: party.notes || '',
    });
    setContacts(
      party.contacts && party.contacts.length > 0
        ? party.contacts.map((c) => ({
            department: c.department || '',
            contactPerson: c.contactPerson || '',
            phone: c.phone || '',
            email: c.email || '',
            isDefault: Boolean(c.isDefault),
          }))
        : [emptyContact(true)]
    );
    setShowFormModal(true);
  };

  const handleContactChange = (
    idx: number,
    field: keyof IPartyContact,
    value: string | boolean
  ) => {
    setContacts((prev) =>
      prev.map((c, i) => {
        if (field === 'isDefault' && value === true) {
          return { ...c, isDefault: i === idx };
        }
        return i === idx ? { ...c, [field]: value } : c;
      })
    );
  };

  const handleAddContactRow = () => {
    setContacts((prev) => [...prev, emptyContact(prev.length === 0)]);
  };

  const handleRemoveContactRow = (idx: number) => {
    setContacts((prev) => {
      const next = prev.filter((_, i) => i !== idx);
      if (next.length === 0) return [emptyContact(true)];
      if (!next.some((c) => c.isDefault)) next[0].isDefault = true;
      return next;
    });
  };

  const handleSaveParty = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      showNotice('error', 'Party name is required.');
      return;
    }

    try {
      setSubmitting(true);
      const isEdit = Boolean(editingParty?._id);
      const url = isEdit
        ? `${API_BASE_URL}/parties/${editingParty!._id}`
        : `${API_BASE_URL}/parties`;
      const method = isEdit ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: formData.name.trim(),
          phone: formData.phone.trim(),
          email: formData.email.trim(),
          gstNo: formData.gstNo.trim(),
          address: formData.address.trim(),
          notes: formData.notes.trim(),
          contacts,
        }),
      });
      const data = await res.json();

      if (!res.ok || !data?.success) {
        showNotice('error', data?.message || 'Failed to save party.');
        return;
      }

      setShowFormModal(false);
      showNotice('success', isEdit ? 'Party updated successfully.' : 'Party created successfully.');
      await loadParties();
    } catch {
      showNotice('error', 'Network error while saving party.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteParty = async (party: IParty) => {
    if (!party._id) return;
    const confirmed = window.confirm(`Delete party "${party.partyCode}: ${party.name}"?`);
    if (!confirmed) return;

    try {
      const res = await fetch(`${API_BASE_URL}/parties/${party._id}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        showNotice('error', data?.message || 'Failed to delete party.');
        return;
      }
      if (detailParty?._id === party._id) setDetailParty(null);
      showNotice('success', `Party ${party.partyCode} deleted.`);
      await loadParties();
    } catch {
      showNotice('error', 'Network error while deleting party.');
    }
  };

  const getPrimaryContact = (party: IParty): IPartyContact | null => {
    if (!party.contacts || party.contacts.length === 0) return null;
    return party.contacts.find((c) => c.isDefault) || party.contacts[0];
  };

  return (
    <div className="space-y-3">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h1 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-1.5 truncate">
            <Building2 className="h-4 w-4 sm:h-5 sm:w-5 text-blue-600 shrink-0" />
            <span>Party Master</span>
            <span className="text-xs font-semibold text-slate-500 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-full">
              {parties.length}
            </span>
          </h1>
        </div>

        <button
          onClick={handleOpenAddModal}
          className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-medium shadow-sm transition-colors shrink-0"
        >
          <Plus className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          New Party
        </button>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`flex items-center justify-between px-3 py-2 rounded-lg border text-xs font-medium ${
            feedback.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-rose-50 text-rose-800 border-rose-200'
          }`}
        >
          <span className="flex items-center gap-1.5">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
            ) : (
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            )}
            {feedback.message}
          </span>
          <button onClick={() => setFeedback(null)} className="opacity-70 hover:opacity-100">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Search Bar */}
      <div className="bg-white border border-slate-200 rounded-lg p-2">
        <div className="relative">
          <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search party name, code, department, contact person, phone, GST..."
            className="w-full pl-8 pr-2.5 py-1.5 text-xs border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
      </div>

      {/* Parties List */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden shadow-sm">
        {loading ? (
          <div className="flex items-center justify-center py-10 text-slate-500 gap-2 text-xs">
            <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
            Loading parties...
          </div>
        ) : parties.length === 0 ? (
          <div className="text-center py-12 px-4">
            <Building2 className="h-8 w-8 text-slate-300 mx-auto mb-2" />
            <h3 className="text-xs font-semibold text-slate-800">No parties found</h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Add parties with multiple departments and contact persons for fast enquiry entry.
            </p>
            <button
              onClick={handleOpenAddModal}
              className="mt-3 inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium"
            >
              <Plus className="h-3.5 w-3.5" />
              New Party
            </button>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-2.5 py-2 font-semibold whitespace-nowrap w-20">Code</th>
                    <th className="px-2.5 py-2 font-semibold">Party Name</th>
                    <th className="px-2.5 py-2 font-semibold">Primary Contact / Dept</th>
                    <th className="px-2.5 py-2 font-semibold whitespace-nowrap">Contacts</th>
                    <th className="px-2.5 py-2 font-semibold whitespace-nowrap">Phone / GST</th>
                    <th className="px-2.5 py-2 font-semibold text-right whitespace-nowrap">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {parties.map((party) => {
                    const primary = getPrimaryContact(party);
                    return (
                      <tr
                        key={party._id}
                        onClick={() => setDetailParty(party)}
                        className="hover:bg-blue-50/40 cursor-pointer transition-colors"
                      >
                        <td className="px-2.5 py-2 align-middle whitespace-nowrap">
                          <span className="text-[11px] font-mono font-semibold text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded">
                            {party.partyCode}
                          </span>
                        </td>
                        <td className="px-2.5 py-2 align-middle max-w-[260px]">
                          <p className="font-semibold text-slate-900 truncate" title={party.name}>
                            {party.name}
                          </p>
                          {party.address && (
                            <p className="text-[10px] text-slate-500 truncate" title={party.address}>
                              {party.address}
                            </p>
                          )}
                        </td>
                        <td className="px-2.5 py-2 align-middle max-w-[240px]">
                          {primary ? (
                            <div className="min-w-0">
                              <p className="text-slate-800 truncate">
                                {primary.contactPerson || '-'}
                              </p>
                              <p className="text-[10px] text-slate-500 truncate">
                                {primary.department || 'No dept'}
                                {primary.phone ? ` • ${primary.phone}` : ''}
                              </p>
                            </div>
                          ) : (
                            <span className="text-slate-400">-</span>
                          )}
                        </td>
                        <td className="px-2.5 py-2 align-middle whitespace-nowrap">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-blue-50 text-blue-700 border border-blue-200">
                            <User className="h-3 w-3" />
                            {party.contacts?.length || 0}
                          </span>
                        </td>
                        <td className="px-2.5 py-2 align-middle whitespace-nowrap text-[11px] text-slate-600">
                          <p>{party.phone || primary?.phone || '-'}</p>
                          {party.gstNo && (
                            <p className="text-[10px] font-mono text-slate-400">{party.gstNo}</p>
                          )}
                        </td>
                        <td
                          className="px-2.5 py-2 align-middle text-right whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center gap-0.5">
                            <button
                              onClick={() => handleOpenEditModal(party)}
                              title="Edit Party"
                              className="p-1 rounded text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                            >
                              <Edit2 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              onClick={() => handleDeleteParty(party)}
                              title="Delete Party"
                              className="p-1 rounded text-rose-500 hover:bg-rose-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Card List */}
            <div className="md:hidden divide-y divide-slate-100">
              {parties.map((party) => {
                const primary = getPrimaryContact(party);
                return (
                  <div
                    key={party._id}
                    onClick={() => setDetailParty(party)}
                    className="p-3 space-y-1.5 hover:bg-blue-50/40 cursor-pointer transition-colors"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] font-mono font-semibold text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded">
                            {party.partyCode}
                          </span>
                          <span className="text-[10px] font-medium text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded-full">
                            {party.contacts?.length || 0} contacts
                          </span>
                        </div>
                        <p className="text-xs font-semibold text-slate-900 mt-1 break-words">
                          {party.name}
                        </p>
                      </div>
                      <div
                        className="inline-flex items-center gap-1 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          onClick={() => handleOpenEditModal(party)}
                          className="p-1 rounded text-slate-500 hover:bg-slate-100"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteParty(party)}
                          className="p-1 rounded text-rose-500 hover:bg-rose-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    {primary && (
                      <p className="text-[11px] text-slate-600">
                        {[primary.contactPerson, primary.department, primary.phone]
                          .filter(Boolean)
                          .join(' • ')}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* Add / Edit Party Modal */}
      {showFormModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-xl shadow-xl border border-slate-200 w-full max-w-2xl max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between px-4 sm:px-5 py-3 border-b border-slate-200 sticky top-0 bg-white z-10">
              <h2 className="text-sm sm:text-base font-semibold text-slate-900">
                {editingParty ? `Edit Party (${editingParty.partyCode})` : 'Create New Party'}
              </h2>
              <button
                onClick={() => setShowFormModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveParty} className="p-4 sm:p-5 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    Party / Organization Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="e.g., Patna Science College"
                    className="w-full px-3 py-1.5 text-xs sm:text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    Main Phone
                  </label>
                  <input
                    type="text"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    placeholder="Office phone"
                    className="w-full px-3 py-1.5 text-xs sm:text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    GST No (optional)
                  </label>
                  <input
                    type="text"
                    value={formData.gstNo}
                    onChange={(e) => setFormData({ ...formData, gstNo: e.target.value })}
                    placeholder="e.g., 10ABCDE1234F1Z5"
                    className="w-full px-3 py-1.5 text-xs sm:text-sm uppercase border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    Email
                  </label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="office@college.edu"
                    className="w-full px-3 py-1.5 text-xs sm:text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    Address
                  </label>
                  <input
                    type="text"
                    value={formData.address}
                    onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                    placeholder="City / full address"
                    className="w-full px-3 py-1.5 text-xs sm:text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              {/* Multiple Contacts & Departments */}
              <div className="pt-2 border-t border-slate-200 space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-slate-800">
                    Contact Persons &amp; Departments ({contacts.length})
                  </p>
                  <button
                    type="button"
                    onClick={handleAddContactRow}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-blue-50 hover:bg-blue-100 text-blue-700 text-[11px] font-semibold"
                  >
                    <Plus className="h-3 w-3" />
                    Add Contact
                  </button>
                </div>

                <div className="space-y-2">
                  {contacts.map((c, idx) => (
                    <div
                      key={idx}
                      className="p-2.5 rounded-lg border border-slate-200 bg-slate-50/70 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => handleContactChange(idx, 'isDefault', true)}
                          className={`inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                            c.isDefault
                              ? 'bg-amber-100 text-amber-800'
                              : 'text-slate-500 hover:bg-slate-200/70'
                          }`}
                        >
                          <Star
                            className={`h-3 w-3 ${c.isDefault ? 'fill-amber-500 text-amber-500' : ''}`}
                          />
                          {c.isDefault ? 'Default Contact' : 'Set Default'}
                        </button>
                        {contacts.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveContactRow(idx)}
                            className="text-rose-500 hover:text-rose-700 p-0.5"
                            title="Remove contact"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={c.department}
                          onChange={(e) => handleContactChange(idx, 'department', e.target.value)}
                          placeholder="Department (e.g., Chemistry Lab)"
                          className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                        <input
                          type="text"
                          value={c.contactPerson}
                          onChange={(e) =>
                            handleContactChange(idx, 'contactPerson', e.target.value)
                          }
                          placeholder="Contact Person (e.g., Dr. Verma)"
                          className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                        <input
                          type="text"
                          value={c.phone || ''}
                          onChange={(e) => handleContactChange(idx, 'phone', e.target.value)}
                          placeholder="Phone number"
                          className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                        <input
                          type="email"
                          value={c.email || ''}
                          onChange={(e) => handleContactChange(idx, 'email', e.target.value)}
                          placeholder="Email (optional)"
                          className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-700 mb-1">
                  Notes (optional)
                </label>
                <textarea
                  rows={2}
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  placeholder="Any remarks about this party..."
                  className="w-full px-3 py-1.5 text-xs sm:text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowFormModal(false)}
                  className="px-3 py-1.5 text-xs sm:text-sm font-medium text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs sm:text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg disabled:opacity-60"
                >
                  {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {editingParty ? 'Save Changes' : 'Create Party'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Party Details Modal */}
      {detailParty && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-3 sm:p-4"
          onClick={() => setDetailParty(null)}
        >
          <div
            className="bg-white rounded-xl shadow-xl border border-slate-200 w-full max-w-lg max-h-[90vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2 px-4 sm:px-5 py-3 border-b border-slate-200">
              <div className="min-w-0">
                <span className="text-[11px] font-mono font-semibold text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded">
                  {detailParty.partyCode}
                </span>
                <h2 className="text-sm sm:text-base font-bold text-slate-900 mt-1 break-words">
                  {detailParty.name}
                </h2>
                {detailParty.gstNo && (
                  <p className="text-[11px] font-mono text-slate-500 mt-0.5">
                    GST: {detailParty.gstNo}
                  </p>
                )}
              </div>
              <button
                onClick={() => setDetailParty(null)}
                className="p-1 text-slate-400 hover:text-slate-700 shrink-0"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                {detailParty.phone && (
                  <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-100 rounded-lg px-3 py-2">
                    <Phone className="h-3.5 w-3.5 text-slate-400" />
                    <span>{detailParty.phone}</span>
                  </div>
                )}
                {detailParty.email && (
                  <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-100 rounded-lg px-3 py-2">
                    <Mail className="h-3.5 w-3.5 text-slate-400" />
                    <span className="truncate">{detailParty.email}</span>
                  </div>
                )}
                {detailParty.address && (
                  <div className="sm:col-span-2 flex items-start gap-1.5 bg-slate-50 border border-slate-100 rounded-lg px-3 py-2">
                    <MapPin className="h-3.5 w-3.5 text-slate-400 mt-0.5 shrink-0" />
                    <span>{detailParty.address}</span>
                  </div>
                )}
              </div>

              <div>
                <p className="text-[10px] uppercase tracking-wide font-semibold text-slate-400 mb-2">
                  Contacts &amp; Departments ({detailParty.contacts?.length || 0})
                </p>
                {!detailParty.contacts || detailParty.contacts.length === 0 ? (
                  <p className="text-xs text-slate-400">No contacts added yet.</p>
                ) : (
                  <div className="space-y-2">
                    {detailParty.contacts.map((c, idx) => (
                      <div
                        key={c._id || idx}
                        className="p-2.5 rounded-lg border border-slate-200 bg-slate-50/60 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-slate-900">
                            {c.contactPerson || 'Unnamed Contact'}
                          </span>
                          {c.isDefault && (
                            <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded">
                              <Star className="h-2.5 w-2.5 fill-amber-500 text-amber-500" />
                              Default
                            </span>
                          )}
                        </div>
                        {c.department && (
                          <p className="text-[11px] text-blue-700 font-medium">{c.department}</p>
                        )}
                        <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-slate-600">
                          {c.phone && (
                            <span className="inline-flex items-center gap-1">
                              <Phone className="h-3 w-3 text-slate-400" />
                              {c.phone}
                            </span>
                          )}
                          {c.email && (
                            <span className="inline-flex items-center gap-1">
                              <Mail className="h-3 w-3 text-slate-400" />
                              {c.email}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {detailParty.notes && (
                <div>
                  <p className="text-[10px] uppercase tracking-wide font-semibold text-slate-400 mb-1">
                    Notes
                  </p>
                  <p className="text-xs text-slate-700 whitespace-pre-wrap bg-slate-50 border border-slate-100 rounded-lg px-3 py-2">
                    {detailParty.notes}
                  </p>
                </div>
              )}
            </div>

            <div className="px-4 sm:px-5 py-2.5 border-t border-slate-200 flex flex-wrap items-center justify-end gap-1.5">
              <Link
                href={`/party-stock?partyId=${detailParty._id}`}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-50 border border-blue-200 hover:bg-blue-100 text-blue-700 text-xs font-medium"
              >
                <ScrollText className="h-3.5 w-3.5" />
                Stock Ledger
              </Link>
              <button
                onClick={() => {
                  const target = detailParty;
                  setDetailParty(null);
                  handleOpenEditModal(target);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-medium"
              >
                <Edit2 className="h-3.5 w-3.5" />
                Edit
              </button>
              <button
                onClick={() => setDetailParty(null)}
                className="px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
