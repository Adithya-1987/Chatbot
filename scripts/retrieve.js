const fs = require('fs');
const path = require('path');
const { FlagEmbedding } = require('fastembed');
require('dotenv').config({ path: path.join(__dirname, '../.env.local') });

/**
 * RAG Retrieval System with FastEmbed (LOCAL)
 * Semantic search using cosine similarity
 */

// Configuration
const CHUNKS_PATH = path.join(__dirname, '../data/chunks.json');
const TOP_K = 3; // Number of chunks to retrieve

// Global embedding model (initialized once)
let embeddingModel = null;

/**
 * Initialize embedding model (only once)
 */
async function initEmbeddingModel() {
  if (!embeddingModel) {
    console.log('🔧 Initializing FastEmbed model...');
    // Using default model for better compatibility
    embeddingModel = await FlagEmbedding.init();
    console.log('✓ Model initialized\n');
  }
  return embeddingModel;
}

/**
 * Load chunks from JSON file
 */
function loadChunks() {
  if (!fs.existsSync(CHUNKS_PATH)) {
    throw new Error(`Chunks file not found: ${CHUNKS_PATH}`);
  }
  
  const data = fs.readFileSync(CHUNKS_PATH, 'utf-8');
  const chunks = JSON.parse(data);
  
  // Filter chunks that have embeddings and convert to arrays if needed
  const validChunks = chunks.filter(chunk => chunk.embedding !== null).map(chunk => {
    // Convert embedding to array if it's an object with numeric keys
    if (chunk.embedding && typeof chunk.embedding === 'object' && !Array.isArray(chunk.embedding)) {
      chunk.embedding = Object.values(chunk.embedding);
    }
    return chunk;
  });
  
  if (validChunks.length === 0) {
    throw new Error('No chunks with embeddings found. Run processPdf.js first.');
  }
  
  return validChunks;
}

/**
 * Cosine Similarity Function
 * Measures similarity between two vectors
 */
function cosineSimilarity(vectorA, vectorB) {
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
 * Generate embedding for query using FastEmbed
 */
async function embedQuery(query) {
  try {
    const model = await initEmbeddingModel();
    
    // Prefix query with "query:" for better retrieval
    const queryText = 'query: ' + query;
    
    // Generate embedding
    const embeddings = model.embed([queryText]);
    
    // Convert generator to array - emb is an array containing Float32Array
    let queryEmbedding = null;
    for await (const emb of embeddings) {
      // Extract the Float32Array from the wrapper array and convert to regular array
      queryEmbedding = Array.from(emb[0]);
    }
    
    return queryEmbedding;
    
  } catch (error) {
    throw new Error(`Failed to generate query embedding: ${error.message}`);
  }
}

/**
 * Retrieve top K most relevant chunks
 */
async function retrieve(query, topK = TOP_K) {
  console.log(`🔍 Searching for: "${query}"\n`);
  
  // Load chunks
  const chunks = loadChunks();
  console.log(`📚 Loaded ${chunks.length} chunks with embeddings\n`);
  
  // Generate query embedding
  console.log('🧠 Generating query embedding...');
  const queryEmbedding = await embedQuery(query);
  console.log(`✓ Query embedding generated (${queryEmbedding.length}D)\n`);
  
  // Calculate similarities
  console.log('📊 Computing similarities...');
  const results = chunks.map(chunk => ({
    id: chunk.id,
    content: chunk.content,
    similarity: cosineSimilarity(queryEmbedding, chunk.embedding),
    metadata: chunk.metadata,
  }));
  
  // Sort by similarity (descending)
  results.sort((a, b) => b.similarity - a.similarity);
  
  // Take top K
  const topResults = results.slice(0, topK);
  
  console.log(`✓ Found ${topResults.length} relevant chunks\n`);
  
  return topResults;
}

/**
 * Format results for RAG
 */
function formatForRAG(results) {
  return results.map(result => result.content);
}

/**
 * Display results
 */
function displayResults(results) {
  console.log('=' .repeat(60));
  console.log('🎯 Top Results:\n');
  
  results.forEach((result, index) => {
    console.log(`${index + 1}. Chunk ${result.id} (Similarity: ${(result.similarity * 100).toFixed(2)}%)`);
    const preview = result.content.length > 150 
      ? result.content.substring(0, 150) + '...'
      : result.content;
    console.log(`   ${preview}`);
    console.log();
  });
  
  console.log('=' .repeat(60));
}

/**
 * Main function for testing
 */
async function main() {
  try {
    const query = process.argv[2] || 'What is Workshop Carnival?';
    
    console.log('🚀 RAG Retrieval System (FastEmbed)\n');
    console.log('=' .repeat(60) + '\n');
    
    // Retrieve relevant chunks
    const results = await retrieve(query);
    
    // Display results
    displayResults(results);
    
    // Format for RAG
    const ragContext = formatForRAG(results);
    
    console.log('\n📋 RAG Context (for LLM):');
    console.log(JSON.stringify(ragContext, null, 2));
    
    console.log('\n✅ Retrieval complete!\n');
    
  } catch (error) {
    console.error('\n❌ Retrieval Error:');
    console.error(`   ${error.message}`);
    process.exit(1);
  }
}

// Execute if run directly
if (require.main === module) {
  main();
}

// Export for use in other modules
module.exports = {
  retrieve,
  formatForRAG,
  cosineSimilarity,
  loadChunks,
  initEmbeddingModel,
};
