#!/bin/sh
set -e
./node_modules/.bin/payload migrate
exec ./node_modules/.bin/next start -p 3000 -H 0.0.0.0
