# Why vercel.json sets the headers it does

`vercel.json` cannot carry comments: Vercel validates it against a schema that
rejects any property it does not know, including a `comment` key inside a
`headers` entry. The reasoning lives here instead.

## CORS on the agent artifacts

`agent-manifest.json`, `links.json`, `tally.network.json`, `catalog.json` and
`config.json` are served with `Access-Control-Allow-Origin: *`, each named as a
literal path.

They are named one by one on purpose. Vercel matches `source` with
path-to-regexp, not a raw regular expression, so an alternation with a nested
group — `/(agent-manifest.json|...|(.*).network.json|...)` — is rejected at
build time as an invalid source pattern. Every artifact here has a known file
name, so no pattern is needed. If you rename the network file, change it here
too.

A peer agent on another origin has to be able to fetch these to discover what
Tally is and what it can do. Without the header the browser blocks the read and
the conformance checks for the manifest and the network file fail. This is not
incidental: an earlier run failed M2 and N2 for exactly this reason, which is
how we know the header is doing real work.

`Cache-Control: public, max-age=60` keeps a peer from refetching on every call
while still picking up a change within a minute.

## The content security policy

`default-src 'none'` and then only what the page actually needs. The part that
matters for anyone forking this is `connect-src`: it lists the LLM routers a
visitor is allowed to reach, plus the peer origin.

    'self'
    https://openrouter.ai
    https://api.openai.com
    https://api.anthropic.com
    https://generativelanguage.googleapis.com

There is deliberately no peer origin in the list yet, because no peer site has
been published. Add one here when it exists, or the browser will block the call.

**Edit this list when you add a router or a peer.** A router that is in
`config.json` but missing here will fail on the deployed site while working
perfectly on localhost, because a local server usually sends no CSP at all.
That is a nasty class of bug: the key flow looks fine in development and breaks
only in production.

Note that `ollama` is offered as a router in `config.json` and is deliberately
not in this list. It runs on the visitor's own machine, so it needs a
`connect-src` entry for their local address, which a shared policy cannot
sensibly name. A visitor using Ollama will need to serve their own copy.

The rest is ordinary hardening: no framing, no form posts, no referrer, no
geolocation, microphone, camera or payment.
