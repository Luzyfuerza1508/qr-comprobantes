# QR dinámicos para comprobantes

Una única página pública (`index.html?id=CODIGO`) + panel admin (`admin.html`) con Supabase. Editar un comprobante **no cambia** su `short_code` ni su QR.

```
index.html          Vista pública (lee ?id=)
admin.html          Panel (login, CRUD, QR)
js/config.js        Credenciales Supabase + utilidades
js/viewer.js        Lógica de index.html
js/admin.js         Lógica de admin.html
supabase_schema.sql Tabla, trigger, RLS y RPC
```

## 1. Crear el proyecto en Supabase
1. Creá un proyecto en https://supabase.com.
2. **SQL Editor → New query**: pegá todo `supabase_schema.sql` y ejecutá.
3. **Authentication → Users → Add user**: creá tu usuario admin (email + contraseña, marcá *Auto Confirm*).
4. **Authentication → Providers → Email**: desactivá *Allow new users to sign up* (para que nadie más se registre; cualquier usuario autenticado puede editar).

## 2. Conectar credenciales
En **Project Settings → API** copiá *Project URL* y la clave *anon public*, y pegalas en `js/config.js`.

## 3. Probar localmente
```
npx serve .        # o: python -m http.server 8080
```
Abrí `http://localhost:8080/admin.html`, ingresá y creá un comprobante. En "URL base" ponés la URL desde donde se abrirá el QR (para probar desde el celular usá la IP de tu PC, ej. `http://192.168.0.10:8080`).

## 4. Desplegar (sitio estático, sin build)
- **Netlify:** arrastrá la carpeta en https://app.netlify.com/drop (o conectá el repo; Build command vacío, Publish directory `.`).
- **Vercel:** `npx vercel` en la carpeta (Framework: *Other*, sin build) o importá el repo.
- **Cloudflare Pages:** Create project → Direct Upload o Git; build command vacío, output directory `/`.

Luego, en `admin.html`, poné la URL base = tu dominio final (ej. `https://miapp.netlify.app`) **antes** de descargar/imprimir QRs. El valor se recuerda en el navegador.

## Seguridad
- El acceso público es solo por la RPC `get_comprobante_by_code` (devuelve únicamente el registro exacto); el `SELECT` directo está limitado a usuarios autenticados, por lo que nadie puede listar la tabla.
- `INSERT/UPDATE/DELETE` solo para `authenticated`. La anon key es pública por diseño.
- Un trigger impide modificar `short_code` aunque se intente.
- Los códigos de 8 caracteres (32 símbolos) se generan con `crypto.getRandomValues`.
- Tailwind se carga por CDN Play (ideal para arrancar; para producción exigente, compilá Tailwind).

## Notas
- Fecha: guardada como `DATE`, mostrada DD/MM/AAAA. Importe: `numeric(15,2)`, mostrado `$ 150.000,00`.
- Comprobante: guardado como `00001 - 00000123`.
- PNG descargado: 600×600 con margen blanco, nombre `QR_00001-00000123.png`.
