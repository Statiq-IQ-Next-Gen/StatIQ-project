import os
import urllib.request
from pathlib import Path

def download_model():
    cache_dir = Path(os.path.expanduser("~")) / ".cache" / "chroma" / "onnx_models" / "all-MiniLM-L6-v2"
    cache_dir.mkdir(parents=True, exist_ok=True)
    
    file_path = cache_dir / "onnx.tar.gz"
    url = "https://chroma-onnx-models.s3.amazonaws.com/all-MiniLM-L6-v2/onnx.tar.gz"
    
    print(f"Downloading model directly to {file_path}...")
    print("This won't time out. Please wait...")
    
    urllib.request.urlretrieve(url, str(file_path))
    
    print("Download complete! You can now run ingest_mospi.py")

if __name__ == "__main__":
    download_model()
