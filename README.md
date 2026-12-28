# Conversor de redes

Conversor para estudiar redes: bases numéricas, IPv4 y máscara, IPv6, comandos de interfaz (Cisco IOS, Linux, Windows) y EUI-64. Cada cálculo muestra su lógica paso a paso.

Hecho con Astro, Tailwind CSS y TypeScript. Los cálculos ocurren en el navegador; no se envían datos.

## Usarlo en tu equipo

Necesitas Node.js 22.23.4 o superior.

```bash
npm install
npm run dev
```

Abre http://localhost:4321/conversor-redes/

| Comando | Qué hace |
| --- | --- |
| `npm test` | Pruebas de los cálculos |
| `npm run check` | Revisión de tipos |
| `npm run build` | Genera el sitio en `dist/` |

## Publicar en GitHub Pages

1. En el repositorio: **Settings → Pages → Source: GitHub Actions**.
2. Guarda el archivo `deploy.yml` (te lo envié en el chat) en `.github/workflows/deploy.yml` dentro de esta carpeta. Sin él no se publica.
3. Desde esta carpeta:

```bash
git init
git add .
git commit -m "Conversor de redes"
git branch -M main
git remote add origin https://github.com/SamuuX/conversor-redes.git
git push -u origin main
```

La dirección será https://samuux.github.io/conversor-redes/

## Dónde está cada cosa

- `src/lib/`: los cálculos (un archivo por tema). Es lo mejor para estudiar la lógica.
- `src/pages/`: las pantallas.
- `src/layouts/Base.astro`: navegación y etiquetas SEO.
- `tests/`: ejemplos con su resultado correcto.
# conversor-redes
