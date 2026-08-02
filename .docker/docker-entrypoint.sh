#!/bin/sh
# All VITE_* configuration is baked into the bundle at build time, so there is
# no runtime substitution to do — just hand off to nginx (the CMD).
set -e
exec "$@"
