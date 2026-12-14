# Biovibe Vendas

E-commerce independente para vendas unitárias da Biovibe.

## Estrutura planejada

- Catálogo público com produtos e apresentações carregados do Supabase.
- Carrinho e checkout com encaminhamento do pedido ao WhatsApp.
- Área do cliente para histórico, status e rastreamento.
- Área administrativa para catálogo, estoque, pedidos e códigos de rastreio.
- Supabase Auth e políticas RLS para separar os dados de cada cliente.

## Configuração

A URL e a chave publishable do projeto Supabase estão em `assets/js/config.js`. A chave publishable pode ser pública; a proteção de dados deve ser feita com RLS. Nunca colocar chaves secret/service_role no frontend.

O schema e as políticas de acesso serão adicionados em `supabase/migrations`.
