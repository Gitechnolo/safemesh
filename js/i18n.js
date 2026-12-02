/* ============================================================
   SafeMesh — i18n.js (Internationalization Engine)
   Auto-detects browser language, loads JSON translations,
   provides a t() function for dynamic text replacement.
   ============================================================ */

const TRANSLATIONS = {
  en: 'i18n/en.json',
  it: 'i18n/it.json',
  ar: 'i18n/ar.json',
  uk: 'i18n/uk.json'
};

const DEFAULT_LANG = 'en';

let currentLang = DEFAULT_LANG;
let translations = {};

function detectBrowserLang() {
  const browserLang = navigator.language || navigator.userLanguage || '';
  const langCode = browserLang.toLowerCase().split('-')[0];

  if (TRANSLATIONS[langCode]) {
    return langCode;
  }

  for (const [code] of Object.entries(TRANSLATIONS)) {
    if (langCode.startsWith(code)) {
      return code;
    }
  }

  return DEFAULT_LANG;
}

async function loadTranslations(lang = currentLang) {
  try {
    const path = TRANSLATIONS[lang];
    if (!path) {
      console.warn(`No translation path for language: ${lang}`);
      return false;
    }

    const response = await fetch(path);
    if (!response.ok) {
      console.warn(`Failed to load translations for ${lang}: ${response.status}`);
      return false;
    }

    translations = await response.json();
    currentLang = lang;
    localStorage.setItem('netsicura_lang', lang);
    console.log(`Translations loaded: ${lang}`);
    return true;
  } catch (e) {
    console.error(`Error loading translations for ${lang}:`, e);
    return false;
  }
}

function t(key, params = {}) {
  const keys = key.split('.');
  let value = translations;

  for (const k of keys) {
    if (value && typeof value === 'object' && k in value) {
      value = value[k];
    } else {
      console.warn(`Translation key not found: ${key} (lang: ${currentLang})`);
      return key;
    }
  }

  if (typeof value === 'string') {
    for (const [paramKey, paramValue] of Object.entries(params)) {
      value = value.replace(new RegExp(`\\{${paramKey}\\}`, 'g'), paramValue);
    }
  }

  return value;
}

function setElementTextSafely(el, value) {
  const hasFormControl = el.querySelector('input, select, textarea');
  if (!hasFormControl) {
    el.textContent = value;
    return;
  }

  const textNode = [...el.childNodes].find(
    node => node.nodeType === Node.TEXT_NODE && node.textContent.trim().length > 0
  );
  if (textNode) {
    textNode.textContent = value;
  }
}

function applyTranslations() {
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.getAttribute('data-i18n');
    const value = t(key);
    if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') {
      el.placeholder = value;
    } else {
      setElementTextSafely(el, value);
    }
  });

  document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
    const key = el.getAttribute('data-i18n-placeholder');
    el.placeholder = t(key);
  });

  document.querySelectorAll('[data-i18n-title]').forEach(el => {
    const key = el.getAttribute('data-i18n-title');
    el.title = t(key);
  });

  if (currentLang === 'ar') {
    document.documentElement.setAttribute('dir', 'rtl');
    document.documentElement.setAttribute('lang', 'ar');
  } else {
    document.documentElement.setAttribute('dir', 'ltr');
    document.documentElement.setAttribute('lang', currentLang);
  }

  console.log(`Translations applied for: ${currentLang}`);
}

async function initI18n() {
  const savedLang = localStorage.getItem('netsicura_lang');
  if (savedLang && TRANSLATIONS[savedLang]) {
    currentLang = savedLang;
  } else {
    currentLang = detectBrowserLang();
  }

  await loadTranslations(currentLang);
  applyTranslations();

  return currentLang;
}

export {
  t,
  loadTranslations,
  applyTranslations,
  initI18n
};

window.i18n = {
  t,
  loadTranslations,
  applyTranslations,
  getCurrentLang: () => currentLang,
  initI18n
};