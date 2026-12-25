FROM node:24-trixie-slim
RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates curl unzip python3 python3-shapely tippecanoe \
  && rm -rf /var/lib/apt/lists/* \
  && npm install -g mapshaper@0.7.71 \
  && curl -sSL https://github.com/protomaps/go-pmtiles/releases/download/v1.31.2/go-pmtiles_1.31.2_Linux_x86_64.tar.gz | tar xz -C /usr/local/bin pmtiles
WORKDIR /arbeit
