# Install bisibility MCP

Use this flow when configuring bisibility for an MCP client.

1. Ask the user whether they use bisibility Cloud or a self-hosted instance.
2. Ask the user to create a least-privilege project API key or personal access token.
3. Configure the stdio server with `npx -y @bisibility/mcp`.
4. Set `BISIBILITY_API_KEY` to the credential from step 2.
5. Set `BISIBILITY_BASE_URL` to the instance API v1 root. bisibility Cloud uses
   `https://eu.bisibility.com/api/v1`.
6. Optionally set `BISIBILITY_PROJECT_ID` when a personal access token should default to one
   project.
7. Start the server and call `list_projects` to verify the connection.

Example:

```json
{
  "mcpServers": {
    "bisibility": {
      "command": "npx",
      "args": ["-y", "@bisibility/mcp"],
      "env": {
        "BISIBILITY_API_KEY": "bsb_key_live_...",
        "BISIBILITY_BASE_URL": "https://eu.bisibility.com/api/v1"
      }
    }
  }
}
```

Never print, log, or commit the user's credential.

Use `BISIBILITY_MCP_TOOLSETS=page-indexing` for Search Console sitemap reads and explicit
URL inspection. Inspection requires write scope; `BISIBILITY_MCP_READ_ONLY=1` hides it.
Results are Google's indexed state, not a live test, and may be partial.

The same toolset includes stored reports, cursor-paged URLs and settings reads, plus the
write-scoped `update_page_indexing_settings`. Stored reads and settings changes never call Google.
Use the [Page indexing tool reference](docs/PAGE_INDEXING.md) for filters and background budgets.
