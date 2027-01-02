# Deploying

A push to `main` (a merged pull request, or a direct push) runs `.github/workflows/deploy.yml`:

1. **check**: install, type check, tests and build, on `main` as it now stands.
2. **deploy**: publishes the build from step 1 to Cloudflare. If anything in step 1 fails, this job is skipped and the live site stays as it was.

Pull requests never deploy; they run `ci.yml` only. Changes to `docs/` and Markdown files alone do not deploy. `npm run deploy` still works from a laptop, and skips the tests.

## One-time setup

Do this before the workflow reaches `main`. Without the two secrets the checks run, then the deploy job fails and nothing is published.

### 1. Create the Cloudflare token

In the Cloudflare dashboard, open **Manage account > Account API tokens > Create token > Start from scratch**, and add two permission policies and no others:

| Scope | Permission | Why |
| --- | --- | --- |
| Specified Workers: `visualtreeoflife` | Workers **Editor** | Publish new versions of this site. It cannot delete the Worker or touch the other ones. |
| Specified Domains: `visualtreeoflife.org` | **Workers Routes**, Edit | `wrangler.jsonc` names the custom domain, and Wrangler re-sends that setting on every deploy. |

Skip the ready-made "Edit Cloudflare Workers" template: it also covers every Worker in the account and its KV and R2 storage. Cloudflare shows the token once, so paste it straight into GitHub in step 2.

### 2. Add it to GitHub

In this repository, open **Settings > Environments > New environment** and name it `production`.

1. Under **Deployment branches**, choose selected branches and add a rule for the branch `main`.
2. Under **Environment secrets**, add `CLOUDFLARE_API_TOKEN` (the token) and `CLOUDFLARE_ACCOUNT_ID` (shown in the Cloudflare dashboard on the Workers & Pages page).

Only a job that names the `production` environment, running from `main`, can read them.

## When something goes wrong

- **The checks failed on `main`**: nothing was published. If it was a timeout, use **Re-run failed jobs** on the run; otherwise fix it and push.
- **A bad version went live**: revert the pull request and let it deploy, or go back to the previous version at once under the Worker's **Deployments** in the Cloudflare dashboard.
- **Turn it off**: **Actions > Deploy > Disable workflow**.
- **Replace the token**: roll it in Cloudflare and update the secret. Nothing in the repository changes.

The Wrangler version is pinned in the workflow; raise it there.
