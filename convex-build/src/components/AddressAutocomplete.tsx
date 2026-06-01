import { useState, useRef, useEffect, useCallback } from "react";
import { MapPin } from "lucide-react";

interface NominatimResult {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
}

interface AddressAutocompleteProps {
  value: string;
  onChange: (address: string, locationId?: string) => void;
  placeholder?: string;
  disabled?: boolean;
}

// Maryland-biased bounding box (viewbox=left,top,right,bottom = minLon,maxLat,maxLon,minLat)
const MD_VIEWBOX = "-79.49,39.72,-75.05,37.89";

export function AddressAutocomplete({
  value,
  onChange,
  placeholder = "Type an address…",
  disabled,
}: AddressAutocompleteProps) {
  const [open, setOpen] = useState(false);
  const [suggestions, setSuggestions] = useState<NominatimResult[]>([]);
  const [loading, setLoading] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const debounceRef  = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    function handler(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const fetchSuggestions = useCallback((query: string) => {
    if (query.length < 4) { setSuggestions([]); return; }
    setLoading(true);
    const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&limit=8&countrycodes=us&viewbox=${MD_VIEWBOX}&bounded=0&addressdetails=0`;
    fetch(url, { headers: { "Accept-Language": "en" } })
      .then(r => r.json())
      .then((data: NominatimResult[]) => setSuggestions(data))
      .catch(() => setSuggestions([]))
      .finally(() => setLoading(false));
  }, []);

  function handleInput(val: string) {
    onChange(val);
    setOpen(true);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => fetchSuggestions(val), 450);
  }

  function handleSelect(address: string, locationId?: string) {
    onChange(address, locationId);
    setOpen(false);
    setSuggestions([]);
  }

  const hasNominatim = suggestions.length > 0;
  const showDropdown = open && (hasNominatim || loading);

  return (
    <div ref={containerRef} className="relative">
      <div className="relative flex items-center">
        <MapPin className="absolute left-2.5 size-3.5 text-gray-400 pointer-events-none" />
        <input
          type="text"
          value={value}
          onChange={e => handleInput(e.target.value)}
          onFocus={() => setOpen(true)}
          placeholder={placeholder}
          disabled={disabled}
          className="w-full border rounded-lg pl-8 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500 disabled:opacity-50"
        />
      </div>

      {showDropdown && (
        <div className="absolute z-50 mt-1 w-full bg-white dark:bg-gray-900 border dark:border-gray-700 rounded-xl shadow-lg max-h-60 overflow-y-auto">
          {loading && (
            <p className="px-3 py-2.5 text-xs text-gray-400 flex items-center gap-2">
              <span className="inline-block size-3 border-2 border-gray-300 border-t-red-500 rounded-full animate-spin" />
              Looking up address…
            </p>
          )}

          {!loading && hasNominatim && suggestions.map(s => (
            <button
              key={s.place_id}
              type="button"
              onClick={() => handleSelect(s.display_name)}
              className="w-full text-left flex items-start gap-2 px-3 py-2 text-sm hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
            >
              <MapPin className="size-3.5 text-gray-400 shrink-0 mt-0.5" />
              <span className="text-xs text-gray-700 dark:text-gray-300 line-clamp-2">{s.display_name}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
