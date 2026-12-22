# Security

Report a vulnerability privately through [GitHub's security advisories](https://github.com/thijs-hakkenberg/edge-web-analytics/security/advisories/new), not in an issue. Say what an attacker could do and how to repeat it.

The latest minor version gets fixes.

What we most want to hear about:

- a way to tie stored events to one browser or person
- an address, user agent, query string or cookie that ends up in storage, logs or traces
- a request that makes the marker check contact a private address or follow a redirect
- a download or outbound redirect that leads somewhere the configuration doesn't name
- text from a visitor in an answer outside `untrusted`
- a way for collection to delay or break a page
