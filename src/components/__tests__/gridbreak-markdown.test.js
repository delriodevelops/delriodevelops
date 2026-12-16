import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import GridbreakMarkdown from '../gridbreak-markdown';

const render = (content) => renderToStaticMarkup(createElement(GridbreakMarkdown, { content }));

describe('GridbreakMarkdown', () => {
  it('renders internal links in place and external ones in a new tab', () => {
    const html = render('See [the projects](/projects) and [the limits](https://developers.cloudflare.com/workers/platform/limits/).');
    expect(html).toContain('<a href="/projects">the projects</a>');
    expect(html).toContain(
      '<a href="https://developers.cloudflare.com/workers/platform/limits/" target="_blank" rel="noopener noreferrer">the limits</a>'
    );
  });

  it('keeps bold and inline code next to links', () => {
    const html = render('**Answer:** set `revalidate` as in [the docs](https://nextjs.org/docs).');
    expect(html).toContain('<strong class="gb-md-strong">Answer:</strong>');
    expect(html).toContain('<code class="gb-md-code">revalidate</code>');
    expect(html).toContain('<a href="https://nextjs.org/docs"');
  });

  it('renders links inside list items', () => {
    const html = render('- [Cron Triggers](https://developers.cloudflare.com/workers/configuration/cron-triggers/)');
    expect(html).toMatch(/<li><a href="https:\/\/developers\.cloudflare\.com\/workers\/configuration\/cron-triggers\/"/);
  });

  it('renders a pipe table with a header row and no separator row', () => {
    const html = render(['| Limit | Free | Paid |', '| --- | --- | --- |', '| CPU time | 10 ms | 5 min |', '', 'After.'].join('\n'));
    expect(html).toContain('<table class="gb-md-table">');
    expect(html).toContain('<th>Limit</th><th>Free</th><th>Paid</th>');
    expect(html).toContain('<td>CPU time</td><td>10 ms</td><td>5 min</td>');
    expect(html).not.toContain('---');
    expect(html).toMatch(/<\/table><\/div><p class="gb-md-p"[^>]*>After\.<\/p>/);
  });

  it('leaves text with brackets but no link alone', () => {
    expect(render('An array [1, 2] stays text.')).toContain('An array [1, 2] stays text.');
  });

  it('only links to http(s) or site-relative URLs', () => {
    const html = render('[click](javascript:alert(1))');
    expect(html).not.toContain('<a');
  });
});
