const puppeteer = require('puppeteer');
const fs = require('fs');
const path = require('path');

const URL = 'https://wc.mlritcie.in/';
const DATA_DIR = path.join(__dirname, '../data');
const OUTPUT_FILE = path.join(DATA_DIR, 'websiteData.json');

async function scrapeWebsite() {
  let browser;
  try {
    console.log(`Starting extraction pipeline for: ${URL} using Puppeteer`);
    
    // 1. Launch Browser
    browser = await puppeteer.launch({ headless: true });
    const page = await browser.newPage();
    
    // 2. Navigate to URL
    console.log('Navigating to URL...');
    await page.goto(URL, { waitUntil: 'networkidle0' });
    
    console.log('Extracting data...');
    // 3 & 4. Extract, Clean, and Structure Data from rendered DOM
    const structuredData = await page.evaluate(() => {
      // Remove unwanted noise elements to ensure clean extraction
      const noise = document.querySelectorAll('nav, footer, header, .navbar, .menu, button, .nav-links, .nav-item, svg, path, a');
      noise.forEach(n => n.remove());

      const elements = document.querySelectorAll('h1, h2, h3, p');
      const data = [];
      const seenContent = new Set();
      let idCounter = 1;

      elements.forEach((el) => {
        const tag = el.tagName.toLowerCase();
        let type = 'paragraph';
        if (['h1', 'h2', 'h3'].includes(tag)) {
          type = 'heading';
        }
        
        let content = el.innerText || el.textContent;
        if (!content) return;
        
        // Normalize spacing
        content = content.replace(/\s+/g, ' ').trim();
        
        // Strict filtering
        if (content.length >= 20 && !seenContent.has(content)) {
          seenContent.add(content);
          data.push({
            id: idCounter++,
            type,
            content
          });
        }
      });
      return data;
    });

    if (structuredData.length === 0) {
      console.warn("Warning: No data extracted. Please check the selectors or page content.");
    }
    
    // 5. Save Output
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    
    fs.writeFileSync(OUTPUT_FILE, JSON.stringify(structuredData, null, 2), 'utf-8');
    
    console.log(`Successfully extracted ${structuredData.length} items.`);
    console.log(`Data saved to: ${OUTPUT_FILE}`);
    console.log('\nSample extracted data:');
    console.log(JSON.stringify(structuredData.slice(0, 3), null, 2));
    
  } catch (error) {
    console.error('Error during scraping pipeline execution:', error.message);
  } finally {
    if (browser) {
      console.log('Closing browser...');
      await browser.close();
    }
  }
}

scrapeWebsite();
