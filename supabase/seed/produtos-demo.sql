-- =============================================================================
-- OPCIONAL: produtos DEMONSTRATIVOS para ver o marketplace funcionando.
-- Todos ficam com is_demo = true e aparecem na tela com o selo "Dados demonstrativos".
-- Não são produtos reais: apague antes de lançar com
--   delete from public.products where is_demo;
-- =============================================================================
insert into public.products (category_id, slug, name, description, price_cents, commission_cents, source_platform, product_type, is_demo, is_published, popularity)
select c.id, v.slug, v.name, v.description, v.price, v.commission, v.platform, v.ptype::public.product_type, true, true, v.pop
from (values
  ('tecnologia', 'demo-fone-bluetooth-pro', 'Fone Bluetooth Pro (demo)', 'Produto demonstrativo para testar o marketplace.', 18990, 1850, 'Shopee', 'physical', 90),
  ('tecnologia', 'demo-smartwatch-ultra', 'Smartwatch Ultra (demo)', 'Produto demonstrativo para testar o marketplace.', 32900, 3290, 'Mercado Livre', 'physical', 80),
  ('casa', 'demo-air-fryer-5l', 'Air Fryer 5L (demo)', 'Produto demonstrativo para testar o marketplace.', 45200, 4520, 'Magalu', 'physical', 75),
  ('produtos-digitais', 'demo-curso-edicao-mobile', 'Curso de Edição Mobile (demo)', 'Produto demonstrativo para testar o marketplace.', 19700, 9850, 'Hotmart', 'digital', 70),
  ('beleza', 'demo-kit-skincare', 'Kit Skincare (demo)', 'Produto demonstrativo para testar o marketplace.', 12900, 2580, 'Shopee', 'physical', 60),
  ('educacao', 'demo-ebook-afiliados', 'E-book Afiliado do Zero (demo)', 'Produto demonstrativo para testar o marketplace.', 4700, 3290, 'Kiwify', 'digital', 55)
) as v(cat, slug, name, description, price, commission, platform, ptype, pop)
join public.categories c on c.slug = v.cat
on conflict (slug) do nothing;
