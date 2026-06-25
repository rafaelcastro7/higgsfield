# Higgsfield Studio - Guía de Instalación y Despliegue (Actualizada)

Esta guía contiene las instrucciones exhaustivas para instalar y desplegar el clon local de **Higgsfield Studio** (generador IA con calidad cinemática estilo Veo3) en un nuevo equipo. Esto incluye toda la infraestructura requerida para orquestar de manera local la generación de modelos visuales, de audio y lenguaje.

## 1. Requisitos del Sistema
- **Sistema Operativo**: Windows 10/11, macOS, o Linux. (Para soporte completo de GPU local y ComfyUI, se requiere Windows o Linux).
- **Node.js**: Versión 18+ (Recomendado v20.x LTS).
- **Gestor de paquetes**: npm (incluido con Node.js).
- **Git**: Para el control de versiones y actualización del repositorio.
- **Hardware**: Para utilizar la generación de video e imágenes cinemáticas mediante IA de forma local, se requiere una GPU NVIDIA con al menos **8GB de VRAM** (recomendado 12GB+ para videos Veo3 a 720p). Memoria RAM del sistema de 16GB mínimo (recomendado 32GB).

---

## 2. Instalación de IAs Locales (Stack de Inteligencia Artificial)

Para operar en modo local sin depender de APIs en la nube (`GEN_ENGINE=local`), el servidor requiere la instalación de dos motores fundamentales.

### A. Ollama (Motor de Lenguaje y Mejora de Prompts)
Ollama actúa como el "director cinemático", tomando las ideas de los usuarios y transformándolas en prompts profesionales y enriquecidos.
1. Descarga el instalador desde [ollama.com](https://ollama.com/) e instálalo.
2. Descarga los modelos de lenguaje necesarios ejecutando en tu terminal:
   - **Modelo Principal (Alta capacidad analítica)**: `ollama run gemma4-fast:latest` (o equivalentemente `llama3`, configurado en `OLLAMA_MODEL`).
   - **Modelo Secundario (Fallback para cuando la GPU esté saturada)**: `ollama run qwen2.5:1.5b` (configurado en `OLLAMA_CPU_MODEL`).
3. El servicio se ejecutará por defecto en `http://localhost:11434`.

### B. ComfyUI / Generation Stack Gateway (Motores de Media)
El gateway en el puerto `7900` se conecta a una instancia de ComfyUI (por defecto en `8188`) o una pasarela equivalente. 

Para que la orquestación funcione, debes descargar los siguientes **modelos (Checkpoints/Safetensors)** y ubicarlos en la carpeta correcta de tu instancia de ComfyUI (`models/checkpoints` o `models/unet` según corresponda):

1. **Generación de Video (Estilo Veo3)**: 
   - **LTX-Video (0.9.6 distilled)**: Fundamental para la generación cinemática de 1280x720 a 121 frames. 
2. **Generación y Edición de Imágenes**: 
   - **RealVisXL V5.0** (o superior): Modelo SDXL base fotorealista para imágenes puras e img2img.
3. **Escalado (Upscaling)**: 
   - **Real-ESRGAN 4x**: Necesario para el módulo de mejora y escalado facial/general.
4. **Música y Audio**: 
   - **Stable Audio Open 1.0**: Para clips musicales.
5. **Visión por Computadora (VLM)**: 
   - **LLaVA**: Integrado idealmente a través de Ollama (`ollama run llava`) para el análisis de inputs de imágenes.

*(Asegúrate de que la API de tu pasarela ComfyUI esté activa y expuesta, ya que el archivo `engines.ts` del servidor consultará dichos modelos).*

---

## 3. Descarga y Configuración del Proyecto

Clona el repositorio en tu máquina local y accede a la carpeta:
```bash
git clone https://github.com/rafaelcastro7/higgsfield-studio.git
cd higgsfield-studio
```

Instala todas las dependencias del proyecto:
```powershell
# 1. Instala las dependencias en la raíz
npm install

# 2. Instala las dependencias del Servidor (Backend Express)
npm --prefix server install

# 3. Instala las dependencias de la Web (Frontend React/Vite)
npm --prefix web install

# 4. Opcional: Para correr pruebas E2E (Playwright)
npm run e2e:install
```

### Configuración de Variables de Entorno (`.env`)
En la carpeta raíz del proyecto, crea un archivo `.env`. Este archivo determina qué modelos locales seleccionará el servidor y en qué puertos se comunicará:
```env
PORT=8787
GEN_ENGINE=local
GATEWAY_URL=http://localhost:7900
OLLAMA_URL=http://localhost:11434
OLLAMA_MODEL=gemma4-fast:latest
OLLAMA_CPU_MODEL=qwen2.5:1.5b
SPEAK_ENGINE=ffmpeg-sapi
MAX_CONCURRENT_JOBS=1
```

---

## 4. Ejecución del Proyecto

**Opción A: Ejecución sin GPU (Modo Pruebas / Desarrollo Determinista)**
Ideal para testear la UI rápidamente, compilar o ejecutar en ordenadores sin GPU Nvidia.
```powershell
./start-stack.ps1 -NoGpu
```
*(Esto utiliza `GEN_ENGINE=placeholder` para generar mockups de SVGs instantáneos).*

**Opción B: Ejecución Completa con GPU Local (Producción/Uso Real)**
Garantiza que Ollama y tu Gateway de ComfyUI se estén ejecutando primero en sus respectivos puertos.
```powershell
./start-stack.ps1
```

**Accesos:**
- **Frontend (Interfaz de Usuario)**: `http://localhost:5173`
- **Backend (API)**: `http://localhost:8787`

---

## 5. Quality Gates y Despliegue en Vercel
Antes de hacer commits, verifica la estabilidad con:
```powershell
npm run ci
```
Si deseas verificar que todo funcione visualmente en un navegador Chromium:
```powershell
npm run e2e:headed
```

**Despliegue Continuo (CI/CD)**:
El repositorio ya posee un workflow integrado en `.github/workflows/ci.yml`. Al pushear a la rama `main` o `master`, tu instancia frontend puede auto-desplegarse. Sólo debes configurar los siguientes Secrets en GitHub:
- `VERCEL_TOKEN`
- `VERCEL_ORG_ID`
- `VERCEL_PROJECT_ID`
