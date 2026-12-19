CREATE TABLE IF NOT EXISTS product_type_steps (
  product_type TEXT PRIMARY KEY,
  step TEXT NOT NULL,
  track TEXT NOT NULL DEFAULT 'face',
  priority INT NOT NULL,
  core BOOLEAN NOT NULL DEFAULT FALSE
);

INSERT INTO product_type_steps (product_type, step, track, priority, core) VALUES
('Face Wash & Cleansers','cleanse','face',1,TRUE),
('Makeup Removers','cleanse','face',1,TRUE),
('Face Wipes','cleanse','face',1,TRUE),
('Moisturizers','moisturize','face',2,TRUE),
('Night Creams','moisturize','face',2,TRUE),
('Face Sunscreen','protect','face',3,TRUE),
('Face Serums','treat','face',4,FALSE),
('Blemish & Acne Treatments','treat','face',4,FALSE),
('Face Oils','treat','face',4,FALSE),
('Toners','tone','face',5,FALSE),
('Mists & Essences','tone','face',5,FALSE),
('Eye Creams & Treatments','eye','face',6,FALSE),
('Eye Masks','eye','face',6,FALSE),
('Exfoliators','exfoliate','face',7,FALSE),
('Facial Peels','exfoliate','face',7,FALSE),
('Face Masks','mask','face',8,FALSE),
('Sheet Masks','mask','face',8,FALSE),
('Body Lotions & Body Oils','body_moisturize','body',1,TRUE),
('Hand Cream & Foot Cream','body_moisturize','body',1,TRUE),
('Body Sunscreen','body_protect','body',2,TRUE)
ON CONFLICT (product_type) DO NOTHING;