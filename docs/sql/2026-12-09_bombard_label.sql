-- E33 (Aron Dec 9): the "Bomb" package is now called "Bombard" (shown label only; key post_bomb and payments product 'bomb' unchanged).
update public.price_settings set label = 'Bombard' where key = 'post_bomb' and label = 'Bomb';
