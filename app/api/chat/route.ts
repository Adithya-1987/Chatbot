import { GoogleGenerativeAI } from '@google/generative-ai';
import { NextRequest, NextResponse } from 'next/server';
import { retrieve } from '@/lib/rag';

export async function POST(req: NextRequest) {
  try {
    const { message } = await req.json();

    if (message === undefined) {
      return NextResponse.json({ reply: "Error: message is undefined" });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    
    if (!apiKey) {
      console.error('GEMINI_API_KEY is missing');
      return NextResponse.json({ reply: 'Error: GEMINI_API_KEY is missing' });
    }

    console.log("User:", message);

    // STEP 2: Retrieve relevant chunks using RAG
    let relevantChunks;
    try {
      relevantChunks = await retrieve(message);
      console.log(`Retrieved ${relevantChunks.length} relevant chunks`);
    } catch (retrievalError: any) {
      console.error('Retrieval error:', retrievalError.message);
      return NextResponse.json({ 
        reply: "I'm having trouble accessing my knowledge base. Please try again." 
      });
    }

    // STEP 3: Format context from retrieved chunks
    const context = relevantChunks
      .map((chunk, i) => `(${i + 1}) ${chunk.content}`)
      .join('\n\n');

    console.log("Context length:", context.length);

    // STEP 4: Build RAG prompt with strict grounding rules
    const prompt = `You are an AI assistant for MLRIT Workshop Carnival.

STRICT RULES:
- Answer ONLY using the provided context below
- Do NOT use outside knowledge or make assumptions
- If the answer is not in the context, say: "I don't have information about that in my knowledge base."
- Keep answers clear, concise, and helpful
- Use a friendly, conversational tone

CONTEXT:
${context}

QUESTION:
${message}

ANSWER:`;

    // STEP 5: Send to Gemini with RAG prompt
    console.log("Calling Gemini with RAG context...");

    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

    const result = await model.generateContent(prompt);
    const response = result.response;
    const reply = response.text();
    
    console.log("Gemini call successful");

    return NextResponse.json({ reply });
  } catch (error: any) {
    console.error('Error generating content:', error);
    return NextResponse.json({ 
      reply: "I encountered an error processing your request. Please try again." 
    });
  }
}
