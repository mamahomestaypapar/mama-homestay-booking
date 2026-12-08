-- Jadikan akaun kau sebagai ADMIN.
-- Tukar email di bawah kepada email yang kau daftar dalam Supabase > Authentication.
update public.profiles
set role = 'admin', full_name = 'Admin'
where email = 'emailkau@gmail.com';

-- Semak hasil:
select id, email, full_name, role, active from public.profiles;
