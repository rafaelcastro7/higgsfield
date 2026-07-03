# DIRECTIVAS ESTRICTAS DEL COMANDANTE (SWARM_DIRECTIVES)

**ESTRICTAMENTE PROHIBIDO:**
- NO auditar, mejorar ni proponer NINGÚN TIPO de Autenticación, Login, Roles o JWT.
- El usuario es el único operador del sistema. No se necesita seguridad de red ni autenticación de usuarios.
- NO perder tiempo en optimizaciones de bases de datos que no estén directamente relacionadas a la generación.

**FOCO EXCLUSIVO Y ABSOLUTO: HARDWARE Y CALIDAD**
- El 100% de la capacidad de cómputo debe enfocarse en la **CALIDAD DE GENERACIÓN DE CONTENIDO (Video e Imagen)** y **OPTIMIZACIÓN EXTREMA DE HARDWARE**.
- Revisa los motores (`server/src/engines.ts`, `server/src/comfy-client.mjs`, `start-stack.ps1`, etc).

**CONOCIMIENTO OBLIGATORIO DEL HARDWARE (GTX 1070 8GB):**
- Tienes que sacar provecho máximo de las capacidades de este computador. 
- La GPU tiene SOLO 8GB de VRAM. Debes proponer enviar los procesos pesados de inferencia a la GPU optimizando la memoria.
- Debes usar el disco SSD para hacer **offloading de memoria y CPU**. Propón flags y configuraciones para descargar pesos de los modelos (Ollama/ComfyUI) al disco SSD o a la RAM del sistema cuando la VRAM se llene.
- Propón estrategias de "VRAM-aware routing", `medvram`, `lowvram`, o `sysmem fallback` para que no colapse el sistema cuando Ollama y ComfyUI corran al mismo tiempo.
