CREATE TABLE admin_credential (
 id INTEGER PRIMARY KEY CHECK(id=1),
 version INTEGER NOT NULL,
 password_hash TEXT NOT NULL
);
INSERT INTO admin_credential VALUES(1,0,'');
