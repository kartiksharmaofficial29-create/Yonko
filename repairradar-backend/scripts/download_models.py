"""
Model download helper script.
Pre-downloads spaCy and SentenceTransformer models for Docker build or deployment caching.
"""
import subprocess
import sys

def download_models():
    print("Downloading spaCy en_core_web_sm model...")
    try:
        subprocess.check_call([sys.executable, "-m", "spacy", "download", "en_core_web_sm"])
        print("spaCy model downloaded successfully.")
    except Exception as e:
        print(f"Warning: Could not download spaCy model via CLI ({e}).")

    print("Pre-caching SentenceTransformer model...")
    try:
        from sentence_transformers import SentenceTransformer
        SentenceTransformer('all-MiniLM-L6-v2')
        print("SentenceTransformer all-MiniLM-L6-v2 cached successfully.")
    except Exception as e:
        print(f"Notice: SentenceTransformer download skipped or cached ({e}).")

if __name__ == '__main__':
    download_models()
