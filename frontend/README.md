# GameScope frontend

React, Vite and Recharts. Needs the FastAPI backend on port 8000.

    npm install
    npm run dev

Open http://localhost:5173. To use another backend address, set `API_URL`
(in Docker on Windows or Mac: `http://host.docker.internal:8000`).

## Backend endpoints
`GET /games` (see games_endpoint.py) and `POST /chat` with `{"question"}`,
returning `{"answer", "sources": [{"title", "snippet"}]}`.

## Render
Static Site: build `npm install && npm run build`, publish `dist`, and set
`VITE_API_URL` to the backend URL. Allow the site's address in the backend CORS settings.
