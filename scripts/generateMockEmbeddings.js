const fs = require('fs');
const path = require('path');

/**
 * Generate Mock Embeddings for Testing
 * Creates deterministic embeddings based on text content
 * This allows testing the RAG pipeline without API costs
 */

const CHUNKS_PATH = path.join(__dirname, '../data/chunks.json');
const EMBEDDING_DIM = 1536; // Same as text-embedding-3-small

/**
 * Simple hash function for strings
 */
function hashString(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return hash;
}

/**
 * Generate deterministic mock embedding from text
 * Uses word frequencies and positions to create meaningful vectors
 */
function generateMockEmbedding(text) {
  const embedding = new Array(EMBEDDING_DIM).fill(0);
  
  // Normalize text
  const normalized = text.toLowerCase().replace(/[^\w\s]/g, ' ');
  const words = normalized.split(/\s+/).filter(w => w.length > 0);
  
  // Create embedding based on word characteristics
  words.forEach((word, index) => {
    const wordHash = hashString(word);
    const position = index / words.length;
    
    // Distribute word influence across embedding dimensions
    for (let i = 0; i < EMBEDDING_DIM; i++) {
      const dimHash = (wordHash + i) % EMBEDDING_DIM;
      const influence = Math.sin(dimHash * position) * Math.cos(wordHash / 1000);
      embedding[i] += influence / Math.sqrt(words.length);
    }
  });
  
  // Normalize the embedding vector
  const magnitude = Math.sqrt(embedding.reduce((sum, val) => sum + val * val, 0));
  if (magnitude > 0) {
    for (let i = 0; i < EMBEDDING_DIM; i++) {
      embedding[i] /= magnitude;
    }
  }
  
  return embedding;
}

/**
 * Main function
 */
function main() {
  console.log('🎭 Generating Mock Embeddings\n');
  console.log('=' .repeat(60) + '\n');
  
  try {
    // Load chunks
    if (!fs.existsSync(CHUNKS_PATH)) {
      throw new Error(`Chunks file not found: ${CHUNKS_PATH}`);
    }
    
    const data = fs.readFileSync(CHUNKS_PATH, 'utf-8');
    const chunks = JSON.parse(data);
    
    console.log(`📚 Loaded ${chunks.length} chunks\n`);
    console.log('🧠 Generating mock embeddings...\n');
    
    // Generate embeddings for each chunk
    chunks.forEach((chunk, index) => {
      chunk.embedding = generateMockEmbedding(chunk.content);
      chunk.metadata.hasEmbedding = true;
      chunk.metadata.embeddingDimension = EMBEDDING_DIM;
      chunk.metadata.embeddingType = 'mock';
      
      if ((index + 1) % 10 === 0 || index === chunks.length - 1) {
        process.stdout.write(`\r   Progress: ${index + 1}/${chunks.length} chunks`);
      }
    });
    
    console.log('\n\n💾 Saving updated chunks...');
    
    // Save back to file
    fs.writeFileSync(
      CHUNKS_PATH,
      JSON.stringify(chunks, null, 2),
      'utf-8'
    );
    
    const fileSize = (fs.statSync(CHUNKS_PATH).size / 1024 / 1024).toFixed(2);
    
    console.log(`✓ Saved to: ${CHUNKS_PATH}`);
    console.log(`✓ File size: ${fileSize} MB\n`);
    
    console.log('=' .repeat(60));
    console.log('✅ Mock Embeddings Generated!\n');
    console.log('📊 Summary:');
    console.log(`   • Chunks processed: ${chunks.length}`);
    console.log(`   • Embedding dimension: ${EMBEDDING_DIM}D`);
    console.log(`   • Type: Mock (deterministic)\n`);
    
    console.log('ℹ️  Note: These are mock embeddings for testing.');
    console.log('   For production, use real OpenAI embeddings.\n');
    
    console.log('🎯 Ready to test retrieval!');
    console.log('   Run: node scripts/retrieve.js "your query"\n');
    
  } catch (error) {
    console.error('\n❌ Error:');
    console.error(`   ${error.message}`);
    process.exit(1);
  }
}

if (require.main === module) {
  main();
}

module.exports = { generateMockEmbedding };
