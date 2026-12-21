# LMChat Frontend (Angular + Docker Compose)

Projeto front-end separado em **Angular 19**, empacotado em container **Nginx** via **Docker Compose**, para consumir os endpoints do back-end Spring Boot (`demo`) rodando localmente na porta `8080`.

## Como subir

1. Certifique-se de que o back-end Spring Boot (`demo`) esteja rodando na porta `8080` (com a variável `API_KEY` configurada no `.env`).
2. Na pasta `frontend`, execute:

```bash
docker compose up --build
```

3. Acesse no navegador: `http://localhost:4200`

## Endpoints consumidos (via proxy reverso `/api`)

O Nginx encaminha `/api/<rota>` para `http://host.docker.internal:8080/<rota>` com `proxy_buffering off` e `X-Accel-Buffering: no`, garantindo entrega em tempo real para Server-Sent Events (SSE):

- **Stream SSE**: `GET /api/jokeConsulting/consult?message=...` (`Flux<String>`, `text/event-stream`)
- **Piadas (`MassageGmController`)**:
  - `GET /api/massageGm/simple_joke?message=...`
  - `GET /api/massageGm/tehe_joke?message=...`
  - `GET /api/massageGm/feedback_joke?previousMessage=...&previousAnswer=...&feedback=...`
  - `GET /api/massageGm/story_joke?who=...&goTo=...`
  - `GET /api/massageGm/theme_joke?theme=...&charOne=...&charTwo=...&action=...`
  - `GET /api/massageGm/rated_joke?instructions=...` (retorna JSON `Joke`)
