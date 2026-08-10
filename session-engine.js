const fs = require('fs');
const path = require('path');

const MENU = require('./menu-data.json');
const SESSIONS_FILE = path.join(__dirname, 'sessions.json');

function loadSessions() {
    if (!fs.existsSync(SESSIONS_FILE)) {
        return {};
    }
    try {
        return JSON.parse(fs.readFileSync(SESSIONS_FILE, 'utf8'));
    } catch {
        return {};
    }
}

function saveSessions(sessions) {
    fs.writeFileSync(SESSIONS_FILE, JSON.stringify(sessions, null, 2), 'utf8');
}

function getSession(phone, name) {
    const sessions = loadSessions();
    if (!sessions[phone]) {
        sessions[phone] = {
            phone,
            name: name || 'Cliente',
            state: 'WELCOME',
            cart: [],
            tempItem: {},
            address: '',
            deliveryType: '',
            lastUpdated: new Date().toISOString()
        };
        saveSessions(sessions);
    }
    return sessions[phone];
}

function updateSession(phone, updateData) {
    const sessions = loadSessions();
    if (sessions[phone]) {
        sessions[phone] = { ...sessions[phone], ...updateData, lastUpdated: new Date().toISOString() };
        saveSessions(sessions);
    }
    return sessions[phone];
}

function resetSession(phone) {
    return updateSession(phone, {
        state: 'WELCOME',
        cart: [],
        tempItem: {},
        address: '',
        deliveryType: ''
    });
}

function formatMenuText() {
    let text = `🍕 *LOCOS X LA PIZZA* 🍕\n`;
    text += `📞 Envíos: 3855 35 18 28\n\n`;
    text += `📐 *NUESTROS TAMAÑOS:*\n`;
    text += `▪ 4 Porciones (25x25 cm) - 1 Variedad\n`;
    text += `▪ 8 Porciones (30 cm) - Hasta 2 Variedades\n`;
    text += `▪ 18 Porciones (50x25 cm) - Hasta 2 Variedades (Mitad & Mitad)\n`;
    text += `▪ 36 Porciones (50x50 cm) - Hasta 4 Variedades (Cuatro Cuartos)\n\n`;
    text += `📋 *VARIEDADES Y PRECIOS (4P / 8P / 18P / 36P):*\n`;

    MENU.varieties.forEach((v, idx) => {
        text += `${idx + 1}. *${v.name}*: $${v.price_4p.toLocaleString()} / $${v.price_8p.toLocaleString()} / $${v.price_18p.toLocaleString()} / $${v.price_36p.toLocaleString()}\n`;
    });

    text += `\n🥟 *EMPANADAS AL DISCO:*\n`;
    text += `▪ Carne cortada a cuchillo / Pollo ahumado\n`;
    return text;
}

function formatCartSummary(cart) {
    if (!cart || cart.length === 0) return '🛒 Tu carrito está vacío.';
    
    let summary = `🛒 *RESUMEN DE TU PEDIDO:*\n\n`;
    let total = 0;
    
    cart.forEach((item, idx) => {
        summary += `${idx + 1}. ${item.description} - *$${item.price.toLocaleString()}*\n`;
        total += item.price;
    });
    
    summary += `\n💰 *TOTAL ESTIMADO:* *$${total.toLocaleString()}*`;
    return summary;
}

function isStoreOpen() {
    // Configuración de horario de atención: Martes a Domingo de 19:30 a 00:30 hs.
    // Cambiar a 'true' para ignorar horario durante pruebas.
    const FORCE_ALWAYS_OPEN = true; 
    if (FORCE_ALWAYS_OPEN) return true;

    const now = new Date();
    const day = now.getDay(); // 0 = Domingo, 1 = Lunes
    const hour = now.getHours();
    const minutes = now.getMinutes();
    const timeInMinutes = hour * 60 + minutes;

    // Lunes cerrado
    if (day === 1) return false;

    // 19:30 hs (1170 min) a 00:30 hs (30 min)
    const openTime = 19 * 60 + 30; // 1170
    const closeTime = 0 * 60 + 30; // 30 (madrugada)

    return timeInMinutes >= openTime || timeInMinutes <= closeTime;
}

function processMessage(phone, name, body) {
    const input = body.trim();
    const session = getSession(phone, name);
    const state = session.state;

    // Si el cliente está en modo atención humana
    if (state === 'HUMAN_HANDOFF') {
        if (input.toLowerCase() === 'bot' || input.toLowerCase() === 'inicio' || input.toLowerCase() === '0') {
            resetSession(phone);
            return { reply: `🤖 *Bot reactivado.*\n\n` + getWelcomeMessage(name) };
        }
        // No responder nada para dejar que el operador responda en WhatsApp directamente
        return null; 
    }

    // Comando global para reiniciar
    if (input.toLowerCase() === 'cancelar' || input.toLowerCase() === 'inicio' || input.toLowerCase() === '0') {
        resetSession(phone);
        return {
            reply: `🔄 Pedido cancelado.\n\n` + getWelcomeMessage(name)
        };
    }

    switch (state) {
        case 'WELCOME':
            if (input === '1') {
                return { reply: formatMenuText() + `\n\nResponde *2* para comenzar a armar tu pedido o *0* para volver.` };
            } else if (input === '2') {
                if (!isStoreOpen()) {
                    return {
                        reply: `🕒 *LOCAL CERRADO*\n\n` +
                               `¡Hola ${name}! En este momento *Locos x la Pizza* se encuentra cerrado.\n\n` +
                               `⏰ *Nuestro Horario de Atención:*\n` +
                               `Martes a Domingo: 19:30 hs a 00:30 hs.\nLunes: Cerrado.\n\n` +
                               `¡Te esperamos en nuestro horario habitual! 🍕`
                    };
                }
                updateSession(phone, { state: 'SELECT_SIZE' });
                return {
                    reply: `📐 *ELIGE EL TAMAÑO DE TU PIZZA:*\n\n` +
                           `1. 4 Porciones (25x25cm - 1 variedad)\n` +
                           `2. 8 Porciones (30cm - hasta 2 variedades)\n` +
                           `3. 18 Porciones (50x25cm - Mitad & Mitad)\n` +
                           `4. 36 Porciones (50x50cm - Cuatro Cuartos)\n` +
                           `5. 🥟 Empanadas al Disco\n\n` +
                           `Responde con el número de tu opción (1-5):`
                };
            } else if (input === '3') {
                return { reply: formatCartSummary(session.cart) + `\n\nResponde *2* para agregar más o *0* para el menú principal.` };
            } else if (input === '4') {
                updateSession(phone, { state: 'HUMAN_HANDOFF' });
                return {
                    reply: `👨‍🍳 *ATENCIÓN PERSONALIZADA*\n\n` +
                           `Hemos pausado el asistente automático. Un integrante de la pizzería te atenderá por este chat a la brevedad.\n\n` +
                           `_(Para reactivar el bot en cualquier momento, responde *BOT* o *0*)_`
                };
            } else {
                return { reply: getWelcomeMessage(name) };
            }

        case 'SELECT_SIZE':
            if (input === '1') {
                updateSession(phone, { state: 'SELECT_VARIETY', tempItem: { size: '4p', sizeName: '4 Porciones', maxVars: 1, vars: [] } });
                return { reply: getVarietyListMessage('Selecciona la variedad para tu pizza de 4 porciones:') };
            } else if (input === '2') {
                updateSession(phone, { state: 'ASK_MIX_8P' });
                return {
                    reply: `🍕 *PIZZA DE 8 PORCIONES:*\n\n` +
                           `1. De una sola variedad (Entera)\n` +
                           `2. Mitad & Mitad (2 variedades distintas)\n\n` +
                           `Selecciona 1 o 2:`
                };
            } else if (input === '3') {
                updateSession(phone, { state: 'SELECT_VARIETY', tempItem: { size: '18p', sizeName: '18 Porciones (Mitad & Mitad)', maxVars: 2, vars: [] } });
                return { reply: getVarietyListMessage('Selecciona la PRIMERA variedad para tu pizza de 18 porciones:') };
            } else if (input === '4') {
                updateSession(phone, { state: 'SELECT_VARIETY', tempItem: { size: '36p', sizeName: '36 Porciones (Cuatro Cuartos)', maxVars: 4, vars: [] } });
                return { reply: getVarietyListMessage('Selecciona la PRIMERA variedad para tu pizza de 36 porciones:') };
            } else if (input === '5') {
                updateSession(phone, { state: 'SELECT_EMPANADA_FLAVOR' });
                return {
                    reply: `🥟 *EMPANADAS AL DISCO:*\n\n` +
                           `1. Carne cortada a cuchillo ($1.800 c/u)\n` +
                           `2. Pollo ahumado ($1.800 c/u)\n\n` +
                           `Selecciona el sabor (1 o 2):`
                };
            } else {
                return { reply: `⚠️ Opción no válida. Por favor responde con un número del 1 al 5.` };
            }

        case 'ASK_MIX_8P':
            if (input === '1') {
                updateSession(phone, { state: 'SELECT_VARIETY', tempItem: { size: '8p', sizeName: '8 Porciones Entera', maxVars: 1, vars: [] } });
                return { reply: getVarietyListMessage('Selecciona la variedad para tu pizza de 8 porciones:') };
            } else if (input === '2') {
                updateSession(phone, { state: 'SELECT_VARIETY', tempItem: { size: '8p', sizeName: '8 Porciones Mitad & Mitad', maxVars: 2, vars: [] } });
                return { reply: getVarietyListMessage('Selecciona la PRIMERA variedad:') };
            } else {
                return { reply: `⚠️ Por favor responde 1 o 2.` };
            }

        case 'SELECT_VARIETY':
            const varIdx = parseInt(input) - 1;
            if (isNaN(varIdx) || varIdx < 0 || varIdx >= MENU.varieties.length) {
                return { reply: `⚠️ Número de variedad no válido. Elige un número del 1 al ${MENU.varieties.length}.` };
            }

            const chosenVar = MENU.varieties[varIdx];
            const tempItem = session.tempItem;
            tempItem.vars.push(chosenVar);

            if (tempItem.vars.length < tempItem.maxVars) {
                updateSession(phone, { tempItem });
                const nextNum = tempItem.vars.length + 1;
                return { reply: `✅ Variante ${tempItem.vars.length} elegida: *${chosenVar.name}*.\n\n` + getVarietyListMessage(`Ahora selecciona la variedad #${nextNum}:`) };
            } else {
                // Pizza completa, calcular precio
                const priceProp = `price_${tempItem.size}`;
                // Si es combinada, promediar precios de variedades elegidas
                const totalPrice = Math.round(tempItem.vars.reduce((sum, v) => sum + v[priceProp], 0) / tempItem.vars.length);
                const varNames = tempItem.vars.map(v => v.name).join(' + ');
                const itemDescription = `Pizza ${tempItem.sizeName} (${varNames})`;

                const newCart = [...session.cart, { description: itemDescription, price: totalPrice }];
                updateSession(phone, { state: 'CART_MENU', cart: newCart, tempItem: {} });

                return {
                    reply: `✅ *¡PIZZA AGREGADA AL CARRITO!*\n` +
                           `🍕 ${itemDescription} - *$${totalPrice.toLocaleString()}*\n\n` +
                           formatCartSummary(newCart) + `\n\n` +
                           `¿Qué deseas hacer ahora?\n` +
                           `1. ➕ Agregar otra pizza o empanadas\n` +
                           `2. ✅ Finalizar y confirmar pedido\n` +
                           `0. ❌ Cancelar pedido`
                };
            }

        case 'SELECT_EMPANADA_FLAVOR':
            let empFlavor = '';
            if (input === '1') empFlavor = 'Carne Cortada a Cuchillo';
            else if (input === '2') empFlavor = 'Pollo Ahumado';
            else return { reply: `⚠️ Selecciona 1 (Carne) o 2 (Pollo).` };

            updateSession(phone, { state: 'SELECT_EMPANADA_QTY', tempItem: { flavor: empFlavor } });
            return { reply: `🥟 Seleccionaste: *Empanadas de ${empFlavor}* ($1.800 c/u).\n\nEscribe la cantidad que deseas ordenar (ejemplo: 6 o 12):` };

        case 'SELECT_EMPANADA_QTY':
            const qty = parseInt(input);
            if (isNaN(qty) || qty <= 0) {
                return { reply: `⚠️ Por favor ingresa una cantidad numérica válida (ejemplo: 6).` };
            }
            const empUnitPrice = 1800;
            const empTotalPrice = qty * empUnitPrice;
            const empDesc = `${qty} Empanadas de ${session.tempItem.flavor}`;

            const updatedCart = [...session.cart, { description: empDesc, price: empTotalPrice }];
            updateSession(phone, { state: 'CART_MENU', cart: updatedCart, tempItem: {} });

            return {
                reply: `✅ *¡EMPANADAS AGREGADAS AL CARRITO!*\n` +
                       `🥟 ${empDesc} - *$${empTotalPrice.toLocaleString()}*\n\n` +
                       formatCartSummary(updatedCart) + `\n\n` +
                       `¿Qué deseas hacer ahora?\n` +
                       `1. ➕ Agregar otra pizza o empanadas\n` +
                       `2. ✅ Finalizar y confirmar pedido\n` +
                       `0. ❌ Cancelar pedido`
            };

        case 'CART_MENU':
            if (input === '1') {
                updateSession(phone, { state: 'SELECT_SIZE' });
                return {
                    reply: `📐 *ELIGE EL SIGUIENTE ITEM:*\n\n` +
                           `1. 4 Porciones\n2. 8 Porciones\n3. 18 Porciones\n4. 36 Porciones\n5. Empanadas\n`
                };
            } else if (input === '2') {
                if (!session.cart || session.cart.length === 0) {
                    updateSession(phone, { state: 'WELCOME' });
                    return { reply: `Tu carrito está vacío. Responde *2* para iniciar un nuevo pedido.` };
                }
                updateSession(phone, { state: 'SELECT_DELIVERY' });
                return {
                    reply: formatCartSummary(session.cart) + `\n\n` +
                           `🛵 *¿CÓMO DESEAS RECIBIR TU PEDIDO?*\n\n` +
                           `1. Envío a domicilio 🛵\n` +
                           `2. Retiro en local 🏪\n\n` +
                           `Responde 1 o 2:`
                };
            } else {
                return { reply: `⚠️ Responde 1 para agregar más items o 2 para finalizar.` };
            }

        case 'SELECT_DELIVERY':
            if (input === '1') {
                updateSession(phone, { state: 'ASK_ADDRESS', deliveryType: 'Envío a domicilio' });
                return { reply: `🛵 *ENVÍO A DOMICILIO*\n\nPor favor escribe la *dirección completa de entrega* (Calle, número y barrio):` };
            } else if (input === '2') {
                updateSession(phone, { state: 'CONFIRM_ORDER', deliveryType: 'Retiro en local', address: 'Retiro en Local' });
                return formatOrderFinalConfirmation(session, 'Retiro en local', 'Retiro en Local');
            } else {
                return { reply: `⚠️ Por favor responde 1 (Envío) o 2 (Retiro en local).` };
            }

        case 'ASK_ADDRESS':
            if (input.length < 4) {
                return { reply: `⚠️ Por favor escribe una dirección válida con calle y número.` };
            }
            updateSession(phone, { state: 'CONFIRM_ORDER', address: input });
            return formatOrderFinalConfirmation(session, session.deliveryType, input);

        case 'CONFIRM_ORDER':
            if (input === '1') {
                const total = session.cart.reduce((sum, item) => sum + item.price, 0);
                const orderData = {
                    date: new Date().toLocaleString('es-AR'),
                    phone,
                    name: session.name,
                    items: session.cart.map(i => i.description).join(' | '),
                    total,
                    deliveryType: session.deliveryType,
                    address: session.address,
                    status: 'PENDIENTE'
                };

                // Limpiar sesión del cliente
                resetSession(phone);

                return {
                    reply: `🎉 *¡TU PEDIDO FUE REGISTRADO CON ÉXITO!* 🎉\n\n` +
                           `📋 *Detalle:* ${orderData.items}\n` +
                           `💰 *Total:* $${total.toLocaleString()}\n` +
                           `🛵 *Entrega:* ${orderData.deliveryType} (${orderData.address})\n\n` +
                           `En breve la pizzería confirmará tu pedido. ¡Muchas gracias por elegir *Locos x la Pizza*! 🍕`,
                    completedOrder: orderData
                };
            } else if (input === '2') {
                resetSession(phone);
                return { reply: `❌ Pedido cancelado.\n\n` + getWelcomeMessage(name) };
            } else {
                return { reply: `⚠️ Responde *1* para confirmar el pedido o *2* para cancelarlo.` };
            }

        default:
            resetSession(phone);
            return { reply: getWelcomeMessage(name) };
    }
}

function getWelcomeMessage(name) {
    return `👋 ¡Hola ${name}! Bienvenido a *LOCOS X LA PIZZA* 🍕\n\n` +
           `¿Cómo te podemos ayudar hoy?\n\n` +
           `1. 📜 Ver Menú y Precios\n` +
           `2. 🍕 Realizar un Pedido\n` +
           `3. 🛒 Ver Carrito Actual\n` +
           `4. 👨‍🍳 Hablar con la Pizzería (Atención Personal)\n\n` +
           `Responde con el número de tu opción (1-4).`;
}

function getVarietyListMessage(title) {
    let msg = `🍕 *${title}*\n\n`;
    MENU.varieties.forEach((v, idx) => {
        msg += `${idx + 1}. ${v.name}\n`;
    });
    msg += `\nResponde con el número de la variedad (1-${MENU.varieties.length}):`;
    return msg;
}

function formatOrderFinalConfirmation(session, deliveryType, address) {
    const total = session.cart.reduce((sum, item) => sum + item.price, 0);
    return {
        reply: `📝 *CONFIRMACIÓN FINAL DE PEDIDO:*\n\n` +
               `👤 *Cliente:* ${session.name} (${session.phone})\n` +
               `🛵 *Tipo:* ${deliveryType}\n` +
               `📍 *Dirección:* ${address}\n\n` +
               formatCartSummary(session.cart) + `\n\n` +
               `¿Deseas confirmar y enviar el pedido a la pizzería?\n\n` +
               `1. ✅ SÍ, CONFIRMAR PEDIDO\n` +
               `2. ❌ CANCELAR Y SALIR`
    };
}

module.exports = {
    processMessage,
    resetSession,
    formatMenuText
};
