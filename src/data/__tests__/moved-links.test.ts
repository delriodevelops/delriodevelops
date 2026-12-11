import { describe, expect, it } from 'vitest';
import { currentLink } from '../moved-links';

describe('currentLink', () => {
  it('drops the link of an offline project, with or without a trailing slash', () => {
    expect(currentLink('https://thumbly-seven.vercel.app/')).toBeNull();
    expect(currentLink('https://thumbly-seven.vercel.app')).toBeNull();
  });

  it('sends a moved site to its iamdelrio.com subdomain', () => {
    expect(currentLink('https://clyme.delriodeveloper.workers.dev/')).toBe('https://clyme.iamdelrio.com');
    expect(currentLink('https://fenotipo.pages.dev')).toBe('https://phenotype.iamdelrio.com');
  });

  it('leaves every other link alone', () => {
    expect(currentLink('https://motorsportive.com')).toBe('https://motorsportive.com');
    expect(currentLink(undefined)).toBeUndefined();
  });
});
