-- Make candidate phone/WhatsApp optional because the public registration form no longer collects it.
alter table public.applications alter column phone drop not null;
