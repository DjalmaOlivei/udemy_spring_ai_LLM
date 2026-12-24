package com.chat.chatbot.dto;

import java.time.Instant;

public record MensagemDTO(
    String id,
    String role,
    String content,
    Instant timestamp
) {

}
