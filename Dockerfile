# syntax=docker/dockerfile:1

# ---- Web stage: build the React + Vite + TypeScript SPA -------------------
FROM node:22-alpine AS web

WORKDIR /web

COPY web/package.json web/package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY web/ ./
# Map tiles are deploy configuration, not app code: the SPA has no public tile
# fallback, so the container build supplies OpenStreetMap's tiles explicitly.
ARG VITE_MAP_TILE_URL=https://tile.openstreetmap.org/{z}/{x}/{y}.png
ARG VITE_MAP_ATTRIBUTION="© OpenStreetMap contributors"
ENV VITE_MAP_TILE_URL=$VITE_MAP_TILE_URL
ENV VITE_MAP_ATTRIBUTION=$VITE_MAP_ATTRIBUTION
RUN npm run build

# ---- Go build stage ------------------------------------------------------
FROM golang:1.24-alpine AS build

RUN apk add --no-cache git ca-certificates

WORKDIR /src

COPY go.mod go.sum ./
RUN --mount=type=cache,target=/go/pkg/mod \
    go mod download

COPY . .
RUN --mount=type=cache,target=/go/pkg/mod \
    --mount=type=cache,target=/root/.cache/go-build \
    CGO_ENABLED=0 GOOS=linux GOFLAGS=-trimpath \
    go build -ldflags="-s -w" -o /out/server ./cmd/server

# ---- Runtime stage -------------------------------------------------------
# distroless/static: ~2 MB, non-root, CA certs + tzdata. No shell.
FROM gcr.io/distroless/static:nonroot

WORKDIR /app

COPY --from=build /out/server /server
COPY --from=web /web/dist /app/web/dist

# Render sets PORT at runtime; the app reads it.
ENV PORT=8104
ENV WEB_DIST=/app/web/dist

EXPOSE 8104

USER nonroot:nonroot
ENTRYPOINT ["/server"]
