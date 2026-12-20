#!/bin/sh
# Apply database migrations, seed an empty database, then start the server.
set -e
node scripts/migrate.js
node scripts/seed.js
exec node server.js
