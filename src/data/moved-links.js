/**
 * Projects that moved to a new address (off Vercel, and onto their own iamdelrio.com subdomain). Firestore still holds their
 * old URLs; the public pages rewrite them through this map until each project is
 * edited in /admin, after which the entry here is dead and can go.
 *
 * `null` drops the link of a project that is offline.
 */
export const MOVED_LINKS = {
  // each site on its own iamdelrio.com subdomain
  'https://cityswipe.delriodeveloper.workers.dev': 'https://cityswipe.iamdelrio.com',
  'https://clyme.delriodeveloper.workers.dev': 'https://clyme.iamdelrio.com',
  'https://drnews.delriodeveloper.workers.dev': 'https://drnews.iamdelrio.com',
  'https://mydogfood.delriodeveloper.workers.dev': 'https://mydogfood.iamdelrio.com',
  'https://billonario.pages.dev': 'https://billonario.iamdelrio.com',
  'https://fenotipo.pages.dev': 'https://phenotype.iamdelrio.com',
  // paused; not deployed anywhere
  'https://thumbly-seven.vercel.app': null,
};

const normalize = (url) => url.replace(/\/+$/, '');

/** The working URL for a project link, or null when the project is offline. */
export function currentLink(url) {
  if (!url) return url;
  const key = normalize(url);
  return key in MOVED_LINKS ? MOVED_LINKS[key] : url;
}
