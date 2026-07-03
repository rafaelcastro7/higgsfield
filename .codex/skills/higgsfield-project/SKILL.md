# Higgsfield Project - Agentic MoA Skills

Este skill context ha sido desarrollado y actualizado para orquestar un Enjambre Adversario (Mixture of Agents) en el ecosistema local de Higgsfield.

## Arquitectura del Enjambre Adversario

Cuando se audite o se programe en Higgsfield, no confíes en un solo modelo. Utiliza la arquitectura MoA configurada en el orquestador:

1. **qwen2.5-coder:7b (El Arquitecto)**
   - **Rol:** Diseñador inicial de soluciones de código y parches de escalabilidad.
   - **Fuerza:** Alto throughput para lectura de archivos grandes y scaffolding de TypeScript.

2. **gemma4-think:latest (El Crítico Adversario)**
   - **Rol:** Red neuronal de escrutinio despiadado. Su función es romper los supuestos del Arquitecto.
   - **Fuerza:** Capacidad de razonamiento profundo (deep reasoning). Especialista en cuellos de botella de VRAM, concurrencia de Node.js, fallos de race conditions (media.ts) y single-node locking.

3. **ornith-9b:latest (El Ingeniero Ejecutor)**
   - **Rol:** Integrador final. Toma las demandas implacables del Crítico y redacta el código estricto y limpio listo para inyección.
   - **Fuerza:** Alta precisión en generación de sintaxis y adaptación al ecosistema local de la Agencia.

## Mandatos del Repositorio

- **Calidad Cloud-Native:** Toda funcionalidad nueva debe igualar el estándar de SaaS (Runway/Midjourney).
- **Resiliencia Local:** Los scripts deben manejar gracefully los cuellos de botella de VRAM de la GPU (GTX 1070, 8GB) usando el Job Queue persistente propuesto en el `HERMES_AUDIT_REPORT.md`.
- **Evolución Continua:** El script `hermes_adversarial_moa.py` gestiona la iteración autónoma del enjambre.

Al invocar herramientas sobre este repositorio, asume que el enjambre adversario está auditando en background. Las revisiones de PRs y los refactors de código masivos DEBEN pasar por el filtro de `gemma4-think`.
