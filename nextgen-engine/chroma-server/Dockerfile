FROM chromadb/chroma:1.5.9@sha256:abcce7c335e2dab9f11ef629296f7309b09cb19ae4b34da32ac7e34ff5773140

# Chroma 1.x persists under /data; reset stays disabled in production.
ENV CHROMA_PERSIST_PATH=/data \
    CHROMA_ALLOW_RESET=false \
    CHROMA_SERVER_AUTHN_PROVIDER=chromadb.auth.token_authn.TokenAuthenticationServerProvider
