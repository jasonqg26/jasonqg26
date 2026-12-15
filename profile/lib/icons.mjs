import * as simpleIcons from 'simple-icons';

const bySlug = new Map();
for (const value of Object.values(simpleIcons)) {
  if (value && typeof value === 'object' && value.slug && value.path) {
    bySlug.set(value.slug.toLowerCase(), value.path);
  }
}

const FALLBACK_PATHS = {
  globe:
    'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm6.93 9h-3.17a15.3 15.3 0 0 0-1.18-5.02A8.03 8.03 0 0 1 18.93 11zM12 4.04c.83 1.2 1.48 2.97 1.76 4.96h-3.52c.28-1.99.93-3.76 1.76-4.96zM4.26 14a8.1 8.1 0 0 1 0-4h3.38a16.5 16.5 0 0 0 0 4H4.26zm.81 2h3.17c.31 1.8.78 3.4 1.38 4.62A8.03 8.03 0 0 1 5.07 16zm3.17-8H5.07a8.03 8.03 0 0 1 4.55-4.62A15.3 15.3 0 0 0 8.24 8zM12 19.96c-.83-1.2-1.48-2.97-1.76-4.96h3.52c-.28 1.99-.93 3.76-1.76 4.96zM14.34 14H9.66a14.5 14.5 0 0 1 0-4h4.68a14.5 14.5 0 0 1 0 4zm.04 6.62c.6-1.22 1.07-2.82 1.38-4.62h3.17a8.03 8.03 0 0 1-4.55 4.62zM16.36 14a16.5 16.5 0 0 0 0-4h3.38a8.1 8.1 0 0 1 0 4h-3.38z',
  mail:
    'M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zm0 2v.2l8 5.2 8-5.2V7H4zm16 10V9.58l-7.46 4.85a1 1 0 0 1-1.08 0L4 9.58V17h16z',
  code:
    'M8.7 16.3 4.4 12l4.3-4.3 1.4 1.4L7.2 12l2.9 2.9-1.4 1.4zm6.6 0-1.4-1.4 2.9-2.9-2.9-2.9 1.4-1.4L19.6 12l-4.3 4.3zM13.5 5l-3 14h-2l3-14h2z'
};

export function getIconPath(slug) {
  const key = String(slug || '').toLowerCase().trim();
  return bySlug.get(key) || FALLBACK_PATHS[key] || FALLBACK_PATHS.code;
}
