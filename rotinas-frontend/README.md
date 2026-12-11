# Rotinas Web v2 (Angular 19 + PWA + Offline-First)

## Novidades inspiradas no VOLT.FIT
- **Design System Dark/Light** com Bento Grid, anel circular SVG de adesão semanal, barras visuais de visitas mensais e navegação mobile flutuante
- **PWA Instalável** (`manifest.webmanifest`, `ngsw-config.json` e ícones 192/512)
- **Resiliência Offline-First:** auto-save local e fila FIFO de sincronização para preenchimento em escolas sem sinal
- **Login com 2 abas:** Entrar + Solicitar Acesso
- **Painel Admin em 4 abas:** Usuários (ativar/inativar/resetar senha/vincular escolas), Escolas, Solicitações de Acesso e Configuração SMTP dinâmica com presets e teste de envio
- **Proxy da API na Vercel:** `vercel.json` encaminhando `/api/:path*` para o Render e `environment.prod.ts` usando `apiUrl: '/api'`
