#!/bin/sh
# tools/worktree.sh cabin-cobalt [from]: a folder and a branch for one piece of work, with the shared node_modules and data-cache.
# Prints the folder. When the work is merged: git worktree remove .claude/worktrees/cabin-cobalt
main=$(dirname "$(git rev-parse --path-format=absolute --git-common-dir)")
tree="$main/.claude/worktrees/$1"
[ -n "$1" ] || { echo "tools/worktree.sh <имя> [от какой ветки]"; exit 2; }
git -C "$main" worktree add -q "$tree" -b "agent/$1" "${2:-main}" || exit 1
for shared in node_modules tools/data-cache; do [ -e "$main/$shared" ] && ln -s "$main/$shared" "$tree/$shared"; done
echo "$tree"
