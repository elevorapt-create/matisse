ALTER TABLE leads ADD COLUMN price_cents INTEGER CHECK(price_cents >= 0);
CREATE TABLE services (id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE COLLATE NOCASE, price_cents INTEGER CHECK(price_cents >= 0));
INSERT INTO services(name) VALUES ('Mechas e iluminação'),('Coloração personalizada'),('Cortes femininos'),('Alisamentos'),('Visagismo'),('Consultoria de cor');
