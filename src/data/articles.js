/**
 * Notes that live in the repo, next to the ones edited in the admin (Firestore). They are
 * prerendered with the rest of the blog, listed in the sitemap, and must also be listed in
 * public/llms.txt (data/__tests__/articles.test.ts checks both).
 *
 * `content` is the blog's markdown (components/gridbreak-markdown): headings, lists, pipe
 * tables, quotes, **bold**, *italic*, `code` and [links](https://…). No fenced code blocks.
 * `seoTitle` is the <title> (30–60 characters); `excerpt` is the meta description (70–160).
 */

const NEXTJS_ON_WORKERS_FREE = 'nextjs-cloudflare-workers-free-plan-error-1102';
const AI_CHATBOT_COST_LIMITS = 'ai-chatbot-public-website-cost-limits';
const FIRESTORE_ON_WORKERS = 'firestore-nextjs-server-components-cloudflare-workers';
const VISIBLE_TO_AI_ASSISTANTS = 'make-website-visible-chatgpt-claude-perplexity';

export const ARTICLES = [
  {
    slug: VISIBLE_TO_AI_ASSISTANTS,
    title: 'How do you make your website visible to ChatGPT, Claude and Perplexity?',
    seoTitle: 'Get your site seen by ChatGPT, Claude and Perplexity',
    excerpt:
      "Which AI crawlers to allow in robots.txt, why the HTML must be server-rendered, what llms.txt does and doesn't do, and what your CDN may be blocking.",
    tag: 'AI search',
    createdAt: '2026-12-16T12:00:00.000Z',
    updatedAt: '2026-12-16T12:00:00.000Z',
    content: `**Short answer:** AI assistants reach your pages in two ways: their own search crawlers index the site, and a fetcher reads a page when a user asks about it. To show up, allow the search crawlers (OAI-SearchBot, Claude-SearchBot, PerplexityBot, and Googlebot for Google's AI features) in robots.txt, put the content in the HTML because none of them run JavaScript, and check that your CDN isn't blocking them. Training crawlers (GPTBot, ClaudeBot, Google-Extended) are a separate decision. llms.txt is optional: a useful map, not a ranking factor.

## Which crawlers do ChatGPT, Claude, Perplexity and Google use?

OpenAI, Anthropic and Perplexity each run separate agents for search, for user requests and for model training; Google uses a robots.txt token for training. robots.txt treats each one on its own.

| Company | Search index | Fetches for a user | Model training |
| --- | --- | --- | --- |
| OpenAI | OAI-SearchBot | ChatGPT-User | GPTBot |
| Anthropic | Claude-SearchBot | Claude-User | ClaudeBot |
| Perplexity | PerplexityBot | Perplexity-User | None: PerplexityBot is not used for foundation models |
| Google | Googlebot (AI Overviews and AI Mode are part of Search) | None listed | Google-Extended, a robots.txt token with no user agent of its own |

What each company says about blocking them:

- **OpenAI** ([bots](https://developers.openai.com/api/docs/bots)): sites that block OAI-SearchBot "will not be shown in ChatGPT search answers", though they can still appear as navigational links. Changes take about 24 hours. For ChatGPT-User, which acts on a user's request, "robots.txt rules may not apply".
- **Anthropic** ([crawlers](https://support.claude.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler)): blocking Claude-SearchBot "may reduce your site's visibility and accuracy in user search results"; blocking Claude-User may reduce it for user-directed web search. Its bots honour robots.txt, including Crawl-delay.
- **Perplexity** ([bots](https://docs.perplexity.ai/guides/bots)): PerplexityBot surfaces and links sites in its results. Perplexity-User "generally ignores robots.txt rules", because a user asked for the page.
- **Google** ([Google-Extended](https://developers.google.com/crawling/docs/google-extended)): the token controls training and grounding for Gemini and other generative products "aside from Search". Blocking it does not take you out of AI Overviews; blocking Googlebot takes you out of Search altogether.

## Can you show up in AI search but opt out of training?

Yes. Because the agents are separate, robots.txt can allow one and refuse the other:

| User-agent | Rule | Effect |
| --- | --- | --- |
| OAI-SearchBot, Claude-SearchBot, PerplexityBot | \`Allow: /\` | Indexed for ChatGPT search, Claude and Perplexity |
| GPTBot, ClaudeBot, Google-Extended | \`Disallow: /\` | Asks for future content to stay out of training |
| \`*\` | \`Allow: /\` | Everyone else, Googlebot included |

Two caveats. robots.txt is a request, not a lock: well-behaved crawlers follow it, and fetchers acting for a user may not. And a \`Disallow\` stops the crawl, not the citation: a page linked from elsewhere can still be named.

This site lets every crawler in and only keeps out \`/admin\` and \`/api/\`, which have nothing to index. A portfolio wants to be read and recommended.

## Why do AI crawlers need server-rendered HTML?

Because they read the HTML and stop there. Vercel measured AI crawler traffic across its network and found that ["none of the major AI crawlers currently render JavaScript"](https://vercel.com/blog/the-rise-of-the-ai-crawler): OAI-SearchBot, ChatGPT-User, GPTBot, ClaudeBot and PerplexityBot among them. ChatGPT's and Claude's crawlers download JavaScript files but never run them. A page that builds its content in the browser looks empty to them.

The same study (December 2024) has numbers worth knowing:

| Crawler | Fetches in one month | Share of fetches that hit a 404 |
| --- | --- | --- |
| Googlebot | 4.5 billion | 8.22% |
| GPTBot | 569 million | 34.82% (ChatGPT) |
| Claude | 370 million | 34.16% |
| PerplexityBot | 24.4 million | Not given |

About a third of ChatGPT's and Claude's fetches hit pages that don't exist, often old URLs. Keep URLs stable, redirect the ones that move, and keep the sitemap accurate.

The test takes a second: fetch the page with \`curl\` and search the output for a sentence from it. If the sentence isn't there, AI crawlers can't see it either. This site used to fail that test, because its pages loaded their Firestore data in the browser; [how it now renders that data on the server is another note](/blog/${FIRESTORE_ON_WORKERS}). Every page is now prerendered at build, as [the note on the Workers free plan](/blog/${NEXTJS_ON_WORKERS_FREE}) explains.

## Does llms.txt help you rank in ChatGPT or Google?

Not that anyone has documented. [llms.txt](https://llmstxt.org/) is a proposal by Jeremy Howard, published on 3 September 2024: a Markdown file at the root of a site that gives language models a short map of it.

- An H1 with the site's name: the only required part.
- A blockquote with a one-line summary.
- Optional paragraphs, then H2 sections that list links as \`[name](url): what it is\`.
- Optionally, a Markdown copy of each page at the same URL plus \`.md\`.

Google is explicit about its own products: ["You don't need to create new machine readable files, AI text files, markup, or Markdown to appear in Google Search"](https://developers.google.com/search/docs/appearance/ai-features), and an llms.txt file "will neither harm nor help" your visibility there. The same page says structured data "isn't required for generative AI search". What AI Overviews do need is a page that is indexed and eligible to show with a snippet.

So treat llms.txt as an hour's work, not a strategy. It helps an agent, or a person who pastes your domain into an assistant, find the pages that matter without crawling the whole site. [This site's llms.txt](/llms.txt) lists the main pages and every note, one line each, and a test blocks the deploy if a note is missing from it.

## Is your CDN blocking AI crawlers without telling you?

It may be. On 1 July 2025 Cloudflare [announced](https://blog.cloudflare.com/content-independence-day-no-ai-crawl-without-compensation/) that it was "changing the default to block AI crawlers" on new domains. Its current documentation, [AI Crawler and Agent access policies](https://developers.cloudflare.com/bots/additional-configurations/block-ai-bots/), says new domains now allow Search, Agents and Training by default, with Block, Block on pages with ads, Allow and Disallow as the choices. Settings made in between may still be in place, so look rather than assume.

- **Policies:** in the Cloudflare dashboard, AI Crawl Control on your zone shows what each kind of crawler gets.
- **Managed robots.txt:** when it is on and a policy blocks or disallows something, Cloudflare [prepends its own rules](https://developers.cloudflare.com/bots/additional-configurations/managed-robots-txt/) to your robots.txt: a \`Content-signal\` line (\`search\`, \`ai-input\`, \`ai-train\`) and \`Disallow\` for Amazonbot, Applebot-Extended, Bytespider, CCBot, ClaudeBot, Google-Extended, GPTBot and meta-externalagent. Your framework's robots.txt is then not what crawlers read: open \`/robots.txt\` on the live site.
- **A quick check:** \`curl -I -A "GPTBot" https://your-site\` should return 200, not 403 or a challenge page. Cloudflare recognises verified bots by more than their user agent, so a 200 here is a hint, not proof; the dashboard is the source of truth.

## What is the checklist?

1. robots.txt allows OAI-SearchBot, Claude-SearchBot, PerplexityBot and Googlebot. Decide on GPTBot, ClaudeBot and Google-Extended separately.
2. The live \`/robots.txt\` matches what you meant, and your CDN's AI crawler policies agree with it.
3. Every page's text is in the HTML the server sends: \`curl\` it.
4. Stable URLs, redirects for the ones that moved, and a sitemap with a real \`lastmod\` for each page.
5. The pages are indexed in Google with snippets allowed; that is what AI Overviews draw on.
6. Each page answers its question in the first sentences, under clear headings, with sources: the passage an assistant quotes has to make sense on its own.
7. An llms.txt if you like, kept in sync with the sitemap.

Every page on this site follows that list: the [home page](/), the [projects archive](/projects) and [my CV](/cv/en) are plain prerendered HTML. The same pages feed the "Ask my AI" assistant, which has its own costs to cap; [that is in the note on chatbot limits](/blog/${AI_CHATBOT_COST_LIMITS}).`,
  },
  {
    slug: FIRESTORE_ON_WORKERS,
    title: 'How do you read Firestore from Next.js Server Components on Cloudflare Workers?',
    seoTitle: 'Read Firestore from Next.js on Cloudflare Workers',
    excerpt:
      "Skip the browser SDK: call Firestore's REST API with fetch when the site is built. How this site prerenders its projects from Firestore on Workers.",
    tag: 'Firebase',
    createdAt: '2026-12-16T11:00:00.000Z',
    updatedAt: '2026-12-16T11:00:00.000Z',
    content: `**Short answer:** don't bring the Firebase browser SDK to the server. Call Firestore's REST API with plain \`fetch\` from your Server Components, with the project's web API key and Security Rules that allow public reads of what you publish. Decode Firestore's typed values, and fetch at build time so pages are prerendered. This site's projects are read that way from Firestore: a visit reads no documents and runs no rendering on the Worker.

## Why not use the Firebase SDK in a Server Component?

Because each SDK is built for a different place, and none of them for this one.

| Option | What it is | Credentials | Good for |
| --- | --- | --- | --- |
| \`firebase/firestore\` (Web SDK) | A browser client with snapshot listeners, offline cache and latency compensation | API key + Security Rules | Live data in the browser |
| \`firebase/firestore/lite\` | A ["REST-only" SDK](https://firebase.google.com/docs/firestore/solutions/firestore-lite) without listeners or offline cache, "a fraction of the regular Web SDK size" | API key + Security Rules | The SDK's API with plain requests underneath |
| Admin SDK | A server SDK for ["privileged environments"](https://firebase.google.com/docs/admin/setup), Node.js 22+ | A service account key | Trusted Node.js backends |
| REST API with \`fetch\` | Plain HTTPS requests | API key + Security Rules | Reading published data in Server Components |

The Admin SDK bypasses Security Rules and needs a service account key; a Worker that only shows public content shouldn't carry that. The Web SDK is the one most projects start with, and it is what this site used to do: every page that showed Firestore data was a client component loaded with \`ssr: false\`, so the server sent an empty shell and the projects only appeared after JavaScript ran. Search engines that render JavaScript coped; AI crawlers, which don't, saw nothing ([why that matters](/blog/${VISIBLE_TO_AI_ASSISTANTS})).

The REST API needs no dependency, runs anywhere \`fetch\` does, and keeps the same Security Rules as the browser.

## What do the REST requests look like?

Every path hangs off \`https://firestore.googleapis.com/v1/projects/PROJECT_ID/databases/(default)/documents\` ([REST guide](https://firebase.google.com/docs/firestore/use-rest-api)). This site uses three requests, each with the web API key appended as \`?key=\`:

| Need | Request | Returns |
| --- | --- | --- |
| A whole collection | \`GET …/documents/projects?pageSize=300\` | \`documents[]\`, plus \`nextPageToken\` when there are more ([list](https://firebase.google.com/docs/firestore/reference/rest/v1/projects.databases.documents/list)) |
| One document by id | \`GET …/documents/projects/ID\` | The document |
| One document by field | \`POST …/documents:runQuery\` | An array of \`{ document, readTime }\` ([runQuery](https://firebase.google.com/docs/firestore/reference/rest/v1/projects.databases.documents/runQuery)) |

The query body for a post by its slug is \`{ structuredQuery: { from: [{ collectionId: 'blog_posts' }], where: { fieldFilter: { field: { fieldPath: 'slug' }, op: 'EQUAL', value: { stringValue: slug } } }, limit: 1 } }\`. Keep the \`limit\`: queries are billed per document read.

## How do you decode Firestore's typed values?

The REST API wraps every field in its type: \`{ "title": { "stringValue": "Clyme" } }\`. One small recursive function turns a document back into a plain object. The cases, from the [Value reference](https://firebase.google.com/docs/firestore/reference/rest/v1/Value):

| Field | Arrives as | Decode to |
| --- | --- | --- |
| \`stringValue\`, \`booleanValue\`, \`doubleValue\` | The value | As is |
| \`integerValue\` | **A string** (int64) | \`Number(value)\` |
| \`timestampValue\` | An RFC 3339 string | Keep the string, or \`new Date(value)\` |
| \`nullValue\` | \`null\` | \`null\` |
| \`mapValue\` | \`{ fields: { … } }\` | Decode each field |
| \`arrayValue\` | \`{ values: [ … ] }\`, with no \`values\` when empty | Decode each item, default to \`[]\` |

The document's id is the last segment of its \`name\`, and \`createTime\` and \`updateTime\` sit on the document, not in its fields: a good fallback when a post has no date of its own. The integer case is the one that bites: an \`order\` field compared as strings sorts 10 before 2.

## Is it safe to send the Firebase API key with those requests?

Yes, if your Security Rules are right. Firebase says its API keys ["only identify your Firebase project and app"](https://firebase.google.com/docs/projects/api-keys) and are "OK to include in code or checked-in config files". What protects the data is Security Rules: Firestore applies them to unauthenticated requests too, and a request that carries only the API key has no user behind it.

So the rules decide everything:

- Allow public \`read\` only on what the site publishes (here, the projects and the notes).
- Allow \`write\` only to the signed-in admin. On this site writes never go through REST: the admin panel uses the Web SDK in the browser, signed in.
- Restrict the key in Google Cloud to the Firebase APIs it needs.

## How many Firestore reads does it cost?

None per visit, if the pages are prerendered. The [free quota](https://firebase.google.com/docs/firestore/pricing) is 50,000 document reads, 20,000 writes and 20,000 deletes a day, with 1 GiB stored. A list is billed per document returned, and a query is billed at least one read even when it finds nothing.

On this site Firestore is read only by \`next build\`: one list per collection, then one request per page for its own document, and identical requests within a build are shared. That comes to roughly two reads per document per build; with a few dozen projects, under a hundred. The same reads on every visit would grow with traffic instead of with deploys.

## How do you cache Firestore responses at build time?

With \`cache: 'force-cache'\` on each \`fetch\` and \`export const revalidate = false\` on the pages, Next.js fetches once at build and the pages stay static until the next deploy ([fetch](https://nextjs.org/docs/app/api-reference/functions/fetch)). Next.js matches cached requests by URL, method, headers and body, and only caches 200 responses, so a failed request is retried on the next build rather than frozen.

Two traps this site fell into:

- **A build cache that outlives the build.** Cloudflare's Workers Builds kept Next.js's cache between deploys, fetch cache included, so a deploy reused the previous build's Firestore responses and thirteen notes published from the admin never appeared. The fix is a header that changes with every build (\`x-build-id\`): it is part of the cache key, so each build fetches afresh while requests within one build are still shared.
- **A build without credentials.** If the project ID or key is missing from the build environment, every list comes back empty. With a fallback to data in the repo, as this site has, the build still passes and nobody notices. Check that the build log shows real Firestore data, or make a missing project ID fail the build.

The trade-off: an edit in the admin appears after the next deploy, not at once. For a portfolio, that's fine.

## What is the checklist?

1. Read with \`fetch\` against the REST API; keep the Web SDK for the browser and the Admin SDK for trusted Node.js servers.
2. Security Rules: public read on published collections only, writes only for signed-in admins; restrict the API key.
3. Decode typed values, with \`integerValue\` as a number and empty arrays as \`[]\`.
4. \`limit\` on every query, and \`pageSize\` with \`nextPageToken\` if a collection can outgrow one page.
5. \`cache: 'force-cache'\`, \`revalidate = false\` and \`generateStaticParams\`, so reads happen at build.
6. A per-build header on cached requests, if your CI keeps the build cache.
7. A loud failure when the build has no Firestore credentials.

The [projects archive](/projects) and the [products](/products) are built exactly this way. Prerendering is also what keeps the site under the Workers free plan's CPU limit: [the note on error 1102](/blog/${NEXTJS_ON_WORKERS_FREE}) covers the serving side.`,
  },
  {
    slug: AI_CHATBOT_COST_LIMITS,
    title: 'How do you put an AI chatbot on a public website without a runaway bill?',
    seoTitle: "Cap an AI chatbot's costs on Cloudflare Workers",
    excerpt:
      'The limits behind the AI assistant on this site, with real numbers: per-minute and daily caps, size limits, a brake on D1 writes and 90-day retention.',
    tag: 'AI engineering',
    createdAt: '2026-12-16T10:00:00.000Z',
    updatedAt: '2026-12-16T12:00:00.000Z',
    content: `**Short answer:** limit it in layers, and keep each limit where every server instance can see it. A per-minute limit per visitor stops bursts; a daily count in a database is the real ceiling; caps on message size, history and answer length bound what one question can cost; and every database write goes through a brake, so the logging can't run away either. A provider's spending limit is the last line, not the plan. Below is how the "Ask my AI" assistant on this site is capped, with its actual numbers.

## Why does a public chatbot need its own limits?

Every message to a public endpoint spends money upstream, and anyone can send them. OWASP lists this as [LLM10:2025 Unbounded Consumption](https://genai.owasp.org/llmrisk/llm102025-unbounded-consumption/): denial of wallet as much as denial of service.

Platform caps don't cover it. Cloudflare offers a [Workers spending limit](https://developers.cloudflare.com/workers/platform/spend-management/), but it covers Workers requests and CPU time only: Durable Objects, KV, R2 and the other products are charged separately and are not included. Cloudflare also warns that it "is not an exact maximum bill", because usage reporting and blocking take time. And none of it touches your model provider's bill.

## Which limits does the assistant on this site use?

| Layer | Where it lives | Limit |
| --- | --- | --- |
| Burst, per visitor | Workers Rate Limiting binding, keyed by IP | 6 messages per 60 s |
| Per visitor, per day | Count of today's rows in D1 (hashed IP) | 40 questions |
| Whole site, per day | Count of today's rows in D1 | 800 questions |
| Size of a question | Validation in the route | 800 characters, last 10 turns, user and assistant roles only |
| Size of an answer | Model call | 1,500 max tokens, 4,000 characters stored |
| Database writes | Global limiter in front of every D1 write | 300 writes per minute, plus a kill switch |
| Storage | Retention job | Rows older than 90 days, at most 1,000 deleted per run |

The order matters. The per-minute check runs before the request body is even parsed, the size caps before anything is stored, and the daily counts before the model is called.

## Is a Workers rate limiting binding enough on its own?

No. The [Rate Limiting binding](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/) is free and fast, and its documentation is clear about what it is:

- Limits are approximate: each check uses a local count, and requests can exceed the threshold while counts sync in the background.
- They are counted separately in each Cloudflare location, so they never add up to one worldwide limit.
- The period can only be 10 or 60 seconds.
- For one strict limit across locations, Cloudflare points you to Durable Objects.

That makes it a good burst brake and a poor budget. The budget here is the daily count in D1, which every instance reads. An in-memory counter is weaker still: on Workers it lives in a single isolate, so on this site it is only the fallback for local development.

The same page advises against keying on IP addresses, which many people can share. An anonymous visitor offers nothing better, so the per-minute limit is generous for one person and the per-visitor daily cap does the real work.

## How do you make sure every answer is counted?

Reserve the log write before calling the model. The daily limits count rows in the log, so an answer that was given but never logged would escape them. On this site the route first charges one write against the write guard; if the guard refuses (a limit is hit or the kill switch is on), the assistant says it is resting instead of answering uncounted. Only then does it call the model, and the row it writes was already paid for.

## What does it cost on the D1 free plan?

D1's free plan includes 5 million rows read and 100,000 rows written per day ([D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/)). The same page notes that each index on a written column adds a row written, so one logged question, with two indexes, counts about 3 rows written.

- **Writes:** at the 800-question daily cap, about 2,400 rows written: 2.4% of the free daily allowance.
- **Reads:** the two daily counts filter on [indexed columns](https://developers.cloudflare.com/d1/best-practices/use-indexes/), so each one reads about as many rows as there are questions so far today (at most 40 for one visitor). Over a day that reaches the cap that adds up to roughly 350,000 rows read, about 7% of the free 5 million.

## How do you keep the question log from growing forever?

With a retention job that does bounded work. Here it deletes rows older than 90 days in batches of 100, at most 10 batches per run: enough to clear a full day at the 800-question cap, while a larger backlog drains over the following days. It is idempotent per UTC day (a key in a table), so a retried [Cron Trigger](https://developers.cloudflare.com/workers/configuration/cron-triggers/) never runs it twice, and every delete goes through the same write guard. Visitors are stored only as a salted SHA-256 hash of their IP, never the address itself.

## What should the checklist for your own chatbot be?

1. A burst limit per visitor at the edge, checked first.
2. Daily per-visitor and site-wide caps, counted in a store every instance shares.
3. Hard caps on input length, history length and output tokens; drop any role that isn't user or assistant, so nobody can smuggle in a system prompt.
4. Reserve the log write before calling the model, and fail closed when it is refused.
5. A global brake and a kill switch in front of every database write.
6. Retention in bounded batches, idempotent per run.
7. A budget at the provider as the last line. The model behind this assistant runs on a subscription meant for light use, so these caps protect that plan rather than a per-token bill.

Try it with the "Ask my AI" button on this page or on the [home page](/): it answers questions about my work from the same data as [my CV](/cv/en) and the [projects archive](/projects). The pages around it are prerendered so they cost almost no CPU; [how that works on the free plan is another note](/blog/${NEXTJS_ON_WORKERS_FREE}), and [so is making those pages readable by ChatGPT, Claude and Perplexity](/blog/${VISIBLE_TO_AI_ASSISTANTS}).`,
  },
  {
    slug: NEXTJS_ON_WORKERS_FREE,
    title: "How do you run Next.js on Cloudflare Workers' free plan without error 1102?",
    seoTitle: 'Next.js on Cloudflare Workers Free without error 1102',
    excerpt:
      "Prerender every page at build and serve it from Workers Static Assets: how this site keeps Next.js 16 under the free plan's 10 ms of CPU per request.",
    tag: 'Cloudflare',
    createdAt: '2026-12-16T09:00:00.000Z',
    updatedAt: '2026-12-16T12:00:00.000Z',
    content: `**Short answer:** on the Workers Free plan each request gets 10 ms of CPU, and server-rendering a Next.js page usually takes more, so pages rendered on demand fail with error 1102. The fix is to render nothing at request time: prerender every page at build, serve the prerendered files from Workers Static Assets through OpenNext's read-only cache, and keep only thin API routes dynamic. This site runs that way, on the free plan.

## What are the limits on the Workers Free plan?

| Limit | Workers Free | Workers Paid |
| --- | --- | --- |
| CPU time per HTTP request | 10 ms | 30 s by default, up to 5 min |
| Requests | 100,000 per day | No limit |
| Subrequests | 50 per request | 10,000 per request |
| Memory | 128 MB | 128 MB |

Source: [Cloudflare Workers limits](https://developers.cloudflare.com/workers/platform/limits/). Two details on that page matter here:

- Waiting on the network (a \`fetch()\`, a database query) does not count as CPU time. Slow upstream calls are not the problem; computing is.
- Cloudflare puts the average Worker at about 2.2 ms per request, but says server-side rendering typically uses 10–20 ms: at or over the free limit.

## What does error 1102 mean?

When a Worker goes over its CPU or memory limit, Cloudflare answers with [error 1102, "Worker exceeded resource limits"](https://developers.cloudflare.com/support/troubleshooting/http-status-codes/cloudflare-1xxx-errors/error-1102/). In the dashboard it shows as "Exceeded CPU Time Limits" under Metrics, Errors, Invocation Statuses. Running out of the 100,000 daily requests is a different error, 1027.

On a Next.js site the usual causes are:

- Pages rendered on demand: dynamic routes, or ISR regenerating a page inside a visitor's request.
- Open Graph images drawn per request with \`ImageResponse\`, which lays out text and rasterises a PNG.
- Image resizing inside the Worker.

On the paid plan you can raise \`limits.cpu_ms\`. On the free plan you can't: Wrangler's deploy rejected it for this site with error 100328. So the work has to leave the request.

## How do you prerender every page in Next.js 16?

In the App Router a page is static when nothing in it depends on the request. For pages that read their data at build time:

- \`export const revalidate = false\` on each page: generated once, never regenerated by time ([Route Segment Config](https://nextjs.org/docs/app/api-reference/file-conventions/route-segment-config); in Next.js 16 this option is removed when Cache Components is on, so this applies to projects without it).
- \`generateStaticParams\` on every dynamic route, such as \`/blog/[slug]\` and \`/projects/[id]\`, so each entry is rendered at build instead of on its first visit ([generateStaticParams](https://nextjs.org/docs/app/api-reference/functions/generate-static-params)).
- The same two exports on each \`opengraph-image\` file, so every card is drawn once, at build.
- Data read with plain \`fetch\` during the build. This site reads Firestore through its REST API instead of the browser SDK ([how, in its own note](/blog/${FIRESTORE_ON_WORKERS})).

Then check the \`next build\` output: every page should be marked ○ (Static) or ● (SSG). Any ƒ (Dynamic) route runs on every request.

The trade-off: content edited in the admin appears after the next deploy, not instantly. For a portfolio or a blog that is a fair price.

## How do you serve prerendered pages from a Worker without rendering them?

Prerendering is only half of it. With [OpenNext for Cloudflare](https://opennext.js.org/cloudflare/caching) the Worker needs an incremental cache to read those pages from; without one, it renders them again. For a static site OpenNext provides a read-only cache backed by Workers Static Assets, plus optional cache interception, which answers a cached route without loading the Next.js server. Interception is off by default.

1. In \`open-next.config.ts\`: \`incrementalCache: staticAssetsIncrementalCache\` and \`enableCacheInterception: true\`.
2. Make sure the prerendered files ship with the Worker's assets. \`opennextjs-cloudflare deploy\` copies them; a plain \`wrangler deploy\`, as some CI setups run, does not. This site copies \`.open-next/cache\` into \`.open-next/assets/cdn-cgi/_next_cache\` as part of its build, so it holds however it is deployed.

Files that match a static asset outright, like the WebP images in \`public/\`, never start the Worker: per [Cloudflare's static assets billing](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/), those requests are free and unlimited.

## What still runs on every request?

- **API routes.** They stay dynamic, so keep them thin: validate, call the upstream service, return. Time spent waiting on the upstream is not CPU. The AI assistant on this site is one of these routes; [how it is capped is the other note](/blog/${AI_CHATBOT_COST_LIMITS}).
- **Middleware**, if you have it. Scope its matcher to the paths that need it.
- **Images**, unless you opt out. This site sets \`images.unoptimized: true\` and ships images compressed to WebP at build time.

## What is the checklist?

1. Every page: \`revalidate = false\`. Every dynamic segment: \`generateStaticParams\`.
2. Every \`opengraph-image\` and \`twitter-image\`: the same.
3. \`next build\` shows no ƒ route except the API routes you mean to keep.
4. OpenNext: the static-assets incremental cache and cache interception, with the prerendered files copied into the assets.
5. Images compressed at build, \`images.unoptimized: true\`.
6. No \`limits.cpu_ms\` in the Wrangler config while on the free plan.

You can see the result here: the [projects archive](/projects), the [products](/products) and this note are prerendered pages served this way.`,
  },
];
