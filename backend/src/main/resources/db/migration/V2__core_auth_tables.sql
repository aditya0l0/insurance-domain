CREATE TABLE security_question (
    quest_id VARCHAR(4) NOT NULL,
    question VARCHAR(100) NOT NULL,
    PRIMARY KEY (quest_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE user_login (
    user_id BIGINT NOT NULL AUTO_INCREMENT,
    username VARCHAR(30) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    reg_number VARCHAR(15) NULL,
    quest_id VARCHAR(4) NOT NULL,
    answer_hash VARCHAR(255) NOT NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id),
    CONSTRAINT uk_user_login_username UNIQUE (username),
    CONSTRAINT uk_user_login_reg_number UNIQUE (reg_number),
    CONSTRAINT fk_user_login_security_question FOREIGN KEY (quest_id) REFERENCES security_question (quest_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE role_master (
    role_id INT NOT NULL AUTO_INCREMENT,
    user_id BIGINT NOT NULL,
    reg_number VARCHAR(15) NULL,
    role_name VARCHAR(25) NOT NULL,
    assign_date DATE NOT NULL,
    created_by VARCHAR(25) NOT NULL,
    PRIMARY KEY (role_id),
    CONSTRAINT fk_role_master_user_login FOREIGN KEY (user_id) REFERENCES user_login (user_id),
    CONSTRAINT uk_role_master_user_role UNIQUE (user_id, role_name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO security_question (quest_id, question) VALUES
    ('Q001', 'What is the name of your first school?'),
    ('Q002', 'What is your mother''s maiden name?'),
    ('Q003', 'What was the name of your first pet?'),
    ('Q004', 'In which city were you born?'),
    ('Q005', 'What is your favorite childhood book?');

-- Deterministic local development seed accounts (BCrypt hashes only; rotate or disable before production)
INSERT INTO user_login (username, password_hash, reg_number, quest_id, answer_hash, active) VALUES
    ('admin', '$2a$10$BKnN9qaL/QJd3MXZMqvlu.bF8tnFKHpGNFW0AW2yccscbcB7ViZqy', NULL, 'Q001', '$2a$10$B9CIBvI/4yx23rKKD2RcceArNr3GR1ofr/dPRMFx25AUWKnsXrHNu', TRUE),
    ('agent001', '$2a$10$RCje2eafvC88Tg5TOS8b3.MwVTuoaW9p6nEb.IzKt9L/fNePcZjzK', NULL, 'Q004', '$2a$10$9qx509eDVaqMeBi379p1JeU72pSZJBGi3damPtp0dNx9KguXKU.jW', TRUE),
    ('user001', '$2a$10$80t298r5KBiccEPY0gIGEe3whLUSBeLNAabWS7GdX2erRzqQ0OwF.', NULL, 'Q003', '$2a$10$9Ycaei1YSDrwfVNhWogLXuUUpRoXd0iBnEgqSac7omIzctFreNs22', TRUE);

INSERT INTO role_master (user_id, reg_number, role_name, assign_date, created_by)
SELECT user_id, NULL, 'ROLE_ADMIN', CURRENT_DATE, 'SYSTEM'
FROM user_login
WHERE username = 'admin';

INSERT INTO role_master (user_id, reg_number, role_name, assign_date, created_by)
SELECT user_id, NULL, 'ROLE_AGENT', CURRENT_DATE, 'SYSTEM'
FROM user_login
WHERE username = 'agent001';

INSERT INTO role_master (user_id, reg_number, role_name, assign_date, created_by)
SELECT user_id, NULL, 'ROLE_USER', CURRENT_DATE, 'SYSTEM'
FROM user_login
WHERE username = 'user001';
