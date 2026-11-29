-- Optional Supabase starting schema. Apply to a new project and provision clinicians with Supabase Auth.
begin;
create table public.patients (
  id uuid primary key default gen_random_uuid(),
  doctor_id uuid not null default auth.uid() references auth.users(id) on delete restrict,
  patient_name text not null check (length(trim(patient_name)) between 1 and 100),
  created_at timestamptz not null default now()
);
create index patients_doctor_idx on public.patients(doctor_id);
create table public.vitals (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients(id) on delete cascade,
  created_at timestamptz not null default now(),
  bp_systolic integer check (bp_systolic between 1 and 400),
  bp_diastolic integer check (bp_diastolic between 1 and 400),
  heart_rate integer check (heart_rate between 1 and 400),
  blood_sugar integer check (blood_sugar between 1 and 999),
  bmi numeric(5,2) check (bmi between 1 and 200),
  spo2 integer check (spo2 between 1 and 100),
  age integer check (age between 0 and 150),
  gender text check (gender in ('Female','Male','Other')),
  notes text check (length(notes) <= 3000),
  check (num_nonnulls(bp_systolic,bp_diastolic,heart_rate,blood_sugar,bmi,spo2,nullif(trim(notes),'')) > 0)
);
create index vitals_history_idx on public.vitals(patient_id,created_at desc);
alter table public.patients enable row level security;
alter table public.vitals enable row level security;
revoke all on public.patients,public.vitals from public,anon,authenticated;
grant select,insert,update,delete on public.patients,public.vitals to authenticated;
create policy own_patients on public.patients for all to authenticated
using (doctor_id = (select auth.uid()))
with check (doctor_id = (select auth.uid()));
create policy own_vitals on public.vitals for all to authenticated
using (exists (select 1 from public.patients p where p.id = patient_id and p.doctor_id = (select auth.uid())))
with check (exists (select 1 from public.patients p where p.id = patient_id and p.doctor_id = (select auth.uid())));
commit;
