import { Search } from 'lucide-react'

function SearchField({ label, value, onChange, placeholder, className = '' }) {
  return (
    <div className={`search-field ${className}`}>
      <Search size={16} aria-hidden="true" />
      <input
        type="text"
        aria-label={label}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
      />
    </div>
  )
}

export default SearchField
