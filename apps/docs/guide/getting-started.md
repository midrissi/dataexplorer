---

## title: Getting started

# Getting started

Unzip Data Explorer into your database **WebFolder**, open `/dataexplorer/index.html` on the database web server, or [run the Docker image](#run-with-docker) against your 4D REST backend.

## Install Data Explorer (web)

1. Download **[DataExplorer.zip](https://github.com/midrissi/4d-dataexplorer/releases/latest/download/DataExplorer.zip)** from the [latest GitHub release](https://github.com/midrissi/4d-dataexplorer/releases/latest).
2. Extract the archive into the database **WebFolder** (the 4D HTML root, next to your project or as set in **Settings → Web**).
3. After extraction you must have **`WebFolder/dataexplorer/index.html`**.

## Run

Start the 4D web server, then open the full database URL plus `/dataexplorer/index.html` in a browser. For example:

- `http://127.0.0.1/dataexplorer/index.html`
- `http://localhost:8080/dataexplorer/index.html`

Use the host and port of your 4D web server.

The app loads the catalog and dataclass metadata, then opens the **Home** screen.

## Opening via URL (access key)

If the REST server requires authentication, Data Explorer shows an **access key** screen.

![Access key screen](/screenshots/01-access-key.png)

1. Enter your REST **access key**.
2. Click **Validate** to connect.

This path is for development or when bookmarking the app.

## Run with Docker

Serve the Data Explorer static build in a lightweight nginx container and proxy REST calls to your 4D backend.

### Pull the image

Images are published to [GitHub Container Registry](https://github.com/midrissi/4d-dataexplorer/pkgs/container/4d-dataexplorer) for `linux/amd64` and `linux/arm64`:

```bash
docker pull ghcr.io/midrissi/4d-dataexplorer:latest
```

### Run the container

Point `BACKEND_URL` at your 4D REST host (no trailing slash). The default is the Docker host on port `7080`.

```bash
docker run --rm -p 8080:80 \
  -e BACKEND_URL=http://host.docker.internal:7080 \
  -e PUBLISHED_PORT=8080 \
  --add-host=host.docker.internal:host-gateway \
  ghcr.io/midrissi/4d-dataexplorer:latest
```

The terminal shows a welcome banner with the URL to open. Then open `http://localhost:8080/dataexplorer/`.

| Flag                                           | Purpose                                                             |
| ---------------------------------------------- | ------------------------------------------------------------------- |
| `-p 8080:80`                                   | Map container port 80 to a free host port (change `8080` if needed) |
| `-e BACKEND_URL=…`                             | 4D server that should receive `/rest`, `/api`, and related paths    |
| `-e PUBLISHED_PORT=…`                          | Host port shown in the welcome banner (keep in sync with `-p`)      |
| `--add-host=host.docker.internal:host-gateway` | Required on Linux so the container can reach the Docker host        |

On Docker Desktop (macOS / Windows), `host.docker.internal` is already available; the `--add-host` flag is still safe to keep.

If the REST server requires authentication, Data Explorer shows its **access key** screen (same as [Opening via URL](#opening-via-url-access-key)).

### Build locally

Build a Docker image from the published **[DataExplorer.zip](https://github.com/midrissi/4d-dataexplorer/releases/latest/download/DataExplorer.zip)**.

1. Create a folder (for example `dataexplorer-docker`) and add these files:

::: code-group

```dockerfile [Dockerfile]
# syntax=docker/dockerfile:1
FROM nginx:1.27-alpine

ARG DATAEXPLORER_ZIP_URL=https://github.com/midrissi/4d-dataexplorer/releases/latest/download/DataExplorer.zip

RUN apk add --no-cache curl unzip \
  && curl -fsSL -o /tmp/DataExplorer.zip "${DATAEXPLORER_ZIP_URL}" \
  && unzip -q /tmp/DataExplorer.zip -d /usr/share/nginx/html \
  && rm /tmp/DataExplorer.zip \
  && apk del curl unzip

ENV BACKEND_URL=http://host.docker.internal:7080
ENV PUBLISHED_PORT=8080

COPY nginx.conf.template /etc/nginx/templates/default.conf.template
COPY docker-entrypoint.sh /docker-welcome-entrypoint.sh
RUN chmod +x /docker-welcome-entrypoint.sh

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1/health || exit 1

ENTRYPOINT ["/docker-welcome-entrypoint.sh"]
```

```nginx [nginx.conf.template]
server {
    listen 80;
    server_name _;

    access_log /var/log/nginx/access.log;
    error_log /var/log/nginx/error.log warn;

    # DataExplorer static build (Vite base: /dataexplorer/)
    location /dataexplorer/ {
        root /usr/share/nginx/html;
        try_files $uri $uri/ /dataexplorer/index.html;
    }

    location = /dataexplorer {
        return 301 /dataexplorer/;
    }

    # Proxy REST / auth / static assets to the 4D backend
    location /rest {
        proxy_pass ${BACKEND_URL};
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_ssl_verify off;
    }

    location /api {
        proxy_pass ${BACKEND_URL};
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_ssl_verify off;
    }

    location /login.html {
        proxy_pass ${BACKEND_URL};
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_ssl_verify off;
    }

    location /js {
        proxy_pass ${BACKEND_URL};
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_ssl_verify off;
    }

    location /css {
        proxy_pass ${BACKEND_URL};
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_ssl_verify off;
    }

    location /img {
        proxy_pass ${BACKEND_URL};
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_ssl_verify off;
    }

    location = /health {
        access_log off;
        default_type text/plain;
        return 200 'ok';
    }

    location = / {
        return 302 /dataexplorer/;
    }
}
```

```sh [docker-entrypoint.sh]
#!/bin/sh
set -eu

PUBLISHED_PORT="${PUBLISHED_PORT:-8080}"
BACKEND_URL="${BACKEND_URL:-http://host.docker.internal:7080}"

# Keep the official nginx entrypoint quiet (no envsubst chatter).
export NGINX_ENTRYPOINT_QUIET_LOGS=1

BOLD="$(printf '\033[1m')"
DIM="$(printf '\033[2m')"
CYAN="$(printf '\033[36m')"
ORANGE="$(printf '\033[38;5;208m')"
GREEN="$(printf '\033[32m')"
RESET="$(printf '\033[0m')"

# Clear the terminal when attached interactively (ignore failures in CI/non-TTY).
printf '\033c' 2>/dev/null || true

cat <<EOF

  ${ORANGE}${BOLD}
       🐳  4D Data Explorer
  ${RESET}${DIM}       nginx · REST proxy · ready to browse${RESET}

  ${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${RESET}

  ${BOLD}🌐  Open${RESET}
      ${GREEN}→${RESET}  http://localhost:${PUBLISHED_PORT}/dataexplorer/

  ${BOLD}🔌  Backend${RESET}
      ${GREEN}→${RESET}  ${BACKEND_URL}

  ${BOLD}💚  Health${RESET}
      ${GREEN}→${RESET}  http://localhost:${PUBLISHED_PORT}/health

  ${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${RESET}

  ${BOLD}💡  Tip${RESET}
      Match ${ORANGE}PUBLISHED_PORT${RESET} to your ${ORANGE}-p${RESET} host port:
      ${DIM}docker run -p 3015:80 -e PUBLISHED_PORT=3015 …${RESET}

  ${DIM}⌨️   Press Ctrl+C to stop${RESET}


EOF

# Validate config first so failures are visible in the terminal.
if ! /docker-entrypoint.sh nginx -t >/tmp/nginx-test.log 2>&1; then
  printf '%s\n' "${ORANGE}${BOLD}⚠️  nginx configuration failed:${RESET}"
  cat /tmp/nginx-test.log
  exit 1
fi

# Foreground nginx; send boot chatter to a log file so the welcome banner
# stays the main terminal output. Real runtime errors land in error.log.
exec /docker-entrypoint.sh nginx -g "daemon off; error_log /var/log/nginx/error.log warn;" 2>/var/log/nginx/boot.log
```

:::

The zip contains a top-level `dataexplorer/` folder, so it lands at `/usr/share/nginx/html/dataexplorer/`.

Pin a specific release:

```bash
docker build \
  --build-arg DATAEXPLORER_ZIP_URL=https://github.com/midrissi/4d-dataexplorer/releases/download/v1.4.0/DataExplorer.zip \
  -t dataexplorer .
```

2. Build and run (from your build folder):

```bash
docker build -t dataexplorer .
docker run --rm -p 8080:80 \
  -e BACKEND_URL=http://host.docker.internal:7080 \
  -e PUBLISHED_PORT=8080 \
  --add-host=host.docker.internal:host-gateway \
  dataexplorer
```

To build from source instead, use the root `Dockerfile` in this repository.

---
