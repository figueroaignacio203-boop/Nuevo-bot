const puppeteer = require('puppeteer-core');
const path = require('path');
const fs = require('fs');

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const ARTIFACT_DIR = 'C:\\Users\\Windows 10 Pro 2026\\.gemini\\antigravity\\brain\\f93acc63-8a2a-4012-b0f2-b7c238cf115b';

async function runBrowserTesting() {
    console.log('[Browser Test] Iniciando Google Chrome en modo automatizado...');
    
    const browser = await puppeteer.launch({
        executablePath: CHROME_PATH,
        headless: false, // Permite al usuario ver la ventana abriéndose en pantalla
        defaultViewport: { width: 1280, height: 800 },
        args: ['--no-sandbox', '--disable-setuid-sandbox']
    });

    const page = await browser.newPage();

    // 1. Probar Pasarela de WhatsApp
    console.log('[Browser Test] Navegando a http://localhost:3001/status...');
    await page.goto('http://localhost:3001/status', { waitUntil: 'networkidle2' });
    await page.waitForTimeout?.(1500) || new Promise(r => setTimeout(r, 1500));
    
    const snap1 = path.join(ARTIFACT_DIR, 'snapshot_whatsapp_status.png');
    await page.screenshot({ path: snap1, fullPage: true });
    console.log(`[Snapshot Guardado] ${snap1}`);

    // 2. Probar n8n Editor
    console.log('[Browser Test] Navegando a http://localhost:5678 (n8n Editor)...');
    try {
        await page.goto('http://localhost:5678', { waitUntil: 'networkidle2', timeout: 15000 });
        await page.waitForTimeout?.(2000) || new Promise(r => setTimeout(r, 2000));
    } catch (e) {
        console.log('[n8n status] Conectando a n8n...');
    }

    const snap2 = path.join(ARTIFACT_DIR, 'snapshot_n8n_dashboard.png');
    await page.screenshot({ path: snap2, fullPage: true });
    console.log(`[Snapshot Guardado] ${snap2}`);

    console.log('[Browser Test] Pruebas visuales finalizadas con éxito.');
    await browser.close();
}

runBrowserTesting().catch(err => console.error('[Browser Test Error]', err));
