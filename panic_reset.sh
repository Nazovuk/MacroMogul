#!/bin/sh
set -e

TAG="MM_CHECKPOINT_04"

echo "PANIC RESET → $TAG"

# hard reset tracked files
git reset --hard "$TAG"

# remove untracked files/dirs
git clean -fd

echo "Done. Current:"
git show -s --oneline --decorate
