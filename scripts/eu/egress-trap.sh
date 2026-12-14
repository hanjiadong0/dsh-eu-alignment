#!/usr/bin/env bash
# EU alignment egress trap (Linux). Runs one command under strace, records every connect() and sendto() of the
# whole process tree, and fails when any of them targets an address that is not loopback (127.0.0.0/8, ::1) or a
# local socket. DNS lookups count: a resolver query is an outbound packet too.
#
# Usage: scripts/eu/egress-trap.sh <seconds> <command> [args...]
#   The command runs at most <seconds>; a command that is still running then is stopped (servers are expected to).
# Exit: 0 = no outbound attempt, 1 = outbound attempt (listed), 2 = usage or tool error.
set -u
[ $# -ge 2 ] || { echo "usage: $0 <seconds> <command> [args...]" >&2; exit 2; }
command -v strace >/dev/null || { echo "egress-trap: strace is required" >&2; exit 2; }
seconds=$1; shift
log=$(mktemp)
trap "rm -f $log" EXIT
timeout --preserve-status -s INT "$seconds" strace -f -qq -e trace=connect,sendto,sendmsg -e signal=none -o "$log" "$@" >"${EGRESS_TRAP_OUT:-/dev/null}" 2>&1
status=$?
# Keep only calls with an inet address; drop loopback, unspecified and local sockets.
hits=$(grep -E "sa_family=AF_INET6?" "$log" \
  | grep -vE "inet_addr\(\"127\.|inet_pton\(AF_INET6, \"::1\"|inet_pton\(AF_INET6, \"::ffff:127\.|inet_addr\(\"0\.0\.0\.0\"\)" \
  | grep -oE "(inet_addr\(\"[^\"]+\"\)|inet_pton\(AF_INET6, \"[^\"]+\"\)|sin6?_port=htons\([0-9]+\))" | paste -sd" " - | tr -s " ")
calls=$(grep -cE "connect\(|sendto\(|sendmsg\(" "$log")
if [ -n "$hits" ]; then
  echo "egress-trap: OUTBOUND attempt(s) from: $*"
  grep -E "sa_family=AF_INET6?" "$log" | grep -vE "inet_addr\(\"127\.|\"::1\"|::ffff:127\." | head -20
  exit 1
fi
echo "egress-trap: no outbound attempt ($calls socket calls traced, command status $status): $*"
exit 0
