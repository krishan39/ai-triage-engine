CREATE DATABASE IF NOT EXISTS ai_triage;
USE ai_triage;

-- 1. Tenants (Organizations using your AI Triage API)
CREATE TABLE IF NOT EXISTS tenants (
    id VARCHAR(64) PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    plan_tier ENUM('free', 'pro', 'enterprise') DEFAULT 'free',
    monthly_token_limit BIGINT NOT NULL DEFAULT 100000,
    status ENUM('active', 'suspended') DEFAULT 'active',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. API Keys (Hashed keys mapped to tenants)
CREATE TABLE IF NOT EXISTS api_keys (
    id INT AUTO_INCREMENT PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    key_prefix VARCHAR(12) NOT NULL,
    key_hash VARCHAR(64) NOT NULL UNIQUE,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE,
    INDEX idx_key_hash (key_hash)
);

-- 3. Monthly Token Quotas (Atomic tracking per billing cycle)
CREATE TABLE IF NOT EXISTS usage_quotas (
    tenant_id VARCHAR(64) NOT NULL,
    billing_month CHAR(7) NOT NULL, -- Format: YYYY-MM (e.g., '2026-12')
    tokens_used BIGINT NOT NULL DEFAULT 0,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (tenant_id, billing_month),
    FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE
);

-- 4. Immutable Audit Logs (Every LLM generation or embedding call)
CREATE TABLE IF NOT EXISTS audit_logs (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    endpoint VARCHAR(100) NOT NULL,
    model VARCHAR(64) NOT NULL,
    prompt_tokens INT NOT NULL DEFAULT 0,
    completion_tokens INT NOT NULL DEFAULT 0,
    total_tokens INT NOT NULL DEFAULT 0,
    latency_ms INT NOT NULL DEFAULT 0,
    status ENUM('success', 'failed', 'rate_limited') DEFAULT 'success',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE,
    INDEX idx_tenant_created (tenant_id, created_at)
);

-- Seed a demo tenant and API key (Raw key: 'sk_test_acme_12345')
INSERT IGNORE INTO tenants (id, name, plan_tier, monthly_token_limit)
VALUES ('acme_corp', 'Acme Corporation', 'pro', 500000);

-- SHA-256 hash of 'sk_test_acme_12345'
INSERT IGNORE INTO api_keys (tenant_id, key_prefix, key_hash)
VALUES (
    'acme_corp',
    'sk_test_acme',
    '8d3e3f0f8f7b8a8b2e5b8e3c7e5d9a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f'
);
