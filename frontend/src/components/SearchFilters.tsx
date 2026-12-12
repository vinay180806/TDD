import { useState, type FormEvent } from 'react';
import { CATEGORIES, type SearchFilters as Filters } from '../api/types';
import { capitalize } from '../lib/categories';

interface Props {
  onSearch: (filters: Filters) => void;
  onReset: () => void;
}

const EMPTY: Filters = { name: '', venue: '', category: '', from: '', to: '', minPrice: '', maxPrice: '' };

/** Search box plus an expandable panel of advanced filters. */
export function SearchFilters({ onSearch, onReset }: Props) {
  const [filters, setFilters] = useState<Filters>(EMPTY);
  const [showMore, setShowMore] = useState(false);
  const set = (key: keyof Filters) => (e: { target: { value: string } }) =>
    setFilters((f) => ({ ...f, [key]: e.target.value }));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    onSearch(filters);
  };

  const reset = () => {
    setFilters(EMPTY);
    onReset();
  };

  return (
    <form onSubmit={submit} className="rounded-3xl bg-white p-4 shadow-xl shadow-violet-900/5 ring-1 ring-slate-200 sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row">
        <label className="relative flex-1">
          <span className="sr-only">Event name</span>
          <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden>
            🔍
          </span>
          <input
            className="input pl-10"
            placeholder="Search events by name…"
            value={filters.name}
            onChange={set('name')}
          />
        </label>
        <select className="input sm:w-44" value={filters.category} onChange={set('category')} aria-label="Category">
          <option value="">All categories</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {capitalize(c)}
            </option>
          ))}
        </select>
        <button type="submit" className="btn-primary">
          Search
        </button>
      </div>

      <div className="mt-3 flex items-center justify-between text-sm">
        <button type="button" onClick={() => setShowMore((s) => !s)} className="font-semibold text-violet-700">
          {showMore ? '− Fewer filters' : '+ More filters'}
        </button>
        <button type="button" onClick={reset} className="text-slate-500 hover:text-slate-800">
          Clear all
        </button>
      </div>

      {showMore && (
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <label className="lg:col-span-1">
            <span className="label">Venue</span>
            <input className="input" placeholder="e.g. Stadium" value={filters.venue} onChange={set('venue')} />
          </label>
          <label>
            <span className="label">From date</span>
            <input type="date" className="input" value={filters.from} onChange={set('from')} />
          </label>
          <label>
            <span className="label">To date</span>
            <input type="date" className="input" value={filters.to} onChange={set('to')} />
          </label>
          <label>
            <span className="label">Min price (₹)</span>
            <input type="number" min={0} className="input" value={filters.minPrice} onChange={set('minPrice')} />
          </label>
          <label>
            <span className="label">Max price (₹)</span>
            <input type="number" min={0} className="input" value={filters.maxPrice} onChange={set('maxPrice')} />
          </label>
        </div>
      )}
    </form>
  );
}
