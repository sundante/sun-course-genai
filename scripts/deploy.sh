#!/usr/bin/env bash
# Deploys a static build to Hostinger over SSH. Used by GitHub Actions and by hand. See DEPLOY.md.
#   SSH_TARGET=user@host scripts/deploy.sh [--dry-run --itemize-changes]
set -euo pipefail

SOURCE=out
TARGET=domains/sunmintz.com/public_html/learngenai
: "${SSH_TARGET:?set SSH_TARGET=user@host}"

# Never mirror an empty or half-built folder over the live site
[ -f "$SOURCE/index.html" ] || { echo "No $SOURCE/index.html: run the build first" >&2; exit 1; }

# Old hashed chunks stay on the server, because already-open browsers still ask for them.
# CLEAN=1 removes them too, leaving the server an exact copy of the build.
keep='--filter=P /_next/static/**'
if [ -n "${CLEAN:-}" ]; then keep='--exclude=.DS_Store'; fi

rsync -rlz --checksum --delay-updates --delete-after --chmod=u=rwX,go=rX --stats \
  --exclude=.DS_Store \
  "$keep" \
  -e "ssh -p 65002 -i $HOME/.ssh/hostinger_deploy -o IdentitiesOnly=yes -o BatchMode=yes -o StrictHostKeyChecking=yes ${KNOWN_HOSTS:+-o UserKnownHostsFile=$KNOWN_HOSTS}" \
  "$@" "$SOURCE/" "$SSH_TARGET:$TARGET/"
