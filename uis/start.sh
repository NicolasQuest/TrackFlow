#!/bin/sh

cd /uis/website && npx next dev -p 3000 -H 0.0.0.0 &
cd /uis/backoffice && npx next dev -p 3001 -H 0.0.0.0 &

wait