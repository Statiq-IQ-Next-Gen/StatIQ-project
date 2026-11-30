import os
import json
import hashlib
import datetime
from pathlib import Path
from pypdf import PdfReader
import chromadb
from chromadb.utils.embedding_functions import DefaultEmbeddingFunction
from langchain_text_splitters import RecursiveCharacterTextSplitter

# Configuration
KNOWLEDGE_BASE_DIR = Path(__file__).parent.parent / "knowledge" / "mospi"
RAW_DIR = KNOWLEDGE_BASE_DIR / "raw"
PROCESSED_DIR = KNOWLEDGE_BASE_DIR / "processed"
MANIFEST_FILE = KNOWLEDGE_BASE_DIR / "manifest.json"

CHROMA_HOST = os.environ.get("CHROMA_HOST", "127.0.0.1")
CHROMA_PORT = int(os.environ.get("CHROMA_PORT", "8003"))
COLLECTION_NAME = os.environ.get("CHROMA_COLLECTION", "StatlQAi123")

def load_manifest():
    if MANIFEST_FILE.exists():
        with open(MANIFEST_FILE, "r") as f:
            return json.load(f)
    return {"ingested_documents": []}

def save_manifest(manifest):
    with open(MANIFEST_FILE, "w") as f:
        json.dump(manifest, f, indent=2)

def extract_text_from_pdf(pdf_path):
    reader = PdfReader(str(pdf_path))
    pages = []
    for i, page in enumerate(reader.pages):
        text = page.extract_text()
        if text:
            pages.append({"page_num": i + 1, "text": text.strip()})
    return pages

def ingest_document(file_path: Path, client: chromadb.HttpClient):
    print(f"Processing {file_path.name}...")
    
    if file_path.suffix.lower() == ".pdf":
        pages = extract_text_from_pdf(file_path)
    else:
        with open(file_path, "r", encoding="utf-8") as f:
            pages = [{"page_num": 1, "text": f.read().strip()}]
            
    doc_id = hashlib.sha256(file_path.read_bytes()).hexdigest()
    total_chunks = 0
    
    splitter = RecursiveCharacterTextSplitter(
        chunk_size=1000,
        chunk_overlap=200,
        separators=["\n\n", "\n", ".", " ", ""]
    )
    
    collection = client.get_or_create_collection(
        name=COLLECTION_NAME,
        embedding_function=DefaultEmbeddingFunction()
    )
    
    for page in pages:
        chunks = splitter.split_text(page["text"])
        
        if not chunks:
            continue
            
        ids = [f"{doc_id}-p{page['page_num']}-c{i}" for i in range(len(chunks))]
        metadatas = [
            {
                "document_id": doc_id,
                "title": file_path.stem.replace("_", " ").title(),
                "source": file_path.name,
                "page": page["page_num"],
                "source_type": "official_document",
                "organization": "MoSPI"
            }
            for _ in chunks
        ]
        
        # Add to Chroma
        collection.upsert(
            documents=chunks,
            metadatas=metadatas,
            ids=ids
        )
        total_chunks += len(chunks)

    # Record in manifest
    manifest = load_manifest()
    manifest["ingested_documents"] = [item for item in manifest["ingested_documents"] if item.get("document_id") != doc_id]
    manifest["ingested_documents"].append({
        "document_id": doc_id,
        "title": file_path.stem.replace("_", " ").title(),
        "source": file_path.name,
        "pages": len(pages),
        "chunks": total_chunks,
        "ingested_at": datetime.datetime.now().isoformat(),
        "embedding_model": "all-MiniLM-L6-v2",
        "version": "1.0"
    })
    save_manifest(manifest)
    print(f"Successfully ingested {file_path.name} into {total_chunks} chunks.")
    
def main():
    print("Connecting to local ChromaDB server...")
    try:
        client = chromadb.HttpClient(host=CHROMA_HOST, port=CHROMA_PORT)
        client.heartbeat()
    except Exception as e:
        print(f"Error connecting to ChromaDB on {CHROMA_HOST}:{CHROMA_PORT}. Is it running?")
        print(e)
        return

    RAW_DIR.mkdir(parents=True, exist_ok=True)
    PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
    
    files = list(RAW_DIR.glob("*.pdf")) + list(RAW_DIR.glob("*.txt")) + list(RAW_DIR.glob("*.md"))
    if not files:
        print(f"No documents found in {RAW_DIR}. Please add some MoSPI PDFs and run again.")
        return
        
    for file_path in files:
        ingest_document(file_path, client)
        
        # Move to processed
        new_path = PROCESSED_DIR / file_path.name
        file_path.rename(new_path)
        
    print("Ingestion complete. Updated manifest.")

if __name__ == "__main__":
    main()
