FROM node:24.22.3-bookworm-slim

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    STATIQ_KNOWLEDGE_BASE_DIR=/data/knowledge \
    ONNXRUNTIME_NODE_INSTALL_CUDA=skip

RUN apt-get update \
    && apt-get install --no-install-recommends -y python3 python3-venv \
    && rm -rf /var/lib/apt/lists/* \
    && groupadd --gid 10001 statiq \
    && useradd --uid 10001 --gid statiq --no-create-home --shell /usr/sbin/nologin statiq

WORKDIR /app/nextgen-engine/rag
COPY nextgen-engine/rag/package.json nextgen-engine/rag/package-lock.json ./
RUN npm ci --omit=dev \
    && npm audit --omit=dev --audit-level=high \
    && npm cache clean --force

COPY nextgen-engine/requirements-ingest.txt /app/nextgen-engine/requirements-ingest.txt
RUN python3 -m venv /opt/statiq-venv \
    && /opt/statiq-venv/bin/pip install --no-cache-dir -r /app/nextgen-engine/requirements-ingest.txt

COPY src/lib/ai/embedding-config.json /app/src/lib/ai/embedding-config.json
COPY nextgen-engine/rag/ingest_mospi.py ./ingest_mospi.py
COPY nextgen-engine/rag/chroma_upsert.mjs ./chroma_upsert.mjs
RUN mkdir -p /data/knowledge/raw && chown -R 10001:10001 /app /data

USER 10001:10001
CMD ["/opt/statiq-venv/bin/python", "ingest_mospi.py"]
