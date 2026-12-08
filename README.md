# Recibos de Renta App

Aplicación web ligera (100% compatible con **GitHub Pages**) para emitir recibos mensuales de pago de renta en **PDF** o **imagen PNG** (listos para enviar por WhatsApp), llevando un estado de cuenta claro mes con mes y una bitácora de entrega para aclaraciones.

## Características principales

- **Sin servidores ni bases de datos externas:** funciona en el navegador y se sincroniza directamente con un **repositorio privado en GitHub** para usarla indistintamente desde tu laptop o la computadora de la casa.
- **Estado de cuenta integrado en cada recibo:** muestra de forma objetiva los meses pagados (desde el mes inicial configurado, ej. mayo 2026), la fecha real en que se pagó cada uno y qué mes(es) siguen pendientes a la fecha de cobro (ej. día 1 de cada mes).
- **Carga rápida de meses anteriores:** genera en un solo paso todos los recibos ya pagados desde mayo en adelante con sus fechas reales y folios consecutivos (`REC-2026-001`, etc.).
- **Exportación dual (PNG + PDF) y descarga conjunta:** descarga cada recibo como imagen PNG o PDF tamaño Carta, o descarga todos los recibos activos en un solo archivo PDF.
- **Bitácora de envío:** registra fecha, hora y canal de envío (WhatsApp / Correo / Impreso) y genera el mensaje listo para copiar o abrir en WhatsApp.

---

## Cómo publicarla y sincronizarla en GitHub (2 repositorios)

> **Importante sobre privacidad en GitHub Free:**  
> El código de esta app **no contiene datos personales ni contraseñas**, por lo que puedes subirlo a un repositorio público para usar **GitHub Pages gratis**, y guardar todos tus recibos y datos en un **segundo repositorio privado**.

### Paso 1: Subir la app y activar GitHub Pages
1. Crea un repositorio en GitHub (por ejemplo `recibos-renta-app`) y sube esta carpeta (`git init`, `git add .`, `git commit -m "Inicio"`, `git push`).
2. En GitHub, entra a **Settings → Pages** y en **Source** selecciona **GitHub Actions**.
3. Cada `push` a `main` publicará la aplicación automáticamente en `https://TU_USUARIO.github.io/recibos-renta-app/`.

### Paso 2: Crear tu repositorio privado de datos
1. Crea un repositorio **privado** en GitHub (por ejemplo `recibos-renta-datos`) marcando **Add a README file** para que quede inicializada la rama `main`.
2. Ve a **GitHub → Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**.
3. En **Repository access**, selecciona **Only select repositories** y elige únicamente `recibos-renta-datos`.
4. En **Repository permissions**, activa **Contents: Read and write**.
5. Copia el token generado (`github_pat_...`).

### Paso 3: Conectar tu laptop y la computadora de la casa
1. Abre la URL de tu app en tu laptop, entra a **Conectar GitHub** arriba a la derecha, llena usuario, nombre del repo privado (`recibos-renta-datos`) y pega tu token.
2. Configura tus datos en la pestaña **Configuración** y carga los meses anteriores desde **Cargar meses anteriores**.
3. Cuando uses la computadora de la casa, abre la misma URL, pega tu token en **Conectar GitHub** y haz clic en **Descargar de GitHub**.

---

## Desarrollo local

```bash
npm install
npm run dev
```

Pruebas y compilación:

```bash
npm test
npm run build
```
