# ghcr.io/trybun/postgres: PostgreSQL with pgvector and the Polish full-text dictionary (§14.4).
# Base image pinned to a digest in the `FROM` lines, where Dependabot updates it (§2.10).
FROM pgvector/pgvector:0.8.7-pg18-trixie@sha256:ab49524d18df7200b74ac9a475e1db6297fc1eb57da4c214c63d10ecc4b754fa AS dictionary
# Hunspell dictionary of sjp.pl, used under its Apache-2.0 licence option. sjp.pl keeps only the
# latest archive online, so the archive is kept in the repository; it is updated by replacing the
# file and its checksum with the archive of https://sjp.pl/sl/en/.
ARG DICTIONARY=sjp-hunspell-pl-20260901
ARG DICTIONARY_SHA256=47a5ab02cf3def374994b1b03efd9fed2de868349b8ddcebac281b484353d157
COPY ${DICTIONARY}.zip /tmp/
RUN apt-get update \
  && apt-get install -y --no-install-recommends unzip \
  && echo "${DICTIONARY_SHA256}  /tmp/${DICTIONARY}.zip" | sha256sum -c - \
  && mkdir /dictionary && cd /dictionary \
  && unzip -q /tmp/${DICTIONARY}.zip pl_PL.zip && unzip -q pl_PL.zip \
  # PostgreSQL reads dictionary files in UTF-8.
  && iconv -f ISO-8859-2 -t UTF-8 pl_PL.aff | sed 's/^SET ISO8859-2/SET UTF-8/' > polish.affix \
  && iconv -f ISO-8859-2 -t UTF-8 pl_PL.dic > polish.dict

FROM pgvector/pgvector:0.8.7-pg18-trixie@sha256:ab49524d18df7200b74ac9a475e1db6297fc1eb57da4c214c63d10ecc4b754fa
COPY --from=dictionary /dictionary/polish.affix /dictionary/polish.dict /dictionary/README_pl_PL.txt /usr/share/postgresql/18/tsearch_data/
# Run once, when the data volume is initialized.
COPY initdb/ /docker-entrypoint-initdb.d/
# The entry point of the base image changes to the user `postgres` with gosu only when it starts as
# root; started as `postgres` it never calls gosu, so the binary is removed (scanners report the
# Go standard library compiled into it, #481, #643) and the database does not start as root. A
# data volume that an earlier image initialized as root starts unchanged: its data directory
# already belongs to `postgres`.
RUN rm /usr/local/bin/gosu
USER postgres
