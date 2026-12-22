-- Tables of the site object. Each belongs to one context; see the canvases.

-- Collection
CREATE TABLE events (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, at TEXT NOT NULL,
  path TEXT, source TEXT, body TEXT NOT NULL, archived INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE page_pending (
  page_view_id TEXT PRIMARY KEY, served_at TEXT NOT NULL, probe_loaded INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE rollup_hourly (
  hour TEXT NOT NULL, metric TEXT NOT NULL, dimension TEXT NOT NULL, value TEXT NOT NULL, total REAL NOT NULL,
  PRIMARY KEY (hour, metric, dimension, value)
);

-- Funnel Measurement. Dimension "all" holds the total.
CREATE TABLE funnel_cohort (
  funnel TEXT NOT NULL, version INTEGER NOT NULL, entry_week TEXT NOT NULL,
  dimension TEXT NOT NULL, value TEXT NOT NULL, step TEXT NOT NULL, total INTEGER NOT NULL,
  PRIMARY KEY (funnel, version, entry_week, dimension, value, step)
);
CREATE TABLE retention_cohort (
  entry_week TEXT NOT NULL, dimension TEXT NOT NULL, value TEXT NOT NULL, weeks_since INTEGER NOT NULL, total INTEGER NOT NULL,
  PRIMARY KEY (entry_week, dimension, value, weeks_since)
);

-- Adoption Signals
CREATE TABLE widget_host (
  host TEXT PRIMARY KEY, first_seen TEXT NOT NULL, last_seen TEXT NOT NULL, verified_at TEXT
);
