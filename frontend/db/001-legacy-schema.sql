-- Derived from the v2 Alembic revisions through 0002_performance_indexes.
-- Text columns retain SQLite values that can exceed the former declared lengths.
BEGIN;

CREATE TABLE alembic_version (
    version_num TEXT NOT NULL,
    CONSTRAINT alembic_version_pkc PRIMARY KEY (version_num)
);

-- Running upgrade  -> 0001_initial_baseline

CREATE TABLE customers (
    id SERIAL NOT NULL,
    code TEXT NOT NULL,
    full_name TEXT NOT NULL,
    phone TEXT,
    email TEXT,
    id_type_1 TEXT,
    id_number_1 TEXT,
    id_front_1 TEXT,
    id_back_1 TEXT,
    id_type_2 TEXT,
    id_number_2 TEXT,
    id_front_2 TEXT,
    id_back_2 TEXT,
    address TEXT,
    nationality TEXT,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT (CURRENT_TIMESTAMP),
    updated_at TIMESTAMP WITH TIME ZONE,
    PRIMARY KEY (id)
);

CREATE UNIQUE INDEX ix_customers_code ON customers (code);

CREATE INDEX ix_customers_id ON customers (id);

CREATE TABLE owners (
    id SERIAL NOT NULL,
    code TEXT NOT NULL,
    full_name TEXT NOT NULL,
    phone TEXT,
    email TEXT,
    id_type_1 TEXT,
    id_number_1 TEXT,
    id_front_1 TEXT,
    id_back_1 TEXT,
    id_type_2 TEXT,
    id_number_2 TEXT,
    id_front_2 TEXT,
    id_back_2 TEXT,
    address TEXT,
    nationality TEXT,
    nationality_custom TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT (CURRENT_TIMESTAMP),
    updated_at TIMESTAMP WITH TIME ZONE,
    PRIMARY KEY (id),
    UNIQUE (code)
);

CREATE INDEX ix_owners_id ON owners (id);

CREATE TABLE projects (
    id SERIAL NOT NULL,
    code TEXT NOT NULL,
    name TEXT NOT NULL,
    description TEXT,
    cover_image TEXT,
    status TEXT,
    progress_percent INTEGER,
    start_date DATE,
    end_date DATE,
    total_units INTEGER,
    budget FLOAT,
    owner_id INTEGER,
    property_no TEXT,
    building_name TEXT,
    property_type TEXT,
    mobile TEXT,
    district TEXT,
    floors INTEGER,
    facade_length FLOAT,
    transaction_type TEXT,
    property_area FLOAT,
    city_location TEXT,
    lane_number TEXT,
    block TEXT,
    complex_number TEXT,
    street_number TEXT,
    usage TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT (CURRENT_TIMESTAMP),
    updated_at TIMESTAMP WITH TIME ZONE,
    PRIMARY KEY (id),
    UNIQUE (code)
);

CREATE INDEX ix_projects_id ON projects (id);

CREATE TABLE users (
    id SERIAL NOT NULL,
    email VARCHAR NOT NULL,
    name VARCHAR NOT NULL,
    password_hash VARCHAR NOT NULL,
    is_active BOOLEAN,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT (CURRENT_TIMESTAMP),
    updated_at TIMESTAMP WITH TIME ZONE,
    PRIMARY KEY (id)
);

CREATE UNIQUE INDEX ix_users_email ON users (email);

CREATE INDEX ix_users_id ON users (id);

CREATE TABLE documents (
    id SERIAL NOT NULL,
    name TEXT NOT NULL,
    file_path TEXT NOT NULL,
    category TEXT,
    doc_type TEXT,
    project_id INTEGER,
    project_name TEXT,
    file_size INTEGER,
    mime_type TEXT,
    uploaded_by INTEGER,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT (CURRENT_TIMESTAMP),
    updated_at TIMESTAMP WITH TIME ZONE,
    PRIMARY KEY (id),
    FOREIGN KEY(project_id) REFERENCES projects (id) ON DELETE CASCADE
);

CREATE INDEX ix_documents_id ON documents (id);

CREATE INDEX ix_documents_project_id ON documents (project_id);

CREATE TABLE project_documents (
    id SERIAL NOT NULL,
    project_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    file_path TEXT NOT NULL,
    doc_type TEXT,
    file_size INTEGER,
    mime_type TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT (CURRENT_TIMESTAMP),
    PRIMARY KEY (id),
    FOREIGN KEY(project_id) REFERENCES projects (id) ON DELETE CASCADE
);

CREATE INDEX ix_project_documents_id ON project_documents (id);

CREATE TABLE project_progress_updates (
    id SERIAL NOT NULL,
    project_id INTEGER NOT NULL,
    percent INTEGER NOT NULL,
    comment TEXT,
    images TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT (CURRENT_TIMESTAMP),
    PRIMARY KEY (id),
    FOREIGN KEY(project_id) REFERENCES projects (id) ON DELETE CASCADE
);

CREATE INDEX ix_project_progress_updates_id ON project_progress_updates (id);

CREATE TABLE properties (
    id SERIAL NOT NULL,
    code TEXT NOT NULL,
    name TEXT NOT NULL,
    type TEXT NOT NULL,
    listing_type TEXT NOT NULL,
    status TEXT NOT NULL,
    price FLOAT NOT NULL,
    area_sqm FLOAT NOT NULL,
    bedrooms INTEGER,
    bathrooms INTEGER,
    balconies INTEGER,
    floor INTEGER,
    electricity_meter TEXT,
    maintenance TEXT,
    unit_number TEXT,
    location TEXT,
    project_id INTEGER,
    owner_id INTEGER,
    images TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT (CURRENT_TIMESTAMP),
    updated_at TIMESTAMP WITH TIME ZONE,
    PRIMARY KEY (id),
    FOREIGN KEY(owner_id) REFERENCES owners (id) ON DELETE SET NULL,
    FOREIGN KEY(project_id) REFERENCES projects (id) ON DELETE SET NULL
);

CREATE UNIQUE INDEX ix_properties_code ON properties (code);

CREATE INDEX ix_properties_id ON properties (id);

CREATE TABLE sale_contracts (
    id SERIAL NOT NULL,
    contract_number TEXT NOT NULL,
    status TEXT,
    sale_contract_subtype TEXT,
    seller_name TEXT NOT NULL,
    seller_national_id TEXT,
    seller_cr TEXT,
    seller_nationality TEXT,
    seller_address TEXT,
    seller_phone TEXT,
    project_id INTEGER,
    buyer_id INTEGER,
    buyer_name TEXT NOT NULL,
    buyer_national_id TEXT,
    buyer_cr TEXT,
    buyer_nationality TEXT,
    buyer_address TEXT,
    buyer_phone TEXT,
    buyer_email TEXT,
    property_wilaya TEXT NOT NULL,
    property_governorate TEXT,
    property_phase TEXT,
    property_land_number TEXT,
    property_area TEXT,
    property_built_up_area TEXT,
    property_district_number TEXT,
    property_street_number TEXT,
    property_location TEXT,
    property_map_number TEXT,
    total_price FLOAT NOT NULL,
    total_price_words TEXT,
    deposit_amount FLOAT,
    deposit_amount_words TEXT,
    deposit_date TIMESTAMP WITHOUT TIME ZONE,
    remaining_amount FLOAT,
    remaining_amount_words TEXT,
    remaining_due_date TIMESTAMP WITHOUT TIME ZONE,
    final_payment_amount FLOAT,
    final_payment_words TEXT,
    construction_start_date TIMESTAMP WITHOUT TIME ZONE,
    construction_end_date TIMESTAMP WITHOUT TIME ZONE,
    notes TEXT,
    contract_notes TEXT,
    seller_signature TEXT,
    buyer_signature TEXT,
    created_at TIMESTAMP WITHOUT TIME ZONE,
    updated_at TIMESTAMP WITHOUT TIME ZONE,
    PRIMARY KEY (id),
    FOREIGN KEY(buyer_id) REFERENCES customers (id) ON DELETE SET NULL,
    FOREIGN KEY(project_id) REFERENCES projects (id) ON DELETE SET NULL
);

CREATE UNIQUE INDEX ix_sale_contracts_contract_number ON sale_contracts (contract_number);

CREATE INDEX ix_sale_contracts_created_at ON sale_contracts (created_at);

CREATE INDEX ix_sale_contracts_id ON sale_contracts (id);

CREATE INDEX ix_sale_contracts_status ON sale_contracts (status);

CREATE TABLE rental_contracts (
    id SERIAL NOT NULL,
    contract_number TEXT NOT NULL,
    status TEXT,
    landlord_name TEXT NOT NULL,
    landlord_cr TEXT,
    landlord_pobox TEXT,
    landlord_postal_code TEXT,
    landlord_address TEXT,
    landlord_phone TEXT,
    landlord_civil_id TEXT,
    tenant_id INTEGER,
    tenant_name TEXT NOT NULL,
    tenant_id_passport TEXT NOT NULL,
    tenant_labour_card TEXT,
    tenant_phone TEXT NOT NULL,
    tenant_email TEXT,
    tenant_sponsor TEXT,
    tenant_cr TEXT,
    tenant_address TEXT,
    property_id INTEGER,
    property_land_number TEXT,
    property_area TEXT,
    property_built_up_area TEXT,
    property_district_number TEXT,
    property_street_number TEXT,
    property_location TEXT,
    property_map_number TEXT,
    property_building_name TEXT,
    property_apartment_number TEXT,
    property_floor_number TEXT,
    valid_from TIMESTAMP WITHOUT TIME ZONE NOT NULL,
    valid_to TIMESTAMP WITHOUT TIME ZONE NOT NULL,
    agreement_period TEXT,
    agreement_period_unit TEXT,
    monthly_rent FLOAT NOT NULL,
    payment_frequency TEXT,
    payment_timing TEXT,
    payment_months INTEGER,
    notes TEXT,
    landlord_signature TEXT,
    landlord_sign_date TIMESTAMP WITHOUT TIME ZONE,
    tenant_signature TEXT,
    tenant_sign_date TIMESTAMP WITHOUT TIME ZONE,
    created_at TIMESTAMP WITHOUT TIME ZONE,
    updated_at TIMESTAMP WITHOUT TIME ZONE,
    PRIMARY KEY (id),
    FOREIGN KEY(property_id) REFERENCES properties (id) ON DELETE SET NULL,
    FOREIGN KEY(tenant_id) REFERENCES customers (id) ON DELETE SET NULL
);

CREATE UNIQUE INDEX ix_rental_contracts_contract_number ON rental_contracts (contract_number);

CREATE INDEX ix_rental_contracts_created_at ON rental_contracts (created_at);

CREATE INDEX ix_rental_contracts_id ON rental_contracts (id);

CREATE INDEX ix_rental_contracts_status ON rental_contracts (status);

CREATE TABLE rentals (
    id SERIAL NOT NULL,
    code TEXT NOT NULL,
    property_id INTEGER NOT NULL,
    customer_id INTEGER NOT NULL,
    monthly_rent FLOAT NOT NULL,
    deposit FLOAT,
    lease_start DATE NOT NULL,
    lease_end DATE NOT NULL,
    payment_due_day INTEGER,
    paid_until DATE,
    status TEXT NOT NULL,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT (CURRENT_TIMESTAMP),
    updated_at TIMESTAMP WITH TIME ZONE,
    PRIMARY KEY (id),
    FOREIGN KEY(customer_id) REFERENCES customers (id) ON DELETE CASCADE,
    FOREIGN KEY(property_id) REFERENCES properties (id) ON DELETE CASCADE
);

CREATE UNIQUE INDEX ix_rentals_code ON rentals (code);

CREATE INDEX ix_rentals_customer_id ON rentals (customer_id);

CREATE INDEX ix_rentals_id ON rentals (id);

CREATE INDEX ix_rentals_property_id ON rentals (property_id);

CREATE TABLE sale_contract_attachments (
    id SERIAL NOT NULL,
    sale_contract_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    file_path TEXT NOT NULL,
    mime_type TEXT,
    file_size INTEGER,
    created_at TIMESTAMP WITHOUT TIME ZONE,
    PRIMARY KEY (id),
    FOREIGN KEY(sale_contract_id) REFERENCES sale_contracts (id) ON DELETE CASCADE
);

CREATE INDEX ix_sale_contract_attachments_id ON sale_contract_attachments (id);

CREATE INDEX ix_sale_contract_attachments_sale_contract_id ON sale_contract_attachments (sale_contract_id);

CREATE TABLE sale_contract_installments (
    id SERIAL NOT NULL,
    sale_contract_id INTEGER NOT NULL,
    label TEXT,
    amount FLOAT NOT NULL,
    amount_words TEXT,
    due_date TIMESTAMP WITHOUT TIME ZONE,
    "order" INTEGER,
    PRIMARY KEY (id),
    FOREIGN KEY(sale_contract_id) REFERENCES sale_contracts (id) ON DELETE CASCADE
);

CREATE INDEX ix_sale_contract_installments_id ON sale_contract_installments (id);

CREATE INDEX ix_sale_contract_installments_sale_contract_id ON sale_contract_installments (sale_contract_id);

CREATE TABLE transactions (
    id SERIAL NOT NULL,
    transaction_no TEXT NOT NULL,
    category TEXT NOT NULL,
    type TEXT NOT NULL,
    amount FLOAT NOT NULL,
    paid_by TEXT,
    customer_id INTEGER,
    property_id INTEGER,
    rental_id INTEGER,
    owner_id INTEGER,
    project_id INTEGER,
    payment_method TEXT,
    reference TEXT,
    description TEXT,
    receipt_image TEXT,
    misc_items JSON,
    commission_rate FLOAT,
    commission_amount FLOAT,
    net_amount FLOAT,
    has_tax_invoice BOOLEAN,
    tax_invoice_no TEXT,
    tax_rate FLOAT,
    vat_amount FLOAT,
    net_before_tax FLOAT,
    net_after_tax FLOAT,
    owner_tax_no TEXT,
    tenant_tax_no TEXT,
    status TEXT,
    cancelled_at TIMESTAMP WITHOUT TIME ZONE,
    cancel_reason TEXT,
    date TIMESTAMP WITHOUT TIME ZONE NOT NULL,
    created_at TIMESTAMP WITHOUT TIME ZONE,
    updated_at TIMESTAMP WITHOUT TIME ZONE,
    PRIMARY KEY (id),
    FOREIGN KEY(customer_id) REFERENCES customers (id) ON DELETE SET NULL,
    FOREIGN KEY(owner_id) REFERENCES owners (id) ON DELETE SET NULL,
    FOREIGN KEY(project_id) REFERENCES projects (id) ON DELETE SET NULL,
    FOREIGN KEY(property_id) REFERENCES properties (id) ON DELETE SET NULL,
    FOREIGN KEY(rental_id) REFERENCES rentals (id) ON DELETE SET NULL
);

CREATE INDEX ix_transactions_id ON transactions (id);

CREATE INDEX ix_transactions_tax_invoice_no ON transactions (tax_invoice_no);

CREATE UNIQUE INDEX ix_transactions_transaction_no ON transactions (transaction_no);

INSERT INTO alembic_version (version_num) VALUES ('0001_initial_baseline') RETURNING alembic_version.version_num;

-- Running upgrade 0001_initial_baseline -> 0002_performance_indexes

CREATE INDEX IF NOT EXISTS ix_properties_status ON properties (status);

CREATE INDEX IF NOT EXISTS ix_properties_project_id ON properties (project_id);

CREATE INDEX IF NOT EXISTS ix_properties_owner_id ON properties (owner_id);

CREATE INDEX IF NOT EXISTS ix_rentals_status ON rentals (status);

CREATE INDEX IF NOT EXISTS ix_rentals_paid_until ON rentals (paid_until);

CREATE INDEX IF NOT EXISTS ix_transactions_date ON transactions (date);

CREATE INDEX IF NOT EXISTS ix_transactions_category ON transactions (category);

CREATE INDEX IF NOT EXISTS ix_transactions_status ON transactions (status);

CREATE INDEX IF NOT EXISTS ix_transactions_customer_id ON transactions (customer_id);

CREATE INDEX IF NOT EXISTS ix_transactions_property_id ON transactions (property_id);

CREATE INDEX IF NOT EXISTS ix_transactions_owner_id ON transactions (owner_id);

CREATE INDEX IF NOT EXISTS ix_transactions_project_id ON transactions (project_id);

CREATE INDEX IF NOT EXISTS ix_rental_contracts_property_id ON rental_contracts (property_id);

CREATE INDEX IF NOT EXISTS ix_rental_contracts_tenant_id ON rental_contracts (tenant_id);

UPDATE alembic_version SET version_num='0002_performance_indexes' WHERE alembic_version.version_num = '0001_initial_baseline';

COMMIT;

