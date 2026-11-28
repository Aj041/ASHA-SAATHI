CREATE TABLE IF NOT EXISTS beneficiaries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    age INTEGER CHECK (age IS NULL OR age >= 0),
    category TEXT NOT NULL DEFAULT 'other'
        CHECK (category IN ('pregnant', 'newborn', 'child', 'postpartum', 'other')),
    village TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS visits (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    beneficiary_id INTEGER NOT NULL REFERENCES beneficiaries(id),
    visit_date TEXT NOT NULL,
    transcript TEXT NOT NULL,
    language TEXT NOT NULL DEFAULT 'en-IN',
    observations TEXT NOT NULL DEFAULT '{}',
    services TEXT NOT NULL DEFAULT '[]',
    notes TEXT,
    confirmed INTEGER NOT NULL CHECK (confirmed = 1),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS followups (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    visit_id INTEGER NOT NULL REFERENCES visits(id),
    due_date TEXT NOT NULL,
    reason TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'completed', 'cancelled')),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_beneficiaries_name ON beneficiaries(name);
CREATE INDEX IF NOT EXISTS idx_visits_beneficiary_id ON visits(beneficiary_id);
CREATE INDEX IF NOT EXISTS idx_followups_status_due_date ON followups(status, due_date);
