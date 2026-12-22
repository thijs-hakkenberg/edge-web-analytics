# Contracts

| Interface | Request | Response |
|---|---|---|
| `POST <base>/report`, from the page script | [script-report](input/script-report.schema.json) | 204, with the `vs` cookie ([visitor-state](output/visitor-state.schema.json)) |
| MCP tools at `/mcp` | [tool-request](input/tool-request.schema.json) | [answer](output/answer.schema.json); `list_metrics` returns the [catalogue](output/metric-catalogue.schema.json) |
| `POST /api/v1/<tool>` with the tool's arguments | the same | the same |
| Archive | | [analytics-event](output/analytics-event.schema.json) |
| Configuration file | [analytics-config](input/analytics-config.schema.json) | |

`<base>` is `site.basePath` in the configuration. The metrics themselves are defined in [metric-catalogue.json](output/metric-catalogue.json) and nowhere else.

[storage/site-object.sql](storage/site-object.sql) is internal, but written down because the rebuild test depends on it.

[examples/](examples/) holds a document per file with the schema it belongs to. Every file in `valid/` must pass and every file in `invalid/` must be refused.

A contract follows semantic versioning. Removing or renaming a field is a major change and gets one minor release of notice.
