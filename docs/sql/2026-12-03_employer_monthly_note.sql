update public.price_settings set note = 'Per month, up to 4 active posts' where key = 'employer_monthly' and note ~* '5 active';
