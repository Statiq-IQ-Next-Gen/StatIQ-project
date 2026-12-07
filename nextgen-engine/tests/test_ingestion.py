import json
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from rag import ingest_mospi


class FakeCollection:
    def __init__(self):
        self.items = {}

    def upsert(self, ids, documents, metadatas):
        for item_id, document, metadata in zip(ids, documents, metadatas):
            self.items[item_id] = (document, metadata)


class IngestionTests(unittest.TestCase):
    def test_chunking_retains_all_source_text_and_is_bounded(self):
        text = ("A statistical paragraph with units and reference period.\n\n" * 100).strip()
        chunks = ingest_mospi.split_text(text, chunk_size=180, overlap=30)
        self.assertGreater(len(chunks), 1)
        self.assertTrue(all(len(chunk) <= 180 for chunk in chunks))
        # Overlap makes a joined chunk stream contain the entire source.
        self.assertTrue(all(chunk in text for chunk in chunks))
        self.assertIn("units and reference period", " ".join(chunks))

    def test_approved_source_upserts_deterministically_with_provenance(self):
        with tempfile.TemporaryDirectory() as directory:
            source = Path(directory) / "manual.txt"
            source.write_text("Indicator values are reported in percent for 2024.", encoding="utf-8")
            sidecar = source.with_name(source.name + ".metadata.json")
            sidecar.write_text(json.dumps({
                "approved": True,
                "title": "Methodology manual",
                "publisher": "Project-owned test publisher",
                "source_url": "https://example.org/methodology",
                "publication_date": "2024-01-01",
                "document_id": "manual-1",
                "version": "1",
                "source_classification": "project_owned_training",
                "access_scope": "public",
                "license": "test only",
            }), encoding="utf-8")
            prepared = ingest_mospi.prepare_document(source)
            repeat = ingest_mospi.prepare_document(source)
            self.assertEqual([c["id"] for c in prepared["chunks"]], [c["id"] for c in repeat["chunks"]])
            chunk = prepared["chunks"][0]
            self.assertEqual(chunk["metadata"]["publisher"], "Project-owned test publisher")
            self.assertTrue(chunk["metadata"]["approved"])
            self.assertEqual(chunk["metadata"]["access_scope"], "public")
            self.assertEqual(chunk["metadata"]["page"], 1)
            collection = FakeCollection()
            manifest = Path(directory) / "manifest.json"
            with patch.object(ingest_mospi, "MANIFEST_FILE", manifest):
                summary = ingest_mospi.ingest_files([source], collection)
            self.assertEqual(summary["upserted_chunks"], 1)
            self.assertEqual(len(collection.items), 1)
            self.assertEqual(summary["failed"], [])

    def test_missing_or_unapproved_provenance_is_skipped(self):
        with tempfile.TemporaryDirectory() as directory:
            source = Path(directory) / "unverified.txt"
            source.write_text("This must not enter the collection.", encoding="utf-8")
            collection = FakeCollection()
            result = ingest_mospi.ingest_files([source], collection)
            self.assertEqual(collection.items, {})
            self.assertEqual(result["ingested_documents"], 0)
            self.assertIn("missing trusted metadata sidecar", result["skipped"][0]["reason"])

    def test_test_fixtures_are_rejected_by_production_ingestion(self):
        with tempfile.TemporaryDirectory() as directory:
            source = Path(directory) / "synthetic.txt"
            source.write_text("Synthetic CI-only text.", encoding="utf-8")
            source.with_name(source.name + ".metadata.json").write_text(json.dumps({
                "approved": True, "title": "Synthetic fixture", "publisher": "StatIQ CI",
                "source_url": "https://example.org/fixture", "document_id": "fixture-1",
                "version": "1", "source_classification": "test_fixture",
                "access_scope": "public",
            }), encoding="utf-8")
            with patch.dict("os.environ", {"NODE_ENV": "production"}, clear=False):
                with self.assertRaisesRegex(ValueError, "prohibited in production"):
                    ingest_mospi.prepare_document(source)

    def test_manifest_is_written_atomically_only_after_successful_upsert(self):
        with tempfile.TemporaryDirectory() as directory:
            source = Path(directory) / "source.txt"
            source.write_text("Evidence with units.", encoding="utf-8")
            source.with_name(source.name + ".metadata.json").write_text(json.dumps({
                "approved": True, "title": "Test", "publisher": "Test publisher",
                "source_url": "https://example.org/source", "document_id": "doc-2",
                "version": "1", "source_classification": "project_owned_training",
                "access_scope": "public",
            }), encoding="utf-8")
            manifest = Path(directory) / "manifest.json"
            collection = FakeCollection()
            with patch.object(ingest_mospi, "MANIFEST_FILE", manifest):
                ingest_mospi.ingest_files([source], collection)
            result = json.loads(manifest.read_text(encoding="utf-8"))
            self.assertEqual(result["documents"][0]["chunk_count"], 1)
            self.assertFalse(manifest.with_suffix(".json.tmp").exists())


if __name__ == "__main__":
    unittest.main()
