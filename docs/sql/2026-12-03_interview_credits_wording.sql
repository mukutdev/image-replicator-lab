-- C25: paid posts include AI interview CREDITS (Blast 150, Advanced 275, Bomb 275). Wording only; interviews_included values unchanged.
update public.price_settings set note = '30 days, 150 AI interview credits, 1 WhatsApp round' where key = 'post_standard';
update public.price_settings set note = '30 days, featured placement, 275 AI interview credits, 2 WhatsApp rounds' where key = 'post_featured';
update public.price_settings set includes = array_replace(includes, 'AI prescreening with 150 AI interviews included', 'AI prescreening with 150 AI interview credits') where key = 'post_standard';
update public.price_settings set includes = array_replace(includes, '275 AI interviews included', '275 AI interview credits') where key in ('post_featured', 'post_bomb');
update public.price_settings set note = 'Each, after the included AI interview credits. Paid from interview credit' where key in ('overage_voice', 'overage_video');
