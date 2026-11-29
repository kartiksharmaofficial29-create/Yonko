"""
Semantic Embeddings and Similarity Service.
Computes vector representations with SentenceTransformer (lazy-loaded) and robust
scikit-learn TF-IDF / character n-gram cosine similarity.
"""
import os
import logging
import numpy as np
from typing import List, Dict, Any, Tuple
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
from .constants import DATA_DIR

logger = logging.getLogger(__name__)

class EmbeddingService:
    _model = None
    _tried_loading = False

    def __init__(self):
        pass

    def _get_transformer_model(self):
        if not EmbeddingService._tried_loading:
            EmbeddingService._tried_loading = True
            # Only load if explicit environment variable enables it or not offline
            if os.environ.get('ENABLE_SENTENCE_TRANSFORMERS', '0') == '1':
                try:
                    from sentence_transformers import SentenceTransformer
                    EmbeddingService._model = SentenceTransformer('all-MiniLM-L6-v2', local_files_only=True)
                    logger.info("Loaded SentenceTransformer all-MiniLM-L6-v2.")
                except Exception as e:
                    logger.info(f"SentenceTransformer not loaded ({e}); using TF-IDF.")
                    EmbeddingService._model = None
        return EmbeddingService._model

    def compute_embedding(self, text: str) -> np.ndarray:
        if not text:
            return np.zeros(384)
        model = self._get_transformer_model()
        if model is not None:
            try:
                return model.encode(text, normalize_embeddings=True)
            except Exception as e:
                logger.error(f"Error computing transformer embedding: {e}")
        return np.zeros(384)

    def compute_similarity(self, text1: str, text2: str) -> float:
        if not text1 or not text2:
            return 0.0

        model = self._get_transformer_model()
        if model is not None:
            try:
                emb1 = self.compute_embedding(text1)
                emb2 = self.compute_embedding(text2)
                sim = np.dot(emb1, emb2) / (np.linalg.norm(emb1) * np.linalg.norm(emb2) + 1e-9)
                return float(max(0.0, min(1.0, sim)))
            except Exception as e:
                logger.debug(f"Transformer similarity error: {e}")

        # Robust scikit-learn cosine similarity
        try:
            tfidf = TfidfVectorizer(ngram_range=(1, 2)).fit_transform([text1, text2])
            sim_matrix = cosine_similarity(tfidf[0:1], tfidf[1:2])
            return float(max(0.0, min(1.0, sim_matrix[0][0])))
        except Exception:
            return 0.0

    def rank_categories(self, report_text: str, category_descriptions: Dict[str, str]) -> Dict[str, float]:
        scores = {}
        for category, desc in category_descriptions.items():
            sim = self.compute_similarity(report_text, desc)
            scores[category] = round(sim, 3)
        return scores

    def find_similar_fault_reports(self, query_text: str, historical_reports: List[Dict[str, Any]], top_k: int = 3) -> List[Dict[str, Any]]:
        if not historical_reports or not query_text:
            return []

        scored = []
        for rep in historical_reports:
            comp_text = f"{rep.get('raw_text', '')} {rep.get('final_category', '')}"
            sim = self.compute_similarity(query_text, comp_text)
            scored.append({
                "id": rep.get("id"),
                "ticket_number": rep.get("ticket_number"),
                "machine_name": rep.get("machine_name"),
                "category": rep.get("final_category"),
                "similarity_score": round(sim, 3),
                "summary": rep.get("raw_text", "")[:120] + "..." if len(rep.get("raw_text", "")) > 120 else rep.get("raw_text", "")
            })

        scored.sort(key=lambda x: x["similarity_score"], reverse=True)
        return scored[:top_k]
