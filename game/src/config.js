// Client configuration. API_BASE is where the backend (backend/) is served from.
// '' = same origin as the game (recommended for web); for the Android app set your public API URL.
export const API_BASE = (typeof location !== 'undefined' && localStorage.getItem('hk_api_base')) || '';
export const APP_VERSION = '2.1.0';
