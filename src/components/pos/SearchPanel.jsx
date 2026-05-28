import React, { useState, useEffect, useRef } from 'react';
import useUIStore from '../../stores/useUIStore';
import { useTranslation } from '../../i18n';
import { execute } from '../../db/database';
import { formatCurrency } from '../../utils/formatters';
import { Search, X, Package } from 'lucide-react';

const SearchPanel = ({ onSelect }) => {
  const { isSearchPanelOpen, setSearchPanelOpen } = useUIStore();
  const { t } = useTranslation();
  
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef(null);

  useEffect(() => {
    if (isSearchPanelOpen) {
      setQuery('');
      setResults([]);
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 50); // Focus after animation
    }
  }, [isSearchPanelOpen]);

  useEffect(() => {
    if (query.trim().length >= 2) {
      try {
        // Search by name or barcode
        const res = execute(`
          SELECT p.*, b.barcode 
          FROM products p
          LEFT JOIN barcodes b ON p.id = b.productId
          WHERE (p.name LIKE $q OR b.barcode LIKE $q) AND p.isActive = 1
          GROUP BY p.id
          LIMIT 20
        `, { $q: `%${query}%` });
        
        setResults(res);
        setSelectedIndex(0);
      } catch (e) {
        console.error('Search failed', e);
      }
    } else {
      setResults([]);
    }
  }, [query]);

  useEffect(() => {
    if (!isSearchPanelOpen) return;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setSearchPanelOpen(false);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex(prev => Math.min(prev + 1, results.length - 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex(prev => Math.max(prev - 1, 0));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (results[selectedIndex]) {
          handleSelect(results[selectedIndex]);
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isSearchPanelOpen, results, selectedIndex]);

  if (!isSearchPanelOpen) return null;

  const handleSelect = (product) => {
    onSelect(product);
    setSearchPanelOpen(false);
  };

  return (
    <div className="search-panel">
      <div className="search-panel-header">
        <div className="search-bar flex-1">
          <Search size={20} />
          <input
            ref={inputRef}
            type="text"
            placeholder={t('search_placeholder')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <button 
          className="btn btn-ghost btn-icon" 
          onClick={() => setSearchPanelOpen(false)}
        >
          <X size={24} />
        </button>
      </div>
      
      <div className="search-panel-results">
        {results.length > 0 ? (
          results.map((product, idx) => (
            <div 
              key={product.id} 
              className={`search-result-item ${idx === selectedIndex ? 'focused' : ''}`}
              onClick={() => handleSelect(product)}
              onMouseEnter={() => setSelectedIndex(idx)}
            >
              <div className="product-info">
                <div className="product-name">{product.name}</div>
                <div className="product-barcode">{product.barcode || 'No barcode'}</div>
              </div>
              <div className="product-meta">
                <div className={`product-stock ${product.stock <= product.minStock ? 'low' : ''}`}>
                  {product.stock} {t('in_stock')}
                </div>
                <div className="product-price">{formatCurrency(product.sellingPrice, true)}</div>
              </div>
            </div>
          ))
        ) : query.length >= 2 ? (
          <div className="empty-state">
            <Package size={48} className="mb-4 text-muted" />
            <p>{t('no_results')}</p>
          </div>
        ) : (
          <div className="text-center text-muted p-8 text-sm">
            {t('search_products')}
          </div>
        )}
      </div>
    </div>
  );
};

export default SearchPanel;
