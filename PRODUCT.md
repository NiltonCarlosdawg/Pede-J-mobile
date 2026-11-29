# Product

<!-- impeccable:product-schema 1 -->

## Platform

adaptive

## Users

- **Primário:** cliente em Luanda que encomenda comida ao domicílio — o sucesso do produto mede-se
  primeiro pelo percurso dele (descobrir, encomendar, pagar, acompanhar, avaliar).
- **Secundários (mesma app):** restaurante local que recebe e gere encomendas, e entregador que
  recolhe, entrega e cobra. São perfis da mesma aplicação, não produtos à parte.

## Product Purpose

App mobile-first do PedeJá: pedidos de comida e entregas em Angola. Faz o percurso completo do
cliente e dá aos restantes perfis (restaurante, entregador) tudo o que precisam para operar o
mesmo pedido até à entrega, incluindo comunicação em voz. Sucesso = o cliente completa o percurso
sem sair da app e restaurante/entregador conseguem levá-lo até à entrega.

## Positioning

Uma só app para os três lados do mercado — cliente, entregador e restaurante — com **chamadas de
voz cliente ↔ entregador integradas** no fluxo de entrega. O mecanismo (não uma campanha) que uma
app de encomendas vizinha não copiava sem reconstruir a operação inteira.

## Operating Context

- Mercado: Angola (dados demo em Luanda), moeda Kwanza (Kz).
- Três perfis operam na mesma aplicação, contra backend próprio: REST `/v1`, WebSocket
  (Socket.IO) e WebRTC/voz (LiveKit com CallKit/ConnectionService e VoIP push).
- Repos irmãos: `../backend-pedeja` (API) e `../pedej-web` (app web).
- Desenvolvimento: Expo (:8081 web) + backend NestJS (:3000); alvos de produção iOS/Android via
  EAS. A verificação web é auxiliar — o destino real é a app nativa.

## Capabilities and Constraints

- Capacidades confirmadas: catálogo e pesquisa de restaurantes/pratos, favoritos, carrinho,
  moradas, checkout, promoções/cupões, seguimento de encomenda em tempo real (mapa + passos),
  chat e chamada de voz, avaliações (restaurante e entregador), gestão de perfil.
- Pagamento **sem cobrança imediata no checkout**: o cliente encomenda e o pagamento chega depois
  por push Multicaixa Express, em dois prompts (produtos e entrega). MCX é o único meio
  disponível; os restantes métodos mostram "Em breve".
- Restrições técnicas: Expo SDK 57 · React Native 0.86 · expo-router · TypeScript · Redux Toolkit
  + RTK Query; exige backend a correr; Sentry com `sendDefaultPii: false`; armazenamento seguro
  (Keychain/Keystore).

## Brand Commitments

- Nome **PedeJá** com logótipo próprio (asset `P.png` no repo).
- Voz: português de Angola/PT neutro, tratamento **"o seu"**; sem pt-BR nem jargão de
  desenvolvimento em texto visível ao utilizador.
- Conteúdo e identidade ligados ao mercado angolano (ex.: "Cozinha Angolana" nos dados demo).

## Evidence on Hand

- `README.md` deste repo e o README do backend; 115 testes Jest verdes.
- Dados demo: 4 restaurantes, 16 produtos, imagens em `public/img/*.png`.
- Screenshots de verificação da pass de polish em `/tmp/opencode/ev-*.png` (efémeros).
- **Ausências que não devem ser fabricadas:** sem testemunhos, imprensa, benchmarks ou preços
  públicos; nenhum prazo de entrega garantido é conhecido — a interface só mostra o que a API
  confirma.

## Product Principles

1. **O cliente primeiro** — o utilizador principal é quem pede; as decisões de produto medem-se
   pelo percurso do cliente.
2. **Um só produto, três perfis** — nenhuma mudança pode deixar restaurante, entregador e
   cliente incoerentes entre si.
3. **Voz como função de produto** — a chamada cliente ↔ entregador faz parte do fluxo de entrega,
   não é um extra.
4. **Verdade de dados** — a interface mostra apenas o que a API confirma (prazos, rotas, totais);
   nada inventado.
5. **Operar em Angola** — MCX como rail de pagamento, moeda Kz e realidade de conectividade
   local são condições de projeto, não exceções.
