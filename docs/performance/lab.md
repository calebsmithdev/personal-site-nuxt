# Weekly Lighthouse lab

Use Node 26 on Linux with `flock` and GNU `timeout`. Install Lighthouse 13.5.0
and Chrome for Testing 156.0.8078.4 outside the checkout. The Chrome path below
is for Linux x64.

```bash
lab_tools=$(mktemp -d)
npm install --prefix "$lab_tools" --save-exact lighthouse@13.5.0
curl -fsSL https://storage.googleapis.com/chrome-for-testing-public/156.0.8078.4/linux64/chrome-linux64.zip \
  -o "$lab_tools/chrome-linux64.zip"
unzip -q "$lab_tools/chrome-linux64.zip" -d "$lab_tools"
export LIGHTHOUSE_CLI="$lab_tools/node_modules/lighthouse/cli/index.js"
export CHROME_PATH="$lab_tools/chrome-linux64/chrome"
```

Keep the tools directory for future runs. Generate the site from the revision
you want to measure, then run the lab with an empty results directory:

```bash
flock --close -w 1800 /tmp/personal-site-nuxt-issue-validation.lock npm run generate
npm run perf:lab -- ../lighthouse-this-week
```

The lab serves `.output/public` over loopback with the article lab's baseline
Brotli server. It audits `/`, `/blog/`, and
`/blog/hiding-field-labels-with-advanced-custom-fields-acf/` with the default
mobile settings and the desktop preset. It runs all four categories three
times per route and preset, rotates the order each round, and starts fresh
Chrome for every audit. Both shared host locks are held during each audit.
Before the first audit, it requests every generated file once so the server's
Brotli cache is warm. Stopping the lab with Ctrl-C or `SIGTERM` also stops the
running audit and releases the locks.
Keep optional analytics configuration consistent between builds.

For a smoke run or route override:

```bash
npm run perf:lab -- ../lighthouse-smoke --runs 1 / /blog/
```

Keep `reports/`, `measurements.json`, and `medians.json` with each run.
`summary.md` is ready to paste into a PR. Scores are out of 100, timings are in
milliseconds, CLS is unitless, and transfer is Lighthouse's total byte weight.
The summary records the range of one-minute host load averages sampled before
and after every audit.

```bash
npm run perf:lab -- compare ../lighthouse-last-week ../lighthouse-this-week
```

Compare results only with the same Lighthouse and Chrome versions and the same
server. Use the same routes, presets, run count, and a similarly quiet host. Smoke
runs with fewer than three samples check the workflow and aren't comparable.
The locks cover cooperating work on the machine. Use the load range to spot
contention from other activity. Local timings describe the generated site
under Lighthouse's test conditions. Production hosting and real visitors
experience different conditions.
