# Horários dos Laboratórios — CCM Marechal Rondon (Protótipo Front-end)

Colégio Cívico-Militar Marechal Rondon • Campo Mourão/PR. Protótipo **somente front-end** (HTML + CSS + JS, dados no `localStorage`). O back-end será criado após a aprovação das telas.

## Como abrir
Abra `index.html` no navegador (ou `python3 -m http.server` e acesse `localhost:8000`).

## Login fixo da Direção
`direcao2026@gmail.com` / `123456`  → em **Professores** cadastre os demais acessos (senha padrão `Rondon@2026`, troca obrigatória no 1º acesso).
Use **Início → Carregar dados de demonstração** para popular o sistema.

## Perfis
- **Direção**: cadastra professores/sub-adm, define horários fixos, sobrepõe horários (bloqueio sem alterar o horário do professor), avisos, equipamentos.
- **Sub-administrador**: tudo menos cadastrar; controla quantidade e estado de computadores, tablets e MacBooks; envia avisos.
- **Professor**: vê horários, confirma/libera uso, agenda labs livres (Lab 3 é reserva), fila de espera (vai para a semana seguinte), propõe/aceita trocas, recebe avisos e notificações.

## Testes
```
node tests/store.test.js        # regras de negócio
npm i jsdom && node tests/ui.test.js   # fluxo de telas
```
