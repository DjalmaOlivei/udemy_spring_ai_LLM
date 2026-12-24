package com.chat.chatbot.service;

import java.util.List;

import org.springframework.ai.session.EventFilter;
import org.springframework.ai.session.SessionEvent;
import org.springframework.ai.session.SessionService;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import com.chat.chatbot.dto.MensagemDTO;

@Service
public class ChatService {

    private final SessionService sessionService;
    private final JdbcTemplate jdbcTemplate;

    public ChatService(SessionService sessionService, JdbcTemplate jdbcTemplate) {
        this.sessionService = sessionService;
        this.jdbcTemplate = jdbcTemplate;
    }

    /**
     * Retorna todos os IDs de conversas salvas, ordenadas da mais recente para a mais antiga.
     */
    public List<String> listarIdsConversas() {
        String sql = "SELECT id FROM AI_SESSION ORDER BY created_at DESC";
        return jdbcTemplate.queryForList(sql, String.class);
    }

    public boolean deletarConversa(String id){
        String sql = "DELETE FROM AI_SESSION WHERE id = ?";
        int rowsDeleted = jdbcTemplate.update(sql, id);
        return rowsDeleted > 0;
    }

    /**
     * Retorna as últimas 10 mensagens de uma conversa específica.
     */
    public List<MensagemDTO> buscarUltimasMensagens(String sessionId, int limite) {
        EventFilter filtro = EventFilter.builder()
            .lastN(limite)
            .build();

        List<SessionEvent> eventos = sessionService.getEvents(sessionId, filtro);

        return eventos.stream()
            .filter(SessionEvent::hasMessage) 
            .map(evento -> new MensagemDTO(
                evento.getId(),
                evento.getMessageType().name(),
                evento.getMessage().getText(),
                evento.getTimestamp()
            ))
            .toList();
    }

}
