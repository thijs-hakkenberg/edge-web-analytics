// Fixed A2UI 1.0 views over the same tools (ADR 024). The layout is a resource
// that never changes within a release; a tool result carries the data.
import type { Answer, AnswerRow } from "./index.ts";
import type { ToolRequest } from "./tools.ts";

export const UI = "org.a2ui/ui", UI_TYPE = "application/a2ui+json";
const CATALOG = "https://a2ui.org/specification/v1_0/catalogs/basic/catalog.json";

const bound = (id: string, path: string, variant = "body") => ({ id, component: "Text", text: { "@path": path }, variant });
const layout = (surfaceId: string, title: string) => [
  { version: "1.0", createSurface: { surfaceId, catalogId: CATALOG } },
  {
    version: "1.0", updateComponents: {
      surfaceId, components: [
        { id: "root", component: "Card", child: "body" },
        { id: "body", component: "Column", children: ["title", "period", "rows", "notes"] },
        { id: "title", component: "Text", text: `**${title}**` },
        bound("period", "/period", "caption"),
        { id: "rows", component: "List", children: { path: "/rows", componentId: "row" } },
        { id: "row", component: "Row", justify: "spaceBetween", children: ["label", "value", "detail"] },
        bound("label", "label"), bound("value", "value"), bound("detail", "detail", "caption"),
        bound("notes", "/notes", "caption"),
      ],
    },
  },
];

export const VIEWS = [
  { name: "funnel overview", uri: "a2ui://funnel-overview", surface: "funnel-overview", title: "Funnel overview" },
  { name: "channel performance", uri: "a2ui://channel-performance", surface: "channel-performance", title: "Channel performance" },
  { name: "live hosts", uri: "a2ui://live-hosts", surface: "live-hosts", title: "Live hosts" },
].map((view) => ({ ...view, layout: layout(view.surface, view.title) }));

/** The view that fits a question, if there is one. */
export function viewFor(request: { tool: string; arguments?: unknown }) {
  const { metric, by } = (request.arguments ?? {}) as Partial<Extract<ToolRequest, { tool: "query_metric" }>["arguments"]>;
  const uri = request.tool === "get_funnel" ? "a2ui://funnel-overview" : request.tool === "list_live_hosts" ? "a2ui://live-hosts"
    : request.tool === "query_metric" && metric === "visits" && by?.length === 1 && by[0] === "source" ? "a2ui://channel-performance" : null;
  return VIEWS.find((view) => view.uri === uri);
}

const percent = (row: AnswerRow) => (typeof row.rate === "number" ? `${(row.rate * 100).toFixed(1)}%${row.linked === false ? " (totals only)" : ""}` : "");

export function viewData(view: (typeof VIEWS)[number], answer: Answer) {
  const label = ({ dimensions: { host, step, source, entry_week } }: AnswerRow) =>
    // Text renders Markdown, so a host name is shown as code: it can't become a link or an instruction in bold.
    host ? `\`${answer.untrusted.hosts?.[Number(/\d+/.exec(host)?.[0])] ?? ""}\`` : step ? `${step}${entry_week === "all" ? "" : ` · ${entry_week}`}` : source ?? "";
  const value = {
    period: `${answer.period.from} to ${answer.period.to}, UTC`,
    notes: answer.warnings.length ? `Mind: ${answer.warnings.join(", ").replaceAll("_", " ")}` : "",
    rows: (answer.rows ?? []).filter(({ dimensions }) => !dimensions.entry_week || dimensions.entry_week === "all").map((row) => ({
      label: label(row), value: row.dimensions.verification ?? (row.value === null ? "hidden" : String(row.value)), detail: row.dimensions.last_seen ? `last seen ${row.dimensions.last_seen}` : percent(row),
    })),
  };
  return [{ version: "1.0", updateDataModel: { surfaceId: view.surface, value } }];
}
