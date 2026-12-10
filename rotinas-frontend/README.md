# Rotinas Web (Angular 19)

## Execução Local
```bash
npm install
npm start
```
A aplicação sobe em `http://localhost:4200` apontando para `http://localhost:8080/api`.

## Deploy na Vercel
1. Atualize `src/environments/environment.prod.ts` com a URL real da API no Render.
2. Importe o repositório na Vercel:
   - **Framework Preset:** Angular
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist/rotinas-web/browser`
3. O arquivo `vercel.json` já redireciona todas as rotas internas para `index.html`.
