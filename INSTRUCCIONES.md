# 🍕 Guía de Uso: Bot de WhatsApp para Locos x la Pizza con n8n

¡El bot está totalmente instalado, configurado y listo para ser utilizado en tu computadora con Node.js y n8n!

---

## 📁 Archivos Creados en el Proyecto

* [`whatsapp-bridge.js`](file:///c:/Users/Windows%2010%20Pro%202026/Desktop/Ignacio%20Figueroa/Mi%20Nuevo%20Bot/whatsapp-bridge.js): Pasarela de comunicación con WhatsApp (baileys).
* [`session-engine.js`](file:///c:/Users/Windows%2010%20Pro%202026/Desktop/Ignacio%20Figueroa/Mi%20Nuevo%20Bot/session-engine.js): Motor interactivo de máquina de estados que maneja el menú, selección de tamaños, cálculo de precios y carrito.
* [`menu-data.json`](file:///c:/Users/Windows%2010%20Pro%202026/Desktop/Ignacio%20Figueroa/Mi%20Nuevo%20Bot/menu-data.json): Menú completo extraído de tus carteles (4 tamaños, 24 variedades y empanadas al disco).
* [`n8n_pizzeria_workflow.json`](file:///c:/Users/Windows%2010%20Pro%202026/Desktop/Ignacio%20Figueroa/Mi%20Nuevo%20Bot/n8n_pizzeria_workflow.json): Flujo listo para importar en n8n que conecta con Google Sheets.
* [`plantilla_google_sheets.csv`](file:///c:/Users/Windows%2010%20Pro%202026/Desktop/Ignacio%20Figueroa/Mi%20Nuevo%20Bot/plantilla_google_sheets.csv): Plantilla para crear tu hoja de registro en Google Sheets.

---

## 🚀 Pasos para Iniciar el Bot

### Paso 1: Iniciar la Pasarela de WhatsApp
Abre una consola/terminal en esta carpeta y ejecuta:
```bash
cmd /c "npm start"
```
* Aparecerá un **código QR** en la pantalla.
* Abre WhatsApp en el celular que actuará como Bot -> **Dispositivos vinculados** -> **Vincular un dispositivo** y escanea el QR.
* Verás el mensaje: `¡WHATSAPP CONECTADO CORRECTAMENTE CON ÉXITO! 🍕`.

### Paso 2: Iniciar n8n
En otra ventana de terminal en esta misma carpeta, ejecuta:
```bash
cmd /c "npm run n8n"
```
* Abre tu navegador en `http://localhost:5678`.

### Paso 3: Configurar el Flujo en n8n
1. En n8n, ve a **Workflows** -> **Import from File** y selecciona [`n8n_pizzeria_workflow.json`](file:///c:/Users/Windows%2010%20Pro%202026/Desktop/Ignacio%20Figueroa/Mi%20Nuevo%20Bot/n8n_pizzeria_workflow.json).
2. Abre una nueva hoja en **Google Sheets** (puedes importar [`plantilla_google_sheets.csv`](file:///c:/Users/Windows%2010%20Pro%202026/Desktop/Ignacio%20Figueroa/Mi%20Nuevo%20Bot/plantilla_google_sheets.csv)).
3. En n8n, abre el nodo de **Google Sheets**, vincula tu cuenta de Google y selecciona tu planilla.
4. Presiona **Activate** (el interruptor arriba a la derecha en n8n) para activar la escucha de pedidos.

---

## 📱 ¿Cómo Interactúa el Cliente?

1. El cliente envía cualquier mensaje (ejemplo: *"Hola"*).
2. El bot responde con el menú interactivo numerado:
   - **1.** Ver Menú y Precios
   - **2.** Realizar un Pedido (Valida horario de atención)
   - **3.** Ver Carrito
   - **4.** 👨‍🍳 Hablar con la Pizzería (Atención Personalizada)
3. Al presionar **2**, el bot verifica que el local esté abierto y solicita elegir:
   - Tamaños (4p, 8p, 18p Mitad & Mitad, 36p Cuatro Cuartos o Empanadas).
   - Selección de variedades de la lista de 24 sabores.
   - Tipo de entrega (Envío a domicilio o Retiro en local).
   - Dirección si es envío.
4. Al presionar **4**, el bot se pausa automáticamente para que un operador humano pueda responder por el chat. Para reactivar el bot en cualquier momento, el cliente u operador solo debe escribir **BOT** o **0**.
5. Al confirmar el pedido, **n8n** registra automáticamente la orden completa en tu **Google Sheets** y el cliente recibe su comprobante por WhatsApp.
