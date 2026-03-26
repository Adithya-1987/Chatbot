const { FlagEmbedding } = require('fastembed');

async function test() {
  console.log('Testing FastEmbed...');
  
  try {
    console.log('Initializing model...');
    const model = await FlagEmbedding.init();
    console.log('✓ Model initialized');
    
    console.log('\nGenerating embedding for test text...');
    const texts = ['passage: This is a test'];
    const embeddings = model.embed(texts);
    
    console.log('Processing embeddings...');
    const results = [];
    for await (const emb of embeddings) {
      results.push(Array.from(emb));
      console.log(`✓ Got embedding with ${emb.length} dimensions`);
    }
    
    console.log(`\n✅ Success! Generated ${results.length} embeddings`);
    console.log(`Embedding dimension: ${results[0].length}`);
    console.log(`Sample values: [${results[0].slice(0, 5).join(', ')}...]`);
    
  } catch (error) {
    console.error('❌ Error:', error.message);
    console.error(error.stack);
  }
}

test();
