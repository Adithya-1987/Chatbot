const fs = require('fs');
const path = require('path');
const { PDFParse } = require('pdf-parse');
const { RecursiveCharacterTextSplitter } = require('@langchain/textsplitters');
const { FlagEmbedding } = require('fastembed');
require('dotenv').config({ path: path.join(__dirname, '../.env.local') });

/**
 * Production-Grade RAG Data Pipeline
 * Converts PDF into vector-ready knowledge base with LOCAL FastEmbed embeddings
 */

// Configuration
const CONFIG = {
  pdfPath: path.join(__dirname, '../data/chatbot-convos.pdf'),
  outputPath: path.join(__dirname, '../data/chunks.json'),
  chunkSize: 500,
  chunkOverlap: 50,
  minChunkLength: 20,
};

/**
 * Step A: Load PDF
 */
async function loadPDF(filePath) {
  console.log('📄 Loading PDF...');
  const parser = new PDFParse({ 
    data: fs.readFileSync(filePath),
    verbosity: 0 
  });
  const result = await parser.getText();
  console.log(`✓ PDF loaded: ${result.numPages} pages`);
  console.log(`✓ Text length: ${result.text.length} characters\n`);
  return result.text;
}

/**
 * Step B & C: Clean Text
 */
function cleanText(rawText) {
  console.log('🧹 Cleaning text...');
  
  let cleaned = rawText
    // Remove excessive line breaks
    .replace(/\n{3,}/g, '\n\n')
    // Normalize spacing
    .replace(/[ \t]+/g, ' ')
    // Remove page numbers and common headers
    .replace(/Page \d+ of \d+/gi, '')
    .replace(/^\d+\s*$/gm, '')
    // Trim each line
    .split('\n')
    .map(line => line.trim())
    .filter(line => line.length > 0)
    .join('\n');
  
  console.log(`✓ Text cleaned: ${cleaned.length} characters\n`);
  return cleaned;
}

/**
 * Step D: Extract Knowledge (Bot responses only)
 */
function extractBotResponses(text) {
  console.log('🤖 Extracting bot responses...');
  
  const lines = text.split('\n');
  const botResponses = [];
  let currentResponse = '';
  let isCollectingBot = false;
  
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    
    // Check if this is a Bot line
    if (line.startsWith('Bot:')) {
      // Save previous response if exists
      if (currentResponse.trim()) {
        botResponses.push(currentResponse.trim());
      }
      // Start new response (remove "Bot:" prefix)
      currentResponse = line.replace(/^Bot:\s*/i, '');
      isCollectingBot = true;
    }
    // Check if this is a User line
    else if (line.startsWith('User:')) {
      // Save previous bot response if exists
      if (currentResponse.trim()) {
        botResponses.push(currentResponse.trim());
      }
      currentResponse = '';
      isCollectingBot = false;
    }
    // Continue collecting multiline bot response
    else if (isCollectingBot && line.length > 0) {
      currentResponse += ' ' + line;
    }
  }
  
  // Save last response if exists
  if (currentResponse.trim()) {
    botResponses.push(currentResponse.trim());
  }
  
  // Combine all bot responses into single text
  const knowledgeBase = botResponses.join('\n\n');
  
  console.log(`✓ Extracted ${botResponses.length} bot responses`);
  console.log(`✓ Knowledge base length: ${knowledgeBase.length} characters\n`);
  
  return knowledgeBase;
}

/**
 * Step E: Create Chunks
 */
async function createChunks(text) {
  console.log('✂️  Creating chunks...');
  
  const splitter = new RecursiveCharacterTextSplitter({
    chunkSize: CONFIG.chunkSize,
    chunkOverlap: CONFIG.chunkOverlap,
    separators: ['\n\n', '\n', '. ', ' ', ''],
  });
  
  const documents = await splitter.createDocuments([text]);
  
  // Filter out chunks that are too small
  const validChunks = documents
    .map(doc => doc.pageContent)
    .filter(content => content.length >= CONFIG.minChunkLength);
  
  console.log(`✓ Created ${validChunks.length} valid chunks`);
  console.log(`✓ Chunk size range: ${CONFIG.chunkSize} chars with ${CONFIG.chunkOverlap} overlap\n`);
  
  return validChunks;
}

/**
 * Step F: Create Embeddings with FastEmbed (LOCAL, NO API)
 */
async function createEmbeddings(chunks) {
  console.log('🧠 Generating embeddings with FastEmbed (local)...');
  console.log('   ℹ️  Initializing embedding model...\n');
  
  try {
    // Initialize FastEmbed model (only once)
    // Using default model for better compatibility
    const model = await FlagEmbedding.init();
    
    console.log('✓ Model initialized\n');
    console.log('📊 Processing chunks individually...\n');
    
    // Process chunks one at a time for better progress tracking
    const embeddingArray = [];
    
    for (let i = 0; i < chunks.length; i++) {
      const text = 'passage: ' + chunks[i];
      const embeddings = model.embed([text]);
      
      for await (const emb of embeddings) {
        // emb is an array containing Float32Array, get the first element and convert
        const embArray = Array.from(emb[0]);
        embeddingArray.push(embArray);
      }
      
      if ((i + 1) % 5 === 0 || i === chunks.length - 1) {
        process.stdout.write(`\r   Progress: ${i + 1}/${chunks.length} chunks`);
      }
    }
    
    console.log(`\n\n✓ Generated ${embeddingArray.length} embeddings`);
    
    // Validation
    if (embeddingArray.length !== chunks.length) {
      throw new Error(`Embedding count mismatch: ${embeddingArray.length} vs ${chunks.length}`);
    }
    
    const embeddingDim = embeddingArray[0].length;
    console.log(`✓ Embedding dimension: ${embeddingDim}D\n`);
    
    return embeddingArray;
    
  } catch (error) {
    console.error('❌ Error generating embeddings:', error.message);
    throw error;
  }
}

/**
 * Step G: Save Outputs
 */
async function saveOutputs(chunks, embeddings) {
  console.log('💾 Saving outputs...');
  
  const output = chunks.map((content, index) => ({
    id: index + 1,
    content: content,
    length: content.length,
    embedding: embeddings[index],
    metadata: {
      source: 'chatbot-convos.pdf',
      chunkIndex: index,
      hasEmbedding: embeddings[index] !== null,
      embeddingDimension: embeddings[index] ? embeddings[index].length : 0,
      embeddingType: 'fastembed-local',
    }
  }));
  
  // Ensure data directory exists
  const dataDir = path.dirname(CONFIG.outputPath);
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  
  // Save to JSON
  fs.writeFileSync(
    CONFIG.outputPath,
    JSON.stringify(output, null, 2),
    'utf-8'
  );
  
  console.log(`✓ Saved to: ${CONFIG.outputPath}\n`);
  
  return output;
}

/**
 * Quality Check
 */
function qualityCheck(chunks) {
  console.log('🔍 Quality Check:');
  console.log(`   • Total chunks: ${chunks.length}`);
  console.log(`   • Empty chunks: ${chunks.filter(c => !c.trim()).length}`);
  console.log(`   • Avg chunk length: ${Math.round(chunks.reduce((sum, c) => sum + c.length, 0) / chunks.length)} chars`);
  console.log(`   • Min chunk length: ${Math.min(...chunks.map(c => c.length))} chars`);
  console.log(`   • Max chunk length: ${Math.max(...chunks.map(c => c.length))} chars`);
  
  // Check for "User:" in chunks (should be 0)
  const userMentions = chunks.filter(c => c.includes('User:')).length;
  console.log(`   • Chunks with "User:": ${userMentions} ${userMentions === 0 ? '✓' : '⚠️'}`);
  
  console.log();
}

/**
 * Display Sample Chunks
 */
function displaySamples(output) {
  console.log('📋 Sample Chunks:\n');
  
  const samples = [0, Math.floor(output.length / 2)];
  
  samples.forEach(index => {
    if (output[index]) {
      console.log(`--- Chunk ${output[index].id} ---`);
      const preview = output[index].content.length > 200 
        ? output[index].content.substring(0, 200) + '...'
        : output[index].content;
      console.log(preview);
      console.log(`Length: ${output[index].length} chars`);
      console.log(`Embedding: ${output[index].metadata.hasEmbedding ? `✓ Generated (${output[index].metadata.embeddingDimension}D)` : '✗ Failed'}\n`);
    }
  });
}

/**
 * Main Pipeline
 */
async function main() {
  console.log('🚀 Starting RAG Data Pipeline with FastEmbed\n');
  console.log('=' .repeat(60) + '\n');
  
  try {
    // Step 1: Load PDF
    const rawText = await loadPDF(CONFIG.pdfPath);
    
    // Step 2: Clean Text
    const cleanedText = cleanText(rawText);
    
    // Step 3: Extract Bot Responses
    const knowledgeBase = extractBotResponses(cleanedText);
    
    if (knowledgeBase.length === 0) {
      throw new Error('No bot responses found in PDF');
    }
    
    // Step 4: Create Chunks
    const chunks = await createChunks(knowledgeBase);
    
    if (chunks.length < 20) {
      console.warn(`⚠️  Warning: Only ${chunks.length} chunks created (expected > 20)`);
    }
    
    // Step 5: Quality Check
    qualityCheck(chunks);
    
    // Step 6: Create Embeddings with FastEmbed
    const embeddingVectors = await createEmbeddings(chunks);
    
    // Step 7: Save Outputs
    const output = await saveOutputs(chunks, embeddingVectors);
    
    // Count successful embeddings
    const successfulEmbeddings = output.filter(o => o.metadata.hasEmbedding).length;
    
    // Step 8: Display Results
    console.log('=' .repeat(60));
    console.log('✅ Pipeline Complete!\n');
    console.log(`📊 Results:`);
    console.log(`   • Chunks created: ${output.length}`);
    console.log(`   • Embeddings generated: ${successfulEmbeddings}/${output.length}`);
    console.log(`   • Embedding dimension: ${output[0]?.metadata.embeddingDimension || 0}D`);
    console.log(`   • Embedding type: Local (FastEmbed)`);
    console.log(`   • Output file: ${CONFIG.outputPath}`);
    console.log(`   • File size: ${(fs.statSync(CONFIG.outputPath).size / 1024).toFixed(2)} KB\n`);
    
    displaySamples(output);
    
    console.log('=' .repeat(60));
    console.log('🎯 Ready for RAG integration!\n');
    
  } catch (error) {
    console.error('\n❌ Pipeline Error:');
    console.error(`   ${error.message}`);
    console.error('\nStack trace:');
    console.error(error.stack);
    process.exit(1);
  }
}

// Execute
if (require.main === module) {
  main();
}

module.exports = { main };
