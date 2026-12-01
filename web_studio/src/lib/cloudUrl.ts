// Leaf URL helper for resolving API endpoints across Web (HTTP/HTTPS), static CDN hosts, and Android WebView

export const DEFAULT_CLOUD_BASE_URL = 'https://www.ainewsmaker.online';
export const GOOGLE_OAUTH_CLIENT_ID = '401033199805-5hl33kn2tltd8n69sjmrlv21roe2880j.apps.googleusercontent.com';

const DEFUNCT_CONTAINER_FRAGMENT = 'ais-dev-vhpz665wuo3aifiyjrbnrh';

export function getCustomCloudUrl(): string {
  if (typeof window !== 'undefined') {
    try {
      const saved = localStorage.getItem('CUSTOM_CLOUD_API_URL');
      if (saved && saved.trim().startsWith('http')) {
        if (saved.includes(DEFUNCT_CONTAINER_FRAGMENT)) {
          localStorage.removeItem('CUSTOM_CLOUD_API_URL');
          return '';
        }
        return saved.trim().replace(/\/+$/, '');
      }
    } catch {
      // ignore
    }
  }
  return '';
}

export function setCustomCloudUrl(url: string) {
  if (typeof window !== 'undefined') {
    try {
      if (!url || !url.trim() || url.includes(DEFUNCT_CONTAINER_FRAGMENT)) {
        localStorage.removeItem('CUSTOM_CLOUD_API_URL');
      } else {
        localStorage.setItem('CUSTOM_CLOUD_API_URL', url.trim().replace(/\/+$/, ''));
      }
    } catch {
      // ignore
    }
  }
}

export function isAndroidWebView(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.location.hostname === 'appassets.androidplatform.net' ||
    window.location.protocol === 'file:'
  );
}

export function isStaticDeploymentHost(): boolean {
  if (typeof window === 'undefined') return false;
  const host = (window.location.hostname || '').toLowerCase();
  return (
    host.endsWith('github.io') ||
    host.endsWith('.surge.sh') ||
    host.endsWith('.gitlab.io') ||
    host.endsWith('.pages.dev')
  );
}

export function getApiBaseUrl(): string {
  if (typeof window !== 'undefined') {
    const custom = getCustomCloudUrl();
    if (custom) {
      return custom;
    }
    if (isAndroidWebView()) {
      return DEFAULT_CLOUD_BASE_URL;
    }
    if (window.location.protocol.startsWith('http') && window.location.hostname !== 'appassets.androidplatform.net') {
      return window.location.origin;
    }
    if (isStaticDeploymentHost()) {
      return DEFAULT_CLOUD_BASE_URL;
    }
  }
  return DEFAULT_CLOUD_BASE_URL;
}

export function getApiUrl(endpoint: string = ''): string {
  const custom = getCustomCloudUrl();
  if (!endpoint) {
    if (custom) return custom;
    if (isAndroidWebView() || isStaticDeploymentHost()) return DEFAULT_CLOUD_BASE_URL;
    if (typeof window !== 'undefined' && window.location.protocol.startsWith('http')) return '';
    return DEFAULT_CLOUD_BASE_URL;
  }
  const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  if (custom) {
    return `${custom}${cleanEndpoint}`;
  }
  if (isAndroidWebView()) {
    return `${DEFAULT_CLOUD_BASE_URL}${cleanEndpoint}`;
  }
  if (typeof window !== 'undefined' && window.location.protocol.startsWith('http')) {
    if (isStaticDeploymentHost()) {
      return `${DEFAULT_CLOUD_BASE_URL}${cleanEndpoint}`;
    }
    return cleanEndpoint;
  }
  return `${DEFAULT_CLOUD_BASE_URL}${cleanEndpoint}`;
}
