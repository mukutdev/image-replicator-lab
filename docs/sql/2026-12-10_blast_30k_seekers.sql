-- E39 (Dec 10): Blast benefit line 20,000+ -> 30,000+ job seekers (Aron: network grew).
update public.price_settings set includes = array_replace(includes, 'WhatsApp blast to 20,000+ job seekers', 'WhatsApp blast to 30,000+ job seekers') where key = 'post_standard';
