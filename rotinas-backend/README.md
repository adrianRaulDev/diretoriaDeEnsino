# Rotinas API v2 (Java 21 + Spring Boot 3.4 + PostgreSQL)

## Novidades inspiradas no VOLT.FIT
- **OpenAPI 3 / Swagger UI:** `/swagger-ui.html` (com botão Authorize Bearer JWT)
- **SMTP Dinâmico no Painel Admin:** presets (Gmail, Brevo, Outlook, Custom), teste de envio e templates HTML responsivos para entregas, solicitações de reabertura, liberações e aprovação de acesso
- **Fluxo de Solicitação de Acesso:** `POST /api/auth/solicitar-acesso` + aprovação/recusa no painel Admin
- **Gestão Completa:** edição e ativação/inativação de usuários e escolas + reset de senha
- **Migrations seguras:** `V1` e `V2` preservadas integralmente + `V3__mail_settings_and_account_requests.sql`
