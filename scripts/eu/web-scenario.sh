#!/usr/bin/env bash
# Scenario: start the web profile, load the UI and its API root over loopback, then stop. Run under the egress trap.
export PATH=$HOME/.nvm/versions/node/v24.22.3/bin:$PATH
cd ~/dsh-eu
export DSH_HOME=$(mktemp -d)
node apps/cli/lib/bin.js --profile web --no-open --host 127.0.0.1 --port 47999 > "$DSH_HOME/web.out" 2>&1 &
pid=$!
for i in $(seq 1 60); do curl -s -o /dev/null http://127.0.0.1:47999/ && break; sleep 1; done
curl -s -o /dev/null -w "index %{http_code}\n" http://127.0.0.1:47999/ >> "$DSH_HOME/web.out"; cp "$DSH_HOME/web.out" ${EGRESS_SCENARIO_OUT:-/dev/null}
sleep 20
kill -INT $pid; wait $pid
grep -c . "$DSH_HOME/web.out" >/dev/null
