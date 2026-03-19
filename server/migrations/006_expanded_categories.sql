-- Migration 006: Expand categories, remove Income
-- Adds: Bills & Recharges, Groceries, Subscriptions, Insurance, Investments, Fuel, Rent & Housing, Personal Care
-- Removes: Income (no transactions reference it)

DELETE FROM categories WHERE name = 'Income';

INSERT INTO categories (name, color, icon) VALUES
  ('Bills & Recharges', '#7C3AED', null),
  ('Groceries', '#84CC16', null),
  ('Subscriptions', '#0EA5E9', null),
  ('Insurance', '#14B8A6', null),
  ('Investments', '#A855F7', null),
  ('Fuel', '#D97706', null),
  ('Rent & Housing', '#64748B', null),
  ('Personal Care', '#E879F9', null);
