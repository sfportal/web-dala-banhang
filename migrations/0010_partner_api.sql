-- API đối tác (khoá API theo quyền), webhook gửi ra có chữ ký, nhật ký gửi webhook
CREATE TABLE api_keys (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  prefix TEXT NOT NULL,                      -- 12 ký tự đầu, chỉ để nhận diện trong quản trị
  key_hash TEXT NOT NULL UNIQUE,             -- SHA-256 của khoá, không lưu khoá gốc
  scopes TEXT NOT NULL DEFAULT '[]',         -- JSON array
  active INTEGER NOT NULL DEFAULT 1,
  created_by TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  last_used_at TEXT
);

CREATE TABLE webhooks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  url TEXT NOT NULL,
  secret TEXT NOT NULL,                      -- khoá ký HMAC-SHA256
  events TEXT NOT NULL DEFAULT '["*"]',      -- JSON array, "*" là mọi sự kiện
  active INTEGER NOT NULL DEFAULT 1,
  fail_count INTEGER NOT NULL DEFAULT 0,     -- số lần gửi lỗi liên tiếp, tự tắt khi quá ngưỡng
  last_status TEXT,
  last_at TEXT,
  created_by TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE webhook_deliveries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  webhook_id INTEGER NOT NULL REFERENCES webhooks(id) ON DELETE CASCADE,
  event_id TEXT NOT NULL,
  event TEXT NOT NULL,
  payload TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',    -- pending | ok | failed
  attempts INTEGER NOT NULL DEFAULT 0,
  next_at TEXT NOT NULL DEFAULT (datetime('now')),
  response_code INTEGER,
  error TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  delivered_at TEXT
);
CREATE INDEX idx_whd_due ON webhook_deliveries(status, next_at);
CREATE INDEX idx_whd_hook ON webhook_deliveries(webhook_id, id);

CREATE INDEX idx_orders_updated ON orders(updated_at);
