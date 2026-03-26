'use client';

import { useState } from 'react';

type Message = {
  role: 'user' | 'bot';
  content: string;
};

export default function Home() {
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);

  const sendMessage = async () => {
    if (!input.trim()) return;

    const userMessage: Message = { role: 'user', content: input };
    setMessages((prev) => [...prev, userMessage]);
    setInput('');
    setLoading(true);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: userMessage.content }),
      });

      if (!res.ok) {
        throw new Error(`Network response was not ok: ${res.status}`);
      }

      let data;
      try {
        data = await res.json();
      } catch (parseErr) {
        throw new Error('Failed to parse JSON response');
      }
      
      if (data && typeof data.reply === 'string') {
        const botMessage: Message = { role: 'bot', content: data.reply };
        setMessages((prev) => [...prev, botMessage]);
      } else {
        throw new Error('Invalid JSON response format from backend');
      }
    } catch (error) {
      console.error('Fetch error:', error);
      const errorMessage: Message = { role: 'bot', content: 'Fallback: Error sending message.' };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col flex-1 items-center justify-center p-8 bg-zinc-50 dark:bg-black min-h-screen font-sans">
      <main className="flex flex-col w-full max-w-2xl bg-white dark:bg-zinc-900 shadow-xl rounded-2xl overflow-hidden min-h-[600px] h-[80vh]">
        <header className="p-4 bg-zinc-100 dark:bg-zinc-800 border-b border-zinc-200 dark:border-zinc-700">
          <h1 className="text-xl font-bold text-center text-zinc-900 dark:text-zinc-100">AI Chatbot</h1>
        </header>

        <div className="flex-1 p-6 overflow-y-auto space-y-4">
          {messages.length === 0 ? (
            <div className="text-center text-zinc-500 mt-10">
              Start a conversation!
            </div>
          ) : (
            messages.map((msg, index) => (
              <div
                key={index}
                className={`p-4 rounded-2xl max-w-[80%] break-words shadow-sm ${
                  msg.role === 'user' 
                    ? 'ml-auto bg-blue-600 text-white rounded-br-none' 
                    : 'mr-auto bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 rounded-bl-none border border-zinc-200 dark:border-zinc-700'
                }`}
              >
                {msg.role === 'bot' && <span className="font-semibold block mb-1 text-sm text-zinc-500 dark:text-zinc-400">Bot: </span>}
                {msg.role === 'user' && <span className="font-semibold block mb-1 text-sm text-blue-200">You: </span>}
                <div className="whitespace-pre-wrap">{msg.content}</div>
              </div>
            ))
          )}
          {loading && (
            <div className="p-4 mr-auto bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 rounded-2xl rounded-bl-none max-w-[80%] border border-zinc-200 dark:border-zinc-700 shadow-sm flex items-center gap-2">
              <span className="font-semibold text-sm text-zinc-500 dark:text-zinc-400">Bot: </span>
              <div className="flex gap-1">
                <span className="w-2 h-2 bg-zinc-400 rounded-full animate-bounce"></span>
                <span className="w-2 h-2 bg-zinc-400 rounded-full animate-bounce delay-75"></span>
                <span className="w-2 h-2 bg-zinc-400 rounded-full animate-bounce delay-150"></span>
              </div>
            </div>
          )}
        </div>

        <footer className="p-4 bg-zinc-100 dark:bg-zinc-800 border-t border-zinc-200 dark:border-zinc-700">
          <div className="flex gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && sendMessage()}
              placeholder="Type your message..."
              disabled={loading}
              className="flex-1 p-3 rounded-xl border border-zinc-300 dark:border-zinc-600 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-shadow"
            />
            <button
              onClick={sendMessage}
              disabled={loading || !input.trim()}
              className="px-6 py-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold rounded-xl transition-colors shadow-sm"
            >
              Send
            </button>
          </div>
        </footer>
      </main>
    </div>
  );
}
