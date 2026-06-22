import { useState } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import {
  AlertCircle, Building2, ChevronDown, ChevronRight, ChevronUp,
  DollarSign, ExternalLink, Layers, MapPin, Pencil, Plus,
  Search, Trash2, Users, X,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import { EmptyState } from "@/components/EmptyState";

const FACILITY_TYPES = [
  { value: "restaurant",  label: "Restaurant" },
  { value: "school",      label: "School" },
  { value: "commercial",  label: "Commercial" },
  { value: "condo",       label: "Condo" },
  { value: "government",  label: "Government" },
  { value: "group_home",  label: "Group Home" },
  { value: "fleet",       label: "Fleet Depot" },
  { value: "retail",      label: "Retail" },
  { value: "office",      label: "Office" },
  { value: "industrial",  label: "Industrial" },
  { value: "hospital",    label: "Hospital" },
  { value: "warehouse",   label: "Warehouse" },
  { value: "church",      label: "Church" },
  { value: "other",       label: "Other" },
];

const TYPE_COLORS: Record<string, string> = {
  restaurant: "bg-orange-100 text-orange-700",
  school:     "bg-blue-100 text-blue-700",
  commercial: "bg-slate-100 text-slate-700",
  group_home: "bg-purple-100 text-purple-700",
  condo:      "bg-cyan-100 text-cyan-700",
  government: "bg-green-100 text-green-700",
  fleet:      "bg-yellow-100 text-yellow-700",
};

function facilityLabel(type: string) {
  return FACILITY_TYPES.find(f => f.value === type)?.label
    ?? type.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase());
}

type Customer = {
  _id: Id<"customers">;
  name: string; facilityType: string; address: string;
  contactName: string; contactPhone: string; contactEmail?: string;
  inspectionFrequency: string; isActive: boolean;
  parentAccountId?: Id<"parentAccounts">;
  parentAccountName?: string | null;
};

type ParentAccount = {
  _id: Id<"parentAccounts">;
  name: string;
  contactName?: string;
  contactPhone?: string;
  contactEmail?: string;
  website?: string;
  industry?: string;
  notes?: string;
};

const BLANK_CUSTOMER = {
  name: "", facilityType: "commercial", address: "", contactName: "",
  contactPhone: "", contactEmail: "", inspectionFrequency: "annual",
  isActive: true, parentAccountId: "" as string,
};

const BLANK_PARENT = {
  name: "", contactName: "", contactPhone: "", contactEmail: "",
  website: "", industry: "", notes: "",
};

type CustomerLocation = {
  _id: string; name: string; address: string;
  isPrimary: boolean; contactName?: string | null; contactPhone?: string | null;
};

function CustomerLocations({ customerId }: { customerId: Id<"customers"> }) {
  const locations = (useQuery(api.customers.listLocations, { customerId }) ?? []) as CustomerLocation[];
  return (
    <div className="border-t bg-gray-50 dark:bg-gray-800 px-5 py-3">
      <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase mb-2">
        Service Locations ({locations.length})
      </p>
      <div className="space-y-1">
        {locations.map((loc) => (
          <div key={loc._id} className="flex items-center gap-2 text-sm">
            <MapPin className="size-3 text-gray-400 shrink-0" />
            <span className="font-medium">{loc.name}</span>
            <span className="text-gray-400">—</span>
            <span className="text-gray-500 dark:text-gray-400 text-xs">{loc.address}</span>
            {loc.isPrimary && <span className="text-xs bg-blue-100 text-blue-700 px-1.5 rounded">Primary</span>}
          </div>
        ))}
        {locations.length === 0 && <p className="text-xs text-gray-400">No locations on file</p>}
      </div>
    </div>
  );
}

// ── Customer Row (shared between grouped + flat views) ─────────────────────────
function CustomerRow({
  cust, isManager, expanded, onExpand, onEdit, onDelete,
}: {
  cust: Customer; isManager: boolean; expanded: boolean;
  onExpand: () => void; onEdit: (c: Customer) => void; onDelete: (c: Customer) => void;
}) {
  const navigate = useNavigate();
  return (
    <>
      <tr className="border-b border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
        <td className="py-3 px-3">
          <button
            onClick={() => navigate(`/customers/${cust._id}`)}
            className="font-semibold text-gray-900 dark:text-white hover:text-red-600 dark:hover:text-red-400 flex items-center gap-1.5 text-left group"
          >
            {cust.name}
            <ExternalLink className="size-3 text-gray-300 dark:text-gray-600 group-hover:text-red-500 transition-colors" />
          </button>
          {cust.parentAccountName && (
            <div className="flex items-center gap-1 mt-0.5">
              <Layers className="size-2.5 text-indigo-400" />
              <span className="text-[10px] text-indigo-600 dark:text-indigo-400">{cust.parentAccountName}</span>
            </div>
          )}
        </td>
        <td className="py-3 px-3">
          <span className={cn("text-[10px] px-2 py-0.5 rounded-full font-medium", TYPE_COLORS[cust.facilityType] ?? "bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300")}>
            {facilityLabel(cust.facilityType)}
          </span>
        </td>
        <td className="py-3 px-3 text-xs text-gray-500 dark:text-gray-400">{cust.contactName}</td>
        <td className="py-3 px-3 text-xs text-gray-500 dark:text-gray-400">{cust.contactPhone}</td>
        <td className="py-3 px-3 text-xs text-gray-500 dark:text-gray-400 max-w-[180px] truncate">
          <span className="flex items-center gap-1"><MapPin className="size-3 shrink-0" />{cust.address}</span>
        </td>
        <td className="py-3 px-3 text-xs text-gray-500 dark:text-gray-400 capitalize">{cust.inspectionFrequency}</td>
        <td className="py-3 px-3">
          <span className={cn("text-[10px] px-2 py-0.5 rounded-full font-medium", cust.isActive ? "bg-emerald-100 text-emerald-700" : "bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400")}>
            {cust.isActive ? "Active" : "Inactive"}
          </span>
        </td>
        <td className="py-3 px-3">
          <div className="flex items-center gap-1 justify-end">
            {isManager && (
              <>
                <button onClick={() => onEdit(cust)} className="p-1.5 rounded hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors">
                  <Pencil className="size-3.5 text-gray-500 dark:text-gray-400" />
                </button>
                <button onClick={() => onDelete(cust)} className="p-1.5 rounded hover:bg-red-50 transition-colors">
                  <Trash2 className="size-3.5 text-red-500" />
                </button>
              </>
            )}
            <button onClick={onExpand} className="p-1.5 rounded hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors">
              <ChevronRight className={cn("size-4 text-gray-400 transition-transform", expanded && "rotate-90")} />
            </button>
          </div>
        </td>
      </tr>
      {expanded && (
        <tr>
          <td colSpan={8} className="p-0">
            <CustomerLocations customerId={cust._id} />
          </td>
        </tr>
      )}
    </>
  );
}

export function CustomersPage() {
  const { user } = useAuth();
  const isManager = user?.role === "manager" || user?.role === "admin" || user?.role === "superadmin";
  const orgId = user?.organizationId as any;

  const customers     = (useQuery(api.customers.list, { organizationId: orgId }) ?? []) as Customer[];
  const parentAccounts = (useQuery(api.parentAccounts.list, { organizationId: orgId }) ?? []) as ParentAccount[];

  const createCustomer = useMutation(api.customers.create);
  const updateCustomer = useMutation(api.customers.update);
  const deleteCustomer = useMutation(api.customers.remove);
  const clearParent    = useMutation(api.customers.clearParent);

  const createParent = useMutation(api.parentAccounts.create);
  const updateParent = useMutation(api.parentAccounts.update);
  const deleteParent = useMutation(api.parentAccounts.remove);

  const [search, setSearch]               = useState("");
  const [viewMode, setViewMode]           = useState<"grouped" | "flat">("grouped");

  const [showCustomerForm, setShowCustomerForm] = useState(false);
  const [editingCustomer, setEditingCustomer]   = useState<Customer | null>(null);
  const [customerForm, setCustomerForm]         = useState({ ...BLANK_CUSTOMER });
  const [deleteTarget, setDeleteTarget]         = useState<Customer | null>(null);
  const [deletingCustomer, setDeletingCustomer] = useState(false);
  const [savingCustomer, setSavingCustomer]     = useState(false);

  const [showParentForm, setShowParentForm]   = useState(false);
  const [editingParent, setEditingParent]     = useState<ParentAccount | null>(null);
  const [parentForm, setParentForm]           = useState({ ...BLANK_PARENT });
  const [deleteParentTarget, setDeleteParentTarget] = useState<ParentAccount | null>(null);
  const [savingParent, setSavingParent]       = useState(false);

  const [expanded, setExpanded] = useState<string | null>(null);
  const [expandedParents, setExpandedParents] = useState<Set<string>>(new Set());

  // Search filter
  const filtered = customers.filter(c =>
    c.name.toLowerCase().includes(search.toLowerCase()) ||
    c.facilityType.toLowerCase().includes(search.toLowerCase()) ||
    c.contactName.toLowerCase().includes(search.toLowerCase()) ||
    c.address.toLowerCase().includes(search.toLowerCase()) ||
    (c.parentAccountName ?? "").toLowerCase().includes(search.toLowerCase())
  );

  const activeCount = customers.filter(c => c.isActive).length;

  // ── Grouped view data ──────────────────────────────────────────────────────
  const groupedByParent = parentAccounts.map(pa => ({
    parent: pa,
    children: filtered.filter(c => c.parentAccountId === pa._id),
  })).filter(g => g.children.length > 0 || search === "");

  const unassigned = filtered.filter(c => !c.parentAccountId);

  // ── Customer form ──────────────────────────────────────────────────────────
  function openAddCustomer(parentId?: string) {
    setCustomerForm({ ...BLANK_CUSTOMER, parentAccountId: parentId ?? "" });
    setEditingCustomer(null);
    setShowCustomerForm(true);
  }
  function openEditCustomer(c: Customer) {
    setCustomerForm({
      name: c.name, facilityType: c.facilityType, address: c.address,
      contactName: c.contactName, contactPhone: c.contactPhone,
      contactEmail: c.contactEmail ?? "", inspectionFrequency: c.inspectionFrequency,
      isActive: c.isActive, parentAccountId: c.parentAccountId ?? "",
    });
    setEditingCustomer(c);
    setShowCustomerForm(true);
  }

  async function handleSaveCustomer() {
    if (!customerForm.name.trim() || !customerForm.address.trim() || !customerForm.contactName.trim()) {
      toast.error("Name, address, and contact name are required"); return;
    }
    setSavingCustomer(true);
    try {
      const payload: any = {
        name:             customerForm.name,
        facilityType:     customerForm.facilityType,
        address:          customerForm.address,
        contactName:      customerForm.contactName,
        contactPhone:     customerForm.contactPhone,
        contactEmail:     customerForm.contactEmail || undefined,
        inspectionFrequency: customerForm.inspectionFrequency,
        isActive:         customerForm.isActive,
        organizationId:   orgId,
        parentAccountId:  customerForm.parentAccountId
          ? (customerForm.parentAccountId as Id<"parentAccounts">)
          : undefined,
      };
      if (editingCustomer) {
        // If parentAccountId was cleared, use clearParent mutation
        if (!customerForm.parentAccountId && editingCustomer.parentAccountId) {
          await clearParent({ id: editingCustomer._id });
          const { parentAccountId: _p, ...rest } = payload;
          await updateCustomer({ id: editingCustomer._id, ...rest });
        } else {
          await updateCustomer({ id: editingCustomer._id, ...payload });
        }
        toast.success("Customer updated");
      } else {
        await createCustomer(payload);
        toast.success(`${customerForm.name} added`);
      }
      setShowCustomerForm(false);
    } catch (e) { toast.error(String(e)); }
    finally { setSavingCustomer(false); }
  }

  async function handleDeleteCustomer() {
    if (!deleteTarget) return;
    setDeletingCustomer(true);
    try {
      await deleteCustomer({ id: deleteTarget._id });
      toast.success(`${deleteTarget.name} removed`);
      setDeleteTarget(null);
    } catch (e) { toast.error(String(e)); }
    finally { setDeletingCustomer(false); }
  }

  // ── Parent account form ────────────────────────────────────────────────────
  function openAddParent() {
    setParentForm({ ...BLANK_PARENT });
    setEditingParent(null);
    setShowParentForm(true);
  }
  function openEditParent(p: ParentAccount) {
    setParentForm({
      name: p.name, contactName: p.contactName ?? "", contactPhone: p.contactPhone ?? "",
      contactEmail: p.contactEmail ?? "", website: p.website ?? "",
      industry: p.industry ?? "", notes: p.notes ?? "",
    });
    setEditingParent(p);
    setShowParentForm(true);
  }

  async function handleSaveParent() {
    if (!parentForm.name.trim()) { toast.error("Parent account name is required"); return; }
    setSavingParent(true);
    try {
      const payload = {
        name:         parentForm.name,
        contactName:  parentForm.contactName || undefined,
        contactPhone: parentForm.contactPhone || undefined,
        contactEmail: parentForm.contactEmail || undefined,
        website:      parentForm.website || undefined,
        industry:     parentForm.industry || undefined,
        notes:        parentForm.notes || undefined,
        organizationId: orgId,
      };
      if (editingParent) {
        await updateParent({ id: editingParent._id, ...payload });
        toast.success("Parent account updated");
      } else {
        await createParent(payload);
        toast.success(`${parentForm.name} created`);
      }
      setShowParentForm(false);
    } catch (e) { toast.error(String(e)); }
    finally { setSavingParent(false); }
  }

  async function handleDeleteParent() {
    if (!deleteParentTarget) return;
    try {
      await deleteParent({ id: deleteParentTarget._id });
      toast.success(`${deleteParentTarget.name} removed (customers unlinked)`);
      setDeleteParentTarget(null);
    } catch (e) { toast.error(String(e)); }
  }

  function toggleParent(id: string) {
    setExpandedParents(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  const tableHeaders = ["Customer", "Type", "Contact", "Phone", "Address", "Frequency", "Status", ""];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight flex items-center gap-2">
            <Building2 className="size-6 text-red-600 shrink-0" /> Customers
          </h1>
          <p className="text-gray-500 dark:text-gray-400 mt-1 text-sm">
            {customers.length} clients · {parentAccounts.length} parent accounts
          </p>
        </div>
        {isManager && (
          <div className="flex items-center gap-2 flex-wrap self-start sm:self-auto">
            <button
              onClick={openAddParent}
              className="flex items-center gap-1.5 px-3 py-1.5 text-sm border border-indigo-300 text-indigo-700 hover:bg-indigo-50 dark:border-indigo-700 dark:text-indigo-400 dark:hover:bg-indigo-900/30 rounded-lg transition-colors font-medium"
            >
              <Layers className="size-3.5" /> New Parent Account
            </button>
            <button
              onClick={() => openAddCustomer()}
              className="flex items-center gap-1.5 px-3 py-1.5 text-sm bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors font-medium"
            >
              <Plus className="size-3.5" /> Add Customer
            </button>
          </div>
        )}
      </div>

      {/* Summary */}
      <div className="grid gap-3 grid-cols-4">
        <div className="bg-white dark:bg-gray-900 rounded-xl border dark:border-gray-700 p-4 text-center">
          <Building2 className="size-4 text-red-600 mx-auto mb-1" />
          <div className="text-xl font-extrabold">{customers.length}</div>
          <div className="text-xs text-gray-500 dark:text-gray-400">Total Clients</div>
        </div>
        <div className="bg-white dark:bg-gray-900 rounded-xl border dark:border-gray-700 p-4 text-center">
          <DollarSign className="size-4 text-emerald-600 mx-auto mb-1" />
          <div className="text-xl font-extrabold text-emerald-700">{activeCount}</div>
          <div className="text-xs text-gray-500 dark:text-gray-400">Active</div>
        </div>
        <div className="bg-white dark:bg-gray-900 rounded-xl border dark:border-gray-700 p-4 text-center">
          <AlertCircle className="size-4 text-amber-600 mx-auto mb-1" />
          <div className="text-xl font-extrabold text-amber-600">{customers.length - activeCount}</div>
          <div className="text-xs text-gray-500 dark:text-gray-400">Inactive</div>
        </div>
        <div className="bg-white dark:bg-gray-900 rounded-xl border dark:border-gray-700 p-4 text-center">
          <Layers className="size-4 text-indigo-600 mx-auto mb-1" />
          <div className="text-xl font-extrabold text-indigo-700">{parentAccounts.length}</div>
          <div className="text-xs text-gray-500 dark:text-gray-400">Parent Accounts</div>
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
        <div className="relative max-w-sm w-full">
          <Search className="absolute left-2.5 top-2.5 size-4 text-gray-400" />
          <input
            placeholder="Search customers or parent accounts…"
            className="w-full border rounded-lg pl-8 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500 dark:bg-gray-900 dark:border-gray-700 dark:text-white"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        <div className="flex gap-1 bg-gray-100 dark:bg-gray-800 p-1 rounded-lg">
          {(["grouped", "flat"] as const).map(mode => (
            <button key={mode} onClick={() => setViewMode(mode)}
              className={cn(
                "px-3 py-1 text-xs font-medium rounded-md transition-colors capitalize",
                viewMode === mode ? "bg-white dark:bg-gray-700 text-gray-900 dark:text-white shadow-sm" : "text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"
              )}>
              {mode === "grouped" ? "Grouped by Account" : "All Customers"}
            </button>
          ))}
        </div>
      </div>

      {/* ── Desktop Table ── */}
      <div className="hidden lg:block">
        {/* Parent Accounts panel (always shown) */}
        {parentAccounts.length > 0 && (
          <div className="bg-white dark:bg-gray-900 rounded-xl border dark:border-gray-700 overflow-hidden mb-4">
            <div className="px-5 py-3.5 border-b dark:border-gray-700 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Layers className="size-4 text-indigo-500" />
                <span className="text-sm font-semibold text-gray-700 dark:text-gray-300">Parent Accounts</span>
                <span className="text-xs text-gray-400">({parentAccounts.length})</span>
              </div>
            </div>
            <div className="divide-y dark:divide-gray-800">
              {parentAccounts.map(pa => {
                const childCount = customers.filter(c => c.parentAccountId === pa._id).length;
                const isOpen = expandedParents.has(pa._id);
                return (
                  <div key={pa._id}>
                    <div className="flex items-center gap-3 px-5 py-3 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
                      <button onClick={() => toggleParent(pa._id)} className="text-gray-400 hover:text-gray-600">
                        <ChevronRight className={cn("size-4 transition-transform", isOpen && "rotate-90")} />
                      </button>
                      <div className="flex-1 min-w-0">
                        <span className="font-semibold text-sm text-gray-900 dark:text-white">{pa.name}</span>
                        {pa.industry && <span className="ml-2 text-xs text-gray-400">{pa.industry}</span>}
                      </div>
                      <div className="flex items-center gap-4 text-xs text-gray-500 dark:text-gray-400">
                        {pa.contactName && <span>{pa.contactName}</span>}
                        {pa.contactPhone && <span>{pa.contactPhone}</span>}
                        <span className="flex items-center gap-1">
                          <Users className="size-3" /> {childCount} customer{childCount !== 1 ? "s" : ""}
                        </span>
                      </div>
                      {isManager && (
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => openAddCustomer(pa._id)}
                            className="p-1.5 rounded hover:bg-indigo-50 dark:hover:bg-indigo-900/30 transition-colors"
                            title="Add customer to this account"
                          >
                            <Plus className="size-3.5 text-indigo-500" />
                          </button>
                          <button onClick={() => openEditParent(pa)} className="p-1.5 rounded hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors">
                            <Pencil className="size-3.5 text-gray-500" />
                          </button>
                          <button onClick={() => setDeleteParentTarget(pa)} className="p-1.5 rounded hover:bg-red-50 transition-colors">
                            <Trash2 className="size-3.5 text-red-500" />
                          </button>
                        </div>
                      )}
                    </div>
                    {isOpen && (
                      <div className="bg-indigo-50/30 dark:bg-indigo-900/10 border-t dark:border-gray-800">
                        {childCount === 0 ? (
                          <div className="px-10 py-4 text-xs text-gray-400 italic">
                            No customers under this account yet.
                            {isManager && (
                              <button onClick={() => openAddCustomer(pa._id)} className="ml-2 text-indigo-600 hover:underline">Add one</button>
                            )}
                          </div>
                        ) : (
                          <table className="w-full text-sm">
                            <tbody>
                              {customers.filter(c => c.parentAccountId === pa._id).map(cust => (
                                <CustomerRow
                                  key={cust._id} cust={cust} isManager={isManager}
                                  expanded={expanded === cust._id}
                                  onExpand={() => setExpanded(expanded === cust._id ? null : cust._id)}
                                  onEdit={openEditCustomer}
                                  onDelete={setDeleteTarget}
                                />
                              ))}
                            </tbody>
                          </table>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Customers table */}
        <div className="bg-white dark:bg-gray-900 rounded-xl border dark:border-gray-700 overflow-hidden">
          <div className="px-5 py-3.5 border-b dark:border-gray-700 flex items-center justify-between">
            <span className="text-sm font-semibold text-gray-700 dark:text-gray-300">
              {viewMode === "grouped" && unassigned.length > 0
                ? `Unassigned Customers (${unassigned.length})`
                : `Customer Directory (${filtered.length})`}
            </span>
            {viewMode === "grouped" && unassigned.length === 0 && filtered.length === 0 && customers.length > 0 && (
              <span className="text-xs text-gray-400">All customers are assigned to parent accounts</span>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b-2 border-gray-200 dark:border-gray-700">
                  {tableHeaders.map(h => (
                    <th key={h} className="text-left py-3 px-3 font-semibold text-xs uppercase tracking-wider text-gray-500 dark:text-gray-400">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {customers.length === 0 && (
                  <tr>
                    <td colSpan={8} className="py-0">
                      <EmptyState
                        icon={Building2}
                        title="No customers yet"
                        description="Add your first customer to start scheduling fire protection services."
                        action={isManager ? { label: "Add Customer", onClick: () => openAddCustomer() } : undefined}
                      />
                    </td>
                  </tr>
                )}
                {(viewMode === "grouped" ? unassigned : filtered).map(cust => (
                  <CustomerRow
                    key={cust._id} cust={cust} isManager={isManager}
                    expanded={expanded === cust._id}
                    onExpand={() => setExpanded(expanded === cust._id ? null : cust._id)}
                    onEdit={openEditCustomer}
                    onDelete={setDeleteTarget}
                  />
                ))}
                {viewMode === "grouped" && unassigned.length === 0 && customers.length > 0 && filtered.length === 0 && (
                  <tr><td colSpan={8} className="py-8 text-center text-sm text-gray-400">No unassigned customers.</td></tr>
                )}
                {viewMode === "flat" && filtered.length === 0 && customers.length > 0 && (
                  <tr><td colSpan={8} className="py-8 text-center text-sm text-gray-400">No customers match your search.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* ── Mobile Cards ── */}
      <div className="lg:hidden space-y-3">
        {/* Parent account summaries on mobile */}
        {parentAccounts.length > 0 && (
          <div className="bg-indigo-50 dark:bg-indigo-900/20 rounded-xl border border-indigo-200 dark:border-indigo-800 p-4">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <Layers className="size-4 text-indigo-600" />
                <span className="text-sm font-semibold text-indigo-800 dark:text-indigo-300">Parent Accounts ({parentAccounts.length})</span>
              </div>
              {isManager && (
                <button onClick={openAddParent} className="text-xs text-indigo-600 font-medium hover:underline">+ New</button>
              )}
            </div>
            <div className="space-y-2">
              {parentAccounts.map(pa => {
                const childCount = customers.filter(c => c.parentAccountId === pa._id).length;
                return (
                  <div key={pa._id} className="flex items-center justify-between bg-white dark:bg-gray-900 rounded-lg px-3 py-2 border border-indigo-100 dark:border-indigo-800">
                    <div>
                      <span className="text-sm font-medium text-gray-900 dark:text-white">{pa.name}</span>
                      <span className="ml-2 text-xs text-gray-400">{childCount} customer{childCount !== 1 ? "s" : ""}</span>
                    </div>
                    {isManager && (
                      <div className="flex gap-1">
                        <button onClick={() => openEditParent(pa)} className="p-1 rounded hover:bg-gray-100 dark:hover:bg-gray-700">
                          <Pencil className="size-3.5 text-gray-400" />
                        </button>
                        <button onClick={() => setDeleteParentTarget(pa)} className="p-1 rounded hover:bg-red-50">
                          <Trash2 className="size-3.5 text-red-400" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {customers.length === 0 && (
          <div className="bg-white dark:bg-gray-900 rounded-xl border dark:border-gray-700">
            <EmptyState
              icon={Building2}
              title="No customers yet"
              description="Add your first customer to start scheduling fire protection services."
              action={isManager ? { label: "Add Customer", onClick: () => openAddCustomer() } : undefined}
            />
          </div>
        )}
        {filtered.map(cust => (
          <div key={cust._id} className="bg-white dark:bg-gray-900 rounded-xl border dark:border-gray-700 overflow-hidden">
            <div className="p-4">
              <div className="flex items-start justify-between gap-2 mb-3">
                <div className="flex-1 min-w-0">
                  <button
                    onClick={() => window.location.href = `/customers/${cust._id}`}
                    className="font-bold text-sm text-gray-900 dark:text-white hover:text-red-600 dark:hover:text-red-400 flex items-center gap-1.5 text-left group"
                  >
                    {cust.name}
                    <ExternalLink className="size-3 text-gray-300 dark:text-gray-600 group-hover:text-red-500 transition-colors" />
                  </button>
                  <div className="flex items-center gap-2 mt-1 flex-wrap">
                    <span className={cn("text-[10px] px-2 py-0.5 rounded-full font-medium", TYPE_COLORS[cust.facilityType] ?? "bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300")}>
                      {facilityLabel(cust.facilityType)}
                    </span>
                    <span className={cn("text-[10px] px-2 py-0.5 rounded-full font-medium", cust.isActive ? "bg-emerald-100 text-emerald-700" : "bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400")}>
                      {cust.isActive ? "Active" : "Inactive"}
                    </span>
                    {cust.parentAccountName && (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700 flex items-center gap-1">
                        <Layers className="size-2.5" /> {cust.parentAccountName}
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {isManager && (
                    <>
                      <button onClick={() => openEditCustomer(cust)} className="p-1.5 rounded hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors">
                        <Pencil className="size-3.5 text-gray-500 dark:text-gray-400" />
                      </button>
                      <button onClick={() => setDeleteTarget(cust)} className="p-1.5 rounded hover:bg-red-50 transition-colors">
                        <Trash2 className="size-3.5 text-red-500" />
                      </button>
                    </>
                  )}
                  <button onClick={() => setExpanded(expanded === cust._id ? null : cust._id)} className="p-1.5 rounded hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors">
                    {expanded === cust._id ? <ChevronUp className="size-4 text-gray-400" /> : <ChevronDown className="size-4 text-gray-400" />}
                  </button>
                </div>
              </div>
              <div className="text-xs text-gray-500 dark:text-gray-400 mb-1">{cust.contactName} · {cust.contactPhone}</div>
              <div className="text-xs text-gray-500 dark:text-gray-400 flex items-center gap-1"><MapPin className="size-3 shrink-0" /> {cust.address}</div>
            </div>
            {expanded === cust._id && <CustomerLocations customerId={cust._id} />}
          </div>
        ))}
      </div>

      {/* ── Add/Edit Customer Modal ── */}
      {showCustomerForm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-900 rounded-2xl w-full max-w-lg p-6 max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-bold text-lg dark:text-white">{editingCustomer ? "Edit Customer" : "Add New Customer"}</h2>
              <button onClick={() => setShowCustomerForm(false)} className="p-1 rounded hover:bg-gray-100 dark:hover:bg-gray-700"><X className="size-5 text-gray-500 dark:text-gray-400" /></button>
            </div>
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-gray-600 dark:text-gray-400 block mb-1">Company Name *</label>
                  <input value={customerForm.name} onChange={e => setCustomerForm(f => ({ ...f, name: e.target.value }))}
                    className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500 dark:bg-gray-800 dark:border-gray-700 dark:text-white" placeholder="Acme Corp" />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-600 dark:text-gray-400 block mb-1">Facility Type</label>
                  <select value={customerForm.facilityType} onChange={e => setCustomerForm(f => ({ ...f, facilityType: e.target.value }))}
                    className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500 dark:bg-gray-800 dark:border-gray-700 dark:text-white">
                    {FACILITY_TYPES.map(ft => <option key={ft.value} value={ft.value}>{ft.label}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-gray-600 dark:text-gray-400 block mb-1">Parent Account</label>
                <select
                  value={customerForm.parentAccountId}
                  onChange={e => setCustomerForm(f => ({ ...f, parentAccountId: e.target.value }))}
                  className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:bg-gray-800 dark:border-gray-700 dark:text-white"
                >
                  <option value="">— No parent account —</option>
                  {parentAccounts.map(pa => (
                    <option key={pa._id} value={pa._id}>{pa.name}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-gray-600 dark:text-gray-400 block mb-1">Contact Name *</label>
                  <input value={customerForm.contactName} onChange={e => setCustomerForm(f => ({ ...f, contactName: e.target.value }))}
                    className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500 dark:bg-gray-800 dark:border-gray-700 dark:text-white" placeholder="John Smith" />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-600 dark:text-gray-400 block mb-1">Phone</label>
                  <input value={customerForm.contactPhone} onChange={e => setCustomerForm(f => ({ ...f, contactPhone: e.target.value }))}
                    className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500 dark:bg-gray-800 dark:border-gray-700 dark:text-white" placeholder="(410) 555-0000" />
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-gray-600 dark:text-gray-400 block mb-1">Primary Address *</label>
                <input value={customerForm.address} onChange={e => setCustomerForm(f => ({ ...f, address: e.target.value }))}
                  className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500 dark:bg-gray-800 dark:border-gray-700 dark:text-white" placeholder="123 Main St, Columbia, MD 21044" />
              </div>
              <div>
                <label className="text-xs font-medium text-gray-600 dark:text-gray-400 block mb-1">Email</label>
                <input value={customerForm.contactEmail} onChange={e => setCustomerForm(f => ({ ...f, contactEmail: e.target.value }))}
                  className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500 dark:bg-gray-800 dark:border-gray-700 dark:text-white" placeholder="contact@example.com" />
              </div>
              <label className="flex items-center gap-2 text-sm cursor-pointer dark:text-gray-300">
                <input type="checkbox" checked={customerForm.isActive} onChange={e => setCustomerForm(f => ({ ...f, isActive: e.target.checked }))} className="rounded" />
                Active account
              </label>
            </div>
            <div className="flex gap-2 mt-5">
              <button onClick={() => setShowCustomerForm(false)} className="flex-1 border rounded-lg py-2 text-sm hover:bg-gray-50 dark:hover:bg-gray-800 dark:border-gray-700 dark:text-white transition-colors">Cancel</button>
              <button onClick={handleSaveCustomer} disabled={savingCustomer || !customerForm.name}
                className="flex-1 bg-red-600 text-white rounded-lg py-2 text-sm font-medium hover:bg-red-700 disabled:opacity-50 transition-colors">
                {savingCustomer ? "Saving…" : editingCustomer ? "Save Changes" : "Add Customer"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Add/Edit Parent Account Modal ── */}
      {showParentForm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-900 rounded-2xl w-full max-w-lg p-6 max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Layers className="size-5 text-indigo-600" />
                <h2 className="font-bold text-lg dark:text-white">{editingParent ? "Edit Parent Account" : "New Parent Account"}</h2>
              </div>
              <button onClick={() => setShowParentForm(false)} className="p-1 rounded hover:bg-gray-100 dark:hover:bg-gray-700"><X className="size-5 text-gray-500 dark:text-gray-400" /></button>
            </div>
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">
              A parent account groups multiple customer locations under one umbrella — useful for chains, franchises, or multi-site clients.
            </p>
            <div className="space-y-3">
              <div>
                <label className="text-xs font-medium text-gray-600 dark:text-gray-400 block mb-1">Account Name *</label>
                <input value={parentForm.name} onChange={e => setParentForm(f => ({ ...f, name: e.target.value }))}
                  className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:bg-gray-800 dark:border-gray-700 dark:text-white" placeholder="e.g. McDonald's Corporate" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-gray-600 dark:text-gray-400 block mb-1">Industry</label>
                  <input value={parentForm.industry} onChange={e => setParentForm(f => ({ ...f, industry: e.target.value }))}
                    className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:bg-gray-800 dark:border-gray-700 dark:text-white" placeholder="Restaurant, Retail…" />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-600 dark:text-gray-400 block mb-1">Website</label>
                  <input value={parentForm.website} onChange={e => setParentForm(f => ({ ...f, website: e.target.value }))}
                    className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:bg-gray-800 dark:border-gray-700 dark:text-white" placeholder="https://example.com" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-gray-600 dark:text-gray-400 block mb-1">Primary Contact</label>
                  <input value={parentForm.contactName} onChange={e => setParentForm(f => ({ ...f, contactName: e.target.value }))}
                    className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:bg-gray-800 dark:border-gray-700 dark:text-white" placeholder="Jane Doe" />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-600 dark:text-gray-400 block mb-1">Phone</label>
                  <input value={parentForm.contactPhone} onChange={e => setParentForm(f => ({ ...f, contactPhone: e.target.value }))}
                    className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:bg-gray-800 dark:border-gray-700 dark:text-white" placeholder="(410) 555-0000" />
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-gray-600 dark:text-gray-400 block mb-1">Email</label>
                <input value={parentForm.contactEmail} onChange={e => setParentForm(f => ({ ...f, contactEmail: e.target.value }))}
                  className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:bg-gray-800 dark:border-gray-700 dark:text-white" placeholder="corporate@example.com" />
              </div>
              <div>
                <label className="text-xs font-medium text-gray-600 dark:text-gray-400 block mb-1">Notes</label>
                <textarea value={parentForm.notes} onChange={e => setParentForm(f => ({ ...f, notes: e.target.value }))} rows={2}
                  className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:bg-gray-800 dark:border-gray-700 dark:text-white resize-none" placeholder="Any notes about this account…" />
              </div>
            </div>
            <div className="flex gap-2 mt-5">
              <button onClick={() => setShowParentForm(false)} className="flex-1 border rounded-lg py-2 text-sm hover:bg-gray-50 dark:hover:bg-gray-800 dark:border-gray-700 dark:text-white transition-colors">Cancel</button>
              <button onClick={handleSaveParent} disabled={savingParent || !parentForm.name}
                className="flex-1 bg-indigo-600 text-white rounded-lg py-2 text-sm font-medium hover:bg-indigo-700 disabled:opacity-50 transition-colors">
                {savingParent ? "Saving…" : editingParent ? "Save Changes" : "Create Parent Account"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Delete Customer Confirmation ── */}
      {deleteTarget && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-900 rounded-2xl p-6 max-w-sm w-full shadow-2xl">
            <h2 className="font-bold text-lg mb-2 flex items-center gap-2 text-red-700">
              <Trash2 className="size-5" /> Remove Customer
            </h2>
            <p className="text-sm text-gray-600 dark:text-gray-400 mb-5">
              Remove <strong>{deleteTarget.name}</strong>? This will also remove their locations and associated records.
            </p>
            <div className="flex gap-2">
              <button onClick={() => setDeleteTarget(null)} className="flex-1 border rounded-lg py-2 text-sm hover:bg-gray-50 dark:hover:bg-gray-800 dark:border-gray-700 dark:text-white transition-colors">Cancel</button>
              <button onClick={handleDeleteCustomer} disabled={deletingCustomer}
                className="flex-1 bg-red-600 text-white rounded-lg py-2 text-sm font-medium hover:bg-red-700 disabled:opacity-50 transition-colors">
                {deletingCustomer ? "Removing…" : "Remove Customer"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Delete Parent Account Confirmation ── */}
      {deleteParentTarget && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-900 rounded-2xl p-6 max-w-sm w-full shadow-2xl">
            <h2 className="font-bold text-lg mb-2 flex items-center gap-2 text-red-700">
              <Trash2 className="size-5" /> Remove Parent Account
            </h2>
            <p className="text-sm text-gray-600 dark:text-gray-400 mb-5">
              Remove <strong>{deleteParentTarget.name}</strong>? Customers under this account will become unassigned — they won't be deleted.
            </p>
            <div className="flex gap-2">
              <button onClick={() => setDeleteParentTarget(null)} className="flex-1 border rounded-lg py-2 text-sm hover:bg-gray-50 dark:hover:bg-gray-800 dark:border-gray-700 dark:text-white transition-colors">Cancel</button>
              <button onClick={handleDeleteParent}
                className="flex-1 bg-red-600 text-white rounded-lg py-2 text-sm font-medium hover:bg-red-700 transition-colors">
                Remove Account
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
