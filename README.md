# Missing Contracts (Egg, Inc.)

Shows which Egg, Inc. contracts a player is missing, which rewards are still
unclaimed, and when each contract is expected to return. Active co-ops are listed
first, with a link to the coop tracker and the expected completion time. Contracts with a
colleggtible egg show the player's tier for that egg, and can be filtered to colleggtibles
that aren't maxed yet. A chart beside the summary shows the player's expected Eggs of
Prophecy over time, with and without Ultra (without Ultra, a contract expected as
Ultra-only counts at its next non-Ultra run, which the list also shows).

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshot-dark.jpg">
  <img alt="Screenshot of Missing Contracts: summary tiles beside a chart of expected Eggs of Prophecy with and without Ultra, filters and the list of missing contracts with egg icons, missing rewards and expected dates" src="docs/screenshot-light.jpg">
</picture>

Filtered to colleggtibles that aren't maxed yet:

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshot-colleggtibles-dark.jpg">
  <img alt="Screenshot with the Colleggtibles filter set to 'not maxed', showing six Lithium contracts with a 'Colleggtible · Vehicle cost · 0/4' badge" src="docs/screenshot-colleggtibles-light.jpg">
</picture>

## Demo

**[Try the demo](https://fywqdk.github.io/egg-missing-contracts/)** – a static copy on GitHub
Pages showing a saved snapshot of one account. Filters, sorting and grade switching all work,
and the expected dates are calculated live. Looking up your own ID needs the
local server below, because the Egg, Inc. API can't be called directly from a browser (CORS).

The snapshot (`demo-snapshot.json`) only holds what the page needs: which contracts were
played and how many goals were reached, the grade, the current number of Eggs of Prophecy,
the largest farm reached per colleggtible egg, and the status of active co-ops. To make
a new one, do a live lookup locally, run `exportSnapshot()` in the browser console and save
the output as `demo-snapshot.json`. Add `?demo` to the local URL to preview demo mode.

## Run locally

```bash
python3 server.py        # then open http://localhost:8000
```

Only the Python standard library is used. The server serves the static files,
forwards three Egg, Inc. API calls (`/ei/bot_first_contact`,
`/ei_ctx/get_contracts_archive`, `/ei/coop_status`) and caches the contract list
and custom eggs for 15 minutes.

### Hosting it for others

`python3 server.py [port] [host]`, or the environment variables `PORT`, `HOST` and
`TRUST_PROXY`. In a Debian container on port 8000 (add `--network <name>` to put it
on the reverse proxy's Docker network, or `-p 8000:8000` to reach it from the host):

```bash
docker run -d --name egg-missing-contracts --restart unless-stopped -e HOST=0.0.0.0 -e TRUST_PROXY=1 debian:trixie bash -c "apt-get update && apt-get install -y --no-install-recommends python3 curl ca-certificates && mkdir -p /opt/emc && curl -fsSL https://github.com/Fywqdk/egg-missing-contracts/archive/refs/tags/v8.tar.gz | tar -xz --strip-components=1 -C /opt/emc && exec python3 -u /opt/emc/server.py"
```

Behind a reverse proxy (Pangolin/Newt, Traefik, nginx) that terminates HTTPS:

- Set `TRUST_PROXY` to the number of proxies that add `X-Forwarded-For` (1 for
  Pangolin), so rate limits and the access log use the visitor's IP. Leave it at 0
  when the server is reached directly, or visitors could fake their IP.
- Calls to the Egg, Inc. API are limited to 60 per visitor and 600 in total per
  10 minutes, so the server can't be used to flood auxbrain.com from your IP.
  One lookup uses 2 calls plus one per active co-op.
- Only the page's own files, the contract data and the three API calls are
  served; requests are capped at 64 KB, idle connections close after 30 seconds
  and at most 64 requests are handled at once.
- Responses carry a Content-Security-Policy and other security headers, and
  protobufjs is loaded with a Subresource Integrity hash.
- Visitors' Egg, Inc. IDs pass through the server to auxbrain.com. They are not
  stored or logged (the log has the path, not the request body), but visitors have
  to trust whoever runs the server.

## Credits

This app stands on the shoulders of other people's work:

- **[Magma & Sudomeapizza's contract predictor](https://docs.google.com/spreadsheets/d/12S27vKAJW4P1odWh0CtfEZftv5rI9m2VG6A4122qkrA/htmlview)**
  – the expected return dates and Ultra predictions follow the rotation rules
  worked out in their sheet. With Magma's blessing the app calculates them itself
  from the contract list instead of reading the sheet:
  - Contracts without PE (including seasonal ones) return one per Wednesday,
    oldest last run first.
  - PE contracts return on Fridays in two queues, one for contracts whose last run
    was Ultra and one for the rest, one from each queue per week. Each queue keeps
    its spacing, and Ultra is expected to alternate.
  - After an Ultra run a contract joins the end of the other Friday queue, which
    gives the date players without Ultra can expect it.
  - Contracts drop at 09:00 Pacific time; a slot that has passed before the
    contract list shows the release is marked as "should be out now".

  Checked against the sheet on 2 December 2026: 439 of 451 dates were identical,
  all non-PE dates were within a week, and the 8 PE misses were four same-week pairs
  where the contract data and the sheet disagree about which one last ran as Ultra.
  The same rules are written up by people behind Wasmegg; their algorithm gives the
  same dates for all 445 contracts, and the contract data shows Ultra alternating on
  every Friday re-run since August 2026.
- **[Wasmegg-Carpet](https://wasmegg-carpet.netlify.app/)** by
  [CarpetSage](https://github.com/carpetsage) ([wasmegg-carpet/egg](https://github.com/wasmegg-carpet/egg)),
  which builds on [wasmegg](https://github.com/fanaticscripter/egg) by
  [@mk2 (fanaticscripter)](https://github.com/fanaticscripter):
  - `ei.proto` is copied from there.
  - The contract catalogue (`periodicals/data/contracts.json`) is fetched from there.
  - The API calls, the logic for played/missing contracts (*past-contracts*) and
    the expected completion time calculation (*eicoop* / the coop tracker) are
    ported from there.
  - Active co-ops link to the [coop tracker](https://eicoop-carpet.netlify.app/).
  - Colleggtible tiers use the custom egg list (`periodicals/data/customeggs.json`) and the
    farm size thresholds from `lib/collegtibles.ts`.
  - The egg icons are loaded from the asset host Wasmegg-Carpet uses
    (`eggincassets.pages.dev`), with the same file mapping as `lib/eggs.ts`.

  Wasmegg-Carpet is released under the MIT licence; the original licence text is
  in [`LICENSE-wasmegg`](LICENSE-wasmegg).

Not affiliated with Auxbrain. Egg, Inc. is a trademark of Auxbrain Inc.
