const PDFDocument = require('pdfkit');
const fs = require('fs');

const doc = new PDFDocument();
doc.pipe(fs.createWriteStream('../data/chatbot-convos.pdf'));

// We need >50 chunks, with chunkSize of 500 characters and overlap of 100.
// 50 * (500 - 100) = 20,000 characters to be safe. We'll generate a long string.

const phrase = "This is a dummy sentence used to simulate a chatbot conversation about MLRIT. Student: What is the fee structure? Bot: The fee structure varies by department. Please check the website. Student: How do I apply? Bot: You can apply online through the admission portal. Student: Are there any scholarships available? Bot: Yes, we offer merit-based and sports scholarships. Please contact the admin office for details. ";

let content = "";
for (let i = 0; i < 150; i++) {
    content += `Conversation ${i}: ` + phrase + "\n";
}

doc.text(content);
doc.end();

console.log("Dummy PDF created at ../data/chatbot-convos.pdf");
