# Rotinas API (Java 21 + Spring Boot 3.4 + PostgreSQL)

## Execução Local
1. Crie um banco PostgreSQL chamado `rotinas_db` (ou use uma URL do Neon).
2. Configure as variáveis de ambiente ou use os padrões de `application.yml`.
3. Execute:
   ```bash
   mvn spring-boot:run
   ```
4. Login inicial ADMIN (criado automaticamente pelo `AdminSeedConfig`):
   - **E-mail:** `admin@rotinas.edu.br`
   - **Senha:** `Admin@123`

## Variáveis de Ambiente para Produção (Render + Neon)
- `DATABASE_URL`: `jdbc:postgresql://<host>-pooler.neon.tech/neondb?sslmode=require`
- `DATABASE_USER`: usuário do Neon
- `DATABASE_PASSWORD`: senha do Neon
- `JWT_SECRET`: chave secreta forte com 32+ caracteres
- `FRONTEND_URL`: `https://seu-app.vercel.app`
- `ADMIN_NOME`: nome do administrador inicial (opcional)
- `ADMIN_EMAIL`: e-mail do administrador inicial (recomendado definir em produção)
- `ADMIN_SENHA`: senha forte do administrador inicial (recomendado definir em produção)

> O prazo semanal de entrega é configurado diretamente dentro do sistema pelo perfil **Diretor(a) de Ensino** (ou `ADMIN`) via `/api/configuracoes/prazo`.

## UptimeRobot
Configure um monitor HTTP(s) a cada 5 ou 10 minutos apontando para:
`https://sua-api.onrender.com/api/public/ping`
