create table app_rate_limit (
  key text not null primary key,
  count integer not null,
  window_start integer not null
);