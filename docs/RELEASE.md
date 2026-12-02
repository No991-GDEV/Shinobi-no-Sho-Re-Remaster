Versão **1.1.1** para Foundry VTT **14.367**. Corrige bugs críticos da v1.1.0 e conecta todos os controles das regras opcionais, transformações avançadas, subsistemas táticos e economia diretamente nas fichas, Equipe, Catálogo e chat.

### Correções da 1.1.1
- **Privacidade do Bestiário:** `SNS · Inimigos e Criaturas Originais` (`bestiario-inimigos`) agora permanece restrito ao mestre (`PLAYER: NONE`) mesmo após a reconciliação de packs opcionais.
- **Modo Sábio em PJs (`shinobi`):** Bônus temporários de +30 Vitalidade / +20 Chakra passam a atuar pelo cálculo derivado (`applyResourceMaximum`), evitando redução indevida de Vitalidade/Chakra ao encerrar a transformação.
- **Atributos Yin e Yang:** `ShinobiData` agora persiste `system.social.yin` e `system.social.yang`, integrados ao editor de atributos e à ficha quando *Regras Sociais Revisadas* estiver ativa.
- **Ação Heróica para jogadores:** Jogadores agora conseguem declarar Ação Heróica via solicitação automática ao processador do mestre.
- **Restrição de Chakra Expandido:** Bloqueia corretamente o uso do `Bunshin no Jutsu` básico antes do redirecionamento de técnicas diretas.
- **Byakugou & virada de turno:** `tickByakugouRegen` não gasta reserva quando a Vitalidade já está cheia; virada de turno em combate também avança regeneração do Byakugou liberado e recarga do Caminho Deva (Rinnegan).

### Novos controles conectados na UI
- **Ficha de PJ / NPC:** Controles contextuais na aba *Ações* para Hachimon Tonkou, Modo Sábio, Senninka, Juuinka, Byakugou e Seis Caminhos do Rinnegan (exibidos automaticamente quando a ficha possui o poder/estado, além de menu compacto do mestre); botões de *Recuperação de Cena* e *Ação Heróica* na barra lateral; 11 ações roláveis *Yin e Yang* e *Desvantagem Heróica* na aba *Personagem*; *Ferramentas Táticas* em *Ações*; revestimento de veneno, *Antídoto* e *Acoplar Papel Bomba* no *Inventário*; e botão *Rolar Vitalidade* no cabeçalho de monstros com fórmula.
- **Chat de dano:** Aplicação de `Dano Extra` automático (CC/CD ≥ 18), exibição de *Especialização de Crítico* e efeitos *Killer: Taijutsu Avançado*, e botão de rolagem *Desmembramento (1d8)* / aviso *Arrancar Olho*.
- **Equipe & Catálogo:** Botões *Recuperar cena*, *Furtividade em Grupo*, *Teste Coletivo* e *Pagar missão* na Equipe; botão *Comprar com Ryo* nos equipamentos do Catálogo.
