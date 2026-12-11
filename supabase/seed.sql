-- Dobrich base data (mirror of config/municipalities/dobrich.json). Run after schema.sql.
insert into municipalities (id, name, center_lat, center_lng)
values ('dobrich', 'Добрич', 43.5726, 27.8273)
on conflict (id) do update set name = excluded.name;

insert into departments (municipality_id, id, name, external) values
  ('dobrich','cleaning','Чистота',false),
  ('dobrich','greenery','Озеленяване',false),
  ('dobrich','vik','ВиК Добрич',true),
  ('dobrich','lighting','Улично осветление',false),
  ('dobrich','ecology','Екология',false),
  ('dobrich','facilities','Благоустройство',false),
  ('dobrich','roads','Пътища',false),
  ('dobrich','registry','Деловодство',false)
on conflict (municipality_id, id) do update set name = excluded.name, external = excluded.external;

insert into categories (municipality_id, id, name, department_id, sla_days, icon, sort) values
  ('dobrich','bin','Препълнен контейнер','cleaning',2,'trash-2',1),
  ('dobrich','tree','Паднало дърво/клон','greenery',2,'tree-deciduous',2),
  ('dobrich','water_leak','ВиК авария','vik',1,'droplets',3),
  ('dobrich','light','Счупена лампа','lighting',5,'lamp',4),
  ('dobrich','dump','Нерегламентирано сметище','ecology',7,'recycle',5),
  ('dobrich','bench','Счупена пейка/площадка','facilities',10,'armchair',6),
  ('dobrich','pothole','Дупка на пътя','roads',14,'construction',7),
  ('dobrich','other','Друго','registry',10,'circle-help',8)
on conflict (municipality_id, id) do update
  set name = excluded.name, department_id = excluded.department_id,
      sla_days = excluded.sla_days, icon = excluded.icon, sort = excluded.sort;
