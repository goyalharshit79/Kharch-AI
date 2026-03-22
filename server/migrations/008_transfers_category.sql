-- Add "Transfers" category for UPI transfers, bank transfers, money sent to people, etc.
INSERT INTO categories (name, color, icon)
VALUES ('Transfers', '#2DD4BF', 'send')
ON CONFLICT (name) DO NOTHING;
