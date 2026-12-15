CREATE TABLE branch_master (
    branch_code VARCHAR(10) NOT NULL,
    branch_name VARCHAR(60) NOT NULL,
    enter_date DATE NOT NULL,
    address VARCHAR(150) NOT NULL,
    city VARCHAR(40) NOT NULL,
    contact VARCHAR(15) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (branch_code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE wing_master (
    wing_id BIGINT NOT NULL AUTO_INCREMENT,
    wing VARCHAR(4) NOT NULL,
    branch_code VARCHAR(10) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (wing_id),
    CONSTRAINT fk_wing_master_branch FOREIGN KEY (branch_code) REFERENCES branch_master (branch_code) ON DELETE RESTRICT,
    CONSTRAINT uk_wing_master_branch_wing UNIQUE (branch_code, wing)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE tds_master (
    tds_id VARCHAR(15) NOT NULL,
    tds_limit DECIMAL(10,2) NOT NULL,
    tds_percent DECIMAL(4,2) NOT NULL,
    trans_date DATE NOT NULL,
    description VARCHAR(100) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (tds_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE company_info (
    company_id TINYINT NOT NULL DEFAULT 1,
    company_name VARCHAR(100) NOT NULL,
    short_name VARCHAR(10) NOT NULL,
    tagline VARCHAR(150) NOT NULL,
    head_office_address VARCHAR(200) NOT NULL,
    city VARCHAR(50) NOT NULL,
    state VARCHAR(50) NOT NULL,
    pincode VARCHAR(6) NOT NULL,
    contact_phone VARCHAR(20) NOT NULL,
    contact_email VARCHAR(80) NOT NULL,
    website_url VARCHAR(120) NULL,
    cin_number VARCHAR(30) NULL,
    pan_number VARCHAR(15) NULL,
    footer_text VARCHAR(150) NOT NULL,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (company_id),
    CONSTRAINT chk_company_info_singleton CHECK (company_id = 1)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Deterministic local development seed data
INSERT INTO company_info (
    company_id,
    company_name,
    short_name,
    tagline,
    head_office_address,
    city,
    state,
    pincode,
    contact_phone,
    contact_email,
    website_url,
    cin_number,
    pan_number,
    footer_text
) VALUES (
    1,
    'Real Life Creators India Limited',
    'RL',
    'Trusted Insurance & Investment Solutions Across India',
    '4th Floor, Corporate Arcade, Nariman Point',
    'Mumbai',
    'Maharashtra',
    '400021',
    '+91-22-40012200',
    'support@reallifecreators.in',
    'https://www.reallifecreators.in',
    'U66010MH2012PLC234567',
    'AABCR1234F',
    '© 2026 Real Life Creators India Limited. All rights reserved.'
);

INSERT INTO branch_master (branch_code, branch_name, enter_date, address, city, contact) VALUES
    ('HO001', 'Head Office - Mumbai', '2024-04-01', '4th Floor, Corporate Arcade, Nariman Point', 'Mumbai', '02240012200'),
    ('BR001', 'Pune Regional Branch', '2024-06-15', '2nd Floor, Shivajinagar Commercial Complex, FC Road', 'Pune', '02025531100');

INSERT INTO wing_master (wing, branch_code) VALUES
    ('A', 'HO001'),
    ('B', 'HO001'),
    ('A', 'BR001'),
    ('B', 'BR001');

INSERT INTO tds_master (tds_id, tds_limit, tds_percent, trans_date, description) VALUES
    ('TDS001', 15000.00, 5.00, '2024-04-01', 'Standard Commission TDS (With PAN)'),
    ('TDS002', 15000.00, 20.00, '2024-04-01', 'Higher Commission TDS (Without PAN)');
