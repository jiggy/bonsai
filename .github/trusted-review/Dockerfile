# Build from a reviewed Bonsai checkout, with a pinned Linux x64 base that
# provides Bun at /usr/local/bin/bun, Git, /bin/sh, env, and coreutils.
ARG BASE_IMAGE
FROM ${BASE_IMAGE}
WORKDIR /opt/bonsai
COPY package.json bun.lock ./
RUN /usr/local/bin/bun install --production --frozen-lockfile --ignore-scripts
COPY src ./src
COPY LICENSE.md LICENSES.md LICENSE-ACTION PRICING.md ./
