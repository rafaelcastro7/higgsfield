# Higgsfield Studio - Guía de Instalación y Despliegue

Esta guía contiene las instrucciones detalladas para instalar y desplegar el clon local de **Higgsfield Studio** (generador IA con calidad cinemática estilo Veo3) en un nuevo equipo. 

## Requisitos del Sistema
- **Sistema Operativo**: Windows 10/11, macOS, o Linux. (Para soporte completo de GPU local se recomienda Windows o Linux).
- **Node.js**: Versión 18+ (Recomendado v20.x).
- **Gestor de paquetes**: npm (incluido con Node.js).
- **Git**: Para el control de versiones y actualización del repositorio.
- **Hardware**: Para utilizar la generación de video e imágenes cinemáticas mediante IA de forma local, se requiere una GPU NVIDIA con al menos **8GB de VRAM** (recomendado 12GB+ para calidad Veo3).

## Dependencias Externas (Stack de Inteligencia Artificial)
Para que el motor de IA funcione (modo `GEN_ENGINE=local`), debes tener instalados e iniciados los siguientes servicios en el mismo equipo:

1. **Ollama** (Procesamiento de LLM y Mejora de Prompts):
   - Descárgalo e instálalo desde [ollama.com](https://ollama.com/).
   - Modelos requeridos que debes descargar ejecutando en tu terminal:
     - `ollama run gemma4-fast:latest` (o el modelo principal configurado en `OLLAMA_MODEL`).
     - `ollama run qwen2.5:1.5b` (fallback rápido configurado en `OLLAMA_CPU_MODEL`).
   - Se ejecutará por defecto en el puerto `11434`.

2. **ComfyUI / Generation Stack Gateway** (Procesamiento de Video, Imágenes, Audio, 3D):
   - Es el backend gráfico necesario para ejecutar los modelos LTX-Video, RealVisXL, etc.
   - Debe ejecutarse y exponer su API en el puerto `7900` o el configurado en la variable `GATEWAY_URL`.

## Instalación del Proyecto
Clona el repositorio en tu máquina local y accede a la carpeta:
```bash
git clone https://github.com/rafaelcastro7/higgsfield-studio.git
cd higgsfield-studio
```

Instala todas las dependencias del proyecto utilizando los siguientes comandos:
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

## Configuración (Variables de Entorno)
Crea un archivo `.env` en la raíz (opcional, los valores por defecto funcionarán si mantienes los puertos sugeridos):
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

## Ejecución del Proyecto

**Opción A: Ejecución sin GPU (Modo Pruebas / Desarrollo Determinista)**
Ideal para testear la UI rápidamente sin sobrecargar la tarjeta gráfica.
```powershell
./start-stack.ps1 -NoGpu
```
*(Esto utiliza `GEN_ENGINE=placeholder` para generar los contenidos simulados al instante).*

**Opción B: Ejecución Completa con GPU Local (Producción/Uso Real)**
Garantiza que Ollama y el Generation Gateway (ComfyUI) estén ejecutándose primero.
```powershell
./start-stack.ps1
```

El acceso será:
- **Frontend de Usuario (Web)**: `http://localhost:5173`
- **Backend (API BFF)**: `http://localhost:8787`

## Validaciones y Quality Gates
Antes de un despliegue a producción, verifica la estabilidad con:
```powershell
npm run ci
```
Si deseas verificar que todo funcione visualmente en un navegador:
```powershell
npm run e2e:headed
```

## Despliegue en Vercel
El repositorio está integrado con GitHub Actions (`.github/workflows/ci.yml`). Si empujas cambios a `main` o `master`, se desplegará automáticamente.
Para ello, configura los siguientes Secrets en tu repositorio de GitHub:
- `VERCEL_TOKEN`
- `VERCEL_ORG_ID`
- `VERCEL_PROJECT_ID`

---
*Esta guía garantiza que tanto un usuario desarrollador como un agente de IA autónomo dispongan del contexto completo para arrancar, testear y desplegar el estudio creativo higgsfield-studio con éxito.*
