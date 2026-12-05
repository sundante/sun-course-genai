# Deploying to Hostinger

Merging to `main` builds the site and copies it to Hostinger with `rsync` over SSH
(`.github/workflows/deploy.yml` runs `scripts/deploy.sh`). Only changed files are sent.

## One-time setup

1. `ssh-keygen -t ed25519 -f ~/.ssh/hostinger_deploy -N "" -C github-deploy`
2. Add `~/.ssh/hostinger_deploy.pub` in hPanel > SSH Access.
3. Add three repository secrets (GitHub > Settings > Secrets and variables > Actions):

| Secret | Value |
|---|---|
| `HOSTINGER_SSH_KEY` | contents of `~/.ssh/hostinger_deploy` (the private key) |
| `HOSTINGER_KNOWN_HOSTS` | output of `ssh-keyscan -p 65002 -t ed25519 <server IP>` |
| `HOSTINGER_SSH_TARGET` | `user@server-IP`, as shown in hPanel > SSH Access |

Check the scanned key's fingerprint (`ssh-keygen -lf <file>`) against the server's before trusting it.

## Deploy by hand

```bash
npm run build
SSH_TARGET=user@host scripts/deploy.sh --dry-run --itemize-changes   # preview
SSH_TARGET=user@host scripts/deploy.sh                               # deploy
CLEAN=1 SSH_TARGET=user@host scripts/deploy.sh                       # also remove old chunks
```

In GitHub, "Run workflow" with `dry_run` ticked previews without changing the server.

## Another subdomain

Each subdomain has its own repository and its own folder under
`domains/sunmintz.com/public_html/`. Copy `scripts/deploy.sh` and the SSH steps of the workflow,
then change `SOURCE` and `TARGET`. Do not point a deploy with `--delete-after` at `public_html/`
itself: the subdomain folders live inside it.
