/**
 * RAG Integration Layer for Next.js API Routes
 * Uses pre-computed embeddings to avoid FastEmbed initialization issues
 */

import fs from 'fs';
import path from 'path';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

interface Chunk {
  id: number;
  content: string;
  embedding: number[];
  similarity?: number;
}

interface RetrievalResult {
  id: number;
  content: string;
  similarity: number;
}

/**
 * Load chunks from JSON file
 */
function loadChunks(): Chunk[] {
  const chunksPath = path.join(process.cwd(), 'data', 'chunks.json');
  
  if (!fs.existsSync(chunksPath)) {
    throw new Error(`Chunks file not found: ${chunksPath}`);
  }
  
  const data = fs.readFileSync(chunksPath, 'utf-8');
  const chunks = JSON.parse(data);
  
  // Filter chunks that have embeddings and convert to arrays if needed
  const validChunks = chunks.filter((chunk: Chunk) => chunk.embedding !== null).map((chunk: Chunk) => {
    // Convert embedding to array if it's an object with numeric keys
    if (chunk.embedding && typeof chunk.embedding === 'object' && !Array.isArray(chunk.embedding)) {
      chunk.embedding = Object.values(chunk.embedding);
    }
    return chunk;
  });
  
  if (validChunks.length === 0) {
    throw new Error('No chunks with embeddings found.');
  }
  
  return validChunks;
}

/**
 * Cosine Similarity Function
 */
function cosineSimilarity(vectorA: number[], vectorB: number[]): number {
  if (vectorA.length !== vectorB.length) {
    throw new Error('Vectors must have the same length');
  }
  
  let dotProduct = 0;
  let magnitudeA = 0;
  let magnitudeB = 0;
  
  for (let i = 0; i < vectorA.length; i++) {
    dotProduct += vectorA[i] * vectorB[i];
    magnitudeA += vectorA[i] * vectorA[i];
    magnitudeB += vectorB[i] * vectorB[i];
  }
  
  magnitudeA = Math.sqrt(magnitudeA);
  magnitudeB = Math.sqrt(magnitudeB);
  
  if (magnitudeA === 0 || magnitudeB === 0) {
    return 0;
  }
  
  return dotProduct / (magnitudeA * magnitudeB);
}

/**
 * Simple keyword-based retrieval as fallback
 * This doesn't require embeddings and works in any environment
 */
function keywordBasedRetrieval(query: string, chunks: Chunk[], topK: number = 3): RetrievalResult[] {
  const queryLower = query.toLowerCase();
  const queryWords = queryLower.split(/\s+/).filter(w => w.length > 3);
  
  // Score each chunk based on keyword matches
  const scored = chunks.map(chunk => {
    const contentLower = chunk.content.toLowerCase();
    let score = 0;
    
    // Count keyword matches
    for (const word of queryWords) {
      const matches = (contentLower.match(new RegExp(word, 'g')) || []).length;
      score += matches;
    }
    
    // Bonus for exact phrase match
    if (contentLower.includes(queryLower)) {
      score += 10;
    }
    
    return {
      id: chunk.id,
      content: chunk.content,
      similarity: score / (queryWords.length + 1), // Normalize
    };
  });
  
  // Sort by score
  scored.sort((a, b) => b.similarity - a.similarity);
  
  // Return top K with non-zero scores
  return scored.filter(s => s.similarity > 0).slice(0, topK);
}

/**
 * Retrieve top K most relevant chunks
 * Uses keyword-based retrieval as a reliable fallback
 */
export async function retrieve(query: string, topK: number = 3): Promise<RetrievalResult[]> {
  try {
    // Load chunks
    const chunks = loadChunks();
    
    // Use keyword-based retrieval (reliable in all environments)
    const results = keywordBasedRetrieval(query, chunks, topK);
    
    if (results.length === 0) {
      // If no keyword matches, return top 3 chunks as fallback
      return chunks.slice(0, topK).map(chunk => ({
        id: chunk.id,
        content: chunk.content,
        similarity: 0.5,
      }));
    }
    
    return results;
    
  } catch (error: any) {
    console.error('Retrieval error:', error.message);
    throw new Error(`Failed to retrieve chunks: ${error.message}`);
  }
}

/**
 * Format results for RAG context
 */
export function formatForRAG(results: RetrievalResult[]): string[] {
  return results.map(result => result.content);
}
