CREATE TABLE IF NOT EXISTS workspaces (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    description TEXT,
    is_builtin INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS papers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    workspace_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    authors TEXT NOT NULL,
    year INTEGER NOT NULL,
    summary TEXT,
    file_name TEXT,
    stored_path TEXT,
    FOREIGN KEY (workspace_id) REFERENCES workspaces(id)
);

CREATE TABLE IF NOT EXISTS evidence_spans (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    paper_id INTEGER NOT NULL REFERENCES papers(id),
    page_number INTEGER NOT NULL,
    paragraph_index INTEGER NOT NULL,
    text TEXT NOT NULL,
    bboxes_json TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS variable_nodes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    workspace_id INTEGER NOT NULL REFERENCES workspaces(id),
    name TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('INDEPENDENT', 'DEPENDENT')),
    pos_x REAL,
    pos_y REAL
);

CREATE TABLE IF NOT EXISTS empirical_claims (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    workspace_id INTEGER NOT NULL,
    paper_id INTEGER NOT NULL,
    metric TEXT NOT NULL,
    effect_text TEXT NOT NULL,
    direction TEXT NOT NULL,
    scope_tags TEXT,
    evidence_span_id INTEGER REFERENCES evidence_spans(id),
    source_node_id INTEGER REFERENCES variable_nodes(id),
    target_node_id INTEGER REFERENCES variable_nodes(id),
    FOREIGN KEY (workspace_id) REFERENCES workspaces(id),
    FOREIGN KEY (paper_id) REFERENCES papers(id)
);

CREATE TABLE IF NOT EXISTS tension_pairs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    workspace_id INTEGER NOT NULL REFERENCES workspaces(id),
    claim_a_id INTEGER NOT NULL REFERENCES empirical_claims(id),
    claim_b_id INTEGER NOT NULL REFERENCES empirical_claims(id),
    tension_type TEXT NOT NULL,
    reason TEXT NOT NULL,
    scope_differs INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS curation_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    workspace_id INTEGER NOT NULL REFERENCES workspaces(id),
    action_type TEXT NOT NULL,
    summary TEXT NOT NULL,
    snapshot_json TEXT NOT NULL,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS gap_cards (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    workspace_id INTEGER NOT NULL REFERENCES workspaces(id),
    title TEXT NOT NULL,
    research_question TEXT NOT NULL,
    scope_condition TEXT,
    related_citations TEXT,
    suggested_design TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);
