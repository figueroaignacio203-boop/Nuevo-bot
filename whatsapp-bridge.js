const { 
    default: makeWASocket, 
    useMultiFileAuthState, 
    DisconnectReason, 
    fetchLatestBaileysVersion 
} = require('@whiskeysockets/baileys');
const express = require('express');
const qrcode = require('qrcode-terminal');
const axios = require('axios');
const pino = require('pino');
const { processMessage } = require('./session-engine');

const app = express();
app.use(express.json());

const PORT = process.env.PORT || 3001;
const N8N_WEBHOOK_URL = process.env.N8N_WEBHOOK_URL || 'http://localhost:5678/webhook/whatsapp';

let sock = null;
let isConnected = false;
let qrCode = null;

async function connectToWhatsApp() {
    const { state, saveCreds } = await useMultiFileAuthState('baileys_auth_info');
    const { version } = await fetchLatestBaileysVersion();

    sock = makeWASocket({
        version,
        auth: state,
        logger: pino({ level: 'silent' }),
        printQRInTerminal: false
    });

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('connection.update', (update) => {
        const { connection, lastDisconnect, qr } = update;

        if (qr) {
            qrCode = qr;
            console.log('\n==================================================');
            console.log('  ESCANEA ESTE CÓDIGO QR CON TU WHATSAPP (BOT)');
            console.log('==================================================\n');
            qrcode.generate(qr, { small: true });
        }

        if (connection === 'close') {
            isConnected = false;
            const shouldReconnect = (lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut);
            console.log(`[WhatsApp Bridge] Conexión cerrada. Razon: ${lastDisconnect?.error}. Reconectando: ${shouldReconnect}`);
            if (shouldReconnect) {
                setTimeout(connectToWhatsApp, 3000);
            }
        } else if (connection === 'open') {
            isConnected = true;
            qrCode = null;
            console.log('\n==================================================');
            console.log('  ¡WHATSAPP CONECTADO CORRECTAMENTE CON ÉXITO! 🍕');
            console.log('==================================================\n');
        }
    });

    sock.ev.on('messages.upsert', async (m) => {
        if (m.type !== 'notify') return;

        for (const msg of m.messages) {
            if (msg.key.fromMe) continue;
            const jid = msg.key.remoteJid;
            if (!jid || jid.endsWith('@g.us')) continue;

            const textMessage = msg.message?.conversation || 
                              msg.message?.extendedTextMessage?.text || 
                              msg.message?.buttonsResponseMessage?.selectedButtonId ||
                              msg.message?.listResponseMessage?.singleSelectReply?.selectedRowId || '';

            if (!textMessage.trim()) continue;

            const senderPhone = jid.split('@')[0];
            const senderName = msg.pushName || 'Cliente';

            console.log(`[Mensaje Recibido] De: ${senderName} (${senderPhone}): "${textMessage}"`);

            // Procesar mensaje con el motor de máquina de estados
            const botResult = processMessage(senderPhone, senderName, textMessage);

            if (botResult && botResult.reply) {
                await sendWhatsAppMessage(senderPhone, botResult.reply);
            }

            // Si el pedido se completó, notificar a n8n para registrarlo en Google Sheets / Notificaciones
            if (botResult && botResult.completedOrder) {
                console.log(`[Pedido Completado] Guardando en n8n / Google Sheets...`, botResult.completedOrder);
                try {
                    await axios.post(N8N_WEBHOOK_URL, botResult.completedOrder, { timeout: 10000 });
                } catch (err) {
                    console.error(`[N8N Notificación Error] No se pudo enviar pedido a n8n:`, err.message);
                }
            }
        }
    });
}

async function sendWhatsAppMessage(to, message) {
    if (!sock || !isConnected) {
        throw new Error('WhatsApp no está conectado.');
    }

    let jid = to;
    if (!jid.includes('@s.whatsapp.net')) {
        // Limpiar caracteres no numéricos
        const cleanNumber = to.replace(/\D/g, '');
        jid = `${cleanNumber}@s.whatsapp.net`;
    }

    await sock.sendMessage(jid, { text: message });
    console.log(`[Mensaje Enviado] A ${to}: "${message.replace(/\n/g, ' ')}"`);
    return { success: true, to, message };
}

// REST API Endpoints para n8n
app.post('/send-message', async (req, res) => {
    try {
        const { to, message } = req.body;
        if (!to || !message) {
            return res.status(400).json({ error: 'Parámetros "to" y "message" son requeridos.' });
        }
        const result = await sendWhatsAppMessage(to, message);
        res.json(result);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/status', (req, res) => {
    res.json({
        connected: isConnected,
        qr: qrCode ? 'Disponible en consola' : null,
        user: sock?.user || null
    });
});

app.listen(PORT, () => {
    console.log(`\n==================================================`);
    console.log(`  PASARELA DE WHATSAPP INICIADA EN PORT: ${PORT}`);
    console.log(`  Webhook destino de n8n: ${N8N_WEBHOOK_URL}`);
    console.log(`==================================================\n`);
    connectToWhatsApp();
});
