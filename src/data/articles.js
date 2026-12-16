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

export const ARTICLES = [
  {
    slug: AI_CHATBOT_COST_LIMITS,
    title: 'How do you put an AI chatbot on a public website without a runaway bill?',
    seoTitle: "Cap an AI chatbot's costs on Cloudflare Workers",
    excerpt:
      'The limits behind the AI assistant on this site, with real numbers: per-minute and daily caps, size limits, a brake on D1 writes and 90-day retention.',
    tag: 'AI engineering',
    createdAt: '2026-12-16T10:00:00.000Z',
    updatedAt: '2026-12-16T10:00:00.000Z',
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

Try it with the "Ask my AI" button on this page or on the [home page](/): it answers questions about my work from the same data as [my CV](/cv/en) and the [projects archive](/projects). The pages around it are prerendered so they cost almost no CPU; [how that works on the free plan is the other note](/blog/${NEXTJS_ON_WORKERS_FREE}).`,
  },
  {
    slug: NEXTJS_ON_WORKERS_FREE,
    title: "How do you run Next.js on Cloudflare Workers' free plan without error 1102?",
    seoTitle: 'Next.js on Cloudflare Workers Free without error 1102',
    excerpt:
      "Prerender every page at build and serve it from Workers Static Assets: how this site keeps Next.js 16 under the free plan's 10 ms of CPU per request.",
    tag: 'Cloudflare',
    createdAt: '2026-12-16T09:00:00.000Z',
    updatedAt: '2026-12-16T09:00:00.000Z',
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
- Data read with plain \`fetch\` during the build. This site reads Firestore through its REST API instead of the browser SDK.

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
