-- Tables of the site object. Each belongs to one context; see the canvases.

-- Collection. WITHOUT ROWID on purpose: a row number would show which split
-- events were written together, and so which belong to one browser (ADR 013).
CREATE TABLE IF NOT EXISTS events (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, at TEXT NOT NULL,
  path TEXT, source TEXT, body TEXT NOT NULL, archived INTEGER NOT NULL DEFAULT 0
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS events_at ON events (at);
CREATE INDEX IF NOT EXISTS events_unarchived ON events (id) WHERE archived = 0;
CREATE TABLE IF NOT EXISTS page_pending (
  page_view_id TEXT PRIMARY KEY, served_at TEXT NOT NULL, probe_loaded INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS rollup_hourly (
  hour TEXT NOT NULL, metric TEXT NOT NULL, dimension TEXT NOT NULL, value TEXT NOT NULL, total REAL NOT NULL,
  PRIMARY KEY (hour, metric, dimension, value)
);
CREATE INDEX IF NOT EXISTS rollup_metric ON rollup_hourly (metric, dimension, hour);
-- Failures the Collector saw. Operational, so a rebuild leaves it alone.
CREATE TABLE IF NOT EXISTS collection_gap (started TEXT NOT NULL, ended TEXT NOT NULL, lost INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS maintenance (task TEXT PRIMARY KEY, done_at TEXT NOT NULL);

-- Funnel Measurement. Dimension "all" holds the total. Zero weeks since entry
-- holds the browsers that entered.
CREATE TABLE IF NOT EXISTS funnel_cohort (
  funnel TEXT NOT NULL, version INTEGER NOT NULL, entry_week TEXT NOT NULL,
  dimension TEXT NOT NULL, value TEXT NOT NULL, step TEXT NOT NULL, total INTEGER NOT NULL,
  PRIMARY KEY (funnel, version, entry_week, dimension, value, step)
);
CREATE TABLE IF NOT EXISTS retention_cohort (
  entry_week TEXT NOT NULL, dimension TEXT NOT NULL, value TEXT NOT NULL, weeks_since INTEGER NOT NULL, total INTEGER NOT NULL,
  PRIMARY KEY (entry_week, dimension, value, weeks_since)
);

-- Adoption Signals
CREATE TABLE IF NOT EXISTS widget_host (
  host TEXT PRIMARY KEY, first_seen TEXT NOT NULL, last_seen TEXT NOT NULL, verified_at TEXT
);
CREATE TABLE IF NOT EXISTS widget_check (host TEXT PRIMARY KEY, checked_on TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS external_total (
  service TEXT NOT NULL, key TEXT NOT NULL, detail TEXT NOT NULL, day TEXT NOT NULL, value REAL NOT NULL,
  PRIMARY KEY (service, key, detail, day)
);

-- Reporting
CREATE TABLE IF NOT EXISTS query_log (at TEXT NOT NULL, agent TEXT NOT NULL, tool TEXT NOT NULL);
