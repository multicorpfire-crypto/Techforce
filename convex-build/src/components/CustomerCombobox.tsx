import { useState, useRef, useEffect } from "react";
import { Check, ChevronsUpDown, Plus, User } from "lucide-react";

interface Customer {
  _id: string;
  name: string;
  address?: string;
  contactName?: string;
  contactPhone?: string;
}

interface CustomerComboboxProps {
  customers: Customer[];
  value: string;
  inputValue: string;
  onSelect: (customer: Customer | null, rawName: string) => void;
  placeholder?: string;
  disabled?: boolean;
}

export function CustomerCombobox({
  customers,
  value,
  inputValue,
  onSelect,
  placeholder = "Search or type customer name…",
  disabled,
}: CustomerComboboxProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState(inputValue || "");
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setQuery(inputValue || "");
  }, [inputValue]);

  useEffect(() => {
    function handler(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const filtered = query.trim()
    ? customers.filter(c => c.name.toLowerCase().includes(query.toLowerCase()))
    : customers;

  const selected = value ? customers.find(c => c._id === value) : null;
  const showAddNew = query.trim().length > 0 && !customers.some(c => c.name.toLowerCase() === query.toLowerCase());

  function handleInput(val: string) {
    setQuery(val);
    setOpen(true);
    if (!val.trim()) {
      onSelect(null, "");
    } else {
      onSelect(null, val);
    }
  }

  function handleSelect(customer: Customer) {
    setQuery(customer.name);
    setOpen(false);
    onSelect(customer, customer.name);
  }

  function handleAddNew() {
    setOpen(false);
    onSelect(null, query);
  }

  return (
    <div ref={containerRef} className="relative">
      <div className="relative flex items-center">
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={e => handleInput(e.target.value)}
          onFocus={() => setOpen(true)}
          placeholder={placeholder}
          disabled={disabled}
          className="w-full border rounded-lg px-3 py-2 text-sm pr-8 focus:outline-none focus:ring-2 focus:ring-red-500 disabled:opacity-50"
        />
        <ChevronsUpDown className="absolute right-2.5 size-3.5 text-gray-400 pointer-events-none" />
      </div>

      {open && (
        <div className="absolute z-50 mt-1 w-full bg-white border rounded-xl shadow-lg max-h-56 overflow-y-auto">
          {filtered.length === 0 && !showAddNew && (
            <p className="px-3 py-2.5 text-sm text-gray-400">No customers found</p>
          )}
          {filtered.map(c => (
            <button
              key={c._id}
              type="button"
              onClick={() => handleSelect(c)}
              className="w-full text-left flex items-center gap-2 px-3 py-2.5 text-sm hover:bg-gray-50 transition-colors"
            >
              {value === c._id
                ? <Check className="size-3.5 text-red-600 shrink-0" />
                : <User className="size-3.5 text-gray-300 shrink-0" />
              }
              <span className="font-medium truncate">{c.name}</span>
              {c.address && <span className="text-xs text-gray-400 truncate ml-auto">{c.address}</span>}
            </button>
          ))}
          {showAddNew && (
            <button
              type="button"
              onClick={handleAddNew}
              className="w-full text-left flex items-center gap-2 px-3 py-2.5 text-sm text-red-600 hover:bg-red-50 border-t font-medium transition-colors"
            >
              <Plus className="size-3.5 shrink-0" />
              Add "{query}" as new customer
            </button>
          )}
        </div>
      )}
    </div>
  );
}
