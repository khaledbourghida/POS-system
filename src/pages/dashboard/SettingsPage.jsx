import React, { useState, useEffect } from 'react';
import { execute, queryOne } from '../../db/database';
import { Save } from 'lucide-react';

const SettingsPage = () => {
  const [settings, setSettings] = useState({
    storeName: '',
    storePhone: '',
    storeAddress: '',
    currencyCode: 'DZD',
    taxRateDefault: '0'
  });

  useEffect(() => {
    try {
      const data = execute(`SELECT * FROM settings`);
      const sMap = {};
      data.forEach(s => { sMap[s.key] = s.value; });
      setSettings(prev => ({ ...prev, ...sMap }));
    } catch (e) {
      console.error(e);
    }
  }, []);

  const handleChange = (k, v) => setSettings(prev => ({ ...prev, [k]: v }));

  const handleSave = () => {
    Object.entries(settings).forEach(([k, v]) => {
      // Upsert
      const existing = queryOne(`SELECT * FROM settings WHERE key = $k`, { $k: k });
      if (existing) {
        execute(`UPDATE settings SET value = $v WHERE key = $k`, { $k: k, $v: v.toString() });
      } else {
        execute(`INSERT INTO settings (key, value) VALUES ($k, $v)`, { $k: k, $v: v.toString() });
      }
    });
    alert('Settings saved!');
  };

  return (
    <div className="max-w-2xl">
      <h1 className="text-3xl font-bold mb-6">Store Settings</h1>

      <div className="bg-surface rounded-xl border border-border p-6 space-y-6">
        <div>
          <h3 className="text-lg font-bold mb-4 border-b border-border pb-2">Receipt Information</h3>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1">Store Name</label>
              <input type="text" className="input w-full" value={settings.storeName || ''} onChange={e => handleChange('storeName', e.target.value)} />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Phone Number</label>
              <input type="text" className="input w-full" value={settings.storePhone || ''} onChange={e => handleChange('storePhone', e.target.value)} />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Address</label>
              <textarea className="input w-full h-24" value={settings.storeAddress || ''} onChange={e => handleChange('storeAddress', e.target.value)}></textarea>
            </div>
          </div>
        </div>

        <div>
          <h3 className="text-lg font-bold mb-4 border-b border-border pb-2">Regional & Finance</h3>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1">Currency Code</label>
              <select className="input w-full" value={settings.currencyCode || 'DZD'} onChange={e => handleChange('currencyCode', e.target.value)}>
                <option value="DZD">DZD - Algerian Dinar</option>
                <option value="USD">USD - US Dollar</option>
                <option value="EUR">EUR - Euro</option>
              </select>
            </div>
          </div>
        </div>

        <div className="pt-4 flex justify-end">
          <button className="btn btn-primary btn-xl" onClick={handleSave}>
            <Save size={20} className="me-2" /> Save Settings
          </button>
        </div>
      </div>
    </div>
  );
};

export default SettingsPage;
