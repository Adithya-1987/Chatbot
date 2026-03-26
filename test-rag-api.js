/**
 * Test script for RAG-integrated chatbot API
 */

const testQueries = [
  {
    name: "Valid Question - Workshop Carnival",
    query: "What is Workshop Carnival?",
    expectedBehavior: "Should return detailed answer from context"
  },
  {
    name: "Valid Question - Registration",
    query: "How do I register?",
    expectedBehavior: "Should return registration instructions from context"
  },
  {
    name: "Valid Question - Domains",
    query: "What domains are available?",
    expectedBehavior: "Should list available domains from context"
  },
  {
    name: "Unknown Question",
    query: "Who is the president of USA?",
    expectedBehavior: "Should say 'I don't have information about that'"
  },
  {
    name: "Unknown Question - Unrelated",
    query: "What is the weather today?",
    expectedBehavior: "Should say 'I don't have information about that'"
  }
];

async function testAPI(query) {
  try {
    const response = await fetch('http://localhost:3000/api/chat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ message: query }),
    });

    const data = await response.json();
    return data.reply;
  } catch (error) {
    return `Error: ${error.message}`;
  }
}

async function runTests() {
  console.log('🧪 Testing RAG-Integrated Chatbot API\n');
  console.log('=' .repeat(80) + '\n');

  for (let i = 0; i < testQueries.length; i++) {
    const test = testQueries[i];
    
    console.log(`Test ${i + 1}: ${test.name}`);
    console.log(`Query: "${test.query}"`);
    console.log(`Expected: ${test.expectedBehavior}`);
    console.log('\nCalling API...');
    
    const reply = await testAPI(test.query);
    
    console.log('\n📝 Response:');
    console.log(reply);
    console.log('\n' + '=' .repeat(80) + '\n');
    
    // Wait a bit between requests
    await new Promise(resolve => setTimeout(resolve, 1000));
  }

  console.log('✅ All tests completed!\n');
}

// Run tests
runTests().catch(console.error);
