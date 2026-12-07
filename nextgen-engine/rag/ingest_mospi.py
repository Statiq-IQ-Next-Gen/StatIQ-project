"""Incremental, provenance-gated ingestion into the StatIQ Chroma collection.

Every source needs an adjacent ``<filename>.metadata.json`` sidecar with
``approved: true`` and verifiable provenance. Nothing is moved or deleted by
this script; a failed upsert is safe to retry because chunk IDs are stable.
"""

from __future__ import annotations

import csv
import hashlib
import ipaddress
import json
import os
import re
import subprocess
from datetime import datetime, timezone
from pathlib import Path
from typing import Any
from urllib.parse import urlsplit

KNOWLEDGE_BASE_DIR = Path(os.environ.get("STATIQ_KNOWLEDGE_BASE_DIR", Path(__file__).resolve().parents[1] / "knowledge" / "mospi"))
RAW_DIR = KNOWLEDGE_BASE_DIR / "raw"
MANIFEST_FILE = KNOWLEDGE_BASE_DIR / "manifest.json"
COLLECTION_NAME = os.environ.get("CHROMA_COLLECTION", "StatlQAi123")
REPO_ROOT = Path(__file__).resolve().parents[2]
EMBEDDING_CONFIG = json.loads((REPO_ROOT / "src" / "lib" / "ai" / "embedding-config.json").read_text(encoding="utf-8"))
EMBEDDING_MODEL = EMBEDDING_CONFIG["modelName"]
EMBEDDING_DIMENSION = EMBEDDING_CONFIG["dimension"]
MAX_DOCUMENT_BYTES = 25 * 1024 * 1024
CHUNK_CHARS = 1000
CHUNK_OVERLAP = 200
SUPPORTED_SUFFIXES = {".pdf", ".txt", ".md", ".csv"}
REQUIRED_METADATA = {"title", "publisher", "source_url", "document_id", "version", "source_classification", "access_scope"}
SOURCE_CLASSIFICATIONS = {"official_publication", "official_methodology", "public_documentation", "project_owned_training", "test_fixture"}
ACCESS_SCOPES = {"public", "authenticated_statiq"}


def sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def split_text(text: str, chunk_size: int = CHUNK_CHARS, overlap: int = CHUNK_OVERLAP) -> list[str]:
    """Split on paragraphs/sentences where possible, retaining exact text."""
    if chunk_size <= 0 or overlap < 0 or overlap >= chunk_size:
        raise ValueError("chunk_size must be positive and overlap smaller than chunk_size")
    normalized = text.replace("\r\n", "\n").replace("\r", "\n").strip()
    if not normalized:
        return []

    chunks: list[str] = []
    start = 0
    while start < len(normalized):
        end = min(start + chunk_size, len(normalized))
        if end < len(normalized):
            # Prefer semantic boundaries without dropping any source characters.
            boundary = max(normalized.rfind("\n\n", start, end), normalized.rfind("\n", start, end))
            if boundary < start + chunk_size // 2:
                boundary = max(normalized.rfind(". ", start, end), normalized.rfind("; ", start, end))
            if boundary >= start + chunk_size // 2:
                end = boundary + (2 if normalized[boundary:boundary + 2] in {"\n\n", ". ", "; "} else 1)
        piece = normalized[start:end].strip()
        if piece:
            chunks.append(piece)
        if end >= len(normalized):
            break
        start = max(start + 1, end - overlap)
    return chunks


def load_source_metadata(path: Path) -> dict[str, Any]:
    metadata_path = path.with_name(path.name + ".metadata.json")
    if not metadata_path.is_file() or metadata_path.is_symlink():
        raise ValueError("missing trusted metadata sidecar")
    if metadata_path.stat().st_size > 16 * 1024:
        raise ValueError("metadata sidecar exceeds the 16 KiB limit")
    raw = json.loads(metadata_path.read_text(encoding="utf-8"))
    if not isinstance(raw, dict) or raw.get("approved") is not True:
        raise ValueError("source is not explicitly approved for ingestion")
    missing = sorted(key for key in REQUIRED_METADATA if not isinstance(raw.get(key), str) or not raw[key].strip())
    if missing:
        raise ValueError("metadata fields missing: " + ", ".join(missing))
    source_url = str(raw["source_url"]).strip()
    parsed_url = urlsplit(source_url)
    if parsed_url.scheme != "https" or not parsed_url.hostname or parsed_url.username or parsed_url.password:
        raise ValueError("source_url must be a credential-free HTTPS URL")
    hostname = parsed_url.hostname.lower()
    if hostname in {"localhost", "localhost.localdomain"} or hostname.endswith((".local", ".internal")):
        raise ValueError("source_url must use a public host")
    try:
        parsed_ip = ipaddress.ip_address(hostname)
    except ValueError:
        parsed_ip = None
    if parsed_ip is not None and not parsed_ip.is_global:
        raise ValueError("source_url must use a public host")
    if raw["source_classification"] not in SOURCE_CLASSIFICATIONS:
        raise ValueError("source_classification is not an approved category")
    if raw["access_scope"] not in ACCESS_SCOPES:
        raise ValueError("access_scope must be public or authenticated_statiq")
    is_production = (
        os.environ.get("RAILWAY_ENVIRONMENT", "").lower() == "production"
        or os.environ.get("NODE_ENV", "").lower() == "production"
    )
    if raw["source_classification"] == "test_fixture" and is_production:
        raise ValueError("test_fixture sources are prohibited in production ingestion")
    if not re.fullmatch(r"[A-Za-z0-9._:-]{1,160}", str(raw["document_id"])):
        raise ValueError("document_id contains unsupported characters")
    return raw


def extract_pages(path: Path) -> list[tuple[int, str]]:
    suffix = path.suffix.lower()
    if suffix == ".pdf":
        from pypdf import PdfReader

        reader = PdfReader(str(path), strict=True)
        if len(reader.pages) > 500:
            raise ValueError("PDF exceeds the 500-page safety limit")
        return [(index + 1, page.extract_text() or "") for index, page in enumerate(reader.pages)]
    if suffix == ".csv":
        with path.open("r", encoding="utf-8-sig", newline="") as handle:
            rows = list(csv.reader(handle))
        # Preserve row/column labels and values as text; do not reinterpret statistics.
        return [(1, "\n".join(" | ".join(cell for cell in row) for row in rows))]
    return [(1, path.read_text(encoding="utf-8-sig"))]


def prepare_document(path: Path, metadata: dict[str, Any] | None = None) -> dict[str, Any]:
    if path.is_symlink() or not path.is_file():
        raise ValueError("source must be a regular, non-symlink file")
    if path.suffix.lower() not in SUPPORTED_SUFFIXES:
        raise ValueError("unsupported source type")
    size = path.stat().st_size
    if size <= 0 or size > MAX_DOCUMENT_BYTES:
        raise ValueError("source must be between 1 byte and 25 MiB")
    metadata = metadata or load_source_metadata(path)
    content_checksum = sha256(path.read_bytes())
    ingested_at = datetime.now(timezone.utc).isoformat()
    chunks: list[dict[str, Any]] = []
    pages = extract_pages(path)
    for page_number, text in pages:
        for chunk_number, content in enumerate(split_text(text)):
            chunk_hash = sha256(content.encode("utf-8"))
            stable_id = sha256(
                f"{metadata['document_id']}\0{metadata['version']}\0{content_checksum}\0{page_number}\0{chunk_number}\0{chunk_hash}".encode()
            )
            item = {
                "id": stable_id,
                "document": content,
                "metadata": {
                    "approved": True,
                    "access_scope": str(metadata["access_scope"]),
                    "title": str(metadata["title"]).strip()[:300],
                    "publisher": str(metadata["publisher"]).strip()[:200],
                    "source_url": str(metadata["source_url"]).strip()[:2048],
                    "publication_date": str(metadata.get("publication_date", ""))[:40],
                    "document_id": str(metadata["document_id"]),
                    "content_checksum": content_checksum,
                    "chunk_checksum": chunk_hash,
                    "ingested_at": ingested_at,
                    "document_version": str(metadata["version"])[:100],
                    "source_classification": str(metadata["source_classification"])[:80],
                    "publisher_license": str(metadata.get("license", ""))[:300],
                    "page": page_number,
                    "chunk": chunk_number,
                    "embedding_model": EMBEDDING_MODEL,
                    "embedding_dimension": EMBEDDING_DIMENSION,
                },
            }
            chunks.append(item)
    if not chunks:
        raise ValueError("source contains no extractable text")
    return {
        "document_id": str(metadata["document_id"]),
        "title": str(metadata["title"]),
        "source_url": str(metadata["source_url"]),
        "content_checksum": content_checksum,
        "version": str(metadata["version"]),
        "pages": len(pages),
        "chunks": chunks,
        "ingested_at": ingested_at,
    }


class NodeChromaWriter:
    """Use the same pinned JavaScript embedding package as production retrieval."""

    def __init__(self) -> None:
        host = os.environ.get("CHROMA_HOST", "").strip()
        port = os.environ.get("CHROMA_PORT", "8000")
        if not host:
            raise RuntimeError("CHROMA_HOST must name the private Chroma service; no localhost fallback is used")
        if host.lower() in {"localhost", "127.0.0.1", "::1"} and os.environ.get("ALLOW_LOCAL_CHROMA") != "1":
            raise RuntimeError("Local Chroma requires explicit ALLOW_LOCAL_CHROMA=1")
        if not port.isdecimal() or not 1 <= int(port) <= 65535:
            raise RuntimeError("CHROMA_PORT must be between 1 and 65535")
        token = os.environ.get("CHROMA_AUTH_TOKEN", "").strip()
        if os.environ.get("RAILWAY_ENVIRONMENT") == "production" and not token:
            raise RuntimeError("Production CHROMA_AUTH_TOKEN is required")
        environment = os.environ.copy()
        environment["CHROMA_HOST"] = host
        environment["CHROMA_PORT"] = port
        if token:
            environment["CHROMA_AUTH_TOKEN"] = token
        self.process = subprocess.Popen(
            ["node", str(Path(__file__).with_name("chroma_upsert.mjs"))],
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=subprocess.DEVNULL,
            text=True,
            encoding="utf-8",
            env=environment,
        )

    def upsert(self, ids: list[str], documents: list[str], metadatas: list[dict[str, Any]]) -> None:
        if self.process.poll() is not None or not self.process.stdin or not self.process.stdout:
            raise RuntimeError("Chroma writer process is unavailable")
        payload = {"ids": ids, "documents": documents, "metadatas": metadatas}
        self.process.stdin.write(json.dumps(payload, ensure_ascii=False) + "\n")
        self.process.stdin.flush()
        try:
            result = json.loads(self.process.stdout.readline())
        except json.JSONDecodeError as error:
            raise RuntimeError("Chroma writer returned an invalid response") from error
        if not isinstance(result, dict) or result.get("ok") is not True:
            raise RuntimeError("Chroma writer failed: " + str(result.get("error_type", "unknown")))

    def close(self) -> None:
        if self.process.stdin and not self.process.stdin.closed:
            self.process.stdin.close()
        try:
            self.process.wait(timeout=30)
        except subprocess.TimeoutExpired as error:
            self.process.kill()
            self.process.wait(timeout=5)
            raise RuntimeError("Chroma writer did not shut down cleanly") from error
        if self.process.returncode:
            raise RuntimeError("Chroma writer exited unsuccessfully")


def write_manifest(documents: list[dict[str, Any]]) -> None:
    current: dict[str, Any] = {"schema_version": 1, "embedding_model": EMBEDDING_MODEL, "embedding_dimension": EMBEDDING_DIMENSION, "documents": []}
    if MANIFEST_FILE.exists():
        try:
            loaded = json.loads(MANIFEST_FILE.read_text(encoding="utf-8"))
            if isinstance(loaded, dict) and isinstance(loaded.get("documents"), list):
                current = loaded
        except (OSError, json.JSONDecodeError):
            raise RuntimeError("Existing ingestion manifest is unreadable; refusing to overwrite it")
    by_key = {(d.get("document_id"), d.get("version"), d.get("content_checksum")): d for d in current["documents"]}
    for document in documents:
        summary = {key: document[key] for key in ("document_id", "title", "source_url", "content_checksum", "version", "pages", "ingested_at")}
        summary["chunk_count"] = len(document["chunks"])
        by_key[(summary["document_id"], summary["version"], summary["content_checksum"])] = summary
    current.update({"schema_version": 1, "embedding_model": EMBEDDING_MODEL, "embedding_dimension": EMBEDDING_DIMENSION, "documents": list(by_key.values())})
    MANIFEST_FILE.parent.mkdir(parents=True, exist_ok=True)
    temporary = MANIFEST_FILE.with_suffix(".json.tmp")
    temporary.write_text(json.dumps(current, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    temporary.replace(MANIFEST_FILE)


def ingest_files(paths: list[Path], collection: Any) -> dict[str, Any]:
    summary: dict[str, Any] = {"ingested_documents": 0, "upserted_chunks": 0, "skipped": [], "failed": []}
    manifests: list[dict[str, Any]] = []
    for path in sorted(paths):
        if path.suffix.lower() not in SUPPORTED_SUFFIXES:
            continue
        try:
            document = prepare_document(path)
            chunks = document["chunks"]
            collection.upsert(
                ids=[item["id"] for item in chunks],
                documents=[item["document"] for item in chunks],
                metadatas=[item["metadata"] for item in chunks],
            )
            summary["ingested_documents"] += 1
            summary["upserted_chunks"] += len(chunks)
            manifests.append(document)
        except ValueError as error:
            summary["skipped"].append({"file": path.name, "reason": str(error)})
        except Exception as error:  # Keep sanitized error type only; no source content or credentials.
            summary["failed"].append({"file": path.name, "error_type": type(error).__name__})
    if summary["failed"]:
        # Upserts already completed are idempotent; do not publish a misleading all-success manifest.
        raise RuntimeError(json.dumps(summary, ensure_ascii=False))
    if manifests:
        write_manifest(manifests)
    return summary


def main() -> int:
    writer: NodeChromaWriter | None = None
    try:
        writer = NodeChromaWriter()
        files = [path for path in RAW_DIR.iterdir() if path.is_file() and path.suffix.lower() in SUPPORTED_SUFFIXES] if RAW_DIR.exists() else []
        summary = ingest_files(files, writer)
        writer.close()
        writer = None
    except Exception as error:
        if writer is not None:
            try:
                writer.close()
            except Exception:
                pass
        print(json.dumps({"status": "failed", "error_type": type(error).__name__}))
        return 1
    print(json.dumps({"status": "complete", **summary}, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
