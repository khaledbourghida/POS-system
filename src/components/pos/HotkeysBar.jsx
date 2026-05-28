import React from 'react';
import { useTranslation } from '../../i18n';

const HotkeysBar = () => {
  const { t } = useTranslation();
  
  const hotkeys = [
    { key: 'F2', label: t('hotkey_qty') },
    { key: 'F3', label: t('hotkey_delete') },
    { key: 'F4', label: t('hotkey_discount') },
    { key: 'F5', label: t('hotkey_hold') },
    { key: 'F6', label: t('hotkey_resume') },
    { key: 'F8', label: t('hotkey_search') },
    { key: 'F9', label: t('hotkey_pay'), primary: true },
    { key: 'ESC', label: t('hotkey_cancel') },
  ];

  return (
    <div className="hotkeys-bar">
      {hotkeys.map((hk) => (
        <div 
          key={hk.key} 
          className={`hotkey ${hk.primary ? 'border-accent-primary text-accent-primary bg-accent-primary-subtle' : ''}`}
        >
          <kbd>{hk.key}</kbd>
          <span>{hk.label}</span>
        </div>
      ))}
    </div>
  );
};

export default HotkeysBar;
