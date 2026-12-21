# ghcr.io/trybun/backup: the backup service (§15.10) – restic, rclone and the PostgreSQL client
# of the major version of ghcr.io/trybun/postgres. Images pinned to a digest in the `FROM` lines,
# where Dependabot updates them (§2.10).
FROM restic/restic:0.20.0@sha256:93999df80d4ac6cb148e82d2ef1fe6a81996f17ff535e772723538211b31555a AS restic
FROM rclone/rclone:1.76.1@sha256:62dae32d3bf7a5d665b6bdb184ae8a154f94a4ef3481de0172d9f25768166134 AS rclone

FROM postgres:18.6-alpine3.24@sha256:9ba53c7d41ea093baf5c1ba635ba5434c4f979880527d49bb7d9237d3193085b
# Only the client tools are used; gosu of the server's entry point is not (and had a critical
# vulnerability of its Go standard library, 2026-10).
RUN rm /usr/local/bin/gosu
# brotli-libs 1.2.0-r1 of the base image has the critical CVE-2026-111497, fixed in 1.2.1-r0 of
# Alpine 3.24; remove once a rebuilt base image ships the fix (Dependabot updates the digest).
RUN apk upgrade --no-cache brotli-libs
COPY --from=restic /usr/bin/restic /usr/local/bin/restic
COPY --from=rclone /usr/local/bin/rclone /usr/local/bin/rclone
COPY --chmod=755 backup.sh /usr/local/bin/trybun-backup
# The rclone remote `objects` comes from environment variables only (compose.yaml).
ENV RCLONE_CONFIG=/dev/null
# Runs as root: it reads `.env`, which only its owner on the host may read.
ENTRYPOINT ["trybun-backup"]
CMD ["schedule"]
