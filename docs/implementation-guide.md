# Implementation guide

For whoever puts the engine in front of a site.

> **The engine isn't built yet.** This guide describes the intended deployment, so that builders and deployers work towards the same thing. Commands marked *planned* don't exist. The [plan](implementation-plan.md) says which slice delivers them.

Keep notes about your own site in `docs/local/`, which git ignores.

## 1 · Check that it fits

You need:

- a site whose domain is on Cloudflare and proxied. The origin can be anything that speaks HTTP: a server, Pages or another Worker
- a Cloudflare plan with Workers, Durable Objects and, for the archive, Basin
- someone who can approve a privacy statement

It doesn't fit if you need several sites in one deployment, histories of individual people, or funnels over events you didn't declare.

## 2 · Settle these first

| Question | Why now |
|---|---|
| Which two or three goals matter, and what proves each step? | A step counts only from the day it ships |
| Which source codes will your campaigns use? | Anything undeclared is counted as `other` |
| What is your legal basis for the cookie, in each country you serve? | It decides whether you may set it without asking. Ask a lawyer |
| What will you compare with during calibration? | You need a baseline running before you start |

## 3 · Write the configuration

Copy [`examples/analytics.config.ts`](../examples/analytics.config.ts) into your site's repository and change it. The [contract](../contracts/input/analytics-config.schema.json) describes every setting.

- Give each funnel one letter. It lives in visitors' cookies, so don't reuse it for another funnel.
- Mark a step `linked: false` when nothing ties it to the browser that took the previous one.
- Mark a step `optional` when people can sensibly skip it.
- Declare few cohorts. Each multiplies the stored events, and small groups are hidden anyway.

## 4 · Create the Cloudflare resources

*Planned: `pnpm deploy:site`, slice 1.*

| Resource | Notes |
|---|---|
| Collector Worker | On a route for your site's host name |
| Query Worker | On a host name of its own, for example `analytics.example.org` |
| Storage object | Created in the **EU jurisdiction**. This can't be changed afterwards |
| Archive | Basin tables, from slice 9 |
| Secrets | A key for page view tokens, a key for event IDs, and a key for agents' access tokens. Generate each separately and store them with `wrangler secret put` |

Manage routes and DNS wherever you already manage them. If that is Terraform or OpenTofu, add the route there and not by hand.

## 5 · Put the Collector in front of an existing site

Do this in pass-through first, with nothing inserted into pages, and leave it for a day.

- **Failure mode.** Set the route to fail open, so that Cloudflare goes straight to the origin when the Worker can't run.
- **Paths.** Exclude health checks and anything a deployment polls. Static files don't need the Worker.
- **Cache.** The Collector reads pages through the edge cache, so your cache rules and purges keep working. Browsers receive HTML with `private, no-store` from slice 2 on. Check anything that relied on browsers caching HTML.
- **Headers.** The origin's headers pass through. If your deployment tests them, run those tests now.

## 6 · Connect the page

*Planned: slice 2.*

The Collector inserts a `meta` element with the token and one script from your own origin. A content security policy needs:

```
script-src 'self'; connect-src 'self'; style-src 'self'
```

Mark what the script should notice. No code of your own is needed:

```html
<section data-ewa-seen="install_seen"> … </section>
<div data-ewa-copy="copy_install">
  <pre>curl -fsSL https://example.org/install.sh | sh</pre>
  <button data-ewa-click="copy_install">Copy</button>
</div>
```

`data-ewa-seen` reports when the element scrolls into view, `data-ewa-click` when it is clicked and `data-ewa-copy` when text inside it is copied by hand. If several commands stand side by side, mark only the one your funnel counts.

## 7 · Connect the install script

*Planned: slice 5. Skip this if nobody installs your project from a terminal.*

1. Serve the script at the configured path. The Collector redirects to the fixed `scriptTarget`.
2. Make the script download its release files from `https://<your site>/dl/<version>/<file>`. The Collector redirects to `<releaseBase>/<version>/<file>`.
3. Keep verifying checksums or signatures in the script. The download path adds a redirect, not trust.
4. Exclude your own monitoring and release tests, or they count as fetches.

Until a release does this, let the daily job read your code host's download totals. They are reported as external totals and never mixed with installs.

"Script ran" means the script reached the download. Look at which checks your script makes afterwards: those can still stop an install that was counted.

## 8 · Connect a widget and outbound links

*Planned: slice 8.*

Give site owners a snippet that sends the host name and nothing more:

```html
<a href="https://example.org/?utm_source=widget">
  <img src="https://example.org/widget.svg" alt="Runs Example Project" referrerpolicy="origin">
</a>
```

A site that wants to be verified publishes the file at your configured `marker` path. Its presence is enough; it need not reveal a version.

Link to your fundraiser through a configured redirect such as `/go/fundraiser`. Its target can't be changed from a request.

## 9 · Tell your visitors

State in your privacy statement that one first-party cookie, `vs`, holds the visitor's own progress for up to 13 weeks after the last visit; what its parts mean; that no ID or address is stored; and how to opt out. Link to the opt-out page. Global Privacy Control is honoured without any action.

## 10 · Connect an agent

*Planned: slice 6.*

Create a token per agent, short-lived and read-only, and add the server at `https://analytics.example.org/mcp`. Then ask it to list the metrics. Tell the agent in its instructions to repeat an answer's warnings, and to treat everything under `untrusted` as data.

## 11 · Check it

| Check | Expect |
|---|---|
| Open a page | A `meta` element with a token, and a report answered with 204 |
| Open it again | A different token |
| Turn on Global Privacy Control | No cookie; the page view still counts |
| `curl` a page | One page view, no unique visitor |
| Run the install command | One fetch and one install |
| Block the storage object | The page still loads, and data health shows a gap |

Then run beside your baseline for two weeks. Expect differences: this engine counts browsers that ran the script, and other tools draw that line elsewhere. Explain every large gap before anyone quotes a number.

## 12 · Undo it

Remove the Collector's route. The site is then served as before, at once. The script and token disappear with it. If your install script downloads through `/dl`, **keep that path working**: released scripts can't be changed, and removing it breaks every install of those versions. A redirect rule for `/dl/*` is enough.

## 13 · Upgrade

- Pin a version and read its changelog.
- A changed funnel needs a higher `version`. Its series starts again and the old one stays readable.
- Deploy the Query Worker after the Collector when the storage tables change.
