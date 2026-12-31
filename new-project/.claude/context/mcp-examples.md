# MCP server snippets (copy into `.mcp.json` only when the project needs them)

`.mcp.json` must stay valid JSON: no comments, no trailing text. Keep examples here, not in that file.
Fill every `[[...]]` before adding a block. A server with an unfilled placeholder fails to start.

## graphify (knowledge graph of the codebase)
```json
"graphify": {
  "type": "stdio",
  "command": "python",
  "args": ["-m", "graphify.serve", "[[ABSOLUTE_PATH_TO_PROJECT]]\\graphify-out\\graph.json"]
}
```
Run `/graphify` once first so that `graph.json` exists.

## Supabase
```json
"supabase": {
  "type": "http",
  "url": "https://mcp.supabase.com/mcp?project_ref=[[SUPABASE_PROJECT_REF]]"
}
```

## n8n
```json
"n8n-mcp": {
  "type": "stdio",
  "command": "npx",
  "args": ["n8n-mcp"],
  "env": {
    "MCP_MODE": "stdio",
    "LOG_LEVEL": "error",
    "DISABLE_CONSOLE_OUTPUT": "true",
    "N8N_API_URL": "[[N8N_URL]]",
    "N8N_API_KEY": "[[N8N_API_KEY]]"
  }
}
```

## Postgres (direct)
```json
"postgres": {
  "type": "stdio",
  "command": "npx",
  "args": ["-y", "@modelcontextprotocol/server-postgres", "[[POSTGRES_CONNECTION_STRING]]"]
}
```
Use a read-only database user.

## Firebase
```json
"firebase": {
  "type": "stdio",
  "command": "npx",
  "args": ["-y", "@gannonh/firebase-mcp"],
  "env": { "SERVICE_ACCOUNT_KEY_PATH": "[[PATH_TO_SERVICE_ACCOUNT_JSON]]" }
}
```

Never put a real key in `.mcp.json` if the file is committed: reference an environment variable or keep the key in `.env`.
