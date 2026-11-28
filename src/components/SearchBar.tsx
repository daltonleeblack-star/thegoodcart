import { Icon } from "./Icon";

export function SearchBar({ large, defaultValue, id = "q", autoFocus }: { large?: boolean; defaultValue?: string; id?: string; autoFocus?: boolean }) {
  return (
    <form action="/search" method="get" role="search" className={`search ${large ? "search-lg" : ""}`}>
      <label htmlFor={id} className="sr-only">Search deals, stores and categories</label>
      <Icon name="search" size={18} className="search-icon" />
      <input id={id} name="q" type="search" placeholder={large ? "Search stores, brands, or what you're shopping for" : "Search deals and stores"} defaultValue={defaultValue} autoComplete="off" autoFocus={autoFocus} enterKeyHint="search" />
      <button type="submit">Search</button>
    </form>
  );
}
